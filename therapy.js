/* IPC tracker — «دليل العلاج بالمضادات».
   البيانات طبية: مش بتتحط في الريبو العام. بتتحمّل على الجهاز من ملف JSON (أعضاء فقط).
   النصوص بتتعرض زي ما جت — مفيش إعادة صياغة.
   الشكل: {generated, status, guide, disclaimer, sources:{key:{code,kind,title,publisher,year,url,short}},
           categories:[{id,t}], items:[{id,cat,group,group_id,name,line,setting,tier,evidence,refs[],
           empiric[],allergy[],dose[],step[],notes}]} */
window.IPCTherapy = (function () {
  'use strict';

  var CATS = [
    { id: 'resp', t: 'تنفسي' }, { id: 'urine', t: 'بول' }, { id: 'skin', t: 'جلد' },
    { id: 'abd', t: 'بطن' }, { id: 'blood', t: 'دم / إنتان' }, { id: 'surg', t: 'وقاية جراحية' },
    { id: 'cns', t: 'عصبي' }, { id: 'bone', t: 'عظم ومفاصل' }, { id: 'dental', t: 'فم وأسنان' },
    { id: 'cdiff', t: 'C. diff' }, { id: 'fungal', t: 'فطريات' }, { id: 'mdro', t: 'MDRO' },
    { id: 'ams', t: 'قواعد AMS' }
  ];
  var SECTIONS = [
    { k: 'empiric', t: 'العلاج التجريبي الأول' },
    { k: 'allergy', t: 'البديل في الحساسية' },
    { k: 'dose', t: 'الجرعة والمدة' },
    { k: 'step', t: 'التصعيد والتنزيل' }
  ];

  var data = null;
  var st = { q: '', cat: '', id: null, open: {}, msg: '' };

  function $(id) { return document.getElementById(id); }
  function arN(n) { return String(n).replace(/[0-9]/g, function (d2) { return '٠١٢٣٤٥٦٧٨٩'[+d2]; }); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function toast(m) { try { if (window.toast) window.toast(m); } catch (e) {} }

  function load() {
    var d = null;
    try { d = IPCStore.getBlob ? IPCStore.getBlob('therapy') : null; } catch (e) { d = null; }
    data = (d && Array.isArray(d.items)) ? d : null;
  }
  function save(d) { try { if (IPCStore.setBlob) IPCStore.setBlob('therapy', d); } catch (e) {} }

  /* استيراد ملف الدليل زي ما هو. التحميل الجديد بيستبدل القديم بالكامل (تحديث سهل). */
  function setGuide(j) {
    if (!j || !Array.isArray(j.items) || !j.items.length) return 0;
    var g = {
      generated: j.generated || '',
      status: j.status || '',
      guide: j.guide || '',
      disclaimer: j.disclaimer || '',
      categories: Array.isArray(j.categories) && j.categories.length ? j.categories : CATS,
      sources: j.sources || {},
      items: j.items.map(function (x) {
        return {
          id: x.id || x.name || '', cat: x.cat || '', name: x.name || '', line: x.line || '',
          group: x.group || '', group_id: x.group_id || x.cat || '', setting: x.setting || '',
          tier: x.tier || '', evidence: x.evidence || '', refs: x.refs || [],
          empiric: x.empiric || [], allergy: x.allergy || [], dose: x.dose || [], step: x.step || [],
          notes: x.notes || ''
        };
      })
    };
    save(g);
    data = g;
    return g.items.length;
  }

  function cats() {
    var list = (data && data.categories && data.categories.length) ? data.categories : CATS;
    var used = {};
    ((data && data.items) || []).forEach(function (x) { if (x.cat) used[x.cat] = 1; });
    return list.filter(function (c) { return used[c.id]; });
  }
  function catName(id) {
    var list = (data && data.categories && data.categories.length) ? data.categories : CATS;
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
  function filtered() {
    var arr = (data && data.items) || [];
    var q = String(st.q || '').trim().toLowerCase();
    return arr.filter(function (x) {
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
      var label = (s0 && s0.short) ? s0.short : p.code;
      var sec = p.sec ? (p.sec.length > 40 ? p.sec.slice(0, 40) + '…' : p.sec) : '';
      var txt = esc(label) + (sec ? ' · ' + esc(sec) : '');
      var ttl = esc(((s0 && s0.title) || p.code) + (s0 && s0.year ? ' (' + s0.year + ')' : ''));
      if (s0 && s0.url) return '<a class="th-src' + (intl ? ' intl' : '') + '" href="' + esc(s0.url) + '" target="_blank" rel="noopener" title="' + ttl + '">' + txt + '</a>';
      return '<span class="th-src' + (intl ? ' intl' : '') + '" title="' + ttl + '">' + txt + '</span>';
    }).join('') + '</div>';
  }
  function evBadge(ev) {
    var s = String(ev || '');
    if (!s) return '';
    var eg = /^مصري/.test(s), intl = /سند دولي/.test(s);
    if (eg && intl) return '<span class="th-ev both">مصري + سند دولي</span>';
    if (eg) return '<span class="th-ev">مصري</span>';
    if (intl) return '<span class="th-ev intl">سند دولي</span>';
    return '';
  }
  function sourcesCard(it) {
    var src = sourcesMap(), used = {};
    ((it && it.refs) || []).forEach(function (raw) { used[splitRef(raw).code] = 1; });
    var keys = Object.keys(used).filter(function (k) { return src[k]; });
    if (!keys.length) return '';
    var h = '<div class="card"><div class="rn-bh">المصادر</div>';
    keys.forEach(function (k) {
      var s0 = src[k], intl = /دولي/.test(s0.kind || '');
      h += '<div class="th-srow"><b>' + esc(s0.short || k) + '</b> <span class="th-src' + (intl ? ' intl' : '') + '">' + esc(s0.kind || '') + '</span>' +
        '<div class="th-st">' + esc(s0.title || '') + (s0.publisher ? ' — ' + esc(s0.publisher) : '') + (s0.year ? ' (' + esc(s0.year) + ')' : '') + '</div>' +
        (s0.url ? '<div class="th-su"><a href="' + esc(s0.url) + '" target="_blank" rel="noopener">' + esc(s0.url) + '</a></div>' : '') +
        '</div>';
    });
    h += '</div>';
    return h;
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
      '.th-set{display:inline-block;font-size:10.5px;font-weight:800;color:#0b6b5f;background:#e6f4f1;border-radius:7px;padding:2px 7px;margin-inline-start:5px}',
      '.th-ev{display:inline-block;font-size:10.5px;font-weight:800;border-radius:7px;padding:2px 8px;background:#e3f2e7;color:#186b34}',
      '.th-ev.intl{background:#eef0f2;color:#4b5563}',
      '.th-ev.both{background:#e3f2e7;color:#186b34}',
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
      '.th-line{font-size:11.5px;color:#4a5b64;margin-top:6px}'
    ].join('');
    document.head.appendChild(s);
  }

  function draftBanner() {
    var s = String((data && data.status) || '');
    if (!/مسودة/.test(s)) return '';
    return '<div class="th-draft">' + esc(s) + ' — راجع سياسة المستشفى والأنتيبيوجرام المحلي قبل الوصف.</div>';
  }
  function importCard() {
    return '<div class="card"><div class="rn-bh">دليل العلاج بالمضادات</div>' +
      '<div class="rn-hint">مفيش دليل محمّل على الجهاز ده. حمّل ملف الدليل (JSON) — بيتحفظ على الجهاز بس ومش بيترفع على أي موقع.</div>' +
      '<button class="btn btn-primary" type="button" data-th="imp" style="width:100%;margin-top:8px">تحميل ملف الدليل</button>' +
      '<input type="file" id="thFile" class="hide" accept=".json,application/json"></div>';
  }

  function listView() {
    var arr = filtered(), all = (data && data.items) || [];
    var searching = !!String(st.q || '').trim();
    var h = '<div class="card"><div class="rn-bh">دليل العلاج بالمضادات</div>' +
      '<div class="rn-hint">' + arN(all.length) + ' بند · ' + arN(cats().length) + ' مجموعات' + (data && data.generated ? (' · آخر تحديث <bdi dir="ltr">' + esc(data.generated) + '</bdi>') : '') + '. النصوص والمصادر زي ما جت في الدليل.</div>' +
      '<div class="fld" style="margin-top:8px"><input class="th-in" data-th-q value="' + esc(st.q) + '" placeholder="ابحث باسم المرض أو المضاد…" autocomplete="off"></div>' +
      '<div class="th-cats"><button type="button" data-th-cat="" class="' + (st.cat ? '' : 'on') + '">الكل</button>' +
      cats().map(function (c) { return '<button type="button" data-th-cat="' + esc(c.id) + '" class="' + (st.cat === c.id ? 'on' : '') + '">' + esc(c.t) + '</button>'; }).join('') + '</div></div>';
    if (!arr.length) {
      h += '<div class="card"><div class="rn-hint">مفيش نتايج للبحث ده.</div></div>';
      return h;
    }
    grouped(arr).forEach(function (g) {
      var open = searching || st.open[g.id];
      h += '<details class="card th-grp" data-th-grp="' + esc(g.id) + '"' + (open ? ' open' : '') + '>' +
        '<summary><span>' + esc(g.name) + '</span><small>' + arN(g.rows.length) + '</small></summary>';
      g.rows.forEach(function (x) {
        h += '<div class="th-row"><div class="th-r1"><b><span class="th-id">' + esc(x.id) + '</span>' + esc(x.name) + '</b>' +
          '<small>' + esc(x.line || x.setting || '') + '</small></div>' +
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
      '<div class="card"><div class="rn-bh"><span class="th-id">' + esc(x.id) + '</span>' + esc(x.name) + '</div>' +
      '<div class="rn-hint">' + (x.group ? esc(x.group) + '<br>' : '') +
      (x.setting ? '<span class="th-set">' + esc(x.setting) + '</span> ' : '') + evBadge(x.evidence) + '</div>' +
      '<div class="th-line">مستوى التصريح: ' + (x.tier ? esc(x.tier) : 'غير محدد') + '</div>' +
      refChips(x) + '</div>';
    SECTIONS.forEach(function (s) {
      var list = x[s.k] || [];
      if (!list.length) return;
      h += '<div class="card"><div class="rn-bh">' + esc(s.t) + '</div>' + bullets(list) + '</div>';
    });
    if (x.notes) h += '<div class="card"><div class="th-note">' + esc(x.notes) + '</div></div>';
    if (x.evidence) h += '<div class="card"><div class="th-note"><b>السند:</b> ' + esc(x.evidence) + '</div></div>';
    h += sourcesCard(x);
    if (data && data.disclaimer) h += '<div class="card"><div class="th-note">' + esc(data.disclaimer) + '</div></div>';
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
      h += st.id ? detailView() : listView();
    }
    if (st.msg) h = '<div class="pl-note" style="margin-bottom:8px">' + esc(st.msg) + '</div>' + h;
    root.innerHTML = h;
  }

  function bind() {
    var root = $('thRoot');
    if (!root || root.__th) return;
    root.__th = 1;
    root.addEventListener('click', function (e) {
      var t = e.target.closest('[data-th],[data-th-cat],[data-th-open],[data-th-back]');
      if (!t) return;
      if (t.hasAttribute('data-th-cat')) { st.cat = t.getAttribute('data-th-cat') || ''; render(); return; }
      if (t.hasAttribute('data-th-open')) { st.id = t.getAttribute('data-th-open'); render(); window.scrollTo(0, 0); return; }
      if (t.hasAttribute('data-th-back')) { st.id = null; render(); window.scrollTo(0, 0); return; }
      if (t.getAttribute('data-th') === 'imp') { var f = $('thFile'); if (f) f.click(); return; }
    });
    root.addEventListener('input', function (e) {
      if (e.target && e.target.hasAttribute && e.target.hasAttribute('data-th-q')) {
        st.q = e.target.value; var y = window.scrollY; render(); window.scrollTo(0, y);
      }
    });
    root.addEventListener('toggle', function (e) {
      var d = e.target;
      if (d && d.hasAttribute && d.hasAttribute('data-th-grp')) st.open[d.getAttribute('data-th-grp')] = !!d.open;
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
        st.id = null; render();
        toast('اتحمّل الدليل: ' + n + ' بند');
      };
      fr.readAsText(file);
    });
  }

  function open() {
    load(); bind();
    st.q = ''; st.cat = ''; st.id = null; st.open = {}; st.msg = '';
    render();
  }

  return { open: open, setGuide: setGuide, count: function () { load(); return (data && data.items.length) || 0; } };
})();
