/* IPC tracker — «مرورات المكافحة»: المرور اليومي على المستشفيات والوحدات.
   البنود من الملف الحرفي (rounds.json). نعم = 2، لا = 1، NA بره المقام خالص.
   النسبة = الدرجة ÷ (2 × عدد البنود القابلة للتطبيق) × 100. */
window.IPCRounds = (function () {
  'use strict';

  var D = null, loadErr = '';
  var data = { visits: [] };
  var state = { view: 'daily', kind: 'daily_hosp', visit: null, noteOpen: {}, sec: 0, savedAt: '', alt: false, nform: false, nerr: '' };

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function uid() { return 'v' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function today() { return new Date().toISOString().slice(0, 10); }
  function dmy(iso) { var p = String(iso || '').split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : ''; }
  function toISO(txt) {
    var t = String(txt || '').trim();
    var m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(t);
    if (m) return m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
    m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t);
    if (m) return t;
    return '';
  }

  function load() {
    var d = null;
    try { d = IPCStore.getBlob ? IPCStore.getBlob('rounds') : null; } catch (e) { d = null; }
    data = d && typeof d === 'object' ? d : { visits: [] };
    if (!Array.isArray(data.visits)) data.visits = [];
  }
  function save() { try { if (IPCStore.setBlob) IPCStore.setBlob('rounds', data); } catch (e) {} }
  /* حفظ تلقائي: المرور بيتحفظ على الجهاز مع كل إجابة، والرفع للسيرفر لسه على «حفظ المرور» بس. */
  function autosave(v) {
    if (!v) return;
    v.draft = true;
    var found = -1;
    data.visits.forEach(function (x, i) { if (x.id === v.id) found = i; });
    if (found >= 0) data.visits[found] = v; else data.visits.push(v);
    save();
    state.savedAt = new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
    var el = $('rn-saved');
    if (el) el.textContent = 'محفوظ تلقائيًا ' + state.savedAt;
  }

  function loadDef() {
    return fetch('./rounds.json?t=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); })
      .then(function (j) { D = j; loadErr = ''; })
      .catch(function (e) { loadErr = 'ملف البنود مش محمّل: ' + e.message; });
  }

  function form(kind) { return D ? D[kind] : null; }
  function totalItems(f) { var n = 0; (f.sections || []).forEach(function (s) { n += s.items.length; }); return n; }

  /* بنود الإصدار ٣: الجديد بيتشال من المرورات القديمة، والموقوف بيتشال من الجديد بس — عشان الإجابات المحفوظة تفضل في مكانها. */
  function itemsOf(v, s) {
    var rev = (v && v.formRev) || 0;
    return (s.items || []).filter(function (it) {
      if (rev >= 3) return !it.retired;
      return !it.isNew;
    });
  }
  /* الأقسام اللي بتظهر للمرور: القسم اللي اتضاف في إصدار أحدث من إصدار المرور مبيظهرش فيه،
     عشان المرورات القديمة تفضل بنفس أقسامها وبنودها وإجاباتها. */
  function secsOf(v) {
    var rev = (v && v.formRev) || 0;
    var f = form(v && v.kind);
    var out = [];
    if (!f) return out;
    (f.sections || []).forEach(function (s, si) {
      if ((s.since || 0) > rev) return;
      out.push({ s: s, si: si });
    });
    return out;
  }
  function score(v) {
    var f = form(v.kind);
    if (!f) return { yes: 0, no: 0, na: 0, score: 0, applicable: 0, pct: null, answered: 0, total: 0, complete: false };
    var yes = 0, no = 0, na = 0, total = 0;
    secsOf(v).forEach(function (x) {
      var s = x.s, si = x.si;
      var items = itemsOf(v, s);
      total += items.length;
      items.forEach(function (it) {
        var ii = s.items.indexOf(it);
        var a = (v.answers || {})[si + ':' + ii];
        if (a === 'y') yes++;
        else if (a === 'n') no++;
        else if (a === 'na') na++;
      });
    });
    var applicable = yes + no;
    /* نعم = الدرجة الكاملة، لا = صفر، والـNA خارج المقام خالص */
    var sc = yes * 2;
    var max = applicable * 2;
    var answered = yes + no + na;
    var complete = answered >= total;
    /* نسبة الالتزام = نعم ÷ (نعم + لا) — ومفيش نسبة لمرور ناقص */
    var pct = (complete && applicable) ? Math.round(yes * 1000 / applicable) / 10 : null;
    var paper = yes * 2 + no;   /* درجة ورقة الوزارة القديمة (نعم ٢ / لا ١) للمقارنة بس */
    return { yes: yes, no: no, na: na, score: sc, applicable: applicable, max: max, pct: pct,
             paper: paper, answered: answered, total: total, complete: complete };
  }


  /* نفس حساب الورق: نعم = 2، لا = 1، NA بره المقام. */
  function sectionScores(v) {
    var f = form(v.kind);
    if (!f) return [];
    return secsOf(v).map(function (x) {
      var s = x.s, si = x.si;
      var yes = 0, no = 0, na = 0;
      var use = itemsOf(v, s);
      use.forEach(function (it) {
        var ii = s.items.indexOf(it);
        var a = (v.answers || {})[si + ':' + ii];
        if (a === 'y') yes++; else if (a === 'n') no++; else if (a === 'na') na++;
      });
      var applicable = yes + no;
      var answered = yes + no + na, total = itemsOf(v, s).length;
      var complete = answered >= total;
      return {
        name: String(s.name || s.t || ''), yes: yes, no: no, na: na,
        score: yes * 2, possible: applicable * 2,
        answered: answered, total: total, complete: complete,
        pct: (complete && applicable) ? Math.round(yes * 1000 / applicable) / 10 : null
      };
    });
  }

  function pushPayload(v) {
    if (!window.IPCCloud || !window.IPCCloud.pushRound) return Promise.reject(new Error('no-cloud'));
    var sc = score(v);
    return window.IPCCloud.pushRound({
      id: v.id, kind: v.kind, date: v.date,
      sections: sectionScores(v),
      yes: sc.yes, no: sc.no, na: sc.na, pct: sc.pct, complete: sc.complete, answered: sc.answered, total: sc.total,
      recordedBy: v.person || ''
    });
  }
  function push(v) {
    try { pushPayload(v).catch(function () {}); } catch (e) {}
  }

  /* ترحيل مرة واحدة: المرورات اللي اتسجلت على الجهاز قبل ما السيرفر يشتغل.
     مش بيتكرر: المستند بياخد نفس معرّف المرور، والمرور بيتعلّم محلياً بعد ما يوصل.
     والعضو بيرفع مرورات منشأته هو بس — القواعد على السيرفر بتمنع غير كده. */
  /* مفيش رفع تلقائي للمرورات القديمة.
     المراجعة والموافقة في legacy.js، والرفع بيتنادى من هناك بعد الضغط بس. */
  function migrate() { return Promise.resolve(0); }

  function newVisit(kind) {
    return { id: uid(), kind: kind, date: today(), facility: '', person: '', answers: {}, notes: {}, problems: [], createdAt: Date.now(), formRev: 3 };
  }


  /* ===== ملاحظات المرور =====
     ملاحظة تشغيلية بس: ممنوع أي اسم مريض أو رقم بطاقة أو رقم ملف أو صورة ملفات.
     مفيش أي خانة معرّفات في الشاشة، وفي فحص على النص نفسه قبل الحفظ. */
  var NOTE_KINDS = ['تأخير تحويل', 'توثيق ناقص', 'شيت إحصاء مش مستلم', 'خروج بناءً على طلب المريض', 'غير ذلك'];
  var NOTE_SEED = [
    { date: '2026-12-22', kind: 'توثيق ناقص', text: 'حالة وفاة بدون توثيق مراجعة المكافحة في الملف.' },
    { date: '2026-12-22', kind: 'توثيق ناقص', text: 'حالة أنيميا من غير خطة علاج موثقة.' },
    { date: '2026-12-22', kind: 'خروج بناءً على طلب المريض', text: 'حالة خرجت بناءً على طلبها قبل استكمال الخطة.' },
    { date: '2026-12-22', kind: 'شيت إحصاء مش مستلم', text: 'شيت الإحصاء الشهري مش مستلم من القسم.' }
  ];
  function notesArr() {
    if (!Array.isArray(data.notes)) {
      data.notes = data.notesSeeded ? [] : NOTE_SEED.map(function (n) {
        return { id: uid(), date: n.date, kind: n.kind, text: n.text, place: '', createdAt: Date.now() };
      });
      if (!data.notesSeeded) { data.notesSeeded = true; save(); }
    }
    return data.notes;
  }
  function privacyIssue(txt) {
    var t = String(txt || '');
    if (/\d{4,}/.test(t)) return 'فيه أرقام طويلة — ممكن تكون رقم ملف أو بطاقة. اكتب الملاحظة من غير أي رقم.';
    if (/اسم\s*المريض|رقم\s*(ال)?ملف|رقم\s*(ال)?بطاقة|هوية|هويه/.test(t)) return 'ممنوع اسم مريض أو رقم ملف أو بطاقة. سجّل الملاحظة التشغيلية بس.';
    return '';
  }
  function notesView() {
    var arr = notesArr();
    var html = '<div class="card rn-block"><div class="rn-bh">ملاحظات المرور (' + arr.length + ')</div>' +
      '<div class="hint">ملاحظة تشغيلية بس: مفيش اسم مريض ولا رقم ملف ولا بطاقة ولا صورة ملفات. الأدلة الأصلية مكانها الملف الرسمي المقفول.</div>';
    if (state.nerr) html += '<div class="sv-note" style="margin-top:8px">' + esc(state.nerr) + '</div>';
    if (state.nform) {
      html += '<div class="fld" style="margin-top:8px"><label>التاريخ</label><input id="rn-ndate" type="date" value="' + esc(today()) + '"></div>' +
        '<div class="fld"><label>النوع</label><select id="rn-nkind">' + NOTE_KINDS.map(function (k) { return '<option>' + esc(k) + '</option>'; }).join('') + '</select></div>' +
        '<div class="fld"><label>المكان / القسم (اختياري)</label><input id="rn-nplace" type="text" placeholder="مثال: العناية المركزة" autocomplete="off"></div>' +
        '<div class="fld"><label>الملاحظة</label><textarea id="rn-ntext" class="rn-notein" rows="3" style="height:auto" placeholder="الملاحظة التشغيلية بس — من غير أي اسم أو رقم" autocomplete="off"></textarea></div>' +
        '<div class="rn-two"><button class="btn btn-primary" type="button" data-rn-nsave="1">حفظ الملاحظة</button><button class="btn" type="button" data-rn-ncancel="1">إلغاء</button></div>';
    } else {
      html += '<button class="btn btn-primary" type="button" data-rn-nnew="1" style="width:100%;margin-top:8px">ملاحظة جديدة</button>';
    }
    html += '</div>';
    html += '<div class="card rn-block"><div class="rn-bh">المسجل</div>';
    if (!arr.length) html += '<div class="hint">مفيش ملاحظات مسجلة.</div>';
    arr.slice().reverse().forEach(function (n) {
      html += '<div class="rn-row"><div class="rn-r1"><b>' + esc(n.kind) + '</b><small>' + esc(dmy(n.date)) + (n.place ? ' · ' + esc(n.place) : '') + '</small><div style="font-size:11.5px;line-height:1.7">' + esc(n.text) + '</div></div>' +
        '<button class="del-btn" type="button" data-rn-ndel="' + n.id + '">امسح</button></div>';
    });
    html += '</div>';
    return html;
  }

  function listView() {
    var html = '<div class="card rn-block"><div class="rn-bh">المرور اليومي</div>' +
      '<div class="rn-two"><button class="btn btn-primary" type="button" data-rn-new="daily_hosp">مرور جديد — المستشفيات</button>' +
      '<button class="btn" type="button" data-rn-new="daily_units">مرور جديد — الوحدات</button></div>';
    if (D) {
      html += '<div class="rn-tr"><span>المستشفيات</span><span>' + totalItems(form('daily_hosp')) + ' بند · ' + (totalItems(form('daily_hosp')) * 2) + ' درجة</span></div>';
      html += '<div class="rn-tr"><span>الوحدات</span><span>' + totalItems(form('daily_units')) + ' بند · ' + (totalItems(form('daily_units')) * 2) + ' درجة</span></div>';
    }
    html += '</div>';
    var vs = data.visits.filter(function (v) { return v.kind === 'daily_hosp' || v.kind === 'daily_units'; });
    html += '<div class="card rn-block"><div class="rn-bh">المرورات المحفوظة (' + vs.length + ')</div>';
    if (!vs.length) html += '<div class="hint">مفيش مرور محفوظ لسه.</div>';
    vs.slice().reverse().forEach(function (v) {
      var s = score(v);
      html += '<div class="rn-row"><div class="rn-r1"><b>' + esc(v.facility || 'بدون اسم') + '</b><small>' + esc(dmy(v.date)) + ' · ' + esc(v.kind === 'daily_units' ? 'وحدات' : 'مستشفيات') + '</small></div>' +
        '<span class="rn-pct">' + (s.pct == null ? '—' : s.pct + '٪') + (v.draft ? ' <i class="rn-draft">مسودة</i>' : '') + '</span>' +
        '<button class="rn-x" type="button" data-rn-open="' + v.id + '">فتح</button>' +
        '<button class="del-btn" type="button" data-rn-del="' + v.id + '">امسح</button></div>';
    });
    html += '</div>';
    return html;
  }

  function visitView() {
    var v = state.visit, f = form(v.kind);
    if (!f) return '<div class="card rn-block">' + (loadErr || 'بيتحمّل…') + '</div>';
    var s = score(v);
    var html = '<button class="back" type="button" data-rn-back="1" style="padding:6px 0">→ رجوع للمرورات</button>';
    html += '<div class="card rn-block"><div class="rn-bh">بيانات المرور</div>' +
      '<div class="rn-two"><div class="fld"><label>التاريخ</label><input id="rn-date" type="text" inputmode="numeric" class="rn-in" placeholder="يوم/شهر/سنة" value="' + esc(dmy(v.date)) + '"></div>' +
      '<div class="fld"><label>المنشأة</label><input id="rn-fac" class="rn-in" value="' + esc(v.facility) + '" placeholder="اسم المستشفى / الوحدة" autocomplete="off"></div></div>' +
      '<div class="fld"><label>القائم بالمرور</label><input id="rn-person" class="rn-in" value="' + esc(v.person) + '" autocomplete="off"></div>' +
      '<div class="rn-hint">النموذج المطبوع مالوش غلاف — الحقول دي مضافة في التطبيق.</div></div>';

    html += '<div class="card rn-block rn-sum"><div class="rn-s1"><b id="rn-pct">' + (s.pct == null ? '—' : s.pct + '٪') + '</b><small>نسبة الالتزام (نعم ÷ نعم+لا)</small></div>' +
      '<div><b id="rn-score">' + s.score + '</b><small>الدرجة (نعم × ٢)</small></div>' +
      '<div><b id="rn-appl">' + s.applicable + '</b><small>بنود مطبقة</small></div>' +
      '<div><b id="rn-nac">' + s.na + '</b><small>NA (خارج الحساب)</small></div></div>' +
      '<div class="rn-hint" id="rn-prog" style="margin-top:6px">' + (s.complete
        ? ('متجاوب ' + s.answered + ' من ' + s.total + ' بند. نسبة الالتزام = نعم ÷ (نعم + لا) — «لا» = صفر، و«NA» خارج المقام. درجة ورقة الوزارة القديمة (نعم ٢ / لا ١): <b>' + s.paper + '</b> من ' + (s.total * 2) + '.')
        : ('<b style="color:#b45309">مرور غير مكتمل: متجاوب ' + s.answered + ' من ' + s.total + ' بند — مفيش نسبة التزام لحد ما البنود كلها تتجاوب، والمرور مش بيدخل في نسب المنشأة.</b>')) +
      '</div>';

    var SEC = secsOf(v), nSec = SEC.length;
    if (state.sec >= nSec) state.sec = 0;
    if (state.sec < 0) state.sec = 0;
    var secProg = {};
    SEC.forEach(function (x) {
      var sec = x.s, si = x.si;
      var done = 0, secNa = 0, use = itemsOf(v, sec);
      use.forEach(function (it) {
        var ii = sec.items.indexOf(it);
        var a = (v.answers || {})[si + ':' + ii];
        if (a && a !== 'na') done++;
        if (a === 'na') secNa++;
      });
      secProg[si] = { done: done, n: use.length, na: secNa };
    });
    html += '<div class="card rn-block rn-nav"><div class="rn-navtop"><b>قسم ' + (state.sec + 1) + ' من ' + nSec + '</b>' +
      '<span id="rn-saved">' + (state.savedAt ? 'محفوظ تلقائيًا ' + state.savedAt : '') + '</span></div>' +
      '<select id="rn-secsel" class="rn-in">' + SEC.map(function (x, i) {
        var si = x.si;
        return '<option value="' + si + '"' + (si === state.sec ? ' selected' : '') + '>' + (i + 1) + '. ' + esc(x.s.t) + ' — ' + secProg[si].done + '/' + secProg[si].n + '</option>';
      }).join('') + '</select>' +
      '<div class="rn-two" style="margin-top:7px">' +
      '<button class="btn" type="button" data-rn-sec="prev"' + (state.sec === 0 ? ' disabled' : '') + '>→ القسم اللي قبله</button>' +
      '<button class="btn btn-primary" type="button" data-rn-sec="next"' + (state.sec === nSec - 1 ? ' disabled' : '') + '>القسم اللي بعده →</button>' +
      '</div></div>';
    SEC.forEach(function (x) {
      var sec = x.s, si = x.si;
      if (si !== state.sec) return;
      var done = secProg[si].done, secNa = secProg[si].na;
      html += '<div class="card rn-block"><div class="rn-sec">' + esc(sec.t) + ' <i>' + done + '/' + sec.items.length + (secNa ? ' · NA ' + secNa : '') + '</i></div>';
      itemsOf(v, sec).forEach(function (it) {
        var ii = sec.items.indexOf(it);
        var k = si + ':' + ii, a = (v.answers || {})[k];
        var note = (v.notes || {})[k] || '';
        var flipped = (!v.formRev && String(it.t || '').indexOf('\u0635\u0646\u062f\u0648\u0642 \u0627\u0644\u0623\u0645\u0627\u0646') >= 0);
        html += '<div class="rn-item"><div class="rn-q"><span class="rn-n">' + it.n + '.</span>' + (it.isNew ? '<span class="rn-new">جديد</span> ' : '') + esc(it.t) + '</div>' +
          (flipped && a ? '<div class="rn-flip">\u0627\u0644\u0628\u0646\u062f \u062f\u0647 \u0627\u062a\u0639\u062f\u0644 \u0641\u064a 13/12/2026 \u0644\u0635\u064a\u063a\u0629 \u0645\u0648\u062c\u0628\u0629\u060c \u0648\u0627\u0644\u0625\u062c\u0627\u0628\u0629 \u0627\u0644\u0645\u062d\u0641\u0648\u0638\u0629 \u062f\u064a \u0643\u0627\u0646\u062a \u0639\u0644\u0649 \u0627\u0644\u0635\u064a\u063a\u0629 \u0627\u0644\u0642\u062f\u064a\u0645\u0629 (\u063a\u064a\u0631 \u0645\u063a\u0637\u0627\u0629). \u0631\u0627\u062c\u0639\u0647\u0627 \u0648\u0627\u062d\u0641\u0638 \u0645\u0646 \u062c\u062f\u064a\u062f.</div>' : '') +
          '<div class="rn-yn">' +
          '<button class="rn-b' + (a === 'y' ? ' on y' : '') + '" type="button" data-rn-a="y" data-rn-k="' + k + '">نعم ٢</button>' +
          '<button class="rn-b' + (a === 'n' ? ' on n' : '') + '" type="button" data-rn-a="n" data-rn-k="' + k + '">لا ٠</button>' +
          '<button class="rn-b' + (a === 'na' ? ' on na' : '') + '" type="button" data-rn-a="na" data-rn-k="' + k + '">NA</button>' +
          '<button class="rn-b rn-nb' + (note ? ' has' : '') + '" type="button" data-rn-note="' + k + '">ملاحظة</button>' +
          '</div>' +
          (state.noteOpen[k] ? '<input class="rn-notein" data-rn-notein="' + k + '" value="' + esc(note) + '" placeholder="ملاحظة على البند" autocomplete="off">' : '') +
          '</div>';
      });
      html += '</div>';
    });

    html += '<div class="card rn-block"><div class="rn-bh">المشاكل (' + (v.problems || []).length + ')</div>';
    (v.problems || []).forEach(function (p, i) {
      html += '<div class="rn-row"><div class="rn-r1"><b>' + esc(p.t) + '</b><small>' + esc(p.sec) + '</small></div>' +
        '<button class="rn-x" type="button" data-rn-pdel="' + i + '">✕</button></div>';
    });
    html += '<div class="rn-two" style="margin-top:8px"><select id="rn-psec" class="rn-in">' +
      SEC.map(function (x) { return '<option>' + esc(x.s.t) + '</option>'; }).join('') + '</select>' +
      '<input id="rn-ptext" class="rn-in" placeholder="اكتب المشكلة" autocomplete="off"></div>' +
      '<button class="btn" type="button" data-rn-padd="1" style="width:100%;margin-top:6px">أضف مشكلة</button></div>';

    if (state.warn) html += '<div class="rn-hint" style="color:#b45309;margin-bottom:6px">' + esc(state.warn) + '</div>';
    html += (s.complete ? '' : '<div class="rn-hint" style="color:#b45309;margin-bottom:6px">لسه فيه ' + (s.total - s.answered) + ' بند من غير إجابة — المرور هيتحفظ «غير مكتمل» ومش هيدخل في نسب المنشأة.</div>') +
      '<div class="rn-two"><button class="btn btn-primary" type="button" data-rn-save="1">حفظ المرور</button>' +
      '<button class="btn" type="button" data-rn-save="force">احفظ كغير مكتمل</button></div>' +
      '<button class="btn" type="button" data-rn-back="1" style="width:100%;margin-top:8px">رجوع</button>';
    return html;
  }

  function placeholder(name, kind) {
    var f = form(kind);
    var n = f ? totalItems(f) : 0;
    return '<div class="card rn-block"><div class="rn-bh">' + esc(name) + '</div>' +
      '<div class="hint">البنود اتحملت (' + n + ' بند) والشاشة بتتبني. المرور اليومي شغال دلوقتي.</div></div>';
  }

  function render() {
    var root = $('rnRoot');
    if (!root) return;
    var chips = [['daily', 'المرور اليومي'], ['notes', 'ملاحظات المرور'], ['monthly', 'الشهري'], ['nicu', 'الرعاية']]
      .map(function (c) { return '<button class="chip-btn' + (state.view === c[0] ? ' on' : '') + '" type="button" data-rn-view="' + c[0] + '">' + c[1] + '</button>'; }).join('');
    var html = '<div class="chips" style="margin-bottom:10px">' + chips + '</div>';
    if (loadErr) { root.innerHTML = html + '<div class="card rn-block">' + esc(loadErr) + '</div>'; return; }
    if (state.view === 'daily') html += state.visit ? visitView() : listView();
    else if (state.view === 'notes') html += notesView();
    else if (state.view === 'monthly') html += '<div id="mnRoot"></div>';
    else if (state.view === 'nicu') html += '<div id="crRoot"></div>';
    else html += '<div id="isoRoot"></div>';
    root.innerHTML = html;
    if (state.view === 'monthly' && window.IPCMonthly) { try { IPCMonthly.open(); } catch (e) {} }
    if (state.view === 'nicu' && window.IPCCare) { try { IPCCare.open(); } catch (e) {} }
    if (state.view === 'iso' && window.IPCIsolation) { try { IPCIsolation.open(); } catch (e) {} }
  }

  function cur() { return state.visit; }

  function bind() {
    var root = $('rnRoot');
    if (!root || root._bound) return;
    root._bound = true;
    root.addEventListener('click', function (e) {
      var t = e.target.closest('[data-rn-view],[data-rn-new],[data-rn-open],[data-rn-back],[data-rn-a],[data-rn-note],[data-rn-padd],[data-rn-pdel],[data-rn-save],[data-rn-sec],[data-rn-del],[data-rn-alt],[data-rn-nnew],[data-rn-ncancel],[data-rn-nsave],[data-rn-ndel]');
      if (!t) return;
      if (t.hasAttribute('data-rn-view')) { state.view = t.getAttribute('data-rn-view'); state.visit = null; state.nform = false; state.nerr = ''; render(); return; }
      if (t.hasAttribute('data-rn-nnew')) { state.nform = true; state.nerr = ''; render(); return; }
      if (t.hasAttribute('data-rn-ncancel')) { state.nform = false; state.nerr = ''; render(); return; }
      if (t.hasAttribute('data-rn-nsave')) {
        var nk = ($('rn-nkind') || {}).value || NOTE_KINDS[0];
        var nd = ($('rn-ndate') || {}).value || today();
        var np = ($('rn-nplace') || {}).value || '';
        var nt = ($('rn-ntext') || {}).value || '';
        var bad = privacyIssue(nt) || privacyIssue(np);
        if (!nt.trim()) { state.nerr = 'اكتب الملاحظة.'; render(); return; }
        if (bad) { state.nerr = bad; render(); return; }
        notesArr().push({ id: uid(), date: nd, kind: nk, place: np.trim(), text: nt.trim(), createdAt: Date.now() });
        save(); state.nform = false; state.nerr = ''; render(); toast('الملاحظة اتسجلت'); return;
      }
      if (t.hasAttribute('data-rn-ndel')) {
        var nid = t.getAttribute('data-rn-ndel');
        data.notes = notesArr().filter(function (x) { return x.id !== nid; });
        save(); render(); return;
      }
      if (t.hasAttribute('data-rn-new')) { state.visit = newVisit(t.getAttribute('data-rn-new')); state.sec = 0; state.savedAt = ''; render(); window.scrollTo(0, 0); return; }
      if (t.hasAttribute('data-rn-open')) {
        var id = t.getAttribute('data-rn-open');
        data.visits.forEach(function (v) { if (v.id === id) state.visit = v; });
        state.sec = 0; render(); window.scrollTo(0, 0); return;
      }
      if (t.hasAttribute('data-rn-back')) { state.visit = null; render(); window.scrollTo(0, 0); return; }
      if (t.hasAttribute('data-rn-del')) {
        var delId = t.getAttribute('data-rn-del');
        var target = null;
        data.visits.forEach(function (x) { if (x.id === delId) target = x; });
        if (!target) return;
        var isDraft = !!target.draft;
        if (window.IPCDel) {
          IPCDel.ask({
            id: target.id,
            label: (isDraft ? 'مسودة مرور ' : 'مرور ') + (target.kind === 'daily_units' ? 'وحدات' : 'مستشفيات') + ' — ' + (target.facility || 'بدون اسم'),
            date: target.date, by: target.person || '', cloud: !isDraft,
            del: function () {
              data.visits = data.visits.filter(function (x) { return x.id !== delId; });
              if (state.visit && state.visit.id === delId) state.visit = null;
              save();
            },
            after: function () { render(); }
          });
        }
        return;
      }
      if (t.hasAttribute('data-rn-alt')) { state.alt = !state.alt; render(); return; }
      if (t.hasAttribute('data-rn-sec')) {
        var dir = t.getAttribute('data-rn-sec');
        var vv0 = cur(); var nn = secsOf(vv0).length;
        state.sec = dir === 'next' ? Math.min(nn - 1, state.sec + 1) : Math.max(0, state.sec - 1);
        if (vv0) autosave(vv0);
        render(); window.scrollTo(0, 0);
        return;
      }
      if (t.hasAttribute('data-rn-a')) {
        var v = cur(); if (!v) return;
        var k = t.getAttribute('data-rn-k'), a = t.getAttribute('data-rn-a');
        v.answers = v.answers || {};
        v.answers[k] = v.answers[k] === a ? '' : a;
        var grp = t.parentNode;
        var bs = grp.querySelectorAll('[data-rn-a]');
        for (var i = 0; i < bs.length; i++) {
          var bb = bs[i];
          bb.className = 'rn-b' + (bb.getAttribute('data-rn-a') === v.answers[k] ? ' on ' + (v.answers[k] === 'y' ? 'y' : v.answers[k] === 'n' ? 'n' : 'na') : '');
        }
        var sc = score(v);
        if ($('rn-pct')) $('rn-pct').textContent = sc.pct == null ? '—' : sc.pct + '٪';
        autosave(v);
        if (state.alt) render();
        if ($('rn-score')) $('rn-score').textContent = sc.score;
        if ($('rn-appl')) $('rn-appl').textContent = sc.applicable;
        if ($('rn-nac')) $('rn-nac').textContent = sc.na;
        if ($('rn-prog')) {
          var pg = $('rn-prog');
          if (sc.complete) {
            pg.innerHTML = 'متجاوب ' + sc.answered + ' من ' + sc.total + ' بند. نسبة الالتزام = نعم ÷ (نعم + لا) — «لا» = صفر، و«NA» خارج المقام. درجة ورقة الوزارة القديمة (نعم ٢ / لا ١): <b>' + sc.paper + '</b> من ' + (sc.total * 2) + '.';
          } else {
            pg.innerHTML = '<b style="color:#b45309">مرور غير مكتمل: متجاوب ' + sc.answered + ' من ' + sc.total + ' بند — مفيش نسبة التزام لحد ما البنود كلها تتجاوب، والمرور مش بيدخل في نسب المنشأة.</b>';
          }
        }
        return;
      }
      if (t.hasAttribute('data-rn-note')) {
        var kk = t.getAttribute('data-rn-note');
        state.noteOpen[kk] = !state.noteOpen[kk];
        var item = t.closest('.rn-item');
        var ex = item.querySelector('[data-rn-notein]');
        if (state.noteOpen[kk] && !ex) {
          var inp = document.createElement('input');
          inp.className = 'rn-notein';
          inp.setAttribute('data-rn-notein', kk);
          inp.placeholder = 'ملاحظة على البند';
          inp.value = (cur() && cur().notes && cur().notes[kk]) || '';
          item.appendChild(inp);
          inp.focus();
        } else if (!state.noteOpen[kk] && ex) { ex.parentNode.removeChild(ex); }
        return;
      }
      if (t.hasAttribute('data-rn-padd')) {
        var vv = cur(); if (!vv) return;
        var txt = (($('rn-ptext') || {}).value || '').trim();
        if (!txt) { toast('اكتب المشكلة'); return; }
        vv.problems = vv.problems || [];
        vv.problems.push({ t: txt, sec: ($('rn-psec') || {}).value || '' });
        render(); return;
      }
      if (t.hasAttribute('data-rn-pdel')) { var v2 = cur(); if (!v2) return; v2.problems.splice(Number(t.getAttribute('data-rn-pdel')), 1); render(); return; }
      if (t.hasAttribute('data-rn-save')) {
        var v3 = cur(); if (!v3) return;
        var force = t.getAttribute('data-rn-save') === 'force';
        var sc3 = score(v3);
        if (!sc3.complete && !force) {
          state.warn = 'المرور ناقص: متجاوب ' + sc3.answered + ' من ' + sc3.total + ' بند. كمّل البنود الفاضية، أو احفظه كغير مكتمل (مش هيدخل في النسب).';
          render(); return;
        }
        v3.incompleteOk = !sc3.complete;
        var iso2 = toISO(($('rn-date') || {}).value || '');
        if (iso2) v3.date = iso2;
        v3.facility = (($('rn-fac') || {}).value || '').trim();
        v3.person = (($('rn-person') || {}).value || '').trim();
        if (!v3.facility) { toast('اكتب اسم المنشأة'); return; }
        var found = -1;
        data.visits.forEach(function (x, i) { if (x.id === v3.id) found = i; });
        delete v3.draft;
        if (found >= 0) data.visits[found] = v3; else data.visits.push(v3);
        save(); push(v3); state.visit = null; state.savedAt = ''; render(); toast('المرور اتحفظ');
        return;
      }
    });
    root.addEventListener('change', function (e) {
      if (e.target && e.target.id === 'rn-secsel') {
        state.sec = Number(e.target.value) || 0;
        var vv1 = cur(); if (vv1) autosave(vv1);
        render(); window.scrollTo(0, 0);
      }
    });
    root.addEventListener('input', function (e) {
      var el = e.target;
      if (state.visit && (el.id === 'rn-fac' || el.id === 'rn-person' || el.id === 'rn-date')) {
        if (el.id === 'rn-fac') state.visit.facility = el.value;
        if (el.id === 'rn-person') state.visit.person = el.value;
        if (el.id === 'rn-date') { var iso = toISO(el.value); if (iso) state.visit.date = iso; }
        return;
      }
      if (el.hasAttribute && el.hasAttribute('data-rn-notein')) {
        var v = cur(); if (!v) return;
        v.notes = v.notes || {};
        v.notes[el.getAttribute('data-rn-notein')] = el.value;
        autosave(v);
        return;
      }
    });
  }

  function toast(m) {
    var t = $('toast');
    if (!t) return;
    t.textContent = m; t.classList.add('on');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { t.classList.remove('on'); }, 2400);
  }

  function css() {
    if ($('rn-style')) return;
    var st = document.createElement('style');
    st.id = 'rn-style';
    st.textContent = [
      '.rn-block{padding:12px 13px;margin-bottom:10px}',
      '.rn-bh{font-size:12.5px;font-weight:800;color:var(--teal-d);margin-bottom:8px}',
      '.rn-two{display:grid;grid-template-columns:1fr 1fr;gap:7px}',
      '.rn-in{width:100%;min-height:44px;border:1px solid var(--line);border-radius:11px;background:#f8fbfc;color:var(--ink);padding:9px 11px;font-size:12.5px;font-weight:600;font-family:inherit}',
      '.rn-hint{font-size:10.5px;color:var(--muted);margin-top:6px}',
      '.rn-tr{display:flex;justify-content:space-between;gap:8px;font-size:11.5px;padding:6px 0;border-bottom:1px dotted #e6eef2}',
      '.rn-tr span:last-child{font-weight:800;color:var(--teal-d)}',
      '.rn-sum{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;text-align:center;position:sticky;top:0;z-index:5;background:#fff}',
      '.rn-sum b{display:block;font-size:17px;font-weight:800;color:var(--teal-d)}',
      '.rn-sum small{display:block;font-size:9px;color:var(--muted);line-height:1.3}',
      '.rn-sec{font-size:12px;font-weight:800;color:var(--ink);margin-bottom:8px;line-height:1.5}',
      '.rn-sec i{font-style:normal;font-size:10px;color:var(--muted);font-weight:700}',
      '.rn-item{border-bottom:1px dotted #eef3f6;padding:8px 0}',
      '.rn-q{font-size:11.5px;line-height:1.65;font-weight:600;margin-bottom:6px}',
      '.rn-n{color:var(--muted);font-weight:800;margin-inline-end:4px}',
      '.rn-yn{display:grid;grid-template-columns:repeat(4,1fr);gap:5px}',
      '.rn-b{min-height:40px;border:1px solid var(--line);background:#f8fbfc;color:var(--muted);border-radius:10px;font-size:11px;font-weight:800;font-family:inherit}',
      '.rn-b.on.y{background:#e6f4ec;border-color:#8fcfae;color:#0f5132}',
      '.rn-b.on.n{background:#fdeceb;border-color:#e3a9a4;color:#9b1c1c}',
      '.rn-b.on.na{background:#eef2f5;border-color:#b9c6cf;color:#41535e}',
      '.rn-b.has{border-color:var(--teal);color:var(--teal-d)}',
      '.rn-notein{width:100%;margin-top:6px;min-height:38px;border:1px solid var(--line);border-radius:9px;padding:7px 9px;font-size:11.5px;font-family:inherit;background:#fff}',
      '.rn-row{display:flex;align-items:center;gap:8px;padding:7px 0;border-bottom:1px dotted #eef3f6}',
      '.rn-r1{flex:1;min-width:0}.rn-r1 b{display:block;font-size:12px}.rn-r1 small{display:block;font-size:10px;color:var(--muted)}',
      '.rn-pct{font-size:12px;font-weight:800;color:var(--teal-d)}',
      '.rn-x{border:1px solid var(--line);background:#fff;color:var(--teal-d);border-radius:9px;padding:6px 9px;font-size:11px;font-weight:800;font-family:inherit}',
      '.rn-nav{position:sticky;top:0;z-index:6;background:#fff}',
      '.rn-navtop{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:7px}',
      '.rn-navtop b{font-size:12.5px;color:var(--teal-d)}',
      '.rn-navtop span{font-size:10px;color:var(--muted);font-weight:700}',
      '.rn-nav .btn{min-height:48px}',
      '.rn-del{border:1px solid #e3a9a4;background:#fdeceb;color:#9b1c1c;border-radius:9px;padding:6px 9px;font-size:12px;font-weight:800;font-family:inherit;min-height:36px}',
      '.rn-draft{font-style:normal;font-size:9px;font-weight:800;background:#fff3d6;color:#8a5b06;border-radius:6px;padding:1px 5px;margin-inline-start:4px}'
    ].join('');
    document.head.appendChild(st);
  }

  return {
    migrate: migrate,
    payloadFor: function (v) {
      try { return (D ? Promise.resolve() : loadDef()).then(function () { return pushPayload(v); }); } catch (e) { return Promise.reject(e); }
    },
    open: function () {
      css(); load(); bind();
      if (!D) { render(); loadDef().then(render); } else render();
    }
  };
})();
