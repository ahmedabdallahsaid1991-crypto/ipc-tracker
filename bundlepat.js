/* IPC tracker — «تقييم الحزم — سجل لكل مريض»: عمليات جراحية / قسطار بولي / تنفس صناعي.
   المعايير من الاستمارات المطبوعة (bundlepat.json) حرفياً. كل سجل لمريض واحد، 31 عمود يوم.
   شاشة الموبايل بتفتح على عمود اليوم، وترجع بالأيام، والنسبة = مجموع الالتزام ÷ (أيام المتابعة × عدد المعايير) × 100. */
window.IPCBundlePat = (function () {
  'use strict';

  var DAYS = 31, D = null, loadErr = '';
  var data = { recs: [] };
  var state = { view: 'list', type: 'cvc-insert', rec: null, day: 1 };
  var root = null, bound = false;

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function uid() { return 'b' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function r1(n) { return Math.round(n * 10) / 10; }
  function today() { return new Date().toISOString().slice(0, 10); }
  function dmy(iso) { var p = String(iso || '').split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : ''; }
  function toISO(t) {
    var s = String(t || '').trim();
    var m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s);
    if (m) return m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
    return '';
  }
  function fmt(p) { return p == null ? '—' : p + '٪'; }
  function typeDef(id) {
    var out = null;
    ((D && D.types) || []).forEach(function (t) { if (t.id === id) out = t; });
    return out;
  }
  function kindOf(id) { var t = typeDef(id); return t && t.kind ? t.kind : 'ins'; }
  /* قائمة المعايير مسطحة مع اسم الكتلة (البولي له كتلتين) */
  function critList(t) {
    var out = [];
    if (!t) return out;
    if (t.crit) t.crit.forEach(function (c, i) { out.push({ k: '0:' + i, t: c, block: '' }); });
    (t.blocks || []).forEach(function (b, bi) {
      b.crit.forEach(function (c, i) { out.push({ k: bi + ':' + i, t: c, block: b.t }); });
    });
    return out;
  }
  function nCrit(id) { return critList(typeDef(id)).length; }

  function load() {
    var d = null;
    try { d = window.IPCStore && IPCStore.getBlob ? IPCStore.getBlob('bundlepat') : null; } catch (e) { d = null; }
    data = (d && typeof d === 'object') ? d : { recs: [] };
    if (!Array.isArray(data.recs)) data.recs = [];
  }
  function save() { try { if (window.IPCStore && IPCStore.setBlob) IPCStore.setBlob('bundlepat', data); } catch (e) {} }
  function loadDef() {
    return fetch('./bundlepat.json?t=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); })
      .then(function (j) { D = j; loadErr = ''; })
      .catch(function (e) { loadErr = 'ملف المعايير مش محمّل: ' + e.message; });
  }
  function toast(m) {
    var t = $('toast'); if (!t) return;
    t.textContent = m; t.classList.add('on');
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove('on'); }, 2200);
  }
  function ensure() {
    var r = state.rec; if (!r) return;
    var found = -1;
    data.recs.forEach(function (x, i) { if (x.id === r.id) found = i; });
    if (found >= 0) data.recs[found] = r; else data.recs.push(r);
    save();
  }
  function score(r) {
    var marks = r.marks || {}, days = {}, sum = 0, byDay = {};
    Object.keys(marks).forEach(function (k) {
      if (!marks[k]) return;
      var parts = k.split(':'), d = Number(parts[2]);
      if (!d) return;
      days[d] = 1; byDay[d] = (byDay[d] || 0) + 1; sum++;
    });
    var nd = Object.keys(days).length, N = nCrit(r.type) || 1;
    var pct = nd ? r1(sum * 100 / (nd * N)) : null;
    return { sum: sum, days: nd, byDay: byDay, pct: pct, N: N };
  }
  function startField(t) {
    if (!t) return '';
    if (t.kind === 'op') return 'opDate';
    if (t.kind === 'vent') return 'connectDate';
    return 'insertDate';
    return 'connectDate';
  }
  function endField(t) {
    if (!t) return '';
    if (t.kind === 'op') return 'dischargeDate';
    if (t.kind === 'vent') return 'dischargeDate';
    return 'removeDate';
    return 'disconnectDate';
  }
  function dayOf(r) {
    var t = typeDef(r.type), sf = startField(t), start = toISO(r[sf]);
    if (start) {
      var a = new Date(today() + 'T00:00:00'), b = new Date(start + 'T00:00:00');
      var n = Math.floor((a - b) / 86400000) + 1;
      if (n >= 1 && n <= DAYS) return n;
    }
    return new Date().getDate();
  }
  function dayDate(r, d) {
    var start = toISO(r[startField(typeDef(r.type))]);
    if (!start) return '';
    var s = new Date(start + 'T00:00:00');
    s.setDate(s.getDate() + (d - 1));
    return ('0' + s.getDate()).slice(-2) + '/' + ('0' + (s.getMonth() + 1)).slice(-2);
  }
  function newRec(type) {
    var m = (window.IPCCloud && window.IPCCloud.member) ? (window.IPCCloud.member() || {}) : {};
    return { id: uid(), type: type, gov: m.facilityGov || '', hosp: m.facilityName || '', dept: '', name: '', fileNo: '',
      admitDate: today(), opDate: '', dischargeDate: '', insertDate: '', removeDate: '', connectDate: '', disconnectDate: '',
      infection: '', marks: {}, createdAt: Date.now() };
  }

  function listView() {
    var h = '<div class="card"><h3 style="margin:0 0 6px">تقييم الحزم الوقائية — سجل لكل مريض</h3>' +
      '<div class="ad-note" style="margin-bottom:10px"><b>دي استمارة التقييم لكل مريض</b> (٣١ يوم · درجات لكل يوم · ٦ حزم فيها العمليات). استمارة المسح الميداني المختصر (٥ حزم · نعم/لا) في تاب «الحزم (مسح ميداني)».</div>' +
      '<div class="ad-note" style="margin-bottom:10px">اختار نوع الحزمة، وبعدها سجل لكل مريض. النسبة = مجموع الالتزام ÷ (أيام المتابعة × عدد معايير الحزمة) × 100.</div>' +
      '<div class="bp-types">' + ((D && D.types) || []).map(function (t) {
        return '<button type="button" class="bp-type' + (state.type === t.id ? ' on' : '') + '" data-bp-type="' + t.id + '">' + esc(t.t) + '</button>';
      }).join('') + '</div>' +
      '<button type="button" class="btn btn-primary" data-bp-new="1" style="width:100%;margin-top:8px">مريض جديد (' + esc((typeDef(state.type) || {}).t || '') + ')</button></div>';

    var recs = data.recs.filter(function (r) { return r.type === state.type; });
    h += '<div class="card"><h3 style="margin:0 0 8px;font-size:14px">المرضى (' + recs.length + ')</h3>';
    if (!recs.length) h += '<div class="hint">مفيش سجل لسه للنوع ده.</div>';
    recs.slice().reverse().forEach(function (r) {
      var s = score(r);
      h += '<div class="ip-row"><div class="ip-r1"><b>' + esc(r.name || 'بدون اسم') + (r.fileNo ? ' · ملف ' + esc(r.fileNo) : '') + '</b>' +
        '<small>' + esc(r.dept || 'بدون قسم') + ' · ' + s.days + ' يوم · ' + (r.infection === 'y' ? 'عدوى: نعم' : (r.infection === 'n' ? 'عدوى: لا' : 'عدوى: —')) + '</small></div>' +
        '<span class="ip-pct">' + fmt(s.pct) + '</span>' +
        '<button class="btn" type="button" data-bp-open="' + r.id + '">فتح</button>' +
        '<button class="del-btn" type="button" data-bp-del="' + r.id + '">امسح</button></div>';
    });
    h += '</div>';
    return h;
  }

  function recView() {
    var r = state.rec, t = typeDef(r.type), C = critList(t), s = score(r), d = state.day;
    var h = '<button class="back" type="button" data-bp-back="1" style="padding:6px 0">→ رجوع</button>';
    h += '<div class="card"><h3 style="margin:0 0 8px;font-size:13.5px">' + esc(t.t) + '</h3>' +
      '<div class="fld"><label>اسم المريض</label><input id="bp-name" type="text" value="' + esc(r.name) + '" autocomplete="off"></div>' +
      '<div class="ip-two"><div class="fld"><label>رقم الملف</label><input id="bp-file" type="text" value="' + esc(r.fileNo) + '" autocomplete="off"></div>' +
      '<div class="fld"><label>القسم</label><input id="bp-dept" type="text" value="' + esc(r.dept) + '" autocomplete="off"></div></div>' +
      '<div class="ip-two"><div class="fld"><label>المحافظة</label><input id="bp-gov" type="text" value="' + esc(r.gov) + '" autocomplete="off"></div>' +
      '<div class="fld"><label>المستشفى</label><input id="bp-hosp" type="text" value="' + esc(r.hosp) + '" autocomplete="off"></div></div>' +
      '<div class="ip-two"><div class="fld"><label>تاريخ دخول القسم</label><input id="bp-adm" type="text" inputmode="numeric" placeholder="يوم/شهر/سنة" value="' + esc(dmy(r.admitDate)) + '"></div>' +
      '<div class="fld"><label>' + (kindOf(r.type) === 'op' ? 'تاريخ العملية' : (kindOf(r.type) === 'vent' ? 'تاريخ التوصيل' : 'تاريخ التركيب')) + '</label>' +
      '<input id="bp-start" type="text" inputmode="numeric" placeholder="يوم/شهر/سنة" value="' + esc(dmy(r[startField(t)])) + '"></div></div>' +
      '<div class="ip-two"><div class="fld"><label>' + (kindOf(r.type) === 'op' ? 'تاريخ الخروج' : (kindOf(r.type) === 'vent' ? 'تاريخ الفصل' : 'تاريخ الإزالة')) + '</label>' +
      '<input id="bp-end" type="text" inputmode="numeric" placeholder="يوم/شهر/سنة" value="' + esc(dmy(r[endField(t)])) + '"></div>' +
      '<div class="fld"><label>حدوث عدوى</label><div class="bp-inf">' +
      '<button type="button" class="bp-infb' + (r.infection === 'y' ? ' on' : '') + '" data-bp-inf="y">نعم</button>' +
      '<button type="button" class="bp-infb' + (r.infection === 'n' ? ' on' : '') + '" data-bp-inf="n">لا</button></div></div></div>' +
      '</div>';

    h += '<div class="card ip-run"><div class="ip-run1"><span class="ip-big">' + fmt(s.pct) + '</span>' +
      '<span class="ip-lbl">نسبة المريض · ' + s.N + ' معيار</span></div>' +
      '<div class="ip-bar"><i style="width:' + (s.pct == null ? 0 : Math.min(100, s.pct)) + '%"></i></div>' +
      '<div class="ad-note">اتحسب ' + s.sum + ' من ' + (s.days * s.N) + ' (' + s.days + ' يوم متابعة × ' + s.N + ').</div></div>';

    h += '<div class="card ip-day"><div class="ip-dayh"><button type="button" class="ip-ar" data-bp-day="-1"' + (d <= 1 ? ' disabled' : '') + '>‹</button>' +
      '<div class="ip-dayc"><b>اليوم ' + d + '</b><small>' + (dayDate(r, d) || 'بدون تاريخ بداية') + ' · ' + ((s.byDay || {})[d] || 0) + ' / ' + s.N + ' اتسجلوا</small></div>' +
      '<button type="button" class="ip-ar" data-bp-day="1"' + (d >= DAYS ? ' disabled' : '') + '>›</button></div>' +
      '<div class="ip-daypct">نسبة المريض <b>' + fmt(s.pct) + '</b> · اتحسب ' + s.sum + ' من ' + (s.days * s.N) + '</div>' +
      '<div class="ip-jump"><button type="button" class="btn" data-bp-today="1">اليوم الحالي</button>' +
      '<input id="bp-goto" type="text" inputmode="numeric" placeholder="يوم 1-31" class="ip-gotoin">' +
      '<button type="button" class="btn" data-bp-goto="1">روح</button></div></div>';

    h += '<div class="card"><h3 style="margin:0 0 6px;font-size:13.5px">معايير اليوم ' + d + '</h3>';
    var lastBlock = null;
    C.forEach(function (c, idx) {
      if (c.block && c.block !== lastBlock) { lastBlock = c.block; h += '<div class="bp-block">' + esc(c.block) + '</div>'; }
      var key = c.k + ':' + d, on = !!(r.marks || {})[key];
      h += '<div class="ip-item' + (on ? ' on' : '') + '"><div class="ip-txt"><b class="num">' + (idx + 1) + '</b> ' + esc(c.t) + '</div>' +
        '<button type="button" class="ip-tog' + (on ? ' on' : '') + '" data-bp-mark="' + key + '">' + (on ? '✓' : '✗') + '</button></div>';
    });
    h += '<div class="ad-note" style="margin-top:8px">دوس على العلامة عشان تبدّل بين ✓ و ✗. اليوم اللي مفيش فيه أي تسجيل مابيتحسبش في أيام المتابعة.</div></div>';

    h += '<div class="ip-two"><button type="button" class="btn btn-primary" data-bp-save="1">حفظ المريض</button>' +
      '<button type="button" class="btn" data-bp-back="1">رجوع</button></div>';
    return h;
  }

  function css() {
    if ($('bpCss')) return;
    var st = document.createElement('style');
    st.id = 'bpCss';
    st.textContent = [
      '.bp-types{display:grid;gap:7px}',
      '.bp-type{min-height:48px;border:1px solid var(--line);background:#f8fbfc;border-radius:11px;font-family:inherit;font-size:12.5px;font-weight:700;color:var(--ink);text-align:start;padding:8px 11px}',
      '.bp-type.on{background:#4a3f66;border-color:#4a3f66;color:#fff}',
      '.bp-block{font-size:11.5px;font-weight:800;color:var(--teal-d);background:#eef3f6;border-radius:9px;padding:7px 9px;margin:8px 0 2px;line-height:1.6}',
      '.bp-inf{display:grid;grid-template-columns:1fr 1fr;gap:6px}',
      '.bp-infb{min-height:44px;border:1px solid var(--line);background:#f8fbfc;border-radius:10px;font-family:inherit;font-weight:800;font-size:13px;color:var(--ink)}',
      '.bp-infb.on{background:var(--teal);border-color:var(--teal);color:#fff}',
      '.ip-two{display:grid;grid-template-columns:1fr 1fr;gap:8px}',
      '.ip-row{display:flex;gap:8px;align-items:center;padding:9px 0;border-bottom:1px solid #eef3f2;flex-wrap:wrap}',
      '.ip-r1{flex:1;min-width:150px}.ip-r1 b{display:block;font-size:12.5px}.ip-r1 small{font-size:10.5px;color:var(--muted)}',
      '.ip-pct{font-size:13px;font-weight:800;color:var(--teal-d);white-space:nowrap}',
      '.ip-row .btn,.ip-row .del-btn{min-height:42px;padding:0 12px;font-size:12px}',
      '.ip-run1{display:flex;align-items:baseline;gap:8px}',
      '.ip-big{font-size:30px;font-weight:800;color:var(--teal-d);line-height:1}',
      '.ip-lbl{font-size:12px;color:var(--muted);font-weight:700}',
      '.ip-bar{position:relative;height:10px;border-radius:99px;background:#eef3f6;margin-top:8px;overflow:hidden}',
      '.ip-bar i{display:block;height:100%;background:var(--teal)}',
      '.ip-dayh{display:flex;align-items:center;gap:8px}',
      '.ip-ar{flex:0 0 auto;width:56px;height:56px;border:1px solid var(--line);border-radius:14px;background:#f8fbfc;font-size:22px;font-weight:800;color:var(--teal-d)}',
      '.ip-ar[disabled]{opacity:.35}',
      '.ip-dayc{flex:1;text-align:center}.ip-dayc b{display:block;font-size:15px}.ip-dayc small{font-size:10.5px;color:var(--muted)}',
      '.ip-daypct{font-size:12px;text-align:center;margin-top:8px;color:var(--muted)}.ip-daypct b{font-size:16px;color:var(--teal-d)}',
      '.ip-jump{display:grid;grid-template-columns:1fr 84px 64px;gap:7px;margin-top:9px;align-items:center}',
      '.ip-gotoin{min-height:46px;border:1px solid var(--line);border-radius:11px;text-align:center;font-family:inherit;font-size:13px;background:#fff;color:var(--ink)}',
      '.ip-item{display:flex;gap:9px;align-items:center;padding:8px 0;border-bottom:1px solid #eef3f2}',
      '.ip-txt{flex:1;font-size:12.5px;line-height:1.6}',
      '.ip-txt .num{color:var(--teal-d);font-weight:800}',
      '.ip-tog{flex:0 0 auto;width:56px;height:56px;border-radius:14px;border:1px solid var(--line);background:#f8fbfc;font-size:20px;font-weight:800;color:#9b1c1c}',
      '.ip-tog.on{background:var(--teal);border-color:var(--teal);color:#fff}'
    ].join('');
    document.head.appendChild(st);
  }

  function render() {
    if (!root) return;
    if (state.view === 'rec' && state.rec) root.innerHTML = recView();
    else root.innerHTML = listView();
  }

  function bind() {
    if (!root || bound) return;
    bound = true;
    root.addEventListener('click', function (e) {
      var t = e.target.closest('[data-bp-type],[data-bp-new],[data-bp-open],[data-bp-back],[data-bp-day],[data-bp-today],[data-bp-goto],[data-bp-mark],[data-bp-save],[data-bp-del],[data-bp-inf]');
      if (!t) return;
      if (t.hasAttribute('data-bp-type')) { state.type = t.getAttribute('data-bp-type'); render(); return; }
      if (t.hasAttribute('data-bp-new')) { state.rec = newRec(state.type); state.day = dayOf(state.rec); state.view = 'rec'; render(); window.scrollTo(0, 0); return; }
      if (t.hasAttribute('data-bp-open')) {
        var id = t.getAttribute('data-bp-open');
        data.recs.forEach(function (x) { if (x.id === id) state.rec = x; });
        if (state.rec) { state.day = dayOf(state.rec); state.view = 'rec'; render(); window.scrollTo(0, 0); }
        return;
      }
      if (t.hasAttribute('data-bp-back')) { if (state.rec && ((state.rec.name || '').trim() || Object.keys(state.rec.marks || {}).length)) ensure(); state.view = 'list'; state.rec = null; render(); window.scrollTo(0, 0); return; }
      if (t.hasAttribute('data-bp-day')) { state.day = Math.max(1, Math.min(DAYS, state.day + Number(t.getAttribute('data-bp-day')))); render(); return; }
      if (t.hasAttribute('data-bp-today')) { state.day = dayOf(state.rec); render(); return; }
      if (t.hasAttribute('data-bp-goto')) {
        var n = Number((($('bp-goto') || {}).value || '').trim());
        if (!(n >= 1 && n <= DAYS)) { toast('اكتب يوم من ١ لـ ٣١'); return; }
        state.day = n; render(); return;
      }
      if (t.hasAttribute('data-bp-mark')) {
        var r = state.rec; if (!r) return;
        var k = t.getAttribute('data-bp-mark');
        r.marks = r.marks || {};
        r.marks[k] = r.marks[k] ? 0 : 1;
        ensure(); render(); return;
      }
      if (t.hasAttribute('data-bp-inf')) {
        var r2 = state.rec; if (!r2) return;
        var v = t.getAttribute('data-bp-inf');
        r2.infection = (r2.infection === v) ? '' : v;
        ensure(); render(); return;
      }
      if (t.hasAttribute('data-bp-save')) {
        var rr = state.rec; if (!rr) return;
        rr.name = (($('bp-name') || {}).value || '').trim();
        rr.fileNo = (($('bp-file') || {}).value || '').trim();
        rr.dept = (($('bp-dept') || {}).value || '').trim();
        rr.gov = (($('bp-gov') || {}).value || '').trim();
        rr.hosp = (($('bp-hosp') || {}).value || '').trim();
        var adm = toISO((($('bp-adm') || {}).value) || ''); if (adm) rr.admitDate = adm;
        var s0 = toISO((($('bp-start') || {}).value) || ''); if (s0) rr[startField(typeDef(rr.type))] = s0;
        var e0 = toISO((($('bp-end') || {}).value) || ''); if (e0) rr[endField(typeDef(rr.type))] = e0;
        if (!rr.name) { toast('اكتب اسم المريض'); return; }
        ensure();
        state.view = 'list'; state.rec = null;
        render(); window.scrollTo(0, 0);
        toast('سجل المريض اتحفظ');
        return;
      }
      if (t.hasAttribute('data-bp-del')) {
        var did = t.getAttribute('data-bp-del'), df = null;
        data.recs.forEach(function (x) { if (x.id === did) df = x; });
        if (!df || !window.IPCDel) return;
        window.IPCDel.ask({
          id: 'bpat-' + df.id, label: 'سجل مريض — حزمة وقائية — ' + (df.name || 'بدون اسم') + (df.fileNo ? ' · ملف ' + df.fileNo : ''),
          date: df.admitDate || '', by: '', cloud: false,
          del: function () { data.recs = data.recs.filter(function (x) { return x.id !== did; }); save(); },
          after: function () { render(); }
        });
        return;
      }
    });
    root.addEventListener('input', function (e) {
      var el = e.target, r = state.rec;
      if (!r) return;
      if (el.id === 'bp-name') { r.name = el.value; ensure(); return; }
      if (el.id === 'bp-file') { r.fileNo = el.value; return; }
      if (el.id === 'bp-dept') { r.dept = el.value; ensure(); return; }
      if (el.id === 'bp-gov') { r.gov = el.value; return; }
      if (el.id === 'bp-hosp') { r.hosp = el.value; return; }
      if (el.id === 'bp-start') { var v = toISO(el.value); if (v) { r[startField(typeDef(r.type))] = v; ensure(); } return; }
      if (el.id === 'bp-end') { var v2 = toISO(el.value); if (v2) { r[endField(typeDef(r.type))] = v2; ensure(); } return; }
    });
  }

  function open() {
    root = $('bpRoot');
    if (!root) return;
    css(); load(); bind();
    render();
    if (!D) loadDef().then(render);
  }

  return { open: open, score: score, crit: critList };
})();
