/* IPC tracker — «دليل العلاج بالمضادات» + «الأنتيبيوجرام المحلي».
   البيانات طبية: مش بتتحط في الريبو العام. بتتحمّل على الجهاز من ملف JSON (أعضاء فقط).
   النصوص بتتعرض زي ما جت — مفيش إعادة صياغة.
   بيقبل ملف السكيما الرسمي زي ما هو: {schema_version, title_ar, generated, status,
     sources:{S1:{...}}, local_antibiogram:{...}, groups:[{group_id,name_ar,rows:[...]}]}
   وبيقبل كمان الشكل الجاهز القديم {categories, items}. */
window.IPCTherapy = (function () {
  'use strict';

  /* اسم المجموعة في الشرائح (اختصار للعرض بس) — الاسم الكامل جاي من الملف */
  var SHORT = {
    RESP: 'تنفسي', UTI: 'بول', SSTI: 'جلد', PROPH: 'وقاية جراحية', IAB: 'بطن',
    BSI: 'دم / إنتان', CNS: 'عصبي', BONE: 'عظم ومفاصل', DENT: 'فم وأسنان',
    CDIFF: 'C. diff', FUNG: 'فطريات', MDRO: 'MDRO', AMS: 'قواعد AMS'
  };
  var CATID = {
    RESP: 'resp', UTI: 'urine', SSTI: 'skin', PROPH: 'surg', IAB: 'abd', BSI: 'blood',
    CNS: 'cns', BONE: 'bone', DENT: 'dental', CDIFF: 'cdiff', FUNG: 'fungal', MDRO: 'mdro', AMS: 'ams'
  };
  var SECTIONS = [
    { k: 'empiric', t: 'العلاج التجريبي الأول' },
    { k: 'allergy', t: 'البديل في الحساسية' },
    { k: 'dose', t: 'الجرعة والمدة' },
    { k: 'step', t: 'التصعيد والتنزيل' }
  ];

  var data = null;
  var st = { q: '', cat: '', id: null, view: 'list', open: {}, msg: '' };

  function $(id) { return document.getElementById(id); }
  function arN(n) { return String(n).replace(/[0-9]/g, function (d2) { return '٠١٢٣٤٥٦٧٨٩'[+d2]; }); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function toast(m) { try { if (window.toast) window.toast(m); } catch (e) {} }
  function num(v) { return (v === null || v === undefined || v === '') ? '—' : arN(v); }

  /* ============ تحويل ملف السكيما الرسمي لشكل العرض ============ */
  function normSources(src) {
    var out = {};
    Object.keys(src || {}).forEach(function (k) {
      var s = src[k] || {};
      out[k] = {
        code: s.code || k, kind: s.kind || '',
        title: fixIC(s.title_ar || s.title_en || ''), publisher: fixIC(s.publisher || ''),
        year: s.year || '', url: s.url || '', short: s.code || k
      };
    });
    return out;
  }
  function normAb(ab) {
    if (!ab || !Array.isArray(ab.organisms)) return null;
    return {
      source: ab.source || '', collected: ab.collected || '',
      period: (ab.period && ab.period.from) ? (ab.period.from + ' → ' + (ab.period.to || '')) : '',
      quality: ab.data_quality_ar || '',
      rules: Array.isArray(ab.display_rules) ? ab.display_rules : [],
      signals: Array.isArray(ab.key_signals_ar) ? ab.key_signals_ar : [],
      organisms: ab.organisms.map(function (o) {
        return {
          name: o.name || '', isolates: (o.isolates == null ? null : o.isolates),
          period: o.period || '',
          drugs: (o.drugs || []).map(function (d2) {
            return { drug: d2.drug || '', s: d2.s, i: d2.i, r: d2.r, n: d2.n, flag: d2.flag || null };
          })
        };
      })
    };
  }
  function normalize(j) {
    if (!j || typeof j !== 'object') return null;
    /* الشكل الجاهز القديم */
    if (Array.isArray(j.items) && j.items.length) {
      return {
        schema: j.schema_version || '', generated: j.generated || '', status: fixIC(j.status || ''),
        title: j.title_ar || '', disclaimer: j.disclaimer || '',
        categories: Array.isArray(j.categories) && j.categories.length ? j.categories : null,
        sources: j.sources || {}, items: j.items, ab: normAb(j.local_antibiogram)
      };
    }
    /* السكيما الرسمية */
    if (!Array.isArray(j.groups) || !j.groups.length) return null;
    var cats = [], seen = {}, items = [];
    j.groups.forEach(function (g) {
      var gid = String(g.group_id || '').toUpperCase();
      var cid = CATID[gid] || gid.toLowerCase();
      if (!seen[cid]) { seen[cid] = 1; cats.push({ id: cid, t: SHORT[gid] || g.name_ar || gid }); }
      (g.rows || []).forEach(function (r) {
        var emp = [], alg = [], dos = [], stp = [];
        if (r.first_line_ar) emp.push({ t: r.first_line_ar });
        if (r.allergy_alt_ar) alg.push({ t: r.allergy_alt_ar });
        if (r.duration_ar) dos.push({ t: r.duration_ar });
        if (r.escalate_ar) stp.push({ t: 'تصعيد: ' + r.escalate_ar });
        if (r.deescalate_ar) stp.push({ t: 'تنزيل: ' + r.deescalate_ar });
        items.push({
          id: r.id || '', cat: cid, name: r.indication_ar || '', line: r.setting_ar || '',
          group: g.name_ar || '', group_id: gid, setting: r.setting_ar || '',
          tier: r.hospital_tier || '', evidence: r.evidence || '', refs: r.refs || [],
          empiric: emp, allergy: alg, dose: dos, step: stp, notes: r.notes_ar || '',
          policy: r.policy_status || '', policyTxt: r.policy_comparison_ar || ''
        });
      });
    });
    return {
      schema: j.schema_version || '', generated: j.generated || '', status: fixIC(j.status || ''),
      title: j.title_ar || '', disclaimer: j.disclaimer || '',
      categories: cats, sources: normSources(j.sources), items: items, ab: normAb(j.local_antibiogram)
    };
  }

  function load() {
    var d = null;
    try { d = IPCStore.getBlob ? IPCStore.getBlob('therapy') : null; } catch (e) { d = null; }
    data = (d && Array.isArray(d.items) && d.items.length) ? d : null;
    /* تصحيح ترقيم السياسة المحفوظ على الجهاز مرة واحدة */
    if (data && data.status) {
      var fixed = fixIC(data.status);
      if (fixed !== data.status) { data.status = fixed; save(data); }
    }
  }
  function save(d) { try { if (IPCStore.setBlob) IPCStore.setBlob('therapy', d); } catch (e) {} }

  /* استيراد ملف الدليل زي ما هو. التحميل الجديد بيستبدل القديم بالكامل. */
  function setGuide(j) {
    var g = normalize(j);
    if (!g || !g.items.length) return 0;
    save(g);
    data = g;
    return g.items.length;
  }

  function cats() {
    var list = (data && data.categories && data.categories.length) ? data.categories : [];
    var used = {};
    ((data && data.items) || []).forEach(function (x) { if (x.cat) used[x.cat] = 1; });
    return list.filter(function (c) { return used[c.id]; });
  }
  function catName(id) {
    var list = (data && data.categories) || [];
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i].t;
    return id || '';
  }
  function item(id) {
    var arr = (data && data.items) || [];
    for (var i = 0; i < arr.length; i++) if (arr[i].id === id) return arr[i];
    return null;
  }
  function textOf(x) {
    var bits = [x.id || '', x.name || '', x.line || '', x.setting || '', x.notes || '', x.evidence || ''];
    SECTIONS.forEach(function (s) {
      (x[s.k] || []).forEach(function (b) { bits.push(b && b.t ? b.t : String(b || '')); });
    });
    (x.refs || []).forEach(function (r) { bits.push(String(r)); });
    return bits.join(' ').toLowerCase();
  }
  function hasSrc(x) { return !!(x && x.refs && x.refs.length); }
  function noSrc() {
    var n = 0;
    ((data && data.items) || []).forEach(function (x) { if (!hasSrc(x)) n++; });
    return n;
  }
  function filtered() {
    var arr = (data && data.items) || [];
    var q = String(st.q || '').trim().toLowerCase();
    return arr.filter(function (x) {
      if (!hasSrc(x)) return false;          /* مفيش بند يظهر من غير شيب مصدر */
      if (st.cat && x.cat !== st.cat) return false;
      if (!q) return true;
      return textOf(x).indexOf(q) >= 0;
    });
  }
  function grouped(arr) {
    var out = [], idx = {};
    arr.forEach(function (x) {
      var gid = x.group_id || x.cat || 'other';
      if (!idx[gid]) { idx[gid] = { id: gid, name: x.group || catName(x.cat), rows: [] }; out.push(idx[gid]); }
      idx[gid].rows.push(x);
    });
    return out;
  }

  /* ---------- شرائح المصدر ---------- */
  function sourcesMap() { return (data && data.sources) || {}; }
  function splitRef(ref) {
    var r = String(ref || '');
    var i = r.indexOf('§');
    if (i < 0) return { code: r.trim(), sec: '' };
    return { code: r.slice(0, i).trim(), sec: r.slice(i + 1).trim() };
  }
  function refChips(it) {
    var src = sourcesMap();
    var list = (it && it.refs) || [];
    if (!list.length) return '';
    return '<div class="th-refs">' + list.map(function (raw) {
      var p = splitRef(raw), s0 = src[p.code] || null;
      var intl = !!(s0 && /دولي/.test(s0.kind || ''));
      var label = p.code + (s0 && s0.year ? ' · ' + s0.year : '');
      var sec = p.sec ? (p.sec.length > 26 ? p.sec.slice(0, 26) + '…' : p.sec) : '';
      var txt = esc(label) + (sec ? ' · ' + esc(sec) : '');
      var ttl = esc(((s0 && s0.title) || p.code) + (s0 && s0.year ? ' (' + s0.year + ')' : ''));
      if (s0 && s0.url) return '<a class="th-src' + (intl ? ' intl' : '') + '" href="' + esc(s0.url) + '" target="_blank" rel="noopener" title="' + ttl + '">' + txt + '</a>';
      return '<span class="th-src' + (intl ? ' intl' : '') + '" title="' + ttl + '">' + txt + '</span>';
    }).join('') + '</div>';
  }
  /* شارة السند: مصري = أخضر، سند دولي = رمادي. لو الاتنين موجودين تظهر شارتين. */
  function evBadge(ev) {
    var s = String(ev || '');
    if (!s) return '';
    var eg = /مصري/.test(s), intl = /سند دولي/.test(s);
    var h = '';
    if (eg) h += '<span class="th-ev">مصري</span> ';
    if (intl) h += '<span class="th-ev intl">سند دولي</span>';
    return h;
  }
  function sourcesCard(it) {
    var src = sourcesMap(), used = {};
    ((it && it.refs) || []).forEach(function (raw) { used[splitRef(raw).code] = 1; });
    var keys = Object.keys(used).filter(function (k) { return src[k]; });
    if (!keys.length) return '';
    var h = '<div class="card"><div class="rn-bh">المصادر</div>';
    keys.forEach(function (k) {
      var s0 = src[k], intl = /دولي/.test(s0.kind || '');
      h += '<div class="th-srow"><b>' + esc(k) + '</b> <span class="th-src' + (intl ? ' intl' : '') + '">' + esc(s0.kind || '') + '</span>' +
        '<div class="th-st">' + esc(s0.title || '') + (s0.publisher ? ' — ' + esc(s0.publisher) : '') + (s0.year ? ' (' + esc(s0.year) + ')' : '') + '</div>' +
        (s0.url ? '<div class="th-su"><a href="' + esc(s0.url) + '" target="_blank" rel="noopener">' + esc(s0.url) + '</a></div>' : '') +
        '</div>';
    });
    h += '</div>';
    return h;
  }
  /* شيب مصدر جنب كل حقل — من مراجع البند نفسه (الملف الحالي بيربط المصدر بالبند، مش بالسطر) */
  function fieldSrc(x) {
    var src = sourcesMap(), list = (x && x.refs) || [];
    if (!list.length) return '';
    var seen = {}, out = [];
    list.forEach(function (raw) {
      var p = splitRef(raw), s0 = src[p.code] || null;
      if (!s0 || seen[p.code]) return;
      seen[p.code] = 1;
      var intl = /دولي/.test(s0.kind || '');
      var lab = p.code + (s0.year ? ' · ' + s0.year : '');
      out.push('<span class="th-src' + (intl ? ' intl' : '') + '" data-th-src="' + esc(p.code) + '" title="' + esc(s0.title || p.code) + '">' + esc(lab) + '</span>');
    });
    if (!out.length) return '';
    return '<div class="th-fsrc">المصدر: ' + out.join(' ') + '</div>';
  }
  function bullets(list) {
    if (!list || !list.length) return '<div class="th-none">—</div>';
    return list.map(function (b) {
      var t = (b && typeof b === 'object') ? (b.t || '') : String(b || '');
      var src = (b && typeof b === 'object') ? b.src : null;
      var nm = src ? (src.guide || src.name || '') : '';
      var pg = src ? (src.page || src.pages || '') : '';
      return '<div class="th-b"><span class="th-t">' + esc(t) + '</span>' +
        (src ? '<span class="th-src' + (src.intl ? ' intl' : '') + '">' + esc(nm) + (pg ? ' · ص <bdi dir="ltr">' + esc(pg) + '</bdi>' : '') + '</span>' : '') +
        '</div>';
    }).join('');
  }

  function isProph(x) { return !!(x && (x.cat === 'surg' || String(x.group_id || '').toUpperCase() === 'PROPH')); }
  var POLCLS = { 'مطابق': 'p-ok', 'مطابق في الجوهر': 'p-ok2', 'مختلف جزئياً': 'p-mid', 'مختلف': 'p-bad', 'غير مذكور في سياستكم': 'p-none', 'في سياستكم فقط': 'p-only' };
  function polChip(st) {
    if (!st) return '';
    return '<span class="th-pol ' + (POLCLS[st] || 'p-none') + '">' + esc(st) + '</span>';
  }
  function policyCard(x) {
    var txt = fixIC(String(x.policyTxt || ''));
    return '<div class="card"><div class="rn-bh">مقارنة بسياسة المستشفى</div>' +
      '<div style="margin-bottom:6px">' + polChip(fixIC(x.policy)) + '</div>' +
      (txt ? '<div class="th-note" style="margin-top:0">' + esc(txt) + '</div>' : '') + '</div>';
  }

  function css() {
    if ($('thCss')) return;
    var s = document.createElement('style');
    s.id = 'thCss';
    s.textContent = [
      '.th-in{width:100%;border:1px solid var(--line);border-radius:11px;padding:11px 12px;font-size:13.5px;font-family:inherit;background:#fff;color:var(--ink);min-height:48px}',
      '.th-cats{display:flex;gap:6px;overflow-x:auto;padding:8px 0 4px;-webkit-overflow-scrolling:touch}',
      '.th-cats button{flex:0 0 auto;min-height:40px;padding:0 12px;border:1px solid var(--line);background:#f4f8f7;border-radius:999px;font-family:inherit;font-size:12px;font-weight:800;color:#28545c}',
      '.th-cats button.on{background:#0e7c72;border-color:#0e7c72;color:#fff}',
      '.th-grp{margin-bottom:8px}',
      '.th-grp>summary{cursor:pointer;font-size:13px;font-weight:800;color:var(--teal-d);padding:10px 2px;min-height:48px;display:flex;align-items:center;justify-content:space-between;gap:8px}',
      '.th-grp>summary small{font-size:11px;font-weight:800;color:#0e7c72;background:#e6f4f1;border-radius:99px;padding:2px 8px}',
      '.th-row{display:flex;gap:9px;align-items:center;background:#fff;border:1px solid var(--line);border-radius:12px;padding:10px 11px;margin-bottom:7px;min-height:56px}',
      '.th-r1{flex:1;min-width:0}',
      '.th-r1 b{display:block;font-size:13.5px;color:var(--ink);overflow-wrap:anywhere}',
      '.th-r1 small{display:block;font-size:11.5px;color:var(--muted);margin-top:3px;line-height:1.6;overflow-wrap:anywhere}',
      '.th-id{display:inline-block;font-size:10px;font-weight:800;color:#5a6a73;background:#f1f3f4;border-radius:6px;padding:1px 6px;margin-inline-end:5px}',
      '.th-dchip{display:inline-block;font-size:10px;font-weight:800;color:#8a5a00;background:#fff2d9;border:1px solid #f0dcae;border-radius:6px;padding:1px 6px;margin-inline-start:6px}',
      '.th-set{display:inline-block;font-size:10.5px;font-weight:800;color:#0b6b5f;background:#e6f4f1;border-radius:7px;padding:2px 7px;margin-inline-start:5px}',
      '.th-ev{display:inline-block;font-size:10.5px;font-weight:800;border-radius:7px;padding:2px 8px;background:#e3f2e7;color:#186b34}',
      '.th-ev.intl{background:#eef0f2;color:#4b5563}',
      '.th-b{display:flex;flex-wrap:wrap;gap:6px;align-items:baseline;padding:7px 0;border-top:1px solid #eef2f4;font-size:13px;line-height:1.8}',
      '.th-b:first-child{border-top:0}',
      '.th-t{flex:1 1 100%;color:var(--ink);overflow-wrap:anywhere}',
      '.th-src{display:inline-block;font-size:10.5px;font-weight:800;border-radius:7px;padding:2px 7px;background:#eef3f6;color:#41535e;text-decoration:none}',
      '.th-src.intl{background:#e8f0fb;color:#24507f}',
      '.th-none{font-size:12px;color:var(--muted);padding:4px 0}',
      '.th-refs{display:flex;flex-wrap:wrap;gap:5px;margin-top:8px}',
      '.th-srow{padding:8px 0;border-top:1px solid #eef2f4;font-size:12px;line-height:1.7}',
      '.th-srow:first-of-type{border-top:0}',
      '.th-st{color:#3c4c55;margin-top:3px;overflow-wrap:anywhere}',
      '.th-su{font-size:10.5px;margin-top:3px;overflow-wrap:anywhere}',
      '.th-su a{color:#2b5f86}',
      '.th-note{font-size:11.5px;line-height:1.8;color:#5a6a73;background:#f6f8f9;border-radius:11px;padding:10px 11px;margin-top:10px}',
      '.th-draft{font-size:11.5px;font-weight:800;line-height:1.7;color:#8a5a00;background:#fff7e6;border:1px solid #f0dcae;border-radius:11px;padding:9px 11px;margin-bottom:8px}',
      '.th-line{font-size:11.5px;color:#4a5b64;margin-top:6px}',
      '.th-pol{display:inline-block;font-size:10px;font-weight:800;border-radius:6px;padding:1px 7px;background:#f1f3f4;color:#5a6a73}',
      '.th-pol.p-ok{background:#e6f4ec;color:#186b34}',
      '.th-pol.p-ok2{background:#eaf4ea;color:#3a6b3a}',
      '.th-pol.p-mid{background:#fff4e2;color:#8a4b00}',
      '.th-pol.p-bad{background:#fdecec;color:#a3282a}',
      '.th-pol.p-only{background:#e8f0fb;color:#24507f}',
      '.th-pol.p-none{background:#f1f3f4;color:#5a6a73}',
      '.th-polrow{display:flex;gap:6px;align-items:flex-start;margin-top:5px;font-size:11px;line-height:1.7;color:#5a6a73}',
      '.th-fsrc{display:flex;flex-wrap:wrap;gap:5px;align-items:center;font-size:10.5px;color:#6b7a83;margin-top:8px;padding-top:7px;border-top:1px dashed #e6ebee}',
      '.th-fsrc .th-src{cursor:pointer}',
      /* الأنتيبيوجرام المحلي */
      '.th-abcard{display:flex;gap:10px;align-items:center;background:#fff;border:1px solid var(--line);border-radius:12px;padding:11px;margin-bottom:9px}',
      '.th-abcard .th-r1 b{font-size:13.5px}',
      '.th-warn{font-size:11.5px;line-height:1.85;font-weight:800;color:#8a4b00;background:#fff4e2;border:1px solid #f0cf9e;border-radius:11px;padding:10px 11px;margin-bottom:9px}',
      '.th-abg{margin-bottom:8px}',
      '.th-abg>summary{cursor:pointer;min-height:48px;display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:13px;font-weight:800;color:var(--teal-d);padding:10px 2px}',
      '.th-abg>summary small{font-size:10.5px;font-weight:800;color:#5a6a73;background:#f1f3f4;border-radius:99px;padding:2px 8px;white-space:nowrap}',
      '.th-abp{font-size:10.5px;color:var(--muted);margin:-2px 0 8px}',
      '.th-d{border:1px solid var(--line);border-radius:11px;padding:9px 10px;margin-bottom:7px;background:#fff}',
      '.th-dn{display:flex;flex-wrap:wrap;gap:6px;align-items:center;font-size:12.5px;font-weight:800;color:var(--ink);margin-bottom:6px}',
      '.th-flag{font-size:10px;font-weight:800;border-radius:6px;padding:1px 6px}',
      '.th-d.intr{border:1px dashed #9aa6ad;background:repeating-linear-gradient(135deg,#f7f8f9,#f7f8f9 6px,#eef0f2 6px,#eef0f2 12px)}',
      '.th-d.intr .th-flag{background:#dfe3e6;color:#455058}',
      '.th-d.lown{border-inline-start:4px solid #e0a53a;background:#fffdf6}',
      '.th-d.lown .th-flag{background:#fbeccd;color:#8a5a00}',
      '.th-dv{display:flex;gap:6px}',
      '.th-c{flex:1;text-align:center;border-radius:8px;padding:5px 2px;background:#f6f8f9}',
      '.th-c u{display:block;font-size:9.5px;font-weight:800;color:#6b7a83;text-decoration:none;margin-bottom:2px}',
      '.th-c b{display:block;font-size:13px;font-weight:800}',
      '.th-c i{display:block;font-size:9px;font-style:normal;color:#7a8a93;margin-top:1px}',
      '.th-c.s b{color:#186b34}.th-c.i b{color:#8a5a00}.th-c.r b{color:#a3282a}',
      '.th-d.intr .th-c b{color:#4b5563}',
      '.th-intr{font-size:11.5px;font-weight:800;color:#4b5563}',
      '.th-abempty{font-size:12.5px;font-weight:800;color:#5a6a73;background:#f6f8f9;border-radius:10px;padding:12px;text-align:center}',
      '.th-rules{font-size:11px;line-height:1.8;color:#4a5b64}',
      '.th-rules div{padding:5px 0;border-top:1px solid #eef2f4}',
      '.th-rules div:first-child{border-top:0}'
    ].join('');
    document.head.appendChild(s);
  }

  var REVIEW_NOTE = 'المحتوى الطبي ده لسه ما اتعتمدش، وبانتظار مراجعة د. أحمد عبدالله سعيد. لحد ما يعتمدها اعتبره مسودة للمراجعة مش مرجع للوصف.';
  /* ترقيم السياسة: ترويسة ملف سياسة المضادات في المستشفى مكتوب فيها I.C 33،
     لكن فهرس التطبيق يرقّم «إعطاء المضادات الحيوية» IC 29 (وIC 33 هي الغرغرينا الغازية).
     أي إشارة لـIC 33 في بيانات المضادات بتتعرض IC 29. */
  function fixIC(t) {
    return String(t == null ? '' : t).replace(/\bI\.?C[ .-]*33\b/g, 'IC 29');
  }
  function draftBanner() {
    var s = fixIC((data && data.status) || '');
    if (!/مسودة/.test(s)) return '';
    return '<div class="th-draft">' + esc(s) +
      '<div style="font-weight:400;margin-top:4px">' + esc(REVIEW_NOTE) + '</div></div>';
  }
  function importCard() {
    return '<div class="card"><div class="rn-bh">دليل العلاج بالمضادات</div>' +
      '<div class="rn-hint">مفيش دليل محمّل على الجهاز ده. حمّل ملف الدليل (JSON) — بيتحفظ على الجهاز بس ومش بيترفع على أي موقع.</div>' +
      '<button class="btn btn-primary" type="button" data-th="imp" style="width:100%;margin-top:8px">تحميل ملف الدليل</button>' +
      '<input type="file" id="thFile" class="hide" accept=".json,application/json"></div>';
  }

  function abCard() {
    var ab = data && data.ab;
    if (!ab) return '';
    var nOrg = ab.organisms.length;
    return '<div class="card th-abcard"><div class="th-r1"><b>الأنتيبيوجرام المحلي</b>' +
      '<small>' + esc(ab.source || '') + (nOrg ? ' · ' + arN(nOrg) + ' ميكروب' : '') + (ab.period ? ' · <bdi dir="ltr">' + esc(ab.period) + '</bdi>' : '') + '</small></div>' +
      '<button class="pl-btn" type="button" data-th-ab>عرض</button></div>';
  }

  function listView() {
    var arr = filtered(), all = (data && data.items) || [];
    var searching = !!String(st.q || '').trim();
    var h = '<div class="card"><div class="rn-bh">دليل العلاج بالمضادات</div>' +
      '<div class="rn-hint">' + arN(all.length) + ' بند · ' + arN(cats().length) + ' مجموعات' + (data && data.generated ? (' · آخر تحديث <bdi dir="ltr">' + esc(data.generated) + '</bdi>') : '') + '. النصوص والمصادر زي ما جت في الدليل.</div>' +
      '<div class="fld" style="margin-top:8px"><input class="th-in" data-th-q value="' + esc(st.q) + '" placeholder="ابحث باسم المرض أو المضاد…" autocomplete="off"></div>' +
      '<div class="th-cats"><button type="button" data-th-cat="" class="' + (st.cat ? '' : 'on') + '">الكل</button>' +
      cats().map(function (c) { return '<button type="button" data-th-cat="' + esc(c.id) + '" class="' + (st.cat === c.id ? 'on' : '') + '">' + esc(c.t) + '</button>'; }).join('') + '</div></div>';
    if (!searching && !st.cat) h += '<div class="card th-abcard"><div class="th-r1"><b>المصادر</b><small>' + arN(Object.keys(sourcesMap()).length) + ' مستند</small></div><button class="pl-btn" type="button" data-th-srcs>عرض</button></div>';
    var hidden = noSrc();
    if (hidden) h += '<div class="card"><div class="rn-hint">' + arN(hidden) + ' بند مخفي لأن مفيش مصدر مربوط بيه.</div></div>';
    if (!arr.length) {
      h += '<div class="card"><div class="rn-hint">مفيش نتايج للبحث ده.</div></div>';
      return h;
    }
    grouped(arr).forEach(function (g) {
      var open = searching || st.open[g.id];
      h += '<details class="card th-grp" data-th-grp="' + esc(g.id) + '"' + (open ? ' open' : '') + '>' +
        '<summary><span>' + esc(g.name) + '</span><small>' + arN(g.rows.length) + '</small></summary>';
      g.rows.forEach(function (x) {
        h += '<div class="th-row"><div class="th-r1"><b><span class="th-id">' + esc(x.id) + '</span>' + esc(x.name) + '<span class="th-dchip">مسودة</span></b>' +
          '<small>' + esc(x.line || x.setting || '') + '</small>' +
          (isProph(x) && (x.policyTxt || x.policy) ? '<div class="th-polrow">' + polChip(x.policy) +
            (x.policyTxt ? '<span>' + esc(String(x.policyTxt).slice(0, 110)) + (String(x.policyTxt).length > 110 ? '…' : '') + '</span>' : '') + '</div>' : '') +
          '</div>' +
          '<button class="pl-btn" type="button" data-th-open="' + esc(x.id) + '">فتح</button></div>';
      });
      h += '</details>';
    });
    return h;
  }

  function detailView() {
    var x = item(st.id);
    if (!x) return '<div class="card"><div class="rn-hint">البند مش موجود.</div></div>';
    var h = '<button class="back" type="button" data-th-back style="padding:6px 0">→ رجوع</button>' +
      '<div class="card"><div class="rn-bh"><span class="th-id">' + esc(x.id) + '</span>' + esc(x.name) + '<span class="th-dchip">مسودة · مش معتمدة</span></div>' +
      '<div class="rn-hint">' + (x.group ? esc(x.group) + '<br>' : '') +
      (x.setting ? '<span class="th-set">' + esc(x.setting) + '</span> ' : '') + evBadge(x.evidence) + '</div>' +
      '<div class="th-line">مستوى التصريح: ' + (x.tier ? esc(x.tier) : 'غير محدد') + '</div>' +
      refChips(x) + '</div>';
    SECTIONS.forEach(function (s) {
      var list = x[s.k] || [];
      if (!list.length) return;
      var lab = (s.k === 'allergy' && isProph(x)) ? 'البدائل' : s.t;
      h += '<div class="card"><div class="rn-bh">' + esc(lab) + '</div>' + bullets(list) + fieldSrc(x) + '</div>';
    });
    if (isProph(x) && (x.policy || x.policyTxt)) h += policyCard(x);
    if (x.notes) h += '<div class="card"><div class="th-note">' + esc(x.notes) + '</div></div>';
    if (x.evidence) h += '<div class="card"><div class="th-note"><b>السند:</b> ' + esc(x.evidence) + '</div></div>';
    h += sourcesCard(x);
    if (data && data.disclaimer) h += '<div class="card"><div class="th-note">' + esc(data.disclaimer) + '</div></div>';
    return h;
  }

  /* ---------- صفحة المصادر ---------- */
  function sourcesPage() {
    var src = sourcesMap(), keys = Object.keys(src);
    var eg = keys.filter(function (k) { return !/دولي/.test(src[k].kind || ''); });
    var intl = keys.filter(function (k) { return /دولي/.test(src[k].kind || ''); });
    function block(list, t) {
      if (!list.length) return '';
      var h = '<div class="card"><div class="rn-bh">' + t + '</div>';
      list.forEach(function (k) {
        var s0 = src[k], isIntl = /دولي/.test(s0.kind || '');
        h += '<div class="th-srow"><b>' + esc(k) + '</b> <span class="th-src' + (isIntl ? ' intl' : '') + '">' + esc(s0.kind || '') + '</span>' +
          '<div class="th-st">' + esc(s0.title || '') + (s0.publisher ? ' — ' + esc(s0.publisher) : '') + (s0.year ? ' (' + esc(s0.year) + ')' : '') + '</div>' +
          (s0.url ? '<div class="th-su"><a href="' + esc(s0.url) + '" target="_blank" rel="noopener">' + esc(s0.url) + '</a></div>' : '<div class="th-su">مفيش لينك في الملف</div>') +
          '</div>';
      });
      return h + '</div>';
    }
    var h = '<button class="back" type="button" data-th-back style="padding:6px 0">→ رجوع</button>' +
      '<div class="card"><div class="rn-bh">المصادر</div><div class="rn-hint">كل المستندات اللي اتبنى عليها الدليل، وكل بند مربوط بمصدره.</div></div>';
    h += block(eg, 'مصري');
    h += block(intl, 'سند دولي');
    return h;
  }

  /* ---------- شاشة الأنتيبيوجرام المحلي ---------- */
  function cell(cls, label, val, n) {
    return '<div class="th-c ' + cls + '"><u>' + label + '</u><b>' + num(val) + '٪</b><i>n=' + num(n) + '</i></div>';
  }
  function abDrug(d2) {
    var flag = String(d2.flag || '');
    if (flag === 'intrinsic') {
      /* مقاومة داخلية: ممنوع تُقرأ كنسبة نتيجة — مفيش أرقام هنا */
      return '<div class="th-d intr"><div class="th-dn"><span>' + esc(d2.drug) + '</span>' +
        '<span class="th-flag">مقاومة داخلية</span></div>' +
        '<div class="th-intr">مقاومة داخلية للميكروب — مش نتيجة حساسية، ومش بتتحسب في الجدول.</div></div>';
    }
    var cls = (flag === 'low_n' ? ' lown' : '');
    var lab = (flag === 'low_n' ? '<span class="th-flag">n أقل من ٥</span>' : '');
    return '<div class="th-d' + cls + '"><div class="th-dn"><span>' + esc(d2.drug) + '</span>' + lab + '</div>' +
      '<div class="th-dv">' + cell('s', 'حساس', d2.s, d2.n) + cell('i', 'I (المعمل)', d2.i, d2.n) + cell('r', 'مقاوم', d2.r, d2.n) + '</div></div>';
  }
  function abView() {
    var ab = data && data.ab;
    if (!ab) return '<div class="card"><div class="rn-hint">مفيش أنتيبيوجرام محلي في الملف.</div></div>';
    var h = '<button class="back" type="button" data-th-back style="padding:6px 0">→ رجوع</button>' +
      '<div class="card"><div class="rn-bh">الأنتيبيوجرام المحلي</div>' +
      '<div class="rn-hint">' + esc(ab.source || '') + (ab.period ? '<br>الفترة: <bdi dir="ltr">' + esc(ab.period) + '</bdi>' : '') +
      (ab.collected ? '<br>' + esc(ab.collected) : '') + '</div></div>';
    if (ab.quality) h += '<div class="th-warn">⚠ ' + esc(ab.quality) + '</div>';
    if (ab.signals.length) {
      h += '<div class="card"><div class="rn-bh">أهم الإشارات</div>' +
        ab.signals.map(function (s) { return '<div class="th-b"><span class="th-t">' + esc(s) + '</span></div>'; }).join('') + '</div>';
    }
    h += '<div class="card"><div class="rn-hint">المضاد اللي مش موجود في صف الميكروب = المعمل ما فحصهوش (مش معناها حساس). عمود I هو قراءة المعمل (Moderately sensitive) ومش بالضرورة Intermediate.</div></div>';
    ab.organisms.forEach(function (o) {
      var iso = (o.isolates == null) ? '—' : arN(o.isolates);
      var hh = '<details class="card th-abg"><summary><span>' + esc(o.name) + '</span><small>' +
        (o.isolates ? (iso + ' عزلة') : 'مفيش بيانات') + '</small></summary>' +
        (o.period ? '<div class="th-abp">الفترة: <bdi dir="ltr">' + esc(o.period) + '</bdi></div>' : '');
      if (!o.isolates || !o.drugs.length) {
        hh += '<div class="th-abempty">مفيش بيانات محلية</div>';
      } else {
        if (/MRSA/i.test(o.name)) hh += '<div class="th-abp">صف فرعي داخل S. aureus — مش بيتجمع معاه.</div>';
        hh += o.drugs.map(abDrug).join('');
      }
      hh += '</details>';
      h += hh;
    });
    if (ab.rules.length) {
      h += '<div class="card"><div class="rn-bh">قواعد العرض</div><div class="th-rules">' +
        ab.rules.map(function (r) { return '<div>' + esc(r) + '</div>'; }).join('') + '</div></div>';
    }
    return h;
  }

  function render() {
    var root = $('thRoot');
    if (!root) return;
    css();
    var h = '';
    if (!data) h = importCard();
    else {
      h = draftBanner();
      h += st.view === 'ab' ? abView() : (st.view === 'srcs' ? sourcesPage() : (st.id ? detailView() : listView()));
    }
    if (st.msg) h = '<div class="pl-note" style="margin-bottom:8px">' + esc(st.msg) + '</div>' + h;
    root.innerHTML = h;
  }

  function bind() {
    var root = $('thRoot');
    if (!root || root.__th) return;
    root.__th = 1;
    root.addEventListener('click', function (e) {
      var t = e.target.closest('[data-th],[data-th-cat],[data-th-open],[data-th-back],[data-th-ab],[data-th-srcs],[data-th-src]');
      if (!t) return;
      if (t.hasAttribute('data-th-src')) {
        var k = t.getAttribute('data-th-src'), s0 = sourcesMap()[k];
        if (s0) {
          var msg = (s0.title || k) + (s0.publisher ? ' — ' + s0.publisher : '') + (s0.year ? ' (' + s0.year + ')' : '');
          if (s0.url) { try { window.open(s0.url, '_blank', 'noopener'); } catch (er) {} toast(msg); }
          else toast(msg);
        }
        return;
      }
      if (t.hasAttribute('data-th-srcs')) { st.view = 'srcs'; st.id = null; render(); window.scrollTo(0, 0); return; }
      if (t.hasAttribute('data-th-cat')) { st.cat = t.getAttribute('data-th-cat') || ''; render(); return; }
      if (t.hasAttribute('data-th-ab')) { st.view = 'ab'; st.id = null; render(); window.scrollTo(0, 0); return; }
      if (t.hasAttribute('data-th-open')) { st.id = t.getAttribute('data-th-open'); st.view = 'item'; render(); window.scrollTo(0, 0); return; }
      if (t.hasAttribute('data-th-back')) { st.id = null; st.view = 'list'; render(); window.scrollTo(0, 0); return; }
      if (t.getAttribute('data-th') === 'imp') { var f = $('thFile'); if (f) f.click(); return; }
    });
    root.addEventListener('input', function (e) {
      if (e.target && e.target.hasAttribute && e.target.hasAttribute('data-th-q')) {
        st.q = e.target.value; var y = window.scrollY; render(); window.scrollTo(0, y);
      }
    });
    root.addEventListener('toggle', function (e) {
      var d2 = e.target;
      if (d2 && d2.hasAttribute && d2.hasAttribute('data-th-grp')) st.open[d2.getAttribute('data-th-grp')] = !!d2.open;
    }, true);
    root.addEventListener('change', function (e) {
      if (!e.target || e.target.id !== 'thFile') return;
      var file = e.target.files && e.target.files[0];
      if (!file) return;
      var fr = new FileReader();
      fr.onload = function () {
        var j = null;
        try { j = JSON.parse(String(fr.result || '')); } catch (err) { j = null; }
        if (!j) { toast('الملف مش JSON صالح'); return; }
        var n = setGuide(j);
        if (!n) { toast('مفيش بنود في الملف'); return; }
        st.id = null; st.view = 'list'; render();
        toast('اتحمّل الدليل: ' + n + ' بند');
      };
      fr.readAsText(file);
    });
  }

  function autoload() {
    if (data && data.items && data.items.length) return Promise.resolve(true);
    return fetch('./amr-db.json?v=' + '202612201340', { cache: 'default' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        if (!j || !j.guide) return false;
        var n = setGuide(j.guide);
        if (n) { render(); policyOverlay(); return true; }
        return false;
      })
      .catch(function () { return false; });
  }
  /* نسخة المضادات الكاملة (بما فيها مقارنة سياسة المستشفى) من السيرفر — للأعضاء بس. */
  function memberLayer() {
    var m = null;
    try { m = window.IPCCloud && IPCCloud.member ? IPCCloud.member() : null; } catch (e) { m = null; }
    if (!m || !window.IPCCloud || !IPCCloud.loadAmrLayer) return Promise.resolve(false);
    return IPCCloud.loadAmrLayer().then(function (L) {
      if (!L || !L.amr || !L.amr.guide) return false;
      var n = setGuide(L.amr);
      if (n) { render(); return true; }
      return false;
    }).catch(function () { return false; });
  }
  /* من غير تسجيل دخول: أي أثر لمقارنة سياسة المستشفى بيتشال من الجهاز. */
  function stripPolicy() {
    var m = null;
    try { m = window.IPCCloud && IPCCloud.member ? IPCCloud.member() : null; } catch (e) { m = null; }
    if (m) return false;
    var ch = 0;
    ((data && data.items) || []).forEach(function (x) {
      if (x.policy) { x.policy = ''; ch++; }
      if (x.policyTxt) { x.policyTxt = ''; ch++; }
      if (x.tier) { x.tier = ''; ch++; }
    });
    if (ch) { save(data); render(); }
    return !!ch;
  }
  /* طبقة مقارنة سياسة المستشفى — من السيرفر (سجّل دخول)، وملف الموقع كاحتياطي قديم بس. */
  function policyOverlay() {
    var m = null;
    try { m = window.IPCCloud && IPCCloud.member ? IPCCloud.member() : null; } catch (e) { m = null; }
    if (!m) { stripPolicy(); return Promise.resolve(false); }
    var get = (window.IPCCloud && IPCCloud.loadAmrLayer)
      ? IPCCloud.loadAmrLayer().then(function (L) { return (L && L.policy && L.policy.items) ? L.policy : null; })
      : Promise.resolve(null);
    return get.then(function (o) {
      if (o) return o;
      return fetch('./amr-policy.json?v=202612201238', { cache: 'default' })
        .then(function (r) { return r.ok ? r.json() : null; });
    }).then(function (o) {
        if (!o || !o.items) return false;
        var n = 0;
        (data.items || []).forEach(function (x) {
          var ov = o.items[x.id];
          if (!ov) return;
          if (ov.policy_status) x.policy = fixIC(ov.policy_status);
          if (ov.policy_comparison_ar) x.policyTxt = fixIC(ov.policy_comparison_ar);
          n++;
        });
        if (n) { save(data); render(); }
        return !!n;
      })
      .catch(function () { return false; });
  }
  function open() {
    load(); bind();
    st.q = ''; st.cat = ''; st.id = null; st.view = 'list'; st.open = {}; st.msg = '';
    render();
    autoload()
      .then(function () { return memberLayer(); })
      .then(function () { policyOverlay(); });
  }

  return { open: open, setGuide: setGuide, count: function () { load(); return (data && data.items.length) || 0; }, abCount: function () { load(); return (data && data.ab && data.ab.organisms.length) || 0; } };
})();
