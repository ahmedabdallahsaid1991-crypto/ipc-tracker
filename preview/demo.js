/* معاينة فقط: تخزين في الذاكرة + بيانات تجريبية. مش بيتلمس أي بيانات حقيقية. */
(function () {
  'use strict';
  var mem = {};
  var shim = {
    getItem: function (k) { return Object.prototype.hasOwnProperty.call(mem, k) ? mem[k] : null; },
    setItem: function (k, v) { mem[k] = String(v); },
    removeItem: function (k) { delete mem[k]; },
    clear: function () { mem = {}; },
    key: function (i) { var ks = Object.keys(mem); return i < ks.length ? ks[i] : null; }
  };
  Object.defineProperty(shim, 'length', { get: function () { return Object.keys(mem).length; } });

  var ok = false;
  try {
    Object.defineProperty(window, 'localStorage', { configurable: true, get: function () { return shim; } });
    ok = (window.localStorage === shim);
  } catch (e) { ok = false; }
  if (!ok) { window.__IPC_DEMO_BLOCKED = true; return; }

  var HOSP = 'مستشفى الحمام المركزي';
  var OBS = 'أ. سارة منصور';
  var IND = ['قبل التلامس مع المريض', 'قبل إجراء نظيف أو مانع للتلوث', 'عند التعرض لإفرازات المريض', 'بعد التلامس مع المريض', 'بعد التلامس مع البيئة المحيطة'];
  var ACT = ['دلك بالكحول', 'غسل أيدى', 'عدم غسل أو تطهير الأيدي'];
  var now = Date.now();

  function opps(plan) {
    var out = [], n = 0;
    plan.forEach(function (p) {
      for (var i = 0; i < p[2]; i++) {
        n++;
        out.push({
          id: 'demo-o' + n, ind: IND[p[0]], act: ACT[p[1]],
          at: ('0' + (9 + Math.floor(n / 6))).slice(-2) + ':' + ('0' + ((n * 7) % 60)).slice(-2)
        });
      }
    });
    return out;
  }

  function hh(id, dept, date, role, plan, start, end) {
    return {
      id: id, kind: 'hh', schema: 2, hospital: HOSP, department: dept, date: date,
      observer: OBS, role: role, name: '', start: start, end: end,
      opportunities: opps(plan), recorder: { id: 'demo-user', name: OBS },
      createdAt: now - 86400000, updatedAt: now - 86400000
    };
  }

  var answers = {}, no = [3, 8, 12, 20, 23, 27];
  for (var i = 0; i < 31; i++) answers[i] = no.indexOf(i) >= 0 ? 'no' : 'yes';

  var records = [
    hh('demo-hh-1', 'العناية', '2026-12-24', 'تمريض', [[0, 0, 3], [1, 0, 2], [3, 0, 4], [4, 2, 1], [2, 0, 1]], '09:10', '10:05'),
    hh('demo-hh-2', 'العمليات', '2026-12-22', 'أطباء', [[0, 1, 2], [1, 0, 2], [3, 0, 2], [2, 0, 1], [4, 1, 1]], '11:20', '12:10'),
    hh('demo-hh-3', 'الحضانة', '2026-12-18', 'تمريض', [[0, 0, 3], [1, 1, 1], [3, 0, 3], [4, 0, 1]], '08:40', '09:25'),
    hh('demo-hh-4', 'الاستقبال', '2026-12-10', 'فئات مهنية أخرى', [[0, 0, 2], [3, 2, 2], [4, 0, 2]], '13:00', '13:40'),
    {
      id: 'demo-si-1', kind: 'si', schema: 2, hospital: HOSP, department: 'العناية', date: '2026-12-23',
      observer: OBS, role: 'تمريض', name: '', start: '10:00', end: '10:35', siRev: 2, answers: answers,
      recorder: { id: 'demo-user', name: OBS }, createdAt: now - 172800000, updatedAt: now - 172800000
    },
    {
      id: 'demo-at-1', kind: 'at', schema: 2, hospital: HOSP, department: 'العمليات', date: '2026-12-21',
      observer: OBS, role: 'أطباء', name: '', start: '12:00', end: '13:00',
      procedures: [
        { id: 'p1', name: 'تركيب قسطرة وريدية مركزية', scores: [2, 2, 1, 2, 2] },
        { id: 'p2', name: 'سحب دم', scores: [2, 1, 2, 2, 1] },
        { id: 'p3', name: 'تركيب قسطرة بولية', scores: [1, 2, 2, 2, 2] },
        { id: 'p4', name: 'غيار جراحي', scores: [2, 2, 2, 1, 2] },
        { id: 'p5', name: 'تحضير محلول وريدي', scores: [2, 1, 2, 2, 2] }
      ],
      recorder: { id: 'demo-user', name: OBS }, createdAt: now - 259200000, updatedAt: now - 259200000
    }
  ];

  var draftHH = {
    kind: 'hh', schema: 2, id: '', createdAt: 0, hospital: HOSP, department: 'العناية',
    date: '2026-12-26', observer: OBS, role: 'تمريض', name: '', start: '09:00', end: '',
    opportunities: opps([[0, 0, 3], [1, 0, 2], [3, 0, 4], [4, 2, 1], [2, 0, 1], [0, 1, 1]])
  };
  var draftSI = { kind: 'si', schema: 2, id: '', createdAt: 0, hospital: HOSP, department: 'العناية',
    date: '2026-12-26', observer: OBS, role: 'تمريض', name: '', start: '10:00', end: '', siRev: 2, answers: answers };
  var draftAT = { kind: 'at', schema: 2, id: '', createdAt: 0, hospital: HOSP, department: 'العمليات',
    date: '2026-12-26', observer: OBS, role: 'أطباء', name: '', start: '12:00', end: '',
    procedures: [
      { id: 'dp1', name: 'تركيب قسطرة وريدية مركزية', scores: [2, 2, 1, 2, 2] },
      { id: 'dp2', name: 'سحب دم', scores: [2, 1, 2, 2, 1] },
      { id: 'dp3', name: 'غيار جراحي', scores: [2, 2, 2, 1, null] }
    ] };
  shim.setItem('ipc_tracker_draft_v1', JSON.stringify({ v: 2, drafts: { hh: draftHH, si: draftSI, at: draftAT } }));
  shim.setItem('ipc.auth.skip', '1');
  shim.setItem('ipc.auth.out', '0');
  shim.setItem('ipc_tracker_settings_v1', JSON.stringify({
    hospital: HOSP, department: 'العناية', observer: OBS, recorderId: 'demo-user'
  }));
  shim.setItem('ipc_tracker_v1', JSON.stringify({ version: 1, deviceId: 'demo-device', records: records }));

  /* فتح شاشة معيّنة من الرابط: ?s=records */
  window.addEventListener('load', function () {
    var s = null;
    try { s = new URLSearchParams(location.search).get('s'); } catch (e) { s = null; }
    if (!s) return;
    var tries = 0;
    (function go() {
      if (window.__ipcGo) { try { window.__ipcGo(s); } catch (e) {} return; }
      if (++tries < 40) setTimeout(go, 100);
    })();
  });


})();
