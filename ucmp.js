/* IPC tracker — مراجعة المحتوى: كل بند في محتوى الوحدات متقارن بالدليل القومي.
   البند ممكن يكون نص (زي الأول) أو {t, v, p, n, x}: v = match|missing|conflict، p = صفحة الدليل، n = ملاحظة المقارنة، x = فيه جزء مش في الدليل. */
window.IPCUcmp = (function () {
  'use strict';
  var UCF = './unit-content.json';
  var data = null, rows = [], filter = 'all', err = '';

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  var LBL = { match: 'مطابق', missing: 'مش موجود في الدليل', conflict: 'مخالف — محتاج قرار أحمد' };
  var CLS = { match: 'ok', missing: 'na', conflict: 'bad' };

  function load() {
    return fetch(UCF + '?t=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { data = j || {}; build(); })
      .catch(function (e) { err = 'مش قادر أقرا محتوى الوحدات: ' + String(e && e.message || e); });
  }
  function build() {
    rows = [];
    Object.keys(data).forEach(function (uid) {
      var u = data[uid] || {};
      (u.blocks || []).forEach(function (b) {
        (b.items || []).forEach(function (x) {
          if (typeof x === 'string' || !x || !x.v) return;
          rows.push({ unit: uid, ut: u.title || uid, sec: b.h || '', t: x.t || '', v: x.v, p: x.p || '', n: x.n || '', x: !!x.x });
        });
      });
    });
  }
  function counts() {
    var c = { all: rows.length, match: 0, missing: 0, conflict: 0, extra: 0 };
    rows.forEach(function (r) { c[r.v] = (c[r.v] || 0) + 1; if (r.x) c.extra++; });
    return c;
  }
  function shown() {
    if (filter === 'all') return rows;
    if (filter === 'extra') return rows.filter(function (r) { return r.x; });
    return rows.filter(function (r) { return r.v === filter; });
  }

  function render() {
    var root = $('ucmpRoot'); if (!root) return;
    var c = counts(), list = shown();
    var h = '<div class="card sv-block"><div class="sv-bh">مراجعة المحتوى مقابل الدليل</div>' +
      '<div class="hint">كل بند جاي من شرح أحمد متقارن بنص الدليل القومي: مطابق، أو مش موجود، أو مخالف. البند المخالف مايتشالش ولا يتعدل لوحده — بيفضل مكانه ومعلّم لحد ما أحمد يقرر.</div>' +
      '<div class="sv-tbl" style="margin-top:8px">' +
      '<div class="sv-tr"><span>بنود متقارنة</span><span class="num">' + c.all + '</span></div>' +
      '<div class="sv-tr"><span>مطابق</span><span class="num">' + c.match + '</span></div>' +
      '<div class="sv-tr"><span>مش موجود في الدليل</span><span class="num">' + c.missing + '</span></div>' +
      '<div class="sv-tr"><span>مخالف (محتاج قرار)</span><span class="num">' + c.conflict + '</span></div>' +
      '<div class="sv-tr"><span>فيه جزء مش في الدليل</span><span class="num">' + c.extra + '</span></div></div>';
    if (err) h += '<div class="hint" style="color:#b45309;margin-top:6px">' + esc(err) + '</div>';
    h += '</div>';

    var chips = [['all', 'الكل (' + c.all + ')'], ['conflict', 'مخالف (' + c.conflict + ')'], ['missing', 'مش موجود (' + c.missing + ')'], ['extra', 'فيه جزء مش في الدليل (' + c.extra + ')'], ['match', 'مطابق (' + c.match + ')']];
    h += '<div class="chips" style="margin-bottom:8px">' + chips.map(function (k) {
      return '<button class="chip-btn' + (filter === k[0] ? ' on' : '') + '" type="button" data-ucmp-f="' + k[0] + '">' + esc(k[1]) + '</button>';
    }).join('') + '</div>';

    if (!list.length) {
      h += '<div class="card sv-block"><div class="hint">' + (rows.length ? 'مفيش بنود في التصنيف ده.' : 'مفيش بنود متقارنة لسه.') + '</div></div>';
    }
    list.forEach(function (r) {
      h += '<div class="card sv-block"><div class="hint" style="margin-bottom:4px">' + esc(r.ut) + ' · ' + esc(r.sec) + '</div>' +
        '<div class="fr-nm" style="margin-bottom:6px">' + esc(r.t) + '</div>' +
        '<div><span class="fr-bdg ' + CLS[r.v] + '">' + esc(LBL[r.v] || r.v) + '</span>' +
        (r.x ? '<span class="fr-bdg na">فيه جزء مش في الدليل</span>' : '') +
        (r.p ? '<span class="fr-bdg pg">' + esc(r.p) + '</span>' : '') + '</div>' +
        (r.n ? '<div class="fr-meta">' + esc(r.n) + '</div>' : '') + '</div>';
    });
    root.innerHTML = h;
  }

  function bind() {
    if (bind.done) return;
    bind.done = true;
    document.addEventListener('click', function (e) {
      var t = e.target.closest ? e.target.closest('[data-ucmp-f]') : null;
      if (!t) return;
      filter = t.getAttribute('data-ucmp-f'); render();
    });
  }


  /* الزرار يظهر للمشرف بس. */
  function reveal() {
    try {
      var m = window.IPCCloud && IPCCloud.member && IPCCloud.member();
      var b = document.getElementById('nav-ucmp');
      if (b && m && m.status === 'active' && m.role === 'admin') b.style.display = '';
    } catch (e) {}
  }
  window.addEventListener('ipc-auth', reveal);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', reveal);
  else setTimeout(reveal, 900);
  return { init: function () { bind(); render(); return load().then(render); }, reload: function () { return load().then(render); } };
})();
