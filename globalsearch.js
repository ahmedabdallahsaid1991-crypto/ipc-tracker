/* IPC tracker — «بحث» في المحتوى المتاح في التطبيق نفسه.
   النطاق: بنك الأسئلة، المراجع، عناوين المكتبة (بدون روابط)، قائمة المضادات، دليل الأسماء التجارية،
   معايير الحزم، عناوين نماذج المرورات.
   مستبعد تماماً: السياسات، الاقتراحات، سجلات الصرف والتقييمات، بيانات المرضى، القوى البشرية، وأي رابط خاص.
   الفهرس بيتبني على الجهاز من الملفات المحمّلة — مفيش سيرفر ومفيش فهرس منشور. */
window.IPCSearch = (function () {
  'use strict';
  var state = { q: '', idx: null, loading: false };
  var root = null, bound = false;

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function norm(s) {
    s = String(s == null ? '' : s).toLowerCase();
    s = s.replace(/[\u064B-\u0652\u0670\u0640]/g, '');
    s = s.replace(/[\u0623\u0625\u0622\u0671]/g, '\u0627').replace(/\u0649/g, '\u064A').replace(/\u0629/g, '\u0647');
    s = s.replace(/[^\p{L}\p{N} ]+/gu, ' ');
    return s.replace(/\s+/g, ' ').trim();
  }
  function add(idx, o) { if (o && o.t) idx.push(o); }

  function build() {
    var idx = [];
    var jobs = [];
    jobs.push(fetch('./questions.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (j) {
      var items = (j && (j.items || j.questions)) || [];
      items.forEach(function (q) {
        var txt = q.q || q.text || q.question || '';
        add(idx, { t: txt, src: 'بنك الأسئلة', meta: q.section || q.sec || '', go: ['training', 'bank'] });
      });
    }).catch(function () {}));
    jobs.push(fetch('./sources.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (j) {
      var items = (j && (j.items || j.sources)) || [];
      items.forEach(function (s) {
        var txt = s.label || s.title || s.name || '';
        add(idx, { t: txt, src: 'المراجع', meta: s.lang || '', go: ['training', 'refs'] });
      });
    }).catch(function () {}));
    jobs.push(fetch('./surv.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (j) {
      var tiers = (j && j.antibiotics && j.antibiotics.tiers) || [];
      tiers.forEach(function (t) {
        (t.drugs || []).forEach(function (d) {
          add(idx, { t: d, src: 'قائمة المضادات', meta: t.label + ' — ' + t.tier, go: ['abx', 'drugs'] });
        });
      });
    }).catch(function () {}));
    jobs.push(fetch('./brands.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (j) {
      ((j && j.rows) || []).forEach(function (b) {
        add(idx, { t: b.brand, src: 'دليل الأسماء التجارية', meta: 'مدخل الصرف: ' + (b.to || b.g || '—'), go: ['abx', 'brands'] });
      });
    }).catch(function () {}));
    jobs.push(fetch('./bundlepat.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (j) {
      ((j && j.types) || []).forEach(function (ty) {
        (ty.crit || []).forEach(function (c) { add(idx, { t: c, src: 'معايير الحزم', meta: ty.t, go: ['bpat', ''] }); });
        (ty.blocks || []).forEach(function (bl) {
          (bl.crit || []).forEach(function (c) { add(idx, { t: c, src: 'معايير الحزم', meta: bl.t, go: ['bpat', ''] }); });
        });
      });
    }).catch(function () {}));
    jobs.push(fetch('./rounds.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (j) {
      Object.keys(j || {}).forEach(function (k) {
        var g = j[k];
        if (!g || !g.sections) return;
        add(idx, { t: g.title || k, src: 'نماذج المرورات', meta: 'استمارة', go: ['rounds', ''] });
        g.sections.forEach(function (s) { add(idx, { t: s.t, src: 'نماذج المرورات', meta: g.title || '', go: ['rounds', ''] }); });
      });
    }).catch(function () {}));
    return Promise.all(jobs).then(function () {
      idx.forEach(function (o) { o.n = norm(o.t + ' ' + (o.meta || '')); });
      state.idx = idx;
      return idx;
    });
  }

  function results(q) {
    var nq = norm(q);
    if (!nq || !state.idx) return [];
    var out = [];
    state.idx.forEach(function (o) {
      if (o.n.indexOf(nq) >= 0) out.push(o);
    });
    return out.slice(0, 40);
  }

  function go(screen, view) {
    var tab = document.querySelector('[data-screen="' + screen + '"]');
    if (tab) { tab.hidden = false; tab.click(); }
    if (!view) return;
    setTimeout(function () {
      var chip = document.querySelector('[data-abx-view="' + view + '"]') || document.querySelector('[data-tr-nav="' + view + '"]');
      if (chip) chip.click();
    }, 400);
  }

  function render() {
    if (!root) return;
    var q = state.q || '';
    var hits = results(q);
    var h = '<div class="card" style="padding:12px 13px"><b>بحث</b>' +
      '<div class="rn-hint">بيدوّر في المحتوى المتاح في التطبيق: بنك الأسئلة، المراجع، عناوين المكتبة، قائمة المضادات، دليل الأسماء التجارية، معايير الحزم، ونماذج المرورات. ' +
      'مفيش سياسات ولا اقتراحات ولا أي سجل مرضى أو صرف، ومفيش روابط خاصة. الفهرس بيتبني على الجهاز.</div>' +
      '<div class="abx-f" style="margin-top:10px"><input type="text" data-gs-q value="' + esc(q) + '" placeholder="اكتب كلمة…"></div>';
    if (!state.idx) h += '<div class="rn-hint">' + (state.loading ? 'بيبني الفهرس…' : '') + '</div>';
    if (q) h += '<div class="rn-hint">' + (hits.length ? hits.length + ' نتيجة' : 'مفيش نتيجة') + '</div>';
    h += '</div>';
    if (q && hits.length) {
      h += '<div class="card" style="padding:12px 13px">';
      hits.forEach(function (o, i) {
        h += '<div style="padding:8px 0;border-bottom:1px solid #eef3f2"><div style="display:flex;justify-content:space-between;gap:8px;align-items:flex-start">' +
          '<div style="flex:1"><b style="font-size:12.5px">' + esc(o.t) + '</b>' +
          '<div class="small muted">' + esc(o.src) + (o.meta ? ' · ' + esc(o.meta) : '') + '</div></div>' +
          '<button class="btn small" type="button" data-gs-go="' + i + '">افتح</button></div></div>';
      });
      h += '</div>';
    }
    root.innerHTML = h;
  }

  function bind() {
    if (!root || bound) return;
    bound = true;
    root.addEventListener('input', function (e) {
      var el = e.target;
      if (el.hasAttribute && el.hasAttribute('data-gs-q')) {
        state.q = el.value; render();
        var again = document.querySelector('[data-gs-q]');
        if (again) { again.focus(); try { again.setSelectionRange(again.value.length, again.value.length); } catch (x) {} }
      }
    });
    root.addEventListener('click', function (e) {
      var t = e.target.closest('[data-gs-go]');
      if (!t) return;
      var hits = results(state.q), o = hits[Number(t.getAttribute('data-gs-go'))];
      if (o && o.go) go(o.go[0], o.go[1]);
    });
  }

  function open() {
    root = $('gsRoot');
    if (!root) return;
    bind();
    if (!state.idx && !state.loading) { state.loading = true; build().then(function () { state.loading = false; render(); }); }
    render();
  }
  return { open: open, build: build, results: results };
})();
