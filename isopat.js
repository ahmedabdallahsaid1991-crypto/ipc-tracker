/* IPC tracker — «تقييم عزل التلامس — مريض»: سجل لكل مريض على حدة.
   المعايير الـ14 والعمود 31 يوم من النموذج الورقي. شاشة الموبايل بتفتح على عمود اليوم،
   وتقدر ترجع بالأيام، والنسبة بتتحسب وإنت بتسجّل. المعادلة المطبوعة:
   الإجمالي = مجموع الالتزام ÷ (عدد أيام المتابعة × 14) × 100.
   استمارة (3) الشهرية بتتحسب من السجلات دي، مش بتتكتب بإيد:
   لكل قسم: (أ) عدد المرضى اللي التزامهم 85% أو أكثر ÷ (ب) إجمالي مرضى الميكروبات المقاومة × 100.
   نفس مخزن «العزل» (blob iso) اللي تاب العزل في المرورات بيكتب فيه — سجل واحد لكل مريض. */
window.IPCIsolPat = (function () {
  'use strict';

  var DAYS = 31, THRESH = 85;
  var data = { fac: [], pat: [] };
  var state = { view: 'list', rec: null, day: 1, rep: null };
  var root = null, bound = false;

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function uid() { return 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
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
  function crits() {
    var c = (window.IPCIsolation && IPCIsolation.crits) || [];
    return (c && c.length === 14) ? c : [];
  }

  var MONTHS = { 'يناير': 1, 'فبراير': 2, 'مارس': 3, 'ابريل': 4, 'أبريل': 4, 'مايو': 5, 'يونيو': 6, 'يوليو': 7, 'اغسطس': 8, 'أغسطس': 8, 'سبتمبر': 9, 'اكتوبر': 10, 'أكتوبر': 10, 'نوفمبر': 11, 'ديسمبر': 12 };
  var MNAMES = ['', 'يناير', 'فبراير', 'مارس', 'ابريل', 'مايو', 'يونيو', 'يوليو', 'اغسطس', 'سبتمبر', 'اكتوبر', 'نوفمبر', 'ديسمبر'];

  function load() {
    var d = null;
    try { d = window.IPCStore && IPCStore.getBlob ? IPCStore.getBlob('iso') : null; } catch (e) { d = null; }
    data = (d && typeof d === 'object') ? d : { fac: [], pat: [] };
    if (!Array.isArray(data.fac)) data.fac = [];
    if (!Array.isArray(data.pat)) data.pat = [];
  }
  function save() { try { if (window.IPCStore && IPCStore.setBlob) IPCStore.setBlob('iso', data); } catch (e) {} }
  function toast(m) {
    var t = $('toast'); if (!t) return;
    t.textContent = m; t.classList.add('on');
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove('on'); }, 2200);
  }

  /* نسبة المريض: مجموع الالتزام ÷ (عدد أيام المتابعة × 14) × 100 */
  function score(p) {
    var marks = p.marks || {}, days = {}, sum = 0, byDay = {};
    Object.keys(marks).forEach(function (k) {
      if (!marks[k]) return;
      var parts = k.split(':'), d = Number(parts[1]);
      if (!d) return;
      days[d] = 1; byDay[d] = (byDay[d] || 0) + 1; sum++;
    });
    var nd = Object.keys(days).length;
    var pct = nd ? r1(sum * 100 / (nd * 14)) : null;
    return { sum: sum, days: nd, byDay: byDay, pct: pct, pass: pct != null && pct >= THRESH };
  }
  function dayOf(p) {
    var start = toISO(p.isoStart);
    if (start) {
      var t = new Date(today() + 'T00:00:00'), s = new Date(start + 'T00:00:00');
      var n = Math.floor((t - s) / 86400000) + 1;
      if (n >= 1 && n <= DAYS) return n;
    }
    return new Date().getDate();
  }
  function dayDate(p, d) {
    var start = toISO(p.isoStart);
    if (!start) return '';
    var s = new Date(start + 'T00:00:00');
    s.setDate(s.getDate() + (d - 1));
    return ('0' + s.getDate()).slice(-2) + '/' + ('0' + (s.getMonth() + 1)).slice(-2);
  }
  /* بندخل السجل في المخزن أول ما يبدأ يتحرك عليه، عشان لو خرج من الشاشة من غير ما يدوس حفظ ما يضيعش */
  function ensure() {
    var r = state.rec;
    if (!r) return;
    var found = -1;
    data.pat.forEach(function (x, i) { if (x.id === r.id) found = i; });
    if (found >= 0) data.pat[found] = r; else data.pat.push(r);
    save();
  }

  function newRec() {
    var m = (window.IPCCloud && window.IPCCloud.member) ? (window.IPCCloud.member() || {}) : {};
    return { id: uid(), gov: m.facilityGov || '', hosp: m.facilityName || '', dept: '', fileNo: '', name: '',
      admitDate: '', isoStart: today(), isoEnd: '', cultures: '', month: MNAMES[new Date().getMonth() + 1], year: String(new Date().getFullYear()),
      marks: {}, createdAt: Date.now() };
  }

  /* ---------- القوائم ---------- */
  function listView() {
    var h = '<div class="card"><h3 style="margin:0 0 6px">تقييم عزل التلامس — سجل لكل مريض</h3>' +
      '<div class="ad-note" style="margin-bottom:10px">14 معيارًا × 31 يومًا. نسبة المريض = مجموع الالتزام ÷ (أيام المتابعة × 14) × 100، والحد 85٪ هو اللي بيحدد هل المريض يتحسب في استمارة (3) الشهرية.</div>' +
      '<div class="ip-two"><button type="button" class="btn btn-primary" data-ip-new="1">مريض جديد</button>' +
      '<button type="button" class="btn" data-ip-rep="1">استمارة (3) الشهرية</button></div></div>';

    h += '<div class="card"><h3 style="margin:0 0 8px;font-size:14px">المرضى (' + data.pat.length + ')</h3>';
    if (!data.pat.length) h += '<div class="hint">مفيش سجل مريض لسه.</div>';
    data.pat.slice().reverse().forEach(function (p) {
      var s = score(p);
      h += '<div class="ip-row"><div class="ip-r1"><b>' + esc(p.name || 'بدون اسم') + (p.fileNo ? ' · ملف ' + esc(p.fileNo) : '') + '</b>' +
        '<small>' + esc(p.dept || 'بدون قسم') + ' · عزل ' + (dmy(p.isoStart) || '—') + ' ← ' + (dmy(p.isoEnd) || '—') + ' · ' + s.days + ' يوم متابعة</small></div>' +
        '<span class="ip-pct">' + fmt(s.pct) + (s.pass ? ' <i class="ip-badge">عدّى ٨٥٪</i>' : '') + '</span>' +
        '<button class="btn" type="button" data-ip-open="' + p.id + '">فتح</button>' +
        '<button class="del-btn" type="button" data-ip-del="' + p.id + '">امسح</button></div>';
    });
    h += '</div>';
    return h;
  }

  /* ---------- سجل المريض ---------- */
  function recView() {
    var p = state.rec, s = score(p), C = crits();
    var d = state.day;
    var h = '<button class="back" type="button" data-ip-back="1" style="padding:6px 0">→ رجوع</button>';
    h += '<div class="card"><h3 style="margin:0 0 8px;font-size:14px">بيانات المريض</h3>' +
      '<div class="fld"><label>اسم المريض</label><input id="ip-name" type="text" value="' + esc(p.name) + '" autocomplete="off"></div>' +
      '<div class="ip-two"><div class="fld"><label>رقم الملف</label><input id="ip-file" type="text" value="' + esc(p.fileNo) + '" autocomplete="off"></div>' +
      '<div class="fld"><label>القسم</label><input id="ip-dept" type="text" value="' + esc(p.dept) + '" autocomplete="off"></div></div>' +
      '<div class="ip-two"><div class="fld"><label>المحافظة</label><input id="ip-gov" type="text" value="' + esc(p.gov) + '" autocomplete="off"></div>' +
      '<div class="fld"><label>المستشفى</label><input id="ip-hosp" type="text" value="' + esc(p.hosp) + '" autocomplete="off"></div></div>' +
      '<div class="ip-two"><div class="fld"><label>تاريخ دخول القسم</label><input id="ip-adm" type="text" inputmode="numeric" placeholder="يوم/شهر/سنة" value="' + esc(dmy(p.admitDate)) + '"></div>' +
      '<div class="fld"><label>شهر / عام</label><input id="ip-my" type="text" value="' + esc((p.month || '') + (p.year ? ' ' + p.year : '')) + '" placeholder="ديسمبر 2026" autocomplete="off"></div></div>' +
      '<div class="ip-two"><div class="fld"><label>بداية العزل</label><input id="ip-s" type="text" inputmode="numeric" placeholder="يوم/شهر/سنة" value="' + esc(dmy(p.isoStart)) + '"></div>' +
      '<div class="fld"><label>نهاية العزل</label><input id="ip-e" type="text" inputmode="numeric" placeholder="يوم/شهر/سنة" value="' + esc(dmy(p.isoEnd)) + '"></div></div>' +
      '<div class="fld"><label>نتائج المزارع (مرفقة)</label><input id="ip-cult" type="text" value="' + esc(p.cultures || '') + '" placeholder="نوع الميكروب / تاريخ النتيجة" autocomplete="off"></div>' +
      '</div>';

    /* النسبة الجارية + شريط */
    h += '<div class="card ip-run"><div class="ip-run1"><span class="ip-big">' + fmt(s.pct) + '</span>' +
      '<span class="ip-lbl">نسبة المريض' + (s.pass ? ' <i class="ip-badge">عدّى ٨٥٪</i>' : '') + '</span></div>' +
      '<div class="ip-bar"><i style="width:' + (s.pct == null ? 0 : Math.min(100, s.pct)) + '%"></i>' +
      '<u style="right:' + (100 - THRESH) + '%"></u></div>' +
      '<div class="ad-note">اتحسب ' + s.sum + ' من ' + (s.days * 14) + ' (' + s.days + ' يوم متابعة × 14). حد ٨٥٪ متعلّم على الشريط.</div></div>';

    /* شريط الأيام */
    h += '<div class="card ip-day"><div class="ip-dayh"><button type="button" class="ip-ar" data-ip-day="-1"' + (d <= 1 ? ' disabled' : '') + '>‹</button>' +
      '<div class="ip-dayc"><b>اليوم ' + d + '</b><small>' + (dayDate(p, d) || 'بدون تاريخ بداية') + ' · ' + ((s.byDay || {})[d] || 0) + ' / 14 اتسجلوا</small></div>' +
      '<button type="button" class="ip-ar" data-ip-day="1"' + (d >= DAYS ? ' disabled' : '') + '>›</button></div>' +
      '<div class="ip-daypct">نسبة المريض <b>' + fmt(s.pct) + '</b>' + (s.pass ? ' <i class="ip-badge">عدّى ٨٥٪</i>' : ' <i class="ip-lbl">تحت ٨٥٪</i>') +
      ' · اتحسب ' + s.sum + ' من ' + (s.days * 14) + '</div>' +
      '<div class="ip-jump"><button type="button" class="btn" data-ip-today="1">اليوم الحالي</button>' +
      '<input id="ip-goto" type="text" inputmode="numeric" placeholder="يوم 1-31" class="ip-gotoin">' +
      '<button type="button" class="btn" data-ip-goto="1">روح</button></div></div>';

    h += '<div class="card"><h3 style="margin:0 0 6px;font-size:13.5px">معايير اليوم ' + d + '</h3>';
    for (var c = 0; c < 14; c++) {
      var k = c + ':' + d;
      var on = !!(p.marks || {})[k];
      h += '<div class="ip-item' + (on ? ' on' : '') + '"><div class="ip-txt"><b class="num">' + (c + 1) + '</b> ' + esc(C[c] || '') + '</div>' +
        '<button type="button" class="ip-tog' + (on ? ' on' : '') + '" data-ip-mark="' + k + '">' + (on ? '✓' : '✗') + '</button></div>';
    }
    h += '<div class="ad-note" style="margin-top:8px">دوس على العلامة عشان تبدّل بين ✓ و ✗. اليوم اللي مفيش فيه أي تسجيل مابيتحسبش في أيام المتابعة.</div></div>';

    h += '<div class="ip-two"><button type="button" class="btn btn-primary" data-ip-save="1">حفظ المريض</button>' +
      '<button type="button" class="btn" data-ip-back="1">رجوع</button></div>';
    return h;
  }

  /* ---------- استمارة (3) الشهرية ---------- */
  function recMonth(p) {
    var start = toISO(p.isoStart);
    if (start) return { y: Number(start.slice(0, 4)), m: Number(start.slice(5, 7)) };
    var mm = /^\s*(\S+)\s+(\d{4})/.exec(String(p.month || '') + ' ' + String(p.year || ''));
    if (mm) {
      var mn = MONTHS[mm[1]];
      if (mn) return { y: Number(mm[2]), m: mn };
    }
    return null;
  }
  function repData() {
    var r = state.rep;
    var rows = {}, list = [];
    data.pat.forEach(function (p) {
      var mo = recMonth(p);
      if (!mo) { list.push({ p: p, why: 'بدون شهر' }); return; }
      if (mo.y !== r.y || mo.m !== r.m) return;
      var s = score(p);
      var dept = (p.dept || 'بدون قسم').trim();
      if (!rows[dept]) rows[dept] = { dept: dept, total: 0, pass: 0, pats: [] };
      rows[dept].total++;
      if (s.pass) rows[dept].pass++;
      rows[dept].pats.push({ name: p.name || 'بدون اسم', file: p.fileNo || '', pct: s.pct, pass: s.pass, days: s.days, id: p.id });
    });
    var out = Object.keys(rows).map(function (k) { return rows[k]; }).sort(function (a, b) { return String(a.dept).localeCompare(String(b.dept), 'ar'); });
    var tot = { total: 0, pass: 0 };
    out.forEach(function (x) { tot.total += x.total; tot.pass += x.pass; });
    return { rows: out, tot: tot, skipped: list };
  }
  function repView() {
    var r = state.rep, d = repData();
    var h = '<button class="back" type="button" data-ip-back="1" style="padding:6px 0">→ رجوع</button>';
    h += '<div class="card"><h3 style="margin:0 0 6px;font-size:14px">استمارة (3) — حساب معدل الالتزام الشهري</h3>' +
      '<div class="ad-note" style="margin-bottom:8px">بتتحسب من سجلات المرضى، مش بتتكتب بإيد: (أ) عدد المرضى اللي التزامهم 85٪ أو أكثر ÷ (ب) إجمالي عدد مرضى الميكروبات المقاومة × 100.</div>' +
      '<div class="ip-two"><div class="fld"><label>الشهر</label><input id="ip-r-m" type="text" inputmode="numeric" value="' + r.m + '"></div>' +
      '<div class="fld"><label>العام</label><input id="ip-r-y" type="text" inputmode="numeric" value="' + r.y + '"></div></div>' +
      '<button type="button" class="btn" data-ip-repgo="1" style="width:100%;margin-top:8px">اعرض الشهر</button></div>';

    if (!d.rows.length) {
      h += '<div class="card"><div class="hint">مفيش سجلات مرضى في ' + esc(MNAMES[r.m] || '') + ' ' + r.y + '.</div></div>';
    }
    d.rows.forEach(function (x) {
      var rate = x.total ? r1(x.pass * 100 / x.total) : null;
      h += '<div class="card ip-dept"><div class="ip-dept1"><b>' + esc(x.dept) + '</b><span class="ip-pct">' + fmt(rate) + '</span></div>' +
        '<div class="ip-work">ب: ' + x.total + ' مريض · أ: ' + x.pass + ' عدّوا ٨٥٪ · النسبة = ' + x.pass + ' ÷ ' + x.total + ' × 100 = ' + fmt(rate) + '</div>' +
        '<div class="ip-pats">' + x.pats.map(function (q) {
          return '<span class="ip-chip' + (q.pass ? ' ok' : '') + '">' + esc(q.name) + ' · ' + fmt(q.pct) + (q.days ? ' (' + q.days + ' يوم)' : '') + '</span>';
        }).join('') + '</div></div>';
    });
    if (d.rows.length) {
      var trate = d.tot.total ? r1(d.tot.pass * 100 / d.tot.total) : null;
      h += '<div class="card ip-dept" style="border:2px solid var(--teal)"><div class="ip-dept1"><b>الإجمالي</b><span class="ip-pct">' + fmt(trate) + '</span></div>' +
        '<div class="ip-work">ب: ' + d.tot.total + ' · أ: ' + d.tot.pass + ' · ' + d.tot.pass + ' ÷ ' + d.tot.total + ' × 100 = ' + fmt(trate) + '</div></div>';
    }
    if (d.skipped.length) {
      h += '<div class="card"><div class="ad-note">' + d.skipped.length + ' سجل بدون شهر محدد (مش داخلين في الحساب): ' +
        esc(d.skipped.map(function (x) { return x.p.name || 'بدون اسم'; }).join('، ')) + '</div></div>';
    }
    return h;
  }

  function css() {
    if ($('ipCss')) return;
    var st = document.createElement('style');
    st.id = 'ipCss';
    st.textContent = [
      '.ip-two{display:grid;grid-template-columns:1fr 1fr;gap:8px}',
      '.ip-row{display:flex;gap:8px;align-items:center;padding:9px 0;border-bottom:1px solid #eef3f2;flex-wrap:wrap}',
      '.ip-r1{flex:1;min-width:150px}.ip-r1 b{display:block;font-size:12.5px}.ip-r1 small{font-size:10.5px;color:var(--muted)}',
      '.ip-pct{font-size:13px;font-weight:800;color:var(--teal-d);white-space:nowrap}',
      '.ip-badge{font-style:normal;font-size:9.5px;font-weight:800;background:#e6f4ec;color:#0f5132;border-radius:99px;padding:2px 7px}',
      '.ip-row .btn,.ip-row .del-btn{min-height:42px;padding:0 12px;font-size:12px}',
      '.ip-run{position:sticky;top:0;z-index:5}',
      '.ip-run1{display:flex;align-items:baseline;gap:8px}',
      '.ip-big{font-size:30px;font-weight:800;color:var(--teal-d);line-height:1}',
      '.ip-lbl{font-size:12px;color:var(--muted);font-weight:700}',
      '.ip-bar{position:relative;height:10px;border-radius:99px;background:#eef3f6;margin-top:8px;overflow:hidden}',
      '.ip-bar i{display:block;height:100%;background:var(--teal)}',
      '.ip-bar u{position:absolute;top:0;bottom:0;width:2px;background:#9b1c1c;opacity:.55}',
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
      '.ip-tog.on{background:var(--teal);border-color:var(--teal);color:#fff}',
      '.ip-dept .ip-dept1{display:flex;justify-content:space-between;align-items:baseline;gap:8px}',
      '.ip-dept .ip-dept1 b{font-size:13.5px}',
      '.ip-work{font-size:11px;color:var(--muted);margin-top:5px;line-height:1.7}',
      '.ip-pats{display:flex;flex-wrap:wrap;gap:5px;margin-top:7px}',
      '.ip-chip{font-size:10.5px;background:#fdeceb;color:#9b1c1c;border-radius:99px;padding:3px 8px}',
      '.ip-chip.ok{background:#e6f4ec;color:#0f5132}'
    ].join('');
    document.head.appendChild(st);
  }

  function render() {
    if (!root) return;
    if (state.view === 'rec' && state.rec) root.innerHTML = recView();
    else if (state.view === 'rep' && state.rep) root.innerHTML = repView();
    else root.innerHTML = listView();
  }

  function bind() {
    if (!root || bound) return;
    bound = true;
    root.addEventListener('click', function (e) {
      var t = e.target.closest('[data-ip-new],[data-ip-open],[data-ip-back],[data-ip-day],[data-ip-today],[data-ip-goto],[data-ip-mark],[data-ip-save],[data-ip-del],[data-ip-rep],[data-ip-repgo]');
      if (!t) return;
      if (t.hasAttribute('data-ip-new')) { state.rec = newRec(); state.day = dayOf(state.rec); state.view = 'rec'; render(); window.scrollTo(0, 0); return; }
      if (t.hasAttribute('data-ip-open')) {
        var id = t.getAttribute('data-ip-open');
        data.pat.forEach(function (p) { if (p.id === id) state.rec = p; });
        if (state.rec) { state.day = dayOf(state.rec); state.view = 'rec'; render(); window.scrollTo(0, 0); }
        return;
      }
      if (t.hasAttribute('data-ip-back')) { if (state.rec && ((state.rec.name || '').trim() || Object.keys(state.rec.marks || {}).length)) ensure(); state.view = 'list'; state.rec = null; state.rep = null; render(); window.scrollTo(0, 0); return; }
      if (t.hasAttribute('data-ip-rep')) {
        var now = new Date();
        state.rep = { m: now.getMonth() + 1, y: now.getFullYear() };
        state.view = 'rep'; render(); window.scrollTo(0, 0); return;
      }
      if (t.hasAttribute('data-ip-repgo')) {
        var mv = Number((($('ip-r-m') || {}).value || '').trim()), yv = Number((($('ip-r-y') || {}).value || '').trim());
        if (!(mv >= 1 && mv <= 12) || !(yv > 2000)) { toast('اكتب شهر 1-12 وعام صحيح'); return; }
        state.rep = { m: mv, y: yv }; render(); return;
      }
      if (t.hasAttribute('data-ip-day')) {
        var step = Number(t.getAttribute('data-ip-day'));
        state.day = Math.max(1, Math.min(DAYS, state.day + step));
        render(); return;
      }
      if (t.hasAttribute('data-ip-today')) { state.day = dayOf(state.rec); render(); return; }
      if (t.hasAttribute('data-ip-goto')) {
        var n = Number((($('ip-goto') || {}).value || '').trim());
        if (!(n >= 1 && n <= DAYS)) { toast('اكتب يوم من ١ لـ ٣١'); return; }
        state.day = n; render(); return;
      }
      if (t.hasAttribute('data-ip-mark')) {
        var p = state.rec; if (!p) return;
        var k = t.getAttribute('data-ip-mark');
        p.marks = p.marks || {};
        p.marks[k] = p.marks[k] ? 0 : 1;
        ensure(); render(); return;
      }
      if (t.hasAttribute('data-ip-save')) {
        var r = state.rec; if (!r) return;
        r.name = (($('ip-name') || {}).value || '').trim();
        r.fileNo = (($('ip-file') || {}).value || '').trim();
        r.dept = (($('ip-dept') || {}).value || '').trim();
        r.gov = (($('ip-gov') || {}).value || '').trim();
        r.hosp = (($('ip-hosp') || {}).value || '').trim();
        r.cultures = (($('ip-cult') || {}).value || '').trim();
        var adm = toISO((($('ip-adm') || {}).value) || ''); if (adm) r.admitDate = adm;
        var s0 = toISO((($('ip-s') || {}).value) || ''); if (s0) r.isoStart = s0;
        var e0 = toISO((($('ip-e') || {}).value) || ''); if (e0) r.isoEnd = e0;
        var my = String((($('ip-my') || {}).value) || '').trim().split(/\s+/);
        if (my[0]) r.month = my[0];
        if (my[1]) r.year = my[1];
        if (!r.name) { toast('اكتب اسم المريض'); return; }
        var found = -1;
        data.pat.forEach(function (x, i) { if (x.id === r.id) found = i; });
        if (found >= 0) data.pat[found] = r; else data.pat.push(r);
        save();
        state.view = 'list'; state.rec = null;
        render(); window.scrollTo(0, 0);
        toast('سجل المريض اتحفظ');
        return;
      }
      if (t.hasAttribute('data-ip-del')) {
        var did = t.getAttribute('data-ip-del'), df = null;
        data.pat.forEach(function (x) { if (x.id === did) df = x; });
        if (!df || !window.IPCDel) return;
        window.IPCDel.ask({
          id: 'isopat-' + df.id, label: 'سجل مريض — عزل التلامس — ' + (df.name || 'بدون اسم') + (df.fileNo ? ' · ملف ' + df.fileNo : ''),
          date: df.isoStart || '', by: '', cloud: false,
          del: function () { data.pat = data.pat.filter(function (x) { return x.id !== did; }); save(); },
          after: function () { render(); }
        });
        return;
      }
    });
    root.addEventListener('input', function (e) {
      var el = e.target, p = state.rec;
      if (!p) return;
      if (el.id === 'ip-name') { p.name = el.value; ensure(); return; }
      if (el.id === 'ip-file') { p.fileNo = el.value; return; }
      if (el.id === 'ip-dept') { p.dept = el.value; ensure(); return; }
      if (el.id === 'ip-gov') { p.gov = el.value; return; }
      if (el.id === 'ip-hosp') { p.hosp = el.value; return; }
      if (el.id === 'ip-cult') { p.cultures = el.value; return; }
      if (el.id === 'ip-s') { var v0 = toISO(el.value); if (v0) { p.isoStart = v0; ensure(); } return; }
      if (el.id === 'ip-e') { var v1 = toISO(el.value); if (v1) { p.isoEnd = v1; ensure(); } return; }
    });
  }

  function open() {
    root = $('ipRoot');
    if (!root) return;
    css(); load(); bind();
    if (state.view === 'rec' && state.rec) { /* رجوع لنفس المريض بعد تنقل */ }
    render();
  }

  /* استمارة (3) كشاشة مستقلة: نفس الحساب، بتفتح من غير ما تدخل على مريض. */
  function openRep() {
    root = $('ipRoot');
    if (!root) return;
    css(); load(); bind();
    if (!state.rep) { var now = new Date(); state.rep = { m: now.getMonth() + 1, y: now.getFullYear() }; }
    state.view = 'rep';
    render();
    window.scrollTo(0, 0);
  }

  return { open: open, openRep: openRep, score: score, rep: function (m, y) { state.rep = { m: m, y: y }; return repData(); }, THRESH: THRESH };
})();
