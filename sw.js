/* IPC tracker — كاش عشان التطبيق يفتح من غير شبكة في القسم.
   الشبكة الأول دايمًا، والكاش بديل لما مفيش نت. */
var CACHE = 'ipc-tracker-202612271615';
var SHELL = ['./', './index.html', './store.js', './qa.js', './open.js', './additions.js', './dash.js', './answers.json', './training.js', './exam.js', './questions.json', './bank-extra.json', './sources.json', './structure.js', './structure.json', './orientation.js', './facreg.js', './fac-seed.json', './slides.js', './slides/index.json', './ucmp.js', './surv.json', './orgs.json', './jobs.js', './jobs.json', './plans.js', './library.js', './policies.js',
  './therapy.js', './amrdb.js', './amr-db.json', './restricted.js', './suggestions.js', './abx.js', './delete.js', './actions.js', './status.js', './gov.js', './packrates.js', './serology.js', './xlsx.js', './xlsxw.js', './register.js', './rounds.js', './formd.js', './survforms.js', './handeval.js', './legacy.js', './monthly.js', './monthly.json', './rounds.json', './unit-content.json', './uc/index.json', './decks.json', './mind/index.json', './mind/maps/index.json', './manifest.json', './build.json', './policy-refs.json', './icon.svg', './icon-32.png', './icon-48.png', './icon-96.png', './icon-180.png', './icon-192.png', './icon-512.png', './icon-maskable-512.png', './icon-maskable.svg', './admin.js', './auth.js', './cloud.js', './firebase-config.js', './hygiene.js', './care.js', './iso.js', './isoassess.js', './isopat.js', './bundlepat.js', './bundlepat.json', './brands.json', './globalsearch.js', './headteam.js', './headteam-icms.js', './headteam-data.js', './exportall.js', './packfrombundle.js', './formd.json'];

self.addEventListener('install', function (e) {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return c.addAll(SHELL).catch(function () {}).then(function () {
      /* صور العروض: بنقرا المانيفست وبنكاش كل سلايد عشان تشتغل أوفلاين من غير ما تفتحها الأول. */
      return fetch('./slides/index.json', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
        var units = (j && j.units) || {}, urls = [];
        Object.keys(units).forEach(function (u) {
          var m = units[u], n = (typeof m === 'number') ? m : (parseInt(m && m.count, 10) || 0);
          if (m && m.parts) {
            var np = parseInt(m.parts, 10) || 0;
            for (var k = 1; k <= np; k++) urls.push('./slides/' + encodeURIComponent(u) + '-' + k + '.json');
            return;
          }
          if (m && m.json) { urls.push('./slides/' + encodeURIComponent(u) + '.json'); return; }
          for (var i = 1; i <= n; i++) urls.push('./slides/' + encodeURIComponent(u) + '/p-' + (i < 10 ? '0' : '') + i + '.jpg');
        });
        return Promise.all(urls.map(function (x) { return c.add(x).catch(function () {}); }));
      }).catch(function () {});
    });
  }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  /* ملفات العروض (PPTX) بتيجي من إصدارات GitHub برّه الموقع: مابنكاشهاش خالص
     عشان كاش التطبيق مايتضخّمش بمئات الميجا. الفهرس والصور المصغّرة بس هما اللي بيتكاشو. */
  try {
    var u = new URL(req.url);
    if (u.origin !== self.location.origin) return;
    if (/\.pptx?$/i.test(u.pathname)) return;
  } catch (err) {}
  e.respondWith(
    fetch(req).then(function (res) {
      /* بنكاش الردود الناجحة بس. قبل كده كان بيخزّن أي رد — وصفحة 404 بتيجي HTML،
         فلو ملف JS ردّ 404 بيتخزّن HTML مكانه ويفضل بايظ على الجهاز للأبد. */
      if (res && res.ok) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put(req, copy).catch(function () {}); }).catch(function () {});
      }
      return res;
    }).catch(function () {
      /* بديل الكاش. صفحة index.html بديل للتنقّل بس — لو حطّيناها بدل صورة أو ملف
         ناقص، المتصفح بياخد HTML مكان الصورة وتطلع فاضية. */
      return caches.match(req).then(function (m) {
        if (m) return m;
        if (req.mode === 'navigate') return caches.match('./index.html');
        return Response.error();
      });
    })
  );
});
