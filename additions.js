/* IPC tracker — المقترحات المضافة على السياسات (187 بند): عرض تحت كل سياسة،
   وثلاث حالات لكل بند: مقبول / مرفوض بسبب / معدّل ومستني القبول.
   البيانات مش في أي ملف علني — بتتقرا من سيرفر المستشفى (additions/main) أو من ملف بيستورده المشرف.
   مفيش نص بيتكتب هنا من التطبيق نفسه: النصوص جاية من ملف الخطة. */
window.IPCAdd = (function () {
  'use strict';

  var data = null;                 /* {policies:[...], totals, dec:{}, rev:{}} */
  var byNum = {};
  var st = { loading: false, err: '', msg: '', noteFor: '', editFor: '', openHist: {}, cloud: false };
  var CL = { ready: false, member: null, admin: false, tried: false };

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function now() { return new Date().toISOString(); }
  function dmy(iso) {
    if (!iso) return '';
    try {
      var d = new Date(iso);
      function t(n) { return (n < 10 ? '0' : '') + n; }
      return t(d.getDate()) + '/' + t(d.getMonth() + 1) + '/' + d.getFullYear();
    } catch (e) { return String(iso).slice(0, 10); }
  }
  function who() {
    try { return (window.IPCAdmin && IPCAdmin.profile && (IPCAdmin.profile() || {}).name) || ''; } catch (e) { return ''; }
  }
  function toast(m) {
    var t = $('toast');
    if (!t) return;
    t.textContent = m; t.classList.add('on');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { t.classList.remove('on'); }, 2400);
  }
  function loadLocal() {
    var d = null;
    try { d = IPCStore.getBlob ? IPCStore.getBlob('additions') : null; } catch (e) { d = null; }
    data = (d && typeof d === 'object' && Array.isArray(d.policies)) ? d : null;
    if (data) { data.dec = data.dec || {}; data.rev = data.rev || {}; }
    index();
  }
  function saveLocal() { try { if (IPCStore.setBlob) IPCStore.setBlob('additions', data); } catch (e) {} }
  function index() {
    byNum = {};
    if (!data) return;
    data.policies.forEach(function (p) { byNum[String(p.num)] = p; });
  }

  /* ===== السحابة ===== */
  function initCloud() {
    if (CL.tried || !window.IPCCloud || !window.IPCCloud.ready) return;
    CL.tried = true;
    Promise.resolve(window.IPCCloud.ready).then(function (r) {
      var m = (r && r.member) || null;
      CL.ready = !!(r && r.user);
      CL.member = m;
      CL.admin = !!(m && m.status === 'active' && m.role === 'admin');
      if (CL.ready && window.IPCCloud.loadAdditions) {
        window.IPCCloud.loadAdditions().then(function (doc) {
          if (!doc) { st.cloud = true; paint(); return; }
          if (Array.isArray(doc.policies) && doc.policies.length) {
            /* السيرفر هو الأصل في المقترحات، وقرارات الجهاز بتتضاف لو مش موجودة */
            var localDec = (data && data.dec) || {};
            data = { version: 1, policies: doc.policies, totals: doc.totals || null, dec: doc.dec || {}, rev: doc.rev || {} };
            Object.keys(localDec).forEach(function (k) { if (!data.dec[k]) data.dec[k] = localDec[k]; });
            index(); saveLocal();
          }
          st.cloud = true; paint();
        }).catch(function () { st.cloud = true; paint(); });
      } else paint();
    }).catch(function () { paint(); });
  }
  function pushCloud() {
    if (!CL.admin || !window.IPCCloud || !window.IPCCloud.saveAdditions) return Promise.reject(new Error('مش مشرف'));
    return window.IPCCloud.saveAdditions({
      version: 1, policies: data.policies, totals: data.totals || null,
      dec: data.dec || {}, rev: data.rev || {}, updatedAt: now()
    });
  }

  /* ===== الحالات ===== */
  /* اعتماد د. أحمد عبدالله سعيد — رسالته على تليجرام ١٧/١٢/٢٠٢٦: «ال ١٢ بند تمام».
     دي الدفعة الأولى (١٢ بند حرج) من خطة المقترحات (187 بند). البيانات هنا أرقام البنود وتاريخ
     الاعتماد بس — مفيش نص سياسة في الملف العلني. البنود بتظهر «مقبول» لحد ما يتسجل قرار محلي مختلف. */
  var APPROVED = {
    'ADD-01': '2026-12-17', 'ADD-02': '2026-12-17', 'ADD-03': '2026-12-17', 'ADD-04': '2026-12-17',
    'ADD-05': '2026-12-17', 'ADD-06': '2026-12-17', 'ADD-07': '2026-12-17', 'ADD-08': '2026-12-17',
    'ADD-09': '2026-12-17', 'ADD-10': '2026-12-17', 'ADD-11': '2026-12-17', 'ADD-12': '2026-12-17'
  };
  function approvedOf(id) {
    var at = APPROVED[id];
    if (!at) return null;
    var iso = at + 'T00:00:00.000Z';
    return { state: 'accepted', note: 'اعتماد د. أحمد — تليجرام', at: iso, by: 'اعتماد د. أحمد',
      hist: [{ state: 'accepted', note: 'اعتماد د. أحمد — تليجرام ١٧/١٢/٢٠٢٦', at: iso, by: 'اعتماد د. أحمد' }], shipped: true };
  }
  function decOf(id) {
    var local = (data && data.dec && data.dec[id]) || null;
    if (local) return local;
    return approvedOf(id);
  }
  function stateOf(it) {
    var d = decOf(it.id);
    return (d && d.state) || 'new';   /* new | accepted | rejected | revised */
  }
  function textOf(it) {
    var r = (data && data.rev && data.rev[it.id]) || [];
    if (r.length) return r[r.length - 1].text || '';
    return it.text || '';
  }
  function setState(it, state, note) {
    if (!data) return;
    var prev = data.dec[it.id] || { hist: [] };
    var hist = (prev.hist || []).slice();
    hist.push({ state: state, note: note || '', at: now(), by: who() });
    data.dec[it.id] = { state: state, note: note || prev.note || '', at: now(), by: who(), hist: hist };
    saveLocal();
    if (CL.admin) pushCloud().catch(function () {});
    paint();
  }
  function countsOf(num) {
    var p = byNum[String(num)];
    var o = { total: 0, accepted: 0, rejected: 0, revised: 0, pending: 0, text: 0 };
    if (!p) return o;
    p.items.forEach(function (it) {
      o.total++;
      var s = stateOf(it);
      if (s === 'accepted') o.accepted++;
      else if (s === 'rejected') o.rejected++;
      else if (s === 'revised') o.revised++;
      else o.pending++;
      if (textOf(it)) o.text++;
    });
    return o;
  }

  /* ===== الرسم ===== */
  function chipOf(s) {
    if (s === 'accepted') return '<span class="ad-st ok">مقبول</span>';
    if (s === 'rejected') return '<span class="ad-st bad">مرفوض — يحتاج تعديل</span>';
    if (s === 'revised') return '<span class="ad-st mid">معدّل — مستني القبول</span>';
    return '<span class="ad-st">جديد</span>';
  }
  function itemCard(it) {
    var s = stateOf(it);
    var txt = textOf(it);
    var d = decOf(it.id) || {};
    var h = '<div class="ad-item" data-add="' + esc(it.id) + '">' +
      '<div class="ad-h"><span class="ad-sev ' + (it.severity === 'حرج' ? 'cr' : '') + '">' + esc(it.severity) + '</span>' +
      chipOf(s) + '<span class="ad-id">' + esc(it.id) + '</span></div>' +
      '<p class="ad-t">' + esc(it.title_ar || it.title_en || '') + '</p>' +
      (it.title_ar && it.title_en ? '<div class="ad-en">' + esc(it.title_en) + '</div>' : '') +
      (it.gap ? '<div class="ad-gap"><b>الناقص:</b> ' + esc(it.gap) + '</div>' : '');
    if (txt) h += '<div class="ad-txt">' + esc(txt) + '</div>';
    else h += '<div class="ad-wait">النص قيد الصياغة</div>';
    if (it.where) h += '<div class="ad-meta"><b>مكانها:</b> ' + esc(it.where) + '</div>';
    if (it.ref) h += '<div class="ad-meta"><b>المرجع:</b> ' + esc(it.ref) + '</div>';
    if (it.why) h += '<div class="ad-meta ad-why"><b>ليه حرج:</b> ' + esc(it.why) + '</div>';
    if (d.note) h += '<div class="ad-meta"><b>سبب الرفض:</b> ' + esc(d.note) + '</div>';

    var revs = (data.rev && data.rev[it.id]) || [];
    if (revs.length > 1 || (revs.length === 1 && it.text && revs[0].text !== it.text)) {
      h += '<details class="ad-hist"><summary>النسخ (' + (revs.length + (it.text ? 1 : 0)) + ')</summary>';
      if (it.text) h += '<div class="ad-old"><b>الأصل:</b> ' + esc(it.text) + '</div>';
      revs.forEach(function (r, i) {
        h += '<div class="ad-old"><b>تعديل ' + (i + 1) + ' · ' + esc(dmy(r.at)) + (r.by ? ' · ' + esc(r.by) : '') + ':</b> ' + esc(r.text || '') + '</div>';
      });
      h += '</details>';
    }
    if ((d.hist || []).length) {
      h += '<details class="ad-hist"><summary>سجل القرارات (' + d.hist.length + ')</summary>' +
        d.hist.map(function (x) {
          var t = x.state === 'accepted' ? 'قبول' : x.state === 'rejected' ? 'رفض' : x.state === 'revised' ? 'تعديل' : x.state;
          return '<div class="ad-old">' + esc(t) + ' · ' + esc(dmy(x.at)) + (x.by ? ' · ' + esc(x.by) : '') + (x.note ? ' — ' + esc(x.note) : '') + '</div>';
        }).join('') + '</details>';
    }
    if (st.noteFor === it.id) {
      h += '<div class="fld" style="margin-top:8px"><label>سبب الرفض (اختياري)</label>' +
        '<input id="ad-note" type="text" value="' + esc(d.note || '') + '" placeholder="اكتب باختصار إيه اللي محتاج يتعدل"></div>' +
        '<div class="ad-btns"><button class="btn btn-primary" type="button" data-ad="rejok" data-id="' + esc(it.id) + '">سجّل الرفض</button>' +
        '<button class="btn" type="button" data-ad="cancel" data-id="' + esc(it.id) + '">إلغاء</button></div>';
    } else if (st.editFor === it.id) {
      h += '<div class="fld" style="margin-top:8px"><label>نص مقترح بديل</label>' +
        '<textarea id="ad-edit" class="pl-ta" rows="4">' + esc(txt) + '</textarea></div>' +
        '<div class="ad-btns"><button class="btn btn-primary" type="button" data-ad="editok" data-id="' + esc(it.id) + '">احفظ التعديل</button>' +
        '<button class="btn" type="button" data-ad="cancel" data-id="' + esc(it.id) + '">إلغاء</button></div>';
    } else {
      h += '<div class="ad-btns">' +
        '<button class="btn' + (s === 'accepted' ? ' btn-primary' : '') + '" type="button" data-ad="ok" data-id="' + esc(it.id) + '">' + (s === 'accepted' ? '✓ مقبول' : 'قبول') + '</button>' +
        '<button class="btn' + (s === 'rejected' ? ' btn-primary' : '') + '" type="button" data-ad="rej" data-id="' + esc(it.id) + '">' + (s === 'rejected' ? '✓ مرفوض' : 'رفض') + '</button>' +
        '<button class="btn" type="button" data-ad="edit" data-id="' + esc(it.id) + '">تعديل</button>' +
        '</div>';
    }
    return h + '</div>';
  }

  /* بند إضافة جديد: سطر واحد بعنوانه وسببه — مش مدموج جوه بند قائم */
  function isAdd(it) { return !!(it && (it.kind === 'add' || it.add === true)); }
  function addLine(it) {
    var s = stateOf(it);
    var why = it.why || it.gap || it.reason || '';
    return '<div class="ad-line">' +
      '<span class="ad-sev ' + (it.severity === 'حرج' ? 'cr' : '') + '">' + esc(it.severity) + '</span>' +
      '<span class="ad-lt"><b>' + esc(it.title_ar || it.title_en || '') + '</b>' +
      (why ? ' <span class="ad-lw">— ' + esc(why) + '</span>' : '') + '</span>' +
      chipOf(s) +
      '<span class="ad-lb">' +
      '<button class="btn small" type="button" data-ad="ok" data-id="' + esc(it.id) + '">' + (s === 'accepted' ? '✓' : 'قبول') + '</button>' +
      '<button class="btn small" type="button" data-ad="rej" data-id="' + esc(it.id) + '">' + (s === 'rejected' ? '✓' : 'رفض') + '</button>' +
      '</span></div>';
  }

  function policyBlock(num) {
    if (!data) { loadLocal(); if (!data) initCloud(); }
    if (!data) {
      return '<div class="card rn-block" style="padding:12px 13px"><div class="rn-bh">المقترحات المضافة</div>' +
        '<div class="rn-hint">' + (st.loading ? 'بيتحمّل…' : 'المقترحات مش متحمّلة. المشرف يستورد ملف الخطة من «السياسات».') + '</div></div>';
    }
    var p = byNum[String(num)];
    if (!p) return '';
    var c = countsOf(num);
    var adds = p.items.filter(isAdd);
    var rest = p.items.filter(function (it) { return !isAdd(it); });
    var h = '<div class="card rn-block" style="padding:12px 13px"><div class="rn-bh">المقترحات المضافة (' + c.total + ')' +
      '<span class="ad-sum">مقبول ' + c.accepted + ' · مرفوض ' + c.rejected + ' · معدّل ' + c.revised + ' · مستني ' + c.pending + '</span></div>' +
      '<div class="rn-hint">كل بند بيتقبل أو يترفض لوحده. المرفوض بيفضل في مكانه بحالته وسببه، والتعديل بيعمل نسخة جديدة مستنية قبولك.</div>';
    h += rest.map(itemCard).join('');
    if (adds.length) {
      h += '<div class="ad-adds"><div class="ad-addh">مقترحات إضافة — غير معتمدة (' + adds.length + ')' +
        '<span class="ad-adds-n">اقتراح مننا، مش بند في الدليل</span></div>' +
        adds.map(addLine).join('') + '</div>';
    }
    return h + '</div>';
  }


  /* ===== دمج البنود المعتمدة جوه نص السياسة نفسها =====
     البنود اللي حالتها «مقبول» بتتدمج في آخر نص السياسة، وبيظهر فوقها سطر النسخة وسجل القرار.
     النص بيتجاب وقت العرض من بيانات المقترحات — مفيش نص سياسة بيتحفظ في ملف علني. */
  function mergedFor(num) {
    var p = byNum[String(num)];
    if (!p) return [];
    return p.items.filter(function (it) { return stateOf(it) === 'accepted'; }).map(function (it) {
      var d = decOf(it) || {};
      return { id: it.id, title: it.title_ar || it.title || '', text: textOf(it), at: d.at || '', by: d.by || '', state: 'accepted' };
    });
  }
  function arNum(n) { return String(n).replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[+d]; }); }
  function mergeInfo(num, ver) {
    var m = mergedFor(num);
    if (!m.length) return null;
    var at = m.map(function (x) { return x.at; }).filter(Boolean).sort().pop() || '';
    /* رقم النسخة بييجي من السياسة نفسها (نسخها المحفوظة)، ومش رقم ثابت لكل السياسات */
    var v = (ver == null || ver === '') ? '—' : arNum(String(ver));
    return { n: m.length, ids: m.map(function (x) { return x.id; }), at: at, ver: v, items: m };
  }
  function mergedText(num, ver) {
    var info = mergeInfo(num, ver);
    if (!info) return '';
    var out = '\n\n──────────────────────────────\n';
    out += 'بنود معتمدة ومدموجة في نص السياسة — نسخة ' + info.ver + (info.at ? (' — اعتماد ' + dmy(info.at)) : '') + '\n';
    out += '(' + arNum(info.n) + ' بند: ' + info.ids.join(' · ') + ')\n';
    info.items.forEach(function (x) {
      out += '\n[' + x.id + '] ' + x.title + '\n' + x.text + '\n';
    });
    return out;
  }
  function mergeBanner(num, ver) {
    var info = mergeInfo(num, ver);
    if (!info) return '';
    var h = '<div class="ad-merge"><b>نسخة السياسة ' + info.ver + '</b> — مدموج فيها ' + arNum(info.n) +
      (info.n === 1 ? ' بند معتمد' : ' بنود معتمدة') + ' جوه النص (' + info.ids.join(' · ') + ')' +
      (info.at ? (' · اعتماد ' + dmy(info.at)) : '') +
      '<details class="ad-hist"><summary>سجل القرار</summary>';
    info.items.forEach(function (x) {
      h += '<div class="ad-mrow"><b>' + esc(x.id) + '</b> · ' + esc(x.title) + '<small>' + esc(x.at ? dmy(x.at) : '') + (x.by ? (' · ' + esc(x.by)) : '') + '</small></div>';
    });
    h += '</details></div>';
    return h;
  }

  function badge(num) {
    if (!data) return '';
    var p = byNum[String(num)];
    if (!p) return '';
    var c = countsOf(num);
    return '<span class="ad-badge">مقترحات ' + c.total + (c.accepted ? (' · مقبول ' + c.accepted) : '') + '</span>';
  }

  /* المقترحات المقبولة — للنقل لملفات السياسات */
  function acceptedView() {
    if (!data) return '<button class="back" type="button" data-pl="back" style="padding:6px 0">→ رجوع للسياسات</button>' +
      '<div class="card rn-block" style="padding:12px 13px"><div class="rn-bh">المقترحات المقبولة (' + arNum(Object.keys(APPROVED).length) + ')</div>' +
      '<div class="rn-hint">البنود المعتمدة محفوظة على سيرفر المستشفى، وتفاصيلها (النص والمكان والمرجع) بتظهر لحساب مفعّل في المنشأة. اللي ظاهر من غير تسجيل دخول هو العدد.</div></div>';
    var order = [];
    try {
      var pol = IPCStore.getBlob ? IPCStore.getBlob('policies') : null;
      order = (pol && pol.order) || 'pri';
    } catch (e) { order = 'pri'; }
    var pols = data.policies.slice().sort(function (a, b) {
      if (order === 'num') return (a.num || 9999) - (b.num || 9999);
      if (order === 'name') return String(a.name || '').localeCompare(String(b.name || ''), 'ar');
      return (a.rank || 999) - (b.rank || 999);
    });
    var total = 0;
    pols.forEach(function (p) { total += countsOf(p.num).accepted; });
    var h = '<button class="back" type="button" data-pl="back" style="padding:6px 0">→ رجوع للسياسات</button>';
    h += '<div class="card rn-block" style="padding:12px 13px"><div class="rn-bh">المقترحات المقبولة (' + total + ')</div>' +
      '<div class="rn-hint">نفس ترتيب السياسات. كل بند بنصه ومرجعه ومكانه، جاهز للنقل لملف السياسة.</div>' +
      '<div class="ad-btns"><button class="btn btn-primary" type="button" data-ad="copyall">انسخ الكل كنص</button>' +
      (CL.admin ? '<button class="btn" type="button" data-ad="push">ارفع المقترحات للسيرفر</button>' : '') + '</div></div>';
    pols.forEach(function (p) {
      var items = p.items.filter(function (it) { return stateOf(it) === 'accepted'; });
      if (!items.length) return;
      h += '<div class="card rn-block" style="padding:12px 13px"><div class="rn-bh">' + esc(p.code) + ' · ' + esc(p.name) + ' (' + items.length + ')</div>' +
        '<button class="btn" type="button" data-ad="copypol" data-num="' + esc(p.num) + '" style="width:100%;margin-bottom:8px">انسخ مقترحات السياسة دي</button>';
      items.forEach(function (it) {
        h += '<div class="ad-item"><p class="ad-t">' + esc(it.title_ar || it.title_en || '') + '</p>' +
          (textOf(it) ? '<div class="ad-txt">' + esc(textOf(it)) + '</div>' : '<div class="ad-wait">النص قيد الصياغة</div>') +
          (it.where ? '<div class="ad-meta"><b>مكانها:</b> ' + esc(it.where) + '</div>' : '') +
          (it.ref ? '<div class="ad-meta"><b>المرجع:</b> ' + esc(it.ref) + '</div>' : '') + '</div>';
      });
      h += '</div>';
    });
    if (!total) h += '<div class="empty">مفيش مقترحات مقبولة لسه.</div>';
    return h;
  }

  function copyText(scope) {
    var lines = [];
    var pols = data.policies.slice().sort(function (a, b) { return (a.rank || 999) - (b.rank || 999); });
    pols.forEach(function (p) {
      if (scope != null && String(p.num) !== String(scope)) return;
      var items = p.items.filter(function (it) { return stateOf(it) === 'accepted'; });
      if (!items.length) return;
      lines.push('=== ' + p.code + ' · ' + p.name + ' ===');
      items.forEach(function (it, i) {
        lines.push((i + 1) + ') ' + (it.title_ar || it.title_en || ''));
        lines.push('النص: ' + (textOf(it) || 'قيد الصياغة'));
        if (it.where) lines.push('المكان: ' + it.where);
        if (it.ref) lines.push('المرجع: ' + it.ref);
        lines.push('');
      });
    });
    var txt = lines.join('\n');
    function fallback() {
      var box = $('polRoot');
      if (!box) return;
      var old = $('ad-copytxt');
      if (old) old.parentNode.removeChild(old);
      var ta = document.createElement('textarea');
      ta.id = 'ad-copytxt'; ta.className = 'pl-ta'; ta.rows = 10; ta.value = txt;
      box.appendChild(ta); ta.focus(); ta.select();
      toast('انسخ النص اللي ظهر تحت');
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(function () { toast('اتنسخ'); }, fallback);
    } else fallback();
  }

  /* استيراد ملف الخطة (المشرف) */
  function importFile(file) {
    var fr = new FileReader();
    fr.onload = function () {
      var j = null;
      try { j = JSON.parse(String(fr.result)); } catch (e) { j = null; }
      if (!j || !Array.isArray(j.policies)) { st.err = 'الملف مش ملف مقترحات (المطلوب policies).'; paint(); return; }
      var dec = (data && data.dec) || {}, rev = (data && data.rev) || {};
      data = { version: 1, policies: j.policies, totals: j.totals || null, dec: dec, rev: rev, importedAt: now() };
      index(); saveLocal(); st.err = ''; paint();
      toast('اتحمّل ' + j.policies.reduce(function (n, p) { return n + (p.items || []).length; }, 0) + ' مقترح');
    };
    fr.readAsText(file);
  }

  function importCard() {
    if (!CL.admin) return '';
    return '<div class="card rn-block" style="padding:12px 13px"><div class="rn-bh">مقترحات إضافات السياسات</div>' +
      '<div class="rn-hint">' + (data ? (data.policies.reduce(function (n, p) { return n + p.items.length; }, 0) + ' مقترح محمّل على ' + data.policies.length + ' سياسة.') : 'مفيش مقترحات محمّلة على الجهاز ده.') + '</div>' +
      '<button class="btn" type="button" data-ad="imp" style="width:100%;margin-top:8px">استيراد ملف المقترحات (JSON)</button>' +
      '<input type="file" id="adFile" class="hide" accept="application/json,.json">' +
      (data ? '<button class="btn" type="button" data-ad="push" style="width:100%;margin-top:8px">ارفع المقترحات للسيرفر</button>' : '') +
      '</div>';
  }

  function paint() {
    var root = $('polRoot');
    if (!root) return;
    if (window.IPCPolicies && IPCPolicies.refresh) { try { IPCPolicies.refresh(); } catch (e) {} }
  }

  function bind() {
    document.addEventListener('click', function (e) {
      var el = e.target.closest('[data-ad]');
      if (!el) return;
      var a = el.getAttribute('data-ad'), id = el.getAttribute('data-id') || '';
      function findItem() {
        var found = null;
        if (!data) return null;
        data.policies.forEach(function (p) { p.items.forEach(function (it) { if (it.id === id) found = it; }); });
        return found;
      }
      if (a === 'ok') { var it = findItem(); if (it) { setState(it, 'accepted', ''); st.noteFor = ''; st.editFor = ''; toast('اتقبل'); } return; }
      if (a === 'rej') { st.noteFor = id; st.editFor = ''; paint(); return; }
      if (a === 'rejok') {
        var it2 = findItem(); var n = ($('ad-note') || {}).value || '';
        if (it2) { setState(it2, 'rejected', String(n).trim()); st.noteFor = ''; toast('اتسجل الرفض — البند محتاج تعديل'); }
        return;
      }
      if (a === 'edit') { st.editFor = id; st.noteFor = ''; paint(); return; }
      if (a === 'editok') {
        var it3 = findItem(); var t = ($('ad-edit') || {}).value || '';
        if (!it3) return;
        data.rev = data.rev || {};
        data.rev[it3.id] = (data.rev[it3.id] || []).concat([{ text: String(t).trim(), at: now(), by: who() }]);
        st.editFor = '';
        setState(it3, 'revised', '');
        toast('اتحفظ التعديل — مستني القبول');
        return;
      }
      if (a === 'cancel') { st.noteFor = ''; st.editFor = ''; paint(); return; }
      if (a === 'copypol') { copyText(el.getAttribute('data-num')); return; }
      if (a === 'copyall') { copyText(null); return; }
      if (a === 'imp') { var f = $('adFile'); if (f) f.click(); return; }
      if (a === 'push') {
        if (!data) return;
        pushCloud().then(function () { toast('اترفعت للسيرفر'); })
          .catch(function (e) { toast('الرفع فشل: ' + ((e && (e.code || e.message)) || '')); });
        return;
      }
    });
    document.addEventListener('change', function (e) {
      if (e.target && e.target.id === 'adFile' && e.target.files && e.target.files[0]) importFile(e.target.files[0]);
    });
  }

  function ensure() {
    if (!data) { loadLocal(); if (!data) initCloud(); }
    else initCloud();
  }
  function injectCSS() {
    if ($('ad-style')) return;
    var el = document.createElement('style');
    el.id = 'ad-style';
    el.textContent = [
      '.ad-item{border-top:1px solid #eef3f6;padding:11px 0}',
      '.ad-item:first-of-type{border-top:0;padding-top:2px}',
      '.ad-h{display:flex;align-items:center;gap:6px;margin-bottom:5px;flex-wrap:wrap}',
      '.ad-sev{font-size:10px;font-weight:800;border-radius:6px;padding:2px 6px;background:#eef3f6;color:#5b7280}',
      '.ad-sev.cr{background:#fdeceb;color:#a3221a}',
      '.ad-st{font-size:10px;font-weight:800;border-radius:6px;padding:2px 6px;background:#f4f7f9;color:#8497a1}',
      '.ad-st.ok{background:#e6f4ec;color:var(--green)}',
      '.ad-st.bad{background:#fdeceb;color:#a3221a}',
      '.ad-st.mid{background:#fff3d6;color:#8a5b06}',
      '.ad-id{font-size:9.5px;color:var(--muted);margin-inline-start:auto;font-weight:700}',
      '.ad-t{font-size:13px;font-weight:700;line-height:1.6;margin:0 0 4px}',
      '.ad-en{font-size:10px;color:var(--muted);margin-bottom:5px;direction:ltr;text-align:left}',
      '.ad-gap{font-size:11.5px;line-height:1.7;color:#8a4b00;background:#fff9ec;border:1px dashed #e8cf9a;border-radius:9px;padding:7px 9px;margin-bottom:6px}',
      '.ad-txt{font-size:12.5px;line-height:1.85;background:#f4f8fa;border-radius:10px;padding:9px 11px;margin-bottom:6px}',
      '.ad-wait{font-size:11.5px;font-weight:800;color:#8a5b06;background:#fff3d6;border-radius:9px;padding:7px 9px;margin-bottom:6px}',
      '.ad-meta{font-size:11px;line-height:1.7;color:#33484f;margin-bottom:3px}',
      '.ad-why{color:#5b7280}',
      '.ad-btns{display:flex;gap:6px;margin-top:8px;flex-wrap:wrap}',
      '.ad-btns .btn{flex:1 1 30%;min-height:46px;font-size:12px}',
      '.ad-hist{margin-top:6px;font-size:11px}',
      '.ad-hist summary{cursor:pointer;color:var(--teal-d);font-weight:700}',
      '.ad-old{font-size:11px;line-height:1.7;background:#f8fbfc;border-radius:8px;padding:6px 8px;margin-top:4px}',
      '.ad-sum{display:block;font-size:10.5px;font-weight:700;color:var(--muted);margin-top:3px}',
      '.ad-badge{display:inline-block;font-size:9.5px;font-weight:800;background:#eef3f6;color:#5b7280;border-radius:6px;padding:2px 6px;margin-inline-start:6px}',
      '.ad-adds{margin-top:12px;border:1px dashed #cbd9d7;border-radius:12px;padding:10px 11px;background:#fbfcfb}',
      '.ad-addh{font-size:12px;font-weight:800;color:var(--teal-d);margin-bottom:2px}',
      '.ad-adds-n{display:block;font-size:10.5px;font-weight:600;color:var(--muted);margin-bottom:6px}',
      '.ad-line{display:flex;align-items:flex-start;gap:6px;padding:7px 0;border-top:1px solid #eef3f6;flex-wrap:wrap}',
      '.ad-line:first-of-type{border-top:0}',
      '.ad-lt{flex:1 1 60%;font-size:12px;line-height:1.65;min-width:0}',
      '.ad-lt b{font-weight:700}',
      '.ad-lw{color:var(--muted);font-size:11px}',
      '.ad-lb{display:flex;gap:5px;margin-inline-start:auto}',
      '.ad-lb .btn{min-height:40px;padding:0 10px;font-size:11.5px}'
    ].join('');
    document.head.appendChild(el);
  }

  loadLocal();
  injectCSS();
  bind();
  function acceptedTotal() {
    var shipped = Object.keys(APPROVED).length;   /* الـ١٢ المعتمدين المضمّنين في الملف العلني */
    if (!data) return shipped;
    var t = 0;
    (data.policies || []).forEach(function (p) { t += countsOf(p.num).accepted; });
    return Math.max(t, shipped);
  }
  return {
    ensure: ensure, policyBlock: policyBlock, badge: badge, acceptedView: acceptedView,
    mergedFor: mergedFor, mergeInfo: mergeInfo, mergedText: mergedText, mergeBanner: mergeBanner,
    importCard: importCard, counts: countsOf, acceptedTotal: acceptedTotal,
    _data: function () { return data; }, _stateOf: stateOf, _copy: copyText
  };
})();
