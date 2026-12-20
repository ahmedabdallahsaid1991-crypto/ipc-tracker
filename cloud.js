/* IPC tracker — طبقة السحابة (Firestore) للسجل الخاص.
   القاعدة: السجل مش في أي ملف علني. كل عضو معتمد بيقرا سجل مستشفاه بس،
   والقراءة والكتابة محكومة بقواعد Firestore مش بالكود ده.
   لو Firestore مش متفعّل أو مفيش نت: التطبيق بيكمّل محلي زي ما هو، مفيش كسر. */
import { getApps, initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import { getAuth, onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager,
  doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc,
  collection, query, where, writeBatch, serverTimestamp, deleteField
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

(function () {
  'use strict';

  var cfg = window.IPC_FIREBASE_CONFIG || {};
  var db = null, auth = null, user = null, member = null;
  var api = { ready: null, error: '', online: false };

  function boot() {
    try {
      var app = (getApps && getApps().length) ? getApps()[0] : initializeApp(cfg);
      auth = getAuth(app);
      db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
    } catch (e) {
      api.error = 'cloud-init: ' + (e && e.message ? e.message : e);
      return Promise.resolve(null);
    }
    return new Promise(function (resolve) {
      var done = false;
      var t = setTimeout(function () { if (!done) { done = true; resolve(null); } }, 7000);
      onAuthStateChanged(auth, function (u) {
        user = u || null;
        if (!done) { done = true; clearTimeout(t); resolve(user); }
      });
    });
  }

  function b64(s) {
    try { return btoa(unescape(encodeURIComponent(s))).replace(/=+$/, ''); }
    catch (e) { return String(s).replace(/[^a-zA-Z0-9]/g, '').slice(0, 60); }
  }
  /* معرّفات Firestore ما ينفعش فيها / أو + — بنحوّل الـbase64 لصيغة آمنة */
  function b64url(s) { return b64(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function normName(s) { return String(s || '').replace(/\s+/g, ' ').trim().toLowerCase(); }

  /* اسم المستشفى + المحافظة. بنوحّد الحروف (أ/إ/آ→ا، ة→ه، ى→ي)، ونشيل «ال» والتطويل
     والمسافات وكلمة «مستشفى»، عشان «مستشفى الحمام المركزي» و«الحمام المركزى» يبقوا واحد.
     المفتاح = الاسم + المحافظة، فمستشفيين بنفس الاسم في محافظتين يفضلوا منفصلين. */
  /* مفتاح المحافظة: نفس اسم المحافظة = نفس المعرّف، في كل مستندات المحافظة */
  function govKey(govName) {
    var g = normPlace(govName);
    return g ? ('g_' + b64url(g).slice(0, 60)) : '';
  }
  function isGov() { return !!(member && member.status === 'active' && member.role === 'gov'); }
  function myGovId() { return (member && member.govId) || ''; }
  function myGovKey() { return govKey((member && (member.govName || member.facilityGov)) || ''); }
  function normPlace(s) {
    return String(s || '')
      .replace(/\u0640/g, '')
      .replace(/[\u064B-\u0652\u0670]/g, '')
      .replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
      .replace(/\s+/g, ' ').trim().toLowerCase()
      .replace(/^(مستشفي|مستشفى|وحده صحيه|وحدة صحية|مركز)\s+/, '')
      .replace(/(^|\s)ال/g, '$1')
      .replace(/\s+/g, ' ').trim();
  }
  function facilityKey(name, gov) {
    var n = normPlace(name), g = normPlace(gov);
    if (!n) return '';
    return n + '@' + g;
  }
  function facilityIdFor(name, gov) {
    return 'f_' + b64url(facilityKey(name, gov)).slice(0, 100);
  }
  function staffId(name) { return 'n_' + b64url(normName(name)).slice(0, 120); }

  /* أقرب المستشفيات: نفس الاسم ونفس المحافظة = مطابقة تامة، ونفس الاسم بمحافظة تانية = قريب. */
  function matchFacility(name, gov, list) {
    var n = normPlace(name), g = normPlace(gov);
    if (!n) return { exact: null, near: [] };
    var exact = null, near = [];
    (list || []).forEach(function (f) {
      var fn = normPlace(f.name || ''), fg = normPlace(f.gov || '');
      if (!fn) return;
      if (fn === n && fg === g) { exact = f; return; }
      var close = fn === n || (fn.length >= 4 && n.length >= 4 && (fn.indexOf(n) >= 0 || n.indexOf(fn) >= 0));
      if (close) near.push(f);
    });
    return { exact: exact, near: near };
  }

  /* ===== العضوية ===== */
  function loadMember() {
    if (!db || !user) return Promise.resolve(null);
    return getDoc(doc(db, 'members', user.uid)).then(function (snap) {
      member = snap.exists() ? Object.assign({ uid: user.uid }, snap.data()) : null;
      return member;
    }).catch(function (e) { api.error = 'member: ' + ((e && e.code) || e); member = null; return null; });
  }

  function requestMembership(facilityId, facilityName, facilityGov, personName) {
    if (!db || !user) return Promise.reject(new Error('مش مسجل دخول'));
    var ref = doc(db, 'members', user.uid);
    var nm = String(facilityName || '').trim();
    var gov = String(facilityGov || '').trim();
    var key = facilityKey(nm, gov);
    if (!nm) return Promise.reject(new Error('اكتب اسم المستشفى'));
    return getDoc(ref).then(function (snap) {
      if (snap.exists()) return snap.data();
      var who = String(personName || '').replace(/\s+/g, ' ').trim().slice(0, 80);
      var data = {
        email: user.email || '', name: who, facilityId: String(facilityId || ''), facilityName: nm,
        facilityGov: gov, facilityKey: key, role: 'member', status: 'pending', requestedAt: serverTimestamp()
      };
      return setDoc(ref, data).then(function () { member = Object.assign({ uid: user.uid }, data); return member; });
    });
  }

  /* المحافظات: القايمة اللي طلب عضوية المديرية بيختار منها (مش كتابة حرة) */
  function listGovs() {
    if (!db) return Promise.resolve([]);
    return getDocs(collection(db, 'govs')).then(function (snap) {
      var out = [];
      snap.forEach(function (d) {
        var x = d.data() || {};
        var nm = String(x.name || '').trim();
        if (!nm) return;
        out.push({ id: d.id, name: nm, govId: String(x.govId || govKey(nm)) });
      });
      out.sort(function (a, b) { return String(a.name).localeCompare(String(b.name), 'ar'); });
      return out;
    }).catch(function () { return []; });
  }

  /* طلب عضوية مديرية: govId جاي من مستند المحافظة المختار، مش من كتابة المستخدم */
  function requestGovMembership(govId, govName) {
    if (!db || !user) return Promise.reject(new Error('مش مسجل دخول'));
    var gid = String(govId || '').trim(), gnm = String(govName || '').trim();
    if (!gid || !gnm) return Promise.reject(new Error('اختار المحافظة'));
    var ref = doc(db, 'members', user.uid);
    return getDoc(ref).then(function (snap) {
      if (snap.exists()) return snap.data();
      var body = { email: user.email || '', role: 'gov', status: 'pending', govId: gid, govName: gnm, requestedAt: serverTimestamp() };
      return setDoc(ref, body).then(function () { member = Object.assign({ uid: user.uid }, body); return member; });
    });
  }

  /* المشرف وقت الموافقة: لو فيه مستشفى بنفس المفتاح نربطه بيه، وإلا ينشئ واحد جديد */
  function ensureFacility(name, gov) {
    if (!db) return Promise.reject(new Error('مفيش اتصال'));
    var nm = String(name || '').trim(), gv = String(gov || '').trim();
    if (!nm) return Promise.reject(new Error('اسم المستشفى فاضي'));
    return listFacilities().then(function (list) {
      var m = matchFacility(nm, gv, list);
      if (m.exact) return m.exact;
      var id = facilityIdFor(nm, gv);
      return setDoc(doc(db, 'facilities', id), { name: nm, gov: gv, govId: govKey(gv), key: facilityKey(nm, gv), createdAt: serverTimestamp() }, { merge: true })
        .then(function () { return { id: id, name: nm, gov: gv }; });
    });
  }

  function listFacilities() {
    if (!db) return Promise.resolve([]);
    return getDocs(collection(db, 'facilities')).then(function (snap) {
      var out = [];
      snap.forEach(function (d) { out.push(Object.assign({ id: d.id }, d.data())); });
      out.sort(function (a, b) { return String(a.name || '').localeCompare(String(b.name || ''), 'ar'); });
      return out;
    }).catch(function () { return []; });
  }

  function saveFacility(id, data) {
    try {
      if (data && typeof data === 'object' && data.gov) data = Object.assign({}, data, { govId: govKey(data.gov) });
    } catch (e) {}
    if (!db) return Promise.reject(new Error('مفيش اتصال'));
    return setDoc(doc(db, 'facilities', String(id)), data || {}, { merge: true });
  }

  function listMembers() {
    if (!db) return Promise.resolve([]);
    return getDocs(collection(db, 'members')).then(function (snap) {
      var out = [];
      snap.forEach(function (d) { out.push(Object.assign({ uid: d.id }, d.data())); });
      return out;
    });
  }

  function setMember(uid, patch) {
    if (!db) return Promise.reject(new Error('مفيش اتصال'));
    var clean = {};
    ['status', 'role', 'facilityId', 'facilityName', 'approvedAt'].forEach(function (k) {
      if (patch && patch[k] !== undefined) clean[k] = patch[k];
    });
    return updateDoc(doc(db, 'members', uid), clean);
  }

  function deleteMember(uid) {
    if (!db) return Promise.reject(new Error('مفيش اتصال'));
    return deleteDoc(doc(db, 'members', uid));
  }

  /* ===== السجل ===== */
  function loadStaff(facilityId) {
    if (!db || !facilityId) return Promise.resolve([]);
    var q = query(collection(db, 'staff'), where('facilityId', '==', facilityId));
    return getDocs(q).then(function (snap) {
      var out = [];
      snap.forEach(function (d) {
        var x = d.data();
        out.push({
          id: d.id, name: x.name || '', job: x.job || '', spec: x.dept || '', ward: x.ward || '',
          cat: x.cat || 'غير محدد', status: x.status || 'غير محدد', statusRaw: x.statusRaw || '',
          qual: x.qual || '', sex: x.sex || '', grade: x.grade || '', hired: x.hired || '', started: x.started || '',
          phone: x.phone || '', t: x.t || { a: false, b: false, c: false }, fromCloud: true
        });
      });
      if (!out.length) return out;
      return getDocs(query(collection(db, 'staff_contact'), where('facilityId', '==', facilityId)))
        .then(function (cs) {
          var ph = {};
          cs.forEach(function (d) { ph[d.id] = String((d.data() || {}).phone || ''); });
          out.forEach(function (o) { if (ph[o.id]) o.phone = ph[o.id]; });
          return out;
        })
        .catch(function () { return out; });
    });
  }

  /* رفع السجل للسحابة. بيانات العامل (الاسم/الوظيفة/الحالة) في staff — المديرية بتقراها.
     أرقام التليفونات في staff_contact لوحدها — أعضاء المنشأة بس، وممنوعة على المديرية. */
  /* كل موظفين كل المنشآت — للمشرف بس، عشان قايمة «محتاجين تصحيح منشأة».
     الواجهة بتعرض الاسم والمنشأة بس، ومفيش أي شاشة تانية بتستخدمها. */
  function loadStaffAll() {
    if (!db || !user) return Promise.resolve([]);
    return getDocs(collection(db, 'staff')).then(function (snap) {
      var out = [];
      snap.forEach(function (d) {
        var x = d.data() || {};
        out.push({ id: d.id, name: x.name || '', dept: x.dept || '', cat: x.cat || '',
          facilityId: String(x.facilityId || ''), facilityName: String(x.facilityName || '') });
      });
      return out;
    }).catch(function () { return []; });
  }

  function pushStaff(facilityId, people, onProgress) {
    if (!db || !facilityId) return Promise.reject(new Error('مفيش اتصال'));
    var list = (people || []).filter(function (p) { return normName(p.name); });
    var chunks = [], size = 400, i;
    for (i = 0; i < list.length; i += size) chunks.push(list.slice(i, i + size));
    var sent = 0;
    return chunks.reduce(function (chain, part) {
      return chain.then(function () {
        var batch = writeBatch(db);
        var gv = String((member && member.facilityGov) || '');
        var gid = govKey(gv);
        part.forEach(function (p) {
          var sid = staffId(p.name);
          batch.set(doc(db, 'staff', sid), {
            facilityId: facilityId, facilityGov: gv, govId: gid,
            name: String(p.name || '').trim(), job: p.job || '', dept: p.spec || '',
            ward: p.ward || '', cat: p.cat || 'غير محدد', status: p.status || 'غير محدد', statusRaw: p.statusRaw || '',
            qual: p.qual || '', sex: p.sex || '', grade: p.grade || '', hired: p.hired || '', started: p.started || '',
            phone: deleteField(),
            t: p.t || { a: false, b: false, c: false }, updatedAt: serverTimestamp()
          }, { merge: true });
          if (p.phone) {
            batch.set(doc(db, 'staff_contact', sid), {
              staffId: sid, facilityId: facilityId, facilityGov: gv, govId: gid,
              phone: String(p.phone || ''), updatedAt: serverTimestamp()
            }, { merge: true });
          }
        });
        return batch.commit().then(function () {
          sent += part.length;
          if (typeof onProgress === 'function') onProgress(sent, list.length);
        });
      });
    }, Promise.resolve()).then(function () {
      return setDoc(doc(db, 'meta', facilityId), {
        lastImportAt: serverTimestamp(), count: list.length, by: (user && user.email) || ''
      }, { merge: true }).catch(function () {}).then(function () { return sent; });
    });
  }

  /* التدريب: مستند لكل عضو، ومكتوب فيه uid صاحبه — والقواعد بتمنع أي حد يكتب لغير نفسه */
  function loadTraining(facilityId) {
    if (!db || !facilityId) return Promise.resolve([]);
    var q = query(collection(db, 'training'), where('facilityId', '==', facilityId));
    return getDocs(q).then(function (snap) {
      var out = [];
      snap.forEach(function (d) {
        var x = d.data();
        out.push({ uid: d.id, staffId: x.staffId || '', facilityId: x.facilityId || '', t: x.t || { a: false, b: false, c: false } });
      });
      return out;
    });
  }

  function saveTraining(uid, facilityId, staffId, t) {
    if (!db || !uid || !facilityId) return Promise.reject(new Error('مفيش اتصال'));
    var gv = String((member && member.facilityGov) || '');
    return setDoc(doc(db, 'training', String(uid)), {
      uid: String(uid), facilityId: facilityId, facilityGov: gv, govId: govKey(gv), staffId: staffId || '',
      t: { a: !!(t && t.a), b: !!(t && t.b), c: !!(t && t.c) }, updatedAt: serverTimestamp()
    }, { merge: true });
  }

  /* حالة تدريب الموظف على السيرفر (أ/ب/ج = احتياطات قياسية / عزل / تدريب القسم).
     المشرف بس هو اللي بيعدّلها، وجوه مستشفاه — نفس قواعد مجموعة staff. */
  function saveStaffTraining(sid, flags) {
    if (!db || !sid) return Promise.reject(new Error('مفيش اتصال'));
    var m = member || {};
    return setDoc(doc(db, 'staff', String(sid)), {
      t: { a: !!(flags && flags.a), b: !!(flags && flags.b), c: !!(flags && flags.c) },
      trainingUpdatedAt: serverTimestamp(),
      trainingUpdatedBy: String(m.name || m.email || ''),
      trainingUpdatedByStaffId: String(m.staffId || '')
    }, { merge: true });
  }

  /* تقدّم «تأهيل رئيس الفريق» على السيرفر: خريطة يوم->تم، على مستند الموظف نفسه. */
  function saveStaffPrep(sid, prep) {
    if (!db || !sid) return Promise.reject(new Error('مفيش اتصال'));
    var m = member || {};
    return setDoc(doc(db, 'staff', String(sid)), {
      prep: prep || {},
      prepUpdatedAt: new Date().toISOString(),
      prepUpdatedBy: String(m.name || m.email || ''),
      prepUpdatedByStaffId: String(m.staffId || '')
    }, { merge: true });
  }

  function saveOne(person, facilityId) {
    if (!db || !facilityId) return Promise.reject(new Error('مفيش اتصال'));
    return setDoc(doc(db, 'staff', staffId(person.name)), {
      facilityId: facilityId, t: person.t || { a: false, b: false, c: false }, status: person.status || 'غير محدد',
      updatedAt: serverTimestamp()
    }, { merge: true });
  }


  /* المرورات على السيرفر: مستند لكل مرور، مربوط بمنشأة العضو اللي سجّله.
     مفيش أي بيانات مريض — بنود المرور والدرجات والتاريخ وبس. */
  function pushRound(r) {
    if (!db || !user) return Promise.reject(new Error('مفيش اتصال'));
    if (!member || member.status !== 'active' || !member.facilityId) return Promise.reject(new Error('مش عضو معتمد'));
    var body = {
      facilityId: member.facilityId, facilityName: member.facilityName || '', facilityGov: member.facilityGov || '',
      govId: govKey(member.facilityGov || ''),
      uid: user.uid, kind: String(r.kind || ''), date: String(r.date || ''),
      sections: Array.isArray(r.sections) ? r.sections : [],
      yes: Number(r.yes || 0), no: Number(r.no || 0), na: Number(r.na || 0),
      pct: (typeof r.pct === 'number' ? r.pct : null),
      recordedBy: String(r.recordedBy || ''), updatedAt: serverTimestamp()
    };
    return setDoc(doc(db, 'rounds', String(r.id)), body, { merge: true });
  }

  /* مسح مرور من السيرفر: نفس معرّف المرور. القواعد بتسمح لصاحب السجل أو المشرف بس. */
  function deleteRound(id) {
    if (!db || !user) return Promise.resolve(false);
    if (!member || member.status !== 'active') return Promise.resolve(false);
    return deleteDoc(doc(db, 'rounds', String(id))).then(function () { return true; }).catch(function () { return false; });
  }

  /* توحيد أرقام المرورات وقت القراءة: نعم = ٢، لا = ٠، NA خارج المقام، النسبة = نعم ÷ (نعم + لا).
     الأعداد الخام (yes/no/na) هي الأصل، والباقي بيتحسب منها — عشان المرورات القديمة اللي
     اتخزنت بمعادلة ورقة الوزارة (لا = ١ و NA = ٢) تتقرأ صح في لوحة المشرف ولوحة المديرية. */
  function normRound(x) {
    if (!x || typeof x !== 'object') return x;
    var yes = Number(x.yes || 0), no = Number(x.no || 0), na = Number(x.na || 0);
    var app = yes + no;
    x.yes = yes; x.no = no; x.na = na;
    x.score = yes * 2;
    x.possible = app * 2;
    x.pct = app ? Math.round(yes * 1000 / app) / 10 : null;
    if (x.complete === false) x.pct = null;   /* مرور محفوظ كغير مكتمل: مفيش نسبة */
    if (Array.isArray(x.sections)) {
      x.sections = x.sections.map(function (s) {
        if (!s || typeof s !== 'object') return s;
        var sy = Number(s.yes || 0), sn = Number(s.no || 0);
        var sap = sy + sn;
        var o = {};
        Object.keys(s).forEach(function (k) { o[k] = s[k]; });
        o.score = sy * 2; o.possible = sap * 2;
        o.pct = sap ? Math.round(sy * 1000 / sap) / 10 : null;
        return o;
      });
    }
    return x;
  }

  function listRounds(facilityId) {
    if (!db) return Promise.resolve([]);
    var q = facilityId
      ? query(collection(db, 'rounds'), where('facilityId', '==', facilityId))
      : query(collection(db, 'rounds'));
    return getDocs(q).then(function (snap) {
      return snap.docs.map(function (d) { var x = d.data() || {}; x.id = d.id; return normRound(x); })
        .sort(function (a, b) { return String(b.date || '').localeCompare(String(a.date || '')); });
    });
  }

  function staffSummary(facilityId) {
    if (!db || !facilityId) return Promise.resolve({ total: 0, onDuty: 0, done: 0 });
    var q = query(collection(db, 'staff'), where('facilityId', '==', facilityId));
    return getDocs(q).then(function (snap) {
      var total = 0, onDuty = 0, done = 0;
      snap.docs.forEach(function (d) {
        var x = d.data() || {}; total++;
        if (x.status === 'على رأس العمل') onDuty++;
        var t = x.t || {}; if (t.a && t.b && t.c) done++;
      });
      return { total: total, onDuty: onDuty, done: done };
    });
  }

  /* ===== نصوص السياسات والاقتراحات: على السيرفر بس، ومحدش يقراها غير عضو مفعّل في منشأة الحمام ===== */
  var TEXT_FACILITY = 'el-hamam-markazi';
  function canReadTexts() {
    return !!(db && user && member && member.status === 'active' && member.facilityId === TEXT_FACILITY);
  }
  function loadPolicies() {
    if (!canReadTexts()) return Promise.reject(new Error('مش مسجل دخول بحساب معتمد في المنشأة'));
    return getDocs(collection(db, 'policies')).then(function (snap) {
      return snap.docs.map(function (d) { var x = d.data() || {}; x.id = d.id; return x; });
    });
  }
  function loadSuggestions() {
    if (!canReadTexts()) return Promise.reject(new Error('مش مسجل دخول بحساب معتمد في المنشأة'));
    return Promise.all([
      getDocs(collection(db, 'suggestions')).then(function (snap) {
        return snap.docs.map(function (d) { var x = d.data() || {}; x.id = d.id; return x; });
      }),
      getDoc(doc(db, 'suggmeta', 'main')).then(function (s) { return s.exists() ? s.data() : null; }).catch(function () { return null; })
    ]).then(function (r) { return { items: r[0], meta: r[1] }; });
  }
  function putAll(coll, rows, onProgress) {
    if (!db || !user) return Promise.reject(new Error('مش مسجل دخول'));
    var list = (rows || []).filter(function (r) { return r && r.id; });
    var chunks = [], size = 200;
    for (var i = 0; i < list.length; i += size) chunks.push(list.slice(i, i + size));
    var sent = 0;
    return chunks.reduce(function (chain, part) {
      return chain.then(function () {
        var batch = writeBatch(db);
        part.forEach(function (r) { batch.set(doc(db, coll, String(r.id)), r); });
        return batch.commit().catch(function (e) {
          var code = (e && (e.code || e.name)) || '';
          throw new Error('القواعد رفضت الكتابة في «' + coll + '»' + (code ? ' (' + code + ')' : '') + (e && e.message ? ' — ' + e.message : ''));
        }).then(function () { sent += part.length; if (onProgress) onProgress(sent, list.length); });
      });
    }, Promise.resolve()).then(function () { return sent; });
  }
  function seedPolicies(rows, onProgress) { return putAll('policies', rows, onProgress); }
  /* توصيات مراجعة MDROs على مستند السياسة نفسه — قراءة كل الأعضاء المعتمدين، وكتابة للمشرف بس (نفس قواعد policies). */
  function savePolicyRecs(id, recs) {
    if (!db || !user) return Promise.reject(new Error('لازم تسجيل دخول'));
    if (!id) return Promise.reject(new Error('كود السياسة مطلوب'));
    var rows = Array.isArray(recs) ? recs : [];
    if (!rows.length) return Promise.reject(new Error('مفيش توصيات'));
    return setDoc(doc(db, 'policies', String(id)), {
      mdroRecs: rows, mdroCount: rows.length,
      mdroUpdatedAt: serverTimestamp(), mdroBy: (user && user.email) || ''
    }, { merge: true }).then(function () { return rows.length; });
  }
  api.savePolicyRecs = savePolicyRecs;
  function seedSuggestions(rows, meta, onProgress) {
    return putAll('suggestions', rows, onProgress).then(function (n) {
      if (!meta) return n;
      return setDoc(doc(db, 'suggmeta', 'main'), meta, { merge: true }).then(function () { return n; });
    });
  }

  /* تقييم المضادات الحيوية: بيانات مرضى على السيرفر بنفس بوابة نصوص السياسات */
  function saveAbx(items) {
    if (!db || !user) return Promise.reject(new Error('مش مسجل دخول'));
    var list = (items || []).filter(function (r) { return r && r.id; });
    if (!list.length) return Promise.resolve(0);
    var chunks = [], size = 200;
    for (var i = 0; i < list.length; i += size) chunks.push(list.slice(i, i + size));
    var sent = 0;
    return chunks.reduce(function (chain, part) {
      return chain.then(function () {
        var batch = writeBatch(db);
        part.forEach(function (r) {
          var body = Object.assign({}, r, {
            facilityId: member.facilityId || '', facilityGov: member.facilityGov || '',
            govId: govKey(member.facilityGov || '')
          });
          batch.set(doc(db, 'abx', String(r.id)), body, { merge: true });
        });
        return batch.commit().catch(function (e) {
          var code = (e && (e.code || e.name)) || '';
          throw new Error('القواعد رفضت الكتابة في «abx»' + (code ? ' (' + code + ')' : '') + (e && e.message ? ' — ' + e.message : ''));
        }).then(function () { sent += part.length; });
      });
    }, Promise.resolve()).then(function () { return sent; });
  }
  function loadAbx() {
    if (canReadTexts()) {
      return getDocs(collection(db, 'abx')).then(function (snap) {
        return snap.docs.map(function (d) { var x = d.data() || {}; x.id = d.id; return x; });
      });
    }
    if (isGov()) {
      var gid = myGovId() || myGovKey();
      return getDocs(query(collection(db, 'abx'), where('govId', '==', String(gid)))).then(function (snap) {
        return snap.docs.map(function (d) { var x = d.data() || {}; x.id = d.id; return x; });
      });
    }
    return Promise.reject(new Error('مش مسجل دخول بحساب معتمد في المنشأة'));
  }
  /* ملخص ترصد شهري لمستشفى واحد — بيتقرا في شاشة المديرية. أرقام مجمعة بس، مفيش أسماء مرضى. */
  function saveSurv(sum) {
    if (!db || !user) return Promise.reject(new Error('مش مسجل دخول'));
    if (!sum || !sum.month) return Promise.reject(new Error('مفيش ملخص'));
    var id = String((member && member.facilityId) || 'fac') + '_' + String(sum.month) + '_' + String(sum.dept || 'all');
    var body = Object.assign({}, sum, {
      id: id,
      facilityId: (member && member.facilityId) || '',
      facilityName: (member && member.facilityName) || '',
      facilityGov: (member && member.facilityGov) || '',
      govId: govKey((member && member.facilityGov) || '')
    });
    return setDoc(doc(db, 'surv', id), body, { merge: true }).then(function () { return id; })
      .catch(function (e) {
        var code = (e && (e.code || e.name)) || '';
        throw new Error('القواعد رفضت الكتابة في «surv»' + (code ? ' (' + code + ')' : '') + (e && e.message ? ' — ' + e.message : ''));
      });
  }
  api.saveSurv = saveSurv;
  api.saveAbx = saveAbx;
  api.loadAbx = loadAbx;
  api.canReadTexts = canReadTexts;
  /* ===== المسح الميداني (نظافة الأيدي) على السيرفر =====
     مستند لكل صفحة، ومعرّفه ثابت (facilityId + pageId) عشان الرفع يتكرر من غير نسخ مكررة. */
  function fieldDocId(facilityId, pageId) { return String(facilityId) + '__' + String(pageId); }

  function pushFieldPages(pages) {
    if (!db || !user) return Promise.reject(new Error('مفيش اتصال'));
    if (!member || member.status !== 'active' || !member.facilityId) return Promise.reject(new Error('مش عضو معتمد'));
    var list = (pages || []).filter(function (p) { return p && p.id && !p.demo; });
    if (!list.length) return Promise.resolve(0);
    var fid = String(member.facilityId), gv = String(member.facilityGov || ''), gid = govKey(gv);
    var chunks = [], size = 200;
    for (var i = 0; i < list.length; i += size) chunks.push(list.slice(i, i + size));
    var sent = 0;
    return chunks.reduce(function (chain, part) {
      return chain.then(function () {
        var batch = writeBatch(db);
        part.forEach(function (p) {
          batch.set(doc(db, 'field', fieldDocId(fid, p.id)), {
            facilityId: fid, facilityGov: gv, govId: gid, kind: 'hygiene',
            pageId: String(p.id), dept: String(p.dept || ''), date: String(p.date || ''),
            cat: String(p.cat || ''), catOther: String(p.catOther || ''),
            assessor: String(p.assessor || ''), rows: Array.isArray(p.rows) ? p.rows.slice(0, 80) : [],
            localTs: Number(p.createdAt || Date.now()), uid: user.uid, updatedAt: serverTimestamp()
          }, { merge: true });
        });
        return batch.commit().then(function () { sent += part.length; });
      });
    }, Promise.resolve()).then(function () { return sent; });
  }

  function loadFieldPages() {
    if (!db || !user) return Promise.reject(new Error('مفيش اتصال'));
    var q;
    if (isGov()) {
      var gid = String(myGovId() || '');
      if (!gid) return Promise.reject(new Error('حسابك مالوش govId'));
      q = query(collection(db, 'field'), where('govId', '==', gid));
    } else if (member && member.status === 'active' && member.facilityId) {
      q = query(collection(db, 'field'), where('facilityId', '==', String(member.facilityId)));
    } else {
      return Promise.reject(new Error('مش عضو معتمد'));
    }
    return getDocs(q).then(function (snap) {
      var out = [];
      snap.forEach(function (d) {
        var x = d.data() || {};
        out.push({
          id: String(x.pageId || d.id), dept: x.dept || '', date: x.date || '', assessor: x.assessor || '',
          cat: x.cat || '', catOther: x.catOther || '',
          rows: Array.isArray(x.rows) ? x.rows : [], createdAt: Number(x.localTs || 0),
          facilityId: x.facilityId || '', fromCloud: true
        });
      });
      out.sort(function (a2, b2) { return Number(a2.createdAt || 0) - Number(b2.createdAt || 0); });
      return out;
    });
  }
  api.memberInfo = function () { return member ? Object.assign({}, member) : null; };
  api.pushFieldPages = pushFieldPages;
  api.loadFieldPages = loadFieldPages;

  /* لوحة المحافظة: كل مستندات المحافظة اللي govId بتاعها مطابق لحساب المديرية */
  function loadGovDashboard() {
    if (!db || !user) return Promise.reject(new Error('مفيش اتصال'));
    if (!isGov()) return Promise.reject(new Error('الشاشة دي لمسؤول المديرية بس'));
    var gid = String(myGovId() || '');
    if (!gid) return Promise.reject(new Error('حسابك مالوش govId — لازم يتحدد من لوحة المشرف'));
    var cols = ['facilities', 'staff', 'rounds', 'training', 'attempts', 'surv'];
    return Promise.all(cols.map(function (name) {
      return getDocs(query(collection(db, name), where('govId', '==', gid)))
        .then(function (s) { return s.docs.map(function (d) { var x = d.data() || {}; x.id = d.id; return x; }); })
        .catch(function () { return []; });
    })).then(function (r) {
      return { govId: gid, facilities: r[0], staff: r[1], rounds: r[2].map(normRound), training: r[3], attempts: r[4] };
    });
  }
  api.loadGovDashboard = loadGovDashboard;
  api.isGov = isGov;
  api.govKey = govKey;
  api.myGovId = myGovId;
  api.loadPolicies = loadPolicies;
  api.loadSuggestions = loadSuggestions;
  api.seedPolicies = seedPolicies;

  /* ===== طبقة مقارنة سياسة المستشفى (المضادات): على السيرفر بس، بنفس بوابة نصوص السياسات.
     المستند suggmeta/amrlayer فيه نسخة كاملة من قاعدة المضادات (amr) وملف المقارنة (policy).
     القواعد بتسمح بقراءته لعضو مفعّل في منشأة الحمام المركزي بس. ===== */
  function loadAmrLayer() {
    if (!db || !user) return Promise.resolve(null);
    return getDoc(doc(db, 'suggmeta', 'amrlayer'))
      .then(function (s) { return s.exists() ? (s.data() || {}) : null; })
      .catch(function () { return null; });
  }
  function saveAmrLayer(payload) {
    if (!db || !user) return Promise.reject(new Error('لازم تسجيل دخول'));
    if (!member || member.status !== 'active') return Promise.reject(new Error('مش عضو معتمد'));
    return setDoc(doc(db, 'suggmeta', 'amrlayer'), {
      v: 1, updatedAt: serverTimestamp(), by: (user && user.email) || '',
      amr: (payload && payload.amr) || null, policy: (payload && payload.policy) || null
    }).then(function () { return true; });
  }
  api.loadAmrLayer = loadAmrLayer;
  api.saveAmrLayer = saveAmrLayer;
  /* دمج ملف اقتراحات مع اللي على السيرفر: بيقرا الموجود، يضيف الجديد، ويحدّث بحقل merge
     عشان أي حقل مش في الملف يفضل زي ما هو. */
  function mergeSuggestions(rows, meta, onProgress) {
    if (!db || !user) return Promise.reject(new Error('مش مسجل دخول'));
    var list = (rows || []).filter(function (r) { return r && r.id; });
    if (!list.length) return Promise.reject(new Error('الملف مفيهوش ولا اقتراح'));
    return getDocs(collection(db, 'suggestions')).then(function (snap) {
      var have = {};
      snap.docs.forEach(function (d) { have[d.id] = 1; });
      var added = 0, updated = 0;
      list.forEach(function (r) { if (have[String(r.id)]) updated++; else added++; });
      var chunks = [], size = 200;
      for (var i = 0; i < list.length; i += size) chunks.push(list.slice(i, i + size));
      var sent = 0;
      return chunks.reduce(function (chain, part) {
        return chain.then(function () {
          var batch = writeBatch(db);
          part.forEach(function (r) { batch.set(doc(db, 'suggestions', String(r.id)), r, { merge: true }); });
          return batch.commit().catch(function (e) {
            var code = (e && (e.code || e.name)) || '';
            throw new Error('القواعد رفضت الكتابة في «suggestions»' + (code ? ' (' + code + ')' : '') + (e && e.message ? ' — ' + e.message : ''));
          }).then(function () { sent += part.length; if (onProgress) onProgress(sent, list.length); });
        });
      }, Promise.resolve()).then(function () {
        if (!meta) return { total: sent, added: added, updated: updated };
        return setDoc(doc(db, 'suggmeta', 'main'), meta, { merge: true }).then(function () {
          return { total: sent, added: added, updated: updated };
        });
      });
    });
  }
  /* علاقات العمل في «التوصيف الوظيفي»: نص داخلي للمستشفى.
     بيتخزن في مستند جوه بوابة النصوص الموجودة أصلاً (suggmeta): قراءة لعضو مفعّل
     في الحمام المركزي بس، وكتابة للمشرف بس — نفس بوابة السياسات والاقتراحات والمضادات.
     مفيش نسخة منه في أي ملف علني، ومش بيتخزن على الجهاز بعد الخروج من الحساب. */
  function loadJdwr() {
    if (!db || !user) return Promise.resolve(null);
    return getDoc(doc(db, 'suggmeta', 'jdwr'))
      .then(function (s) { return s.exists() ? (s.data().values || {}) : {}; })
      .catch(function () { return null; });
  }
  function saveJdwr(values) {
    if (!db || !user) return Promise.reject(new Error('لازم تسجيل دخول'));
    return setDoc(doc(db, 'suggmeta', 'jdwr'), {
      values: values, updatedAt: serverTimestamp(), by: (user && user.email) || ''
    }, { merge: true }).then(function () { return true; });
  }
  api.loadJdwr = loadJdwr;
  api.saveJdwr = saveJdwr;

  /* ===== أسئلة «اسألني»: العضو المعتمد بيسأل، والمشرف (فريق مكافحة العدوى) بيقرا الطابور كله.
     مفيش بيانات مريض هنا: نص السؤال والاسم والفئة والتاريخ وبس. ===== */
  function askId() { return 'qa' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); }
  function pushQuestion(it) {
    if (!db || !user) return Promise.reject(new Error('مفيش اتصال'));
    if (!member || member.status !== 'active') return Promise.reject(new Error('مش عضو معتمد'));
    var id = (it && it.id && /^[A-Za-z0-9_-]{6,60}$/.test(it.id)) ? it.id : askId();
    return setDoc(doc(db, 'askq', String(id)), {
      q: String((it && it.q) || '').slice(0, 2000),
      who: String((it && it.who) || '').slice(0, 80),
      cat: String((it && it.cat) || ''),
      uid: user.uid,
      facilityId: member.facilityId || '',
      facilityGov: member.facilityGov || '',
      govId: govKey(member.facilityGov || ''),
      facilityName: member.facilityName || '',
      status: 'pending',
      localTs: Number((it && it.ts) || Date.now()),
      createdAt: serverTimestamp()
    }, { merge: true }).then(function () { return id; });
  }
  function myQuestions() {
    if (!db || !user) return Promise.resolve([]);
    return getDocs(query(collection(db, 'askq'), where('uid', '==', user.uid)))
      .then(function (snap) { return snap.docs.map(function (d) { var x = d.data() || {}; x.id = d.id; return x; }); })
      .catch(function () { return []; });
  }
  function listQuestions() {
    if (!db || !user) return Promise.resolve([]);
    return getDocs(collection(db, 'askq'))
      .then(function (snap) { return snap.docs.map(function (d) { var x = d.data() || {}; x.id = d.id; return x; }); })
      .catch(function () { return []; });
  }
  function setQuestion(id, patch) {
    if (!db || !user) return Promise.reject(new Error('مفيش اتصال'));
    var body = { updatedAt: serverTimestamp(), by: (user && user.email) || '' };
    if (patch && patch.status) body.status = String(patch.status);
    if (patch && patch.answerRef) body.answerRef = String(patch.answerRef);
    return setDoc(doc(db, 'askq', String(id)), body, { merge: true });
  }
  /* ===== العضو المفتوح: بيسجّل نفسه بالاسم والفئة، ودوره 'open' — أقل صلاحية ممكنة ===== */
  function selfRegisterOpen(name, cat) {
    if (!db || !user) return Promise.reject(new Error('مفيش اتصال'));
    var nm = String(name || '').trim().slice(0, 80);
    if (nm.length < 3) return Promise.reject(new Error('الاسم قصير'));
    return setDoc(doc(db, 'members', user.uid), {
      status: 'active', role: 'open', name: nm, cat: String(cat || '').slice(0, 40),
      facilityId: 'open', facilityKey: 'open', facilityName: 'عضو مفتوح (امتحان)',
      createdAt: serverTimestamp()
    }, { merge: true }).then(function () {
      member = { status: 'active', role: 'open', name: nm, cat: String(cat || ''), facilityId: 'open', facilityName: 'عضو مفتوح (امتحان)' };
      return member;
    });
  }

  /* ===== نتايج امتحانات الأعضاء المفتوحين: العضو بيكتب نتيجته، والمشرف بيقرا الكل ويربطها بمتدرب ===== */
  function pushAttempt(a) {
    if (!db || !user) return Promise.reject(new Error('مفيش اتصال'));
    if (!member || member.status !== 'active') return Promise.reject(new Error('مش عضو معتمد'));
    var id = (a && a.id && /^[A-Za-z0-9_-]{6,60}$/.test(a.id)) ? a.id : ('att' + Date.now().toString(36));
    return setDoc(doc(db, 'attempts', String(id)), {
      uid: user.uid,
      name: String((a && a.name) || (member && member.name) || '').slice(0, 80),
      cat: String((a && a.cat) || (member && member.cat) || ''),
      facilityId: member.facilityId || '',
      track: String((a && a.track) || 'med'),
      examNo: Number((a && a.examNo) || 0),
      size: Number((a && a.size) || 0),
      correct: Number((a && a.correct) || 0),
      pct: (a && typeof a.pct === 'number') ? a.pct : null,
      rows: Array.isArray(a && a.rows) ? a.rows.slice(0, 200) : [],
      staffId: String((a && a.staffId) || ''),
      staffName: String((a && a.staffName) || ''),
      linkedName: String((a && a.staffName) || ''),
      linkedAt: (a && a.staffName) ? serverTimestamp() : null,
      linkedBy: (a && a.staffName) ? ((user && user.email) || '') : '',
      localTs: Number((a && a.ts) || Date.now()),
      createdAt: serverTimestamp()
    }, { merge: true }).then(function () { return id; });
  }
  function myAttempts() {
    if (!db || !user) return Promise.resolve([]);
    return getDocs(query(collection(db, 'attempts'), where('uid', '==', user.uid)))
      .then(function (snap) { return snap.docs.map(function (d) { var x = d.data() || {}; x.id = d.id; return x; }); })
      .catch(function () { return []; });
  }
  function listAttempts() {
    if (!db || !user) return Promise.resolve([]);
    return getDocs(collection(db, 'attempts'))
      .then(function (snap) { return snap.docs.map(function (d) { var x = d.data() || {}; x.id = d.id; return x; }); })
      .catch(function () { return []; });
  }
  /* تأكيد مطابقة محاولة قديمة: بيكتب رقم المتدرب واسمه على المحاولة نفسها بس
     (مش باقي الحقول) — عشان المطابقة تبقى على السيرفر مش على الجهاز. */
  function setAttemptStaff(id, staffId, staffName) {
    if (!db || !user) return Promise.reject(new Error('مفيش اتصال'));
    if (!id || !staffId) return Promise.reject(new Error('بيانات ناقصة'));
    return updateDoc(doc(db, 'attempts', String(id)), {
      staffId: String(staffId),
      staffName: String(staffName || ''),
      linkedName: String(staffName || ''),
      linkedAt: serverTimestamp(),
      linkedBy: (user && user.email) || ''
    });
  }
  function setAttemptLink(id, staffName) {
    if (!db || !user) return Promise.reject(new Error('مفيش اتصال'));
    return setDoc(doc(db, 'attempts', String(id)), {
      linkedName: String(staffName || ''), linkedAt: serverTimestamp(), linkedBy: (user && user.email) || ''
    }, { merge: true });
  }
  /* ===== بنوك الأسئلة: مستند لكل قسم + فهرسين (طبّي / مكافحة عدوى) ===== */
  function bankDocId(track, secId) { return (track === 'ipc' ? 'ipc-' : 'med-') + String(secId); }
  function seedBanks(track, sections, onProgress) {
    if (!db || !user) return Promise.reject(new Error('مفيش اتصال'));
    var list = (sections || []).filter(function (x) { return x && x.id; });
    var ids = [];
    var chain = Promise.resolve();
    list.forEach(function (sec) {
      chain = chain.then(function () {
        var id = bankDocId(track, sec.id);
        ids.push(sec.id);
        return setDoc(doc(db, 'banks', id), {
          track: track, secId: String(sec.id), title: String(sec.title || sec.id || ''),
          type: String(sec.type || ''), instruction: String(sec.instruction || ''),
          items: sec.items || [], count: (sec.items || []).length, updatedAt: serverTimestamp()
        }, { merge: true }).then(function () { if (typeof onProgress === 'function') onProgress(ids.length, list.length); });
      });
    });
    return chain.then(function () {
      return setDoc(doc(db, 'banks', track === 'ipc' ? '_index_ipc' : '_index_med'), {
        track: track, sections: ids, total: list.reduce(function (n, x) { return n + ((x.items || []).length); }, 0),
        updatedAt: serverTimestamp(), by: (user && user.email) || ''
      }, { merge: true });
    }).then(function () { return ids.length; });
  }
  function loadBankIndex(track) {
    if (!db || !user) return Promise.resolve(null);
    return getDoc(doc(db, 'banks', track === 'ipc' ? '_index_ipc' : '_index_med'))
      .then(function (s) { return s.exists() ? (s.data() || null) : null; })
      .catch(function () { return null; });
  }
  function loadBank(track) {
    if (!db || !user) return Promise.resolve(null);
    return loadBankIndex(track).then(function (idx) {
      if (!idx || !Array.isArray(idx.sections) || !idx.sections.length) return null;
      return Promise.all(idx.sections.map(function (secId) {
        return getDoc(doc(db, 'banks', bankDocId(track, secId)))
          .then(function (s) { return s.exists() ? (s.data() || null) : null; })
          .catch(function () { return null; });
      })).then(function (docs) {
        var secs = docs.filter(Boolean).map(function (d) {
          return { id: d.secId, title: d.title || d.secId, type: d.type || '', instruction: d.instruction || '', items: d.items || [] };
        });
        return secs.length ? { sections: secs, at: Date.now(), total: idx.total || 0 } : null;
      });
    }).catch(function () { return null; });
  }
  api.seedBanks = seedBanks;
  api.loadBank = loadBank;
  api.loadBankIndex = loadBankIndex;

  /* ===== مقترحات إضافات السياسات: مستند واحد على السيرفر، قراءة لعضو مفعّل في الحمام، كتابة للمشرف ===== */
  function loadAdditions() {
    if (!db || !user) return Promise.resolve(null);
    return getDoc(doc(db, 'additions', 'main'))
      .then(function (s) { return s.exists() ? (s.data() || null) : null; })
      .catch(function () { return null; });
  }
  function saveAdditions(obj) {
    if (!db || !user) return Promise.reject(new Error('مفيش اتصال'));
    return setDoc(doc(db, 'additions', 'main'), Object.assign({}, obj || {}, { updatedAt: serverTimestamp(), by: (user && user.email) || '' }), { merge: true });
  }
  api.loadAdditions = loadAdditions;
  api.saveAdditions = saveAdditions;

  api.selfRegisterOpen = selfRegisterOpen;
  api.pushAttempt = pushAttempt;
  api.myAttempts = myAttempts;
  api.listAttempts = listAttempts;
  api.setAttemptLink = setAttemptLink;
  api.setAttemptStaff = setAttemptStaff;

  api.pushQuestion = pushQuestion;
  api.myQuestions = myQuestions;
  api.listQuestions = listQuestions;
  api.setQuestion = setQuestion;
  api.isAdmin = function () { return !!(member && member.status === 'active' && member.role === 'admin'); };

  api.mergeSuggestions = mergeSuggestions;
  api.seedSuggestions = seedSuggestions;

  api.pushRound = pushRound;
  api.listRounds = listRounds;
  api.deleteRound = deleteRound;
  api.staffSummary = staffSummary;

  api.boot = boot;
  api.loadMember = loadMember;
  api.requestMembership = requestMembership;
  api.listFacilities = listFacilities;
  api.listGovs = listGovs;
  api.requestGovMembership = requestGovMembership;
  api.saveFacility = saveFacility;
  api.ensureFacility = ensureFacility;
  api.matchFacility = matchFacility;
  api.facilityKey = facilityKey;
  api.facilityIdFor = facilityIdFor;
  api.listMembers = listMembers;
  api.setMember = setMember;
  api.deleteMember = deleteMember;
  api.loadStaff = loadStaff;
  /* ===== محتوى وحدات التدريب على السيرفر (مجموعة unitcontent) ===== */
  function loadUnitContent(facilityId) {
    if (!db || !facilityId) return Promise.resolve([]);
    var q = query(collection(db, 'unitcontent'), where('facilityId', '==', facilityId));
    return getDocs(q).then(function (snap) {
      var out = [];
      snap.forEach(function (d) {
        var x = d.data() || {};
        out.push({ unitId: x.unitId || '', type: x.type || '', url: x.url || '', name: x.name || '',
          updatedAt: x.updatedAt || '', updatedBy: x.updatedBy || '' });
      });
      return out;
    });
  }
  function saveUnitContent(facilityId, unitId, obj) {
    if (!db || !facilityId || !unitId) return Promise.reject(new Error('مفيش اتصال'));
    var m = member || {};
    var gv = String(m.facilityGov || '');
    return setDoc(doc(db, 'unitcontent', String(facilityId) + '__' + String(unitId)), {
      facilityId: String(facilityId), facilityGov: gv, govId: govKey(gv),
      unitId: String(unitId), type: String((obj && obj.type) || ''), url: String((obj && obj.url) || ''),
      name: String((obj && obj.name) || ''),
      updatedAt: new Date().toISOString(), updatedBy: String(m.name || m.email || ''),
      updatedByStaffId: String(m.staffId || ''),
      updatedByUid: (auth && auth.currentUser) ? auth.currentUser.uid : ''
    }, { merge: true });
  }
  api.loadUnitContent = loadUnitContent;
  api.saveUnitContent = saveUnitContent;
  api.myFacility = function () { return (member && member.facilityId) || ''; };
  api.myName = function () { return (member && (member.name || member.email)) || ''; };

  api.loadTraining = loadTraining;
  api.saveTraining = saveTraining;
  api.saveStaffTraining = saveStaffTraining;
  api.pushStaff = pushStaff;
  api.loadStaffAll = loadStaffAll;
  api.saveStaffPrep = saveStaffPrep;
  api.saveOne = saveOne;
  api.staffId = staffId;
  api.member = function () { return member; };
  api.user = function () { return user; };
  api.error = function () { return api.error; };
  /* بعد أي تسجيل دخول أو خروج لازم نقرا مستند العضوية من جديد */
  api.reload = function () {
    return loadMember().then(function (m) { return { user: user, member: m }; })
      .catch(function () { return { user: user, member: null }; });
  };
  api.ready = boot().then(function (u) { return loadMember().then(function (m) { return { user: u, member: m }; }); })
    .catch(function (e) { api.error = String(e && e.message || e); return { user: null, member: null }; });

  window.IPCCloud = api;
})();
