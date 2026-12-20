/* IPC tracker — «استمارة المضادات المقيّدة / الموافقة المسبقة»
   نسخة مطابقة لورقة: Pre-Authorization / Restricted Antimicrobial Form
   (مديرية الشؤون الصحية مطروح — تفتيش الصيدلة الإكلينيكية).
   النصوص والحقول والترتيب زي الورقة بالحرف. البيانات على الجهاز بس. */
window.IPCRestricted = (function () {
  'use strict';

  var HDR_AR = ['محافظة مطروح', 'مديرية الشئون الصحية', 'الإدارة العامة للصيدلة', 'تفتيش الصيدلة الإكلينيكية'];
  var HDR_EN = ['Matrouh Governorate', 'Directorate of Health Affairs', 'General Administration of Pharmacy', 'Clinical pharmacy inspection'];
  var TITLE = 'Pre-Authorization/ Restricted Antimicrobial Form';
  var FOOT = [
    'MMS/AMS 1 : WHO AWaRe Classification نسخة سبتمبر 2024',
    'CAI : Community acquired infections   HAI : Hospital acquired/health care associated infections',
    '*First request : for the first week   ** second request : for the second week   *** third request : for the third week'
  ];
  var PHARM_REC = ['Recommend the use of the restricted agent(s)', 'Recommend an alternative therapeutic option', 'Recommend further investigations or clinical follow-up'];

  var data = { list: [], cur: null };
  var st = { view: 'list', id: null };

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function toast(m) { try { if (window.toast) window.toast(m); } catch (e) {} }
  function uid() { return 'rf' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function today() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }

  function blank() {
    var r = { date: '', dose: '', duration: '', route: '', interval: '' };
    var resp = { site: '', cai: false, hai: false, days: '', clinical: '', lab: '', others: '' };
    return {
      id: uid(), created: today(),
      requester: { name: '', job: '', date: today() },
      patient: { name: '', mrn: '', dept: '', ward: '', age: '', weight: '', height: '', sex: '', allergies: '', diagnosis: '', creatinine: '', alt: '', ast: '', crcl: '' },
      prior: { yn: '', why: '', rows: [{ drug: '', dose: '', route: '', interval: '', why: '' }] },
      requests: [Object.assign({}, r), Object.assign({}, r), Object.assign({}, r)],
      response: { baseline: Object.assign({}, resp), r2: Object.assign({}, resp), r3: Object.assign({}, resp) },
      micro: { yn: '', rows: [{ date: '', specimen: '', pathogen: '', sensitivity: '' }] },
      committee: {
        pharm: [0, 1, 2].map(function () { return { rec: [false, false, false], comment: '', refs: '', signature: '', date: '' }; }),
        head: [0, 1, 2].map(function () { return { approve: '', comment: '', signature: '' }; }),
        disp: [0, 1, 2].map(function () { return { dispensed: '', signature: '' }; }),
        manager: [0, 1, 2].map(function () { return { signature: '' }; }),
        physician: [0, 1, 2].map(function () { return { name: '', signature: '', contact: '' }; })
      }
    };
  }

  function load() {
    var d = null;
    try { d = IPCStore.getBlob ? IPCStore.getBlob('restricted') : null; } catch (e) { d = null; }
    data = (d && Array.isArray(d.list)) ? d : { list: [] };
  }
  function save() { try { if (IPCStore.setBlob) IPCStore.setBlob('restricted', data); } catch (e) {} }
  function cur() {
    if (st.id) { for (var i = 0; i < data.list.length; i++) if (data.list[i].id === st.id) return data.list[i]; }
    return null;
  }
  function setPath(obj, path, val) {
    var p = path.split('.'), o = obj;
    for (var i = 0; i < p.length - 1; i++) o = o[p[i]];
    o[p[p.length - 1]] = val;
  }
  function getPath(obj, path) {
    var p = path.split('.'), o = obj;
    for (var i = 0; i < p.length; i++) { if (o == null) return ''; o = o[p[i]]; }
    return o == null ? '' : o;
  }

  /* ---------- CSS ---------- */
  function css() {
    if ($('rfCss')) return;
    var s = document.createElement('style');
    s.id = 'rfCss';
    s.textContent = [
      '.rf-sec{background:#fff;border:1px solid var(--line);border-radius:12px;padding:11px 12px;margin-bottom:9px}',
      '.rf-sec>b{display:block;font-size:12.5px;font-weight:800;color:#0b6b5f;background:#e6f4f1;border-radius:8px;padding:6px 9px;margin:-3px -3px 9px;direction:ltr;text-align:left}',
      '.rf-f{margin-bottom:8px}',
      '.rf-f label{display:block;font-size:11px;font-weight:800;color:#5a6a73;margin-bottom:3px;direction:ltr;text-align:left}',
      '.rf-f input,.rf-f select,.rf-f textarea{width:100%;border:1px solid var(--line);border-radius:9px;padding:9px 10px;font-size:13px;font-family:inherit;background:#fff;color:var(--ink);min-height:44px;unicode-bidi:plaintext;text-align:start}',
      '.rf-f textarea{min-height:60px}',
      '.rf-2{display:flex;gap:8px}.rf-2>*{flex:1;min-width:0}',
      '.rf-3{display:flex;gap:8px}.rf-3>*{flex:1;min-width:0}',
      '.rf-yn{display:flex;gap:8px}',
      '.rf-yn button{flex:1;min-height:44px;border:1px solid var(--line);background:#f7f9f9;border-radius:9px;font-family:inherit;font-size:13px;font-weight:800;color:#3c4c55}',
      '.rf-yn button.on{background:#0e7c72;border-color:#0e7c72;color:#fff}',
      '.rf-tbl{width:100%;border-collapse:collapse;font-size:11.5px;margin-top:6px}',
      '.rf-tbl th,.rf-tbl td{border:1px solid #cfd8dc;padding:5px;text-align:start;vertical-align:top;unicode-bidi:plaintext}',
      '.rf-tbl th{background:#eef3f5;font-weight:800;font-size:10.5px}',
      '.rf-tbl input,.rf-tbl select{width:100%;border:1px solid #dde5e8;border-radius:6px;padding:6px;font-size:11.5px;font-family:inherit;min-height:38px;unicode-bidi:plaintext}',
      '.rf-chk{display:flex;gap:6px;align-items:flex-start;font-size:11px;line-height:1.6;margin:4px 0;direction:ltr;text-align:left}',
      '.rf-chk input{width:18px;height:18px;margin-top:1px}',
      '.rf-col{flex:1;min-width:0}',
      '.rf-col>b{display:block;font-size:11px;font-weight:800;margin-bottom:4px}',
      '.rf-b1>b{color:#186b34}.rf-b2>b{color:#8a5a00}.rf-b3>b{color:#a3282a}',
      '.rf-bar{display:flex;gap:8px;margin-top:8px}',
      '.rf-bar .btn{flex:1}',
      '.rf-row{display:flex;gap:9px;align-items:center;background:#fff;border:1px solid var(--line);border-radius:12px;padding:10px 11px;margin-bottom:7px}',
      '.rf-row .r1{flex:1;min-width:0}',
      '.rf-row b{display:block;font-size:13px}',
      '.rf-row small{display:block;font-size:11px;color:var(--muted);margin-top:2px}',
      '.rf-sheet{background:#fff;color:#000;font-family:"Times New Roman",serif;direction:ltr;padding:14px}',
      '.rf-sheet .hd{display:flex;justify-content:space-between;font-size:10px;font-weight:700;line-height:1.5}',
      '.rf-sheet .ttl{text-align:center;font-size:14px;font-weight:700;margin:8px 0}',
      '.rf-sheet table{width:100%;border-collapse:collapse;font-size:9.5px;margin-bottom:7px}',
      '.rf-sheet th,.rf-sheet td{border:1px solid #000;padding:3px 4px;vertical-align:top}',
      '.rf-sheet th{background:#dbe5f1;font-weight:700;text-align:left}',
      '.rf-sheet .b{background:#dbe5f1;font-weight:700}',
      '.rf-sheet .g1{background:#d7e8d2}.rf-sheet .g2{background:#fff2a8}.rf-sheet .g3{background:#e8b4b8}',
      '.rf-sheet .ft{font-size:8px;line-height:1.5;border-top:2px solid #7b2d3a;padding-top:4px;margin-top:6px}',
      '.rf-sheet .pg{font-size:10px;font-weight:700}',
      '@media print{body>*{display:none!important}#rfPrintWrap{display:block!important;position:static}@page{size:A4;margin:8mm}}',
      '#rfPrintWrap{display:none}'
    ].join('');
    document.head.appendChild(s);
  }

  /* ---------- محرّر الاستمارة ---------- */
  function f(label, path, rec, type) {
    var v = getPath(rec, path);
    return '<div class="rf-f"><label>' + esc(label) + '</label><input type="' + (type || 'text') + '" data-rf="' + esc(path) + '" value="' + esc(v) + '"></div>';
  }
  function yn(path, rec, yes, no) {
    var v = getPath(rec, path);
    return '<div class="rf-yn"><button type="button" data-rfyn="' + esc(path) + '|' + esc(yes) + '" class="' + (v === yes ? 'on' : '') + '">' + esc(yes) + '</button>' +
      '<button type="button" data-rfyn="' + esc(path) + '|' + esc(no) + '" class="' + (v === no ? 'on' : '') + '">' + esc(no) + '</button></div>';
  }

  function editor(rec) {
    var h = '<div class="rf-sec"><b>Requester informations</b>' +
      '<div class="rf-2">' + f('Requester name:', 'requester.name', rec) + f('Request Date:', 'requester.date', rec, 'date') + '</div>' +
      f('Requester job:', 'requester.job', rec) + '</div>';

    h += '<div class="rf-sec"><b>Patient information &amp; Diagnosis</b>' +
      '<div class="rf-2">' + f('Patient name:', 'patient.name', rec) + f('Medical record number:', 'patient.mrn', rec) + '</div>' +
      '<div class="rf-2">' + f('Department:', 'patient.dept', rec) + f('Ward:', 'patient.ward', rec) + '</div>' +
      '<div class="rf-3">' + f('Age:', 'patient.age', rec) + f('Weight:', 'patient.weight', rec) + f('Height:', 'patient.height', rec) + '</div>' +
      '<div class="rf-f"><label>Sex:</label>' + yn('patient.sex', rec, 'Male', 'Female') + '</div>' +
      f('Allergies:', 'patient.allergies', rec) +
      '<div class="rf-f"><label>Diagnosis:</label><textarea data-rf="patient.diagnosis">' + esc(getPath(rec, 'patient.diagnosis')) + '</textarea></div>' +
      '<div class="rf-3">' + f('Serum Creatinine:', 'patient.creatinine', rec) + f('ALT:', 'patient.alt', rec) + f('AST:', 'patient.ast', rec) + '</div>' +
      f('Cr Cl/GFR:', 'patient.crcl', rec) + '</div>';

    h += '<div class="rf-sec"><b>Has the patient already received antimicrobial(s)?</b>' + yn('prior.yn', rec, 'Yes', 'No') +
      '<div class="rf-f" style="margin-top:8px"><label>If yes, what?</label><input data-rf="prior.why" value="' + esc(getPath(rec, 'prior.why')) + '"></div>' +
      '<table class="rf-tbl"><thead><tr><th>Antimicrobial (s)</th><th>Requested Dose and duration</th><th>Administration route</th><th>Interval</th><th>Why is the treatment not adequate?</th></tr></thead><tbody>' +
      rec.prior.rows.map(function (r, i) {
        return '<tr><td><input data-rf="prior.rows.' + i + '.drug" value="' + esc(r.drug) + '"></td>' +
          '<td><input data-rf="prior.rows.' + i + '.dose" value="' + esc(r.dose) + '"></td>' +
          '<td><input data-rf="prior.rows.' + i + '.route" value="' + esc(r.route) + '"></td>' +
          '<td><input data-rf="prior.rows.' + i + '.interval" value="' + esc(r.interval) + '"></td>' +
          '<td><input data-rf="prior.rows.' + i + '.why" value="' + esc(r.why) + '"></td></tr>';
      }).join('') + '</tbody></table>' +
      '<div class="rf-bar"><button class="btn" type="button" data-rfadd="prior">+ صف</button></div></div>';

    h += '<div class="rf-sec"><b>Request for pre-authorized/restricted antimicrobials</b>' +
      f('Antimicrobial name:', 'antimicrobial', rec) +
      '<table class="rf-tbl"><thead><tr><th></th><th>Date</th><th>Requested Dose</th><th>Duration</th><th>Administration Route</th><th>Interval</th></tr></thead><tbody>' +
      ['1st request*', '2nd request**', '3rd request***'].map(function (lab, i) {
        return '<tr><th>' + lab + '</th>' +
          ['date', 'dose', 'duration', 'route', 'interval'].map(function (k) {
            return '<td><input data-rf="requests.' + i + '.' + k + '" value="' + esc(rec.requests[i][k]) + '"></td>';
          }).join('') + '</tr>';
      }).join('') + '</tbody></table></div>';

    var cols = [['baseline', 'Baseline 1st approval<br>Before the 1st request*', 'rf-b1'], ['r2', '2nd approval<br>Before the 2nd request **', 'rf-b2'], ['r3', '3rd approval<br>Before the 3rd request ***', 'rf-b3']];
    h += '<div class="rf-sec"><b>Patient Response</b><div class="rf-3">' + cols.map(function (c) {
      var o = rec.response[c[0]];
      return '<div class="rf-col ' + c[2] + '"><b>' + c[1] + '</b>' +
        '<div class="rf-f"><label>Site of infection e.g., respiratory, urinary tract:</label><input data-rf="response.' + c[0] + '.site" value="' + esc(o.site) + '"></div>' +
        '<div class="rf-f"><label>CAI / HAI:</label>' + yn('response.' + c[0] + '.cai', rec, 'CAI', 'HAI') + '</div>' +
        '<div class="rf-f"><label>no. of days after admission:</label><input data-rf="response.' + c[0] + '.days" value="' + esc(o.days) + '"></div>' +
        '<div class="rf-f"><label>Clinical Parameters:</label><textarea data-rf="response.' + c[0] + '.clinical">' + esc(o.clinical) + '</textarea></div>' +
        '<div class="rf-f"><label>Lab Parameters:</label><textarea data-rf="response.' + c[0] + '.lab">' + esc(o.lab) + '</textarea></div>' +
        '<div class="rf-f"><label>Others:</label><textarea data-rf="response.' + c[0] + '.others">' + esc(o.others) + '</textarea></div></div>';
    }).join('') + '</div></div>';

    h += '<div class="rf-sec"><b>Are microbiology test results with sensitivity testing available?</b>' + yn('micro.yn', rec, 'Yes', 'No') +
      '<table class="rf-tbl"><thead><tr><th>Date</th><th>Specimen</th><th>Pathogen identified</th><th>susceptibility results</th></tr></thead><tbody>' +
      rec.micro.rows.map(function (r, i) {
        return '<tr>' + ['date', 'specimen', 'pathogen', 'sensitivity'].map(function (k) {
          return '<td><input data-rf="micro.rows.' + i + '.' + k + '" value="' + esc(r[k]) + '"></td>';
        }).join('') + '</tr>';
      }).join('') + '</tbody></table><div class="rf-bar"><button class="btn" type="button" data-rfadd="micro">+ صف</button></div></div>';

    h += '<div class="rf-sec"><b>Filled by antimicrobial preauthorization committee</b>';
    ['1st request*', '2nd request**', '3rd request***'].forEach(function (lab, i) {
      var ph = rec.committee.pharm[i], hd = rec.committee.head[i], ds = rec.committee.disp[i], mg = rec.committee.manager[i], dr = rec.committee.physician[i];
      h += '<div class="rf-sec" style="border-style:dashed"><b>' + lab + '</b>' +
        '<div class="rf-f"><label>Clinical/AMS pharmacist recommendation</label>' +
        PHARM_REC.map(function (t, j) {
          return '<div class="rf-chk"><input type="checkbox" data-rfchk="committee.pharm.' + i + '.rec.' + j + '"' + (ph.rec[j] ? ' checked' : '') + '><span>' + esc(t) + '</span></div>';
        }).join('') + '</div>' +
        '<div class="rf-f"><label>Comment &amp; Rationale of recommendation</label><textarea data-rf="committee.pharm.' + i + '.comment">' + esc(ph.comment) + '</textarea></div>' +
        f('References of recommendation', 'committee.pharm.' + i + '.refs', rec) +
        '<div class="rf-2">' + f('signature', 'committee.pharm.' + i + '.signature', rec) + f('Date', 'committee.pharm.' + i + '.date', rec, 'date') + '</div>' +
        '<div class="rf-f"><label>clinical department head/ representative — approval</label>' + yn('committee.head.' + i + '.approve', rec, 'Approved', 'Not') + '</div>' +
        f('Comment', 'committee.head.' + i + '.comment', rec) + f('signature', 'committee.head.' + i + '.signature', rec) +
        '<div class="rf-f"><label>Dispensing pharmacist — Dispensing</label>' + yn('committee.disp.' + i + '.dispensed', rec, 'Dispensed', 'Not') + '</div>' +
        f('signature', 'committee.disp.' + i + '.signature', rec) +
        f('Hospital manager/ vice manager — Signature', 'committee.manager.' + i + '.signature', rec) +
        '<div class="rf-3">' + f('Requesting physician name', 'committee.physician.' + i + '.name', rec) + f('signature', 'committee.physician.' + i + '.signature', rec) + f('contact number', 'committee.physician.' + i + '.contact', rec) + '</div>' +
        '</div>';
    });
    h += '</div>';
    return h;
  }

  /* ---------- النسخة المطبوعة ---------- */
  function sheet(rec) {
    function row(label, val) { return '<tr><th class="b" style="width:22%">' + esc(label) + '</th><td>' + esc(val || '') + '</td></tr>'; }
    var h = '<div class="rf-sheet">';
    h += '<div class="hd"><div>' + HDR_EN.map(esc).join('<br>') + '</div><div style="text-align:right">' + HDR_AR.map(esc).join('<br>') + '</div></div>';
    h += '<div class="ttl">' + TITLE + '</div>';
    /* page 1 */
    h += '<table><tr><th class="b" colspan="2">Requester informations</th><th class="b" style="width:26%">Request Date:</th></tr>' +
      '<tr><td colspan="2"><b>Requester name:</b> ' + esc(rec.requester.name) + '</td><td>' + esc(rec.requester.date) + '</td></tr>' +
      '<tr><td colspan="3"><b>Requester job :</b> ' + esc(rec.requester.job) + '</td></tr></table>';
    h += '<table><tr><th class="b" colspan="4">Patient information &amp; Diagnosis</th></tr>' +
      '<tr><td><b>Patient name:</b> ' + esc(rec.patient.name) + '</td><td><b>Medical record number :</b> ' + esc(rec.patient.mrn) + '</td><td><b>Department:</b> ' + esc(rec.patient.dept) + '</td><td><b>Ward:</b> ' + esc(rec.patient.ward) + '</td></tr>' +
      '<tr><td><b>Age:</b> ' + esc(rec.patient.age) + '</td><td><b>Weight:</b> ' + esc(rec.patient.weight) + '<br><b>Hight :</b> ' + esc(rec.patient.height) + '</td><td><b>Sex:</b> Male ' + (rec.patient.sex === 'Male' ? '☑' : '☐') + ' Female ' + (rec.patient.sex === 'Female' ? '☑' : '☐') + '</td><td><b>Allergies:</b> ' + esc(rec.patient.allergies) + '</td></tr>' +
      '<tr><td><b>Diagnosis:</b> ' + esc(rec.patient.diagnosis) + '</td><td><b>Serum Creatinine:</b> ' + esc(rec.patient.creatinine) + '<br><b>Cr Cl/GFR:</b> ' + esc(rec.patient.crcl) + '</td><td><b>ALT:</b> ' + esc(rec.patient.alt) + '</td><td><b>AST:</b> ' + esc(rec.patient.ast) + '</td></tr></table>';
    h += '<table><tr><th class="b" colspan="5">Has the patient already received antimicrobial(s)? Yes ' + (rec.prior.yn === 'Yes' ? '☑' : '☐') + ' No ' + (rec.prior.yn === 'No' ? '☑' : '☐') + ' If yes, what? ' + esc(rec.prior.why) + '</th></tr>' +
      '<tr><th>Antimicrobial (s)</th><th>requested Dose and duration</th><th>Administration route</th><th>Interval</th><th>Why is the treatment not adequate?</th></tr>' +
      rec.prior.rows.map(function (r) { return '<tr><td>' + esc(r.drug) + '</td><td>' + esc(r.dose) + '</td><td>' + esc(r.route) + '</td><td>' + esc(r.interval) + '</td><td>' + esc(r.why) + '</td></tr>'; }).join('') + '</table>';
    h += '<table><tr><th class="b" colspan="6">Request for pre-authorized/restricted antimicrobials</th></tr>' +
      '<tr><td colspan="6"><b>Antimicrobial name :</b> ' + esc(rec.antimicrobial || '') + '</td></tr>' +
      '<tr><th style="width:14%"></th><th>Date</th><th>Requested Dose</th><th>Duration</th><th>Administration Route</th><th>Interval</th></tr>' +
      ['1st request*', '2nd request**', '3rd request***'].map(function (lab, i) {
        var r = rec.requests[i];
        return '<tr><th class="b">' + lab + '</th><td>' + esc(r.date) + '</td><td>' + esc(r.dose) + '</td><td>' + esc(r.duration) + '</td><td>' + esc(r.route) + '</td><td>' + esc(r.interval) + '</td></tr>';
      }).join('') + '</table>';
    var C = [['baseline', 'Baseline 1st approval<br>Before the 1st request*', 'g1'], ['r2', '2nd approval<br>Before the 2nd request **', 'g2'], ['r3', '3rd approval<br>Before the 3rd request ***', 'g3']];
    h += '<table><tr><th class="b" colspan="4">Patient Response</th></tr><tr><th style="width:20%"></th>' +
      C.map(function (c) { return '<th class="' + c[2] + '">' + c[1] + '</th>'; }).join('') + '</tr>' +
      ['Indication for antimicrobial treatment', 'Clinical Parameters', 'Lab Parameters', 'Others'].map(function (lab) {
        return '<tr><th class="b">' + lab + '</th>' + C.map(function (c) {
          var o = rec.response[c[0]];
          var v = '';
          if (lab === 'Indication for antimicrobial treatment') {
            v = '• Site of infection e.g., respiratory, urinary tract: ' + esc(o.site) +
              '<br>• CAI ' + (o.cai ? '☑' : '☐') + ' HAI ' + (o.hai ? '☑' : '☐') +
              '<br>• no. of days after admission: ' + esc(o.days);
          } else if (lab === 'Clinical Parameters') v = esc(o.clinical);
          else if (lab === 'Lab Parameters') v = esc(o.lab);
          else v = esc(o.others);
          return '<td>' + v + '</td>';
        }).join('') + '</tr>';
      }).join('') + '</table>';
    h += '<table><tr><th class="b" colspan="4">Are microbiology test results with sensitivity testing available? Yes ' + (rec.micro.yn === 'Yes' ? '☑' : '☐') + ' No ' + (rec.micro.yn === 'No' ? '☑' : '☐') + '<br>If yes, provide details:</th></tr>' +
      '<tr><th>Date</th><th>Specimen</th><th>Pathogen identified</th><th>susceptibility results</th></tr>' +
      rec.micro.rows.map(function (r) { return '<tr><td>' + esc(r.date) + '</td><td>' + esc(r.specimen) + '</td><td>' + esc(r.pathogen) + '</td><td>' + esc(r.sensitivity) + '</td></tr>'; }).join('') + '</table>';
    h += '<div class="ft"><span class="pg">1</span><br>' + FOOT.map(esc).join('<br>') + '</div>';

    /* page 2 */
    h += '<div style="page-break-before:always"></div>';
    h += '<div class="hd"><div>' + HDR_EN.map(esc).join('<br>') + '</div><div style="text-align:right">' + HDR_AR.map(esc).join('<br>') + '</div></div>';
    h += '<div class="ttl">' + TITLE + '</div>';
    h += '<table><tr><th class="b" colspan="4">Patient information</th><th class="b" style="width:18%">Request Date:</th></tr>' +
      '<tr><td><b>Patient name:</b> ' + esc(rec.patient.name) + '</td><td><b>Medical record number :</b> ' + esc(rec.patient.mrn) + '</td><td><b>Department:</b> ' + esc(rec.patient.dept) + '</td><td><b>Ward:</b> ' + esc(rec.patient.ward) + '</td><td>' + esc(rec.requester.date) + '</td></tr></table>';
    h += '<table><tr><th class="b" colspan="4">Filled by Requesting physician</th></tr>' +
      '<tr><th style="width:20%"></th><th>Baseline (1st request)<br>Date: ' + esc(rec.requests[0].date) + '</th><th>2nd request<br>Date: ' + esc(rec.requests[1].date) + '</th><th>3rd request<br>Date: ' + esc(rec.requests[2].date) + '</th></tr>' +
      '<tr><th class="b">Requesting physician\'s name:</th>' + [0, 1, 2].map(function (i) { return '<td>' + esc(rec.committee.physician[i].name) + '</td>'; }).join('') + '</tr>' +
      '<tr><th class="b">signature</th>' + [0, 1, 2].map(function (i) { return '<td>' + esc(rec.committee.physician[i].signature) + '</td>'; }).join('') + '</tr>' +
      '<tr><th class="b">contact number</th>' + [0, 1, 2].map(function (i) { return '<td>' + esc(rec.committee.physician[i].contact) + '</td>'; }).join('') + '</tr></table>';
    h += '<table><tr><th class="b" colspan="4">Filled by antimicrobial preauthorization committee</th></tr>' +
      '<tr><th style="width:20%"></th><th class="g1">Baseline (1st request*)</th><th class="g2">2nd request**</th><th class="g3">3rd request***</th></tr>' +
      '<tr><th class="b">Clinical/AMS pharmacist recommendation</th>' + [0, 1, 2].map(function (i) {
        return '<td>' + PHARM_REC.map(function (t, j) { return (rec.committee.pharm[i].rec[j] ? '☑' : '☐') + ' ' + esc(t); }).join('<br>') + '</td>';
      }).join('') + '</tr>' +
      '<tr><th class="b">Comment &amp; Rationale of recommendation</th>' + [0, 1, 2].map(function (i) { return '<td>' + esc(rec.committee.pharm[i].comment) + '</td>'; }).join('') + '</tr>' +
      '<tr><th class="b">References of recommendation</th>' + [0, 1, 2].map(function (i) { return '<td>' + esc(rec.committee.pharm[i].refs) + '</td>'; }).join('') + '</tr>' +
      '<tr><th class="b">signature</th>' + [0, 1, 2].map(function (i) { return '<td>' + esc(rec.committee.pharm[i].signature) + '</td>'; }).join('') + '</tr>' +
      '<tr><th class="b">clinical department head/ representative — approval</th>' + [0, 1, 2].map(function (i) {
        var v = rec.committee.head[i].approve;
        return '<td>☐ Approved<br>☐ Not' + (v ? '<br><b>' + esc(v) + '</b>' : '') + '</td>';
      }).join('') + '</tr>' +
      '<tr><th class="b">Comment</th>' + [0, 1, 2].map(function (i) { return '<td>' + esc(rec.committee.head[i].comment) + '</td>'; }).join('') + '</tr>' +
      '<tr><th class="b">signature</th>' + [0, 1, 2].map(function (i) { return '<td>' + esc(rec.committee.head[i].signature) + '</td>'; }).join('') + '</tr>' +
      '<tr><th class="b">Dispensing pharmacist — Dispensing</th>' + [0, 1, 2].map(function (i) {
        var v = rec.committee.disp[i].dispensed;
        return '<td>☐ Dispensed<br>☐ Not' + (v ? '<br><b>' + esc(v) + '</b>' : '') + '</td>';
      }).join('') + '</tr>' +
      '<tr><th class="b">signature</th>' + [0, 1, 2].map(function (i) { return '<td>' + esc(rec.committee.disp[i].signature) + '</td>'; }).join('') + '</tr>' +
      '<tr><th class="b">Hospital manager/ vice manager — Signature</th>' + [0, 1, 2].map(function (i) { return '<td>' + esc(rec.committee.manager[i].signature) + '</td>'; }).join('') + '</tr></table>';
    h += '<div class="ft"><span class="pg">2</span><br>' + FOOT.map(esc).join('<br>') + '</div>';
    return h + '</div>';
  }

  /* ---------- شاشات ---------- */
  function listView() {
    var h = '<div class="card"><div class="rn-bh">استمارة المضادات المقيّدة</div>' +
      '<div class="rn-hint">Pre-Authorization / Restricted Antimicrobial Form — نفس الورقة بالحرف (مديرية الشؤون الصحية مطروح — تفتيش الصيدلة الإكلينيكية). البيانات على الجهاز بس.</div>' +
      '<button class="btn btn-primary" type="button" data-rfnew style="width:100%;margin-top:8px">استمارة جديدة</button></div>';
    if (!data.list.length) return h + '<div class="card"><div class="rn-hint">مفيش استمارات محفوظة على الجهاز ده.</div></div>';
    h += '<div class="card"><div class="rn-bh">المحفوظة <small style="font-weight:800;color:#0e7c72">' + data.list.length + '</small></div>' +
      data.list.map(function (r) {
        return '<div class="rf-row"><div class="r1"><b>' + esc(r.patient.name || 'بدون اسم') + (r.patient.mrn ? ' · ' + esc(r.patient.mrn) : '') + '</b>' +
          '<small>' + esc(r.antimicrobial || '—') + ' · ' + esc(r.requester.date || r.created) + '</small></div>' +
          '<button class="pl-btn" type="button" data-rfopen="' + esc(r.id) + '">فتح</button></div>';
      }).join('') + '</div>';
    return h;
  }

  function editView(rec) {
    return '<button class="back" type="button" data-rfback style="padding:6px 0">→ رجوع</button>' +
      '<div class="card"><div class="rn-bh">' + (rec.patient.name ? esc(rec.patient.name) : 'استمارة جديدة') + '</div>' +
      '<div class="rn-hint">كل حقول الورقة بالترتيب. الحفظ تلقائي على الجهاز.</div>' +
      '<div class="rf-bar"><button class="btn btn-primary" type="button" data-rfprint>نسخة طباعة</button>' +
      '<button class="btn" type="button" data-rfdel>حذف</button></div></div>' + editor(rec);
  }

  function render() {
    var root = $('rfRoot');
    if (!root) return;
    css();
    var rec = cur();
    if (st.view === 'edit' && rec) root.innerHTML = editView(rec);
    else if (st.view === 'print' && rec) root.innerHTML = '<div class="card"><div class="rn-hint">دي نسخة الطباعة — بتطبع على A4 مطابقة للورقة.</div>' +
      '<div class="rf-bar"><button class="btn btn-primary" type="button" data-rfprint>طباعة</button><button class="btn" type="button" data-rfback>رجوع</button></div></div>' + sheet(rec);
    else root.innerHTML = listView();
    var pw = $('rfPrintWrap');
    if (!pw) { pw = document.createElement('div'); pw.id = 'rfPrintWrap'; document.body.appendChild(pw); }
    pw.innerHTML = rec ? sheet(rec) : '';
  }

  function bind() {
    var root = $('rfRoot');
    if (!root || root.__rf) return;
    root.__rf = 1;
    root.addEventListener('click', function (e) {
      var t = e.target.closest('[data-rfnew],[data-rfopen],[data-rfback],[data-rfprint],[data-rfdel],[data-rfadd],[data-rfyn]');
      if (!t) return;
      if (t.hasAttribute('data-rfnew')) { var r = blank(); data.list.unshift(r); save(); st.id = r.id; st.view = 'edit'; render(); window.scrollTo(0, 0); return; }
      if (t.hasAttribute('data-rfopen')) { st.id = t.getAttribute('data-rfopen'); st.view = 'edit'; render(); window.scrollTo(0, 0); return; }
      if (t.hasAttribute('data-rfback')) { st.view = 'list'; render(); window.scrollTo(0, 0); return; }
      if (t.hasAttribute('data-rfprint')) { st.view = 'print'; render(); window.scrollTo(0, 0); setTimeout(function () { try { window.print(); } catch (er) {} }, 200); return; }
      if (t.hasAttribute('data-rfdel')) {
        if (!window.confirm('تحذف الاستمارة دي من الجهاز؟')) return;
        data.list = data.list.filter(function (x) { return x.id !== st.id; }); save(); st.view = 'list'; st.id = null; render(); return;
      }
      if (t.hasAttribute('data-rfadd')) {
        var rec = cur(); if (!rec) return;
        var k = t.getAttribute('data-rfadd');
        if (k === 'prior') rec.prior.rows.push({ drug: '', dose: '', route: '', interval: '', why: '' });
        else rec.micro.rows.push({ date: '', specimen: '', pathogen: '', sensitivity: '' });
        save(); render(); return;
      }
      if (t.hasAttribute('data-rfyn')) {
        var p = t.getAttribute('data-rfyn').split('|');
        var rec2 = cur(); if (!rec2) return;
        setPath(rec2, p[0], p[1]); save(); render(); return;
      }
    });
    root.addEventListener('input', function (e) {
      var el = e.target;
      if (!el || !el.getAttribute) return;
      var rec = cur(); if (!rec) return;
      if (el.hasAttribute('data-rf')) { setPath(rec, el.getAttribute('data-rf'), el.value); save(); return; }
      if (el.hasAttribute('data-rfchk')) { setPath(rec, el.getAttribute('data-rfchk'), !!el.checked); save(); }
    });
    root.addEventListener('change', function (e) {
      var el = e.target;
      if (el && el.hasAttribute && el.hasAttribute('data-rfchk')) {
        var rec = cur(); if (!rec) return;
        setPath(rec, el.getAttribute('data-rfchk'), !!el.checked); save();
      }
    });
  }

  function open() {
    load(); bind();
    st.view = 'list'; st.id = null;
    render();
  }

  return { open: open, count: function () { load(); return data.list.length; }, blank: blank };
})();
