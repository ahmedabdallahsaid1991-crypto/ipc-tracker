/* IPC tracker — «العرض المبسط» لكل وحدة تدريب: صور PNG في slides/<unitId>/p-01.png …
   العدد والتوت لاين بيتقروا من slides/index.json:
     { "units": { "<unitId>": { "count": 12, "outline": [ { "t": "المقدمة", "n": 1 } ] } } }
   العرض بيتقلب بالسحب، والتوت لاين بينقلك لأول سلايد في أي قسم، وكله بيشتغل أوفلاين. */
window.IPCSlides = (function () {
  'use strict';
  var MAN = './slides/index.json';
  var KEY = 'ipc.slides.last.';
  var man = null, loading = null, cur = { unit: '', urls: [], i: 1, outline: null };

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }

  function load() {
    if (man) return Promise.resolve(man);
    if (loading) return loading;
    loading = fetch(MAN + '?t=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .catch(function () { return null; })
      .then(function (j) { man = (j && j.units) || {}; loading = null; return man; });
    return loading;
  }
  function metaOf(u) { return (man && man[u]) || null; }
  function countOf(u) { var x = metaOf(u); if (!x) return 0; return (typeof x === 'number') ? x : (parseInt(x.count, 10) || 0); }
  function pad(i) { return (i < 10 ? '0' : '') + i; }
  function urlsOf(u) { var n = countOf(u), a = []; for (var i = 1; i <= n; i++) a.push('./slides/' + encodeURIComponent(u) + '/p-' + pad(i) + '.png'); return a; }
  function lastOf(u) { var n = countOf(u), v = 0; try { v = parseInt(localStorage.getItem(KEY + u) || '0', 10) || 0; } catch (e) {} if (v > n) v = n; if (v < 0) v = 0; return v; }
  function setLast(u, i) { try { localStorage.setItem(KEY + u, String(i)); } catch (e) {} }

  /* التوت لاين: [{t: العنوان, n: رقم أول سلايد في القسم}] — مرتّب ومحدود بعدد السلايدات. */
  function outlineOf(u) {
    var x = metaOf(u), o = (cur.outline && cur.unit === u) ? cur.outline : ((x && x.outline) || []);
    var n = (cur.outline && cur.unit === u && cur.urls.length) ? cur.urls.length : countOf(u);
    return o.map(function (it) {
      return { t: String(it.t || it.title || ''), n: parseInt(it.n || it.slide || 0, 10) || 0 };
    }).filter(function (it) { return it.t && it.n >= 1 && it.n <= n; })
      .sort(function (a, b) { return a.n - b.n; });
  }
  function secAt(u, i) {
    var o = outlineOf(u), k = -1;
    for (var j = 0; j < o.length; j++) if (o[j].n <= i) k = j;
    if (k < 0) return null;
    return { idx: k, t: o[k].t, n: o[k].n, items: o };
  }

  function card(u) {
    var n = countOf(u);
    if (!n) return '<div class="card tr-block"><div class="tr-bh">العرض المبسط</div>' +
      '<div class="hint">العرض لسه.</div></div>';
    var last = lastOf(u), o = outlineOf(u);
    return '<div class="card tr-block"><div class="tr-bh">العرض المبسط <small style="font-weight:400;color:#6b7b84">' + n + ' سلايد' + (o.length ? ' · ' + o.length + ' قسم' : '') + '</small></div>' +
      '<button class="btn btn-primary" type="button" data-sl-open="' + esc(u) + '" style="width:100%">' +
      (last ? 'كمّل العرض' : 'افتح العرض') + '</button>' +
      '<div class="hint" data-sl-hint="' + esc(u) + '" style="margin-top:8px">' +
      (last ? ('آخر سلايد فتحته: ' + last + ' من ' + n) : 'العرض بيتقلب بالسحب، وبيشتغل من غير نت بعد أول فتح.') + '</div></div>';
  }

  function ensure() {
    if ($('slOv')) return;
    var d = document.createElement('div');
    d.id = 'slOv';
    d.setAttribute('style', 'position:fixed;inset:0;z-index:9999;background:#0b1b21;display:none;flex-direction:column');
    d.innerHTML =
      '<div style="display:flex;align-items:center;gap:8px;padding:10px 12px;color:#eaf2f4">' +
        '<button type="button" id="slX" style="min-width:46px;min-height:46px;border:0;border-radius:12px;background:#16333c;color:#eaf2f4;font-size:18px;font-family:inherit">✕</button>' +
        '<button type="button" id="slMenu" style="min-height:46px;padding:0 12px;border:0;border-radius:12px;background:#16333c;color:#eaf2f4;font-family:inherit;font-size:13px">☰ التوت لاين</button>' +
        '<span id="slCnt" dir="ltr" style="margin-inline-start:auto;font-size:13px;font-family:inherit"></span>' +
      '</div>' +
      '<div id="slSecBar" style="padding:0 14px 8px;color:#8fb3bd;font-size:12px;font-family:inherit;display:none"></div>' +
      '<div id="slBox" style="flex:1;display:flex;align-items:center;justify-content:center;overflow:hidden;position:relative">' +
        '<img id="slImg" alt="" draggable="false" style="max-width:100%;max-height:100%;object-fit:contain;user-select:none">' +
      '</div>' +
      '<div style="display:flex;gap:10px;padding:12px 14px 18px">' +
        '<button type="button" id="slPrev" style="flex:1;min-height:52px;border:0;border-radius:14px;background:#16333c;color:#eaf2f4;font-family:inherit;font-size:15px">السابق</button>' +
        '<button type="button" id="slNext" style="flex:1;min-height:52px;border:0;border-radius:14px;background:#0f766e;color:#fff;font-family:inherit;font-size:15px">التالي</button>' +
      '</div>' +
      '<div id="slDr" style="display:none;position:absolute;inset:0;background:rgba(6,20,25,.72);z-index:2">' +
        '<div style="position:absolute;inset-inline:0;bottom:0;max-height:78%;background:#0f242b;border-radius:18px 18px 0 0;display:flex;flex-direction:column">' +
          '<div style="display:flex;align-items:center;padding:12px 14px;border-bottom:1px solid #1d3d47">' +
            '<b style="color:#eaf2f4;font-family:inherit;font-size:14px">أقسام الوحدة</b>' +
            '<button type="button" id="slDrX" style="margin-inline-start:auto;min-width:40px;min-height:40px;border:0;border-radius:10px;background:#16333c;color:#eaf2f4;font-size:16px;font-family:inherit">✕</button>' +
          '</div>' +
          '<div id="slDrList" style="overflow:auto;padding:8px 10px 16px"></div>' +
        '</div>' +
      '</div>';
    document.body.appendChild(d);
    $('slX').addEventListener('click', close);
    $('slPrev').addEventListener('click', function () { go(cur.i - 1); });
    $('slNext').addEventListener('click', function () { go(cur.i + 1); });
    $('slMenu').addEventListener('click', function () { var dr = $('slDr'); dr.style.display = (dr.style.display === 'none' ? 'block' : 'none'); });
    $('slDrX').addEventListener('click', function () { $('slDr').style.display = 'none'; });
    $('slDr').addEventListener('click', function (e) { if (e.target === $('slDr')) $('slDr').style.display = 'none'; });
    $('slDrList').addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-sl-go]') : null;
      if (!b) return;
      $('slDr').style.display = 'none';
      go(parseInt(b.getAttribute('data-sl-go'), 10) || 1);
    });
    var box = $('slBox'), sx = 0, sy = 0;
    box.addEventListener('touchstart', function (e) { var t = e.touches[0]; sx = t.clientX; sy = t.clientY; }, { passive: true });
    box.addEventListener('touchend', function (e) {
      var t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) go(cur.i + (dx < 0 ? 1 : -1));
    }, { passive: true });
  }

  function drawOutline() {
    var o = outlineOf(cur.unit), s = secAt(cur.unit, cur.i), list = $('slDrList'), bar = $('slSecBar');
    if (!o.length) {
      list.innerHTML = '<div style="color:#9fbfc8;font-family:inherit;font-size:13px;padding:12px 6px">مفيش توت لاين للوحدة دي.</div>';
      bar.style.display = 'none';
      return;
    }
    list.innerHTML = o.map(function (it, k) {
      var on = s && s.idx === k;
      return '<button type="button" data-sl-go="' + it.n + '" style="display:flex;align-items:center;gap:10px;width:100%;text-align:start;min-height:48px;padding:10px 12px;margin-bottom:6px;border:0;border-radius:12px;font-family:inherit;font-size:13.5px;' +
        (on ? 'background:#0f766e;color:#fff' : 'background:#14343d;color:#dfeef1') + '">' +
        '<span style="min-width:26px;height:26px;border-radius:99px;background:rgba(255,255,255,.14);display:inline-flex;align-items:center;justify-content:center;font-size:11.5px">' + it.n + '</span>' +
        '<span>' + esc(it.t) + '</span></button>';
    }).join('');
    if (s) { bar.style.display = 'block'; bar.textContent = 'القسم: ' + s.t; }
    else { bar.style.display = 'none'; }
  }

  function show() {
    var a = cur.urls;
    $('slImg').src = a[cur.i - 1] || '';
    $('slCnt').textContent = cur.i + ' / ' + a.length;
    var nx = a[cur.i]; if (nx) { var im = new Image(); im.src = nx; }
    setLast(cur.unit, cur.i);
    drawOutline();
  }
  function go(i) {
    if (i < 1) i = 1;
    if (i > cur.urls.length) i = cur.urls.length;
    if (i === cur.i) return;
    cur.i = i; show();
  }
  /* open(unitId, urls?, outline?) — urls/outline اختياريين للاختبار أو لعرض من مصدر تاني. */
  function open(u, override, outline) {
    return load().then(function () {
      ensure();
      var list = override || urlsOf(u);
      if (!list.length) return;
      $('slDr').style.display = 'none';
      cur = { unit: u, urls: list, i: Math.max(1, Math.min(list.length, lastOf(u) || 1)), outline: outline || null };
      $('slOv').style.display = 'flex';
      document.documentElement.style.overflow = 'hidden';
      show();
    });
  }
  function close() {
    var ov = $('slOv'); if (ov) ov.style.display = 'none';
    document.documentElement.style.overflow = '';
    var h = document.querySelector('[data-sl-hint="' + cur.unit + '"]');
    if (h) { var n = countOf(cur.unit); h.textContent = 'آخر سلايد فتحته: ' + cur.i + ' من ' + n; }
    var b = document.querySelector('[data-sl-open="' + cur.unit + '"]');
    if (b) b.textContent = 'كمّل العرض';
  }

  document.addEventListener('click', function (e) {
    var t = e.target.closest ? e.target.closest('[data-sl-open]') : null;
    if (!t) return;
    open(t.getAttribute('data-sl-open'));
  });

  load();
  return { load: load, card: card, open: open, close: close, count: countOf, outline: outlineOf };
})();
