/* IPC tracker — «تصدير كامل»: كل المخازن في ملف JSON واحد + نسخة إكسل مقروءة،
   ومعاهم شاشة مطابقة بتقارن عدد كل مخزن في الملفين بالعدد اللي على الشاشة.
   المصدر: IPCStore (السجلات) + المخازن العامة (blobs) اللي كل موديول بيكتب فيها. */
window.IPCExportAll = (function () {
  'use strict';

  /* المخازن اللي بتتصدّر، بالترتيب، مع الاسم اللي بيظهر في الشاشة والإكسل */
  var STORES = [
    ['rounds', 'المرورات'],
    ['hygiene', 'نظافة الأيدي'],
    ['iso', 'العزل'],
    ['care', 'الرعاية'],
    ['handeval', 'تقييم نظافة الأيدي'],
    ['packrates', 'نسب الحزم'],
    ['bundlepat', 'الحزم — سجل المرضى'],
    ['register', 'السجل'],
    ['actions', 'الإجراءات'],
    ['plans', 'ملفات التدريب'],
    ['jobs', 'التوصيف الوظيفي'],
    ['structure', 'الهيكل'],
    ['orientation', 'التهيئة'],
    ['training', 'التدريب'],
    ['training_files', 'بنك ملفات التدريب'],
    ['exam', 'الامتحانات'],
    ['serology', 'السيرولوجي'],
    ['surveillance', 'الترصد'],
    ['monthly', 'المؤشرات الشهرية'],
    ['abx', 'المضادات'],
    ['policies', 'السياسات (نسخة الجهاز)'],
    ['suggdec', 'الاقتراحات'],
    ['additions', 'إضافات السياسات'],
    ['ask', 'اسألني'],
    ['open', 'امتحانات واردة']
  ];

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }

  /* يلاقي الصفوف جوه أي شكل مخزن (مصفوفة، أو مصفوفة جوه كائن، أو مصفوفة جوه كائن جوه كائن) */
  function arrOf(v) {
    if (v == null) return null;
    if (Array.isArray(v)) return { rows: v, tagged: false };
    if (typeof v !== 'object') return null;
    if (Array.isArray(v.records)) return { rows: v.records, tagged: false };
    if (Array.isArray(v.items)) return { rows: v.items, tagged: false };
    if (Array.isArray(v.rows)) return { rows: v.rows, tagged: false };
    var out = [], any = false;
    Object.keys(v).forEach(function (k) {
      var x = v[k];
      if (Array.isArray(x)) {
        any = true;
        x.forEach(function (o) { out.push({ __tag: k, __v: o }); });
      } else if (x && typeof x === 'object') {
        Object.keys(x).forEach(function (k2) {
          if (Array.isArray(x[k2])) {
            any = true;
            x[k2].forEach(function (o) { out.push({ __tag: k + '.' + k2, __v: o }); });
          }
        });
      }
    });
    if (any) return { rows: out, tagged: true };
    return null;
  }

  function count(v) {
    var a = arrOf(v);
    if (a) return a.rows.length;
    if (v && typeof v === 'object') return Object.keys(v).length;
    return v == null ? 0 : 1;
  }

  /* تحويل أي مخزن لصفوف إكسل عامة */
  function rowsOf(v) {
    var a = arrOf(v);
    if (a) {
      var items = a.rows.map(function (o) { return a.tagged ? (o && o.__v) : o; });
      var keys = [];
      items.forEach(function (o) {
        if (!o || typeof o !== 'object') return;
        Object.keys(o).forEach(function (k) {
          var x = o[k];
          if (keys.length < 14 && keys.indexOf(k) < 0 && (x == null || typeof x !== 'object')) keys.push(k);
        });
      });
      if (!keys.length) keys = ['القيمة'];
      var head = (a.tagged ? ['المجموعة'] : []).concat(keys);
      var rows = items.map(function (o, i) {
        var line = keys.map(function (k) {
          var x = (o && typeof o === 'object') ? o[k] : (k === 'القيمة' ? o : '');
          return (x == null) ? '' : String(x);
        });
        return a.tagged ? [a.rows[i].__tag].concat(line) : line;
      });
      return { head: head, rows: rows };
    }
    if (v && typeof v === 'object') {
      var ks = Object.keys(v);
      return { head: ['الحقل', 'القيمة'], rows: ks.map(function (k) {
        var x = v[k];
        return [k, (x != null && typeof x === 'object') ? JSON.stringify(x).slice(0, 500) : String(x == null ? '' : x)];
      }) };
    }
    return { head: ['القيمة'], rows: [[v == null ? '' : String(v)]] };
  }

  function facilityName() {
    try {
      var m = (window.IPCCloud && window.IPCCloud.member) ? window.IPCCloud.member() : null;
      return (m && (m.facilityName || '')) || '';
    } catch (e) { return ''; }
  }
  function buildId() {
    try { return String(window.__IPC_BUILD || window.__IPC_BUILD_ID || window.__IPC_VERSION || ''); } catch (e) { return ''; }
  }
  function stamp() {
    var d = new Date();
    function p(n) { return ('0' + n).slice(-2); }
    return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '-' + p(d.getHours()) + p(d.getMinutes());
  }

  /* يجمع كل حاجة من غير ما يغيّر أي بيانات */
  function collect() {
    var out = { records: [], stores: {}, demo: {} };
    try { out.records = (window.IPCStore && IPCStore.list) ? IPCStore.list() : []; } catch (e) { out.records = []; }
    STORES.forEach(function (s) {
      var v = null;
      try { v = (window.IPCStore && IPCStore.getBlob) ? IPCStore.getBlob(s[0]) : null; } catch (e) { v = null; }
      if (v == null) return;
      /* البيانات التجريبية (المحاكاة) ما تدخلش التصدير الرسمي ولا الإكسل.
         بتتحفظ في مفتاح منفصل اسمه demo عشان تفضل في الأرشيف من غير ما تتخلط. */
      if (s[0] === 'hygiene' && v && typeof v === 'object' && Array.isArray(v.demoPages)) {
        var copy = {};
        Object.keys(v).forEach(function (k) { if (k !== 'demoPages' && k !== 'demoMeta') copy[k] = v[k]; });
        out.stores[s[0]] = copy;
        if (v.demoPages.length || v.demoMeta) out.demo[s[0]] = { demoPages: v.demoPages, demoMeta: v.demoMeta || null, note: 'محاكاة — مش بيانات حقيقية' };
        return;
      }
      out.stores[s[0]] = v;
    });
    return out;
  }

  function payloadOf(c) {
    return {
      app: 'ipc-tracker',
      kind: 'full-export',
      version: 1,
      exportedAt: new Date().toISOString(),
      build: buildId(),
      facility: facilityName(),
      records: c.records,
      stores: c.stores,
      demo: c.demo || {}
    };
  }

  function sheetsOf(c) {
    var sheets = [];
    var idx = [['المخزن', 'العدد', 'المفتاح']];
    idx.push([{ v: 'السجلات (المرورات والتقييمات)', b: true }, { v: c.records.length, t: 'n', b: true }, { v: 'records', b: true }]);
    STORES.forEach(function (s) {
      var v = c.stores[s[0]];
      if (v == null) return;
      idx.push([s[1], { v: count(v), t: 'n' }, s[0]]);
    });
    if (c.demo && Object.keys(c.demo).length) idx.push(['بيانات تجريبية (محاكاة) — مستبعدة من الأرقام', { v: 0, t: 'n' }, 'demo']);
    sheets.push({ name: 'الفهرس', cols: [{ w: 30 }, { w: 10 }, { w: 18 }], rows: idx, rtl: true });
    STORES.forEach(function (s) {
      var v = c.stores[s[0]];
      if (v == null) return;
      var r = rowsOf(v);
      var rows = [r.head.map(function (h) { return { v: h, b: true }; })].concat(r.rows);
      sheets.push({ name: String(s[1]).slice(0, 31), cols: r.head.map(function () { return { w: 18 }; }), rows: rows, rtl: true });
    });
    if (c.records.length) {
      var rr = rowsOf(c.records);
      sheets.push({ name: 'السجلات', cols: rr.head.map(function () { return { w: 18 }; }),
        rows: [rr.head.map(function (h) { return { v: h, b: true }; })].concat(rr.rows), rtl: true });
    }
    return sheets;
  }

  function download(blob, name) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
  }

  /* الشاشة: مقارنة عدد كل مخزن في JSON بعدد صفوفه في الإكسل */
  function renderCheck(rows, meta) {
    var box = $('expFullOut');
    if (!box) return;
    var bad = rows.filter(function (r) { return r.json !== r.sheet; }).length;
    var h = '<div style="border:1px solid var(--line);border-radius:12px;padding:10px 11px;background:#fff">' +
      '<b style="font-size:13px">مطابقة التصدير</b>' +
      '<div class="small muted" style="margin:3px 0 6px">' + esc(meta.facility || 'بدون منشأة') + ' · ' + esc(meta.build || '') + ' · ' + esc(meta.stamp) + '</div>' +
      '<div style="font-size:12.5px;font-weight:800;margin-bottom:4px;color:' + (bad ? '#a33' : '#0f7a52') + '">' +
      (bad ? (bad + ' مخزن فيه فرق بين الملفين') : 'كل المخازن متطابقة: نفس العدد في JSON وفي الإكسل') + '</div>';
    rows.forEach(function (r) {
      var ok = r.json === r.sheet;
      h += '<div style="display:flex;align-items:center;gap:6px;border-top:1px solid #eef1f0;padding:6px 0;font-size:12.5px">' +
        '<span style="flex:1;min-width:0">' + esc(r.t) + '</span>' +
        '<span class="muted">JSON <b>' + r.json + '</b></span>' +
        '<span class="muted">إكسل <b>' + r.sheet + '</b></span>' +
        '<span style="font-weight:900;color:' + (ok ? '#0f7a52' : '#a33') + '">' + (ok ? '\u2713' : '\u2717') + '</span></div>';
    });
    h += '<div class="small muted" style="margin-top:8px">الملفان نزلوا على جهازك: JSON للقراءة والأرشفة، والإكسل للعرض والطباعة.</div></div>';
    box.innerHTML = h;
  }

  function run() {
    var c = collect();
    var p = payloadOf(c);
    var jsonText = JSON.stringify(p, null, 2);
    var back = null;
    try { back = JSON.parse(jsonText); } catch (e) { back = null; }
    var sheets = sheetsOf(c);
    var blob = window.IPCXlsxW.build({ sheets: sheets });

    var rows = [];
    rows.push({ t: 'السجلات (المرورات والتقييمات)', json: (back && back.records ? back.records.length : 0),
      sheet: (sheets.filter(function (s) { return s.name === 'السجلات'; })[0] || { rows: [] }).rows.length ? ((sheets.filter(function (s) { return s.name === 'السجلات'; })[0].rows.length) - 1) : 0 });
    STORES.forEach(function (s) {
      var v = c.stores[s[0]];
      if (v == null) return;
      var sh = sheets.filter(function (x) { return x.name === String(s[1]).slice(0, 31); })[0];
      rows.push({ t: s[1], json: count(back && back.stores ? back.stores[s[0]] : null), sheet: sh ? Math.max(0, sh.rows.length - 1) : 0 });
    });

    var meta = { facility: facilityName(), build: buildId(), stamp: stamp() };
    var base = 'ipc-tracker-full-' + (meta.facility ? '' : '') + meta.stamp;
    download(new Blob([jsonText], { type: 'application/json' }), base + '.json');
    download(blob, base + '.xlsx');
    try { window.__lastExport = { json: jsonText, xlsx: blob, meta: meta, rows: rows }; } catch (e) {}
    renderCheck(rows, meta);
    return { ok: true, rows: rows, jsonBytes: jsonText.length, xlsxBytes: blob.size, meta: meta };
  }

  function bind() {
    var b = $('expFullBtn');
    if (!b || b._bound) return;
    b._bound = true;
    b.addEventListener('click', function () {
      var out = $('expFullOut');
      if (out) out.innerHTML = '<div class="card small muted">بيتصدّر… ما تقفلش الصفحة.</div>';
      setTimeout(function () {
        try { run(); } catch (e) {
          if (out) out.innerHTML = '<div class="card small" style="color:#a33">التصدير فشل: ' + esc(String(e && e.message || e)) + '</div>';
        }
      }, 30);
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
  else bind();

  return { run: run, collect: collect, count: count, _stores: STORES };
})();
