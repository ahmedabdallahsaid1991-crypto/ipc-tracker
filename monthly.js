/* IPC tracker — «الشهري»: نموذج د (1426) ونموذج هـ (1597).
   كل بند بدرجته المطبوعة، ودرجة القسم = (المجموع ÷ (أعلى درجة × البنود المطبقة)) × الدرجة القصوى المطبوعة.
   NA بره المقام. بند الإجراءات بيتحسب لكل قسم لوحده. المجموع كله من البنود، مش من أي إجمالي مطبوع. */
window.IPCMonthly = (function () {
  'use strict';

  var D = null, loadErr = '';
  var data = { visits: [] };
  var state = { kind: 'monthly_d', visit: null, dept: 0, noteOpen: {}, report: false };
  var ACTIONS_D = { max: 896, perDept: 224, depts: ['قسم الاستقبال/الطوارئ', 'قسم العمليات الجراحية', 'قسم 3', 'قسم 4', 'قسم 5', 'قسم 6'] };
  var ACTIONS_H = { max: 816, perDept: 204, depts: ['قسم الاستقبال/الطوارئ', 'قسم العمليات الجراحية', 'قسم 3', 'قسم 4', 'قسم 5', 'قسم 6'] };
  /* مرور الوحدة: 41 بندًا × 2 درجة = 82 للقسم، و4 أقسام مقيمة = 328. أسماء الأقسام مؤقتة. */
  var ACTIONS_U = { max: 328, perDept: 82, depts: ['القسم الأول', 'القسم الثاني', 'القسم الثالث', 'القسم الرابع'] };

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function uid() { return 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  /* بند السرنجات اتعدل لصيغة موجبة في 13/12/2026.
     المرورات القديمة ماتتعدلش صامتًا: بنعرض ملاحظة حتى يراجع ويحفظ من جديد. */
  function flipNote(v, it, a) {
    if (!v || v.formRev) return '';
    if (String(it.t || '').indexOf('\u0635\u0646\u062f\u0648\u0642 \u0627\u0644\u0623\u0645\u0627\u0646') < 0) return '';
    if (a === undefined || a === null || a === '') return '';
    return '<div class="rn-flip">\u0627\u0644\u0628\u0646\u062f \u062f\u0647 \u0627\u062a\u0639\u062f\u0644 \u0641\u064a 13/12/2026 \u0644\u0635\u064a\u063a\u0629 \u0645\u0648\u062c\u0628\u0629\u060c \u0648\u0627\u0644\u0625\u062c\u0627\u0628\u0629 \u0627\u0644\u0645\u062d\u0641\u0648\u0638\u0629 \u062f\u064a \u0643\u0627\u0646\u062a \u0639\u0644\u0649 \u0627\u0644\u0635\u064a\u063a\u0629 \u0627\u0644\u0642ديمة (\u063a\u064a\u0631 \u0645\u063aطاة). \u0631\u0627\u062c\u0639ه\u0627 \u0648\u0627ح\u0641ظ \u0645ن \u062cديد.</div>';
  }
  function today() { return new Date().toISOString().slice(0, 10); }
  function dmy(iso) { var p = String(iso || '').split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : ''; }
  function toISO(txt) {
    var t = String(txt || '').trim();
    var m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(t);
    if (m) return m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
    if (/^\d{4}-\d{2}-\d{2}$/.test(t)) return t;
    return '';
  }
  function num(v) { var x = Number(v); return isFinite(x) ? x : 0; }

  function injectCSS() {
    if (document.getElementById('mnCss')) return;
    var st = document.createElement('style');
    st.id = 'mnCss';
    st.textContent = [
      '.mn-tbl-wrap{position:relative}',
      '.mn-scroll{max-width:100%;overflow-x:auto;overflow-y:hidden;-webkit-overflow-scrolling:touch;border-radius:10px}',
      '.mn-tbl{border-collapse:collapse;font-size:11px;table-layout:fixed;min-width:100%}',
      '.mn-tbl th,.mn-tbl td{border:1px solid #e2e6e9;padding:6px 8px;white-space:nowrap;text-align:center}',
      '.mn-tbl thead th{background:#eef3f6;font-weight:800;color:var(--teal-d);font-size:10.5px}',
      '.mn-tbl .mn-th0{position:sticky;inset-inline-start:0;background:#f7fafb;text-align:start;z-index:2;font-weight:800;white-space:normal;line-height:1.4;width:108px;min-width:108px}',
      '.mn-tbl .mn-td0{background:#eef4f6;font-weight:800}',
      '.mn-scroll-hint{display:none;font-size:11.5px;color:var(--teal-d);font-weight:700;padding:2px 2px 7px;text-align:start}',
      '.mn-tbl-wrap.scrolls .mn-scroll-hint{display:block}',
      '.mn-tbl-wrap.scrolls::after{content:"";position:absolute;top:0;bottom:26px;inset-inline-end:0;width:16px;pointer-events:none;background:linear-gradient(to right,rgba(255,255,255,0),rgba(22,50,60,.18));border-radius:10px}'
    ].join('');
    document.head.appendChild(st);
  }

  function load() {
    var d = null;
    try { d = IPCStore.getBlob ? IPCStore.getBlob('monthly') : null; } catch (e) { d = null; }
    data = d && d.visits ? d : { visits: [] };
    if (!Array.isArray(data.visits)) data.visits = [];
  }
  function save() { try { if (IPCStore.setBlob) IPCStore.setBlob('monthly', data); } catch (e) {} }
  function loadDef() {
    return fetch('./monthly.json?t=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); })
      .then(function (j) { D = j; loadErr = ''; })
      .catch(function (e) { loadErr = 'ملف النموذج مش محمّل: ' + e.message; });
  }

  function form(kind) { return D ? D[kind] : null; }
  function actionsCfg(kind) { return kind === 'monthly_h' ? ACTIONS_H : (kind === 'monthly_units' ? ACTIONS_U : ACTIONS_D); }
  function isActions(sec) { return sec.max == null; }

  /* قاعدة NA (قرار أحمد + طريقة الحساب المطبوعة في النموذج):
     - جوه القسم: النسبة = الدرجة المكتسبة ÷ (مجموع درجات البنود − درجات بنود NA).
     - والدرجة والمقام بيتحولوا لمقياس الدرجة المطبوعة للقسم، فالقسم الكامل = 100% دايمًا،
       والبند اللي عليه NA بيتخصم بدرجته من درجة القسم ومن الإجمالي.
     - البنود اللي لسه ما اتقيّمتش بتتشال بنسبة نصيبها (عشان الاستمارة اللي لسه بتتكتب ما تتظلمش). */
  function secScore(sec, v, si) {
    var top = sec.scale ? sec.scale[0] : 4, sum = 0, appl = 0, na = 0, naTops = 0, topSum = 0, applTops = 0;
    sec.items.forEach(function (it, ii) {
      var a = (v.answers || {})[si + ':' + ii];
      topSum += top;
      if (a === 'na') { na++; naTops += top; return; }
      if (a == null || a === '') return;
      sum += num(a); appl++; applTops += top;
    });
    var scale = topSum > 0 ? (sec.max || 0) / topSum : 0;   // من مقياس البنود لمقياس الدرجة المطبوعة
    var live = topSum - naTops;
    var share = live > 0 ? applTops / live : 0;
    var earned = Math.round(sum * scale * 10) / 10;
    var denom = Math.round(((sec.max || 0) - naTops * scale) * share * 10) / 10;
    var pct = denom > 0 ? sum / (live * share) : null;      // = المكتسب ÷ (المجموع − NA)
    return { sum: sum, appl: appl, na: na, naMax: Math.round(naTops * scale * 10) / 10, top: top, pct: pct, pts: pct == null ? null : earned, max: denom > 0 ? denom : 0 };
  }

  function actionsScore(kind, sec, v, si) {
    var cfg = actionsCfg(kind), top = (sec.scale && sec.scale[0]) || 4;
    var per = cfg.depts.map(function (d, di) {
      var sum = 0, appl = 0, na = 0;
      sec.items.forEach(function (it, ii) {
        var a = (v.answers || {})[si + ':' + ii + '@' + di];
        if (a === 'na') { na++; return; }
        if (a == null || a === '') return;
        sum += num(a); appl++;
      });
      return { dept: d, sum: sum, appl: appl, na: na, pct: (top * appl) ? sum / (top * appl) : null };
    });
    var assessed = per.filter(function (x) { return x.appl > 0; });
    var n = sec.items.length, topSum = n * top;
    var scale = topSum > 0 ? cfg.perDept / topSum : 0;
    var num2 = 0, den = 0, naMax = 0, naN = 0;
    per.forEach(function (x) {
      var naTops = top * x.na;
      var live = topSum - naTops;
      var share = live > 0 ? (top * x.appl) / live : 0;
      x.pts = Math.round(x.sum * scale * 10) / 10;
      x.max = Math.round(((cfg.perDept - naTops * scale) * share) * 10) / 10;
      x.pct = x.max > 0 ? x.sum / (live * share) : null;
      naN += x.na; naMax += Math.round(naTops * scale * 10) / 10;
      num2 += x.pts; den += x.max;
    });
    var pct = den > 0 ? num2 / den : null;
    return { per: per, pct: pct, pts: pct == null ? null : Math.round(num2 * 10) / 10, max: den > 0 ? Math.round(den * 10) / 10 : 0, na: naN, naMax: naMax, assessed: assessed.length };
  }

  /* المرور الشهري على السيرفر: المنشأة والنموذج والتاريخ ودرجات الأقسام والنسبة.
     مفيش أي بيانات مريض. */
  function pushPayload(v) {
    if (!window.IPCCloud || !window.IPCCloud.pushRound) return Promise.reject(new Error('no-cloud'));
    var t = total(v);
    var sections = (t.secs || []).map(function (x) {
      return {
        name: String(x.t || ''), score: (typeof x.pts === 'number' ? x.pts : 0),
        possible: (typeof x.max === 'number' ? x.max : 0),
        pct: (typeof x.pct === 'number' ? Math.round(x.pct * 1000) / 10 : null)
      };
    });
    return window.IPCCloud.pushRound({
      id: v.id, kind: v.kind, date: v.date, sections: sections,
      yes: 0, no: 0, na: 0,
      pct: (typeof t.pct === 'number' ? t.pct : null),
      recordedBy: v.person || ''
    });
  }

  function total(v) {
    var f = form(v.kind);
    if (!f) return { pts: 0, max: 0, pct: null, secs: [] };
    var cfg = actionsCfg(v.kind), pts = 0, max = 0, secs = [];
    f.sections.forEach(function (sec, si) {
      var r;
      if (isActions(sec)) { r = actionsScore(v.kind, sec, v, si); secs.push({ t: sec.t, pts: r.pts, max: r.max, pct: r.pct, acts: r, na: r.na, naMax: r.naMax, printed: cfg.max }); }
      else { r = secScore(sec, v, si); secs.push({ t: sec.t, pts: r.pts, max: r.max, pct: r.pct, raw: r, na: r.na, naMax: r.naMax, printed: sec.max }); }
      pts += (r.pts || 0);
      max += (r.max || 0);
    });
    var pct = max ? Math.round(pts * 1000 / max) / 10 : null;
    var penalty = v.penalty ? Math.round(pts * 0.05 * 10) / 10 : 0;
    var finalPts = Math.round((pts - penalty) * 10) / 10;
    return { pts: Math.round(pts * 10) / 10, max: max, pct: pct, penalty: penalty, finalPts: finalPts, finalPct: max ? Math.round(finalPts * 1000 / max) / 10 : null, secs: secs };
  }

  /* ===== تصدير Excel بنفس ترتيب الورق ===== */
  function xlSpec(v) {
    var f = form(v.kind); if (!f) return null;
    var t = total(v);
    var rows = [], merges = [], cols = [{ w: 6 }, { w: 52 }, { w: 9 }, { w: 11 }, { w: 10 }, { w: 15 }];
    var title = v.kind === 'monthly_units' ? 'مرور الوحدة الصحية — الشهري' : (v.kind === 'monthly_h' ? 'المرور الشهري — نموذج هـ' : 'المرور الشهري — نموذج د');
    rows.push([{ v: title + (v.hospital ? ' — ' + v.hospital : ''), b: true }, {}, {}, {}, {}, {}]);
    merges.push('A1:F1');
    var meta = [];
    if (v.gov) meta.push('المحافظة: ' + v.gov);
    if (v.person) meta.push('القائم بالمرور: ' + v.person);
    if (v.date) meta.push('التاريخ: ' + dmy(v.date));
    if (v.beds) meta.push('عدد الأسرّة: ' + v.beds);
    if (v.occupancy) meta.push('نسبة الإشغال: ' + v.occupancy);
    rows.push([{ v: meta.join('  ·  '), c: true }, {}, {}, {}, {}, {}]);
    merges.push('A2:F2');
    rows.push([{ v: 'م', b: true }, { v: 'البند', b: true }, { v: 'الدرجة', b: true }, { v: 'الدرجة القصوى بعد خصم NA', b: true }, { v: 'النسبة', b: true }, { v: 'NA (بند / درجة)', b: true }]);
    var n = 0;
    f.sections.forEach(function (sec, si) {
      var sc = t.secs[si] || {};
      var secPts = (sc.pts == null ? '—' : sc.pts);
      var secMax = sc.max == null ? '' : sc.max;
      var secPct = (sc.pct == null) ? (sc.na ? 'لا ينطبق' : '—') : Math.round(sc.pct * 1000) / 10 + '%';
      var naTxt = sc.na ? (sc.na + ' بند · ' + sc.naMax + ' درجة') : '';
      rows.push([{ v: '', b: true }, { v: sec.t, b: true }, { v: secPts, b: true }, { v: secMax, b: true }, { v: secPct, b: true }, { v: naTxt, b: true }]);
      if (isActions(sec)) {
        rows.push([{ v: '' }, { v: 'بند الإجراءات — ' + (sc.acts ? sc.acts.assessed : 0) + ' إدارة متقيّمة', c: true }, { v: sc.acts && sc.acts.pct != null ? Math.round(sc.acts.pct * 1000) / 10 + '%' : '—' }, { v: secMax }, { v: '' }, { v: naTxt }]);
        return;
      }
      sec.items.forEach(function (it, ii) {
        var a = (v.answers || {})[si + ':' + ii];
        var val = a === 'na' ? 'NA' : (a == null || a === '' ? '' : num(a));
        var top = sec.scale ? sec.scale[0] : 4;
        n++;
        rows.push([{ v: n }, { v: it.t }, { v: val }, { v: top }, { v: (val === '' || val === 'NA') ? '' : Math.round(val * 1000 / top) / 10 + '%' }, { v: '' }]);
      });
    });
    rows.push([{ v: '', b: true }, { v: 'الإجمالي (محسوب)', b: true }, { v: t.pts, b: true }, { v: t.max, b: true }, { v: t.pct == null ? '—' : t.pct + '%', b: true }, { v: '' }]);
    if (v.penalty) {
      rows.push([{ v: '' }, { v: 'الجزاء 5% — ' + (v.reason || ''), c: true }, { v: t.penalty }, { v: '' }, { v: '' }, { v: '' }]);
      rows.push([{ v: '', b: true }, { v: 'النهائي بعد الجزاء', b: true }, { v: t.finalPts, b: true }, { v: t.max, b: true }, { v: t.finalPct == null ? '—' : t.finalPct + '%', b: true }, { v: '' }]);
    }
    var name = (v.kind === 'monthly_units' ? 'مرور-الوحدة' : (v.kind === 'monthly_h' ? 'نموذج-هـ' : 'نموذج-د'));
    var sheets = [{ name: name, cols: cols, rows: rows, merges: merges }];
    if (v.kind === 'monthly_d') sheets.push(ministrySheet(v, t));
    return { sheets: sheets, file: 'IPC-' + name + '-' + (v.date || '') + '.xlsx' };
  }

  /* شيت وزارة الصحة: نفس جدول شاشة التقرير (8 أعمدة + الإجمالي) */
  function ministrySheet(v, t) {
    var secs = t.secs || [], d = String(v.date || '').split('-');
    var mn = ['يناير', 'فبراير', 'مارس', 'ابريل', 'مايو', 'يونيو', 'يوليو', 'اغسطس', 'سبتمبر', 'اكتوبر', 'نوفمبر', 'ديسمبر'];
    var monthTxt = d.length === 3 ? (mn[Number(d[1]) - 1] + ' ' + d[0]) : '';
    var cols = [{ w: 26 }];
    for (var i = 0; i < 8; i++) cols.push({ w: 13 });
    cols.push({ w: 12 }, { w: 34 });
    var rows = [], merges = [];
    rows.push([{ v: 'تقرير تقييم إجراءات مكافحة العدوى بمستشفيات محافظة ' + (v.gov || '') + ' عن شهر ' + monthTxt, b: true }]);
    merges.push('A1:K1');
    rows.push([{ v: 'المستشفى: ' + (v.hospital || '—') + '  ·  التاريخ: ' + dmy(v.date) + '  ·  القائم بالمرور: ' + (v.person || '—'), c: true }]);
    merges.push('A2:K2');
    var head = [{ v: 'البند', b: true }];
    DOMAINS.forEach(function (x) { head.push({ v: x, b: true }); });
    head.push({ v: 'الإجمالي', b: true }, { v: 'ملاحظات', b: true });
    rows.push(head);
    function line(label, fn) {
      var r = [{ v: label, b: true }], tp = 0, tm = 0;
      for (var i = 0; i < 8; i++) {
        var s2 = secs[i];
        r.push({ v: s2 ? fn(s2) : '—' });
        if (s2) { tp += (s2.pts || 0); tm += (s2.max || 0); }
      }
      var totTxt = (label === 'نسبة التقييم') ? (tm ? (Math.round(tp * 1000 / tm) / 10 + '%') : '—') : fn({ pts: tp, max: tm, raw: { pct: tm ? tp / tm : null } });
      r.push({ v: totTxt, b: true }, { v: '' });
      rows.push(r);
    }
    line('تقييم القائم بالمرور', function (s2) { return s2.pts == null ? '—' : Math.round(s2.pts * 10) / 10; });
    line('درجة التقييم', function (s2) { return (s2.max || s2.na) ? (s2.max || 'لا ينطبق') : '—'; });
    line('نسبة التقييم', function (s2) {
      if (s2.pct == null) return s2.na ? 'لا ينطبق' : '—';
      return Math.round(s2.pct * 1000) / 10 + '%';
    });
    rows.push([{ v: '' }]);
    rows.push([{ v: 'أهم الملاحظات', b: true }]);
    var n = v.reportNotes || {};
    NOTE_ROWS.forEach(function (k) { rows.push([{ v: k }, { v: n[k] || '' }]); });
    rows.push([{ v: 'قائم بالمرور: ' + (v.person || '—'), c: true }, { v: 'مدير إدارة مكافحة العدوي: ................', c: true }]);
    return { name: 'تقرير-الوزارة', cols: cols, rows: rows, merges: merges };
  }

  function exportXlsx(v, returnBlob) {
    if (!v) return null;
    if (!window.IPCXlsxW) { toast('مكتبة Excel مش محمّلة'); return null; }
    var spec = xlSpec(v);
    if (!spec) return null;
    var blob = IPCXlsxW.build({ sheets: spec.sheets });
    if (returnBlob) return blob;
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = spec.file;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
    return blob;
  }

  function newVisit(kind) {
    return { id: uid(), kind: kind, date: today(), gov: '', hospital: '', person: '', beds: '', occupancy: '', answers: {}, notes: {}, penalty: false, reason: '', createdAt: Date.now(), formRev: 2 };
  }

  function listView() {
    var html = '<div class="card rn-block"><div class="rn-bh">المرور الشهري</div>' +
      '<div class="rn-two"><button class="btn btn-primary" type="button" data-mn-new="monthly_d">نموذج د (1426)</button>' +
      '<button class="btn" type="button" data-mn-new="monthly_h">نموذج هـ (1597)</button></div>';
    if (D) {
      ['monthly_d', 'monthly_h'].forEach(function (k) {
        var f = form(k), n = 0;
        if (!f) return;
        (f.sections || []).forEach(function (s) { n += s.items.length; });
        var lab = k === 'monthly_d' ? 'د' : (k === 'monthly_h' ? 'هـ' : 'الوحدات');
        html += '<div class="rn-tr"><span>' + lab + '</span><span>' + n + ' بندًا · ' + f.sections.length + ' قسم</span></div>';
      });
    }
    html += '</div>';
    /* مرورات «الوحدة الصحية» اتلغت من التاب — بنخفيها من القايمة من غير ما نمسح أي بيانات من الجهاز */
    var vs = (data.visits || []).filter(function (v) { return v.kind !== 'monthly_units'; });
    html += '<div class="card rn-block"><div class="rn-bh">المرورات الشهرية المحفوظة (' + vs.length + ')</div>';
    if (!vs.length) html += '<div class="hint">مفيش مرور شهري محفوظ لسه.</div>';
    vs.slice().reverse().forEach(function (v) {
      var t = total(v);
      html += '<div class="rn-row"><div class="rn-r1"><b>' + esc(v.hospital || 'بدون اسم') + '</b><small>' + esc(dmy(v.date)) + ' · ' + (v.kind === 'monthly_h' ? 'هـ' : (v.kind === 'monthly_units' ? 'الوحدات' : 'د')) + '</small></div>' +
        '<span class="rn-pct">' + (t.finalPct == null ? '—' : t.finalPct + '٪') + '</span>' +
        '<button class="rn-x" type="button" data-mn-open="' + v.id + '">فتح</button>' + (v.kind === 'monthly_d' ? '<button class="rn-x" type="button" data-mn-report="' + v.id + '">تقرير</button>' : '') +
        '<button class="del-btn" type="button" data-mn-del="' + v.id + '">امسح</button></div>';
    });
    html += '</div>';
    return html;
  }

  function visitView() {
    var v = state.visit, f = form(v.kind);
    if (!f) return '<div class="card rn-block">' + (loadErr || 'بيتحمّل…') + '</div>';
    var t = total(v), cfg = actionsCfg(v.kind);
    var html = '<button class="back" type="button" data-mn-back="1" style="padding:6px 0">→ رجوع</button>';
    html += '<div class="card rn-block"><div class="rn-bh">الغلاف</div>' +
      '<div class="rn-two"><div class="fld"><label>المحافظة</label><input id="mn-gov" class="rn-in" value="' + esc(v.gov) + '" autocomplete="off"></div>' +
      '<div class="fld"><label>المستشفى</label><input id="mn-hosp" class="rn-in" value="' + esc(v.hospital) + '" autocomplete="off"></div></div>' +
      '<div class="rn-two"><div class="fld"><label>التاريخ</label><input id="mn-date" class="rn-in" inputmode="numeric" placeholder="يوم/شهر/سنة" value="' + esc(dmy(v.date)) + '"></div>' +
      '<div class="fld"><label>القائم بالمرور</label><input id="mn-person" class="rn-in" value="' + esc(v.person) + '" autocomplete="off"></div></div>' +
      '<div class="rn-two"><div class="fld"><label>عدد الأسرّة</label><input id="mn-beds" class="rn-in" inputmode="numeric" value="' + esc(v.beds) + '"></div>' +
      '<div class="fld"><label>نسبة الإشغال</label><input id="mn-occ" class="rn-in" inputmode="numeric" value="' + esc(v.occupancy) + '"></div></div></div>';

    html += '<div class="card rn-block rn-sum"><div><b id="mn-total">' + t.pts + ' / ' + t.max + '</b><small>الإجمالي (محسوب)</small></div>' +
      '<div><b id="mn-pct">' + (t.pct == null ? '—' : t.pct + '٪') + '</b><small>النسبة</small></div>' +
      '<div><b id="mn-final">' + (t.finalPct == null ? '—' : t.finalPct + '٪') + '</b><small>النهائي بعد الجزاء</small></div></div>';

    html += '<div class="card rn-block"><label class="rn-chk"><input type="checkbox" id="mn-pen"' + (v.penalty ? ' checked' : '') + '><span>نقاط الجزاء لأسباب خارج بنود التقييم (5%)</span></label>' +
      '<input id="mn-reason" class="rn-in" style="margin-top:7px" placeholder="السبب" value="' + esc(v.reason) + '" autocomplete="off">' +
      '<div class="rn-hint">الجزاء = 5% من الإجمالي المحسوب، والسبب لازم يتكتب.</div></div>';

    f.sections.forEach(function (sec, si) {
      if (isActions(sec)) {
        var ar = actionsScore(v.kind, sec, v, si);
        html += '<div class="card rn-block"><div class="rn-sec">' + esc(sec.t) + ' <i>محسوب ' + (ar.pts == null ? (ar.na ? 'لا ينطبق' : '—') : (ar.pts + ' / ' + ar.max)) + (ar.na ? ' · NA: ' + ar.na + ' خلية' : '') + '</i></div>' +
          '<div class="rn-hint" style="margin-bottom:6px">كل بند لكل قسم لوحده: ' + cfg.perDept + ' درجة للقسم، والمجموع ' + cfg.max + '. NA بتتشال من المقام.</div>' +
          '<div class="chips" style="margin-bottom:8px">' + cfg.depts.map(function (d, di) {
            var x = ar.per[di];
            return '<button class="chip-btn' + (state.dept === di ? ' on' : '') + '" type="button" data-mn-dept="' + di + '">' + esc(d) + (x.appl ? ' · ' + Math.round(x.pct * 100) + '٪' : '') + '</button>';
          }).join('') + '</div>';
        var di2 = state.dept;
        sec.items.forEach(function (it, ii) {
          var k = si + ':' + ii + '@' + di2, a = (v.answers || {})[k];
          html += '<div class="rn-item"><div class="rn-q"><span class="rn-n">' + it.n + '.</span>' + esc(it.t) + '</div>' + flipNote(v, it, a) +
            '<div class="rn-yn">' + (sec.scale || [4, 2, 0]).map(function (val) {
              return '<button class="rn-b' + (String(a) === String(val) ? ' on y' : '') + '" type="button" data-mn-a="' + val + '" data-mn-k="' + k + '">' + val + '</button>';
            }).join('') + '<button class="rn-b' + (a === 'na' ? ' on na' : '') + '" type="button" data-mn-a="na" data-mn-k="' + k + '">NA</button></div></div>';
        });
        html += '</div>';
        return;
      }
      var r = secScore(sec, v, si);
      var secLbl = r.pts == null ? (r.na ? 'لا ينطبق (كل البنود NA)' : 'لسه ما اتقيّمش') : (r.pts + ' / ' + r.max);
      html += '<div class="card rn-block"><div class="rn-sec">' + esc(sec.t) + ' <i>محسوب ' + secLbl + (r.na ? ' · NA: ' + r.na + ' بند (' + r.naMax + ' درجة اتخصمت)' : '') + '</i></div>' +
        (sec.meta ? '<div class="rn-hint" style="margin-bottom:6px">' + esc(sec.meta) + '</div>' : '');
      sec.items.forEach(function (it, ii) {
        var k = si + ':' + ii, a = (v.answers || {})[k];
        html += '<div class="rn-item"><div class="rn-q"><span class="rn-n">' + it.n + '.</span>' + esc(it.t) + '</div>' + flipNote(v, it, a) +
          '<div class="rn-yn">' + (sec.scale || [4, 2, 1, 0]).map(function (val) {
            return '<button class="rn-b' + (String(a) === String(val) ? ' on y' : '') + '" type="button" data-mn-a="' + val + '" data-mn-k="' + k + '">' + val + '</button>';
          }).join('') + '<button class="rn-b' + (a === 'na' ? ' on na' : '') + '" type="button" data-mn-a="na" data-mn-k="' + k + '">NA</button></div></div>';
      });
      html += '</div>';
    });

    html += '<div class="rn-two"><button class="btn btn-primary" type="button" data-mn-save="1">حفظ</button>' +
      '<button class="btn" type="button" data-mn-back="1">رجوع</button></div>' +
      '<button class="btn" type="button" data-mn-xl="1" style="width:100%;margin-bottom:14px">تصدير Excel</button>';
    return html;
  }

  var DOMAINS = ['الإداريات', 'الخدمات المركزية', 'المستلزمات', 'العزل', 'الترصد', 'المطبخ', 'النظافة', 'الإجراءات'];
  var NOTE_ROWS = ['الإداريات', 'الترصد', 'المستلزمات والأجهزة', 'توافق البنية الأساسية مع اشتراطات مكافحة العدوى', 'التزام الفريق الطبي بتنفيذ إجراءات مكافحة العدوى'];

  /* تقرير المرور الشهري بالشكل الوزاري — صفحة واحدة */
  function reportView() {
    var v = state.visit;
    if (!v) return '<div class="card rn-block">اختار مرور شهري الأول.</div>';
    var t = total(v), d = String(v.date || '').split('-');
    var mn = ['يناير', 'فبراير', 'مارس', 'ابريل', 'مايو', 'يونيو', 'يوليو', 'اغسطس', 'سبتمبر', 'اكتوبر', 'نوفمبر', 'ديسمبر'];
    var monthTxt = d.length === 3 ? (mn[Number(d[1]) - 1] + ' ' + d[0]) : '';
    var secs = t.secs || [];
    var html = '<button class="back" type="button" data-mn-repback="1" style="padding:6px 0">→ رجوع</button>';
    html += '<div class="card rn-block" style="padding:13px 14px">' +
      '<div class="rn-bh" style="font-size:13px">تقرير تقييم إجراءات مكافحة العدوى بمستشفيات محافظة ' + esc(v.gov || '.....') + ' عن شهر ' + esc(monthTxt || '.....') + '</div>' +
      '<div class="rn-hint">المحافظة: ' + esc(v.gov || '—') + ' · المستشفى: ' + esc(v.hospital || '—') + ' · التاريخ: ' + esc(dmy(v.date)) + ' · القائم بالمرور: ' + esc(v.person || '—') + '</div></div>';

    var row = function (label, fn, cls) {
      var h = '<tr' + (cls ? ' class="' + cls + '"' : '') + '><th class="mn-th0">' + label + '</th>';
      var totPts = 0, totMax = 0;
      for (var i = 0; i < 8; i++) {
        var s2 = secs[i];
        h += '<td>' + (s2 ? fn(s2) : '—') + '</td>';
        if (s2) { totPts += (s2.pts || 0); totMax += (s2.max || 0); }
      }
      h += '<td class="mn-td0">' + fn({ pts: totPts, max: totMax, pct: totMax ? totPts / totMax : null, na: 0, raw: { pct: totMax ? totPts / totMax : null } }) + '</td><td></td></tr>';
      return h;
    };
    var colg = '<colgroup><col style="width:106px">' + DOMAINS.map(function () { return '<col style="width:62px">'; }).join('') + '<col style="width:62px"><col style="width:78px"></colgroup>';
    var tbl = '<div class="mn-tbl-wrap"><div class="mn-scroll"><table class="mn-tbl">' + colg + '<thead><tr><th class="mn-th0">البند</th>' +
      DOMAINS.map(function (x) { return '<th>' + x + '</th>'; }).join('') + '<th>الإجمالي</th><th>ملاحظات</th></tr></thead><tbody>';
    tbl += row('تقييم القائم بالمرور', function (s3) { return s3.pts == null ? '—' : Math.round(s3.pts * 10) / 10; });
    tbl += row('درجة التقييم', function (s3) { return (s3.max || s3.na) ? (s3.max || 'لا ينطبق') : '—'; });
    tbl += row('نسبة التقييم', function (s3) {
      if (s3.pct == null) return s3.na ? 'لا ينطبق' : '—';
      return Math.round(s3.pct * 1000) / 10 + '٪';
    });
    tbl += '</tbody></table></div><div class="mn-scroll-hint">← اسحب الجدول أفقيًا تشوف باقي الأعمدة</div></div>';
    tbl += '<div class="rn-hint">الدرجات القصوى المطبوعة: 86 · 120 · 32 · 40 · 128 · 40 · 84 · 896 = 1426. بند NA بيتخصم بدرجته من المقام، والنسبة = الدرجة ÷ (القصوى − درجات NA).</div>';
    html += '<div class="card rn-block" style="padding:10px">' + tbl + '</div>';

    var n = v.reportNotes || {};
    html += '<div class="rn-two" style="margin-bottom:10px"><button class="btn btn-primary" type="button" data-mn-print="1">طباعة / PDF</button><button class="btn" type="button" data-mn-xl="1">تصدير Excel</button>' +
      '<button class="btn" type="button" data-mn-repback="1">رجوع</button></div>';
    html += '<div class="card rn-block"><div class="rn-bh">أهم الملاحظات</div>';
    NOTE_ROWS.forEach(function (k, i) {
      html += '<div class="fld" style="margin-bottom:7px"><label>' + esc(k) + '</label>' +
        '<input class="rn-in" data-mn-rn="' + i + '" value="' + esc(n[k] || '') + '" placeholder="أهم الملاحظات" autocomplete="off"></div>';
    });
    html += '</div>';

    html += '<div class="card rn-block"><div class="rn-two"><div><div class="rn-hint">قائم بالمرور</div><div class="mn-sign">' + esc(v.person || '—') + '</div></div>' +
      '<div><div class="rn-hint">مدير إدارة مكافحة العدوي</div><div class="mn-sign">................</div></div></div></div>';
    return html;
  }

  function printDoc(v) {
    var t = total(v), secs = t.secs || [], d = String(v.date || '').split('-');
    var mn = ['يناير', 'فبراير', 'مارس', 'ابريل', 'مايو', 'يونيو', 'يوليو', 'اغسطس', 'سبتمبر', 'اكتوبر', 'نوفمبر', 'ديسمبر'];
    var monthTxt = d.length === 3 ? (mn[Number(d[1]) - 1] + ' ' + d[0]) : '';
    var n = v.reportNotes || {};
    function num(x) { return x == null ? '—' : (Math.round(x * 10) / 10); }
    var head = DOMAINS.map(function (x) { return '<th>' + esc(x) + '</th>'; }).join('');
    var r1 = '', r2 = '', r3 = '', tp = 0, tm = 0;
    for (var i = 0; i < 8; i++) {
      var s2 = secs[i];
      r1 += '<td>' + (s2 ? num(s2.pts) : '—') + '</td>';
      r2 += '<td>' + (s2 ? ((s2.max || s2.na) ? (s2.max || 'لا ينطبق') : '—') : '—') + '</td>';
      var pv = (s2 && s2.pct != null) ? s2.pct : null;
      r3 += '<td>' + (pv == null ? ((s2 && s2.na) ? 'لا ينطبق' : '—') : (Math.round(pv * 1000) / 10 + '٪')) + '</td>';
      if (s2) { tp += (s2.pts || 0); tm += (s2.max || 0); }
    }
    var totPct = tm ? (Math.round(tp * 1000 / tm) / 10 + '٪') : '—';
    var notes = NOTE_ROWS.map(function (k) {
      return '<tr><td class="c1">' + esc(k) + '</td><td class="c2">' + esc(n[k] || '') + '</td></tr>';
    }).join('');
    return '<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8">' +
      '<title>تقرير المرور الشهري</title><style>' +
      '@page{size:A4 landscape;margin:9mm}' +
      'body{font-family:"Segoe UI",Tahoma,Arial,sans-serif;color:#16323c;margin:0}' +
      'h1{font-size:12pt;margin:0 0 3mm;text-align:center}' +
      '.meta{font-size:8pt;display:flex;flex-wrap:wrap;gap:4mm;justify-content:center;margin-bottom:3mm;color:#41535e}' +
      'table{width:100%;border-collapse:collapse;table-layout:fixed}' +
      'th,td{border:1px solid #9fb3bd;padding:1.4mm 1mm;font-size:7pt;text-align:center;line-height:1.35;word-wrap:break-word}' +
      'thead th{background:#e8eef1;font-size:6.6pt}' +
      '.rowh{width:26mm;text-align:right;font-weight:700;background:#f4f8fa;font-size:6.8pt}' +
      'td.tot{background:#eef4f6;font-weight:700}' +
      '.t2 td{font-size:7.2pt;text-align:right;padding:1.6mm}' +
      '.t2 .c1{width:55mm;font-weight:700;background:#f4f8fa}' +
      '.sign{display:flex;justify-content:space-between;margin-top:8mm;font-size:8pt}' +
      '.sign div{width:45%;border-top:1px solid #16323c;padding-top:2mm;text-align:center}' +
      '.small{font-size:6.4pt;color:#5b6f78;margin-top:2mm}' +
      'h2{font-size:9pt;margin:5mm 0 1.5mm}' +
      '</style></head><body>' +
      '<h1>تقرير تقييم إجراءات مكافحة العدوى بمستشفيات محافظة ' + esc(v.gov || '.....') + ' عن شهر ' + esc(monthTxt || '.....') + '</h1>' +
      '<div class="meta"><span>المحافظة: ' + esc(v.gov || '—') + '</span><span>المستشفى: ' + esc(v.hospital || '—') + '</span>' +
      '<span>التاريخ: ' + esc(dmy(v.date)) + '</span><span>القائم بالمرور: ' + esc(v.person || '—') + '</span></div>' +
      '<table><thead><tr><th class="rowh">البند</th>' + head + '<th>الإجمالي</th><th>ملاحظات</th></tr></thead><tbody>' +
      '<tr><td class="rowh">تقييم القائم بالمرور</td>' + r1 + '<td class="tot">' + num(tp) + '</td><td rowspan="3"></td></tr>' +
      '<tr><td class="rowh">درجة التقييم</td>' + r2 + '<td class="tot">' + tm + '</td></tr>' +
      '<tr><td class="rowh">نسبة التقييم</td>' + r3 + '<td class="tot">' + totPct + '</td></tr>' +
      '</tbody></table>' +
      '<h2>أهم الملاحظات</h2>' +
      '<table class="t2"><tbody>' + notes + '</tbody></table>' +
      '<div class="small">الدرجات القصوى المطبوعة: 86 · 120 · 32 · 40 · 128 · 40 · 84 · 896 = 1426.</div>' +
      '<div class="sign"><div>قائم بالمرور: ' + esc(v.person || '') + '</div><div>مدير إدارة مكافحة العدوي</div></div>' +
      '</body></html>';
  }

  function openPrint(v) {
    var w = window.open('', '_blank');
    if (!w) { alert('المتصفح منع فتح نافذة الطباعة.'); return; }
    w.document.open(); w.document.write(printDoc(v)); w.document.close();
    w.focus();
    setTimeout(function () { try { w.print(); } catch (e) {} }, 500);
  }

  function initScrollHints() {
    var wraps = document.querySelectorAll('#mnRoot .mn-tbl-wrap');
    for (var i = 0; i < wraps.length; i++) {
      var sc = wraps[i].querySelector('.mn-scroll');
      if (!sc) continue;
      wraps[i].classList.toggle('scrolls', sc.scrollWidth > sc.clientWidth + 1);
    }
  }

  function render() {
    injectCSS();
    var root = $('mnRoot');
    if (!root) return;
    if (loadErr) { root.innerHTML = '<div class="card rn-block">' + esc(loadErr) + '</div>'; return; }
    if (!D) { root.innerHTML = '<div class="card rn-block">بيتحمّل…</div>'; return; }
    root.innerHTML = state.report ? reportView() : (state.visit ? visitView() : listView());
    initScrollHints();
  }

  function refresh() {
    var v = state.visit; if (!v) return;
    var t = total(v);
    if ($('mn-total')) $('mn-total').textContent = t.pts + ' / ' + t.max;
    if ($('mn-pct')) $('mn-pct').textContent = t.pct == null ? '—' : t.pct + '٪';
    if ($('mn-final')) $('mn-final').textContent = t.finalPct == null ? '—' : t.finalPct + '٪';
  }

  /* تحديث عنوان القسم فورًا بعد أي إجابة (الدرجة / المقام / NA) */
  function liveSecHead(si) {
    var f = form((state.visit && state.visit.kind) || state.kind); if (!f || !state.visit) return;
    var sec = f.sections[Number(si)]; if (!sec) return;
    var els = document.querySelectorAll('#mnRoot .rn-sec');
    var el = els[Number(si)]; if (!el) return;
    var it = el.querySelector('i'); if (!it) return;
    var lbl;
    if (isActions(sec)) {
      var ar = actionsScore(state.visit.kind, sec, state.visit, Number(si));
      lbl = ar.pts == null ? (ar.na ? 'لا ينطبق' : '—') : (ar.pts + ' / ' + ar.max);
      it.textContent = 'محسوب ' + lbl + (ar.na ? ' · NA: ' + ar.na + ' خلية' : '');
    } else {
      var r = secScore(sec, state.visit, Number(si));
      lbl = r.pts == null ? (r.na ? 'لا ينطبق (كل البنود NA)' : 'لسه ما اتقيّمش') : (r.pts + ' / ' + r.max);
      it.textContent = 'محسوب ' + lbl + (r.na ? ' · NA: ' + r.na + ' بند (' + r.naMax + ' درجة اتخصمت)' : '');
    }
  }

  function bind() {
    var root = $('mnRoot');
    if (!root || root._bound) return;
    root._bound = true;
    root.addEventListener('click', function (e) {
      var t = e.target.closest('[data-mn-new],[data-mn-open],[data-mn-back],[data-mn-a],[data-mn-dept],[data-mn-save],[data-mn-report],[data-mn-repback],[data-mn-print],[data-mn-xl],[data-mn-del]');
      if (!t) return;
      if (t.hasAttribute('data-mn-new')) { state.visit = newVisit(t.getAttribute('data-mn-new')); state.dept = 0; render(); window.scrollTo(0, 0); return; }
      if (t.hasAttribute('data-mn-del')) {
        var delId = t.getAttribute('data-mn-del');
        var tv = null;
        data.visits.forEach(function (x) { if (x.id === delId) tv = x; });
        if (!tv) return;
        if (window.IPCDel) {
          IPCDel.ask({
            id: tv.id,
            label: 'مرور شهري ' + (tv.kind === 'monthly_h' ? 'هـ' : (tv.kind === 'monthly_units' ? 'الوحدات' : 'د')) + ' — ' + (tv.hospital || 'بدون اسم'),
            date: tv.date, by: tv.person || '', cloud: true,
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
      if (t.hasAttribute('data-mn-open')) {
        var id = t.getAttribute('data-mn-open');
        data.visits.forEach(function (v) { if (v.id === id) state.visit = v; });
        render(); window.scrollTo(0, 0); return;
      }
      if (t.hasAttribute('data-mn-report')) {
        var rid = t.getAttribute('data-mn-report');
        data.visits.forEach(function (v) { if (v.id === rid) state.visit = v; });
        state.report = true; render(); window.scrollTo(0, 0); return;
      }
      if (t.hasAttribute('data-mn-print')) { if (state.visit) openPrint(state.visit); return; }
      if (t.hasAttribute('data-mn-xl')) { if (state.visit) exportXlsx(state.visit); return; }
      if (t.hasAttribute('data-mn-repback')) { state.report = false; render(); window.scrollTo(0, 0); return; }
      if (t.hasAttribute('data-mn-back')) { state.visit = null; state.report = false; render(); window.scrollTo(0, 0); return; }
      if (t.hasAttribute('data-mn-dept')) { state.dept = Number(t.getAttribute('data-mn-dept')); render(); return; }
      if (t.hasAttribute('data-mn-a')) {
        var v = state.visit; if (!v) return;
        var k = t.getAttribute('data-mn-k'), a = t.getAttribute('data-mn-a');
        v.answers = v.answers || {};
        v.answers[k] = v.answers[k] === a ? '' : a;
        var grp = t.parentNode, bs = grp.querySelectorAll('[data-mn-a]');
        for (var i = 0; i < bs.length; i++) {
          var bb = bs[i];
          bb.className = 'rn-b' + (bb.getAttribute('data-mn-a') === v.answers[k] ? ' on ' + (v.answers[k] === 'na' ? 'na' : 'y') : '');
        }
        refresh(); liveSecHead(k.split(':')[0]); return;
      }
      if (t.hasAttribute('data-mn-save')) {
        var v2 = state.visit; if (!v2) return;
        v2.gov = (($('mn-gov') || {}).value || '').trim();
        v2.hospital = (($('mn-hosp') || {}).value || '').trim();
        v2.person = (($('mn-person') || {}).value || '').trim();
        v2.beds = (($('mn-beds') || {}).value || '').trim();
        v2.occupancy = (($('mn-occ') || {}).value || '').trim();
        v2.penalty = !!($('mn-pen') || {}).checked;
        v2.reason = (($('mn-reason') || {}).value || '').trim();
        var iso = toISO(($('mn-date') || {}).value || '');
        if (iso) v2.date = iso;
        if (!v2.hospital) { toast('اكتب اسم المستشفى'); return; }
        if (v2.penalty && !v2.reason) { toast('اكتب سبب الجزاء'); return; }
        var found = -1;
        data.visits.forEach(function (x, i) { if (x.id === v2.id) found = i; });
        if (found >= 0) data.visits[found] = v2; else data.visits.push(v2);
        save(); pushPayload(v2).catch(function () {}); state.visit = null; render(); toast('المرور الشهري اتحفظ');
        return;
      }
    });
    root.addEventListener('input', function (e) {
      if (e.target.hasAttribute && e.target.hasAttribute('data-mn-rn')) {
        var v = state.visit; if (!v) return;
        v.reportNotes = v.reportNotes || {};
        v.reportNotes[NOTE_ROWS[Number(e.target.getAttribute('data-mn-rn'))]] = e.target.value;
        save();
        return;
      }
      var el = e.target, v = state.visit;
      if (!v) return;
      if (el.id === 'mn-gov') v.gov = el.value;
      if (el.id === 'mn-hosp') v.hospital = el.value;
      if (el.id === 'mn-person') v.person = el.value;
      if (el.id === 'mn-beds') v.beds = el.value;
      if (el.id === 'mn-occ') v.occupancy = el.value;
      if (el.id === 'mn-reason') v.reason = el.value;
      if (el.id === 'mn-date') { var iso = toISO(el.value); if (iso) v.date = iso; }
    });
    root.addEventListener('change', function (e) {
      if (e.target.id === 'mn-pen' && state.visit) { state.visit.penalty = e.target.checked; refresh(); }
    });
  }

  function toast(m) {
    var t = $('toast');
    if (!t) return;
    t.textContent = m; t.classList.add('on');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { t.classList.remove('on'); }, 2400);
  }

  return {
    payloadFor: function (v) {
      try { return (D ? Promise.resolve() : loadDef()).then(function () { return pushPayload(v); }); } catch (e) { return Promise.reject(e); }
    },
    exportXlsx: exportXlsx,
    open: function () {
      load(); bind();
      if (!D) { render(); loadDef().then(render); } else render();
    }
  };
})();
