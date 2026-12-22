/* IPC tracker — سجل المنشآت: محافظة ← مستشفيات + استيراد الـseed.
   القراءة: كل مسجل دخول. الكتابة والاستيراد: المشرف بس — والقواعد هي الحماية على السيرفر. */
window.IPCFacReg = (function () {
  'use strict';
  var SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
  var fns = null;
  var state = { govs: [], facs: [], loading: true, err: '', msg: '', gov: '__all__', importing: false };

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function styles() {
    if (document.getElementById('fr-css')) return;
    var st = document.createElement('style'); st.id = 'fr-css';
    st.textContent = [
      '.fr-case{display:block;padding:10px 0;border-bottom:1px solid #eef3f6}',
      '.fr-nm{display:block;font-size:14px;line-height:1.7}',
      '.fr-bdg{display:inline-block;white-space:nowrap;font-size:10px;font-weight:700;padding:2px 7px;border-radius:99px;margin-inline-start:6px;vertical-align:2px}',
      '.fr-bdg.ok{background:#e6f4f1;color:#0f766e}',
      '.fr-bdg.no{background:#fdf3e3;color:#8a5a12}',
      '.fr-meta{display:block;font-size:11.5px;color:#6b7b84;line-height:1.8;margin-top:3px}'
    ].join('');
    document.head.appendChild(st);
  }
  function isAdmin() { try { var m = window.IPCCloud && IPCCloud.member && IPCCloud.member(); return !!(m && m.status === 'active' && m.role === 'admin'); } catch (e) { return false; } }
  function norm(s) { return String(s || '').replace(/\s+/g, ' ').trim(); }

  /* تطبيع عربي بسيط: بيمنع تكرار «الضبعة/الضبعه» و«الحمام المركزي/مستشفى الحمام المركزي». */
  function arNorm(s) {
    return String(s || '').replace(/[\u064B-\u0652\u0640]/g, '')
      .replace(/[\u0623\u0625\u0622\u0671]/g, '\u0627').replace(/\u0629/g, '\u0647').replace(/\u0649/g, '\u064A')
      .replace(/[^\u0621-\u064A0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  }
  function toks(s) { return arNorm(s).split(' ').filter(Boolean); }
  function subset(a, b) { var bb = b.slice(); for (var i = 0; i < a.length; i++) { var j = bb.indexOf(a[i]); if (j < 0) return false; bb.splice(j, 1); } return true; }

  function sdk() {
    if (fns) return Promise.resolve(fns);
    return Promise.all([import(SDK + 'firebase-app.js'), import(SDK + 'firebase-firestore.js')]).then(function (m) {
      var app = m[0].initializeApp(window.IPC_FIREBASE_CONFIG);
      fns = {
        db: m[1].getFirestore(app), doc: m[1].doc, setDoc: m[1].setDoc,
        collection: m[1].collection, getDocs: m[1].getDocs, serverTimestamp: m[1].serverTimestamp,
        writeBatch: m[1].writeBatch
      };
      return fns;
    });
  }

  function load() {
    state.loading = true; render();
    return sdk().then(function (f) {
      return Promise.all([f.getDocs(f.collection(f.db, 'govs')), f.getDocs(f.collection(f.db, 'facilities'))]).then(function (r) {
        var govs = [], facs = [];
        r[0].forEach(function (d) { govs.push(Object.assign({ id: d.id }, d.data())); });
        r[1].forEach(function (d) { facs.push(Object.assign({ id: d.id }, d.data())); });
        govs.sort(function (a, b) { return String(a.name).localeCompare(String(b.name), 'ar'); });
        facs.sort(function (a, b) { return String(a.name).localeCompare(String(b.name), 'ar'); });
        state.govs = govs; state.facs = facs; state.loading = false; state.err = ''; render();
      });
    }).catch(function (e) { state.loading = false; state.err = 'مش قادر أحمّل سجل المنشآت: ' + String(e && e.code || e); render(); });
  }

  function addGov(name) {
    var nm = norm(name); if (!nm) return Promise.resolve();
    return sdk().then(function (f) {
      return f.setDoc(f.doc(f.db, 'govs', nm), { name: nm, createdAt: f.serverTimestamp() }, { merge: true });
    }).then(function () { state.msg = 'اتضافت المحافظة: ' + nm; return load(); });
  }

  function addFacility(govName, name) {
    var nm = norm(name); if (!nm || !govName) return Promise.resolve();
    var id = govName + '__' + nm;
    return sdk().then(function (f) {
      return f.setDoc(f.doc(f.db, 'facilities', id), {
        name: nm, gov: govName, govId: govName, key: id, createdAt: f.serverTimestamp()
      }, { merge: true });
    }).then(function () { state.msg = 'اتضاف المستشفى: ' + nm + ' تحت ' + govName; return load(); });
  }

  /* استيراد الـseed: مفتاح (محافظة + اسم منزوع اللقب) يمنع التكرار، والصف الموجود بيتحدّث.
     ولو المستشفى متسجل قبل كده من التطبيق بمعرّف تاني (زي el-hamam-markazi)، بيتحدّث هو نفسه
     بدل ما يتعمل صف مكرر — عشان تسجيلات الأعضاء القديمة تفضل مربوطة بنفس المستشفى. */
  function importSeed() {
    if (state.importing) return Promise.resolve();
    state.importing = true; state.msg = 'بيستورد…'; render();
    var plan = [], drop = [], govNames = [], merged = 0;
    return fetch('./fac-seed.json?t=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('seed ' + r.status); return r.json(); })
      .then(function (seed) {
        govNames = (seed.govs || []).slice();
        var rows = (seed.facilities || []).slice();
        return sdk().then(function (f) {
          return f.getDocs(f.collection(f.db, 'facilities')).then(function (snap) {
            var ids = {}, seedKeys = {};
            rows.forEach(function (x) { seedKeys[x.key] = 1; });
            var legacy = [];
            snap.forEach(function (d) {
              ids[d.id] = 1;
              if (!seedKeys[d.id]) legacy.push(Object.assign({ id: d.id }, d.data() || {}));
            });
            rows.forEach(function (x) {
              var gv = arNorm(x.gov), nt = toks(x.norm || x.name);
              var hits = legacy.filter(function (L) {
                if (arNorm(L.gov || L.govId || '') !== gv) return false;
                var lt = toks(L.name);
                if (!lt.length) return false;
                return subset(lt, nt) || subset(nt, lt);
              });
              if (hits.length === 1) {
                plan.push({ id: hits[0].id, row: x, legacy: true });
                if (ids[x.key] && x.key !== hits[0].id) drop.push(x.key);
              } else {
                plan.push({ id: x.key, row: x, legacy: false });
              }
            });
            return f;
          });
        });
      })
      .then(function (f) {
        var wrote = 0;
        function chunk(arr, n) { var o = []; for (var i = 0; i < arr.length; i += n) o.push(arr.slice(i, i + n)); return o; }
        return chunk(govNames, 400).reduce(function (p, part) {
          return p.then(function () {
            var b = f.writeBatch(f.db);
            part.forEach(function (g) { b.set(f.doc(f.db, 'govs', g), { name: g, createdAt: f.serverTimestamp() }, { merge: true }); });
            return b.commit();
          });
        }, Promise.resolve()).then(function () {
          return chunk(plan, 400).reduce(function (p, part) {
            return p.then(function () {
              var b = f.writeBatch(f.db);
              part.forEach(function (it) {
                var x = it.row;
                var payload = {
                  gov: x.gov, govId: x.gov, type: x.type || '', authority: x.authority || '',
                  address: x.address || '', phone: x.phone || '', lat: x.lat, lon: x.lon,
                  source: x.source || '', sourceDate: x.sourceDate || '',
                  verified: !!x.verified, verifiedLabel: x.verifiedLabel || '',
                  seedKey: x.key, importedAt: f.serverTimestamp()
                };
                /* الاسم المعروض بييجي من الـseed دايمًا (قرار أحمد: توحيد الأسماء)،
                   والـid القديم بيفضل زي ما هو عشان حسابات الأعضاء وبياناتهم ما تتكسرش. */
                payload.name = x.name; payload.norm = x.norm;
                if (it.legacy) { merged++; } else { payload.key = x.key; }
                b.set(f.doc(f.db, 'facilities', it.id), payload, { merge: true });
                wrote++;
              });
              return b.commit();
            });
          }, Promise.resolve());
        }).then(function () {
          if (!drop.length) return;
          var b = f.writeBatch(f.db);
          drop.forEach(function (id) { b.delete(f.doc(f.db, 'facilities', id)); });
          return b.commit();
        }).then(function () {
          state.importing = false;
          state.msg = 'خلص الاستيراد: ' + wrote + ' مستشفى في ' + govNames.length + ' محافظة' +
            (merged ? ' — منهم ' + merged + ' كانوا مسجلين قبل كده فاتحدّثوا بدل ما يتكرروا' : '') +
            (drop.length ? '، وشيلت ' + drop.length + ' صف مكرر' : '') + '.';
          return load();
        });
      })
      .catch(function (e) {
        state.importing = false;
        state.msg = '';
        state.err = 'الاستيراد وقف: ' + String(e && e.code || e && e.message || e);
        render();
      });
  }

  function counts() {
    var byGov = {};
    (state.facs || []).forEach(function (f) {
      var g = f.gov || f.govId || '';
      byGov[g] = (byGov[g] || 0) + 1;
    });
    return byGov;
  }

  function render() {
    var root = $('facRoot'); if (!root) return;
    styles();
    var adm = isAdmin();
    var byGov = counts();
    var govs = state.govs || [], facs = state.facs || [];
    var h = '<div class="card sv-block"><div class="sv-bh">سجل المنشآت</div>' +
      '<div class="hint">محافظة ← مستشفيات. العضو بيتقفل على مستشفاه، والمشرف بيشوف الكل. المحافظة حقل تنظيمي للتصفية، والمستشفى هو اللي بيتخزن على العضو وعلى التسجيلة.</div>' +
      '<div class="sv-tbl" style="margin-top:8px"><div class="sv-tr"><span>محافظات</span><span class="num">' + govs.length + '</span></div>' +
      '<div class="sv-tr"><span>مستشفيات</span><span class="num">' + facs.length + '</span></div>' +
      '<div class="sv-tr"><span>موثّق رسميًا</span><span class="num">' + facs.filter(function (x) { return x.verified; }).length + '</span></div></div></div>';
    if (state.err) h += '<div class="card sv-block" style="color:#b45309">' + esc(state.err) + '</div>';
    if (state.msg) h += '<div class="card sv-block" style="color:#0f766e">' + esc(state.msg) + '</div>';

    if (adm) {
      h += '<div class="card sv-block"><div class="sv-bh">استيراد سجل المنشآت</div>' +
        '<div class="hint">بيقرأ <b>fac-seed.json</b> (الصفوف الرسمية + كل صفوف مطروح) ويكتبه على السيرفر. المفتاح (محافظة + اسم منزوع اللقب) بيمنع التكرار، فلو ضغطته تاني بيحدّث بس.</div>' +
        '<button class="btn btn-primary" type="button" data-fr-import="1" style="width:100%"' + (state.importing ? ' disabled' : '') + '>' + (state.importing ? 'بيستورد…' : 'استيراد سجل المنشآت') + '</button></div>';
      h += '<div class="card sv-block"><div class="sv-bh">إضافة محافظة</div>' +
        '<div class="fld"><label>اسم المحافظة</label><input id="fr-gov" type="text" placeholder="مثال: مطروح"></div>' +
        '<button class="btn" type="button" data-fr-addgov="1" style="width:100%">أضف المحافظة</button></div>';
    }

    if (state.loading) { h += '<div class="card sv-block">بيتحمّل…</div>'; root.innerHTML = h; return; }

    /* فلتر المحافظة */
    var all = govs.map(function (g) { return g.name; });
    (facs || []).forEach(function (f) { var g = f.gov || ''; if (g && all.indexOf(g) < 0) all.push(g); });
    all.sort(function (a, b) { return String(a).localeCompare(String(b), 'ar'); });
    h += '<div class="chips" style="margin-bottom:8px"><button class="chip-btn' + (state.gov === '__all__' ? ' on' : '') + '" type="button" data-fr-gov="__all__">كل المحافظات (' + facs.length + ')</button>' +
      all.map(function (g) {
        var n = (byGov[g] || 0);
        return '<button class="chip-btn' + (state.gov === g ? ' on' : '') + '" type="button" data-fr-gov="' + esc(g) + '">' + esc(g) + ' (' + n + ')</button>';
      }).join('') + '</div>';

    var shownGovs = state.gov === '__all__' ? all : all.filter(function (g) { return g === state.gov; });
    if (!all.length) h += '<div class="card sv-block"><div class="hint">مفيش محافظات مسجلة لسه — اضغط «استيراد سجل المنشآت».</div></div>';

    shownGovs.forEach(function (g) {
      var mine = (facs || []).filter(function (x) { return (x.gov || x.govId) === g; });
      var gd = govs.filter(function (x) { return x.name === g; })[0];
      h += '<div class="card sv-block"><div class="sv-bh">' + esc(g) + ' <small style="font-weight:400;color:#6b7b84">' + mine.length + ' مستشفى</small></div>';
      if (!mine.length) h += '<div class="hint">مفيش مستشفيات تحت المحافظة دي.</div>';
      mine.forEach(function (f) {
        var meta = [f.type, f.authority].filter(Boolean).join(' · ');
        h += '<div class="fr-case"><span class="fr-nm"><b>' + esc(f.name) + '</b>' +
          (f.verified ? '<span class="fr-bdg ok">✓ رسمي</span>' : '<span class="fr-bdg no">غير موثّق</span>') + '</span>' +
          (meta ? '<span class="fr-meta">' + esc(meta) + '</span>' : '') +
          (f.phone ? '<span class="fr-meta">☎ <span dir="ltr">' + esc(f.phone) + '</span></span>' : '') + '</div>';
      });
      if (adm && gd) {
        h += '<div class="fld" style="margin-top:8px"><label>إضافة مستشفى تحت ' + esc(g) + '</label><input id="fr-fac-' + esc(gd.id) + '" type="text" placeholder="اسم المستشفى"></div>' +
          '<button class="btn" type="button" data-fr-addfac="' + esc(g) + '" data-fr-input="fr-fac-' + esc(gd.id) + '" style="width:100%">أضف المستشفى</button>';
      }
      h += '</div>';
    });
    root.innerHTML = h;
  }

  function bind() {
    if (bind.done) return;
    bind.done = true;
    document.addEventListener('click', function (e) {
      var t = e.target.closest ? e.target.closest('[data-fr-import],[data-fr-addgov],[data-fr-addfac],[data-fr-gov]') : null;
      if (!t) return;
      if (t.hasAttribute('data-fr-import')) { importSeed(); return; }
      if (t.hasAttribute('data-fr-gov')) { state.gov = t.getAttribute('data-fr-gov'); render(); return; }
      if (t.hasAttribute('data-fr-addgov')) { var g = $('fr-gov'); addGov(g ? g.value : ''); return; }
      var el = $(t.getAttribute('data-fr-input') || '');
      addFacility(t.getAttribute('data-fr-addfac'), el ? el.value : '');
    });
  }

  function reveal() {
    try {
      if (!isAdmin()) return;
      var b = document.getElementById('nav-facreg');
      if (b) b.style.display = '';
    } catch (e) {}
  }

  window.addEventListener('ipc-auth', reveal);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', reveal);
  else setTimeout(reveal, 800);

  return { load: load, render: render, reveal: reveal, importSeed: importSeed, init: function () { bind(); reveal(); return load(); } };
})();
