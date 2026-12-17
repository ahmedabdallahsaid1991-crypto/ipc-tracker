/* IPC tracker — مراجعة المرورات القديمة اللي على الجهاز قبل أي رفع للسيرفر.
   مفيش أي رفع تلقائي: الرفع بيحصل بس بعد ما الشخص يشوف القايمة ويوافق،
   وبيتنقل بس اللي مسجّل على نفس منشأته. الباقي بيفضل على الجهاز زي ما هو.
   بتغطي المرور اليومي (rounds) والمرور الشهري (monthly). */
window.IPCLegacy = (function () {
  'use strict';

  var ACK = 'ipc_legacy_ack';

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function dmy(iso) { var p = String(iso || '').split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : (iso || ''); }
  function norm(s) {
    return String(s == null ? '' : s)
      .replace(/[\u0640]/g, '')
      .replace(/[\u0623\u0625\u0622]/g, '\u0627')
      .replace(/\u0629/g, '\u0647')
      .replace(/\u0649/g, '\u064a')
      .replace(/\s+/g, '')
      .replace(/^\u0627\u0644/, '');
  }
  function blob(k) { try { return JSON.parse(localStorage.getItem('ipc_blob_' + k) || 'null'); } catch (e) { return null; } }
  function put(k, v) { try { localStorage.setItem('ipc_blob_' + k, JSON.stringify(v)); } catch (e) {} }
  function ack() { try { return JSON.parse(localStorage.getItem(ACK) || 'null'); } catch (e) { return null; } }
  function setAck(o) { try { localStorage.setItem(ACK, JSON.stringify(o)); } catch (e) {} }

  function kindLabel(k) {
    if (k === 'monthly_d') return 'شهري — نموذج د';
    if (k === 'monthly_h') return 'شهري — نموذج هـ';
    if (k === 'monthly_units') return 'شهري — الوحدات';
    if (k === 'daily_units') return 'يومي — الوحدات';
    return 'يومي — المستشفيات';
  }

  /* كل المرورات القديمة اللي لسه ما اترفعتش، من المخزنين */
  function allLegacy() {
    var out = [];
    var d = blob('rounds') || {};
    (d.visits || []).forEach(function (v) { if (v && !v.syncedAt) out.push({ v: v, src: 'rounds', fac: String(v.facility || '').trim() }); });
    var m = blob('monthly') || {};
    (m.visits || []).forEach(function (v) { if (v && !v.syncedAt) out.push({ v: v, src: 'monthly', fac: String(v.hospital || '').trim() }); });
    return out;
  }

  function member() {
    var C = window.IPCCloud;
    if (!C || !C.member) return null;
    var m = C.member();
    return (m && m.status === 'active' && m.facilityId) ? m : null;
  }

  function survey(m) {
    var all = allLegacy();
    var mine = norm(m.facilityName || '');
    var groups = {};
    all.forEach(function (r) {
      var lbl = r.fac || 'بدون اسم منشأة';
      var k = norm(lbl);
      if (!groups[k]) groups[k] = { label: lbl, match: (k === mine && !!mine), n: 0, daily: 0, monthly: 0, from: r.v.date, to: r.v.date, recs: [] };
      var g = groups[k];
      g.n++; g.recs.push(r);
      if (r.src === 'monthly') g.monthly++; else g.daily++;
      if (r.v.date && (!g.from || r.v.date < g.from)) g.from = r.v.date;
      if (r.v.date && (!g.to || r.v.date > g.to)) g.to = r.v.date;
    });
    var list = Object.keys(groups).map(function (k) { return groups[k]; });
    list.sort(function (a, b) { return b.n - a.n; });
    var move = 0, keep = 0, dates = [];
    list.forEach(function (g) { if (g.match) move += g.n; else keep += g.n; dates.push(g.from, g.to); });
    dates = dates.filter(Boolean).sort();
    return { total: all.length, groups: list, move: move, keep: keep, from: dates[0] || '', to: dates[dates.length - 1] || '', mine: m };
  }

  function render(s) {
    var ov = document.createElement('div');
    ov.className = 'lg-ov';
    ov.id = 'lgOv';
    var rows = s.groups.map(function (g) {
      var parts = [];
      if (g.daily) parts.push(g.daily + ' يومي');
      if (g.monthly) parts.push(g.monthly + ' شهري');
      return '<div class="lg-row"><div class="lg-f">' + esc(g.label) + '<i>' + g.n + ' مرور (' + parts.join(' · ') + ') · ' + esc(dmy(g.from)) + (g.to && g.to !== g.from ? ' إلى ' + esc(dmy(g.to)) : '') + '</i></div>' +
        '<div class="lg-s ' + (g.match ? 'ok' : 'no') + '">' + (g.match ? 'مطابقة لمنشأتك' : 'منشأة مختلفة') + '</div></div>';
    }).join('');
    var h = '<div class="lg-card">' +
      '<h3>مرورات قديمة على الجهاز</h3>' +
      '<div class="lg-sum">' + s.total + ' مرور محفوظ على الجهاز من ' + esc(dmy(s.from)) + (s.to && s.to !== s.from ? ' إلى ' + esc(dmy(s.to)) : '') + '.</div>' +
      '<div class="lg-mine">منشأتك: <b>' + esc(s.mine.facilityName || '') + '</b>' + (s.mine.facilityGov ? ' — ' + esc(s.mine.facilityGov) : '') + '</div>' +
      '<div class="lg-tbl">' + rows + '</div>' +
      (s.keep ? '<div class="lg-warn">فيه ' + s.keep + ' مرور مسجّل على منشأة تانية. دول مش هيتنقلوا خالص، وهيفضلوا على الجهاز زي ما هما.</div>' : '') +
      (s.move ? '<button type="button" class="btn btn-primary" id="lgGo" style="width:100%;margin-top:10px">انقل ' + s.move + ' مرور لمنشأة ' + esc(s.mine.facilityName || '') + '</button>' : '') +
      '<button type="button" class="btn" id="lgSkip" style="width:100%;margin-top:8px">' + (s.move ? 'سيبهم على الجهاز' : 'تمام، سيبهم على الجهاز') + '</button>' +
      '<div id="lgMsg" class="ad-note" style="margin-top:8px"></div>' +
      '</div>';
    ov.innerHTML = h;
    document.body.appendChild(ov);
    var go = $('lgGo'), skip = $('lgSkip');
    if (go) go.addEventListener('click', function () { run(s); });
    if (skip) skip.addEventListener('click', function () {
      setAck({ uid: s.mine.uid, at: Date.now(), moved: 0, kept: s.total });
      close();
    });
  }

  function payloadFor(r) {
    if (r.src === 'monthly') {
      if (window.IPCMonthly && IPCMonthly.payloadFor) return IPCMonthly.payloadFor(r.v);
      return Promise.reject(new Error('no-monthly'));
    }
    if (window.IPCRounds && IPCRounds.payloadFor) return IPCRounds.payloadFor(r.v);
    return Promise.reject(new Error('no-rounds'));
  }

  function run(s) {
    var queue = [];
    s.groups.forEach(function (g) { if (g.match) g.recs.forEach(function (r) { queue.push(r); }); });
    var msg = $('lgMsg');
    if (msg) msg.textContent = 'بنرفع ' + queue.length + ' مرور…';
    var done = 0, failed = 0;
    var chain = Promise.resolve();
    queue.forEach(function (r) {
      chain = chain.then(function () {
        return payloadFor(r).then(function () {
          r.v.syncedAt = Date.now();
          var d = blob(r.src) || { visits: [] };
          (d.visits || []).forEach(function (x, i) { if (x && x.id === r.v.id) d.visits[i] = r.v; });
          put(r.src, d);
          done++;
        }).catch(function () { failed++; });
      });
    });
    chain.then(function () {
      setAck({ uid: s.mine.uid, at: Date.now(), moved: done, kept: s.total - done });
      var why = [];
      if (s.keep) why.push(s.keep + ' مسجلين على منشأة تانية');
      if (failed) why.push(failed + ' مالهمش رفع');
      var keptWhy = (s.total - done) ? (' وفضل ' + (s.total - done) + ' على الجهاز: ' + why.join(' و') + '.') : '.';
      var card = document.querySelector('#lgOv .lg-card');
      if (card) {
        card.innerHTML = '<h3>خلصت المراجعة</h3>' +
          '<div class="lg-ok">اتنقل ' + done + ' مرور لمنشأة ' + esc(s.mine.facilityName || '') + keptWhy + '</div>' +
          '<div class="ad-note" style="margin-top:8px">المرورات اللي فضلت على الجهاز مالمسناهاش.</div>' +
          '<button type="button" class="btn" id="lgDone" style="width:100%;margin-top:10px">تمام</button>';
        var b = $('lgDone'); if (b) b.addEventListener('click', close);
      }
    });
  }

  function close() { var o = $('lgOv'); if (o && o.parentNode) o.parentNode.removeChild(o); }

  function check() {
    var m = member();
    if (!m) return Promise.resolve(false);
    var s = survey(m);
    if (!s.total) return Promise.resolve(false);
    var a = ack();
    if (a && a.uid === m.uid && !s.move) return Promise.resolve(false);
    if ($('lgOv')) return Promise.resolve(false);
    render(s);
    return Promise.resolve(true);
  }

  return { check: check, survey: survey, allLegacy: allLegacy, close: close };
})();
