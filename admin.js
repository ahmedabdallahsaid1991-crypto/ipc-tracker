/* IPC tracker — «لوحة المشرف» و«بيانات المنشأة والتعريفات».
   محلي بالكامل: السجل في localStorage، مفيش بريد ولا بيانات حقيقية في ملفات الريبو.
   المزامنة مع Firestore متصممة بس مش مفعّلة (شوف admin_design.md). */
window.IPCAdmin = (function () {
  'use strict';

  var RKEY = 'ipc_admin_registry_v1';
  var FKEY = 'ipc_facility_profile_v1';
  var MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  var KIND_LABEL = {
    hh: 'غسل الأيدى', si: 'الحقن الآمن', at: 'الأساليب', bd: 'الحزم',
    monthly_d: 'مرور شهري — نموذج د', monthly_h: 'مرور شهري — نموذج هـ',
    monthly_units: 'مرور الوحدة الصحية الشهري', iso_fac: 'تقييم عزل — منشأة',
    iso_pat: 'متابعة عزل — مريض', care: 'الرعاية', hygiene: 'نظافة وتطهير الأيدى'
  };
  var state = { view: 'list', fac: null, month: '', q: '' };
  var cloudMembers = null, cloudFacs = null;

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function today() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function dmy(iso) { var p = String(iso || '').split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : ''; }
  function monthLabel(key) {
    var p = String(key || '').split('-');
    if (p.length < 2) return key || '';
    return (MONTHS[Number(p[1]) - 1] || p[1]) + ' ' + p[0];
  }

  /* ---------- السجل (منشآت + حسابات) ---------- */
  function reg() {
    var r = null;
    try { r = JSON.parse(localStorage.getItem(RKEY) || 'null'); } catch (e) { r = null; }
    if (!r || !Array.isArray(r.accounts)) r = { version: 1, ownerUid: '', accounts: [] };
    return r;
  }
  function saveReg(r) { try { localStorage.setItem(RKEY, JSON.stringify(r)); } catch (e) {} }

  function me() {
    try { return (window.IPCAuth && IPCAuth.current && IPCAuth.current()) || null; } catch (e) { return null; }
  }
  function myAccount() {
    var u = me(); if (!u) return null;
    var r = reg();
    for (var i = 0; i < r.accounts.length; i++) if (r.accounts[i].uid === u.uid) return r.accounts[i];
    var cm = (window.IPCCloud && window.IPCCloud.member) ? window.IPCCloud.member() : null;
    if (cm && cm.uid === u.uid) return { uid: cm.uid, email: cm.email || '', facility: cm.facilityName || '', role: cm.role || 'member', status: cm.status || 'pending' };
    return null;
  }
  /* المشرف بيتحدد بهاش إيميله، مش بإيميل صريح — الريبو عام.
     هاش = SHA-256(salt + إيميل صغير الحروف). القايمة الثابتة هنا، وأي إضافة بتتخزن على الجهاز كهاش برضه. */
  var AKEY = 'ipc_admin_allow_v1';
  var SALT = 'ipc-tracker-admin-v1';
  var ADMIN_HASHES = ['8aee0b212776f85d081b3af8f5a3d83d2eb5b2686f25fe6f6343d8cfe5f06d2c'];
  var adminFlag = false;

  function sha256hex(str) {
    try {
      if (window.crypto && window.crypto.subtle && window.TextEncoder) {
        return window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(str)).then(function (buf) {
          var b = new Uint8Array(buf), h = '';
          for (var i = 0; i < b.length; i++) h += ('0' + b[i].toString(16)).slice(-2);
          return h;
        });
      }
    } catch (e) {}
    return Promise.resolve('');
  }
  /* تطبيع واحد في كل حاجة: NFKC + شيل المحارف الخفية + trim + lowercase (UTF-8) */
  function normEmail(email) {
    var v = String(email == null ? '' : email);
    try { if (v.normalize) v = v.normalize('NFKC'); } catch (e) {}
    v = v.replace(/[\u200B-\u200F\uFEFF\u00A0]/g, '');
    return v.trim().toLowerCase();
  }
  function hashOf(email) { return sha256hex(SALT + normEmail(email)); }
  function localHashes() {
    try {
      var l = JSON.parse(localStorage.getItem(AKEY) || '[]');
      return Object.prototype.toString.call(l) === '[object Array]' ? l : [];
    } catch (e) { return []; }
  }
  function allowlist() {
    var env = [];
    try { if (Object.prototype.toString.call(window.IPC_ADMIN_HASHES) === '[object Array]') env = window.IPC_ADMIN_HASHES; } catch (e) {}
    var seen = {}, out = [];
    ADMIN_HASHES.concat(env).concat(localHashes()).forEach(function (x) {
      var v = String(x || '').trim().toLowerCase();
      if (v && !seen[v]) { seen[v] = 1; out.push(v); }
    });
    return out;
  }
  function addAllow(email) {
    return hashOf(email).then(function (h) {
      if (!h) return false;
      var l = localHashes();
      if (l.indexOf(h) < 0) l.push(h);
      try { localStorage.setItem(AKEY, JSON.stringify(l)); } catch (e) {}
      return checkAdmin();
    });
  }
  function isAdmin() { return adminFlag; }
  /* يقارن هاش إيميل الحساب الداخل بقايمة المشرفين، ويضبط الدور */
  function checkAdmin() {
    var u = me();
    if (!u || !u.email) { adminFlag = false; return Promise.resolve(false); }
    return hashOf(u.email).then(function (h) {
      adminFlag = !!h && allowlist().indexOf(h) >= 0;
      if (adminFlag) syncRole();
      return adminFlag;
    });
  }
  function syncRole() {
    var u = me(); if (!u) return null;
    var r = reg(), a = null;
    for (var i = 0; i < r.accounts.length; i++) if (r.accounts[i].uid === u.uid) a = r.accounts[i];
    if (adminFlag) {
      if (!a) { a = { uid: u.uid, email: u.email || '', facility: '', requestedAt: today() }; r.accounts.push(a); }
      a.role = 'admin'; a.status = 'active';
      if (!a.approvedAt) a.approvedAt = today();
      r.ownerUid = u.uid;
      saveReg(r);
    }
    return a;
  }
  function claimAdmin() { return adminFlag; }
  /* أي تسجيل جديد: طلب بانتظار الموافقة على منشأته */
  function requestAccount(facility, email) {
    var u = me(); if (!u) return null;
    var r = reg();
    for (var i = 0; i < r.accounts.length; i++) {
      if (r.accounts[i].uid === u.uid) {
        r.accounts[i].facility = facility || r.accounts[i].facility;
        r.accounts[i].email = email || r.accounts[i].email;
        saveReg(r); return r.accounts[i];
      }
    }
    var a = { uid: u.uid, email: email || u.email || '', facility: facility || '', role: 'facility', status: 'pending', requestedAt: today() };
    r.accounts.push(a); saveReg(r);
    return a;
  }
  function approve(uid) {
    if (!isAdmin()) return false;
    if (cloudReady() && cloudMembers) {
      var target = cloudMembers.filter(function (m) { return m.uid === uid; })[0] || {};
      var fid = target.facilityId || '';
      var fname = target.facilityName || '';
      var finish = function (id, nm) {
        cloudApprove(uid, { status: 'active', approvedAt: today(), facilityId: id || '', facilityName: nm || '' }).catch(function () {});
      };
      var fgov = target.facilityGov || '';
      var m = (window.IPCCloud.matchFacility && fname) ? window.IPCCloud.matchFacility(fname, fgov, cloudFacs || []) : { exact: null, near: [] };
      var pick = m.exact || m.near[0] || null;
      if (pick) finish(pick.id, pick.name || fname);
      else if (!fid && fname && window.IPCCloud.ensureFacility) {
        window.IPCCloud.ensureFacility(fname, fgov).then(function (f) { finish(f.id, f.name); })
          .catch(function () { finish('', fname); });
      } else finish(fid, fname);
      return true;
    }
    var r = reg();
    for (var i = 0; i < r.accounts.length; i++) if (r.accounts[i].uid === uid) {
      r.accounts[i].status = 'active';
      r.accounts[i].approvedAt = today();
      saveReg(r); return true;
    }
    return false;
  }
  function revoke(uid) {
    if (!isAdmin()) return false;
    if (cloudReady() && cloudMembers) { cloudApprove(uid, { status: 'revoked' }).catch(function () {}); return true; }
    var r = reg();
    for (var i = 0; i < r.accounts.length; i++) if (r.accounts[i].uid === uid && r.accounts[i].uid !== r.ownerUid) {
      r.accounts[i].status = 'pending';
      delete r.accounts[i].approvedAt;
      saveReg(r); return true;
    }
    return false;
  }

  /* ---------- السحابة: الأعضاء والمستشفيات على السيرفر ---------- */
  function cloudReady() { return !!(window.IPCCloud && window.IPCCloud.ready); }
  function refreshCloud() {
    if (!cloudReady()) return Promise.resolve();
    /* لازم نقرا العضوية من جديد: ready بتتحسب مرة واحدة وقت تحميل الصفحة، قبل تسجيل الدخول */
    var st = window.IPCCloud.reload ? window.IPCCloud.reload() : window.IPCCloud.ready;
    return st.then(function (r) {
      var m = r && r.member;
      /* المشرف بقى اللي السيرفر بيقوله، مش هاش الإيميل على الجهاز */
      if (m) adminFlag = (m.role === 'admin');
      /* المشرف مبيتقفلش أبدًا: لو حالته على السيرفر اتغيّرت بالغلط نرجّعها active (أول محاولة بس) */
      if (m && m.role === 'admin' && m.status !== 'active' && window.IPCCloud.setMember) {
        try { window.IPCCloud.setMember((window.IPCCloud.user && IPCCloud.user() || {}).uid, { status: 'active' }).catch(function () {}); } catch (e) {}
      }
      if (!m || m.role !== 'admin' || m.status !== 'active') {
        cloudMembers = null; cloudFacs = null;
        return loadDash().then(function () { render(); });
      }
      return Promise.all([window.IPCCloud.listMembers(), window.IPCCloud.listFacilities()]).then(function (res) {
        cloudMembers = res[0] || []; cloudFacs = res[1] || [];
        return loadDash();
      }).then(function () { render(); });
    }).catch(function () { cloudMembers = null; });
  }
  function cloudApprove(uid, patch) {
    if (!cloudReady()) return Promise.reject(new Error('no-cloud'));
    return window.IPCCloud.setMember(uid, patch).then(function () { return refreshCloud(); });
  }
  function addFacility(name, gov) {
    if (!cloudReady() || !name) return Promise.resolve();
    return window.IPCCloud.ensureFacility(String(name).trim(), String(gov || '').trim())
      .then(function () { return refreshCloud(); });
  }

  /* ---------- بيانات المنشأة والتعريفات ---------- */
  function profile() {
    var p = null;
    try { p = JSON.parse(localStorage.getItem(FKEY) || 'null'); } catch (e) { p = null; }
    if (!p) p = { name: '', date: '', member: '' };
    return p;
  }
  function saveProfile(p) {
    p.updatedAt = Date.now();
    try { localStorage.setItem(FKEY, JSON.stringify(p)); } catch (e) {}
  }
  /* نسخة تُحفظ جوه المرور وقت الحفظ — فتعديل البيانات بعد كده مش بيغيّر المحفوظ */
  function coverSnapshot() {
    var p = profile();
    return { name: p.name || '', date: p.date || '', member: p.member || '', stampedAt: today() };
  }

  /* ---------- البيانات المحلية ---------- */
  function records() {
    try { return (window.IPCStore && IPCStore.list ? IPCStore.list() : []) || []; } catch (e) { return []; }
  }
  function pctOf(r) {
    if (r == null) return null;
    if (typeof r.pct === 'number') return r.pct;
    if (r.score && typeof r.score.pct === 'number') return r.score.pct;
    if (r.totals && typeof r.totals.pct === 'number') return r.totals.pct;
    return null;
  }
  function myFacility() {
    var a = myAccount();
    return a && a.facility ? String(a.facility) : '';
  }
  function filtered() {
    var mine = isAdmin() ? '' : myFacility();
    var fac = (state.fac || '').trim();
    var m = state.month || '';
    var q = (state.q || '').trim();
    return records().filter(function (r) {
      if (mine && String(r.hospital || '') !== mine) return false;
      if (m && String(r.date || '').slice(0, 7) !== m) return false;
      if (fac && String(r.hospital || '') !== fac) return false;
      if (q) {
        var hay = [r.hospital, r.department, KIND_LABEL[r.kind] || r.kind, r.date].join(' ');
        if (hay.indexOf(q) < 0) return false;
      }
      return true;
    });
  }
  function facilities() {
    var seen = {}, out = [];
    records().forEach(function (r) {
      var n = String(r.hospital || '').trim();
      if (n && !seen[n]) { seen[n] = 1; out.push(n); }
    });
    var p = profile();
    if (p.name && !seen[p.name]) out.push(p.name);
    if (!isAdmin()) { var mf = myFacility(); return mf ? [mf] : []; }
    return out.sort();
  }
  function lastOf(fac) {
    var rs = records().filter(function (r) { return String(r.hospital || '') === fac; });
    return rs.length ? rs[0] : null;
  }

  /* ---------- الرسم ---------- */
  function pill() {
    var a = myAccount();
    /* المشرف على الجهاز ده: «مشرف — مدخل · مفعل» مش «غير مدخل» */
    if (isAdmin()) {
      var facA = a && a.facility ? ' · ' + esc(a.facility) : '';
      return '<div class="ad-bar"><button type="button" class="ad-exit" data-ad="exit">خروج</button>' +
        '<div class="ad-pill"><b>مشرف</b> — مدخل · مفعل' + facA + '</div></div>';
    }
    var facName = a && a.facility ? a.facility : (profile().name || 'غير مدخل');
    return '<div class="ad-bar"><button type="button" class="ad-exit" data-ad="exit">خروج</button>' +
      '<div class="ad-pill"><b>منشأة</b> — ' + esc(facName) + ' · ' + esc(!a ? '' : (a.status === 'active' ? 'مفعل' : (a.status === 'revoked' ? 'موقوف' : 'بانتظار الموافقة'))) + '</div></div>';
  }

  /* ===== لوحة المستشفيات: بيانات من السيرفر ===== */
  var cloudDash = null, dashBusy = false;
  function dashTargets() {
    if (isAdmin()) {
      return (cloudFacs || []).map(function (f) { return { id: f.id, name: f.name, gov: f.gov }; });
    }
    var m = (window.IPCCloud && window.IPCCloud.member) ? window.IPCCloud.member() : null;
    if (m && m.facilityId) return [{ id: m.facilityId, name: m.facilityName || '', gov: m.facilityGov || '' }];
    return [];
  }
  function loadDash() {
    var C = window.IPCCloud;
    if (!C || !C.staffSummary || !C.listRounds) { cloudDash = []; return Promise.resolve(); }
    var t = dashTargets();
    if (!t.length) { cloudDash = []; return Promise.resolve(); }
    dashBusy = true;
    return Promise.all(t.map(function (f) {
      return Promise.all([
        C.staffSummary(f.id).catch(function () { return null; }),
        C.listRounds(f.id).catch(function () { return null; })
      ]).then(function (r) { return { id: f.id, name: f.name, gov: f.gov, sum: r[0], rounds: r[1] }; });
    })).then(function (rows) {
      cloudDash = rows; dashBusy = false;
    }).catch(function () { cloudDash = []; dashBusy = false; });
  }
  function pctCell(num, den) {
    if (!den) return null;
    return Math.round(num * 1000 / den) / 10;
  }
  function renderDash() {
    var h = '<div class="card ad-card"><h3>المستشفيات <span class="ad-cnt">' + (cloudDash ? cloudDash.length : 0) + '</span></h3>';
    if (cloudDash === null) {
      h += '<div class="ad-empty">بيتحمّل…</div>';
    } else if (!cloudDash.length) {
      h += '<div class="ad-empty">مفيش مستشفيات مسجلة.</div>';
    } else {
      h += '<div class="ad-tbl"><div class="ad-tr ad-th"><span>المستشفى</span><span>على السجل</span><span>التدريب</span><span>آخر مرور / نظافة أيدي / مرور شهري</span></div>';
      cloudDash.forEach(function (r) {
        var sum = r.sum || { total: 0, onDuty: 0, done: 0 };
        var tr = pctCell(sum.done || 0, sum.onDuty || 0);
        var all = r.rounds || [];
        var last = null, lastHh = null, lastMn = null;
        all.forEach(function (x) {
          if (x.kind === 'handhygiene') { if (!lastHh) lastHh = x; }
          else if (String(x.kind || '').indexOf('monthly') === 0) { if (!lastMn) lastMn = x; }
          else { if (!last) last = x; }
        });
        function cell(x, emptyTxt, scale) {
          if (!x) return emptyTxt;
          var hasScore = (typeof x.pct === 'number');
          return esc(dmy(x.date)) + ' \u2014 ' + (hasScore ? x.pct + '\u066a' : '\u2014') +
            (hasScore ? '<small class="ad-scale"> ' + scale + '</small>' : '');
        }
        h += '<div class="ad-tr"><span><b>' + esc(r.name || r.id) + '</b>' + (r.gov ? ' <small>— ' + esc(r.gov) + '</small>' : '') + '</span>' +
          '<span class="ad-mail"><i class="ad-lbl">على السجل: </i>' + esc(String(sum.total || 0)) + '</span>' +
          '<span><i class="ad-lbl">التدريب: </i>' + (tr == null ? '—' : tr + '٪') + '</span>' +
          '<span><i class="ad-lbl">آخر مرور: </i>' + cell(last, 'مفيش مرورات لسه', 'نعم ÷ (نعم+لا)') + '</span>' +
          '<span><i class="ad-lbl">آخر تقييم نظافة أيدي: </i>' + cell(lastHh, 'مفيش تقييم نظافة أيدي لسه', '2 / 1 / 0') + '</span>' +
          '<span><i class="ad-lbl">آخر مرور شهري: </i>' + cell(lastMn, 'مفيش مرور شهري لسه', '4 / 2 / 0') + '</span></div>';
      });
      h += '</div>';
      h += '<div class="ad-note">النسبة في كل خانة = المكتسب ÷ المتاح × 100، و NA بره المقام خالص. درجات كل نموذج مكتوبة جنب خانته. الخانة اللي ملهاش مقام بتطلع «—».</div>';
    }
    return h + '</div>';
  }

  function renderList() {
    var r = reg(), u = me();
    var accts = cloudMembers ? cloudMembers.map(function (m) {
      return { uid: m.uid, email: m.email || '', facility: m.facilityName || m.facilityId || '', facilityId: m.facilityId || '',
        role: m.role || 'member', status: m.status || 'pending', requestedAt: m.requestedAt || '', approvedAt: m.approvedAt || '' };
    }) : r.accounts;
    if (!u) return '<div class="card ad-card">لازم تسجيل دخول الأول.</div>';
    var pending = accts.filter(function (a) { return a.status === 'pending'; });
    var active = accts.filter(function (a) { return a.status === 'active'; });

    var html = '<div class="ad-head"><h2>لوحة المشرف</h2><p>الموافقة على حسابات المنشآت والاطلاع على بيانات أي منشأة</p></div>' + pill();
    if (isAdmin()) {
      html += '<div class="card ad-card"><h3>إيميلات المشرف</h3>' +
        '<div class="ad-note">المشرف الأساسي محدد جوه التطبيق بهاش إيميله (مش الإيميل نفسه). إيميلات إضافية على الجهاز: <b>' + localHashes().length + '</b></div>' +
        '<input id="adAllowMail" class="ad-inp" placeholder="إضافة إيميل مشرف تاني" inputmode="email" dir="ltr" style="margin-top:8px">' +
        '<button type="button" class="btn" data-ad="addAllow" style="width:100%;margin-top:8px">إضافة</button></div>';
    }

    if (!myAccount()) {
      html += '<div class="card ad-card"><h3>سجّل منشأتك</h3><p style="margin:4px 0 8px;font-size:12.5px;color:#5b6b6b">اسم المنشأة بيتبعت للمشرف للموافقة، وبعدها بس تظهر بياناتها.</p>' +
        '<label class="ad-fld"><span>اسم المنشأة الصحية</span><input id="adRegName" class="ad-inp" placeholder="مستشفى / وحدة صحية"></label>' +
        '<label class="ad-fld"><span>البريد الإلكتروني للحساب</span><input id="adRegMail" class="ad-inp" value="' + esc((me() || {}).email || '') + '"></label>' +
        '<button type="button" class="btn" data-ad="reqAcc" style="width:100%">إرسال طلب الموافقة</button></div>';
    }

    if (!isAdmin()) {
      var mineA = myAccount();
      html += '<div class="card ad-card"><h3>حالة حسابك</h3><div class="ad-note">' + (mineA ? (mineA.status === 'active' ? 'حسابك مفعّل ومربوط على منشأة: ' + esc(mineA.facility || '—') : (mineA.status === 'revoked' ? 'حسابك موقوف. كلّم مشرف المنشأة.' : 'حسابك بانتظار موافقة المشرف.')) : 'سجّل منشأتك من الكارت اللي فوق.') + '</div></div>';
    }
    if (isAdmin()) html += '<div class="card ad-card"><h3>طلبات بانتظار الموافقة <span class="ad-cnt">' + pending.length + '</span></h3>';
    if (isAdmin() && !pending.length) html += '<div class="ad-empty">مفيش طلبات بانتظار الموافقة.</div>';
    else {
      html += '<div class="ad-tbl"><div class="ad-tr ad-th"><span>الاسم والمنشأة</span><span>البريد الإلكتروني</span><span>تاريخ الطلب</span><span></span></div>';
      pending.forEach(function (a) {
        var typed = a.facility || '';
        var typedGov = a.facilityGov || '';
        var mm = (window.IPCCloud && window.IPCCloud.matchFacility) ? window.IPCCloud.matchFacility(typed, typedGov, cloudFacs || []) : { exact: null, near: [] };
        html += '<div class="ad-tr"><span>' + (a.name ? '<b>' + esc(a.name) + '</b><br>' : '') + '<b>' + esc(typed || '—') + '</b>' + (typedGov ? ' <small>— ' + esc(typedGov) + '</small>' : '') +
            (mm.exact ? '<br><small style="color:#0f6b3f">موجودة بالفعل — هيتضاف على: ' + esc(mm.exact.name || '') + (mm.exact.gov ? ' — ' + esc(mm.exact.gov) : '') + '</small>'
              : (mm.near.length ? '<br><small style="color:#8a5a12">قريب من: ' + esc(mm.near.map(function (f) { return (f.name || '') + (f.gov ? ' — ' + f.gov : ''); }).join(' / ')) + ' — لو هي، اربطه بيها من الاختيار تحت</small>'
                                : '<br><small style="color:#8a5a12">مستشفى جديدة — هتتضاف بالموافقة</small>')) +
            (isAdmin() && cloudFacs && cloudFacs.length
              ? '<br><select class="ad-inp" data-ad="setFac" data-uid="' + esc(a.uid) + '"><option value="">— اربطه بمستشفى موجود —</option>' + cloudFacs.map(function (f) {
                  return '<option value="' + esc(f.id) + '"' + (f.id === a.facilityId ? ' selected' : '') + '>' + esc(f.name || f.id) + '</option>';
                }).join('') + '</select>'
              : '') + '</span><span class="ad-mail"><i class="ad-lbl">البريد: </i>' + esc(a.email || '—') + '</span><span class="ad-date"><i class="ad-lbl">تاريخ الطلب: </i>' + esc(dmy(a.requestedAt)) + '</span>' +
          '<span>' + (isAdmin() ? '<button type="button" class="btn ad-ok" data-ad="approve" data-uid="' + esc(a.uid) + '">قبول</button>' +
            ' <button type="button" class="ad-rev" data-ad="revoke" data-uid="' + esc(a.uid) + '">رفض</button>' : '<span class="ad-wait">بانتظار المشرف</span>') + '</span></div>';
      });
      html += '</div>';
    }
    html += '</div>';

    if (isAdmin() && cloudMembers) {
      html += '<div class="card ad-card"><h3>المستشفيات <span class="ad-cnt">' + (cloudFacs ? cloudFacs.length : 0) + '</span></h3>' +
        '<div class="ad-note">كل عضو معتمد بيشوف سجل مستشفاه بس. ضيف المستشفيات هنا، وبعدها تقدر تحوّل أي عضو لمستشفاه من الجدول.</div>' +
        ((cloudFacs && cloudFacs.length) ? '<div class="ad-tbl">' + cloudFacs.map(function (f) {
          return '<div class="ad-tr"><span>' + esc(f.name || '') + '</span><span class="ad-mail">' + esc(f.gov || '—') + '</span><span></span><span></span></div>';
        }).join('') + '</div>' : '<div class="ad-empty">مفيش مستشفيات مسجلة.</div>') +
        '<input id="adNewFac" class="ad-inp" placeholder="اسم مستشفى جديد" style="margin-top:8px">' +
        '<input id="adNewGov" class="ad-inp" placeholder="المحافظة" style="margin-top:8px">' +
        '<button type="button" class="btn" data-ad="addFac" style="width:100%;margin-top:8px">إضافة مستشفى</button></div>';
    }
    if (isAdmin()) html += '<div class="card ad-card"><h3>المنشآت المفعلة <span class="ad-cnt">' + active.length + '</span></h3>';
    if (isAdmin() && !active.length) html += '<div class="ad-empty">مفيش منشآت مفعلة.</div>';
    else {
      html += '<div class="ad-tbl"><div class="ad-tr ad-th"><span>اسم المنشأة</span><span>البريد الإلكتروني</span><span>الدور</span><span></span></div>';
      active.forEach(function (a) {
        html += '<div class="ad-tr"><span>' + esc(a.facility || '—') + '</span><span class="ad-mail">' + esc(a.email || '—') + '</span><span>' + (a.role === 'admin' ? 'مشرف' : 'منشأة') + '</span>' +
          '<span><button type="button" class="btn ad-open" data-ad="fac" data-fac="' + esc(a.facility || '') + '">بياناتها</button>' +
          (isAdmin() && a.role !== 'admin' ? ' <button type="button" class="ad-rev" data-ad="revoke" data-uid="' + esc(a.uid) + '">إيقاف</button>' : '') + '</span></div>';
      });
      html += '</div>';
    }
    html += '</div>';

    /* لوحة المستشفيات — من السيرفر */
    html += renderDash();
    html += '</div>';
    return html;
  }

  function renderFacility() {
    var p = profile();
    var f = function (id, label, val, ph, area) {
      return '<label class="ad-fld"><span>' + label + '</span>' +
        (area ? '<textarea id="' + id + '" rows="2" class="ad-inp" placeholder="' + ph + '">' + esc(val) + '</textarea>'
          : '<input id="' + id + '" class="ad-inp" value="' + esc(val) + '" placeholder="' + ph + '">') + '</label>';
    };
    return '<div class="ad-head"><h2>بيانات المنشأة والتعريفات</h2><p>بيانات الغلاف، التعريفات، ودليل المعدلات</p></div>' + pill() +
      '<div class="card ad-card"><h3>بيانات المنشأة والتقرير</h3>' +
      f('fpName', 'اسم المنشأة', p.name, 'مستشفى / وحدة صحية') +
      f('fpDate', 'التاريخ', p.date, 'YYYY-MM-DD') +
      f('fpMember', 'اسم عضو الفريق', p.member, 'اسم عضو فريق مكافحة العدوى') +
      '<div class="ad-note">البيانات دي بتتكتب مرة واحدة، وبتنزل تلقائي على غلاف كل استمارة وتقرير جديد. تعديلها هنا بيسري على الجاي بس، والمرورات المحفوظة بتفضل بغلافها القديم.</div>' +
      '<button type="button" class="btn" data-ad="saveProfile" style="width:100%;margin-top:8px">حفظ البيانات</button>' +
      '</div>';
  }

  function hostFor() { return $(state.view === 'facility' ? 'adFacRoot' : 'adRoot'); }
    /* لوحة التشخيص اتشالت: مفيش إيميل ولا هاش ولا حالة داخلية بتتعرض في الواجهة */

  function render() {
    var host = hostFor(); if (!host) return;
    host.innerHTML = state.view === 'facility' ? renderFacility() : renderList();
    bind();
  }
  function bind() {
    var host = hostFor(); if (!host) return;
    host.querySelectorAll('[data-ad]').forEach(function (b) {
      b.addEventListener('click', function () {
        var a = b.getAttribute('data-ad');
        if (a === 'addAllow') {
          var v = ($('adAllowMail') || {}).value || '';
          if (String(v).indexOf('@') > 0) { addAllow(v).then(function () { render(); }); }
          else { alert('اكتب إيميل صح'); }
        }
        else if (a === 'reqAcc') { requestAccount(($('adRegName') || {}).value || '', ($('adRegMail') || {}).value || ''); render(); }
        else if (a === 'approve') { approve(b.getAttribute('data-uid')); render(); }
        else if (a === 'addFac') { addFacility(($('adNewFac') || {}).value || '', ($('adNewGov') || {}).value || '').then(render); }
        else if (a === 'revoke') { revoke(b.getAttribute('data-uid')); render(); }
        else if (a === 'fac') { state.fac = b.getAttribute('data-fac') || ''; state.view = 'list'; render(); }
        else if (a === 'exit') { try { IPCAuth.signOut(); } catch (e) {} location.reload(); }
        else if (a === 'saveProfile') {
          saveProfile({
            name: ($('fpName') || {}).value || '', date: ($('fpDate') || {}).value || '',
            member: ($('fpMember') || {}).value || ''
          });
          var m = $('adMsg');
          if (m) { m.textContent = 'اتحفظت.'; m.style.display = 'block'; setTimeout(function () { m.style.display = 'none'; }, 2200); }
        }
      });
    });
    var mm = $('adMonth'); if (mm) mm.addEventListener('change', function () { state.month = mm.value; render(); });
    var ff = $('adFac'); if (ff) ff.addEventListener('change', function () { state.fac = ff.value; render(); });
    var sf = document.querySelectorAll('[data-ad="setFac"]');
    for (var si = 0; si < sf.length; si++) {
      sf[si].addEventListener('change', function (ev) {
        var el = ev.target, uid = el.getAttribute('data-uid'), fid = el.value;
        var nm = el.options[el.selectedIndex] ? el.options[el.selectedIndex].textContent : '';
        if (cloudReady()) cloudApprove(uid, { facilityId: fid, facilityName: nm }).catch(function () {});
      });
    }
  }

  try {
    window.addEventListener('ipc-auth', function () {
      try { checkAdmin().then(function () { if ($('adRoot') && state.view === 'list') render(); if ($('adFacRoot') && state.view === 'facility') render(); }); } catch (e) {}
    });
  } catch (e) {}

  return {
    open: function () {
      state.view = 'list';
      return refreshCloud().then(function () {
        if (adminFlag) return true;
        return checkAdmin();
      }).then(render).catch(function () { return checkAdmin().then(render); });
    },
    openFacility: function () { state.view = 'facility'; return checkAdmin().then(render); },
    allowlist: allowlist,
    addAllow: addAllow,
    hashOf: hashOf,
    normEmail: normEmail,
    checkAdmin: checkAdmin,
    syncRole: syncRole,
    cover: coverSnapshot,
    profile: profile,
    saveProfile: saveProfile,
    isAdmin: isAdmin,
    myAccount: myAccount,
    requestAccount: requestAccount,
    claimAdmin: claimAdmin
  };
})();
