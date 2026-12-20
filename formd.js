/* IPC tracker — «نموذج (د) ٢٠٢٢»: متابعة إجراءات مكافحة العدوى.
   ١٨٩ بند · ٨ أقسام · ١٤٢٦ درجة (٨٦/١٢٠/٣٢/٤٠/١٢٨/٤٠/٨٤/٨٩٦).
   البنود والدرجات من نسخة الإكسل الرسمية (formd.json). قسم الإجراءات بيتقيّم لكل قسم على حدة:
   مساهمة القسم الثامن = (مجموع درجات الالتزام ÷ ٨٩٦) × (٢٢٤ × عدد الأقسام المقيمة − ٤ × غير القابل للتطبيق). */
window.IPCFormD = (function () {
  'use strict';
  var D = null, err = '', data = { rounds: [] };
  var st = { id: null, dept: '', msg: '', view: 'form' };
  var openSecs = {};   /* الأقسام المفتوحة بتفضل مفتوحة بعد أي إعادة رسم */
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function uid() { return 'fd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); }
  function today() { return new Date().toISOString().slice(0, 10); }
  function n2(x) { return Math.round(x * 100) / 100; }
  function pctTxt(v) { return v == null ? '—' : (Math.round(v * 10) / 10) + '٪'; }

  function load() {
    var d = null;
    try { d = IPCStore.getBlob ? IPCStore.getBlob('formd') : null; } catch (e) { d = null; }
    data = d && typeof d === 'object' ? d : { rounds: [] };
    if (!Array.isArray(data.rounds)) data.rounds = [];
  }
  function save() { try { if (IPCStore.setBlob) IPCStore.setBlob('formd', data); } catch (e) {} }
  function blank() {
    return { id: uid(), date: today(), gov: '', hospital: '', dept: '', observer: '', beds: '', occ: '', pen: '', ans: {}, notes: {}, d8: {}, at: new Date().toISOString(), calcV: 2 };
  }
  function cur() {
    if (!st.id) return null;
    for (var i = 0; i < data.rounds.length; i++) if (data.rounds[i].id === st.id) return data.rounds[i];
    return null;
  }
  function keep() { var r = cur(); if (r) { save(); } }

  function loadDef() {
    return fetch('./formd.json?t=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); })
      .then(function (j) { D = j; err = ''; })
      .catch(function (e) { err = 'ملف نموذج (د) مش محمّل: ' + e.message; });
  }
  function open() {
    load();
    if (!st.id && data.rounds.length) st.id = data.rounds[data.rounds.length - 1].id;
    if (!st.id) { var r = blank(); data.rounds.push(r); st.id = r.id; save(); }
    if (!D) loadDef().then(render); else render();
  }
  function secOf(n) { for (var i = 0; i < D.sections.length; i++) if (D.sections[i].n === n) return D.sections[i]; return null; }
  /* درجة البند: من البند نفسه، وإلا درجة القسم. و«لا يمكن تطبيقه» مسموح بس في بنود الملف اللي فيها الخانة دي. */
  function imax(it) { return typeof it.max === 'number' ? it.max : 0; }
  function iscale(sec, it) { return it.sc || (sec && sec.scale) || []; }

  /* ===== الحساب (زي معادلات الإكسل بالحرف) ===== */
  function score() {
    var r = cur() || blank();
    var out = { secs: [], s8: [], t17: 0, t8raw: 0, depts: 0, na8: 0, naMax8: 0, s8pct: null, s8contrib: 0, total: 0, pen: 0, final: 0, pct: null, finalPct: null };
    for (var s = 1; s <= 7; s++) {
      var sec = secOf(s), got = 0, na = 0, naMax = 0;
      (sec.items || []).forEach(function (it) {
        var v = r.ans[it.n];
        if (v === 'na') { na++; naMax += imax(it); }
        else if (typeof v === 'number') got += Math.min(v, imax(it));
      });
      var den = Math.max(0, sec.den - naMax);
      out.secs.push({ n: s, t: sec.t, got: got, den: den, na: na, naMax: naMax, pct: den > 0 ? (got * 100 / den) : null });
      out.t17 += got;
    }
    var sec8 = secOf(8);
    Object.keys(r.d8 || {}).forEach(function (dp) {
      var a = r.d8[dp] || {}, got = 0, na = 0, naMax = 0, any = false;
      (sec8.blocks || []).forEach(function (b) {
        b.items.forEach(function (it) {
          var v = a[it.n];
          if (v === 'na') { na++; naMax += imax(it); any = true; }
          else if (typeof v === 'number') { got += Math.min(v, imax(it)); any = true; }
        });
      });
      if (!any) return;
      var poss = Math.max(0, sec8.perDept - naMax);
      out.s8.push({ dept: dp, got: got, na: na, naMax: naMax, poss: poss, pct: poss > 0 ? (got * 100 / poss) : null });
      out.t8raw += got; out.depts++; out.na8 += na; out.naMax8 += naMax;
    });
    /* زي الملف: درجة بند الإجراءات = متوسط نسب الأقسام اللي اتعمل عليها المرور × ٨٩٦ */
    var ps = out.s8.map(function (x) { return x.pct; }).filter(function (x) { return x != null; });
    out.s8pct = ps.length ? ps.reduce(function (a, b) { return a + b; }, 0) / ps.length : null;
    out.s8contrib = out.s8pct == null ? 0 : out.s8pct * sec8.den / 100;
    out.total = out.t17 + out.s8contrib;
    out.pen = Math.min(5, Math.max(0, Number(r.pen) || 0));
    out.penPts = out.total * out.pen / 100;
    out.final = out.total - out.penPts;
    out.pct = out.total > 0 ? (out.total * 100 / D.total) : null;
    out.finalPct = out.final > 0 ? (out.final * 100 / D.total) : null;
    return out;
  }

  /* ===== الرسم ===== */
  function fld(label, k, type) {
    var r = cur();
    return '<div class="fld"><label>' + esc(label) + '</label><input data-fd-f="' + k + '" type="' + (type || 'text') + '" value="' + esc(r[k] || '') + '"></div>';
  }
  /* شيت «الأقسام» في نموذج الوزارة: ٦ أعمدة ثابتة — ٤ أقسام بتتسمّى + العيادات الخارجية + الاستقبال/الطوارئ.
     مفيش إضافة ولا حذف؛ اللي بيتغير هو اسم الخانات الأربعة بس. */
  var DEPT_SLOTS = ['', '', '', '', 'العيادات الخارجية', 'الاستقبال / الطوارئ'];
  function deptsOf(r) {
    if (!r) return DEPT_SLOTS.slice();
    if (!Array.isArray(r.depts) || !r.depts.length) {
      var out = [];
      /* مرور قديم: أقسامه المحفوظة بتاخد الخانات الأولى، والباقي بيتكمّل بأسماء الخانات */
      Object.keys(r.d8 || {}).forEach(function (d) { if (out.length < 6 && d && out.indexOf(d) < 0) out.push(d); });
      for (var i = 0; i < 6 && out.length < 6; i++) {
        var nm = DEPT_SLOTS[i] || ('قسم ' + (i + 1));
        if (out.indexOf(nm) < 0) out.push(nm);
      }
      while (out.length < 6) out.push('قسم ' + (out.length + 1));
      r.depts = out;   /* على الجهاز بس — بيتحفظ مع أول تعديل، مفيش كتابة من الفتح */
    }
    return r.depts;
  }
  /* المرورات المحفوظة قبل تحديث معادلة قسم الإجراءات (١٨ ديسمبر ٢٠٢٦) مفيهاش calcV.
     بنعرض نتيجتها بالمعادلة القديمة جنب الجديدة، من غير ما نكتب أي حاجة على المحفوظ. */
  function isLegacy(r) { return !!(r && !r.calcV); }
  function oldScore(r) {
    if (!r || !D) return null;
    var t17 = 0, s8 = secOf(8);
    for (var s = 1; s <= 7; s++) {
      var sec = secOf(s); if (!sec) continue;
      (sec.items || []).forEach(function (it) {
        var v = r.ans[it.n];
        if (typeof v === 'number') t17 += v;
      });
    }
    var t8raw = 0, depts = 0, na8 = 0;
    Object.keys(r.d8 || {}).forEach(function (dp) {
      var a = r.d8[dp] || {}, got = 0, na = 0, any = false;
      (s8.blocks || []).forEach(function (b) {
        b.items.forEach(function (it) {
          var v = a[it.n];
          if (v === 'na') { na++; any = true; } else if (typeof v === 'number') { got += v; any = true; }
        });
      });
      if (!any) return;
      t8raw += got; depts++; na8 += na;
    });
    var span = s8.perDept * depts - 4 * na8;
    var contrib = depts ? (t8raw / s8.den) * span : 0;
    var total = t17 + contrib;
    var pen = Math.min(5, Math.max(0, Number(r.pen) || 0));
    var fin = total - total * pen / 100;
    return { total: total, pct: D.total ? total * 100 / D.total : null, final: fin, finalPct: D.total ? fin * 100 / D.total : null };
  }
  function legacyNote(r) {
    if (!isLegacy(r)) return '';
    var o = oldScore(r);
    return 'المرور ده محفوظ قبل تحديث معادلة قسم الإجراءات (١٨ ديسمبر ٢٠٢٦). الأرقام المعروضة بالمعادلة الجديدة' +
      (o ? ' — وبالمعادلة القديمة اللي اتسلّمت وقتها: ' + n2(o.total) + ' من ' + D.total + ' = ' + pctTxt(o.pct) + ' (النهائي ' + n2(o.final) + ' = ' + pctTxt(o.finalPct) + ')' : '') +
      '. المرور المحفوظ زي ما هو ومفيش أي رقم اتكتب فوقه.';
  }
  function headerCard() {
    return '<div class="card" style="padding:12px 13px"><div style="font-weight:800;font-size:13px;margin-bottom:8px">بيانات المرور</div>' +
      '<div class="fld"><label>المحافظة</label><input data-fd-f="gov" type="text" value="' + esc(cur().gov || '') + '"></div>' +
      '<div class="fld"><label>المستشفى</label><input data-fd-f="hospital" type="text" value="' + esc(cur().hospital || '') + '"></div>' +
      '<div class="fld"><label>القسم / الوحدة</label><input data-fd-f="dept" type="text" value="' + esc(cur().dept || '') + '"></div>' +
      '<div class="fld"><label>التاريخ</label><input data-fd-f="date" type="date" value="' + esc(cur().date || '') + '"></div>' +
      '<div class="fld"><label>القائم بالمرور</label><input data-fd-f="observer" type="text" value="' + esc(cur().observer || '') + '"></div>' +
      '<div class="fld"><label>عدد الأسرّة</label><input data-fd-f="beds" type="text" inputmode="numeric" value="' + esc(cur().beds || '') + '"></div>' +
      '<div class="fld"><label>نسبة الإشغال</label><input data-fd-f="occ" type="text" value="' + esc(cur().occ || '') + '"></div></div>';
  }
  function sumCard() {
    var s = score();
    var h = '<div class="card" style="padding:12px 13px"><div style="font-weight:800;font-size:13px;margin-bottom:6px">التقييم الإحصائي</div>';
    h += '<div style="display:grid;grid-template-columns:1fr 64px 64px 56px;gap:4px;font-size:11px;color:#5b6b74;font-weight:700"><span>القسم</span><span>الدرجة</span><span>المقام</span><span>%</span></div>';
    s.secs.forEach(function (x) {
      h += '<div style="display:grid;grid-template-columns:1fr 64px 64px 56px;gap:4px;padding:3px 0;border-top:1px solid #eef2f4;font-size:12px">' +
        '<span>' + esc(x.t.replace(/^[^:]+:\s*/, '')) + '</span><span class="num"><b>' + x.got + '</b></span><span class="num">' + x.den + '</span><span class="num">' + pctTxt(x.pct) + '</span></div>';
    });
    h += '<div style="display:grid;grid-template-columns:1fr 64px 64px 56px;gap:4px;padding:4px 0;border-top:1px solid #dfe8ec;font-size:12px">' +
      '<span><b>الإجراءات</b> (' + s.depts + ' أقسام)</span><span class="num"><b>' + n2(s.s8contrib) + '</b></span><span class="num">' + (s.depts ? secOf(8).den : 0) + '</span><span class="num">' + pctTxt(s.s8pct) + '</span></div>';
    h += '<div style="display:grid;grid-template-columns:1fr 64px 64px 56px;gap:4px;padding:6px 0;border-top:2px solid #cfdde3;font-size:13px"><span><b>الإجمالي</b></span><span class="num"><b>' + n2(s.total) + '</b></span><span class="num">' + D.total + '</span><span class="num"><b>' + pctTxt(s.pct) + '</b></span></div>';
    h += '<div class="fld" style="margin-top:8px"><label>نقاط الجزاء لأسباب خارج البنود (٪ — ٥ كحد أقصى)</label><input data-fd-f="pen" type="text" inputmode="decimal" value="' + esc(cur().pen || '') + '"></div>';
    h += '<div class="hint">النهائي بعد الجزاء: <b>' + n2(s.final) + '</b> من ' + D.total + ' = <b>' + pctTxt(s.finalPct) + '</b></div>';
    if (s.depts) h += '<div class="hint">مساهمة الإجراءات = متوسط نسب الأقسام (' + pctTxt(s.s8pct) + ') × ' + secOf(8).den + ' = ' + n2(s.s8contrib) + (s.na8 ? ' · مش قابل للتطبيق: ' + s.na8 + ' بند (' + s.naMax8 + ' درجة)' : '') + '</div>';
    if (isLegacy(cur())) h += '<div class="fd-legacy">' + esc(legacyNote(cur())) + '</div>';
    if (s.depts) h += '<div class="hint">الأقسام اللي اتعمل عليها المرور: ' + s.s8.map(function (x) { return esc(x.dept) + ' ' + pctTxt(x.pct) + ' (' + x.got + '/' + x.poss + ')'; }).join(' · ') + '</div>';
    h += '</div>';
    return h;
  }
  function itemRow(sec, it, key) {
    var r = cur(), v = key.v;
    /* مرور قديم ممكن يكون فيه «لا يمكن تطبيقه» على بند الملف مبيسمحش بيه — بيتعرض زي ما هو ومش بيتمسح */
    var legacyNa = (v === 'na' && !it.na);
    var na = v === 'na';
    var boxes = iscale(sec, it).map(function (x) {
      return '<button type="button" class="fd-box' + (v === x ? ' on' : '') + '" data-fd-set="' + key.k + '" data-fd-v="' + x + '">' + x + '</button>';
    }).join('');
    var note = r.notes[it.n] || '';
    var diff = sec && typeof sec.max === 'number' && imax(it) !== sec.max;
    return '<div class="fd-item"><div class="fd-q"><b>' + it.n + '.</b> ' + esc(it.t) + (diff ? ' <small class="fd-imax">(درجته ' + imax(it) + ')</small>' : '') +
      (it.hint ? '<div class="fd-hint">' + esc(it.hint) + '</div>' : '') + '</div>' +
      '<div class="fd-row"><div class="fd-boxes">' + boxes +
      ((it.na || legacyNa) ? '<button type="button" class="fd-box fd-na' + (na ? ' on' : '') + '" data-fd-set="' + key.k + '" data-fd-v="na">لا يمكن تطبيقه</button>' : '') + '</div>' +
      '<input class="fd-note" data-fd-note="' + it.n + '" placeholder="ملاحظات" value="' + esc(note) + '"></div></div>';
  }
  function sectionCard(sec) {
    var r = cur(), h = '';
    var s = score();
    if (sec.n < 8) {
      var sc = s.secs[sec.n - 1];
      h += '<details class="card fd-sec" data-fd-sec="' + sec.n + '"' + (openSecs[sec.n] ? ' open' : '') + '><summary><b>' + esc(sec.t) + '</b><span class="fd-sum">' + sc.got + ' / ' + sc.den + (sc.na ? ' · مش قابل ' + sc.na : '') + ' · ' + pctTxt(sc.pct) + '</span></summary>';
      h += '<div class="hint">التدرج: ' + (sec.scale || []).join(' / ') + ' · كل بند درجته ' + sec.max + (sc.na ? ' · مش قابل للتطبيق: ' + sc.na + ' بند (' + sc.naMax + ' درجة)' : '') + '</div>';
      var lastG = null;
      sec.items.forEach(function (it) {
        if (it.group && it.group !== lastG) {
          lastG = it.group;
          var g = (sec.groups || []).filter(function (x) { return x[0] === it.group; })[0] || [];
          h += '<div class="fd-grp">' + esc(it.group) + (g[3] ? ' — ' + g[3] + ' درجة' : '') + '</div>';
        }
        h += itemRow(sec, it, { k: 'a:' + it.n, v: r.ans[it.n] });
      });
      h += '</details>';
      return h;
    }
    var slots = deptsOf(r);
    var oldDepts = Object.keys(r.d8 || {}).filter(function (d) { return slots.indexOf(d) < 0; });
    h += '<details class="card fd-sec" data-fd-sec="' + sec.n + '"' + (openSecs[sec.n] ? ' open' : '') + '><summary><b>' + esc(sec.t) + '</b><span class="fd-sum">' + s.depts + ' أقسام · ' + n2(s.s8contrib) + ' / ' + sec.den + (s.s8pct != null ? ' · ' + pctTxt(s.s8pct) : '') + '</span></summary>';
    h += '<div class="hint">٤٩ بند · ٢٢٤ درجة لكل قسم. الأقسام ٦ خانات ثابتة زي شيت «الأقسام» في النموذج — مفيش إضافة ولا حذف؛ اللي بيتغير اسم الخانات الأربعة الأولى. درجة البند في التقييم = متوسط نسب الأقسام × ٨٩٦.</div>';
    h += '<div class="chips" style="margin:6px 0">' + slots.map(function (d, i) {
      return '<button type="button" class="chip-btn' + (st.dept === d ? ' on' : '') + '" data-fd-dept="' + esc(d) + '">' + esc(d) + '</button>';
    }).join('') + oldDepts.map(function (d) {
      return '<button type="button" class="chip-btn' + (st.dept === d ? ' on' : '') + '" data-fd-dept="' + esc(d) + '">' + esc(d) + ' · قديم</button>';
    }).join('') + '</div>';
    if (oldDepts.length) h += '<div class="hint">في ' + oldDepts.length + ' قسم محفوظ من مرور قديم بره الستة — لسه بيتحسب وبيتفتح للمراجعة، بس مش بيتضاف ولا بيتشال.</div>';
    var selIdx = st.dept ? slots.indexOf(st.dept) : -1;
    if (selIdx >= 0 && selIdx < 4) {
      h += '<div class="fld" style="margin-top:6px"><label>اسم القسم في الخانة ' + (selIdx + 1) + ' من ٤</label>' +
        '<input data-fd-rename="' + esc(st.dept) + '" value="' + esc(st.dept) + '" placeholder="اكتب اسم القسم"></div>';
    }
    if (!st.dept || (slots.indexOf(st.dept) < 0 && oldDepts.indexOf(st.dept) < 0)) { h += '<div class="hint">اختار قسم من الستة عشان تقيّم بنود الإجراءات.</div></details>'; return h; }
    var a = r.d8[st.dept] || {};
    (sec.blocks || []).forEach(function (b) {
      h += '<div class="fd-block">' + esc(b.t) + ' — ' + b.items.length + ' بند × ' + b.max + ' = ' + (b.items.length * b.max) + '</div>';
      b.items.forEach(function (it) {
        h += itemRow({ scale: b.max === 8 ? [0, 2, 4, 8] : [0, 1, 2, 4], max: b.max }, it, { k: 'd8:' + st.dept + ':' + it.n, v: a[it.n] });
      });
    });
    h += '</details>';
    return h;
  }
  function listCard() {
    var h = '<div class="card" style="padding:12px 13px"><div style="font-weight:800;font-size:13px;margin-bottom:8px">المرورات المحفوظة (' + data.rounds.length + ')</div>';
    data.rounds.slice().reverse().forEach(function (r) {
      h += '<div class="ip-row"><div class="ip-r1"><b>' + esc(r.hospital || 'بدون مستشفى') + '</b><small>' + esc(r.date || '') + ' · ' + esc(r.dept || '') + '</small></div>' +
        '<button class="btn" type="button" data-fd-open="' + r.id + '">فتح</button>' +
        '<button class="del-btn" type="button" data-fd-del="' + r.id + '">امسح</button></div>';
    });
    h += '</div>';
    return h;
  }
  function render() {
    var root = $('fdRoot');
    if (!root) return;
    if (err) { root.innerHTML = '<div class="card">' + esc(err) + '</div>'; return; }
    if (!D) { root.innerHTML = '<div class="card">بيتحمّل…</div>'; return; }
    var h = '';
    h += '<div class="card" style="padding:12px 13px"><div style="font-weight:800;font-size:14px">' + esc(D.title) + '</div>' +
      '<div class="hint">١٨٩ بند · ٨ أقسام · ' + D.total + ' درجة. البنود والدرجات من نسخة الإكسل الرسمية.</div>' +
      '<div class="chips" style="margin-top:8px"><button class="chip-btn' + (st.view === 'form' ? ' on' : '') + '" type="button" data-fd-view="form">المرور الحالي</button>' +
      '<button class="chip-btn' + (st.view === 'list' ? ' on' : '') + '" type="button" data-fd-view="list">المرورات</button>' +
      '<button class="chip-btn" type="button" data-fd-print="1">طباعة (أفقي)</button></div></div>';
    if (st.view === 'list') { h += listCard(); root.innerHTML = h; return; }
    h += headerCard() + sumCard();
    D.sections.forEach(function (sec) { h += sectionCard(sec); });
    h += '<button class="btn btn-primary" type="button" data-fd-save="1" style="width:100%;margin:10px 0 4px">حفظ المرور</button>';
    if (st.msg) h += '<div class="hint">' + esc(st.msg) + '</div>';
    root.innerHTML = h;
  }

  /* ===== الطباعة (أفقي، مربعات لكل بند) ===== */
  function printDoc() {
    var r = cur(), s = score();
    var h = '<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>نموذج (د) — ' + esc(r.hospital || '') + '</title><style>' +
      '@page{size:A4 landscape;margin:9mm}' +
      'body{font-family:"Segoe UI",Tahoma,Arial,sans-serif;color:#111;margin:0;font-size:8.5px;line-height:1.12}' +
      '.h{text-align:center;font-weight:800;font-size:14px;margin:0 0 2px}.s{text-align:center;font-size:10.5px;margin:0 0 6px}' +
      '.meta{display:flex;gap:10px;flex-wrap:wrap;font-size:10px;margin:0 0 6px}.meta span{white-space:nowrap}' +
      'table{width:100%;border-collapse:collapse;font-size:8px}th,td{border:1px solid #444;padding:0.5px 3px;vertical-align:top;line-height:1.1}thead{display:table-header-group}tr{page-break-inside:avoid;break-inside:avoid}' +
      'th{background:#eee;text-align:center;font-size:9px}td.n{width:20px;text-align:center;font-weight:700}td.b{width:16px;text-align:center}' +
      'tr.sec td{background:#f2f2f2;font-weight:800;font-size:10px}tr.sc td{font-weight:800;background:#fafafa;font-size:9.5px}' +
      'td.notes{width:150px}.tot{margin-top:8px;font-size:11px;font-weight:800;display:flex;justify-content:space-between}' +
      '.legacy{margin-top:5px;font-size:9px;border:1px solid #b8860b;background:#fff7e6;padding:3px 5px}' + '.tot{page-break-inside:avoid;break-inside:avoid;page-break-before:avoid}' + '.a8{font-size:7.5px}.a8 th,.a8 td{padding:0.4px 2px;line-height:1.08}' +
      '</style></head><body>';
    h += '<div class="h">' + esc(D.title) + '</div><div class="s">١٨٩ بند · ٨ أقسام · ' + D.total + ' درجة</div>';
    h += '<div class="meta"><span>المحافظة: ' + esc(r.gov || '…') + '</span><span>المستشفى: ' + esc(r.hospital || '…') + '</span><span>القسم: ' + esc(r.dept || '…') + '</span><span>التاريخ: ' + esc(r.date || '…') + '</span>' +
      '<span>القائم بالمرور: ' + esc(r.observer || '…') + '</span><span>عدد الأسرّة: ' + esc(r.beds || '…') + '</span><span>نسبة الإشغال: ' + esc(r.occ || '…') + '</span></div>';
    h += '<table><thead><tr><th>م</th><th>البند</th><th>الدرجات</th><th>لا يمكن تطبيقه</th><th>ملاحظات</th></tr></thead><tbody>';
    D.sections.forEach(function (sec) {
      if (sec.n < 8) {
        h += '<tr class="sec"><td colspan="5">' + esc(sec.t) + '</td></tr>';
        sec.items.forEach(function (it) {
          var v = r.ans[it.n];
          var cells = iscale(sec, it).map(function (x) { return '<td class="b">' + (v === x ? '■' : '□') + ' ' + x + '</td>'; });
          while (cells.length < 4) cells.push('<td class="b"></td>');
          h += '<tr><td class="n">' + it.n + '</td><td>' + esc(it.t) + '</td>' + cells.join('') + '<td class="b">' + ((it.na || v === 'na') ? (v === 'na' ? '■' : '□') : '—') + '</td><td class="notes">' + esc(r.notes[it.n] || '') + '</td></tr>';
        });
        var sc = s.secs[sec.n - 1];
        h += '<tr class="sc"><td colspan="5">مجموع القسم: ' + sc.got + ' من ' + sc.den + ' = ' + pctTxt(sc.pct) + '</td></tr>';
      }
    });
    h += '</tbody></table>';
    /* قسم الإجراءات: جدول لكل قسم مقيّم */
    h += '<div class="s" style="font-weight:800;page-break-before:always;break-before:page">ثامناً: الالتزام بتوصيات مكافحة العدوى بالأقسام (الإجراءات) — ٤٩ بند · ٢٢٤ لكل قسم</div>';
    (s.s8.length ? s.s8 : []).forEach(function (dp) {
      var a = r.d8[dp.dept] || {};
      h += '<div style="margin:6px 0 3px;font-weight:800">قسم: ' + esc(dp.dept) + ' — ' + dp.got + ' من ' + dp.poss + ' = ' + pctTxt(dp.pct) + (dp.na ? ' (مش قابل ' + dp.na + ')' : '') + '</div>';
      h += '<table class="a8"><thead><tr><th>م</th><th>البند</th><th>الدرجات</th><th>لا يمكن تطبيقه</th><th>ملاحظات</th></tr></thead><tbody>';
      (secOf(8).blocks || []).forEach(function (b) {
        h += '<tr class="sec"><td colspan="5">' + esc(b.t) + ' — ' + b.items.length + ' × ' + b.max + '</td></tr>';
        var sc8 = b.max === 8 ? [0, 2, 4, 8] : [0, 1, 2, 4];
        b.items.forEach(function (it) {
          var v = a[it.n];
          var boxes = sc8.map(function (x) { return '<td class="b">' + (v === x ? '■' : '□') + ' ' + x + '</td>'; }).join('');
          h += '<tr><td class="n">' + it.n + '</td><td>' + esc(it.t) + '</td>' + boxes + '<td class="b">' + ((it.na || v === 'na') ? (v === 'na' ? '■' : '□') : '—') + '</td><td class="notes">' + esc(r.notes[it.n] || '') + '</td></tr>';
        });
      });
      h += '</tbody></table>';
    });
    h += '<div class="tot"><span>الإجمالي: ' + n2(s.total) + ' من ' + D.total + ' = ' + pctTxt(s.pct) + '</span>' +
      '<span>الجزاء: ' + s.pen + '٪ (' + n2(s.penPts) + ')</span>' +
      '<span>النهائي: ' + n2(s.final) + ' = ' + pctTxt(s.finalPct) + '</span>' +
      '<span>القائم بالمرور: ' + esc(r.observer || '……………') + '</span></div>';
    if (isLegacy(r)) h += '<div class="legacy">' + esc(legacyNote(r)) + '</div>';
    h += '</body></html>';
    var w = window.open('', '_blank');
    if (!w) { alert('المتصفح منع فتح نافذة الطباعة — اسمح بالنوافذ المنبثقة.'); return; }
    w.document.open(); w.document.write(h); w.document.close();
    setTimeout(function () { try { w.focus(); w.print(); } catch (e) {} }, 350);
  }

  /* ===== الأحداث ===== */
  function bind() {
    var root = $('fdRoot');
    if (!root || root.__b) return;
    root.__b = 1;
    root.addEventListener('click', function (e) {
      var t = e.target.closest('[data-fd-set],[data-fd-dept],[data-fd-newdept],[data-fd-view],[data-fd-print],[data-fd-save],[data-fd-open],[data-fd-del]');
      if (!t) return;
      var r = cur();
      if (t.hasAttribute('data-fd-view')) { st.view = t.getAttribute('data-fd-view'); render(); return; }
      if (t.hasAttribute('data-fd-print')) { printDoc(); return; }
      if (t.hasAttribute('data-fd-save')) { keep(); st.msg = 'اتحفظ في ' + new Date().toLocaleTimeString('ar-EG'); render(); return; }
      if (t.hasAttribute('data-fd-open')) { st.id = t.getAttribute('data-fd-open'); st.view = 'form'; st.dept = ''; render(); return; }
      if (t.hasAttribute('data-fd-del')) {
        var id = t.getAttribute('data-fd-del');
        data.rounds = data.rounds.filter(function (x) { return x.id !== id; });
        if (st.id === id) st.id = null;
        save(); open(); return;
      }
      if (t.hasAttribute('data-fd-dept')) { st.dept = t.getAttribute('data-fd-dept'); render(); return; }
      if (t.hasAttribute('data-fd-set')) {
        var k = t.getAttribute('data-fd-set'), v = t.getAttribute('data-fd-v');
        var val = v === 'na' ? 'na' : Number(v);
        if (k.indexOf('a:') === 0) { var nn = Number(k.slice(2)); if (r.ans[nn] === val) delete r.ans[nn]; else r.ans[nn] = val; }
        else { var p = k.split(':'); var dp = p[1], it = Number(p[2]); r.d8[dp] = r.d8[dp] || {}; if (r.d8[dp][it] === val) delete r.d8[dp][it]; else r.d8[dp][it] = val; }
        save(); render(); return;
      }
    });
    root.addEventListener('toggle', function (e) {
      var d = e.target;
      if (d && d.hasAttribute && d.hasAttribute('data-fd-sec')) openSecs[d.getAttribute('data-fd-sec')] = !!d.open;
    }, true);
    root.addEventListener('change', function (e) {
      var r = cur();
      if (!e.target || !e.target.hasAttribute || !e.target.hasAttribute('data-fd-rename')) return;
      /* إعادة تسمية خانة من الأربعة: الإجابات بتتنقل مع الاسم، ومفيش إضافة ولا حذف */
      var from = e.target.getAttribute('data-fd-rename'), to = String(e.target.value || '').trim();
      var slots2 = deptsOf(r), ix = slots2.indexOf(from);
      if (ix < 0 || ix > 3) return;
      if (!to || to === from || slots2.indexOf(to) >= 0) { render(); return; }
      if (r.d8[from]) { r.d8[to] = r.d8[from]; delete r.d8[from]; }
      slots2[ix] = to;
      if (st.dept === from) st.dept = to;
      save(); render();
    });
    root.addEventListener('input', function (e) {
      var r = cur();
      if (e.target.hasAttribute('data-fd-f')) { r[e.target.getAttribute('data-fd-f')] = e.target.value; save(); if (e.target.getAttribute('data-fd-f') === 'pen') render(); return; }
      if (e.target.hasAttribute('data-fd-note')) { r.notes[e.target.getAttribute('data-fd-note')] = e.target.value; save(); return; }
    });
  }

  function css() {
    if (document.getElementById('fd-style')) return;
    var st2 = document.createElement('style');
    st2.id = 'fd-style';
    st2.textContent = [
      '.fd-sec{margin-bottom:8px}',
      '.fd-sec>summary{display:flex;justify-content:space-between;gap:8px;cursor:pointer;padding:2px 0;font-size:13px}',
      '.fd-sum{color:#0e7c72;font-weight:800;font-size:11.5px;white-space:nowrap}',
      '.fd-item{padding:8px 0;border-top:1px solid #eef2f4}',
      '.fd-q{font-size:12.5px;line-height:1.5;margin-bottom:6px}',
      '.fd-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}',
      '.fd-boxes{display:flex;gap:6px;flex-wrap:wrap}',
      '.fd-box{min-width:46px;min-height:44px;border:1px solid #cfdde3;background:#f8fbfc;border-radius:10px;font-family:inherit;font-size:13px;font-weight:800;color:#22404a}',
      '.fd-box.on{background:#0e7c72;border-color:#0e7c72;color:#fff}',
      '.fd-na{font-size:11px;padding:0 10px}',
      '.fd-na.on{background:#a8620a;border-color:#a8620a}',
      '.fd-note{flex:1;min-width:110px;min-height:40px;border:1px solid #dfe8ec;border-radius:10px;padding:0 10px;font-family:inherit;font-size:12px}',
      '.fd-block{background:#eef3f4;color:#2c4a52;font-weight:800;font-size:11.5px;padding:5px 8px;border-radius:8px;margin:10px 0 2px}',
      '.fd-hint{font-size:11px;color:#5b6b74;margin-top:3px}',
      '.fd-imax{color:#a8620a;font-weight:800;font-size:10.5px}',
      '.fd-grp{background:#eef3f4;color:#2c4a52;font-weight:800;font-size:11.5px;padding:5px 8px;border-radius:8px;margin:12px 0 2px}',
      '.fd-legacy{margin-top:8px;font-size:11px;line-height:1.7;color:#8a5a00;background:#fff7e6;border:1px solid #f0dcae;border-radius:9px;padding:8px 9px}'
    ].join('');
    document.head.appendChild(st2);
  }
  function api_open() { css(); bind(); open(); }
  return { open: api_open, _score: score, _data: function () { return data; } };
})();
