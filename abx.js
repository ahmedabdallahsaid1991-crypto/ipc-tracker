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

  var state = { view: 'list', variant: 'wards', editId: null, month: '', dept: '', err: '', msg: '' };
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
      '<div class="abx-yn" style="margin-top:10px">' +
      Object.keys(VARIANTS).map(function (k) {
        return '<button type="button" data-abx-var="' + k + '" class="' + (v === k ? 'on' : '') + '">' + VARIANTS[k].t + '</button>';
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
    root.innerHTML = state.view === 'form' ? headerCard() + formCard(curRec()) : headerCard() + listCard();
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
  }

  function bind() {
    var root = $('abxRoot');
    if (!root || root._bound) return;
    root._bound = true;
    root.addEventListener('click', function (e) {
      var t = e.target.closest('[data-abx-var],[data-abx-new],[data-abx-back],[data-abx-addrow],[data-abx-save],[data-abx-edit],[data-abx-rm],[data-abx-delrow],[data-abx-yn]');
      if (!t) return;
      if (t.hasAttribute('data-abx-var')) { state.variant = t.getAttribute('data-abx-var'); draft = null; state.view = 'list'; render(); return; }
      if (t.hasAttribute('data-abx-new')) { draft = blankRec(); state.editId = null; state.view = 'form'; state.err = ''; render(); return; }
      if (t.hasAttribute('data-abx-back')) { state.view = 'list'; render(); return; }
      if (t.hasAttribute('data-abx-addrow')) { curRec().rows.push({}); render(); return; }
      if (t.hasAttribute('data-abx-delrow')) { curRec().rows.splice(Number(t.getAttribute('data-abx-delrow')), 1); render(); return; }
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
    root.addEventListener('change', function (e) {
      var el = e.target;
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
