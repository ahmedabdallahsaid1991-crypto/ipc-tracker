/* IPC tracker — «نسب الحزم الوقائية»: تحويل تقييم المريض لنسبة شهرية ببسط ومقام.
   المصدر: «كيفية حساب معدلات الالتزام بالحزم الوقائية» + «استمارات حساب معدلات الالتزام» (8 استمارات)
   + سياسة I.C 46 لبنود الحزم. القاعدة المطبوعة: (ب ÷ أ) × 100، حيث أ = عدد الملاحظة (المقام)
   وب = عدد الملتزم (البسط) — الورق بيطبع «أ/ب» مقلوب، والشرح على الشاشة دايمًا «البسط ÷ المقام».
   عدد العناصر لكل حزمة إعداد واحد في مكان واحد (CFG) وبيلف على كل الاستمارات. */
window.IPCPack = (function () {
  'use strict';

  var CFG0 = {
    cvcIns: { n: 5, t: 'قساطر وريدية مركزية — التركيب', app: 'cvc-insert', src: 'استمارة 3 المطبوعة: 5 عناصر' },
    cvcCare: { n: 6, t: 'قساطر وريدية مركزية — العناية', app: 'cvc-care', src: 'استمارة 4 المطبوعة: 6 عناصر' },
    uriIns: { n: 7, t: 'قساطر بولية — التركيب', app: 'urine-insert', src: 'استمارة 5 المطبوعة: 7 عناصر' },
    uriCare: { n: 6, t: 'قساطر بولية — العناية', app: 'urine-care', src: 'استمارة 6 المطبوعة: 6 عناصر' },
    vent: { n: 6, t: 'توصيل جهاز التنفس الصناعي', app: 'vent', src: 'استمارة 7 المطبوعة: 6 عناصر' },
    surg: { n: 6, t: 'عمليات جراحية', app: 'surg-site', src: 'استمارة 8 المطبوعة: 6 عناصر' }
  };

  var FORMS = [
    { id: 'f3', t: '3 — مركزي: تركيب', key: 'cvcIns', kind: 'elem' },
    { id: 'f4', t: '4 — مركزي: عناية', key: 'cvcCare', kind: 'elem' },
    { id: 'f5', t: '5 — بولي: تركيب', key: 'uriIns', kind: 'elem' },
    { id: 'f6', t: '6 — بولي: عناية', key: 'uriCare', kind: 'elem' },
    { id: 'f7', t: '7 — تنفس صناعي', key: 'vent', kind: 'elem' },
    { id: 'f8', t: '8 — عمليات جراحية', key: 'surg', kind: 'elem' },
    { id: 'f1', t: '1 — ملخص (مركزي + تنفس)', kind: 'sum', keys: ['cvcIns', 'cvcCare', 'vent'] },
    { id: 'f2', t: '2 — ملخص (بولي + عمليات)', kind: 'sum', keys: ['uriIns', 'uriCare', 'surg'] }
  ];

  var data = { cfg: null, rows: {} };
  var state = { form: 'f3', editCfg: false };

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function num(v) { var x = Number(v); return isFinite(x) ? x : 0; }
  function pct(b, a) { return a > 0 ? Math.round(num(b) * 1000 / num(a)) / 10 : null; }
  function fmt(p) { return p == null ? '—' : p + '%'; }
  function uid() { return 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); }

  function load() {
    var d = null;
    try { d = IPCStore.getBlob ? IPCStore.getBlob('packrates') : null; } catch (e) { d = null; }
    data = (d && typeof d === 'object') ? d : {};
    var cfg = {};
    Object.keys(CFG0).forEach(function (k) {
      cfg[k] = Object.assign({}, CFG0[k], (data.cfg && data.cfg[k]) || {});
    });
    data.cfg = cfg;
    data.rows = data.rows || {};
  }
  function save() { try { if (IPCStore.setBlob) IPCStore.setBlob('packrates', data); } catch (e) {} }
  function rowsOf(fid) { if (!data.rows[fid]) data.rows[fid] = []; return data.rows[fid]; }
  function n(key) { return Math.max(1, Math.min(20, Number(data.cfg[key].n) || 1)); }

  function elNames(key) {
    var out = [];
    var app = data.cfg[key].app;
    try {
      var B = window.BD_BUNDLES || null;
      if (B && app) { for (var i = 0; i < B.length; i++) if (B[i].id === app) out = (B[i].items || []).slice(); }
    } catch (e) { out = []; }
    var k = n(key), res = [];
    /* الأسماء بتظهر بس لو عددها مطابق لعدد أعمدة الاستمارة. لو مش مطابق، العمود بيفضل «بند رقم N — الاسم من الورق»
       بدل ما نعرض اسم في عمود مش بتاعه. */
    var named = (out.length === k) ? out : [];
    for (var j = 0; j < k; j++) res.push({ n: j + 1, t: named[j] || '' });
    return { items: res, appCount: out.length, named: named.length === k };
  }

  function injectCSS() {
    if ($('pkCss')) return;
    var st = document.createElement('style');
    st.id = 'pkCss';
    st.textContent = [
      '.pk-row{background:#fff;border:1px solid var(--line);border-radius:12px;padding:10px 11px;margin-bottom:8px}',
      '.pk-r1{display:flex;align-items:flex-end;gap:8px;margin-bottom:7px}',
      '.pk-dept{flex:1;border:1px solid var(--line);border-radius:10px;padding:9px 10px;font-size:13px;font-family:inherit;background:#fff;color:var(--ink);min-height:44px}',
      '.pk-num{width:74px;border:1px solid var(--line);border-radius:10px;padding:9px 6px;font-size:13.5px;font-family:inherit;text-align:center;background:#fff;color:var(--ink);min-height:44px}',
      '.pk-lab{font-size:11px;color:var(--muted);display:block;text-align:center;margin-bottom:3px}',
      '.pk-el{display:grid;grid-template-columns:1fr 58px 46px 58px 46px;gap:5px;align-items:center;border-top:1px dashed #e6ebee;padding:6px 0}',
      '.pk-elh{border-top:0;padding:2px 0 5px}',
      '.pk-elh .pk-h{font-size:9px;color:var(--muted);text-align:center;font-weight:700;line-height:1.25}',
      '.pk-el span{font-size:11.5px;line-height:1.5;color:var(--ink)}',
      '.pk-el b{font-size:12px;color:var(--teal-d);text-align:center}',
      '.pk-tot{display:grid;grid-template-columns:1fr 58px 46px 58px 46px;gap:5px;align-items:center;border-top:2px solid #dfe7ea;margin-top:6px;padding-top:7px;font-weight:800;font-size:12.5px}',
      '.pk-tot span{font-size:10.5px;line-height:1.35}',
      '.pk-hint{font-size:11.5px;line-height:1.8;color:var(--muted);background:#f6f8f9;border-radius:11px;padding:10px 11px;margin-bottom:10px}',
      '.pk-sum{display:grid;grid-template-columns:1fr 42px 50px 50px 56px;gap:5px;align-items:center;font-size:12px;padding:8px 0;border-top:1px solid #eef2f4}',
      '.pk-sumh{font-size:9px;color:var(--muted);font-weight:700;text-align:center;line-height:1.25}',
      '.pk-sum b{text-align:center;color:var(--teal-d)}',
      '.pk-cfg{display:grid;grid-template-columns:1fr 76px;gap:8px;align-items:center;padding:7px 0;border-top:1px solid #eef2f4}'
    ].join('');
    document.head.appendChild(st);
  }

  function header() {
    return '<div class="card rn-block" style="padding:13px 14px"><div class="rn-bh">نسب الالتزام بالحزم الوقائية</div>' +
      '<div class="rn-hint">كل نسبة = البسط (عدد الملتزم) ÷ المقام (عدد الملاحظة) × 100. الورق بيطبع «أ/ب» مقلوب، والعمود «أ» هو المقام و«ب» هو البسط. عدد العناصر لكل حزمة إعداد واحد في مكان واحد.</div>' +
      '<div class="rn-hint" style="background:#fff9ec;color:#7a4d05;margin-top:8px">' +
        '<b>المعادلتين اللي فوق:</b> (١) لكل عنصر = عدد الملتزم بالعنصر ÷ عدد الملاحظة × ١٠٠. (٢) الحزمة كاملة = عدد الملتزم بكل العناصر مع بعض ÷ عدد الملاحظة × ١٠٠.<br>' +
        '<b>ومعادلتين ٩٠٪ من الملف (البند ٣ و٤):</b> (٣) لكل عنصر = عدد القساطر اللي التزمت بالعنصر بمعدل ٩٠٪ أو أكثر ÷ عدد القساطر اللي تم متابعتها × ١٠٠. (٤) الحزمة كاملة = عدد القساطر اللي التزمت بكل العناصر بمعدل ٩٠٪ أو أكثر ÷ عدد القساطر اللي تم متابعتها × ١٠٠.' +
      '</div></div>';
  }

  function cfgCard() {
    var h = '<div class="card rn-block" style="padding:12px 13px"><div class="rn-sec" style="margin-bottom:6px">إعداد عدد العناصر لكل حزمة</div>' +
      '<div class="rn-hint" style="margin-bottom:6px">ده المكان الوحيد اللي بيحدد عدد أعمدة العناصر في كل الاستمارات. غيّره هنا وبس، وكل حاجة تتظبط معاه.</div>';
    Object.keys(CFG0).forEach(function (k) {
      h += '<div class="pk-cfg"><div><b style="font-size:12.5px">' + esc(data.cfg[k].t) + '</b><div class="rn-hint" style="margin:2px 0 0">' + esc(data.cfg[k].src) + '</div></div>' +
        '<input class="pk-num" type="number" min="1" max="20" inputmode="numeric" data-pk-n="' + k + '" value="' + n(k) + '"></div>';
    });
    h += '</div>';
    return h;
  }

  function elemForm(f) {
    var key = f.key, k = n(key), names = elNames(key);
    var h = '';
    if (key === 'surg') h += '<div class="pk-hint">حزمة العمليات الجراحية: الورق فيه 6 أعمدة بدون أسماء، وسياسة المستشفى I.C 46 مالهاش قسم للعمليات. الشاشة شغالة بالأعمدة المرقّمة، ولما ورق أحمد يجي نكتب أسماء البنود مكان الأرقام.</div>';
    h += '<div class="pk-hint">' + esc(data.cfg[key].t) + ' — ' + k + ' عنصرًا. «أ» = عدد الملاحظة (المقام) لكل صف، و«ب» = عدد الملتزم بكل عنصر، و«ب٩٠» = عدد اللي التزم بمعدل ٩٠٪ أو أكثر. «الحزمة كاملة» = عدد الملتزم بجميع العناصر مع بعض.</div>';
    var rows = rowsOf(f.id);
    if (!rows.length) { rows.push({ id: uid(), dept: '', a: '', b: [], b90: [], all: '', all90: '' }); save(); }
    rows.forEach(function (r, ri) {
      h += '<div class="pk-row"><div class="pk-r1">' +
        '<div style="flex:1"><span class="pk-lab">القسم / الوحدة</span><input class="pk-dept" data-pk-dept="' + ri + '" value="' + esc(r.dept || '') + '" placeholder="مثال: العناية" autocomplete="off"></div>' +
        '<div><span class="pk-lab">أ · الملاحظة</span><input class="pk-num" data-pk-a="' + ri + '" inputmode="numeric" value="' + esc(r.a == null ? '' : r.a) + '"></div></div>';
      h += '<div class="pk-el pk-elh"><span></span><span class="pk-h">ملتزم</span><span class="pk-h">%</span><span class="pk-h">ملتزم ٩٠٪+</span><span class="pk-h">%</span></div>';
      for (var j = 0; j < k; j++) {
        var bv = (r.b && r.b[j] != null) ? r.b[j] : '';
        var b90v = (r.b90 && r.b90[j] != null) ? r.b90[j] : '';
        h += '<div class="pk-el"><span><b style="color:var(--teal-d)">' + (j + 1) + '.</b> ' + (names.items[j].t ? esc(names.items[j].t) : '<span style="color:var(--muted)">بند رقم ' + (j + 1) + ' — الاسم من الورق</span>') + '</span>' +
          '<input class="pk-num" data-pk-b="' + ri + ':' + j + '" inputmode="numeric" value="' + esc(bv) + '">' +
          '<b class="pk-v">' + fmt(pct(bv, r.a)) + '</b>' +
          '<input class="pk-num" data-pk-b90="' + ri + ':' + j + '" inputmode="numeric" value="' + esc(b90v) + '">' +
          '<b class="pk-v pk-b90">' + fmt(pct(b90v, r.a)) + '</b></div>';
      }
      h += '<div class="pk-tot"><span>الحزمة كاملة (كل العناصر مع بعض)</span>' +
        '<input class="pk-num" data-pk-all="' + ri + '" inputmode="numeric" value="' + esc(r.all == null ? '' : r.all) + '"><b class="pk-v pk-vt">' + fmt(pct(r.all, r.a)) + '</b>' +
        '<input class="pk-num" data-pk-all90="' + ri + '" inputmode="numeric" value="' + esc(r.all90 == null ? '' : r.all90) + '"><b class="pk-v pk-b90 pk-vt">' + fmt(pct(r.all90, r.a)) + '</b></div>';
      h += '<button class="btn" type="button" data-pk-del="' + ri + '" style="width:100%;margin-top:8px;border-color:#e3a9a4;color:var(--red);background:#fdeceb">حذف الصف</button></div>';
    });
    h += '<div class="rn-two" style="margin-top:4px"><button class="btn" type="button" data-pk-add="1">+ صف قسم</button>' +
      '<button class="btn" type="button" data-pk-cfg="1">' + (state.editCfg ? 'إخفاء الإعداد' : 'الإعداد') + '</button></div>';
    if (state.editCfg) h += cfgCard();
    var ta = 0, tall = 0, tall90 = 0;
    rows.forEach(function (r) { ta += num(r.a); tall += num(r.all); tall90 += num(r.all90); });
    h += '<div class="card rn-block" style="padding:12px 13px;margin-top:10px"><div class="rn-sec" style="margin-bottom:6px">إجمالي الاستمارة</div>' +
      '<div class="rn-hint pk-total-hint">المقام (مجموع الملاحظة) = ' + ta + ' · البسط (مجموع الملتزم بكل العناصر) = ' + tall + ' · النسبة = <b>' + fmt(pct(tall, ta)) + '</b>' +
      '<br>معادلة ٩٠٪: ' + tall90 + ' ÷ ' + ta + ' = <b>' + fmt(pct(tall90, ta)) + '</b></div></div>';
    return h;
  }

  function sumForm(f) {
    var h = '<div class="pk-hint">الملخص بيتجمع أوتوماتيك من استمارات العناصر، مش بيتكتب بإيد. كل عمود: المقام (الملاحظة) · البسط (الملتزم) · النسبة.</div>';
    var grand = { a: 0, b: 0, b90: 0 };
    f.keys.forEach(function (key) {
      var fid = null;
      FORMS.forEach(function (x) { if (x.kind === 'elem' && x.key === key) fid = x.id; });
      var rows = rowsOf(fid);
      var a = 0, b = 0, b90 = 0;
      rows.forEach(function (r) { a += num(r.a); b += num(r.all); b90 += num(r.all90); });
      grand.a += a; grand.b += b; grand.b90 += b90;
      h += '<div class="card rn-block" style="padding:12px 13px;margin-bottom:8px"><div class="rn-sec" style="margin-bottom:4px">' + esc(data.cfg[key].t) + '</div>' +
        '<div class="pk-sum"><span class="pk-sumh">المجموع</span><span class="pk-sumh">مقام</span><span class="pk-sumh">ملتزم</span><span class="pk-sumh">%</span><span class="pk-sumh">٩٠٪+</span></div>' +
        '<div class="pk-sum"><span>الحزمة كاملة</span><b>' + a + '</b><b>' + b + '</b><b>' + fmt(pct(b, a)) + '</b><b>' + fmt(pct(b90, a)) + '</b></div>' +
        '<div class="rn-hint" style="margin-top:4px">البسط ÷ المقام = ' + b + ' ÷ ' + a + ' = ' + fmt(pct(b, a)) + ' · معادلة ٩٠٪: ' + b90 + ' ÷ ' + a + ' = ' + fmt(pct(b90, a)) + '</div></div>';
    });
    h += '<div class="card rn-block" style="padding:12px 13px"><div class="rn-sec" style="margin-bottom:4px">الإجمالي</div>' +
      '<div class="rn-hint">' + grand.b + ' ÷ ' + grand.a + ' = <b>' + fmt(pct(grand.b, grand.a)) + '</b><br>معادلة ٩٠٪: ' + grand.b90 + ' ÷ ' + grand.a + ' = <b>' + fmt(pct(grand.b90, grand.a)) + '</b></div></div>';
    return h;
  }

  function render() {
    var root = $('pkRoot');
    if (!root) return;
    var f = null;
    FORMS.forEach(function (x) { if (x.id === state.form) f = x; });
    if (!f) f = FORMS[0];
    var h = header();
    h += '<div class="chips" style="margin-bottom:8px">' + FORMS.map(function (x) {
      return '<button class="chip-btn' + (x.id === f.id ? ' on' : '') + '" type="button" data-pk-form="' + x.id + '">' + esc(x.t) + '</button>';
    }).join('') + '</div>';
    h += (f.kind === 'sum') ? sumForm(f) : elemForm(f);
    root.innerHTML = h;
  }

  /* تحديث النسب الظاهرة فورًا وإنت بتكتب (من غير إعادة رسم كامل عشان المؤشر ما يتنقلش) */
  function refreshRow(ri) {
    var rows = rowsOf(state.form), r = rows[ri];
    if (!r) return;
    var wrap = document.querySelectorAll('#pkRoot .pk-row')[ri];
    if (!wrap) return;
    var els = wrap.querySelectorAll('.pk-el:not(.pk-elh)');
    for (var j = 0; j < els.length; j++) {
      var bEl = els[j].querySelector('b.pk-v:not(.pk-b90)');
      if (bEl) bEl.textContent = fmt(pct((r.b || [])[j], r.a));
      var b90El = els[j].querySelector('b.pk-b90');
      if (b90El) b90El.textContent = fmt(pct((r.b90 || [])[j], r.a));
    }
    var tEl = wrap.querySelector('.pk-tot b.pk-vt:not(.pk-b90)');
    if (tEl) tEl.textContent = fmt(pct(r.all, r.a));
    var t90El = wrap.querySelector('.pk-tot b.pk-b90');
    if (t90El) t90El.textContent = fmt(pct(r.all90, r.a));
    refreshTotal();
  }

  function refreshTotal() {
    var rows = rowsOf(state.form), ta = 0, tall = 0, tall90 = 0;
    rows.forEach(function (r) { ta += num(r.a); tall += num(r.all); tall90 += num(r.all90); });
    var hint = document.querySelector('#pkRoot .pk-total-hint');
    if (hint) hint.innerHTML = 'المقام (مجموع الملاحظة) = ' + ta + ' · البسط (مجموع الملتزم بكل العناصر) = ' + tall + ' · النسبة = <b>' + fmt(pct(tall, ta)) + '</b>' +
      '<br>معادلة ٩٠٪: ' + tall90 + ' ÷ ' + ta + ' = <b>' + fmt(pct(tall90, ta)) + '</b>';
  }

  function bind() {
    var root = $('pkRoot');
    if (!root || root._pk) return;
    root._pk = true;
    root.addEventListener('click', function (e) {
      var t = e.target.closest('[data-pk-form],[data-pk-add],[data-pk-del],[data-pk-cfg]');
      if (!t) return;
      if (t.hasAttribute('data-pk-form')) { state.form = t.getAttribute('data-pk-form'); state.editCfg = false; render(); window.scrollTo(0, 0); return; }
      if (t.hasAttribute('data-pk-add')) { rowsOf(state.form).push({ id: uid(), dept: '', a: '', b: [], b90: [], all: '', all90: '' }); save(); render(); return; }
      if (t.hasAttribute('data-pk-del')) { var ri = Number(t.getAttribute('data-pk-del')); rowsOf(state.form).splice(ri, 1); save(); render(); return; }
      if (t.hasAttribute('data-pk-cfg')) { state.editCfg = !state.editCfg; render(); return; }
    });
    root.addEventListener('input', function (e) {
      var el = e.target;
      if (!el || !el.getAttribute) return;
      var rows = rowsOf(state.form);
      if (el.hasAttribute('data-pk-n')) { data.cfg[el.getAttribute('data-pk-n')].n = Number(el.value) || 1; save(); render(); return; }
      if (el.hasAttribute('data-pk-dept')) { rows[Number(el.getAttribute('data-pk-dept'))].dept = el.value; save(); return; }
      if (el.hasAttribute('data-pk-a')) { var ia = Number(el.getAttribute('data-pk-a')); rows[ia].a = el.value; save(); refreshRow(ia); return; }
      if (el.hasAttribute('data-pk-all')) { var it2 = Number(el.getAttribute('data-pk-all')); rows[it2].all = el.value; save(); refreshRow(it2); return; }
      if (el.hasAttribute('data-pk-all90')) { var it3 = Number(el.getAttribute('data-pk-all90')); rows[it3].all90 = el.value; save(); refreshRow(it3); return; }
      if (el.hasAttribute('data-pk-b90')) {
        var q = el.getAttribute('data-pk-b90').split(':'), ri90 = Number(q[0]), j90 = Number(q[1]), r90 = rows[ri90];
        r90.b90 = r90.b90 || []; r90.b90[j90] = el.value; save(); refreshRow(ri90); return;
      }
      if (el.hasAttribute('data-pk-b')) {
        var p = el.getAttribute('data-pk-b').split(':'), ri = Number(p[0]), j = Number(p[1]), r = rows[ri];
        r.b = r.b || []; r.b[j] = el.value; save(); refreshRow(ri); return;
      }
    });
  }

  return { open: function () { injectCSS(); load(); bind(); render(); } };
})();
