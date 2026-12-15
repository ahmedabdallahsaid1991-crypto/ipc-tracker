/* IPC tracker — «نظافة الأيدي»: استمارة (1) هي الإدخال، واستمارة (2) و(3) تجميعيين بيتولّدوا منها.
   نص الاستمارة 1 بالحرف من ورق الوزارة: 16 فرصة، أعمدة الفرصة | الدواعي | الإجراء.
   الفئة المهنية: قائمة مقفولة بالأربعة (نفس استمارة 2) + تفصيل لو «فئات مهنية أخرى».
   «عدم غسل أو تطهير الأيدي» = فرصة من غير إجراء (مش بتتشال من المقام).
   المعدل = الإجراءات ÷ الفرص. قسم بلا فرص يطلع «—» مش صفر. */
window.IPCHygiene = (function () {
  'use strict';

  var CATS = [['doc', 'الأطباء'], ['nurse', 'التمريض'], ['worker', 'العمال'], ['other', 'فئات مهنية أخرى']];
  var MOMENTS = [
    ['m1', 'قبل التلامس مع المريض'],
    ['m2', 'قبل إجراء نظيف أو مانع للتلوث'],
    ['m3', 'عند خطر التعرض لإفرازات وسوائل جسم المريض'],
    ['m4', 'بعد التلامس مع المريض'],
    ['m5', 'بعد التلامس مع البيئة المحيطة للمريض']
  ];
  var ACTIONS = [['rub', 'دعك بالكحول'], ['soap', 'غسل بالماء والصابون'], ['none', 'عدم غسل أو تطهير الأيدي']];
  var DEPTS = ['العناية', 'الحضانة', 'العمليات', 'كشك النسا', 'الداخلي', 'الرعاية الوسطية', 'الكلى', 'الاستقبال', 'العيادات', 'التعقيم'];
  var ROWS = 16;

  var data = { header: { gov: '', hosp: '' }, pages: [] };
  var state = { view: 'form1', page: null };

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function uid() { return 'h' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function rate(a, o) { return o ? Math.round(a * 10000 / o) / 100 : null; }
  function fmt(p) { return p == null ? '—' : p + '٪'; }
  function today() { return new Date().toISOString().slice(0, 10); }
  function dmy(iso) { var p = String(iso || '').split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : ''; }
  function toISO(t) {
    var s = String(t || '').trim();
    var m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s);
    if (m) return m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
    return '';
  }

  function load() {
    var d = null;
    try { d = IPCStore.getBlob ? IPCStore.getBlob('hygiene') : null; } catch (e) {}
    data = d && typeof d === 'object' ? d : { header: {}, pages: [] };
    if (!data.header) data.header = {};
    if (!Array.isArray(data.pages)) data.pages = [];
  }
  function save() { try { if (IPCStore.setBlob) IPCStore.setBlob('hygiene', data); } catch (e) {} }

  function toast(m) {
    var t = $('toast'); if (!t) return;
    t.textContent = m; t.classList.add('on');
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove('on'); }, 2200);
  }

  function newPage() {
    return { id: uid(), date: today(), gov: data.header.gov || '', hosp: data.header.hosp || '', assessor: '', dept: '', cat: '', catOther: '', rows: [], createdAt: Date.now() };
  }
  function rowOf(p, i) { p.rows = p.rows || []; if (!p.rows[i]) p.rows[i] = { m: '', a: '' }; return p.rows[i]; }

  /* كل صف فيه لحظة = فرصة. الإجراء 'none' = فرصة من غير إجراء. */
  function obs() {
    var out = [];
    data.pages.forEach(function (p) {
      (p.rows || []).forEach(function (r) {
        if (!r || !r.m || !p.dept) return;
        out.push({ dept: p.dept, cat: p.cat || 'other', catOther: p.catOther || '', moment: r.m, done: !!(r.a && r.a !== 'none'), action: r.a || '', date: p.date, page: p.id });
      });
    });
    return out;
  }

  function depts() {
    var seen = {}, out = [];
    DEPTS.forEach(function (d) { seen[d] = 1; out.push(d); });
    data.pages.forEach(function (p) { if (p.dept && !seen[p.dept]) { seen[p.dept] = 1; out.push(p.dept); } });
    return out;
  }

  function matrix() {
    var rows = {}, order = [];
    obs().forEach(function (ob) {
      if (order.indexOf(ob.dept) < 0) order.push(ob.dept);
      if (!rows[ob.dept]) { rows[ob.dept] = {}; CATS.forEach(function (c) { rows[ob.dept][c[0]] = { o: 0, a: 0 }; }); }
      var c = rows[ob.dept][ob.cat] ? ob.cat : 'other';
      rows[ob.dept][c].o++; if (ob.done) rows[ob.dept][c].a++;
    });
    return { rows: rows, order: order };
  }
  function matrixM() {
    var rows = {}, order = [];
    obs().forEach(function (ob) {
      if (order.indexOf(ob.dept) < 0) order.push(ob.dept);
      if (!rows[ob.dept]) { rows[ob.dept] = {}; MOMENTS.forEach(function (m) { rows[ob.dept][m[0]] = { o: 0, a: 0 }; }); }
      rows[ob.dept][ob.moment].o++; if (ob.done) rows[ob.dept][ob.moment].a++;
    });
    return { rows: rows, order: order };
  }

  /* ===== تصدير Excel: استمارة 1 + 2 + 3 ===== */
  function xlSheets() {
    var h = data.header || {};
    var meta = [];
    if (h.gov) meta.push('المحافظة: ' + h.gov);
    if (h.hosp) meta.push('المستشفى: ' + h.hosp);
    if (h.month) meta.push('الشهر: ' + h.month);
    if (h.year) meta.push('السنة: ' + h.year);
    var metaLine = meta.join('  ·  ');

    var r1 = [], m1 = [];
    r1.push([{ v: 'استمارة (1) — رصد نظافة الأيدي', b: true }, {}, {}, {}, {}]);
    m1.push('A1:E1');
    r1.push([{ v: metaLine, c: true }, {}, {}, {}, {}]);
    m1.push('A2:E2');
    var pages = data.pages || [];
    pages.forEach(function (p, pi) {
      var rows = (p.rows || []).filter(function (x) { return x && x.m; });
      var acts = rows.filter(function (x) { return x.a && x.a !== 'none'; }).length;
      r1.push([{ v: '', b: true },
        { v: 'صفحة ' + (pi + 1) + ' — ' + (p.dept || 'بدون قسم') + ' / ' + catLabel(p.cat, p.catOther), b: true },
        { v: p.date ? dmy(p.date) : '', b: true }, { v: 'المقيّم: ' + (p.assessor || '—'), b: true },
        { v: acts + ' / ' + rows.length, b: true }]);
      r1.push([{ v: 'م', b: true }, { v: 'الدواعي (اللحظة)', b: true }, { v: 'الإجراء', b: true }, { v: 'ملتزم؟', b: true }, { v: '', b: true }]);
      rows.forEach(function (row, i) {
        r1.push([{ v: i + 1 }, { v: momLabel(row.m) }, { v: (ACTIONS.filter(function (a) { return a[0] === row.a; })[0] || ['', ''])[1] },
          { v: row.a && row.a !== 'none' ? 'نعم' : 'لا' }, { v: '' }]);
      });
    });
    if (!pages.length) r1.push([{ v: 'مفيش صفحات مسجلة' }]);

    var M = matrix(), r2 = [], m2 = ['A1:H1', 'A2:H2'];
    r2.push([{ v: 'استمارة (2) — الأداء حسب الفئة المهنية', b: true }, {}, {}, {}, {}, {}, {}, {}]);
    r2.push([{ v: metaLine, c: true }, {}, {}, {}, {}, {}, {}, {}]);
    var hdr = [{ v: 'القسم', b: true }];
    CATS.forEach(function (c) { hdr.push({ v: c[1] + ' — فرص', b: true }, { v: c[1] + ' — أداء', b: true }); });
    hdr.push({ v: 'الإجمالي فرص', b: true }, { v: 'الإجمالي أداء', b: true });
    r2.push(hdr);
    var tO = 0, tA = 0;
    M.order.forEach(function (d) {
      var row = [{ v: d }], so = 0, sa = 0;
      CATS.forEach(function (c) {
        var cell = M.rows[d][c[0]] || { o: 0, a: 0 };
        row.push({ v: cell.o }, { v: cell.a });
        so += cell.o; sa += cell.a;
      });
      row.push({ v: so, b: true }, { v: sa, b: true });
      tO += so; tA += sa;
      r2.push(row);
    });
    r2.push([{ v: 'الإجمالي', b: true }].concat(CATS.map(function () { return { v: '', b: true }; })).concat([{ v: tO, b: true }, { v: tA, b: true }]));
    r2.push([{ v: 'المعدل العام', b: true }, { v: rate(tA, tO) == null ? '—' : rate(tA, tO) + '%', b: true }]);

    var MM = matrixM(), r3 = [], m3 = ['A1:G1', 'A2:G2'];
    r3.push([{ v: 'استمارة (3) — الأداء حسب اللحظات الخمس', b: true }, {}, {}, {}, {}, {}, {}]);
    r3.push([{ v: metaLine, c: true }, {}, {}, {}, {}, {}, {}]);
    var hdr3 = [{ v: 'القسم', b: true }];
    MOMENTS.forEach(function (m) { hdr3.push({ v: m[1] + ' — فرص', b: true }, { v: m[1] + ' — أداء', b: true }); });
    r3.push(hdr3);
    var uO = 0, uA = 0;
    MM.order.forEach(function (d) {
      var row = [{ v: d }], so = 0, sa = 0;
      MOMENTS.forEach(function (m) {
        var cell = MM.rows[d][m[0]] || { o: 0, a: 0 };
        row.push({ v: cell.o }, { v: cell.a });
        so += cell.o; sa += cell.a;
      });
      uO += so; uA += sa;
      r3.push(row);
    });
    r3.push([{ v: 'الإجمالي', b: true }].concat(MOMENTS.map(function () { return { v: '', b: true }; })).concat([{ v: uO, b: true }, { v: uA, b: true }]));
    r3.push([{ v: 'المعدل العام', b: true }, { v: rate(uA, uO) == null ? '—' : rate(uA, uO) + '%', b: true }]);

    var w1 = [{ w: 6 }, { w: 40 }, { w: 22 }, { w: 10 }, { w: 12 }];
    var w2 = [{ w: 18 }].concat(CATS.map(function () { return [{ w: 12 }, { w: 12 }]; }).reduce(function (a, b) { return a.concat(b); }, [])).concat([{ w: 12 }, { w: 12 }]);
    var w3 = [{ w: 18 }].concat(MOMENTS.map(function () { return [{ w: 13 }, { w: 13 }]; }).reduce(function (a, b) { return a.concat(b); }, []));
    return [
      { name: 'استمارة 1', cols: w1, rows: r1, merges: m1 },
      { name: 'استمارة 2', cols: w2, rows: r2, merges: m2 },
      { name: 'استمارة 3', cols: w3, rows: r3, merges: m3 }
    ];
  }

  function exportXlsx(returnBlob) {
    if (!window.IPCXlsxW) { toast('مكتبة Excel مش محمّلة'); return null; }
    load();
    var blob = IPCXlsxW.build({ sheets: xlSheets() });
    if (returnBlob) return blob;
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'IPC-نظافة-الأيدي-' + today() + '.xlsx';
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
    return blob;
  }

  function tabs() {
    var t = [['form1', 'استمارة 1 — الرصد'], ['f2', 'استمارة 2'], ['f3', 'استمارة 3'], ['list', 'الصفحات']];
    return '<div class="chips" style="margin-bottom:10px">' + t.map(function (x) {
      return '<button class="chip-btn' + (state.view === x[0] ? ' on' : '') + '" type="button" data-hy-view="' + x[0] + '">' + x[1] + '</button>';
    }).join('') + '</div>' +
      '<button class="btn" type="button" data-hy-xl="1" style="width:100%;margin-bottom:10px">تصدير Excel — الاستمارات 1 و2 و3</button>';
  }

  /* ---------- استمارة 1 ---------- */
  function pageList() {
    var html = '<div class="card rn-block" style="padding:13px 14px"><div class="rn-bh">استمارة رقم (1): تقييم الالتزام بنظافة وتطهير الأيدي</div>' +
      '<div class="rn-hint" style="margin-bottom:8px">كل صفحة = قسم واحد + فئة مهنية واحدة + تاريخ. 16 فرصة، وتزيد صفوف لو احتجت.</div>' +
      '<button class="btn btn-primary" type="button" data-hy-newpage="1" style="width:100%">صفحة جديدة</button></div>';
    var n = obs().length, a = obs().filter(function (o) { return o.done; }).length;
    html += '<div class="card rn-block rn-sum"><div><b>' + data.pages.length + '</b><small>صفحات</small></div>' +
      '<div><b>' + n + '</b><small>فرص</small></div><div><b>' + a + '</b><small>إجراءات</small></div>' +
      '<div><b>' + fmt(rate(a, n)) + '</b><small>المعدل</small></div></div>';
    html += '<div class="card rn-block"><div class="rn-bh">الصفحات المحفوظة</div>';
    if (!data.pages.length) html += '<div class="hint">مفيش صفحة لسه.</div>';
    data.pages.slice().reverse().forEach(function (p) {
      var filled = (p.rows || []).filter(function (r) { return r && r.m; }).length;
      var acts = (p.rows || []).filter(function (r) { return r && r.m && r.a && r.a !== 'none'; }).length;
      html += '<div class="rn-row"><div class="rn-r1"><b>' + esc(p.dept || 'بدون قسم') + ' · ' + esc(catLabel(p.cat, p.catOther)) + '</b>' +
        '<small>' + esc(dmy(p.date)) + ' · ' + filled + ' فرصة · ' + acts + ' إجراء · ' + fmt(rate(acts, filled)) + '</small></div>' +
        '<button class="rn-x" type="button" data-hy-openpage="' + p.id + '">فتح</button></div>';
    });
    html += '</div>';
    /* زر البيانات التجريبية لمشرف الجهاز بس — أي حد تاني مش بيشوفه خالص */
    var isDevAdmin = false;
    try { isDevAdmin = !!(window.IPCAdmin && window.IPCAdmin.isAdmin && window.IPCAdmin.isAdmin()); } catch (e) { isDevAdmin = false; }
    html += '<div class="rn-two">' +
      (isDevAdmin ? '<button class="btn" type="button" data-hy-demo="1">بيانات تجريبية (202) — للمشرف</button>' : '') +
      '<button class="btn" type="button" data-hy-clear="1">مسح الكل</button></div>';
    return html;
  }

  function catLabel(cat, other) {
    var c = CATS.filter(function (x) { return x[0] === cat; })[0];
    return (c ? c[1] : '—') + (cat === 'other' && other ? ' (' + other + ')' : '');
  }
  function momLabel(m) {
    var x = MOMENTS.filter(function (y) { return y[0] === m; })[0];
    return x ? x[1] : '—';
  }

  function pageForm() {
    var p = state.page;
    var filled = (p.rows || []).filter(function (r) { return r && r.m; }).length;
    var acts = (p.rows || []).filter(function (r) { return r && r.m && r.a && r.a !== 'none'; }).length;
    var n = Math.max(ROWS, (p.rows || []).length);
    var html = '<button class="back" type="button" data-hy-view="form1" style="padding:6px 0">→ رجوع للصفحات</button>';
    html += '<div class="card rn-block" style="padding:13px 14px">' +
      '<div class="rn-bh">استمارة رقم (1): تقييم الالتزام بنظافة وتطهير الأيدي</div>' +
      '<div class="rn-two"><div class="fld"><label>المحافظة</label><input id="hy-gov" class="rn-in" value="' + esc(p.gov) + '" autocomplete="off"></div>' +
      '<div class="fld"><label>المستشفى</label><input id="hy-hosp" class="rn-in" value="' + esc(p.hosp) + '" autocomplete="off"></div></div>' +
      '<div class="rn-two" style="margin-top:7px"><div class="fld"><label>الشهر</label><input id="hy-month" class="rn-in" value="' + esc(data.header.month || '') + '" placeholder="اكتوبر" autocomplete="off"></div>' +
      '<div class="fld"><label>العام</label><input id="hy-year" class="rn-in" inputmode="numeric" value="' + esc(data.header.year || '') + '" placeholder="2026"></div></div>' +
      '<div class="rn-two" style="margin-top:7px"><div class="fld"><label>القائم بالتقييم</label><input id="hy-ass" class="rn-in" value="' + esc(p.assessor) + '" autocomplete="off"></div>' +
      '<div class="fld"><label>التاريخ</label><input id="hy-date" class="rn-in" inputmode="numeric" placeholder="يوم/شهر/سنة" value="' + esc(dmy(p.date)) + '"></div></div>' +
      '<div class="fld" style="margin-top:7px"><label>القسم</label><select id="hy-dept" class="rn-in">' +
      '<option value="">اختار القسم</option>' + depts().map(function (d) { return '<option' + (p.dept === d ? ' selected' : '') + '>' + esc(d) + '</option>'; }).join('') +
      '<option value="__new">+ قسم آخر…</option></select></div>' +
      '<div class="fld" style="margin-top:7px"><label>الفئة المهنية</label><select id="hy-cat" class="rn-in">' +
      '<option value="">اختار الفئة</option>' + CATS.map(function (c) { return '<option value="' + c[0] + '"' + (p.cat === c[0] ? ' selected' : '') + '>' + c[1] + '</option>'; }).join('') +
      '</select></div>' +
      (p.cat === 'other' ? '<div class="fld" style="margin-top:7px"><label>تفصيل الفئة</label><input id="hy-catother" class="rn-in" value="' + esc(p.catOther) + '" placeholder="مثال: فني إشاعة" autocomplete="off"></div>' : '') +
      '</div>';

    html += '<div class="card rn-block rn-sum"><div><b>' + filled + '</b><small>فرص</small></div><div><b>' + acts + '</b><small>إجراءات</small></div>' +
      '<div><b>' + fmt(rate(acts, filled)) + '</b><small>المعدل</small></div><div><b>' + (n - filled) + '</b><small>فاضل</small></div></div>';

    html += '<div class="card rn-block"><div class="rn-bh">الفرص</div>';
    for (var i = 0; i < n; i++) {
      var r = (p.rows || [])[i] || { m: '', a: '' };
      html += '<div class="hy-row"><div class="hy-rn">' + (i + 1) + '</div><div class="hy-rb">' +
        '<select class="rn-in hy-sel" data-hy-rm="' + i + '"><option value="">الدواعي</option>' +
        MOMENTS.map(function (m) { return '<option value="' + m[0] + '"' + (r.m === m[0] ? ' selected' : '') + '>' + m[1] + '</option>'; }).join('') +
        '</select><div class="hy-acts">' +
        ACTIONS.map(function (a) {
          return '<button class="hy-ab' + (r.a === a[0] ? ' on ' + a[0] : '') + '" type="button" data-hy-ra="' + a[0] + '" data-hy-ri="' + i + '">' + a[1] + '</button>';
        }).join('') + '</div></div></div>';
    }
    html += '<button class="btn" type="button" data-hy-morerows="1" style="width:100%;margin-top:8px">+ زوّد صفوف</button></div>';

    html += '<div class="rn-two"><button class="btn btn-primary" type="button" data-hy-savepage="1">حفظ الصفحة</button>' +
      '<button class="btn" type="button" data-hy-view="form1">رجوع</button></div>';
    return html;
  }

  /* ---------- استمارة 2 و3 ---------- */
  function tblHead(cols, first) {
    return '<tr><th class="hy-th0">' + first + '</th>' + cols.map(function (c) { return '<th colspan="3">' + c + '</th>'; }).join('') +
      '<th colspan="3">الإجمالي</th></tr><tr><th class="hy-th0"></th>' + cols.map(function () {
        return '<th>الفرص</th><th>الاجراءات</th><th>معدل الالتزام</th>';
      }).join('') + '<th>الفرص</th><th>الاجراءات</th><th>معدل الالتزام</th></tr>';
  }

  var MONTHS = ['يناير', 'فبراير', 'مارس', 'ابريل', 'مايو', 'يونيو', 'يوليو', 'اغسطس', 'سبتمبر', 'اكتوبر', 'نوفمبر', 'ديسمبر'];
  function period() {
    var m = data.header.month || '', y = data.header.year || '';
    if (!m || !y) {
      var d = '';
      data.pages.forEach(function (p) { if (p.date && p.date > d) d = p.date; });
      if (d) {
        var parts = d.split('-');
        if (!y) y = parts[0] || '';
        if (!m) m = MONTHS[(Number(parts[1]) || 1) - 1] || '';
      }
    }
    return { m: m, y: y };
  }
  function formHead(title, sub) {
    var g = '', h = '';
    data.pages.forEach(function (p) { if (!g && p.gov) g = p.gov; if (!h && p.hosp) h = p.hosp; });
    var pr = period();
    return '<div class="card rn-block" style="padding:13px 14px"><div class="rn-bh">' + title + '</div>' +
      '<div class="rn-hint">' + sub + '</div>' +
      '<div class="rn-hint" style="margin-top:6px">الشهر: ' + esc(pr.m || '—') + ' · العام: ' + esc(pr.y || '—') + '</div>' +
      '<div class="rn-hint">المحافظة: ' + esc(data.header.gov || g || '—') + ' · المستشفى: ' + esc(data.header.hosp || h || '—') + '</div></div>';
  }

  function form2() {
    var m = matrix();
    var html = formHead('استمارة رقم (2): حساب معدل الالتزام بنظافة وتطهير الأيدي طبقاً للأقسام والفئات المهنية المختلفة',
      'بتتولّد أوتوماتيك من استمارة (1) — مفيش إدخال تاني.');
    var catLabelList = CATS.map(function (c) {
      if (c[0] !== 'other') return c[1];
      var det = obs().filter(function (o) { return o.cat === 'other' && o.catOther; }).map(function (o) { return o.catOther; });
      return 'فئات مهنية أخرى' + (det.length ? ' : ' + det[0] : '');
    });
    var tot = {}; CATS.forEach(function (c) { tot[c[0]] = { o: 0, a: 0 }; });
    var t = '<div class="hy-scroll"><table class="hy-tbl"><thead>' + tblHead(catLabelList, 'القسم') + '</thead><tbody>';
    m.order.forEach(function (d) {
      var r = m.rows[d], to = 0, ta = 0;
      t += '<tr><th class="hy-th0">' + esc(d) + '</th>';
      CATS.forEach(function (c) {
        var x = r[c[0]] || { o: 0, a: 0 };
        to += x.o; ta += x.a; tot[c[0]].o += x.o; tot[c[0]].a += x.a;
        t += '<td>' + x.o + '</td><td>' + x.a + '</td><td class="hy-rt">' + fmt(rate(x.a, x.o)) + '</td>';
      });
      t += '<td class="hy-td0">' + to + '</td><td class="hy-td0">' + ta + '</td><td class="hy-rt hy-td0">' + fmt(rate(ta, to)) + '</td></tr>';
    });
    var TO = 0, TA = 0;
    t += '<tr class="hy-tot"><th class="hy-th0">الإجمالي</th>';
    CATS.forEach(function (c) { TO += tot[c[0]].o; TA += tot[c[0]].a; t += '<td>' + tot[c[0]].o + '</td><td>' + tot[c[0]].a + '</td><td class="hy-rt">' + fmt(rate(tot[c[0]].a, tot[c[0]].o)) + '</td>'; });
    t += '<td>' + TO + '</td><td>' + TA + '</td><td class="hy-rt">' + fmt(rate(TA, TO)) + '</td></tr></tbody></table></div>';
    t += '<div class="rn-hint">المعدل = الاجراءات ÷ الفرص. خلية بلا فرص تطلع «—» لأن المقام مش موجود.</div>';
    return html + '<div class="card rn-block" style="padding:10px">' + t + '</div>';
  }

  function form3() {
    var m = matrixM();
    var html = formHead('استمارة رقم (3): حساب معدل الالتزام بنظافة وتطهير الأيدي طبقاً للأقسام واللحظات الخمس لنظافة الايدي',
      'بتتولّد أوتوماتيك من استمارة (1) — من غير أي إدخال تاني.');
    var tot = {}; MOMENTS.forEach(function (x) { tot[x[0]] = { o: 0, a: 0 }; });
    var t = '<div class="hy-scroll"><table class="hy-tbl"><thead>' + tblHead(MOMENTS.map(function (x) { return x[1]; }), 'القسم') + '</thead><tbody>';
    m.order.forEach(function (d) {
      var r = m.rows[d], to = 0, ta = 0;
      t += '<tr><th class="hy-th0">' + esc(d) + '</th>';
      MOMENTS.forEach(function (x) {
        var y = r[x[0]] || { o: 0, a: 0 }; to += y.o; ta += y.a; tot[x[0]].o += y.o; tot[x[0]].a += y.a;
        t += '<td>' + y.o + '</td><td>' + y.a + '</td><td class="hy-rt">' + fmt(rate(y.a, y.o)) + '</td>';
      });
      t += '<td class="hy-td0">' + to + '</td><td class="hy-td0">' + ta + '</td><td class="hy-rt hy-td0">' + fmt(rate(ta, to)) + '</td></tr>';
    });
    var TO = 0, TA = 0;
    t += '<tr class="hy-tot"><th class="hy-th0">الإجمالي</th>';
    MOMENTS.forEach(function (x) { TO += tot[x[0]].o; TA += tot[x[0]].a; t += '<td>' + tot[x[0]].o + '</td><td>' + tot[x[0]].a + '</td><td class="hy-rt">' + fmt(rate(tot[x[0]].a, tot[x[0]].o)) + '</td>'; });
    t += '<td>' + TO + '</td><td>' + TA + '</td><td class="hy-rt">' + fmt(rate(TA, TO)) + '</td></tr></tbody></table></div>';
    t += '<div class="rn-hint">اجمالى القسم = مجموع الفرص والاجراءات في اللحظات الخمس لنفس القسم.</div>';
    return html + '<div class="card rn-block" style="padding:10px">' + t + '</div>';
  }

  function render() {
    var root = $('hyRoot');
    if (!root) return;
    var body;
    if (state.view === 'f2') body = form2();
    else if (state.view === 'f3') body = form3();
    else if (state.page) body = pageForm();
    else body = pageList();
    root.innerHTML = tabs() + body;
  }

  /* بيانات تجريبية: بتعيد إنتاج أرقام ملف أحمد بالحرف (202/87 = 43.07%) */
  function demo() {
    var F2 = {
      'العناية': [[7, 3], [11, 5], [5, 2], [0, 0]],
      'الحضانة': [[8, 5], [15, 10], [4, 2], [0, 0]],
      'العمليات': [[6, 5], [8, 6], [6, 3], [0, 0]],
      'كشك النسا': [[4, 1], [6, 2], [3, 1], [0, 0]],
      'الداخلي': [[8, 2], [11, 4], [5, 2], [0, 0]],
      'الرعاية الوسطية': [[4, 1], [6, 2], [4, 1], [0, 0]],
      'الكلى': [[6, 2], [10, 5], [4, 2], [0, 0]],
      'الاستقبال': [[9, 2], [12, 4], [5, 1], [0, 0]],
      'العيادات': [[7, 1], [9, 3], [6, 2], [5, 2]],
      'التعقيم': [[0, 0], [5, 4], [3, 2], [0, 0]]
    };
    var F3 = {
      'العناية': [[6, 2], [4, 3], [6, 3], [4, 2], [3, 0]],
      'الحضانة': [[6, 4], [4, 3], [6, 5], [6, 3], [5, 2]],
      'العمليات': [[4, 2], [5, 4], [4, 3], [3, 2], [4, 3]],
      'كشك النسا': [[3, 1], [3, 1], [3, 1], [2, 1], [2, 0]],
      'الداخلي': [[4, 1], [5, 2], [5, 3], [5, 1], [5, 1]],
      'الرعاية الوسطية': [[3, 1], [4, 1], [3, 1], [2, 1], [2, 0]],
      'الكلى': [[4, 1], [5, 3], [5, 3], [3, 1], [3, 1]],
      'الاستقبال': [[6, 1], [6, 2], [5, 2], [6, 1], [3, 1]],
      'العيادات': [[5, 1], [5, 2], [7, 3], [4, 1], [6, 1]],
      'التعقيم': [[0, 0], [4, 3], [2, 2], [0, 0], [2, 1]]
    };
    data.pages = [];
    data.header = { gov: 'مطروح', hosp: 'الحمام المركزي', month: 'اكتوبر', year: '2026' };
    Object.keys(F2).forEach(function (d) {
      var cats = [], moms = [];
      CATS.forEach(function (c, ci) { var p = F2[d][ci]; for (var i = 0; i < p[0]; i++) cats.push({ cat: c[0], done: i < p[1] }); });
      MOMENTS.forEach(function (m, mi) { var p = F3[d][mi]; for (var i = 0; i < p[0]; i++) moms.push({ m: m[0], done: i < p[1] }); });
      var cd = cats.filter(function (x) { return x.done; }), cn = cats.filter(function (x) { return !x.done; });
      var md = moms.filter(function (x) { return x.done; }), mn = moms.filter(function (x) { return !x.done; });
      var seq = cd.map(function (x, i) { return { cat: x.cat, done: 1, m: (md[i] || mn[0] || {}).m || 'm1' }; })
        .concat(cn.map(function (x, i) { return { cat: x.cat, done: 0, m: (mn[i] || md[0] || {}).m || 'm1' }; }));
      CATS.forEach(function (c) {
        var rows = seq.filter(function (s) { return s.cat === c[0]; });
        if (!rows.length) return;
        var p = newPage();
        p.dept = d; p.cat = c[0]; p.catOther = c[0] === 'other' ? 'فني إشاعة' : '';
        p.assessor = 'تجريبي'; p.gov = 'مطروح'; p.hosp = 'الحمام المركزي'; p.date = '2026-10-15';
        p.rows = rows.map(function (s, i) { return { m: s.m, a: s.done ? (i % 2 ? 'soap' : 'rub') : 'none' }; });
        data.pages.push(p);
      });
    });
    save();
  }

  function bind() {
    var root = $('hyRoot');
    if (!root || root._bound) return;
    root._bound = true;

    root.addEventListener('click', function (e) {
      var t = e.target.closest('[data-hy-view],[data-hy-newpage],[data-hy-openpage],[data-hy-ra],[data-hy-morerows],[data-hy-savepage],[data-hy-demo],[data-hy-clear],[data-hy-xl]');
      if (!t) return;
      if (t.hasAttribute('data-hy-xl')) { exportXlsx(); return; }
      if (t.hasAttribute('data-hy-view')) { state.view = t.getAttribute('data-hy-view'); state.page = null; render(); window.scrollTo(0, 0); return; }
      if (t.hasAttribute('data-hy-newpage')) { state.page = newPage(); state.view = 'form1'; render(); window.scrollTo(0, 0); return; }
      if (t.hasAttribute('data-hy-openpage')) {
        var id = t.getAttribute('data-hy-openpage');
        data.pages.forEach(function (p) { if (p.id === id) state.page = p; });
        state.view = 'form1'; render(); window.scrollTo(0, 0); return;
      }
      if (t.hasAttribute('data-hy-ra')) {
        var p = state.page; if (!p) return;
        var i = Number(t.getAttribute('data-hy-ri')), a = t.getAttribute('data-hy-ra');
        var r = rowOf(p, i);
        r.a = r.a === a ? '' : a;
        render();
        return;
      }
      if (t.hasAttribute('data-hy-morerows')) {
        var p2 = state.page; if (!p2) return;
        var n = Math.max(ROWS, (p2.rows || []).length);
        for (var k = 0; k < 4; k++) rowOf(p2, n + k);
        render(); return;
      }
      if (t.hasAttribute('data-hy-savepage')) {
        var p3 = state.page; if (!p3) return;
        var filled = (p3.rows || []).filter(function (r) { return r && r.m; }).length;
        if (!p3.dept) { toast('اختار القسم'); return; }
        if (!p3.cat) { toast('اختار الفئة المهنية'); return; }
        if (!filled) { toast('سجّل فرصة واحدة على الأقل'); return; }
        var found = -1;
        data.pages.forEach(function (x, i) { if (x.id === p3.id) found = i; });
        if (found >= 0) data.pages[found] = p3; else data.pages.push(p3);
        data.header = { gov: p3.gov || data.header.gov, hosp: p3.hosp || data.header.hosp };
        save(); state.page = null; state.view = 'form1'; render(); toast('الصفحة اتحفظت');
        return;
      }
      if (t.hasAttribute('data-hy-demo')) {
        var okDev = false;
        try { okDev = !!(window.IPCAdmin && window.IPCAdmin.isAdmin && window.IPCAdmin.isAdmin()); } catch (e) { okDev = false; }
        if (!okDev) { toast('الزر ده للمشرف بس'); return; }
        if (!window.confirm('هيتولّد 202 فرصة تجريبية جوه نفس سجلك الحقيقي. تكمّل؟')) return;
        demo(); state.page = null; state.view = 'form1'; render(); toast('اتولّد رصد تجريبي 202 فرصة');
        return;
      }
      if (t.hasAttribute('data-hy-clear')) { data.pages = []; save(); state.page = null; render(); toast('اتمسح الكل'); return; }
    });

    root.addEventListener('change', function (e) {
      var el = e.target, p = state.page;
      if (!p) return;
      if (el.hasAttribute && el.hasAttribute('data-hy-rm')) {
        var i = Number(el.getAttribute('data-hy-rm'));
        rowOf(p, i).m = el.value;
        render(); return;
      }
      if (el.id === 'hy-dept') {
        if (el.value === '__new') {
          var nm = prompt('اسم القسم');
          if (nm && nm.trim()) { p.dept = nm.trim(); render(); } else render();
          return;
        }
        p.dept = el.value; return;
      }
      if (el.id === 'hy-cat') { p.cat = el.value; render(); return; }
      if (el.id === 'hy-date') { var iso = toISO(el.value); if (iso) p.date = iso; return; }
    });

    root.addEventListener('input', function (e) {
      var el = e.target, p = state.page;
      if (!p) return;
      if (el.id === 'hy-gov') { p.gov = el.value; data.header.gov = el.value; save(); return; }
      if (el.id === 'hy-hosp') { p.hosp = el.value; data.header.hosp = el.value; save(); return; }
      if (el.id === 'hy-month') { data.header.month = el.value; save(); return; }
      if (el.id === 'hy-year') { data.header.year = el.value; save(); return; }
      if (el.id === 'hy-ass') { p.assessor = el.value; return; }
      if (el.id === 'hy-catother') { p.catOther = el.value; return; }
    });
  }

  function css() {
    if ($('hy-style')) return;
    var st = document.createElement('style');
    st.id = 'hy-style';
    st.textContent = [
      '.rn-block{padding:12px 13px;margin-bottom:10px}',
      '.rn-bh{font-size:12.5px;font-weight:800;color:var(--teal-d);margin-bottom:8px;line-height:1.5}',
      '.rn-two{display:grid;grid-template-columns:1fr 1fr;gap:7px}',
      '.rn-in{width:100%;min-height:48px;border:1px solid var(--line);border-radius:11px;background:#fff;color:var(--ink);padding:9px 11px;font-size:12.5px;font-weight:600;font-family:inherit}',
      '.rn-hint{font-size:10.5px;color:var(--muted);margin-top:6px;line-height:1.6}',
      '.rn-sum{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;text-align:center}',
      '.rn-sum b{display:block;font-size:17px;font-weight:800;color:var(--teal-d)}',
      '.rn-sum small{display:block;font-size:9px;color:var(--muted)}',
      '.rn-row{display:flex;align-items:center;gap:8px;padding:7px 0;border-bottom:1px dotted #eef3f6}',
      '.rn-r1{flex:1;min-width:0}.rn-r1 b{display:block;font-size:12px}.rn-r1 small{display:block;font-size:10px;color:var(--muted);line-height:1.6}',
      '.rn-x{border:1px solid var(--line);background:#fff;color:var(--teal-d);border-radius:9px;padding:8px 10px;font-size:11px;font-weight:800;font-family:inherit;min-height:40px}',
      '.hy-row{display:flex;gap:7px;padding:8px 0;border-bottom:1px dotted #eef3f6}',
      '.hy-rn{width:22px;flex:0 0 22px;font-size:11px;font-weight:800;color:var(--muted);padding-top:12px}',
      '.hy-rb{flex:1;min-width:0}',
      '.hy-sel{margin-bottom:5px}',
      '.hy-acts{display:grid;grid-template-columns:1fr 1fr 1fr;gap:5px}',
      '.hy-ab{min-height:42px;border:1px solid var(--line);background:#f8fbfc;color:var(--muted);border-radius:10px;font-size:10.5px;font-weight:800;font-family:inherit;line-height:1.3;padding:4px}',
      '.hy-ab.on.rub{background:#e6f4ec;border-color:#8fcfae;color:#0f5132}',
      '.hy-ab.on.soap{background:#e8f1fa;border-color:#9dc0de;color:#14456b}',
      '.hy-ab.on.none{background:#fdeceb;border-color:#e3a9a4;color:#9b1c1c}',
      '.hy-scroll{overflow-x:auto;-webkit-overflow-scrolling:touch;padding-bottom:4px}',
      '.hy-tbl{border-collapse:collapse;font-size:11px}',
      '.hy-tbl th,.hy-tbl td{border:1px solid #e2e6e9;padding:5px 7px;white-space:nowrap;text-align:center}',
      '.hy-tbl thead th{background:#eef3f6;font-weight:800;color:var(--teal-d);font-size:10.5px}',
      '.hy-tbl .hy-th0{position:sticky;inset-inline-start:0;background:#f7fafb;text-align:start;z-index:2;font-weight:800}',
      '.hy-tbl thead .hy-th0{background:#e6eef2}',
      '.hy-rt{font-weight:800;color:var(--teal-d)}',
      '.hy-td0{background:#f4f8fa;font-weight:800}',
      '.hy-tot th,.hy-tot td{background:#eaf2f4;font-weight:800}'
    ].join('');
    document.head.appendChild(st);
  }

  return {
    exportXlsx: exportXlsx,
    open: function () { css(); load(); bind(); render(); },
    demo: demo,
    obs: obs
  };
})();
