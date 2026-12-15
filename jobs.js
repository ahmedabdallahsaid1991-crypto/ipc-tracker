/* IPC tracker — «التوصيف الوظيفي».
   البيانات الأساسية من jobs.json (مش متضمنة في الكود)، وتعديلاته بتتخزن على الجهاز كطبقة فوق الملف. */
window.IPCJobs = (function () {
  'use strict';

  var base = null, loadErr = '';
  var edits = { overrides: {}, added: [], removed: [] };
  /* النص المشترك لعلاقات العمل: بيتقرا من السحابة لعضو مفعّل بس، وبيعيش في الذاكرة
     طول الجلسة — مش بيتخزن على الجهاز، عشان بعد الخروج محدش يشوفه. */
  var remote = null, remoteTried = false;
  var state = { openId: null, editId: null, q: '' };

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function uid() { return 'j' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

  function load() {
    var d = null;
    try { d = IPCStore.getBlob ? IPCStore.getBlob('jobs') : null; } catch (e) { d = null; }
    if (d && typeof d === 'object') {
      edits = { overrides: d.overrides || {}, added: d.added || [], removed: d.removed || [] };
    }
  }
  function save() { try { if (IPCStore.setBlob) IPCStore.setBlob('jobs', edits); } catch (e) {} }

  function loadBase() {
    return fetch('./jobs.json?t=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); })
      .then(function (j) { base = Array.isArray(j) ? j : (j.jobs || []); loadErr = ''; })
      .catch(function (e) { loadErr = 'مش قادر أحمّل التوصيف الوظيفي: ' + e.message; });
  }

  function jobs() {
    var out = [];
    (base || []).forEach(function (j, i) {
      var id = j.id || ('b' + i);
      if (edits.removed.indexOf(id) >= 0) return;
      var o = edits.overrides[id];
      var c = {};
      for (var k in j) c[k] = j[k];
      c.id = id;
      var shared = (remote && remote[id]) || '';
      if (shared) { c.work_relations = shared; c._wrShared = true; }
      if (o) {
        for (var k2 in o) c[k2] = o[k2];
        if (o && 'work_relations' in o) { c._wrDevice = true; c._wrBoth = !!shared; }
      }
      out.push(c);
    });
    edits.added.forEach(function (j) { if (edits.removed.indexOf(j.id) < 0) out.push(j); });
    return out;
  }

  function find(id) {
    var list = jobs();
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  function empty(t) { return !t || (Array.isArray(t) && !t.length) || (typeof t === 'string' && !t.trim()); }
  var NOT_WRITTEN = 'مش مذكور في الملف';

  function listHTML(items) {
    var html = '';
    items.forEach(function (j) {
      var open = state.openId === j.id;
      var nd = (j.duties || []).length;
      html += '<div class="jb-item' + (open ? ' on' : '') + '">' +
        '<button class="jb-head" type="button" data-jb-open="' + esc(j.id) + '">' +
        '<span class="jb-t">' + esc(j.title || 'بدون مسمى') +
        '<small>' + (empty(j.location) ? '' : esc(j.location)) + (nd ? (empty(j.location) ? '' : ' · ') + nd + ' مهمة' : '') + '</small></span>' +
        '<span class="jb-arrow">' + (open ? '▲' : '▼') + '</span></button>';
      if (open) {
        html += '<div class="jb-body">';
        html += '<div class="jb-meta">' +
          metaRow('موقع الوظيفة', j.location) +
          metaRow('يتبع ويرفع تقاريره إلى', j.reports_to) +
          metaRow('يتبع له', j.supervises) +
          metaRow('علاقات العمل', j.work_relations) + '</div>' +
          (j._wrBoth ? '<div class="jb-empty" style="margin:-4px 0 10px">النص اللي فوق محرّر على الجهاز ده، وبيغلب النص المشترك مع أعضاء المستشفى.</div>' : '');
        html += '<div class="jb-sec"><b>ملخص الوظيفة</b>' + (empty(j.summary) ? '<div class="jb-empty">' + NOT_WRITTEN + '</div>' : '<p>' + esc(j.summary) + '</p>') + '</div>';
        html += '<div class="jb-sec"><b>المهام و المسئوليات' + (nd ? ' (' + nd + ')' : '') + '</b>' +
          (nd ? '<ol class="jb-list">' + j.duties.map(function (d) { return '<li>' + esc(d) + '</li>'; }).join('') + '</ol>' : '<div class="jb-empty">' + NOT_WRITTEN + '</div>') + '</div>';
        var au = j.authorities || [];
        html += '<div class="jb-sec"><b>السلطات' + (au.length ? ' (' + au.length + ')' : '') + '</b>' +
          (au.length ? '<ul class="jb-list">' + au.map(function (d) { return '<li>' + esc(d) + '</li>'; }).join('') + '</ul>' : '<div class="jb-empty">' + NOT_WRITTEN + '</div>') + '</div>';
        var r = j.requirements || {};
        html += '<div class="jb-sec"><b>المتطلبات الوظيفية</b>' +
          reqBlock('المؤهلات', r.qualifications) +
          reqBlock('الخبرات', r.experience) +
          reqBlock('التدريبات', r.training) +
          reqBlock('المهارات', r.skills) + '</div>';
        html += '<div class="jb-actions"><button class="btn" type="button" data-jb-edit="' + esc(j.id) + '">تعديل</button>' +
          '<button class="jb-del" type="button" data-jb-del="' + esc(j.id) + '">حذف الوظيفة</button></div>';
        html += '</div>';
      }
      html += '</div>';
    });
    return html;
  }

  function metaRow(k, v) {
    if (empty(v)) return '';
    return '<div class="jb-mrow"><i>' + esc(k) + '</i><span>' + esc(v) + '</span></div>';
  }
  function reqBlock(t, arr) {
    if (empty(arr)) return '<div class="jb-sub"><i>' + esc(t) + '</i><div class="jb-empty">' + NOT_WRITTEN + '</div></div>';
    return '<div class="jb-sub"><i>' + esc(t) + '</i><ul class="jb-list">' + arr.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>';
  }

  function editorHTML() {
    var j = find(state.editId);
    var isNew = !j;
    if (isNew) j = { id: uid(), title: '', location: '', reports_to: '', supervises: '', work_relations: '', summary: '', duties: [], authorities: [], requirements: {} };
    var r = j.requirements || {};
    function lines(a) { return (a || []).join('\n'); }
    var html = '<div class="card jb-block"><div class="jb-bh">' + (isNew ? 'وظيفة جديدة' : 'تعديل: ' + esc(j.title)) + '</div>';
    html += '<div class="fld"><label>المسمى الوظيفي</label><input id="jb-f-title" type="text" value="' + esc(j.title) + '" autocomplete="off"></div>';
    html += '<div class="fld"><label>موقع الوظيفة</label><input id="jb-f-loc" type="text" value="' + esc(j.location || '') + '" autocomplete="off"></div>';
    html += '<div class="fld"><label>يتبع ويرفع تقاريره إلى</label><input id="jb-f-rep" type="text" value="' + esc(j.reports_to || '') + '" autocomplete="off"></div>';
    html += '<div class="fld"><label>يتبع له</label><input id="jb-f-sup" type="text" value="' + esc(j.supervises || '') + '" autocomplete="off"></div>';
    html += '<div class="fld"><label>علاقات العمل</label><input id="jb-f-wr" type="text" value="' + esc(j.work_relations || '') + '" autocomplete="off"></div>';
    html += '<div class="fld"><label>ملخص الوظيفة</label><textarea id="jb-f-sum" class="jb-ta" rows="3">' + esc(j.summary || '') + '</textarea></div>';
    html += '<div class="fld"><label>المهام و المسئوليات (سطر لكل مهمة)</label><textarea id="jb-f-duties" class="jb-ta" rows="8">' + esc(lines(j.duties)) + '</textarea></div>';
    html += '<div class="fld"><label>السلطات (سطر لكل سلطة)</label><textarea id="jb-f-auth" class="jb-ta" rows="4">' + esc(lines(j.authorities)) + '</textarea></div>';
    html += '<div class="fld"><label>المؤهلات (سطر لكل مؤهل)</label><textarea id="jb-f-q" class="jb-ta" rows="3">' + esc(lines(r.qualifications)) + '</textarea></div>';
    html += '<div class="fld"><label>الخبرات</label><textarea id="jb-f-e" class="jb-ta" rows="3">' + esc(lines(r.experience)) + '</textarea></div>';
    html += '<div class="fld"><label>التدريبات</label><textarea id="jb-f-t" class="jb-ta" rows="3">' + esc(lines(r.training)) + '</textarea></div>';
    html += '<div class="fld"><label>المهارات</label><textarea id="jb-f-s" class="jb-ta" rows="3">' + esc(lines(r.skills)) + '</textarea></div>';
    html += '<div class="sv-two" style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px"><button class="btn btn-primary" type="button" data-jb-save="' + esc(j.id) + '">حفظ</button>' +
      '<button class="btn" type="button" data-jb-cancel="1">إلغاء</button></div>';
    if (!isNew) html += '<button class="jb-del" type="button" data-jb-del="' + esc(j.id) + '" style="width:100%;margin-top:10px">حذف الوظيفة</button>';
    html += '</div>';
    return html;
  }

  function loadRemote() {
    if (remoteTried) return;
    remoteTried = true;
    try {
      if (!window.IPCCloud || !window.IPCCloud.loadJdwr) return;
      window.IPCCloud.loadJdwr().then(function (v) {
        if (v && typeof v === 'object') { remote = v; render(); }
      }).catch(function () {});
    } catch (e) {}
  }

  function canSeed() {
    try {
      var m = window.IPCCloud && window.IPCCloud.member && window.IPCCloud.member();
      return !!(m && m.status === 'active' && m.role === 'admin' && m.facilityId === 'el-hamam-markazi');
    } catch (e) { return false; }
  }

  function seedBlock() {
    if (!canSeed()) return '';
    return '<div class="card jb-block"><div class="jb-bh">علاقات العمل المشتركة (للمشرف)</div>' +
      '<div class="jb-empty" style="margin-bottom:8px">بيانات «علاقات العمل» بتتقرا من السحابة لأعضاء المستشفى المعتمدين بس. الاستيراد هنا بيكتبها مرة واحدة، ومش بيتحفظ أي نص في ملفات التطبيق.</div>' +
      '<input id="jb-seed-file" type="file" accept=".json,application/json" style="font-size:12px;margin-bottom:8px">' +
      '<textarea id="jb-seed-text" class="jb-ta" rows="3" placeholder="أو الصق هنا محتوى الملف"></textarea>' +
      '<button class="btn btn-primary" type="button" data-jb-seed="1" style="width:100%;margin-top:8px">استيراد وكتابة القيم</button></div>';
  }

  function doSeed(txt) {
    var data = null;
    try { data = JSON.parse(txt); } catch (e) { toast('الملف مش JSON صالح'); return; }
    var vals = (data && data.values) ? data.values : data;
    if (!vals || typeof vals !== 'object') { toast('مفيش قيم في الملف'); return; }
    var clean = {}, n = 0;
    Object.keys(vals).forEach(function (k) {
      if (!/^b\d+$/.test(k)) return;
      var v = vals[k];
      if (typeof v !== 'string' || !v) return;
      clean[k] = v; n++;
    });
    if (!n) { toast('مفيش قيم صالحة'); return; }
    if (!window.confirm('هيتكتب ' + n + ' قيمة علاقات عمل لأعضاء المستشفى المعتمدين. تكمّل؟')) return;
    window.IPCCloud.saveJdwr(clean).then(function () {
      remote = Object.assign({}, remote || {}, clean);
      render(); toast('اتكتبت ' + n + ' قيمة');
    }).catch(function (e) {
      toast('مقدرتش أكتب: ' + String((e && e.message) || e).slice(0, 40));
    });
  }

  function render() {
    var root = $('jbRoot');
    if (!root) return;
    if (loadErr) { root.innerHTML = '<div class="card jb-block">' + esc(loadErr) + '</div>'; return; }
    if (!base) { root.innerHTML = '<div class="card jb-block">بيتحمّل…</div>'; return; }
    var all = jobs(), q = state.q.trim();
    var items = q ? all.filter(function (j) {
      var hay = [j.title, j.location, j.summary, (j.duties || []).join(' ')].join(' ');
      return hay.indexOf(q) >= 0;
    }) : all;
    var html = '';
    if (state.editId || state.editId === '') html += editorHTML();
    if (!state.editId) html += seedBlock();
    html += '<div class="card jb-block"><div class="fld" style="margin-bottom:0"><label>ابحث في الوظائف (' + all.length + ')</label>' +
      '<input id="jb-q" type="search" value="' + esc(state.q) + '" placeholder="اسم الوظيفة أو كلمة في المهام" autocomplete="off"></div></div>';
    html += '<div class="jb-list-wrap">' + (items.length ? listHTML(items) : '<div class="card jb-block"><div class="hint">مفيش وظيفة بالاسم ده.</div></div>') + '</div>';
    html += '<button class="btn btn-primary" type="button" data-jb-new="1" style="width:100%;margin-top:10px">وظيفة جديدة</button>';
    root.innerHTML = html;
  }

  function readLines(id) {
    var el = $(id);
    if (!el) return [];
    return String(el.value || '').split('\n').map(function (s) { return s.trim(); }).filter(function (s) { return s.length; });
  }
  function readVal(id) { var el = $(id); return el ? String(el.value || '').trim() : ''; }

  /* الصف الأساسي + النص المشترك، من غير تعديلات الجهاز — بنقارن بيه عشان
     الحفظ ما يكتبش نسخة كاملة من الصف، ويكتب الحقول اللي اتغيّرت بس. */
  /* مقارنة قيمة الفورم بالقيمة المرجعية: الفاضي والغايب زي بعض،
     عشان الحقل اللي ما اتغيّرش ما يتكتبش كنسخة جهاز. */
  function sameVal(a, b) {
    var oa = (a === undefined || a === null) ? '' : a;
    var ob = (b === undefined || b === null) ? '' : b;
    if (typeof oa === 'object' || typeof ob === 'object') return JSON.stringify(oa) === JSON.stringify(ob);
    return String(oa) === String(ob);
  }

  function refFor(id) {
    var b = null;
    (base || []).forEach(function (j, i) { if ((j.id || ('b' + i)) === id) b = j; });
    if (!b) return null;
    var c = {};
    for (var k in b) c[k] = b[k];
    if (remote && remote[id]) c.work_relations = remote[id];
    return c;
  }

  function saveEditor(btnId) {
    var id = btnId || state.editId;
    var obj = {
      title: readVal('jb-f-title'), location: readVal('jb-f-loc'), reports_to: readVal('jb-f-rep'),
      supervises: readVal('jb-f-sup'), work_relations: readVal('jb-f-wr'), summary: readVal('jb-f-sum'),
      duties: readLines('jb-f-duties'), authorities: readLines('jb-f-auth'),
      requirements: { qualifications: readLines('jb-f-q'), experience: readLines('jb-f-e'), training: readLines('jb-f-t'), skills: readLines('jb-f-s') }
    };
    if (!obj.title) { toast('اكتب المسمى الوظيفي'); return; }
    var inBase = false;
    (base || []).forEach(function (j, i) { if ((j.id || ('b' + i)) === id) inBase = true; });
    if (inBase) {
      var ref = refFor(id) || {};
      var prev = edits.overrides[id] || {};
      var next = {};
      Object.keys(prev).forEach(function (k) { if (!(k in obj)) next[k] = prev[k]; });
      Object.keys(obj).forEach(function (k) {
        if (sameVal(obj[k], ref[k])) delete next[k]; else next[k] = obj[k];
      });
      if (Object.keys(next).length) edits.overrides[id] = next;
      else delete edits.overrides[id];
    } else {
      var found = false;
      for (var k = 0; k < edits.added.length; k++) {
        if (edits.added[k].id === id) { edits.added[k] = Object.assign({ id: id }, obj); found = true; }
      }
      if (!found) edits.added.push(Object.assign({ id: id }, obj));
    }
    state.editId = null; state.openId = id;
    save(); render(); toast('الوظيفة اتحفظت');
  }

  function toast(m) {
    var t = $('toast');
    if (!t) return;
    t.textContent = m; t.classList.add('on');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { t.classList.remove('on'); }, 2200);
  }

  function bind() {
    var root = $('jbRoot');
    if (!root || root._bound) return;
    root._bound = true;
    root.addEventListener('click', function (e) {
      var el = e.target.closest('[data-jb-open],[data-jb-edit],[data-jb-del],[data-jb-new],[data-jb-save],[data-jb-cancel],[data-jb-seed]');
      if (!el) return;
      if (el.hasAttribute('data-jb-seed')) {
        var ta = $('jb-seed-text'), fi = $('jb-seed-file');
        if (fi && fi.files && fi.files[0]) {
          var fr = new FileReader();
          fr.onload = function () { doSeed(String(fr.result || '')); };
          fr.readAsText(fi.files[0]);
        } else if (ta && ta.value.trim()) {
          doSeed(ta.value);
        } else {
          toast('اختار ملف أو الصق المحتوى');
        }
        return;
      }
      if (el.hasAttribute('data-jb-open')) {
        var id = el.getAttribute('data-jb-open');
        state.openId = state.openId === id ? null : id;
        render(); return;
      }
      if (el.hasAttribute('data-jb-edit')) { state.editId = el.getAttribute('data-jb-edit'); render(); window.scrollTo(0, 0); return; }
      if (el.hasAttribute('data-jb-new')) { state.editId = ''; render(); window.scrollTo(0, 0); return; }
      if (el.hasAttribute('data-jb-cancel')) { state.editId = null; render(); return; }
      if (el.hasAttribute('data-jb-save')) { saveEditor(el.getAttribute('data-jb-save')); return; }
      if (el.hasAttribute('data-jb-del')) {
        var did = el.getAttribute('data-jb-del');
        if (!window.confirm('تمسح الوظيفة دي من القايمة؟')) return;
        if (edits.added.some(function (x) { return x.id === did; })) {
          edits.added = edits.added.filter(function (x) { return x.id !== did; });
        } else if (edits.removed.indexOf(did) < 0) edits.removed.push(did);
        delete edits.overrides[did];
        state.editId = null; state.openId = null;
        save(); render(); toast('الوظيفة اتمسحت');
        return;
      }
    });
    root.addEventListener('input', function (e) {
      if (e.target && e.target.id === 'jb-q') {
        state.q = e.target.value;
        var pos = e.target.selectionStart;
        render();
        var q = $('jb-q');
        if (q) { q.focus(); try { q.setSelectionRange(pos, pos); } catch (err) {} }
      }
    });
  }

  function injectCSS() {
    if ($('jb-style')) return;
    var st = document.createElement('style');
    st.id = 'jb-style';
    st.textContent = [
      '.jb-block{padding:13px 14px;margin-bottom:10px}',
      '.jb-bh{font-size:12px;font-weight:800;color:var(--teal-d);margin-bottom:9px}',
      '.jb-list-wrap{display:grid;gap:6px}',
      '.jb-item{background:var(--card);border:1px solid var(--line);border-radius:13px;overflow:hidden}',
      '.jb-item.on{border-color:#cfe4ea}',
      '.jb-head{display:flex;align-items:center;gap:10px;width:100%;text-align:right;background:transparent;border:0;padding:11px 12px;min-height:56px}',
      '.jb-t{flex:1;min-width:0;font-size:13px;font-weight:700;line-height:1.4}',
      '.jb-t small{display:block;font-size:10.5px;color:var(--muted);font-weight:400;margin-top:2px}',
      '.jb-arrow{font-size:9px;color:var(--muted)}',
      '.jb-body{border-top:1px solid #eef3f6;padding:11px 12px 13px}',
      '.jb-meta{display:grid;gap:4px;margin-bottom:10px}',
      '.jb-mrow{display:flex;gap:8px;font-size:11.5px;line-height:1.6}',
      '.jb-mrow i{font-style:normal;color:var(--muted);flex:none;min-width:96px}',
      '.jb-sec{margin-bottom:11px}',
      '.jb-sec>b{display:block;font-size:12px;color:var(--teal-d);margin-bottom:5px}',
      '.jb-sec p{font-size:12.5px;line-height:1.8;margin:0}',
      '.jb-list{margin:0;padding-inline-start:18px;display:grid;gap:4px}',
      '.jb-list li{font-size:12px;line-height:1.8}',
      '.jb-sub{margin-top:7px}',
      '.jb-sub i{display:block;font-style:normal;font-size:11px;font-weight:800;color:var(--ink);margin-bottom:3px}',
      '.jb-empty{font-size:11px;color:var(--muted);background:#f7fafb;border-radius:9px;padding:7px 9px;font-weight:600}',
      '.jb-actions{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:6px}',
      '.jb-del{border:1px solid #e3a9a4;background:#fdeceb;color:var(--red);border-radius:11px;padding:10px;font-size:12px;font-weight:700}',
      '.jb-ta{width:100%;border:1px solid var(--line);border-radius:11px;padding:10px;font-size:12.5px;font-family:inherit;line-height:1.7;background:#fff;color:var(--ink)}'
    ].join('');
    document.head.appendChild(st);
  }

  return {
    open: function () {
      injectCSS(); load(); bind();
      if (!base) { render(); loadBase().then(render); }
      else render();
      loadRemote();
    }
  };
})();
