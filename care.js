/* IPC tracker — «الرعاية»: تقييم إجراءات مكافحة العدوى بقسم الرعاية المركزة للأطفال حديثي الولادة.
   210 بندًا في 7 أقسام مقيّمة + جدول مستلزمات (174–210) + أربع استمارات أدوار + صفحة تجميع.
   السلّم المطبوع: 2 / 1 / 0 / NA. NA بره المقام. النسبة = الدرجة ÷ (2 × المقام) × 100.
   الأوزان المطبوعة على صفحة التجميع تُطبع كما هي: 4.8 / 6.2 / 8.4 / 46.6 / 5.2 / 2.8 / 26.
   بنود نظافة وتطهير الأيدي = 41–46؛ أقل من 75٪ ← خصم 5 نقاط بسبب إلزامي. */
window.IPCCare = (function () {
  'use strict';

  var D = null, loadErr = '';
  var data = { assessments: [] };
  var state = { view: 'list', a: null, sheet: 0, noteOpen: {} };

  var WEIGHTS = [4.8, 6.2, 8.4, 46.6, 5.2, 2.8, 26];
  var SCORED = 7;                 /* sections 0..6 مقيّمة */
  var SUPPLIES = 7;               /* جدول مستلزمات 174–210 — بيانات، مش درجة */
  var ROLES = 8;                  /* استمارات الأدوار الأربع */
  var ROLE_SPLIT = [10, 9, 7, 5];
  var SEC_NAMES = [
    'أولاً: سياسات وخطط العمل (1–9)',
    'ثانياً: البنية الأساسية الضرورية (10–22)',
    'ثالثاً: القوى البشرية المؤهلة (23–40)',
    'رابعاً: الالتزام بإجراءات مكافحة العدوى (41–138)',
    'خامساً: ترصد العدوى المكتسبة (139–149)',
    'سادساً: الاستخدام الرشيد للمضادات الحيوية (150–155)',
    'سابعاً: المستلزمات والمعدات والأجهزة الطبية (156–173)'
  ];
  function secName(si) { return SEC_NAMES[si] || ((secs()[si] || {}).t || ''); }
  var ROLE_NAMES = ['مدير المستشفى', 'رئيس قسم الرعاية المركزة للأطفال حديثي الولادة', 'الفريق الصحي بالرعاية المركزة', 'فريق مكافحة العدوى'];
  var HH_FROM = 0, HH_TO = 5;     /* بنود 41–46 = أول 6 بنود في «رابعاً» */

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function uid() { return 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function today() { return new Date().toISOString().slice(0, 10); }
  function dmy(iso) { var p = String(iso || '').split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : ''; }
  function toISO(t) {
    var s = String(t || '').trim();
    var m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s);
    if (m) return m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
    return '';
  }
  function num(v) { var n = parseFloat(String(v == null ? '' : v).replace(/[^\d.]/g, '')); return isFinite(n) ? n : 0; }
  function r1(n) { return Math.round(n * 10) / 10; }

  function load() {
    var d = null;
    try { d = IPCStore.getBlob ? IPCStore.getBlob('care') : null; } catch (e) { d = null; }
    data = d && typeof d === 'object' ? d : { assessments: [] };
    if (!Array.isArray(data.assessments)) data.assessments = [];
  }
  function save() { try { if (IPCStore.setBlob) IPCStore.setBlob('care', data); } catch (e) {} }

  function loadDef() {
    return fetch('./rounds.json?t=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); })
      .then(function (j) { D = j.nicu; loadErr = ''; })
      .catch(function (e) { loadErr = 'ملف البنود مش محمّل: ' + e.message; });
  }

  function secs() { return (D && D.sections) || []; }
  function secPts(sec) { return (sec.items || []).length * 2; }

  /* درجة قسم واحد: y=2، p=1، z=0، na بره المقام */
  function secScore(a, si) {
    var sec = secs()[si]; if (!sec) return { score: 0, appl: 0, max: 0, na: 0, pct: null };
    var score = 0, appl = 0, na = 0;
    sec.items.forEach(function (it, ii) {
      var v = (a.answers || {})[si + ':' + ii];
      if (v === 'y') { score += 2; appl++; }
      else if (v === 'p') { score += 1; appl++; }
      else if (v === 'z') { appl++; }
      else if (v === 'na') { na++; }
    });
    return { score: score, appl: appl, max: secPts(sec), na: na, pct: appl ? r1(score * 100 / (2 * appl)) : null };
  }

  function hhScore(a) {
    var sec = secs()[3]; if (!sec) return { score: 0, appl: 0, pct: null };
    var score = 0, appl = 0;
    for (var ii = HH_FROM; ii <= HH_TO; ii++) {
      var v = (a.answers || {})['3:' + ii];
      if (v === 'y') { score += 2; appl++; }
      else if (v === 'p') { score += 1; appl++; }
      else if (v === 'z') { appl++; }
    }
    return { score: score, appl: appl, pct: appl ? r1(score * 100 / (2 * appl)) : null };
  }

  /* جدول المستلزمات 174–210: نسبة لوحدها، مش داخلة في الـ100% بتوع الأقسام السبعة */
  function suppliesScore(a) {
    var sec = secs()[SUPPLIES]; if (!sec) return { n: 0, done: 0, sum: 0, max: 0, pct: null };
    var n = (sec.items || []).length, done = 0, sum = 0;
    sec.items.forEach(function (it) {
      var sv = (a.supplies || {})['s' + it.n] || {};
      if (sv.ev === '0' || sv.ev === '1' || sv.ev === '2') { done++; sum += Number(sv.ev); }
    });
    return { n: n, done: done, sum: sum, max: n * 2, pct: n ? r1(sum * 100 / (n * 2)) : null };
  }

  function roleScore(a, sheet) {
    var sec = secs()[ROLES]; if (!sec) return { score: 0, appl: 0, n: 0, pct: null };
    var from = 0;
    for (var i = 0; i < sheet; i++) from += ROLE_SPLIT[i];
    var n = ROLE_SPLIT[sheet], score = 0, appl = 0;
    for (var k = from; k < from + n; k++) {
      var v = (a.roles || {})[sheet + ':' + k];
      if (v === 'y') { score += 2; appl++; }
      else if (v === 'p') { score += 1; appl++; }
      else if (v === 'z') { appl++; }
    }
    return { score: score, appl: appl, n: n, pct: appl ? r1(score * 100 / (2 * appl)) : null };
  }

  function total(a) {
    var sum = 0, rows = [];
    for (var si = 0; si < SCORED; si++) {
      var s = secScore(a, si);
      var w = WEIGHTS[si];
      var contrib = s.pct == null ? 0 : s.pct * w / 100;
      sum += contrib;
      rows.push({ si: si, t: secName(si), w: w, score: s.score, appl: s.appl, pct: s.pct, contrib: r1(contrib) });
    }
    var hh = hhScore(a);
    var penaltyOn = !!a.penalty;
    var after = r1(penaltyOn ? Math.max(0, sum - 5) : sum);
    return { rows: rows, pct: r1(sum), hh: hh, penaltyOn: penaltyOn, after: after };
  }

  function newAssessment() {
    return { id: uid(), date: today(), facility: '', gov: '', person: '', incubators: '', children: '', answers: {}, notes: {}, roles: {}, supplies: {}, penalty: false, penaltyWhy: '', problems: [], createdAt: Date.now() };
  }

  function listView() {
    var html = '<div class="card rn-block"><div class="rn-bh">تقييم الرعاية المركزة للأطفال حديثي الولادة</div>' +
      '<div class="rn-hint" style="margin-bottom:8px">210 بندًا في 7 أقسام مقيّمة + جدول مستلزمات 174–210 + أربع استمارات أدوار + صفحة تجميع بالأوزان المطبوعة.</div>' +
      '<button class="btn btn-primary" type="button" data-cr-new="1" style="width:100%">تقييم جديد — الرعاية</button></div>';
    if (D) {
      var n = 0; secs().forEach(function (s, i) { if (i < SCORED) n += s.items.length; });
      html += '<div class="card rn-block"><div class="rn-bh">الورق المطبوع</div>' +
        '<div class="rn-tr"><span>بنود مقيّمة (أولاً–سابعاً)</span><span>' + n + ' بند · ' + (n * 2) + ' درجة</span></div>' +
        '<div class="rn-tr"><span>جدول المستلزمات</span><span>' + (secs()[SUPPLIES] ? secs()[SUPPLIES].items.length : 0) + ' صنف (بيانات)</span></div>' +
        '<div class="rn-tr"><span>استمارات الأدوار</span><span>4 استمارات · 31 معيارًا (بلا NA)</span></div>' +
        '<div class="rn-hint">الأوزان المطبوعة على صفحة التجميع: 4.8 · 6.2 · 8.4 · 46.6 · 5.2 · 2.8 · 26٪. بتتطبع زي ما هي، والحساب من البنود.</div></div>';
    }
    var vs = data.assessments;
    html += '<div class="card rn-block"><div class="rn-bh">التقييمات المحفوظة (' + vs.length + ')</div>';
    if (!vs.length) html += '<div class="hint">مفيش تقييم محفوظ لسه.</div>';
    vs.slice().reverse().forEach(function (a) {
      var t = total(a);
      html += '<div class="rn-row"><div class="rn-r1"><b>' + esc(a.facility || 'بدون اسم') + '</b><small>' + esc(dmy(a.date)) + (a.gov ? ' · ' + esc(a.gov) : '') + '</small></div>' +
        '<span class="rn-pct">' + (t.after == null ? '—' : t.after + '٪') + '</span>' +
        '<button class="rn-x" type="button" data-cr-open="' + a.id + '">فتح</button>' +
        '<button class="del-btn" type="button" data-cr-del="' + a.id + '">امسح</button></div>';
    });
    html += '</div>';
    return html;
  }

  function aggregation(a) {
    var t = total(a);
    var html = '<div class="card rn-block"><div class="rn-bh">صفحة التجميع — نسبة كل بند من إجمالي التقييم</div>' +
      '<div class="rn-hint" style="margin-bottom:6px">الوزن المطبوع كما هو، والبسط والمقام محسوبان من البنود.</div>';
    t.rows.forEach(function (r) {
      html += '<div class="rn-tr"><span>' + esc(shortName(r.t)) + '</span><span>' + r.w + '٪</span></div>' +
        '<div class="rn-tr" style="border:0;padding-top:0"><span style="color:var(--muted);font-size:10.5px">' + r.score + ' ÷ ' + (2 * r.appl) + '</span><span>' + (r.pct == null ? 'مش محسوب' : r.pct + '٪') + '</span></div>';
    });
    html += '<div class="rn-tr"><span><b>إجمالي التقييم</b></span><span>' + t.pct + '٪</span></div>';
    html += '<div class="rn-hint">نظافة وتطهير الأيدي (41–46): ' + (t.hh.pct == null ? 'مش محسوب' : t.hh.pct + '٪') + ' — لو أقل من 75٪ بيتخصم 5 نقاط.</div>';
    html += '<label class="cr-chk"><input type="checkbox" id="cr-pen"' + (a.penalty ? ' checked' : '') + '> خصم نقاط جزاء 5٪ من إجمالي التقييم</label>';
    if (a.penalty) html += '<div class="fld" style="margin-top:6px"><label>سبب الخصم (إلزامي)</label><input id="cr-penwhy" class="rn-in" value="' + esc(a.penaltyWhy || '') + '" placeholder="اكتب السبب" autocomplete="off"></div>';
    html += '<div class="rn-tr" style="border-top:1px solid var(--line);margin-top:8px;padding-top:8px"><span><b>الإجمالي بعد الخصم</b></span><span style="font-size:15px">' + t.after + '٪</span></div>';
    html += '</div>';

    html += '<div class="card rn-block"><div class="rn-bh">استمارات الأدوار الأربع</div>';
    ROLE_NAMES.forEach(function (nm, i) {
      var rs = roleScore(a, i);
      html += '<div class="rn-tr"><span>' + esc(nm) + '</span><span>' + rs.score + '/' + (2 * rs.n) + (rs.pct == null ? ' · مش محسوب' : ' · ' + rs.pct + '٪') + '</span></div>';
    });
    html += '<div class="rn-hint">الاستمارات سلّمها 2/1/0 وبلا NA، وبتتقيّم لوحدها — مش داخلة في إجمالي الـ210.</div></div>';
    return html;
  }

  function shortName(t) {
    var s = String(t || '').replace(/^ملحق\s+/, '');
    var i = s.indexOf(':');
    return i > 0 && i < 40 ? s.slice(0, i) : s.slice(0, 46);
  }

  function itemButtons(a, si, ii) {
    var k = si + ':' + ii, v = (a.answers || {})[k];
    var note = (a.notes || {})[k] || '';
    return '<div class="rn-yn" style="grid-template-columns:repeat(5,1fr)">' +
      btn('y', '٢', v) + btn('p', '١', v) + btn('z', '٠', v) + btn('na', 'NA', v) +
      '<button class="rn-b rn-nb' + (note ? ' has' : '') + '" type="button" data-cr-note="' + k + '">ملاحظة</button></div>' +
      (state.noteOpen[k] ? '<input class="rn-notein" data-cr-notein="' + k + '" value="' + esc(note) + '" placeholder="ملاحظة على البند" autocomplete="off">' : '');
  }
  function btn(val, label, cur) {
    var cls = 'rn-b' + (cur === val ? ' on ' + (val === 'y' ? 'y' : val === 'na' ? 'na' : val === 'z' ? 'n' : '') : '');
    return '<button class="' + cls + '" type="button" data-cr-a="' + val + '" data-cr-k="' + (arguments[3] || '') + '">' + label + '</button>';
  }

  function visitView() {
    var a = state.a;
    if (!D) return '<div class="card rn-block">' + (loadErr || 'بيتحمّل…') + '</div>';
    var t = total(a);
    var html = '<button class="back" type="button" data-cr-back="1" style="padding:6px 0">→ رجوع</button>';
    html += '<div class="card rn-block"><div class="rn-bh">header النموذج</div>' +
      '<div class="fld"><label>اسم المنشأة</label><input id="cr-fac" class="rn-in" value="' + esc(a.facility) + '" autocomplete="off"></div>' +
      '<div class="rn-two" style="margin-top:7px"><div class="fld"><label>المحافظة</label><input id="cr-gov" class="rn-in" value="' + esc(a.gov) + '" autocomplete="off"></div>' +
      '<div class="fld"><label>التاريخ</label><input id="cr-date" class="rn-in" inputmode="numeric" placeholder="يوم/شهر/سنة" value="' + esc(dmy(a.date)) + '"></div></div>' +
      '<div class="rn-two" style="margin-top:7px"><div class="fld"><label>القائم بالمرور</label><input id="cr-person" class="rn-in" value="' + esc(a.person) + '" autocomplete="off"></div>' +
      '<div class="fld"><label>عدد المحاضن</label><input id="cr-inc" class="rn-in" inputmode="numeric" value="' + esc(a.incubators) + '"></div></div>' +
      '<div class="fld" style="margin-top:7px"><label>عدد الأطفال وقت المرور</label><input id="cr-kids" class="rn-in" inputmode="numeric" value="' + esc(a.children) + '"></div></div>';

    html += '<div class="card rn-block rn-sum"><div class="rn-s1"><b id="cr-pct">' + t.after + '٪</b><small>الإجمالي (محسوب)</small></div>' +
      '<div><b id="cr-hh">' + (t.hh.pct == null ? '—' : t.hh.pct + '٪') + '</b><small>نظافة الأيدي</small></div>' +
      '<div><b id="cr-na">' + countNa(a) + '</b><small>NA (بره المقام)</small></div>' +
      '<div><b id="cr-done">' + countDone(a) + '</b><small>بنود اتقيّمت</small></div></div>';

    secs().forEach(function (sec, si) {
      if (si === ROLES) return;
      if (si === SUPPLIES) {
        html += '<div class="card rn-block"><div class="rn-sec">' + esc(sec.t) + '</div>' +
          '<div class="rn-hint" style="margin-bottom:8px">جدول بيانات — مش داخل في الدرجة. الصنف | الوحدة | الكمية المتوفرة | الاستهلاك الشهري | التقييم 0-1-2.</div>';
        sec.items.forEach(function (it, ii) {
          var k = 's' + it.n, sv = (a.supplies || {})[k] || {};
          html += '<div class="rn-item"><div class="rn-q"><span class="rn-n">' + it.n + '.</span>' + esc(it.t) + '</div>' +
            '<div class="rn-two"><input class="rn-in" data-cr-sup="' + k + '" data-cr-f="unit" value="' + esc(sv.unit || '') + '" placeholder="الوحدة" autocomplete="off">' +
            '<input class="rn-in" data-cr-sup="' + k + '" data-cr-f="qty" inputmode="numeric" value="' + esc(sv.qty || '') + '" placeholder="الكمية المتوفرة"></div>' +
            '<div class="rn-two" style="margin-top:5px"><input class="rn-in" data-cr-sup="' + k + '" data-cr-f="use" inputmode="numeric" value="' + esc(sv.use || '') + '" placeholder="الاستهلاك الشهري">' +
            '<select class="rn-in" data-cr-sup="' + k + '" data-cr-f="ev"><option value="">التقييم</option>' +
            ['0', '1', '2'].map(function (o) { return '<option value="' + o + '"' + (String(sv.ev) === o ? ' selected' : '') + '>' + o + '</option>'; }).join('') + '</select></div></div>';
        });
        html += '</div>';
        return;
      }
      var s = secScore(a, si);
      html += '<div class="card rn-block"><div class="rn-sec">' + esc(si < SCORED ? secName(si) : sec.t) + ' <i>' + s.score + '/' + (2 * s.appl) + (s.na ? ' · NA ' + s.na : '') + '</i></div>';
      sec.items.forEach(function (it, ii) {
        var k = si + ':' + ii, v = (a.answers || {})[k], note = (a.notes || {})[k] || '';
        html += '<div class="rn-item"><div class="rn-q"><span class="rn-n">' + it.n + '.</span>' + esc(it.t) + '</div>' +
          '<div class="rn-yn" style="grid-template-columns:repeat(5,1fr)">' +
          cbtn(v, 'y', '٢', k) + cbtn(v, 'p', '١', k) + cbtn(v, 'z', '٠', k) + cbtn(v, 'na', 'NA', k) +
          '<button class="rn-b rn-nb' + (note ? ' has' : '') + '" type="button" data-cr-note="' + k + '">ملاحظة</button></div>' +
          (state.noteOpen[k] ? '<input class="rn-notein" data-cr-notein="' + k + '" value="' + esc(note) + '" placeholder="ملاحظة على البند" autocomplete="off">' : '') +
          '</div>';
      });
      html += '</div>';
    });

    /* استمارات الأدوار */
    var rs = secs()[ROLES];
    if (rs) {
      html += '<div class="card rn-block"><div class="rn-bh">استمارات الأدوار الأربع</div>' +
        '<div class="chips" style="margin-bottom:8px">' + ROLE_NAMES.map(function (nm, i) {
          return '<button class="chip-btn' + (state.sheet === i ? ' on' : '') + '" type="button" data-cr-sheet="' + i + '">' + esc(nm.split(' ').slice(0, 2).join(' ')) + '</button>';
        }).join('') + '</div>';
      var from = 0; for (var i2 = 0; i2 < state.sheet; i2++) from += ROLE_SPLIT[i2];
      var n = ROLE_SPLIT[state.sheet];
      var rsc = roleScore(a, state.sheet);
      html += '<div class="rn-sec">' + esc(ROLE_NAMES[state.sheet]) + ' <i>' + rsc.score + '/' + (2 * n) + (rsc.pct == null ? '' : ' · ' + rsc.pct + '٪') + '</i></div>';
      for (var k2 = from; k2 < from + n; k2++) {
        var it2 = rs.items[k2]; if (!it2) continue;
        var key = state.sheet + ':' + k2, vv = (a.roles || {})[key];
        html += '<div class="rn-item"><div class="rn-q"><span class="rn-n">' + it2.n + '.</span>' + esc(it2.t) + '</div>' +
          '<div class="rn-yn" style="grid-template-columns:repeat(4,1fr)">' +
          rbtn(vv, 'y', '٢', key) + rbtn(vv, 'p', '١', key) + rbtn(vv, 'z', '٠', key) +
          '<button class="rn-b rn-nb' + ((a.roleNotes || {})[key] ? ' has' : '') + '" type="button" data-cr-rnote="' + key + '">ملاحظة</button></div>' +
          ((a.roleNotes || {})[key] ? '<input class="rn-notein" data-cr-rnotein="' + key + '" value="' + esc(a.roleNotes[key]) + '" placeholder="ملاحظة" autocomplete="off">' : '') +
          '</div>';
      }
      html += '<div class="rn-hint">الاستمارة المطبوعة بلا عمود NA — السلّم 2/1/0.</div></div>';
    }

    html += aggregation(a);
    var sp = suppliesScore(a);
    html += '<div class="card rn-block"><div class="rn-bh">جدول المستلزمات (174–210) — نسبة لوحدها</div>' +
      '<div class="rn-tr"><span>مجموع التقييم ÷ (2 × عدد الأصناف)</span><span id="cr-sp-frac">' + sp.sum + ' ÷ ' + sp.max + '</span></div>' +
      '<div class="rn-tr"><span>عدد الأصناف المقيّمة</span><span id="cr-sp-done">' + sp.done + ' من ' + sp.n + '</span></div>' +
      '<div class="rn-tr" style="border:0"><span><b>نسبة جدول المستلزمات</b></span><span style="font-size:15px" id="cr-sp-pct">' + (sp.pct == null ? 'مش محسوب' : sp.pct + '٪') + '</span></div>' +
      '<div class="rn-hint">النسبة دي جنب إجمالي التقييم ومش بتشارك في الـ100٪ بتوع الأقسام السبعة — الإجمالي فضل زي الورق بالحرف.</div></div>';

    html += '<div class="card rn-block"><div class="rn-bh">المشاكل (' + (a.problems || []).length + ')</div>';
    (a.problems || []).forEach(function (p, i) {
      html += '<div class="rn-row"><div class="rn-r1"><b>' + esc(p.t) + '</b><small>' + esc(p.sec) + '</small></div>' +
        '<button class="rn-x" type="button" data-cr-pdel="' + i + '">✕</button></div>';
    });
    html += '<div class="rn-two" style="margin-top:8px"><select id="cr-psec" class="rn-in">' +
      secs().slice(0, SCORED).map(function (sec) { return '<option>' + esc(shortName(sec.t)) + '</option>'; }).join('') + '</select>' +
      '<input id="cr-ptext" class="rn-in" placeholder="اكتب المشكلة" autocomplete="off"></div>' +
      '<button class="btn" type="button" data-cr-padd="1" style="width:100%;margin-top:6px">أضف مشكلة</button></div>';

    html += '<div class="rn-two"><button class="btn btn-primary" type="button" data-cr-save="1">حفظ التقييم</button>' +
      '<button class="btn" type="button" data-cr-back="1">رجوع</button></div>';
    return html;
  }

  function cbtn(cur, val, label, k) {
    var cls = 'rn-b' + (cur === val ? ' on ' + (val === 'y' ? 'y' : val === 'na' ? 'na' : val === 'z' ? 'n' : '') : '');
    return '<button class="' + cls + '" type="button" data-cr-a="' + val + '" data-cr-k="' + k + '">' + label + '</button>';
  }
  function rbtn(cur, val, label, k) {
    var cls = 'rn-b' + (cur === val ? ' on ' + (val === 'y' ? 'y' : val === 'z' ? 'n' : '') : '');
    return '<button class="' + cls + '" type="button" data-cr-ra="' + val + '" data-cr-rk="' + k + '">' + label + '</button>';
  }

  function countNa(a) {
    var n = 0; for (var si = 0; si < SCORED; si++) { var s = secScore(a, si); n += s.na; } return n;
  }
  function countDone(a) {
    var n = 0; for (var si = 0; si < SCORED; si++) { n += secScore(a, si).appl; } return n;
  }

  function render() {
    var root = $('crRoot');
    if (!root) return;
    root.innerHTML = loadErr && !D ? '<div class="card rn-block">' + esc(loadErr) + '</div>' : (state.view === 'list' || !state.a ? listView() : visitView());
  }

  function refreshSum() {
    var a = state.a; if (!a) return;
    var t = total(a);
    if ($('cr-pct')) $('cr-pct').textContent = t.after + '٪';
    if ($('cr-hh')) $('cr-hh').textContent = t.hh.pct == null ? '—' : t.hh.pct + '٪';
    if ($('cr-na')) $('cr-na').textContent = countNa(a);
    if ($('cr-done')) $('cr-done').textContent = countDone(a);
  }

  function toast(m) {
    var t = $('toast');
    if (!t) return;
    t.textContent = m; t.classList.add('on');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { t.classList.remove('on'); }, 2400);
  }

  function bind() {
    var root = $('crRoot');
    if (!root || root._bound) return;
    root._bound = true;

    root.addEventListener('click', function (e) {
      var t = e.target.closest('[data-cr-new],[data-cr-open],[data-cr-back],[data-cr-a],[data-cr-ra],[data-cr-note],[data-cr-rnote],[data-cr-sheet],[data-cr-padd],[data-cr-pdel],[data-cr-save],[data-cr-del]');
      if (!t) return;
      if (t.hasAttribute('data-cr-new')) { state.a = newAssessment(); state.view = 'visit'; state.sheet = 0; render(); window.scrollTo(0, 0); return; }
      if (t.hasAttribute('data-cr-del')) {
        var delId = t.getAttribute('data-cr-del');
        var av = null;
        data.assessments.forEach(function (x) { if (x.id === delId) av = x; });
        if (!av) return;
        if (window.IPCDel) {
          IPCDel.ask({
            id: av.id, label: 'تقييم رعاية — ' + (av.facility || 'بدون اسم'), date: av.date, by: av.person || '', cloud: false,
            del: function () {
              data.assessments = data.assessments.filter(function (x) { return x.id !== delId; });
              if (state.a && state.a.id === delId) { state.a = null; state.view = 'list'; }
              save();
            },
            after: function () { render(); }
          });
        }
        return;
      }
      if (t.hasAttribute('data-cr-open')) {
        var id = t.getAttribute('data-cr-open');
        data.assessments.forEach(function (x) { if (x.id === id) state.a = x; });
        state.view = 'visit'; render(); window.scrollTo(0, 0); return;
      }
      if (t.hasAttribute('data-cr-back')) { state.a = null; state.view = 'list'; render(); window.scrollTo(0, 0); return; }
      if (t.hasAttribute('data-cr-a')) {
        var a = state.a; if (!a) return;
        var k = t.getAttribute('data-cr-k'), v = t.getAttribute('data-cr-a');
        a.answers = a.answers || {};
        a.answers[k] = a.answers[k] === v ? '' : v;
        render(); refreshSum(); return;
      }
      if (t.hasAttribute('data-cr-ra')) {
        var a2 = state.a; if (!a2) return;
        var k2 = t.getAttribute('data-cr-rk'), v2 = t.getAttribute('data-cr-ra');
        a2.roles = a2.roles || {};
        a2.roles[k2] = a2.roles[k2] === v2 ? '' : v2;
        render(); window.scrollTo(0, 0); return;
      }
      if (t.hasAttribute('data-cr-sheet')) { state.sheet = Number(t.getAttribute('data-cr-sheet')); render(); return; }
      if (t.hasAttribute('data-cr-note')) {
        var kk = t.getAttribute('data-cr-note');
        state.noteOpen[kk] = !state.noteOpen[kk]; render(); return;
      }
      if (t.hasAttribute('data-cr-rnote')) {
        var rk = t.getAttribute('data-cr-rnote'); var a3 = state.a;
        a3.roleNotes = a3.roleNotes || {};
        if (a3.roleNotes[rk] == null) { a3.roleNotes[rk] = ''; render(); }
        else { delete a3.roleNotes[rk]; render(); }
        return;
      }
      if (t.hasAttribute('data-cr-padd')) {
        var a4 = state.a; if (!a4) return;
        var txt = (($('cr-ptext') || {}).value || '').trim();
        if (!txt) { toast('اكتب المشكلة'); return; }
        a4.problems = a4.problems || [];
        a4.problems.push({ t: txt, sec: ($('cr-psec') || {}).value || '' });
        render(); return;
      }
      if (t.hasAttribute('data-cr-pdel')) { var a5 = state.a; a5.problems.splice(Number(t.getAttribute('data-cr-pdel')), 1); render(); return; }
      if (t.hasAttribute('data-cr-save')) {
        var a6 = state.a; if (!a6) return;
        a6.facility = (($('cr-fac') || {}).value || '').trim();
        a6.gov = (($('cr-gov') || {}).value || '').trim();
        a6.person = (($('cr-person') || {}).value || '').trim();
        a6.incubators = (($('cr-inc') || {}).value || '').trim();
        a6.children = (($('cr-kids') || {}).value || '').trim();
        var iso = toISO(($('cr-date') || {}).value || ''); if (iso) a6.date = iso;
        if (!a6.facility) { toast('اكتب اسم المنشأة'); return; }
        if (a6.penalty) {
          a6.penaltyWhy = (($('cr-penwhy') || {}).value || '').trim();
          if (!a6.penaltyWhy) { toast('سبب الخصم إلزامي'); return; }
        }
        var found = -1;
        data.assessments.forEach(function (x, i) { if (x.id === a6.id) found = i; });
        if (found >= 0) data.assessments[found] = a6; else data.assessments.push(a6);
        save(); state.a = null; state.view = 'list'; render(); toast('التقييم اتحفظ');
        return;
      }
    });

    root.addEventListener('input', function (e) {
      var el = e.target, a = state.a;
      if (!a) return;
      if (el.id === 'cr-fac') { a.facility = el.value; return; }
      if (el.id === 'cr-gov') { a.gov = el.value; return; }
      if (el.id === 'cr-person') { a.person = el.value; return; }
      if (el.id === 'cr-inc') { a.incubators = el.value; return; }
      if (el.id === 'cr-kids') { a.children = el.value; return; }
      if (el.id === 'cr-penwhy') { a.penaltyWhy = el.value; return; }
      if (el.hasAttribute('data-cr-notein')) { a.notes = a.notes || {}; a.notes[el.getAttribute('data-cr-notein')] = el.value; return; }
      if (el.hasAttribute('data-cr-rnotein')) { a.roleNotes = a.roleNotes || {}; a.roleNotes[el.getAttribute('data-cr-rnotein')] = el.value; return; }
      if (el.hasAttribute('data-cr-sup')) {
        a.supplies = a.supplies || {};
        var k = el.getAttribute('data-cr-sup'), f = el.getAttribute('data-cr-f');
        a.supplies[k] = a.supplies[k] || {};
        a.supplies[k][f] = el.value; return;
      }
    });

    root.addEventListener('change', function (e) {
      var el = e.target, a = state.a;
      if (!a) return;
      if (el.id === 'cr-pen') {
        a.penalty = !!el.checked;
        if (a.penalty && !(a.penaltyWhy || '').trim()) {
          var t = total(a);
          if (t.hh.pct != null && t.hh.pct < 75) a.penaltyWhy = 'نظافة وتطهير الأيدي ' + t.hh.pct + '٪ (أقل من 75٪)';
        }
        render(); return;
      }
      if (el.hasAttribute && el.hasAttribute('data-cr-sup')) {
        a.supplies = a.supplies || {};
        var k = el.getAttribute('data-cr-sup'), f = el.getAttribute('data-cr-f');
        a.supplies[k] = a.supplies[k] || {};
        a.supplies[k][f] = el.value;
        var sp2 = suppliesScore(a);
        if ($('cr-sp-frac')) $('cr-sp-frac').textContent = sp2.sum + ' ÷ ' + sp2.max;
        if ($('cr-sp-done')) $('cr-sp-done').textContent = sp2.done + ' من ' + sp2.n;
        if ($('cr-sp-pct')) $('cr-sp-pct').textContent = sp2.pct == null ? 'مش محسوب' : sp2.pct + '٪';
        return;
      }
    });
  }

  return {
    open: function () {
      load(); bind();
      if (!D) { render(); loadDef().then(render); } else render();
    },
    /* للاختبار/التقرير */
    total: total
  };
})();
