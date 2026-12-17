/* IPC tracker — استمارة تهيئة العاملين قبل استلام العمل (مستشفى الحمام المركزي).
   بنصّها كما في النموذج الورقي. كل حاجة على الجهاز. */
window.IPCOrientation = (function () {
  'use strict';

  var TOPICS = ['مكافحة العدوى', 'سلامة المرضى', 'السلامة والصحة المهنية', 'الفيروسات الكبدية', 'ترصد الأمراض المعدية', 'التدريب التخصصي على القسم / الوحدة'];
  var IQ = 'أقر أنا الموقع أدناه بأنني قد تلقيت برامج التهيئة والتدريب الموضحة بهذه الاستمارة، وتم إتاحة الفرصة لي للاستفسار عن السياسات والإجراءات المتعلقة بعملي، وأتعهد بالالتزام بسياسات وإجراءات المستشفى المعتمدة، وتطبيق ما تم التدريب عليه، والإبلاغ عن أي مخاطر أو حوادث أو احتياجات تدريبية وفقًا للنظم المتبعة.';
  var R_OK = 'تم استكمال التهيئة بنجاح والسماح بمباشرة العمل';
  var R_NO = 'لم يتم استكمال التهيئة، ويستلزم استكمال التدريب / إعادة التدريب / إعادة التقييم';
  var R_NO2 = 'لم يتم استكمال التهيئة، ويستلزم استكمال التدريب / إعادة التقييم';
  var APPROVERS = ['مسؤول التهيئة / التدريب', 'رئيس القسم / المسؤول المباشر', 'مدير المستشفى / من ينوب عنه'];

  var data = { records: [] };
  var state = { view: 'list', id: null };

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function uid() { return 'o' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

  function load() {
    var d = null;
    try { d = IPCStore.getBlob ? IPCStore.getBlob('orientation') : null; } catch (e) { d = null; }
    data = d && typeof d === 'object' && Array.isArray(d.records) ? d : { records: [] };
  }
  function save() { try { if (IPCStore.setBlob) IPCStore.setBlob('orientation', data); } catch (e) {} }

  function rec(id) { for (var i = 0; i < data.records.length; i++) if (data.records[i].id === id) return data.records[i]; return null; }
  function cur() { return rec(state.id); }

  function blank() {
    return {
      id: uid(), name: '', empNo: '', job: '', qual: '', dept: '', startDate: '', orientStart: '', orientEnd: '', officer: '',
      topics: TOPICS.map(function () { return { date: '', pre: false, post: false, trainer: '' }; }),
      officerNotes: '', workerName: '', workerSign: '', workerDate: '',
      approvers: APPROVERS.map(function () { return { name: '', sign: '', date: '' }; }),
      result: '', finalNotes: '', finalSign: '', finalDate: '', createdAt: Date.now()
    };
  }
  function complete(r) { return r && r.result === R_OK; }

  /* ===== الشاشات ===== */
  function listView() {
    var done = data.records.filter(complete).length, no = data.records.length - done;
    var html = '<div class="card or-head"><b>استمارة تهيئة العاملين قبل استلام العمل</b><small>مستشفى الحمام المركزي</small>' +
      '<div class="or-cov"><div><b>' + data.records.length + '</b><small>استمارة</small></div>' +
      '<div><b>' + done + '</b><small>تهيئة مكتملة</small></div>' +
      '<div><b>' + no + '</b><small>غير مكتملة</small></div></div></div>';
    html += '<div class="card or-block"><div class="or-bh">الاستمارات</div>';
    if (!data.records.length) html += '<div class="hint">مفيش استمارات لسه. ابدأ بواحدة جديدة.</div>';
    data.records.forEach(function (r) {
      var c = complete(r);
      html += '<div class="or-row"><button class="or-pick" type="button" data-or-open="' + r.id + '">' +
        '<b>' + esc(r.name || 'بدون اسم') + '</b><small>' + esc(r.dept || '') + (r.orientStart ? ' · بدء ' + esc(r.orientStart) : '') + '</small></button>' +
        '<span class="or-done ' + (c ? 'ok' : '') + '">' + (c ? 'مكتملة' : 'غير مكتملة') + '</span>' +
        '<button class="or-x" type="button" data-or-del="' + r.id + '" aria-label="امسح">✕</button></div>';
    });
    html += '</div>';
    html += '<button class="btn btn-primary" type="button" data-or-new="1" style="width:100%;margin-top:4px">استمارة جديدة</button>';
    return html;
  }

  function field(label, id, val, type) {
    return '<div class="fld"><label>' + esc(label) + '</label><input id="' + id + '" type="' + (type || 'text') + '" value="' + esc(val || '') + '" autocomplete="off"></div>';
  }

  function formView() {
    var r = cur();
    if (!r) return listView();
    var html = '<button class="back" type="button" data-or-list="1" style="padding:6px 0">→ كل الاستمارات</button>';
    html += '<div class="card or-block"><div class="or-bh">أولًا: بيانات الموظف</div>' +
      field('اسم الموظف', 'or-name', r.name) + field('الرقم الوظيفي', 'or-emp', r.empNo) +
      field('الوظيفة', 'or-job', r.job) + field('المؤهل / التخصص', 'or-qual', r.qual) +
      field('القسم / الوحدة', 'or-dept', r.dept) +
      field('تاريخ استلام العمل', 'or-start', r.startDate, 'date') +
      field('تاريخ بدء التهيئة', 'or-ostart', r.orientStart, 'date') +
      field('تاريخ انتهاء التهيئة', 'or-oend', r.orientEnd, 'date') +
      field('اسم مسؤول التهيئة', 'or-officer', r.officer) + '</div>';

    html += '<div class="card or-block"><div class="or-bh">ثانيًا: برنامج التهيئة والتدريب</div>';
    TOPICS.forEach(function (t, i) {
      var x = r.topics[i] || { date: '', pre: false, post: false, trainer: '' };
      html += '<div class="or-topic"><b>' + (i + 1) + '. ' + esc(t) + '</b>' +
        '<div class="fld"><label>تاريخ التدريب</label><input id="or-td-' + i + '" type="date" value="' + esc(x.date) + '"></div>' +
        '<div class="or-checks">' +
        '<label class="or-chk"><input type="checkbox" id="or-pre-' + i + '" data-or-chk="pre-' + i + '"' + (x.pre ? ' checked' : '') + '><span>اجتاز اختبار ما قبل التدريب</span></label>' +
        '<label class="or-chk"><input type="checkbox" id="or-post-' + i + '" data-or-chk="post-' + i + '"' + (x.post ? ' checked' : '') + '><span>اجتاز اختبار ما بعد التدريب</span></label>' +
        '</div>' +
        '<div class="fld"><label>اسم المدرب / التوقيع</label><input id="or-tr-' + i + '" type="text" value="' + esc(x.trainer) + '" autocomplete="off"></div>' +
        '</div>';
    });
    html += '</div>';

    html += '<div class="card or-block"><div class="or-bh">ثالثًا: ملاحظات مسؤول التهيئة</div>' +
      '<textarea id="or-onotes" rows="3" class="or-ta">' + esc(r.officerNotes) + '</textarea></div>';

    html += '<div class="card or-block"><div class="or-bh">رابعًا: الإقرار</div>' +
      '<div class="or-iq">' + esc(IQ) + '</div>' +
      field('اسم العامل', 'or-wname', r.workerName) +
      field('التوقيع / التاريخ', 'or-wsign', r.workerSign) + '</div>';

    html += '<div class="card or-block"><div class="or-bh">خامسًا: اعتماد التهيئة والنتيجة النهائية</div>';
    APPROVERS.forEach(function (a, i) {
      var x = r.approvers[i] || { name: '', sign: '', date: '' };
      html += '<div class="or-appr"><b>' + esc(a) + '</b>' +
        field('الاسم', 'or-an-' + i, x.name) +
        field('التوقيع', 'or-as-' + i, x.sign) +
        field('التاريخ', 'or-ad-' + i, x.date, 'date') + '</div>';
    });
    html += '<div class="or-bh" style="margin-top:12px">النتيجة النهائية</div>' +
      '<label class="or-chk or-radio"><input type="radio" name="or-result" data-or-result="1" value="ok"' + (r.result === R_OK ? ' checked' : '') + '><span>' + esc(R_OK) + '</span></label>' +
      '<label class="or-chk or-radio"><input type="radio" name="or-result" data-or-result="1" value="no"' + (r.result === R_NO2 || r.result === R_NO ? ' checked' : '') + '><span>' + esc(R_NO2) + '</span></label>' +
      '<div class="fld" style="margin-top:10px"><label>ملاحظات</label><textarea id="or-fnotes" rows="2" class="or-ta">' + esc(r.finalNotes) + '</textarea></div>' +
      field('التوقيع النهائي للمعتمد', 'or-fsign', r.finalSign) +
      field('التاريخ', 'or-fdate', r.finalDate, 'date') + '</div>';

    html += '<div class="or-two"><button class="btn btn-primary" type="button" data-or-save="1">حفظ</button>' +
      '<button class="btn" type="button" data-or-list="1">رجوع</button></div>';
    html += '<button class="or-delbtn" type="button" data-or-delfrom="' + r.id + '">امسح الاستمارة دي</button>';
    return html;
  }

  function render() {
    var root = $('orRoot');
    if (!root) return;
    root.innerHTML = state.view === 'form' ? formView() : listView();
  }

  function collect() {
    var r = cur();
    if (!r) return null;
    var g = function (id) { var el = $(id); return el ? el.value.trim() : ''; };
    r.name = g('or-name'); r.empNo = g('or-emp'); r.job = g('or-job'); r.qual = g('or-qual');
    r.dept = g('or-dept'); r.startDate = g('or-start'); r.orientStart = g('or-ostart'); r.orientEnd = g('or-oend');
    r.officer = g('or-officer');
    r.topics = TOPICS.map(function (t, i) {
      var pre = $('or-pre-' + i), post = $('or-post-' + i);
      return { date: g('or-td-' + i), pre: !!(pre && pre.checked), post: !!(post && post.checked), trainer: g('or-tr-' + i) };
    });
    r.officerNotes = g('or-onotes');
    r.workerName = g('or-wname'); r.workerSign = g('or-wsign');
    r.approvers = APPROVERS.map(function (a, i) { return { name: g('or-an-' + i), sign: g('or-as-' + i), date: g('or-ad-' + i) }; });
    var picked = document.querySelector('[data-or-result]:checked');
    r.result = picked ? (picked.value === 'ok' ? R_OK : R_NO2) : '';
    r.finalNotes = g('or-fnotes'); r.finalSign = g('or-fsign'); r.finalDate = g('or-fdate');
    r.updatedAt = Date.now();
    return r;
  }

  function toast(m) {
    var t = $('toast');
    if (!t) return;
    t.textContent = m; t.classList.add('on');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { t.classList.remove('on'); }, 2200);
  }

  function bind() {
    var root = $('orRoot');
    if (!root || root._bound) return;
    root._bound = true;
    root.addEventListener('click', function (e) {
      var el = e.target.closest('[data-or-new],[data-or-open],[data-or-list],[data-or-save],[data-or-del],[data-or-delfrom]');
      if (!el) return;
      if (el.hasAttribute('data-or-new')) {
        var r = blank();
        data.records.unshift(r);
        save(); state.id = r.id; state.view = 'form'; render(); window.scrollTo(0, 0);
        return;
      }
      if (el.hasAttribute('data-or-open')) { state.id = el.getAttribute('data-or-open'); state.view = 'form'; render(); window.scrollTo(0, 0); return; }
      if (el.hasAttribute('data-or-list')) { if (state.view === 'form') collect(); save(); state.view = 'list'; state.id = null; render(); window.scrollTo(0, 0); return; }
      if (el.hasAttribute('data-or-save')) {
        var x = collect();
        if (x && !x.name) { toast('اكتب اسم الموظف'); return; }
        save(); render(); toast('الاستمارة اتحفظت');
        return;
      }
      if (el.hasAttribute('data-or-del') || el.hasAttribute('data-or-delfrom')) {
        var id = el.getAttribute('data-or-del') || el.getAttribute('data-or-delfrom');
        if (!window.confirm('تمسح الاستمارة دي؟')) return;
        data.records = data.records.filter(function (y) { return y.id !== id; });
        if (state.id === id) { state.id = null; state.view = 'list'; }
        save(); render(); toast('الاستمارة اتمسحت');
        return;
      }
    });
  }

  function injectCSS() {
    if ($('or-style')) return;
    var st = document.createElement('style');
    st.id = 'or-style';
    st.textContent = [
      '.or-head{padding:13px 14px;margin-bottom:10px}',
      '.or-head b{display:block;font-size:14.5px;line-height:1.4}',
      '.or-head small{display:block;font-size:11px;color:var(--muted);margin-top:2px}',
      '.or-cov{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;text-align:center;margin-top:11px}',
      '.or-cov b{display:block;font-size:19px;font-weight:800;color:var(--teal-d)}',
      '.or-cov small{display:block;font-size:10px;color:var(--muted)}',
      '.or-block{padding:13px 14px;margin-bottom:10px}',
      '.or-bh{font-size:12px;font-weight:800;color:var(--teal-d);margin-bottom:9px}',
      '.or-row{display:flex;align-items:center;gap:8px;padding:9px 0;border-bottom:1px solid #eef3f6}',
      '.or-pick{flex:1;min-width:0;text-align:right;border:0;background:transparent;padding:0}',
      '.or-pick b{display:block;font-size:13px}.or-pick small{display:block;font-size:10px;color:var(--muted)}',
      '.or-done{font-size:10px;font-weight:800;padding:3px 7px;border-radius:99px;background:#fdeceb;color:var(--red);white-space:nowrap}',
      '.or-done.ok{background:#e6f4ec;color:var(--green)}',
      '.or-x{border:0;background:transparent;color:#a9bcc6;font-size:15px;width:28px}',
      '.or-topic{border:1px solid var(--line);border-radius:12px;padding:10px 11px;margin-bottom:9px}',
      '.or-topic b{display:block;font-size:12.5px;margin-bottom:6px}',
      '.or-checks{display:grid;gap:6px;margin:6px 0}',
      '.or-chk{display:flex;align-items:center;gap:9px;font-size:12px;font-weight:600;min-height:44px;background:#f8fbfc;border:1px solid var(--line);border-radius:11px;padding:8px 11px}',
      '.or-chk input{width:22px;height:22px;flex:none;accent-color:#0f766e}',
      '.or-radio{margin-bottom:7px;line-height:1.5}',
      '.or-ta{width:100%;border:1px solid var(--line);border-radius:11px;padding:10px;font-size:13px;font-family:inherit;line-height:1.6;background:#fff;color:var(--ink)}',
      '.or-iq{font-size:12.5px;line-height:1.9;background:#f4f8fa;border-radius:11px;padding:11px;margin-bottom:10px}',
      '.or-appr{border:1px solid var(--line);border-radius:12px;padding:10px 11px;margin-bottom:9px}',
      '.or-appr b{display:block;font-size:12.5px;margin-bottom:6px;color:var(--teal-d)}',
      '.or-two{display:grid;grid-template-columns:1fr 1fr;gap:8px}',
      '.or-delbtn{width:100%;margin-top:10px;border:1px solid #e3a9a4;background:#fdeceb;color:var(--red);border-radius:11px;padding:11px;font-size:12.5px;font-weight:700}'
    ].join('');
    document.head.appendChild(st);
  }

  return {
    open: function () { injectCSS(); load(); bind(); render(); }
  };
})();
