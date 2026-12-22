/* IPC tracker — سجل المنشآت: محافظة ← مستشفيات. شاشة للمشرف يضيف من غير كود.
   القراءة: كل مسجل دخول يشوف المحافظات والمستشفيات. الكتابة: المشرف بس — والقواعد هي الحماية على السيرفر. */
window.IPCFacReg = (function () {
  'use strict';
  var SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
  var fns = null, state = { govs: [], facs: [], loading: true, err: '', msg: '' };
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function isAdmin() { try { var m = window.IPCCloud && IPCCloud.member && IPCCloud.member(); return !!(m && m.status === 'active' && m.role === 'admin'); } catch (e) { return false; } }
  function norm(s) { return String(s || '').replace(/\s+/g, ' ').trim(); }

  function sdk() {
    if (fns) return Promise.resolve(fns);
    return Promise.all([import(SDK + 'firebase-app.js'), import(SDK + 'firebase-firestore.js')]).then(function (m) {
      var app = m[0].initializeApp(window.IPC_FIREBASE_CONFIG);
      fns = { db: m[1].getFirestore(app), doc: m[1].doc, setDoc: m[1].setDoc,
              collection: m[1].collection, getDocs: m[1].getDocs, serverTimestamp: m[1].serverTimestamp };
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
    var id = nm + '__' + govName;
    return sdk().then(function (f) {
      return f.setDoc(f.doc(f.db, 'facilities', id), { name: nm, gov: govName, govId: govName, key: id, createdAt: f.serverTimestamp() }, { merge: true });
    }).then(function () { state.msg = 'اتضاف المستشفى: ' + nm + ' تحت ' + govName; return load(); });
  }

  function render() {
    var root = $('facRoot'); if (!root) return;
    var adm = isAdmin();
    var h = '<div class="card sv-block"><div class="sv-bh">سجل المنشآت</div>' +
      '<div class="hint">محافظة ← مستشفيات. العضو بيتقفل على مستشفاه، والمشرف بيشوف الكل. المحافظة حقل تنظيمي للتصفية، والمستشفى هو اللي بيتخزن على العضو وعلى التسجيلة.</div></div>';
    if (state.err) h += '<div class="card sv-block" style="color:#b45309">' + esc(state.err) + '</div>';
    if (state.msg) h += '<div class="card sv-block" style="color:#0f766e">' + esc(state.msg) + '</div>';
    if (state.loading) { h += '<div class="card sv-block">بيتحمّل…</div>'; root.innerHTML = h; return; }
    if (adm) {
      h += '<div class="card sv-block"><div class="sv-bh">إضافة محافظة</div>' +
        '<div class="fld"><label>اسم المحافظة</label><input id="fr-gov" type="text" placeholder="مثال: مطروح"></div>' +
        '<button class="btn btn-primary" type="button" data-fr-addgov="1" style="width:100%">أضف المحافظة</button></div>';
    }
    var govs = state.govs || [], facs = state.facs || [];
    if (!govs.length) h += '<div class="card sv-block"><div class="hint">مفيش محافظات مسجلة لسه.</div></div>';
    govs.forEach(function (g) {
      var mine = facs.filter(function (x) { return x.gov === g.name || x.govId === g.name; });
      h += '<div class="card sv-block"><div class="sv-bh">' + esc(g.name) + ' <small style="font-weight:400;color:#6b7b84">' + mine.length + ' مستشفى</small></div>';
      if (!mine.length) h += '<div class="hint">مفيش مستشفيات تحت المحافظة دي.</div>';
      mine.forEach(function (f) { h += '<div class="sv-tr"><span>' + esc(f.name) + '</span><span class="num">' + esc(f.id) + '</span></div>'; });
      if (adm) {
        h += '<div class="fld" style="margin-top:8px"><label>إضافة مستشفى تحت ' + esc(g.name) + '</label><input id="fr-fac-' + esc(g.id) + '" type="text" placeholder="اسم المستشفى"></div>' +
          '<button class="btn" type="button" data-fr-addfac="' + esc(g.name) + '" data-fr-input="fr-fac-' + esc(g.id) + '" style="width:100%">أضف المستشفى</button>';
      }
      h += '</div>';
    });
    root.innerHTML = h;
  }

  function bind() {
    document.addEventListener('click', function (e) {
      var t = e.target.closest ? e.target.closest('[data-fr-addgov],[data-fr-addfac]') : null;
      if (!t) return;
      if (t.hasAttribute('data-fr-addgov')) { var g = $('fr-gov'); addGov(g ? g.value : ''); }
      else { var el = $(t.getAttribute('data-fr-input') || ''); addFacility(t.getAttribute('data-fr-addfac'), el ? el.value : ''); }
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

  return { load: load, render: render, reveal: reveal, init: function () { bind(); reveal(); return load(); } };
})();
