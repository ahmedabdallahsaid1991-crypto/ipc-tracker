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

  var data = { header: { gov: '', hosp: '' }, pages: [], demoPages: [] };
  var state = { view: 'form1', page: null, showDemo: false, confirm: null, step: 0 };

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
    data = d && typeof d === 'object' ? d : { header: {}, pages: [], demoPages: [] };
    if (!data.header) data.header = {};
    if (!Array.isArray(data.pages)) data.pages = [];
    if (!Array.isArray(data.demoPages)) data.demoPages = [];
    /* ترحيل: أي صفحة اتولّدت بالزر التجريبي القديم كانت بتتكتب في نفس السجل.
       علامتها: مقيّم «تجريبي» وتاريخ 15/10/2026 — بننقلها لمجموعة التجريبي،
       فالسجل الحقيقي بيفضل نضيف وبيتقدر تتمسح لوحدها. */
    var keep = [];
    data.pages.forEach(function (p) {
      var isOldDemo = p && p.assessor === 'تجريبي' && String(p.date || '') === '2026-10-15';
      if (isOldDemo) { p.demo = true; data.demoPages.push(p); } else { keep.push(p); }
    });
    if (keep.length !== data.pages.length) { data.pages = keep; try { save(); } catch (e) {} }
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

  /* الصفحات اللي بتتحسب دلوقتي: الحقيقية دايمًا، والتجريبية بس لو المشرف فعّل عرضها */
  /* الصفحات الحقيقية بس — دي الأساس الوحيد لأي رقم بيتحسب أو بيتصدّر.
     البيانات التجريبية ليها مسار منفصل تمامًا (demoObs) وعمرها ما بتدخل هنا. */
  /* لما السحابة تكون محمّلة، الأرقام بتتحسب من صفحات السيرفر (ممرضتين × تليفونين = رقم واحد).
     لو مفيش اتصال أو لسه بيحمّل، بنرجع للمحلي. الديمو عمره ما بيدخل هنا. */
  var cloud = { pages: null, loaded: false, busy: false, err: '', pushed: 0 };
  var heHost = null;
  function allPages() {
    if (cloud.loaded && Array.isArray(cloud.pages)) return cloud.pages;
    return data.pages;
  }
  function cloudState() { return cloud; }

  function pushPages(list) {
    var C = window.IPCCloud;
    if (!C || !C.pushFieldPages) return Promise.resolve(0);
    var real = (list || []).filter(function (p) { return p && p.id && !p.demo; });
    if (!real.length) return Promise.resolve(0);
    return C.pushFieldPages(real).then(function (n) { cloud.pushed += Number(n || 0); return n; }).catch(function () { return 0; });
  }

  /* أول فتح: رفع الصفحات المحلية القديمة مرة واحدة، بعلامة في الجهاز، وبمعرّفات ثابتة فمفيش تكرار */
  function syncOnOpen() {
    var C = window.IPCCloud;
    if (!C || !C.loadFieldPages || cloud.busy) return;
    var m = (C.memberInfo ? C.memberInfo() : null);
    if (!m || m.status !== 'active' || !m.facilityId) return;
    cloud.busy = true;
    var migrated = false;
    try { migrated = localStorage.getItem('hyFieldMigrated_v1') === '1'; } catch (e) {}
    var first = Promise.resolve(0);
    if (!migrated && data.pages.length) {
      first = pushPages(data.pages).then(function (n) {
        try { localStorage.setItem('hyFieldMigrated_v1', '1'); } catch (e) {}
        return n;
      });
    }
    first.then(function () { return C.loadFieldPages(); }).then(function (list) {
      cloud.pages = Array.isArray(list) ? list : [];
      cloud.loaded = true; cloud.busy = false; cloud.err = '';
      try { render(); } catch (e) {}
    }).catch(function (e) {
      cloud.busy = false; cloud.err = String((e && e.message) || '');
      try { render(); } catch (e2) {}
    });
  }
  function demoPages() {
    return Array.isArray(data.demoPages) ? data.demoPages : [];
  }

  /* كل صف فيه لحظة = فرصة. الإجراء 'none' = فرصة من غير إجراء. */
  function obsFrom(pages) {
    var out = [];
    (pages || []).forEach(function (p) {
      (p.rows || []).forEach(function (r) {
        if (!r || !r.m || !p.dept) return;
        out.push({ dept: p.dept, cat: p.cat || 'other', catOther: p.catOther || '', moment: r.m, done: !!(r.a && r.a !== 'none'), action: r.a || '', date: p.date, page: p.id });
      });
    });
    return out;
  }  function obs() { return obsFrom(allPages()); }
  function demoObs() { return obsFrom(demoPages()); }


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
    var t = [['form1', 'استمارة 1 — الرصد'], ['f2', 'استمارة 2'], ['f3', 'استمارة 3'], ['f4', 'متعدد الوسائل'], ['list', 'أرشيف استمارة ١']];
    return '<div class="chips" style="margin-bottom:10px">' + t.map(function (x) {
      return '<button class="chip-btn' + (state.view === x[0] ? ' on' : '') + '" type="button" data-hy-view="' + x[0] + '">' + x[1] + '</button>';
    }).join('') + '</div>' +
      '<button class="btn" type="button" data-hy-xl="1" style="width:100%;margin-bottom:10px">تصدير Excel — الاستمارات 1 و2 و3</button>' +
      '<button class="btn" type="button" data-hy-print="1" style="width:100%;margin-bottom:10px">طباعة الاستمارات 1 و2 و3 — A4</button>';
  }

  /* ---------- استمارة 1 ---------- */
  function pageList() {
    var html = '<div class="card rn-block" style="padding:13px 14px"><div class="rn-bh">استمارة رقم (1): تقييم الالتزام بنظافة وتطهير الأيدي</div>' +
      '<div class="rn-hint" style="margin-bottom:8px">كل صفحة = قسم واحد + فئة مهنية واحدة + تاريخ. 16 فرصة، وتزيد صفوف لو احتجت.</div>' +
      '<button class="btn btn-primary" type="button" data-hy-newpage="1" style="width:100%">صفحة جديدة</button></div>';
    var n = obs().length, a = obs().filter(function (o) { return o.done; }).length;
    var pagesNow = allPages();
    var cloudOn = !!(cloud.loaded && Array.isArray(cloud.pages));
    html += '<div class="card rn-block rn-sum"><div><b>' + pagesNow.length + '</b><small>صفحات</small></div>' +
      '<div><b>' + n + '</b><small>فرص</small></div><div><b>' + a + '</b><small>إجراءات</small></div>' +
      '<div><b>' + fmt(rate(a, n)) + '</b><small>المعدل</small></div></div>';
    html += '<div class="card rn-block"><div class="rn-bh">الصفحات المحفوظة</div>';
    if (!pagesNow.length) html += '<div class="hint">مفيش صفحة لسه.</div>';
    if (cloudOn) html += '<div class="rn-hint" style="margin-bottom:6px">الأرقام دي محسوبة من السيرفر — صفحات كل الممرضين في المستشفى.' + (cloud.err ? ' (تعذر تحديث السيرفر: ' + esc(cloud.err) + ')' : '') + '</div>';
    pagesNow.slice().reverse().forEach(function (p) {
      var filled = (p.rows || []).filter(function (r) { return r && r.m; }).length;
      var acts = (p.rows || []).filter(function (r) { return r && r.m && r.a && r.a !== 'none'; }).length;
      html += '<div class="rn-row"><div class="rn-r1"><b>' + esc(p.dept || 'بدون قسم') + ' · ' + esc(catLabel(p.cat, p.catOther)) + '</b>' +
        '<small>' + esc(dmy(p.date)) + ' · ' + filled + ' فرصة · ' + acts + ' إجراء · ' + fmt(rate(acts, filled)) + '</small></div>' +
        '<button class="rn-x" type="button" data-hy-openpage="' + p.id + '">فتح</button></div>';
    });
    html += '</div>';
    /* مجموعة البيانات التجريبية: منفصلة تمامًا عن الصفحات الحقيقية، ولمشرف الجهاز بس */
    var isDevAdmin = false;
    try { isDevAdmin = !!(window.IPCAdmin && window.IPCAdmin.isAdmin && window.IPCAdmin.isAdmin()); } catch (e) { isDevAdmin = false; }
    if (isDevAdmin) {
      var dn = (data.demoPages || []).length;
      var dObs = 0;
      (data.demoPages || []).forEach(function (p) { dObs += (p.rows || []).filter(function (r) { return r && r.m; }).length; });
      html += '<div class="card rn-block" style="border-color:#e6d3ae;background:#fffdf7">' +
        '<div class="rn-bh">بيانات تجريبية (للمشرف) — منفصلة عن سجلك</div>' +
        '<div class="rn-hint" style="margin-bottom:8px">' + (dn ? (dObs + ' فرصة في ' + dn + ' صفحة تجريبية، مش محسوبة في أرقامك الحقيقية.') : 'مفيش بيانات تجريبية محفوظة دلوقتي.') + '</div>' +
        '<div class="rn-hint" style="margin-bottom:8px">الشهر: ' +
        '<select id="hy-demo-m" class="rn-in" style="width:auto;display:inline-block">' +
        MONTHS.map(function (m, i) { return '<option value="' + (i + 1) + '"' + ((data.demoMeta && Number(data.demoMeta.month.slice(5, 7)) === i + 1) || (!data.demoMeta && i === 9) ? ' selected' : '') + '>' + m + '</option>'; }).join('') +
        '</select> ' +
        '<select id="hy-demo-y" class="rn-in" style="width:auto;display:inline-block">' +
        [2025, 2026, 2027].map(function (y) { return '<option value="' + y + '"' + ((data.demoMeta ? Number(data.demoMeta.month.slice(0, 4)) === y : y === 2026) ? ' selected' : '') + '>' + y + '</option>'; }).join('') +
        '</select><br>النتيجة الإجمالية: <input id="hy-demo-pct" class="rn-in" type="number" step="0.01" min="0" max="100" style="width:86px;display:inline-block" value="' + (data.demoMeta ? data.demoMeta.want : 43.07) + '"> ٪' +
        '<br>إجمالي عدد الفرص: <input id="hy-demo-total" class="rn-in" type="number" step="1" min="1" style="width:86px;display:inline-block" value="' + (data.demoMeta ? data.demoMeta.total : 202) + '"></div>' +
        '<details style="margin-bottom:8px"><summary style="font-size:11.5px;font-weight:800;color:var(--teal-d)">ترتيب اللحظات والفئات (الأحسن = 1)</summary>' +
        MOMENTS.map(function (m, i) {
          return '<div class="rn-hint" style="margin:6px 0 0">' + esc(m[1]) +
            ' <select id="hy-mo-' + m[0] + '" class="rn-in" style="width:auto;display:inline-block">' +
            [1, 2, 3, 4, 5].map(function (n) { return '<option value="' + n + '"' + ((data.demoMeta && data.demoMeta.momRates ? (data.demoMeta.momRates[i] && data.demoMeta.momRates[i].k === m[0] ? i + 1 : '') : (i + 1)) === n ? ' selected' : '') + '>' + n + '</option>'; }).join('') +
            '</select></div>';
        }).join('') +
        CATS.map(function (c, i) {
          return '<div class="rn-hint" style="margin:6px 0 0">' + esc(c[1]) +
            ' <select id="hy-co-' + c[0] + '" class="rn-in" style="width:auto;display:inline-block">' +
            [1, 2, 3, 4].map(function (n) { return '<option value="' + n + '"' + (i + 1 === n ? ' selected' : '') + '>' + n + '</option>'; }).join('') +
            '</select></div>';
        }).join('') +
        '</details>' +
        (data.demoMeta ? '<div class="rn-hint" style="margin-bottom:8px">آخر توليد: ' + esc(data.demoMeta.month) + ' — ' + data.demoMeta.done + ' ÷ ' + data.demoMeta.total + ' = <b>' + data.demoMeta.achieved + '٪</b>' +
          (Math.abs(data.demoMeta.achieved - data.demoMeta.want) > 0.005 ? ' (أقرب رقم ممكن بالإجمالي ده؛ اللي كتبته ' + data.demoMeta.want + '٪)' : ' — مطابقة للنتيجة اللي كتبتها') +
          '<br>اللحظات: ' + (data.demoMeta.momRates || []).map(function (x) { return x.r + '٪'; }).join(' · ') + (data.demoMeta.momOrderOK ? ' ✓' : ' ⚠ الترتيب ما اتحققش') +
          '<br>الفئات: ' + (data.demoMeta.catRates || []).map(function (x) { return x.r + '٪'; }).join(' · ') + (data.demoMeta.catOrderOK ? ' ✓' : ' ⚠ الترتيب ما اتحققش') +
          '</div>' : '') +
        '<div class="rn-two">' +
        '<button class="btn" type="button" data-hy-demo="1">' + (dn ? 'ولّد من جديد' : 'ولّد البيانات التجريبية') + '</button>' +
        (dn ? '<button class="btn" type="button" data-hy-cleardemo="1">امسح التجريبي</button>' : '') +
        (dn ? '<button class="btn" type="button" data-hy-showdemo="1">' + (state.showDemo ? 'إخفاء التجريبي' : 'اعرض التجريبي') + '</button>' : '') +
        '</div></div>';
    }
    html += '<div class="rn-two"><button class="btn" type="button" data-hy-clear="1">مسح كل الصفحات الحقيقية</button></div>';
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

    var PER = 8, steps = Math.max(1, Math.ceil(n / PER));
    var step = Math.min(Math.max(0, state.step || 0), steps - 1);
    state.step = step;
    var from = step * PER, to = Math.min(n, from + PER);
    function pager() {
      if (steps < 2) return '';
      return '<div class="hy-pager">' +
        '<button class="btn" type="button" data-hy-step="' + (step - 1) + '"' + (step === 0 ? ' disabled' : '') + '>السابق</button>' +
        '<div class="hy-pnum">فرص ' + (from + 1) + '–' + to + ' من ' + n + '</div>' +
        '<button class="btn" type="button" data-hy-step="' + (step + 1) + '"' + (step >= steps - 1 ? ' disabled' : '') + '>التالي</button>' +
        '</div>';
    }
    html += '<div class="card rn-block"><div class="rn-bh">الفرص</div>' + pager();
    for (var i = from; i < to; i++) {
      var r = (p.rows || [])[i] || { m: '', a: '' };
      html += '<div class="hy-row"><div class="hy-rn">' + (i + 1) + '</div><div class="hy-rb">' +
        '<div class="hy-rt2">فرصة ' + (i + 1) + '</div>' +
        '<select class="rn-in hy-sel" data-hy-rm="' + i + '" aria-label="الدواعي — فرصة ' + (i + 1) + '"><option value="">الدواعي</option>' +
        MOMENTS.map(function (m) { return '<option value="' + m[0] + '"' + (r.m === m[0] ? ' selected' : '') + '>' + m[1] + '</option>'; }).join('') +
        '</select><div class="hy-acts">' +
        ACTIONS.map(function (a) {
          return '<button class="hy-ab' + (r.a === a[0] ? ' on ' + a[0] : '') + '" type="button" data-hy-ra="' + a[0] + '" data-hy-ri="' + i + '" aria-label="فرصة ' + (i + 1) + ': ' + a[1] + '">' + a[1] + '</button>';
        }).join('') + '</div></div></div>';
    }
    html += pager();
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

  var lastT = { t2: '', t3: '' };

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
    lastT.t2 = t;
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
    lastT.t3 = t;
    return html + '<div class="card rn-block" style="padding:10px">' + t + '</div>';
  }

  /* طباعة الاستمارات 1 و2 و3 على ورق A4 — نفس أرقام الشاشة (من السيرفر لو محمّل) */
  function printForms() {
    form2(); form3();
    var pages = allPages();
    var hdr = data.header || {};
    var m = null, y = null;
    pages.forEach(function (p) { var d = String(p.date || '').split('-'); if (d.length === 3) { m = m || d[1]; y = y || d[0]; } });
    var rows = pages.map(function (p, i) {
      var o = (p.rows || []).filter(function (r) { return r && r.m; }).length;
      var a2 = (p.rows || []).filter(function (r) { return r && r.m && r.a && r.a !== 'none'; }).length;
      var catL = (CATS.filter(function (c) { return c[0] === (p.cat || 'other'); })[0] || ['', 'فئات مهنية أخرى'])[1];
      return '<tr><td>' + (i + 1) + '</td><td>' + esc(p.dept || '') + '</td><td>' + esc(catL) + '</td><td>' + esc(dmy(p.date)) + '</td>' +
        '<td>' + o + '</td><td>' + a2 + '</td><td>' + fmt(rate(a2, o)) + '</td><td>' + esc(p.assessor || '') + '</td></tr>';
    }).join('');
    var t1 = '<table class="pt"><thead><tr><th>م</th><th>القسم</th><th>الفئة المهنية</th><th>التاريخ</th><th>الفرص</th><th>الإجراءات</th><th>المعدل</th><th>المقيّم</th></tr></thead><tbody>' +
      (rows || '<tr><td colspan="8">مفيش صفحات</td></tr>') + '</tbody></table>';
    var css = '@page{size:A4 landscape;margin:10mm}' +
      'body{font-family:"Segoe UI",Tahoma,Arial,sans-serif;direction:rtl;margin:0;color:#111}' +
      '.hdr{text-align:center;border-bottom:2px solid #0f5f66;padding-bottom:6px;margin-bottom:10px}' +
      '.hdr .hosp{font-size:14px;font-weight:700}.hdr .ttl{font-size:15px;font-weight:800;margin-top:2px}' +
      '.hdr .sub{font-size:10.5px;color:#555;margin-top:3px}' +
      'h3{font-size:12px;margin:10px 0 4px}' +
      'table.pt{width:100%;border-collapse:collapse;font-size:9px}' +
      'table.pt th,table.pt td{border:1px solid #999;padding:3px 4px;text-align:center}' +
      'table.pt th{background:#eef3f6;font-weight:700}' +
      '.hy-scroll{overflow:visible}' +
      '.hy-tbl{width:100%;border-collapse:collapse;font-size:8px}' +
      '.hy-tbl th,.hy-tbl td{border:1px solid #999;padding:2px 3px;text-align:center}' +
      '.hy-tbl th{background:#eef3f6}' +
      '.pgbreak{page-break-before:always}' +
      '.note{font-size:9px;color:#555;margin-top:5px}';
    var html = '<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>استمارات نظافة الأيدي</title>' +
      '<style>' + css + '</style></head><body>' +
      '<div class="hdr"><div class="hosp">' + esc(hdr.hosp || '') + (hdr.gov ? ' — محافظة ' + esc(hdr.gov) : '') + '</div>' +
      '<div class="ttl">تقييم الالتزام بنظافة وتطهير الأيدي</div>' +
      '<div class="sub">' + (m ? ('شهر ' + m + ' · ') : '') + (y ? ('سنة ' + y + ' · ') : '') + pages.length + ' صفحة · ' + (cloud.loaded ? 'أرقام محسوبة من السيرفر' : 'أرقام محلية') + '</div></div>' +
      '<h3>استمارة (1): الرصد — ' + pages.length + ' صفحة</h3>' + t1 +
      '<div class="pgbreak"></div><h3>استمارة (2): معدل الالتزام طبقاً للأقسام والفئات المهنية</h3>' + (lastT.t2 || '') +
      '<div class="pgbreak"></div><h3>استمارة (3): معدل الالتزام طبقاً للأقسام واللحظات الخمس</h3>' + (lastT.t3 || '') +
      '<div class="note">المعدل = الإجراءات ÷ الفرص. خلية بلا فرص تظهر «—» لأن المقام غير موجود.</div>' +
      '</body></html>';
    var w = window.open('', '_blank');
    if (!w) { toast('المتصفح منع فتح نافذة الطباعة — اسمح بالنوافذ المنبثقة وجرب تاني'); return; }
    w.document.open(); w.document.write(html); w.document.close();
    setTimeout(function () { try { w.focus(); w.print(); } catch (e) {} }, 700);
  }
  window.__hyPrintHTML = function () { form2(); form3(); return { t2: lastT.t2, t3: lastT.t3, pages: allPages().length }; };

  function askConfirm(msg, fn) { state.confirm = { msg: msg, fn: fn }; render(); }

  function confirmHTML() {
    var c = state.confirm;
    if (!c) return '';
    return '<div class="hy-cf"><div class="hy-cfb">' +
      '<div class="hy-cfm">' + esc(c.msg) + '</div>' +
      '<div class="hy-cfa"><button class="hy-cfy" type="button" data-hy-cfyes="1">متأكد</button>' +
      '<button class="hy-cfn" type="button" data-hy-cfno="1">إلغاء</button></div></div></div>';
  }

  /* ===== معاينة المحاكاة: كارت منفصل تمامًا، وأرقامه عمرها ما بتتحسب مع الحقيقية ===== */
  function demoBanner() {
    var d = demoObs();
    var n = d.length, a = d.filter(function (o) { return o.done; }).length;
    var pages = demoPages().length;
    return '<div class="card rn-block" style="border-color:#e6d3ae;background:#fffdf7;padding:12px 13px">' +
      '<div class="rn-bh" style="color:#7a4d05">محاكاة — بيانات تجريبية</div>' +
      '<div class="rn-hint" style="color:#7a4d05;font-weight:700;margin-bottom:6px">الأرقام دي وهمية ومش جزء من سجلك. الأرقام الحقيقية في الاستمارات من بياناتك بس.</div>' +
      '<div class="rn-hint">الديمو: ' + pages + ' صفحة · ' + n + ' فرصة · ' + a + ' إجراء · المعدل ' + fmt(rate(a, n)) + '</div>' +
      '<button class="btn" type="button" data-hy-showdemo="1" style="width:100%;margin-top:8px">اقفل المعاينة</button></div>';
  }

  function render() {
    var root = $('hyRoot');
    if (!root) return;
    /* الشريط الثابت تحت بيغطي الاستمارة الطويلة — بنخبيه وهو فاتح صفحة رصد */
    try { var dk = document.getElementById('dock'); if (dk) dk.style.display = (state.page && state.view === 'form1') ? 'none' : ''; } catch (e) {}
    var body;
    if (state.view === 'f2') body = form2();
    else if (state.view === 'f3') body = form3();
    else if (state.view === 'f4') body = '<div id="hyHeWrap"></div>';
    else if (state.page) body = pageForm();
    else body = pageList();
    var banner = state.showDemo ? demoBanner() : '';
    root.innerHTML = tabs() + banner + body + confirmHTML();
    if (state.view === 'f4') {
      var wrap = document.getElementById('hyHeWrap');
      if (wrap && window.IPCHandEval) {
        if (!heHost) heHost = document.createElement('div');
        wrap.appendChild(heHost);
        try { IPCHandEval.openIn(heHost); } catch (e) {}
      }
    }
  }

  /* بيانات تجريبية: بتعيد إنتاج أرقام ملف أحمد بالحرف (202/87 = 43.07%) */
  /* توزيع صحيح بالباقي الأكبر: مجموع المخرجات = total بالظبط */
  function largestRemainder(weights, total) {
    var keys = Array.isArray(weights) ? weights.map(function (_, i) { return i; }) : Object.keys(weights);
    var out = {}, sum = 0, used = 0;
    keys.forEach(function (k) { var v = Number(weights[k]) || 0; out[k] = v; sum += v; });
    if (!sum || !total) { keys.forEach(function (k) { out[k] = 0; }); return out; }
    keys.forEach(function (k) { out[k] = Math.floor(total * out[k] / sum); used += out[k]; });
    var rem = total - used;
    keys.slice().sort(function (a, b) {
      var fa = (total * weights[a] / sum) - Math.floor(total * weights[a] / sum);
      var fb = (total * weights[b] / sum) - Math.floor(total * weights[b] / sum);
      return fb - fa;
    }).forEach(function (k) { if (rem > 0) { out[k]++; rem--; } });
    return out;
  }

  /* توزيع عدد على مفاتيح بترتيب معروف (الأحسن الأول): أعلى نسبة للأحسن، وأقل نسبة للأخير،
     والمجموع بيطلع = total بالظبط. بنجرّب أوسع فرق ممكن بين المراتب عشان الترتيب يبان. */
  function allocByRank(totals, total, order, gap) {
    var keys = order.filter(function (k) { return (totals[k] || 0) > 0; });
    var T = 0; keys.forEach(function (k) { T += totals[k]; });
    var out = {};
    if (!T) return out;
    var ksum = 0;
    keys.forEach(function (k, idx) { ksum += gap * idx * totals[k]; });
    var a = (total + ksum) / T;
    var exact = {}, used = 0;
    keys.forEach(function (k, idx) {
      var r = Math.max(0, Math.min(1, a - gap * idx));
      exact[k] = r * totals[k];
      out[k] = Math.floor(exact[k]);
      used += out[k];
    });
    var rem = total - used;
    keys.slice().sort(function (x, y) { return (exact[y] - Math.floor(exact[y])) - (exact[x] - Math.floor(exact[x])); })
      .forEach(function (k) { if (rem > 0 && out[k] < totals[k]) { out[k]++; rem--; } });
    var guard = 0;
    while (rem > 0 && guard++ < 500) {
      var moved = false;
      keys.forEach(function (k) { if (rem > 0 && out[k] < totals[k]) { out[k]++; rem--; moved = true; } });
      if (!moved) break;
    }
    return out;
  }

  function ratesOf(alloc, totals, order) {
    return order.map(function (k) {
      var o = totals[k] || 0;
      return { k: k, o: o, d: alloc[k] || 0, r: o ? Math.round((alloc[k] || 0) * 10000 / o) / 100 : null };
    });
  }

  function orderedOK(rates) {
    var prev = null, ok = true;
    rates.forEach(function (x) { if (x.r == null) return; if (prev != null && x.r > prev + 0.0001) ok = false; prev = x.r; });
    return ok;
  }

  /* توليد السيناريو من وصفه: الشهر + النتيجة الإجمالية + إجمالي عدد الفرص
     + ترتيب اللحظات الخمس وترتيب الفئات (الأحسن الأول).
     التطبيق بيوزّع الإجمالي على اللحظات والفئات بحسب الترتيب (الأحسن أعلى)،
     وبيوصل للنتيجة اللي كتبها. ولو حصل تعارض بيرجّع تقرير باللي اتحقق فعلًا. */
  function demo(spec) {
    var order = (spec.momOrder || []).filter(function (k) { return k; });
    MOMENTS.forEach(function (m) { if (order.indexOf(m[0]) < 0) order.push(m[0]); });
    var catOrder = (spec.catOrder || []).filter(function (k) { return k; });
    CATS.forEach(function (c) { if (catOrder.indexOf(c[0]) < 0) catOrder.push(c[0]); });

    var T = Math.max(1, Math.round(Number(spec.total) || 0));
    var want = Math.max(0, Math.min(100, Number(spec.pct) || 0));
    var done = Math.round(T * want / 100);

    /* 1) توزيع الإجمالي على اللحظات بحسب الترتيب: الأحسن أعلى عدد */
    var momW = {};
    order.forEach(function (k, idx) { momW[k] = order.length - idx; });
    var oppM = largestRemainder(momW, T);

    /* 2) توزيع فرص كل لحظة على الفئات بحسب ترتيب الفئات */
    var catW = {};
    catOrder.forEach(function (k, idx) { catW[k] = catOrder.length - idx; });
    var opp = {};
    MOMENTS.forEach(function (m) { opp[m[0]] = largestRemainder(catW, oppM[m[0]] || 0); });

    /* 3) توزيع المعمول: اللحظات بنسب تنازلية بحسب ترتيبها، وبعدين الفئات جوه كل لحظة */
    var momTot = {};
    MOMENTS.forEach(function (m) { momTot[m[0]] = (oppM[m[0]] || 0); });
    var gap = 0.18, momDone = null;
    [0.24, 0.20, 0.18, 0.15, 0.12, 0.10, 0.08, 0.06, 0.04, 0.02].some(function (g) {
      var a = allocByRank(momTot, done, order, g);
      if (orderedOK(ratesOf(a, momTot, order))) { gap = g; momDone = a; return true; }
      return false;
    });
    if (!momDone) { gap = 0.02; momDone = allocByRank(momTot, done, order, gap); }

    /* 4) صفحات: (قسم × فئة)، والصفوف بتحمل اللحظات */
    var DEPT_W = { 'العناية': 23, 'الحضانة': 27, 'العمليات': 20, 'كشك النسا': 13, 'الداخلي': 24, 'الرعاية الوسطية': 14, 'الكلى': 20, 'الاستقبال': 26, 'العيادات': 27, 'التعقيم': 8 };
    var buckets = {}; /* key = dept|cat -> {dept,cat,rows:[]} */
    var catTot = {}, catDone = {};
    CATS.forEach(function (c) { catTot[c[0]] = 0; catDone[c[0]] = 0; });

    MOMENTS.forEach(function (m) {
      var cTotals = opp[m[0]] || {};
      var cDone = allocByRank(cTotals, momDone[m[0]] || 0, catOrder, gap);
      catOrder.forEach(function (ck) {
        var o = cTotals[ck] || 0;
        if (!o) return;
        var dd = Math.min(o, cDone[ck] || 0);
        catTot[ck] += o; catDone[ck] += dd;
        var perDeptO = largestRemainder(DEPT_W, o);
        var perDeptD = largestRemainder(perDeptO, dd);
        DEPTS.forEach(function (d) {
          var od = perDeptO[d] || 0;
          if (!od) return;
          var key = d + '|' + ck;
          if (!buckets[key]) buckets[key] = { dept: d, cat: ck, rows: [] };
          var dn = Math.min(od, perDeptD[d] || 0);
          for (var i = 0; i < od; i++) buckets[key].rows.push({ m: m[0], a: i < dn ? (i % 2 ? 'soap' : 'rub') : 'none' });
        });
      });
    });

    data.demoPages = [];
    Object.keys(buckets).forEach(function (key) {
      var bk = buckets[key];
      var pg = newPage();
      pg.dept = bk.dept; pg.cat = bk.cat; pg.catOther = bk.cat === 'other' ? 'فني إشاعة' : '';
      pg.assessor = 'فريق مكافحة العدوى'; pg.gov = 'مطروح'; pg.hosp = 'الحمام المركزي';
      pg.date = spec.month + '-15'; pg.demo = true; pg.rows = bk.rows;
      data.demoPages.push(pg);
    });

    /* تصحيح أخير: خلي المعمول بالظبط = النتيجة (التقريب بين الأقسام والفئات بيزود أو ينقص واحد).
       الزيادة بتتحط في أعلى لحظة في الترتيب، والنقص بيتشال من أقل لحظة — عشان الترتيب يفضل سليم. */
    var refs = [];
    data.demoPages.forEach(function (pg) {
      (pg.rows || []).forEach(function (r, i) { refs.push({ pg: pg, i: i, m: r.m }); });
    });
    function countDone() {
      var n = 0;
      data.demoPages.forEach(function (pg) { (pg.rows || []).forEach(function (r) { if (r && r.a && r.a !== 'none') n++; }); });
      return n;
    }
    var rankOf = {};
    order.forEach(function (k, idx) { rankOf[k] = idx; });
    var guard2 = 0;
    while (countDone() !== done && guard2++ < 4000) {
      var need = done - countDone();
      var pick = null;
      if (need > 0) {
        refs.slice().sort(function (a, b) { return (rankOf[a.m] || 0) - (rankOf[b.m] || 0); }).some(function (x) {
          if (x.pg.rows[x.i].a === 'none' || !x.pg.rows[x.i].a) { pick = x; return true; }
          return false;
        });
        if (pick) pick.pg.rows[pick.i].a = (pick.i % 2 ? 'soap' : 'rub');
      } else {
        refs.slice().sort(function (a, b) { return (rankOf[b.m] || 0) - (rankOf[a.m] || 0); }).some(function (x) {
          if (x.pg.rows[x.i].a && x.pg.rows[x.i].a !== 'none') { pick = x; return true; }
          return false;
        });
        if (pick) pick.pg.rows[pick.i].a = 'none';
      }
      if (!pick) break;
    }

    /* الأرقام النهائية من الصفحات نفسها */
    var mTot = {}, mDone = {}, cTot = {}, cDone = {};
    data.demoPages.forEach(function (pg) {
      (pg.rows || []).forEach(function (r) {
        if (!r || !r.m) return;
        mTot[r.m] = (mTot[r.m] || 0) + 1; cTot[pg.cat] = (cTot[pg.cat] || 0) + 1;
        if (r.a && r.a !== 'none') { mDone[r.m] = (mDone[r.m] || 0) + 1; cDone[pg.cat] = (cDone[pg.cat] || 0) + 1; }
      });
    });
    var realDone = countDone();

    var yy = String(spec.month).slice(0, 4), mi = Number(String(spec.month).slice(5, 7)) || 1;
    data.header = { gov: 'مطروح', hosp: 'الحمام المركزي', month: MONTHS[mi - 1] || '', year: yy };
    var momRates = ratesOf(mDone, mTot, order);
    var catRates = ratesOf(cDone, cTot, catOrder);
    data.demoMeta = {
      month: spec.month, want: want, done: realDone, total: T,
      achieved: Math.round(realDone * 10000 / T) / 100, by: 'فريق مكافحة العدوى',
      momRates: momRates, catRates: catRates,
      momOrderOK: orderedOK(momRates), catOrderOK: orderedOK(catRates)
    };
    save();
    return data.demoMeta;
  }




  function bind() {
    var root = $('hyRoot');
    if (!root || root._bound) return;
    root._bound = true;

    root.addEventListener('click', function (e) {
      var t = e.target.closest('[data-hy-view],[data-hy-newpage],[data-hy-openpage],[data-hy-ra],[data-hy-morerows],[data-hy-savepage],[data-hy-demo],[data-hy-cleardemo],[data-hy-showdemo],[data-hy-clear],[data-hy-cfyes],[data-hy-cfno],[data-hy-xl],[data-hy-print],[data-hy-step]');
      if (!t) return;
      if (t.hasAttribute('data-hy-step')) { state.step = Math.max(0, Number(t.getAttribute('data-hy-step')) || 0); render(); window.scrollTo(0, 0); return; }
      if (t.hasAttribute('data-hy-xl')) { exportXlsx(); return; }
      if (t.hasAttribute('data-hy-print')) { printForms(); return; }
      if (t.hasAttribute('data-hy-view')) { state.view = t.getAttribute('data-hy-view'); state.page = null; render(); window.scrollTo(0, 0); return; }
      if (t.hasAttribute('data-hy-newpage')) { state.page = newPage(); state.view = 'form1'; state.step = 0; render(); window.scrollTo(0, 0); return; }
      if (t.hasAttribute('data-hy-openpage')) {
        var id = t.getAttribute('data-hy-openpage');
        data.pages.concat(data.demoPages || []).forEach(function (p) { if (p.id === id) state.page = p; });
        state.view = 'form1'; state.step = 0; render(); window.scrollTo(0, 0); return;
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
        var bucket = p3.demo ? (data.demoPages || (data.demoPages = [])) : data.pages;
        bucket.forEach(function (x, i) { if (x.id === p3.id) found = i; });
        if (found >= 0) bucket[found] = p3; else bucket.push(p3);
        data.header = { gov: p3.gov || data.header.gov, hosp: p3.hosp || data.header.hosp };
        save(); state.page = null; state.view = 'form1'; render(); toast('الصفحة اتحفظت');
        if (!p3.demo) pushPages([p3]).then(function (n) { if (n) { cloud.pages = null; cloud.loaded = false; syncOnOpen(); } });
        return;
      }
      if (t.hasAttribute('data-hy-cfyes')) {
        var f = state.confirm && state.confirm.fn;
        state.confirm = null;
        if (f) f(); else render();
        return;
      }
      if (t.hasAttribute('data-hy-cfno')) { state.confirm = null; render(); return; }
      if (t.hasAttribute('data-hy-demo')) {
        var okDev = false;
        try { okDev = !!(window.IPCAdmin && window.IPCAdmin.isAdmin && window.IPCAdmin.isAdmin()); } catch (e) { okDev = false; }
        if (!okDev) { toast('الزر ده للمشرف بس'); return; }
        var mEl = document.getElementById('hy-demo-m'), yEl = document.getElementById('hy-demo-y');
        var pEl = document.getElementById('hy-demo-pct'), tEl = document.getElementById('hy-demo-total');
        var mm = (yEl ? yEl.value : '2026') + '-' + ('0' + (mEl ? mEl.value : '10')).slice(-2);
        var pct = pEl ? Number(pEl.value) : 43.07;
        var tot = tEl ? Number(tEl.value) : 202;
        if (!(pct >= 0 && pct <= 100)) { toast('اكتب نتيجة من 0 لـ100'); return; }
        if (!(tot > 0)) { toast('اكتب عدد فرص أكبر من صفر'); return; }
        function rankOf(prefix, ids) {
          var arr = ids.map(function (id, i) {
            var el = document.getElementById(prefix + id);
            return { id: id, r: el ? Number(el.value) : i + 1, i: i };
          });
          arr.sort(function (a, b) { return (a.r - b.r) || (a.i - b.i); });
          return arr.map(function (x) { return x.id; });
        }
        var momOrder = rankOf('hy-mo-', MOMENTS.map(function (x) { return x[0]; }));
        var catOrder = rankOf('hy-co-', CATS.map(function (x) { return x[0]; }));
        var spec = { month: mm, pct: pct, total: tot, momOrder: momOrder, catOrder: catOrder };
        var doneSel = Math.round(tot * pct / 100);
        var achSel = Math.round(doneSel * 10000 / tot) / 100;
        var oldDemo = (data.demoPages || []).length;
        askConfirm('هيتولّد سيناريو تجريبي لشهر ' + mm + ': ' + tot + ' فرصة، والنتيجة ' + pct + '٪ (' + doneSel + ' من ' + tot + ' = ' + achSel + '٪).' +
          (oldDemo ? ' والبيانات التجريبية القديمة (' + oldDemo + ' صفحة) هتتبدل.' : '') +
          ' صفحاتك الحقيقية (' + data.pages.length + ' صفحة) مش هتتلمس.', function () {
          demo(spec); state.page = null; state.view = 'form1'; state.showDemo = true; render();
          toast('اتولّد السيناريو — ' + achSel + '٪');
        });
        return;
      }
      if (t.hasAttribute('data-hy-cleardemo')) {
        var okDev2 = false;
        try { okDev2 = !!(window.IPCAdmin && window.IPCAdmin.isAdmin && window.IPCAdmin.isAdmin()); } catch (e) { okDev2 = false; }
        if (!okDev2) { toast('الزر ده للمشرف بس'); return; }
        var dn2 = (data.demoPages || []).length;
        askConfirm('هتمسح البيانات التجريبية (' + dn2 + ' صفحة). صفحاتك الحقيقية (' + data.pages.length + ' صفحة) مش هتتأثر.', function () {
          data.demoPages = []; state.showDemo = false; save(); render(); toast('اتمسحت البيانات التجريبية');
        });
        return;
      }
      if (t.hasAttribute('data-hy-showdemo')) { state.showDemo = !state.showDemo; render(); return; }
      if (t.hasAttribute('data-hy-clear')) {
        var realN = data.pages.length;
        askConfirm('هتمسح كل صفحاتك الحقيقية (' + realN + ' صفحة) نهائيًا، ومش هينفع ترجعها. البيانات التجريبية مش هتتأثر.', function () {
          data.pages = []; save(); state.page = null; state.confirm = null; render(); toast('اتمسحت الصفحات الحقيقية');
        });
        return;
      }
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
      '.hy-ab[data-hy-ra="none"]{border-color:#e3a9a4;background:#fff7f6;color:#9b1c1c}',
      '.hy-ab[data-hy-ra="none"].on{background:#c62828;border-color:#c62828;color:#fff}',
      '.hy-rt2{font-size:10.5px;font-weight:800;color:var(--muted);margin-bottom:4px}',
      '.hy-pager{display:flex;align-items:center;gap:8px;margin:4px 0 8px}',
      '.hy-pager .btn{flex:0 0 auto;min-height:44px;padding:0 12px;font-size:12px}',
      '.hy-pager .btn[disabled]{opacity:.45}',
      '.hy-pager .hy-pnum{flex:1;text-align:center;font-size:11.5px;font-weight:800;color:var(--teal-d)}',
      '.hy-scroll{overflow-x:auto;-webkit-overflow-scrolling:touch;padding-bottom:4px}',
      '.hy-cf{position:fixed;inset:0;z-index:90;background:#0b1a1f99;display:grid;place-items:center;padding:18px}',
      '.hy-cfb{background:#fff;border-radius:16px;padding:16px;max-width:420px;width:100%;box-shadow:0 18px 40px -20px #0009}',
      '.hy-cfm{font-size:13px;line-height:1.9;color:var(--ink);margin-bottom:12px}',
      '.hy-cfa{display:grid;grid-template-columns:1fr 1fr;gap:8px}',
      '.hy-cfy{min-height:48px;border:0;border-radius:12px;background:var(--red);color:#fff;font-weight:800;font-family:inherit;font-size:12.5px}',
      '.hy-cfn{min-height:48px;border:1px solid var(--line);border-radius:12px;background:#fff;color:var(--ink);font-weight:800;font-family:inherit;font-size:12.5px}',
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
    open: function () { css(); load(); bind(); render(); syncOnOpen(); },
    demo: demo,
    obs: obs
  };
})();
