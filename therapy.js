/* IPC tracker — «دليل العلاج بالمضادات».
   البيانات طبية: مش بتتحط في الريبو العام. بتتحمّل على الجهاز من ملف JSON (أعضاء فقط)
   أو بتوصل مع سجل من السيرفر. النصوص بتتعرض زي ما جت — مفيش إعادة صياغة.
   الشكل المتوقع للبيانات:
   {generated, guide, disclaimer, categories:[{id,t}], items:[{id,cat,name,line,
     empiric:[{t,src:{guide,page,intl}}], allergy:[...], dose:[...], step:[...], notes}]} */
window.IPCTherapy = (function () {
  'use strict';

  var CATS = [
    { id: 'resp', t: 'تنفسي' }, { id: 'urine', t: 'بول' }, { id: 'skin', t: 'جلد' },
    { id: 'abd', t: 'بطن' }, { id: 'blood', t: 'دم / إنتان' }, { id: 'surg', t: 'وقاية جراحية' },
    { id: 'cns', t: 'عصبي' }, { id: 'bone', t: 'عظم ومفاصل' }, { id: 'dental', t: 'فم وأسنان' },
    { id: 'cdiff', t: 'C. diff' }, { id: 'fungal', t: 'فطريات' }, { id: 'mdro', t: 'MDRO' }
  ];
  var SECTIONS = [
    { k: 'empiric', t: 'العلاج التجريبي الأول' },
    { k: 'allergy', t: 'البديل في الحساسية' },
    { k: 'dose', t: 'الجرعة والمدة' },
    { k: 'step', t: 'التصعيد والتنزيل' }
  ];

  var data = null;
  var st = { q: '', cat: '', id: null, err: '', msg: '' };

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

  /* استقبال ملف الدليل زي ما هو. الاستيراد الجديد بيستبدل القديم بالكامل (تحديث سهل). */
  function setGuide(j) {
    if (!j || !Array.isArray(j.items) || !j.items.length) return 0;
    var g = {
      generated: j.generated || '',
      guide: j.guide || '',
      disclaimer: j.disclaimer || '',
      categories: Array.isArray(j.categories) && j.categories.length ? j.categories : CATS,
      sources: j.sources || {},
      items: j.items.map(function (x) {
        return {
          id: x.id || x.name || '', cat: x.cat || '', name: x.name || '', line: x.line || '',
          setting: x.setting || '', group: x.group || '',
          empiric: x.empiric || [], allergy: x.allergy || [], dose: x.dose || [], step: x.step || [],
          notes: x.notes || '', refs: x.refs || [], evidence: x.evidence || ''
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
    var bits = [x.name || '', x.line || '', x.notes || ''];
    SECTIONS.forEach(function (s) {
      (x[s.k] || []).forEach(function (b) { bits.push(b && b.t ? b.t : String(b || '')); });
    });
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
      var sec = p.sec ? (p.sec.length > 42 ? p.sec.slice(0, 42) + '…' : p.sec) : '';
      return '<span class="th-src' + (intl ? ' intl' : '') + '" title="' + esc((s0 && s0.title) || p.code) + '">' +
        esc(label) + (sec ? ' · ' + esc(sec) : '') + '</span>';
    }).join('') + '</div>';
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
  function srcChip(src) {
    if (!src) return '';
    var nm = src.guide || src.name || '';
    var pg = src.page || src.pages || '';
    if (!nm && !pg) return '';
    var intl = !!src.intl;
    return '<span class="th-src' + (intl ? ' intl' : '') + '">' + esc(nm) + (pg ? ' · ص ' + '<bdi dir="ltr">' + esc(pg) + '</bdi>' : '') + (intl ? ' · سند دولي' : '') + '</span>';
  }
  function bullets(list) {
    if (!list || !list.length) return '<div class="th-none">—</div>';
    return list.map(function (b) {
      var t = (b && typeof b === 'object') ? (b.t || '') : String(b || '');
      var src = (b && typeof b === 'object') ? b.src : null;
      return '<div class="th-b"><span class="th-t">' + esc(t) + '</span>' + srcChip(src) + '</div>';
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
      '.th-row{display:flex;gap:9px;align-items:center;background:#fff;border:1px solid var(--line);border-radius:12px;padding:10px 11px;margin-bottom:7px;min-height:56px}',
      '.th-r1{flex:1;min-width:0}',
      '.th-r1 b{display:block;font-size:13.5px;color:var(--ink);overflow-wrap:anywhere}',
      '.th-r1 small{display:block;font-size:11.5px;color:var(--muted);margin-top:3px;line-height:1.6;overflow-wrap:anywhere}',
      '.th-cat{display:inline-block;font-size:10.5px;font-weight:800;color:#0b6b5f;background:#e6f4f1;border-radius:7px;padding:2px 7px;margin-inline-start:5px}',
      '.th-b{display:flex;flex-wrap:wrap;gap:6px;align-items:baseline;padding:7px 0;border-top:1px solid #eef2f4;font-size:13px;line-height:1.8}',
      '.th-b:first-child{border-top:0}',
      '.th-t{flex:1 1 100%;color:var(--ink);overflow-wrap:anywhere}',
      '.th-src{display:inline-block;font-size:10.5px;font-weight:800;border-radius:7px;padding:2px 7px;background:#eef3f6;color:#41535e}',
      '.th-src.intl{background:#e8f0fb;color:#24507f}',
      '.th-none{font-size:12px;color:var(--muted);padding:4px 0}',
      '.th-h{font-size:12.5px;font-weight:800;color:var(--teal-d);margin:10px 2px 2px}',
      '.th-note{font-size:11.5px;line-height:1.8;color:#5a6a73;background:#f6f8f9;border-radius:11px;padding:10px 11px;margin-top:10px}',
      '.th-refs{display:flex;flex-wrap:wrap;gap:5px;margin-top:8px}',
      '.th-srow{padding:8px 0;border-top:1px solid #eef2f4;font-size:12px;line-height:1.7}',
      '.th-srow:first-of-type{border-top:0}',
      '.th-st{color:#3c4c55;margin-top:3px;overflow-wrap:anywhere}',
      '.th-su{font-size:10.5px;margin-top:3px;overflow-wrap:anywhere}',
      '.th-su a{color:#2b5f86}'
    ].join('');
    document.head.appendChild(s);
  }

  function importCard() {
    return '<div class="card"><div class="rn-bh">دليل العلاج بالمضادات</div>' +
      '<div class="rn-hint">مفيش دليل محمّل على الجهاز ده. حمّل ملف الدليل (JSON) — بيتحفظ على الجهاز بس ومش بيترفع على أي موقع.</div>' +
      '<button class="btn btn-primary" type="button" data-th="imp" style="width:100%;margin-top:8px">تحميل ملف الدليل</button>' +
      '<input type="file" id="thFile" class="hide" accept=".json,application/json"></div>';
  }

  function listView() {
    var arr = filtered(), all = (data && data.items) || [];
    var h = '<div class="card"><div class="rn-bh">دليل العلاج بالمضادات</div>' +
      '<div class="rn-hint">' + arN(all.length) + ' مرض · ' + arN(cats().length) + ' أقسام' + (data && data.generated ? (' · آخر تحديث <bdi dir="ltr">' + esc(data.generated) + '</bdi>') : '') + '. النصوص والمصادر زي ما جت في الدليل.</div>' +
      '<div class="fld" style="margin-top:8px"><input class="th-in" data-th-q value="' + esc(st.q) + '" placeholder="ابحث باسم المرض أو المضاد…" autocomplete="off"></div>' +
      '<div class="th-cats"><button type="button" data-th-cat="" class="' + (st.cat ? '' : 'on') + '">الكل</button>' +
      cats().map(function (c) { return '<button type="button" data-th-cat="' + esc(c.id) + '" class="' + (st.cat === c.id ? 'on' : '') + '">' + esc(c.t) + '</button>'; }).join('') + '</div></div>';
    if (!arr.length) {
      h += '<div class="card"><div class="rn-hint">مفيش نتايج للبحث ده.</div></div>';
      return h;
    }
    h += '<div class="card">';
    arr.forEach(function (x) {
      h += '<div class="th-row"><div class="th-r1"><b>' + esc(x.name) + '<span class="th-cat">' + esc(catName(x.cat)) + '</span></b>' +
        (x.line ? '<small>' + esc(x.line) + '</small>' : '') + '</div>' +
        '<button class="pl-btn" type="button" data-th-open="' + esc(x.id) + '">فتح</button></div>';
    });
    h += '</div>';
    return h;
  }

  function detailView() {
    var x = item(st.id);
    if (!x) return '<div class="card"><div class="rn-hint">المرض مش موجود.</div></div>';
    var h = '<button class="back" type="button" data-th-back style="padding:6px 0">→ رجوع</button>' +
      '<div class="card"><div class="rn-bh">' + esc(x.name) + ' <span class="th-cat">' + esc(catName(x.cat)) + '</span></div>' +
      (x.line ? '<div class="rn-hint">' + esc(x.line) + '</div>' : '') + refChips(x) + '</div>';
    SECTIONS.forEach(function (s) {
      var list = x[s.k] || [];
      if (!list.length) return;
      h += '<div class="card"><div class="rn-bh">' + esc(s.t) + '</div>' + bullets(list) + '</div>';
    });
    if (x.evidence) h += '<div class="card"><div class="th-note"><b>السند:</b> ' + esc(x.evidence) + '</div></div>';
    if (x.notes) h += '<div class="card"><div class="th-note">' + esc(x.notes) + '</div></div>';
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
    else if (st.id) h = detailView();
    else h = listView();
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
      if (e.target && e.target.hasAttribute && e.target.hasAttribute('data-th-q')) { st.q = e.target.value; var y = window.scrollY; render(); window.scrollTo(0, y); }
    });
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
        if (!n) { toast('مفيش أمراض في الملف'); return; }
        st.id = null; render();
        toast('اتحمّل الدليل: ' + n + ' مرض');
      };
      fr.readAsText(file);
    });
  }

  function open() {
    load(); bind();
    st.q = ''; st.cat = ''; st.id = null; st.msg = '';
    render();
  }

  return { open: open, setGuide: setGuide, count: function () { load(); return (data && data.items.length) || 0; } };
})();
