/* IPC tracker — «بحث» عام في المحتوى المتاح، من زرار في هيدر التطبيق.
   النطاق (الإصدار الأول):
   - المراجع الرسمية المنشورة: WHO / CDC / GAHAR / وزارات الصحة (sources.json)
   - أسماء المضادات الجنيسة (surv.json) — الاسم بس، من غير أي تصنيف محلي
   - دليل الأسماء التجارية من سجل هيئة الدواء المصرية (brands.json) + المادة الفعالة
   النطاق بعد التوسيع (v3.19.27): كمان تابات التطبيق، وحدات البرنامج، بنك الأسئلة
   (نص السؤال والقسم — الإجابات مش بتتفهرس)، السياسات الموجودة على الجهاز، أوصاف الوظائف،
   والهيكل التنظيمي.
   مستبعد بالكامل: إجابات بنك الأسئلة، معايير الحزم، نماذج المرورات، عناوين المكتبة،
   الاقتراحات، سجلات الصرف والتقييمات، بيانات المرضى، القوى البشرية، وأي رابط خاص.
   الفهرس بيتبني على الجهاز من ملفات التطبيق نفسها — مفيش سيرفر ومفيش فهرس منشور،
   ومفيش أي توسيع لصلاحيات الشاشات اللي المحتوى جاي منها. */
window.IPCSearch = (function () {
  'use strict';
  var state = { q: '', idx: null, loading: false, isOpen: false };
  var root = null, bound = false;
  var MAX = 40;

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function norm(s) {
    s = String(s == null ? '' : s).toLowerCase();
    s = s.replace(/[\u064B-\u0652\u0670\u0640]/g, '');
    s = s.replace(/[\u0623\u0625\u0622\u0671]/g, '\u0627').replace(/\u0649/g, '\u064A').replace(/\u0629/g, '\u0647');
    s = s.replace(/[^\p{L}\p{N} ]+/gu, ' ');
    return s.replace(/\s+/g, ' ').trim();
  }
  function getJSON(f) {
    return fetch(f + '?t=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
  }

  function build() {
    var idx = [];
    var jobs = [];

    /* المراجع الرسمية — قائمة مسموح بها صريحة: لازم يكون للمرجع رابط منشور http(s)،
       ومفيش أي مدخل داخلي (بنك أسئلة البرنامج التدريبي للمستشفى وأمثاله) يدخل الفهرس. */
    jobs.push(getJSON('./sources.json').then(function (j) {
      var items = (j && (j.sources || j.items)) || [];
      items.forEach(function (s) {
        if (!s) return;
        if (!/^https?:\/\//i.test(String(s.url || ''))) return;   /* مرجع منشور بس */
        if (s.id === 'programme') return;                          /* بنك أسئلة المستشفى — داخلي */
        var en = s.lang === 'en';
        var t = (en && s.label_en) ? s.label_en : (s.label || s.label_en || '');
        if (!t) return;
        if (/بنك أسئلة|برنامج تدريبي للمستشفى/.test(t)) return;     /* حماية زيادة بالعنوان */
        idx.push({
          t: t, src: 'المراجع',
          meta: en ? 'مرجع رسمي منشور — English' : 'مرجع رسمي منشور — عربي',
          nav: { screen: 'lib', anchor: 'ref-' + (s.id || '') },
          pri: 1
        });
      });
    }));

    /* أسماء المضادات الجنيسة — الاسم لوحده، من غير تصنيف محلي ولا AWaRe */
    jobs.push(getJSON('./surv.json').then(function (j) {
      var tiers = (j && j.antibiotics && j.antibiotics.tiers) || [];
      var seen = {};
      tiers.forEach(function (t) {
        (t.drugs || []).forEach(function (d) {
          var n = String(d || '').trim();
          if (!n) return;
          var k = norm(n);
          if (seen[k]) return;
          seen[k] = 1;
          idx.push({ t: n, src: 'قائمة المضادات', meta: 'اسم جنيس', nav: { screen: 'abx', view: 'drugs' }, pri: 0 });
        });
      });
    }));

    /* دليل الأسماء التجارية — سجل هيئة الدواء المصرية.
       الليبل بيتكتب من التركيب المسجل نفسه: مادة فعالة واحدة بس لو التركيب مادة واحدة،
       والتركيبات بتتكتب كتركيب مسجل أو كمدخل تركيبة متحقق منه — مفيش استنتاج مادة واحدة لتركيبة. */
    jobs.push(getJSON('./brands.json').then(function (j) {
      ((j && j.rows) || []).forEach(function (b) {
        var n = String((b && b.brand) || '').trim();
        if (!n) return;
        var comp = String((b && b.comp) || '').trim();
        var compShow = comp.replace(/\s*;\s*/g, ' + ');
        if (compShow.length > 90) compShow = compShow.slice(0, 88) + '…';
        var g = String((b && b.g) || '').trim();
        var to = String((b && b.to) || '').trim();
        var meta;
        if (b.b === 'picker' && g) meta = 'المادة الفعالة: ' + g;
        else if (b.b === 'combo' && to) meta = 'تركيبة: ' + to;
        else if (b.b === 'combo_unmatched') meta = 'تركيبة مش مربوطة بمدخل — التركيب المسجل: ' + compShow;
        else meta = 'تركيب مسجل: ' + compShow;
        idx.push({
          t: n, src: 'دليل الأسماء التجارية', meta: meta, extra: comp,
          nav: { screen: 'abx', view: 'brands' }, pri: 2
        });
      });
    }));

    /* تابات التطبيق — عشان البحث يوصّل للشاشة نفسها */
    try {
      Array.prototype.forEach.call(document.querySelectorAll('#tabs [data-screen]'), function (b) {
        var lab = String(b.textContent || '').replace(/\s+/g, ' ').trim();
        if (!lab) return;
        idx.push({ t: lab, src: 'شاشات التطبيق', meta: 'افتح التاب', nav: { screen: b.getAttribute('data-screen') }, pri: 4 });
      });
    } catch (e) {}

    /* وحدات البرنامج التدريبي */
    try {
      var us = (window.IPCTraining && IPCTraining.units) || [];
      us.forEach(function (u) {
        if (!u || !u.t) return;
        idx.push({ t: u.n + '. ' + u.t, src: 'الوحدات', meta: u.d || 'وحدة تدريبية', nav: { screen: 'training', unit: u.id }, pri: 2 });
      });
    } catch (e) {}

    /* بنك الأسئلة — القسم ونص السؤال بس، من غير الإجابة */
    jobs.push(getJSON('./questions.json').then(function (j) {
      var secs = Array.isArray(j) ? j : ((j && j.sections) || []);
      secs.forEach(function (sec) {
        if (!sec) return;
        if (sec.title) idx.push({ t: sec.title, src: 'بنك الأسئلة', meta: 'قسم في البنك', nav: { screen: 'training', bankq: sec.title }, pri: 2 });
        (sec.items || []).forEach(function (it) {
          var q = String((it && (it.question || it.q)) || '').replace(/\s+/g, ' ').trim();
          if (!q) return;
          var short = q.length > 95 ? q.slice(0, 93) + '…' : q;
          idx.push({ t: short, src: 'بنك الأسئلة', meta: sec.title || 'سؤال', extra: q, nav: { screen: 'training', bankq: q.slice(0, 40) }, pri: 2 });
        });
      });
    }));

    /* السياسات — العناوين ونصوص النسخة الحالية من اللي محفوظ على الجهاز.
       اللي مش على الجهاز (مش مسموح للعضو) مش بيتفهرس أصلاً. */
    try {
      var pol = (window.IPCStore && IPCStore.getBlob) ? IPCStore.getBlob('policies') : null;
      ((pol && pol.items) || []).forEach(function (it) {
        if (!it || !it.title) return;
        var body = '';
        try { if (it.versions && it.versions.length) body = String(it.versions[0].body || ''); } catch (e) { body = ''; }
        idx.push({
          t: it.title, src: 'السياسات', meta: it.num ? ('سياسة ' + it.num) : 'سياسة',
          extra: body.slice(0, 4000), nav: { screen: 'pol', policy: it.id }, pri: 1
        });
      });
    } catch (e) {}

    /* أوصاف الوظائف */
    jobs.push(getJSON('./jobs.json').then(function (j) {
      (Array.isArray(j) ? j : []).forEach(function (x) {
        var tt = String((x && x.title) || '').trim();
        if (!tt) return;
        idx.push({ t: tt, src: 'الوصف الوظيفي', meta: String(x.location || ''), extra: String(x.summary || ''), nav: { screen: 'jobs' }, pri: 3 });
      });
    }));

    /* الهيكل التنظيمي — الوحدات الإدارية */
    jobs.push(getJSON('./structure.json').then(function (j) {
      if (!j || !document.querySelector('[data-screen="structure"]')) return;
      (j.departments || []).forEach(function (d) {
        var tt = String((d && (d.name || d.title)) || '').trim();
        if (!tt) return;
        idx.push({ t: tt, src: 'الهيكل التنظيمي', meta: 'قسم في الهيكل', nav: { screen: 'structure' }, pri: 3 });
      });
      (j.nodes || []).forEach(function (n) {
        var tt = String((n && (n.title || n.name)) || '').trim();
        if (!tt) return;
        idx.push({ t: tt, src: 'الهيكل التنظيمي', meta: 'وظيفة في الهيكل', nav: { screen: 'structure' }, pri: 3 });
      });
    }));

    return Promise.all(jobs).then(function () {
      idx.forEach(function (o) { o.nt = norm(o.t); o.n = norm(o.t + ' ' + (o.meta || '') + ' ' + (o.extra || '')); });
      state.idx = idx;
      return idx;
    });
  }

  function search(q) {
    var nq = norm(q);
    if (!nq || nq.length < 2 || !state.idx) return [];
    var tokens = nq.split(' ');
    var out = [];
    state.idx.forEach(function (o) {
      var i, ok = true, sc;
      for (i = 0; i < tokens.length; i++) { if (o.n.indexOf(tokens[i]) < 0) { ok = false; break; } }
      if (!ok) return;
      if (o.nt === nq) sc = 0;
      else if (o.nt.indexOf(nq) === 0) sc = 1;
      else if (o.nt.indexOf(nq) >= 0) sc = 2;
      else sc = 3;
      out.push({ o: o, sc: sc });
    });
    out.sort(function (a, b) {
      if (a.sc !== b.sc) return a.sc - b.sc;
      if (a.o.pri !== b.o.pri) return a.o.pri - b.o.pri;
      return a.o.t.localeCompare(b.o.t, 'ar');
    });
    return out.slice(0, MAX).map(function (x) { return x.o; });
  }

  function go(nav) {
    if (!nav) return;
    close();
    var tab = document.querySelector('[data-screen="' + nav.screen + '"]');
    if (tab) { tab.hidden = false; tab.click(); }
    if (nav.unit) {
      setTimeout(function () { if (window.IPCTraining && IPCTraining.openUnit) IPCTraining.openUnit(nav.unit); }, 420);
      return;
    }
    if (nav.bankq) {
      setTimeout(function () { if (window.IPCTraining && IPCTraining.searchBank) IPCTraining.searchBank(nav.bankq); }, 420);
      return;
    }
    if (nav.policy) {
      setTimeout(function () { if (window.IPCPolicies && IPCPolicies.openPolicy) IPCPolicies.openPolicy(nav.policy); }, 480);
      return;
    }
    if (nav.view) {
      setTimeout(function () {
        var chip = document.querySelector('[data-abx-view="' + nav.view + '"]') ||
                   document.querySelector('[data-lib-g="' + nav.view + '"]');
        if (chip) chip.click();
        window.scrollTo(0, 0);
      }, 420);
      return;
    }
    if (nav.anchor) {
      setTimeout(function () {
        var el = document.getElementById(nav.anchor);
        if (!el) { window.scrollTo(0, 0); return; }
        el.scrollIntoView({ block: 'center' });
        el.style.transition = 'background .25s';
        el.style.background = '#e8f2f1';
        setTimeout(function () { el.style.background = ''; }, 1600);
      }, 520);
    }
  }

  function render() {
    if (!root) return;
    var q = state.q || '';
    var hits = search(q);
    var h = '';
    if (!q) {
      h += '<div class="gs-hint">بيدوّر في: تابات التطبيق، وحدات البرنامج، بنك الأسئلة (نص السؤال والقسم — مش الإجابة)، ' +
        'السياسات اللي على الجهاز، المراجع الرسمية (WHO / CDC / GAHAR / وزارات الصحة)، أسماء المضادات، ' +
        'الأسماء التجارية من سجل هيئة الدواء، أوصاف الوظائف، والهيكل التنظيمي. ' +
        'مفيش إجابات ولا اقتراحات ولا سجلات صرف ولا بيانات مرضى أو قوى بشرية، ومفيش روابط خاصة. ' +
        'الفهرس بيتبني على الجهاز.</div>';
    } else if (q.trim().length < 2) {
      h += '<div class="gs-hint">اكتب حرفين على الأقل.</div>';
    } else if (!state.idx) {
      h += '<div class="gs-hint">بيبني الفهرس…</div>';
    } else if (!hits.length) {
      h += '<div class="gs-hint">مفيش نتيجة لـ «' + esc(q) + '».</div>';
    } else {
      h += '<div class="gs-count">' + (hits.length >= MAX ? 'أكتر من ' + MAX : hits.length) + ' نتيجة</div>';
      h += '<div class="card" style="padding:6px 13px">';
      hits.forEach(function (o, i) {
        h += '<div class="gs-row">' +
          '<div class="gs-r1"><b>' + esc(o.t) + '</b>' +
          '<small>' + esc(o.src) + (o.meta ? ' · ' + esc(o.meta) : '') + '</small></div>' +
          '<button class="btn small gs-go" type="button" data-gs-go="' + i + '">افتح</button></div>';
      });
      h += '</div>';
    }
    root.innerHTML = h;
  }

  function bind() {
    if (bound) return;
    bound = true;
    root = $('gsRoot');
    var inp = $('gsQ');
    if (inp) {
      inp.addEventListener('input', function () {
        state.q = inp.value; render();
      });
      inp.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') close();
      });
    }
    if (root) {
      root.addEventListener('click', function (e) {
        var t = e.target.closest('[data-gs-go]');
        if (!t) return;
        var hits = search(state.q), o = hits[Number(t.getAttribute('data-gs-go'))];
        if (o && o.nav) go(o.nav);
      });
    }
    var x = $('gsX'), b = $('gsBtn');
    if (x) x.addEventListener('click', close);
    if (b) b.addEventListener('click', open);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && state.isOpen) close();
    });
  }

  function open() {
    var panel = $('gsPanel');
    if (!panel) return;
    bind();
    state.isOpen = true;
    panel.hidden = false;
    panel.classList.add('on');
    document.body.classList.add('gs-lock');
    if (!state.idx && !state.loading) {
      state.loading = true;
      render();
      build().then(function () { state.loading = false; render(); });
    } else {
      render();
    }
    var inp = $('gsQ');
    if (inp) { try { inp.focus(); } catch (e) {} }
  }

  function close() {
    var panel = $('gsPanel');
    state.isOpen = false;
    if (panel) { panel.hidden = true; panel.classList.remove('on'); }
    document.body.classList.remove('gs-lock');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bind);
  } else {
    bind();
  }

  return { open: open, close: close, build: build, search: search };
})();
