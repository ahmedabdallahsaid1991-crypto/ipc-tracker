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
