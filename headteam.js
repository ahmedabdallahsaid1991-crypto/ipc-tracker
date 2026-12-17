/* IPC tracker — منظومة رئيس فريق مكافحة العدوى.
   المحتوى (8 فصول + 12 نموذج + برنامج 30 يوم + ورقة تقييم) جاي من ملف واحد، مسودة غير مُتحقَّق منها،
   وعرضه هنا كمسودة عمل داخلية: مفيش أي بند منسوب لمعيار، والمراجع الوطنيّة بتاعة أحمد تفضل في المكتبة.
   كل حاجة على الجهاز زي باقي التطبيق، ومفيش أي حاجة بتتبعت لأي مكان. */
window.IPCHeadTeam = (function () {
  'use strict';

  var D = window.HT_DATA || { chapters: [], forms: [], programme: { days: [], assessment: [], followup: [], project: { steps: [] } }, references: [] };
  var BLOB = 'headteam';
  var SEC = { rounds: [1, 4], surveillance: [2, 3], actions: [5, 6, 7], records: [9, 10, 12], status: [8], training: [11] };
  var state = { tab: 'guide', ch: -1, form: 0, tid: '', busy: false };
  var hosp = '';
  var saveT = null;

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function inline(s) {
    return esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
  }
  function pct(a, b) { return b ? Math.round((a / b) * 1000) / 10 : 0; }
  function pctTxt(v) { return (v % 1 ? v.toFixed(1) : String(v)) + '٪'; }
  function todayISO() {
    var d = new Date();
    function p(n) { return (n < 10 ? '0' : '') + n; }
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }
  function fmt(ts) {
    if (!ts) return '';
    var d = new Date(ts);
    function p(n) { return (n < 10 ? '0' : '') + n; }
    return p(d.getDate()) + '/' + p(d.getMonth() + 1) + '/' + d.getFullYear();
  }

  /* ===== التخزين ===== */
  function blob() {
    var b = null;
    try { b = IPCStore.getBlob(BLOB); } catch (e) { b = null; }
    if (!b || typeof b !== 'object') b = {};
    if (!b.forms || typeof b.forms !== 'object') b.forms = {};
    if (!b.prog || typeof b.prog !== 'object') b.prog = {};
    if (!b.rubric || typeof b.rubric !== 'object') b.rubric = {};
    if (!b.project || typeof b.project !== 'object') b.project = {};
    return b;
  }
  function save(b) {
    try { if (IPCStore.setBlob) IPCStore.setBlob(BLOB, b || blob()); } catch (e) {}
  }
  function saveSoon() {
    if (saveT) clearTimeout(saveT);
    saveT = setTimeout(function () { save(); saveT = null; }, 500);
  }

  /* ===== المتدربين من نصف التدريب (نفس السجل، مش سجل تاني) ===== */
  function trainees() {
    var t = null;
    try { t = IPCStore.getBlob('training'); } catch (e) { t = null; }
    return (t && Array.isArray(t.trainees)) ? t.trainees : [];
  }
  function traineeOf(id) {
    var a = trainees();
    for (var i = 0; i < a.length; i++) if (a[i].id === id) return a[i];
    return null;
  }
  function curTid() {
    if (state.tid && traineeOf(state.tid)) return state.tid;
    var a = trainees();
    return a.length ? a[0].id : '';
  }
  function progOf(tid) { var b = blob(); return (b.prog[tid] || {}); }
  function progDone(tid) { var p = progOf(tid), n = 0; for (var k in p) if (p.hasOwnProperty(k) && p[k]) n++; return n; }

  function formByN(n) {
    for (var i = 0; i < D.forms.length; i++) if (D.forms[i].n === n) return D.forms[i];
    return null;
  }

  /* ===== ستايل ===== */
  function css() {
    if ($('htStyle')) return;
    var s = document.createElement('style');
    s.id = 'htStyle';
    s.textContent = [
      '.ht-wrap{padding-bottom:26px}',
      '.ht-draft{background:#fdf6e7;border:1px solid #e8d6a8;color:#6a4a12;border-radius:12px;padding:9px 11px;font-size:12.5px;line-height:1.65;margin:0 0 10px}',
      '.ht-draft b{color:#5a3d08}',
      '.ht-ch{display:flex;gap:9px;align-items:flex-start;width:100%;text-align:right;background:#fff;border:1px solid var(--line,#e4e2d9);border-radius:14px;padding:11px 12px;margin:0 0 8px;min-height:48px;font:inherit;color:inherit}',
      '.ht-ch:active{background:#f3f6f6}',
      '.ht-ch .n{flex:0 0 30px;height:30px;border-radius:9px;background:#e9f2f4;color:#1f5d68;font-weight:700;display:flex;align-items:center;justify-content:center;font-size:13px}',
      '.ht-ch .t{flex:1;min-width:0}.ht-ch .t b{display:block;font-size:14px;line-height:1.4}',
      '.ht-ch .t small{display:block;color:#6b7f88;font-size:11.5px;margin-top:2px;line-height:1.5}',
      '.ht-back{display:inline-flex;align-items:center;gap:6px;min-height:44px;border:1px solid var(--line,#e4e2d9);background:#fff;border-radius:12px;padding:0 12px;font:inherit;font-size:13px;color:#16323c;margin:0 0 10px}',
      '.ht-h{font-size:16px;font-weight:700;margin:0 0 8px;line-height:1.45}',
      '.ht-h3{font-size:13.5px;font-weight:700;color:#1f5d68;margin:12px 0 5px}',
      '.ht-p{font-size:13.5px;line-height:1.85;margin:0 0 8px;color:#16323c}',
      '.ht-ul,.ht-ol{margin:0 0 9px;padding-inline-start:20px;font-size:13.5px;line-height:1.85}',
      '.ht-ul li,.ht-ol li{margin-bottom:3px}',
      '.ht-formula{background:#e9f2f4;border-radius:10px;padding:8px 11px;font-weight:700;font-size:14px;text-align:center;margin:0 0 9px;direction:ltr}',
      '.ht-tbl{width:100%;border-collapse:collapse;margin:0 0 10px;font-size:12px}',
      '.ht-tbl th,.ht-tbl td{border:1px solid #dfe3e0;padding:5px 6px;text-align:right;line-height:1.5}',
      '.ht-tbl th{background:#eef3f4;font-weight:700;font-size:11.5px;color:#1f5d68}',
      '.ht-lab{font-size:12.5px;font-weight:700;color:#1f5d68;margin:10px 0 6px}',
      '.ht-fld{margin:0 0 8px}.ht-fld label{display:block;font-size:12px;color:#4a626b;margin-bottom:4px}',
      '.ht-fld input,.ht-fld textarea{width:100%;box-sizing:border-box;border:1px solid #dfe3e0;border-radius:12px;padding:10px 11px;font:inherit;font-size:13px;background:#fff;color:#16323c;min-height:48px}',
      '.ht-fld textarea{min-height:64px;resize:vertical}',
      '.ht-tbl input{width:100%;box-sizing:border-box;border:0;border-bottom:1px dotted #cfd8d6;background:transparent;font:inherit;font-size:12px;padding:3px 2px;min-height:28px}',
      '.ht-row-add{min-height:44px;border:1px dashed #b9cbc9;background:#fff;border-radius:12px;padding:0 12px;font:inherit;font-size:12.5px;color:#1f5d68;width:100%;margin:0 0 10px}',
      '.ht-btns{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0 4px}',
      '.ht-btns .btn{min-height:48px;flex:1;min-width:130px}',
      '.ht-note{font-size:12px;line-height:1.7;color:#6b7f88;margin:6px 0 10px}',
      '.ht-linkbar{display:flex;flex-wrap:wrap;gap:6px;align-items:center;padding:8px 2px 6px}',
      '.ht-linkbar .ht-lb-t{font-size:11.5px;color:#6b7f88}',
      '.ht-linkbar .chip-btn{min-height:40px}',
      '.ht-bar{height:8px;border-radius:99px;background:#e7ecea;overflow:hidden;margin:6px 0 4px}',
      '.ht-bar i{display:block;height:100%;background:#2e7f8d;border-radius:99px}',
      '.ht-day{display:flex;gap:9px;align-items:flex-start;background:#fff;border:1px solid var(--line,#e4e2d9);border-radius:13px;padding:10px 11px;margin:0 0 7px;min-height:48px}',
      '.ht-day input{width:22px;height:22px;margin-top:2px;flex:0 0 22px;accent-color:#2e7f8d}',
      '.ht-day .d{flex:1;min-width:0}.ht-day .d b{display:block;font-size:13px;line-height:1.45}',
      '.ht-day .d small{display:block;color:#6b7f88;font-size:11.5px;margin-top:2px;line-height:1.5}',
      '.ht-day .d em{display:block;color:#1b7a4b;font-size:11px;font-style:normal;margin-top:3px}',
      '.ht-day.done{background:#f2f8f4;border-color:#cfe6d6}',
      '.ht-rub{display:flex;gap:8px;align-items:center;margin:0 0 7px}',
      '.ht-rub span{flex:1;font-size:12.5px}',
      '.ht-rub input{width:74px;min-height:44px;text-align:center;border:1px solid #dfe3e0;border-radius:11px;font:inherit;font-size:13px}',
      '.ht-rub small{width:40px;text-align:left;color:#6b7f88;font-size:11.5px}',
      '.ht-tot{display:flex;justify-content:space-between;align-items:center;background:#e9f2f4;border-radius:12px;padding:10px 12px;margin:8px 0;font-weight:700;font-size:14px;color:#1f5d68}',
      '.ht-sel{min-height:48px;border:1px solid #dfe3e0;border-radius:12px;padding:0 10px;font:inherit;font-size:13px;background:#fff;width:100%}',
      '.ht-sec{border-top:1px solid var(--line,#e4e2d9);margin:16px 0 0;padding-top:12px}',
      '.ht-sec h3{font-size:14px;margin:0 0 6px;color:#16323c}'
    ].join('\n');
    document.head.appendChild(s);
  }

  /* ===== الأجزاء المشتركة ===== */
  function draftBox() {
    return '<div class="ht-draft"><b>مسودة عمل داخلية — غير مُتحقَّق منها.</b> الكلام ده جاي من ملف واحد، محدش راجعه، ومفيش جملة فيه مربوطة ببند أو صفحة في أي معيار. راجعه مع لجنة مكافحة العدوى عندك وعدّل فيه قبل ما تعتمده. مراجعك الوطنيّة زي ما هي في المكتبة.</div>';
  }
  function tabs() {
    function b(k, t) { return '<button class="chip-btn' + (state.tab === k ? ' on' : '') + '" type="button" data-ht-tab="' + k + '">' + t + '</button>'; }
    return '<div class="chips" style="margin-bottom:10px">' + b('guide', 'الدليل') + b('forms', 'النماذج') + b('prog', 'تأهيل رئيس الفريق') + b('icms', 'ملحق ICMS') + '</div>';
  }

  /* ===== الدليل ===== */
  function guideList() {
    var h = draftBox();
    h += '<div class="ht-h">دليل رئيس فريق مكافحة العدوى</div>';
    h += '<div class="ht-note">8 فصول: الإطار، المسؤوليات، الخطة السنوية، المرور والتدقيق، الترصد، التفشيات، CAPA، التقارير.</div>';
    D.chapters.forEach(function (c, i) {
      var first = '';
      (c.blocks || []).some(function (b) {
        if (b.t === 'p' && b.x) { first = b.x; return true; }
        if (b.t === 'ul' && b.items && b.items.length) { first = b.items[0]; return true; }
        return false;
      });
      h += '<button type="button" class="ht-ch" data-ht-ch="' + i + '"><span class="n">' + (i + 1) + '</span>' +
        '<span class="t"><b>' + esc(c.title.replace(/^الفصل [^:]+:\s*/, '')) + '</b><small>' + esc(String(first).slice(0, 90)) + (String(first).length > 90 ? '…' : '') + '</small></span></button>';
    });
    h += '<button type="button" class="btn" data-ht-printguide="1" style="width:100%;margin:10px 0;min-height:48px">طباعة / تصدير الدليل كله</button>';
    if (D.references && D.references.length) {
      h += '<div class="ht-sec"><h3>المراجع اللي النص ذكرها</h3><div class="ht-note">دي الروابط اللي الملف نفسه ذكرها. مش كلها اتفتحت وقت المراجعة، ومفيش بند واحد في الدليل ده منقول منها بنصه.</div>';
      D.references.forEach(function (r) {
        h += '<div style="font-size:12.5px;line-height:1.7;margin-bottom:4px">• <a href="' + esc(r.url) + '" target="_blank" rel="noopener" style="color:#1f5d68">' + esc(r.label) + '</a></div>';
      });
      h += '</div>';
    }
    return h;
  }
  function chapterView(i) {
    var c = D.chapters[i];
    if (!c) return '<div class="empty">الفصل مش موجود.</div>';
    var h = '<button type="button" class="ht-back" data-ht-ch="' + (i - 1) + '">→ رجوع للفصول</button>';
    h += draftBox();
    h += '<div class="ht-h">' + esc(c.title) + '</div>';
    (c.blocks || []).forEach(function (b) {
      if (b.t === 'h3') h += '<div class="ht-h3">' + inline(b.x) + '</div>';
      else if (b.t === 'p') h += '<div class="ht-p">' + inline(b.x) + '</div>';
      else if (b.t === 'b') h += '<div class="ht-p"><b>' + inline(b.x) + '</b></div>';
      else if (b.t === 'formula') h += '<div class="ht-formula">' + esc(b.x) + '</div>';
      else if (b.t === 'ul') h += '<ul class="ht-ul">' + b.items.map(function (x) { return '<li>' + inline(x) + '</li>'; }).join('') + '</ul>';
      else if (b.t === 'ol') h += '<ol class="ht-ol">' + b.items.map(function (x) { return '<li>' + inline(x) + '</li>'; }).join('') + '</ol>';
      else if (b.t === 'table') {
        h += '<table class="ht-tbl"><thead><tr>' + b.head.map(function (x) { return '<th>' + inline(x) + '</th>'; }).join('') + '</tr></thead><tbody>' +
          b.rows.map(function (r) { return '<tr>' + r.map(function (x) { return '<td>' + inline(x) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table>';
      }
    });
    h += chapterActions(i);
    h += srcBlock(i);
    if (i + 1 < D.chapters.length) h += '<button type="button" class="ht-back" data-ht-ch="' + (i + 1) + '" style="margin-top:8px">الفصل اللي بعده ←</button>';
    return h;
  }

  /* ===== أدوات الدليل: مصادر الفصول · CAPA · التقرير الشهري · طباعة الدليل ===== */
  function gsrc() { var b = blob(); return b.guideSrc || (b.guideSrc = {}); }
  function capaList() { var b = blob(); return b.capa || (b.capa = []); }
  function saveBlob() { try { save(blob()); } catch (e) {} }
  function goScreen(id) { try { if (window.__ipcGo) { window.__ipcGo(id); window.scrollTo(0, 0); return true; } } catch (e) {} return false; }
  function srcBlock(i) {
    var s = gsrc()[i] || {};
    return '<div class="ht-sec"><h3>مصدر الفصل من الدليل الوطني</h3>' +
      '<div class="ht-note">اكتب المرجع والصفحة اللي الفصل ده متبني عليه. الفصل مالوش مصدر لحد ما يتكتب هنا.</div>' +
      '<input class="ht-sel" id="htSrcLbl" placeholder="مثال: الدليل القومي لمكافحة العدوى 2020 — الجزء الأول، ص 12" value="' + esc(s.label || '') + '">' +
      '<input class="ht-sel" id="htSrcUrl" placeholder="رابط (اختياري)" value="' + esc(s.url || '') + '" style="margin-top:6px">' +
      '<button type="button" class="btn" data-ht-src="' + i + '" style="width:100%;margin-top:8px;min-height:46px">حفظ المصدر</button>' +
      (s.label ? '<div class="ht-note" style="margin-top:6px">المصدر الحالي: ' + esc(s.label) + '</div>' : '<div class="ht-note" style="margin-top:6px;color:#8a5b06">مفيش مصدر متسجل للفصل ده.</div>') +
      '</div>';
  }
  function capaForm(refLabel) {
    return '<div class="ht-sec"><h3>خطة تصحيحية (CAPA)</h3>' +
      '<div class="ht-note">' + (refLabel ? ('مرتبطة بـ: ' + esc(refLabel)) : 'مش مرتبطة بمرور — اكتب المرجع في الخانة.') + '</div>' +
      '<input class="ht-sel" id="capaRef" placeholder="مرجع (رقم المرور أو التاريخ)" value="' + esc(refLabel || '') + '">' +
      '<input class="ht-sel" id="capaProblem" placeholder="المشكلة اللي اتلقطت" style="margin-top:6px">' +
      '<input class="ht-sel" id="capaAction" placeholder="الإجراء التصحيحي" style="margin-top:6px">' +
      '<input class="ht-sel" id="capaOwner" placeholder="المسؤول" style="margin-top:6px">' +
      '<input class="ht-sel" id="capaDue" type="date" style="margin-top:6px">' +
      '<button type="button" class="btn btn-primary" data-ht-capa="1" style="width:100%;margin-top:8px;min-height:46px">أضف الخطة</button></div>';
  }
  function capaRows() {
    var list = capaList();
    if (!list.length) return '<div class="ht-note">مفيش خطط تصحيحية مسجلة.</div>';
    var h = '';
    list.slice().reverse().forEach(function (c) {
      h += '<div class="ht-day' + (c.closed ? ' done' : '') + '">' +
        '<span class="d"><b>' + esc(c.problem || 'بدون وصف') + '</b><small>' + esc(c.action || '') +
        (c.owner ? ' · ' + esc(c.owner) : '') + (c.due ? ' · يستحق ' + esc(c.due) : '') + (c.ref ? ' · مرجع ' + esc(c.ref) : '') + '</small></span>' +
        '<button type="button" class="btn small" data-ht-capaclose="' + esc(c.id) + '" style="min-height:40px">' + (c.closed ? 'أعد فتحها' : 'اقفلها') + '</button></div>';
    });
    return h;
  }
  /* تقرير الشهر: بيتجمع من اللي على الجهاز — مرورات · تدريب · محاولات امتحانات */
  function monthData() {
    function blobOf(k) { try { return (window.IPCStore && IPCStore.getBlob) ? IPCStore.getBlob(k) : null; } catch (e) { return null; } }
    var out = { rounds: 0, roundsAvg: null, trainees: 0, done: 0, attempts: 0, attemptsAvg: null, capa: 0, capaOpen: 0 };
    try {
      var r = blobOf('rounds') || {};
      var rl = Array.isArray(r.rounds) ? r.rounds : (Array.isArray(r.list) ? r.list : []);
      out.rounds = rl.length;
      var ps = rl.map(function (x) { return typeof x.pct === 'number' ? x.pct : null; }).filter(function (x) { return x != null; });
      if (ps.length) out.roundsAvg = Math.round(ps.reduce(function (a, b) { return a + b; }, 0) / ps.length * 10) / 10;
    } catch (e) {}
    try {
      var t = blobOf('training') || {};
      var tr = Array.isArray(t.trainees) ? t.trainees : [];
      out.trainees = tr.length;
      out.done = tr.filter(function (x) { return x && x.t && x.t.a && x.t.b && x.t.c; }).length;
    } catch (e) {}
    try {
      var e2 = blobOf('exam') || {};
      var at = Array.isArray(e2.attempts) ? e2.attempts : [];
      out.attempts = at.length;
      var ap = at.map(function (x) { return typeof x.pct === 'number' ? x.pct : null; }).filter(function (x) { return x != null; });
      if (ap.length) out.attemptsAvg = Math.round(ap.reduce(function (a, b) { return a + b; }, 0) / ap.length * 10) / 10;
    } catch (e) {}
    var cl = capaList();
    out.capa = cl.length; out.capaOpen = cl.filter(function (c) { return !c.closed; }).length;
    return out;
  }
  function printMonthly() {
    var m = monthData();
    var d = new Date();
    var html = '<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>التقرير الشهري — مكافحة العدوى</title>' +
      '<style>@page{size:A4;margin:14mm}body{font-family:Tahoma,Arial,sans-serif;color:#111}h1{font-size:16px;text-align:center}' +
      'table{width:100%;border-collapse:collapse;font-size:12px;margin-top:10px}th,td{border:1px solid #444;padding:6px}th{background:#eee;text-align:right}' +
      '.n{font-weight:800}.f{margin-top:16px;font-size:11px;color:#444}</style></head><body>' +
      '<h1>التقرير الشهري لمكافحة العدوى — ' + (d.getMonth() + 1) + '/' + d.getFullYear() + '</h1>' +
      '<table><thead><tr><th>البند</th><th>القيمة</th></tr></thead><tbody>' +
      '<tr><td>عدد المرورات المسجلة</td><td class="n">' + m.rounds + '</td></tr>' +
      '<tr><td>متوسط نسبة الالتزام في المرورات</td><td class="n">' + (m.roundsAvg == null ? '—' : m.roundsAvg + '٪') + '</td></tr>' +
      '<tr><td>عدد المتدربين في السجل</td><td class="n">' + m.trainees + '</td></tr>' +
      '<tr><td>اللي أتموا التدريب</td><td class="n">' + m.done + '</td></tr>' +
      '<tr><td>محاولات الامتحانات</td><td class="n">' + m.attempts + '</td></tr>' +
      '<tr><td>متوسط نتائج الامتحانات</td><td class="n">' + (m.attemptsAvg == null ? '—' : m.attemptsAvg + '٪') + '</td></tr>' +
      '<tr><td>خطط CAPA (مفتوحة / الكل)</td><td class="n">' + m.capaOpen + ' / ' + m.capa + '</td></tr>' +
      '</tbody></table>' +
      '<div class="f">التقرير ده متولّد من بيانات التطبيق على الجهاز. اللي مالهوش بيانات مكتوب عنده «—» ومش صفر.</div>' +
      '</body></html>';
    var w = window.open('', '_blank');
    if (!w) { alert('المتصفح منع فتح نافذة الطباعة.'); return; }
    w.document.open(); w.document.write(html); w.document.close();
    setTimeout(function () { try { w.focus(); w.print(); } catch (e) {} }, 350);
  }
  function printGuide() {
    var src = gsrc();
    var html = '<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>دليل رئيس فريق مكافحة العدوى</title>' +
      '<style>@page{size:A4;margin:14mm}body{font-family:Tahoma,Arial,sans-serif;color:#111;font-size:12px;line-height:1.7}' +
      'h1{font-size:17px;text-align:center}h2{font-size:14px;margin:14px 0 6px;border-bottom:1px solid #999;padding-bottom:3px}' +
      'h3{font-size:12.5px;margin:8px 0 3px}p{margin:4px 0}ul,ol{margin:4px 18px;padding:0}' +
      'table{width:100%;border-collapse:collapse;font-size:11px;margin:6px 0}th,td{border:1px solid #555;padding:4px}' +
      '.draft{border:1px solid #b8860b;background:#fffbe8;padding:6px;font-size:11px;margin-bottom:10px}' +
      '.src{font-size:10.5px;color:#444;margin:2px 0 8px}</style></head><body>' +
      '<div class="draft">مسودة عمل داخلية — غير مُتحقَّق منها. راجعها مع لجنة مكافحة العدوى قبل الاعتماد.</div>' +
      '<h1>دليل رئيس فريق مكافحة العدوى</h1>';
    (D.chapters || []).forEach(function (c, ci) {
      html += '<h2>' + esc(c.title) + '</h2>';
      var s = src[ci] || {};
      html += '<div class="src">المصدر: ' + esc(s.label || 'مش متسجل') + '</div>';
      (c.blocks || []).forEach(function (b) {
        if (b.t === 'h3') html += '<h3>' + esc(b.x) + '</h3>';
        else if (b.t === 'p' || b.t === 'b') html += '<p>' + esc(b.x) + '</p>';
        else if (b.t === 'formula') html += '<p><b>' + esc(b.x) + '</b></p>';
        else if (b.t === 'ul') html += '<ul>' + b.items.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>';
        else if (b.t === 'ol') html += '<ol>' + b.items.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ol>';
        else if (b.t === 'table') html += '<table><thead><tr>' + b.head.map(function (x) { return '<th>' + esc(x) + '</th>'; }).join('') + '</tr></thead><tbody>' +
          b.rows.map(function (r) { return '<tr>' + r.map(function (x) { return '<td>' + esc(x) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table>';
      });
    });
    html += '</body></html>';
    var w = window.open('', '_blank');
    if (!w) { alert('المتصفح منع فتح النافذة.'); return; }
    w.document.open(); w.document.write(html); w.document.close();
    setTimeout(function () { try { w.focus(); w.print(); } catch (e) {} }, 350);
  }
  /* أزرار الفصل: كل فصل بيوصّل للتاب اللي بيخصه */
  function chapterActions(i) {
    var h = '<div class="ht-sec"><h3>تنفيذ من هنا</h3>';
    if (i === 3) {
      h += '<button type="button" class="btn btn-primary" data-ht-go="rounds" style="width:100%;min-height:48px">ابدأ مرور</button>' +
        '<div class="ht-note" style="margin-top:6px">بيفتح شاشة المرورات ويسجّل النتيجة هناك — نفس بيانات المرور اللي التقرير الشهري بيقراها.</div>' +
        '<button type="button" class="btn" data-ht-capaopen="1" style="width:100%;margin-top:8px;min-height:46px">سجّل خطة تصحيحية من المرور</button>';
    } else if (i === 4) {
      h += '<button type="button" class="btn btn-primary" data-ht-go="surveillance" style="width:100%;min-height:48px">افتح شاشة الترصد</button>' +
        '<div class="ht-note" style="margin-top:6px">الترصد وتسجيل الحالات واستهلاك المضادات في تاب «المتابعة والنتائج».</div>';
    } else if (i === 5) {
      h += '<button type="button" class="btn btn-primary" data-ht-go="surveillance" style="width:100%;min-height:48px">افتح الترصد والتحقيقات</button>' +
        '<button type="button" class="btn" data-ht-capaopen="1" style="width:100%;margin-top:8px;min-height:46px">سجّل خطة تصحيحية للتفشي</button>';
    } else if (i === 6) {
      h += capaForm('') + '<div style="margin-top:8px">' + capaRows() + '</div>';
    } else if (i === 7) {
      h += '<button type="button" class="btn btn-primary" data-ht-monthly="1" style="width:100%;min-height:48px">توليد التقرير الشهري</button>' +
        '<div class="ht-note" style="margin-top:6px">بيتولّد من بيانات الجهاز: المرورات · المتدربين واللي أتموا · محاولات الامتحانات · خطط CAPA. اللي مالهوش بيانات بيتكتب «—».</div>';
    } else {
      h += '<div class="ht-note">مفيش إجراء تنفيذي في الفصل ده — المرجع والمحتوى بس.</div>';
    }
    h += '</div>';
    return h;
  }

  /* ===== النماذج ===== */
  function formLabelOf(n) {
    var map = { 1: 'المرور والتدقيق', 2: 'الترصد والتحقيق', 3: 'الترصد والتحقيق', 4: 'المرور والتدقيق', 5: 'الإجراءات التصحيحية', 6: 'الإجراءات التصحيحية', 7: 'الاجتماعات والمتابعة', 8: 'المؤشرات', 9: 'السلامة المهنية', 10: 'الاجتماعات والمتابعة', 11: 'التدريب', 12: 'المخازن والجودة' };
    return map[n] || '';
  }
  function formsList() {
    var b = blob();
    var h = draftBox();
    h += '<div class="ht-h">النماذج التشغيلية (12)</div>';
    h += '<div class="ht-note">تعبّيها على الشاشة، بتتحفظ على الجهاز، وبتطبعها A4. كل نموذج مفتوح كمان من القسم اللي بيخصه.</div>';
    D.forms.forEach(function (f) {
      var saved = b.forms['f' + f.n];
      h += '<button type="button" class="ht-ch" data-ht-form="' + f.n + '"><span class="n">' + f.n + '</span>' +
        '<span class="t"><b>' + esc(f.title) + '</b><small>' + esc(formLabelOf(f.n)) + (saved && saved.at ? ' · اتحفظ ' + fmt(saved.at) : ' · فاضي') + '</small></span></button>';
    });
    return h;
  }
  function formView(n) {
    var f = formByN(n);
    if (!f) return '<div class="empty">النموذج مش موجود.</div>';
    var b = blob();
    var rec = b.forms['f' + n] || { v: {}, tbl: {}, at: 0 };
    if (!rec.v) rec.v = {};
    if (!rec.tbl) rec.tbl = {};
    var seeded = false;
    var h = '<button type="button" class="ht-back" data-ht-forms="1">→ كل النماذج</button>';
    h += draftBox();
    h += '<div class="ht-h">نموذج ' + n + ': ' + esc(f.title) + '</div>';
    var fi = 0;
    (f.blocks || []).forEach(function (bl, bi) {
      if (bl.t === 'label') h += '<div class="ht-lab">' + esc(bl.x) + '</div>';
      else if (bl.t === 'field') {
        var k = 'f' + bi, val = rec.v[k] == null ? '' : rec.v[k];
        h += '<div class="ht-fld"><label for="ht-' + k + '">' + esc(bl.l) + '</label>' +
          (String(bl.l).length > 34 || /وصف|ملاحظ|أسباب|الإجراء المطلوب/.test(bl.l)
            ? '<textarea id="ht-' + k + '" data-ht-f="' + k + '" placeholder="' + esc(bl.ph || '') + '">' + esc(val) + '</textarea>'
            : '<input id="ht-' + k + '" type="text" data-ht-f="' + k + '" value="' + esc(val) + '" placeholder="' + esc(bl.ph || '') + '" autocomplete="off">') +
          '</div>';
        fi++;
      } else if (bl.t === 'table') {
        var ti = 't' + bi;
        var rows = rec.tbl[ti];
        if (!Array.isArray(rows) || !rows.length) {
          rows = [];
          for (var r = 0; r < (bl.rows || 2); r++) { var e = []; for (var c = 0; c < bl.head.length; c++) e.push(''); rows.push(e); }
          rec.tbl[ti] = rows; seeded = true;
        }
        h += '<div class="ht-tblwrap" style="overflow-x:auto"><table class="ht-tbl"><thead><tr>' +
          bl.head.map(function (x) { return '<th>' + inline(x) + '</th>'; }).join('') + '</tr></thead><tbody>' +
          rows.map(function (row, ri) {
            return '<tr>' + bl.head.map(function (_, ci) {
              var ck = ti + '_' + ri + '_' + ci;
              return '<td><input type="text" data-ht-c="' + ck + '" value="' + esc(row[ci] == null ? '' : row[ci]) + '" autocomplete="off"></td>';
            }).join('') + '</tr>';
          }).join('') + '</tbody></table></div>' +
          '<button type="button" class="ht-row-add" data-ht-addrow="' + ti + '">＋ سطر جديد</button>';
      } else if (bl.t === 'note') h += '<div class="ht-note">' + inline(bl.x) + '</div>';
    });
    h += '<div class="ht-btns">' +
      '<button type="button" class="btn btn-primary" data-ht-print="' + n + '">طباعة A4</button>' +
      '<button type="button" class="btn" data-ht-clear="' + n + '">تفريغ النموذج</button></div>';
    h += '<div class="ht-note">' + (rec.at ? 'آخر حفظ: ' + fmt(rec.at) + ' — بيتحفظ تلقائي على الجهاز.' : 'لسه فاضي. اللي هتكتبه بيتحفظ تلقائي على الجهاز.') + '</div>';
    if (seeded) { b.forms['f' + n] = rec; save(b); }
    return h;
  }

  /* ===== البرنامج التأهيلي ===== */
  function progView() {
    var tid = curTid();
    var a = trainees();
    var h = draftBox();
    h += '<div class="ht-h">البرنامج التأهيلي — 30 يوم</div>';
    h += '<div class="ht-note">' + esc(D.programme.duration || '') + '</div>';
    if (!a.length) {
      h += '<div class="card"><b>مفيش متدرب مسجّل.</b><div class="ht-note">سجّل المتدرب الأول في نصف التدريب (السجل)، وبعدها التقدم هنا بيتسجل على اسمه.</div>' +
        '<button type="button" class="btn btn-primary" data-ht-goto="training" style="width:100%;min-height:48px">افتح سجل المتدربين</button></div>';
      return h;
    }
    h += '<div class="ht-lab">المتدرب</div><select class="ht-sel" id="htTid">' + a.map(function (t) {
      return '<option value="' + esc(t.id) + '"' + (t.id === tid ? ' selected' : '') + '>' + esc(t.name) + (t.dept ? ' · ' + esc(t.dept) : '') + '</option>';
    }).join('') + '</select>';
    var p = progOf(tid);
    function info(d) {
      try { return (window.IPCTraining && IPCTraining.prepInfo) ? IPCTraining.prepInfo(tid, d) : null; } catch (e) { return null; }
    }
    var days = D.programme.days || [], done = 0, linked = 0;
    days.forEach(function (d) { var i = info(d.d); if (i && i.unit) { linked++; if (i.done) done++; } else if (p[d.d]) done++; });
    var tot = days.length || 30;
    h += '<div class="ht-tot"><span>خلص ' + done + ' من ' + tot + ' يوم</span><span>' + pctTxt(pct(done, tot)) + '</span></div>';
    h += '<div class="ht-bar"><i style="width:' + pct(done, tot) + '%"></i></div>';
    h += '<div class="ht-note" style="margin-top:8px">' + linked + ' يوم مربوط بوحدة من وحدات التدريب وبيتعلّم «خلص» لما الوحدة تخلص لوحدها. الباقي (' + (tot - linked) + ') بيتعلّم يدوي.</div>';
    days.forEach(function (d) {
      var i = info(d.d);
      if (i && i.unit) {
        h += '<div class="ht-day' + (i.done ? ' done' : '') + '">' +
          '<span class="d"><b>يوم ' + d.d + ' · ' + esc(d.topic) + '</b><small>' + esc(d.task) + '</small>' +
          '<button type="button" class="btn small" data-ht-unit="' + esc(i.unit) + '" style="margin-top:6px;min-height:40px">وحدة ' + esc(i.unitTitle) + '</button>' +
          '</span><em style="font-weight:800">' + (i.done ? '✓ خلص' : 'ناقص') + '</em></div>';
        return;
      }
      var on = !!p[d.d];
      h += '<label class="ht-day' + (on ? ' done' : '') + '"><input type="checkbox" data-ht-day="' + d.d + '"' + (on ? ' checked' : '') + '>' +
        '<span class="d"><b>يوم ' + d.d + ' · ' + esc(d.topic) + '</b><small>' + esc(d.task) + '</small>' +
        (on ? '<em>تم ' + fmt(p[d.d]) + '</em>' : '') + '</span></label>';
    });

    /* ورقة التقييم */
    h += '<div class="ht-sec"><h3>ورقة تقييم المتدرب (100 درجة)</h3>';
    var rb = blob().rubric[tid] || {};
    var total = 0;
    (D.programme.assessment || []).forEach(function (el, i) {
      var v = rb['e' + i] == null ? '' : rb['e' + i];
      total += Number(v) || 0;
      h += '<div class="ht-rub"><span>' + esc(el.element) + '</span>' +
        '<input type="number" min="0" max="' + el.score + '" step="1" data-ht-rub="e' + i + '" value="' + esc(v) + '" inputmode="numeric">' +
        '<small>من ' + el.score + '</small></div>';
    });
    h += '<div class="ht-tot"><span>الإجمالي</span><span>' + total + ' من 100</span></div>';
    var anyScore = false;
    (D.programme.assessment || []).forEach(function (el, i) { if (rb['e' + i] != null && rb['e' + i] !== '') anyScore = true; });
    h += '<div class="ht-note" id="htRubMark" style="font-weight:700">' + markHTML(total, anyScore) + '</div>';
    if (D.programme.assessmentNote) h += '<div class="ht-note">' + esc(D.programme.assessmentNote) + '</div>';
    h += '<div class="ht-fld"><label for="htRubVerdict">النتيجة</label><select class="ht-sel" id="htRubVerdict" data-ht-verdict="1">' +
      ['', 'كفء', 'يحتاج تدريبًا إضافيًا', 'يحتاج إعادة تقييم'].map(function (o) {
        return '<option value="' + esc(o) + '"' + ((rb.verdict || '') === o ? ' selected' : '') + '>' + (o || '— لسه') + '</option>';
      }).join('') + '</select></div>';
    h += '<div class="ht-fld"><label for="htRubNote">ملاحظات التقييم</label><textarea id="htRubNote" data-ht-rubnote="1">' + esc(rb.note || '') + '</textarea></div>';
    h += '<div class="ht-btns"><button type="button" class="btn" data-ht-printrub="1">طباعة ورقة التقييم</button></div></div>';

    /* مشروع التخرج + المتابعة */
    var pj = blob().project[tid] || {};
    h += '<div class="ht-sec"><h3>مشروع التخرج المصغر</h3>';
    if (D.programme.project && D.programme.project.intro) h += '<div class="ht-p">' + inline(D.programme.project.intro) + '</div>';
    (D.programme.project && D.programme.project.steps || []).forEach(function (s, i) {
      var on = !!pj['s' + i];
      h += '<label class="ht-day' + (on ? ' done' : '') + '"><input type="checkbox" data-ht-proj="s' + i + '"' + (on ? ' checked' : '') + '>' +
        '<span class="d"><b>' + (i + 1) + '. ' + esc(s) + '</b></span></label>';
    });
    h += '</div>';
    h += '<div class="ht-sec"><h3>متابعة بعد التدريب — 90 يوم</h3>';
    (D.programme.followup || []).forEach(function (x, i) {
      var on = !!pj['f' + i];
      h += '<label class="ht-day' + (on ? ' done' : '') + '"><input type="checkbox" data-ht-proj="f' + i + '"' + (on ? ' checked' : '') + '>' +
        '<span class="d"><b>' + esc(x.period) + '</b><small>' + esc(x.task) + '</small></span></label>';
    });
    h += '</div>';
    return h;
  }

  /* ===== حد النجاح (60٪) ===== */
  function markHTML(total, any) {
    if (!any) return '<span style="color:#6b7f88;font-weight:400">حد النجاح 60٪ من 100 — لسه مفيش درجات.</span>';
    var passed = total >= 60;
    return '<span style="color:' + (passed ? '#1b7a4b' : '#a8620a') + '">' +
      (passed ? ('عدّى حد النجاح (' + total + '٪ من 100 · الحد 60٪)') : ('أقل من حد النجاح (' + total + '٪ من 100 · الحد 60٪)')) + '</span>';
  }

  /* ===== اسم المنشأة المسجّلة في التطبيق ===== */
  /* الملحق بيتعرض باسم المنشأة اللي التطبيق شايفها، مش بالاسم المكتوب جوه الملف. */
  function facilityName(cb) {
    var m = (window.IPCCloud && window.IPCCloud.member) ? window.IPCCloud.member() : null;
    var nm = (m && m.facilityName) ? String(m.facilityName).trim() : '';
    if (nm) { cb(nm); return; }
    hospName(function (hn) { cb(String(hn || '').trim() || 'المستشفى'); });
  }

  /* ===== ملحق ICMS ===== */
  function icmsPage() {
    var M = window.HT_ICMS;
    if (!M) return '<div class="ht-note">الملحق مش محمّل.</div>';
    /* {f} = اسم المنشأة المسجّلة في التطبيق — بيتحط بعد ما نقراه */
    function facTxt(s) { return esc(s).replace(/\{f\}/g, '<b class="ht-fac">…</b>'); }
    var h = draftBox();
    h += '<div class="ht-h">' + esc(M.title) + '</div>';
    h += '<div class="ht-note">الاسم اللي تحت هو اسم المنشأة المسجّلة في التطبيق، مش الاسم اللي جوه الملف الأصلي.</div>';
    h += '<div class="ht-tot" style="justify-content:center"><span id="htIcmsFac">—</span></div>';
    (M.intro || []).forEach(function (p) { h += '<div class="ht-p">' + facTxt(p) + '</div>'; });
    (M.sections || []).forEach(function (s) {
      h += '<div class="ht-sec"><h3>' + esc(s.h) + '</h3>';
      (s.blocks || []).forEach(function (b) {
        if (b.t === 'p') h += '<div class="ht-p">' + facTxt(b.x) + '</div>';
        else if (b.t === 'note') h += '<div class="ht-note">' + facTxt(b.x) + '</div>';
        else if (b.t === 'ul') h += '<ul class="ht-ul">' + b.items.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>';
        else if (b.t === 'ol') h += '<ol class="ht-ol">' + b.items.map(function (it) {
          return '<li>' + (it.b ? '<b>' + esc(it.b) + ':</b> ' : '') + facTxt(it.x) + '</li>';
        }).join('') + '</ol>';
        else if (b.t === 'tbl') h += '<table class="ht-tbl"><thead><tr>' + b.head.map(function (x) { return '<th>' + esc(x) + '</th>'; }).join('') + '</tr></thead><tbody>' +
          b.rows.map(function (r) { return '<tr>' + r.map(function (c) { return '<td>' + esc(c) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table>';
        else if (b.t === 'kpi') h += '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:0 0 10px">' +
          b.items.map(function (k) {
            return '<div style="background:#f2f6f6;border-radius:12px;padding:10px 11px;text-align:center">' +
              '<div style="font-size:11px;color:#6b7f88">' + esc(k.l) + '</div>' +
              '<div style="font-size:22px;font-weight:800;color:' + esc(k.c || '#1f5d68') + ';line-height:1.3">' + esc(k.v) + '</div>' +
              '<div style="font-size:10.5px;color:#6b7f88">' + esc(k.s || '') + '</div></div>';
          }).join('') + '</div>';
      });
      h += '</div>';
    });
    setTimeout(function () {
      var el = $('htIcmsFac');
      facilityName(function (nm) {
        if (el) el.textContent = nm;
        var slots = document.querySelectorAll('#htRoot .ht-fac');
        for (var i = 0; i < slots.length; i++) slots[i].textContent = nm;
      });
    }, 0);
    return h;
  }

  /* ===== الرسم ===== */
  function render() {
    css();
    var r = $('htRoot');
    if (!r) return;
    var h = '<div class="ht-wrap">' + tabs();
    if (state.tab === 'guide') h += (state.ch >= 0 ? chapterView(state.ch) : guideList());
    else if (state.tab === 'forms') h += (state.form ? formView(state.form) : formsList());
    else if (state.tab === 'icms') h += icmsPage();
    else h += progView();
    h += '</div>';
    r.innerHTML = h;
  }

  /* ===== أحداث ===== */
  function setTab(t) { state.tab = t; if (t !== 'guide') state.ch = -1; if (t !== 'forms') state.form = 0; render(); }

  function onInput(e) {
    var t = e.target;
    if (!t) return;
    var b = blob();
    if (t.getAttribute && t.getAttribute('data-ht-f') != null && state.form) {
      var k = t.getAttribute('data-ht-f');
      var rec = b.forms['f' + state.form] || { v: {}, tbl: {} };
      rec.v = rec.v || {}; rec.v[k] = t.value; rec.at = Date.now();
      b.forms['f' + state.form] = rec; save(b); return;
    }
    if (t.getAttribute && t.getAttribute('data-ht-c') != null && state.form) {
      var ck = t.getAttribute('data-ht-c').split('_');
      var ti = ck[0], ri = +ck[1], ci = +ck[2];
      var rec2 = b.forms['f' + state.form] || { v: {}, tbl: {} };
      rec2.tbl = rec2.tbl || {};
      var rows = rec2.tbl[ti] || [];
      if (!rows[ri]) rows[ri] = [];
      rows[ri][ci] = t.value;
      rec2.tbl[ti] = rows; rec2.at = Date.now();
      b.forms['f' + state.form] = rec2; save(b); return;
    }
    if (t.getAttribute && t.getAttribute('data-ht-rub') != null) {
      var tid = curTid(); if (!tid) return;
      var rr = b.rubric[tid] || {};
      var idx = +t.getAttribute('data-ht-rub').replace('e', '');
      var max = (D.programme.assessment[idx] || {}).score || 100;
      var v = t.value === '' ? '' : Math.max(0, Math.min(max, Number(t.value) || 0));
      rr['e' + idx] = v;
      b.rubric[tid] = rr; save(b);
      var totEl = document.querySelector('.ht-tot');
      var sum = 0;
      Object.keys(rr).forEach(function (k2) { if (k2.indexOf('e') === 0) sum += Number(rr[k2]) || 0; });
      var tot2 = document.querySelectorAll('.ht-tot');
      if (tot2.length) tot2[tot2.length - 1].innerHTML = '<span>الإجمالي</span><span>' + sum + ' من 100</span>';
      var mk = $('htRubMark');
      if (mk) mk.innerHTML = markHTML(sum, true);
      return;
    }
    if (t.getAttribute && t.getAttribute('data-ht-verdict') != null) {
      var tid2 = curTid(); if (!tid2) return;
      var r2 = b.rubric[tid2] || {}; r2.verdict = t.value; b.rubric[tid2] = r2; save(b); return;
    }
    if (t.getAttribute && t.getAttribute('data-ht-rubnote') != null) {
      var tid3 = curTid(); if (!tid3) return;
      var r3 = b.rubric[tid3] || {}; r3.note = t.value; b.rubric[tid3] = r3; save(b); return;
    }
  }

  function onChange(e) {
    var t = e.target;
    if (!t || !t.getAttribute) return;
    var b = blob();
    if (t.id === 'htTid') { state.tid = t.value; render(); return; }
    var unitBtn = t.closest('[data-ht-unit]');
    if (unitBtn) {
      try { if (window.IPCTraining && IPCTraining.openUnit) IPCTraining.openUnit(unitBtn.getAttribute('data-ht-unit')); } catch (e) {}
      return;
    }
    if (t.getAttribute('data-ht-day') != null) {
      var tid = curTid(); if (!tid) return;
      var d = t.getAttribute('data-ht-day');
      var p = b.prog[tid] || {};
      if (t.checked) p[d] = Date.now(); else delete p[d];
      b.prog[tid] = p; save(b); render(); return;
    }
    if (t.getAttribute('data-ht-proj') != null) {
      var tid2 = curTid(); if (!tid2) return;
      var k = t.getAttribute('data-ht-proj');
      var pj = b.project[tid2] || {};
      if (t.checked) pj[k] = Date.now(); else delete pj[k];
      b.project[tid2] = pj; save(b); render(); return;
    }
  }

  function onClick(e) {
    var t = e.target;
    if (!t || !t.closest) return;
    var goBtn = t.closest('[data-ht-go]');
    if (goBtn) { goScreen(goBtn.getAttribute('data-ht-go')); return; }
    var pg = t.closest('[data-ht-printguide]');
    if (pg) { printGuide(); return; }
    var mo = t.closest('[data-ht-monthly]');
    if (mo) { printMonthly(); return; }
    var co = t.closest('[data-ht-capaopen]');
    if (co) { state.capaOpen = !state.capaOpen; render(); return; }
    var cadd = t.closest('[data-ht-capa]');
    if (cadd) {
      var v = function (id) { var e = document.getElementById(id); return e ? String(e.value || '').trim() : ''; };
      var prob = v('capaProblem');
      if (!prob) { alert('اكتب المشكلة الأول.'); return; }
      var bca = blob(); if (!bca.capa) bca.capa = [];
      bca.capa.push({ id: 'c' + Date.now().toString(36), at: Date.now(), ref: v('capaRef'), problem: prob,
        action: v('capaAction'), owner: v('capaOwner'), due: v('capaDue'), closed: false });
      save(bca); render(); return;
    }
    var ccl = t.closest('[data-ht-capaclose]');
    if (ccl) {
      var cid = ccl.getAttribute('data-ht-capaclose');
      var bcl = blob(); if (!bcl.capa) bcl.capa = [];
      bcl.capa.forEach(function (c) { if (c.id === cid) c.closed = !c.closed; });
      save(bcl); render(); return;
    }
    var srcBtn = t.closest('[data-ht-src]');
    if (srcBtn) {
      var si = srcBtn.getAttribute('data-ht-src');
      var l = document.getElementById('htSrcLbl'), u = document.getElementById('htSrcUrl');
      var bsr = blob(); if (!bsr.guideSrc) bsr.guideSrc = {};
      bsr.guideSrc[si] = { label: l ? l.value.trim() : '', url: u ? u.value.trim() : '' };
      save(bsr); render(); return;
    }
    var tab = t.closest('[data-ht-tab]');
    if (tab) { setTab(tab.getAttribute('data-ht-tab')); window.scrollTo(0, 0); return; }
    var ch = t.closest('[data-ht-ch]');
    if (ch) {
      var i = +ch.getAttribute('data-ht-ch');
      if (i < 0) { state.ch = -1; state.tab = 'guide'; } else state.ch = i;
      render(); window.scrollTo(0, 0); return;
    }
    var f = t.closest('[data-ht-form]');
    if (f) { state.tab = 'forms'; state.form = +f.getAttribute('data-ht-form'); show(); return; }
    if (t.closest('[data-ht-forms]')) { state.tab = 'forms'; state.form = 0; render(); window.scrollTo(0, 0); return; }
    var ar = t.closest('[data-ht-addrow]');
    if (ar && state.form) {
      var b = blob();
      var rec = b.forms['f' + state.form] || { v: {}, tbl: {} };
      rec.tbl = rec.tbl || {};
      var ti = ar.getAttribute('data-ht-addrow');
      var form = formByN(state.form);
      var tbl = null;
      (form.blocks || []).forEach(function (bl, bi) { if (bl.t === 'table' && ('t' + bi) === ti) tbl = bl; });
      var rows = rec.tbl[ti] || [];
      var row = []; for (var c = 0; c < (tbl ? tbl.head.length : 1); c++) row.push('');
      rows.push(row); rec.tbl[ti] = rows; rec.at = Date.now();
      b.forms['f' + state.form] = rec; save(b); render(); return;
    }
    var pr = t.closest('[data-ht-print]');
    if (pr) { printForm(+pr.getAttribute('data-ht-print')); return; }
    var prr = t.closest('[data-ht-printrub]');
    if (prr) { printRubric(); return; }
    var cl = t.closest('[data-ht-clear]');
    if (cl) {
      var n = +cl.getAttribute('data-ht-clear');
      var b2 = blob();
      delete b2.forms['f' + n]; save(b2); render(); return;
    }
    var gt = t.closest('[data-ht-goto]');
    if (gt) {
      var scr = gt.getAttribute('data-ht-goto');
      var btn = document.querySelector('#tabs button[data-screen="' + scr + '"]');
      if (btn) btn.click();
      return;
    }
  }

  /* ===== الطباعة A4 ===== */
  function paperCSS() {
    return '@page{size:A4 portrait;margin:11mm 12mm}' +
      'body{font-family:"Cairo",Tahoma,Arial,sans-serif;color:#16323c;margin:0;direction:rtl}' +
      '.hdr{text-align:center;border-bottom:1.6px solid #16323c;padding-bottom:2mm;margin-bottom:3mm}' +
      '.hosp{font-size:13pt;font-weight:700}.ttl{font-size:11pt;font-weight:700;margin-top:1mm}' +
      '.sub{font-size:8pt;color:#5a6f78;margin-top:1mm}' +
      '.fld{display:flex;gap:2mm;font-size:9.5pt;margin-bottom:2mm;align-items:baseline}' +
      '.fld .l{min-width:38mm;font-weight:600;color:#1f5d68}' +
      '.fld .v{flex:1;border-bottom:1px dotted #9fb3bd;padding-bottom:0.6mm;min-height:4mm}' +
      '.lab{font-size:10pt;font-weight:700;color:#1f5d68;margin:3mm 0 1.5mm}' +
      'table{width:100%;border-collapse:collapse;margin-bottom:3mm}' +
      'th,td{border:1px solid #9fb3bd;padding:1.6mm 2mm;font-size:8.6pt;text-align:right;line-height:1.45}' +
      'th{background:#eef3f5;font-size:8.4pt}' +
      'td{height:7mm}' +
      '.note{font-size:8pt;color:#5a6f78;margin-bottom:2mm}' +
      '.foot{font-size:7.5pt;color:#5f727a;text-align:center;margin-top:4mm;border-top:1px solid #cfd8d6;padding-top:1.5mm}';
  }
  function hospName(cb) {
    if (hosp) { cb(hosp); return; }
    fetch('./structure.json', { cache: 'default' }).then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { hosp = (j && j.hospital) || ''; cb(hosp); })
      .catch(function () { hosp = ''; cb(''); });
  }
  function openPrint(title, inner) {
    hospName(function (hn) {
      var html = '<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>' + esc(title) + '</title>' +
        '<style>' + paperCSS() + '</style></head><body>' +
        '<div class="hdr"><div class="hosp">' + esc(hn || '') + '</div><div class="ttl">' + esc(title) + '</div>' +
        '</div>' + inner +
        '<div class="foot">' + esc(hn || '') + ' — ' + esc(title) + '</div></body></html>';
      var w = window.open('', '_blank');
      if (!w) { alert('المتصفح منع فتح نافذة الطباعة. اسمح بالنوافذ المنبثقة وجرب تاني.'); return; }
      w.document.open(); w.document.write(html); w.document.close();
      setTimeout(function () { try { w.focus(); w.print(); } catch (e) {} }, 600);
    });
  }
  function printForm(n) {
    var f = formByN(n);
    if (!f) return;
    var rec = blob().forms['f' + n] || { v: {}, tbl: {} };
    var inner = '';
    (f.blocks || []).forEach(function (bl, bi) {
      if (bl.t === 'label') inner += '<div class="lab">' + esc(bl.x) + '</div>';
      else if (bl.t === 'field') {
        var v = rec.v && rec.v['f' + bi] != null ? rec.v['f' + bi] : '';
        inner += '<div class="fld"><span class="l">' + esc(bl.l) + '</span><span class="v">' + esc(v) + '</span></div>';
      } else if (bl.t === 'table') {
        var ti = 't' + bi;
        var rows = (rec.tbl && rec.tbl[ti]) || [];
        if (!rows.length) { rows = []; for (var r = 0; r < (bl.rows || 2); r++) { var e = []; for (var c = 0; c < bl.head.length; c++) e.push(''); rows.push(e); } }
        inner += '<table><thead><tr>' + bl.head.map(function (x) { return '<th>' + esc(x) + '</th>'; }).join('') + '</tr></thead><tbody>' +
          rows.map(function (row) { return '<tr>' + bl.head.map(function (_, ci) { return '<td>' + esc(row[ci] || '') + '</td>'; }).join('') + '</tr>'; }).join('') +
          '</tbody></table>';
      } else if (bl.t === 'note') inner += '<div class="note">' + esc(bl.x) + '</div>';
    });
    openPrint('نموذج ' + n + ': ' + f.title, inner);
  }
  function printRubric() {
    var tid = curTid();
    var t = traineeOf(tid);
    var rb = (blob().rubric[tid]) || {};
    var inner = '<div class="fld"><span class="l">المتدرب</span><span class="v">' + esc(t ? t.name : '') + '</span></div>' +
      '<div class="fld"><span class="l">القسم / الفئة</span><span class="v">' + esc(t ? ((t.dept || '') + ' ' + (t.category || '')) : '') + '</span></div>' +
      '<table><thead><tr><th>عنصر التقييم</th><th style="width:26mm">الدرجة</th><th style="width:22mm">من</th></tr></thead><tbody>' +
      (D.programme.assessment || []).map(function (el, i) {
        return '<tr><td>' + esc(el.element) + '</td><td>' + esc(rb['e' + i] == null ? '' : rb['e' + i]) + '</td><td>' + el.score + '</td></tr>';
      }).join('') +
      '<tr><th>الإجمالي</th><th>' + (function () { var s = 0; Object.keys(rb).forEach(function (k) { if (k.indexOf('e') === 0) s += Number(rb[k]) || 0; }); return s; })() + '</th><th>100</th></tr>' +
      '</tbody></table>' +
      '<div class="fld"><span class="l">النتيجة</span><span class="v">' + esc(rb.verdict || '') + '</span></div>' +
      '<div class="fld"><span class="l">ملاحظات</span><span class="v">' + esc(rb.note || '') + '</span></div>';
    openPrint('ورقة تقييم المتدرب', inner);
  }

  /* ===== شرائط النماذج داخل الأقسام ===== */
  function syncBars() {
    Object.keys(SEC).forEach(function (scr) {
      var sec = $('scr-' + scr);
      if (!sec) return;
      var bar = sec.querySelector('.ht-linkbar');
      if (!bar) {
        bar = document.createElement('div');
        bar.className = 'ht-linkbar';
        sec.insertBefore(bar, sec.firstChild);
      }
      bar.innerHTML = '<span class="ht-lb-t">نماذج جاهزة:</span>' + SEC[scr].map(function (n) {
        var f = formByN(n);
        return '<button type="button" class="chip-btn" data-ht-form="' + n + '">' + n + ' · ' + esc(f ? f.title : '') + '</button>';
      }).join('');
    });
  }

  /* ===== التنقل ===== */
  function show() {
    var btn = document.querySelector('#tabs button[data-screen="headteam"]');
    if (btn) btn.click();
    else render();
  }

  document.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || !t.closest) return;
    if (!t.closest('#htRoot') && !t.closest('.ht-linkbar')) return;
    onClick(e);
  }, true);
  document.addEventListener('input', onInput, true);
  document.addEventListener('change', onChange, true);

  return {
    open: function () { render(); window.scrollTo(0, 0); },
    openProg: function () { state.tab = 'prog'; show(); render(); window.scrollTo(0, 0); },
    openForm: function (n) { state.tab = 'forms'; state.form = +n; show(); render(); window.scrollTo(0, 0); },
    openGuide: function (i) { state.tab = 'guide'; state.ch = (i == null ? -1 : +i); show(); render(); window.scrollTo(0, 0); },
    progSummary: function (tid) { var d = progDone(tid), t = (D.programme.days || []).length || 30; return { done: d, total: t, pct: pct(d, t) }; },
    syncBars: syncBars
  };

})();
