/* ===== مولد امتحانات مكافحة العدوى =====
   بيبني امتحانات مختلفة من بنك الأسئلة حسب القسم والفئة وعدد الأسئلة والصعوبة،
   وبيطبع ورقة الامتحان (من غير إجابات) + ورقة إجابة نموذجية لكل امتحان.
   الصعوبة وتوزيع الفئات على الأقسام استنتاج مني (مش من أحمد) وقابلين للتعديل من الشاشة. */
(function () {
  'use strict';

  var CATS = [{ id: 'nur', t: 'تمريض' }, { id: 'doc', t: 'طبيب' }, { id: 'wkr', t: 'عامل' }, { id: 'tech', t: 'فني' }];
  var LEVELS = { 1: 'سهل', 2: 'متوسط', 3: 'صعب' };
  /* الأقسام اللي بتتسحب منها أسئلة كل قسم: العام دايمًا + بنك القسم لو موجود */
  var GEN = ['definitions', 'truefalse', 'mcq', 'gen-sp', 'gen-surv', 'gen-bun', 'sec-iso', 'ext-inj', 'ext-linen', 'ext-env', 'ext-clean2', 'ext-waste'];
  var DEPT_SEC = {
    'العمليات': ['sec-or'],
    'التعقيم': ['sec-cssd'],
    'العناية المركزة': ['sec-icu'],
    'المعمل': ['sec-lab', 'ext-lab2'],
    'بنك الدم': ['sec-bb', 'ext-bb2'],
    'التمريض': ['sec-iso'],
    'مكافحة العدوى': ['sec-or', 'sec-cssd', 'sec-icu', 'sec-lab', 'ext-lab2', 'sec-bb', 'ext-bb2']
  };
  /* أوزان الفئات على الأقسام — استنتاج مبدئي وقابل للتعديل: [تمريض، طبيب، عامل، فني] */
  var DEF_CATS = {
    definitions: [3, 3, 1, 2], truefalse: [3, 3, 1, 2], mcq: [3, 3, 1, 2],
    'gen-sp': [3, 3, 2, 2], 'gen-surv': [3, 3, 1, 2], 'gen-bun': [3, 3, 1, 2],
    'sec-or': [3, 3, 1, 2], 'sec-cssd': [2, 1, 1, 3], 'sec-icu': [3, 3, 1, 2],
    'sec-lab': [1, 1, 0, 3], 'sec-bb': [1, 1, 0, 3], 'sec-iso': [3, 3, 1, 2],
    'ext-linen': [2, 1, 3, 1], 'ext-inj': [3, 3, 0, 1], 'ext-env': [2, 1, 3, 1],
    'ext-waste': [2, 1, 3, 1], 'ext-clean2': [2, 1, 3, 1], 'ext-lab2': [1, 1, 0, 3], 'ext-bb2': [1, 1, 0, 3]
  };
  var SCEN = ['أثناء', 'عند', 'إذا', 'مريض', 'حالة', 'انسكاب', 'حدث', 'أصيب', 'قبل إدخال'];

  var bank = null, structure = null, loading = null, loadErr = '';
  var data = { cats: {}, diff: {}, last: null };
  var state = { cfg: { dept: '', cat: 'nur', count: 2, size: 10, diff: 'mix', sections: null }, exams: null, warn: '', panel: '' };

  function $(id) { return document.getElementById(id); }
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
      if (d.last && d.last.cfg && d.last.exams) { data.last = d.last; state.cfg = d.last.cfg; state.exams = d.last.exams; }
    }
  }
  function save() {
    var s = store();
    try { if (s && s.setBlob) s.setBlob('exam', { cats: data.cats, diff: data.diff, last: state.exams ? { cfg: state.cfg, exams: state.exams } : data.last }); } catch (e) {}
  }
  function toast(m) { try { if (window.toast) window.toast(m); } catch (e) {} }

  function loadData() {
    if (bank && structure) return Promise.resolve();
    if (loading) return loading;
    loading = Promise.all([
      fetch('./questions.json', { cache: 'default' }).then(function (r) { return r.json(); }),
      fetch('./structure.json', { cache: 'default' }).then(function (r) { return r.json(); }).catch(function () { return { hospital: 'مستشفى الحمام', departments: [] }; })
    ]).then(function (res) {
      var raw = res[0];
      var secs = Array.isArray(raw) ? raw : (raw.sections || raw.units || []);
      bank = secs.map(function (s) {
        return {
          id: s.id, title: s.title || s.id, type: s.type || '',
          items: (s.items || []).map(function (it) {
            return {
              id: it.id, n: it.global_number || it.number || 0,
              q: it.question || it.term || '', options: it.options || [],
              answer: (it.correct_index == null ? null : it.correct_index),
              model: it.model_answer || '', source: it.source || '', source_label: it.source_label || '', source_url: it.source_url || ''
            };
          })
        };
      });
      structure = res[1] || {};
      loading = null;
    }).catch(function (e) { loadErr = String(e && e.message || e); loading = null; });
    return loading;
  }

  function deptList() {
    var list = (structure && Array.isArray(structure.departments)) ? structure.departments.slice() : [];
    Object.keys(DEPT_SEC).forEach(function (d) { if (list.indexOf(d) < 0) list.push(d); });
    return list;
  }
  function sectionsFor(dept) { return GEN.concat(DEPT_SEC[dept] || []); }
  function catW(secId) { return data.cats[secId] || DEF_CATS[secId] || [2, 2, 1, 2]; }
  function autoLevel(sec, it) {
    if (sec.type === 'تعريف' || sec.type === 'صح وغلط') return 1;
    var t = it.q || '';
    for (var i = 0; i < SCEN.length; i++) if (t.indexOf(SCEN[i]) >= 0) return 3;
    return (t.length >= 60) ? 3 : 2;
  }
  function levelOf(sec, it) { return data.diff[it.id] || autoLevel(sec, it); }
  function secById(id) { for (var i = 0; i < bank.length; i++) if (bank[i].id === id) return bank[i]; return null; }

  /* ===== التوليد ===== */
  function poolFor(cfg) {
    var ci = 0; CATS.forEach(function (c, i) { if (c.id === cfg.cat) ci = i; });
    var secs = cfg.sections && cfg.sections.length ? cfg.sections : sectionsFor(cfg.dept);
    var out = [];
    bank.forEach(function (s) {
      if (secs.indexOf(s.id) < 0) return;
      var w = catW(s.id)[ci] || 0;
      if (!w) return;
      s.items.forEach(function (it) { out.push({ sec: s, it: it, w: w, lv: levelOf(s, it) }); });
    });
    return out;
  }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  function generate() {
    var cfg = state.cfg;
    if (!bank) return;
    var pool = poolFor(cfg);
    if (!pool.length) { state.warn = 'مفيش أسئلة في النطاق ده — جرّب فئة تانية أو أقسام تانية.'; state.exams = null; return; }
    var usage = {};
    pool.forEach(function (p) { usage[p.it.id] = 0; });
    var shares = cfg.diff === 'mix' ? { 1: 0.3, 2: 0.4, 3: 0.3 } : null;
    var exams = [], repeats = 0;
    for (var e = 0; e < cfg.count; e++) {
      var cand = pool.slice().sort(function (a, b) {
        if (usage[a.it.id] !== usage[b.it.id]) return usage[a.it.id] - usage[b.it.id];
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
      picked = shuffle(picked).slice(0, cfg.size);
      exams.push({
        no: e + 1,
        qs: picked.map(function (p, i) {
          return {
            n: i + 1, id: p.it.id, secId: p.sec.id, secTitle: p.sec.title, type: p.sec.type,
            q: p.it.q, options: p.it.options, answer: p.it.answer, model: p.it.model, lv: p.lv,
            answerText: p.it.answer != null && p.it.options.length ? (p.it.options[p.it.answer] || '') : p.it.model
          };
        })
      });
    }
    state.exams = exams;
    state.warn = repeats ? ('البنك مافيهوش أسئلة كفاية للعدد ده من غير تكرار: ' + repeats + ' سؤال هيتكرر بين الامتحانات.') : '';
    save();
  }

  /* ===== الشاشة ===== */
  function opts(list, cur) {
    return list.map(function (d) { return '<option value="' + esc(d) + '"' + (d === cur ? ' selected' : '') + '>' + esc(d) + '</option>'; }).join('');
  }
  function catName(id) { var t = ''; CATS.forEach(function (c) { if (c.id === id) t = c.t; }); return t; }

  function formHTML() {
    var cfg = state.cfg;
    if (!cfg.dept) cfg.dept = deptList()[0] || '';
    var secs = sectionsFor(cfg.dept);
    if (!cfg.sections) cfg.sections = secs.slice();
    var h = '<div class="card tr-head"><b>مولد الامتحانات</b><small>امتحانات مختلفة من بنك الأسئلة، جاهزة للطباعة</small></div>';
    h += '<div class="card tr-block">' +
      '<div class="fld"><label>القسم</label><select data-ex-set="dept">' + opts(deptList(), cfg.dept) + '</select></div>' +
      '<div class="fld" style="margin-top:10px"><label>الفئة</label><select data-ex-set="cat">' +
      CATS.map(function (c) { return '<option value="' + c.id + '"' + (c.id === cfg.cat ? ' selected' : '') + '>' + c.t + '</option>'; }).join('') + '</select></div>' +
      '<div class="tr-two" style="margin-top:10px;align-items:end">' +
      '<div class="fld"><label>عدد الامتحانات</label><select data-ex-set="count">' + opts(['1', '2', '3', '4', '5', '6', '8', '10'], String(cfg.count)) + '</select></div>' +
      '<div class="fld"><label>عدد الأسئلة في الامتحان</label><select data-ex-set="size">' + opts(['5', '10', '15', '20', '25', '30', '40', '50', '60'], String(cfg.size)) + '</select></div>' +
      '</div>' +
      '<div class="fld" style="margin-top:10px"><label>الصعوبة</label><select data-ex-set="diff">' +
      [['mix', 'مزيج (سهل + متوسط + صعب)'], ['1', 'سهل فقط'], ['2', 'متوسط فقط'], ['3', 'صعب فقط']].map(function (o) {
        return '<option value="' + o[0] + '"' + (o[0] === cfg.diff ? ' selected' : '') + '>' + o[1] + '</option>';
      }).join('') + '</select></div>' +
      '<div class="hint" style="margin-top:8px">الأقسام اللي بيتسحب منها: ' +
      secs.map(function (id) { var s = secById(id); return '<button class="chip-btn' + (cfg.sections.indexOf(id) >= 0 ? ' on' : '') + '" type="button" data-ex-sec="' + esc(id) + '" style="margin:4px 0 0 4px">' + esc(s ? s.title : id) + '</button>'; }).join('') +
      '</div>' +
      '<button class="btn btn-primary" type="button" data-ex-go="1" style="width:100%;margin-top:12px">اعمل الامتحانات</button>' +
      '</div>';
    if (state.warn) h += '<div class="card tr-block" style="border-color:#e0b46a"><div class="tr-flagnote">' + esc(state.warn) + '</div></div>';
    if (state.exams) {
      h += '<div class="card tr-block"><div class="tr-bh">الامتحانات (' + state.exams.length + ')</div>' +
        state.exams.map(function (ex) {
          var lv = { 1: 0, 2: 0, 3: 0 }; ex.qs.forEach(function (q) { lv[q.lv]++; });
          return '<div class="tr-q"><div class="tr-qh"><span class="tr-gn">' + ex.no + '</span><span class="tr-pend">' + ex.qs.length + ' سؤال</span></div>' +
            '<div class="hint">سهل ' + lv[1] + ' · متوسط ' + lv[2] + ' · صعب ' + lv[3] + '</div>' +
            '<div class="tr-two" style="margin-top:8px"><button class="btn" type="button" data-ex-print="' + ex.no + '">اطبع الامتحان وورقة الإجابة</button></div></div>';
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
            '<span style="font-size:11px;color:#5b6f78;flex:1">' + esc(String(it.n)) + '. ' + esc(it.q.slice(0, 42)) + '</span></div>';
        });
        h += '</div>';
      });
      h += '<button class="btn" type="button" data-ex-reset="1" style="width:100%;margin-top:10px">رجّع الافتراضي (الصعوبة وتوزيع الفئات)</button>';
    }
    return h + '</div>';
  }

  function html() {
    if (!bank) {
      if (loadErr) return '<div class="empty">مش قادر أحمّل بنك الأسئلة: ' + esc(loadErr) + '</div>';
      loadData().then(function () { render(); });
      return '<div class="empty">بيحمّل بنك الأسئلة…</div>';
    }
    return formHTML();
  }
  function render() {
    var root = $('trainRoot');
    if (!root) return;
    if (!window.IPCTrainingView || window.IPCTrainingView.get() !== 'exams') return;
    root.innerHTML = html();
  }

  /* ===== الطباعة ===== */
  function letter(i) { return ['أ', 'ب', 'ج', 'د', 'هـ', 'و'][i] || String(i + 1); }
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
      '.foot{font-size:7.5pt;color:#5b6f78;text-align:center;margin-top:4mm}';
  }
  function headBlock(cfg, ex, total, answers) {
    var hosp = (structure && structure.hospital) || 'مستشفى الحمام';
    return '<div class="hdr"><div class="hosp">' + esc(hosp) + '</div>' +
      '<div class="ttl">' + (answers ? 'ورقة الإجابة النموذجية' : 'امتحان مكافحة العدوى') + '</div>' +
      '<div class="sub">القسم: ' + esc(cfg.dept) + ' · الفئة: ' + esc(catName(cfg.cat)) + ' · امتحان رقم ' + ex.no + ' من ' + total + ' · عدد الأسئلة: ' + ex.qs.length + '</div></div>';
  }
  function examPage(cfg, ex, total) {
    var h = '<div class="p">' + headBlock(cfg, ex, total, false) +
      '<div class="fields"><span>الاسم: ..................................</span><span>التاريخ: .................</span><span>الدرجة: ......... من ' + ex.qs.length + '</span></div>' +
      '<div class="ins">أجب عن كل الأسئلة. اختر إجابة واحدة في أسئلة الاختيار من متعدد، وضع علامة أمام العبارة في أسئلة صح وغلط.</div>';
    ex.qs.forEach(function (q) {
      h += '<div class="q"><span class="qn">' + q.n + ')</span> <span class="qt">' + esc(q.q) + '</span>';
      if (q.type === 'تعريف') h += '<div class="tf">................................................................................................................</div>';
      else if (q.options.length === 2) h += '<div class="tf">( &nbsp; ) صح &nbsp;&nbsp;&nbsp; ( &nbsp; ) غلط</div>';
      else if (q.options.length) {
        h += '<div class="op">' + q.options.map(function (o, i) {
          return '<span>' + letter(i) + ') ' + esc(o) + '</span>';
        }).join('') + '</div>';
      }
      h += '</div>';
    });
    h += '<div class="foot">' + esc((structure && structure.hospital) || '') + ' — ' + esc(cfg.dept) + ' — ' + esc(catName(cfg.cat)) + '</div></div>';
    return h;
  }
  function answerPage(cfg, ex, total) {
    var h = '<div class="p">' + headBlock(cfg, ex, total, true) +
      '<table><thead><tr><th class="num">م</th><th>الإجابة الصحيحة</th><th style="width:38mm">القسم/النوع</th></tr></thead><tbody>';
    ex.qs.forEach(function (q) {
      var txt = q.answerText || '';
      if (q.options.length && q.answer != null && q.options.length > 2) txt = letter(q.answer) + ') ' + txt;
      h += '<tr><td class="num">' + q.n + '</td><td>' + esc(txt) + '</td><td>' + esc(q.type || '') + '</td></tr>';
    });
    h += '</tbody></table><div class="foot">ورقة إجابة نموذجية — امتحان رقم ' + ex.no + ' — ' + esc(cfg.dept) + ' / ' + esc(catName(cfg.cat)) + '</div></div>';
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
      var el = e.target.closest('[data-ex-set],[data-ex-sec],[data-ex-go],[data-ex-print],[data-ex-printall],[data-ex-panel],[data-ex-cat],[data-ex-diff],[data-ex-reset]');
      if (!el) return;
      var cfg = state.cfg;
      if (el.hasAttribute('data-ex-panel')) { state.panel = el.getAttribute('data-ex-panel') || ''; render(); window.scrollTo(0, 0); return; }
      if (el.hasAttribute('data-ex-sec')) {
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
    root.addEventListener('change', function (e) {
      var el = e.target.closest('[data-ex-set]');
      if (!el) return;
      var k = el.getAttribute('data-ex-set'), v = el.value;
      if (k === 'dept') { state.cfg.dept = v; state.cfg.sections = sectionsFor(v); state.exams = null; }
      else if (k === 'cat') state.cfg.cat = v;
      else if (k === 'count') state.cfg.count = Number(v) || 1;
      else if (k === 'size') state.cfg.size = Number(v) || 10;
      else if (k === 'diff') state.cfg.diff = v;
      render();
    });
  }

  window.IPCExam = {
    html: html, bind: bind, render: render, load: loadData,
    buildPrintHTML: buildPrintHTML,
    _state: state, _data: data,
    /* لأجل الاختبار من بره */
    sample: function (cfg) { if (cfg) { state.cfg = Object.assign({}, state.cfg, cfg); if (!state.cfg.sections) state.cfg.sections = sectionsFor(state.cfg.dept); } generate(); return state.exams; }
  };
  load();
})();
