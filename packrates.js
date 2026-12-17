/* IPC tracker — «نسب الحزم الوقائية» طبقاً لورقة «حساب معدلات الالتزام بالحزم الوقائية» (6 أقسام).
   المصدر هو الورقة نفسها، مش اجتهاد:
   (أولاً) تركيب القساطر المركزية و(ثالثاً) تركيب البولية و(سادساً) العمليات = معدل بالقساطر/العمليات:
       لكل عنصر: عدد الملتزم بالعنصر ÷ عدد الملاحظة × 100
       الحزمة كاملة: عدد الملتزم بجميع العناصر ÷ عدد الملاحظة × 100
   (ثانياً) العناية بالمركزية و(رابعاً) العناية بالبولية و(خامساً) التنفس الصناعي = معدلين:
       بالأيام: أيام الالتزام بالعنصر ÷ أيام الملاحظة والمتابعة × 100 · والحزمة كاملة بنفس المقام
       بالقساطر/المرات 90%+: عدد اللي التزامهم بالعنصر 90% أو أكثر ÷ عدد المتابَع × 100 · والحزمة كاملة بنفس المقام
   عدد العناصر لكل حزمة = عدد أعمدة الاستمارة المطبوعة (5/6/7/6/6/6) وهو إعداد واحد في مكان واحد. */
window.IPCPack = (function () {
  'use strict';

  var CFG0 = {
    cvcIns: { n: 5, mode: 'dev', t: 'قساطر وريدية مركزية — التركيب', app: 'cvc-insert', src: 'استمارة المسح الميداني (إكسل): ٥ بنود' },
    cvcCare: { n: 5, mode: 'care', t: 'قساطر وريدية مركزية — العناية', app: 'cvc-care', src: 'استمارة المسح الميداني (إكسل): ٥ بنود' },
    uriIns: { n: 5, mode: 'dev', t: 'قساطر بولية — التركيب', app: 'urine-insert', src: 'استمارة المسح الميداني (إكسل): ٥ بنود' },
    uriCare: { n: 6, mode: 'care', t: 'قساطر بولية — العناية', app: 'urine-care', src: 'استمارة المسح الميداني (إكسل): ٦ بنود' },
    vent: { n: 7, mode: 'care', t: 'توصيل جهاز التنفس الصناعي', app: 'vent', src: 'استمارة المسح الميداني (إكسل): ٧ بنود' },
    surg: { n: 6, mode: 'dev', t: 'عمليات جراحية', app: 'surg-site', src: 'استمارة 8 المطبوعة: 6 عناصر' }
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
  var state = { form: 'f3', editCfg: false, careMode: 'days' };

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
    Object.keys(CFG0).forEach(function (k) { cfg[k] = Object.assign({}, CFG0[k], (data.cfg && data.cfg[k]) || {}, { mode: CFG0[k].mode }); });
    data.cfg = cfg;
    data.rows = data.rows || {};
  }
  function save() { try { if (IPCStore.setBlob) IPCStore.setBlob('packrates', data); } catch (e) {} }
  function rowsOf(fid) { if (!data.rows[fid]) data.rows[fid] = []; return data.rows[fid]; }
  function n(key) { return Math.max(1, Math.min(20, Number(data.cfg[key].n) || 1)); }
  function mode(key) { return data.cfg[key].mode === 'care' ? 'care' : 'dev'; }

  function elNames(key) {
    var out = [];
    var app = data.cfg[key].app;
    try {
      var B = window.BD_BUNDLES || null;
      if (B && app) { for (var i = 0; i < B.length; i++) if (B[i].id === app) out = (B[i].items || []).slice(); }
    } catch (e) { out = []; }
    var k = n(key), res = [];
    /* الأسماء بتظهر بس لو عددها مطابق لعدد أعمدة الاستمارة؛ غير كده العمود بيفضل «بند رقم N» */
    var named = (out.length === k) ? out : [];
    for (var j = 0; j < k; j++) res.push({ n: j + 1, t: named[j] || '' });
    return { items: res, appCount: out.length, named: named.length === k };
  }

  function newRow() {
    return { id: uid(), dept: '', a: '', b: [], all: '', days: '', d: [], allD: '', devs: '', b90: [], all90: '' };
  }

  function injectCSS() {
    if ($('pkCss')) return;
    var st = document.createElement('style');
    st.id = 'pkCss';
    st.textContent = [
      '.pk-row{background:#fff;border:1px solid var(--line);border-radius:12px;padding:10px 11px;margin-bottom:8px}',
      '.pk-r1{display:flex;align-items:flex-end;gap:8px;margin-bottom:7px}',
      '.pk-dept{flex:1;border:1px solid var(--line);border-radius:10px;padding:9px 10px;font-size:13px;font-family:inherit;background:#fff;color:var(--ink);min-height:44px}',
      '.pk-num{width:64px;border:1px solid var(--line);border-radius:10px;padding:9px 4px;font-size:13px;font-family:inherit;text-align:center;background:#fff;color:var(--ink);min-height:44px}',
      '.pk-lab{font-size:11px;color:var(--muted);display:block;text-align:center;margin-bottom:3px}',
      '.pk-el{display:grid;grid-template-columns:1fr 62px 50px;gap:6px;align-items:center;border-top:1px dashed #e6ebee;padding:6px 0}',
      '.pk-elh{border-top:0;padding:2px 0 5px}',
      '.pk-elh .pk-h{font-size:9px;color:var(--muted);text-align:center;font-weight:700;line-height:1.25}',
      '.pk-el span{font-size:11.5px;line-height:1.5;color:var(--ink)}',
      '.pk-el b{font-size:12px;color:var(--teal-d);text-align:center}',
      '.pk-tot{display:grid;grid-template-columns:1fr 62px 50px;gap:6px;align-items:center;border-top:2px solid #dfe7ea;margin-top:6px;padding-top:7px;font-weight:800;font-size:12.5px}',
      '.pk-tot span{font-size:10.5px;line-height:1.35}',
      '.pk-hint{font-size:11.5px;line-height:1.8;color:var(--muted);background:#f6f8f9;border-radius:11px;padding:10px 11px;margin-bottom:10px}',
      '.pk-sum{display:grid;grid-template-columns:1fr 52px 52px 56px;gap:5px;align-items:center;font-size:12px;padding:8px 0;border-top:1px solid #eef2f4}',
      '.pk-sumh{font-size:9px;color:var(--muted);font-weight:700;text-align:center;line-height:1.25}',
      '.pk-sum b{text-align:center;color:var(--teal-d)}',
      '.pk-cfg{display:grid;grid-template-columns:1fr 76px;gap:8px;align-items:center;padding:7px 0;border-top:1px solid #eef2f4}',
      '.pk-modes{display:grid;grid-template-columns:1fr 1fr;gap:7px;margin:6px 0 2px}',
      '.pk-mode{min-height:46px;border:1px solid var(--line);background:#f8fbfc;border-radius:11px;font-family:inherit;font-size:12px;font-weight:800;color:var(--ink)}',
      '.pk-mode.on{background:#4a3f66;border-color:#4a3f66;color:#fff}'
    ].join('');
    document.head.appendChild(st);
  }

  function header() {
    return '<div class="card rn-block" style="padding:13px 14px"><div class="rn-bh">نسب الالتزام بالحزم الوقائية</div>' +
      '<div class="rn-hint">المعادلات من ورقة «حساب معدلات الالتزام بالحزم الوقائية» نفسها، مش من الافتراضات القديمة.</div>' +
      '<div class="rn-hint" style="background:#eef6f4;color:#0f5f66;margin-top:8px">كل نسبة هنا مكتوب فوقها الاستمارة اللي جاية منها: <b>استمارة المسح الميداني المختصر</b> (٥ حزم · نعم/لا · تاب «الحزم») أو <b>استمارة التقييم لكل مريض</b> (٣١ يوم · درجات · تاب «تقييم الحزمة الوقائية»).</div>' +
      '<div class="rn-hint" style="background:#fff9ec;color:#7a4d05;margin-top:8px">' +
        '<b>التركيب (مركزي/بولي) والعمليات:</b> لكل عنصر = عدد الملتزم بالعنصر ÷ عدد الملاحظة × 100 · والحزمة كاملة = عدد الملتزم بجميع العناصر ÷ عدد الملاحظة × 100.' +
        '<br><b>العناية بالمركزي/البولي والتنفس الصناعي:</b> معدلين لكل واحد — (١) بالأيام: أيام الالتزام ÷ أيام الملاحظة × 100 · (٢) بالقساطر/المرات: عدد اللي التزامهم 90% أو أكثر ÷ عدد المتابَع × 100. والاتنين بيتحسبوا للعنصر وللحزمة كاملة.' +
      '</div></div>';
  }

  function cfgCard() {
    var h = '<div class="card rn-block" style="padding:12px 13px"><div class="rn-sec" style="margin-bottom:6px">إعداد عدد العناصر لكل حزمة</div>' +
      '<div class="rn-hint" style="margin-bottom:6px">ده المكان الوحيد اللي بيحدد عدد أعمدة العناصر. الأعداد الحالية = أعمدة الاستمارات المطبوعة (5/6/7/6/6/6).</div>';
    Object.keys(CFG0).forEach(function (k) {
      h += '<div class="pk-cfg"><div><b style="font-size:12.5px">' + esc(data.cfg[k].t) + '</b><div class="rn-hint" style="margin:2px 0 0">' + esc(data.cfg[k].src) + '</div></div>' +
        '<input class="pk-num" type="number" min="1" max="20" inputmode="numeric" data-pk-n="' + k + '" value="' + n(k) + '"></div>';
    });
    h += '</div>';
    return h;
  }

  function elLabel(names, j) {
    return names.items[j].t ? esc(names.items[j].t) : '<span style="color:var(--muted)">بند رقم ' + (j + 1) + ' — الاسم من الورق</span>';
  }

  /* استمارة عناصر: وضع «dev» (تركيب/عمليات) أو «care» (عناية/تنفس) */
  function elemForm(f) {
    var key = f.key, k = n(key), names = elNames(key), md = mode(key);
    var h = '';
    h += '<div class="pk-hint">' + esc(data.cfg[key].t) + ' — ' + k + ' عنصرًا. <b>المصدر: ' + esc(data.cfg[key].src) + '</b><br>' +
      (md === 'dev'
        ? 'المقام = عدد الملاحظة (القساطر/العمليات)، والبسط = عدد الملتزم. النسبة = البسط ÷ المقام × 100.'
        : 'معدلين: بالأيام (أيام الالتزام ÷ أيام الملاحظة) وبالقساطر ٩٠٪+ (عدد اللي التزامهم ٩٠٪ أو أكثر ÷ عدد المتابَع).') + '</div>';

    if (md === 'care') {
      h += '<div class="pk-modes"><button class="pk-mode' + (state.careMode === 'days' ? ' on' : '') + '" type="button" data-pk-mode="days">بالأيام</button>' +
        '<button class="pk-mode' + (state.careMode === 'd90' ? ' on' : '') + '" type="button" data-pk-mode="d90">بالقساطر ٩٠٪+</button></div>';
    }

    var rows = rowsOf(f.id);
    if (!rows.length) { rows.push(newRow()); save(); }

    rows.forEach(function (r, ri) {
      h += '<div class="pk-row">' + (r.auto ? '<div class="rn-hint" style="margin:0 0 6px;background:#eef6f4;color:#0f5f66">محسوب من سجل الحزم' + (r.dept ? ' — ' + esc(r.dept) : '') + '</div>' : '') + '<div class="pk-r1">' +
        '<div style="flex:1"><span class="pk-lab">القسم / الوحدة</span><input class="pk-dept" data-pk-dept="' + ri + '" value="' + esc(r.dept || '') + '" placeholder="مثال: العناية" autocomplete="off"></div>';
      if (md === 'dev') {
        h += '<div><span class="pk-lab">أ · الملاحظة</span><input class="pk-num" data-pk-a="' + ri + '" inputmode="numeric" value="' + esc(r.a == null ? '' : r.a) + '"></div></div>';
        h += '<div class="pk-el pk-elh"><span></span><span class="pk-h">ملتزم</span><span class="pk-h">%</span></div>';
        for (var j = 0; j < k; j++) {
          var bv = (r.b && r.b[j] != null) ? r.b[j] : '';
          h += '<div class="pk-el"><span><b style="color:var(--teal-d)">' + (j + 1) + '.</b> ' + elLabel(names, j) + '</span>' +
            '<input class="pk-num" data-pk-b="' + ri + ':' + j + '" inputmode="numeric" value="' + esc(bv) + '">' +
            '<b class="pk-v">' + fmt(pct(bv, r.a)) + '</b></div>';
        }
        h += '<div class="pk-tot"><span>الحزمة كاملة (كل العناصر مع بعض)</span>' +
          '<input class="pk-num" data-pk-all="' + ri + '" inputmode="numeric" value="' + esc(r.all == null ? '' : r.all) + '">' +
          '<b class="pk-v pk-vt">' + fmt(pct(r.all, r.a)) + '</b></div>';
      } else if (state.careMode === 'days') {
        h += '<div><span class="pk-lab">أيام الملاحظة</span><input class="pk-num" data-pk-days="' + ri + '" inputmode="numeric" value="' + esc(r.days == null ? '' : r.days) + '"></div></div>';
        h += '<div class="pk-el pk-elh"><span></span><span class="pk-h">أيام التزام</span><span class="pk-h">%</span></div>';
        for (var j2 = 0; j2 < k; j2++) {
          var dv = (r.d && r.d[j2] != null) ? r.d[j2] : '';
          h += '<div class="pk-el"><span><b style="color:var(--teal-d)">' + (j2 + 1) + '.</b> ' + elLabel(names, j2) + '</span>' +
            '<input class="pk-num" data-pk-d="' + ri + ':' + j2 + '" inputmode="numeric" value="' + esc(dv) + '">' +
            '<b class="pk-v">' + fmt(pct(dv, r.days)) + '</b></div>';
        }
        h += '<div class="pk-tot"><span>الحزمة كاملة (أيام التزام كل العناصر)</span>' +
          '<input class="pk-num" data-pk-alld="' + ri + '" inputmode="numeric" value="' + esc(r.allD == null ? '' : r.allD) + '">' +
          '<b class="pk-v pk-vt">' + fmt(pct(r.allD, r.days)) + '</b></div>';
      } else {
        h += '<div><span class="pk-lab">عدد المتابَع</span><input class="pk-num" data-pk-devs="' + ri + '" inputmode="numeric" value="' + esc(r.devs == null ? '' : r.devs) + '"></div></div>';
        h += '<div class="pk-el pk-elh"><span></span><span class="pk-h">٩٠٪ أو أكثر</span><span class="pk-h">%</span></div>';
        for (var j3 = 0; j3 < k; j3++) {
          var nv = (r.b90 && r.b90[j3] != null) ? r.b90[j3] : '';
          h += '<div class="pk-el"><span><b style="color:var(--teal-d)">' + (j3 + 1) + '.</b> ' + elLabel(names, j3) + '</span>' +
            '<input class="pk-num" data-pk-b90="' + ri + ':' + j3 + '" inputmode="numeric" value="' + esc(nv) + '">' +
            '<b class="pk-v">' + fmt(pct(nv, r.devs)) + '</b></div>';
        }
        h += '<div class="pk-tot"><span>الحزمة كاملة (٩٠٪+ في كل العناصر)</span>' +
          '<input class="pk-num" data-pk-all90="' + ri + '" inputmode="numeric" value="' + esc(r.all90 == null ? '' : r.all90) + '">' +
          '<b class="pk-v pk-vt">' + fmt(pct(r.all90, r.devs)) + '</b></div>';
      }
      h += '<button class="btn" type="button" data-pk-del="' + ri + '" style="width:100%;margin-top:8px;border-color:#e3a9a4;color:var(--red);background:#fdeceb">حذف الصف</button></div>';
    });

    h += '<div class="rn-two" style="margin-top:4px"><button class="btn" type="button" data-pk-add="1">+ صف قسم</button>' +
      '<button class="btn" type="button" data-pk-cfg="1">' + (state.editCfg ? 'إخفاء الإعداد' : 'الإعداد') + '</button></div>';
    if (state.editCfg) h += cfgCard();

    /* إجمالي الاستمارة */
    var ta = 0, tb = 0;
    if (md === 'dev') { rows.forEach(function (r) { ta += num(r.a); tb += num(r.all); }); }
    else if (state.careMode === 'days') { rows.forEach(function (r) { ta += num(r.days); tb += num(r.allD); }); }
    else { rows.forEach(function (r) { ta += num(r.devs); tb += num(r.all90); }); }
    h += '<div class="card rn-block" style="padding:12px 13px;margin-top:10px"><div class="rn-sec" style="margin-bottom:6px">إجمالي الاستمارة</div>' +
      '<div class="rn-hint pk-total-hint">' + (md === 'dev' ? 'المقام (مجموع الملاحظة)' : (state.careMode === 'days' ? 'أيام الملاحظة' : 'عدد المتابَع')) +
      ' = ' + ta + ' · البسط = ' + tb + ' · النسبة = <b>' + fmt(pct(tb, ta)) + '</b></div></div>';
    return h;
  }

  function sumForm(f) {
    var h = '<div class="pk-hint">الملخص بيتجمع أوتوماتيك من استمارات العناصر، مش بيتكتب بإيد.</div>';
    var grand = { a: 0, b: 0 };
    f.keys.forEach(function (key) {
      var fid = null;
      FORMS.forEach(function (x) { if (x.kind === 'elem' && x.key === key) fid = x.id; });
      var rows = rowsOf(fid), md = mode(key);
      var a = 0, b = 0, a2 = 0, b2 = 0;
      rows.forEach(function (r) {
        if (md === 'dev') { a += num(r.a); b += num(r.all); }
        else { a += num(r.days); b += num(r.allD); a2 += num(r.devs); b2 += num(r.all90); }
      });
      grand.a += a; grand.b += b;
      h += '<div class="card rn-block" style="padding:12px 13px;margin-bottom:8px"><div class="rn-sec" style="margin-bottom:4px">' + esc(data.cfg[key].t) + '</div>' +
        '<div class="pk-sum"><span class="pk-sumh">الحزمة كاملة</span><span class="pk-sumh">مقام</span><span class="pk-sumh">بسط</span><span class="pk-sumh">%</span></div>' +
        '<div class="pk-sum"><span>' + (md === 'dev' ? 'ملتزم بكل العناصر' : 'أيام كل العناصر') + '</span><b>' + a + '</b><b>' + b + '</b><b>' + fmt(pct(b, a)) + '</b></div>';
      if (md === 'care') {
        h += '<div class="pk-sum"><span>٩٠٪+ في كل العناصر</span><b>' + a2 + '</b><b>' + b2 + '</b><b>' + fmt(pct(b2, a2)) + '</b></div>' +
          '<div class="rn-hint" style="margin-top:4px">بالأيام: ' + b + ' ÷ ' + a + ' = ' + fmt(pct(b, a)) + ' · بالقساطر ٩٠٪+: ' + b2 + ' ÷ ' + a2 + ' = ' + fmt(pct(b2, a2)) + '</div>';
      } else {
        h += '<div class="rn-hint" style="margin-top:4px">البسط ÷ المقام = ' + b + ' ÷ ' + a + ' = ' + fmt(pct(b, a)) + '</div>';
      }
      h += '</div>';
    });
    h += '<div class="card rn-block" style="padding:12px 13px"><div class="rn-sec" style="margin-bottom:4px">الإجمالي</div>' +
      '<div class="rn-hint">مجموع الحزم كاملة (بالملاحظة): ' + grand.b + ' ÷ ' + grand.a + ' = <b>' + fmt(pct(grand.b, grand.a)) + '</b></div></div>';
    return h;
  }

  /* السجلات هي المصدر الأساسي: كل فتحة بتحسب الصفوف من سجل الحزم لكل مريض،
     والصفوف اليدوية بتفضل مكانها (الحساب بيستبدل المحسوب بس). الإدخال اليدوي طوارئ بس. */
  function autoFromRecords() {
    if (!window.IPCPackFromBundle) return;
    try { window.IPCPackFromBundle.merge(data.rows); } catch (e) {}
  }

  function render() {
    var root = $('pkRoot');
    if (!root) return;
    var f = null;
    FORMS.forEach(function (x) { if (x.id === state.form) f = x; });
    if (!f) f = FORMS[0];
    var h = header();
    h += '<div class="card rn-block" style="padding:12px 13px"><div class="rn-sec" style="margin-bottom:6px">من سجل الحزم لكل مريض</div>' +
      '<div class="rn-hint">المصدر الأساسي هو «تقييم الحزم — سجل لكل مريض»: الصفوف بتتحسب أوتوماتيك كل ما تفتح الشاشة (استمارات ٥ بولي — تركيب، ٦ بولي — عناية، ٧ تنفس صناعي، ٨ عمليات). القسطرة المركزية (٣ و٤) ملهاش سجل، فتفضل إدخال يدوي. الإدخال اليدوي في الباقي للطوارئ بس، وصفوفه بتفضل زي ما هي.</div>' +
      '<button class="btn" type="button" data-pk-frombundle="1" style="width:100%;margin-top:8px">حدّث الحساب من سجل الحزم دلوقتي</button>' +
      '<div class="rn-hint" style="margin-top:6px">كل دوسة بتستبدل الصفوف المحسوبة القديمة بس، وصفوفك اليدوية بتفضل زي ما هي.</div></div>';
    h += '<div class="chips" style="margin-bottom:8px">' + FORMS.map(function (x) {
      return '<button class="chip-btn' + (x.id === f.id ? ' on' : '') + '" type="button" data-pk-form="' + x.id + '">' + esc(x.t) + '</button>';
    }).join('') + '</div>';
    h += (f.kind === 'sum') ? sumForm(f) : elemForm(f);
    root.innerHTML = h;
  }

  /* تحديث النسب الظاهرة وإنت بتكتب، من غير إعادة رسم (عشان المؤشر ما يتنقلش) */
  function refreshRow(ri) {
    var rows = rowsOf(state.form), r = rows[ri];
    if (!r) return;
    var wrap = document.querySelectorAll('#pkRoot .pk-row')[ri];
    if (!wrap) return;
    var key = null;
    FORMS.forEach(function (x) { if (x.id === state.form) key = x.key; });
    var md = key ? mode(key) : 'dev';
    var base = (md === 'dev') ? r.a : (state.careMode === 'days' ? r.days : r.devs);
    var els = wrap.querySelectorAll('.pk-el:not(.pk-elh)');
    for (var j = 0; j < els.length; j++) {
      var bEl = els[j].querySelector('b.pk-v');
      if (!bEl) continue;
      var v = (md === 'dev') ? (r.b || [])[j] : (state.careMode === 'days' ? (r.d || [])[j] : (r.b90 || [])[j]);
      bEl.textContent = fmt(pct(v, base));
    }
    var tEl = wrap.querySelector('.pk-tot b.pk-vt');
    if (tEl) {
      var tv = (md === 'dev') ? r.all : (state.careMode === 'days' ? r.allD : r.all90);
      tEl.textContent = fmt(pct(tv, base));
    }
    refreshTotal();
  }

  function refreshTotal() {
    var rows = rowsOf(state.form), key = null;
    FORMS.forEach(function (x) { if (x.id === state.form) key = x.key; });
    if (!key) return;
    var md = mode(key), ta = 0, tb = 0;
    rows.forEach(function (r) {
      if (md === 'dev') { ta += num(r.a); tb += num(r.all); }
      else if (state.careMode === 'days') { ta += num(r.days); tb += num(r.allD); }
      else { ta += num(r.devs); tb += num(r.all90); }
    });
    var hint = document.querySelector('#pkRoot .pk-total-hint');
    if (hint) hint.innerHTML = (md === 'dev' ? 'المقام (مجموع الملاحظة)' : (state.careMode === 'days' ? 'أيام الملاحظة' : 'عدد المتابَع')) +
      ' = ' + ta + ' · البسط = ' + tb + ' · النسبة = <b>' + fmt(pct(tb, ta)) + '</b>';
  }

  function bind() {
    var root = $('pkRoot');
    if (!root || root._pk) return;
    root._pk = true;
    root.addEventListener('click', function (e) {
      var t = e.target.closest('[data-pk-form],[data-pk-add],[data-pk-del],[data-pk-cfg],[data-pk-mode],[data-pk-frombundle]');
      if (!t) return;
      if (t.hasAttribute('data-pk-form')) { state.form = t.getAttribute('data-pk-form'); state.editCfg = false; render(); window.scrollTo(0, 0); return; }
      if (t.hasAttribute('data-pk-mode')) { state.careMode = t.getAttribute('data-pk-mode'); render(); return; }
      if (t.hasAttribute('data-pk-frombundle')) {
        if (!window.IPCPackFromBundle) { alert('موديول الحساب مش محمّل — حدّث الصفحة'); return; }
        var res = window.IPCPackFromBundle.merge(data.rows);
        save(); render();
        if (window.toast) window.toast(res.added ? ('اتحسب ' + res.added + ' صف من سجل الحزم') : 'مفيش سجلات حزم للسحب منها لسه');
        return;
      }
      if (t.hasAttribute('data-pk-add')) { rowsOf(state.form).push(newRow()); save(); render(); return; }
      if (t.hasAttribute('data-pk-del')) { var ri = Number(t.getAttribute('data-pk-del')); rowsOf(state.form).splice(ri, 1); save(); render(); return; }
      if (t.hasAttribute('data-pk-cfg')) { state.editCfg = !state.editCfg; render(); return; }
    });
    root.addEventListener('input', function (e) {
      var el = e.target;
      if (!el || !el.getAttribute) return;
      var rows = rowsOf(state.form);
      if (el.hasAttribute('data-pk-n')) { data.cfg[el.getAttribute('data-pk-n')].n = Number(el.value) || 1; save(); render(); return; }
      if (el.hasAttribute('data-pk-dept')) { rows[Number(el.getAttribute('data-pk-dept'))].dept = el.value; save(); return; }
      var simple = ['data-pk-a', 'data-pk-all', 'data-pk-days', 'data-pk-alld', 'data-pk-devs', 'data-pk-all90'];
      for (var i = 0; i < simple.length; i++) {
        if (el.hasAttribute(simple[i])) {
          var ri0 = Number(el.getAttribute(simple[i]));
          var field = { 'data-pk-a': 'a', 'data-pk-all': 'all', 'data-pk-days': 'days', 'data-pk-alld': 'allD', 'data-pk-devs': 'devs', 'data-pk-all90': 'all90' }[simple[i]];
          rows[ri0][field] = el.value; save(); refreshRow(ri0); return;
        }
      }
      var arr = ['data-pk-b', 'data-pk-d', 'data-pk-b90'];
      for (var q = 0; q < arr.length; q++) {
        if (el.hasAttribute(arr[q])) {
          var parts = el.getAttribute(arr[q]).split(':'), ri = Number(parts[0]), j = Number(parts[1]);
          var fld = { 'data-pk-b': 'b', 'data-pk-d': 'd', 'data-pk-b90': 'b90' }[arr[q]];
          rows[ri][fld] = rows[ri][fld] || [];
          rows[ri][fld][j] = el.value; save(); refreshRow(ri); return;
        }
      }
    });
  }

  return { open: function () { injectCSS(); load(); autoFromRecords(); bind(); render(); }, cfg: function () { load(); return data.cfg; } };
})();
