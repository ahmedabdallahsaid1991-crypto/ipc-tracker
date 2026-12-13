/* IPC tracker — ملفات التدريب: مرآة الخطة، الخطة التدريبية، الملف التجميعي، والبيان الشهري/النصف سنوي.
   الأعمدة والعبارات من نماذجه حرفيًا. الأرقام بتتحسب من المسجل، مش بتتكتب مرتين. */
window.IPCTrainingFiles = (function () {
  'use strict';

  var CATS = ['أطباء', 'تمريض', 'فنيين', 'عمال'];
  var MONTHS = ['يناير', 'فبراير', 'مارس', 'ابريل', 'مايو', 'يونيو', 'يوليو', 'اغسطس', 'سبتمبر', 'اكتوبر', 'نوفمبر', 'ديسمبر'];
  var FILES_SPEC = [
    { t: 'ملف الخطة التدريبيه', n: 'هذا الملف موجود بالفعل في المستشفي ولكن المطلوب تعديله طبقا للنموذج المرفق' },
    { t: 'ملف المحاضرات التدريبيه ( التدريبات التي تمت في صورة محاضرات )', n: 'مقسم لفئات ( اطباء – تمريض – فنيين – عمال ) بحيث يتم تسجيل كل فئه منفصله عن الاخري مع عمل خانه (مسلسل ) لسهوله استخراج البيانات من الملف' },
    { t: 'ملف التدريب علي رأس العمل ( التدريب اثناء المرور)', n: 'مقسم لفئات ( اطباء – تمريض – فنيين – عمال ) مع خانه (مسلسل )' },
    { t: 'ملف تدريب الجدد', n: 'مقسم لفئات ( اطباء – تمريض – فنيين – عمال ) مع خانه (مسلسل )' },
    { t: 'ملف الاختبارات', n: 'يرفق بهذا الملف الاختبارات التي تجري شهريا للفئات التي تم تدريبها خلال الشهر طبقا للخطه التدريبيه' },
    { t: 'ملف التدريب التجميعي', n: 'متابعه التدريبات التي حصل عليها العاملين منعا للتكرار وضمانا لوصول التدريب فعليا لجميع العاملين بالمستشفي للحصول علي نسب تدريبيه حقيقيه غير متأثرة بتكرار التدريب لبعض العاملين' }
  ];

  var data = null;
  var state = { view: 'mirror', month: null, period: 'month', year: null };

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function n(v) { var x = Number(v); return isFinite(x) ? x : 0; }

  function load() {
    var d = null;
    try { d = IPCStore.getBlob ? IPCStore.getBlob('training_files') : null; } catch (e) { d = null; }
    data = d && typeof d === 'object' ? d : {};
    if (!data.mirror) data.mirror = {};
    if (!Array.isArray(data.plan)) data.plan = [];
    if (!Array.isArray(data.log)) data.log = [];
    if (!data.stmt) data.stmt = {};
    if (!state.year) state.year = String(new Date().getFullYear());
    if (!state.month) state.month = state.year + '-' + ('0' + (new Date().getMonth() + 1)).slice(-2);
  }
  function save() { try { if (IPCStore.setBlob) IPCStore.setBlob('training_files', data); } catch (e) {} }

  function monthKey(y, i) { return y + '-' + ('0' + (i + 1)).slice(-2); }
  function monthLabel(key) {
    var p = String(key).split('-');
    var i = Number(p[1]) - 1;
    return (MONTHS[i] || p[1]) + ' ' + p[0];
  }
  function periodKey() {
    if (state.period === 'month') return state.month;
    var m = Number(String(state.month).split('-')[1]);
    return state.year + '-' + (m <= 6 ? 'H1' : 'H2');
  }
  function periodLabel() {
    if (state.period === 'month') return 'شهر ' + monthLabel(state.month);
    return 'نصف سنوي ' + (String(periodKey()).split('-')[1] === 'H1' ? 'يناير – يونيو' : 'يوليو – ديسمبر') + ' ' + state.year;
  }

  function mirrorRow(key) {
    return data.mirror[key] || { cats: {}, notes: '' };
  }
  function mirrorTotal(key) {
    var r = mirrorRow(key), t = 0, any = false;
    CATS.forEach(function (c) { if (r.cats && r.cats[c] != null && r.cats[c] !== '') { t += n(r.cats[c]); any = true; } });
    return any ? t : null;
  }
  function planTargets(key) {
    var out = {}, any = false;
    CATS.forEach(function (c) { out[c] = 0; });
    data.plan.forEach(function (r) {
      if (r.month !== key) return;
      if (out[r.cat] == null) return;
      out[r.cat] += n(r.count); any = true;
    });
    return any ? out : null;
  }
  function stmt() {
    var k = periodKey();
    if (!data.stmt[k]) data.stmt[k] = { gov: '', dir: 'مديرية الشئون الصحية', hospital: 'مستشفى الحمام المركزي', rows: [] };
    return data.stmt[k];
  }
  function doneTotals() {
    var out = {}, any = false;
    CATS.forEach(function (c) { out[c] = 0; });
    (stmt().rows || []).forEach(function (r) {
      CATS.forEach(function (c) { var v = n(r[c]); if (v) any = true; out[c] += v; });
    });
    return { cats: out, any: any };
  }

  /* ===== مرآة الخطة ===== */
  function mirrorView() {
    var html = '<div class="hint">مرآة الخطة: العدد الكلي للفئات المستهدفه بالتدريب والتغيرات التي تطرأ عليه شهريا. لو انضم افراد جدد، يتكتبوا في خانة الملاحظات ويضاف عددهم للعدد الكلي في نفس الشهر.</div>';
    html += '<div class="card tf-block"><div class="tf-bh">اجمالي العاملين بالمستشفي ( مرآة الخطه) — ' + esc(state.year) + '</div>';
    html += '<div class="tf-tbl tf-mir"><div class="tf-th"><span>الشهر</span>' + CATS.map(function (c) { return '<span>' + esc(c) + '</span>'; }).join('') + '<span>ملاحظات</span></div>';
    var tot = {};
    CATS.forEach(function (c) { tot[c] = 0; });
    MONTHS.forEach(function (m, i) {
      var key = monthKey(state.year, i), r = mirrorRow(key);
      html += '<div class="tf-tr"><span>' + esc(m) + '</span>' + CATS.map(function (c) {
        var v = (r.cats && r.cats[c] != null) ? r.cats[c] : '';
        tot[c] += n(v);
        return '<span><input class="tf-in" inputmode="numeric" data-tf-mir="' + key + '|' + c + '" value="' + esc(v) + '" placeholder="0"></span>';
      }).join('') + '<span><input class="tf-in tf-notes" data-tf-mirnote="' + key + '" value="' + esc(r.notes || '') + '" placeholder="—"></span></div>';
    });
    html += '<div class="tf-tr tf-total"><span>الإجمالي</span>' + CATS.map(function (c) { return '<span>' + tot[c] + '</span>'; }).join('') + '<span></span></div>';
    html += '</div></div>';
    return html;
  }

  /* ===== الخطة التدريبية ===== */
  function planView() {
    var html = '<div class="hint">الخطة التدريبيه: الأعداد المستهدفه بالتدريب شهريا من جميع الفئات، بتقسيم العدد الكلي لكل فئه على المدة الزمنيه للخطه (سنوية أو نصف سنوية أو ربع سنويه حسب قوة المستشفي).</div>';
    html += '<div class="card tf-block"><div class="tf-bh">الخطه التدريبيه — ' + esc(state.year) + '</div>';
    html += '<div class="tf-plan">';
    data.plan.forEach(function (r, i) {
      html += '<div class="tf-prow"><div class="tf-phead"><b>' + esc(monthLabel(r.month)) + ' · ' + esc(r.cat) + '</b><button class="tf-x" type="button" data-tf-pdel="' + i + '">✕</button></div>' +
        '<div class="tf-pf"><div class="fld"><label>العدد المستهدف</label><input class="tf-in" inputmode="numeric" data-tf-pf="' + i + '|count" value="' + esc(r.count == null ? '' : r.count) + '"></div>' +
        '<div class="fld"><label>موضوع التدريب</label><input data-tf-pf="' + i + '|topic" value="' + esc(r.topic || '') + '"></div></div>' +
        '<div class="tf-pf"><div class="fld"><label>مكان التدريب</label><input data-tf-pf="' + i + '|place" value="' + esc(r.place || '') + '"></div>' +
        '<div class="fld"><label>القائم بالتدريب</label><input data-tf-pf="' + i + '|trainer" value="' + esc(r.trainer || '') + '"></div></div></div>';
    });
    html += '</div>';
    html += '<div class="tf-addrow"><select id="tf-newcat">' + CATS.map(function (c) { return '<option>' + esc(c) + '</option>'; }).join('') + '</select>' +
      '<select id="tf-newmonth">' + MONTHS.map(function (m, i) { return '<option value="' + monthKey(state.year, i) + '">' + esc(m) + '</option>'; }).join('') + '</select>' +
      '<button class="btn" type="button" data-tf-padd="1">ضيف بند للخطة</button></div>';
    html += '</div>';
    return html;
  }

  /* ===== الملف التجميعي ===== */
  function logView() {
    var html = '<div class="hint">يتم حصر جميع العاملين المستهدفين بالتدريب مع تقسيمهم لفئات ( اطباء – تمريض- فنيين - عمال). ويتم ملئ الخانات امام كل اسم بتاريخ التدريب طبقا لما هو مسجل بملفات ( المحاضرات التدريبيه- التدريب علي رأس العمل – تدريبات الجدد ). ويتم تسجيل تدريبات مكافحة العدوى خارج المنشأه في الخانه الخاصه بذلك.</div>';
    html += '<div class="card tf-block"><div class="tf-bh">ملف التدريب التجميعي (' + data.log.length + ' فرد)</div>';
    if (!data.log.length) html += '<div class="hint">مفيش أفراد لسه. ضيف أول واحد من تحت.</div>';
    data.log.forEach(function (r, i) {
      html += '<div class="tf-log"><div class="tf-lhead"><b>' + (i + 1) + '. ' + esc(r.name || 'بدون اسم') + '</b><button class="tf-x" type="button" data-tf-ldel="' + i + '">✕</button></div>' +
        '<div class="tf-pf"><div class="fld"><label>الاسم</label><input data-tf-lf="' + i + '|name" value="' + esc(r.name || '') + '"></div>' +
        '<div class="fld"><label>الفئة</label><select data-tf-lf="' + i + '|cat">' + CATS.map(function (c) { return '<option' + (r.cat === c ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('') + '</select></div></div>' +
        '<div class="fld"><label>التدريبات السابقه</label><input data-tf-lf="' + i + '|prev" value="' + esc(r.prev || '') + '" placeholder="تاريخ التدريب"></div>' +
        '<div class="fld"><label>تدريبات العام الحالي</label><input data-tf-lf="' + i + '|current" value="' + esc(r.current || '') + '" placeholder="تاريخ التدريب"></div>' +
        '<div class="fld"><label>التدريبات علي رأس العمل</label><input data-tf-lf="' + i + '|ojt" value="' + esc(r.ojt || '') + '" placeholder="تاريخ التدريب"></div>' +
        '<div class="fld"><label>تدريبات خارج المنشأة</label><input data-tf-lf="' + i + '|external" value="' + esc(r.external || '') + '" placeholder="تاريخ التدريب"></div></div>';
    });
    html += '<button class="btn" type="button" data-tf-ladd="1" style="width:100%;margin-top:8px">ضيف فرد</button></div>';
    return html;
  }

  /* ===== البيان (شهري / نصف سنوي) ===== */
  function stmtView() {
    var s = stmt(), dt = doneTotals(), key = periodKey();
    var mir = state.period === 'month' ? mirrorTotal(state.month) : null;
    var mirCats = state.period === 'month' ? mirrorRow(state.month).cats : {};
    var tgt = state.period === 'month' ? planTargets(state.month) : null;
    var html = '<div class="card tf-block"><div class="tf-bh">' + (state.period === 'month' ? 'نموذج رقم "2" — البيان الشهري' : 'نموذج رقم "3" — البيان نصف السنوي') + '</div>';
    html += '<div class="tf-pf"><div class="fld"><label>محافظة</label><input id="tf-gov" value="' + esc(s.gov || '') + '"></div>' +
      '<div class="fld"><label>مديرية الشئون الصحية</label><input id="tf-dir" value="' + esc(s.dir || '') + '"></div></div>' +
      '<div class="fld"><label>المستشفى</label><input id="tf-hosp" value="' + esc(s.hospital || '') + '"></div>' +
      '<div class="hint">' + esc(periodLabel()) + ' — أنشطة التدريب المنفذة بواسطة فريق مكافحه العدوى</div>';
    html += '<div class="tf-tbl"><div class="tf-th"><span>م</span><span>القسم</span>' + CATS.map(function (c) { return '<span>' + esc(c) + '</span>'; }).join('') + '<span>ملاحظات</span></div>';
    var tot = {}; CATS.forEach(function (c) { tot[c] = 0; });
    (s.rows || []).forEach(function (r, i) {
      html += '<div class="tf-tr"><span>' + (i + 1) + '</span><span><input class="tf-in" data-tf-sf="' + i + '|dept" value="' + esc(r.dept || '') + '"></span>' +
        CATS.map(function (c) { tot[c] += n(r[c]); return '<span><input class="tf-in" inputmode="numeric" data-tf-sf="' + i + '|' + c + '" value="' + esc(r[c] == null ? '' : r[c]) + '" placeholder="0"></span>'; }).join('') +
        '<span><input class="tf-in tf-notes" data-tf-sf="' + i + '|notes" value="' + esc(r.notes || '') + '"></span></div>';
    });
    html += '<div class="tf-tr tf-total"><span></span><span>إجمالي</span>' + CATS.map(function (c) { return '<span>' + tot[c] + '</span>'; }).join('') + '<span></span></div></div>';
    html += '<button class="btn" type="button" data-tf-sadd="1" style="width:100%;margin-top:8px">ضيف قسم</button></div>';

    // الحساب
    html += '<div class="card tf-block"><div class="tf-bh">' + (state.period === 'month' ? 'الاجمالي / المستهدف / ما تم تدريبه / نسبة التدريب' : 'نفس أعمدة النموذج الشهري') + '</div>';
    html += '<div class="tf-tbl tf-calc"><div class="tf-th"><span>البند</span>' + CATS.map(function (c) { return '<span>' + esc(c) + '</span>'; }).join('') + '</div>';
    html += '<div class="tf-tr"><span>الاجمالي</span>' + CATS.map(function (c) {
      var v = mirCats ? mirCats[c] : null;
      return '<span>' + (v == null || v === '' ? '<i class="tf-na">مش محدد</i>' : n(v)) + '</span>';
    }).join('') + '</div>';
    html += '<div class="tf-tr"><span>المستهدف</span>' + CATS.map(function (c) {
      var v = tgt ? tgt[c] : null;
      return '<span>' + (v == null ? '<i class="tf-na">مش محدد</i>' : v) + '</span>';
    }).join('') + '</div>';
    html += '<div class="tf-tr"><span>ما تم تدريبه</span>' + CATS.map(function (c) { return '<span>' + tot[c] + '</span>'; }).join('') + '</div>';
    html += '<div class="tf-tr tf-total"><span>نسبة التدريب</span>' + CATS.map(function (c) {
      var base = mirCats ? n(mirCats[c]) : 0;
      if (!base) return '<span><i class="tf-na">مش محدد</i></span>';
      return '<span>' + (Math.round((tot[c] / base) * 1000) / 10) + '٪</span>';
    }).join('') + '</div></div>';
    html += '<div class="tf-formula">نسبة التدريب = ما تم تدريبه مضروبا في 100 / العدد الكلي. الاجمالي = اجمالي العدد الكلي للمدربين والغير مدربين (من مرآة الخطة). المستهدف = المستهدف المحدد في خطة التدريب مضافا اليه الجدد بنفس الشهر. ما تم تدريبه = عدد من تم تدريبهم في سجل المحاضرات التدريبيه + المدربين في سجل الجدد بنفس الشهر.</div>';
    if (state.period === 'month' && mir == null) html += '<div class="hint">مرآة الخطة مش مكتوبة للشهر ده، فنسبة التدريب مش محسوبة.</div>';
    html += '</div>';
    return html;
  }

  function render() {
    var root = $('tfRoot');
    if (!root) return;
    var chips = [['mirror', 'مرآة الخطة'], ['plan', 'الخطة التدريبية'], ['log', 'التجميعي'], ['stmt', 'البيان'], ['reg', 'سجل المتدربين']]
      .map(function (c) { return '<button class="chip-btn' + (state.view === c[0] ? ' on' : '') + '" type="button" data-tf-view="' + c[0] + '">' + c[1] + '</button>'; }).join('');
    var html = '<div class="chips" style="margin-bottom:10px">' + chips + '</div>';
    if (state.view !== 'reg') {
      html += '<div class="card tf-block tf-spec"><div class="tf-bh">الملفات التدريبيه المطلوب تواجدها بقسم مكافحة العدوى</div>' +
        FILES_SPEC.map(function (f) { return '<div class="tf-specrow"><b>' + esc(f.t) + '</b><small>' + esc(f.n) + '</small></div>'; }).join('') +
        '<div class="hint" style="margin-top:6px">بيان التدريب: شهري كل شهر، ونصف سنوي في نهاية شهري يونيو وديسمبر.</div></div>';
    }
    if (state.view === 'mirror') html += '<div class="tf-year"><label>السنة</label><input id="tf-year" class="tf-in" value="' + esc(state.year) + '" inputmode="numeric"></div>' + mirrorView();
    else if (state.view === 'plan') html += '<div class="tf-year"><label>السنة</label><input id="tf-year" class="tf-in" value="' + esc(state.year) + '" inputmode="numeric"></div>' + planView();
    else if (state.view === 'log') html += logView();
    else if (state.view === 'reg') html += '<div id="regRoot"></div>';
    else {
      html += '<div class="tf-year"><label>الفترة</label><select id="tf-period"><option value="month"' + (state.period === 'month' ? ' selected' : '') + '>شهري</option><option value="half"' + (state.period === 'half' ? ' selected' : '') + '>نصف سنوي</option></select>' +
        '<input id="tf-month" type="month" value="' + esc(state.month) + '"></div>';
      html += stmtView();
    }
    root.innerHTML = html;
    if (state.view === 'reg' && window.IPCRegister) { try { IPCRegister.open(); } catch (e) {} }
  }

  function refreshMirrorTotals() {
    var row = document.querySelector('.tf-total');
    if (!row) return;
    var cells = row.querySelectorAll('span');
    CATS.forEach(function (c, i) {
      var t = 0;
      MONTHS.forEach(function (m, j) {
        var r = data.mirror[monthKey(state.year, j)];
        if (r && r.cats && r.cats[c] != null && r.cats[c] !== '') t += n(r.cats[c]);
      });
      if (cells[i + 1]) cells[i + 1].textContent = String(t);
    });
  }

  function bind() {
    var root = $('tfRoot');
    if (!root || root._bound) return;
    root._bound = true;
    root.addEventListener('click', function (e) {
      var el = e.target.closest('[data-tf-view],[data-tf-padd],[data-tf-pdel],[data-tf-ladd],[data-tf-ldel],[data-tf-sadd]');
      if (!el) return;
      if (el.hasAttribute('data-tf-view')) { state.view = el.getAttribute('data-tf-view'); render(); return; }
      if (el.hasAttribute('data-tf-padd')) {
        var cat = ($('tf-newcat') || {}).value, mo = ($('tf-newmonth') || {}).value;
        data.plan.push({ month: mo, cat: cat, count: '', topic: '', place: '', trainer: '' });
        save(); render(); return;
      }
      if (el.hasAttribute('data-tf-pdel')) { data.plan.splice(Number(el.getAttribute('data-tf-pdel')), 1); save(); render(); return; }
      if (el.hasAttribute('data-tf-ladd')) { data.log.push({ name: '', cat: CATS[0], prev: '', current: '', ojt: '', external: '' }); save(); render(); return; }
      if (el.hasAttribute('data-tf-ldel')) { data.log.splice(Number(el.getAttribute('data-tf-ldel')), 1); save(); render(); return; }
      if (el.hasAttribute('data-tf-sadd')) { stmt().rows.push({ dept: '', أطباء: '', تمريض: '', فنيين: '', عمال: '', notes: '' }); save(); render(); return; }
    });
    root.addEventListener('input', function (e) {
      var el = e.target, v = el.value;
      function setPair(attr, apply) { if (el.hasAttribute(attr)) { var p = el.getAttribute(attr).split('|'); apply(p[0], p[1], v); save(); } }
      setPair('data-tf-mir', function (k, c) { data.mirror[k] = data.mirror[k] || { cats: {}, notes: '' }; data.mirror[k].cats[c] = v; refreshMirrorTotals(); });
      setPair('data-tf-mirnote', function (k) { data.mirror[k] = data.mirror[k] || { cats: {}, notes: '' }; data.mirror[k].notes = v; });
      setPair('data-tf-pf', function (i, f) { data.plan[Number(i)][f] = v; });
      setPair('data-tf-lf', function (i, f) { data.log[Number(i)][f] = v; });
      setPair('data-tf-sf', function (i, f) { stmt().rows[Number(i)][f] = v; });
      if (el.id === 'tf-gov') { stmt().gov = v; save(); }
      if (el.id === 'tf-dir') { stmt().dir = v; save(); }
      if (el.id === 'tf-hosp') { stmt().hospital = v; save(); }
      if (el.id === 'tf-year') { state.year = v; state.month = v + '-' + String(state.month).split('-')[1]; save(); }
      if (el.id === 'tf-month') { state.month = v; }
    });
    root.addEventListener('change', function (e) {
      if (e.target.id === 'tf-period') { state.period = e.target.value; render(); }
      if (e.target.id === 'tf-month') { state.month = e.target.value; render(); }
      if (e.target.id === 'tf-year') { render(); }
    });
    // إعادة حساب الخلاصة بعد أي كتابة في البيان
    root.addEventListener('focusout', function (e) {
      var t = e.target;
      if (!t || ['INPUT', 'SELECT', 'TEXTAREA'].indexOf(t.tagName) < 0) return;
      setTimeout(function () {
        var ae = document.activeElement;
        if (ae && ae.tagName === 'BUTTON') return;
        render();
      }, 140);
    });
  }

  function injectCSS() {
    if ($('tf-style')) return;
    var st = document.createElement('style');
    st.id = 'tf-style';
    st.textContent = [
      '.tf-block{padding:12px 13px;margin-bottom:10px}',
      '.tf-bh{font-size:12px;font-weight:800;color:var(--teal-d);margin-bottom:9px}',
      '.tf-spec{background:#f7fafb}',
      '.tf-specrow{padding:6px 0;border-bottom:1px dotted #e2ebef}',
      '.tf-specrow b{display:block;font-size:11.5px}',
      '.tf-specrow small{display:block;font-size:10px;color:var(--muted);line-height:1.7;margin-top:2px}',
      '.tf-year{display:flex;align-items:center;gap:8px;margin-bottom:8px;font-size:12px;font-weight:700}',
      '.tf-year .tf-in{width:90px}',
      '.tf-tbl{border:1px solid var(--line);border-radius:11px;overflow-x:auto}',
      '.tf-th,.tf-tr{display:grid;grid-template-columns:20px minmax(78px,1fr) repeat(4,42px) 50px;gap:2px;padding:5px 5px;font-size:9.5px;align-items:center}',
      '.tf-th{background:#f4f8fa;color:var(--muted);font-weight:700}',
      '.tf-tr{border-top:1px solid #eef3f6}',
      '.tf-total{background:#f4f8fa;font-weight:800}',
      '.tf-tbl.tf-calc .tf-th,.tf-tbl.tf-calc .tf-tr{grid-template-columns:minmax(74px,1fr) repeat(4,50px)}',
      '.tf-tbl.tf-mir .tf-th,.tf-tbl.tf-mir .tf-tr{grid-template-columns:46px repeat(4,minmax(38px,1fr)) minmax(54px,1.1fr)}',
      '.tf-in{width:100%;min-height:28px;border:1px solid var(--line);border-radius:7px;padding:1px 3px;font-size:10.5px;background:#fff;color:var(--ink)}',
      '.tf-notes{min-width:60px}',
      '.tf-na{font-style:normal;font-size:9.5px;color:#8a5b06;font-weight:700}',
      '.tf-plan{display:grid;gap:8px}',
      '.tf-prow{border:1px solid var(--line);border-radius:11px;padding:9px 10px}',
      '.tf-phead{display:flex;align-items:center;gap:8px;margin-bottom:6px}',
      '.tf-phead b{flex:1;font-size:12px}',
      '.tf-x{border:0;background:transparent;color:#a9bcc6;font-size:14px;width:24px}',
      '.tf-pf{display:grid;grid-template-columns:1fr 1fr;gap:7px}',
      '.tf-addrow{display:grid;grid-template-columns:1fr 1fr;gap:7px;margin-top:8px}',
      '.tf-addrow select{min-height:40px;border:1px solid var(--line);border-radius:10px;font-size:12px;background:#fff;color:var(--ink)}',
      '.tf-addrow .btn{grid-column:1/-1}',
      '.tf-log{border:1px solid var(--line);border-radius:11px;padding:9px 10px;margin-bottom:8px}',
      '.tf-lhead{display:flex;align-items:center;gap:8px;margin-bottom:6px}',
      '.tf-lhead b{flex:1;font-size:12px}',
      '.tf-formula{font-size:10px;color:var(--muted);line-height:1.8;margin-top:8px;background:#f7fafb;border-radius:9px;padding:8px 9px}'
    ].join('');
    document.head.appendChild(st);
  }

  return {
    open: function () { injectCSS(); load(); bind(); render(); }
  };
})();
