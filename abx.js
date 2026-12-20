/* IPC tracker — تقييم استهلاك المضادات الحيوية.
   نموذجين زي الورق: (1) الأقسام الداخلية والرعايات، (2) العمليات.
   البيانات بيانات مرضى: بتتحفظ على الجهاز وبتتزامن مع سيرفر المستشفى بنفس قواعد نصوص السياسات،
   ومفيش أي ملف عام فيه بيانات. الإدخال يدوي — مفيش قراءة آلي�� للصور. */
window.IPCAntibiotic = (function () {
  'use strict';

  var VARIANTS = {
    wards: { t: 'الأقسام الداخلية والرعايات', totalLabel: 'العدد الإجمالي للمرضى بالقسم', unit: 'مريض' },
    or: { t: 'العمليات', totalLabel: 'العدد الإجمالي للعمليات أثناء اليوم', unit: 'عملية' }
  };

  var state = { dispEdit: null, view: 'list', variant: 'wards', editId: null, month: '', dept: '', err: '', msg: '' };
  var data = { items: [] };

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function todayISO() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function load() {
    var d = null;
    try { d = IPCStore.getBlob ? IPCStore.getBlob('abx') : null; } catch (e) { d = null; }
    data = (d && Array.isArray(d.items)) ? d : { items: [] };
  }
  function save() { try { if (IPCStore.setBlob) IPCStore.setBlob('abx', data); } catch (e) {} }
  function toast(m) { try { if (window.toast) window.toast(m); } catch (e) {} }

  function uid() { return 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

  /* ---------- حقول النموذجين (زي الأعمدة المطبوعة) ---------- */
  var FIELDS = {
    wards: [
      { k: 'patient', t: 'اسم المريض ثلاثي', type: 'text' },
      { k: 'dx', t: 'التشخيص', type: 'text' },
      { k: 'onAbx', t: 'هل تم وصف مضادات حيوية للمريض؟', type: 'yn' },
      { k: 'nAbx', t: 'عدد المضادات الحيوية الموصوفة', type: 'num' },
      { k: 'ab1', t: 'المضاد الحيوي رقم (1)', type: 'text' },
      { k: 'ab2', t: 'المضاد الحيوي رقم (2)', type: 'text' },
      { k: 'ab3', t: 'المضاد الحيوي رقم (3)', type: 'text' },
      { k: 'ab4', t: 'المضاد الحيوي رقم (4)', type: 'text' },
      { k: 'doc', t: 'هل تم توثيق الداعي الطبي في ملف المريض؟', type: 'yn' },
      { k: 'approvedList', t: 'هل الداعي الطبي من قائمة المضادات المعتمدة (موافقة استشاري/رئيس القسم)؟', type: 'yn' },
      { k: 'signedMemo', t: 'هل تم إعطاء المذكرة الموقّعة من استشاري/رئيس القسم؟', type: 'yn' },
      { k: 'restricted', t: 'هل تم استخدام مضاد من فئة التقييد؟', type: 'yn' },
      { k: 'priorOk', t: 'هل تمت الموافقة المسبقة على مضاد التقييد؟', type: 'yn' },
      { k: 'adherent', t: 'هل تم الوصف طبقاً للتوجيه الدوائي البكتيري؟', type: 'yn' },
      { k: 'noAlt', t: 'لا توجد بدائل أخرى مناسبة من نفس الفئة طبقاً للتوجيه الدوائي؟', type: 'yn' }
    ],
    or: [
      { k: 'patient', t: 'اسم المريض ثلاثي', type: 'text' },
      { k: 'op', t: 'اسم العملية الجراحية', type: 'text' },
      { k: 'onAbx', t: 'هل تم وصف مضادات حيوية للمريض؟', type: 'yn' },
      { k: 'pre1', t: 'اسم المضاد المصروف قبل العملية (1)', type: 'text' },
      { k: 'pre2', t: 'اسم المضاد المصروف قبل العملية (2)', type: 'text' },
      { k: 'opStart', t: 'وقت بداية العملية', type: 'time' },
      { k: 'preTime', t: 'وقت إعطاء المضاد قبل العملية', type: 'time' },
      { k: 'protocol', t: 'هل المضاد المصروف مطابق للبروتوكول؟', type: 'yn' },
      { k: 'post1', t: 'اسم المضاد المصروف بعد العملية (1)', type: 'text' },
      { k: 'post2', t: 'اسم المضاد المصروف بعد العملية (2)', type: 'text' },
      { k: 'needsPost', t: 'هل العملية من الأنواع الموصوف لها مضادات بعد العملية؟', type: 'yn' },
      { k: 'postDays', t: 'عدد الأيام الموصى بها للمضاد بعد العملية', type: 'num' }
    ]
  };

  /* ---------- قائمة المضادات (من جدول التصنيف الموجود في surv.json) ---------- */
  var drugDef = null, drugLoad = null;
  function loadDrugs() {
    if (drugDef || drugLoad) return drugLoad || Promise.resolve(drugDef);
    drugLoad = fetch('./surv.json', { cache: 'default' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        drugDef = (j && j.antibiotics) || { tiers: [], source: '' };
        return drugDef;
      })
      .catch(function () { drugDef = { tiers: [], source: '' }; return drugDef; });
    return drugLoad;
  }
  function drugList() {
    var out = [];
    var tiers = (drugDef && drugDef.tiers) || [];
    tiers.forEach(function (t) {
      (t.drugs || []).forEach(function (d) { out.push({ name: d, tier: t.tier, group: t.label, tid: t.id }); });
    });
    var custom = (data.list && data.list.items) || [];
    custom.forEach(function (x) { if (x && x.name) out.push({ name: x.name, tier: x.tier || 'مضافة', group: x.group || 'مضافة', tid: 'custom' }); });
    var hidden = (data.list && data.list.hidden) || [];
    return out.filter(function (x) { return hidden.indexOf(x.name) < 0; });
  }
  /* تصنيف AWaRe 2025 — WHO AWaRe classification (The selection and use of essential medicines, 2025)،
     منشور ٥ سبتمبر ٢٠٢٥: https://www.who.int/publications/i/item/B09489
     مراجعة ٢٠٢٥ ما غيّرتش تصنيف أي مضاد موجود في قايمة ٢٠٢٣ (لجنة الخبراء ما وصّتش بأي تغيير في التعريفات
     ولا في تصنيف cefoperazone+sulbactam)؛ اللي اتضاف بس مضادات جديدة مش مستخدمة في التطبيق.
     فالقيم هنا هي نفسها ٢٠٢٣ = ٢٠٢٥. مطابقة الاسم العام بس، وكل اللي مش متطابق بيفضل فاضي. */
  var AWARE_MAP = {
    "أموكسيسيلين": { en: "Amoxicillin", aware: "Access" },
    "أمبيسيلين": { en: "Ampicillin", aware: "Access" },
    "أمبيسيلين-سلباكتام": { en: "Ampicillin/sulbactam", aware: "Access" },
    "بنزيل بنيسيلين": { en: "Benzylpenicillin", aware: "Access" },
    "كلوكساسيلين": { en: "Cloxacillin", aware: "Access" },
    "فلوكولوكساسيلين": { en: "Flucloxacillin", aware: "Access" },
    "أوكساسيلين": { en: "Oxacillin", aware: "Access" },
    "سيفادروكسيل": { en: "Cefadroxil", aware: "Access" },
    "سيفازولين": { en: "Cefazolin", aware: "Access" },
    "سيفرادين": { en: "Cefradine", aware: "Access" },
    "كلورامفينيكول": { en: "Chloramphenicol", aware: "Access" },
    "كليندامايسين": { en: "Clindamycin", aware: "Access" },
    "دوكسيسيكلين": { en: "Doxycycline", aware: "Access" },
    "تيتراسيكلين": { en: "Tetracycline", aware: "Access" },
    "جنتاميسين": { en: "Gentamicin", aware: "Access" },
    "أميكسين": { en: "Amikacin", aware: "Access" },
    "نيتروفورانتوين": { en: "Nitrofurantoin", aware: "Access" },
    "سبكتينوميسين": { en: "Spectinomycin", aware: "Access" },
    "تراي ميثوبريم سلفاميثوكسازول": { en: "Sulfamethoxazole/trimethoprim", aware: "Access" },
    "بيبراسيللين": { en: "Piperacillin", aware: "Watch" },
    "تازوباكتام": { en: "Tazobactam", aware: "Watch" },
    "سيفيكسيم": { en: "Cefixime", aware: "Watch" },
    "سيفاكلور": { en: "Cefaclor", aware: "Watch" },
    "سيفيروكسيم": { en: "Cefuroxime", aware: "Watch" },
    "سيفتازيديم": { en: "Ceftazidime", aware: "Watch" },
    "سيفوتيتان": { en: "Cefotetan", aware: "Watch" },
    "سيفوكسيتين": { en: "Cefoxitin", aware: "Watch" },
    "سيفترياكسون": { en: "Ceftriaxone", aware: "Watch" },
    "سيفوتاكسيم": { en: "Cefotaxime", aware: "Watch" },
    "سيفيبيم": { en: "Cefepime", aware: "Watch" },
    "سيفوبيرازون": { en: "Cefoperazone", aware: "Watch" },
    "سيبروفلوكساسين": { en: "Ciprofloxacin", aware: "Watch" },
    "ليفوفلوكساسين": { en: "Levofloxacin", aware: "Watch" },
    "كلاريثروميسين": { en: "Clarithromycin", aware: "Watch" },
    "أزيثروميسين": { en: "Azithromycin", aware: "Watch" },
    "إريثرومايسين": { en: "Erythromycin", aware: "Watch" },
    "ميروبينيم": { en: "Meropenem", aware: "Watch" },
    "ارتابينيم": { en: "Ertapenem", aware: "Watch" },
    "تايكوبلانين": { en: "Teicoplanin", aware: "Watch" },
    "ريفامبيسين": { en: "Rifampicin", aware: "Watch" },
    "توبراميسين": { en: "Tobramycin", aware: "Watch" },
    "نورفلوكساسين": { en: "Norfloxacin", aware: "Watch" },
    "تيجاسيكلين": { en: "Tigecycline", aware: "Reserve" },
    "ازترونام": { en: "Aztreonam", aware: "Reserve" },
    "دابتوميسين": { en: "Daptomycin", aware: "Reserve" },
    "لينزوليد": { en: "Linezolid", aware: "Reserve" },
    "أموكسيسيلين-حمض كلافولينيك": { en: "Amoxicillin/clavulanic-acid", aware: "Access" },
    "بنزاثين بنزيل بنيسيلين": { en: "Benzathine-benzylpenicillin", aware: "Access" },
    "سيفاليكسين": { en: "Cefalexin", aware: "Access" },
    "ميترونيدازول": { en: "Metronidazole_IV / _oral", aware: "Access" },
    "فانكوميسين": { en: "Vancomycin_IV / _oral", aware: "Watch" },
    "بوليميكسين ب": { en: "Polymyxin-B_IV / _oral", aware: "Reserve" },
    "كوليستين": { en: "Colistin_IV / _oral", aware: "Reserve" },
    "سيفتارولين": { en: "Ceftaroline-fosamil", aware: "Reserve" }
  };
  var AWARE = ['Access', 'Watch', 'Reserve'];
  function awareOf(name) {
    var m = (data.list && data.list.aware) || {};
    if (m[name]) return m[name];
    var hit = AWARE_MAP[name];
    return hit ? hit.aware : '';
  }
  function awareEn(name) { var hit = AWARE_MAP[name]; return hit ? hit.en : ''; }
  function awareOf(g) { var m = AWARE_MAP[g]; return m ? m.aware : ''; }
  function awareBadge(name) {
    var a = awareOf(name);
    return '<span style="font-size:10.5px;padding:2px 7px;border-radius:999px;border:1px solid ' + (a ? '#c9dbe8' : '#e2e6e8') + ';background:' + (a ? '#eef5fa' : '#f6f7f8') + ';color:' + (a ? '#2b5f86' : '#8a979d') + '">' + (a ? 'AWaRe: ' + a : 'AWaRe: —') + '</span>';
  }
  function drugOptions(cur) {
    var list = drugList();
    var groups = {};
    list.forEach(function (d) { (groups[d.group] = groups[d.group] || []).push(d); });
    var h = '<option value="">— اختر —</option>';
    Object.keys(groups).forEach(function (g) {
      h += '<optgroup label="' + esc(g) + ' — ' + esc(groups[g][0].tier) + '">';
      groups[g].forEach(function (d) {
        h += '<option value="' + esc(d.name) + '"' + (cur === d.name ? ' selected' : '') + '>' + esc(d.name) + ' — ' + esc(d.tier) + '</option>';
      });
      h += '</optgroup>';
    });
    if (cur && !list.some(function (d) { return d.name === cur; })) h += '<option value="' + esc(cur) + '" selected>' + esc(cur) + ' (مش في القائمة)</option>';
    return h;
  }

  /* ---------- دليل هيئة الدواء المصرية (EDA): مرجع للبحث، مش ربط تلقائي ---------- */
  var CAT = null, catErr = '';
  function loadCat() {
    if (CAT) return Promise.resolve(CAT);
    return fetch('./brands.json?t=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); })
      .then(function (j) { CAT = j; catErr = ''; return j; })
      .catch(function (e) { catErr = 'دليل الأسماء التجارية مش محمّل: ' + e.message; return null; });
  }
  function catRows(q) {
    if (!CAT || !CAT.rows) return [];
    var nq = String(q || '').trim().toLowerCase();
    if (!nq) return [];
    return CAT.rows.filter(function (r) {
      return String(r.brand || '').toLowerCase().indexOf(nq) >= 0 || String(r.g || '').toLowerCase().indexOf(nq) >= 0;
    }).slice(0, 25);
  }
  function catChip(t, cls) { return '<span style="font-size:10.5px;padding:2px 7px;border-radius:999px;' + cls + '">' + esc(t) + '</span>'; }
  function catCard(r) {
    var status = '', st = 'background:#f6f7f8;color:#8a979d';
    if (r.b === 'picker') { status = 'في قائمة الصرف'; st = 'background:#e6f4ec;color:#0f5132'; }
    else if (r.b === 'topical') { status = 'مستبعد: شكل دوائي'; }
    else if (r.b === 'combo') { status = 'تركيبة → ' + (r.to || '—'); st = 'background:#e6f2f0;color:#0f6b60'; }
    else { status = 'تركيبة بدون مدخل — مش في قائمة الصرف'; st = 'background:#fff3d6;color:#8a5b06'; }
    /* لمّا يكون المنتج تركيبة: التصنيف المحلي و AWaRe يتبعوا مدخل التركيبة، مش الاسم العام اللي اتسأل عنه */
    var localLabel = (r.b === 'combo' && r.to) ? r.to : ((r.b === 'combo_unmatched') ? '— (تركيبة)' : (r.g || '—'));
    var awareLabel = (r.b === 'combo' && r.to) ? awareOf(r.to) : ((r.b === 'combo_unmatched') ? '' : awareOf(r.g));
    /* المجموعة المحلية (مفتوحة/مقيّدة/…) بتظهر بس لو المدخل موجود فعلاً في قائمة التطبيق — مفيش استنتاج */
    var entryName = (r.b === 'combo' && r.to) ? r.to : ((r.b === 'combo_unmatched') ? '' : (r.g || ''));
    var entry = entryName ? (drugList().filter(function (x) { return x.name === entryName; })[0] || null) : null;
    var tierChip = entry
      ? catChip('المجموعة المحلية: ' + entry.tier, 'background:#e6f2f0;color:#0f6b60')
      : catChip('المجموعة المحلية: مش في قائمة التطبيق', 'background:#f6f7f8;color:#8a979d');
    return '<div class="card" style="padding:10px;margin-top:8px;background:#fbfcfc">' +
      '<div><b style="font-size:13px">' + esc(r.brand) + '</b> <span class="small muted">· ' + esc(r.co || '') + '</span></div>' +
      '<div style="margin-top:6px;display:flex;gap:6px;flex-wrap:wrap">' +
        catChip('مدخل الصرف: ' + localLabel, 'background:#eef3f6;color:#41535e') +
        tierChip +
        catChip('WHO AWaRe 2025: ' + (awareLabel || '—'), 'background:#eef3f6;color:#41535e') +
        catChip(status, st) +
      '</div>' +
      (r.note ? '<div class="small muted" style="margin-top:6px">' + esc(r.note) + '</div>' : '') +
      '<div class="small muted" style="margin-top:6px">الشكل الدوائي: ' + esc(r.form || '—') + '</div>' +
      '<div class="small muted">التركيب كما هو مسجل: ' + esc(r.comp || '—') + '</div></div>';
  }

  /* ---------- الأسماء التجارية: ربط مؤكد فقط، مفيش تخمين ---------- */
  function brands() { return (data.brands || []); }
  function findBrand(q) {
    var nq = String(q || '').trim().toLowerCase();
    if (!nq) return [];
    return brands().filter(function (b) {
      return String(b.brand || '').toLowerCase().indexOf(nq) >= 0 || String(b.generic || '').toLowerCase().indexOf(nq) >= 0;
    });
  }
  function brandsOfGeneric(g) {
    return brands().filter(function (b) { return b.generic === g; });
  }
  function brandCard(b) {
    var d = drugList().filter(function (x) { return x.name === b.generic; })[0] || null;
    return '<div class="card" style="padding:10px;margin-top:8px;background:#fbfcfc">' +
      '<div style="display:flex;justify-content:space-between;gap:8px;align-items:center">' +
      '<div><b style="font-size:13px">' + esc(b.brand) + '</b> <span class="small muted">← ' + esc(b.generic) + '</span>' +
      '<div style="margin-top:5px;display:flex;gap:6px;flex-wrap:wrap">' +
      (d ? '<span style="font-size:10.5px;padding:2px 7px;border-radius:999px;background:#e6f2f0;color:#0f6b60">' + esc(d.tier) + '</span>' : '<span style="font-size:10.5px;padding:2px 7px;border-radius:999px;background:#f6f7f8;color:#8a979d">مش في القائمة</span>') +
      awareBadge(b.generic) +
      '</div></div>' +
      '<button class="btn small" type="button" data-abx-unlink="' + esc(b.brand) + '">فك الربط</button></div>' +
      '<div class="small muted" style="margin-top:6px">المصدر: ' + esc(b.src || 'غير مذكور') + '</div></div>';
  }

  function brandsView() {
    var q = state.brandQ || '';
    var hits = findBrand(q);
    var all = brands();
    var cq = state.catQ || '';
    var h = '';
    /* دليل EDA: بحث مرجعي — بيعرض الاسم العام المحلي و AWaRe وسبب الاستبعاد، ومش بيربط حاجة */
    h += '<div class="card" style="padding:12px 13px"><b>دليل الأسماء التجارية (هيئة الدواء المصرية)</b>' +
      '<div class="rn-hint">' + (CAT ? ('الدليل محمّل: ' + (CAT.meta.rows_unique || 0) + ' اسم تجاري · في قائمة الصرف ' + (CAT.meta.buckets.picker || 0) + ' · مستبعد بشكل دوائي ' + (CAT.meta.buckets.topical || 0) + ' · تركيبات مربوطة ' + (CAT.meta.buckets.combo || 0) + ' · تركيبات بدون مدخل ' + (CAT.meta.buckets.combo_unmatched || 0)) : (catErr || 'بيتحمّل…')) + '</div>' +
      '<div class="rn-hint" style="background:#fff9ec;color:#7a4d05;margin-top:8px">«مدخل الصرف» هو الاسم اللي بيتسجل بيه الصرف في التطبيق. «المجموعة المحلية» (مفتوحة/مقيّدة/بالموافقة) بتظهر بس لما المدخل موجود في قائمة التطبيق، وغير كده مكتوب إنه مش في القائمة. WHO AWaRe تصنيف عالمي منفصل، و«—» معناها مش متطابق، مش إنه Access. التركيب مكتوب كما هو مسجل عند الهيئة.</div>' +
      '<div class="abx-f" style="margin-top:10px"><label>بحث في الدليل</label><input type="text" data-abx-catq value="' + esc(cq) + '" placeholder="اسم تجاري أو اسم عام…"></div>';
    if (cq) {
      var cr = catRows(cq);
      h += '<div class="rn-hint">' + (cr.length ? cr.length + ' نتيجة' : 'مفيش نتيجة بالاسم ده') + '</div>';
      cr.forEach(function (r) { h += catCard(r); });
    }
    h += '</div>';

    h += '<div class="card" style="padding:12px 13px"><b>الأسماء التجارية</b>' +
      '<div class="rn-hint">اكتب اسم تجاري أو اسم عام. التطبيق يقترح الاسم العام والمجموعة، ومش بيربط حاجة من نفسه — الربط بيتم بتأكيدك مرة واحدة ويفضل محفوظ.</div>' +
      '<div class="abx-f" style="margin-top:10px"><label>بحث</label><input type="text" data-abx-brandq value="' + esc(q) + '" placeholder="اسم تجاري أو عام…"></div>';
    if (q) {
      h += '<div class="rn-hint">' + (hits.length ? hits.length + ' نتيجة' : 'مفيش ربط محفوظ بالاسم ده. لو عارفه، اربطه تحت مرة واحدة.') + '</div>';
      hits.forEach(function (b) { h += brandCard(b); });
    }
    h += '</div>';

    h += '<div class="card" style="padding:12px 13px"><b>ربط جديد</b>' +
      '<div class="rn-hint">الربط بيتحفظ مع مصدره. أي اسم مش متأكد منه يفضل غير مربوط.</div>' +
      '<div class="abx-f" style="margin-top:10px"><label>الاسم التجاري</label><input type="text" data-abx-newbrand placeholder="مثال: اسم تجاري كما هو مكتوب"></div>' +
      '<div class="abx-f"><label>الاسم العام</label><select data-abx-newgeneric>' + drugOptions('') + '</select></div>' +
      '<div class="abx-f"><label>المصدر</label><input type="text" data-abx-newsrc placeholder="من فين الربط ده؟ (علبة الدواء / دستور الأدوية / قائمة المستشفى)"></div>' +
      '<button class="btn btn-primary" type="button" data-abx-linkbrand="1" style="width:100%">اربط</button></div>';

    h += '<div class="card" style="padding:12px 13px"><b>كل الروابط (' + all.length + ')</b>';
    if (!all.length) h += '<div class="rn-hint" style="margin-top:8px">مفيش ولا ربط محفوظ لسه.</div>';
    all.forEach(function (b) { h += brandCard(b); });
    h += '</div>';
    return h;
  }

  function drugsView() {
    var tiers = (drugDef && drugDef.tiers) || [];
    var hidden = (data.list && data.list.hidden) || [];
    var custom = (data.list && data.list.items) || [];
    var h = '<div class="card" style="padding:12px 13px"><b>قائمة المضادات والتصنيف</b>' +
      '<div class="rn-hint">التصنيف التشغيلي جاي من جدول التصنيف في ملف الترصد' + (drugDef && drugDef.source ? ' (المصدر: ' + esc(drugDef.source) + ')' : '') + '. تقدر تضيف دواء أو تشيله أو تغيّر مجموعته، والتغيير بيتحفظ على الجهاز.</div>' +
      '<div class="rn-hint" style="margin-top:6px">عمود AWaRe للمرجعية بس (Access / Watch / Reserve) من تصنيف منظمة الصحة العالمية، ومش بديل عن مجموعات المستشفى. اللي مش متأكدين منه بيفضل فاضي.</div>';
    tiers.forEach(function (t) {
      var drugs = (t.drugs || []).filter(function (d) { return hidden.indexOf(d) < 0; });
      h += '<div style="margin-top:10px"><div class="rn-hint"><b>' + esc(t.label) + ' — ' + esc(t.tier) + '</b> (' + drugs.length + ')</div>' +
        '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:6px">' +
        drugs.map(function (d) {
          return '<span style="display:inline-flex;align-items:center;gap:6px;background:#f4f8f7;border:1px solid #dfe9e7;border-radius:999px;padding:6px 10px;font-size:12px">' + esc(d) + awareBadge(d) +
            '<select data-abx-aware="' + esc(d) + '" style="border:1px solid #d8e2e6;border-radius:8px;background:#fff;font-size:11px;padding:2px 4px"><option value="">—</option>' +
            AWARE.map(function (a) { return '<option' + (awareOf(d) === a ? ' selected' : '') + '>' + a + '</option>'; }).join('') + '</select>' +
            '<button type="button" data-abx-del="' + esc(d) + '" style="border:0;background:transparent;color:#b4453c;font-weight:800">×</button></span>';
        }).join('') + '</div></div>';
    });
    if (custom.length) {
      h += '<div style="margin-top:10px"><div class="rn-hint"><b>مضافة يدويًا</b></div><div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:6px">' +
        custom.map(function (x) {
          return '<span style="display:inline-flex;align-items:center;gap:6px;background:#fdf6e8;border:1px solid #eadfc4;border-radius:999px;padding:6px 10px;font-size:12px">' + esc(x.name) + ' — ' + esc(x.tier || '') +
            '<button type="button" data-abx-delnew="' + esc(x.name) + '" style="border:0;background:transparent;color:#b4453c;font-weight:800">×</button></span>';
        }).join('') + '</div></div>';
    }
    if (hidden.length) {
      h += '<div style="margin-top:10px"><div class="rn-hint">مشالة من القائمة (' + hidden.length + ')</div>' +
        '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:6px">' + hidden.map(function (d) {
          return '<button class="btn small" type="button" data-abx-undel="' + esc(d) + '">' + esc(d) + ' ↺</button>';
        }).join('') + '</div></div>';
    }
    var allNames = [];
    tiers.forEach(function (t) { (t.drugs || []).forEach(function (d) { if (hidden.indexOf(d) < 0) allNames.push(d); }); });
    var unmapped = allNames.filter(function (d) { return !awareOf(d); });
    h += '<div style="margin-top:12px"><div class="rn-hint"><b>مضادات من غير تصنيف AWaRe (' + unmapped.length + ' من ' + allNames.length + ')</b></div>' +
      '<div class="small muted" style="margin-top:4px;line-height:1.6">' + (unmapped.length ? esc(unmapped.join(' · ')) : 'كل المضادات مصنفة.') + '</div></div>';
    h += '<div style="margin-top:12px;border-top:1px solid #e6ecee;padding-top:10px">' +
      '<div class="abx-f"><label>إضافة دواء للقائمة</label><input type="text" data-abx-newname placeholder="اسم المضاد"></div>' +
      '<div class="abx-f"><label>المجموعة</label><select data-abx-newtier>' +
      ['مفتوحة', 'مقيّدة', 'بموافقة'].map(function (t) { return '<option>' + t + '</option>'; }).join('') + '</select></div>' +
      '<button class="btn btn-primary" type="button" data-abx-adddrug="1" style="width:100%">ضيف للقائمة</button></div>';
    h += '</div>';
    return h;
  }

  /* بصمة السجل: بنقارنها وقت الحفظ عشان التعديل ما يقعش على صف تاني لو القايمة اتغيرت */
  function rowPrint(r) { return [r.drug || '', r.dept || '', r.month || '', String(r.qty == null ? '' : r.qty)].join('|'); }
  function dispSave(i, patch) {
    var sv = null;
    try { sv = IPCStore.getBlob ? IPCStore.getBlob('surveillance') : null; } catch (e) { sv = null; }
    if (!sv || !Array.isArray(sv.abx) || !sv.abx[i]) return 'الصف مش موجود';
    if (rowPrint(sv.abx[i]) !== state.dispEdit.print) return 'السجل اتغير من مكان تاني — اقفل وافتح تاني';
    Object.keys(patch).forEach(function (k) { sv.abx[i][k] = patch[k]; });   /* نفس المفاتيح، مفيش حقول جديدة */
    try { IPCStore.setBlob('surveillance', sv); } catch (e) { return 'الحفظ على الجهاز فشل'; }
    return '';
  }

  function dispView() {
    var sv = null;
    try { sv = IPCStore.getBlob ? IPCStore.getBlob('surveillance') : null; } catch (e) { sv = null; }
    var rows = (sv && Array.isArray(sv.abx)) ? sv.abx : [];
    var h = '<div class="card" style="padding:12px 13px"><b>صرف المضادات الشهري</b>' +
      '<div class="rn-hint">ده سجل الصرف اللي كان جوّه الترصد. البيانات زي ما هي، ومعروضة هنا بدل ما تكون في تابين.</div>' +
      '<div class="rn-hint" style="background:#fff9ec;color:#7a4d05;margin-top:8px"><b>السجل ده محفوظ على الجهاز ده بس.</b> مفيش مزامنة مع السيرفر، والتعديل هنا بيغيّر نسخة الجهاز بس.</div>';
    if (!rows.length) h += '<div class="rn-hint" style="margin-top:8px">مفيش صرف مسجل.</div>';
    var n = rows.length;
    rows.slice().reverse().forEach(function (r, di) {
      var i = n - 1 - di;                       /* فهرس الصف الحقيقي في المخزن */
      if (state.dispEdit && state.dispEdit.i === i) {
        h += '<div class="card" style="padding:10px;margin-top:8px;background:#f2f8f7;border:1px solid #bcd9d3">' +
          '<b style="font-size:13px">تعديل الصف</b>' +
          '<div class="abx-f" style="margin-top:8px"><label>الصنف</label><select data-abx-dk="drug">' + drugOptions(r.drug || '') + '</select></div>' +
          '<div class="abx-f"><label>القسم</label><select data-abx-dk="dept">' + DEPTS.map(function (d) { return '<option' + (r.dept === d ? ' selected' : '') + '>' + esc(d) + '</option>'; }).join('') + '</select></div>' +
          '<div class="abx-f"><label>الشهر</label><input type="month" data-abx-dk="month" value="' + esc(r.month || '') + '"></div>' +
          '<div class="abx-f"><label>الكمية</label><input type="number" inputmode="numeric" data-abx-dk="qty" value="' + esc(r.qty == null ? '' : r.qty) + '"></div>' +
          '<div class="abx-yn"><button class="btn" type="button" data-abx-dsave="' + i + '" style="background:#0f6b60;border-color:#0f6b60;color:#fff;font-weight:800">حفظ التعديل</button>' +
          '<button class="btn" type="button" data-abx-dcancel="1">إلغاء</button></div>' +
          '<div class="rn-hint" style="margin-top:6px">نفس الصف ونفس المفاتيح — مفيش صف جديد ومفيش حذف.</div></div>';
        return;
      }
      h += '<div class="card" style="padding:10px;margin-top:8px;background:#fbfcfc"><div style="display:flex;justify-content:space-between;gap:8px;align-items:flex-start">' +
        '<div><b style="font-size:13px">' + esc(r.drug || '—') + '</b>' +
        '<div class="small muted">' + esc(r.dept || '—') + ' · ' + esc(r.month || '') + ' · الكمية: ' + esc(r.qty == null ? '' : r.qty) + '</div></div>' +
        '<button class="btn small" type="button" data-abx-dedit="' + i + '">تعديل</button></div></div>';
    });
    h += '</div>';
    return h;
  }

  var DEPTS = ['العناية المركزة', 'الحضانة', 'العمليات', 'الداخلي', 'كشك النساء', 'الرعاية الوسطية', 'الكلى', 'الاستقبال', 'العيادات', 'التعقيم', 'عناية الأطفال', 'بنك الدم', 'المعمل'];

  /* ---------- الحسابات ---------- */
  function rowsOf(rec) { return (rec && rec.rows) || []; }
  function pct(n, d) { return d ? Math.round((n / d) * 100) : null; }
  function stats(recs) {
    var total = 0, prescribed = 0, docYes = 0, protocolYes = 0, protocolDen = 0, restr = 0, priorYes = 0, adherent = 0, adherentDen = 0;
    recs.forEach(function (r) {
      total += Number(r.total || 0);
      prescribed += Number(r.prescribed || 0);
      rowsOf(r).forEach(function (x) {
        if (x.onAbx === 'yes' || x.onAbx === true) { } // العدد الكلي بيجي من الهيدر
        if (x.doc === 'yes') docYes++;
        if (r.variant === 'or') {
          if (x.pre1 || x.pre2) { protocolDen++; if (x.protocol === 'yes') protocolYes++; }
        } else {
          if (x.restricted === 'yes') { restr++; if (x.priorOk === 'yes') priorYes++; }
          if (x.onAbx === 'yes') { adherentDen++; if (x.adherent === 'yes') adherent++; }
        }
      });
    });
    var rows = 0, postNeed = 0, postDaysSum = 0, postDaysN = 0;
    recs.forEach(function (r) { rows += rowsOf(r).length; });
    recs.forEach(function (r) {
      if (r.variant !== 'or') return;
      rowsOf(r).forEach(function (x) {
        if (x.needsPost === 'yes') postNeed++;
        var d = Number(x.postDays);
        if (x.postDays !== '' && !isNaN(d) && d > 0) { postDaysSum += d; postDaysN++; }
      });
    });
    return {
      postNeed: postNeed, postDaysAvg: postDaysN ? Math.round((postDaysSum / postDaysN) * 10) / 10 : null,
      total: total, prescribed: prescribed, rows: rows,
      onAbxPct: pct(prescribed, total),
      docPct: pct(docYes, rows),
      protocolPct: pct(protocolYes, protocolDen),
      restrictedPct: pct(priorYes, restr),
      adherentPct: pct(adherent, adherentDen),
      restrCount: restr, protocolDen: protocolDen, adherentDen: adherentDen
    };
  }
  function pctTxt(v) { return v == null ? '—' : v + '%'; }

  /* ---------- الواجهة ---------- */
  function css() {
    if (document.getElementById('abxCss')) return;
    var st = document.createElement('style');
    st.id = 'abxCss';
    st.textContent = '.abx-f{display:flex;flex-direction:column;gap:6px;margin-bottom:10px}' +
      '.abx-f label{font-size:12px;color:#5a6a73}' +
      '.abx-f input,.abx-f select{min-height:46px;font-size:15px;padding:9px 11px;border-radius:11px;border:1px solid #d8dfe3;background:#fff;width:100%;box-sizing:border-box}' +
      '.abx-yn{display:flex;gap:8px}.abx-yn button{flex:1;min-height:46px;border-radius:11px;border:1px solid #d8dfe3;background:#fff;font-size:14px}' +
      '.abx-yn button.on{background:#0f6b60;color:#fff;border-color:#0f6b60}' +
      '.abx-pct{display:grid;grid-template-columns:1fr 1fr;gap:8px}' +
      '.abx-pct div{background:#f4f8f7;border:1px solid #dfe9e7;border-radius:12px;padding:10px}' +
      '.abx-pct b{display:block;font-size:19px;color:#0f6b60}' +
      '.abx-pct small{font-size:11px;color:#5a6a73;line-height:1.35;display:block;margin-top:2px}';
    document.head.appendChild(st);
  }

  function headerCard() {
    var v = state.variant;
    var h = '<div class="card" style="padding:12px 13px"><b>تقييم استهلاك المضادات الحيوية</b>' +
      '<div class="rn-hint">البيانات بتتسجل على الجهاز وبتتزامن مع سيرفر المستشفى بحساب مفعّل، ومفيش أي ملف عام.</div>' +
      '<div class="rn-hint" style="margin-top:6px">تصنيف المضادات في الشاشة دي: <b>WHO AWaRe 2025</b> (٥ سبتمبر ٢٠٢٥) — <a href="https://www.who.int/publications/i/item/B09489" target="_blank" rel="noopener">المصدر</a> · نفس التصنيف في «الأمراض والمضادات».</div>' +
      '<div class="abx-yn" style="margin-top:10px">' +
      Object.keys(VARIANTS).map(function (k) {
        return '<button type="button" data-abx-var="' + k + '" class="' + (v === k ? 'on' : '') + '">' + VARIANTS[k].t + '</button>';
      }).join('') + '</div>' +
      '<div class="abx-yn" style="margin-top:8px">' +
      [['list', 'التقييمات'], ['disp', 'صرف المضادات'], ['drugs', 'قائمة المضادات'], ['brands', 'الأسماء التجارية']].map(function (x) {
        return '<button type="button" data-abx-view="' + x[0] + '" class="' + (state.view === x[0] ? 'on' : '') + '">' + x[1] + '</button>';
      }).join('') + '</div></div>';
    return h;
  }

  function formCard(rec) {
    var v = rec.variant, F = FIELDS[v];
    var h = '<div class="card" style="padding:12px 13px"><b>' + (state.editId ? 'تعديل تقييم' : 'تقييم جديد') + ' · ' + VARIANTS[v].t + '</b>';
    h += '<div class="abx-f" style="margin-top:10px"><label>القسم</label><select data-abx-h="dept">' +
      DEPTS.map(function (d) { return '<option' + (rec.dept === d ? ' selected' : '') + '>' + esc(d) + '</option>'; }).join('') + '</select></div>';
    h += '<div class="abx-f"><label>التاريخ</label><input type="date" data-abx-h="date" value="' + esc(rec.date || todayISO()) + '"></div>';
    h += '<div class="abx-f"><label>' + VARIANTS[v].totalLabel + '</label><input type="number" inputmode="numeric" data-abx-h="total" value="' + esc(rec.total || '') + '"></div>';
    h += '<div class="abx-f"><label>عدد المرضى الموصوف لهم مضادات حيوية</label><input type="number" inputmode="numeric" data-abx-h="prescribed" value="' + esc(rec.prescribed || '') + '"></div>';
    h += '<div class="abx-f"><label>القائم بالتقييم</label><input type="text" data-abx-h="evaluator" value="' + esc(rec.evaluator || '') + '"></div>';

    h += '<div class="rn-hint" style="margin:6px 0 8px">صفوف المرضى (' + rowsOf(rec).length + ')</div>';
    rowsOf(rec).forEach(function (row, i) {
      h += '<div class="card" style="padding:10px;margin-bottom:8px;background:#fbfcfc">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">' +
        '<b style="font-size:13px">صف ' + (i + 1) + (row.patient ? ' · ' + esc(row.patient) : '') + '</b>' +
        '<button class="btn small" type="button" data-abx-delrow="' + i + '">حذف</button></div>';
      F.forEach(function (f) {
        h += '<div class="abx-f"><label>' + esc(f.t) + '</label>';
        if (f.type === 'yn') {
          h += '<div class="abx-yn">' +
            '<button type="button" data-abx-yn="' + i + '|' + f.k + '|yes" class="' + (row[f.k] === 'yes' ? 'on' : '') + '">نعم</button>' +
            '<button type="button" data-abx-yn="' + i + '|' + f.k + '|no" class="' + (row[f.k] === 'no' ? 'on' : '') + '">لا</button></div>';
        } else if (f.type === 'time') {
          h += '<input type="time" data-abx-row="' + i + '|' + f.k + '" value="' + esc(row[f.k] || '') + '">';
        } else if (f.type === 'num') {
          h += '<input type="number" inputmode="numeric" data-abx-row="' + i + '|' + f.k + '" value="' + esc(row[f.k] || '') + '">';
        } else if (/^(ab[1-4]|pre[12]|post[12])$/.test(f.k)) {
          h += '<select data-abx-row="' + i + '|' + f.k + '">' + drugOptions(row[f.k] || '') + '</select>';
        } else {
          h += '<input type="text" data-abx-row="' + i + '|' + f.k + '" value="' + esc(row[f.k] || '') + '">';
        }
        h += '</div>';
      });
      h += '</div>';
    });
    h += '<div class="abx-yn" style="margin-top:6px">' +
      '<button class="btn" type="button" data-abx-addrow="1">+ ضيف صف</button>' +
      '<button class="btn btn-primary" type="button" data-abx-save="1">حفظ التقييم</button></div>';
    if (state.err) h += '<div class="pl-warn" style="margin-top:8px">' + esc(state.err) + '</div>';
    h += '<div style="margin-top:8px"><button class="btn" type="button" data-abx-back="1" style="width:100%">رجوع للقائمة</button></div>';
    h += '</div>';
    return h;
  }

  function summaryBlocks(byVar) {
    var h = '';
    ['wards', 'or'].forEach(function (k) {
      var list = byVar[k] || [];
      if (!list.length) return;
      var st = stats(list);
      h += '<div style="margin-top:12px"><div class="rn-hint" style="margin-bottom:6px"><b>' + VARIANTS[k].t + '</b> · ' + list.length + ' تقييم</div><div class="abx-pct">';
      h += '<div><b>' + pctTxt(st.onAbxPct) + '</b><small>الموصوف لهم مضادات (' + st.prescribed + ' من ' + st.total + ')</small></div>';
      if (k === 'wards') {
        h += '<div><b>' + pctTxt(st.docPct) + '</b><small>توثيق الداعي الطبي (' + st.rows + ' صف)</small></div>';
        h += '<div><b>' + pctTxt(st.adherentPct) + '</b><small>الالتزام بالتوجيه الدوائي' + (st.adherentDen ? ' (' + st.adherentDen + ')' : '') + '</small></div>';
        h += '<div><b>' + pctTxt(st.restrictedPct) + '</b><small>موافقة مسبقة لمضادات التقييد' + (st.restrCount ? ' (' + st.restrCount + ')' : '') + '</small></div>';
      } else {
        h += '<div><b>' + pctTxt(st.protocolPct) + '</b><small>مطابقة البروتوكول قبل العملية' + (st.protocolDen ? ' (' + st.protocolDen + ')' : '') + '</small></div>';
        h += '<div><b>' + st.postNeed + '</b><small>عمليات وصفت لها مضادات بعد العملية</small></div>';
        h += '<div><b>' + (st.postDaysAvg == null ? '—' : st.postDaysAvg + ' يوم') + '</b><small>متوسط أيام المضاد بعد العملية</small></div>';
      }
      h += '</div></div>';
    });
    return h || '<div class="rn-hint" style="margin-top:8px">مفيش بيانات في الفلتر ده.</div>';
  }

  function listCard() {
    var recs = data.items.slice().sort(function (a, b) { return String(b.date || '').localeCompare(String(a.date || '')); });
    if (state.month) recs = recs.filter(function (r) { return String(r.date || '').slice(0, 7) === state.month; });
    if (state.dept) recs = recs.filter(function (r) { return r.dept === state.dept; });
    var byVar = { wards: [], or: [] };
    recs.forEach(function (r) { (byVar[r.variant] || (byVar[r.variant] = [])).push(r); });
    var months = {};
    data.items.forEach(function (r) { var m = String(r.date || '').slice(0, 7); if (m) months[m] = 1; });
    var h = '<div class="card" style="padding:12px 13px"><b>الملخص</b>' +
      '<div class="abx-f" style="margin-top:10px"><label>الشهر</label><select data-abx-month="1"><option value="">كل الشهور</option>' +
      Object.keys(months).sort().reverse().map(function (m) { return '<option value="' + m + '"' + (state.month === m ? ' selected' : '') + '>' + m + '</option>'; }).join('') +
      '</select></div>' +
      '<div class="abx-f"><label>القسم</label><select data-abx-dept="1"><option value="">كل الأقسام</option>' +
      DEPTS.map(function (d) { return '<option' + (state.dept === d ? ' selected' : '') + '>' + esc(d) + '</option>'; }).join('') + '</select></div>' +
      summaryBlocks(byVar) +
      '</div>';

    h += '<div class="card" style="padding:12px 13px"><div style="display:flex;justify-content:space-between;align-items:center">' +
      '<b>التقييمات (' + recs.length + ')</b>' +
      '<button class="btn btn-primary" type="button" data-abx-new="1">تقييم جديد</button></div>';
    if (!recs.length) h += '<div class="rn-hint" style="margin-top:8px">لسه مفيش تقييمات.</div>';
    recs.forEach(function (r) {
      var s2 = stats([r]);
      h += '<div class="card" style="padding:10px;margin-top:8px;background:#fbfcfc">' +
        '<div style="display:flex;justify-content:space-between;gap:8px">' +
        '<div><b style="font-size:13px">' + esc(r.dept || '—') + ' · ' + esc(r.date || '') + '</b>' +
        '<div class="small muted">' + esc(VARIANTS[r.variant] ? VARIANTS[r.variant].t : '') + ' · ' + rowsOf(r).length + ' صف · ' + s2.prescribed + '/' + s2.total + '</div></div>' +
        '<div style="display:flex;gap:6px"><button class="btn small" type="button" data-abx-edit="' + esc(r.id) + '">تعديل</button>' +
        '<button class="btn small" type="button" data-abx-rm="' + esc(r.id) + '">حذف</button></div></div>' +
        '<div class="small" style="margin-top:6px">مضادات ' + pctTxt(s2.onAbxPct) + ' · توثيق ' + pctTxt(s2.docPct) + '</div>' +
        '</div>';
    });
    h += '</div>';
    return h;
  }

  function render() {
    var root = $('abxRoot');
    if (!root) return;
    css();
    var body;
    if (state.view === 'form') body = formCard(curRec());
    else if (state.view === 'drugs') body = drugsView();
    else if (state.view === 'brands') body = brandsView();
    else if (state.view === 'disp') body = dispView();
    else body = listCard();
    root.innerHTML = headerCard() + body;
  }

  var draft = null;
  function blankRec() {
    return { id: null, variant: state.variant, dept: DEPTS[0], date: todayISO(), total: '', prescribed: '', evaluator: '', rows: [{}] };
  }
  function curRec() {
    if (!draft) draft = blankRec();
    return draft;
  }

  function open() {
    load();
    bind();
    state.view = 'list'; state.err = '';
    render();
    loadDrugs().then(function () { if (state.view === 'drugs' || state.view === 'form') render(); });
    loadCat().then(function () { if (state.view === 'brands') render(); });
  }

  function bind() {
    var root = $('abxRoot');
    if (!root || root._bound) return;
    root._bound = true;
    root.addEventListener('click', function (e) {
      var t = e.target.closest('[data-abx-var],[data-abx-view],[data-abx-new],[data-abx-back],[data-abx-addrow],[data-abx-save],[data-abx-edit],[data-abx-rm],[data-abx-delrow],[data-abx-yn],[data-abx-del],[data-abx-undel],[data-abx-delnew],[data-abx-adddrug],[data-abx-linkbrand],[data-abx-unlink],[data-abx-dedit],[data-abx-dsave],[data-abx-dcancel]');
      if (!t) return;
      if (t.hasAttribute('data-abx-view')) {
        state.view = t.getAttribute('data-abx-view'); state.err = '';
        if (state.view === 'drugs') loadDrugs().then(function () { render(); });
        render(); return;
      }
      if (t.hasAttribute('data-abx-del')) {
        data.list = data.list || { items: [], hidden: [] };
        data.list.hidden = data.list.hidden || [];
        if (data.list.hidden.indexOf(t.getAttribute('data-abx-del')) < 0) data.list.hidden.push(t.getAttribute('data-abx-del'));
        save(); render(); return;
      }
      if (t.hasAttribute('data-abx-undel')) {
        var u = t.getAttribute('data-abx-undel');
        data.list = data.list || { items: [], hidden: [] };
        data.list.hidden = (data.list.hidden || []).filter(function (x) { return x !== u; });
        save(); render(); return;
      }
      if (t.hasAttribute('data-abx-delnew')) {
        var dn = t.getAttribute('data-abx-delnew');
        data.list = data.list || { items: [], hidden: [] };
        data.list.items = (data.list.items || []).filter(function (x) { return x.name !== dn; });
        save(); render(); return;
      }
      if (t.hasAttribute('data-abx-linkbrand')) {
        var bn = String((document.querySelector('[data-abx-newbrand]') || {}).value || '').trim();
        var gg = String((document.querySelector('[data-abx-newgeneric]') || {}).value || '').trim();
        var sc = String((document.querySelector('[data-abx-newsrc]') || {}).value || '').trim();
        if (!bn || !gg) { toast('اكتب الاسم التجاري واختار الاسم العام'); return; }
        data.brands = data.brands || [];
        data.brands = data.brands.filter(function (x) { return x.brand !== bn; });
        data.brands.push({ brand: bn, generic: gg, src: sc || 'غير مذكور', at: new Date().toISOString().slice(0, 10) });
        save(); render(); toast('اتربط'); return;
      }
      if (t.hasAttribute('data-abx-unlink')) {
        var ub = t.getAttribute('data-abx-unlink');
        data.brands = (data.brands || []).filter(function (x) { return x.brand !== ub; });
        save(); render(); return;
      }
      if (t.hasAttribute('data-abx-adddrug')) {
        var nm = (document.querySelector('[data-abx-newname]') || {}).value || '';
        var tr = (document.querySelector('[data-abx-newtier]') || {}).value || 'مضافة';
        nm = String(nm).trim();
        if (!nm) { toast('اكتب اسم المضاد'); return; }
        data.list = data.list || { items: [], hidden: [] };
        data.list.items = data.list.items || [];
        data.list.hidden = (data.list.hidden || []).filter(function (x) { return x !== nm; });
        if (!data.list.items.some(function (x) { return x.name === nm; })) data.list.items.push({ name: nm, tier: tr, group: 'مضافة' });
        save(); render(); toast('اتضاف'); return;
      }
      if (t.hasAttribute('data-abx-var')) { state.variant = t.getAttribute('data-abx-var'); draft = null; state.view = 'list'; render(); return; }
      if (t.hasAttribute('data-abx-new')) { draft = blankRec(); state.editId = null; state.view = 'form'; state.err = ''; render(); return; }
      if (t.hasAttribute('data-abx-back')) { state.view = 'list'; render(); return; }
      if (t.hasAttribute('data-abx-addrow')) { curRec().rows.push({}); render(); return; }
      if (t.hasAttribute('data-abx-delrow')) { curRec().rows.splice(Number(t.getAttribute('data-abx-delrow')), 1); render(); return; }
      if (t.hasAttribute('data-abx-dedit')) {
        var di = Number(t.getAttribute('data-abx-dedit'));
        var sv0 = null; try { sv0 = IPCStore.getBlob('surveillance'); } catch (e) { sv0 = null; }
        var r0 = sv0 && sv0.abx ? sv0.abx[di] : null;
        if (!r0) { if (window.toast) window.toast('الصف مش موجود'); return; }
        state.dispEdit = { i: di, print: rowPrint(r0) }; render(); window.scrollTo(0, 0); return;
      }
      if (t.hasAttribute('data-abx-dcancel')) { state.dispEdit = null; render(); return; }
      if (t.hasAttribute('data-abx-dsave')) {
        var si = Number(t.getAttribute('data-abx-dsave'));
        var pick = function (k) { var el = document.querySelector('[data-abx-dk="' + k + '"]'); return el ? el.value : ''; };
        var err = dispSave(si, { drug: pick('drug'), dept: pick('dept'), month: pick('month'), qty: pick('qty') });
        if (err) { if (window.toast) window.toast(err); return; }
        state.dispEdit = null; render();
        if (window.toast) window.toast('التعديل اتحفظ على الجهاز');
        return;
      }
      if (t.hasAttribute('data-abx-yn')) {
        var p = t.getAttribute('data-abx-yn').split('|');
        var row = curRec().rows[Number(p[0])];
        row[p[1]] = (row[p[1]] === p[2]) ? '' : p[2];
        render(); return;
      }
      if (t.hasAttribute('data-abx-edit')) {
        var id = t.getAttribute('data-abx-edit');
        var rec = data.items.filter(function (x) { return x.id === id; })[0];
        if (!rec) return;
        draft = JSON.parse(JSON.stringify(rec)); state.editId = id; state.variant = rec.variant; state.view = 'form'; state.err = ''; render(); return;
      }
      if (t.hasAttribute('data-abx-rm')) {
        var id2 = t.getAttribute('data-abx-rm');
        data.items = data.items.filter(function (x) { return x.id !== id2; });
        save(); syncCloud(); render(); toast('اتمسح'); return;
      }
      if (t.hasAttribute('data-abx-save')) { saveRec(); return; }
    });
    root.addEventListener('input', function (e) {
      var el = e.target;
      if (el.hasAttribute && el.hasAttribute('data-abx-h')) { curRec()[el.getAttribute('data-abx-h')] = el.value; return; }
      if (el.hasAttribute && el.hasAttribute('data-abx-row')) {
        var p = el.getAttribute('data-abx-row').split('|');
        curRec().rows[Number(p[0])][p[1]] = el.value; return;
      }
    });
    root.addEventListener('input', function (e) {
      var el = e.target;
      if (el.hasAttribute && el.hasAttribute('data-abx-catq')) { state.catQ = el.value; render(); var i3 = document.querySelector('[data-abx-catq]'); if (i3) { i3.focus(); try { i3.setSelectionRange(i3.value.length, i3.value.length); } catch (x) {} } return; }
      if (el.hasAttribute && el.hasAttribute('data-abx-brandq')) { state.brandQ = el.value; render(); var i2 = document.querySelector('[data-abx-brandq]'); if (i2) { i2.focus(); try { i2.setSelectionRange(i2.value.length, i2.value.length); } catch (x) {} } return; }
    });
    root.addEventListener('change', function (e) {
      var el = e.target;
      if (el.hasAttribute && el.hasAttribute('data-abx-aware')) {
        data.list = data.list || { items: [], hidden: [], aware: {} };
        data.list.aware = data.list.aware || {};
        var nm = el.getAttribute('data-abx-aware');
        if (el.value) data.list.aware[nm] = el.value; else delete data.list.aware[nm];
        save(); render(); return;
      }
      if (el.hasAttribute && el.hasAttribute('data-abx-month')) { state.month = el.value; render(); return; }
      if (el.hasAttribute && el.hasAttribute('data-abx-dept')) { state.dept = el.value; render(); return; }
    });
  }

  function saveRec() {
    var r = curRec();
    if (!r.date) { state.err = 'التاريخ مطلوب.'; render(); return; }
    if (!String(r.total || '').length) { state.err = 'العدد الإجمالي مطلوب.'; render(); return; }
    if (!r.evaluator) { state.err = 'اسم القائم بالتقييم مطلوب.'; render(); return; }
    r.rows = (r.rows || []).filter(function (x) {
      return Object.keys(x).some(function (k) { return String(x[k] || '').length; });
    });
    r.variant = state.variant;
    r.updatedAt = new Date().toISOString();
    if (state.editId) {
      for (var i = 0; i < data.items.length; i++) if (data.items[i].id === state.editId) data.items[i] = r;
    } else {
      r.id = uid(); data.items.push(r);
    }
    save(); syncCloud();
    state.view = 'list'; state.editId = null; draft = null; state.err = '';
    render(); toast('اتحفظ');
  }

  /* ---------- المزامنة (نفس قواعد نصوص السياسات) ---------- */
  function syncCloud() {
    try {
      if (!window.IPCCloud || !IPCCloud.saveAbx) return;
      if (!IPCCloud.canReadTexts || !IPCCloud.canReadTexts()) return;
      IPCCloud.saveAbx(data.items).catch(function (e) {
        var m = String((e && (e.code || e.message)) || '');
        toast(/permission|insufficient/i.test(m)
          ? 'اتحفظ على الجهاز. المزامنة مع السيرفر هتشتغل بعد ما تتحدث قواعد Firestore.'
          : 'اتحفظ على الجهاز. المزامنة فشلت: ' + m);
      });
    } catch (e) {}
  }

  return { open: open, stats: stats, rowsOf: rowsOf };
})();
