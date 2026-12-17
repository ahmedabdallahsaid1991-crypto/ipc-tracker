/* IPC tracker — «تقييم احتياطات عزل التلامس» (الاستراتيجية متعددة الوسائل)
   البنود منقولة حرفياً من النموذج الورقي الرسمي: 39 بند على 5 محاور (1–7 / 8–11 / 12–31 / 32–34 / 35–39).
   كل بند 0 / 1 / 2 / NA، و NA بره المقام خالص. المحور اللي ملهوش مقام يظهر «—».
   البنود بتتقرأ من rounds.json (نفس ملف النموذج) — مفيش نسخة تانية من النص.
   الاستمارات بتتحفظ في نفس مخزن «العزل» (blob iso) اللي تاب «العزل» في المرورات بيقرأ منه،
   فمفيش سجلين لنفس الاستمارة ومفيش عد مزدوج. */
window.IPCIsolAssess = (function () {
  'use strict';

  var D = null, loadErr = '';
  var data = { fac: [], pat: [] };
  var state = { view: 'list', fac: null };
  var root = null, bound = false;
  var SCALE = { y: 2, p: 1, z: 0 };
  var LABEL = { y: '2', p: '1', z: '0', na: 'NA' };

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function uid() { return 'i' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function r1(n) { return Math.round(n * 10) / 10; }
  function today() { return new Date().toISOString().slice(0, 10); }
  function dmy(iso) { var p = String(iso || '').split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : ''; }
  function toISO(t) {
    var s = String(t || '').trim();
    var m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s);
    if (m) return m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
    return '';
  }
  function fmtPct(p) { return p == null ? '—' : p + '٪'; }

  function load() {
    var d = null;
    try { d = window.IPCStore && IPCStore.getBlob ? IPCStore.getBlob('iso') : null; } catch (e) { d = null; }
    data = (d && typeof d === 'object') ? d : { fac: [], pat: [] };
    if (!Array.isArray(data.fac)) data.fac = [];
    if (!Array.isArray(data.pat)) data.pat = [];
  }
  function save() { try { if (window.IPCStore && IPCStore.setBlob) IPCStore.setBlob('iso', data); } catch (e) {} }
  function toast(m) {
    var t = $('toast'); if (!t) return;
    t.textContent = m; t.classList.add('on');
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove('on'); }, 2200);
  }
  function loadDef() {
    return fetch('./rounds.json?t=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); })
      .then(function (j) { D = j.iso_facility; loadErr = ''; })
      .catch(function (e) { loadErr = 'ملف البنود مش محمّل: ' + e.message; });
  }
  function secs() { return (D && D.sections) || []; }

  function facScore(f) {
    var out = [], ts = 0, ta = 0, na = 0;
    secs().forEach(function (s, si) {
      var sc = 0, ap = 0, nas = 0;
      s.items.forEach(function (it, ii) {
        var v = (f.answers || {})[si + ':' + ii];
        if (v === 'y' || v === 'p' || v === 'z') { sc += SCALE[v]; ap++; }
        else if (v === 'na') { nas++; }
      });
      ts += sc; ta += ap; na += nas;
      out.push({ si: si, t: s.t, sc: sc, ap: ap, na: nas, pct: ap ? r1(sc * 100 / (2 * ap)) : null });
    });
    return { blocks: out, ts: ts, ta: ta, na: na, total: ta ? r1(ts * 100 / (2 * ta)) : null };
  }

  function newFac() {
    var m = (window.IPCCloud && window.IPCCloud.member) ? (window.IPCCloud.member() || {}) : {};
    return { id: uid(), gov: m.facilityGov || '', hosp: m.facilityName || '', date: today(), assessor: '', answers: {}, notes: {} };
  }

  function listView() {
    var h = '<div class="card"><h3 style="margin:0 0 6px">عزل التلامس — الاستراتيجية متعددة الوسائل</h3>' +
      '<div class="ad-note" style="margin-bottom:10px">النموذج الرسمي: 39 بند على 5 محاور. كل بند 0 / 1 / 2 / NA، و NA بره المقام خالص.</div>' +
      '<button type="button" class="btn btn-primary" id="ia-new" data-ia-new="1" style="width:100%">استمارة جديدة</button></div>';

    h += '<div class="card"><h3 style="margin:0 0 8px;font-size:14px">الاستمارات المحفوظة (' + data.fac.length + ')</h3>';
    if (!data.fac.length) h += '<div class="hint">مفيش استمارة لسه.</div>';
    data.fac.slice().reverse().forEach(function (f) {
      var s = facScore(f);
      h += '<div class="ia-row"><div class="ia-r1"><b>' + esc(f.hosp || 'بدون مستشفى') + '</b>' +
        '<small>' + esc(dmy(f.date)) + (f.assessor ? ' · ' + esc(f.assessor) : '') + ' · ' + s.ta + ' بند محسوب' + (s.na ? ' · ' + s.na + ' NA' : '') + '</small></div>' +
        '<span class="ia-pct">' + (s.ta ? s.total + '٪' : '—') + '</span>' +
        '<button class="btn" type="button" data-ia-open="' + f.id + '">فتح</button>' +
        '<button class="del-btn" type="button" data-ia-del="' + f.id + '">امسح</button></div>';
    });
    h += '</div>';
    return h;
  }

  function formView() {
    var f = state.fac;
    if (!D) return '<div class="card">' + esc(loadErr || 'بيتحمّل…') + '</div>';
    var s = facScore(f);
    var h = '<button class="back" type="button" data-ia-back="1" style="padding:6px 0">→ رجوع</button>';
    h += '<div class="card"><h3 style="margin:0 0 8px">نموذج تقييم احتياطات عزل التلامس للمرضى المصابين بالميكروبات المقاومة لمضادات الميكروبات</h3>' +
      '<div class="fld"><label>المحافظة</label><input id="ia-gov" type="text" value="' + esc(f.gov) + '" autocomplete="off"></div>' +
      '<div class="fld"><label>المستشفى</label><input id="ia-hosp" type="text" value="' + esc(f.hosp) + '" autocomplete="off"></div>' +
      '<div class="fld"><label>القسم</label><input id="ia-dept" type="text" value="' + esc(f.dept || '') + '" autocomplete="off"></div>' +
      '<div class="fld"><label>التاريخ</label><input id="ia-date" type="text" inputmode="numeric" placeholder="يوم/شهر/سنة" value="' + esc(dmy(f.date)) + '"></div>' +
      '<div class="fld"><label>القائم بالتقييم</label><input id="ia-ass" type="text" value="' + esc(f.assessor) + '" autocomplete="off"></div>' +
      '</div>';

    secs().forEach(function (sec, si) {
      var b = s.blocks[si];
      h += '<div class="card"><h3 style="margin:0 0 8px;font-size:13.5px">' + esc(sec.t) + '</h3>';
      sec.items.forEach(function (it, ii) {
        var k = si + ':' + ii;
        var a = (f.answers || {})[k];
        h += '<div class="he-item"><div class="he-txt"><b class="num">' + esc(it.n) + '</b> ' + esc(it.t) + '</div>' +
          '<div class="he-row">' +
          ['y', 'p', 'z', 'na'].map(function (v) {
            var on = (a === v);
            return '<button type="button" class="he-b' + (on ? ' on' : '') + '" data-ia-set="' + k + '" data-ia-val="' + v + '">' + LABEL[v] + '</button>';
          }).join('') +
          '<input class="he-note" data-ia-note="' + k + '" type="text" placeholder="ملاحظات" value="' + esc((f.notes || {})[k] || '') + '">' +
          '</div></div>';
      });
      h += '<div class="he-sum"><b>التقييم</b> ' + (b.pct == null ? '—' : (b.sc + ' / ' + (2 * b.ap) + ' = ' + b.pct + '٪')) +
        (b.na ? ' <span class="small muted">(' + b.na + ' NA بره المقام)</span>' : '') + '</div>';
      h += '</div>';
    });

    h += '<div class="card"><h3 style="margin:0 0 6px">التقييم النهائي</h3>' +
      '<div class="he-final">' + (s.total == null ? '—' : (s.ts + ' / ' + (2 * s.ta) + ' = ' + s.total + '٪')) + '</div>' +
      '<div class="ad-note">اتحسب ' + s.ta + ' بند، و ' + s.na + ' بند NA بره المقام.</div>' +
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px"><button type="button" class="btn btn-primary" id="ia-save" data-ia-save="1">حفظ التقييم</button>' +
      '<button type="button" class="btn" data-ia-print="1">طباعة (A4)</button></div>' +
      '<div id="ia-msg" class="ad-note" style="margin-top:6px"></div></div>';
    return h;
  }

  /* ===== طباعة A4 — نفس شكل النموذج الورقي (م / المعيار / 2 / 1 / 0 / NA / ملاحظات) ===== */
  function printDoc() {
    var f = state.fac; if (!f) return;
    var s = facScore(f), S = secs();
    var h = '<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>تقييم احتياطات عزل التلامس</title><style>' +
      '@page{size:A4 portrait;margin:10mm}' +
      'body{font-family:"Segoe UI",Tahoma,Arial,sans-serif;color:#111;margin:0;font-size:10px}' +
      '.h{text-align:center;font-weight:800;font-size:13px;margin:0 0 2px}' +
      '.h2{text-align:center;font-weight:700;font-size:11px;margin:0 0 8px}' +
      '.meta{display:flex;gap:14px;flex-wrap:wrap;font-size:10px;margin:0 0 7px}' +
      '.meta span{white-space:nowrap;border-bottom:1px dotted #666;padding:0 3px 1px}' +
      'table{width:100%;border-collapse:collapse;font-size:9.5px}' +
      'th,td{border:1px solid #555;padding:2px 3px;vertical-align:middle}' +
      'th{background:#eee;text-align:center;font-size:9px;font-weight:700}' +
      'td.n{width:20px;text-align:center;font-weight:700}' +
      'td.t{text-align:right;line-height:1.3}' +
      'td.b{width:20px;text-align:center;font-weight:800}' +
      'td.no{width:105px;font-size:8.5px;color:#333}' +
      'tr.sec td{background:#f0f0f0;font-weight:800;font-size:10px}' +
      'tr.ev td{background:#fbfbfb;font-weight:800;font-size:9.5px}' +
      '.fin{margin-top:8px;font-size:12px;font-weight:800;display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap}' +
      '.sig{margin-top:16px;display:flex;justify-content:space-between;font-size:10px}' +
      '</style></head><body>';
    h += '<div class="h">نموذج تقييم احتياطات عزل التلامس للمرضى المصابين بالميكروبات المقاومة لمضادات الميكروبات</div>' +
      '<div class="h2">طبقاً للاستراتيجية متعددة الوسائل (Multimodal Strategy)</div>';
    h += '<div class="meta"><span>المحافظة: ' + esc(f.gov || '…………') + '</span><span>المستشفى: ' + esc(f.hosp || '…………') + '</span>' +
      '<span>القسم: ' + esc(f.dept || '…………') + '</span><span>التاريخ: ' + esc(dmy(f.date) || '……/……/……') + '</span>' +
      '<span>القائم بالتقييم: ' + esc(f.assessor || '…………') + '</span></div>';
    h += '<table><thead><tr><th>م</th><th>المعيار</th><th>2</th><th>1</th><th>0</th><th>NA</th><th>ملاحظات</th></tr></thead><tbody>';
    S.forEach(function (sec, si) {
      var b = s.blocks[si];
      h += '<tr class="sec"><td colspan="7">' + esc(sec.t) + '</td></tr>';
      sec.items.forEach(function (it, ii) {
        var k = si + ':' + ii, v = (f.answers || {})[k];
        var cell = function (val) { return '<td class="b">' + (v === val ? '■' : '□') + '</td>'; };
        h += '<tr><td class="n">' + esc(it.n) + '</td><td class="t">' + esc(it.t) + '</td>' +
          cell('y') + cell('p') + cell('z') + cell('na') +
          '<td class="no">' + esc((f.notes || {})[k] || '') + '</td></tr>';
      });
      h += '<tr class="ev"><td colspan="7">التقييم: ' + (b.pct == null ? '………… من ………… = ……٪' : (b.sc + ' من ' + (2 * b.ap) + ' = ' + b.pct + '٪')) +
        (b.na ? ' (و ' + b.na + ' بند NA بره المقام)' : '') + '</td></tr>';
    });
    h += '</tbody></table>';
    h += '<div class="fin"><span>الإجمالي: ' + (s.total == null ? '…………' : (s.ts + ' من ' + (2 * s.ta) + ' = ' + s.total + '٪')) + '</span>' +
      '<span>بنود محسوبة: ' + s.ta + ' · NA: ' + s.na + '</span></div>';
    h += '<div class="sig"><span>القائم بالتقييم: ' + esc(f.assessor || '……………………') + '</span><span>رئيس فريق مكافحة العدوى: ………………………</span></div>';
    h += '</body></html>';
    var w = window.open('', '_blank');
    if (!w) { toast('المتصفح منع فتح نافذة الطباعة — اسمح بالنوافذ المنبثقة'); return; }
    w.document.open(); w.document.write(h); w.document.close();
    setTimeout(function () { try { w.focus(); w.print(); } catch (e) {} }, 350);
  }

  function css() {
    if ($('iaCss')) return;
    var st = document.createElement('style');
    st.id = 'iaCss';
    st.textContent = [
      '.ia-row{display:flex;gap:8px;align-items:center;padding:9px 0;border-bottom:1px solid #eef3f2;flex-wrap:wrap}',
      '.ia-r1{flex:1;min-width:150px}.ia-r1 b{display:block;font-size:12.5px}.ia-r1 small{font-size:10.5px;color:var(--muted)}',
      '.ia-pct{font-size:13px;font-weight:800;color:var(--teal-d);white-space:nowrap}',
      '.ia-row .btn,.ia-row .del-btn{min-height:42px;padding:0 12px;font-size:12px}'
    ].join('');
    document.head.appendChild(st);
  }

  function render() {
    if (!root) return;
    root.innerHTML = (state.view === 'form' && state.fac) ? formView() : listView();
  }

  function bind() {
    if (!root || bound) return;
    bound = true;
    root.addEventListener('click', function (e) {
      var t = e.target.closest('[data-ia-new],[data-ia-open],[data-ia-back],[data-ia-set],[data-ia-save],[data-ia-del],[data-ia-print]');
      if (!t) return;
      if (t.hasAttribute('data-ia-new')) { state.fac = newFac(); state.view = 'form'; render(); window.scrollTo(0, 0); return; }
      if (t.hasAttribute('data-ia-open')) {
        var id = t.getAttribute('data-ia-open');
        data.fac.forEach(function (f) { if (f.id === id) state.fac = f; });
        state.view = 'form'; render(); window.scrollTo(0, 0); return;
      }
      if (t.hasAttribute('data-ia-back')) { state.fac = null; state.view = 'list'; render(); window.scrollTo(0, 0); return; }
      if (t.hasAttribute('data-ia-set')) {
        var f2 = state.fac; if (!f2) return;
        var k = t.getAttribute('data-ia-set'), v = t.getAttribute('data-ia-val');
        f2.answers = f2.answers || {};
        f2.answers[k] = (f2.answers[k] === v) ? '' : v;
        render(); return;
      }
      if (t.hasAttribute('data-ia-del')) {
        var did = t.getAttribute('data-ia-del'), df = null;
        data.fac.forEach(function (x) { if (x.id === did) df = x; });
        if (!df) return;
        if (!window.IPCDel) return;
        window.IPCDel.ask({
          id: 'isofac-' + df.id, label: 'تقييم احتياطات عزل التلامس — ' + (df.hosp || 'بدون مستشفى'),
          date: df.date, by: df.assessor || '', cloud: false,
          del: function () { data.fac = data.fac.filter(function (x) { return x.id !== did; }); save(); },
          after: function () { render(); }
        });
        return;
      }
      if (t.hasAttribute('data-ia-print')) { printDoc(); return; }
      if (t.hasAttribute('data-ia-save')) {
        var f3 = state.fac; if (!f3) return;
        f3.gov = (($('ia-gov') || {}).value || '').trim();
        f3.hosp = (($('ia-hosp') || {}).value || '').trim();
        f3.dept = (($('ia-dept') || {}).value || '').trim();
        f3.assessor = (($('ia-ass') || {}).value || '').trim();
        var iso = toISO((($('ia-date') || {}).value) || ''); if (iso) f3.date = iso;
        if (!f3.hosp) { toast('اكتب اسم المستشفى'); return; }
        var found = -1;
        data.fac.forEach(function (x, i) { if (x.id === f3.id) found = i; });
        if (found >= 0) data.fac[found] = f3; else data.fac.push(f3);
        save();
        var s3 = facScore(f3);
        var sections = secs().map(function (sec, si) {
          var b = s3.blocks[si];
          return { name: sec.t, yes: 0, no: 0, na: b.na, score: b.sc, possible: 2 * b.ap, pct: b.pct };
        });
        var msg = $('ia-msg');
        if (msg) msg.textContent = 'اتحفظ على الجهاز';
        if (window.IPCCloud && window.IPCCloud.pushRound) {
          window.IPCCloud.pushRound({
            id: 'isofac-' + f3.id, kind: 'isofac', date: f3.date,
            sections: sections, yes: 0, no: 0, na: s3.na, pct: s3.total,
            dept: f3.dept || '', recordedBy: f3.assessor || ''
          }).then(function () { if (msg) msg.textContent = 'التقييم اتحفظ على السيرفر'; })
            .catch(function (err) { if (msg) msg.textContent = 'اتحفظ على الجهاز بس: ' + (err && err.code ? err.code : ''); });
        }
        state.view = 'list'; state.fac = null;
        render(); window.scrollTo(0, 0);
        return;
      }
    });
    root.addEventListener('input', function (e) {
      var el = e.target, f = state.fac;
      if (!f) return;
      if (el.id === 'ia-gov') { f.gov = el.value; return; }
      if (el.id === 'ia-hosp') { f.hosp = el.value; return; }
      if (el.id === 'ia-dept') { f.dept = el.value; return; }
      if (el.id === 'ia-ass') { f.assessor = el.value; return; }
      if (el.hasAttribute('data-ia-note')) { f.notes = f.notes || {}; f.notes[el.getAttribute('data-ia-note')] = el.value; return; }
    });
  }

  function open() {
    root = $('iaRoot');
    if (!root) return;
    css(); load(); bind();
    render();
    if (!D) loadDef().then(render);
  }

  return { open: open, score: facScore, items: secs };
})();
