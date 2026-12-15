/* IPC tracker — «العزل»: (أ) استمارة تقييم احتياطات عزل التلامس — مستوى المنشأة (39 بندًا في 5 كتل)،
   (ب) متابعة يومية لكل مريض (14 معيارًا × 31 يومًا) والمعادلة المطبوعة:
   الإجمالي الشهري = مجموع الإجمالي اليومي ÷ (عدد أيام المتابعة × 14) × 100. مفيش NA في الشبكة. */
window.IPCIsolation = (function () {
  'use strict';
  var D = null, loadErr = '';
  var data = { fac: [], pat: [] };
  var state = { view: 'list', fac: null, pat: null, noteOpen: {} };
  var DAYS = 31, CRIT = 14;
  /* المعايير الـ14 كما هي مطبوعة على نموذج المتابعة اليومية للمريض (استمارة 31 يومًا) */
  var CRITS = ['يتم عزل المريض في غرفة فردية', 'يتم تطبيق اشتراطات العزل الجماعي في حال تعذر استخدام غرفة فردية', 'يتم وضع الأثاث الضروري فقط داخل غرفة العزل', 'يتم الالتزام بوضع علامة إرشادية على باب غرفة العزل', 'يتم الالتزام بوضع أدوات الوقاية الشخصية عند مدخل غرفة مريض العزل أو في الغرفة الأمامية إن وجدت', 'يتم الالتزام بارتداء الجاون والقفازات قبل الدخول لغرفة مريض العزل', 'يتم الالتزام بخلع القفازات والجاون قبل الخروج من غرفة مريض العزل (عند باب الغرفة)', 'يتم الالتزام بالطريقة الصحيحة والترتيب الصحيح لارتداء وخلع الواقيات الشخصية', 'يتم الالتزام بنظافة وتطهير الأيدي بالطريقة الصحيحة بعد الخروج من غرفة مريض العزل', 'يتم التخلص من جميع المخلفات غير الحادة والناتجة من غرف العزل داخل حاويات للمخلفات بأكياس حمراء', 'يتم الالتزام بإجراءات النظافة البيئية مع الاهتمام بالأسطح الأكثر تلامساً', 'تخصيص المعدات والأدوات الطبية قدر الإمكان مع إعادة المعالجة بين استخدام مريض والآخر', 'الحد من الزيارة إلا للضرورة مع تطبيق الاحتياطات اللازمة', 'الحد من تنقل المريض خارج الغرفة إلا للضرورة مع تطبيق الاحتياطات اللازمة'];


  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function uid() { return 'i' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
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

  function load() {
    var d = null;
    try { d = IPCStore.getBlob ? IPCStore.getBlob('iso') : null; } catch (e) {}
    data = d && typeof d === 'object' ? d : { fac: [], pat: [] };
    if (!Array.isArray(data.fac)) data.fac = [];
    if (!Array.isArray(data.pat)) data.pat = [];
  }
  function save() { try { if (IPCStore.setBlob) IPCStore.setBlob('iso', data); } catch (e) {} }
  function toast(m) {
    var t = $('toast'); if (!t) return;
    t.textContent = m; t.classList.add('on');
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove('on'); }, 2200);
  }
  function loadDef() {
    return fetch('./rounds.json?t=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); })
      .then(function (j) { D = j.iso_facility; loadErr = ''; })
      .catch(function (e) { loadErr = 'ملف البنود مش محمّل: ' + e.message; });
  }
  function secs() { return (D && D.sections) || []; }

  function facScore(f) {
    var out = [], ts = 0, ta = 0;
    secs().forEach(function (s, si) {
      var sc = 0, ap = 0, na = 0;
      s.items.forEach(function (it, ii) {
        var v = (f.answers || {})[si + ':' + ii];
        if (v === 'y') { sc += 2; ap++; } else if (v === 'p') { sc += 1; ap++; } else if (v === 'z') { ap++; } else if (v === 'na') { na++; }
      });
      ts += sc; ta += ap;
      out.push({ si: si, t: s.t, sc: sc, ap: ap, na: na, pct: ap ? r1(sc * 100 / (2 * ap)) : null });
    });
    return { blocks: out, total: r1(ts * 100 / (2 * (ta || 1))), ts: ts, ta: ta };
  }

  function patScore(p) {
    var marks = p.marks || {}, days = {}, sum = 0;
    Object.keys(marks).forEach(function (k) {
      if (!marks[k]) return;
      var parts = k.split(':'), d = Number(parts[1]);
      if (!days[d]) days[d] = 0;
      days[d]++; sum++;
    });
    var nd = Object.keys(days).length;
    var monthly = nd ? r1(sum * 100 / (nd * CRIT)) : null;
    return { sum: sum, days: nd, daily: days, monthly: monthly };
  }

  function newFac() { return { id: uid(), gov: '', hosp: '', date: today(), assessor: '', answers: {}, notes: {} }; }
  function newPat() {
    return { id: uid(), gov: '', hosp: '', dept: '', admitDate: '', fileNo: '', name: '', isoStart: '', isoEnd: '', month: '', year: '', marks: {}, createdAt: Date.now() };
  }

  function listView() {
    var html = '<div class="card rn-block" style="padding:13px 14px"><div class="rn-bh">العزل</div>' +
      '<div class="rn-hint" style="margin-bottom:8px">(أ) استمارة المنشأة: 39 بندًا في 5 كتل، سلّم 2/1/0/NA. (ب) متابعة يومية لكل مريض: 14 معيارًا × 31 يومًا.</div>' +
      '<div class="rn-two"><button class="btn btn-primary" type="button" data-iso-newfac="1">استمارة المنشأة جديدة</button>' +
      '<button class="btn" type="button" data-iso-newpat="1">متابعة مريض جديدة</button></div></div>';
    if (D) {
      var n = 0; secs().forEach(function (s) { n += s.items.length; });
      html += '<div class="card rn-block"><div class="rn-tr"><span>بنود المنشأة</span><span>' + n + ' بند · ' + (n * 2) + ' درجة</span></div>' +
        '<div class="rn-tr"><span>متابعة المريض</span><span>14 معيارًا × 31 يومًا</span></div></div>';
    }
    html += '<div class="card rn-block"><div class="rn-bh">استمارات المنشأة (' + data.fac.length + ')</div>';
    if (!data.fac.length) html += '<div class="hint">مفيش استمارة لسه.</div>';
    data.fac.slice().reverse().forEach(function (f) {
      var s = facScore(f);
      html += '<div class="rn-row"><div class="rn-r1"><b>' + esc(f.hosp || 'بدون مستشفى') + '</b><small>' + esc(dmy(f.date)) + ' · ' + (s.ta ? s.ts + '/' + (2 * s.ta) : 'مش مقيمة') + '</small></div>' +
        '<span class="rn-pct">' + (s.ta ? s.total + '٪' : '—') + '</span>' +
        '<button class="rn-x" type="button" data-iso-openfac="' + f.id + '">فتح</button>' +
        '<button class="del-btn" type="button" data-iso-delfac="' + f.id + '">امسح</button></div>';
    });
    html += '</div>';
    html += '<div class="card rn-block"><div class="rn-bh">متابعات المرضى (' + data.pat.length + ')</div>';
    if (!data.pat.length) html += '<div class="hint">مفيش متابعة لسه.</div>';
    data.pat.slice().reverse().forEach(function (p) {
      var s = patScore(p);
      html += '<div class="rn-row"><div class="rn-r1"><b>' + esc(p.name || 'بدون اسم') + (p.fileNo ? ' · ملف ' + esc(p.fileNo) : '') + '</b><small>' + esc(p.dept || 'بدون قسم') + ' · ' + s.days + ' يوم متابعة</small></div>' +
        '<span class="rn-pct">' + fmt(s.monthly) + '</span>' +
        '<button class="rn-x" type="button" data-iso-openpat="' + p.id + '">فتح</button>' +
        '<button class="del-btn" type="button" data-iso-delpat="' + p.id + '">امسح</button></div>';
    });
    html += '</div>';
    return html;
  }

  function facView() {
    var f = state.fac;
    if (!D) return '<div class="card rn-block">' + (loadErr || 'بيتحمّل…') + '</div>';
    var s = facScore(f);
    var html = '<button class="back" type="button" data-iso-back="1" style="padding:6px 0">→ رجوع</button>';
    html += '<div class="card rn-block" style="padding:13px 14px"><div class="rn-bh">نموذج تقييم احتياطات عزل التلامس — مستوى المنشأة</div>' +
      '<div class="rn-two"><div class="fld"><label>المحافظة</label><input id="iso-gov" class="rn-in" value="' + esc(f.gov) + '" autocomplete="off"></div>' +
      '<div class="fld"><label>المستشفى</label><input id="iso-hosp" class="rn-in" value="' + esc(f.hosp) + '" autocomplete="off"></div></div>' +
      '<div class="rn-two" style="margin-top:7px"><div class="fld"><label>التاريخ</label><input id="iso-date" class="rn-in" inputmode="numeric" placeholder="يوم/شهر/سنة" value="' + esc(dmy(f.date)) + '"></div>' +
      '<div class="fld"><label>القائم بالتقييم</label><input id="iso-ass" class="rn-in" value="' + esc(f.assessor) + '" autocomplete="off"></div></div></div>';
    html += '<div class="card rn-block rn-sum"><div><b id="iso-tot">' + (s.ta ? s.total + '٪' : '—') + '</b><small>التقييم النهائي</small></div>' +
      '<div><b id="iso-sc">' + s.ts + '</b><small>الدرجة</small></div>' +
      '<div><b id="iso-ap">' + s.ta + '</b><small>بنود مطبقة</small></div>' +
      '<div><b id="iso-na">' + s.blocks.reduce(function (a, b) { return a + b.na; }, 0) + '</b><small>NA</small></div></div>';
    secs().forEach(function (sec, si) {
      var b = s.blocks[si];
      html += '<div class="card rn-block"><div class="rn-sec">' + esc(sec.t) + ' <i>' + b.sc + '/' + (2 * b.ap) + (b.na ? ' · NA ' + b.na : '') + ' · ' + fmt(b.pct) + '</i></div>';
      sec.items.forEach(function (it, ii) {
        var k = si + ':' + ii, v = (f.answers || {})[k], note = (f.notes || {})[k] || '';
        html += '<div class="rn-item"><div class="rn-q"><span class="rn-n">' + it.n + '.</span>' + esc(it.t) + '</div>' +
          '<div class="rn-yn" style="grid-template-columns:repeat(5,1fr)">' +
          fbtn(v, 'y', '٢', k) + fbtn(v, 'p', '١', k) + fbtn(v, 'z', '٠', k) + fbtn(v, 'na', 'NA', k) +
          '<button class="rn-b rn-nb' + (note ? ' has' : '') + '" type="button" data-iso-note="' + k + '">ملاحظة</button></div>' +
          (state.noteOpen[k] ? '<input class="rn-notein" data-iso-notein="' + k + '" value="' + esc(note) + '" placeholder="ملاحظة" autocomplete="off">' : '') +
          '</div>';
      });
      html += '</div>';
    });
    html += '<div class="rn-two"><button class="btn btn-primary" type="button" data-iso-savefac="1">حفظ الاستمارة</button>' +
      '<button class="btn" type="button" data-iso-back="1">رجوع</button></div>';
    return html;
  }
  function fbtn(cur, val, label, k) {
    var cls = 'rn-b' + (cur === val ? ' on ' + (val === 'y' ? 'y' : val === 'na' ? 'na' : val === 'z' ? 'n' : '') : '');
    return '<button class="' + cls + '" type="button" data-iso-a="' + val + '" data-iso-k="' + k + '">' + label + '</button>';
  }

  function patView() {
    var p = state.pat;
    if (!D) return '<div class="card rn-block">' + (loadErr || 'بيتحمّل…') + '</div>';
    var s = patScore(p);
    var html = '<button class="back" type="button" data-iso-back="1" style="padding:6px 0">→ رجوع</button>';
    html += '<div class="card rn-block" style="padding:13px 14px"><div class="rn-bh">نموذج تقييم احتياطات عزل التلامس لمرضى الميكروبات المقاومة — متابعة يومية</div>' +
      '<div class="rn-two"><div class="fld"><label>المحافظة</label><input id="iso-p-gov" class="rn-in" value="' + esc(p.gov) + '" autocomplete="off"></div>' +
      '<div class="fld"><label>المستشفى</label><input id="iso-p-hosp" class="rn-in" value="' + esc(p.hosp) + '" autocomplete="off"></div></div>' +
      '<div class="rn-two" style="margin-top:7px"><div class="fld"><label>القسم</label><input id="iso-p-dept" class="rn-in" value="' + esc(p.dept) + '" autocomplete="off"></div>' +
      '<div class="fld"><label>رقم الملف</label><input id="iso-p-file" class="rn-in" value="' + esc(p.fileNo) + '" autocomplete="off"></div></div>' +
      '<div class="fld" style="margin-top:7px"><label>اسم المريض</label><input id="iso-p-name" class="rn-in" value="' + esc(p.name) + '" autocomplete="off"></div>' +
      '<div class="rn-two" style="margin-top:7px"><div class="fld"><label>تاريخ دخول القسم</label><input id="iso-p-adm" class="rn-in" inputmode="numeric" placeholder="يوم/شهر/سنة" value="' + esc(dmy(p.admitDate)) + '"></div>' +
      '<div class="fld"><label>شهر … عام</label><input id="iso-p-month" class="rn-in" value="' + esc(p.month + (p.year ? ' ' + p.year : '')) + '" placeholder="اكتوبر 2026" autocomplete="off"></div></div>' +
      '<div class="rn-two" style="margin-top:7px"><div class="fld"><label>تاريخ بداية العزل</label><input id="iso-p-s" class="rn-in" inputmode="numeric" placeholder="يوم/شهر/سنة" value="' + esc(dmy(p.isoStart)) + '"></div>' +
      '<div class="fld"><label>تاريخ نهاية العزل</label><input id="iso-p-e" class="rn-in" inputmode="numeric" placeholder="يوم/شهر/سنة" value="' + esc(dmy(p.isoEnd)) + '"></div></div></div>';
    html += '<div class="card rn-block rn-sum"><div><b id="iso-p-mon">' + fmt(s.monthly) + '</b><small>الإجمالي الشهري</small></div>' +
      '<div><b id="iso-p-sum">' + s.sum + '</b><small>مجموع الالتزام</small></div>' +
      '<div><b id="iso-p-days">' + s.days + '</b><small>أيام المتابعة</small></div>' +
      '<div><b id="iso-p-max">' + (s.days * CRIT) + '</b><small>المقام</small></div></div>';
    html += '<div class="card rn-block" style="padding:10px;overflow:hidden"><div class="rn-hint" style="margin-bottom:6px">دوس على الخانة عشان تسجّل الالتزام بالمعيار في اليوم. الإجمالي الشهري = مجموع الإجمالي اليومي ÷ (عدد أيام المتابعة × 14) × 100.</div>' +
      '<div class="hy-scroll"><table class="hy-tbl iso-grid"><thead><tr><th class="hy-th0">المعيار</th>' +
      Array.from({ length: DAYS }, function (_, i) { return '<th>' + (i + 1) + '</th>'; }).join('') + '<th>إجمالي</th></tr></thead><tbody>';
    var C = CRITS;
    for (var c = 0; c < CRIT; c++) {
      html += '<tr><th class="hy-th0" style="white-space:normal;min-width:150px;font-size:10px">' + (c + 1) + '. ' + esc(C[c]) + '</th>';
      for (var d = 1; d <= DAYS; d++) {
        var on = (p.marks || {})[c + ':' + d];
        html += '<td class="iso-c' + (on ? ' on' : '') + '" data-iso-mark="' + c + ':' + d + '">' + (on ? '✓' : '') + '</td>';
      }
      var ctot = 0;
      for (var dc = 1; dc <= DAYS; dc++) { if ((p.marks || {})[c + ':' + dc]) ctot++; }
      html += '<td class="hy-td0">' + ctot + '</td></tr>';
    }
    html += '<tr class="hy-tot"><th class="hy-th0">الإجمالي اليومي</th>';
    for (var d2 = 1; d2 <= DAYS; d2++) html += '<td>' + ((s.daily || {})[d2] || '') + '</td>';
    html += '<td>' + s.sum + '</td></tr>';
    html += '</tbody></table></div></div>';
    html += '<div class="rn-two"><button class="btn btn-primary" type="button" data-iso-savepat="1">حفظ المتابعة</button>' +
      '<button class="btn" type="button" data-iso-back="1">رجوع</button></div>';
    return html;
  }

  function render() {
    var root = $('isoRoot');
    if (!root) return;
    root.innerHTML = state.fac ? facView() : state.pat ? patView() : listView();
  }
  function refresh() { render(); }

  function bind() {
    var root = $('isoRoot');
    if (!root || root._bound) return;
    root._bound = true;
    root.addEventListener('click', function (e) {
      var t = e.target.closest('[data-iso-newfac],[data-iso-newpat],[data-iso-openfac],[data-iso-openpat],[data-iso-back],[data-iso-a],[data-iso-note],[data-iso-mark],[data-iso-savefac],[data-iso-savepat],[data-iso-delfac],[data-iso-delpat]');
      if (!t) return;
      if (t.hasAttribute('data-iso-newfac')) { state.fac = newFac(); state.pat = null; render(); window.scrollTo(0, 0); return; }
      if (t.hasAttribute('data-iso-newpat')) { state.pat = newPat(); state.fac = null; render(); window.scrollTo(0, 0); return; }
      if (t.hasAttribute('data-iso-delfac')) {
        var dfid = t.getAttribute('data-iso-delfac');
        var df = null;
        data.fac.forEach(function (x) { if (x.id === dfid) df = x; });
        if (!df) return;
        if (window.IPCDel) {
          IPCDel.ask({
            id: df.id, label: 'استمارة منشأة — العزل — ' + (df.hosp || 'بدون مستشفى'), date: df.date, by: df.person || '', cloud: false,
            del: function () {
              data.fac = data.fac.filter(function (x) { return x.id !== dfid; });
              if (state.fac && state.fac.id === dfid) state.fac = null;
              save();
            },
            after: function () { render(); }
          });
        }
        return;
      }
      if (t.hasAttribute('data-iso-delpat')) {
        var dpid = t.getAttribute('data-iso-delpat');
        var dp = null;
        data.pat.forEach(function (x) { if (x.id === dpid) dp = x; });
        if (!dp) return;
        if (window.IPCDel) {
          IPCDel.ask({
            id: dp.id, label: 'متابعة مريض — العزل — ' + (dp.name || 'بدون اسم') + (dp.fileNo ? ' · ملف ' + dp.fileNo : ''), date: dp.date, by: dp.person || '', cloud: false,
            del: function () {
              data.pat = data.pat.filter(function (x) { return x.id !== dpid; });
              if (state.pat && state.pat.id === dpid) state.pat = null;
              save();
            },
            after: function () { render(); }
          });
        }
        return;
      }
      if (t.hasAttribute('data-iso-openfac')) { var id = t.getAttribute('data-iso-openfac'); data.fac.forEach(function (f) { if (f.id === id) state.fac = f; }); render(); window.scrollTo(0, 0); return; }
      if (t.hasAttribute('data-iso-openpat')) { var id2 = t.getAttribute('data-iso-openpat'); data.pat.forEach(function (p) { if (p.id === id2) state.pat = p; }); render(); window.scrollTo(0, 0); return; }
      if (t.hasAttribute('data-iso-back')) { state.fac = null; state.pat = null; render(); window.scrollTo(0, 0); return; }
      if (t.hasAttribute('data-iso-a')) {
        var f = state.fac; if (!f) return;
        var k = t.getAttribute('data-iso-k'), v = t.getAttribute('data-iso-a');
        f.answers = f.answers || {};
        f.answers[k] = f.answers[k] === v ? '' : v;
        render(); return;
      }
      if (t.hasAttribute('data-iso-note')) { var nk = t.getAttribute('data-iso-note'); state.noteOpen[nk] = !state.noteOpen[nk]; render(); return; }
      if (t.hasAttribute('data-iso-mark')) {
        var p = state.pat; if (!p) return;
        var mk = t.getAttribute('data-iso-mark');
        p.marks = p.marks || {};
        p.marks[mk] = p.marks[mk] ? 0 : 1;
        var sc = patScore(p);
        t.classList.toggle('on', !!p.marks[mk]);
        t.textContent = p.marks[mk] ? '✓' : '';
        if ($('iso-p-mon')) $('iso-p-mon').textContent = fmt(sc.monthly);
        if ($('iso-p-sum')) $('iso-p-sum').textContent = sc.sum;
        if ($('iso-p-days')) $('iso-p-days').textContent = sc.days;
        if ($('iso-p-max')) $('iso-p-max').textContent = sc.days * CRIT;
        return;
      }
      if (t.hasAttribute('data-iso-savefac')) {
        var f2 = state.fac; if (!f2) return;
        f2.gov = (($('iso-gov') || {}).value || '').trim();
        f2.hosp = (($('iso-hosp') || {}).value || '').trim();
        f2.assessor = (($('iso-ass') || {}).value || '').trim();
        var iso = toISO((($('iso-date') || {}).value) || ''); if (iso) f2.date = iso;
        if (!f2.hosp) { toast('اكتب اسم المستشفى'); return; }
        var found = -1; data.fac.forEach(function (x, i) { if (x.id === f2.id) found = i; });
        if (found >= 0) data.fac[found] = f2; else data.fac.push(f2);
        save(); state.fac = null; render(); toast('الاستمارة اتحفظت'); return;
      }
      if (t.hasAttribute('data-iso-savepat')) {
        var p2 = state.pat; if (!p2) return;
        p2.gov = (($('iso-p-gov') || {}).value || '').trim();
        p2.hosp = (($('iso-p-hosp') || {}).value || '').trim();
        p2.dept = (($('iso-p-dept') || {}).value || '').trim();
        p2.fileNo = (($('iso-p-file') || {}).value || '').trim();
        p2.name = (($('iso-p-name') || {}).value || '').trim();
        var mmy = (($('iso-p-month') || {}).value || '').trim().split(/\s+/);
        p2.month = mmy[0] || ''; p2.year = mmy[1] || '';
        var a = toISO((($('iso-p-adm') || {}).value) || ''); if (a) p2.admitDate = a;
        var s2 = toISO((($('iso-p-s') || {}).value) || ''); if (s2) p2.isoStart = s2;
        var e2 = toISO((($('iso-p-e') || {}).value) || ''); if (e2) p2.isoEnd = e2;
        if (!p2.name) { toast('اكتب اسم المريض'); return; }
        var fnd = -1; data.pat.forEach(function (x, i) { if (x.id === p2.id) fnd = i; });
        if (fnd >= 0) data.pat[fnd] = p2; else data.pat.push(p2);
        save(); state.pat = null; render(); toast('المتابعة اتحفظت'); return;
      }
    });
    root.addEventListener('input', function (e) {
      var el = e.target, f = state.fac, p = state.pat;
      if (f) {
        if (el.id === 'iso-gov') { f.gov = el.value; return; }
        if (el.id === 'iso-hosp') { f.hosp = el.value; return; }
        if (el.id === 'iso-ass') { f.assessor = el.value; return; }
        if (el.hasAttribute('data-iso-notein')) { f.notes = f.notes || {}; f.notes[el.getAttribute('data-iso-notein')] = el.value; return; }
      }
      if (p) {
        if (el.id === 'iso-p-name') { p.name = el.value; return; }
        if (el.id === 'iso-p-dept') { p.dept = el.value; return; }
        if (el.id === 'iso-p-file') { p.fileNo = el.value; return; }
      }
    });
  }

  function css() {
    if ($('iso-style')) return;
    var st = document.createElement('style');
    st.id = 'iso-style';
    st.textContent = [
      '.hy-scroll{max-width:100%;overflow-x:auto;overflow-y:hidden;position:relative;contain:paint}',
      '.iso-grid{width:max-content;table-layout:auto}',
      '.iso-grid td.iso-c{width:22px;min-width:22px;padding:2px;font-size:11px;font-weight:800;color:var(--teal-d);cursor:pointer}',
      '.iso-grid td.iso-c.on{background:#e6f4ec}',
      '.iso-grid th,.iso-grid td{font-size:10px}',
      '.iso-grid .hy-th0{max-width:104px;min-width:104px;white-space:normal;line-height:1.35;font-size:9.5px}',
      '.iso-grid td.iso-c{width:19px;min-width:19px;font-size:10px}'
    ].join('');
    document.head.appendChild(st);
  }

  return { open: function () { css(); load(); bind(); if (!D) { render(); loadDef().then(render); } else render(); }, crits: CRITS, score: patScore, store: function () { return data; } };
})();
