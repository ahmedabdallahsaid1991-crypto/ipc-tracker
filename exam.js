/* ===== مولد امتحانات مكافحة العدوى =====
   بيبني امتحانات مختلفة من بنك الأسئلة حسب القسم والفئة وعدد الأسئلة والصعوبة،
   وبيطبع ورقة الامتحان (من غير إجابات) + ورقة إجابة نموذجية لكل امتحان.
   الصعوبة وتوزيع الفئات على الأقسام استنتاج مني (مش من أحمد) وقابلين للتعديل من الشاشة. */
(function () {
  'use strict';

  var CATS = [{ id: 'nur', t: 'تمريض' }, { id: 'doc', t: 'طبيب' }, { id: 'wkr', t: 'عامل' }, { id: 'tech', t: 'فني' }];
  var LEVELS = { 1: 'سهل', 2: 'متوسط', 3: 'صعب' };
  /* الأقسام اللي بتتسحب منها أسئلة كل قسم: العام دايمًا + بنك القسم لو موجود */
  /* وحدات الأقسام: أسئلة الوحدة بتتسحب من قسم الوحدة بس، عشان السؤال مايبقاش في قسمين */
  var UNIT_SEC = { u14: 'المعمل', u17: 'الغسيل الكلوي', u18: 'الحضانات', u19: 'طب الأسنان', u20: 'المغسلة', u21: 'الأشعة', u22: 'الأطفال' };
  /* وحدة كل قسم — عشان الأسئلة المشتركة (زي أسئلة المغسلة) تدخل امتحان القسم */
  var DEPT_UNIT = { 'العمليات': 'u11', 'التعقيم': 'u12', 'العناية المركزة': 'u13', 'المعمل': 'u14', 'بنك الدم': 'u15',
    'الكلى الصناعي': 'u17', 'الأطفال المبتسرين': 'u18', 'طب الأسنان': 'u19', 'المغسلة': 'u20', 'الأشعة': 'u21', 'الأطفال': 'u22' };
  function unitSecId(u) { return 'u:' + u; }
  var LAUNDRY_UNIT = 'u20';
  /* الاحتياطات القياسية التسعة وأقل حجم امتحان: ٩ + ٦ عامة */
  var SP_KEYS = ['hh', 'pp', 'ppe', 'inj', 'dev', 'tex', 'env', 'wst', 'resp'];
  var SP_MIN = 15; /* وحدة المغسلة — كل امتحان قسم لازم يضم سؤال منها */
  var GEN = ['truefalse', 'mcq', 'gen-sp', 'gen-surv', 'gen-bun', 'sec-iso', 'ext-inj', 'ext-linen', 'ext-env', 'ext-clean2', 'ext-waste', 'ext-defs', 'ext-reviewed'];
  var DEPT_SEC = {
    'الكلى الصناعي': ['u:u17'],
    'الأطفال المبتسرين': ['u:u18'],
    'طب الأسنان': ['u:u19'],
    'المغسلة': ['u:u20'],
    'الأشعة': ['u:u21'],
    'الأطفال': ['u:u22'],
    'العمليات': ['sec-or'],
    'التعقيم': ['sec-cssd'],
    'العناية المركزة': ['sec-icu'],
    'المعمل': ['u:u14'],
    'بنك الدم': ['sec-bb', 'ext-bb2'],
    'التمريض': ['sec-iso'],
    'مكافحة العدوى': ['sec-or', 'sec-cssd', 'sec-icu', 'sec-lab', 'ext-lab2', 'sec-bb', 'ext-bb2', 'u:u14', 'u:u17', 'u:u18', 'u:u19', 'u:u20', 'u:u21']
  };
  /* أوزان الفئات على الأقسام — استنتاج مبدئي وقابل للتعديل: [تمريض، طبيب، عامل، فني] */
  var DEF_CATS = {
    definitions: [3, 3, 1, 2], truefalse: [3, 3, 1, 2], mcq: [3, 3, 1, 2],
    'gen-sp': [3, 3, 2, 2], 'gen-surv': [3, 3, 1, 2], 'gen-bun': [3, 3, 1, 2],
    'sec-or': [3, 3, 1, 2], 'sec-cssd': [2, 1, 1, 3], 'sec-icu': [3, 3, 1, 2],
    'sec-lab': [1, 1, 0, 3], 'sec-bb': [1, 1, 0, 3], 'sec-iso': [3, 3, 1, 2],
    'ext-linen': [2, 1, 3, 1], 'ext-inj': [3, 3, 0, 1], 'ext-env': [2, 1, 3, 1],
    'ext-waste': [2, 1, 3, 1], 'ext-clean2': [2, 1, 3, 1], 'ext-lab2': [1, 1, 0, 3], 'ext-bb2': [1, 1, 0, 3],
    'ext-defs': [3, 3, 1, 2], 'ext-reviewed': [3, 3, 2, 2],
    'u:u14': [1, 1, 0, 3], 'u:u17': [3, 2, 1, 3], 'u:u18': [3, 3, 1, 2],
    'u:u19': [2, 3, 1, 3], 'u:u20': [2, 1, 3, 1], 'u:u21': [2, 2, 1, 3], 'u:u22': [3, 3, 1, 2]
  };
  var SCEN = ['أثناء', 'عند', 'إذا', 'مريض', 'حالة', 'انسكاب', 'حدث', 'أصيب', 'قبل إدخال'];

  var bank = null, structure = null, loading = null, loadErr = '', APPR = 0;
  var data = { cats: {}, diff: {}, last: null, attempts: [] };
  function defCfg() { return { dept: '', cat: 'nur', count: 2, size: 15, diff: 'mix', mode: 'paper', sections: null }; }
  var state = { track: 'med', cfg: defCfg(), cfgByTrack: {}, exams: null, examsByTrack: {}, warn: '', panel: '', run: null, result: null, hist: null, pick: null, whoQ: '' };
  var TRACKS = [{ id: 'med', t: 'اختبارات الفريق الطبي' }, { id: 'ipc', t: 'اختبارات فريق مكافحة العدوى' }];
  var bankIpc = null; /* بنك فريق مكافحة العدوى — بينزل لوحده، ومش بيتخلط مع بنك الفريق الطبي */
  function curBank() { return state.track === 'ipc' ? (bankIpc || []) : bank; }

  function $(id) { return document.getElementById(id); }
  /* مصدر البنك: الملفات (الوضع الحالي) أو السيرفر (مستند لكل قسم).
     التحويل بيحصل في نفس الكوميت اللي بيشيل الملفين من الريبو. */
  function bankServer() { return window.IPC_BANK_SERVER === true; }
  function bankFromServer(track) {
    if (!window.IPCCloud || !window.IPCCloud.loadBank) return Promise.resolve(null);
    return window.IPCCloud.loadBank(track).catch(function () { return null; });
  }
  function bankCache() {
    try { return (IPCStore.getBlob && IPCStore.getBlob('bankcache')) || null; } catch (e) { return null; }
  }
  function bankCacheSet(track, sections) {
    try {
      var c = bankCache() || {};
      c[track] = sections; c.at = Date.now();
      if (IPCStore.setBlob) IPCStore.setBlob('bankcache', c);
    } catch (e) {}
  }

  function navBar() { try { return (window.IPCTrainingNav && window.IPCTrainingNav()) || ''; } catch (e) { return ''; } }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function store() { try { return window.IPCStore || null; } catch (e) { return null; } }
  function load() {
    var s = store(), d = null;
    try { d = s && s.getBlob ? s.getBlob('exam') : null; } catch (e) { d = null; }
    if (d && typeof d === 'object') {
      if (d.cats && typeof d.cats === 'object') data.cats = d.cats;
      if (d.diff && typeof d.diff === 'object') data.diff = d.diff;
      if (Array.isArray(d.attempts)) data.attempts = d.attempts;
      if (d.last && d.last.cfg && d.last.exams) { data.last = d.last; state.cfg = d.last.cfg; state.exams = d.last.exams; if (!state.cfg.mode) state.cfg.mode = 'paper'; }
    }
  }
  function save() {
    var s = store();
    try { if (s && s.setBlob) s.setBlob('exam', { cats: data.cats, diff: data.diff, attempts: data.attempts || [], last: state.exams ? { cfg: state.cfg, exams: state.exams } : data.last }); } catch (e) {}
  }
  function toast(m) { try { if (window.toast) window.toast(m); } catch (e) {} }

  var bankTries = 0;
  /* نص السؤال والإجابة: البنك على السيرفر ممكن يكون مخزّن بمفاتيح مختلفة، فبنجرب كل الأشكال
     بدل ما السؤال يطلع فاضي وتظهر الاختيارات لوحدها. */
  function qText(it) {
    if (!it) return '';
    var v = it.question || it.term || it.q || it.text || it.prompt || it.question_ar || it.title || '';
    return String(v || '').trim();
  }
  function qOptions(it) {
    if (!it) return [];
    var o = it.options || it.opts || it.choices || it.answers_list || [];
    return Array.isArray(o) ? o : [];
  }
  function qAnswer(it) {
    if (!it) return null;
    var k = (it.correct_index != null) ? it.correct_index : ((it.answer_index != null) ? it.answer_index : ((it.answer != null) ? it.answer : ((it.correct != null) ? it.correct : null)));
    if (k == null) return null;
    var n = Number(k);
    return isFinite(n) ? n : null;
  }
  function signedIn() {
    try {
      var m = (window.IPCCloud && window.IPCCloud.member) ? window.IPCCloud.member() : null;
      return !!(m && m.status === 'active');
    } catch (e) { return false; }
  }
  function reloadBanks() {
    if (bankTries >= 3) { loadErr = 'بنك الأسئلة مش بيوصل من السيرفر. جرّب تحدّث الصفحة.'; return Promise.resolve(); }
    bankTries++;
    bank = null; structure = null; bankIpc = null; loading = null;
    return loadData();
  }
  function loadData() {
    if (bank && bank.length && structure) return Promise.resolve();
    if (loading) return loading;
    function filesMed() {
      return Promise.all([
        fetch('./questions.json', { cache: 'default' }).then(function (r) { return r.json(); }),
        fetch('./bank-extra.json', { cache: 'default' }).then(function (r) { return r.json(); }).catch(function () { return null; })
      ]).then(function (res) {
        var raw = res[0];
        var secs = (Array.isArray(raw) ? raw.slice() : (raw.sections || raw.units || []).slice());
        var x = res[1];
        var extra = (x && Array.isArray(x.sections)) ? x.sections : (Array.isArray(x) ? x : []);
        extra.forEach(function (es) {
          var found = null;
          secs.forEach(function (s) { if (s && s.id === es.id) found = s; });
          if (found) found.items = (found.items || []).concat(es.items || []);
          else secs.push(es);
        });
        return secs;
      });
    }
    function medSource() {
      if (!bankServer()) return filesMed().then(function (secs) { bankCacheSet('med', secs); return secs; });
      return bankFromServer('med').then(function (r) {
        if (r && r.sections && r.sections.length) { bankCacheSet('med', r.sections); return r.sections; }
        var c = bankCache();
        if (c && Array.isArray(c.med) && c.med.length) return c.med;
        /* البنك بقى على السيرفر: مفيش رجوع لملف محلي ناقص — الأفضل نبان فاضيين برسالة واضحة */
        return [];
      });
    }
    loading = Promise.all([
      medSource(),
      fetch('./structure.json', { cache: 'default' }).then(function (r) { return r.json(); }).catch(function () { return { hospital: 'مستشفى الحمام', departments: [] }; })
    ]).then(function (res) {
      var secs = res[0] || [];
      bank = secs.map(function (s) {
        return {
          id: s.id, title: s.title || s.id, type: s.type || '',
          items: (s.items || []).map(function (it) {
            return {
              id: it.id, n: it.global_number || it.number || 0, unit: it.unit || '', sp: it.sp || '',
              also: Array.isArray(it.also) ? it.also : [], fixed: !!it.fixed,
              /* أعلام المراجعة لازم تتعدّى هنا، وإلا الفلتر مش هيلاقيها (الخريطة دي بتشيل أي حقل مش مذكور) */
              approved: it.approved === true, noguide: !!it.noguide, needsOptions: !!it.needsOptions, unitOk: it.unitOk !== false,
              q: qText(it), options: qOptions(it),
              answer: qAnswer(it),
              model: it.model_answer || '', rat: it.rationale || '',
              source: it.source || '', source_label: it.source_label || '', source_url: it.source_url || ''
            };
          })
        };
      });
      /* أقسام الدليل القومي بتدخل نطاق كل قسم تلقائيًا */
      bank.forEach(function (s) {
        if (String(s.id).indexOf('guide-') === 0) {
          if (GEN.indexOf(s.id) < 0) GEN.push(s.id);
          if (!DEF_CATS[s.id]) DEF_CATS[s.id] = [3, 3, 2, 2];
        }
      });
      var dn = 0;
      bank.forEach(function (s) { s.items.forEach(function (it) { it.dn = ++dn; }); });
      /* عدد الأسئلة اللي الامتحان الرسمي بيسحبها فعلًا (نفس شرط poolFor) — بيظهر على ورقة الامتحان */
      var ap = 0;
      bank.forEach(function (s) {
        s.items.forEach(function (it) {
          if (it.approved === true && !it.noguide && !it.needsOptions && String(it.unit || '').trim()) ap++;
        });
      });
      APPR = ap;
      var byUnit = {};
      bank.forEach(function (s) {
        s.items.forEach(function (it) {
          if (it.unit) { (byUnit[it.unit] = byUnit[it.unit] || []).push(it); }
          (it.also || []).forEach(function (a) { if (a !== it.unit) { (byUnit[a] = byUnit[a] || []).push(it); } });
        });
      });
      Object.keys(UNIT_SEC).forEach(function (u) {
        var list = byUnit[u] || [];
        if (list.length) bank.push({ id: unitSecId(u), title: UNIT_SEC[u] + ' — بنك المحاضرة', type: '', items: list });
      });
      structure = res[1] || {};
      loading = null;
      if (!bankIpc || !bankIpc.length) {
        bankIpc = [];
        (function () {
          if (!bankServer()) return fetch('./bank-ipc.json', { cache: 'default' }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })
            .then(function (x) { if (x) bankCacheSet('ipc', (Array.isArray(x) ? x : (x.sections || []))); return x; });
          return bankFromServer('ipc').then(function (r) {
            if (r && r.sections && r.sections.length) { bankCacheSet('ipc', r.sections); return { sections: r.sections }; }
            var c = bankCache();
            if (c && Array.isArray(c.ipc) && c.ipc.length) return { sections: c.ipc };
            return null;
          });
        })().then(function (x) {
          if (!x) return;
          var list = (Array.isArray(x) ? x : (x.sections || [])).map(function (s2) {
            return { id: s2.id, title: s2.title || s2.id, type: s2.type || '', items: (s2.items || []).map(function (it) {
              return { id: it.id, n: it.global_number || it.number || 0, unit: it.unit || '', sp: it.sp || '', also: [], fixed: !!it.fixed,
                q: qText(it), options: qOptions(it), answer: qAnswer(it),
                model: it.model_answer || '', rat: it.rationale || '', source: it.source || '', source_label: it.source_label || '', source_url: it.source_url || '' };
            }) };
          });
          bankIpc = list;
          if (state.track === 'ipc') render();
        }).catch(function () {});
      }
    }).catch(function (e) { loadErr = String(e && e.message || e); loading = null; });
    return loading;
  }

  var ALL_DEPTS = 'بدون قسم محدد';
  function deptLabel(d) { return d === ALL_DEPTS ? 'بدون قسم محدد — امتحان عام' : d; }
  function deptList() {
    if (state.track === 'ipc') return [ALL_DEPTS];
    var list = (structure && Array.isArray(structure.departments)) ? structure.departments.slice() : [];
    Object.keys(DEPT_SEC).forEach(function (d) { if (list.indexOf(d) < 0) list.push(d); });
    list.unshift(ALL_DEPTS);
    return list;
  }
  function sectionsFor(dept) {
    if (state.track === 'ipc') return (curBank() || []).map(function (s) { return s.id; });
    if (dept === ALL_DEPTS) { var all = GEN.slice(); (curBank() || []).forEach(function (s) { if (all.indexOf(s.id) < 0) all.push(s.id); }); return all; }
    var ids = GEN.concat(DEPT_SEC[dept] || []);
    var present = ids.filter(function (id) { return !!secById(id); });
    return present.length ? present : (curBank() || []).map(function (s) { return s.id; });
  }
  function catW(secId) { return data.cats[secId] || DEF_CATS[secId] || [2, 2, 1, 2]; }
  function autoLevel(sec, it) {
    if (sec.type === 'تعريف' || sec.type === 'صح وغلط') return 1;
    var t = it.q || '';
    for (var i = 0; i < SCEN.length; i++) if (t.indexOf(SCEN[i]) >= 0) return 3;
    return (t.length >= 60) ? 3 : 2;
  }
  function levelOf(sec, it) { return data.diff[it.id] || autoLevel(sec, it); }
  function secById(id) { var b = curBank() || []; for (var i = 0; i < b.length; i++) if (b[i].id === id) return b[i]; return null; }

  /* ===== التوليد ===== */
  function poolFor(cfg, onlySecs) {
    var ci = 0; CATS.forEach(function (c, i) { if (c.id === cfg.cat) ci = i; });
    var secs = onlySecs && onlySecs.length ? onlySecs : (cfg.sections && cfg.sections.length ? cfg.sections : sectionsFor(cfg.dept));
    var out = [];
    (curBank() || []).forEach(function (s) {
      if (secs.indexOf(s.id) < 0) return;
      if (cfg.mode === 'elec' && s.type === 'تعريف') return; /* المقالي بيتصحح ورقي */
      var w = catW(s.id)[ci] || 0;
      if (!w) return;
      s.items.forEach(function (it) {
        /* الامتحان الرسمي بيسحب الأسئلة المعتمدة بس:
           مش المعتمد، ولا اللي «مش في الدليل القومي»، ولا اللي محتاج ضبط اختيارات، ولا اللي من غير وحدة. */
        if (it.approved !== true) return;
        if (it.noguide || it.needsOptions) return;
        if (!String(it.unit || '').trim()) return;
        var pu = (it.unit && UNIT_SEC[it.unit]) ? unitSecId(it.unit) : null;
        if (pu && !secById(pu)) pu = null; /* بنك السيرفر منظّم بأقسام تانية: مفيش قسم وحدة، فالسؤال يفضل في قسمه */
        var du = DEPT_UNIT[cfg.dept] || '';
        var shared = (it.also || []).length > 0 && (!du || (it.also || []).indexOf(du) >= 0);
        if (pu && pu !== s.id && !shared) return; /* سؤال الوحدة بيتسحب من قسم الوحدة بس، أو لما يكون مشترك مع قسم الامتحان */
        var own = !!(cfg.dept && (DEPT_SEC[cfg.dept] || []).indexOf(s.id) >= 0);
        out.push({ sec: s, it: it, w: w, lv: levelOf(s, it), p: own ? 1 : 0 });
      });
    });
    return out;
  }
  /* كام سؤال معتمد فعلًا في القسم ده للفئة المختارة — نفس شروط السحب بالحرف */
  function secUsable(cfg, id) { try { return poolFor(cfg, [id]).length; } catch (e) { return 0; } }
  function bankStats() {
    var tot = 0, ap = 0, withUnit = 0, clean = 0;
    (curBank() || []).forEach(function (s) {
      (s.items || []).forEach(function (it) {
        tot++;
        if (it.approved === true) {
          ap++;
          if (String(it.unit || '').trim()) {
            withUnit++;
            if (!it.noguide && !it.needsOptions) clean++;
          }
        }
      });
    });
    return { tot: tot, ap: ap, usable: withUnit, clean: clean };
  }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  function generate() {
    var cfg = state.cfg;
    if (!bank) return;
    if (!cfg.size || cfg.size < SP_MIN) cfg.size = SP_MIN;
    var pool = poolFor(cfg);
    if (!pool.length) {
      var allIds = (curBank() || []).map(function (s) { return s.id; });
      var usable = allIds.filter(function (id) { return secUsable(cfg, id) > 0; });
      if (usable.length) {
        cfg.sections = usable.slice();
        pool = poolFor(cfg);
        state.warn = 'الأقسام اللي اخترتها مفيهاش أسئلة معتمدة للفئة دي، فوسّعت الاختيار تلقائيًا على كل الأقسام اللي فيها أسئلة (' + usable.length + ' قسم).';
      } else {
        var st = bankStats();
        state.warn = st.tot
          ? ('بنك الأسئلة المحمّل فيه ' + st.tot + ' سؤال · المعتمد ' + st.ap + ' · الصالح للامتحان ' + st.clean + '. مفيش سؤال منهم داخل في النطاق اللي مختاره — '
             + (st.ap === 0 ? 'مفيش ولا سؤال معتمد، فاعتمد أسئلة من «بنك الأسئلة» الأول.'
                : (st.clean === 0 ? 'الأسئلة المعتمدة ناقصة وحدة أو فيها «مش في الدليل»/«محتاج ضبط اختيارات».'
                   : 'الأسئلة المعتمدة موجودة بس مش في الأقسام/الفئة المختارة — جرّب «كل الأقسام» أو فئة تانية.')))
          : 'بنك الأسئلة فاضي — مفيش أسئلة محمّلة أصلًا.';
        state.exams = null; return;
      }
    }
    var usage = {};
    pool.forEach(function (p) { usage[p.it.id] = 0; });
    var shares = cfg.diff === 'mix' ? { 1: 0.3, 2: 0.4, 3: 0.3 } : null;
    var exams = [], repeats = 0;
    for (var e = 0; e < cfg.count; e++) {
      var cand = pool.slice().sort(function (a, b) {
        if (usage[a.it.id] !== usage[b.it.id]) return usage[a.it.id] - usage[b.it.id];
        if (a.p !== b.p) return b.p - a.p; /* أسئلة بنك القسم نفسه الأول */
        if (a.w !== b.w) return b.w - a.w;
        return Math.random() - 0.5;
      });
      var picked = [], inExam = {};
      function takeFrom(list, n) {
        for (var i = 0; i < list.length && n > 0; i++) {
          var p = list[i];
          if (inExam[p.it.id]) continue;
          if (usage[p.it.id] > 0) repeats++;
          inExam[p.it.id] = 1; picked.push(p); usage[p.it.id]++; n--;
        }
      }
      if (shares) {
        [3, 1, 2].forEach(function (lv) {
          var want = Math.round(cfg.size * shares[lv]);
          takeFrom(cand.filter(function (p) { return p.lv === lv; }), want);
        });
      }
      if (picked.length < cfg.size) takeFrom(cand, cfg.size - picked.length);
      /* تكوين الامتحان: سؤال من كل احتياطي من التسعة + ٦ أسئلة عامة (أقل امتحان 15) */
      if (cfg.size >= SP_MIN && pool.some(function (x) { return x.it.sp; })) {
        var keep = [];
        function pickReq(filter) {
          var c = cand.filter(function (p) { return filter(p) && !inExam[p.it.id] && keep.indexOf(p) < 0; });
          return c.length ? c[0] : null;
        }
        function takePicked(filter) {
          for (var i = 0; i < picked.length; i++) if (filter(picked[i]) && keep.indexOf(picked[i]) < 0) return picked[i];
          return null;
        }
        SP_KEYS.forEach(function (k) {
          var p = null;
          if (k === 'tex') p = takePicked(function (x) { return x.it.unit === LAUNDRY_UNIT; });
          if (k === 'tex' && !p) p = pickReq(function (x) { return x.it.unit === LAUNDRY_UNIT; });
          if (!p) p = takePicked(function (x) { return x.it.sp === k; });
          if (!p) p = pickReq(function (x) { return x.it.sp === k; });
          if (p) { keep.push(p); inExam[p.it.id] = 1; }
        });
        var genHave = picked.filter(function (x) { return !x.it.sp; });
        for (var gj = 0; gj < genHave.length && gj < 6; gj++) keep.push(genHave[gj]);
        for (var gi = Math.min(genHave.length, 6); gi < 6; gi++) {
          var gp = pickReq(function (x) { return !x.it.sp; });
          if (!gp) break;
          keep.push(gp); inExam[gp.it.id] = 1;
        }
        var rest = picked.filter(function (p) { return keep.indexOf(p) < 0; });
        var final = keep.concat(rest).slice(0, cfg.size);
        /* تأكيد أخير: لو مفيش سؤال مغسلة أو مفيش سؤال منسوجات، بدّل خانة عامة بواحد */
        function fromBank(filter) {
          for (var bi = 0; bi < bank.length; bi++) {
            var bs = bank[bi];
            for (var ii = 0; ii < bs.items.length; ii++) {
              var it = bs.items[ii];
              if (!filter(it)) continue;
              var dup = false;
              for (var fi = 0; fi < final.length; fi++) if (final[fi].it.id === it.id) { dup = true; break; }
              if (!dup) return { sec: bs, it: it, w: 1, lv: levelOf(bs, it) };
            }
          }
          return null;
        }
        function ensureOne(test, filter) {
          if (final.some(test)) return;
          var rep = fromBank(filter);
          if (!rep) return;
          for (var k = final.length - 1; k >= 0; k--) {
            if (!final[k].it.sp) { final[k] = rep; return; }
          }
        }
        ensureOne(function (x) { return x.it.unit === LAUNDRY_UNIT; }, function (it) { return it.unit === LAUNDRY_UNIT; });
        ensureOne(function (x) { return x.it.sp === 'tex'; }, function (it) { return it.sp === 'tex'; });
        picked.forEach(function (p) {
          if (final.indexOf(p) < 0) { usage[p.it.id] = Math.max(0, usage[p.it.id] - 1); inExam[p.it.id] = 0; }
        });
        keep.forEach(function (p) { usage[p.it.id] = (usage[p.it.id] || 0) + 1; });
        picked = final;
      }
      picked = shuffle(picked);
      /* ضمان سؤال مغسلة واحد على الأقل في كل امتحان قسم */
      var hasL = picked.some(function (q) { return q.it.unit === LAUNDRY_UNIT; });
      if (cfg.size < SP_MIN && !hasL && cfg.size > 0) {
        var candL = cand.filter(function (q) { return q.it.unit === LAUNDRY_UNIT && !inExam[q.it.id]; });
        if (candL.length) {
          if (picked.length >= cfg.size && picked.length) {
            var last = picked[picked.length - 1];
            usage[last.it.id] = Math.max(0, usage[last.it.id] - 1);
            inExam[last.it.id] = 0;
            picked[picked.length - 1] = candL[0];
          } else picked.push(candL[0]);
          usage[candL[0].it.id]++;
          inExam[candL[0].it.id] = 1;
        }
      }
      exams.push({
        no: e + 1,
        qs: picked.map(function (p, i) {
          return {
            n: i + 1, bn: p.it.n || 0, id: p.it.id, secId: p.sec.id, secTitle: p.sec.title, type: p.sec.type, sp: p.it.sp || '', unit: p.it.unit || '', fixed: !!p.it.fixed,
            q: p.it.q, options: p.it.options, answer: p.it.answer, model: p.it.model, rat: p.it.rat, lv: p.lv,
            src: p.it.source_label || '', srcUrl: p.it.source_url || '',
            answerText: p.it.answer != null && p.it.options.length ? (p.it.options[p.it.answer] || '') : p.it.model
          };
        })
      });
    }
    state.exams = exams;
    state.examsByTrack[state.track] = exams;
    state.warn = repeats ? ('البنك مافيهوش أسئلة كفاية للعدد ده من غير تكرار: ' + repeats + ' سؤال هيتكرر بين الامتحانات.') : '';
    save();
  }

  /* ===== الشاشة ===== */
  function opts(list, cur) {
    return list.map(function (d) { return '<option value="' + esc(d) + '"' + (d === cur ? ' selected' : '') + '>' + esc(d) + '</option>'; }).join('');
  }
  function catName(id) { var t = ''; CATS.forEach(function (c) { if (c.id === id) t = c.t; }); return t; }

  function bankAdminCard() {
    var isAdmin = false;
    try { isAdmin = !!(window.IPCCloud && IPCCloud.isAdmin && IPCCloud.isAdmin()); } catch (e) { isAdmin = false; }
    if (!isAdmin || bankServer()) return '';
    return '<div class="card tr-block" style="padding:12px 13px;margin-bottom:10px"><div class="tr-bh">بنوك الأسئلة على السيرفر</div>' +
      '<div class="hint">المصدر الحالي: الملفات. الرفع بيقسّم البنكين (مستند لكل قسم) على سيرفر المستشفى — مرة واحدة، وبعدها بنشيل الملفين من الموقع في نفس التغيير اللي بيحوّل القراءة للسيرفر. محتاج القواعد المنشورة (بلوك banks) وإلا الرفع هيترفض.</div>' +
      '<button class="btn" type="button" data-ex-banks="1" style="width:100%;margin-top:8px">ارفع البنكين للسيرفر</button>' +
      '<div class="hint" id="ex-banks-msg" style="margin-top:6px"></div></div>';
  }

  function formHTML() {
    var cfg = state.cfg;
    if (state.track === 'ipc' && !(bankIpc && bankIpc.length)) {
      return '<div class="card tr-head"><b>اختبارات فريق مكافحة العدوى</b><small>مسار منفصل عن اختبارات الفريق الطبي</small></div>' +
        '<div class="card tr-block"><div class="tr-bh">التاب جاهز، والأسئلة لسه بتراجع</div>' +
        '<div class="hint">أسئلة فريق مكافحة العدوى بتتراجع وتتضاف دلوقتي. لما تنزل، هتلاقي هنا أقسامها وحجم امتحانها ونتايجها لوحدها — ومش هتتخلط مع أسئلة الفريق الطبي.</div>' +
        '<div class="hint" style="margin-top:8px">لغاية ما تنزل: استخدم تاب «اختبارات الفريق الطبي» جنبه.</div></div>';
    }
    if (!cfg.dept) cfg.dept = (deptList().filter(function (d) { return d !== ALL_DEPTS; })[0]) || '';
    var secs = sectionsFor(cfg.dept);
    if (!cfg.sections) cfg.sections = secs.slice();
    var h = '<div class="card tr-head"><b>مولد الامتحانات</b><small>امتحانات مختلفة من بنك الأسئلة، جاهزة للطباعة</small></div>';
    h += '<div class="card tr-block">' +
      '<div class="fld"><label>طريقة الامتحان</label><select data-ex-set="mode">' +
      [['paper', 'ورقي (طباعة)'], ['elec', 'إلكتروني (على الشاشة)']].map(function (o) {
        return '<option value="' + o[0] + '"' + (o[0] === cfg.mode ? ' selected' : '') + '>' + o[1] + '</option>';
      }).join('') + '</select></div>' +
      (cfg.mode === 'elec' ? '<div class="hint">كل أسئلة البنك دلوقتي اختيار من متعدد أو صح وغلط، فالتصحيح تلقائي في الامتحان الإلكتروني.</div>' : '') +
      '<div class="fld" style="margin-top:10px"><label>القسم</label><select data-ex-set="dept">' + opts(deptList(), cfg.dept) + '</select></div>' +
      '<div class="fld" style="margin-top:10px"><label>الفئة</label><select data-ex-set="cat">' +
      CATS.map(function (c) { return '<option value="' + c.id + '"' + (c.id === cfg.cat ? ' selected' : '') + '>' + c.t + '</option>'; }).join('') + '</select></div>' +
      '<div class="tr-two" style="margin-top:10px;align-items:end">' +
      '<div class="fld"><label>عدد الامتحانات</label><select data-ex-set="count">' + opts(['1', '2', '3', '4', '5', '6', '8', '10'], String(cfg.count)) + '</select></div>' +
      '<div class="fld"><label>عدد الأسئلة في الامتحان</label><select data-ex-set="size">' + opts(['15', '20', '25', '30', '40', '50', '60'], String(cfg.size)) + '</select></div>' +
      '</div>' +
      '<div class="fld" style="margin-top:10px"><label>الصعوبة</label><select data-ex-set="diff">' +
      [['mix', 'مزيج (سهل + متوسط + صعب)'], ['1', 'سهل فقط'], ['2', 'متوسط فقط'], ['3', 'صعب فقط']].map(function (o) {
        return '<option value="' + o[0] + '"' + (o[0] === cfg.diff ? ' selected' : '') + '>' + o[1] + '</option>';
      }).join('') + '</select></div>' +
      '<div class="hint" style="margin-top:8px">الأقسام اللي بيتسحب منها: ' +
      secs.map(function (id) {
        var s = secById(id), n = secUsable(cfg, id), on = cfg.sections.indexOf(id) >= 0;
        return '<button class="chip-btn' + (on ? ' on' : '') + '" type="button" data-ex-sec="' + esc(id) + '"' + (n ? '' : ' data-ex-empty="1"') +
          ' style="margin:4px 0 0 4px' + (n ? '' : ';opacity:.45') + '">' + esc(s ? s.title : id) + ' (' + n + ')</button>';
      }).join('') +
      '</div>' +
      '<div class="hint" style="margin-top:6px">البنك المحمّل: ' + bankStats().tot + ' سؤال · المعتمد ' + bankStats().ap + ' — الرقم اللي جنب كل قسم هو المتاح للفئة المختارة دلوقتي. الأسئلة المقترحة (غير المعتمدة) مش داخلة في الامتحانات.</div>' +
      '<button class="btn btn-primary" type="button" data-ex-go="1" style="width:100%;margin-top:12px">اعمل الامتحانات</button>' +
      '</div>';
    if (state.warn) h += '<div class="card tr-block" style="border-color:#e0b46a"><div class="tr-flagnote">' + esc(state.warn) + '</div>' +
      '<button class="btn" type="button" style="width:100%;margin-top:8px" onclick="var b=document.querySelector(\'[data-tr-nav=bank]\');if(b)b.click()">افتح بنك الأسئلة واعتمد</button></div>';
    if (state.exams) {
      h += '<div class="card tr-block"><div class="tr-bh">الامتحانات (' + state.exams.length + ')</div>' +
        state.exams.map(function (ex) {
          var lv = { 1: 0, 2: 0, 3: 0 }; ex.qs.forEach(function (q) { lv[q.lv]++; });
          var at = attemptsFor(ex.no), best = 0, lastPct = null;
          at.forEach(function (a) { if (a.pct > best) best = a.pct; });
          if (at.length) lastPct = at[0].pct;
          return '<div class="tr-q"><div class="tr-qh"><span class="tr-gn">' + ex.no + '</span><span class="tr-pend">' + ex.qs.length + ' سؤال</span></div>' +
            '<div class="hint">سهل ' + lv[1] + ' · متوسط ' + lv[2] + ' · صعب ' + lv[3] + '</div>' +
            (at.length ? '<div class="hint">محاولات: ' + at.length + ' · آخر نتيجة ' + lastPct + '٪ · أحسن نتيجة ' + best + '٪</div>' : '') +
            '<div class="tr-two" style="margin-top:8px">' +
            (cfg.mode === 'elec' ? '<button class="btn btn-primary" type="button" data-ex-run="' + ex.no + '">امتحن دلوقتي</button>' : '') +
            '<button class="btn" type="button" data-ex-print="' + ex.no + '">اطبع</button></div>' +
            (at.length ? '<button class="btn" type="button" data-ex-toreg="1" style="width:100%;margin-top:8px">اعرض محاولاتي في السجل</button>' : '') +
            '</div>';
        }).join('') +
        '<button class="btn btn-primary" type="button" data-ex-printall="1" style="width:100%;margin-top:10px">اطبع كل الامتحانات</button></div>';
    }
    h += settingsHTML();
    return h;
  }

  function settingsHTML() {
    var open = state.panel === 'settings';
    var h = '<div class="card tr-block"><div class="tr-bh">إعدادات التصنيف (استنتاج — عدّله لو مش صح)</div>' +
      '<div class="hint">الصعوبة: تعريف = سهل · صح وغلط = سهل · اختيار من متعدد بصياغة مباشرة = متوسط · اختيار من متعدد بصياغة موقف (فيه كلمة من: أثناء/عند/إذا/مريض/حالة/انسكاب/حدث/أصيب، أو نص السؤال 60 حرف أو أكثر) = صعب.</div>' +
      '<div class="hint" style="margin-top:6px">توزيع الفئات: كل قسم من بنك الأسئلة واخده كام من 3 لكل فئة. صفر يعني القسم مش داخل في امتحانات الفئة دي.</div>' +
      '<button class="btn' + (open ? '' : ' btn-primary') + '" type="button" data-ex-panel="' + (open ? '' : 'settings') + '" style="width:100%;margin-top:8px">' + (open ? 'اقفل الإعدادات' : 'افتح الإعدادات وعدّل') + '</button>';
    if (open) {
      h += '<div style="margin-top:10px">';
      bank.forEach(function (s) {
        var w = catW(s.id);
        h += '<div class="tr-q"><div class="tr-bh" style="font-size:13px">' + esc(s.title) + ' (' + s.items.length + ')</div>' +
          '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:6px">' +
          CATS.map(function (c, i) {
            return '<button class="chip-btn' + (w[i] ? ' on' : '') + '" type="button" data-ex-cat="' + esc(s.id) + '|' + i + '">' + c.t + ' ' + w[i] + '</button>';
          }).join('') + '</div></div>';
      });
      h += '</div>';
      var cnt = { 1: 0, 2: 0, 3: 0 };
      bank.forEach(function (s) { s.items.forEach(function (it) { cnt[levelOf(s, it)]++; }); });
      h += '<div class="tr-bh" style="margin-top:12px">صعوبة الأسئلة (اضغط على المستوى تبدّله)</div>' +
        '<div class="hint">سهل ' + cnt[1] + ' · متوسط ' + cnt[2] + ' · صعب ' + cnt[3] + ' — التعديل بيتحفظ على الجهاز.</div>';
      bank.forEach(function (s) {
        h += '<div class="tr-q"><div class="tr-bh" style="font-size:12px;color:#31434f">' + esc(s.title) + '</div>';
        s.items.forEach(function (it) {
          var lv = levelOf(s, it);
          h += '<div style="display:flex;gap:8px;align-items:center;padding:4px 0;border-top:1px solid #eef2f4">' +
            '<button class="chip-btn' + (lv === 1 ? ' on' : '') + '" type="button" data-ex-diff="' + esc(it.id) + '|1" style="min-height:38px;padding:4px 10px">سهل</button>' +
            '<button class="chip-btn' + (lv === 2 ? ' on' : '') + '" type="button" data-ex-diff="' + esc(it.id) + '|2" style="min-height:38px;padding:4px 10px">متوسط</button>' +
            '<button class="chip-btn' + (lv === 3 ? ' on' : '') + '" type="button" data-ex-diff="' + esc(it.id) + '|3" style="min-height:38px;padding:4px 10px">صعب</button>' +
            '<span style="font-size:11px;color:#5b6f78;flex:1">' + esc(String(it.dn || it.n)) + '. ' + esc(it.q.slice(0, 42)) + '</span></div>';
        });
        h += '</div>';
      });
      h += '<button class="btn" type="button" data-ex-reset="1" style="width:100%;margin-top:10px">رجّع الافتراضي (الصعوبة وتوزيع الفئات)</button>';
    }
    return h + '</div>';
  }

  function html() {
    var nav = navBar();
    if (state.pick) return nav + pickHTML();
    if (state.run) return nav + timerCard() + runHTML();
    if (state.result) return nav + resultHTML();
    if (state.hist) return nav + histHTML();
    var emptyBank = (!bank || !bank.length) || (state.track === 'ipc' && (!bankIpc || !bankIpc.length));
    if (emptyBank) {
      if (!signedIn()) return nav + '<div class="empty">سجّل دخولك بعضوية معتمدة عشان تشوف بنك الأسئلة.</div>';
      if (!loadErr && bankTries < 3 && !loading) { reloadBanks().then(function () { render(); }); return nav + '<div class="empty">بيحمّل بنك الأسئلة…</div>'; }
      return nav + '<div class="empty">' + (loadErr ? ('مش قادر أحمّل بنك الأسئلة: ' + esc(loadErr)) : 'بنك الأسئلة فاضي. جرّب تحدّث الصفحة.') + '</div>';
    }
    return nav + trackTabs() + durCard() + bankAdminCard() + formHTML();
  }
  function trackTabs() {
    return '<div class="chips" style="margin-bottom:10px">' + TRACKS.map(function (t) {
      return '<button class="chip-btn' + (state.track === t.id ? ' on' : '') + '" type="button" data-ex-track="' + t.id + '">' + t.t + '</button>';
    }).join('') + '</div>';
  }
  function render() {
    var root = $('trainRoot');
    if (!root) return;
    if (!window.IPCTrainingView || window.IPCTrainingView.get() !== 'exams') return;
    root.innerHTML = html();
    if (state.run && state.cfg.mins) startTimer(); else stopTimer();
  }

  /* ===== الامتحان الإلكتروني ===== */
  function sigFor(no) { var c = state.cfg; return [state.track, c.dept, c.cat, c.size, c.diff, c.mode, no].join('|'); }
  function attemptsFor(no) {
    var sig = sigFor(no);
    return (data.attempts || []).filter(function (a) { return a.sig === sig; });
  }
  function exByNo(no) { var e = null; (state.exams || []).forEach(function (x) { if (x.no === no) e = x; }); return e; }
  function when(ts) {
    var d = new Date(ts);
    function p(n) { return (n < 10 ? '0' : '') + n; }
    return p(d.getDate()) + '/' + p(d.getMonth() + 1) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }
  function startRun(no) {
    if (state.run) state.run.startedAt = Date.now();
    var ex = exByNo(no);
    if (!ex) return;
    state.result = null; state.hist = null;
    state.pick = { no: no };
    state.whoQ = '';
    render(); window.scrollTo(0, 0);
  }
  function beginRun(no, trainee) {
    var ex = exByNo(no);
    if (!ex) return;
    state.pick = null;
    state.run = { no: no, idx: 0, ans: {}, review: false, startedAt: Date.now(),
      traineeId: trainee ? trainee.id : '', traineeName: trainee ? trainee.name : '' };
    render(); window.scrollTo(0, 0);
  }
  function regList() {
    try { return (window.IPCTrainingRegister && window.IPCTrainingRegister.list()) || []; } catch (e) { return []; }
  }
  function pickHTML() {
    var no = state.pick.no, ex = exByNo(no);
    var list = regList(), q = (state.whoQ || '').trim();
    var shown = q ? list.filter(function (t) { return (t.name + ' ' + t.dept + ' ' + t.category).indexOf(q) >= 0; }) : list;
    var h = '<div class="card tr-head"><b>مين اللي بيمتحن؟</b><small>امتحان رقم ' + no + ' · ' + (ex ? ex.qs.length : 0) + ' سؤال</small></div>';
    h += '<div class="card tr-block"><div class="hint">اختار المتدرب من سجل التدريب عشان المحاولة تتسجل باسمه في السجل، أو امتحن من غير ربط (المحاولة بتتحفظ على الجهاز بس).</div>' +
      '<button class="btn btn-primary" type="button" data-ex-who="" style="width:100%;margin-top:10px;min-height:52px">امتحن من غير ربط (بدون اسم)</button>';
    if (!list.length) {
      h += '<div class="hint" style="margin-top:10px">مفيش متدربين في سجل التدريب. ضيفهم من «السجل» وبعدين اربط الامتحان بيهم.</div>';
    } else {
      if (list.length > 8) {
        h += '<div class="fld" style="margin-top:12px"><label>دوّر بالاسم</label><input type="text" data-ex-whoq="1" value="' + esc(state.whoQ) + '" autocomplete="off"></div>';
      }
      h += '<div class="tr-bh" style="margin-top:12px">المتدربون في السجل (' + shown.length + ')</div>';
      shown.forEach(function (t) {
        h += '<button class="btn" type="button" data-ex-who="' + esc(t.id) + '" data-who-name="' + esc((t.name + ' ' + t.category + ' ' + t.dept)) + '" style="width:100%;margin-top:8px;text-align:right;min-height:52px;line-height:1.5">' +
          esc(t.name) + '<small style="display:block;color:#5b6f78;font-size:11px">' + esc(t.category) + (t.dept ? ' · ' + esc(t.dept) : '') + '</small></button>';
      });
      if (q && !shown.length) h += '<div class="hint" style="margin-top:8px">مفيش متدرب بالاسم ده.</div>';
    }
    h += '<button class="btn" type="button" data-ex-back="1" style="width:100%;margin-top:12px">رجوع</button></div>';
    return h;
  }
  function runHTML() {
    var run = state.run, ex = exByNo(run.no);
    if (!ex) { state.run = null; return formHTML(); }
    if (run.review) return reviewHTML(ex, run);
    var i = run.idx, q = ex.qs[i];
    var answered = Object.keys(run.ans).length;
    var pct = Math.round(((i + 1) / ex.qs.length) * 100);
    var h = '<div class="card tr-head"><b>امتحان رقم ' + ex.no + '</b><small>' + esc(deptLabel(state.cfg.dept)) + ' · ' + esc(catName(state.cfg.cat)) +
      (run.traineeName ? ' · ' + esc(run.traineeName) : ' · من غير ربط') + '</small></div>';
    h += '<div class="card tr-block"><div class="tr-bh">سؤال ' + (i + 1) + ' من ' + ex.qs.length + '</div>' +
      '<div style="height:8px;background:#e6edf0;border-radius:99px;overflow:hidden;margin:6px 0"><div style="height:100%;width:' + pct + '%;background:#1f5d68"></div></div>' +
      '<div class="hint">جاوبت ' + answered + ' من ' + ex.qs.length + '</div></div>';
    h += '<div class="card tr-block"><div class="tr-q" style="border:0;padding:0">' +
      '<div class="tr-qh"><span class="tr-gn">' + (i + 1) + '</span><span class="tr-pend">' + esc(q.type) + '</span></div>' +
      '<p style="font-size:15px;line-height:1.75;margin:6px 0 10px">' + (q.q ? esc(q.q) : '<span style="color:#a33">⚠ نص السؤال مش موجود في البنك — السؤال رقم ' + (i + 1) + ' (راجع البنك أو أعد رفعه)</span>') + '</p>';
    ordOf(q).forEach(function (oi, pos) {
      var on = run.ans[i] === oi;
      h += '<button class="btn' + (on ? ' btn-primary' : '') + '" type="button" data-ex-ans="' + oi + '" style="width:100%;margin-top:8px;text-align:right;min-height:52px;line-height:1.5">' +
        letter(pos) + ') ' + esc(q.options[oi]) + '</button>';
    });
    h += '</div><div class="tr-two" style="margin-top:12px;align-items:end">' +
      '<button class="btn" type="button" data-ex-nav="-1"' + (i === 0 ? ' disabled' : '') + '>السابق</button>' +
      (i < ex.qs.length - 1
        ? '<button class="btn btn-primary" type="button" data-ex-nav="1">التالي</button>'
        : '<button class="btn btn-primary" type="button" data-ex-review="1">راجع وسلّم</button>') +
      '</div>' +
      '<button class="btn" type="button" data-ex-close="1" style="width:100%;margin-top:10px">إلغاء الامتحان</button></div>';
    return h;
  }
  function reviewHTML(ex, run) {
    var blanks = [];
    ex.qs.forEach(function (q, i) { if (run.ans[i] == null) blanks.push(i + 1); });
    var h = '<div class="card tr-head"><b>مراجعة قبل التسليم</b><small>امتحان رقم ' + ex.no + ' · ' + ex.qs.length + ' سؤال</small></div>';
    h += '<div class="card tr-block"><div class="tr-bh">' + (blanks.length ? ('فاضل ' + blanks.length + ' سؤال من غير إجابة') : 'جاوبت كل الأسئلة') + '</div>';
    if (blanks.length) h += '<div class="hint">أرقام الأسئلة اللي من غير إجابة: ' + blanks.join('، ') + '</div>';
    h += '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:10px">' + ex.qs.map(function (q, i) {
      var done = run.ans[i] != null;
      return '<button class="chip-btn' + (done ? ' on' : '') + '" type="button" data-ex-jump="' + i + '" style="min-width:48px;min-height:48px">' + (i + 1) + '</button>';
    }).join('') + '</div>';
    h += '<button class="btn btn-primary" type="button" data-ex-final="1" style="width:100%;margin-top:12px">سلّم الامتحان</button>' +
      '<button class="btn" type="button" data-ex-jump="0" style="width:100%;margin-top:8px">رجوع للأسئلة</button></div>';
    return h;
  }
  function finalize() {
    var run = state.run, ex = exByNo(run.no);
    if (!ex) { state.run = null; render(); return; }
    var score = 0, wrong = [], blank = 0;
    ex.qs.forEach(function (q, i) {
      var a = run.ans[i];
      if (a == null) { blank++; wrong.push({ i: i, blank: true }); return; }
      if (a === q.answer) score++;
      else wrong.push({ i: i, your: a });
    });
    var pct = Math.round((score / ex.qs.length) * 1000) / 10;
    /* تفصيل كل سؤال — أساس تحليل المستوى: القسم وعلامة الاحتياطي وصح/غلط */
    var rows = ex.qs.map(function (q, i) {
      var a = run.ans[i];
      return { id: q.id, sec: q.secTitle || q.secId || '', sp: q.sp || '', ok: (a != null && a === q.answer) };
    });
    var usedSec = run.startedAt ? Math.round((Date.now() - run.startedAt) / 1000) : 0;
    data.attempts = [{ sig: sigFor(run.no), no: run.no, track: state.track, dept: state.cfg.dept, cat: state.cfg.cat, diff: state.cfg.diff, mode: state.cfg.mode,
      size: ex.qs.length, at: Date.now(), score: score, total: ex.qs.length, pct: pct, blank: blank,
      usedSec: usedSec, rows: rows }].concat(data.attempts || []).slice(0, 200);
    save();
    var linked = false;
    if (run.traineeId) {
      try {
        linked = !!(window.IPCTrainingRegister && window.IPCTrainingRegister.addAttempt(run.traineeId, {
          at: Date.now(), no: run.no, score: score, total: ex.qs.length, pct: pct, track: state.track,
          dept: deptLabel(state.cfg.dept), cat: catName(state.cfg.cat), diff: state.cfg.diff
        }));
      } catch (e) { linked = false; }
    }
    state.result = { no: run.no, score: score, total: ex.qs.length, pct: pct, wrong: wrong, blank: blank, at: Date.now(),
      traineeId: run.traineeId || '', traineeName: run.traineeName || '', linked: linked, cloud: 'pending' };
    /* رفع المحاولة للسيرفر: مربوطة بمتدرب لو اتختار، أو من غير ربط لو مفيش */
    try {
      var C = window.IPCCloud;
      if (C && C.pushAttempt) {
        C.pushAttempt({
          name: run.traineeName || '', staffId: run.traineeId || '', staffName: run.traineeName || '',
          track: state.track, examNo: run.no, size: ex.qs.length, correct: score, pct: pct,
          rows: rows, ts: Date.now()
        }).then(function (id) {
          state.result.cloud = 'ok'; state.result.cloudId = id;
          try { render(); } catch (e) {}
        }).catch(function (e) {
          state.result.cloud = 'fail'; state.result.cloudErr = String((e && (e.code || e.message)) || '');
          try { render(); } catch (e2) {}
        });
      } else { state.result.cloud = 'off'; }
    } catch (e) { state.result.cloud = 'off'; }
    state.run = null;
    render(); window.scrollTo(0, 0);
  }
  /* ===== المؤقت ===== */
  function fmtSec(t) {
    if (t < 0) t = 0;
    var m = Math.floor(t / 60), s2 = t % 60;
    return (m < 10 ? '0' : '') + m + ':' + (s2 < 10 ? '0' : '') + s2;
  }
  function timerLeft() {
    var run = state.run;
    if (!run || !state.cfg.mins) return 0;
    var total = Number(state.cfg.mins) * 60;
    return Math.max(0, total - Math.round((Date.now() - (run.startedAt || Date.now())) / 1000));
  }
  function tick() {
    var el = document.getElementById('ex-timer');
    if (!el) return;
    if (!state.run) { stopTimer(); return; }
    var left = timerLeft();
    el.textContent = 'الوقت الباقي: ' + fmtSec(left);
    el.style.background = left <= 60 ? '#fdeceb' : '';
    el.style.color = left <= 60 ? '#a3221a' : '';
    if (left <= 0) { stopTimer(); finalize(); }
  }
  function startTimer() {
    stopTimer();
    if (!state.run || !state.cfg.mins) return;
    window.__exTimer = setInterval(tick, 1000);
    tick();
  }
  function stopTimer() {
    if (window.__exTimer) { clearInterval(window.__exTimer); window.__exTimer = null; }
  }
  function timerCard() {
    if (!state.run || !state.cfg.mins) return '';
    return '<div class="tr-note" id="ex-timer" style="text-align:center;font-weight:800">الوقت الباقي: ' + fmtSec(timerLeft()) + '</div>';
  }
  function durCard() {
    if (state.cfg.mode !== 'elec') return '';
    var cur = Number(state.cfg.mins) || 0;
    var auto = Math.round((Number(state.cfg.size) || 15) * 1.5);
    var list = [[0, 'بدون مؤقت'], [auto, 'تلقائي (' + auto + ' دقيقة)'], [15, '١٥ دقيقة'], [20, '٢٠ دقيقة'], [30, '٣٠ دقيقة'], [45, '٤٥ دقيقة'], [60, '٦٠ دقيقة']];
    var seen = {};
    return '<div class="card tr-block" style="padding:11px 12px;margin-bottom:10px"><div class="tr-bh">مدة الامتحان</div>' +
      '<div class="chips">' + list.map(function (x) {
        if (seen[x[0]]) return '';
        seen[x[0]] = 1;
        return '<button class="chip-btn' + (cur === x[0] ? ' on' : '') + '" type="button" data-ex-mins="' + x[0] + '">' + x[1] + '</button>';
      }).join('') + '</div>' +
      '<div class="hint" style="margin-top:6px">' + (cur ? ('المؤقت شغال: ' + cur + ' دقيقة، وبيسلّم الامتحان لوحده لما الوقت يخلص.') : 'من غير مؤقت — الوقت مش محسوب.') + '</div></div>';
  }

  function resultHTML() {
    var r = state.result, ex = exByNo(r.no);
    var h = '<div class="card tr-head"><b>نتيجة امتحان رقم ' + r.no + '</b><small>' + esc(deptLabel(state.cfg.dept)) + ' · ' + esc(catName(state.cfg.cat)) + ' · ' + when(r.at) + '</small></div>';
    h += '<div class="card tr-block" style="text-align:center">' +
      '<div style="font-size:34px;font-weight:800;color:#1f5d68;line-height:1.2">' + r.score + ' من ' + r.total + '</div>' +
      '<div style="font-size:18px;color:#41535e;margin-top:2px">' + r.pct + '٪</div>' +
      (r.total ? ('<div style="margin-top:8px;display:inline-block;padding:5px 12px;border-radius:999px;font-size:13px;font-weight:700;background:' +
        (r.pct >= 60 ? '#e8f4ec;color:#1b7a4b' : '#fdf1e3;color:#a8620a') + '">' +
        (r.pct >= 60 ? 'ناجح — عدّى حد النجاح 60٪' : 'أقل من حد النجاح 60٪') + '</div>') : '') +
      '<div class="hint" style="margin-top:6px">صح ' + r.score + ' · غلط ' + (r.wrong.length - r.blank) + ' · من غير إجابة ' + r.blank + '</div>' +
      '<div class="hint" style="margin-top:8px">' +
        (r.cloud === 'ok' ? 'المحاولة اتحفظت على السيرفر وبتظهر لكل عضو معتمد.'
          : r.cloud === 'fail' ? ('مقدرتش أرفعها للسيرفر: ' + esc(r.cloudErr || '') + ' — المحفوظ على الجهاز بس.')
          : r.cloud === 'pending' ? 'بيتحفظ على السيرفر…'
          : 'مفيش اتصال بالسيرفر — المحاولة على الجهاز بس.') + '</div>' +
      (r.traineeName
        ? '<div class="hint" style="margin-top:8px;font-weight:700;color:' + (r.linked ? '#1f5d68' : '#a33') + '">' +
          (r.linked ? ('مربوطة بمتدرب: ' + esc(r.traineeName)) : ('مش قادر أسجّلها في سجل الجهاز: ' + esc(r.traineeName))) + '</div>'
        : '<div class="hint" style="margin-top:8px">محاولة من غير ربط — مش هتظهر في سجل متدرب.</div>') + '</div>';
    if (r.wrong.length) {
      h += '<div class="card tr-block"><div class="tr-bh">الأسئلة الغلط (' + r.wrong.length + ')</div>';
      r.wrong.forEach(function (w) {
        var q = ex.qs[w.i];
        h += '<div class="tr-q"><div class="tr-qh"><span class="tr-gn">' + (w.i + 1) + '</span><span class="tr-pend">' + esc(q.type) + '</span></div>' +
          '<p style="font-size:14px;line-height:1.7">' + esc(q.q) + '</p>';
        var od = ordOf(q);
        h += '<div class="hint" style="color:#a33">إجابتك: ' + (w.blank ? 'ماسبتش إجابة' : (letter(posOf(od, w.your)) + ') ' + esc(q.options[w.your] || ''))) + '</div>';
        h += '<div class="hint" style="color:#1f5d68;font-weight:700">الإجابة الصح: ' + (q.options.length ? (letter(posOf(od, q.answer)) + ') ') : '') + esc(q.answerText || '') + '</div>';
        var expl = q.rat || q.model;
        if (expl) h += '<div style="margin-top:6px;padding:9px 11px;border-radius:10px;background:#f3f6f8;border:1px solid #dde5ea;font-size:12.5px;line-height:1.7;color:#31434f"><b>الشرح:</b> ' + esc(expl) + '</div>';
        else h += '<div class="hint" style="margin-top:6px">مفيش شرح متخزن للسؤال ده في البنك.</div>';
        if (q.src) h += '<div class="hint" style="margin-top:6px">المصدر: ' + (q.srcUrl ? '<a href="' + esc(q.srcUrl) + '" target="_blank" rel="noopener">' + esc(q.src) + '</a>' : esc(q.src)) + '</div>';
        h += '</div>';
      });
      h += '</div>';
    } else {
      h += '<div class="card tr-block"><div class="tr-bh">كل الإجابات صح</div><div class="hint">مفيش أسئلة غلط في المحاولة دي.</div></div>';
    }
    h += '<div class="card tr-block">' +
      '<button class="btn btn-primary" type="button" data-ex-again="1" style="width:100%">حاول تاني (نفس الأسئلة)</button>' +
      '<button class="btn" type="button" data-ex-new="1" style="width:100%;margin-top:8px">امتحان جديد بنفس الإعدادات</button>' +
      '<button class="btn" type="button" data-ex-print="' + r.no + '" style="width:100%;margin-top:8px">اطبع الامتحان وورقة الإجابة</button>' +
      '<button class="btn" type="button" data-ex-back="1" style="width:100%;margin-top:8px">رجوع لقايمة الامتحانات</button></div>';
    return h;
  }
  function histHTML() {
    var no = state.hist, list = attemptsFor(no);
    var h = '<div class="card tr-head"><b>سجل المحاولات</b><small>امتحان رقم ' + no + ' · ' + list.length + ' محاولة</small></div>' +
      '<div class="card tr-block">';
    list.forEach(function (a, i) {
      h += '<div class="tr-q"><div class="tr-qh"><span class="tr-gn">' + (list.length - i) + '</span><span class="tr-pend">' + a.score + ' من ' + a.total + ' · ' + a.pct + '٪</span></div>' +
        '<div class="hint">' + when(a.at) + ' · ' + esc(a.dept) + ' / ' + esc(catName(a.cat)) + '</div></div>';
    });
    h += '<button class="btn" type="button" data-ex-back="1" style="width:100%;margin-top:10px">رجوع</button></div>';
    return h;
  }
  /* ===== الطباعة ===== */
  function letter(i) { return ['أ', 'ب', 'ج', 'د', 'هـ', 'و'][i] || String(i + 1); }
  /* ترتيب عرض الاختيارات — ثابت لكل سؤال، ومفتاح الإجابة ما بيتغيرش */
  function ordOf(q) {
    var n = (q && q.options) ? q.options.length : 0;
    if (window.IPCShuffle) return window.IPCShuffle.order(q.id, q.options, !!q.fixed);
    var o = []; for (var i = 0; i < n; i++) o.push(i); return o;
  }
  function posOf(od, idx) { return window.IPCShuffle ? window.IPCShuffle.posOf(od, idx) : idx; }
  function paperCSS() {
    return '@page{size:A4 portrait;margin:10mm 11mm}' +
      'body{font-family:"Segoe UI",Tahoma,Arial,sans-serif;color:#12303a;margin:0;direction:rtl}' +
      '.p{page-break-after:always}' +
      '.p:last-child{page-break-after:auto}' +
      '.hdr{text-align:center;border-bottom:1.6px solid #12303a;padding-bottom:1.2mm;margin-bottom:1.6mm}' +
      '.hosp{font-size:12pt;font-weight:700}' +
      '.ttl{font-size:10.5pt;font-weight:700;margin-top:0.6mm}' +
      '.sub{font-size:8.4pt;color:#3b525d;margin-top:0.8mm}' +
      '.fields{display:flex;justify-content:space-between;gap:5mm;font-size:9pt;margin-bottom:1.2mm}' +
      '.fields span{flex:1}' +
      '.ins{font-size:8.4pt;color:#3b525d;margin-bottom:1.2mm}' +
      '.q{margin:0 0 1.2mm;page-break-inside:avoid;line-height:1.28}' +
      '.qn{font-weight:700}' +
      '.qt{font-weight:600;font-size:9pt}' +
      '.op{display:flex;flex-wrap:wrap;gap:0.4mm 5mm;margin-top:0.6mm;font-size:8.4pt;line-height:1.28}' +
      '.op span{min-width:47%}' +
      '.tf{margin-top:0.6mm;font-size:8.8pt}' +
      'table{width:100%;border-collapse:collapse;margin-top:2mm}' +
      'th,td{border:1px solid #9fb3bd;padding:1.2mm 2mm;font-size:9pt;text-align:right}' +
      'th{background:#eef3f5}' +
      '.num{width:12mm;text-align:center;font-weight:700}' +
      '.src{font-size:7pt;color:#5b6f78;margin-top:0.5mm}' +
      '.foot{font-size:7.5pt;color:#5b6f78;text-align:center;margin-top:4mm}';
  }
  function headBlock(cfg, ex, total, answers) {
    var hosp = (structure && structure.hospital) || 'مستشفى الحمام';
    return '<div class="hdr"><div class="hosp">' + esc(hosp) + '</div>' +
      '<div class="ttl">' + (answers ? 'ورقة الإجابة النموذجية' : 'امتحان مكافحة العدوى') + '</div>' +
      '<div class="sub">القسم: ' + esc(deptLabel(cfg.dept)) + ' · الفئة: ' + esc(catName(cfg.cat)) + ' · امتحان رقم ' + ex.no + ' من ' + total + ' · عدد الأسئلة: ' + ex.qs.length + '</div></div>';
  }
  function examPage(cfg, ex, total) {
    var h = '<div class="p">' + headBlock(cfg, ex, total, false) +
      '<div class="fields"><span>الاسم: ..................................</span><span>التاريخ: .................</span><span>الدرجة: ......... من ' + ex.qs.length + '</span></div>' +
      '<div class="ins">أجب عن كل الأسئلة. اختر إجابة واحدة في أسئلة الاختيار من متعدد، وضع علامة أمام العبارة في أسئلة صح وغلط.' +
      (APPR ? ' — كل الأسئلة مسحوبة من البنك المعتمد (' + APPR + ' سؤالًا)، وتحت كل سؤال رقمه في البنك ومصدره.' : '') + '</div>';
    ex.qs.forEach(function (q) {
      h += '<div class="q"><span class="qn">' + q.n + ')</span> <span class="qt">' + esc(q.q) + '</span>';
      if (q.type === 'تعريف') h += '<div class="tf">................................................................................................................</div>';
      else if (q.options.length === 2) h += '<div class="tf">( &nbsp; ) صح &nbsp;&nbsp;&nbsp; ( &nbsp; ) غلط</div>';
      else if (q.options.length) {
        h += '<div class="op">' + ordOf(q).map(function (oi, pos) {
          return '<span>' + letter(pos) + ') ' + esc(q.options[oi]) + '</span>';
        }).join('') + '</div>';
      }
      h += '<div class="src">بنك رقم ' + esc(q.bn || '—') + ' · المصدر: ' + esc(q.src || q.secTitle || '') + '</div>';
      h += '</div>';
    });
    h += '<div class="foot">' + esc((structure && structure.hospital) || '') + ' — ' + esc(deptLabel(cfg.dept)) + ' — ' + esc(catName(cfg.cat)) + '</div></div>';
    return h;
  }
  function answerPage(cfg, ex, total) {
    var h = '<div class="p">' + headBlock(cfg, ex, total, true) +
      '<table><thead><tr><th class="num">م</th><th class="num">بنك</th><th>الإجابة الصحيحة</th><th style="width:38mm">القسم/النوع</th></tr></thead><tbody>';
    ex.qs.forEach(function (q) {
      var txt = q.answerText || '';
      if (q.options.length && q.answer != null && q.options.length > 2) txt = letter(posOf(ordOf(q), q.answer)) + ') ' + txt;
      h += '<tr><td class="num">' + q.n + '</td><td class="num">' + esc(q.bn || '—') + '</td><td>' + esc(txt) + '</td><td>' + esc(q.type || '') + '</td></tr>';
    });
    h += '</tbody></table><div class="foot">ورقة إجابة نموذجية — امتحان رقم ' + ex.no + ' — ' + esc(deptLabel(cfg.dept)) + ' / ' + esc(catName(cfg.cat)) + '</div></div>';
    return h;
  }
  function buildPrintHTML(cfg, exams) {
    var body = exams.map(function (ex) {
      return examPage(cfg, ex, exams.length) + answerPage(cfg, ex, exams.length);
    }).join('');
    return '<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>امتحان مكافحة العدوى</title><style>' + paperCSS() + '</style></head><body>' + body + '</body></html>';
  }
  function openPrint(exams) {
    if (!exams || !exams.length) return;
    var w = window.open('', '_blank');
    if (!w) { alert('المتصفح منع فتح نافذة الطباعة.'); return; }
    w.document.open(); w.document.write(buildPrintHTML(state.cfg, exams)); w.document.close(); w.focus();
    setTimeout(function () { try { w.print(); } catch (e) {} }, 600);
  }

  /* ===== الأحداث ===== */
  function bind(root) {
    if (!root || root._exBound) return;
    root._exBound = true;
    root.addEventListener('click', function (e) {
      var el = e.target.closest('[data-ex-mins],[data-ex-banks],[data-ex-set],[data-ex-sec],[data-ex-track],[data-ex-go],[data-ex-print],[data-ex-printall],[data-ex-panel],[data-ex-cat],[data-ex-diff],[data-ex-reset],[data-ex-run],[data-ex-ans],[data-ex-nav],[data-ex-review],[data-ex-final],[data-ex-jump],[data-ex-close],[data-ex-again],[data-ex-new],[data-ex-back],[data-ex-hist],[data-ex-toreg],[data-ex-who],[data-ex-whoq]');
      if (!el) return;
      var cfg = state.cfg;
      if (el.hasAttribute('data-ex-mins')) {
        state.cfg.mins = Number(el.getAttribute('data-ex-mins')) || 0;
        render(); return;
      }
      if (el.hasAttribute('data-ex-banks')) {
        var bmsg = document.getElementById('ex-banks-msg');
        if (bmsg) bmsg.textContent = 'بيرفع… ما تقفلش الصفحة.';
        uploadBanks().then(function (r) {
          if (bmsg) bmsg.textContent = 'اترفع: ' + r.med + ' قسم طبّي (' + r.medItems + ' سؤال) و' + r.ipc + ' قسم مكافحة عدوى (' + r.ipcItems + ' سؤال).';
        }).catch(function (e) {
          if (bmsg) bmsg.textContent = 'الرفع فشل: ' + ((e && (e.code || e.message)) || '');
        });
        return;
      }
      if (el.hasAttribute('data-ex-track')) {
        var tr = el.getAttribute('data-ex-track');
        if (tr && tr !== state.track) {
          state.cfgByTrack[state.track] = state.cfg;
          state.examsByTrack[state.track] = state.exams;
          state.track = tr;
          state.cfg = state.cfgByTrack[tr] || defCfg();
          state.exams = state.examsByTrack[tr] || null;
          state.warn = ''; state.panel = ''; state.result = null; state.hist = null;
          render(); window.scrollTo(0, 0);
        }
        return;
      }
      if (el.hasAttribute('data-ex-panel')) { state.panel = el.getAttribute('data-ex-panel') || ''; render(); window.scrollTo(0, 0); return; }
      if (el.hasAttribute('data-ex-run')) { startRun(Number(el.getAttribute('data-ex-run'))); return; }
      if (el.hasAttribute('data-ex-who')) {
        var wid = el.getAttribute('data-ex-who'), tr = null;
        if (wid) { regList().forEach(function (x) { if (x.id === wid) tr = x; }); }
        if (state.pick) beginRun(state.pick.no, tr);
        return;
      }
      if (el.hasAttribute('data-ex-ans')) {
        if (!state.run) return;
        state.run.ans[state.run.idx] = Number(el.getAttribute('data-ex-ans'));
        if (state.run.idx < exByNo(state.run.no).qs.length - 1) state.run.idx++;
        render(); return;
      }
      if (el.hasAttribute('data-ex-nav')) {
        if (!state.run) return;
        var nx = state.run.idx + Number(el.getAttribute('data-ex-nav'));
        var last = exByNo(state.run.no).qs.length - 1;
        state.run.idx = Math.max(0, Math.min(last, nx)); render(); return;
      }
      if (el.hasAttribute('data-ex-jump')) { if (state.run) { state.run.review = false; state.run.idx = Number(el.getAttribute('data-ex-jump')); render(); } return; }
      if (el.hasAttribute('data-ex-review')) { if (state.run) { state.run.review = true; render(); window.scrollTo(0, 0); } return; }
      if (el.hasAttribute('data-ex-final')) { if (state.run) finalize(); return; }
      if (el.hasAttribute('data-ex-close')) { state.run = null; render(); window.scrollTo(0, 0); return; }
      if (el.hasAttribute('data-ex-again')) { var rn = state.result ? state.result.no : null; state.result = null; if (rn) startRun(rn); return; }
      if (el.hasAttribute('data-ex-new')) { state.result = null; state.hist = null; generate(); render(); window.scrollTo(0, 0); return; }
      if (el.hasAttribute('data-ex-back')) { state.result = null; state.hist = null; render(); window.scrollTo(0, 0); return; }
      if (el.hasAttribute('data-ex-hist')) { state.hist = Number(el.getAttribute('data-ex-hist')); render(); window.scrollTo(0, 0); return; }
      if (el.hasAttribute('data-ex-toreg')) {
        if (window.IPCTraining && IPCTraining.openRegister) { IPCTraining.openRegister(); }
        else if (window.IPCTraining) { try { IPCTraining.open(); } catch (e) {} }
        return;
      }
      if (el.hasAttribute('data-ex-sec')) {
        if (el.hasAttribute('data-ex-empty')) { state.warn = 'القسم ده مفيهوش أسئلة معتمدة للفئة المختارة — الرقم اللي جانبه هو المتاح فعلًا.'; render(); return; }
        var sid = el.getAttribute('data-ex-sec');
        var i = cfg.sections.indexOf(sid);
        if (i >= 0) cfg.sections.splice(i, 1); else cfg.sections.push(sid);
        render(); return;
      }
      if (el.hasAttribute('data-ex-go')) { generate(); render(); return; }
      if (el.hasAttribute('data-ex-print')) {
        var no = Number(el.getAttribute('data-ex-print'));
        var ex = (state.exams || []).filter(function (x) { return x.no === no; });
        openPrint(ex); return;
      }
      if (el.hasAttribute('data-ex-printall')) { openPrint(state.exams || []); return; }
      if (el.hasAttribute('data-ex-cat')) {
        var pr = el.getAttribute('data-ex-cat').split('|'), secId = pr[0], ci = Number(pr[1]);
        var w = catW(secId).slice();
        w[ci] = (w[ci] + 1) % 4;
        data.cats[secId] = w; save(); render(); return;
      }
      if (el.hasAttribute('data-ex-diff')) {
        var p2 = el.getAttribute('data-ex-diff').split('|');
        data.diff[p2[0]] = Number(p2[1]); save(); render(); return;
      }
      if (el.hasAttribute('data-ex-reset')) { data.cats = {}; data.diff = {}; save(); render(); toast('رجعت الإعدادات الافتراضية'); return; }
    });
    root.addEventListener('input', function (e) {
      var el = e.target.closest('[data-ex-whoq]');
      if (!el) return;
      var q = String(el.value || '').trim();
      state.whoQ = q;
      var btns = root.querySelectorAll('[data-who-name]');
      for (var i = 0; i < btns.length; i++) {
        var nm = btns[i].getAttribute('data-who-name') || '';
        btns[i].style.display = (!q || nm.indexOf(q) >= 0) ? '' : 'none';
      }
    });
    root.addEventListener('change', function (e) {
      var el = e.target.closest('[data-ex-set]');
      if (!el) return;
      var k = el.getAttribute('data-ex-set'), v = el.value;
      if (k === 'dept') { state.cfg.dept = v; state.cfg.sections = sectionsFor(v); state.exams = null; }
      else if (k === 'mode') { state.cfg.mode = v; state.exams = null; }
      else if (k === 'cat') state.cfg.cat = v;
      else if (k === 'count') state.cfg.count = Number(v) || 1;
      else if (k === 'size') state.cfg.size = Number(v) || 10;
      else if (k === 'diff') state.cfg.diff = v;
      render();
    });
  }

  /* رفع البنكين للسيرفر — مستند لكل قسم. المشرف بس، ومن نسخة الجهاز المحمّلة. */
  function uploadBanks() {
    if (!window.IPCCloud || !window.IPCCloud.seedBanks) return Promise.reject(new Error('مفيش اتصال'));
    return loadData().then(function () {
      var med = (bank || []).filter(function (x) { return String(x.id).indexOf('u:') !== 0; }), ipc = bankIpc || [];
      return window.IPCCloud.seedBanks('med', med, function () {})
        .then(function () { return window.IPCCloud.seedBanks('ipc', ipc, function () {}); })
        .then(function () {
          return { med: med.length, ipc: ipc.length,
            medItems: med.reduce(function (a, x) { return a + (x.items || []).length; }, 0),
            ipcItems: ipc.reduce(function (a, x) { return a + (x.items || []).length; }, 0) };
        });
    });
  }

  window.IPCExam = {
    html: html, bind: bind, render: render, load: loadData,
    uploadBanks: uploadBanks,
    _attempts: function () { return (data.attempts || []).slice(); },
    _startTimer: startTimer, _stopTimer: stopTimer,
    _sections: function () { return { med: bank || [], ipc: bankIpc || [] }; },
    _serverFlag: bankServer,
    buildPrintHTML: buildPrintHTML,
    _state: state, _data: data,
    /* لأجل الاختبار من بره */
    sample: function (cfg) { if (cfg) { state.cfg = Object.assign({}, state.cfg, cfg); if (!state.cfg.sections) state.cfg.sections = sectionsFor(state.cfg.dept); } generate(); return state.exams; }
  };
  window.addEventListener('ipc-auth', function () {
    if (!bank || !bank.length) { bankTries = 0; loadErr = ''; reloadBanks().then(function () { try { render(); } catch (e) {} }); }
  });
  load();
})();
