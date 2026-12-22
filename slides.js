/* IPC tracker — «العرض المبسط» لكل وحدة تدريب: صور PNG في slides/<unitId>/p-01.png …
   العدد بيتقري من slides/index.json، والعرض بيتقلب بالسحب ويفتح أوفلاين من كاش الـservice worker. */
window.IPCSlides = (function () {
  'use strict';
  var MAN = './slides/index.json';
  var KEY = 'ipc.slides.last.';
  var man = null, loading = null, cur = { unit: '', urls: [], i: 1 };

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
  function countOf(u) { var x = man && man[u]; if (!x) return 0; return (typeof x === 'number') ? x : (parseInt(x.count, 10) || 0); }
  function pad(i) { return (i < 10 ? '0' : '') + i; }
  function urlsOf(u) { var n = countOf(u), a = []; for (var i = 1; i <= n; i++) a.push('./slides/' + encodeURIComponent(u) + '/p-' + pad(i) + '.png'); return a; }
  function lastOf(u) { var n = countOf(u), v = 0; try { v = parseInt(localStorage.getItem(KEY + u) || '0', 10) || 0; } catch (e) {} if (v > n) v = n; if (v < 0) v = 0; return v; }
  function setLast(u, i) { try { localStorage.setItem(KEY + u, String(i)); } catch (e) {} }

  function card(u) {
    var n = countOf(u);
    if (!n) return '<div class="card tr-block"><div class="tr-bh">العرض المبسط</div>' +
      '<div class="hint">العرض لسه.</div></div>';
    var last = lastOf(u);
    return '<div class="card tr-block"><div class="tr-bh">العرض المبسط <small style="font-weight:400;color:#6b7b84">' + n + ' سلايد</small></div>' +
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
    d.innerHTML = '<div style="display:flex;align-items:center;gap:8px;padding:10px 12px;color:#eaf2f4">' +
      '<button type="button" id="slX" style="min-width:46px;min-height:46px;border:0;border-radius:12px;background:#16333c;color:#eaf2f4;font-size:18px;font-family:inherit">✕</button>' +
      '<span id="slCnt" style="margin-inline-start:auto;font-size:13px;font-family:inherit"></span></div>' +
      '<div id="slBox" style="flex:1;display:flex;align-items:center;justify-content:center;overflow:hidden">' +
      '<img id="slImg" alt="" draggable="false" style="max-width:100%;max-height:100%;object-fit:contain;user-select:none"></div>' +
      '<div style="display:flex;gap:10px;padding:12px 14px 18px">' +
      '<button type="button" id="slPrev" style="flex:1;min-height:52px;border:0;border-radius:14px;background:#16333c;color:#eaf2f4;font-family:inherit;font-size:15px">السابق</button>' +
      '<button type="button" id="slNext" style="flex:1;min-height:52px;border:0;border-radius:14px;background:#0f766e;color:#fff;font-family:inherit;font-size:15px">التالي</button>' +
      '</div>';
    document.body.appendChild(d);
    $('slX').addEventListener('click', close);
    $('slPrev').addEventListener('click', function () { go(cur.i - 1); });
    $('slNext').addEventListener('click', function () { go(cur.i + 1); });
    var box = $('slBox'), sx = 0, sy = 0;
    box.addEventListener('touchstart', function (e) { var t = e.touches[0]; sx = t.clientX; sy = t.clientY; }, { passive: true });
    box.addEventListener('touchend', function (e) {
      var t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) go(cur.i + (dx < 0 ? 1 : -1));
    }, { passive: true });
  }

  function show() {
    var a = cur.urls;
    $('slImg').src = a[cur.i - 1] || '';
    $('slCnt').textContent = cur.i + ' / ' + a.length;
    var nx = a[cur.i]; if (nx) { var im = new Image(); im.src = nx; }
    setLast(cur.unit, cur.i);
  }
  function go(i) {
    if (i < 1) i = 1;
    if (i > cur.urls.length) i = cur.urls.length;
    if (i === cur.i) return;
    cur.i = i; show();
  }
  function open(u, override) {
    return load().then(function () {
      ensure();
      var list = override || urlsOf(u);
      if (!list.length) return;
      cur = { unit: u, urls: list, i: Math.max(1, Math.min(list.length, lastOf(u) || 1)) };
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

  /* الشاشة بترسم بعد ما المانيفست يوصل، فبنرجّع كارت «العرض لسه» لحد ما يتحمّل. */
  load();
  return { load: load, card: card, open: open, close: close, count: countOf };
})();
