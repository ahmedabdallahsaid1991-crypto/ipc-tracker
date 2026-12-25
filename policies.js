/* IPC tracker — «السياسات»: نصوص السياسات جوه التطبيق، والمشرف بس هو اللي يعدّل.
   كل حفظ بيعمل نسخة جديدة (v1, v2, ...) والنسخ القديمة بتتحفظ ويمكن الرجوع لأي واحدة.
   كل حاجة على الجهاز (IPCStore). اللي مش مشرف بيقرأ بس. */
window.IPCPolicies = (function () {
  'use strict';

  var data = { items: [] };
  var state = { view: 'list', id: null, draft: null, err: '', imp: null, loading: false, seedErr: '', needAuth: '', lastId: null };
  /* ترتيب قايمة السياسات — بيتحفظ على الجهاز (data.order) وبيفضل زي ما اختاره المستخدم */
  var ORDERS = [
    { id: 'pri', t: 'حسب الضرورة' },
    { id: 'num', t: 'حسب الترقيم' },
    { id: 'name', t: 'حسب الاسم' },
    { id: 'edit', t: 'آخر تعديل' }
  ];
  var PRI_LEVELS = ['عالية', 'متوسطة', 'منخفضة'];
  function orderId() { return (data && data.order) || 'pri'; }
  function priOf(it) {
    var p = String(it.priority || '');
    if (p.indexOf('عالية') >= 0) return 0;
    if (p.indexOf('متوسطة') >= 0) return 1;
    if (p.indexOf('منخفضة') >= 0) return 2;
    return 3; /* مش محددة */
  }
  function priLbl(it) {
    var p = priOf(it);
    return p === 0 ? 'أولوية عالية' : p === 1 ? 'أولوية متوسطة' : p === 2 ? 'أولوية منخفضة' : 'أولوية مش محددة';
  }
  function priCls(it) { var p = priOf(it); return p === 0 ? 'hi' : p === 2 ? 'lo' : (p === 3 ? 'none' : 'mid'); }
  /* آخر تعديل حقيقي: أحدث نسخة. الـupdatedAt بيتحط وقت الاستيراد كمان،
     فمش بنستخدمه غير لما مفيش نسخ أصلًا — عشان الترتيب ما يبقاش كله بنفس اللحظة. */
  function lastEdit(it) {
    var best = '';
    (it.versions || []).forEach(function (v) { if (v && v.at && String(v.at) > best) best = String(v.at); });
    if (!best && it.updatedAt) best = String(it.updatedAt);
    return best;
  }
  function sortBy(list) {
    var o = orderId();
    var arr = list.slice();
    if (o === 'num') arr.sort(function (a, b) { return (a.num == null ? 9999 : a.num) - (b.num == null ? 9999 : b.num) || String(a.title || '').localeCompare(String(b.title || ''), 'ar'); });
    else if (o === 'name') arr.sort(function (a, b) { return String(a.title || '').localeCompare(String(b.title || ''), 'ar'); });
    else if (o === 'edit') arr.sort(function (a, b) { var d = lastEdit(b).localeCompare(lastEdit(a)); return d || String(a.title || '').localeCompare(String(b.title || ''), 'ar'); });
    else arr.sort(function (a, b) { return priOf(a) - priOf(b) || (a.num == null ? 9999 : a.num) - (b.num == null ? 9999 : b.num); });
    return arr;
  }
  function orderBar() {
    var o = orderId();
    var h = '<div class="card rn-block" style="padding:11px 12px"><div class="rn-bh" style="margin-bottom:7px">الترتيب</div><div class="chips">';
    h += ORDERS.map(function (x) {
      return '<button class="chip-btn' + (x.id === o ? ' on' : '') + '" type="button" data-pl="order" data-o="' + x.id + '">' + esc(x.t) + '</button>';
    }).join('');
    h += '</div>';
    var pol = data.items.filter(function (x) { return x.kind === 'policy' || x.num != null; });
    if (o === 'pri') {
      var c = [0, 0, 0, 0];
      pol.forEach(function (x) { c[priOf(x)]++; });
      h += '<div class="rn-hint" style="margin-top:8px">الترتيب الحالي: <b>حسب الضرورة</b> — ' + c[0] + ' عالية، ' + c[1] + ' متوسطة، ' + c[2] + ' منخفضة، ' + c[3] + ' مش محددة.' +
        (c[3] ? ' اللي مش محدد في آخر القايمة — افتح السياسة وحدد أولويتها من جواها.' : '') + '</div>';
    } else if (o === 'num') h += '<div class="rn-hint" style="margin-top:8px">الترتيب الحالي: <b>حسب ترقيم السياسات</b> (IC 1، IC 2، …).</div>';
    else if (o === 'name') h += '<div class="rn-hint" style="margin-top:8px">الترتيب الحالي: <b>حسب الاسم</b> أبجديًا.</div>';
    else h += '<div class="rn-hint" style="margin-top:8px">الترتيب الحالي: <b>آخر تعديل</b>، الأحدث فوق.</div>';
    h += '</div>';
    return h;
  }
  function signedIn() { try { return !!(window.IPCCloud && IPCCloud.user && IPCCloud.user()); } catch (e) { return false; } }
  function canReadTexts() { try { return !!(window.IPCCloud && IPCCloud.canReadTexts && IPCCloud.canReadTexts()); } catch (e) { return false; } }
  function facLabel() {
    try {
      var m = (window.IPCCloud && IPCCloud.member) ? IPCCloud.member() : null;
      var n = m && (m.facilityName || m.facilityId);
      return n ? (' في منشأة ' + esc(n)) : '';
    } catch (e) { return ''; }
  }

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function uid() { return 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function now() { return new Date().toISOString(); }
  function dmy(iso) {
    var p = String(iso || '').slice(0, 10).split(/[-\/]/);
    if (p.length !== 3) return '';
    function two(x) { x = String(x); return x.length === 1 ? '0' + x : x; }
    return two(p[2]) + '/' + two(p[1]) + '/' + p[0];
  }
  function admin() { try { return !!(window.IPCAdmin && IPCAdmin.isAdmin && IPCAdmin.isAdmin()); } catch (e) { return false; } }

  /* المقارنة بالدليل القومي: السجل بيسجلها بأسماء snake_case والتطبيق كان بيقرا camelCase */
  function cmpOf(it) {
    if (!it) return null;
    var c = it.compare || it.comparison || null;
    if (!c || typeof c !== 'object') return null;
    var o = { verdict: c.verdict || '', omits: c.omits || '', outdated: c.outdated || '', keep: c.keep || '' };
    if (!o.verdict && !o.omits && !o.outdated && !o.keep) return null;
    return o;
  }
  /* ملف أسماء المراجع بس (بدون أي نص سياسة): ic<num> -> {ar:[], en:[]} */
  var PREF = null, PREF_P = null;
  function loadRefs() {
    if (PREF) return Promise.resolve(PREF);
    if (PREF_P) return PREF_P;
    PREF_P = fetch('./policy-refs.json', { cache: 'default' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { PREF = (j && typeof j === 'object') ? j : {}; return PREF; })
      .catch(function () { PREF = {}; return PREF; });
    return PREF_P;
  }
  function nrefOf(it) { return (it && (it.nationalRef || it.national_ref)) || null; }
  function irefsOf(it) { var r = it && (it.intlRefs || it.intl_refs); return (r && r.length) ? r : []; }
  /* اسم المرجع بالعربي أولاً وبعده الأصل الإنجليزي بين قوسين عند أول ذكر في مدخل السياسة.
     الإنجليزي بيتجاب من نفس الترتيب بمطابقة الرابط، والسنة بتتكتب مرة واحدة جوه القوس. */
  function dualIr(arList, enList) {
    return (arList || []).map(function (u) {
      var s0 = String(u || '');
      var url0 = (s0.match(/https?:\/\/\S+/) || [''])[0];
      if (/[A-Za-z]{4,}/.test(url0 ? s0.replace(url0, '') : s0)) return s0;
      var url = url0;
      var en = '';
      (enList || []).forEach(function (e) {
        var t = String(e || '');
        if (url && t.indexOf(url) >= 0) en = t.replace(url, '').trim();
      });
      if (!en) return s0;
      en = en.replace(/\s*\((\d{4})\)\s*$/, ', $1').trim();
      var base = (url ? s0.replace(url, '') : s0).trim().replace(/\s*\((\d{4})\)\s*$/, '').trim();
      /* لو الاسم العربي جواه سنة جوه قوس زي «(منظمة الصحة العالمية 2016)» والسنة موجودة في القوس الإنجليزي، القوس العربي بيتشال */
      if (/\b(19|20)\d{2}\b/.test(en)) base = base.replace(/\s*\(\s*[^()]{0,60}?\b(19|20)\d{2}\s*\)\s*$/, '').trim();
      return base + ' (' + en + ')' + (url ? ' ' + url : '');
    });
  }
  /* العربي: بيقبل الشكل الجديد ar.comparison / ar.national_ref / ar.intl_refs،
     وبيرجع للشكل القديم (gap/old/good) وبعد كده للإنجليزي لو مفيش عربي. */
  function arOf(it) {
    var a = it && it.ar;
    if (a && typeof a === 'object') {
      if (a.comparison && typeof a.comparison === 'object') {
        var c = a.comparison, nr = a.national_ref || null;
        return {
          gap: c.omits || '', old: c.outdated || '', good: c.keep || '',
          verdict: c.verdict || '',
          nref: (nr && (nr.part || nr.pages || nr.note)) ? nr : null,
          irefs: (a.intl_refs && a.intl_refs.length) ? a.intl_refs : null,
          isAr: true
        };
      }
      if (a.gap || a.old || a.good) {
        return { gap: a.gap || '', old: a.old || '', good: a.good || '', verdict: a.verdict || '', isAr: !a.fromEn, fromEn: !!a.fromEn };
      }
    }
    var e = cmpOf(it);
    if (!e) return null;
    return { gap: e.omits, old: e.outdated, good: e.keep, verdict: e.verdict || '', fromEn: true };
  }

  /* ===== مراجعة MDROs — توصيات جوه صفحة السياسة (عرض بس، مفيش أي تعديل على نص السياسة) ===== */
  function mdroStore() {
    var d = null;
    try { d = IPCStore.getBlob ? IPCStore.getBlob('mdrorecs') : null; } catch (e) { d = null; }
    d = (d && typeof d === 'object') ? d : {};
    if (!d.byPolicy || typeof d.byPolicy !== 'object') d.byPolicy = {};
    if (!d.done || typeof d.done !== 'object') d.done = {};
    return d;
  }
  function mdroSave(s) { try { if (IPCStore.setBlob) IPCStore.setBlob('mdrorecs', s); } catch (e) {} }
  function mdroOf(it) {
    if (!it) return [];
    if (Array.isArray(it.mdroRecs) && it.mdroRecs.length) return it.mdroRecs;
    if (it.num == null) return [];
    var s = mdroStore();
    var list = s.byPolicy['IC ' + it.num] || s.byPolicy[String(it.num)] || [];
    return Array.isArray(list) ? list : [];
  }
  /* استقبال JSON التوصيات زي ما هو من غير أي إعادة صياغة.
     الشكل: {generated, policy_code:"IC 34", policy_name, note, count, items:[{code,title,clause,type,priority,reference,refs,text}]} */
  function setMdroRecs(j) {
    if (!j) return 0;
    var rows = Array.isArray(j.items) ? j.items : (Array.isArray(j.recs) ? j.recs : null);
    if (!rows || !rows.length) return 0;
    var key = j.policy_code || j.policy || j.code || '';
    if (!key) return 0;
    var s = mdroStore();
    s.byPolicy[key] = rows.map(function (r) {
      return {
        code: r.code || '', title: r.title || '', clause: r.clause || '',
        type: r.type || '', priority: r.priority || '',
        reference: r.reference || null, refs: r.refs || [],
        text: r.text || '', ref: r.ref || ''
      };
    });
    s.meta = s.meta || {};
    s.meta[key] = { generated: j.generated || '', policy_name: j.policy_name || '', note: j.note || '', n: rows.length };
    mdroSave(s);
    return rows.length;
  }
  function refLine(r) {
    var rf = r.reference || null, bits = [];
    if (rf && (rf.name || rf.type)) {
      var t = (rf.type ? esc(rf.type) + ' · ' : '') + esc(rf.name || '');
      if (rf.part) t += ' — الجزء ' + esc(rf.part);
      if (rf.pages) t += ' ص <bdi dir="ltr">' + rf.pages + '</bdi>';
      bits.push(t);
    } else if (r.ref) bits.push(esc(String(r.ref)));
    var extra = (r.refs || []).filter(function (x) { return x && x !== (rf && rf.name); });
    return { main: bits.join(' '), extra: extra };
  }
  /* استيراد ملف توصيات من الجهاز (بيتحفظ على الجهاز بس — مفيش أي حاجة بتترفع على النت) */
  function importMdroFile(file) {
    if (!file) return;
    var fr = new FileReader();
    fr.onload = function () {
      var j = null;
      try { j = JSON.parse(String(fr.result || '')); } catch (e) { j = null; }
      if (!j) { toast('الملف مش JSON صالح'); return; }
      var n = setMdroRecs(j);
      if (!n) { toast('مفيش توصيات في الملف'); return; }
      render();
      toast('اتحمّلت ' + n + ' توصية على الجهاز ده');
    };
    fr.readAsText(file);
  }
  function mdroBlock(it) {
    var recs = mdroOf(it);
    if (!recs.length) return '';
    var s = mdroStore(), done = s.done || {};
    var n = recs.filter(function (r) { return r.code && done[r.code]; }).length;
    var h = '<div class="card rn-block" style="padding:12px 13px"><div class="rn-bh">مراجعة MDROs — التوصيات <span class="pl-v">' + n + ' / ' + recs.length + '</span></div>' +
      '<div class="rn-hint">التوصيات زي ما جت من مراجعة السياسة، من غير تعديل في نص السياسة نفسها. علامة «تم» بتتحفظ على الجهاز ده.</div>';
    recs.forEach(function (r) {
      var isDone = !!(r.code && done[r.code]);
      var tp = String(r.type || '');
      var tCls = /متعارض/.test(tp) ? 'md-red' : /قديم/.test(tp) ? 'md-blue' : 'md-amber';
      var pCls = /عال/.test(String(r.priority || '')) ? 'md-red' : /منخفض/.test(String(r.priority || '')) ? 'md-grey' : 'md-amber';
      var rl = refLine(r);
      h += '<div class="md-row' + (isDone ? ' md-done' : '') + '">' +
        '<div class="md-r1"><b>' + (r.code ? '<span class="md-code">' + esc(r.code) + '</span> ' : '') + esc(r.title || r.text || '') + '</b>' +
        '<small>' + (tp ? '<span class="md-tag ' + tCls + '">' + esc(tp) + '</span>' : '') +
        (r.priority ? '<span class="md-tag ' + pCls + '">أولوية: ' + esc(r.priority) + '</span>' : '') + '</small>' +
        (rl.main || rl.extra.length ? '<div class="md-ref">' + (rl.main || '') + (rl.extra.length ? ' <span class="md-rc">' + rl.extra.map(function (x) { return '<b>' + esc(String(x)) + '</b>'; }).join('') + '</span>' : '') + '</div>' : '') +
        (r.text && r.text !== r.title ? '<details class="md-det"><summary>النص المقترح</summary><div>' + esc(r.text) + '</div></details>' : '') +
        (r.clause ? '<details class="md-det"><summary>البند الأصلي في السياسة</summary><div>' + esc(r.clause) + '</div></details>' : '') +
        '</div>' +
        '<button class="pl-btn" type="button" data-pl="mdrotog" data-code="' + esc(r.code || '') + '">' + (isDone ? '✓ تم' : 'لسه') + '</button></div>';
    });
    h += '</div>';
    return h;
  }

  function load() {
    var d = null;
    try { d = IPCStore.getBlob ? IPCStore.getBlob('policies') : null; } catch (e) { d = null; }
    data = d && Array.isArray(d.items) ? d : { items: [] };
  }
  function save() { try { if (IPCStore.setBlob) IPCStore.setBlob('policies', data); } catch (e) {} }
  /* جرد السياسات اللي جاي من ملف المقارنة: بيتقرا مرة ويندمج مع اللي على الجهاز.
     السجلات اللي على الجهاز مش بتتمسح ومش بتتكتب فوقها. */
  function loadSeed() {
    /* من غير cache-buster: المتصفح بيعمل طلب شرطي (304) فالملف الكبير مابيتنزّلش كل مرة */
    var src = window.__IPC_POL_ROWS
      ? Promise.resolve({ items: window.__IPC_POL_ROWS })
      : fetch('./policies.json', { cache: 'default' }).then(function (r) { return r.ok ? r.json() : null; });
    return src
      .then(function (j) {
        var arr = (j && Array.isArray(j.items)) ? j.items : [];
        if (!arr.length) return;
        var have = {};
        data.items.forEach(function (x) { have[x.id] = 1; });
        var added = 0;
        arr.forEach(function (x) {
          try {
          if (have[x.id]) {
            var cur = item(x.id);
            ['num', 'kind', 'master', 'dept', 'pages', 'masterPages', 'masterPage', 'files', 'read', 'textType',
             'issueNo', 'issueDate', 'reviewDate', 'nationalRef', 'intlRefs', 'compare', 'roundTab', 'priority',
             'status', 'note', 'type', 'masterSection', 'section', 'name_fihrist', 'ar',
             'comparison', 'national_ref', 'intl_refs', 'mdroRecs', 'mdroCount'].forEach(function (k) {
              if (cur[k] == null && x[k] != null) cur[k] = x[k];
            });
            /* العربي بالشكل القديم (نص إنجليزي منقول) بيتشال لو الجاي نسخة مترجمة بالشكل الجديد */
            if (x.ar && x.ar.comparison && (!cur.ar || !cur.ar.comparison)) cur.ar = x.ar;
            /* نسخة أحدث من السيرفر (اعتماد أو مراجعة): بتتضاف كنسخة جديدة بدل ما تتجاهل */
            var newer = x.text && (!hasBody(cur) || (x.updatedAt && (!cur.updatedAt || String(x.updatedAt) > String(cur.updatedAt))));
            if (newer) {
              var vv = cur.versions || [], lastB = vv.length ? (vv[vv.length - 1].body || '') : '';
              if (lastB !== x.text) {
                cur.versions = vv.concat([{ at: x.updatedAt || now(), by: x.updatedBy || 'اعتماد', body: x.text, imported: 'json' }]);
              }
              cur.updatedAt = x.updatedAt || now();
              if (x.pages) cur.pages = x.pages;
              if (x.status) cur.status = x.status;
              if (x.revisedAt) cur.revisedAt = x.revisedAt;
              if (x.files && x.files.length) cur.files = x.files;
              if (x.priority) cur.priority = x.priority;
            }
            return;
          }
          var rec = JSON.parse(JSON.stringify(x));
          rec.versions = rec.versions || [];
          rec.files = (rec.files || []).map(function (f) {
            if (f && typeof f === 'object') return f;
            var nm = String(f || '');
            var ex = (nm.match(/\.([a-z0-9]+)$/i) || [null, ''])[1].toLowerCase();
            return { name: nm, ext: ex, size: 0 };
          });
          rec.updatedAt = now();
          rec.updatedBy = '';
          if (rec.text) rec.versions = [{ at: now(), by: 'استيراد', body: rec.text, imported: 'json' }];
          delete rec.text;
          rec.seeded = true;
          data.items.push(rec);
          added++;
          } catch (e) {}
        });
        if (added) save();
      });
  }
  function item(id) { for (var i = 0; i < data.items.length; i++) if (data.items[i].id === id) return data.items[i]; return null; }

  function injectCSS() {
    if ($('polCss')) return;
    var st = document.createElement('style');
    st.id = 'polCss';
    st.textContent = [
      '.pl-row{display:flex;align-items:center;gap:9px;background:#fff;border:1px solid var(--line);border-radius:12px;padding:11px 12px;margin-bottom:7px}',
      '.pl-r1{flex:1;min-width:0}',
      '.pl-r1 b{display:block;font-size:13.5px;line-height:1.5;color:var(--ink);overflow-wrap:anywhere}',
      '.pl-r1 small{display:block;font-size:11px;color:var(--muted);margin-top:3px}',
      '.pl-btn{flex:0 0 auto;min-width:62px;min-height:48px;display:flex;align-items:center;justify-content:center;border:1px solid var(--teal);border-radius:11px;color:var(--teal-d);background:#f2f8fa;font-size:12.5px;font-weight:800;font-family:inherit}',
      '.pl-v{display:inline-block;font-size:10.5px;font-weight:800;color:#0b6b5f;background:#e6f4f1;border-radius:7px;padding:2px 7px;margin-inline-start:6px;white-space:nowrap}',
      '.pl-redline{font-size:12px;font-weight:800;color:#9b1c1c;background:#fdeceb;border:1px solid #e3a9a4;border-radius:11px;padding:11px 12px;margin-bottom:8px;line-height:1.7;min-height:48px;display:flex;align-items:center}',
      '.pl-hit{background:#fdeceb;color:#9b1c1c;border-bottom:2px solid #c0392b;padding:1px 2px;border-radius:3px}',
      '.pl-hitn{font-style:normal;font-size:9px;font-weight:800;color:#fff;background:#c0392b;border-radius:99px;padding:1px 5px;margin-inline-start:3px;vertical-align:super}',
      '.pl-body{white-space:pre-wrap;font-size:13.5px;line-height:2;color:var(--ink);background:#fff;border:1px solid var(--line);border-radius:13px;padding:13px 14px;overflow-wrap:anywhere}',
      '.ad-merge{background:#eef6f4;border:1px solid #b9d8d2;border-radius:12px;padding:10px 12px;margin:0 0 9px;font-size:12px;line-height:1.7;color:#0f4a44}',
      '.ad-merge b{font-weight:800}',
      '.ad-merge .ad-hist{margin-top:6px}',
      '.ad-merge .ad-hist summary{cursor:pointer;font-size:11px;font-weight:700;color:#0f4a44}',
      '.ad-mrow{font-size:11px;padding:5px 0;border-top:1px dashed #b9d8d2}.ad-mrow small{display:block;color:#4a6b67;font-size:10px}',
      '.pl-in{width:100%;border:1px solid var(--line);border-radius:11px;padding:11px 12px;font-size:13.5px;font-family:inherit;background:#fff;color:var(--ink)}',
      '.pl-ta{width:100%;min-height:240px;border:1px solid var(--line);border-radius:12px;padding:12px;font-size:13.5px;line-height:2;font-family:inherit;background:#fff;color:var(--ink);resize:vertical}',
      '.pl-lbl{display:block;font-size:12px;font-weight:700;color:var(--teal-d);margin:10px 2px 6px}',
      '.pl-note{font-size:11.5px;line-height:1.8;color:var(--muted);background:#f6f8f9;border-radius:11px;padding:10px 11px;margin-top:10px}',
      '.pl-warn{font-size:12px;line-height:1.8;color:#8a5a00;background:#fff7e6;border:1px solid #f0dcae;border-radius:11px;padding:10px 11px;margin-bottom:10px}',
      '.pl-ar{font-size:12.5px;line-height:1.85;color:var(--ink);background:#fff;border:1px solid var(--line);border-radius:11px;padding:10px 11px;margin-top:7px}',
      '.pl-ar b{color:var(--teal-d);font-weight:800}',
      '.pl-ar div{margin:3px 0}',
      '.md-row{display:flex;gap:9px;align-items:flex-start;background:#fff;border:1px solid var(--line);border-radius:12px;padding:10px 11px;margin-top:8px}',
      '.md-row.md-done{background:#f3faf7;border-color:#bfe0d2}',
      '.md-r1{flex:1;min-width:0}',
      '.md-r1 b{display:block;font-size:13px;line-height:1.6;color:var(--ink);overflow-wrap:anywhere}',
      '.md-code{display:inline-block;font-size:10.5px;font-weight:800;color:#0b6b5f;background:#e6f4f1;border-radius:7px;padding:2px 7px;margin-inline-end:4px}',
      '.md-r1 small{display:block;margin-top:5px}',
      '.md-tag{display:inline-block;font-size:10.5px;font-weight:800;border-radius:7px;padding:2px 7px;margin-inline-end:5px}',
      '.md-amber{background:#fdf3dc;color:#8a5a00}',
      '.md-red{background:#fdeceb;color:#9b1c1c}',
      '.md-blue{background:#e9f0f7;color:#2b5f86}',
      '.md-grey{background:#f1f3f4;color:#5b6b74}',
      '.md-ref{display:block;margin-top:4px;font-size:10.5px;color:#5a6a73;line-height:1.6}',
      '.md-det{margin-top:6px}',
      '.md-det>summary{cursor:pointer;font-size:11.5px;font-weight:800;color:#0b6b5f;min-height:40px;padding:8px 0}',
      '.md-rc b{display:inline-block;font-size:10px;font-weight:800;color:#41535e;background:#eef3f6;border-radius:6px;padding:1px 6px;margin-inline-end:4px}',
      '.md-det>div{font-size:11.5px;line-height:1.8;color:#3c4c55;background:#f7fafa;border-radius:9px;padding:8px 9px;margin-top:2px}',
      '.pl-line{font-size:11.5px;line-height:1.7;color:var(--muted);margin-top:5px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}',
      '.pl-line b{color:#8a5a00;font-weight:700}',
      '.pl-pri{display:inline-block;font-size:10px;font-weight:800;border-radius:99px;padding:2px 7px;margin-inline-start:6px;white-space:nowrap}',
      '.pl-pri.hi{background:#fdeceb;color:#a3221a}.pl-pri.mid{background:#fff3d6;color:#8a5b06}.pl-pri.lo{background:#eef3f6;color:#5b7280}.pl-pri.none{background:#f4f7f9;color:#8497a1;border:1px dashed #cfdbe2}',
      '.pl-det{margin-top:10px}.pl-det summary{font-size:12px;font-weight:800;color:var(--teal-d);padding:12px 0;cursor:pointer;min-height:48px;line-height:24px}',
      '.pl-en{font-size:11.5px;line-height:1.7;color:var(--muted);background:#f7fafb;border-radius:11px;padding:10px 11px}'
    ].join('');
    document.head.appendChild(st);
  }

  /* ===== ملفات السياسة (IndexedDB) ===== */
  function idb() {
    return new Promise(function (res, rej) {
      var r = indexedDB.open('ipc-policies', 1);
      r.onupgradeneeded = function () { if (!r.result.objectStoreNames.contains('files')) r.result.createObjectStore('files'); };
      r.onsuccess = function () { res(r.result); };
      r.onerror = function () { rej(r.error); };
    });
  }
  function putFile(key, blob) {
    return idb().then(function (db) {
      return new Promise(function (res, rej) {
        var tx = db.transaction('files', 'readwrite');
        tx.objectStore('files').put(blob, key);
        tx.oncomplete = function () { res(key); };
        tx.onerror = function () { rej(tx.error); };
      });
    });
  }
  function getFile(key) {
    return idb().then(function (db) {
      return new Promise(function (res, rej) {
        var tx = db.transaction('files', 'readonly');
        var rq = tx.objectStore('files').get(key);
        rq.onsuccess = function () { res(rq.result || null); };
        rq.onerror = function () { rej(rq.error); };
      });
    });
  }
  function inflateBytes(bytes) {
    if (typeof DecompressionStream === 'undefined') return Promise.reject(new Error('المتصفح مش بيدعم فك الضغط'));
    var ds = new DecompressionStream('deflate-raw');
    return new Response(new Blob([bytes]).stream().pipeThrough(ds)).arrayBuffer().then(function (b) { return new Uint8Array(b); });
  }
  /* نص ملف وورد من غير مكتبات: فك الـzip وقراءة word/document.xml */
  function docxText(buf) {
    try {
      var dv = new DataView(buf);
      function u16(o) { return dv.getUint16(o, true); }
      function u32(o) { return dv.getUint32(o, true); }
      var eocd = -1;
      for (var i = buf.byteLength - 22; i >= 0 && i > buf.byteLength - 66000; i--) { if (u32(i) === 0x06054b50) { eocd = i; break; } }
      if (eocd < 0) return Promise.reject(new Error('مش ملف وورد'));
      var n = u16(eocd + 10), off = u32(eocd + 16), entry = null;
      for (var k = 0; k < n; k++) {
        if (u32(off) !== 0x02014b50) break;
        var method = u16(off + 10), csize = u32(off + 20), nlen = u16(off + 28), elen = u16(off + 30), clen = u16(off + 32), lho = u32(off + 42);
        var nm = new TextDecoder('utf-8').decode(new Uint8Array(buf, off + 46, nlen));
        if (nm === 'word/document.xml') entry = { method: method, csize: csize, lho: lho };
        off += 46 + nlen + elen + clen;
      }
      if (!entry) return Promise.reject(new Error('مفيش نص جوه الملف'));
      var nl = u16(entry.lho + 26), el = u16(entry.lho + 28), start = entry.lho + 30 + nl + el;
      var bytes = new Uint8Array(buf, start, entry.csize);
      var p = entry.method === 0 ? Promise.resolve(bytes) : inflateBytes(bytes);
      return p.then(function (u) {
        var xml = new TextDecoder('utf-8').decode(u);
        var doc = new DOMParser().parseFromString(xml, 'application/xml');
        var ps = doc.getElementsByTagName('w:p'), out = [];
        for (var j = 0; j < ps.length; j++) {
          var t = ps[j].textContent || '';
          if (t.trim()) out.push(t.replace(/[ \t]+/g, ' ').trim());
        }
        return out.join('\n');
      });
    } catch (e) { return Promise.reject(e); }
  }

  function hashStr(s) {
    var h = 0;
    for (var i = 0; i < s.length; i++) { h = ((h << 5) - h + s.charCodeAt(i)) | 0; }
    return h;
  }
  function parseName(fn) {
    var name = String(fn || '');
    var ext = (name.match(/\.([a-z0-9]+)$/i) || [null, ''])[1].toLowerCase();
    var base = name.replace(/\.(pdf|docx|doc|txt)$/i, '');
    var m = base.match(/^\s*(\d{1,2})\s*[-\u2013]?\s*(.+)$/);
    return {
      num: m ? Number(m[1]) : null,
      title: (m ? m[2] : base).replace(/\s+/g, ' ').trim(),
      ext: ext, name: name
    };
  }
  function recFor(num, title) {
    var id = num ? ('ic' + (num < 10 ? '0' + num : String(num))) : ('ic-' + Math.abs(hashStr(title)).toString(36));
    var it = item(id);
    if (!it) {
      it = { id: id, num: num, title: title, versions: [], files: [], updatedAt: now(), updatedBy: '' };
      data.items.push(it);
    }
    if (num && !it.num) it.num = num;
    return it;
  }
  function hasBody(it) {
    try {
      return !!(it && Array.isArray(it.versions) && it.versions.some(function (v) { return v && v.body && String(v.body).trim(); }));
    } catch (e) { return false; }
  }
  function importFiles(files) {
    var list = Array.prototype.slice.call(files || []);
    if (!list.length) return Promise.resolve();
    state.imp = { total: list.length, done: 0, noText: [], errs: [], newRecs: 0 };
    render();
    var chain = Promise.resolve();
    list.forEach(function (f) {
      chain = chain.then(function () {
        var p = parseName(f.name);
        var existed = !!item(p.num ? ('ic' + (p.num < 10 ? '0' + p.num : String(p.num))) : ('ic-' + Math.abs(hashStr(p.title)).toString(36)));
        var it = recFor(p.num, p.title);
        if (!existed) state.imp.newRecs++;
        var key = it.id + '|' + p.ext;
        return putFile(key, f).then(function () {
          it.files = (it.files || []).filter(function (x) { return x.ext !== p.ext; });
          it.files.push({ ext: p.ext, name: p.name, size: f.size, key: key });
          if (p.ext === 'txt') return f.text().then(function (t) { return t; });
          if (p.ext === 'docx') return f.arrayBuffer().then(docxText).catch(function () { return ''; });
          return '';
        }).then(function (txt) {
          if (txt && txt.trim() && !hasBody(it)) {
            it.versions = it.versions || [];
            it.versions.push({ at: now(), by: 'استيراد', body: txt, imported: p.ext });
            it.textFrom = p.ext;
          } else if (!txt && (p.ext === 'pdf' || p.ext === 'doc')) {
            state.imp.noText.push(f.name);
          }
          it.updatedAt = now();
          state.imp.done++;
          save(); render();
        });
      }).catch(function () { state.imp.errs.push(f.name); state.imp.done++; render(); });
    });
    return chain.then(function () { save(); render(); });
  }

  function listView() {
    var isAd = admin();
    var h = '<div class="card rn-block" style="padding:13px 14px"><div class="rn-bh">سياسات مكافحة العدوى</div>' +
      '<div class="rn-hint">نصوص السياسات المعتمدة جوه التطبيق، وكل تعديل بيسيب نسخة قديمة محفوظة.</div></div>';
    if (!state.needAuth && data.items.length) h += orderBar();
    if (window.IPCAdd) {
      if (isAd) { try { h += IPCAdd.importCard(); } catch (e) {} }
      try {
        var accN = 0;
        data.items.forEach(function (x) { if (x.kind === 'policy' && IPCAdd.counts) accN += (IPCAdd.counts(x.num) || {}).accepted || 0; });
        /* الزائر مش شايف نصوص السياسات (بتيجي من السيرفر)، فالعدد يتحسب من ملف المقترحات نفسه */
        if (!accN && IPCAdd.acceptedTotal) { try { accN = IPCAdd.acceptedTotal() || 0; } catch (e) {} }
        accN = String(accN).replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[+d]; });
        h += '<button class="btn" type="button" data-pl="accepted" style="width:100%;margin-bottom:10px">المقترحات المقبولة (' + accN + ')</button>';
      } catch (e) {}
    }
    if (!isAd) h += '<div class="pl-warn">التعديل للمشرف بس. إنت بتقرأ النسخة المعتمدة الأخيرة.</div>';
    else h += '<div class="rn-two" style="margin-bottom:10px"><button class="btn btn-primary" type="button" data-pl="new">سياسة جديدة</button>' +
      '<button class="btn" type="button" data-pl="imp">استيراد ملفات</button></div>' +
      '<input type="file" id="plFiles" class="hide" multiple accept=".pdf,.docx,.doc,.txt">' +
      '<button class="btn" type="button" data-pl="seedcloud" style="width:100%;margin-bottom:10px">ارفع السياسات للسيرفر (مرة واحدة)</button>';
    if (state.imp) {
      var im = state.imp;
      h += '<div class="pl-note"><b>استيراد:</b> ' + im.done + ' من ' + im.total + ' ملف' +
        (im.newRecs ? ' · ' + im.newRecs + ' سجل جديد' : '') +
        (im.noText.length ? '<br>ملفات اتحفظت من غير نص (' + im.noText.length + '): ' + esc(im.noText.slice(0, 6).join(' · ')) + (im.noText.length > 6 ? ' …' : '') : '') +
        (im.errs.length ? '<br>ملفات فشلت: ' + esc(im.errs.join(' · ')) : '') + '</div>';
    }
    if (state.needAuth) {
      h += '<div class="pl-warn"><b>' + (state.needAuth === 'denied' ? ('الحساب ده مش مفعّل' + facLabel() + '.') : 'سجّل الدخول عشان تشوف سياسات المستشفى.') + '</b><br>' +
        'نصوص السياسات والاقتراحات بقت على سيرفر المستشفى، ومحدش يقراها غير حساب مفعّل في المنشأة.' +
        (state.needAuth === 'signin' ? '<button class="btn btn-primary" type="button" data-pl="login" style="width:100%;margin-top:9px">تسجيل الدخول</button>' : '') +
        '</div>';
    }
    if (!state.needAuth && !data.items.length) {
      if (state.loading) {
        h += '<div class="card rn-block" style="padding:14px"><div class="rn-bh">بيحمّل السياسات…</div>' +
          '<div class="rn-hint">الملف ٦٣ سجل (نص ٤٥ سياسة). أول مرة بياخد لحظة على الشبكة البطيئة.</div></div>';
      } else {
        h += '<div class="pl-warn"><b>السياسات مش اتحمّلت.</b> ' +
          (state.seedErr ? esc(state.seedErr) : 'الملف مارجعش من السيرفر.') +
          '<button class="btn" type="button" data-pl="reseed" style="width:100%;margin-top:9px">جرّب تحميلها تاني</button></div>';
      }
    }
    function priRank(it) { return priOf(it); }
    function row(it) {
      var has = hasBody(it);
      var tags = [];
      if (it.status) tags.push(it.status);
      if (it.dept) tags.push(it.dept);
      if (!has && it.kind === 'policy') tags.push('من غير نص لسه');
      var chip = it.num ? ('IC ' + it.num) : (it.kind === 'master' ? 'ماستر' : 'مرجعي');
      return '<div class="pl-row" data-row="' + esc(it.id) + '"><div class="pl-r1"><b>' + ('<span class="pl-v">' + chip + '</span> ') + esc(it.title || 'بدون عنوان') +
        (it.kind === 'policy' ? '<span class="pl-pri ' + priCls(it) + '">' + priLbl(it) + '</span>' : '') +
        (it.kind === 'policy' && window.IPCAdd ? (function () { try { return IPCAdd.badge(it.num); } catch (e) { return ''; } })() : '') + '</b>' +
        '<small>' + esc(tags.join(' · ')) + (it.kind === 'policy' && orderId() === 'edit' && lastEdit(it) ? ' · آخر تعديل ' + esc(dmy(lastEdit(it))) : '') + '</small>' +
        ((function () { var a = arOf(it); return a && a.gap ? '<div class="pl-line"><b>ناقص:</b> ' + esc(String(a.gap).slice(0, 160)) + '</div>' : ''; })()) + '</div>' +
        '<button class="pl-btn" type="button" data-pl="view" data-id="' + esc(it.id) + '">فتح</button></div>';
    }
    var withIc = sortBy(data.items.filter(function (x) { return x.kind === 'policy' || (x.num != null); }));
    var noIc = data.items.filter(function (x) { return (x.kind !== 'policy') && x.num == null && x.kind !== 'other'; }).sort(function (a, b) { return (a.masterSection || 99) - (b.masterSection || 99); });
    var other = sortBy(data.items.filter(function (x) { return x.kind === 'other'; }));
    var txtN = data.items.filter(hasBody).length;
    if (!state.needAuth) h += '<div class="pl-note">' + data.items.length + ' سجل: ' + withIc.length + ' سياسة بأرقام IC، و' + noIc.length + ' من الماستر من غير كود، و' + other.length + ' سجل مؤسسي/بروتوكول. النص موجود في ' + txtN + ' سجل.</div>';
    if (withIc.length) {
      var hi = withIc.filter(function (x) { return priOf(x) === 0; }).length;
      var ordT = '';
      ORDERS.forEach(function (x) { if (x.id === orderId()) ordT = x.t; });
      var anySec = withIc.some(function (x) { return x.section != null; });
      h += '<div class="pl-lbl">سياسات IC (' + withIc.length + ')' + (anySec ? '' : (' — مرتبة ' + esc(ordT) + (orderId() === 'pri' ? ('، ' + hi + ' أولوية عالية') : ''))) + '</div>';
      if (!anySec) {
        withIc.forEach(function (it) { h += row(it); });
      } else {
        /* تجميع الفهرست الرسمي: خمسة أقسام، والترتيب المختار بيتطبق جوه كل قسم */
        var SEC = [
          [1, 'الاحتياطات القياسية لمكافحة العدوى (IC 1–11)'],
          [2, 'السياسات الخاصة بالأقسام (IC 12–25)'],
          [3, 'السياسات الخاصة (IC 26–40)'],
          [4, 'ترصد العدوى (IC 41–44)'],
          [5, 'زائرون المستشفى (IC 45)']
        ];
        SEC.forEach(function (sd) {
          var rows = withIc.filter(function (x) { return x.section === sd[0]; });
          if (!rows.length) return;
          h += '<div class="pl-lbl" style="margin-top:12px">' + esc(sd[1]) + ' — ' + rows.length + '</div>';
          rows.forEach(function (it) { h += row(it); });
        });
        var rest = withIc.filter(function (x) { return x.section == null || x.section > 5; });
        if (rest.length) {
          h += '<div class="pl-lbl" style="margin-top:12px">من غير قسم في الفهرست — ' + rest.length + '</div>';
          rest.forEach(function (it) { h += row(it); });
        }
      }
    }
    if (noIc.length) { h += '<div class="pl-lbl">في الماستر من غير كود IC (' + noIc.length + ')</div>'; noIc.forEach(function (it) { h += row(it); }); }
    if (other.length) { h += '<div class="pl-lbl">سجلات مؤسسية وبروتوكولات (' + other.length + ')</div>'; other.forEach(function (it) { h += row(it); }); }
    h += '<div class="pl-note">النسخ بتتحفظ على الجهاز ده. لو أكتر من مشرف بيعدّلوا، كل واحد عنده نسخه؛ المزامنة بين الأجهزة مش مفعّلة بعد.</div>';
    return h;
  }

  function viewView() {
    var it = item(state.id);
    if (!it) return '<div class="card rn-block">السياسة مش موجودة.</div>';
    var v = it.versions && it.versions.length ? it.versions[it.versions.length - 1] : { body: '', at: it.updatedAt, by: it.updatedBy };
    var h = '<button class="back" type="button" data-pl="back" style="padding:6px 0">→ رجوع</button>';
    h += '<div class="card rn-block" style="padding:13px 14px"><div class="rn-bh">' + (it.num ? ('IC ' + it.num + ' · ') : '') + esc(it.title) +
      '<span class="pl-v">v' + (it.versions ? it.versions.length : 0) + '</span></div>' +
      '<div class="rn-hint">' + (it.master && it.master !== it.title ? esc(it.master) + '<br>' : '') +
      (it.dept ? esc(it.dept) + '<br>' : '') +
      'إصدار ' + esc(dmy(it.issueDate)) + ' · مراجعة ' + esc(dmy(it.reviewDate)) +
      (it.pages ? ' · ' + it.pages + ' صفحة' : '') +
      (it.read ? ' · القراءة: ' + esc(it.read) : '') + '</div>' +
      (it.status ? '<div class="pl-warn" style="margin:8px 0 0">' + esc(it.status) + (it.num === 42 ? ' — الملف اللي وصّل محتواه صفر، فمفيش نص يتحط هنا.' : '') + (it.note ? ' · ' + esc(it.note) : '') + '</div>' : '') + '</div>';
    var itAr = arOf(it), itCmp = cmpOf(it);
    if (itAr) {
      h += '<div class="card rn-block" style="padding:12px 13px"><div class="rn-bh">الخلاصة' +
        ((itAr.verdict || (itCmp && itCmp.verdict)) ? ' <span class="pl-v">' + esc(itAr.verdict || itCmp.verdict) + '</span>' : '') + '</div>' +
        '<div class="pl-ar">' +
          '<div><b>ناقص:</b> ' + esc(itAr.gap || '—') + '</div>' +
          '<div><b>قديم:</b> ' + esc(itAr.old || '—') + '</div>' +
          '<div><b>سليمة في:</b> ' + esc(itAr.good || '—') + '</div>' +
        '</div>' +
        (itAr.fromEn ? '<div class="rn-hint" style="margin-top:6px">النص ده منقول من المقارنة الإنجليزية المسجلة، لحد ما تتكتب نسخة عربية.</div>' : '') +
        '</div>';
    }

    if (it.files && it.files.length) {
      h += '<div class="card rn-block" style="padding:11px 12px"><div class="rn-bh">ملفات السياسة</div>' +
        it.files.map(function (f) {
          return '<div class="pl-row" style="margin-bottom:6px"><div class="pl-r1"><b>' + esc(f.name) + '</b><small>' + esc(String(f.ext || '').toUpperCase()) + (f.size ? ' · ' + Math.round(f.size / 1024) + ' ك' : '') + '</small></div>' +
            '<button class="pl-btn" type="button" data-pl="open" data-id="' + esc(it.id) + '" data-key="' + esc(f.key) + '">افتح</button></div>';
        }).join('') + '</div>';
    }
    var emptyMsg = it.kind === 'master' ? 'مفيش نص: السجل ده موجود في الماستر بس، ومفيش ملف مستخرج ليه.'
      : (it.kind === 'other' ? 'سجل مرجعي — مفيش نص سياسة هنا.'
      : 'النص لسه مش مستورد. الملف موجود، افتحه من فوق، أو الصق النص من «تعديل».');
    /* البنود المعتمدة بتتدمج في نص السياسة نفسها (مش في قايمة لوحدها) */
    var mInfo = null, mTxt = '';
    var vNum = (it.versions ? it.versions.length : 0);   /* رقم نسخة السياسة نفسها */
    try { if (window.IPCAdd && IPCAdd.mergeInfo) { mInfo = IPCAdd.mergeInfo(it.num, vNum || null); mTxt = IPCAdd.mergedText(it.num, vNum || null) || ''; } } catch (e) { mInfo = null; mTxt = ''; }
    var bodyFull = String(v.body || '') + mTxt;
    if (mInfo) {
      try { h += IPCAdd.mergeBanner(it.num, vNum || null); } catch (e) {}
    }
    var red = null;
    try { red = (window.IPCSugg && IPCSugg.red) ? IPCSugg.red(it.id, bodyFull) : null; } catch (e) { red = null; }
    if (red && red.total) {
      h += '<div class="pl-redline" data-sg-open="' + esc(it.id) + '">أجزاء محتاجة تعديل (' + red.total + ')' +
        (red.count ? ' — ' + red.count + ' معلّمة بالأحمر في النص تحت، دوس عليها تشوف الاقتراح' : ' — دوس تشوف الاقتراحات') + '</div>';
    }
    h += '<div class="pl-body">' + (bodyFull ? ((red && red.html) ? red.html + esc(mTxt) : esc(bodyFull)) : '<span style="color:var(--muted)">' + emptyMsg + '</span>') + '</div>';
    if (itCmp) {
      var c = itCmp, itNr = nrefOf(it), itIr = irefsOf(it);
      /* العربي لو موجود، وإلا الإنجليزي زي الأول */
      var arNr = (itAr && itAr.isAr) ? itAr.nref : null;
      var arIr = (itAr && itAr.isAr && itAr.irefs) ? itAr.irefs : null;
      var nrShow = arNr || itNr;
      h += '<div class="card rn-block" style="padding:12px 13px"><div class="rn-bh">المقارنة بالدليل القومي' +
        (c.verdict ? ' <span class="pl-v">' + esc(c.verdict) + '</span>' : '') + '</div>';
      h += '<div class="rn-hint">' + (nrShow && (nrShow.part || nrShow.pages)
            ? ('الدليل القومي: ' + esc(nrShow.part || '') + (nrShow.pages ? ' ص<bdi dir="ltr">' + esc(nrShow.pages) + '</bdi>' : '') + (nrShow.note ? ' · ' + esc(nrShow.note) : ''))
            : 'لا يوجد قسم مقابل في الدليل') + '</div>';
      /* أسماء المراجع: العربي من السجل لو موجود، وإلا من ملف المراجع، والإنجليزي جوه قوس */
      var pk = 'ic' + (it.num == null ? '' : it.num);
      var pr = (PREF && PREF[pk]) || null;
      var arList = (arIr && arIr.length) ? arIr : ((pr && pr.ar && pr.ar.length) ? pr.ar : null);
      var enList = (itIr && itIr.length) ? itIr : ((pr && pr.en) ? pr.en : []);
      var irShow = arList ? dualIr(arList, enList) : enList;
      if (irShow && irShow.length) {
        h += '<div class="rn-hint" style="margin-top:6px;overflow-wrap:anywhere"><b>المراجع الدولية:</b>' + irShow.map(function (u) {
          return '<br>· ' + esc(String(u));
        }).join('') + '</div>';
      }
      h += '<details class="pl-det"><summary>' + ((itAr && itAr.isAr) ? 'النص الإنجليزي الأصلي' : 'المقارنة الكاملة (إنجليزي)') + '</summary><div class="pl-en">';
      if (c.omits) h += '<div><b>ينقصها:</b> ' + esc(c.omits) + '</div>';
      if (c.outdated) h += '<div class="pl-note"><b>قديم / متعارض:</b> ' + esc(c.outdated) + '</div>';
      if (c.keep) h += '<div class="pl-note"><b>جيد — يفضل زي ما هو:</b> ' + esc(c.keep) + '</div>';
      if (itIr.length) {
        h += '<div style="margin-top:6px"><b>المراجع الدولية:</b>' + itIr.map(function (u) {
          return '<br>· ' + esc(String(u).slice(0, 120));
        }).join('') + '</div>';
      }
      h += '</div></details></div>';
    } else if (it.kind === 'policy') {
      h += '<div class="pl-note"><b>المقارنة بالدليل القومي:</b> لسه متعملتش.</div>';
    }
    h += mdroBlock(it);
    if (it.kind === 'policy' && !mdroOf(it).length && canReadTexts()) {
      h += '<div class="card rn-block" style="padding:12px 13px"><div class="rn-bh">مراجعة MDROs — التوصيات</div>' +
        '<div class="rn-hint">مفيش توصيات محمّلة على الجهاز ده. حمّل ملف توصيات المراجعة (JSON) — بيتحفظ على الجهاز بس ومش بيترفع على أي موقع.</div>' +
        '<button class="btn" type="button" data-pl="mdroimp" style="width:100%;margin-top:8px">تحميل ملف التوصيات</button>' +
        '<input type="file" id="mdroFile" class="hide" accept=".json,application/json"></div>';
    }
    if (it.kind === 'policy') {
      h += '<div class="card rn-block" style="padding:12px 13px"><div class="rn-bh">أولوية البرنامج</div>' +
        '<div class="rn-hint">الأولوية اللي بيحددها فريق مكافحة العدوى: إيه اللي محتاجينه الأول. هي اللي بترتب القايمة في «حسب الضرورة».' +
        (it.priSet && it.priSet.at ? (' آخر تحديث: ' + esc(dmy(it.priSet.at)) + (it.priSet.by ? ' · ' + esc(it.priSet.by) : '')) : '') + '</div>';
      if (admin()) {
        h += '<div class="fld" style="margin-top:8px"><label>الأولوية</label><select data-pl="pri" data-id="' + esc(it.id) + '">' +
          '<option value=""' + (!it.priority ? ' selected' : '') + '>مش محددة</option>' +
          PRI_LEVELS.map(function (lv) { return '<option value="' + lv + '"' + (String(it.priority || '').indexOf(lv) >= 0 ? ' selected' : '') + '>' + lv + '</option>'; }).join('') +
          '</select></div>';
      } else {
        h += '<div class="rn-hint" style="margin-top:6px"><b>' + esc(priLbl(it)) + '</b></div>';
      }
      h += '</div>';
    }
    if (window.IPCAdd) { try { h += IPCAdd.policyBlock(it.num); } catch (e) {} }
    if (window.IPCSugg && IPCSugg.policyBlock) { try { h += IPCSugg.policyBlock(it.id); } catch (e) {} }
    h += '<div class="rn-two" style="margin-top:10px">';
    if (admin()) h += '<button class="btn btn-primary" type="button" data-pl="edit" data-id="' + esc(it.id) + '">تعديل</button>';
    h += '<button class="btn" type="button" data-pl="hist" data-id="' + esc(it.id) + '">النسخ (' + (it.versions ? it.versions.length : 0) + ')</button></div>';
    return h;
  }

  function editView() {
    var it = state.id ? item(state.id) : null;
    var v = it && it.versions && it.versions.length ? it.versions[it.versions.length - 1] : { body: '' };
    var d = state.draft || { title: it ? it.title : '', body: v.body || '' };
    var h = '<button class="back" type="button" data-pl="back" style="padding:6px 0">→ رجوع</button>';
    h += '<div class="card rn-block" style="padding:13px 14px"><div class="rn-bh">' + (it ? 'تعديل سياسة' : 'سياسة جديدة') + '</div>' +
      '<div class="rn-hint">الحفظ بيعمل نسخة جديدة. النسخة القديمة مش بتتمسح.</div></div>';
    if (state.err) h += '<div class="pl-warn">' + esc(state.err) + '</div>';
    h += '<div class="card rn-block" style="padding:12px 13px">' +
      '<label class="pl-lbl" for="plT">عنوان السياسة</label>' +
      '<input id="plT" class="pl-in" value="' + esc(d.title) + '" placeholder="مثال: سياسة نظافة الأيدي" autocomplete="off">' +
      '<label class="pl-lbl" for="plB">النص</label>' +
      '<textarea id="plB" class="pl-ta" placeholder="اكتب نص السياسة هنا">' + esc(d.body) + '</textarea>' +
      '<div class="rn-two" style="margin-top:10px"><button class="btn btn-primary" type="button" data-pl="save" data-id="' + esc(it ? it.id : '') + '">حفظ نسخة</button>' +
      '<button class="btn" type="button" data-pl="back">إلغاء</button></div></div>';
    return h;
  }

  function histView() {
    var it = item(state.id);
    if (!it) return '<div class="card rn-block">السياسة مش موجودة.</div>';
    var h = '<button class="back" type="button" data-pl="view" data-id="' + esc(it.id) + '" style="padding:6px 0">→ رجوع للسياسة</button>';
    h += '<div class="card rn-block" style="padding:13px 14px"><div class="rn-bh">نسخ «' + esc(it.title) + '»</div>' +
      '<div class="rn-hint">الأحدث فوق. الرجوع لنسخة قديمة بيعمل نسخة جديدة بنصها، مش بيمسح اللي بعدها.</div></div>';
    var vs = (it.versions || []).slice().reverse();
    if (!vs.length) h += '<div class="hint">مفيش نسخ.</div>';
    vs.forEach(function (v, i) {
      var n = vs.length - i;
      h += '<div class="pl-row"><div class="pl-r1"><b>نسخة v' + n + '</b><small>' + esc(dmy(v.at)) + (v.by ? ' · ' + esc(v.by) : '') + ' · ' + (v.body ? v.body.length + ' حرف' : 'فاضية') + '</small></div>' +
        '<button class="pl-btn" type="button" data-pl="vopen" data-id="' + esc(it.id) + '" data-n="' + n + '">عرض</button></div>';
    });
    return h;
  }

  function vopenView() {
    var it = item(state.id);
    if (!it || !it.versions) return '<div class="card rn-block">النسخة مش موجودة.</div>';
    var n = Number(state.vn), v = it.versions[n - 1];
    if (!v) return '<div class="card rn-block">النسخة مش موجودة.</div>';
    var h = '<button class="back" type="button" data-pl="hist" data-id="' + esc(it.id) + '" style="padding:6px 0">→ رجوع للنسخ</button>';
    h += '<div class="card rn-block" style="padding:13px 14px"><div class="rn-bh">' + esc(it.title) + '<span class="pl-v">v' + n + '</span></div>' +
      '<div class="rn-hint">' + esc(dmy(v.at)) + (v.by ? ' · ' + esc(v.by) : '') + '</div></div>';
    h += '<div class="pl-body">' + (v.body ? esc(v.body) : '<span style="color:var(--muted)">فاضية.</span>') + '</div>';
    if (admin()) h += '<button class="btn btn-primary" type="button" data-pl="restore" data-id="' + esc(it.id) + '" data-n="' + n + '" style="width:100%;margin-top:10px">رجّع النسخة دي</button>';
    return h;
  }

  function render() {
    var root = $('polRoot');
    if (!root) return;
    var h = '';
    if (state.view === 'view') h = viewView();
    else if (state.view === 'edit') h = editView();
    else if (state.view === 'hist') h = histView();
    else if (state.view === 'vopen') h = vopenView();
    else if (state.view === 'accepted') h = (window.IPCAdd ? IPCAdd.acceptedView() : '<div class="empty">المقترحات مش متحمّلة.</div>');
    else h = listView();
    root.innerHTML = h;
  }

  function seed() {
    state.loading = !data.items.length; state.seedErr = ''; state.needAuth = '';
    render();
    if (!canReadTexts()) {
      state.loading = false;
      state.needAuth = signedIn() ? 'denied' : 'signin';
      render(); return;
    }
    window.__IPC_POL_ROWS = null;
    window.IPCCloud.loadPolicies().then(function (rows) {
      if (!rows || !rows.length) throw new Error('السيرفر مفيهوش سياسات لسه');
      window.__IPC_POL_ROWS = rows;
      return loadSeed();
    }).then(function () {
      window.__IPC_POL_ROWS = null;
      state.loading = false;
      if (!data.items.length) state.seedErr = 'السيرفر رجّع صفر سياسة.';
      render();
    }).catch(function (e) {
      window.__IPC_POL_ROWS = null;
      state.loading = false;
      state.seedErr = (e && e.message) || 'مش قادر أقرا السياسات من السيرفر.';
      render();
    });
  }

  function seedToCloud() {
    if (!admin()) { state.err = 'الرفع للمشرف بس.'; render(); return; }
    if (!signedIn()) { state.needAuth = 'signin'; render(); return; }
    state.seedErr = '';
    state.imp = { done: 0, total: 1, noText: [], errs: [] };
    render();
    loadSeed().then(function () {
      var rows = data.items.map(function (x) {
        var o = JSON.parse(JSON.stringify(x));
        if (!o.text && o.versions && o.versions.length) {
          for (var i = o.versions.length - 1; i >= 0; i--) { if (o.versions[i] && o.versions[i].body) { o.text = o.versions[i].body; break; } }
        }
        delete o.versions; delete o.drafts;
        return o;
      }).filter(function (o) { return o.id; });
      return window.IPCCloud.seedPolicies(rows, function (n, t) {
        state.imp = { done: n, total: t, noText: [], errs: [] }; render();
      });
    }).then(function (n) {
      state.imp = { done: n, total: n, noText: [], errs: [] };
      render(); toast('اترفعت ' + n + ' سياسة للسيرفر');
    }).catch(function (e) {
      state.seedErr = 'الرفع فشل: ' + ((e && e.message) || 'مش مسموح');
      render();
    });
  }

  function doSave(id) {
    if (!admin()) { state.err = 'التعديل للمشرف بس.'; render(); return; }
    var t = (($('plT') || {}).value || '').trim();
    var b = (($('plB') || {}).value || '').replace(/\s+$/, '');
    if (!t) { state.err = 'العنوان مطلوب.'; state.draft = { title: t, body: b }; render(); return; }
    if (!b) { state.err = 'نص السياسة مطلوب.'; state.draft = { title: t, body: b }; render(); return; }
    var by = '';
    try { by = (IPCAdmin && IPCAdmin.profile && (IPCAdmin.profile() || {}).name) || ''; } catch (e) { by = ''; }
    var it = id ? item(id) : null;
    if (!it) { it = { id: uid(), title: t, versions: [], updatedAt: now(), updatedBy: by }; data.items.push(it); }
    it.title = t;
    it.versions = it.versions || [];
    it.versions.push({ at: now(), by: by, body: b });
    it.updatedAt = now(); it.updatedBy = by;
    save();
    state.err = ''; state.draft = null; state.view = 'view'; state.id = it.id;
    render(); window.scrollTo(0, 0);
  }

  function bind() {
    var root = $('polRoot');
    if (!root || root._pl) return;
    root._pl = true;
    root.addEventListener('change', function (e) {
      if (e.target && e.target.id === 'plFiles') { importFiles(e.target.files); return; }
      if (e.target && e.target.id === 'mdroFile') { importMdroFile(e.target.files && e.target.files[0]); return; }
      var sel = (e.target && e.target.closest) ? e.target.closest('[data-pl="pri"]') : null;
      if (sel) {
        if (!admin()) { state.err = 'تحديد الأولوية للمشرف بس.'; render(); return; }
        var it = item(sel.getAttribute('data-id'));
        if (!it) return;
        var val = String(sel.value || '');
        var by = '';
        try { by = (window.IPCAdmin && IPCAdmin.profile && (IPCAdmin.profile() || {}).name) || ''; } catch (e2) { by = ''; }
        if (val) { it.priority = val; } else { delete it.priority; }
        it.priSet = { at: now(), by: by };
        it.updatedAt = now(); it.updatedBy = by;
        save(); render();
        toast(val ? ('الأولوية: ' + val) : 'الأولوية اتشالت');
        return;
      }
    });
    root.addEventListener('click', function (e) {
      var t = e.target.closest('[data-pl]');
      if (!t) return;
      var a = t.getAttribute('data-pl'), id = t.getAttribute('data-id') || '';
      if (a === 'order') {
        var o = t.getAttribute('data-o');
        if (o && o !== orderId()) {
          data.order = o; save();
          var keep = state.lastId;
          render();
          /* السياسة اللي كانت مفتوحة تفضل في مكانها في القايمة، مش نرجع لأول القايمة */
          if (keep) {
            var row = document.querySelector('#polRoot [data-row="' + keep + '"]');
            if (row && row.scrollIntoView) row.scrollIntoView({ block: 'center' });
          }
        }
        return;
      }
      if (a === 'accepted') { state.view = 'accepted'; if (window.IPCAdd) { try { IPCAdd.ensure(); } catch (e) {} } render(); window.scrollTo(0, 0); return; }
      if (a === 'reseed') { seed(); return; }
      if (a === 'seedcloud') { seedToCloud(); return; }
      if (a === 'login') { var g = document.getElementById('authGate'); if (g) g.style.display = 'flex'; return; }
      if (a === 'new') { state.view = 'edit'; state.id = null; state.draft = null; state.err = ''; render(); window.scrollTo(0, 0); return; }
      if (a === 'view') { state.view = 'view'; state.id = id; state.lastId = id; render(); window.scrollTo(0, 0); return; }
      if (a === 'edit') { state.view = 'edit'; state.id = id; state.draft = null; state.err = ''; render(); window.scrollTo(0, 0); return; }
      if (a === 'hist') { state.view = 'hist'; state.id = id; render(); window.scrollTo(0, 0); return; }
      if (a === 'vopen') { state.view = 'vopen'; state.id = id; state.vn = Number(t.getAttribute('data-n')); render(); window.scrollTo(0, 0); return; }
      if (a === 'back') { state.view = 'list'; state.id = null; state.draft = null; state.err = ''; render(); window.scrollTo(0, 0); return; }
      if (a === 'save') { doSave(id); return; }
      if (a === 'imp') { var inp = $('plFiles'); if (inp) inp.click(); return; }
      if (a === 'open') {
        var k = t.getAttribute('data-key');
        getFile(k).then(function (blob) {
          if (!blob) { state.err = 'الملف مش موجود على الجهاز ده.'; render(); return; }
          window.open(URL.createObjectURL(blob), '_blank');
        }).catch(function () { state.err = 'مش قادر أفتح الملف.'; render(); });
        return;
      }
      if (a === 'mdroimp') { var mi = $('mdroFile'); if (mi) mi.click(); return; }
      if (a === 'mdrotog') {
        var mc = t.getAttribute('data-code') || '';
        if (!mc) return;
        var ms = mdroStore();
        if (ms.done[mc]) delete ms.done[mc]; else ms.done[mc] = { at: now() };
        mdroSave(ms); render();
        return;
      }
      if (a === 'restore') {
        if (!admin()) return;
        var it = item(id); var n = Number(t.getAttribute('data-n'));
        if (!it || !it.versions || !it.versions[n - 1]) return;
        var src = it.versions[n - 1];
        var by = '';
        try { by = (IPCAdmin && IPCAdmin.profile && (IPCAdmin.profile() || {}).name) || ''; } catch (e2) { by = ''; }
        it.versions.push({ at: now(), by: by, body: src.body, restoredFrom: n });
        it.updatedAt = now(); it.updatedBy = by;
        save(); state.view = 'view'; render(); window.scrollTo(0, 0);
      }
    });
  }

  return { open: function () {
    if (window.IPCAdd) { try { IPCAdd.ensure(); } catch (e) {} }
      injectCSS(); load(); bind();
      state.view = 'list'; state.id = null; state.draft = null; state.err = ''; state.imp = null;
      state.seedErr = '';
      state.loading = !data.items.length;
      render();
      loadRefs().then(function () { if (state.view === 'view') render(); });
      seed();
    },
    refresh: function () { render(); },
    openPolicy: function (id) { state.view = 'view'; state.id = id; render(); window.scrollTo(0, 0); },
    editWith: function (id, body) { var it = item(id); state.view = 'edit'; state.id = id; state.draft = { title: it ? it.title : '', body: body || '' }; state.err = ''; render(); window.scrollTo(0, 0); },
    importFiles: importFiles, count: function () { return data.items.length; },
    setMdroRecs: setMdroRecs, mdroOf: mdroOf };
})();
