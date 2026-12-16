/* IPC tracker — نموذج تقييم نظافة الأيدي طبقاً للاستراتيجية متعددة الوسائل (Multimodal Strategy)
   البنود منقولة حرفياً من النموذج الورقي الرسمي: 35 بند، 5 محاور، كل بند 0 / 1 / 2 / NA.
   NA بره المقام خالص. المحور اللي ملهوش مقام يظهر «—». */
window.IPCHandEval = (function () {
  'use strict';

  var SEC = [
    { t: 'وضع سياسة وتوفير الموارد اللازمة (System Change)', items: [
      'توجد سياسة لنظافة الأيدي يسهل الوصول إليها بواسطة مقدمي الخدمة الطبية',
      'توافر أحواض غسل الأيدي بمناطق رعاية المرضى وبأعداد مناسبة',
      'توافر مستلزمات غسل وتطهير الأيدي (الصابون/ مواد التجفيف/ بوفيدون أيودين) على الأحواض المخصصة وبكميات مناسبة تكفي حاجة العمل',
      'توافر مضخات مطهرات الأيدي الكحولية بمناطق رعاية المرضى وبكميات مناسبة تكفي حاجة العمل'
    ] },
    { t: 'تدريب مقدمي الخدمة الطبية (Training & Education)', items: [
      'يوجد برنامج تدريبي يتضمن تدريب مقدمي الخدمة الطبية على نظافة الأيدي عند بداية التعيين ومرة واحدة على الأقل سنوياً',
      'تم تدريب 100% من الأطباء على نظافة الأيدي',
      'تم تدريب 100% من التمريض/ الفنيين/ العمال على نظافة الأيدي',
      'يتم عقد اختبارات دورية لتقييم مدى دراية مقدمي الخدمة الطبية بإجراءات نظافة الأيدي مع التغذية المرتجعة',
      'جميع مقدمي الخدمة الطبية على دراية وعلم بإجراءات نظافة الأيدي'
    ] },
    { t: 'التقييم والتغذية المرتجعة (Evaluation & Feedback)', items: [
      'يتم تقييم الالتزام بنظافة الأيدي بجميع الأقسام مرة واحدة أسبوعياً على الأقل وذلك طبقاً لنموذج تقييم للإجراءات ونموذج تقييم للخمس لحظات لنظافة الأيدي',
      'يتم الإبلاغ الفوري لرؤساء الأقسام ومشرفات التمريض ومقدمي الخدمة الطبية بنتائج التقييم لاتخاذ الإجراءات التصحيحية الفورية',
      'يتم الإبلاغ الموثق لرؤساء الأقسام ومشرفات التمريض بنتائج التقييم والاتجاه شهرياً',
      'يتم الإبلاغ الموثق لمدير المستشفى ورئيسة التمريض بإجمالي نتائج التقييم بالمستشفى والاتجاه شهرياً مع المقارنة بين الأقسام المختلفة',
      'مدير المستشفى ورئيسة التمريض ورؤساء الأقسام ومشرفات تمريض الأقسام وجميع مقدمي الخدمة الطبية بالأقسام على دراية وعلم بنتائج تقييم نظافة الأيدي',
      'يتم اتخاذ الإجراءات التصحيحية بواسطة مدير المستشفى ورئيسة التمريض ورؤساء الأقسام ومشرفات التمريض',
      'الالتزام بعدم استخدام أحواض غسل الأيدي في أغراض أخرى',
      'الالتزام بتنظيف حاوية الصابون/يوفيدون أيودين وتطهيرها يومياً',
      'الالتزام بإضافة الصابون السائل/يوفيدون أيودين لحاوية نظيفة فارغة تماماً من بقايا السائل القديم',
      'التزام مقدمي الخدمة الطبية بقص أظافر الأيدي وعدم استخدام طلاء الأظافر',
      'التزام مقدمي الخدمة الطبية بعدم ارتداء المجوهرات بالأيدي',
      'التزام مقدمي الخدمة الطبية بنظافة الأيدي طبقاً للحظات الخمس لنظافة الأيدي',
      'التزام مقدمي الخدمة الطبية بالخطوات والطريقة الصحيحة لنظافة الأيدي'
    ] },
    { t: 'التذكرة المستمرة (Reminders)', items: [
      'توجد لوحات إرشادية للخمس لحظات لنظافة الأيدي بجميع مناطق رعاية المرضى وبكميات مناسبة',
      'توجد لوحات إرشادية لخطوات غسل الأيدي على جميع الأحواض المخصصة',
      'توجد لوحات إرشادية لخطوات دعم الأيدي بالكحول بجميع مناطق رعاية المرضى وبكميات مناسبة',
      'اللوحات الإرشادية بحالة جيدة ويتم استبدالها في حال وجود تمزق أو تلف',
      'استخدام وسائل أخرى للتذكير (مثل استخدام شاشات العرض/ استخدام شاشة التوقف "Screen Saver" على أجهزة الكمبيوتر/ استخدام كتيبات إرشادية /....)'
    ] },
    { t: 'تغيير المعتقدات والسلوك (Culture Change)', items: [
      'يوجد دعم إداري من مدير المستشفى فيما يخص نظافة الأيدي ورسائل دورية لمقدمي الخدمة الطبية للحث على الالتزام',
      'يوجد دعم إداري من رئيسة التمريض فيما يخص نظافة الأيدي ورسائل دورية لمقدمي الخدمة الطبية للحث على الالتزام',
      'إدراج معدل الالتزام بنظافة الأيدي كمؤشر لأداء الأقسام',
      'يتم تنظيم احتفال باليوم العالمي لنظافة الأيدي',
      'يتم تنظيم مسابقات دورية فيما يخص نظافة الأيدي مع تكريم الأقسام المميزة ومقدمي الخدمة الطبية الأعلى في الالتزام',
      'يتم حث مقدمي الخدمة الطبية على المشاركة في تذكرة زملائهم بنظافة الأيدي',
      'تتم التوعية الموثقة للمرضى في الأقسام الداخلي بنظافة الأيدي',
      'يتم حث المرضى في الأقسام الداخلي على المشاركة في تذكرة مقدمي الخدمة الطبية بنظافة الأيدي'
    ] }
  ];

  var root = null;
  var state = null;

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function today() { return new Date().toISOString().slice(0, 10); }
  function dmy(iso) { var p = String(iso || '').split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : ''; }
  function uid() { return 'h' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

  function blank() {
    var m = (window.IPCCloud && window.IPCCloud.member) ? (window.IPCCloud.member() || {}) : {};
    return {
      id: uid(), date: today(),
      hospital: m.facilityName || '', gov: m.facilityGov || '',
      assessor: '', ans: {}, notes: {}
    };
  }

  function load() {
    var d = null;
    try { d = window.IPCStore && IPCStore.getBlob ? IPCStore.getBlob('handeval') : null; } catch (e) { d = null; }
    state = (d && typeof d === 'object' && d.ans) ? d : blank();
    if (!state.ans) state.ans = {};
    if (!state.notes) state.notes = {};
  }
  function save() { try { if (window.IPCStore && IPCStore.setBlob) IPCStore.setBlob('handeval', state); } catch (e) {} }

  /* الحساب زي الورق: كل بند 0/1/2، و NA بره المقام. النسبة = الدرجة ÷ (2 × عدد البنود المحسوبة) × 100 */
  function sectionScore(si) {
    var sec = SEC[si], score = 0, counted = 0, na = 0;
    sec.items.forEach(function (_, ii) {
      var a = state.ans[si + ':' + ii];
      if (a === 0 || a === 1 || a === 2) { score += a; counted++; }
      else if (a === 'na') { na++; }
    });
    var possible = counted * 2;
    return { score: score, counted: counted, na: na, possible: possible, pct: possible ? Math.round(score * 1000 / possible) / 10 : null };
  }
  function totalScore() {
    var score = 0, counted = 0, na = 0;
    SEC.forEach(function (_, si) {
      var r = sectionScore(si);
      score += r.score; counted += r.counted; na += r.na;
    });
    var possible = counted * 2;
    return { score: score, counted: counted, na: na, possible: possible, pct: possible ? Math.round(score * 1000 / possible) / 10 : null };
  }

  function render() {
    if (!root) return;
    var h = '';
    h += '<div class="card"><h3 style="margin:0 0 6px">تقييم نظافة الأيدي</h3>' +
      '<div class="ad-note" style="margin-bottom:8px">النموذج الرسمي: 35 بند على 5 محاور، جاي من الاستراتيجية متعددة الوسائل. كل بند 0 / 1 / 2 / NA، و NA بره المقام خالص.</div>' +
      '<div class="fld"><label>المستشفى</label><input id="he-hosp" type="text" value="' + esc(state.hospital) + '"></div>' +
      '<div class="fld"><label>المحافظة</label><input id="he-gov" type="text" value="' + esc(state.gov) + '"></div>' +
      '<div class="fld"><label>التاريخ</label><input id="he-date" type="text" value="' + esc(dmy(state.date)) + '" placeholder="يوم/شهر/سنة"></div>' +
      '<div class="fld"><label>القائم بالتقييم</label><input id="he-ass" type="text" value="' + esc(state.assessor) + '"></div>' +
      '</div>';

    SEC.forEach(function (sec, si) {
      var r = sectionScore(si);
      h += '<div class="card he-sec"><h3 style="margin:0 0 8px;font-size:14px">' + esc(sec.t) + '</h3>';
      sec.items.forEach(function (it, ii) {
        var k = si + ':' + ii;
        var a = state.ans[k];
        h += '<div class="he-item"><div class="he-txt">' + esc(it) + '</div>' +
          '<div class="he-row">' +
          [0, 1, 2, 'na'].map(function (v) {
            var on = (a === v);
            var lbl = (v === 'na') ? 'NA' : String(v);
            return '<button type="button" class="he-b' + (on ? ' on' : '') + '" data-he-set="' + k + '" data-he-val="' + v + '">' + lbl + '</button>';
          }).join('') +
          '<input class="he-note" data-he-note="' + k + '" type="text" placeholder="ملاحظات" value="' + esc(state.notes[k] || '') + '">' +
          '</div></div>';
      });
      h += '<div class="he-sum"><b>التقييم</b> ' + (r.pct == null ? '—' : (r.score + ' / ' + r.possible + ' = ' + r.pct + '٪')) + '</div>';
      h += '</div>';
    });

    var t = totalScore();
    h += '<div class="card"><h3 style="margin:0 0 6px">التقييم النهائي</h3>' +
      '<div class="he-final">' + (t.pct == null ? '—' : (t.score + ' / ' + t.possible + ' = ' + t.pct + '٪')) + '</div>' +
      '<div class="ad-note">اتحسب ' + t.counted + ' بند، و ' + t.na + ' بند NA بره المقام.</div>' +
      '<button type="button" class="btn" id="he-save" style="width:100%;margin-top:10px">حفظ التقييم</button>' +
      '<button type="button" class="del-btn" id="he-del" style="width:100%;margin-top:8px">امسح التقييم</button>' +
      '<div id="he-msg" class="ad-note" style="margin-top:6px"></div></div>';

    root.innerHTML = h;
  }

  function bind() {
    if (!root) return;
    root.addEventListener('click', function (e) {
      var b = e.target.closest('[data-he-set]');
      if (b) {
        var k = b.getAttribute('data-he-set');
        var v = b.getAttribute('data-he-val');
        state.ans[k] = (v === 'na') ? 'na' : Number(v);
        save(); render();
        return;
      }
      if (e.target.id === 'he-save') {
        var hosp = ($('he-hosp') || {}).value || '';
        var gov = ($('he-gov') || {}).value || '';
        var ass = ($('he-ass') || {}).value || '';
        var dt = ($('he-date') || {}).value || '';
        state.hospital = hosp.trim(); state.gov = gov.trim(); state.assessor = ass.trim();
        var m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(dt.trim());
        if (m) state.date = m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
        save();
        var t = totalScore();
        var sections = SEC.map(function (sec, si) {
          var r = sectionScore(si);
          return { name: sec.t, yes: 0, no: 0, na: r.na, score: r.score, possible: r.possible, pct: r.pct };
        });
        var msg = $('he-msg');
        if (window.IPCCloud && window.IPCCloud.pushRound) {
          window.IPCCloud.pushRound({
            id: 'he-' + state.id, kind: 'handhygiene', date: state.date,
            sections: sections, yes: 0, no: 0, na: t.na, pct: t.pct,
            recordedBy: state.assessor || ''
          }).then(function () { if (msg) msg.textContent = 'التقييم اتحفظ على السيرفر'; })
            .catch(function (err) { if (msg) msg.textContent = 'اتحفظ على الجهاز بس: ' + (err && err.code ? err.code : ''); });
        } else if (msg) { msg.textContent = 'اتحفظ على الجهاز بس'; }
        return;
      }
    });
    root.addEventListener('click', function (e) {
      var d = e.target.closest('#he-del');
      if (!d) return;
      if (!window.IPCDel) return;
      var had = !!(state && state.ans && Object.keys(state.ans).length);
      IPCDel.ask({
        id: 'he-' + state.id,
        label: 'تقييم نظافة الأيدي (متعددة الوسائل) — ' + (state.hospital || 'بدون مستشفى'),
        date: state.date, by: state.assessor || '', cloud: had,
        del: function () { state = blank(); save(); },
        after: function () { render(); }
      });
    });

    root.addEventListener('input', function (e) {
      var n = e.target.closest('[data-he-note]');
      if (n) { state.notes[n.getAttribute('data-he-note')] = n.value; save(); }
    });
  }

  var bound = false;
  function open() { openIn(null); }

  /* نفس الاستمارة، بس جوه حاوية يحددها صاحبها (بتتنادى من تاب غسل الأيدى) */
  function openIn(el) {
    root = el || $('hhRoot');
    if (!root) return;
    if (!state) load();
    /* لو المستشفى والمحافظة فاضيين، ناخدهم من عضوية العضو */
    var mm = (window.IPCCloud && window.IPCCloud.member) ? (window.IPCCloud.member() || {}) : {};
    if (!state.hospital && mm.facilityName) state.hospital = mm.facilityName;
    if (!state.gov && mm.facilityGov) state.gov = mm.facilityGov;
    if (!bound) { bind(); bound = true; }
    render();
  }

  return { open: open, openIn: openIn, SEC: SEC };
})();
