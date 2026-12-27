/* IPC tracker — نصف التدريب: المحاضرات، محتوى المحاضرة، الأسئلة، أسئلة الأقسام، سجل المتدربين.
   بنك الأسئلة بيتحمّل من questions.json كملف واحد قابل للاستبدال. كل حاجة على الجهاز. */
window.IPCTraining = (function () {
  'use strict';

  var UNITS = [
    { id: 'u00', n: 1, t: 'مقدمة مكافحة العدوى', p: '16–34', d: 'الجزء الأول' },
    { id: 'u30', n: 2, t: 'برنامج مكافحة العدوى والهيكل التنظيمي', p: '36–52', d: 'الجزء الأول · عرض الوزارة يوم ١' },
    { id: 'u31', n: 3, t: 'تقييم المخاطر وخطة العام', p: null, d: 'محاضرة IC RISK ASSESSMENT · الدليل ص ٢٨' },
    { id: 'u32', n: 4, t: 'أساسيات الميكروبيولوجي', p: '54–58', d: 'محاضرة General microbiology' },
    { id: 'u33', n: 5, t: 'الفلورا الطبيعية والبيئة الميكروبية', p: null, d: 'محاضرة flora & environmental' },
    { id: 'u34', n: 6, t: 'المضادات الحيوية وقراءة الأنتيبيوجرام', p: null, d: 'محاضرة antimicrobial · ANTI BIOGRAM' },
    { id: 'u01', n: 7, t: 'نظافة وتطهير اليدين', p: '59–73', d: 'الجزء الأول' },
    { id: 'u02', n: 8, t: 'أدوات الوقاية الشخصية', p: '74–91', d: 'الجزء الأول' },
    { id: 'u04', n: 9, t: 'تطبيقات أساليب العمل: القساطر والجروح', p: '92–112', d: 'الجزء الأول' },
    { id: 'u05', n: 10, t: 'الحقن الآمن', p: '118–130', d: 'الجزء الأول' },
    { id: 'u35', n: 11, t: 'الأدوات الحادة وإصابة الوخز', p: '217–220', d: 'الجزء الأول' },
    { id: 'u03', n: 12, t: 'الاحتياطات التنفسية وآداب السعال', p: '113–117', d: 'الجزء الأول' },
    { id: 'u16', n: 13, t: 'احتياطات العزل', p: '210–226', d: 'الجزء الثاني' },
    { id: 'u06', n: 14, t: 'إعادة معالجة الآلات', p: '132–170', d: 'الجزء الأول' },
    { id: 'u12', n: 15, t: 'المبسترين', p: '171–179', d: 'الجزء الأول' },
    { id: 'u08', n: 16, t: 'المنسوجات', p: '180–185', d: 'الجزء الأول' },
    { id: 'u20', n: 17, t: 'المغسلة', p: '181–185', d: 'الجزء الأول · محاضرة المطبخ والمغسلة' },
    { id: 'u07', n: 18, t: 'نظافة وتطهير البيئة', p: '186–205', d: 'الجزء الأول' },
    { id: 'u09', n: 19, t: 'إدارة المخلفات الطبية', p: '206–215', d: 'الجزء الأول' },
    { id: 'u36', n: 20, t: 'السلامة البيئية: المياه والتهوية', p: '259–280', d: 'الجزء الثاني' },
    { id: 'u11', n: 21, t: 'جناح العمليات', p: '129–145', d: 'الجزء الثاني' },
    { id: 'u13', n: 22, t: 'الرعاية المركزة', p: '81–96', d: 'الجزء الثاني' },
    { id: 'u18', n: 23, t: 'الحضانات', p: '97–119', d: 'الجزء الثاني · محاضرة الحضانات' },
    { id: 'u17', n: 24, t: 'الغسيل الكلوي', p: '39–62', d: 'الجزء الثاني · محاضرتين وتشيك ليست' },
    { id: 'u27', n: 25, t: 'المناظير', p: '64–80', d: 'الجزء الثاني' },
    { id: 'u19', n: 26, t: 'وحدة الأسنان', p: '22–38', d: 'الجزء الثاني · محاضرة الأسنان' },
    { id: 'u21', n: 27, t: 'أشعة الأسنان', p: '35–37', d: 'الجزء الثاني' },
    { id: 'u28', n: 28, t: 'الأشعة العامة', p: null, d: 'مراجع خارجية — مفيش فصل في الدليل' },
    { id: 'u23', n: 29, t: 'العيادات الخارجية', p: '10–21', d: 'الجزء الثاني' },
    { id: 'u22', n: 30, t: 'عيادات الأطفال', p: '10–17', d: 'الجزء الثاني · مع العزل والعاملين من فصل الحضانات 111–113' },
    { id: 'u14', n: 31, t: 'الأمان بالمعمل', p: '169–183', d: 'الجزء الثاني' },
    { id: 'u15', n: 32, t: 'بنك الدم', p: '184–192', d: 'الجزء الثاني' },
    { id: 'u37', n: 33, t: 'الطوارئ والإسعاف والكوارث', p: '194–208', d: 'الجزء الثاني' },
    { id: 'u38', n: 34, t: 'وحدة الحروق', p: '158–168', d: 'الجزء الثاني · عرض وزارة الصحة اليوم الرابع (سلايد ٢٧–٥٧)' },
    { id: 'u39', n: 35, t: 'الرمد والعيون', p: null, d: 'برنامج الوزارة أيام ٤–٥' },
    { id: 'u40', n: 36, t: 'التغذية والمطبخ', p: '335–346', d: 'الجزء الثاني · محاضرة المطبخ' },
    { id: 'u41', n: 37, t: 'الحمل والولادة', p: '121–128', d: 'الجزء الثاني' },
    { id: 'u42', n: 38, t: 'العزل الوقائي ومنقوصو المناعة', p: '229–248', d: 'الجزء الثاني' },
    { id: 'u43', n: 39, t: 'مرافق الرعاية طويلة الأجل', p: '250–257', d: 'الجزء الثاني' },
    { id: 'u44', n: 40, t: 'إقامة المرضى وتنقلاتهم', p: '222–226', d: 'الجزء الأول' },
    { id: 'u45', n: 41, t: 'الصيدلية الإكلينيكية وغرفة التحضير', p: '228–237', d: 'الجزء الأول' },
    { id: 'u24', n: 42, t: 'مقاومة مضادات الميكروبات', p: '253–287', d: 'عرض الوزارة يوم ١ · الدليل 253–287' },
    { id: 'u10', n: 43, t: 'ترصد العدوى المكتسبة', p: '288–294', d: 'الجزء الأول' },
    { id: 'u26', n: 44, t: 'تعريفات الترصد تحديث ٢٠٢٦', p: null, d: 'تعميم الوزارة' },
    { id: 'u46', n: 45, t: 'الحزم الوقائية: CAUTI وVAP وCLABSI والموضع الجراحي', p: null, d: 'عرض وزارة الصحة — اليوم الرابع · سلايد ١٥–٢٦' },
    { id: 'u47', n: 46, t: 'تقصي التفشي والجوائح', p: '296–307', d: 'الجزء الأول · محاضرة التفشي' },
    { id: 'u48', n: 47, t: 'الدرن والدرن المقاوم', p: '147–156', d: 'الجزء الثاني' },
    { id: 'u25', n: 48, t: 'قيود العمل للعاملين', p: '325–333', d: 'عرض الوزارة يوم ٢ · الدليل 325–333' },
    { id: 'u49', n: 49, t: 'السلامة المهنية: التطعيمات وما بعد التعرض', p: '282–324', d: 'الجزء الثاني' },
    { id: 'u50', n: 50, t: 'سحب العينات ونقلها', p: null, d: 'عرض الوزارة يوم ٢ · محاضرة sample collection' },
    { id: 'u51', n: 51, t: 'معايير التصميم والتنسيق', p: '239–251', d: 'الجزء الأول' }
  ];

  var CATS = ['طبيب بشري', 'طبيب أسنان', 'صيدلي', 'علاج طبيعي', 'تمريض', 'فني', 'عمال', 'فئات أخرى'];

  /* التعريف الحرفي من نموذج (٤) */
  var DEF = 'من استوفوا تدريبهم = ( من أتم التدريب على الاحتياطات القياسية + احتياطات العزل + التدريبات الخاصة بالقسم الذي يعمل به ) في أي وقت من بداية استلامه العمل حتى تاريخه';

  var STD = ['u01', 'u02', 'u03', 'u04', 'u05'];
  var ISO = 'u16';

  /* ربط أقسام المستشفى بمحاضرات البرنامج. مفيش قسم بيتخترع: المحاضرات دي موجودة في البرنامج نفسه. */
  var DEPT_MAP = [
    { u: 'u27', t: 'المناظير', k: ['مناظير', 'منظار', 'endoscop'] },
    { u: 'u17', t: 'الغسيل الكلوي', k: ['كلى صناعي', 'غسيل كلوي', 'غسيل', 'كلوي', 'الكلي', 'ديلزة', 'hemodial', 'dialysis'] },
    { u: 'u18', t: 'الحضانات', k: ['مبتسر', 'حضان', 'حديثي الولادة', 'مولود', 'nicu', 'neonat'] },
    { u: 'u19', t: 'طب الأسنان', k: ['أسنان', 'اسنان', 'dental'] },
    { u: 'u22', t: 'عيادات الأطفال', k: ['أطفال', 'اطفال', 'طفل', 'pediatric'] },
    { u: 'u20', t: 'المغسلة', k: ['مغسلة', 'بياضات', 'مفروشات', 'laundry'] },
    { u: 'u21', t: 'أشعة الأسنان', k: ['أشعة أسنان', 'اشعة اسنان', 'أشعة الفم', 'أشعة الوجه', 'dental x', 'cbct', 'cone beam', 'بانورام'] },
    { u: 'u28', t: 'الأشعة العامة', k: ['أشعة', 'اشعة', 'اشعه', 'تصوير', 'سونار', 'x-ray', 'xray', 'radiolog', 'مقطعية', 'رنين', 'ct scan', 'mri'] },
    { u: 'u23', t: 'العيادات الخارجية', k: ['عيادة', 'عيادات', 'خارجية', 'outpatient', 'opd'] },
    { u: 'u11', t: 'جناح العمليات', k: ['عمليات', 'جراح'] },
    { u: 'u12', t: 'المبسترين', k: ['مبستر', 'تعقيم', 'cssd'] },
    { u: 'u13', t: 'العناية المركزة', k: ['عناية مركز', 'رعايه مركز', 'icu'] },
    { u: 'u14', t: 'إجراءات الأمان بالمعمل', k: ['معمل', 'مختبر', 'lab'] },
    { u: 'u15', t: 'بنك الدم', k: ['بنك الدم', 'بنك دم', 'blood'] }
  ];
  function normAr(x) {
    return String(x == null ? '' : x).replace(/[\u0640]/g, '')
      .replace(/[\u0623\u0625\u0622]/g, '\u0627').replace(/\u0629/g, '\u0647')
      .replace(/\u0649/g, '\u064a').replace(/\s+/g, ' ').trim().toLowerCase();
  }
  function deptUnit(name) {
    var n = normAr(name);
    if (!n) return null;
    for (var i = 0; i < DEPT_MAP.length; i++) {
      for (var j = 0; j < DEPT_MAP[i].k.length; j++) if (n.indexOf(normAr(DEPT_MAP[i].k[j])) >= 0) return DEPT_MAP[i];
    }
    return null;
  }

  var state = { view: 'units', unitId: null, traineeId: null,
    bq: { q: '', sec: '', unit: '', flag: false, ng: false, ans: '', group: 'section', open: {} },
    kq: { q: '', secs: [], ng: false, open: {} }, regTab: 'people', regQ: '', regDept: '', regCat: '' };
  window.IPCTrainingView = { get: function () { return state.view; } };
  window.IPCTrainingNav = function () { try { return nav(); } catch (e) { return ''; } };
  var bank = { sections: [] };
  var data = { trainees: [], headcount: {}, content: {}, unitBank: {} };

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function uid() { return 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function pct(a, b) { return b ? Math.round((a / b) * 1000) / 10 : null; }
  function pctTxt(v) { return v == null ? '—' : (v % 1 ? v.toFixed(1) : String(v)) + '٪'; }
  function unitOf(id) { for (var i = 0; i < UNITS.length; i++) if (UNITS[i].id === id) return UNITS[i]; return null; }

  /* اسم المحاضرة اللي المستخدم بيقراه: «محاضرة ١»..«محاضرة ٥١» بأرقام عربية-هندية وترتيب التدريب.
     الكود (u30 وغيره) مفتاح داخلي بس ومابيتعرضش في الواجهة. */
  function arNum(n) { return String(n == null ? '' : n).replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[+d]; }); }
  function unitLabel(u) { return u ? ('محاضرة ' + arNum(u.n)) : ''; }
  function unitLabelFull(u) { return u ? (unitLabel(u) + ' · ' + u.t) : ''; }
  function pageTxt(u) { return (u && u.p) ? ('ص ' + u.p) : ((u && u.d) || 'مرجع مستقل'); }
  /* ترتيب عرض الاختيارات — ثابت لكل سؤال، ومفتاح الإجابة ما بيتغيرش */
  function optOrder(it) {
    var n = (it.options || []).length;
    if (window.IPCShuffle) return window.IPCShuffle.order(it.id, it.options, !!it.fixed);
    var o = []; for (var i = 0; i < n; i++) o.push(i); return o;
  }
  function traineeOf(id) { for (var i = 0; i < data.trainees.length; i++) if (data.trainees[i].id === id) return data.trainees[i]; return null; }
  function cur() { return traineeOf(state.traineeId); }

  /* إصدار بنك الأسئلة: بيتغيّر مع كل بنك جديد، وأي بند اتغيّرت إجابته الصح
     بنمسح مفتاحه المتخزن على الأجهزة مرة واحدة، عشان التصحيح يظهر بدل القديم. */
  var BANK_VERSION = 'v2';
  var KEY_RESETS = { v2: ['mcq-21', 'mcq-28', 'mcq-37', 'ic-02'] };

  function load() {
    var d = null;
    try { d = IPCStore.getBlob ? IPCStore.getBlob('training') : null; } catch (e) { d = null; }
    data = d && typeof d === 'object' ? d : { trainees: [], headcount: {}, content: {}, unitBank: {} };
    if (!Array.isArray(data.trainees)) data.trainees = [];
    if (!data.headcount) data.headcount = {};
    if (!data.content) data.content = {};
    if (!data.unitBank) data.unitBank = {};
    if (!data.keys || typeof data.keys !== 'object') data.keys = {};
    if (data.lang !== 'en' && data.lang !== 'ar') data.lang = 'ar';
    if (data.bankVersion !== BANK_VERSION) {
      (KEY_RESETS[BANK_VERSION] || []).forEach(function (id) { if (data.keys[id]) delete data.keys[id]; });
      data.bankVersion = BANK_VERSION;
      try { save(); } catch (e) {}
    }
  }
  function save() { try { if (IPCStore.setBlob) IPCStore.setBlob('training', data); } catch (e) {} }

  /* ===== بنك الأسئلة ===== */
  function normSection(s) {
    return {
      id: s.id, type: s.type || '', title: s.title || s.id, instruction: s.instruction || '',
      title_en: s.title_en || '', instruction_en: s.instruction_en || '', source_ids: s.source_ids || [],
      items: (s.items || []).map(function (it) {
        return {
          id: it.id, n: it.global_number || it.number || 0,
          q: (it.question || it.term || it.q || it.text || it.prompt || ''), term_en: it.term_en || '',
          q_en: it.question_en || it.term_en || '',
          options: (it.options || it.opts || it.choices || []), options_en: it.options_en || [],
          answer: (it.correct_index != null ? it.correct_index : (it.answer_index != null ? it.answer_index : (it.answer != null ? it.answer : null))),
          model: it.model_answer || '', model_en: it.model_answer_en || '',
          flag: it.flag || '', type: s.type || '', reviewer_note: it.reviewer_note || '',
          unit: it.unit || '', unitOk: !!it.unitOk, also: Array.isArray(it.also) ? it.also : [], fixed: !!it.fixed,
          approved: !!it.approved, noguide: !!it.noguide, corrected: !!it.corrected, needsOptions: !!it.needsOptions,
          guidePage: it.guidePage || '', review: it.review || null,
          source: it.source || '', source_label: it.source_label || '', source_url: it.source_url || ''
        };
      })
    };
  }

  /* ===== اللغة والمراجع ===== */
  var srcMap = null, srcLoading = null;
  function lang() { return data.lang === 'en' ? 'en' : 'ar'; }
  function L(ar, en) { return (lang() === 'en' && en) ? en : ar; }
  function dirA() { return lang() === 'en' ? ' dir="ltr" style="text-align:left"' : ''; }
  function loadSources() {
    if (srcMap || srcLoading) return srcLoading || Promise.resolve(srcMap);
    srcLoading = fetch('./sources.json', { cache: 'default' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        var arr = (j && j.sources) || (Array.isArray(j) ? j : []);
        srcMap = {};
        arr.forEach(function (x) { if (x && x.id) srcMap[x.id] = x; });
        return srcMap;
      })
      .catch(function () { srcMap = {}; return srcMap; });
    return srcLoading;
  }
  function srcLabel(it) {
    if (lang() === 'en' && srcMap && srcMap[it.source] && srcMap[it.source].label_en) return srcMap[it.source].label_en;
    return it.source_label || '';
  }
  function srcLine(it) {
    var lb = srcLabel(it);
    if (!lb) return '';
    var body = it.source_url
      ? '<a href="' + esc(it.source_url) + '" target="_blank" rel="noopener">' + esc(lb) + '</a>'
      : esc(lb);
    return '<div class="tr-src">' + (lang() === 'en' ? 'Source: ' : 'المصدر: ') + body + '</div>';
  }

  function loadBank() {
    if (window.IPC_BANK_SERVER === true && window.IPCCloud && window.IPCCloud.loadBank) {
      return window.IPCCloud.loadBank('med').then(function (r) {
        var secs = (r && Array.isArray(r.sections)) ? r.sections : [];
        if (!secs.length) return loadBankFiles();
        bank.sections = secs.map(normSection);
        var dn = 0;
        bank.sections.forEach(function (s) { s.items.forEach(function (it) { it.dn = ++dn; }); });
        applyKeys();
      }).catch(function () { return loadBankFiles(); });
    }
    return loadBankFiles();
  }
  function loadBankFiles() {
    return Promise.all([
      fetch('./questions.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }),
      fetch('./bank-extra.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })
    ])
      .then(function (res) {
        var j = res[0], x = res[1];
        var arr = Array.isArray(j) ? j.slice() : (j && Array.isArray(j.sections) ? j.sections.slice() : []);
        /* الدفعات المُ راجَعة بتتضاف في الآخر — لو القسم موجود بنفس الـid بنضيف عناصره عليه */
        var extra = (x && Array.isArray(x.sections)) ? x.sections : (Array.isArray(x) ? x : []);
        extra.forEach(function (es) {
          var found = null;
          for (var i = 0; i < arr.length; i++) if (arr[i] && arr[i].id === es.id) found = arr[i];
          if (found) found.items = (found.items || []).concat(es.items || []);
          else arr.push(es);
        });
        bank.sections = arr.map(normSection);
        /* رقم العرض: 1..N على ترتيب البنك، ومفتاح الإجابة المخزن يفضل it.n (global_number) */
        var dn = 0;
        bank.sections.forEach(function (s) { s.items.forEach(function (it) { it.dn = ++dn; }); });
        applyKeys();
      })
      .catch(function () {});
  }

  function applyKeys() {
    var K = data.keys || {};
    bank.sections.forEach(function (s) {
      s.items.forEach(function (it) {
        var o = K[it.id];
        /* مفيش مفتاح محلي: بنسيب حالة الملف زي ما هي (اعتماد المراجعة على الدليل القومي). */
        if (!o) { if (it.noguide || it.needsOptions) { it.approved = false; it.unitOk = false; } return; }
        if (o.answer != null) it.answer = o.answer;
        if (o.model != null && o.model !== '') it.model = o.model;
        if (o.unit != null && o.unit !== '') it.unit = o.unit;
        it.unitOk = (o.unitOk == null) ? !!it.unitOk : !!o.unitOk;
        it.approved = (o.approved == null) ? !!it.approved : !!o.approved;
        if (it.noguide) { it.approved = false; it.unitOk = false; }
      });
    });
    applyPins();
  }
  /* تصحيحات مثبتة: إجابة صح اتغيرت بعد ما أجهزة تانية خزّنت الإجابة القديمة.
     البند هنا بياخد الأولوية على أي مفتاح قديم متخزن على الجهاز. */
  var KEY_PINS = { 'mcq-11': 3 };
  function applyPins() {
    var dirty = false;
    bank.sections.forEach(function (s) {
      s.items.forEach(function (it) {
        if (!Object.prototype.hasOwnProperty.call(KEY_PINS, it.id)) return;
        var want = KEY_PINS[it.id];
        it.answer = want;
        data.keys[it.id] = data.keys[it.id] || {};
        if (data.keys[it.id].answer !== want) { data.keys[it.id].answer = want; dirty = true; }
      });
    });
    if (dirty) save();
  }

  function approvedCount() { return allItems().filter(function (i) { return !!i.approved; }).length; }

  function allItems() {
    var out = [];
    bank.sections.forEach(function (s) { s.items.forEach(function (i) { out.push(i); }); });
    return out;
  }
  function itemsOfSections(ids) {
    var out = [];
    bank.sections.forEach(function (s) { if (!ids || ids.indexOf(s.id) >= 0) s.items.forEach(function (i) { out.push(i); }); });
    return out;
  }
  /* أسئلة المحاضرة: البنود اللي اتربطت بيها واعتمد الربط. اللي مالوش ربط معتمد مابيظهرش في أي وحدة. */
  function itemsForUnit(unitId) {
    var ids = (data.unitBank || {})[unitId] || [];
    if (ids.length) return itemsOfSections(ids);
    return allItems().filter(function (i) { return i.unitOk && (i.unit === unitId || (i.also || []).indexOf(unitId) >= 0); });
  }
  function sectionTitleOf(item) {
    var t = '';
    bank.sections.forEach(function (s) {
      if (s.items.indexOf(item) >= 0) t = String(s.title || '').replace(/\s*—\s*أسئلة إضافية\s*$/, '').trim();
    });
    return t;
  }
  /* أسئلة القسم = وحدة القسم في البرنامج وبس. مفيش قسم بيتخترع. */
  function deptItems(name) {
    var m = deptUnit(name);
    return m ? itemsForUnit(m.u) : [];
  }
  function flaggedCount() { return allItems().filter(function (i) { return !!i.flag; }).length; }

  /* ===== حساب الإنجاز ===== */
  function progressOf(t, setId, items) {
    var empty = { answered: 0, total: 0, correct: 0, scorable: 0, pct: null, done: false };
    if (!t) return empty;
    var mark = (t.marks || {})[setId] || {};
    var ans = mark.answers || {};
    var answered = 0, correct = 0, scorable = 0;
    items.forEach(function (it) {
      var g = ans[it.n];
      if (g != null) {
        answered++;
        if (it.answer != null) { scorable++; if (g === it.answer) correct++; }
      }
    });
    var done = !!mark.done || (items.length > 0 && answered >= items.length);
    var p = items.length ? (done ? 100 : pct(answered, items.length)) : (mark.done ? 100 : null);
    return { answered: answered, total: items.length, correct: correct, scorable: scorable, pct: p, done: done };
  }

  function unitProgress(t, unitId) { return progressOf(t, 'unit:' + unitId, itemsForUnit(unitId)); }
  function deptProgress(t) { return progressOf(t, 'dept:' + (t ? t.dept : ''), deptItems(t ? t.dept : '')); }
  function bankProgress(t) { return progressOf(t, 'bank', allItems()); }

  function stdDone(t) {
    if (!t) return false;
    return STD.every(function (u) { return unitProgress(t, u).done; });
  }
  function isoDone(t) { return !!t && unitProgress(t, ISO).done; }
  function allDone(t) { return stdDone(t) && isoDone(t) && deptProgress(t).done; }

  function whenShort(ts) {
    var d = new Date(ts);
    function p(n) { return (n < 10 ? '0' : '') + n; }
    return p(d.getDate()) + '/' + p(d.getMonth() + 1) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }
  /* ===== محاولات السيرفر: بتظهر لكل عضو معتمد، ومربوطة بالمتدرب بالاسم ===== */
  var cloudAtt = null;
  function loadCloudAtt() {
    if (cloudAtt !== null) return;
    cloudAtt = [];
    try {
      var C = window.IPCCloud;
      if (!C || !C.listAttempts) return;
      C.listAttempts().then(function (l) {
        cloudAtt = Array.isArray(l) ? l : [];
        try { if (state.view === 'register' || state.view === 'dash') render(); } catch (e) {}
      }).catch(function () {});
    } catch (e) {}
  }
  /* المطابقة برقم المتدرب (staffId) بس — الاسم مش مفتاح ربط:
     اتنين بنفس الاسم أو متدرب اتغير اسمه مايخلّوش درجة تظهر على سجل حد تاني. */
  function cloudFor(x) {
    if (!x || !x.id || !Array.isArray(cloudAtt)) return [];
    var ml = (data && data.manualLinks) || {};
    var tid = String(x.id);
    return cloudAtt.filter(function (a) {
      if (!a) return false;
      if (a.staffId) return String(a.staffId) === tid;
      return String(ml[String(a.id)] || '') === tid;
    });
  }
  /* محاولات قديمة اتربطت بالاسم من غير رقم: بتتعرض هنا للمراجعة ومش بتتحسب في أي سجل */
  function cloudUnmatched() {
    var ml = (data && data.manualLinks) || {};
    if (!Array.isArray(cloudAtt)) return [];
    return cloudAtt.filter(function (a) {
      if (!a || a.staffId) return false;
      if (ml[String(a.id)]) return false;
      return !!(String(a.linkedName || a.staffName || '').trim());
    });
  }
  function attDate(a) {
    var dt = null;
    if (a && a.createdAt) dt = new Date(a.createdAt);
    else if (a && a.localTs) dt = new Date(Number(a.localTs));
    if (!dt || isNaN(dt.getTime())) return '';
    return ('0' + dt.getDate()).slice(-2) + '/' + ('0' + (dt.getMonth() + 1)).slice(-2) + '/' + dt.getFullYear();
  }
  function cloudSummary(x) {
    var list = cloudFor(x);
    if (!list.length) return '';
    var best = 0;
    list.forEach(function (a) { if (Number(a.pct) > best) best = Number(a.pct); });
    return 'سحابي ' + list.length + ' · أحسن ' + pctTxt(best);
  }
  function examSummary(x) {
    var ex = Array.isArray(x.exams) ? x.exams : [];
    if (!ex.length) return '';
    var best = 0;
    ex.forEach(function (a) { if (a.pct > best) best = a.pct; });
    return 'امتحانات ' + ex.length + ' · أحسن ' + pctTxt(best);
  }
  function traineeOverall(t) {
    var sum = 0, n = 0;
    UNITS.forEach(function (u) {
      if (u.id === 'u00') return; /* المقدمة مش موضوع تدريب: مابتتحسبش في متوسط الإنجاز */
      var p = unitProgress(t, u.id);
      if (p.pct != null) { sum += p.pct; n++; }
    });
    return n ? Math.round((sum / n) * 10) / 10 : null;
  }

  function coverage() {
    var out = [], totH = 0, totDone = 0, totReg = 0;
    CATS.forEach(function (c) {
      var list = data.trainees.filter(function (t) { return t.category === c; });
      var done = list.filter(allDone).length;
      var h = Number(data.headcount[c] || 0);
      totH += h; totDone += done; totReg += list.length;
      out.push({ cat: c, head: h, reg: list.length, done: done, pct: pct(done, h) });
    });
    return { rows: out, head: totH, done: totDone, reg: totReg, pct: pct(totDone, totH) };
  }

  /* ===== عناصر مشتركة ===== */
  function nav() {
    var v = state.view;
    function b(k, t) { return '<button class="chip-btn' + (v === k ? ' on' : '') + '" type="button" data-tr-nav="' + k + '">' + t + '</button>'; }
    /* مفيش زرار EN في شريط التدريب: مفيش محتوى إنجليزي للوحدات.
       الترجمة موجودة في بنك الأسئلة بس، فمفتاحها هناك. */
    var tgl = '';
    return '<div class="chips" style="margin-bottom:10px">' + b('units', 'المحاضرات') + b('bank', 'بنك الأسئلة') +
      b('exams', 'الامتحانات') + b('ask', 'اسأل وافهم مكافحة') +
      b('register', 'السجل') + tgl + '</div>';
  }

  function whoCard() {
    var t = cur();
    return '<div class="card tr-who"><div><small>المتدرب الحالي</small><b>' +
      (t ? esc(t.name) + ' · ' + esc(t.category) + (t.dept ? ' · ' + esc(t.dept) : '') : 'مفيش متدرب مختار') +
      '</b></div><button class="btn small" type="button" data-tr-nav="register">' + (t ? 'تغيير' : 'اختار') + '</button></div>';
  }

  function bankNote() {
    if (!allItems().length) return '';
    var all = allItems(), tot = all.length;
    var ap = all.filter(function (i) { return i.approved; }).length;
    var ng = all.filter(function (i) { return i.noguide; }).length;
    var fx = all.filter(function (i) { return i.needsOptions && !i.approved; }).length;
    var pend = tot - ap - ng - fx;
    return '<div class="tr-note"><b>حالة البنك:</b> ' + ap + ' معتمد (مراجَع على الدليل القومي) · ' + ng + ' مش في الدليل القومي · ' + fx + ' محتاج ضبط اختيارات · ' + pend + ' مقترح.' +
      ' السؤال المعتمد بس هو اللي بيظهر جوّا وحدته، واللي «مش في الدليل القومي» أو «محتاج ضبط اختيارات» مابيتعمدش ومابيتجاوبش.' +
      ' <button class="btn small" type="button" data-tr-nav="keys" style="margin-top:6px">راجع الإجابات (' + ap + ' معتمد من ' + tot + ')</button></div>';
  }

  function kq() { return state.kq || (state.kq = { q: '', sec: '', ng: false, open: {} }); }
  function keysFiltered() {
    var f = kq(), out = [];
    bank.sections.forEach(function (s) {
      if (f.secs && f.secs.length && f.secs.indexOf(s.id) < 0) return;
      var list = s.items.filter(function (it) {
        if (f.ng && !it.noguide) return false;
        if (f.q) {
          var hay = [it.q, it.q_en, it.term_en, it.model, it.model_en].join(' ').toLowerCase();
          if (hay.indexOf(f.q.toLowerCase()) < 0) return false;
        }
        return true;
      });
      if (list.length) out.push({ sec: s, items: list });
    });
    return out;
  }
  function keysBar() {
    var f = kq();
    var sel = f.secs || [];
    var secChips = bank.sections.map(function (s) {
      var on = sel.indexOf(s.id) >= 0;
      return '<button class="chip-btn' + (on ? ' on' : '') + '" type="button" data-ksec="' + esc(s.id) + '">' + esc(s.title) + ' (' + s.items.length + ')</button>';
    }).join('');
    return '<div class="card tr-block" style="padding:10px">' +
      '<input type="search" data-kq="1" value="' + esc(f.q) + '" placeholder="دوّر في نص السؤال…" style="width:100%;padding:11px 12px;border:1px solid #cfd8dc;border-radius:10px;font:inherit;font-size:13px;background:#fff">' +
      '<div class="hint" style="margin-top:9px">نطاق المراجعة: ' + (sel.length ? ('مختار ' + sel.length + ' قسم') : 'كل الأسئلة') + '</div>' +
      '<div class="chips" style="margin-top:6px"><button class="chip-btn' + (sel.length ? '' : ' on') + '" type="button" data-ksec="__all">كل الأسئلة</button>' + secChips + '</div>' +
      '<div class="chips" style="margin-top:9px"><button class="chip-btn' + (f.ng ? ' on' : '') + '" type="button" data-kng="1">مش في الدليل بس</button></div>' +
      '</div>';
  }
  function keyItem(it) {
    var badge = '<span class="tr-' + (it.approved ? 'ok' : 'pend') + '">' + qState(it) + '</span>';
    var h = '<div class="tr-q' + (it.noguide ? ' tr-ng' : '') + '"><div class="tr-qh"><span class="tr-gn">' + (it.dn || it.n) + '</span>' + badge + '</div>' +
      '<p>' + esc(it.q) + (it.term_en ? ' <small class="tr-en">' + esc(it.term_en) + '</small>' : '') + '</p>';
    if (it.options && it.options.length) {
      h += '<div class="tr-opts">' + optOrder(it).map(function (oi) {
        return '<button class="tr-opt' + (it.answer === oi ? ' correct' : '') + '" type="button" data-key-set="' + esc(it.id) + '|' + oi + '">' + esc(it.options[oi]) + '</button>';
      }).join('') + '</div>';
    } else {
      h += '<div class="fld"><label>الإجابة النموذجية</label><textarea class="tr-ta" data-key-model="' + esc(it.id) + '" rows="3">' + esc(it.model) + '</textarea></div>';
    }
    var uNow = it.unit || '', uo = unitOf(uNow);
    h += '<div class="tr-two" style="margin-top:8px;align-items:end"><div class="fld"><label>المحاضرة في البرنامج</label>' +
      '<select data-key-unitset="' + esc(it.id) + '"><option value=""' + (uNow ? '' : ' selected') + '>— مش مربوطة —</option>' + UNITS.map(function (u) {
        return '<option value="' + u.id + '"' + (u.id === uNow ? ' selected' : '') + '>' + unitLabel(u) + ' · ' + esc(u.t) + '</option>';
      }).join('') + '</select></div>' +
      '<button class="btn' + (it.approved ? '' : ' btn-primary') + '" type="button" data-key-approve="' + esc(it.id) + '">' + (it.approved ? 'إلغاء الاعتماد' : 'اعتمد') + '</button></div>' +
      '<div class="hint">' + (it.approved ? ('معتمد' + (uo ? ' وربطه بمحاضرة ' + esc(unitLabelFull(uo)) : ' (من غير محاضرة)')) : 'مش معتمد — السؤال مابيظهرش جوّا وحدته.') + '</div>';
    if (it.reviewer_note) h += '<div class="tr-revnote" style="margin-top:8px;padding:9px 11px;border-radius:10px;background:#f3f6f8;border:1px solid #dde5ea;font-size:12px;line-height:1.6;color:#31434f"><b>ملاحظة للمراجع:</b> ' + esc(it.reviewer_note) + '</div>';
    h += '</div>';
    return h;
  }
  function keysList() {
    var groups = keysFiltered();
    if (!groups.length) return '<div class="empty">مفيش أسئلة مطابقة للفلتر ده.</div>';
    var f = kq(), html = '';
    groups.forEach(function (g) {
      var key = 'k:' + g.sec.id, open = !!f.open[key];
      var ap = g.items.filter(function (i) { return i.approved; }).length;
      html += '<div class="card tr-block"><button type="button" data-ktoggle="' + esc(key) + '" style="width:100%;background:transparent;border:0;text-align:right;font:inherit;padding:0;min-height:44px"><span class="tr-bh" style="display:block">' + (open ? '▾ ' : '▸ ') + esc(g.sec.title) + ' (' + g.items.length + ')' + (ap ? ' · ' + ap + ' معتمد' : '') + '</span></button>';
      if (open) html += g.items.map(keyItem).join('');
      html += '</div>';
    });
    return html;
  }
  function keysView() {
    if (!allItems().length) return '<div class="empty">بنك الأسئلة لسه ما وصلش.</div>';
    var all = allItems(), tot = all.length;
    var ap = all.filter(function (i) { return i.approved; }).length;
    var ng = all.filter(function (i) { return i.noguide; }).length;
    var nounit = all.filter(function (i) { return !i.unit; }).length;
    var html = '<div class="card tr-head"><b>الإجابات النموذجية</b><small>' + ap + ' معتمد · ' + ng + ' مش في الدليل القومي · ' + nounit + ' بلا محاضرة (من ' + tot + ')</small></div>';
    html += '<div class="tr-note">راجع الإجابة الصح ونص الإجابة النموذجية، واختار محاضرة السؤال. زرار «اعتمد» بيعتمد السؤال وربطه بمحاضرته مع بعض، و«إلغاء الاعتماد» بيرجّعهم مع بعض.</div>';
    html += keysBar();
    html += '<div id="kqList">' + keysList() + '</div>';
    return html;
  }

  /* ===== المحاضرات ===== */
  function unitsView() {
    var t = cur(), html = '';
    html += '<div class="hint">البرنامج ٥١ محاضرة بترتيب التدريب: ٦ محاور، ٢٩ محاضرة كانت في التطبيق و٢٢ محاضرة جديدة. المحاضرات مرقّمة «محاضرة ١» لـ«محاضرة ٥١» على ترتيب التدريب، والرقم ده هو اللي بيتقرا. المحاضرة بتتفتح كموديول: محتوى، وبعده أسئلة.</div>';
    html += '<div class="tr-list">';
    UNITS.forEach(function (u) {
      var p = unitProgress(t, u.id), qn = itemsForUnit(u.id).length, c = contentOf(u.id) || (UCDEF && UCDEF[u.id]);
      var qp = allItems().filter(function (i) { return (i.unit === u.id || (i.also || []).indexOf(u.id) >= 0) && !i.unitOk; }).length;
      var status, cls = '';
      if (!t) status = '—';
      else if (p.done) { status = 'خلص'; cls = 'ok'; }
      else if (p.total) status = p.answered + ' من ' + p.total;
      else if (c) { status = 'محتوى بس'; cls = 'warn'; }
      else if (deckList(u.id).length) { status = 'العرض موجود'; cls = 'warn'; }
      else if (qp) { status = (qp === 1 ? 'سؤال مقترح' : qp + ' أسئلة مقترحة'); cls = 'warn'; }
      else status = 'فاضية';
      html += '<button class="tr-row" type="button" data-tr-unit="' + u.id + '">' +
        '<span class="tr-num">' + unitLabel(u) + '</span>' +
        '<span class="tr-t">' + esc(u.t) + '<small>' + pageTxt(u) + (qn ? ' · ' + qn + ' سؤال' : '') + (qp ? ' · ' + qp + ' مقترح' : '') + '</small>' + (u.d && u.p ? '<small style="color:#6b7b84">' + esc(u.d) + '</small>' : '') + '</span>' +
        '<span class="tr-s ' + cls + '">' + esc(status) + '</span></button>';
    });
    html += '</div>';
    return html;
  }

  function isAdmin() { try { return !!(window.IPCCloud && IPCCloud.isAdmin && IPCCloud.isAdmin()); } catch (e) { return false; } }
  function myFac() { try { return (window.IPCCloud && IPCCloud.myFacility) ? IPCCloud.myFacility() : ''; } catch (e) { return ''; } }
  function myName() { try { return (window.IPCCloud && IPCCloud.myName) ? IPCCloud.myName() : ''; } catch (e) { return ''; } }
  function stamp(obj) { obj.updatedAt = new Date().toISOString(); obj.updatedBy = myName() || 'مشرف'; return obj; }
  function pushContent(unitId, obj) {
    var fac = myFac();
    if (!fac || !window.IPCCloud || !IPCCloud.saveUnitContent) return Promise.resolve(false);
    return IPCCloud.saveUnitContent(fac, unitId, obj).then(function () { return true; }).catch(function () { return false; });
  }
  function pullContent() {
    var fac = myFac();
    if (!fac || !window.IPCCloud || !IPCCloud.loadUnitContent) return Promise.resolve(0);
    return IPCCloud.loadUnitContent(fac).then(function (rows) {
      (rows || []).forEach(function (r) { if (r && r.unitId) data.content[r.unitId] = { type: r.type, url: r.url, name: r.name, updatedAt: r.updatedAt, updatedBy: r.updatedBy, cloud: true }; });
      if (rows && rows.length) save();
      return (rows || []).length;
    }).catch(function () { return 0; });
  }
  function contentOf(unitId) {
    var c = data.content[unitId];
    if (!c || typeof c !== 'object') return null;
    /* سجل فاضي أو مالوش أي محتوى حقيقي مايحجبش محتوى الوحدة الجاهز (uc/<unit>.json). */
    if (!(c.blocks && c.blocks.length) && !c.url && !c.name && !c.type && !c.yt && !c.file) return null;
    return c;
  }
  /* ===== العروض التقديمية (PPTX) =====
     الفهرس decks.json ثابت في التطبيق، والملفات نفسها على إصدارات المستودع (مش في تاريخ git).
     التطبيق مابينزّلش أي عرض غير لما المستخدم يدوس. */
  var DECKS = null, decksLoading = false;
  function loadDecks() {
    if (DECKS || decksLoading) return Promise.resolve(DECKS);
    decksLoading = true;
    var b = String(window.__IPC_BUILD_ID || '');
    function get() {
      return fetch('./decks.json' + (b ? ('?v=' + b) : ''), { cache: 'no-cache' })
        .then(function (r) { return r.ok ? r.json() : null; });
    }
    return get().then(function (j) {
      if (j && j.items) { DECKS = j; decksLoading = false; return DECKS; }
      return new Promise(function (res) { setTimeout(res, 1200); }).then(get).then(function (j2) {
        DECKS = (j2 && j2.items) ? j2 : null;
        decksLoading = false;
        return DECKS;
      });
    }).catch(function () { DECKS = null; decksLoading = false; return DECKS; });
  }
  function deckOf(unitId) { return (DECKS && DECKS.items) ? (DECKS.items[unitId] || null) : null; }
  /* المحاضرة الواحدة ممكن يكون لها أكتر من عرض (أجزاء) — بنرجّعهم مرتبين */
  function deckList(unitId) {
    var d = deckOf(unitId);
    if (!d) return [];
    if (d.decks && d.decks.length) return d.decks.filter(function (x) { return x && x.url; });
    return d.url ? [d] : [];
  }
  function mbTxt(bytes) {
    var n = Number(bytes || 0); if (!n) return '';
    var mb = n / 1048576;
    return arNum(mb >= 10 ? Math.round(mb) : Math.round(mb * 10) / 10).replace('.', '٫') + ' ميجا';
  }
  function deckCard(u) {
    var list = deckList(u.id), h = '<div class="card tr-block"><div class="tr-bh">' + (list.length > 1 ? ('العروض التقديمية (' + arNum(list.length) + ' أجزاء)') : 'العرض التقديمي') + '</div>';
    if (!list.length) {
      return h + '<div class="empty">العرض لسه ما وصلش — بيتحضّر وهينزل هنا.</div></div>';
    }
    list.forEach(function (d, i) {
      var part = d.part || (i + 1), multi = list.length > 1;
      var bits = [];
      if (d.slides) bits.push(arNum(d.slides) + ' شريحة');
      if (d.size) bits.push(mbTxt(d.size));
      if (d.added) { var dd = String(d.added).slice(0, 10).split('-'); if (dd.length === 3) bits.push(arNum(dd[2] + '/' + dd[1] + '/' + dd[0])); }
      var label = (multi ? ('جزء ' + arNum(part)) : '') + (d.title ? (multi ? ' · ' : '') + d.title : '');
      h += '<div class="dk-item">' +
        '<div class="dk-row">' + (d.thumb ? '<img class="dk-th" src="' + esc(d.thumb) + '" alt="" loading="lazy" onerror="this.style.display=\'none\'">' : '<div class="dk-th dk-ph">PPTX</div>') +
        '<div class="dk-meta"><b>' + esc(label || u.t) + '</b><small>' + bits.join(' · ') + '</small></div></div>' +
        '<a class="btn btn-primary dk-go" href="' + esc(d.url) + '" target="_blank" rel="noopener" download>' + (multi ? ('نزّل الجزء ' + arNum(part) + ' (PPTX)') : 'نزّل العرض (PPTX)') + '</a>' +
        '</div>';
    });
    h += '<div class="hint" style="margin-top:6px">بينزل على الموبايل ويفتح في PowerPoint أو Keynote.</div>';
    return h + '</div>';
  }

  /* محتوى المحاضرات المنقول من الدليل القومي (ملف ثابت في التطبيق) — بيظهر لو المشرف محطّش محتوى */
  var UCDEF = null, UCP = null, UCTRY = 0;
  function loadUnitContent() {
    if (UCDEF) return Promise.resolve(UCDEF);
    if (UCP) return UCP;
    UCP = fetch('./unit-content.json?t=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); })
      .then(function (j) {
        UCDEF = (j && typeof j === 'object') ? j : {};
        UCP = null;
        /* خرائط الوحدات: ملف صغير لكل وحدة (mind/<unit>.json) عشان منضخّمش unit-content.json */
        /* محتوى الوحدات اللي لسه فاضية: ملف صغير لكل وحدة في uc/<unit>.json
           بيملأ الوحدة بس لو ملهاش محتوى أصلاً، فمش بيغطي على أي محتوى محطوط من الإدارة */
        return fetch('./uc/index.json', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (ui) {
          var us3 = (ui && ui.units) ? ui.units : [];
          if (!us3.length) return null;
          return Promise.all(us3.map(function (u) {
            return fetch('./uc/' + encodeURIComponent(u) + '.json', { cache: 'no-store' })
              .then(function (r) { return r.ok ? r.json() : null; })
              .then(function (c) { if (c && c.blocks && c.blocks.length && (!UCDEF[u] || !((UCDEF[u].blocks || []).length))) UCDEF[u] = c; })
              .catch(function () {});
          }));
        }).catch(function () { return null; })
        .then(function () { return fetch('./mind/index.json', { cache: 'no-store' }); })
        .then(function (r) { return r.ok ? r.json() : null; }).then(function (mi) {
          var us = (mi && mi.units) ? Object.keys(mi.units) : [];
          return Promise.all(us.map(function (u) {
            return fetch('./mind/' + encodeURIComponent(u) + '.json', { cache: 'no-store' })
              .then(function (r) { return r.ok ? r.json() : null; })
              .then(function (m) { if (m && UCDEF[u] && !(UCDEF[u].blocks || []).some(function (b) { return b.mind; })) { UCDEF[u].__mind = m; if (UCDEF[u].map) UCDEF[u].map = null; } })
              .catch(function () {});
          })).then(function () { return UCDEF; });
        }).catch(function () { return UCDEF; });
      })
      .then(function (x) {
        /* خرائط SVG: ملف لكل وحدة في mind/maps/ — بتتحمّل في UCDEF[u].map */
        return fetch('./mind/maps/index.json', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (mi2) {
          var us2 = (mi2 && mi2.units) ? mi2.units : [];
          if (!us2.length) return x;
          return Promise.all(us2.map(function (u) {
            return fetch('./mind/maps/' + encodeURIComponent(u) + '.json', { cache: 'no-store' })
              .then(function (r) { return r.ok ? r.json() : null; })
              .then(function (m) { if (m && m.branches && UCDEF[u] && !UCDEF[u].map && !UCDEF[u].__mind) UCDEF[u].map = m; })
              .catch(function () {});
          })).then(function () { return UCDEF; });
        }).catch(function () { return x; });
      })
      .catch(function () { UCP = null; return null; });
    return UCP;
  }
  /* أرقام ومجالات زي 1000–5000 أو 10–12 بتتقلب في نص عربي RTL — بتتحط في bdi ltr */
  function isoNums(s) {
    return String(s == null ? '' : s).replace(/([0-9\u0660-\u0669][0-9\u0660-\u0669.,:\/\-\u2013\u2014]*[0-9\u0660-\u0669]|[0-9\u0660-\u0669])/g, '<bdi dir="ltr">$1</bdi>');
  }
  function mindRowHTML(n, depth) {
    var hasKids = !!(n.kids && n.kids.length);
    var chip = n.b ? '<button type="button" class="uc-mmb" data-mm-go="' + n.b + '" aria-label="' + esc('بلوك ' + n.b) + '">' + n.b + '</button>' : '';
    var title = '<button type="button" class="uc-mmt' + (hasKids ? ' br' : ' lf') + '" ' +
      (hasKids ? 'data-mm="1" aria-expanded="' + (depth === 0 ? 'true' : 'false') + '"' : 'data-mm-go="' + (n.b || '') + '"') + '>' +
      '<span class="uc-mmk">' + isoNums(esc(n.t || '')) + '</span>' +
      (hasKids ? '<span class="uc-mmico" aria-hidden="true">+</span>' : '') + '</button>';
    var out = '<div class="uc-mmn' + ((hasKids && depth === 0) ? ' open' : '') + '"><div class="uc-mmh">' + title + chip + '</div>';
    if (hasKids) out += '<div class="uc-mmch">' + n.kids.map(function (k) { return mindRowHTML(k, depth + 1); }).join('') + '</div>';
    return out + '</div>';
  }
  function mindHTML(m) {
    if (!m || !m.root) return '';
    return '<div class="uc-mind">' +
      '<div class="uc-mindcap">دوس على أي فرع يفتح أو يقفل، ودوس على الرقم يوديك على البلوك اللي جواه في الوحدة.</div>' +
      '<div class="uc-mmroot">' + mindRowHTML(m.root, 0) + '</div></div>';
  }
  function unitContentHTML(uc) {
    ucStyles();
    bindZoom();
    var h = '<div class="uc-src">' + isoNums(esc(uc.src || '')) + '</div>';
    var chs = uc.chapters || [];
    if (chs.length) {
      h += '<div class="uc-chbar">' + chs.map(function (t, i) {
        return '<button type="button" class="uc-chb" data-uc-ch="' + (i + 1) + '">' + isoNums(esc(t)) + '</button>';
      }).join('') + '</div>';
    }
    var prevCh = null;
    (uc.blocks || []).forEach(function (b, bi) {
      if (b.ch && b.ch !== prevCh) {
        prevCh = b.ch;
        h += '<div class="uc-ch" id="uc-ch-' + b.ch + '">' + isoNums(esc(chs[b.ch - 1] || '')) + '</div>';
      }
      h += '<div class="uc-h" id="uc-b-' + (bi + 1) + '">' + isoNums(esc(b.h || '')) + (b.p ? ' <span class="uc-p">' + isoNums(esc(b.p)) + '</span>' : '') + '</div>';
      if (b.intro) h += '<div class="uc-i">' + isoNums(esc(b.intro)) + '</div>';
      if (b.mind) h += mindHTML(b.mind);
      if (bi === 0 && uc.__mind) h += mindHTML(uc.__mind);
      if (b.svg) h += '<div class="uc-svg">' + b.svg + '</div>';
      if (b.img) h += '<div class="uc-img"><img src="' + esc(b.img) + '" alt="' + isoNums(esc(b.alt || b.h || '')) + '" loading="lazy">' + (b.cap ? '<div class="uc-cap">' + isoNums(esc(b.cap)) + '</div>' : '') + '</div>';
      if (b.table && (b.table.rows || []).length) {
        h += '<table class="uc-t"><thead><tr>' + (b.table.head || []).map(function (c) {
          return '<th>' + isoNums(esc(c)) + '</th>';
        }).join('') + '</tr></thead><tbody>' + b.table.rows.map(function (r) {
          return '<tr>' + r.map(function (c) { return '<td>' + isoNums(esc(c)) + '</td>'; }).join('') + '</tr>';
        }).join('') + '</tbody></table>';
      }
      if ((b.items || []).length) h += '<ul class="uc-l">' + b.items.map(function (x) {
        if (typeof x === 'string' || x == null) return '<li>' + isoNums(esc(x)) + '</li>';
        var v = x.v || '', lbl = v === 'match' ? 'مطابق' : (v === 'conflict' ? 'مخالف — محتاج قرار أحمد' : (v === 'missing' ? 'مش موجود في الدليل' : ''));
        return '<li>' + isoNums(esc(x.t || '')) +
          (lbl ? '<div class="uc-cmp"><span class="uc-b ' + (v === 'match' ? 'ok' : (v === 'conflict' ? 'bad' : 'na')) + '">' + lbl + '</span>' +
            (x.x ? '<span class="uc-b na">فيه جزء مش في الدليل</span>' : '') +
            (x.p ? '<span class="uc-b pg">' + isoNums(esc(x.p)) + '</span>' : '') + '</div>' : '') +
          (x.n ? '<div class="uc-cn">' + isoNums(esc(x.n)) + '</div>' : '') + '</li>';
      }).join('') + '</ul>';
    });
    if (uc.foot) h += '<div class="uc-note">' + isoNums(esc(uc.foot)) + '</div>';
    return h;
  }
  var UC_CSS = '.uc-t{width:100%;border-collapse:collapse;margin:8px 0;font-size:11.5px}' +
    '.uc-t th{background:#0f6b5f;color:#fff;font-size:11px;padding:6px 5px;border:1px solid #0f6b5f}' +
    '.uc-t td{padding:6px 5px;border:1px solid #d8e4e1;vertical-align:top;line-height:1.7}' +
    '.uc-t th:nth-child(1),.uc-t td:nth-child(1){width:26%}' +
    '.uc-t th:nth-child(2),.uc-t td:nth-child(2){width:34%}' +
    '.uc-t td{font-size:11px}' +
    '.uc-t tbody tr:nth-child(even) td{background:#f4faf9}' +
    '.uc-chbar{display:flex;gap:6px;margin:6px 0 10px}' +
    '.uc-chb{flex:1;min-height:44px;border:1px solid var(--line);background:#eef6f5;color:#0f3f3a;border-radius:11px;font-family:inherit;font-size:11px;font-weight:800;cursor:pointer;padding:4px 6px;line-height:1.35}' +
    '.uc-ch{margin:14px 0 6px;padding:7px 10px;background:#0f6b5f;color:#fff;border-radius:10px;font-size:12.5px;font-weight:800;text-align:center}' +
    '.uc-svg{margin:9px 0;background:#fff;border:1px solid var(--line);border-radius:12px;padding:6px;overflow:hidden}' +
    '.uc-svg svg{width:100%;height:auto;display:block}' +
    '.uc-img{margin:9px 0;background:#fff;border:1px solid var(--line);border-radius:12px;padding:6px}' +
    '.uc-img img{width:100%;height:auto;display:block;border-radius:8px;cursor:zoom-in}' +
    '.uc-img .uc-cap{font-size:11.5px;color:var(--muted);padding:6px 4px 2px;line-height:1.7}' +
    '.uc-cmp{display:flex;flex-wrap:wrap;gap:5px;margin-top:5px}' +
    '.uc-b{display:inline-block;white-space:nowrap;font-size:10px;font-weight:700;padding:2px 7px;border-radius:99px}' +
    '.uc-b.ok{background:#e6f4f1;color:#0f766e}.uc-b.na{background:#fdf3e3;color:#8a5a12}.uc-b.bad{background:#fde8e8;color:#a11717}' +
    '.uc-b.pg{background:#eef3f6;color:#43555f}' +
    '.uc-cn{font-size:11.5px;color:#6b7b84;line-height:1.8;margin-top:4px}' +
    '.uc-mind{margin:10px 0 12px;background:#fff;border:1px solid var(--line);border-radius:14px;padding:10px}' +
    '.uc-mindcap{font-size:11px;color:var(--muted);line-height:1.7;margin-bottom:8px}' +
    '.uc-mmn{position:relative}' +
    '.uc-mmh{display:flex;align-items:stretch;gap:6px;margin:5px 0}' +
    '.uc-mmt{flex:1;min-height:46px;display:flex;align-items:center;justify-content:space-between;gap:8px;border:1px solid var(--line);background:#f6faf9;border-radius:11px;padding:8px 11px;font:700 12.5px/1.5 inherit;color:#16323b;text-align:start;cursor:pointer}' +
    '.uc-mmt.br{background:#e8f2f0;border-color:#cfe0dd}' +
    '.uc-mmt.lf{background:#fff}' +
    '.uc-mmico{font:800 16px/1 inherit;color:#0f766e;flex:none}' +
    '.uc-mmb{min-width:46px;min-height:46px;flex:none;border:1px dashed #cfe0dd;background:#fff;color:#0f6b5f;border-radius:11px;font:800 12px/1 inherit;padding:0 6px;cursor:pointer}' +
    '.uc-mmch{display:none;margin-inline-start:12px;border-inline-start:2px solid #e3eeeb;padding-inline-start:8px}' +
    '.uc-mmn.open>.uc-mmch{display:block}';
  function ucStyles() {
    if (document.getElementById('uc-css')) return;
    var st = document.createElement('style'); st.id = 'uc-css'; st.textContent = UC_CSS; document.head.appendChild(st);
  }
  function ytId(url) {
    var m = String(url || '').match(/(?:youtu\.be\/|v=|embed\/)([A-Za-z0-9_-]{6,})/);
    return m ? m[1] : '';
  }

  /* ===== مشغل الفيديو جوه التطبيق ===== */
  var vidApiQueue = [];
  window.onYouTubeIframeAPIReady = function () {
    vidApiQueue.splice(0).forEach(function (f) { try { f(); } catch (e) {} });
  };
  function ytApi(cb) {
    if (window.YT && window.YT.Player) { cb(); return; }
    vidApiQueue.push(cb);
    if (!document.getElementById('yt-api')) {
      var sc = document.createElement('script');
      sc.id = 'yt-api'; sc.src = 'https://www.youtube.com/iframe_api';
      document.head.appendChild(sc);
    }
  }
  function closeVideo() {
    var ov = document.getElementById('vid-ov');
    if (ov) {
      var fr = ov.querySelector('iframe'); if (fr) fr.src = 'about:blank';
      ov.parentNode.removeChild(ov);
    }
    document.body.style.overflow = '';
    document.removeEventListener('keydown', vidEsc);
  }
  function vidEsc(e) { if (e.key === 'Escape') closeVideo(); }
  /* صورة في بلوك محتوى: الضغط عليها بيفتحها بحجم أكبر (الصفحة نفسها مش بتتكبر) */
  function zoomCSS() {
    if (document.getElementById('ucz-css')) return;
    var st = document.createElement('style');
    st.id = 'ucz-css';
    st.textContent = '.uc-zoom{position:fixed;inset:0;z-index:99999;background:rgba(8,16,20,.97);overflow:auto;-webkit-overflow-scrolling:touch}'
      + '.uc-zoom .zbar{position:sticky;top:0;display:flex;justify-content:flex-end;gap:8px;padding:8px;background:rgba(8,16,20,.92);z-index:2}'
      + '.uc-zoom .zbar button{width:48px;height:48px;border:0;border-radius:50%;background:rgba(255,255,255,.2);color:#fff;font-size:18px;cursor:pointer}'
      + '.uc-zoom .zbar .zl{color:#cfe6e2;font-size:12px;align-self:center;margin-inline-end:auto;padding-inline-start:10px}'
      + '.uc-zoom img{display:block;width:230%;max-width:none;height:auto}';
    document.head.appendChild(st);
  }
  function closeZoom() {
    var ov = document.getElementById('uc-zoom');
    if (ov && ov.parentNode) ov.parentNode.removeChild(ov);
    document.body.style.overflow = '';
    document.removeEventListener('keydown', zoomEsc);
  }
  function zoomEsc(e) { if (e.key === 'Escape') closeZoom(); }
  function openZoom(src, alt) {
    if (!src) return;
    zoomCSS(); closeZoom();
    var ov = document.createElement('div');
    ov.id = 'uc-zoom'; ov.className = 'uc-zoom';
    ov.innerHTML = '<div class="zbar"><span class="zl">اسحب عشان تشوف باقي المخطط</span>'
      + '<button type="button" aria-label="إغلاق">✕</button></div>'
      + '<img src="' + esc(src) + '" alt="' + esc(alt || '') + '">';
    document.body.appendChild(ov);
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', zoomEsc);
    ov.querySelector('button').addEventListener('click', closeZoom);
  }
  function bindZoom() {
    if (window.__ucZoomBound) return;
    window.__ucZoomBound = 1;
    document.addEventListener('click', function (e) {
      var t = e.target;
      if (t && t.tagName === 'IMG' && t.closest && t.closest('.uc-img')) {
        e.preventDefault();
        openZoom(t.getAttribute('src'), t.getAttribute('alt'));
      }
      var go = t && t.closest ? t.closest('[data-mm-go]') : null;
      if (go) {
        e.preventDefault();
        var bid = go.getAttribute('data-mm-go');
        var tgt = bid ? document.getElementById('uc-b-' + bid) : null;
        if (tgt) {
          tgt.scrollIntoView({ block: 'start' });
          tgt.style.transition = 'background .4s';
          tgt.style.background = '#fff3d6';
          setTimeout(function () { tgt.style.background = ''; }, 1400);
        }
        return;
      }
      var tg = t && t.closest ? t.closest('[data-mm]') : null;
      if (tg) {
        e.preventDefault();
        var box = tg.closest('.uc-mmn');
        if (box) {
          var on = box.classList.toggle('open');
          tg.setAttribute('aria-expanded', on ? 'true' : 'false');
        }
        return;
      }
    });
  }
  function vidMsg(stage, msg, id) {
    if (!stage) return;
    var d = document.createElement('div');
    d.className = 'vid-msg';
    d.innerHTML = '<div>' + esc(msg) + '</div>' +
      '<a class="btn" href="https://www.youtube.com/watch?v=' + id + '" target="_blank" rel="noopener">افتح على يوتيوب</a>';
    stage.appendChild(d);
  }
  var VID_CSS = '.vid-ov{position:fixed;inset:0;z-index:99999;background:rgba(8,16,20,.93);display:flex;align-items:center;justify-content:center;padding:0}' +
    '.vid-box{position:relative;width:100%;max-width:900px;background:#0b1418;overflow:hidden}' +
    '.vid-x{position:absolute;top:-46px;inset-inline-end:8px;width:40px;height:40px;border:0;border-radius:50%;background:rgba(255,255,255,.18);color:#fff;font-size:18px;line-height:1;cursor:pointer}' +
    '.vid-stage{position:relative;width:100%;padding-top:56.25%;background:#000;overflow:hidden}' +
    '.vid-slot{position:absolute;inset:0}' +
    '.vid-stage iframe,.vid-stage>div{position:absolute;inset:0;width:100% !important;height:100% !important;max-width:100%;border:0}' +
    '.vid-msg{position:absolute;inset:0;display:flex;flex-direction:column;gap:12px;align-items:center;justify-content:center;color:#e8eef1;font-size:13.5px;text-align:center;padding:18px;background:#0b1418}' +
    '.vid-msg .btn{background:#0f6b5f;color:#fff;border:0;border-radius:10px;padding:12px 16px;text-decoration:none;min-height:48px;display:inline-flex;align-items:center}' +
    '.vid-foot{padding:10px 12px;text-align:center}.vid-foot a{color:#9fd0c9;font-size:12.5px}' +
    '.vc-card{margin-top:8px}.vc-btn{position:relative;display:block;width:100%;border:0;padding:0;background:#000;border-radius:12px;overflow:hidden;cursor:pointer;min-height:48px}' +
    '.vc-th{display:block;width:100%;height:auto;opacity:.86}' +
    '.vc-play{position:absolute;inset:0;display:grid;place-items:center;color:#fff;font-size:34px;text-shadow:0 2px 10px rgba(0,0,0,.6)}' +
    '.vc-lab{position:absolute;bottom:0;inset-inline:0;background:rgba(8,20,24,.72);color:#fff;font-size:12.5px;padding:7px 10px;text-align:center}' +
    '.vc-link{margin-top:6px;font-size:12px}.vc-link a{color:#0f6b5f}';
  function vidCSS() {
    if (document.getElementById('vid-css')) return;
    var st = document.createElement('style');
    st.id = 'vid-css'; st.textContent = VID_CSS;
    document.head.appendChild(st);
  }
  function openVideo(url) {
    var id = ytId(url);
    if (!id) return;
    vidCSS();
    closeVideo();
    var ov = document.createElement('div');
    ov.id = 'vid-ov';
    ov.className = 'vid-ov';
    ov.innerHTML = '<div class="vid-box" role="dialog" aria-modal="true">' +
      '<button type="button" class="vid-x" aria-label="إغلاق">✕</button>' +
      '<div class="vid-stage"><div class="vid-slot" id="vid-slot"></div></div>' +
      '<div class="vid-foot"><a href="https://www.youtube.com/watch?v=' + id + '" target="_blank" rel="noopener">افتح على يوتيوب</a></div>' +
      '</div>';
    document.body.appendChild(ov);
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', vidEsc);
    ov.addEventListener('click', function (e) { if (e.target === ov) closeVideo(); });
    ov.querySelector('.vid-x').addEventListener('click', closeVideo);
    var stage = ov.querySelector('#vid-slot');
    var stageBox = ov.querySelector('.vid-stage');
    if (!navigator.onLine) { vidMsg(stageBox, 'محتاج إنترنت لتشغيل الفيديو', id); return; }
    ytApi(function () {
      if (!document.getElementById('vid-ov')) return;
      try {
        new YT.Player(stage, {
          videoId: id,
          width: '100%',
          height: '100%',
          host: 'https://www.youtube-nocookie.com',
          playerVars: { rel: 0, modestbranding: 1, playsinline: 1, autoplay: 1 },
          events: {
            onReady: function () { window.__vidOk = true; },
            onError: function (e) {
              var code = e && e.data;
              if (code === 101 || code === 150 || code === 100) vidMsg(stageBox, 'الفيديو ده مش متاح يتشغّل جوه التطبيق — صاحب الفيديو قافل التضمين', id);
              else vidMsg(stageBox, 'مش قادر أشغّل الفيديو ده هنا', id);
            }
          }
        });
      } catch (err) { vidMsg(stageBox, 'مش قادر أشغّل الفيديو ده هنا', id); }
      window.__vidOk = false;
      setTimeout(function () {
        var box = document.getElementById('vid-ov');
        if (!box || window.__vidOk || box.querySelector('.vid-msg')) return;
        vidMsg(box.querySelector('.vid-stage'), 'الفيديو مش ظاهر هنا — تقدر تفتحه على يوتيوب', id);
      }, 12000);
    });
  }
  window.IPCPlayer = { open: openVideo, close: closeVideo };


  /* ===== خريطة المحاضرة (مايند مابنج) =====
     خريطة تفاعلية: عقدة في النص، فروع حواليها، والدخول على أي فرع يفتح بنوده.
     كل النصوص جاية من محتوى الوحدة نفسه. سحب للتحريك وزرارين للتكبير. */
  var MM_CSS = '.mm-ov{position:fixed;inset:0;z-index:99998;background:#0b1418;display:flex;flex-direction:column}' +
    '.mm-top{display:flex;align-items:center;gap:8px;padding:10px 12px;color:#e8eef1}' +
    '.mm-top b{flex:1;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '.mm-x{width:40px;height:40px;border:0;border-radius:50%;background:rgba(255,255,255,.18);color:#fff;font-size:18px;line-height:1;cursor:pointer}' +
    '.mm-z{width:40px;height:40px;border:0;border-radius:10px;background:rgba(255,255,255,.14);color:#fff;font-size:17px;font-weight:800;cursor:pointer}' +
    '.mm-body{flex:1;position:relative;overflow:hidden;padding:4px 0 8px}' +
    '.mm-body svg{width:100%;height:100%;display:block;touch-action:none}' +
    '.mm-inline{overflow:hidden;background:#f6fbfa;border-radius:14px;padding:6px;margin:4px 0 8px}' +
    '.mm-inline svg{width:100%;height:auto;display:block;touch-action:manipulation}' +
    '.mm-sw{display:flex;gap:6px;padding:0 10px 8px}' +
    '.mm-swb{flex:1;min-height:44px;border:1px solid rgba(255,255,255,.22);background:rgba(255,255,255,.08);color:#cfe0e6;border-radius:11px;font-family:inherit;font-size:11.5px;font-weight:700;cursor:pointer}' +
    '.mm-swb.on{background:#0f6b5f;border-color:#0f6b5f;color:#fff}' +
    '.mm-foot{padding:0 12px 12px;color:#9fb3bd;font-size:11.5px;text-align:center;line-height:1.7}' +
    '.mm-card{margin:0 0 10px}' +
    '.mm-btn{width:100%;min-height:48px;border:1px solid var(--line);background:#0f6b5f;color:#fff;border-radius:12px;font-size:13px;font-weight:800;font-family:inherit;cursor:pointer}' +
    '.mm-card .mm-sub{font-size:11px;color:#6b7b84;margin-top:6px;text-align:center}';
  function mmCSS() {
    if (document.getElementById('mm-css')) return;
    var st = document.createElement('style'); st.id = 'mm-css'; st.textContent = MM_CSS; document.head.appendChild(st);
  }
  function mmWrap(txt, max) {
    var w = String(txt || '').split(/\s+/), lines = [], cur = '';
    for (var i = 0; i < w.length; i++) {
      var t = cur ? (cur + ' ' + w[i]) : w[i];
      if (t.length > (max || 16) && cur) { lines.push(cur); cur = w[i]; } else { cur = t; }
    }
    if (cur) lines.push(cur);
    return lines.slice(0, 4);
  }
  function mmNode(cx, cy, w, h, label, cls, ref, maxc) {
    var lines = mmWrap(label, maxc || 15);
    var lh = 13, top = cy - ((lines.length - 1) * lh) / 2 + 4;
    var t = lines.map(function (l, i) { return '<tspan x="' + cx + '" y="' + (top + i * lh) + '">' + esc(l) + '</tspan>'; }).join('');
    return '<g class="mm-n" data-mm-node="' + ref + '" style="cursor:pointer">' +
      '<rect x="' + (cx - w / 2) + '" y="' + (cy - h / 2) + '" width="' + w + '" height="' + h + '" rx="10" fill="' + cls.fill + '" stroke="' + cls.stroke + '" stroke-width="1.3"/>' +
      '<text text-anchor="middle" font-size="10.5" font-weight="700" fill="' + cls.ink + '">' + t + '</text></g>';
  }
  function mmTree(uc, openBi, mode) {
    var m = uc.map, B = m.branches || [], i;
    var R = { fill: '#0f6b5f', stroke: '#0f6b5f', ink: '#fff' };
    var BC = { fill: '#eef6f5', stroke: '#0f766e', ink: '#0f3f3a' };
    var KC = { fill: '#ffffff', stroke: '#9fc4bf', ink: '#22343c' };
    var ltr = mode === 'ltr';
    var W = mode === 'v' ? 360 : 380;
    var nodes = '', lines = '', H = 300;
    function MX(x) { return ltr ? (W - x) : x; }
    function box(xR, cy, w, label, cls, ref, maxc) {
      var ls = mmWrap(label, maxc || 16);
      var h = Math.max(36, 18 + ls.length * 13);
      var cx = MX(xR - w / 2);
      nodes += mmNode(cx, cy, w, h, label, cls, ref, maxc);
      return { xR: xR, xL: xR - w, cy: cy, h: h, bot: cy + h / 2, top: cy - h / 2 };
    }
    function seg(x1, y1, x2, y2, wd) {
      lines += '<line x1="' + MX(x1) + '" y1="' + y1 + '" x2="' + MX(x2) + '" y2="' + y2 + '" stroke="#4d6b72" stroke-width="' + (wd || 1.2) + '" stroke-linecap="round"/>';
    }
    if (mode === 'v') {
      var pad = 8, y0 = 26;
      var rt = box(W - pad, y0, 130, m.root || '', R, 'root', 14);
      var spine = W - pad - 14, startY = rt.bot + 30, step = 46, yy = startY, lastY = startY;
      B.forEach(function (b, bi) {
        var bn = box(W - pad - 26, yy, 186, b.t, BC, 'b' + bi, 28);
        seg(spine, rt.bot, spine, yy); seg(spine, yy, bn.xR, yy);
        lastY = yy;
        yy += step;
        if (openBi === bi) {
          var ks = b.k || [], kx = W - pad - 46, kw = 286, ky = yy + 2, ksp = W - pad - 34, kstep = 46;
          seg(ksp, bn.bot, ksp, ky + (ks.length - 1) * kstep);
          ks.forEach(function (k, ki) {
            var kn = box(kx, ky + ki * kstep, kw, k, KC, 'k' + bi + '_' + ki, 44);
            seg(ksp, kn.cy, kn.xR, kn.cy, 1);
            lastY = kn.cy;
          });
          yy = ky + (ks.length - 1) * kstep + kstep + 4;
        }
      });
      H = Math.max(300, lastY + 40);
    } else {
      var n = Math.max(B.length, 1), step2 = 44;
      H = Math.max(320, n * step2 + 30);
      var cy0 = H / 2;
      var rootR = W - 6, rootW = 68;
      var rt2 = box(rootR, cy0, rootW, m.root || '', R, 'root', 10);
      var spineX = rt2.xL - 14;
      var bR = spineX - 14, bW = 100;
      seg(rt2.xL, cy0, spineX, cy0);
      var ys = [];
      B.forEach(function (b, bi) { ys.push(cy0 + (bi - (n - 1) / 2) * step2); });
      seg(spineX, ys[0], spineX, ys[ys.length - 1]);
      B.forEach(function (b, bi) {
        var bn = box(bR, ys[bi], bW, b.t, BC, 'b' + bi, 18);
        seg(spineX, ys[bi], bn.xR, ys[bi]);
        if (openBi === bi) {
          var ks = b.k || [], kR = bn.xL - 16, kW = 142, kstep2 = 46;
          var ky0 = ys[bi] - ((ks.length - 1) * kstep2) / 2;
          ky0 = Math.max(14, Math.min(H - 14 - (ks.length - 1) * kstep2, ky0));
          var ksp = bn.xL - 8;
          seg(ksp, Math.min(ys[bi], ky0), ksp, Math.max(ys[bi], ky0 + (ks.length - 1) * kstep2));
          ks.forEach(function (k, ki) {
            var kn = box(kR, ky0 + ki * kstep2, kW, k, KC, 'k' + bi + '_' + ki, 22);
            seg(ksp, kn.cy, kn.xR, kn.cy, 1);
          });
        }
      });
    }
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="xMidYMid meet">' +
      '<g id="mm-g" transform="translate(0,0) scale(1)">' + lines + nodes + '</g></svg>';
  }
  function openMap(uc) {
    mmCSS();
    var old = document.getElementById('mm-ov'); if (old) old.parentNode.removeChild(old);
    var ov = document.createElement('div');
    ov.id = 'mm-ov'; ov.className = 'mm-ov';
    ov.innerHTML = '<div class="mm-top"><b>خريطة المحاضرة</b>' +
      '<button type="button" class="mm-z" data-mm-zoom="out">−</button>' +
      '<button type="button" class="mm-z" data-mm-zoom="in">+</button>' +
      '<button type="button" class="mm-x" data-mm-close="1" aria-label="إغلاق">✕</button></div>' +
      '<div class="mm-body" id="mm-body"></div>' +
      '<div class="mm-sw" id="mm-sw">' +
      '<button type="button" class="mm-swb" data-mm-mode="rtl">أفقي (من اليمين)</button>' +
      '<button type="button" class="mm-swb" data-mm-mode="v">رأسي</button>' +
      '<button type="button" class="mm-swb" data-mm-mode="ltr">أفقي (من الشمال)</button></div>' +
      '<div class="mm-foot">دوس على أي فرع يفتح بنوده · دوس على «السل» ترجع · اسحب تحرّك · + و − تكبير</div>';
    document.body.appendChild(ov);
    document.body.style.overflow = 'hidden';
    var mode = 'v', openBi = null, sc = 1, tx = 0, ty = 0, drag = null;
    function apply() {
      var g = ov.querySelector('#mm-g');
      if (g) g.setAttribute('transform', 'translate(' + tx + ',' + ty + ') scale(' + sc + ')');
    }
    function marks() {
      Array.prototype.forEach.call(ov.querySelectorAll('[data-mm-mode]'), function (b) {
        b.classList.toggle('on', b.getAttribute('data-mm-mode') === mode);
      });
    }
    function redraw() {
      ov.querySelector('#mm-body').innerHTML = mmTree(uc, openBi, mode);
      apply(); marks(); bindSvg();
    }
    function bindSvg() {
      var svg = ov.querySelector('#mm-body svg');
      if (!svg) return;
      svg.addEventListener('pointerdown', function (e) { drag = { x: e.clientX - tx, y: e.clientY - ty, moved: false }; });
      svg.addEventListener('pointermove', function (e) {
        if (!drag) return;
        tx = e.clientX - drag.x; ty = e.clientY - drag.y; drag.moved = true; apply();
      });
      svg.addEventListener('pointerup', function () { setTimeout(function () { drag = null; }, 30); });
      svg.addEventListener('pointercancel', function () { drag = null; });
      Array.prototype.forEach.call(svg.querySelectorAll('[data-mm-node]'), function (g) {
        g.addEventListener('click', function () {
          if (drag && drag.moved) return;
          var ref = g.getAttribute('data-mm-node');
          if (ref === 'root') { openBi = null; }
          else if (ref.charAt(0) === 'b') { var bi = Number(ref.slice(1)); openBi = (openBi === bi) ? null : bi; }
          else return;
          tx = 0; ty = 0; sc = 1; redraw();
        });
      });
    }
    ov.addEventListener('click', function (e) {
      var z = e.target.closest('[data-mm-zoom]');
      if (z) { sc = z.getAttribute('data-mm-zoom') === 'in' ? Math.min(2.2, sc + 0.25) : Math.max(0.6, sc - 0.25); apply(); return; }
      var md = e.target.closest('[data-mm-mode]');
      if (md) { mode = md.getAttribute('data-mm-mode'); tx = 0; ty = 0; sc = 1; redraw(); return; }
      if (e.target.closest('[data-mm-close]') || e.target === ov) { closeMap(); }
    });
    document.addEventListener('keydown', mmEsc);
    redraw();
    function closeMap() {
      var o = document.getElementById('mm-ov'); if (o) o.parentNode.removeChild(o);
      document.body.style.overflow = '';
      document.removeEventListener('keydown', mmEsc);
    }
    window.__mmClose = closeMap;
  }
  function mmEsc(e) { if (e.key === 'Escape' && window.__mmClose) window.__mmClose(); }
  function mapCard(u, uc) {
    if (!uc || !uc.map) return '';
    mmCSS(); mmInlineBind();
    return '<div class="card tr-block mm-card"><div class="tr-bh">خريطة المحاضرة</div>' +
      '<div class="mm-inline" data-mmi="' + esc(u.id) + '" data-bi="">' + mmTree(uc, null, 'v') + '</div>' +
      '<button type="button" class="mm-btn" data-mm-open="' + esc(u.id) + '">افتح الخريطة كبيرة</button>' +
      '<div class="mm-sub">دوس على أي فرع يفتح بنوده · وافتحها كبيرة لو حبيت تتحرك فيها.</div></div>';
  }
  function mmInlineBind() {
    if (window.__mmiBind) return;
    window.__mmiBind = 1;
    document.addEventListener('click', function (e) {
      var g = e.target && e.target.closest ? e.target.closest('.mm-inline [data-mm-node]') : null;
      if (!g) return;
      var box = g.closest('.mm-inline');
      var uid = box.getAttribute('data-mmi');
      var uc = (typeof UCDEF !== 'undefined' && UCDEF) ? UCDEF[uid] : null;
      if (!uc || !uc.map) return;
      var ref = g.getAttribute('data-mm-node'), cur = box.getAttribute('data-bi') || '', next;
      if (ref === 'root') next = '';
      else if (ref.charAt(0) === 'b') { var n = String(Number(ref.slice(1))); next = (cur === n) ? '' : n; }
      else return;
      box.setAttribute('data-bi', next);
      box.innerHTML = mmTree(uc, next === '' ? null : Number(next), 'v');
      e.preventDefault(); e.stopPropagation();
    }, true);
  }

  function videoCard(url) {
    var id = ytId(url);
    if (!id) return '';
    return '<div class="vc-card">' +
      '<button type="button" class="vc-btn" data-vid="' + esc(url) + '">' +
      '<img class="vc-th" src="https://i.ytimg.com/vi/' + id + '/hqdefault.jpg" alt="" loading="lazy" onerror="this.style.display=\'none\'">' +
      '<span class="vc-play">▶</span>' +
      '<span class="vc-lab">شاهد الفيديو</span></button>' +
      '<div class="vc-link"><a href="https://www.youtube.com/watch?v=' + id + '" target="_blank" rel="noopener">youtu.be/' + id + '</a></div>' +
      '</div>';
  }

  function linkerHTML(unitId) {
    var ids = (data.unitBank || {})[unitId] || [];
    if (!bank.sections.length) return '<div class="hint">الأسئلة لسه ما وصلتش.</div>';
    var prop = allItems().filter(function (i) { return (i.unit === unitId || (i.also || []).indexOf(unitId) >= 0) && !i.unitOk; }).length;
    var chips = bank.sections.map(function (s) {
      var on = ids.indexOf(s.id) >= 0;
      return '<button class="chip-btn' + (on ? ' on' : '') + '" type="button" data-tr-link="' + unitId + '|' + s.id + '">' + esc(s.title) + ' (' + s.items.length + ')</button>';
    }).join('');
    return '<div class="hint">' + (prop ? ('فيه ' + (prop === 1 ? 'سؤال واحد مقترح' : prop + ' أسئلة مقترحة') + ' للمحاضرة دي، ولسه محتاج' + (prop === 1 ? '' : 'ة') + ' اعتماد الربط في تبويب الإجابات عشان يظهر' + (prop === 1 ? '' : 'وا') + ' هنا.') : 'مفيش أسئلة مخصوصة للمحاضرة دي لسه.') + ' أو اربط قسم من البنك بنفسك:</div><div class="chips">' + chips + '</div>';
  }

  function unitView() {
    var u = unitOf(state.unitId), t = cur();
    if (!u) return unitsView();
    if (!UCDEF && UCTRY < 4) {
      UCTRY++;
      loadUnitContent().then(function () { if (UCDEF && state.view === 'unit') render(); });
    }
    var c = contentOf(u.id), items = itemsForUnit(u.id), p = unitProgress(t, u.id);
    var html = '<button class="back" type="button" data-tr-nav="units" style="padding:6px 0">→ كل المحاضرات</button>';
    html += '<div class="card tr-head"><b>' + unitLabel(u) + ' · ' + esc(u.t) + '</b>' + (u.d ? '<div style="font-size:11.5px;color:#4a5b64;margin:2px 0 4px">' + esc(u.d) + '</div>' : '') + '<small>' + (u.p ? ('صفحة ' + u.p + ' من البرنامج') : '') + (t ? ' · ' + esc(t.name) : '') + '</small></div>';
    var shAll = allItems().filter(function (i) { return (i.also || []).indexOf(u.id) >= 0; });
    if (shAll.length) {
      var ownT = unitOf(shAll[0].unit);
      html += '<div class="hint">فيه ' + shAll.length + ' سؤال مشترك من محاضرة «' + esc(ownT ? ownT.t : '') + '» بيخص تعامل الأقسام مع المغسلة — بيظهر هنا وفي محاضرتها بعد اعتماد الربط.</div>';
    }

    var adm = isAdmin();
    var uc0 = contentOf(u.id) ? null : (UCDEF ? UCDEF[u.id] : null);
    html += mapCard(u, uc0);
    html += '<div class="card tr-block"><div class="tr-bh">المحتوى' + (adm ? '' : ' <span style="font-weight:400;font-size:10.5px;color:#6b7b84">(قراءة بس — التعديل للمشرف)</span>') + '</div>';
    if (c && (c.updatedBy || c.updatedAt)) {
      html += '<div class="hint" style="margin-bottom:6px">آخر تعديل: ' + esc(String(c.updatedAt || '').slice(0, 10)) + (c.updatedBy ? ' — بواسطة ' + esc(c.updatedBy) : '') + (c.cloud ? ' · محفوظ على سيرفر المستشفى' : ' · على الجهاز بس') + '</div>';
    }
    var uc = (!c && UCDEF) ? UCDEF[u.id] : null;
    if (uc) {
      html += unitContentHTML(uc);
      if (adm) {
        html += '<div class="hint" style="margin-top:12px">لو عايز تستبدل المحتوى ده بمحتوى خاص بالمنشأة:</div>' +
          '<div class="fld"><label>رابط يوتيوب</label><input id="yt-' + u.id + '" type="url" placeholder="https://youtu.be/..." inputmode="url"></div>' +
          '<div class="tr-two"><button class="btn" type="button" data-tr-setyt="' + u.id + '">حفظ الرابط</button>' +
          '<button class="btn" type="button" data-tr-up="' + u.id + '">ارفع عرض</button></div>' +
          '<input type="file" id="file-' + u.id + '" class="hide" accept=".pdf,.ppt,.pptx,.doc,.docx,video/*">';
      }
    } else if (c) {
      if (c.type === 'youtube' && ytId(c.url)) {
        html += videoCard(c.url);
      } else if (c.type === 'file') {
        html += '<div class="tr-file">📎 ' + esc(c.name || 'عرض') + ' <button class="btn small" type="button" data-tr-open="' + u.id + '">افتح</button></div>';
      } else {
        html += '<div class="tr-file">🔗 <a href="' + esc(c.url) + '" target="_blank" rel="noopener">' + esc(String(c.url).slice(0, 60)) + '</a></div>';
      }
      if (adm) html += '<button class="mini-x" type="button" data-tr-clear="' + u.id + '">غيّر المحتوى</button>';
    } else if (!adm) {
      html += '<div class="hint">مفيش محتوى للمحاضرة دي لسه. المحتوى بيتحط من حساب مشرف المنشأة، وبيظهر لكل الأجهزة بعد كده.</div>';
    } else {
      html += '<div class="hint">مفيش محتوى للمحاضرة دي لسه. حط رابط يوتيوب، أو ارفع العرض التقديمي.</div>';
      html += '<div class="fld"><label>رابط يوتيوب</label><input id="yt-' + u.id + '" type="url" placeholder="https://youtu.be/..." inputmode="url"></div>';
      html += '<div class="tr-two"><button class="btn" type="button" data-tr-setyt="' + u.id + '">حفظ الرابط</button>' +
        '<button class="btn" type="button" data-tr-up="' + u.id + '">ارفع عرض</button></div>' +
        '<input type="file" id="file-' + u.id + '" class="hide" accept=".pdf,.ppt,.pptx,.doc,.docx,video/*">';
    }
    html += '</div>';

    html += deckCard(u);
    if (window.IPCSlides) html += IPCSlides.card(u.id);
    html += '<div class="card tr-block"><div class="tr-bh">أسئلة المحاضرة' + (items.length ? ' (' + p.answered + ' من ' + items.length + ')' : '') + '</div>' + (function(){ var shared = items.filter(function (i) { return i.unit !== u.id; }); if (!shared.length) return ''; var names = []; shared.forEach(function (i) { var t = (unitOf(i.unit) || {}).t || ''; if (t && names.indexOf(t) < 0) names.push(t); }); var topics = []; shared.forEach(function (i) { var st = sectionTitleOf(i); if (st && topics.indexOf(st) < 0) topics.push(st); }); return '<div class="hint">منهم ' + shared.length + (shared.length === 1 ? ' سؤال مشترك' : ' أسئلة مشتركة') + (names.length ? ' من محاضرة «' + esc(names.join('» و«')) + '»' : '') + (topics.length ? ' — موضوعها «' + esc(topics.join('» و«')) + '»' : '') + '، وهي أسئلة عامة على كل الأقسام مش خاصة بالمحاضرة دي، وبتظهر هنا وفي محاضرتها كمان.</div>'; })();
    if (!items.length) html += linkerHTML(u.id);
    else html += questionsHTML(items, (t && t.marks && t.marks['unit:' + u.id] && t.marks['unit:' + u.id].answers) || {}, 'unit:' + u.id);
    html += '</div>';

    html += '<div class="card tr-block"><div class="tr-bh">الخلاص</div>' +
      '<div class="hint">التطبيق بيسجّل الإنجاز، يوتيوب مابيسجّلش. خلّص الأسئلة أو دوس «خلصت».</div>' +
      '<button class="btn ' + (p.done ? '' : 'btn-primary') + '" type="button" data-tr-done="' + u.id + '"' + (p.done ? ' disabled' : '') + '>' +
      (p.done ? '✓ المحاضرة خلصت' : 'خلصت') + '</button>' +
      (p.scorable ? '<div class="hint" style="margin-top:8px">صح: ' + p.correct + ' من ' + p.scorable + ' (إجابات مبدئية، محتاجة اعتماد)</div>' : '') +
      '</div>';
    return html;
  }

  /* ===== بنك الأسئلة ===== */
  function bq() { return state.bq || (state.bq = { q: '', sec: '', unit: '', flag: false, ans: '', group: 'section', open: {} }); }
  function bankAnswers() { var t = cur(); return (t && t.marks && t.marks['bank'] && t.marks['bank'].answers) || {}; }
  function qType(it) { return (it.options && it.options.length) ? 'اختيار من متعدد' : 'سؤال مفتوح'; }
  function unitNameOf(id) { var u = unitOf(id); return u ? unitLabelFull(u) : (id || 'بدون محاضرة'); }
  function matchQ(it, f) {
    if (f.q) {
      var hay = [it.q, it.q_en, it.term_en, it.model, it.model_en].join(' ').toLowerCase();
      if (hay.indexOf(f.q.toLowerCase()) < 0) return false;
    }
    if (f.unit) { var us = [it.unit].concat(it.also || []); if (us.indexOf(f.unit) < 0) return false; }
    if (f.flag && !it.flag) return false;
    if (f.ng && !it.noguide) return false;
    if (f.ans === 'yes' && bankAnswers()[it.n] == null) return false;
    if (f.ans === 'no' && bankAnswers()[it.n] != null) return false;
    return true;
  }
  function bankFiltered() {
    var f = bq(), out = [];
    bank.sections.forEach(function (s) {
      if (f.sec && s.id !== f.sec) return;
      s.items.forEach(function (it) { if (matchQ(it, f)) out.push({ it: it, sec: s }); });
    });
    return out;
  }
  function bankFilterBar() {
    var f = bq();
    var unitOpts = UNITS.map(function (u) {
      var n = allItems().filter(function (it) { return it.unit === u.id || (it.also || []).indexOf(u.id) >= 0; }).length;
      return '<option value="' + u.id + '"' + (f.unit === u.id ? ' selected' : '') + '>' + unitLabel(u) + ' · ' + esc(u.t) + ' (' + n + ')</option>';
    }).join('');
    var secOpts = bank.sections.map(function (s) {
      return '<option value="' + esc(s.id) + '"' + (f.sec === s.id ? ' selected' : '') + '>' + esc(s.title) + ' (' + s.items.length + ')</option>';
    }).join('');
    return '<div class="card tr-block" style="padding:10px">' +
      '<input type="search" data-tr-bq="1" value="' + esc(f.q) + '" placeholder="دوّر في نص السؤال…" style="width:100%;padding:11px 12px;border:1px solid #cfd8dc;border-radius:10px;font:inherit;font-size:13px;background:#fff">' +
      '<div class="tr-two" style="margin-top:8px">' +
      '<label style="font-size:10.5px;color:#6b7b84;flex:1">القسم<select data-tr-bsec="1" style="width:100%;margin-top:3px;padding:9px 6px;border:1px solid #cfd8dc;border-radius:9px;font:inherit;font-size:12px;background:#fff"><option value="">كل الأقسام</option>' + secOpts + '</select></label>' +
      '<label style="font-size:10.5px;color:#6b7b84;flex:1">المحاضرة<select data-tr-bunit="1" style="width:100%;margin-top:3px;padding:9px 6px;border:1px solid #cfd8dc;border-radius:9px;font:inherit;font-size:12px;background:#fff"><option value="">كل المحاضرات</option>' + unitOpts + '</select></label>' +
      '</div>' +
      '<div class="chips" style="margin-top:9px">' +
      '<button class="chip-btn' + (f.flag ? ' on' : '') + '" type="button" data-tr-bflag="1">⚑ المعلَّم بس</button>' +
      '<button class="chip-btn' + (f.ng ? ' on' : '') + '" type="button" data-tr-bng="1">مش في الدليل بس</button>' +
      '<button class="chip-btn' + (f.ans === 'yes' ? ' on' : '') + '" type="button" data-tr-bans="yes">اتجاوب</button>' +
      '<button class="chip-btn' + (f.ans === 'no' ? ' on' : '') + '" type="button" data-tr-bans="no">لسه</button>' +
      '<button class="chip-btn' + (f.group === 'unit' ? ' on' : '') + '" type="button" data-tr-bgroup="1">' + (f.group === 'unit' ? 'عرض بالمحاضرة' : 'عرض بالقسم') + '</button>' +
      '</div>' +
      '<div class="tr-two" style="margin-top:9px">' +
      '<button class="btn" type="button" data-tr-bprint="1">طباعة A4</button>' +
      '<button class="btn" type="button" data-tr-bxls="1">تصدير Excel</button>' +
      '</div></div>';
  }
  function qState(it) { return it.approved ? '✓ معتمد' : (it.noguide ? 'مش في الدليل القومي — للمراجعة' : (it.needsOptions ? 'محتاج ضبط اختيارات' : 'مقترح')); }
  function qStatus(it) {
    return '<span class="tr-' + (it.approved ? 'ok' : 'pend') + '">' + qState(it) + '</span>' +
      (it.flag ? '<span class="tr-flag">⚑ محتاج مراجعة</span>' : '');
  }
  function bqCount() {
    var n = bankFiltered().length, tot = allItems().length;
    return n === tot ? '' : (' · ظاهر دلوقتي: ' + n);
  }
  function bankView() {
    if (!bank.sections.length) return '<div class="empty">بنك الأسئلة لسه ما وصلش.</div>';
    var mode = state.bq.mode || 'study';
    var adm = isAdmin();
    var toggle = '<div class="chips" style="margin-bottom:9px">' +
      '<button class="chip-btn' + (mode === 'study' ? ' on' : '') + '" type="button" data-bq-mode="study">مذاكرة</button>' +
      (adm ? '<button class="chip-btn' + (mode === 'review' ? ' on' : '') + '" type="button" data-bq-mode="review">مراجعة</button>' : '') +
      '<button class="chip-btn' + (lang() === 'en' ? ' on' : '') + '" type="button" data-tr-lang="1" style="margin-inline-start:auto">' + (lang() === 'en' ? 'عربي' : 'EN') + '</button>' +
      '</div>';
    if (mode === 'review') {
      return toggle + (adm ? keysView() : '<div class="empty">المراجعة للمشرف بس.</div>');
    }
    var html = toggle + bankNote();
    html += '<div class="card tr-head"><b>بنك الأسئلة</b><small>' + allItems().length + ' سؤال في ' + bank.sections.length + ' أقسام — للمذاكرة، مفيش تسجيل إجابات' + '<span id="bqCount">' + esc(bqCount()) + '</span></small></div>';
    html += bankFilterBar();
    html += '<div id="bqList">' + bankList() + '</div>';
    return html;
  }
  function bankList() {
    var f = bq(), rows = bankFiltered(), html = '';
    if (!rows.length) return '<div class="empty">مفيش أسئلة مطابقة للفلتر ده.</div>';
    if (f.group === 'unit') {
      var groups = {};
      rows.forEach(function (r) { var k = r.it.unit || '_'; (groups[k] = groups[k] || []).push(r); });
      Object.keys(groups).sort(function (a, b) { return (unitOf(a) ? unitOf(a).n : 99) - (unitOf(b) ? unitOf(b).n : 99); }).forEach(function (k) {
        var g = groups[k], key = 'u:' + k, open = !!f.open[key];
        html += '<div class="card tr-block"><button type="button" data-tr-btoggle="' + esc(key) + '" style="width:100%;background:transparent;border:0;text-align:right;font:inherit;padding:0;min-height:44px"><span class="tr-bh" style="display:block">' + (open ? '▾ ' : '▸ ') + esc(unitNameOf(k)) + ' (' + g.length + ')</span></button>';
        if (open) {
          g.forEach(function (r) {
            html += '<div class="hint" style="margin-top:6px">' + esc(r.sec.title) + '</div>';
            html += questionsHTML([r.it], {}, 'bank', true);
          });
        }
        html += '</div>';
      });
    } else {
      var bySec = {};
      rows.forEach(function (r) { (bySec[r.sec.id] = bySec[r.sec.id] || []).push(r.it); });
      bank.sections.forEach(function (s) {
        var list = bySec[s.id]; if (!list || !list.length) return;
        var key = 's:' + s.id, open = !!f.open[key];
        var ansd = list.filter(function (it) { return bankAnswers()[it.n] != null; }).length;
        html += '<div class="card tr-block"><button type="button" data-tr-btoggle="' + esc(key) + '" style="width:100%;background:transparent;border:0;text-align:right;font:inherit;padding:0;min-height:44px"><span class="tr-bh" style="display:block">' + (open ? '▾ ' : '▸ ') + esc(L(s.title, s.title_en)) + ' (' + list.length + ')' + (ansd ? ' · ' + ansd + ' اتجاوب' : '') + '</span></button>';
        if (open) {
          if (s.instruction || s.instruction_en) html += '<div class="hint" style="margin:6px 0 8px"' + dirA() + '>' + esc(L(s.instruction, s.instruction_en)) + '</div>';
          html += questionsHTML(list, {}, 'bank', true);
        }
        html += '</div>';
      });
    }
    return html;
  }

  /* ===== طباعة وتصدير البنك ===== */
  function bankRowsForExport() {
    return bankFiltered().map(function (r, i) {
      var it = r.it;
      return [i + 1, r.sec.title, unitNameOf(it.unit), it.q, qType(it),
        ((it.options && it.options.length) ? (it.answer != null && it.options[it.answer] ? it.options[it.answer] : '') : (it.model || '')),
        qState(it) + (it.flag ? ' · ⚑ محتاج مراجعة' : '')];
    });
  }
  function bankPrint() {
    var rows = bankRowsForExport(), f = bq();
    var lbl = [];
    if (f.q) lbl.push('بحث: ' + f.q);
    if (f.sec) { var sx = null; bank.sections.forEach(function (s) { if (s.id === f.sec) sx = s; }); if (sx) lbl.push('القسم: ' + sx.title); }
    if (f.unit) lbl.push('المحاضرة: ' + unitNameOf(f.unit));
    if (f.flag) lbl.push('المعلَّم ⚑ بس');
    if (f.ans === 'yes') lbl.push('اتجاوب');
    if (f.ans === 'no') lbl.push('لسه');
    var css = '@page{size:A4 portrait;margin:12mm}' +
      'body{font-family:"Segoe UI",Tahoma,Arial,sans-serif;direction:rtl;color:#111;margin:0}' +
      'h1{font-size:14px;text-align:center;margin:0 0 4px}' +
      '.sub{font-size:10px;text-align:center;color:#444;margin-bottom:10px}' +
      'table{width:100%;border-collapse:collapse;font-size:9.5px}' +
      'th,td{border:1px solid #444;padding:3px 4px;vertical-align:top;text-align:right}' +
      'th{background:#eee;font-size:9px;text-align:center}' +
      'td.c{text-align:center;width:26px}td.s{width:70px;font-size:8.5px}td.t{width:52px;font-size:8.5px}';
    var body = rows.map(function (r) {
      return '<tr><td class="c">' + r[0] + '</td><td class="s">' + esc(r[1]) + '</td><td class="s">' + esc(r[2]) + '</td><td>' + esc(r[3]) + '</td><td class="t">' + esc(r[4]) + '</td><td>' + esc(r[5]) + '</td><td class="s">' + esc(r[6]) + '</td></tr>';
    }).join('');
    var doc = '<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>بنك الأسئلة</title><style>' + css + '</style></head><body>' +
      '<h1>بنك أسئلة مكافحة العدوى</h1><div class="sub">' + (lbl.length ? esc(lbl.join(' · ')) : 'كل الأسئلة') + ' — ' + rows.length + ' سؤال</div>' +
      '<table><thead><tr><th>رقم</th><th>القسم</th><th>المحاضرة</th><th>السؤال</th><th>النوع</th><th>الإجابة النموذجية</th><th>الحالة</th></tr></thead><tbody>' + body + '</tbody></table></body></html>';
    var w = window.open('', '_blank');
    if (!w) { alert('المتصفح منع فتح نافذة الطباعة'); return; }
    w.document.open(); w.document.write(doc); w.document.close();
    setTimeout(function () { try { w.focus(); w.print(); } catch (e) {} }, 700);
  }
  function bankExport() {
    var rows = bankRowsForExport();
    var head = ['رقم', 'القسم', 'المحاضرة', 'السؤال', 'النوع', 'الإجابة النموذجية', 'الحالة'];
    function cell(v) { v = String(v == null ? '' : v).replace(/"/g, '""'); return '"' + v + '"'; }
    var csv = [head.map(cell).join(',')].concat(rows.map(function (r) { return r.map(cell).join(','); })).join('\r\n');
    var blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'bank-' + new Date().toISOString().slice(0, 10) + '.csv';
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
    toast('اتصدّر ' + rows.length + ' سؤال — يفتح في Excel');
  }

  /* ===== الأسئلة ===== */
  function questionsHTML(items, answers, setId, study) {
    return '<div class="tr-qs">' + items.map(function (it) {
      var given = answers[it.n];
      var head = '<div class="tr-qh"><span class="tr-gn">' + (it.dn || it.n) + '</span>' +
        '<span class="tr-' + (it.approved ? 'ok' : 'pend') + '">' + qState(it) + '</span>' +
        (it.flag ? '<span class="tr-flag">⚑ محتاج مراجعة</span>' : '') + '</div>';
      var title = '<p' + dirA() + '>' + esc(L(it.q, it.q_en)) + (lang() === 'ar' && it.term_en ? ' <small class="tr-en">' + esc(it.term_en) + '</small>' : '') + '</p>';

      if (it.options && it.options.length) {
        var olist = (lang() === 'en' && it.options_en && it.options_en.length === it.options.length) ? it.options_en : it.options;
        var opts = optOrder(it).map(function (oi) {
          var o = olist[oi];
          var cls = '';
          if (study) { if (it.answer != null && oi === it.answer) cls = ' correct'; }
          else if (given != null) {
            if (it.answer != null && oi === it.answer) cls = ' correct';
            else if (oi === given) cls = ' wrong';
          }
          return '<button class="tr-opt' + cls + '" type="button"' + (study ? ' disabled' : (' data-tr-ans="' + setId + '|' + it.n + '|' + oi + '"')) + ((given != null || study) ? ' disabled' : '') + '>' + esc(o) + '</button>';
        }).join('');
        return '<div class="tr-q' + (it.noguide ? ' tr-ng' : '') + '">' + head + title + '<div class="tr-opts"' + dirA() + '>' + opts + '</div>' + srcLine(it) +
          (it.flag ? '<div class="tr-flagnote">' + esc(it.flag) + '</div>' : '') + '</div>';
      }

      var revealed = study || (state.revealed && state.revealed[setId + '|' + it.n]);
      var body;
      if (study) {
        body = '<div class="tr-model"' + dirA() + '>' + esc(L(it.model, it.model_en)) + '</div>';
      } else if (given != null) {
        body = '<div class="tr-model"' + dirA() + '>' + esc(L(it.model, it.model_en)) + '</div><div class="tr-self">' + (given === 1 ? '✓ عرفتها' : '✗ مش متأكد') + '</div>';
      } else if (revealed) {
        body = '<div class="tr-model"' + dirA() + '>' + esc(L(it.model, it.model_en)) + '</div>' +
          '<div class="tr-two"><button class="btn" type="button" data-tr-ans="' + setId + '|' + it.n + '|1">عرفتها</button>' +
          '<button class="btn" type="button" data-tr-ans="' + setId + '|' + it.n + '|0">مش متأكد</button></div>';
      } else {
        body = '<button class="btn" type="button" data-tr-reveal="' + setId + '|' + it.n + '">شوف الإجابة</button>';
      }
      return '<div class="tr-q' + (it.noguide ? ' tr-ng' : '') + '">' + head + title + body + srcLine(it) +
        (it.flag ? '<div class="tr-flagnote">' + esc(it.flag) + '</div>' : '') + '</div>';
    }).join('') + '</div>';
  }

  /* ===== أسئلة الأقسام ===== */
  function deptView() {
    var t = cur();
    if (!t) return '<div class="empty">اختار متدرب الأول من السجل.</div>';
    var items = deptItems(t.dept), p = deptProgress(t), m = deptUnit(t.dept);
    var html = '<div class="card tr-head"><b>أسئلة قسم ' + esc(t.dept || '—') + '</b><small>' + esc(t.name) + ' · ' + esc(t.category) + '</small></div>';
    if (m) html += '<div class="hint">القسم ده اتربط بمحاضرة «' + esc(m.t) + '»' + (unitOf(m.u).p ? (' من البرنامج (ص ' + unitOf(m.u).p + ')') : ' (محاضرة إضافية)') + '.</div>';
    html += '<div class="card tr-block"><div class="tr-bh">الأسئلة' + (items.length ? ' (' + p.answered + ' من ' + items.length + ')' : '') + '</div>';
    if (!m) html += '<div class="hint">مفيش تدريب مخصوص للقسم ده في البرنامج. البرنامج فيه وحدات للأقسام دي وبس: ' + DEPT_MAP.map(function (d) { return d.t; }).join('، ') + '. التدريب الخاص بالقسم بيتعلّم من تحت بعد ما يتم.</div>';
    else if (!items.length) html += '<div class="hint">' + (allItems().filter(function (i) { return i.unit === m.u; }).length ? ('أسئلة محاضرة «' + esc(m.t) + '» لسه محتاجة اعتماد الربط في تبويب الإجابات، فمفيش أسئلة تتعرض هنا.') : ('مفيش أسئلة للمحاضرة «' + esc(m.t) + '» في بنك الأسئلة. التدريب الخاص بالقسم بيتعلّم من تحت بعد ما يتم.')) + '</div>';
    else html += questionsHTML(items, (t.marks && t.marks['dept:' + t.dept] && t.marks['dept:' + t.dept].answers) || {}, 'dept:' + t.dept);
    html += '<button class="btn ' + (p.done ? '' : 'btn-primary') + '" style="margin-top:10px" type="button" data-tr-deptdone="' + t.id + '"' + (p.done ? ' disabled' : '') + '>' + (p.done ? '✓ تدريب القسم تم' : 'علّم إن تدريب القسم تم') + '</button>';
    html += '</div>';
    return html;
  }

  /* ===== السجل ===== */
  function bankScoreTxt(x) {
    var p = bankProgress(x);
    if (!p.scorable) return 'بنك —';
    var ap = approvedCount(), tot = allItems().length;
    return 'بنك ' + p.correct + '/' + p.scorable + (ap === tot && tot ? '' : ' مبدئي');
  }

  /* ===== السجل: شرائح ===== */
  var CATMAP = [['تمريض', 'تمريض'], ['طبيب أسنان', 'طبيب أسنان'], ['أسنان', 'طبيب أسنان'], ['طبيب', 'طبيب بشري'],
    ['صيدل', 'صيدلي'], ['علاج طبيعي', 'علاج طبيعي'], ['فني', 'فني'], ['عمال', 'عمال'], ['عامل', 'عمال']];
  function mapCat(c) {
    var v = normAr(c || '');
    for (var i = 0; i < CATMAP.length; i++) if (v.indexOf(normAr(CATMAP[i][0])) >= 0) return CATMAP[i][1];
    return 'فئات أخرى';
  }
  function importStaff() {
    if (!window.IPCCloud || !IPCCloud.loadStaff) return Promise.resolve(0);
    var fac = myFac();
    if (!fac) return Promise.resolve(0);
    return IPCCloud.loadStaff(fac).then(function (rows) {
      if (!rows || !rows.length) return 0;
      var byId = {};
      data.trainees.forEach(function (t) { byId[t.id] = t; });
      var n = 0;
      rows.forEach(function (r) {
        var sid = String(r.staffId || r.id || '').trim();
        if (!sid) return;
        var id = 'st:' + sid;
        if (data.removedStaff && data.removedStaff[id]) return;
        var rec = byId[id];
        if (!rec) { rec = { id: id, marks: {}, deptMark: {}, createdAt: Date.now(), fromStaff: true }; data.trainees.push(rec); byId[id] = rec; }
        rec.fromStaff = true; rec.staffId = sid;
        rec.name = r.name || rec.name || '';
        rec.dept = (r.spec || r.ward || rec.dept || '');
        rec.category = mapCat(r.cat || r.job || '');
        rec.job = r.job || rec.job || '';
        n++;
      });
      data.staffSyncedAt = Date.now();
      save();
      return n;
    }).catch(function () { return 0; });
  }
  function hasAnyDone(t) {
    if (!t) return false;
    var mk = t.marks || {}, k;
    for (k in mk) if (mk[k] && mk[k].done) return true;
    var dm = t.deptMark || {};
    for (k in dm) if (dm[k] && dm[k].done) return true;
    return false;
  }
  /* إلغاء الإتمام: بترجّع الحالة لـ«ناقص» وتشيل العلامات — المحاولات والإجابات بتفضل زي ما هي */
  function clearDone(t) {
    if (!t) return 0;
    var n = 0, k;
    var mk = t.marks || {};
    for (k in mk) if (mk[k] && mk[k].done) { mk[k].done = false; delete mk[k].doneAt; n++; }
    var dm = t.deptMark || {};
    for (k in dm) if (dm[k] && dm[k].done) { dm[k].done = false; delete dm[k].doneAt; n++; }
    t.unmarkedAt = Date.now();
    return n;
  }
  /* الحالة على السيرفر: أعلام الموظف في مجموعة staff (المشرف بس يقدر يكتبها) */
  function pushStaffFlags(t, flags) {
    if (!t || !t.fromStaff || !t.staffId) return Promise.resolve('local');
    if (!window.IPCCloud || !IPCCloud.saveStaffTraining) return Promise.resolve('local');
    return IPCCloud.saveStaffTraining(t.staffId, flags || { a: false, b: false, c: false })
      .then(function () { return 'server'; })
      .catch(function () { return 'fail'; });
  }
  function flagNote(r) {
    if (r === 'server') return ' — اتحدّثت على السيرفر كمان';
    if (r === 'fail') return ' — السيرفر مارضيش التحديث (مشرف؟) فالتغيير على الجهاز بس';
    return ' — التغيير على الجهاز بس (مش من القوى البشرية)';
  }
  function dropTrainee(t) {
    if (!t) return null;
    data.trainees = data.trainees.filter(function (x) { return x.id !== t.id; });
    if (t.fromStaff && t.staffId) {
      data.removedStaff = data.removedStaff || {};
      data.removedStaff[t.id] = { at: Date.now(), name: t.name || '', staffId: t.staffId, rec: t };
    }
    if (state.traineeId === t.id) state.traineeId = null;
    save();
    return t;
  }
  var oddStaff = null;
  function loadOddStaff() {
    if (oddStaff !== null) return;
    oddStaff = [];
    if (!isAdmin() || !window.IPCCloud || !IPCCloud.loadStaffAll) return;
    var mine = String(myFac() || '');
    IPCCloud.loadStaffAll().then(function (l) {
      oddStaff = (Array.isArray(l) ? l : []).filter(function (x) { return String(x.facilityId || '') !== mine; });
      try { if (state.view === 'register') render(); } catch (e) {}
    }).catch(function () {});
  }
  function oddStaffHTML() {
    if (!isAdmin() || !oddStaff || !oddStaff.length) return '';
    var h = '<div class="card tr-block"><div class="tr-bh">مش على منشأتك (' + oddStaff.length + ')</div>' +
      '<div class="hint" style="margin-bottom:8px">دول موظفين متسجلين على منشأة تانية أو من غير منشأة — مش ظاهرين في القايمة. راجعهم من لوحة المشرف وصلّح منشأتهم.</div>';
    oddStaff.slice(0, 40).forEach(function (x) {
      h += '<div class="tr-mrow"><span>' + esc(x.name || 'من غير اسم') + (x.dept ? ' · ' + esc(x.dept) : '') + '</span>' +
        '<span class="tr-ov">' + esc(x.facilityName || x.facilityId || 'من غير منشأة') + '</span></div>';
    });
    if (oddStaff.length > 40) h += '<div class="hint">وفيه ' + (oddStaff.length - 40) + ' كمان.</div>';
    return h + '</div>';
  }
  function regTab() { return state.regTab || (state.regTab = 'people'); }
  function regBar() {
    var v = regTab();
    function b(k, t) { return '<button class="chip-btn' + (v === k ? ' on' : '') + '" type="button" data-reg-tab="' + k + '">' + t + '</button>'; }
    return '<div class="chips reg-chips" style="margin-bottom:9px">' + b('people', 'المتدربون') + b('board', 'لوحة المدرب') + b('analysis', 'تحليل المستوى') + b('attempts', 'سجل المحاولات') + b('coverage', 'التغطية (نموذج ٤)') + '</div>';
  }
  function rosterRows() {
    var q = normAr(state.regQ || ''), dq = normAr(state.regDept || ''), cq = state.regCat || '';
    return data.trainees.filter(function (x) {
      if (cq && x.category !== cq) return false;
      if (dq && normAr(x.dept || '').indexOf(dq) < 0) return false;
      if (q && normAr((x.name || '') + ' ' + (x.dept || '') + ' ' + (x.job || '')).indexOf(q) < 0) return false;
      return true;
    });
  }
  function regPeople() {
    var list = rosterRows(), t = cur(), html = '';
    var staffN = data.trainees.filter(function (x) { return x.fromStaff; }).length;
    var rmN = data.removedStaff ? Object.keys(data.removedStaff).length : 0;
    if (rmN) html += '<div class="hint" style="margin-bottom:8px">' + rmN + ' اسم متمسوحين من القايمة. <button class="btn small" type="button" data-tr-restore="1">رجّعهم</button></div>';
    html += '<div class="card tr-block"><div class="tr-bh">المتدربون (' + list.length + (list.length !== data.trainees.length ? ' من ' + data.trainees.length : '') + ')</div>';
    html += '<div class="hint" style="margin-bottom:8px">' + (staffN ? (staffN + ' اسم من القوى البشرية' + (data.staffSyncedAt ? (' · آخر مزامنة ' + new Date(data.staffSyncedAt).toLocaleDateString('ar-EG')) : '')) : 'مفيش أسماء متصلة بالقوى البشرية — سجّل دخول بحساب عضو معتمد عشان تنزل قايمة الموظفين') + '</div>';
    html += '<div class="tr-two" style="margin-bottom:8px"><div class="fld"><label>بحث بالاسم</label><input type="search" data-reg-q="1" value="' + esc(state.regQ || '') + '" autocomplete="off"></div>' +
      '<div class="fld"><label>القسم</label><input type="text" data-reg-dept="1" value="' + esc(state.regDept || '') + '" autocomplete="off"></div></div>';
    html += '<div class="chips" style="margin-bottom:9px"><button class="chip-btn' + (!state.regCat ? ' on' : '') + '" type="button" data-reg-cat="">كل الفئات</button>' +
      CATS.map(function (c) { return '<button class="chip-btn' + (state.regCat === c ? ' on' : '') + '" type="button" data-reg-cat="' + esc(c) + '">' + esc(c) + '</button>'; }).join('') + '</div>';
    if (!list.length) html += '<div class="hint">مفيش حد مطابق للفلتر.</div>';
    list.forEach(function (x) {
      var ov = traineeOverall(x), done = allDone(x);
      html += '<div class="tr-trainee' + (t && t.id === x.id ? ' on' : '') + '">' +
        '<button class="tr-pick" type="button" data-tr-pick="' + x.id + '"><b>' + esc(x.name) + '</b><small>' + esc(x.category) + (x.dept ? ' · ' + esc(x.dept) : '') + (x.fromStaff ? ' · من القوى البشرية' : '') + '</small></button>' +
        '<span class="tr-ov">' + pctTxt(ov) + '</span>' +
        '<span class="tr-ov" style="font-size:10px">' + bankScoreTxt(x) + '</span>' +
        (examSummary(x) ? '<span class="tr-ov" style="font-size:10px">' + esc(examSummary(x)) + '</span>' : '') +
        (cloudSummary(x) ? '<span class="tr-ov" style="font-size:10px;color:#0f5f66">' + esc(cloudSummary(x)) + '</span>' : '') +
        '<span class="tr-done ' + (done ? 'ok' : '') + '">' + (done ? 'أتم' : 'ناقص') + '</span>' +
        (deptUnit(x.dept) ? (function () {
          var dp = deptProgress(x);
          return '<button class="tr-deptmark' + (dp.done ? ' ok' : '') + '" type="button" data-tr-deptdone="' + x.id + '"' + (dp.done ? ' disabled' : '') + '>' + (dp.done ? '✓ تدريب ' + esc(x.dept) + ' تم' : 'علّم تدريب ' + esc(x.dept)) + '</button>';
        })() : '') +
        '<div class="tr-acts">' +
          '<button class="btn small" type="button" data-tr-unmark="' + x.id + '"' + (hasAnyDone(x) ? '' : ' disabled') + '>إلغاء التدريب</button>' +
          '<button class="btn small tr-rmbtn" type="button" data-tr-rm="' + x.id + '">مسح المتدرب</button>' +
        '</div>' +
        (state.rmAsk === x.id ?
          '<div class="tr-confirm">' +
            '<div class="hint">تمسح المتدرب كله من القايمة، ولا تشيل علامة الإتمام بس وتسيب المتدرب ومحاولاته؟</div>' +
            '<div class="tr-two"><button class="btn" type="button" data-tr-rmall="' + x.id + '">امسح المتدرب كله</button>' +
            '<button class="btn" type="button" data-tr-rmmark="' + x.id + '">علامة الإتمام بس</button></div>' +
            '<button class="btn small" type="button" data-tr-rmno="1" style="margin-top:6px">رجوع</button>' +
          '</div>' : '') + '</div>';
      if (t && t.id === x.id) html += traineeDetail(x);
    });
    html += '</div>';
    html += oddStaffHTML();
    html += '<div class="card tr-block"><div class="tr-bh">ضيف متدرب (زيادة يدوية)</div>' +
      '<div class="fld"><label>الاسم</label><input id="nt-name" type="text" autocomplete="off"></div>' +
      '<div class="tr-two"><div class="fld"><label>الفئة</label><select id="nt-cat">' + CATS.map(function (c) { return '<option>' + esc(c) + '</option>'; }).join('') + '</select></div>' +
      '<div class="fld"><label>القسم</label><input id="nt-dept" type="text" list="dl-dept" autocomplete="off"></div></div>' +
      '<div class="fld"><label>الوظيفة (اختياري)</label><input id="nt-role" type="text" autocomplete="off"></div>' +
      '<div class="hint" style="margin-top:8px">الأصل هو قايمة القوى البشرية؛ الإضافة اليدوية للحالات اللي مش في الملف.</div>' +
      '<div class="tr-err" id="nt-err"></div>' +
      '<button class="btn btn-primary" type="button" data-tr-add="1" style="margin-top:10px">ضيف المتدرب</button></div>';
    return html;
  }
  /* لوحة المدرب: حالة الإتمام + محاولات + فلاتر + ترتيب + عدّاد اللي لسه مامتحنوش */
  function boardF() { return state.board || (state.board = { dept: '', cat: '', from: '', to: '', sort: 'avg' }); }
  function regBoard() {
    if (!isAdmin()) return '<div class="empty">لوحة المدرب للمشرف بس.</div>';
    var f = boardF();
    var all = data.trainees.slice();
    if (!all.length) return '<div class="empty">مفيش متدربين في السجل لسه.</div>';
    var rows = all.map(function (t) {
      var at = (window.IPCTrainingRegister && IPCTrainingRegister.attempts) ? (IPCTrainingRegister.attempts(t.id) || []) : [];
      var st = (function () { var dp = deptProgress(t); return { done: allDone(t), dept: dp.done }; })();
      var avg = at.length ? Math.round(at.reduce(function (a, x) { return a + (Number(x.pct) || 0); }, 0) / at.length * 10) / 10 : null;
      return { t: t, n: at.length, avg: avg, last: at.length ? at[0].at : null, done: st.done, deptDone: st.dept };
    });
    var dq = normAr(f.dept || '');
    var list = rows.filter(function (r) {
      if (f.cat && r.t.category !== f.cat) return false;
      if (dq && normAr((r.t.dept || '') + ' ' + (r.t.name || '')).indexOf(dq) < 0) return false;
      if (f.from || f.to) {
        if (!r.last) return false;
        var d = new Date(r.last), x = d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
        if (f.from && x < f.from) return false;
        if (f.to && x > f.to) return false;
      }
      return true;
    });
    var so = f.sort || 'avg';
    list.sort(function (a, b) {
      if (so === 'name') return String(a.t.name || '').localeCompare(String(b.t.name || ''), 'ar');
      if (so === 'attempts') return b.n - a.n;
      if (so === 'done') return (a.done === b.done) ? (a.n - b.n) : (a.done ? 1 : -1);
      return ((a.avg == null ? 999 : a.avg) - (b.avg == null ? 999 : b.avg));
    });
    var doneN = rows.filter(function (r) { return r.done; }).length;
    var noEx = rows.filter(function (r) { return !r.n; }).length;

    var h = '<div class="card tr-block"><div class="tr-bh">لوحة المدرب (' + list.length + (list.length !== rows.length ? ' من ' + rows.length : '') + ')</div>';
    h += '<div class="tr-cov"><div><b>' + rows.length + '</b><small>متدربين</small></div>' +
      '<div><b>' + doneN + '</b><small>أتموا التدريب</small></div>' +
      '<div><b>' + noEx + '</b><small>لسه مامتحنوش</small></div></div>';
    h += '<div class="tr-two" style="margin-top:10px"><div class="fld"><label>القسم أو الاسم</label><input type="text" data-brd-dept="1" value="' + esc(f.dept || '') + '" autocomplete="off"></div>' +
      '<div class="fld"><label>الفئة</label><select data-brd-cat="1"><option value="">كل الفئات</option>' +
      CATS.map(function (c) { return '<option value="' + esc(c) + '"' + (f.cat === c ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('') + '</select></div></div>';
    h += '<div class="tr-two"><div class="fld"><label>من تاريخ</label><input type="date" data-brd-from="1" value="' + esc(f.from || '') + '"></div>' +
      '<div class="fld"><label>إلى تاريخ</label><input type="date" data-brd-to="1" value="' + esc(f.to || '') + '"></div></div>';
    h += '<div class="fld"><label>الترتيب</label><select data-brd-sort="1">' +
      [['avg', 'الأقل متوسط أولاً'], ['attempts', 'الأكتر محاولات أولاً'], ['done', 'اللي لسه ما أتمّوش أولاً'], ['name', 'بالاسم']].map(function (o) {
        return '<option value="' + o[0] + '"' + (so === o[0] ? ' selected' : '') + '>' + o[1] + '</option>';
      }).join('') + '</select></div>';
    h += '<div class="tr-tbl" style="margin-top:10px"><div class="tr-th"><span>المتدرب</span><span>أتم</span><span>القسم</span><span>محاولات</span><span>متوسط</span><span>آخر محاولة</span></div>';
    if (!list.length) h += '<div class="hint" style="padding:8px 0">مفيش حد مطابق للفلتر.</div>';
    list.forEach(function (r) {
      h += '<div class="tr-tr"><span class="tr-cat"><button class="btn small" type="button" data-reg-open="' + r.t.id + '" style="min-height:38px;font-size:11px">' + esc(r.t.name || 'من غير اسم') + '</button>' +
        (r.t.dept ? '<small>' + esc(r.t.dept) + '</small>' : '') + '</span>' +
        '<span class="' + (r.done ? 'ok' : '') + '">' + (r.done ? 'أتم' : 'ناقص') + '</span>' +
        '<span class="' + (r.deptDone ? 'ok' : '') + '">' + (r.deptDone ? '✓' : '—') + '</span>' +
        '<span>' + r.n + '</span><span>' + (r.avg == null ? '—' : pctTxt(r.avg)) + '</span>' +
        '<span>' + (r.last ? esc(whenShort(r.last)) : '—') + '</span></div>';
    });
    h += '</div>';
    h += '<div class="hint" style="margin-top:8px">«أتم» = احتياطات قياسية + عزل + تدريب القسم (تعريف نموذج ٤). «القسم» عمود تدريب القسم. المحاولات من الامتحانات بس.</div>';
    if (rows.filter(function (r) { return r.n && r.n < 2; }).length) {
      h += '<div class="tr-note">المتدربين اللي عندهم محاولة واحدة بس مكتوب عندهم المتوسط لكنه مش كفاية للحكم.</div>';
    }
    h += '</div>';
    return h;
  }
  function regAnalysis() {
    var t = cur();
    if (!t) return '<div class="card tr-block"><div class="tr-bh">تحليل المستوى</div><div class="hint">اختار متدرب من شريحة «المتدربون» الأول.</div></div>';
    return '<div class="card tr-block"><div class="tr-bh">' + esc(t.name) + (t.dept ? ' · ' + esc(t.dept) : '') + '</div><div class="hint">تحليل إجابات المتدرب من المحاولات المسجلة.</div></div>' +
      ((window.IPCDash && IPCDash.forTrainee) ? IPCDash.forTrainee(t.id) : '<div class="empty">التحليل مش متاح.</div>');
  }
  function allAttempts() {
    var out = [];
    try { (window.IPCExam && IPCExam._attempts ? IPCExam._attempts() : []).forEach(function (a) { out.push(a); }); } catch (e) {}
    data.trainees.forEach(function (x) { (x.exams || []).forEach(function (a) { out.push({ at: a.at, no: a.no, score: a.score, total: a.total, pct: a.pct, traineeName: x.name }); }); });
    (cloudAtt || []).forEach(function (a) {
      out.push({ at: a.createdAt || Number(a.localTs) || 0, no: a.no || '', score: a.correct, total: a.size, pct: a.pct, traineeName: a.staffName || a.linkedName || a.name || '', cloud: true });
    });
    out.sort(function (a, b) { return (Number(b.at) || 0) - (Number(a.at) || 0); });
    return out;
  }
  function regAttempts() {
    var list = allAttempts(), html = '<div class="card tr-block"><div class="tr-bh">سجل المحاولات (' + list.length + ')</div>';
    if (!list.length) return html + '<div class="hint">مفيش محاولات لسه.</div></div>';
    list.slice(0, 60).forEach(function (a) {
      var d = a.at ? new Date(Number(a.at) || a.at) : null;
      html += '<div class="tr-mrow"><span>' + (d && !isNaN(d) ? esc(whenShort(d.getTime())) : '') + ' · امتحان ' + esc(String(a.no || '')) + (a.traineeName ? ' · ' + esc(a.traineeName) : ' · من غير ربط') + (a.cloud ? ' · من السيرفر' : '') + '</span>' +
        '<span class="' + (Number(a.pct) >= 50 ? 'ok' : '') + '">' + Number(a.score || 0) + '/' + Number(a.total || 0) + ' · ' + pctTxt(Number(a.pct)) + '</span></div>';
    });
    html += '<div class="hint" style="margin-top:8px">المحاولات المربوطة بمتدرب بتظهر في تحليل مستواه.</div></div>';
    return html;
  }
  function regCoverage() {
    var cov = coverage(), html = '';
    html += '<div class="card tr-block"><div class="tr-bh">نسبة التغطية (نموذج ٤)</div>';
    html += '<div class="tr-cov"><div><b>' + pctTxt(cov.pct) + '</b><small>التغطية الإجمالية</small></div>' +
      '<div><b>' + cov.done + '</b><small>أتموا التدريب</small></div>' +
      '<div><b>' + cov.head + '</b><small>القوة الكلية</small></div></div>';
    html += '<div class="tr-tbl"><div class="tr-th"><span>الفئة</span><span>القوة</span><span>أتموا</span><span>التغطية</span></div>';
    cov.rows.forEach(function (r) {
      html += '<div class="tr-tr"><span class="tr-cat">' + esc(r.cat) + '<small>' + r.reg + ' مسجل</small></span>' +
        '<span><input class="tr-hc" type="number" inputmode="numeric" min="0" data-tr-head="' + esc(r.cat) + '" value="' + (r.head || '') + '" placeholder="0"></span>' +
        '<span>' + r.done + '</span><span>' + pctTxt(r.pct) + '</span></div>';
    });
    html += '<div class="tr-tr tr-total"><span class="tr-cat">الإجمالي<small>' + cov.reg + ' مسجل</small></span><span>' + cov.head + '</span><span>' + cov.done + '</span><span>' + pctTxt(cov.pct) + '</span></div>';
    html += '<div class="hint" style="margin-top:10px">' + esc(DEF) + '</div></div>';
    var un = cloudUnmatched();
    if (un.length) {
      html += '<div class="card tr-block"><div class="tr-bh">محتاجة مطابقة يدوية (' + un.length + ')</div>';
      un.slice(0, 20).forEach(function (a) {
        html += '<div class="tr-modtbl"><div class="tr-mrow"><span>' + esc(attDate(a)) + (a.track ? (' · ' + esc(a.track === 'ipc' ? 'مكافحة العدوى' : 'طبّي')) : '') + '</span>' +
          '<span class="' + (Number(a.pct) >= 50 ? 'ok' : '') + '">' + Number(a.correct || 0) + '/' + Number(a.size || 0) + ' · ' + pctTxt(Number(a.pct)) + '</span></div>' +
          '<div class="tr-mrow"><span><select class="tr-msel" data-tr-mselect="' + esc(a.id) + '"><option value="">اختار المتدرب…</option>' +
          data.trainees.map(function (y) { return '<option value="' + esc(y.id) + '">' + esc(y.name) + (y.dept ? (' · ' + esc(y.dept)) : '') + '</option>'; }).join('') +
          '</select></span><span><button class="btn tr-mbtn" type="button" data-tr-match="' + esc(a.id) + '">أكّد</button></span></div></div>';
      });
      html += '<div class="hint">دي محاولات اتربطت بالاسم بس من غير رقم متدرب — مابتتحسبش في سجل حد لحد ما تأكد المطابقة هنا.</div></div>';
    }
    return html;
  }
  /* ===== تأهيل رئيس الفريق: أيام البرنامج التأهيلي على سجل المتدرب =====
     اليوم بيتعلّم «خلص» لما المحاضرة المربوطة بيه تخلص (نفس بيانات المحاضرة، عدّاد واحد).
     الأيام اللي مالهاش وحدة مطابقة بتتعلّم يدوي، وبتتحفظ على السيرفر مع الموظف. */
  var DAY_UNIT = { 6: 'u04', 7: 'u01', 8: 'u16', 9: 'u02', 10: 'u05', 11: 'u07', 12: 'u12', 13: 'u06', 16: 'u17', 17: 'u10', 21: 'u14' };
  function progDays() {
    try { return (window.HT_DATA && HT_DATA.programme && HT_DATA.programme.days) || []; } catch (e) { return []; }
  }
  function dayUnit(d) { return DAY_UNIT[d] || ''; }
  function dayDone(t, d) {
    var u = dayUnit(d);
    if (u) return unitProgress(t, u).done;
    return !!(t && t.prepManual && t.prepManual[d]);
  }
  function prepCount(t) {
    var ds = progDays(), n = 0;
    ds.forEach(function (x) { if (dayDone(t, x.d)) n++; });
    return { done: n, total: ds.length };
  }
  function prepSnapshot(t) {
    var out = {};
    progDays().forEach(function (x) { if (dayDone(t, x.d)) out['d' + x.d] = true; });
    return out;
  }
  function pushPrep(t) {
    if (!t || !t.fromStaff || !t.staffId) return Promise.resolve('local');
    if (!window.IPCCloud || !IPCCloud.saveStaffPrep) return Promise.resolve('local');
    return IPCCloud.saveStaffPrep(t.staffId, prepSnapshot(t)).then(function () { return 'server'; }).catch(function () { return 'fail'; });
  }
  function regPrep() {
    var t = cur();
    if (!t) return '<div class="card tr-block"><div class="tr-bh">تأهيل رئيس الفريق</div><div class="hint">اختار متدرب من شريحة «المتدربون» الأول.</div></div>';
    var ds = progDays();
    if (!ds.length) return '<div class="card tr-block"><div class="tr-bh">تأهيل رئيس الفريق</div><div class="hint">محتوى البرنامج مش محمّل.</div></div>';
    var c0 = prepCount(t), linked = 0;
    ds.forEach(function (x) { if (dayUnit(x.d)) linked++; });
    var h = '<div class="card tr-block"><div class="tr-bh">' + esc(t.name) + (t.dept ? ' · ' + esc(t.dept) : '') + '</div>';
    h += '<div class="tr-flagnote">مسودة عمل داخلية — غير مُتحقَّق منها. المحتوى جاي من ملف واحد، محدش راجعه، وراجعه مع لجنة مكافحة العدوى قبل ما تعتمده.</div>';
    h += '<div class="tr-cov"><div><b>' + c0.done + '</b><small>خلص من ' + c0.total + ' يوم</small></div>' +
      '<div><b>' + pctTxt(c0.done ? Math.round(c0.done / c0.total * 1000) / 10 : 0) + '</b><small>نسبة التأهيل</small></div>' +
      '<div><b>' + linked + '</b><small>أيام مربوطة بوحدات</small></div></div>';
    h += '<div class="hint" style="margin-top:8px">الأيام المربوطة بتتعلّم «خلص» لوحدها لما المحاضرة بتخلص — نفس بيانات المحاضرة، مش عدّاد تاني. الباقي (' + (ds.length - linked) + ' يوم) بيتعلّم يدوي.</div>';
    h += '<div class="tr-tbl" style="margin-top:10px">';
    ds.forEach(function (x) {
      var u = dayUnit(x.d), dn = dayDone(t, x.d), un = u ? unitOf(u) : null;
      h += '<div class="pr-row">' +
        '<div class="pr-day">' + x.d + '</div>' +
        '<div class="pr-body"><b>' + esc(x.topic || '') + '</b>' +
          '<small>' + esc(x.task || '') + '</small>' +
          (un ? '<small class="pr-link"><button class="btn small" type="button" data-prep-unit="' + u + '">' + esc(unitLabelFull(un)) + '</button></small>'
              : '<small class="pr-man">مفيش محاضرة مطابقة — يدوي</small>') +
        '</div>' +
        '<div class="pr-st">' + (un
          ? '<span class="tr-done ' + (dn ? 'ok' : '') + '">' + (dn ? '✓ خلص' : 'ناقص') + '</span>'
          : '<button class="btn small' + (dn ? '' : ' btn-primary') + '" type="button" data-prep-day="' + x.d + '">' + (dn ? '✓ خلص' : 'علّمه خلص') + '</button>') +
        '</div></div>';
    });
    h += '</div></div>';
    return h;
  }

  /* واجهة لبرنامج تأهيل رئيس الفريق — بيتعرض في تاب «رئيس الفريق»، والحساب من نفس بيانات الوحدة */
  function prepInfoFor(tid, day) {
    var t = traineeOf(tid), u = dayUnit(day), ut = u ? unitOf(u) : null;
    return {
      unit: u,
      unitTitle: ut ? unitLabelFull(ut) : '',
      done: t ? dayDone(t, day) : false
    };
  }

  function registerView() {
    loadCloudAtt();
    loadOddStaff();
    var k = regTab();
    if (k === 'board') return regBar() + regBoard();
    if (k === 'analysis') return regBar() + regAnalysis();
    if (k === 'attempts') return regBar() + regAttempts();
    if (k === 'coverage') return regBar() + regCoverage();

    return regBar() + regPeople();
  }

  function traineeDetail(x) {
    var html = (window.IPCDash && IPCDash.forTrainee) ? IPCDash.forTrainee(x.id) : '';
    html += '<div class="tr-detail"><div class="tr-parts">' +
      partChip('الاحتياطات القياسية', stdDone(x)) +
      partChip('احتياطات العزل', isoDone(x)) +
      partChip('تدريب القسم', deptProgress(x).done) + '</div>';
    var cl = cloudFor(x);
    if (cl.length) {
      html += '<div class="tr-modtbl"><div class="tr-mrow" style="font-weight:700"><span>نتايج من السيرفر (' + cl.length + ')</span><span>النتيجة</span></div>';
      cl.slice(0, 8).forEach(function (a) {
        var dt = a.createdAt ? new Date(a.createdAt) : (a.localTs ? new Date(Number(a.localTs)) : null);
        var dstr = dt ? (('0' + dt.getDate()).slice(-2) + '/' + ('0' + (dt.getMonth() + 1)).slice(-2) + '/' + dt.getFullYear()) : '';
        html += '<div class="tr-mrow"><span>' + esc(dstr) + (a.track ? (' · ' + esc(a.track === 'ipc' ? 'مكافحة العدوى' : 'طبّي')) : '') + '</span>' +
          '<span class="' + (Number(a.pct) >= 50 ? 'ok' : '') + '">' + Number(a.correct || 0) + '/' + Number(a.size || 0) + ' · ' + pctTxt(Number(a.pct)) + '</span></div>';
      });
      html += '</div>';
    }
    var exs = Array.isArray(x.exams) ? x.exams : [];
    if (exs.length) {
      html += '<div class="tr-modtbl"><div class="tr-mrow" style="font-weight:700"><span>الامتحانات (' + exs.length + ')</span><span>النتيجة</span></div>';
      exs.slice(0, 8).forEach(function (a) {
        html += '<div class="tr-mrow"><span>' + esc(whenShort(a.at)) + ' · امتحان ' + esc(String(a.no || '')) + (a.dept ? ' · ' + esc(a.dept) : '') + '</span><span class="' + (a.pct >= 50 ? 'ok' : '') + '">' + a.score + '/' + a.total + ' · ' + pctTxt(a.pct) + '</span></div>';
      });
      html += '</div>';
    }
    html += '<div class="tr-modtbl">';
    UNITS.forEach(function (u) {
      var p = unitProgress(x, u.id);
      var lab = p.pct == null ? '—' : pctTxt(p.pct);
      if (p.done && p.total && p.answered < p.total) lab = pctTxt(100) + ' (' + p.answered + '/' + p.total + ')';
      html += '<div class="tr-mrow"><span>' + unitLabel(u) + ' · ' + esc(u.t) + '</span><span class="' + (p.done ? 'ok' : '') + '">' + lab + '</span></div>';
    });
    html += '</div></div>';
    return html;
  }

  function partChip(t, on) { return '<span class="tr-part ' + (on ? 'ok' : '') + '">' + (on ? '✓ ' : '○ ') + t + '</span>'; }
  /* ===== ستايل ===== */
  function injectCSS() {
    if (document.getElementById('tr-style')) return;
    var st = document.createElement('style');
    st.id = 'tr-style';
    st.textContent = [
      '.tr-who{display:flex;align-items:center;gap:10px;padding:11px 13px;margin-bottom:10px}',
      '.tr-who small{display:block;font-size:10px;color:var(--muted)}',
      '.tr-who b{display:block;font-size:13px}',
      '.tr-who .btn{margin-inline-start:auto;min-height:48px;flex:none}',
      '.tr-list{display:grid;gap:7px}',
      '.tr-row{display:flex;align-items:center;gap:10px;width:100%;text-align:right;background:var(--card);border:1px solid var(--line);border-radius:14px;padding:11px 12px;min-height:58px}',
      '.tr-num{min-width:28px;height:26px;padding:0 7px;border-radius:8px;background:var(--teal-soft);color:var(--teal-d);display:grid;place-items:center;font-size:11px;font-weight:800;flex:none;white-space:nowrap}',
      '.tr-t{flex:1;min-width:0;font-size:13px;font-weight:600;line-height:1.4}',
      '.tr-t small{display:block;font-size:10px;color:var(--muted);font-weight:400}',
      '.tr-s{font-size:10.5px;font-weight:700;color:var(--muted);white-space:nowrap}',
      '.tr-s.ok{color:var(--green)}.tr-s.warn{color:var(--amber)}',
      '.tr-head{padding:13px 14px;margin-bottom:10px}',
      '.tr-head b{display:block;font-size:15px}',
      '.tr-head small{display:block;font-size:11px;color:var(--muted);margin-top:3px}',
      '.tr-block{padding:13px 14px;margin-bottom:10px}',
      '.uc-src{font-size:10.5px;color:var(--muted);border-right:3px solid var(--teal);padding:2px 8px;margin-bottom:10px;line-height:1.5}',
      '.uc-h{font-size:12.5px;font-weight:800;color:var(--teal-d);margin:12px 0 5px;line-height:1.5}',
      '.uc-h:first-of-type{margin-top:2px}',
      '.uc-p{font-weight:700;font-size:10.5px;color:#fff;background:var(--teal);border-radius:99px;padding:1px 7px;margin-right:4px;white-space:nowrap}',
      '.uc-i{font-size:12px;color:#3b525d;margin:0 0 5px;line-height:1.65}',
      '.uc-l{margin:0;padding-right:16px}',
      '.uc-l li{font-size:12.5px;line-height:1.75;margin-bottom:6px}',
      '.uc-note{font-size:11px;color:#5b6f78;background:#f4f7f8;border-radius:8px;padding:8px 10px;margin-top:12px;line-height:1.6}',
      '.tr-bh{font-size:12px;font-weight:800;color:var(--teal-d);margin-bottom:9px}',
      '.tr-msel{width:100%;min-height:42px;border:1px solid var(--line);border-radius:10px;background:#fff;font:inherit;font-size:12px;padding:6px 8px}',
      '.tr-mbtn{min-height:42px;padding:0 12px;font-size:12px}',
      '.vid-ov{position:fixed;inset:0;z-index:9999;background:rgba(8,16,20,.92);display:flex;align-items:center;justify-content:center;padding:0}',
      '.vid-box{position:relative;width:100%;max-width:900px;background:#0b1418}',
      '.vid-x{position:absolute;top:-46px;inset-inline-end:8px;width:40px;height:40px;border:0;border-radius:50%;background:rgba(255,255,255,.16);color:#fff;font-size:18px;line-height:1;cursor:pointer}',
      '.vid-stage{position:relative;padding-top:56.25%;background:#000}',
      '.vid-stage iframe{position:absolute;inset:0;width:100%;height:100%;border:0}',
      '.vid-msg{position:absolute;inset:0;display:flex;flex-direction:column;gap:12px;align-items:center;justify-content:center;color:#e8eef1;font-size:13.5px;text-align:center;padding:18px;background:#0b1418}',
      '.vid-msg .btn{background:#0f6b5f;color:#fff;border:0;border-radius:10px;padding:12px 16px;text-decoration:none;min-height:48px;display:inline-flex;align-items:center}',
      '.vid-foot{padding:10px 12px;text-align:center}.vid-foot a{color:#9fd0c9;font-size:12.5px}',
      '.vc-card{margin-top:8px}.vc-btn{position:relative;display:block;width:100%;border:0;padding:0;background:#000;border-radius:12px;overflow:hidden;cursor:pointer;min-height:48px}',
      '.vc-th{display:block;width:100%;height:auto;opacity:.86}',
      '.vc-play{position:absolute;inset:0;display:grid;place-items:center;color:#fff;font-size:34px;text-shadow:0 2px 10px rgba(0,0,0,.6)}',
      '.vc-lab{position:absolute;bottom:0;inset-inline:0;background:rgba(8,20,24,.72);color:#fff;font-size:12.5px;padding:7px 10px;text-align:center}',
      '.vc-link{margin-top:6px;font-size:12px}.vc-link a{color:#0f6b5f}',
      '.tr-video iframe{position:absolute;inset:0;width:100%;height:100%;border:0}',
      '.tr-file{font-size:13px;padding:10px 0;word-break:break-all}',
      '.mini-x{border:0;background:transparent;color:var(--muted);font-size:11px;font-weight:700;padding:6px 0;text-decoration:underline}',
      '.tr-two{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px}',
      '.tr-qs{display:grid;gap:12px}',
      '.tr-q p{font-size:13px;font-weight:600;line-height:1.55;margin:0 0 8px}',
      '.tr-opts{display:grid;gap:6px}',
      '.tr-opt{text-align:right;min-height:46px;border:1px solid var(--line);background:#f8fbfc;border-radius:11px;padding:10px 12px;font-size:13px;color:var(--ink);font-weight:600}',
      '.tr-opt.correct{background:#e6f4ec;border-color:#8fcfae;color:var(--green)}',
      '.tr-opt.wrong{background:#fdeceb;border-color:#e3a9a4;color:var(--red)}',
      '.tr-cov{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;text-align:center;margin-bottom:12px}',
      '.tr-cov b{display:block;font-size:20px;font-weight:800;color:var(--teal-d)}',
      '.tr-cov small{display:block;font-size:10px;color:var(--muted)}',
      '.tr-tbl{border:1px solid var(--line);border-radius:12px;overflow:hidden}',
      '.tr-th,.tr-tr{display:grid;grid-template-columns:1.5fr 1fr .7fr .9fr;gap:4px;padding:8px 9px;font-size:11px;align-items:center}',
      '.tr-th{background:#f4f8fa;color:var(--muted);font-weight:700}',
      '.tr-tr{border-top:1px solid #eef3f6}',
      '.tr-total{background:#f4f8fa;font-weight:800}',
      '.tr-hc{width:44px;min-height:30px;border:1px solid var(--line);border-radius:8px;padding:2px 6px;font-size:12px;background:#fff;color:var(--ink)}',
      '.tr-cat{line-height:1.3}',
      '.tr-cat small{display:block;font-size:9.5px;color:var(--muted);font-weight:400;margin-top:2px}',
      '.tr-trainee{display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:9px 0;border-bottom:1px solid #eef3f6}',
      '.tr-acts{display:flex;gap:6px;width:100%;margin:4px 0 2px}',
      '.pr-row{display:flex;gap:8px;align-items:flex-start;padding:9px 2px;border-bottom:1px dotted #e6eef2}',
      '.pr-day{flex:none;width:26px;height:26px;border-radius:8px;background:var(--teal-soft);color:var(--teal-d);font-size:11.5px;font-weight:800;display:flex;align-items:center;justify-content:center}',
      '.pr-body{flex:1;min-width:0}',
      '.pr-body b{display:block;font-size:12.5px;line-height:1.5}',
      '.pr-body small{display:block;font-size:10.5px;color:var(--muted);line-height:1.55;margin-top:2px}',
      '.pr-link .btn{font-size:10.5px;padding:5px 8px;min-height:34px;margin-top:4px}',
      '.pr-man{color:#8a5b06}',
      '.pr-st{flex:none;padding-top:2px}',
      '.tr-acts .btn{flex:1;font-size:11.5px;padding:6px 8px;min-height:40px}',
      '.tr-rmbtn{color:#a3221a;border-color:#f0c9c5}',
      '.tr-confirm{width:100%;background:#fff7e8;border:1px solid #f0d9a8;border-radius:12px;padding:9px;margin:4px 0 6px}',
      '.tr-confirm .tr-two{display:flex;gap:6px;margin-top:8px}',
      '.tr-confirm .btn{flex:1;font-size:11.5px;min-height:42px}',
      '.tr-trainee.on{background:var(--teal-soft);border-radius:12px;padding:9px 8px;border-bottom:0}',
      '.tr-pick{flex:1;min-width:0;text-align:right;border:0;background:transparent;padding:0}',
      '.tr-pick b{display:block;font-size:13px}.tr-pick small{display:block;font-size:10px;color:var(--muted)}',
      '.tr-ov{font-size:12px;font-weight:800;color:var(--teal-d);white-space:nowrap}',
      '.tr-done{font-size:10px;font-weight:800;padding:3px 7px;border-radius:99px;background:#fdeceb;color:var(--red);white-space:nowrap}',
      '.tr-done.ok{background:#e6f4ec;color:var(--green)}',
      '.tr-x{border:0;background:transparent;color:#a9bcc6;font-size:15px;width:28px}',
      '.tr-detail{padding:6px 0 12px}',
      '.tr-parts{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px}',
      '.tr-ok{font-size:10px;font-weight:800;color:#0f5132;background:#e6f4ec;border-radius:8px;padding:3px 7px}',
      '.tr-pend{font-size:10px;font-weight:800;color:#8a5a00;background:#fdf3e3;border-radius:8px;padding:3px 7px}',
      '.tr-ta{width:100%;border:1px solid var(--line);border-radius:11px;padding:9px 11px;font-size:12px;font-family:inherit;background:#fff;color:var(--ink);line-height:1.7}',
      '.tr-part{font-size:10.5px;font-weight:700;padding:5px 9px;border-radius:99px;background:#f2f7f9;color:var(--muted)}',
      '.tr-part.ok{background:#e6f4ec;color:var(--green)}',
      '.tr-modtbl{display:grid;gap:3px}',
      '.tr-q.tr-ng{border:1px solid #e0b352;border-right:4px solid #c9820a;background:#fff8e6;border-radius:12px;padding:8px 10px;margin:8px 0}' +
      '.tr-ng .tr-qh .tr-pend{background:#fdecc8;color:#7a4c00;border:1px solid #e0b352}' +
      '.tr-mrow{display:flex;justify-content:space-between;gap:10px;font-size:11.5px;padding:4px 0;border-bottom:1px dotted #e6eef2}',
      '.tr-mrow span:last-child{font-weight:800;color:var(--muted);white-space:nowrap}',
      '.tr-mrow span.ok{color:var(--green)}',
      '.tr-err{font-size:11.5px;line-height:1.7;color:#9b1c1c;background:#fdeceb;border:1px solid #e3a9a4;border-radius:10px;padding:8px 10px;margin-top:8px;font-weight:700}',
      '.tr-err:empty{display:none}',
      '.tr-note{background:#fff7e8;border:1px solid #f0dcb4;color:#7a4d05;border-radius:12px;padding:9px 11px;font-size:11.5px;line-height:1.7;margin-bottom:10px;font-weight:600}',
      '.tr-qh{display:flex;align-items:center;gap:8px;margin-bottom:5px}',
      '.tr-gn{font-size:10px;font-weight:800;color:var(--muted);background:#f2f7f9;border-radius:6px;padding:2px 6px}',
      '.tr-flag{font-size:10px;font-weight:800;color:#8a5b06;background:#fff3d6;border-radius:99px;padding:3px 8px}',
      '.tr-flagnote{font-size:11px;color:#8a5b06;background:#fff9ec;border:1px dashed #e8cf9a;border-radius:9px;padding:7px 9px;margin-top:8px;line-height:1.6}',
      '.tr-model{font-size:12.5px;line-height:1.7;background:#f4f8fa;border-radius:10px;padding:10px 11px;margin-top:8px}',
      '.tr-self{font-size:12px;font-weight:800;color:var(--teal-d);margin-top:8px}',
      '.tr-en{font-size:10px;color:var(--muted);font-weight:400}',
      '.tr-q p small{font-weight:400}',
      '.dk-row{display:flex;gap:10px;align-items:center}',
      '.dk-th{width:104px;height:59px;border-radius:8px;object-fit:cover;background:#eef3f5;border:1px solid #dde5ea;flex:none}',
      '.dk-ph{display:grid;place-items:center;font-size:11px;font-weight:800;color:#6b7b84}',
      '.dk-meta{min-width:0}.dk-meta b{display:block;font-size:13px}.dk-meta small{display:block;font-size:11px;color:#6b7b84;margin-top:2px}',
      '.dk-go{display:block;text-align:center;margin-top:10px;min-height:48px;line-height:26px;text-decoration:none}',
      '.dk-item+.dk-item{margin-top:12px;padding-top:12px;border-top:1px solid #e8eef1}'
    ].join('');
    document.head.appendChild(st);
  }


  function toast(m) {
    var t = document.getElementById('toast');
    if (!t) return;
    t.textContent = m;
    t.classList.add('on');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { t.classList.remove('on'); }, 2200);
  }

  /* ===== ملفات العروض (IndexedDB) ===== */
  function idb() {
    return new Promise(function (res, rej) {
      var r = indexedDB.open('ipc-training', 1);
      r.onupgradeneeded = function () { if (!r.result.objectStoreNames.contains('files')) r.result.createObjectStore('files'); };
      r.onsuccess = function () { res(r.result); };
      r.onerror = function () { rej(r.error); };
    });
  }
  function putFile(key, blob) {
    return idb().then(function (db) {
      return new Promise(function (res, rej) {
        var tx = db.transaction('files', 'readwrite');
        tx.objectStore('files').put(blob, key);
        tx.oncomplete = function () { res(); };
        tx.onerror = function () { rej(tx.error); };
      });
    });
  }
  function getFile(key) {
    return idb().then(function (db) {
      return new Promise(function (res, rej) {
        var tx = db.transaction('files', 'readonly');
        var rq = tx.objectStore('files').get(key);
        rq.onsuccess = function () { res(rq.result); };
        rq.onerror = function () { rej(rq.error); };
      });
    });
  }

  function itemsForSet(setId) {
    if (setId === 'bank') return allItems();
    if (setId.indexOf('unit:') === 0) return itemsForUnit(setId.slice(5));
    if (setId.indexOf('dept:') === 0) return deptItems(setId.slice(5));
    return [];
  }

  /* ===== شاشة المراجع ===== */
  function sourcesView() {
    var html = '<div class="card tr-head"><b>المراجع</b><small>قايمة المراجع اللي بنك الأسئلة مبني عليها</small></div>';
    if (!srcMap) {
      html += '<div class="empty">بيحمّل المراجع…</div>';
      loadSources().then(function () { render(); });
      return html;
    }
    var arr = Object.keys(srcMap).map(function (k) { return srcMap[k]; });
    var ar = arr.filter(function (x) { return (x.lang || '') !== 'en'; });
    var en = arr.filter(function (x) { return (x.lang || '') === 'en'; });
    function blk(title, list) {
      if (!list.length) return '';
      var h = '<div class="card tr-block"><div class="tr-bh">' + esc(title) + ' (' + list.length + ')</div>';
      list.forEach(function (x) {
        var lb = (lang() === 'en' && x.label_en) ? x.label_en : (x.label || '');
        h += '<div class="tr-q" style="padding:8px 0"><div' + (lang() === 'en' ? ' dir="ltr" style="text-align:left"' : '') + '>' + esc(lb) + '</div>' +
          (x.url ? '<div class="hint"><a href="' + esc(x.url) + '" target="_blank" rel="noopener">' + esc(x.url) + '</a></div>' : '') + '</div>';
      });
      return h + '</div>';
    }
    html += blk('مراجع عربية', ar);
    html += blk('English references', en);
    return html;
  }

  function render() {
    var root = document.getElementById('trainRoot');
    if (!root) return;
    var html = (state.view === 'exams') ? '' : nav();
    if (state.view === 'unit') html += whoCard() + unitView();
    else if (state.view === 'bank') html += bankView();
    else if (state.view === 'keys') html += keysView();
    else if (state.view === 'dept') html += bankView();
    else if (state.view === 'exams') html += (window.IPCExam ? IPCExam.html() : '<div class="empty">مولد الامتحانات لسه بيحمّل…</div>');
    else if (state.view === 'ask') html += (window.IPCAsk ? IPCAsk.html() : '<div class="empty">شاشة «اسأل وافهم مكافحة» لسه بتتحمّل…</div>');
    else if (state.view === 'dash') html += registerView();
    else if (state.view === 'sources') html += sourcesView();
    else if (state.view === 'register') html += registerView();
    else html += whoCard() + unitsView();
    root.innerHTML = html;
    if (window.IPCExam) IPCExam.bind(root);
    if (window.IPCAsk) IPCAsk.bind(root);
  }

  function bind() {
    var root = document.getElementById('trainRoot');
    if (!root || root._bound) return;
    root._bound = true;

    /* مشغل الفيديو: بياخد الحدث قبل أي معالج تاني (capture) */
    root.addEventListener('click', function (e) {
      var tg = e.target;
      var vb = tg.closest ? tg.closest('[data-vid]') : null;
      if (vb) { e.preventDefault(); e.stopPropagation(); openVideo(vb.getAttribute('data-vid')); return; }
      var yl = tg.closest ? tg.closest('a[href*="youtube.com/"], a[href*="youtu.be/"]') : null;
      if (yl) { e.preventDefault(); e.stopPropagation(); openVideo(yl.getAttribute('href')); }
    }, true);

    root.addEventListener('click', function (e) {
      var el = e.target.closest('[data-tr-nav],[data-tr-unit],[data-tr-pick],[data-tr-del],[data-tr-add],[data-tr-ans],[data-tr-reveal],[data-tr-link],[data-tr-done],[data-tr-deptdone],[data-tr-setyt],[data-tr-clear],[data-tr-up],[data-tr-open],[data-key-set],[data-key-approve],[data-key-unit],[data-key-unitall],[data-tr-lang],[data-tr-match],[data-tr-bflag],[data-tr-bng],[data-tr-bans],[data-tr-bgroup],[data-tr-btoggle],[data-tr-bprint],[data-tr-bxls],[data-kng],[data-ktoggle],[data-ksec],[data-bq-mode],[data-reg-tab],[data-reg-cat],[data-reg-open],[data-tr-unmark],[data-tr-rm],[data-tr-rmall],[data-tr-rmmark],[data-tr-rmno],[data-tr-restore],[data-prep-day],[data-prep-unit],[data-mm-open],[data-uc-ch]');
      if (!el) return;
      var t = cur();
      var f0 = bq();

      if (el.hasAttribute('data-tr-bflag')) { f0.flag = !f0.flag; render(); return; }
      if (el.hasAttribute('data-tr-bng')) { f0.ng = !f0.ng; render(); return; }
      if (el.hasAttribute('data-tr-bans')) { var av = el.getAttribute('data-tr-bans'); f0.ans = (f0.ans === av ? '' : av); render(); return; }
      if (el.hasAttribute('data-tr-bgroup')) { f0.group = (f0.group === 'unit' ? 'section' : 'unit'); render(); return; }
      if (el.hasAttribute('data-tr-btoggle')) { var bk = el.getAttribute('data-tr-btoggle'); f0.open[bk] = !f0.open[bk]; render(); return; }
      if (el.hasAttribute('data-tr-bprint')) { bankPrint(); return; }
      if (el.hasAttribute('data-tr-bxls')) { bankExport(); return; }

      if (el.hasAttribute('data-key-set')) {
        var pr = el.getAttribute('data-key-set').split('|');
        data.keys[pr[0]] = data.keys[pr[0]] || {};
        data.keys[pr[0]].answer = Number(pr[1]);
        applyKeys(); save(); render(); return;
      }
      if (el.hasAttribute('data-key-unit')) {
        var ukey = el.getAttribute('data-key-unit');
        data.keys[ukey] = data.keys[ukey] || {};
        data.keys[ukey].unitOk = !data.keys[ukey].unitOk;
        applyKeys(); save(); render(); return;
      }
      if (el.hasAttribute('data-tr-lang')) {
        data.lang = (lang() === 'en' ? 'ar' : 'en');
        save(); render(); return;
      }
      if (el.hasAttribute('data-reg-open')) {
        state.traineeId = el.getAttribute('data-reg-open');
        state.regTab = 'analysis';
        render(); window.scrollTo(0, 0); return;
      }
      if (el.hasAttribute('data-reg-tab')) { state.regTab = el.getAttribute('data-reg-tab'); render(); window.scrollTo(0, 0); return; }
      if (el.hasAttribute('data-reg-cat')) { state.regCat = el.getAttribute('data-reg-cat'); render(); return; }
      if (el.hasAttribute('data-bq-mode')) { state.bq.mode = el.getAttribute('data-bq-mode'); render(); return; }
      if (el.hasAttribute('data-kng')) { kq().ng = !kq().ng; render(); return; }
      if (el.hasAttribute('data-ksec')) {
        var sid = el.getAttribute('data-ksec');
        var st = kq(); st.secs = st.secs || [];
        if (sid === '__all') st.secs = [];
        else { var ix = st.secs.indexOf(sid); if (ix >= 0) st.secs.splice(ix, 1); else st.secs.push(sid); }
        render(); return;
      }
      if (el.hasAttribute('data-ktoggle')) { var kk = el.getAttribute('data-ktoggle'); kq().open[kk] = !kq().open[kk]; render(); return; }
      if (el.hasAttribute('data-key-unitall')) {
        var cnt = 0;
        allItems().forEach(function (i) {
          if (!i.unit) return;
          if (!i.unitOk) cnt++;
          data.keys[i.id] = data.keys[i.id] || {};
          data.keys[i.id].unitOk = true;
        });
        applyKeys(); save(); render();
        if (window.toast) { try { window.toast('اتعتمدت ' + cnt + ' رابطة محاضرة'); } catch (e) {} }
        return;
      }
      if (el.hasAttribute('data-key-approve')) {
        var kid = el.getAttribute('data-key-approve');
        var kIt = null;
        allItems().forEach(function (x) { if (x.id === kid) kIt = x; });
        data.keys[kid] = data.keys[kid] || {};
        var nowOn = !data.keys[kid].approved;
        data.keys[kid].approved = nowOn;
        data.keys[kid].unitOk = nowOn ? !!(kIt && kIt.unit) : false;
        applyKeys(); save(); render(); return;
      }
      if (el.getAttribute('data-tr-nav') === 'prog') { if (window.IPCHeadTeam) IPCHeadTeam.openProg(); return; }
      if (el.hasAttribute('data-uc-ch')) {
        var cid = el.getAttribute('data-uc-ch');
        var cel = document.getElementById('uc-ch-' + cid);
        if (cel) cel.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
      if (el.hasAttribute('data-mm-open')) {
        var mid = el.getAttribute('data-mm-open');
        var muc = UCDEF ? UCDEF[mid] : null;
        if (muc && muc.map) openMap(muc); else toast('الخريطة لسه ما وصلتش');
        return;
      }
      if (el.hasAttribute('data-tr-nav')) { state.view = el.getAttribute('data-tr-nav'); render(); window.scrollTo(0, 0); return; }
      if (el.hasAttribute('data-tr-unit')) { state.view = 'unit'; state.unitId = el.getAttribute('data-tr-unit'); render(); window.scrollTo(0, 0); return; }

      if (el.hasAttribute('data-tr-pick')) { state.traineeId = el.getAttribute('data-tr-pick'); save(); render(); return; }

      if (el.hasAttribute('data-tr-match')) {
        var aid = el.getAttribute('data-tr-match');
        var sel = root.querySelector('[data-tr-mselect="' + aid + '"]');
        var tid = sel ? sel.value : '';
        if (!tid) { toast('اختار المتدرب الأول، وبعدين دوس «أكّد»'); return; }
        data.manualLinks = data.manualLinks || {};
        data.manualLinks[aid] = tid;
        save();
        var tn = '';
        data.trainees.forEach(function (y) { if (y.id === tid) tn = y.name; });
        var CC = window.IPCCloud;
        if (CC && CC.setAttemptStaff) {
          CC.setAttemptStaff(aid, tid, tn).then(function () {
            try { delete data.manualLinks[aid]; } catch (e) {}
            save(); cloudAtt = null; loadCloudAtt(); render();
            toast('اتأكدت المطابقة على السيرفر — بتظهر في سجل المتدرب على أي جهاز');
          }).catch(function () {
            render();
            toast('اتحفظت على الجهاز ده بس — مفيش صلاحية تحديث المحاولة على السيرفر');
          });
        } else {
          render();
          toast('اتحفظت على الجهاز ده بس');
        }
        return;
      }

      if (el.hasAttribute('data-prep-day')) {
        var tP = cur(), dd = Number(el.getAttribute('data-prep-day'));
        if (tP && dd) {
          tP.prepManual = tP.prepManual || {};
          tP.prepManual[dd] = !tP.prepManual[dd];
          save(); render();
          pushPrep(tP).then(function (r) { toast('اتسجّل' + flagNote(r)); });
        }
        return;
      }
      if (el.hasAttribute('data-prep-unit')) {
        var uP = el.getAttribute('data-prep-unit');
        state.view = 'unit'; state.unitId = uP; render(); window.scrollTo(0, 0);
        return;
      }

      if (el.hasAttribute('data-tr-unmark')) {
        var tU = traineeOf(el.getAttribute('data-tr-unmark'));
        if (tU) {
          clearDone(tU); save(); render();
          pushStaffFlags(tU, { a: false, b: false, c: false }).then(function (r) { toast('الإتمام اتلغى' + flagNote(r)); });
        }
        return;
      }
      if (el.hasAttribute('data-tr-rm')) { state.rmAsk = el.getAttribute('data-tr-rm'); render(); return; }
      if (el.hasAttribute('data-tr-rmno')) { state.rmAsk = ''; render(); return; }
      if (el.hasAttribute('data-tr-rmmark')) {
        var tM = traineeOf(el.getAttribute('data-tr-rmmark'));
        state.rmAsk = '';
        if (tM) {
          clearDone(tM); save(); render();
          pushStaffFlags(tM, { a: false, b: false, c: false }).then(function (r) { toast('علامة الإتمام اتشالت — المتدرب فضل في القايمة' + flagNote(r)); });
        }
        return;
      }
      if (el.hasAttribute('data-tr-rmall')) {
        var tR = dropTrainee(traineeOf(el.getAttribute('data-tr-rmall')));
        state.rmAsk = ''; render();
        if (tR) pushStaffFlags(tR, { a: false, b: false, c: false }).then(function (r) { toast('المتدرب اتمسح' + flagNote(r)); });
        return;
      }
      if (el.hasAttribute('data-tr-restore')) {
        var rm = data.removedStaff || {};
        Object.keys(rm).forEach(function (k) {
          var r = rm[k];
          if (r && r.rec) {
            var back = r.rec; back.id = back.id || k; back.fromStaff = true;
            if (!data.trainees.some(function (x) { return x.id === back.id; })) data.trainees.push(back);
          }
        });
        data.removedStaff = {}; save();
        importStaff().then(function () { render(); });
        toast('اللي اتمسح رجع للقايمة');
        return;
      }

      if (el.hasAttribute('data-tr-del')) {
        var id = el.getAttribute('data-tr-del');
        data.trainees = data.trainees.filter(function (x) { return x.id !== id; });
        if (state.traineeId === id) state.traineeId = null;
        save(); render(); toast('المتدرب اتمسح');
        return;
      }

      if (el.hasAttribute('data-tr-add')) {
        var nameEl = document.getElementById('nt-name');
        var name = (nameEl.value || '').trim();
        var errEl = document.getElementById('nt-err');
        if (!name) {
          if (errEl) errEl.textContent = 'الاسم مطلوب — اكتب اسم المتدرب في خانة «الاسم» فوق، والقسم اختياري.';
          if (nameEl) { nameEl.focus(); nameEl.scrollIntoView({ block: 'center' }); }
          return;
        }
        if (errEl) errEl.textContent = '';
        var rec = {
          id: uid(), name: name,
          category: document.getElementById('nt-cat').value,
          dept: (document.getElementById('nt-dept').value || '').trim(),
          role: (document.getElementById('nt-role').value || '').trim(),
          marks: {}, deptMark: {}, createdAt: Date.now()
        };
        data.trainees.push(rec);
        state.traineeId = rec.id;
        save(); render(); toast('المتدرب اتضاف — ابدأ من المحاضرات');
        return;
      }

      if (el.hasAttribute('data-tr-reveal')) {
        state.revealed = state.revealed || {};
        state.revealed[el.getAttribute('data-tr-reveal')] = true;
        render();
        return;
      }

      if (el.hasAttribute('data-tr-ans')) {
        if (!t) { toast('اختار متدرب الأول'); return; }
        var parts = el.getAttribute('data-tr-ans').split('|');
        var setId = parts[0], n = parts[1], oi = Number(parts[2]);
        t.marks = t.marks || {};
        t.marks[setId] = t.marks[setId] || { answers: {} };
        if (t.marks[setId].answers[n] == null) {
          t.marks[setId].answers[n] = oi;
          var items = itemsForSet(setId);
          if (Object.keys(t.marks[setId].answers).length >= items.length) {
            t.marks[setId].done = true;
            t.marks[setId].doneAt = Date.now();
          }
        }
        save(); render();
        return;
      }

      if (el.hasAttribute('data-tr-link')) {
        var p2 = el.getAttribute('data-tr-link').split('|');
        var u = p2[0], sec = p2[1];
        data.unitBank[u] = data.unitBank[u] || [];
        var i = data.unitBank[u].indexOf(sec);
        if (i >= 0) data.unitBank[u].splice(i, 1); else data.unitBank[u].push(sec);
        save(); render();
        return;
      }

      if (el.hasAttribute('data-tr-done')) {
        if (!t) { toast('اختار متدرب الأول'); return; }
        var uid2 = el.getAttribute('data-tr-done');
        t.marks = t.marks || {};
        t.marks['unit:' + uid2] = t.marks['unit:' + uid2] || { answers: {} };
        t.marks['unit:' + uid2].done = true;
        t.marks['unit:' + uid2].doneAt = Date.now();
        save(); render(); toast('المحاضرة خلصت ✓');
        return;
      }

      if (el.hasAttribute('data-tr-deptdone')) {
        var dT = traineeOf(el.getAttribute('data-tr-deptdone'));
        if (!dT || !dT.dept) { toast('المتدرب مالوش قسم مسجل'); return; }
        dT.marks = dT.marks || {};
        dT.marks['dept:' + dT.dept] = dT.marks['dept:' + dT.dept] || { answers: {} };
        dT.marks['dept:' + dT.dept].done = true;
        dT.marks['dept:' + dT.dept].doneAt = Date.now();
        save(); render(); toast('تدريب ' + dT.dept + ' اتسجل ✓');
        return;
      }

      if (el.hasAttribute('data-tr-setyt')) {
        var u3 = el.getAttribute('data-tr-setyt');
        var v = (document.getElementById('yt-' + u3).value || '').trim();
        if (!v) { toast('حط الرابط الأول'); return; }
        if (!isAdmin()) { toast('تعديل المحتوى للمشرف بس'); return; }
        data.content[u3] = stamp({ type: 'youtube', url: v });
        save(); render();
        pushContent(u3, data.content[u3]).then(function (ok) { toast(ok ? 'المحتوى اتحفظ على السيرفر ✓' : 'اتحفظ على الجهاز — مفيش اتصال بالسيرفر'); });
        return;
      }
      if (el.hasAttribute('data-tr-clear')) {
        var cu = el.getAttribute('data-tr-clear');
        if (!isAdmin()) { toast('تعديل المحتوى للمشرف بس'); return; }
        delete data.content[cu]; save(); render();
        pushContent(cu, { type: '', url: '', name: '' });
        return;
      }
      if (el.hasAttribute('data-tr-up')) { var inp = document.getElementById('file-' + el.getAttribute('data-tr-up')); if (inp) inp.click(); return; }
      if (el.hasAttribute('data-tr-open')) {
        getFile(el.getAttribute('data-tr-open')).then(function (blob) {
          if (!blob) { toast('الملف مش موجود على الجهاز'); return; }
          window.open(URL.createObjectURL(blob), '_blank');
        }).catch(function () { toast('مش قادر أفتح الملف'); });
        return;
      }
    });

    root.addEventListener('keydown', function (e) {
      if (e.target && e.target.id === 'nt-name' && e.key === 'Enter') {
        e.preventDefault();
        var btn = document.querySelector('[data-tr-add]');
        if (btn) btn.click();
      }
    });
    root.addEventListener('input', function (e) {
      var tgt = e.target;
      if (tgt.hasAttribute && tgt.hasAttribute('data-reg-q')) {
        state.regQ = tgt.value;
        var keepQ = true; render();
        var nq = document.querySelector('[data-reg-q]');
        if (nq) { nq.focus(); try { nq.setSelectionRange(nq.value.length, nq.value.length); } catch (e) {} }
        return;
      }
      if (tgt.hasAttribute && tgt.hasAttribute('data-brd-dept')) {
        boardF().dept = tgt.value; render();
        var bd = document.querySelector('[data-brd-dept]');
        if (bd) { bd.focus(); try { bd.setSelectionRange(bd.value.length, bd.value.length); } catch (e) {} }
        return;
      }
      if (tgt.hasAttribute && tgt.hasAttribute('data-reg-dept')) {
        state.regDept = tgt.value; render();
        var nd = document.querySelector('[data-reg-dept]');
        if (nd) { nd.focus(); try { nd.setSelectionRange(nd.value.length, nd.value.length); } catch (e) {} }
        return;
      }
      if (tgt.hasAttribute && tgt.hasAttribute('data-kq')) {
        kq().q = tgt.value;
        var kbox = document.getElementById('kqList');
        if (kbox) kbox.innerHTML = keysList();
        return;
      }
      if (tgt.hasAttribute && tgt.hasAttribute('data-tr-bq')) {
        bq().q = tgt.value;
        var box = document.getElementById('bqList');
        if (box) box.innerHTML = bankList();
        var cnt = document.getElementById('bqCount');
        if (cnt) cnt.textContent = bqCount();
        return;
      }
      var km = e.target.getAttribute && e.target.getAttribute('data-key-model');
      if (!km) return;
      data.keys[km] = data.keys[km] || {};
      data.keys[km].model = e.target.value;
      save();
    });

    root.addEventListener('change', function (e) {
      var el = e.target;

      if (el.hasAttribute && el.hasAttribute('data-brd-cat')) { boardF().cat = el.value; render(); return; }
      if (el.hasAttribute && el.hasAttribute('data-brd-from')) { boardF().from = el.value; render(); return; }
      if (el.hasAttribute && el.hasAttribute('data-brd-to')) { boardF().to = el.value; render(); return; }
      if (el.hasAttribute && el.hasAttribute('data-brd-sort')) { boardF().sort = el.value; render(); return; }
      if (el.hasAttribute && el.hasAttribute('data-tr-bsec')) { bq().sec = el.value; render(); return; }
      if (el.hasAttribute && el.hasAttribute('data-tr-bunit')) { bq().unit = el.value; render(); return; }
      if (el.hasAttribute && el.hasAttribute('data-key-unitset')) {
        var uset = el.getAttribute('data-key-unitset');
        data.keys[uset] = data.keys[uset] || {};
        data.keys[uset].unit = el.value;
        data.keys[uset].unitOk = false;
        applyKeys(); save(); render(); return;
      }
      if (el.hasAttribute && el.hasAttribute('data-tr-head')) {
        data.headcount[el.getAttribute('data-tr-head')] = Number(el.value || 0);
        save(); render();
        return;
      }
      if (el.hasAttribute && el.hasAttribute('data-tr-bq')) {
        bq().q = el.value;
        var box = document.getElementById('bqList');
        if (box) box.innerHTML = bankList();
        var cnt = document.getElementById('bqCount');
        if (cnt) cnt.textContent = bqCount();
        return;
      }
      if (el.id && el.id.indexOf('file-') === 0) {
        var unitId = el.id.slice(5), f = el.files && el.files[0];
        if (!f) return;
        if (!isAdmin()) { toast('تعديل المحتوى للمشرف بس'); return; }
        putFile(unitId, f).then(function () {
          data.content[unitId] = stamp({ type: 'file', name: f.name, size: f.size });
          save(); render();
          pushContent(unitId, data.content[unitId]).then(function (ok) { toast(ok ? 'العرض اتسجل — الملف على الجهاز والبيانات على السيرفر' : 'العرض اترفع على الجهاز — مفيش اتصال بالسيرفر'); });
        }).catch(function () { toast('الرفع فشل — جرّب ملف أصغر'); });
      }
    });
  }

  /* واجهة للسجل: مولد الامتحانات بيقرا المتدربين ويسجّل المحاولات في نفس البيانات */
  window.IPCTrainingRegister = {
    list: function () {
      return data.trainees.map(function (t) { return { id: t.id, name: t.name, category: t.category || '', dept: t.dept || '' }; });
    },
    addAttempt: function (id, rec) {
      var t = traineeOf(id);
      if (!t) return false;
      if (!Array.isArray(t.exams)) t.exams = [];
      t.exams.unshift(rec);
      if (t.exams.length > 50) t.exams.length = 50;
      save();
      return true;
    },
    attempts: function (id) { var t = traineeOf(id); return (t && Array.isArray(t.exams)) ? t.exams : []; }
  };

  return {
    open: function () {
      injectCSS();
      load();
      bind();
      /* مفيش اختيار تلقائي: أول سجل في قائمة العاملين مش المتدرب الحالي لحد ما حد يختار بنفسه */
      render();
      loadSources().then(function () { if (state.view === 'sources') render(); });
      loadBank().then(function () { render(); });
      loadUnitContent().then(function () { if (state.view === 'unit' || state.view === 'units') render(); });
      loadDecks().then(function () { if (state.view === 'unit' || state.view === 'units') render(); });
      pullContent().then(function (n) { if (n) render(); });
      importStaff().then(function (n) { if (n) render(); });
    },
    openUnit: function (id) { if (!unitOf(id)) return; state.view = 'unit'; state.unitId = id; render(); window.scrollTo(0, 0); },
    openKeys: function () { state.view = 'keys'; render(); window.scrollTo(0, 0); },
    openRegister: function () { state.view = 'register'; render(); window.scrollTo(0, 0); },
    prepInfo: prepInfoFor,
    unitDone: function (id, u) { var tr = traineeOf(id); return tr ? unitProgress(tr, u).done : false; },
    traineeState: function (id) {
      var t = traineeOf(id);
      if (!t) return null;
      var dp = deptProgress(t);
      return { done: allDone(t), std: stdDone(t), iso: isoDone(t), dept: dp.done, deptName: t.dept || '', pct: traineeOverall(t) };
    },
    searchBank: function (text) {
      state.view = 'bank';
      var f = bq();
      f.q = String(text || ''); f.sec = ''; f.unit = ''; f.flag = false; f.ans = ''; f.open = {};
      render(); window.scrollTo(0, 0);
    },
    units: UNITS,
    definition: DEF
  };
})();
