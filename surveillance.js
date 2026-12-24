/* IPC tracker — «الترصد»: تسجيل حالات عدوى المنشآت الصحية + ترصد استهلاك المضادات الحيوية.
   المعايير من ملف تعريف الحالات (refs/surv-*.jpg) بنصّه، ومفيش أي نسبة محسوبة على مقام مش موجود. */
window.IPCSurv = (function () {
  'use strict';
  try { var _svCSS=document.createElement('style'); _svCSS.textContent=".sv-svg{margin:8px 0;background:#fff;border:1px solid var(--line);border-radius:12px;padding:6px;overflow:hidden}.sv-svg svg{width:100%;height:auto;display:block}.sv-legend{display:flex;flex-direction:column;gap:7px;margin-top:8px}.sv-lg{display:block;font-size:12px;line-height:1.6;color:#22343c;border:1px solid var(--line);border-radius:10px;padding:7px 9px;background:#fbfdfd}.sv-lg i{display:inline-block;width:11px;height:11px;border-radius:3px;border:1px solid #cfe0dd;margin-inline-end:6px;vertical-align:-1px}.sv-lg small{display:block;color:#5b6f77;font-size:11px;margin-top:2px}.sv-lgd{display:inline-block;background:#eef6f5;border-radius:7px;padding:1px 7px;font-size:11px;font-weight:800;color:#0f3f3a;margin-inline-start:4px}"; document.head.appendChild(_svCSS); } catch (e) {}

  var def = null, D26 = null, loadErr = '';
  var EV = 'old', EVREP = null;
  var data = { cases: [], abx: [], unit: '', months: {} };
  var state = { view: 'cases', form: null, abxForm: false, month: '', dept: '', diff: null };

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function uid() { return 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function today() { var d = new Date(); return d.toISOString().slice(0, 10); }

  function load() {
    var d = null;
    try { d = IPCStore.getBlob ? IPCStore.getBlob('surveillance') : null; } catch (e) { d = null; }
    data = d && typeof d === 'object' ? d : { cases: [], abx: [], unit: '', months: {} };
    if (!Array.isArray(data.cases)) data.cases = [];
    if (!Array.isArray(data.abx)) data.abx = [];
    if (!data.months || typeof data.months !== 'object') data.months = {};
  }
  function save() { try { if (IPCStore.setBlob) IPCStore.setBlob('surveillance', data); } catch (e) {} }
  /* معدل عدوى الموقع الجراحي حسب مستوى مؤشر الخطر — أرقام الشهر لكل مستوى، محفوظة على الجهاز */
  function ssiBox() { if (!data.ssi || typeof data.ssi !== 'object') data.ssi = {}; return data.ssi; }
  function ssiKey() { return monthKey() + '|' + (state.dept || '__all__'); }
  function ssiOf() { var k = ssiKey(), all = ssiBox(); if (!all[k] || typeof all[k] !== 'object') all[k] = {}; return all[k]; }
  function loadDef() {
    loadEvalMode();
    return fetch('./surv.json?t=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); })
      .then(function (j) { def = j; loadErr = ''; })
      .catch(function (e) { loadErr = 'مش قادر أحمّل تعريفات الترصد: ' + e.message; })
      .then(function () {
        return fetch('./surv26.json?t=' + Date.now(), { cache: 'no-store' })
          .then(function (r) { return r.ok ? r.json() : null; })
          .then(function (j2) { if (j2 && j2.types) D26 = j2; })
          .catch(function () {})
          .then(function () { ensureLinked(); });
      });
  }

  function typeOf(id) { if (!def) return null; for (var i = 0; i < def.types.length; i++) if (def.types[i].id === id) return def.types[i]; return null; }
  function levelOf(t, id) { if (!t) return null; for (var i = 0; i < t.levels.length; i++) if (t.levels[i].id === id) return t.levels[i]; return null; }

  function daysBetween(a, b) {
    if (!a || !b) return null;
    var d1 = new Date(a + 'T00:00:00'), d2 = new Date(b + 'T00:00:00');
    if (isNaN(d1) || isNaN(d2)) return null;
    return Math.round((d2 - d1) / 86400000);
  }

  function windowFor(c) {
    if (!def) return null;
    if (c.typeId !== 'ssi') return null;
    var rules = def.windows.rules;
    for (var i = 0; i < rules.length; i++) {
      if (rules[i].ops.indexOf(c.operation) >= 0) return { days: rules[i].days, page: rules[i].page };
    }
    return null;
  }

  function evalOld(c) {
    var t = typeOf(c.typeId), l = levelOf(t, c.levelId);
    if (!t || !l) return { verdict: 'incomplete', text: 'اختار نوع العدوى وتعريف الحالة' };
    var w = windowFor(c);
    var out = { window: w, outside: false, matched: false, groups: [], missing: 0 };
    if (w && c.operationDate && c.onsetDate) {
      var d = daysBetween(c.operationDate, c.onsetDate) + 1;
      out.days = d;
      out.outside = d > w.days || d < 1;
    }
    var groups = (l.groups && l.groups.length) ? l.groups : [{ id: 'main', title: '', quant: l.quant || 'any', criteria: l.criteria || [] }];
    var allOk = true;
    groups.forEach(function (g) {
      var picked = (c.checked || []).filter(function (k) { return k.indexOf(g.id + ':') === 0; }).length;
      var total = g.criteria.length;
      var quant = g.quant || 'any';
      var ok = total ? (quant === 'all' ? picked === total : picked >= 1) : true;
      if (!ok) allOk = false;
      out.groups.push({ id: g.id, title: g.title, picked: picked, total: total, quant: quant, ok: ok });
    });
    out.matched = allOk;
    if (out.outside) { out.verdict = 'outside'; out.text = 'خارج نافذة الترصد'; }
    else if (allOk) { out.verdict = 'match'; out.text = 'مطابق للتعريف'; }
    else { out.verdict = 'partial'; out.text = 'ناقص — لسه فيه معايير مطلوبة'; }
    return out;
  }


  /* ===== تعريفات تحديث ٢٠٢٦ — النموذج الآلي والترقية ===== */
  function loadEvalMode() {
    EV = '2026'; EVREP = null;
    try {
      var b = IPCStore.getBlob ? IPCStore.getBlob('survEval') : null;
      if (b && b.mode === 'old') EV = 'old';
      if (b && b.report) EVREP = b.report;
    } catch (e) { EV = '2026'; EVREP = null; }
  }
  function saveEvalMode(mode, report) {
    EV = mode; EVREP = report || null;
    try { IPCStore.setBlob('survEval', { mode: mode, at: new Date().toISOString(), report: EVREP }); } catch (e) {}
  }
  function type26(id) {
    if (!D26) return null;
    for (var i = 0; i < D26.types.length; i++) if (D26.types[i].id === id) return D26.types[i];
    return null;
  }
  function level26(t, id) {
    if (!t) return null;
    for (var i = 0; i < t.levels.length; i++) if (t.levels[i].id === id) return t.levels[i];
    return null;
  }
  function allTypes() {
    var base = (def && def.types) ? def.types.slice() : [];
    if (!D26) return base;
    return D26.types.concat(base);
  }
  function evaluate(c) {
    if (EV !== '2026') return evalOld(c);
    var p = planFor(c);
    if (!p.mapped || p.ambiguous) {
      var o = evalOld(c);
      o.defUsed = 'old'; o.review = true; o.reason = p.reason;
      return o;
    }
    var t26 = type26(p.target.typeId);
    var e = evalNew(Object.assign({}, c, p.target), t26);
    e.defUsed = '2026';
    return e;
  }
  var PRODUCE = {
    cauti: function () { var o = {}; Object.keys(MAP_CAUTI).forEach(function (k) { o[MAP_CAUTI[k]] = 1; }); o['cat:days'] = 1; o['cat:present'] = 1; return o; },
    bsi: function () { return { 'org:path': 1 }; }
  };
  function critTitle(t, l, key) {
    var gid = key.split(':')[0], cid = key.split(':')[1];
    var g = (l.groups || []).filter(function (x) { return x.id === gid; })[0];
    if (!g) return key;
    var cr = g.criteria.filter(function (x) { return x.id === cid; })[0];
    return cr ? cr.t : key;
  }
  /* المعايير اللي الاستمارة القديمة مابتعرفش تجيبها: لو تعريف ٢٠٢٦ بيطلبها، الحالة مش واضحة */
  function mappingGap(srcType, l26) {
    var mk = PRODUCE[srcType];
    if (!mk) return [];
    var prod = mk(), out = [];
    (l26.groups || []).forEach(function (g) {
      if ((g.quant || 'any') !== 'all') return;
      g.criteria.forEach(function (cr) { var k = g.id + ':' + cr.id; if (!prod[k]) out.push(k); });
    });
    return out;
  }
  /* هل الغموض هو السبب الوحيد؟ لو فيه معيار مطلوب إحنا قادرين نعرفه ومش متحدد، الحكم الجديد مؤكد */
  function unknownOnly(srcType, m, l26) {
    var mk = PRODUCE[srcType];
    if (!mk) return false;
    var prod = mk(), checked = (m.checked || []), missingKnown = 0;
    (l26.groups || []).forEach(function (g) {
      if ((g.quant || 'any') !== 'all') return;
      g.criteria.forEach(function (cr) {
        var k = g.id + ':' + cr.id;
        if (prod[k] && checked.indexOf(k) < 0) missingKnown++;
      });
    });
    return missingKnown === 0;
  }
  function planFor(c) {
    var t26 = type26(c.typeId);
    if (t26) return { mapped: true, target: { typeId: c.typeId, levelId: c.levelId, checked: (c.checked || []) } };
    if (c.typeId === 'cauti' && (!c.deviceDate || !c.onsetDate)) {
      return { mapped: true, ambiguous: true, reason: 'تاريخ تركيب القسطرة أو بداية العدوى ناقص — الحكم القديم محفوظ' };
    }
    if (c.typeId === 'bsi' && !(c.organism && String(c.organism).trim())) {
      return { mapped: true, ambiguous: true, reason: 'الميكروب مش مسجل — الحكم القديم محفوظ' };
    }
    var m = mapCase(c);
    if (!m) return { mapped: false, reason: 'مفيش تعريف ٢٠٢٦ للنوع ده — الحكم فضل على التعريف القديم' };
    var l26 = level26(type26(m.typeId), m.levelId);
    var wb0 = l26 ? evalNew(Object.assign({}, c, m), type26(m.typeId)) : null;
    var timing = !!(wb0 && (wb0.verdict === 'poa' || wb0.verdict === 'early'));
    var gap = l26 ? mappingGap(c.typeId, l26) : [];
    if (gap.length && !timing && unknownOnly(c.typeId, m, l26)) {
      return { mapped: true, ambiguous: true, target: m,
        reason: 'تعريف ٢٠٢٦ بيطلب معيار الاستمارة القديمة مابتعرفهوش (' + gap.map(function (k) { return critTitle(type26(m.typeId), l26, k); }).join('، ') + ') — الحكم القديم محفوظ' };
    }
    return { mapped: true, target: m };
  }
  function defLabelOld(c) {
    var t = typeOf(c.typeId), l = levelOf(t, c.levelId);
    if (!t || !l) return 'تعريف قديم — غير محدد';
    return 'تعريف قديم — ' + t.ar + ': ' + l.title + (l.page ? ' (ص ' + l.page + ')' : '');
  }
  function defLabelNew(t, l) {
    if (!t || !l) return 'تعريفات ٢٠٢٦';
    return 'تعريفات ٢٠٢٦ — ' + l.title + (l.page ? ' (ص ' + l.page + ')' : '');
  }
  /* مراجعة كل حالة: الحكم القديم والحكم الجديد والتعريف اللي بنى كل واحد */
  function audit() {
    var rep = { at: new Date().toISOString(), total: data.cases.length, changed: 0, same: 0, review: 0, rows: [] };
    data.cases.forEach(function (c) {
      var oldE = evalOld(c), p = planFor(c);
      var row = {
        id: c.id, name: c.name || '', dept: c.dept || '', onset: c.onsetDate || '',
        from: oldE.verdict, fromText: oldE.text, fromDef: defLabelOld(c),
        to: oldE.verdict, toText: oldE.text, toDef: defLabelOld(c),
        changed: false, review: false, reason: ''
      };
      if (!p.mapped || p.ambiguous) {
        row.review = true; row.reason = p.reason; rep.review++;
        if (p.target) {
          var t26b = type26(p.target.typeId);
          var wb = evalNew(Object.assign({}, c, p.target), t26b);
          row.wouldBe = wb.text;
        }
      } else {
        var t26 = type26(p.target.typeId);
        var newE = evalNew(Object.assign({}, c, p.target), t26);
        row.to = newE.verdict; row.toText = newE.text;
        row.toDef = defLabelNew(t26, level26(t26, p.target.levelId));
        row.changed = (oldE.verdict !== newE.verdict);
        if (row.changed) rep.changed++; else rep.same++;
      }
      rep.rows.push(row);
    });
    return rep;
  }
  /* أول ربط: نسخة احتياطية + تقرير محفوظ، مرة واحدة على كل جهاز */
  function ensureLinked() {
    var st = null;
    try { st = IPCStore.getBlob ? IPCStore.getBlob('survEval') : null; } catch (e) { st = null; }
    if (st && st.linkedAt) return;
    var bk = backupCases();
    var rep = audit();
    rep.backupKey = bk;
    rep.linkedAt = new Date().toISOString();
    saveEvalMode('2026', rep);
  }
  function auditRowHTML(x) {
    var tag = x.changed ? 'اتغير' : (x.review ? 'مراجعة' : 'ثابت');
    return '<div class="sv-tr"><span>' + esc(x.name || 'بدون اسم') + ' · ' + esc(x.dept || '') +
      (x.onset ? ' · <span class="num">' + esc(x.onset) + '</span>' : '') +
      '<br><i style="color:#8a5b06">' + esc(x.fromText) + '</i> ← <i style="color:#0f5132">' + esc(x.toText) + '</i>' +
      '<br><small style="color:#5b6f77">' + esc(x.fromDef) + ' ← ' + esc(x.toDef) + '</small>' +
      (x.reason ? '<br><small style="color:#8a5b06">' + esc(x.reason) + '</small>' : '') +
      (x.wouldBe ? '<br><small style="color:#41586b">لو طُبّق ٢٠٢٦: ' + esc(x.wouldBe) + '</small>' : '') +
      '</span><span>' + esc(tag) + '</span></div>';
  }
  function haCheck(c) {
    if (!c.admDate || !c.onsetDate) return null;
    var d = daysBetween(c.admDate, c.onsetDate);
    if (d == null) return null;
    return { day: d + 1 };
  }
  function evalNew(c, t) {
    var l = level26(t, c.levelId);
    if (!l) return { verdict: 'incomplete', text: 'اختار تعريف الحالة' };
    var out = { groups: [], matched: false };
    var ha = haCheck(c);
    if (ha) {
      out.day = ha.day;
      if (ha.day === 1) { out.verdict = 'poa'; out.text = 'عدوى عند الدخول (POA) — مش مكتسبة من المنشأة'; return out; }
      if (ha.day === 2) { out.verdict = 'early'; out.text = 'بدأت قبل اليوم التقويمي الثالث — مش مكتسبة من المنشأة'; return out; }
    }
    var allOk = true;
    (l.groups || []).forEach(function (g) {
      var picked = (c.checked || []).filter(function (k) { return k.indexOf(g.id + ':') === 0; }).length;
      var total = g.criteria.length, quant = g.quant || 'any';
      var ok = total ? (quant === 'all' ? picked === total : picked >= 1) : true;
      if (!ok) allOk = false;
      out.groups.push({ id: g.id, title: g.title, picked: picked, total: total, quant: quant, ok: ok });
    });
    out.matched = allOk;
    out.verdict = allOk ? 'match' : 'partial';
    out.text = allOk ? 'مطابق لتعريف ٢٠٢٦' : 'ناقص — لسه فيه معايير مطلوبة';
    return out;
  }
  var MAP_CAUTI = { 'main:c1': 'sx:dys', 'main:c2': 'sx:freq', 'main:c4': 'sx:urg', 'main:c6': 'sx:fever', 'main:c7': 'sx:cva', 'main:c3': 'cx:cult' };
  function mapCase(c) {
    if (c.typeId === 'cauti') {
      var ch = (c.checked || []).map(function (k) { return MAP_CAUTI[k]; }).filter(Boolean);
      if ((c.devices || []).indexOf('قسطرة بولية') >= 0 && c.deviceDate && c.onsetDate) {
        var d = daysBetween(c.deviceDate, c.onsetDate);
        if (d != null && d + 1 > 2) { ch.push('cat:days'); ch.push('cat:present'); }
      }
      return { typeId: 'uti', levelId: 'suti-b', checked: ch };
    }
    if (c.typeId === 'bsi') {
      return { typeId: 'lcbi', levelId: 'lcbi1', checked: (c.organism ? ['org:path'] : []) };
    }
    return null;
  }
  function backupCases() {
    var key = 'survBackup_' + new Date().toISOString().slice(0, 10);
    try {
      IPCStore.setBlob(key, { at: new Date().toISOString(), cases: data.cases, abx: data.abx, months: data.months, ssi: data.ssi, unit: data.unit });
    } catch (e) {}
    return key;
  }
  function evalCard() {
    var h = '<div class="card sv-block"><div class="sv-bh">تقييم الحالات — تعريفات ٢٠٢٦</div>';
    if (EV === '2026') {
      h += '<div class="sv-note">التقييم شغال على <b>تعريفات ٢٠٢٦</b> (كتيب الوزارة المعمول به من سبتمبر ٢٠٢٦): عدوى مجرى البول (SUTI و ABUTI) وعدوى مجرى الدم (LCBI ١–٣). الالتهاب الرئوي وعدوى المواضع الجراحية لسه على التعريفات القديمة، لأن كتيب ٢٠٢٦ مافيهوش تعريف ليهم.</div>';
      if (EVREP && EVREP.rows) {
        h += '<div class="sv-tbl" style="margin-top:9px">' +
          '<div class="sv-tr"><span>حالات مسجلة وقت الربط</span><span>' + esc(String(EVREP.total)) + '</span></div>' +
          '<div class="sv-tr"><span>اتغيّر حكمها</span><span>' + esc(String(EVREP.changed)) + '</span></div>' +
          '<div class="sv-tr"><span>حكمها زي ما هو</span><span>' + esc(String(EVREP.same)) + '</span></div>' +
          '<div class="sv-tr"><span>محتاجة مراجعة (فضلت على القديم)</span><span>' + esc(String(EVREP.review)) + '</span></div>' +
          '</div>';
        var rows = EVREP.rows.filter(function (x) { return x.changed || x.review; });
        if (rows.length) {
          h += '<div class="sv-sub">الحالات اللي اتغيّر حكمها أو محتاجة مراجعة</div>';
          rows.forEach(function (x) { h += auditRowHTML(x); });
        } else {
          h += '<div class="hint">مفيش حالة اتغيّر حكمها ولا حالة محتاجة مراجعة وقت الربط.</div>';
        }
        h += '<div class="hint" style="margin-top:6px">النسخة الاحتياطية قبل الربط: <b>' + esc(String(EVREP.backupKey || '')) + '</b> — الربط اتعمل ' + esc(String(EVREP.linkedAt || EVREP.at || '').slice(0, 10)) + '. الحكم بيتحسب وقت العرض، مفيش أي حكم متغيّر في البيانات المحفوظة.</div>';
      }
      h += '<button class="btn" type="button" data-ev-revert="1" style="width:100%;margin-top:6px">رجوع للتقييم القديم</button>';
      return h + '</div>';
    }
    h += '<div class="sv-note">التقييم دلوقتي على تعريفات الملف القديم. تعريفات ٢٠٢٦ جاهزة ومربوطة، لكن <b>مش مفعّلة</b>: التفعيل بيعمل نسخة احتياطية ويحسب الفرق ويتحفظ، وبعدها الرجوع بزرار واحد.</div>';
    h += '<button class="btn btn-primary" type="button" data-ev-backup="1" style="width:100%">نسخة احتياطية + احسب الفرق</button>';
    if (state.diff) {
      var r = state.diff;
      h += '<div class="sv-tbl" style="margin-top:9px">' +
        '<div class="sv-tr"><span>حالات مسجلة</span><span>' + esc(String(r.total)) + '</span></div>' +
        '<div class="sv-tr"><span>هيتغير حكمها</span><span>' + esc(String(r.changed)) + '</span></div>' +
        '<div class="sv-tr"><span>حكمها هيفضل زي ما هو</span><span>' + esc(String(r.same)) + '</span></div>' +
        '<div class="sv-tr"><span>محتاجة مراجعة (هتفضل على القديم)</span><span>' + esc(String(r.review)) + '</span></div>' +
        '</div>';
      var rows2 = r.rows.filter(function (x) { return x.changed || x.review; });
      if (rows2.length) {
        h += '<div class="sv-sub">الحالات المتأثرة</div>';
        rows2.forEach(function (x) { h += auditRowHTML(x); });
      }
      h += '<div class="sv-two" style="margin-top:8px"><button class="btn btn-primary" type="button" data-ev-apply="1">طبّق تعريفات ٢٠٢٦</button><button class="btn" type="button" data-ev-cancel="1">سيبها زي ما هي</button></div>';
      h += '<div class="hint" style="margin-top:6px">النسخة الاحتياطية اتحفظت على الجهاز باسم <b>' + esc(r.backupKey || '') + '</b>. التطبيق مش بيغيّر أي حكم في بيانات محفوظة — الحكم بيتحسب وقت العرض، والرجوع بزرار واحد.</div>';
    }
    h += '</div>';
    return h;
  }
  /* ===== شاشة الحالات ===== */
  function countsHTML() {
    var byType = {}, byDept = {};
    data.cases.forEach(function (c) {
      var t = typeOf(c.typeId);
      var tn = t ? t.ar : 'غير محدد';
      byType[tn] = (byType[tn] || 0) + 1;
      var dp = c.dept || 'بدون قسم';
      byDept[dp] = (byDept[dp] || 0) + 1;
    });
    var html = '<div class="card sv-block"><div class="sv-bh">العدادات</div>' +
      '<div class="sv-count"><div><b>' + data.cases.length + '</b><small>حالة مسجلة</small></div>' +
      '<div><b>' + data.cases.filter(function (c) { return evaluate(c).verdict === 'match'; }).length + '</b><small>مطابقة للتعريف</small></div>' +
      '<div><b>' + data.cases.filter(function (c) { return evaluate(c).verdict === 'outside'; }).length + '</b><small>خارج النافذة</small></div></div>';
    var tk = Object.keys(byType), dk = Object.keys(byDept);
    if (tk.length) html += '<div class="sv-tbl">' + tk.map(function (k) { return '<div class="sv-tr"><span>' + esc(k) + '</span><span>' + byType[k] + '</span></div>'; }).join('') + '</div>';
    if (dk.length) html += '<div class="sv-sub">بالقسم</div><div class="sv-tbl">' + dk.map(function (k) { return '<div class="sv-tr"><span>' + esc(k) + '</span><span>' + byDept[k] + '</span></div>'; }).join('') + '</div>';
    html += '<div class="hint" style="margin-top:8px">العدادات دي عدد الحالات المسجلة في الشهر المختار، مقسمة بالنوع وبالقسم. المعدلات والنسب في تاب «المعدلات» جنبها.</div></div>';
    return html;
  }

  function casesView() {
    var html = tabsHTML('cases');
    if (state.form) return html + caseForm();
    html += '<div class="sv-note">التعريفات اللي في الشاشة دي من ملف تعريف الحالات القديم (19 صفحة). دليل الترصد 2026 هو المرجع الأحدث وبيحل محله، والمعدلات محسوبة على قواعده.</div>';
    html += '<button class="btn btn-primary" type="button" data-sv-new="1" style="width:100%;margin-bottom:10px">حالة جديدة</button>';
    html += evalCard();
    html += countsHTML();
    html += '<div class="card sv-block"><div class="sv-bh">الحالات (' + data.cases.length + ')</div>';
    if (!data.cases.length) html += '<div class="hint">مفيش حالات مسجلة لسه.</div>';
    data.cases.slice().reverse().forEach(function (c) {
      var e = evaluate(c), t = typeOf(c.typeId);
      html += '<div class="sv-case"><div class="sv-c1"><b>' + esc(c.name || 'بدون اسم') + '</b><small>' + esc(t ? t.ar : '') + ' · ' + esc(c.dept || '') + ' · <span class="num">' + esc(c.onsetDate || '') + '</span>' + (c.orgExcluded ? ' · <b style="color:#b45309">ميكروب مستبعد</b>' : '') + '</small></div>' +
        (e.review ? '<span class="sv-v sv-outside">مراجعة</span>' : '') +
        '<span class="sv-v sv-' + e.verdict + '">' + esc(e.text) + '</span>' +
        '<button class="del-btn" type="button" data-sv-del="' + c.id + '">امسح</button></div>';
    });
    html += '</div>';
    return html;
  }

  function field(label, id, val, type, extra) {
    return '<div class="fld"><label>' + esc(label) + '</label><input id="' + id + '" type="' + (type || 'text') + '" value="' + esc(val || '') + '" ' + (extra || '') + ' autocomplete="off"></div>';
  }

  function caseForm() {
    var f = state.form;
    var t = typeOf(f.typeId), l = levelOf(t, f.levelId);
    var html = '<button class="back" type="button" data-sv-cancel="1" style="padding:6px 0">→ إلغاء</button>';
    html += '<div class="card sv-block"><div class="sv-bh">١) نوع العدوى وتعريف الحالة</div>' +
      '<div class="fld"><label>نوع العدوى</label><select id="sv-type">' + allTypes().map(function (x) {
        return '<option value="' + x.id + '"' + (x.id === f.typeId ? ' selected' : '') + '>' + esc(x.ar) + ' (' + esc(x.en) + ')</option>';
      }).join('') + '</select></div>';
    if (t) {
      html += '<div class="fld"><label>تعريف الحالة</label><select id="sv-level">' + t.levels.map(function (x) {
        return '<option value="' + x.id + '"' + (x.id === f.levelId ? ' selected' : '') + '>' + esc(x.title) + '</option>';
      }).join('') + '</select></div>';
    }
    html += '</div>';

    html += '<div class="card sv-block"><div class="sv-bh">٢) بيانات الحالة</div>' +
      field('اسم المريض', 'sv-name', f.name) + field('رقم الملف', 'sv-file', f.fileNo) +
      field('القسم', 'sv-dept', f.dept) +
      '<div class="sv-two">' + field('السن', 'sv-age', f.age, 'text', 'inputmode="numeric"') +
      '<div class="fld"><label>النوع</label><select id="sv-sex"><option value="">—</option><option' + (f.sex === 'ذكر' ? ' selected' : '') + '>ذكر</option><option' + (f.sex === 'أنثى' ? ' selected' : '') + '>أنثى</option></select></div></div>' +
      field('تاريخ الدخول', 'sv-adm', f.admDate, 'date') +
      field('تاريخ بداية العدوى', 'sv-onset', f.onsetDate, 'date') + '</div>';

    html += '<div class="card sv-block"><div class="sv-bh">٣) الجهاز والعملية</div>' +
      '<div class="sv-checks">' +
      ['قسطرة مركزية', 'قسطرة بولية', 'جهاز تنفس صناعي'].map(function (dv) {
        var on = (f.devices || []).indexOf(dv) >= 0;
        return '<label class="sv-chk"><input type="checkbox" data-sv-dev="' + esc(dv) + '"' + (on ? ' checked' : '') + '><span>' + esc(dv) + '</span></label>';
      }).join('') + '</div>' +
      field('تاريخ تركيب الجهاز', 'sv-devdate', f.deviceDate, 'date') +
      '<div class="fld"><label>العملية الجراحية</label><select id="sv-op"><option value="">—</option>' +
      (def.windows.rules || []).map(function (r) {
        return r.ops.map(function (o) { return '<option' + (f.operation === o ? ' selected' : '') + '>' + esc(o) + '</option>'; }).join('');
      }).join('') + '</select></div>' +
      field('تاريخ العملية', 'sv-opdate', f.operationDate, 'date') + '</div>';

    if (t && l) {
      var w = windowFor({ typeId: f.typeId, operation: f.operation });
      html += '<div class="card sv-block"><div class="sv-bh">٤) معايير التعريف</div>';
      if (w) {
        html += '<div class="sv-note">نافذة الترصد للعملية دي: <b>' + w.days + ' يوم</b> (صفحة ' + w.page + ' من الملف). يوم العملية هو اليوم الأول.</div>';
      } else if (f.typeId === 'ssi') {
        html += '<div class="sv-note">اختار العملية عشان تتحسب نافذة الترصد (30 يوم للزائدة والمرارة والرحم، 90 يوم للعظام).</div>';
      } else {
        html += '<div class="sv-note">الملف مبيحددش نافذة زمنية للنوع ده، فمفيش فحص نافذة هنا.</div>';
      }
      if (l.lead && l.lead.length) {
        html += '<div class="sv-lead">' + l.lead.map(function (x) { return '<div>• ' + esc(x.t) + '</div>'; }).join('') + '</div>';
      }
      var groups = (l.groups && l.groups.length) ? l.groups : [{ id: 'main', title: '', quant: l.quant || 'any', criteria: l.criteria || [] }];
      groups.forEach(function (g) {
        html += '<div class="sv-group">';
        if (g.title) html += '<b>' + esc(g.title) + '</b>';
        if (g.criteria.length) html += '<small>' + ((g.quant === 'all') ? 'لازم كل البنود دي' : 'بند واحد على الأقل من البنود دي') + '</small>';
        html += '<div class="sv-checks">' + g.criteria.map(function (c) {
          var on = (f.checked || []).indexOf(g.id + ':' + c.id) >= 0;
          return '<label class="sv-chk"><input type="checkbox" data-sv-crit="' + esc(g.id + ':' + c.id) + '"' + (on ? ' checked' : '') + '><span>' + esc(c.t) + '</span></label>';
        }).join('') + '</div></div>';
      });
      if (l.img) html += '<a class="sv-src" style="display:block;text-align:center;text-decoration:none" href="' + esc(l.img) + '" target="_blank" rel="noopener">شوف صفحة التعريف الأصلية (ص ' + esc(l.page) + ')</a>';
      else html += '<button class="sv-src" type="button" data-sv-src="' + esc(t.id) + '|' + l.page + '">شوف صفحة التعريف الأصلية (ص ' + l.page + ')</button>';
      html += '</div>';
    }

    html += '<div class="card sv-block"><div class="sv-bh">٥) المزرعة والملاحظات</div>' +
      '<div class="fld"><label>الميكروب / نتيجة المزرعة</label><input id="sv-org" list="sv-org-list" value="' + esc(f.organism || '') + '" placeholder="اكتب أو اختار من القائمة" autocomplete="off"><datalist id="sv-org-list">' + orgOptions() + '</datalist></div>' + orgFlag(f) +
      '<textarea id="sv-notes" class="sv-ta" rows="3" placeholder="ملاحظات">' + esc(f.notes || '') + '</textarea></div>';

    var e = evaluate(f);
    html += '<div class="sv-verdict sv-' + e.verdict + '">' + esc(e.text) +
      (e.window && e.days ? '<small>المدة من العملية لبداية العدوى: ' + e.days + ' يوم (النافذة ' + e.window.days + ')</small>' : '') + '</div>';
    html += '<div class="sv-two"><button class="btn btn-primary" type="button" data-sv-save="1">حفظ الحالة</button>' +
      '<button class="btn" type="button" data-sv-cancel="1">إلغاء</button></div>';
    return html;
  }

  /* ===== شاشة المضادات ===== */
  function abxView() {
    var html = tabsHTML('abx');
    if (state.abxForm) return html + abxForm();
    html += '<button class="btn btn-primary" type="button" data-sv-abxnew="1" style="width:100%;margin-bottom:10px">تسجيل صرف</button>';
    var byTier = {}, byDrug = {};
    data.abx.forEach(function (r) {
      var tier = tierOfDrug(r.drug);
      byTier[tier.label] = byTier[tier.label] || { tier: tier.tier, q: 0, n: 0 };
      byTier[tier.label].q += Number(r.qty || 0); byTier[tier.label].n++;
      byDrug[r.drug] = (byDrug[r.drug] || 0) + Number(r.qty || 0);
    });
    html += '<div class="card sv-block"><div class="sv-bh">الإجمالي بالمستوى</div>';
    Object.keys(byTier).forEach(function (k) {
      html += '<div class="sv-tr"><span>' + esc(k) + ' <i>' + esc(byTier[k].tier) + '</i></span><span>' + byTier[k].q + '</span></div>';
    });
    if (!Object.keys(byTier).length) html += '<div class="hint">مفيش صرف مسجل لسه.</div>';
    html += '<div class="hint" style="margin-top:8px">إجماليات كمية فقط — مفيش DDD ولا معدل لكل سرير لأن وحدة القياس لسه متحددتش.</div></div>';

    html += '<div class="card sv-block"><div class="sv-bh">الإجمالي بالصنف</div>';
    var dk = Object.keys(byDrug);
    if (!dk.length) html += '<div class="hint">—</div>';
    dk.sort(function (a, b) { return byDrug[b] - byDrug[a]; }).forEach(function (k) {
      html += '<div class="sv-tr"><span>' + esc(k) + '</span><span>' + byDrug[k] + '</span></div>';
    });
    html += '</div>';

    html += '<div class="card sv-block"><div class="sv-bh">وحدة القياس</div>' +
      '<div class="fld"><label>الوحدة (لسه مش متحددة — اكتبها هنا لما تتحدد)</label><input id="sv-unit" type="text" value="' + esc(data.unit || '') + '" placeholder="مثال: عدد العلب" autocomplete="off"></div>' +
      '<button class="btn" type="button" data-sv-unitsave="1" style="margin-top:8px">حفظ الوحدة</button>' +
      '<div class="hint" style="margin-top:6px">مهما كتبت هنا، التطبيق مش بيحسب أي معدل — بيسجل الوحدة زي ما هي.</div></div>';

    html += '<div class="card sv-block"><div class="sv-bh">آخر الصرف</div>';
    if (!data.abx.length) html += '<div class="hint">—</div>';
    data.abx.slice().reverse().slice(0, 20).forEach(function (r) {
      html += '<div class="sv-tr"><span>' + esc(r.drug) + ' · ' + esc(r.dept || '') + ' · ' + esc(r.month || '') + '</span><span>' + esc(r.qty) + '</span></div>';
    });
    html += '</div>';
    return html;
  }

  function tierOfDrug(name) {
    var tiers = (def && def.antibiotics && def.antibiotics.tiers) || [];
    for (var i = 0; i < tiers.length; i++) if (tiers[i].drugs.indexOf(name) >= 0) return tiers[i];
    return { id: '?', label: 'غير محدد', tier: '' };
  }

  function abxForm() {
    var f = state.abxForm;
    var html = '<button class="back" type="button" data-sv-abxcancel="1" style="padding:6px 0">→ إلغاء</button>';
    html += '<div class="card sv-block"><div class="sv-bh">تسجيل صرف مضاد حيوي</div>' +
      '<div class="fld"><label>الصنف</label><select id="sv-drug">' + ((def.antibiotics.tiers || []).map(function (t) {
        return '<optgroup label="' + esc(t.label + ' — ' + t.tier) + '">' + t.drugs.map(function (d) {
          return '<option value="' + esc(d) + '"' + (f.drug === d ? ' selected' : '') + '>' + esc(d) + '</option>';
        }).join('') + '</optgroup>';
      }).join('')) + '</select></div>' +
      '<div class="hint">المستوى بيظهر من الجدول: الأولى مفتوحة، التانية مقيّدة، التالتة بموافقة.</div>' +
      field('القسم', 'sv-adept', f.dept) +
      '<div class="fld"><label>الشهر</label><input id="sv-amonth" type="month" value="' + esc(f.month || '') + '"></div>' +
      field('الكمية', 'sv-aqty', f.qty, 'text', 'inputmode="numeric"') +
      '<button class="btn btn-primary" type="button" data-sv-abxsave="1" style="width:100%;margin-top:10px">حفظ</button></div>';
    return html;
  }

  /* ===== المعدلات والنسب — دليل الترصد 2026 ===== */
  var R = null, ORG = null, orgErr = '';

  function loadRates() {
    return fetch('./surv26.json?t=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); })
      .then(function (j) { R = j; });
  }
  function loadOrgs() {
    return fetch('./orgs.json?t=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); })
      .then(function (j) { ORG = j; })
      .catch(function (e) { orgErr = 'قائمة الميكروبات مش محمّلة: ' + e.message; });
  }

  var DEPTS_BASE = ['العناية', 'الحضانة', 'العمليات', 'كشك النساء'];
  var DEN_KEYS = ['patientDays', 'urinaryCatheterDays', 'centralLineDays', 'ventilatorDays', 'operations'];
  var DEN_LABELS = {
    patientDays: 'أيام إقامة المرضى',
    urinaryCatheterDays: 'أيام القساطر البولية',
    centralLineDays: 'أيام القساطر الوريدية المركزية',
    ventilatorDays: 'أيام جهاز التنفس الصناعي',
    operations: 'عدد العمليات'
  };
  var MONTHS_AR = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

  function monthKey() { return state.month || today().slice(0, 7); }
  function monthLabel(m) {
    var p = String(m || '').split('-');
    if (p.length < 2) return m || '';
    return MONTHS_AR[Number(p[1]) - 1] + ' ' + p[0];
  }
  function deptRow(m, d, make) {
    data.months = data.months || {};
    data.months[m] = data.months[m] || {};
    if (make) data.months[m][d] = data.months[m][d] || {};
    return data.months[m][d] || {};
  }
  function depts() {
    var s = {};
    DEPTS_BASE.forEach(function (d) { s[d] = 1; });
    var mk = (data.months && data.months[monthKey()]) || {};
    Object.keys(mk).forEach(function (d) { s[d] = 1; });
    data.cases.forEach(function (c) { if (c.dept) s[c.dept] = 1; });
    return Object.keys(s);
  }
  function casesIn(dept) {
    var m = monthKey();
    return data.cases.filter(function (c) {
      if (!c.onsetDate || c.onsetDate.slice(0, 7) !== m) return false;
      if (dept === '__all__') return true;
      return (c.dept || '') === dept;
    });
  }
  function tally(dept) {
    var t = { uti: 0, cauti: 0, bsi: 0, clabsi: 0, pneu: 0, vap: 0, ssi: 0, ssiSup: 0, ssiDeep: 0, ssiOrg: 0, excluded: 0, all: 0 };
    casesIn(dept).forEach(function (c) {
      t.all++;
      if (c.orgExcluded) { t.excluded++; return; }
      if (c.typeId === 'cauti') {
        t.uti++;
        var dev = c.devices || [];
        if (dev.indexOf('قسطرة بولية') >= 0 || !dev.length) t.cauti++;
      } else if (c.typeId === 'bsi') {
        t.bsi++;
        if (c.levelId === 'bsi-clabsi') t.clabsi++;
      } else if (c.typeId === 'pneu') {
        t.pneu++;
        if (c.levelId === 'pneu-vap') t.vap++;
      } else if (c.typeId === 'ssi') {
        t.ssi++;
        if (c.levelId === 'ssi-superficial') t.ssiSup++;
        else if (c.levelId === 'ssi-deep') t.ssiDeep++;
        else if (c.levelId === 'ssi-organ') t.ssiOrg++;
      }
    });
    return t;
  }
  function denoms(dept) {
    if (dept === '__all__') {
      var out = {}, any = false;
      var mk = (data.months && data.months[monthKey()]) || {};
      Object.keys(mk).forEach(function (d) {
        DEN_KEYS.forEach(function (k) {
          var v = mk[d][k];
          if (v !== '' && v != null && isFinite(Number(v))) { out[k] = (Number(out[k]) || 0) + Number(v); any = true; }
        });
      });
      return any ? out : {};
    }
    return deptRow(monthKey(), dept, false);
  }
  function calcRate(num, den, mult) {
    if (den === '' || den == null) return null;
    var d = Number(den);
    if (!isFinite(d) || d <= 0) return null;
    return (Number(num) || 0) * mult / d;
  }
  function num2(x) { return (Math.round(x * 100) / 100).toString(); }
  function has(v) { return !(v === '' || v == null); }

  function rateRow(r, num, den) {
    var val = calcRate(num, den, r.mult);
    return '<div class="sv-rate">' +
      '<div class="sv-rl">' + esc(r.label) + '</div>' +
      '<div class="sv-rf num">' + num + ' × ' + r.mult + ' ÷ ' + (has(den) ? esc(String(den)) : '—') + ' = <b>' + (val == null ? 'مش محدد' : num2(val)) + '</b></div>' +
      '<div class="sv-rn">' + esc(r.num) + ' ÷ ' + esc(r.den) + '</div>' +
      (val == null ? '<div class="sv-rw">المقام مش مسجل للشهر ده، فالنسبة مش محسوبة — ومش صفر.</div>' : '') +
      '</div>';
  }

  function rulesCard() {
    if (!R || !R.rules) return '';
    var r = R.rules;
    var html = '<details class="card sv-block"><summary class="sv-bh" style="cursor:pointer">قواعد لازم تتنفذ (من الدليل)</summary>';
    html += '<div class="sv-rule"><b>PNU — الفئة الأعلى</b><div>' + esc(r.pnu) + '</div></div>';
    html += '<div class="sv-rule"><b>VAP — شرط الجهاز</b><div>' + esc(r.vap) + '</div></div>';
    html += '<div class="sv-rule"><b>الميكروبات المستبعدة من الالتهاب الرئوي</b><div>' + esc(r.excluded_pneu) + '</div></div>';
    html += '<div class="sv-rule"><b>الميكروبات المستبعدة من عدوى مجرى البول</b><div>' + esc(r.excluded_uti) + '</div></div>';
    html += '<div class="sv-rule"><b>المرضى منقوصو المناعة</b><div>' + esc(r.immunocompromised) + '</div></div>';
    html += '</details>';
    return html;
  }

  /* ===== مؤشر الخطر: المعدل جوه كل مستوى ===== */
  function ssiRateCell(d, n) {
    if (!has(d) || Number(d) <= 0) return '<b>—</b><div class="sv-rw">المقام فاضي — مش محسوب</div>';
    if (!has(n)) return '<b>—</b><div class="sv-rw">البسط لسه مش مسجل</div>';
    var r = (Number(n) / Number(d)) * 100;
    return '<b>' + (Math.round(r * 10) / 10) + '٪</b><div class="sv-rn">' + Number(n) + ' من ' + Number(d) + '</div>';
  }
  /* ===== حدوث/انتشار ومعدل/نسبة — من سبورة ٢٣/١٢ ===== */
  function conceptCard() {
    var h = '<div class="card sv-block"><div class="sv-bh">حدوث ولا انتشار؟ معدل ولا نسبة؟</div>';
    h += '<div class="sv-note">من سبورة الدكتور أحمد ٢٣/١٢ — مش من الدليل القومي.</div>';
    h += '<div class="sv-tr"><span><b>الحدوث</b> (Incidence)</span><span>الحالات الجديدة بس في الفترة</span></div>';
    h += '<div class="sv-tr"><span><b>الانتشار</b> (Prevalence)</span><span>كل الحالات الموجودة: جديدة + قديمة</span></div>';
    h += '<div class="sv-tr"><span><b>معدل الحدوث بالزمن</b></span><span>حالات جديدة ÷ إجمالي زمن تعرض المرضى</span></div>';
    h += '<div class="sv-tr"><span><b>نسبة الحدوث</b></span><span>حالات جديدة ÷ كل المعرضين للخطر</span></div>';
    h += '<div class="hint">الاتنين بيتحسبوا على نفس العدوى، والفرق في المقام: زمن تعرض (أيام أو شهور أو سنين) مقابل عدد حالات أو عمليات. مثال السبورة في عدوى المواضع الجراحية نسبة: 44 من 200 عملية = 22٪، وبنفس التقسيم على مؤشر الخطر 1 من 50 = 2٪ · 3 من 50 = 6٪ · 10 من 50 = 20٪ · 30 من 50 = 60٪.</div>';
    h += '</div>';
    return h;
  }
  function ssiCard() {
    var box = ssiOf();
    var h = '<div class="card sv-block"><div class="sv-bh">معدل عدوى الموقع الجراحي حسب مؤشر الخطر</div>';
    h += '<div class="hint">البسط جوه المقام: الحالات المعدية من عمليات الشهر. المعدل بيتحسب جوه كل مستوى لوحده، والمقارنة بتتم جوه نفس المستوى — مش على نسبة خامة بين المستشفيات لأن خليط الحالات بيختلف.</div>';
    h += '<div class="sv-note">نقطة لكل عنصر من تلاتة: درجة ASA 3 أو 4 أو 5 · جرح ملوث أو ملوث معدي · مدة العملية أكبر من الزمن T الخاص بنفس الإجراء. المؤشر من صفر لتلاتة. الزمن T بيتحدد لكل إجراء من بيانات NHSN — مفيش دقايق مكتوبة هنا لأن الجدول ده ملوش مصدر موثق.</div>';
    h += '<div class="sv-tr" style="font-weight:700"><span>مستوى المؤشر</span><span>عمليات الشهر ÷ منها عدوى</span><span>المعدل</span></div>';
    var totD = 0, totN = 0, anyD = false;
    for (var i = 0; i <= 3; i++) {
      var row = box[String(i)] || {};
      var d = row.d, n = row.n;
      if (has(d) && Number(d) > 0) { totD += Number(d); anyD = true; }
      if (has(n) && Number(n) > 0) totN += Number(n);
      h += '<div class="sv-tr" data-ssi-row="' + i + '"><span><b>' + i + '</b></span>' +
        '<span style="display:flex;gap:6px;align-items:center">' +
        '<input class="sv-den" data-ssi="d" data-lvl="' + i + '" type="text" inputmode="numeric" value="' + esc(has(d) ? String(d) : '') + '" placeholder="عمليات" autocomplete="off" style="width:78px">' +
        '<span>÷</span>' +
        '<input class="sv-den" data-ssi="n" data-lvl="' + i + '" type="text" inputmode="numeric" value="' + esc(has(n) ? String(n) : '') + '" placeholder="عدوى" autocomplete="off" style="width:70px">' +
        '</span><span data-ssi-rate="' + i + '">' + ssiRateCell(d, n) + '</span></div>';
    }
    h += '<div class="sv-tr" style="border-top:2px solid var(--line);margin-top:4px"><span><b>الإجمالي</b></span>' +
      '<span>' + (anyD ? totD : '—') + ' ÷ ' + (totN || '—') + '</span><span data-ssi-rate="tot">' +
      ssiRateCell(anyD ? totD : '', totN) + '</span></div>';
    h += '<div class="chips" style="margin-top:10px"><button class="btn" type="button" data-ssi-example="1">حط مثال محسوب</button>' +
      '<button class="btn" type="button" data-ssi-clear="1">امسح أرقام الشهر</button></div>';
    h += '<div class="hint" style="margin-top:6px">الخانة الفاضية معناها «مش مسجل»، مش صفر. الإجمالي بيجمع المستويات اللي ليها مقام مسجل، والمعدل بيظهر لما المقام يبقى أكبر من صفر.</div>';
    h += '</div>';
    return h;
  }
  function ssiRefresh() {
    var box = ssiOf(), totD = 0, totN = 0, anyD = false;
    for (var i = 0; i <= 3; i++) {
      var di = document.querySelector('[data-ssi="d"][data-lvl="' + i + '"]');
      var ni = document.querySelector('[data-ssi="n"][data-lvl="' + i + '"]');
      var d = di ? String(di.value).trim() : '', n = ni ? String(ni.value).trim() : '';
      box[String(i)] = { d: d, n: n };
      if (has(d) && Number(d) > 0) { totD += Number(d); anyD = true; }
      if (has(n) && Number(n) > 0) totN += Number(n);
      var cell = document.querySelector('[data-ssi-rate="' + i + '"]');
      if (cell) cell.innerHTML = ssiRateCell(d, n);
    }
    var tc = document.querySelector('[data-ssi-rate="tot"]');
    if (tc) tc.innerHTML = ssiRateCell(anyD ? totD : '', totN);
    save();
  }
  function ssiFill(vals) {
    for (var i = 0; i <= 3; i++) {
      var v = vals[String(i)] || { d: '', n: '' };
      var di = document.querySelector('[data-ssi="d"][data-lvl="' + i + '"]');
      var ni = document.querySelector('[data-ssi="n"][data-lvl="' + i + '"]');
      if (di) di.value = v.d === '' ? '' : String(v.d);
      if (ni) ni.value = v.n === '' ? '' : String(v.n);
    }
    ssiRefresh();
  }
  function tabsHTML(active) {
    var t = [['cases', 'الحالات'], ['defs', 'تعريفات ٢٠٢٦'], ['rates', 'المعدلات'], ['stmt', 'البيان']];
    return '<div class="chips" style="margin-bottom:10px">' + t.map(function (x) {
      return '<button class="chip-btn' + (x[0] === active ? ' on' : '') + '" type="button" data-sv-tab="' + x[0] + '">' + x[1] + '</button>';
    }).join('') + '</div>';
  }

  function monthDeptBar() {
    var ds = depts();
    if (state.dept !== '__all__' && ds.indexOf(state.dept) < 0) state.dept = ds[0];
    return '<div class="card sv-block"><div class="sv-two">' +
      '<div class="fld"><label>الشهر</label><input id="sv-month" type="month" value="' + esc(monthKey()) + '"></div>' +
      '<div class="fld"><label>القسم</label><select id="sv-dept-sel">' +
      ds.map(function (d) { return '<option' + (d === state.dept ? ' selected' : '') + '>' + esc(d) + '</option>'; }).join('') +
      '<option value="__all__"' + (state.dept === '__all__' ? ' selected' : '') + '>كل الأقسام (مجموع)</option>' +
      '</select></div></div>' +
      '<div class="hint">كل شهر بمقاماته لوحده. مفيش نقل لأيام شهر لشهر تاني، ومفيش تقدير.</div></div>';
  }

  /* ===== تعريفات تحديث ٢٠٢٦ (عرض رسمي بصفحات الكتيب) ===== */
  var DEFS26 = [
    { t: 'تعريفات وقواعد عامة', p: '٤–٦', f: ['p-04','p-05','p-06'],
      d: 'تعريف العدوى المكتسبة من منشآت الرعاية الصحية (اليوم التقويمي الثالث أو بعده)، العدوى عند الدخول، عدوى مجرى الدم الثانوية، نافذة الرصد IWP مع الإطار الزمني للعدوى المتكررة RIT، والميكروبات المستبعدة.' },
    { t: 'تعريف حالة عدوى مجرى البول (UTI)', p: '٧–٨', f: ['p-07','p-08'],
      d: 'عدوى مجرى البول مع وجود أعراض (SUTI) — بقسطرة وبدونها — وعدوى مجرى البول المصاحبة لعدوى الدم بدون أعراض (ABUTI).' },
    { t: 'تعريف حالة عدوى مجرى الدم الأولية (BSI)', p: '٩–١١', f: ['p-09','p-10','p-11'],
      d: 'عدوى مجرى الدم المؤكدة معمليًا LCBI 1 و2 و3، والمصاحبة لإصابة الحاجز المخاطي MBI-LCBI 1 و2 و3، والميكروبات المستبعدة من عدوى الدم، وتعريف القسطرة الوريدية المركزية.' },
    { t: 'تعريف حالة الالتهاب الرئوي (Pneumonia)', p: '١٢–١٨', f: ['p-12','p-13','p-14','p-15','p-16','p-17','p-18'],
      d: 'PNU1 (تشخيص إكلينيكي بثلاث فئات عمرية)، PNU2 (فيروسات أو ليجيونيلا أو بكتيريا أخرى)، PNU3 (منقوصو المناعة)، ملاحظات الأشعة، والحد الميكروبي التشخيصي للعينات المزروعة.' }
  ];

  function defsView() {
    var html = tabsHTML('defs');
    html += '<div class="sv-note">دي <b>نصوص تحديث ٢٠٢٦ الرسمي</b> لتعريف حالات العدوى المكتسبة من منشآت الرعاية الصحية (تعميم وزارة الصحة والسكان، معمول به من سبتمبر ٢٠٢٦)، معروضة بصفحات الكتيب زي ما صدرت — من غير أي إعادة صياغة. العرض للقراءة والتدريب: <b>تقييم الحالات في تاب «الحالات» لسه شغال على التعريفات القديمة</b> لحد ما يتقرر ربطه.</div>';
    DEFS26.forEach(function (d) {
      html += '<div class="card sv-block"><div class="sv-bh">' + esc(d.t) + ' <small style="font-weight:400;color:#6b7b84">ص ' + esc(d.p) + ' من الكتيب</small></div>' +
        '<div class="hint" style="margin-bottom:8px">' + esc(d.d) + '</div>' +
        '<div class="sv-two" style="flex-wrap:wrap;gap:6px">' +
        d.f.map(function (f) {
          return '<a class="chip-btn" style="text-decoration:none" target="_blank" rel="noopener" href="./defs2026/' + f + '.png">ص ' + esc(String(Number(f.slice(2)))) + '</a>';
        }).join('') + '</div></div>';
    });
    html += '<div class="card sv-block"><div class="sv-bh">نوافذ الإسناد — IWP · RIT · SBAP</div><div class="hint" style="margin-bottom:8px">أيام المستشفى من اليمين للشمال: قبل الدخول (من −3)، بعدين يوم الحدث (DOE) والنوافذ اللي بتبدأ منه.</div><div class="sv-svg"><svg viewBox="0 0 360 250" xmlns="http://www.w3.org/2000/svg" font-family="inherit"><rect x="0" y="0" width="360" height="250" fill="#ffffff"/><rect x="292" y="6" width="64" height="20" rx="4" fill="#dbeafe"/><text x="322.0" y="20" text-anchor="middle" font-size="9.5" font-weight="700" fill="#1d4e89" direction="ltr">POA</text><rect x="88" y="6" width="192" height="20" rx="4" fill="#fde7c8"/><text x="184.0" y="20" text-anchor="middle" font-size="9.5" font-weight="700" fill="#8a4b0f">HAI — من اليوم 3</text><line x1="352" y1="38" x2="84" y2="38" stroke="#43585f" stroke-width="1.6"/><line x1="352" y1="34" x2="352" y2="42" stroke="#9fb3ba" stroke-width="1"/><text x="352" y="54" text-anchor="middle" font-size="9" fill="#43585f" direction="ltr">−3</text><line x1="316" y1="34" x2="316" y2="42" stroke="#9fb3ba" stroke-width="1"/><text x="316" y="54" text-anchor="middle" font-size="9" fill="#43585f" direction="ltr">0</text><line x1="280" y1="34" x2="280" y2="42" stroke="#9fb3ba" stroke-width="1"/><text x="280" y="54" text-anchor="middle" font-size="9" fill="#43585f" direction="ltr">3</text><line x1="232" y1="34" x2="232" y2="42" stroke="#9fb3ba" stroke-width="1"/><text x="232" y="54" text-anchor="middle" font-size="9" fill="#43585f" direction="ltr">7</text><line x1="148" y1="34" x2="148" y2="42" stroke="#9fb3ba" stroke-width="1"/><text x="148" y="54" text-anchor="middle" font-size="9" fill="#43585f" direction="ltr">14</text><line x1="112" y1="34" x2="112" y2="42" stroke="#9fb3ba" stroke-width="1"/><text x="112" y="54" text-anchor="middle" font-size="9" fill="#43585f" direction="ltr">17</text><line x1="88" y1="34" x2="88" y2="42" stroke="#9fb3ba" stroke-width="1"/><text x="88" y="54" text-anchor="middle" font-size="9" fill="#43585f" direction="ltr">19</text><line x1="316" y1="60" x2="316" y2="230" stroke="#0f3f3a" stroke-width="1" stroke-dasharray="3 3"/><text x="322" y="70" text-anchor="start" font-size="9" font-weight="700" fill="#0f3f3a" direction="ltr">DOE</text><rect x="280" y="100" width="72" height="24" rx="6" fill="#0f6b5f"/><text x="282" y="85" text-anchor="start" font-size="10.5" font-weight="700" fill="#0f6b5f" direction="ltr">IWP</text><text x="282" y="96" text-anchor="start" font-size="9.5" font-weight="700" fill="#43585f">٧ أيام</text><rect x="148" y="150" width="168" height="24" rx="6" fill="#5b4b9a"/><text x="150" y="135" text-anchor="start" font-size="10.5" font-weight="700" fill="#5b4b9a" direction="ltr">RIT</text><text x="150" y="146" text-anchor="start" font-size="9.5" font-weight="700" fill="#43585f">١٤ يوم</text><rect x="112" y="200" width="204" height="24" rx="6" fill="#b4651a"/><text x="150" y="185" text-anchor="start" font-size="10.5" font-weight="700" fill="#b4651a" direction="ltr">SBAP</text><text x="150" y="196" text-anchor="start" font-size="9.5" font-weight="700" fill="#43585f">من ١٤ لـ١٧ يوم</text><path d="M148 200 H118 A6 6 0 0 0 112 206 V218 A6 6 0 0 0 118 224 H148 Z" fill="#8a4b0f"/></svg></div><div class="sv-legend"><div class="sv-lg"><i style="background:#0f6b5f"></i><b>IWP</b> — فترة نافذة العدوى <span style="white-space:nowrap">(Infection Window Period)</span> <span class="sv-lgd">٧ أيام</span><small>يوم أول اختبار تشخيصي إيجابي + ٣ أيام قبله + ٣ أيام بعده — عشان كده العمود بيعدّي على خط DOE من −3 لـ +3</small></div><div class="sv-lg"><i style="background:#5b4b9a"></i><b>RIT</b> — الإطار الزمني المتكرر <span style="white-space:nowrap">(Repeat Infection Timeframe)</span> <span class="sv-lgd">١٤ يوم</span><small>خلالها مفيش عدوى جديدة من نفس النوع بتُسجَّل — وبتنطبق على تحديد <span style="white-space:nowrap">POA و HAI</span>، و DOE هو اليوم ١ منها</small></div><div class="sv-lg"><i style="background:#b4651a"></i><b>SBAP</b> — فترة إسناد BSI الثانوي <span style="white-space:nowrap">(Secondary BSI Attribution Period)</span> <span class="sv-lgd">من ١٤ لـ١٧ يوم</span><small>الفترة اللي بيتحدد فيها هل ميكروب الدم بيتنسب لعدوى في موقع تاني — <b>الجزء الغامق في العمود = التمديد لحد اليوم ١٧</b></small></div><div class="sv-lg"><i style="background:#dbeafe"></i><b>POA</b> — موجودة عند الدخول <span class="sv-lgd">لحد اليوم ٢</span><small>تاريخ الحدث في أول يومين من الدخول (أو قبل الدخول)</small></div><div class="sv-lg"><i style="background:#fde7c8"></i><b>HAI</b> — مكتسبة من المنشأة <span class="sv-lgd">من اليوم ٣</span><small>تاريخ الحدث من اليوم الثالث أو بعده</small></div></div><div class="sv-note" style="margin-top:8px">المصدر: ملخص تحديث الترصد — د. مجدي، ديسمبر ٢٠٢٦ · ومطابق لـ NHSN Chapter 2 — Identifying HAIs for NHSN Surveillance.</div></div>';
    html += '<div class="sv-note">المصدر: تعميم السادة مديري المديريات بشأن تحديث ٢٠٢٦ لتعريف حالات العدوى المكتسبة من منشآت الرعاية الصحية — خطاب التعميم + كتيب التعريفات (٣٣ صفحة). الصفحات هنا هي صفحات التعريفات نفسها، والنسخة الكاملة تتحفظ للمراجعة.</div>';
    return html;
  }

  function ratesView() {
    var html = tabsHTML('rates');
    if (!R) { html += '<div class="card sv-block">' + (loadErr || 'بيتحمّل…') + '</div>'; return html; }
    html += monthDeptBar();
    var dept = state.dept, den = denoms(dept), t = tally(dept);
    html += '<div class="card sv-block"><div class="sv-bh">مقامات الشهر — ' + esc(monthLabel(monthKey())) + (dept === '__all__' ? ' (مجموع الأقسام)' : ' · ' + esc(dept)) + '</div>';
    if (dept === '__all__') {
      html += '<div class="hint">المجموع بيضم الأيام المسجلة للأقسام كلها. أي قسم ناقص أيامه بيبان ناقص في المجموع.</div>';
      DEN_KEYS.forEach(function (k) {
        html += '<div class="sv-tr"><span>' + esc(DEN_LABELS[k]) + '</span><span>' + (has(den[k]) ? den[k] : '—') + '</span></div>';
      });
    } else {
      DEN_KEYS.forEach(function (k) {
        html += '<div class="fld" style="margin-bottom:8px"><label>' + esc(DEN_LABELS[k]) + '</label>' +
          '<input class="sv-den" data-sv-den="' + k + '" type="text" inputmode="numeric" value="' + esc(has(den[k]) ? String(den[k]) : '') + '" placeholder="لسه مش مسجل" autocomplete="off"></div>';
      });
      html += '<button class="btn btn-primary" type="button" data-sv-dsave="1" style="width:100%">حفظ مقامات الشهر</button>';
      html += '<div class="hint" style="margin-top:6px">الخانة الفاضية معناها «مش مسجل»، مش صفر. النسبة اللي مقامها فاضي تظهر «مش محدد».</div>';
    }
    html += '</div>';

    html += '<div class="card sv-block"><div class="sv-bh">المعدلات (لكل 1000) والنسب</div>';
    var byKey = { uti: t.uti, cauti: t.cauti, bsi: t.bsi, clabsi: t.clabsi, pneu: t.pneu, vap: t.vap };
    R.rates.forEach(function (r) {
      html += rateRow(r, byKey[r.numKey] || 0, den[r.denKey]);
    });
    html += '<div class="sv-sub">نسبة استخدام الأجهزة</div>';
    var util = [['urinaryCatheterDays', 'القساطر البولية'], ['centralLineDays', 'القساطر الوريدية المركزية'], ['ventilatorDays', 'أجهزة التنفس الصناعي']];
    util.forEach(function (u) {
      var v = calcRate(den[u[0]], den.patientDays, 100);
      html += '<div class="sv-rate"><div class="sv-rl">نسبة استخدام ' + esc(u[1]) + '</div>' +
        '<div class="sv-rf num">' + (has(den[u[0]]) ? den[u[0]] : '—') + ' ÷ ' + (has(den.patientDays) ? den.patientDays : '—') + ' × 100 = <b>' + (v == null ? 'مش محدد' : num2(v) + '٪') + '</b></div>' +
        '<div class="sv-rn">إجمالي أيام الجهاز ÷ إجمالي أيام إقامة المرضى</div>' +
        (v == null ? '<div class="sv-rw">محتاج أيام الجهاز وأيام الإقامة للشهر ده.</div>' : '') + '</div>';
    });
    html += '</div>';

    html += conceptCard();
    html += ssiCard();

    html += '<div class="card sv-block"><div class="sv-bh">اللي دخل في الحساب</div>' +
      '<div class="sv-tr"><span>حالات الشهر</span><span>' + t.all + '</span></div>' +
      '<div class="sv-tr"><span>حالات ميكروبها مستبعد</span><span>' + t.excluded + '</span></div>' +
      '<div class="hint" style="margin-top:6px">الحالة اللي ميكروبها من قائمة الميكروبات المستبعدة بتتسجل وتتعلم، ومبتدخلش في البسط.</div></div>';

    /* المديرية: ملخص الشهر يترفع عشان مسؤول المديرية يتابع من شاشته (من غير أسماء مرضى) */
    html += '<div class="card sv-block"><div class="sv-bh">المديرية</div>' +
      '<div class="hint">مسؤول المديرية بيشوف من شاشته ملخص كل مستشفى في محافظته: حالات الشهر والمعدلات وأيام الأجهزة والمقامات — من غير أسماء مرضى ولا أرقام تليفونات.</div>' +
      '<button class="btn btn-primary" type="button" data-sv-govup="1" style="width:100%;margin-top:8px">ارفع ملخص ' + esc(monthLabel(monthKey())) + (dept === '__all__' ? ' (كل الأقسام)' : ' — ' + esc(dept)) + ' للمديرية</button>' +
      (state.govMsg ? '<div class="hint" style="margin-top:6px">' + esc(state.govMsg) + '</div>' : '') + '</div>';

    html += rulesCard();
    return html;
  }

  function stmtCols() {
    return [
      ['Hospital', 'المستشفى'], ['ICU-acquired BSIs', 'عدوى مجرى الدم المكتسبة'], ['ICU-acquired Pneumonia', 'الالتهاب الرئوي المكتسب'],
      ['ICU-acquired UTIs', 'عدوى مجرى البول المكتسبة'], ['Patient Days', 'أيام إقامة المرضى'],
      ['No. of CL', 'أيام القساطر المركزية'], ['CLABSI', 'CLABSI'], ['Incidence', 'المعدل'],
      ['No. of MV', 'أيام جهاز التنفس'], ['VAP', 'VAP'], ['No. of UC', 'أيام القساطر البولية'], ['CAUTI', 'CAUTI'],
      ['Utilization Ratio', 'نسبة استخدام الأجهزة'], ['No. of Operations', 'عدد العمليات'], ['No. of SSIs', 'عدد SSIs'],
      ['SSI Incidence', 'معدل SSI'], ['Superficial', 'سطحية'], ['Deep', 'عميقة'], ['Organ/Space', 'عضو/فراغ'],
      ['No. of reporting ICUs', 'عدد وحدات العناية المُبلّغة'], ['Month', 'الشهر']
    ];
  }
  function stmtValues(dept) {
    var t = tally(dept), d = denoms(dept);
    var cl = d.centralLineDays, mv = d.ventilatorDays, uc = d.urinaryCatheterDays, pd = d.patientDays, ops = d.operations;
    var clabsiRate = calcRate(t.clabsi, cl, 1000);
    var vapRate = calcRate(t.vap, mv, 1000);
    var cautiRate = calcRate(t.cauti, uc, 1000);
    var ssiRate = calcRate(t.ssi, ops, 100);
    var utilVals = [];
    if (has(uc) && has(pd)) utilVals.push('UC ' + num2(calcRate(uc, pd, 100)) + '٪');
    if (has(cl) && has(pd)) utilVals.push('CL ' + num2(calcRate(cl, pd, 100)) + '٪');
    if (has(mv) && has(pd)) utilVals.push('MV ' + num2(calcRate(mv, pd, 100)) + '٪');
    return {
      'Hospital': dept === '__all__' ? 'الإجمالي' : dept,
      'ICU-acquired BSIs': String(t.bsi),
      'ICU-acquired Pneumonia': String(t.pneu),
      'ICU-acquired UTIs': String(t.uti),
      'Patient Days': has(pd) ? String(pd) : '',
      'No. of CL': has(cl) ? String(cl) : '',
      'CLABSI': String(t.clabsi),
      'Incidence': clabsiRate == null ? '' : num2(clabsiRate),
      'No. of MV': has(mv) ? String(mv) : '',
      'VAP': String(t.vap),
      'No. of UC': has(uc) ? String(uc) : '',
      'CAUTI': String(t.cauti),
      'Utilization Ratio': utilVals.join(' · '),
      'No. of Operations': has(ops) ? String(ops) : '',
      'No. of SSIs': String(t.ssi),
      'SSI Incidence': ssiRate == null ? '' : num2(ssiRate),
      'Superficial': String(t.ssiSup),
      'Deep': String(t.ssiDeep),
      'Organ/Space': String(t.ssiOrg),
      'No. of reporting ICUs': '',
      'Month': monthLabel(monthKey())
    };
  }
  function stmtView() {
    var html = tabsHTML('stmt');
    html += monthDeptBar();
    var ds = depts().concat(['__all__']);
    var cols = stmtCols();
    html += '<div class="card sv-block"><div class="sv-bh">بيان مجمع المديرية — رعايات · ' + esc(monthLabel(monthKey())) + '</div>' +
      '<div class="hint" style="margin-bottom:8px">بترتيب أعمدته المطبوعة: الأرقام كلها من الحالات والمقامات المسجلة، والخانة اللي ملهاش بيانات بتفضل فاضية — مش صفر.</div>';
    ds.forEach(function (d) {
      var v = stmtValues(d);
      html += '<div class="sv-stmt"><div class="sv-sh">' + esc(v['Hospital']) + '</div>';
      cols.forEach(function (c) {
        var val = v[c[0]];
        if (c[0] === 'Hospital') return;
        html += '<div class="sv-sr"><span class="sv-sen">' + esc(c[0]) + '</span><span class="sv-sar">' + esc(c[1]) + '</span><span class="sv-sv">' + (val === '' ? '—' : esc(val)) + '</span></div>';
      });
      html += '</div>';
    });
    html += '<button class="btn" type="button" data-sv-tsv="1" style="width:100%;margin-top:6px">انسخ الجدول (TSV) للصق في شيت المديرية</button></div>';
    return html;
  }

  function stmtTSV() {
    var cols = stmtCols();
    var lines = [cols.map(function (c) { return c[0]; }).join('\t')];
    depts().concat(['__all__']).forEach(function (d) {
      var v = stmtValues(d);
      lines.push(cols.map(function (c) { return v[c[0]]; }).join('\t'));
    });
    return lines.join('\n');
  }

  function orgOptions() {
    if (!ORG || !ORG.orgs) return '';
    return ORG.orgs.map(function (o) { return '<option value="' + esc(o[1]) + '">' + esc(o[0]) + '</option>'; }).join('');
  }
  function orgFlag(f) {
    if (!ORG) return orgErr ? '<div class="sv-note">' + esc(orgErr) + '</div>' : '';
    var out = '';
    if (!f.organism) return '';
    if (!f.orgCode) {
      return '<div class="sv-note">الميكروب مش موجود في القائمة المسجلة. الاسم بيتحفظ زي ما هو — والقائمة مش حصر.</div>';
    }
    out += '<div class="sv-tr"><span>كود الميكروب</span><span>' + esc(f.orgCode) + '</span></div>';
    if (f.orgCC) out += '<div class="sv-note">الميكروب ده في قائمة الميكروبات الشائعة (Common Commensals) — لازم يتحقق شرط التعريف عشان يتحسب مسبب، مش مجرد وجوده في المزرعة.</div>';
    if (f.orgManualExcluded) out += '<div class="sv-note">الميكروب ده من اللي الدليل استبعده صريحًا كمسبب للالتهاب الرئوي (Candida spp. / Yeast / Coagulase-negative Staph / Enterococcus) إلا لو العينة نسيج رئة أو سائل بلوري.</div>';
    if (ORG.mbi.indexOf(f.orgCode) >= 0) out += '<div class="sv-note">الميكروب ده في قائمة MBI — السلالة المقاومة بتتسجل كسطر منفصل، مش بتتدمج مع الحساسة.</div>';
    out += '<label class="sv-chk" style="margin-top:6px"><input type="checkbox" data-sv-excl="1"' + (f.orgExcluded ? ' checked' : '') + '><span>متحسبش الحالة دي في المعدلات (ميكروب مستبعد)</span></label>';
    return out;
  }

  function resolveOrganism(f) {
    var prevCode = f.orgCode || '';
    f.orgCode = ''; f.orgName = ''; f.orgCC = false; f.orgManualExcluded = false;
    if (ORG && ORG.orgs && f.organism) {
      var q = f.organism.trim().toLowerCase();
      for (var i = 0; i < ORG.orgs.length; i++) {
        if (String(ORG.orgs[i][1]).toLowerCase() === q) {
          f.orgCode = ORG.orgs[i][0]; f.orgName = ORG.orgs[i][1];
          f.orgCC = ORG.cc.indexOf(f.orgCode) >= 0;
          f.orgManualExcluded = /candida|yeast|coagulase-negative|epidermidis|enterococcus/i.test(f.orgName);
          break;
        }
      }
    }
    if (!f.exclTouched || prevCode !== f.orgCode) f.orgExcluded = !!f.orgManualExcluded;
  }

  /* ===== رسم ===== */
  function render() {
    var root = $('svRoot');
    if (!root) return;
    if (loadErr) { root.innerHTML = '<div class="card sv-block">' + esc(loadErr) + '</div>'; return; }
    if (!def) { root.innerHTML = '<div class="card sv-block">بيتحمّل…</div>'; return; }
    var v = state.view;
    if (v === 'defs') root.innerHTML = defsView();
    else if (v === 'rates') root.innerHTML = ratesView();
    else if (v === 'stmt') root.innerHTML = stmtView();
    else if (v === 'abx') root.innerHTML = abxView();
    else root.innerHTML = casesView();
  }

  function collectForm() {
    var f = state.form;
    var g = function (id) { var el = $(id); return el ? el.value.trim() : ''; };
    f.name = g('sv-name'); f.fileNo = g('sv-file'); f.dept = g('sv-dept'); f.age = g('sv-age');
    f.sex = g('sv-sex'); f.admDate = g('sv-adm'); f.onsetDate = g('sv-onset');
    f.deviceDate = g('sv-devdate'); f.operation = g('sv-op'); f.operationDate = g('sv-opdate');
    f.organism = g('sv-org'); f.notes = ($('sv-notes') || {}).value || '';
    resolveOrganism(f);
    return f;
  }

  function bind() {
    var root = $('svRoot');
    if (!root || root._bound) return;
    root._bound = true;
    root.addEventListener('change', function (e) {
      var el = e.target;
      if (el.id === 'sv-month') { state.month = el.value; render(); return; }
      if (el.id === 'sv-dept-sel') { state.dept = el.value; render(); return; }
      if (!state.form) return;
      if (el.id === 'sv-type') { state.form.typeId = el.value; state.form.levelId = typeOf(el.value).levels[0].id; state.form.checked = []; collectForm(); render(); return; }
      if (el.id === 'sv-level') { state.form.levelId = el.value; state.form.checked = []; collectForm(); render(); return; }
      if (el.hasAttribute('data-sv-excl')) { state.form.exclTouched = true; state.form.orgExcluded = !!el.checked; return; }
      if (el.hasAttribute('data-sv-crit')) {
        var k = el.getAttribute('data-sv-crit');
        state.form.checked = state.form.checked || [];
        var i = state.form.checked.indexOf(k);
        if (el.checked && i < 0) state.form.checked.push(k);
        if (!el.checked && i >= 0) state.form.checked.splice(i, 1);
        collectForm(); render(); return;
      }
      if (el.hasAttribute('data-sv-dev')) {
        var dv = el.getAttribute('data-sv-dev');
        state.form.devices = state.form.devices || [];
        var j = state.form.devices.indexOf(dv);
        if (el.checked && j < 0) state.form.devices.push(dv);
        if (!el.checked && j >= 0) state.form.devices.splice(j, 1);
        collectForm(); return;
      }
      if (['sv-op', 'sv-opdate', 'sv-onset', 'sv-adm'].indexOf(el.id) >= 0) { collectForm(); render(); }
    });
    root.addEventListener('input', function (e) {
      if (e.target && e.target.hasAttribute && e.target.hasAttribute('data-ssi')) ssiRefresh();
    });
    root.addEventListener('click', function (e) {
      var el = e.target.closest('[data-sv-tab],[data-sv-new],[data-sv-cancel],[data-sv-save],[data-sv-del],[data-sv-abxnew],[data-sv-abxcancel],[data-sv-abxsave],[data-sv-unitsave],[data-sv-src],[data-sv-dsave],[data-sv-tsv],[data-sv-govup],[data-ssi-example],[data-ssi-clear],[data-ev-backup],[data-ev-apply],[data-ev-cancel],[data-ev-revert]');
      if (!el) return;
      if (el.hasAttribute('data-ssi-example')) { ssiFill({'0':{d:45,n:1},'1':{d:28,n:3},'2':{d:12,n:2},'3':{d:4,n:2}}); toast('مثال محسوب — غيّره بأرقام شهرك'); return; }
      if (el.hasAttribute('data-ssi-clear')) { ssiFill({}); toast('أرقام الشهر اتمسحت'); return; }
      if (el.hasAttribute('data-sv-tab')) { state.view = el.getAttribute('data-sv-tab'); state.form = null; state.abxForm = false; render(); window.scrollTo(0, 0); return; }
      if (el.hasAttribute('data-sv-new')) {
        var tl = allTypes(); var t = tl[0];
        state.form = { id: uid(), typeId: t.id, levelId: t.levels[0].id, checked: [], devices: [], createdAt: Date.now() };
        render(); window.scrollTo(0, 0); return;
      }
      if (el.hasAttribute('data-sv-cancel')) { state.form = null; render(); window.scrollTo(0, 0); return; }
      if (el.hasAttribute('data-ev-backup')) {
        var bk = backupCases();
        state.diff = audit(); state.diff.backupKey = bk;
        render(); toast('نسخة احتياطية اتحفظت: ' + bk); return;
      }
      if (el.hasAttribute('data-ev-apply')) {
        if (!state.diff) { toast('اعمل النسخة والتقرير الأول'); return; }
        saveEvalMode('2026', state.diff); state.diff = null; render();
        toast('التقييم بقى على تعريفات ٢٠٢٦'); return;
      }
      if (el.hasAttribute('data-ev-cancel')) { state.diff = null; render(); return; }
      if (el.hasAttribute('data-ev-revert')) {
        saveEvalMode('old', EVREP); render(); toast('رجعنا للتقييم القديم'); return;
      }
      if (el.hasAttribute('data-sv-save')) {
        var f = collectForm();
        if (!f.name) { toast('اكتب اسم المريض'); return; }
        if (!f.onsetDate) { toast('اكتب تاريخ بداية العدوى'); return; }
        var i = -1;
        for (var k = 0; k < data.cases.length; k++) if (data.cases[k].id === f.id) i = k;
        if (i >= 0) data.cases[i] = f; else data.cases.push(f);
        save(); state.form = null; render(); window.scrollTo(0, 0); toast('الحالة اتحفظت');
        return;
      }
      if (el.hasAttribute('data-sv-del')) {
        var id = el.getAttribute('data-sv-del');
        var cv = null;
        (data.cases || []).forEach(function (c) { if (c.id === id) cv = c; });
        if (!cv) return;
        if (window.IPCDel) {
          IPCDel.ask({
            id: cv.id, label: 'حالة ترصد — ' + (cv.dept || cv.unit || 'بدون قسم'), date: cv.date || cv.onset || '', by: cv.by || cv.person || '', cloud: false,
            del: function () { data.cases = data.cases.filter(function (c) { return c.id !== id; }); save(); },
            after: function () { render(); }
          });
        }
        return;
      }
      if (el.hasAttribute('data-sv-src')) {
        var p = el.getAttribute('data-sv-src').split('|');
        toast('صفحة ' + p[1] + ' في قسم المراجع (refs/surv-' + ('0' + p[1]).slice(-2) + '.jpg)');
        return;
      }
      if (el.hasAttribute('data-sv-abxnew')) { state.abxForm = { drug: def.antibiotics.tiers[0].drugs[0], dept: '', month: today().slice(0, 7), qty: '' }; render(); return; }
      if (el.hasAttribute('data-sv-abxcancel')) { state.abxForm = false; render(); return; }
      if (el.hasAttribute('data-sv-abxsave')) {
        var a = state.abxForm;
        a.drug = ($('sv-drug') || {}).value || ''; a.dept = ($('sv-adept') || {}).value || '';
        a.month = ($('sv-amonth') || {}).value || ''; a.qty = ($('sv-aqty') || {}).value || '';
        if (!a.qty) { toast('اكتب الكمية'); return; }
        data.abx.push(a); save(); state.abxForm = false; render(); toast('الصرف اتسجل');
        return;
      }
      if (el.hasAttribute('data-sv-unitsave')) { data.unit = ($('sv-unit') || {}).value || ''; save(); toast('الوحدة اتحفظت'); return; }
      if (el.hasAttribute('data-sv-govup')) {
        var gd = state.dept, gden = denoms(gd), gt = tally(gd);
        var rates = [];
        (R && R.rates ? R.rates : []).forEach(function (r) {
          var v = calcRate({ uti: gt.uti, cauti: gt.cauti, bsi: gt.bsi, clabsi: gt.clabsi, pneu: gt.pneu, vap: gt.vap }[r.numKey] || 0, gden[r.denKey], r.mult || 1000);
          rates.push({ key: r.numKey, label: r.label || r.numKey, value: v == null ? null : Math.round(v * 100) / 100, den: has(gden[r.denKey]) ? gden[r.denKey] : null });
        });
        var util = {};
        [['urinaryCatheterDays', 'قساطر بولية'], ['centralLineDays', 'قساطر مركزية'], ['ventilatorDays', 'تنفس صناعي']].forEach(function (u) {
          var v2 = calcRate(gden[u[0]], gden.patientDays, 100);
          util[u[0]] = v2 == null ? null : Math.round(v2 * 10) / 10;
        });
        var sum = { month: monthKey(), dept: gd === '__all__' ? '' : gd, cases: gt.all, excluded: gt.excluded,
          den: { patientDays: has(gden.patientDays) ? gden.patientDays : null, deviceDays: { urinaryCatheterDays: has(gden.urinaryCatheterDays) ? gden.urinaryCatheterDays : null, centralLineDays: has(gden.centralLineDays) ? gden.centralLineDays : null, ventilatorDays: has(gden.ventilatorDays) ? gden.ventilatorDays : null } },
          rates: rates, util: util, uploadedAt: new Date().toISOString() };
        if (!window.IPCCloud || !IPCCloud.saveSurv) { state.govMsg = 'محتاج تسجيل دخول للمنشأة الأول عشان الرفع يشتغل.'; render(); return; }
        state.govMsg = 'بيرفع…'; render();
        IPCCloud.saveSurv(sum).then(function () { state.govMsg = 'الملخص اترفع للمديرية (' + monthLabel(monthKey()) + ').'; render(); })
          .catch(function (er) { state.govMsg = 'الرفع ما نجحش: ' + ((er && er.message) || 'خطأ غير معروف'); render(); });
        return;
      }
      if (el.hasAttribute('data-sv-dsave')) {
        var row = deptRow(monthKey(), state.dept, true);
        var inputs = document.querySelectorAll('[data-sv-den]');
        for (var q = 0; q < inputs.length; q++) {
          var dk = inputs[q].getAttribute('data-sv-den');
          var dv = String(inputs[q].value || '').trim();
          if (dv === '') { delete row[dk]; }
          else if (!isFinite(Number(dv))) { toast('اكتب رقم في: ' + DEN_LABELS[dk]); return; }
          else { row[dk] = Number(dv); }
        }
        save(); render(); toast('مقامات ' + monthLabel(monthKey()) + ' اتحفظت');
        return;
      }
      if (el.hasAttribute('data-sv-tsv')) {
        var txt = stmtTSV();
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(txt).then(function () { toast('الجدول اتنسخ'); }, function () { window.prompt('انسخ الجدول:', txt); });
        } else { window.prompt('انسخ الجدول:', txt); }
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

  function injectCSS() {
    if ($('sv-style')) return;
    var st = document.createElement('style');
    st.id = 'sv-style';
    st.textContent = [
      '.sv-block{padding:13px 14px;margin-bottom:10px}',
      '.sv-bh{font-size:12px;font-weight:800;color:var(--teal-d);margin-bottom:9px}',
      '.sv-count{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;text-align:center;margin-bottom:10px}',
      '.sv-count b{display:block;font-size:19px;font-weight:800;color:var(--teal-d)}',
      '.sv-count small{display:block;font-size:10px;color:var(--muted)}',
      '.sv-tbl{display:grid;gap:2px;margin-bottom:6px}',
      '.sv-tr{display:flex;justify-content:space-between;gap:10px;font-size:11.5px;padding:5px 0;border-bottom:1px dotted #e6eef2}',
      '.sv-tr span:last-child{font-weight:800;color:var(--teal-d);white-space:nowrap}',
      '.sv-tr i{font-style:normal;font-size:9.5px;color:var(--muted)}',
      '.sv-sub{font-size:11px;font-weight:800;color:var(--muted);margin:6px 0 2px}',
      '.sv-case{display:flex;align-items:center;gap:8px;padding:9px 0;border-bottom:1px solid #eef3f6}',
      '.sv-c1{flex:1;min-width:0}',
      '.sv-c1 b{display:block;font-size:12.5px}.sv-c1 small{display:block;font-size:10px;color:var(--muted)}',
      '.sv-v{font-size:9.5px;font-weight:800;padding:4px 7px;border-radius:99px;white-space:nowrap;background:#f2f7f9;color:var(--muted)}',
      '.sv-v.sv-match{background:#e6f4ec;color:var(--green)}',
      '.sv-v.sv-outside{background:#fff3d6;color:#8a5b06}',
      '.sv-v.sv-partial{background:#fdeceb;color:var(--red)}',
      '.sv-x{border:0;background:transparent;color:#a9bcc6;font-size:15px;width:26px}',
      '.sv-two{display:grid;grid-template-columns:1fr 1fr;gap:8px}',
      '.sv-checks{display:grid;gap:6px;margin:6px 0}',
      '.sv-chk{display:flex;align-items:flex-start;gap:9px;font-size:12px;line-height:1.55;font-weight:600;background:#f8fbfc;border:1px solid var(--line);border-radius:11px;padding:9px 11px}',
      '.sv-chk input{width:22px;height:22px;flex:none;margin-top:2px;accent-color:#0f766e}',
      '.sv-note{background:#fff7e8;border:1px solid #f0dcb4;color:#7a4d05;border-radius:10px;padding:8px 10px;font-size:11px;line-height:1.7;margin-bottom:9px;font-weight:600}',
      '.sv-lead{background:#f4f8fa;border-radius:10px;padding:9px 10px;font-size:11px;line-height:1.8;margin-bottom:9px}',
      '.sv-group{border:1px solid var(--line);border-radius:12px;padding:10px 11px;margin-bottom:9px}',
      '.sv-group b{display:block;font-size:12px;margin-bottom:2px}',
      '.sv-group small{display:block;font-size:10px;color:var(--muted);margin-bottom:4px}',
      '.sv-src{width:100%;margin-top:6px;border:1px dashed var(--line);background:#fff;color:var(--teal-d);border-radius:10px;padding:10px;font-size:11.5px;font-weight:700}',
      '.sv-verdict{border-radius:12px;padding:11px 12px;font-size:12.5px;font-weight:800;margin-bottom:10px;background:#f2f7f9;color:var(--muted)}',
      '.sv-verdict small{display:block;font-size:10.5px;font-weight:600;margin-top:3px}',
      '.sv-verdict.sv-match{background:#e6f4ec;color:#0f5132}',
      '.sv-verdict.sv-outside{background:#fff3d6;color:#8a5b06}',
      '.sv-verdict.sv-partial{background:#fdeceb;color:var(--red)}',
      '.sv-verdict.sv-poa{background:#eef2f7;color:#41586b}',
      '.sv-verdict.sv-early{background:#eef2f7;color:#41586b}',
      '.sv-v.sv-poa{background:#eef2f7;color:#41586b}',
      '.sv-v.sv-early{background:#eef2f7;color:#41586b}',
      '.sv-rate{border:1px solid var(--line);border-radius:12px;padding:9px 11px;margin-bottom:7px}',
      '.sv-rl{font-size:11.5px;font-weight:800;line-height:1.55;margin-bottom:4px}',
      '.sv-rf{font-size:12px;font-weight:700;color:var(--teal-d)}',
      '.sv-rf b{font-size:15px}',
      '.sv-rn{font-size:10px;color:var(--muted);margin-top:3px;line-height:1.6}',
      '.sv-rw{font-size:10.5px;color:#8a5b06;background:#fff7e8;border-radius:8px;padding:6px 8px;margin-top:5px;font-weight:600}',
      '.sv-rule{font-size:11px;line-height:1.8;margin:7px 0;padding-top:6px;border-top:1px dotted #e6eef2}',
      '.sv-rule b{display:block;font-size:11.5px;color:var(--teal-d);margin-bottom:2px}',
      '.sv-stmt{border:1px solid var(--line);border-radius:12px;padding:9px 11px;margin-bottom:8px}',
      '.sv-sh{font-size:12.5px;font-weight:800;color:var(--teal-d);margin-bottom:5px}',
      '.sv-sr{display:grid;grid-template-columns:1fr auto;gap:2px 8px;font-size:10.5px;padding:4px 0;border-bottom:1px dotted #eef3f6}',
      '.sv-sen{color:var(--muted);font-size:9.5px;grid-column:1}',
      '.sv-sar{font-weight:700;grid-column:1}',
      '.sv-sv{font-weight:800;color:var(--teal-d);grid-column:2;grid-row:1 / span 2;align-self:center}',
      '.sv-ta{width:100%;border:1px solid var(--line);border-radius:11px;padding:10px;font-size:13px;font-family:inherit;line-height:1.6;background:#fff;color:var(--ink)}'
    ].join('');
    document.head.appendChild(st);
  }

  return {
    open: function () {
      injectCSS(); load(); bind();
      if (!state.month) state.month = today().slice(0, 7);
      if (!state.dept) state.dept = DEPTS_BASE[0];
      if (!R) loadRates().then(function () { if (state.view === 'rates' || state.view === 'stmt') render(); });
      if (!ORG) loadOrgs().then(function () { if (state.form) render(); });
      if (!def) { render(); loadDef().then(render); }
      else render();
    }
  };
})();
