/* تحسينات عرض فقط: تحويل الجداول لكروت على الفون (إضافة data-label من صف العناوين).
   مش بيغيّر أي بيانات أو وظيفة. */
(function () {
  'use strict';
  function labelTables(root) {
    var tables = (root || document).querySelectorAll('table');
    for (var i = 0; i < tables.length; i++) {
      var t = tables[i];
      if (t.getAttribute('data-carded') === '1') continue;
      var head = t.querySelector('thead tr');
      var ths = head ? head.querySelectorAll('th') : [];
      if (!ths.length) continue;
      var names = [];
      for (var j = 0; j < ths.length; j++) names.push((ths[j].textContent || '').trim());
      var rows = t.querySelectorAll('tbody tr');
      for (var r = 0; r < rows.length; r++) {
        var tds = rows[r].children;
        for (var c = 0; c < tds.length; c++) {
          if (!tds[c].hasAttribute('data-label')) tds[c].setAttribute('data-label', names[c] || '');
        }
      }
      t.classList.add('cards');
      t.setAttribute('data-carded', '1');
    }
  }
  function run() {
    labelTables(document);
    try {
      var t = null;
      new MutationObserver(function () {
        clearTimeout(t);
        t = setTimeout(function () { labelTables(document); }, 200);
      }).observe(document.body, { childList: true, subtree: true });
    } catch (e) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
  else run();
})();

/* ---------- شريط سفلي من صف واحد على الفون: ٤ مجموعات + «المزيد» ----------
   عرض فقط: بيضيف زر «المزيد» وبيقصّر لابل «المسح الميداني» لـ«الميداني» على الشريط،
   وباقي المجموعات بتظهر في شيت «المزيد». أسماء المجموعات في الشاشات زي ما هي. */
(function () {
  'use strict';
  var MORE = ['abx', 'rec', 'org', 'admin', 'sugg'];
  var SHORT = { field: 'الميداني' };

  function decorate() {
    var g = document.getElementById('gnav');
    if (!g) return;
    var btns = g.querySelectorAll('button[data-group]');
    for (var i = 0; i < btns.length; i++) {
      var id = btns[i].getAttribute('data-group');
      if (MORE.indexOf(id) >= 0) btns[i].setAttribute('data-pv-hide', '1');
      else btns[i].removeAttribute('data-pv-hide');
      if (SHORT[id]) btns[i].setAttribute('data-short', SHORT[id]);
      else btns[i].removeAttribute('data-short');
    }
    if (!g.querySelector('#pvMoreBtn')) {
      var b = document.createElement('button');
      b.type = 'button';
      b.id = 'pvMoreBtn';
      b.textContent = 'المزيد';
      b.setAttribute('aria-haspopup', 'true');
      b.setAttribute('aria-expanded', 'false');
      b.addEventListener('click', function (e) { e.stopPropagation(); openSheet(); });
      g.appendChild(b);
    }
    syncMore();
  }

  function syncMore() {
    var btn = document.getElementById('pvMoreBtn');
    if (!btn) return;
    var on = false;
    for (var i = 0; i < MORE.length; i++) {
      var b = document.querySelector('#gnav button[data-group="' + MORE[i] + '"]');
      if (b && b.classList.contains('on')) on = true;
    }
    btn.classList.toggle('pv-on', on);
  }

  function closeSheet() {
    var s = document.getElementById('pvMoreSheet'), k = document.getElementById('pvMoreBack');
    if (k) k.remove();
    if (s) s.remove();
    var btn = document.getElementById('pvMoreBtn');
    if (btn) { btn.classList.remove('pv-open'); btn.setAttribute('aria-expanded', 'false'); }
  }

  function openSheet() {
    if (document.getElementById('pvMoreSheet')) { closeSheet(); return; }
    var back = document.createElement('div');
    back.id = 'pvMoreBack';
    back.className = 'pv-more-back';
    back.addEventListener('click', closeSheet);
    document.body.appendChild(back);

    var sheet = document.createElement('div');
    sheet.id = 'pvMoreSheet';
    sheet.className = 'pv-more-sheet';
    sheet.setAttribute('role', 'dialog');
    sheet.setAttribute('aria-label', 'المزيد من الأقسام');
    var h = document.createElement('div');
    h.className = 'pv-more-h';
    h.textContent = 'المزيد';
    sheet.appendChild(h);
    for (var i = 0; i < MORE.length; i++) {
      (function (id) {
        var src = document.querySelector('#gnav button[data-group="' + id + '"]');
        if (!src) return;
        var r = document.createElement('button');
        r.type = 'button';
        r.className = 'pv-more-row' + (src.classList.contains('on') ? ' on' : '');
        var t = document.createElement('span');
        t.textContent = (src.textContent || '').trim();
        var c = document.createElement('span');
        c.className = 'pv-chev';
        c.textContent = '‹';
        r.appendChild(t); r.appendChild(c);
        r.addEventListener('click', function () {
          closeSheet();
          var live = document.querySelector('#gnav button[data-group="' + id + '"]');
          if (live) live.click();
        });
        sheet.appendChild(r);
      })(MORE[i]);
    }
    document.body.appendChild(sheet);
    var btn = document.getElementById('pvMoreBtn');
    if (btn) { btn.classList.add('pv-open'); btn.setAttribute('aria-expanded', 'true'); }
  }

  function start() {
    decorate();
    try {
      new MutationObserver(function () { decorate(); })
        .observe(document.getElementById('gnav'), { childList: true });
    } catch (e) {}
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeSheet(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
