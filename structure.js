/* IPC tracker — شاشة الهيكل التنظيمي لمكافحة العدوى.
   الهيكل الأساسي بيتحمّل من structure.json كملف واحد قابل للاستبدال،
   وتعديلاته (الأسماء، الوظايف المضافة، المحذوفة، الأقسام) بتتخزن على الجهاز لوحدها. */
window.IPCStructure = (function () {
  'use strict';

  var base = null;
  var edits = { holders: {}, titles: {}, depts: {}, notes: {}, addNodes: [], delIds: [], addDepts: [], delDepts: [], unarchive: [] };
  var state = { editId: null, addParent: null, openNotes: {}, banner: '' };
  var loadErr = '';

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function uid() { return 'x' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function has(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }

  function load() {
    var d = null;
    try { d = IPCStore.getBlob ? IPCStore.getBlob('structure') : null; } catch (e) { d = null; }
    if (d && typeof d === 'object') {
      edits = {
        holders: d.holders || {}, titles: d.titles || {}, depts: d.depts || {}, notes: d.notes || {},
        addNodes: d.addNodes || [], delIds: d.delIds || [], addDepts: d.addDepts || [], delDepts: d.delDepts || [],
        unarchive: d.unarchive || []
      };
    }
  }
  function save() { try { if (IPCStore.setBlob) IPCStore.setBlob('structure', edits); } catch (e) {} }

  function loadBase() {
    return fetch('./structure.json?t=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); })
      .then(function (j) { base = j; loadErr = ''; })
      .catch(function (e) { loadErr = 'مش قادر أحمّل الهيكل: ' + e.message; });
  }

  /* ===== البيانات بعد التعديلات ===== */
  function departments() {
    var list = (base && base.departments ? base.departments : []).filter(function (d) { return edits.delDepts.indexOf(d) < 0; });
    edits.addDepts.forEach(function (d) { if (list.indexOf(d) < 0) list.push(d); });
    return list;
  }

  function nodes() {
    if (!base) return [];
    var out = [];
    (base.nodes || []).forEach(function (n) {
      if (edits.delIds.indexOf(n.id) >= 0) return;
      if (n.archived && edits.unarchive.indexOf(n.id) < 0) return;
      var c = {};
      for (var k in n) c[k] = n[k];
      if (has(edits.titles, n.id)) c.title = edits.titles[n.id];
      if (has(edits.holders, n.id)) { c.holder = edits.holders[n.id]; c.vacant = !edits.holders[n.id]; }
      if (has(edits.depts, n.id)) c.department = edits.depts[n.id];
      if (has(edits.notes, n.id)) c.note = edits.notes[n.id];
      out.push(c);
    });
    edits.addNodes.forEach(function (n) {
      if (edits.delIds.indexOf(n.id) >= 0) return;
      out.push(n);
    });
    return out;
  }

  function archivedKids(id) {
    if (!base) return [];
    return (base.nodes || []).filter(function (n) {
      return n.archived && (n.parent_id || null) === id && edits.unarchive.indexOf(n.id) < 0 && edits.delIds.indexOf(n.id) < 0;
    });
  }

  function kids(list, id) {
    return list.filter(function (n) { return (n.parent_id || null) === id; })
      .sort(function (a, b) { return (a.order || 0) - (b.order || 0) || String(a.title).localeCompare(String(b.title), 'ar'); });
  }

  function counts() {
    var list = nodes(), posts = 0, filled = 0, vacant = 0;
    list.forEach(function (n) {
      if (n.type !== 'post') return;
      posts++;
      if (n.holder) filled++; else vacant++;
    });
    return { posts: posts, filled: filled, vacant: vacant, groups: list.length - posts };
  }

  function postsInDept(dept) {
    return nodes().filter(function (n) { return n.type === 'post' && (n.department || '') === dept; }).length;
  }

  /* ===== الرسم ===== */
  function rowHTML(n, list, depth) {
    var isGroup = n.type === 'group';
    var marks = '';
    if (!isGroup && n.vacant) marks += '<span class="st-badge st-vac">شاغرة</span>';
    if (n.unconfirmed) marks += '<span class="st-badge st-unc">اسم غير مؤكد</span>';
    if (n.disputed) marks += '<span class="st-badge st-dis">مصدران مختلفان</span>';
    var sub = isGroup
      ? '<small>' + kids(list, n.id).filter(function (k) { return k.type === 'post'; }).length + ' وظيفة تحته</small>'
      : '<small>' + (n.holder ? esc(n.holder) : 'بدون اسم') + (n.department ? ' · ' + esc(n.department) : '') + '</small>';
    var html = '<div class="st-row' + (isGroup ? ' st-group' : '') + '" style="margin-inline-start:' + (depth * 14) + 'px">' +
      '<button class="st-main" type="button" data-st-node="' + esc(n.id) + '">' +
      '<span class="st-t">' + esc(n.title) + sub + '</span>' +
      '<span class="st-marks">' + marks + '</span></button>' +
      '<button class="st-plus" type="button" data-st-add="' + esc(n.id) + '" aria-label="ضيف وظيفة تحت ' + esc(n.title) + '">＋</button></div>';
    var arch = isGroup ? archivedKids(n.id) : [];
    arch.forEach(function (a) {
      html += '<div class="st-arch" style="margin-inline-start:' + (depth * 14 + 12) + 'px">' +
        '<span><b>' + esc(a.title) + '</b> · ' + esc(a.holder || '') + '<small>' + esc(a.note || '') + '</small></span>' +
        '<button class="st-back" type="button" data-st-unarchive="' + esc(a.id) + '">رجّع</button></div>';
    });
    var note = n.note || '';
    if (note && (n.unconfirmed || n.disputed)) {
      var op = !!state.openNotes[n.id];
      html += '<div class="st-note' + (op ? '' : ' clamp') + '" data-st-note="' + esc(n.id) + '" style="margin-inline-start:' + (depth * 14 + 12) + 'px">' + esc(note) + '</div>';
    } else if (note) {
      var open = !!state.openNotes[n.id];
      html += '<div class="st-notewrap" style="margin-inline-start:' + (depth * 14 + 12) + 'px">' +
        '<button class="st-nbtn" type="button" data-st-note="' + esc(n.id) + '">' + (open ? 'اخفي الملاحظة' : 'ملاحظة') + '</button>' +
        (open ? '<div class="st-note">' + esc(note) + '</div>' : '') + '</div>';
    }
    kids(list, n.id).forEach(function (k) { html += rowHTML(k, list, depth + 1); });
    return html;
  }

  function treeHTML() {
    var list = nodes();
    var roots = list.filter(function (n) { return !n.parent_id; });
    return '<div class="st-tree">' + roots.map(function (n) { return rowHTML(n, list, 0); }).join('') + '</div>';
  }

  function deptsHTML() {
    var ds = departments(), list = nodes();
    var html = '<div class="card st-block"><div class="st-bh">الأقسام (' + ds.length + ')</div>';
    html += '<div class="st-depts">';
    ds.forEach(function (d) {
      var isAdded = edits.addDepts.indexOf(d) >= 0;
      html += '<div class="st-dept"><span>' + esc(d) + '<small>' + postsInDept(d) + ' وظيفة</small></span>' +
        '<button class="st-x" type="button" data-st-deldept="' + esc(d) + '" aria-label="امسح القسم">✕</button>' +
        (isAdded ? '<span class="st-badge st-add">مضاف</span>' : '') + '</div>';
    });
    html += '</div>';
    html += '<div class="fld" style="margin-top:10px"><label>ضيف قسم</label><input id="st-newdept" type="text" placeholder="اسم القسم" autocomplete="off"></div>' +
      '<button class="btn" type="button" data-st-adddept="1" style="margin-top:8px">ضيف القسم</button></div>';
    return html;
  }

  function notesHTML() {
    if (!base) return '';
    var legend = base.legend || {}, notes = base.notes || [], html = '';
    var lk = Object.keys(legend);
    if (lk.length) {
      html += '<div class="card st-block"><div class="st-bh">دليل العلامات</div><div class="st-legend">';
      lk.forEach(function (k) {
        var cls = k === 'vacant' ? 'st-vac' : (k === 'unconfirmed' ? 'st-unc' : 'st-dis');
        html += '<div class="st-lg"><span class="st-badge ' + cls + '">' + (k === 'vacant' ? 'شاغرة' : k === 'unconfirmed' ? 'اسم غير مؤكد' : 'مصدران مختلفان') + '</span><small>' + esc(legend[k]) + '</small></div>';
      });
      html += '</div>';
      if (base.sources && base.sources.length) {
        html += '<div class="hint" style="margin-top:10px">المصادر: ' + base.sources.map(esc).join(' · ') + '</div>';
      }
      html += '</div>';
    }
    if (notes.length) {
      html += '<div class="card st-block"><div class="st-bh">ملاحظات على الأسماء (' + notes.length + ')</div>';
      notes.forEach(function (n) {
        html += '<div class="st-nitem"><b>' + esc(n.key) + '</b><small>' + esc(n.text) + '</small></div>';
      });
      html += '</div>';
    }
    return html;
  }

  function headerHTML() {
    var c = counts();
    return '<div class="card st-head"><b>' + esc(base ? base.title : 'الهيكل التنظيمي') + '</b>' +
      '<small>' + esc(base ? base.hospital : '') + '</small>' +
      '<div class="st-cov"><div><b>' + c.posts + '</b><small>وظيفة</small></div>' +
      '<div><b>' + c.filled + '</b><small>باسمها</small></div>' +
      '<div><b>' + c.vacant + '</b><small>شاغرة</small></div></div></div>';
  }

  function editorHTML() {
    var list = nodes();
    var isNew = !!state.addParent;
    var n = null, parent = null;
    if (isNew) {
      parent = list.filter(function (x) { return x.id === state.addParent; })[0] || null;
      n = { id: '', title: '', holder: '', department: (parent && parent.department) || '', note: '', type: 'post' };
    } else {
      n = list.filter(function (x) { return x.id === state.editId; })[0] || null;
    }
    if (!n) return '';
    var ds = departments();
    var opts = ['<option value="">بدون قسم</option>'].concat(ds.map(function (d) {
      return '<option' + (d === n.department ? ' selected' : '') + '>' + esc(d) + '</option>';
    })).join('');
    var html = '<div class="card st-block"><div class="st-bh">' + (isNew ? 'ضيف وظيفة' : 'تعديل: ' + esc(n.title)) + '</div>';
    if (isNew && parent) html += '<div class="hint">هتتضاف تحت: ' + esc(parent.title) + '</div>';
    html += '<div class="fld"><label>الوظيفة</label><input id="st-f-title" type="text" value="' + esc(n.title) + '" autocomplete="off"></div>';
    if (n.type !== 'group') {
      html += '<div class="fld"><label>الاسم (سيبه فاضي لو شاغرة)</label><input id="st-f-holder" type="text" value="' + esc(n.holder || '') + '" autocomplete="off"></div>';
      html += '<div class="fld"><label>القسم</label><select id="st-f-dept">' + opts + '</select></div>';
    }
    html += '<div class="fld"><label>ملاحظة (اختياري)</label><textarea id="st-f-note" rows="3">' + esc(n.note || '') + '</textarea></div>';
    html += '<div class="tr-two"><button class="btn btn-primary" type="button" data-st-save="1">حفظ</button>' +
      '<button class="btn" type="button" data-st-cancel="1">إلغاء</button></div>';
    if (!isNew) html += '<button class="st-del" type="button" data-st-delnode="' + esc(n.id) + '">امسح الوظيفة دي من الهيكل</button>';
    html += '</div>';
    return html;
  }

  /* ترحيل مرة واحدة لكل جهاز: لو الشجرة المحفوظة ناقصة عن الأصل، تترجع كلها من الملف الرسمي */
  var BUILD = '202612130930';
  function migrate() {
    var key = 'structure_mig_' + BUILD;
    var done = null;
    try { done = IPCStore.getBlob ? IPCStore.getBlob(key) : null; } catch (e) { done = null; }
    if (done && done.done) return false;
    var shipped = (base && base.nodes ? base.nodes : []).filter(function (n) { return !n.archived; }).length;
    var live = nodes().length;
    var replaced = false;
    if (shipped && live < shipped) {
      edits = { holders: {}, titles: {}, depts: {}, notes: {}, addNodes: [], delIds: [], addDepts: [], delDepts: [], unarchive: [] };
      save();
      replaced = true;
    }
    try { if (IPCStore.setBlob) IPCStore.setBlob(key, { done: true, at: Date.now(), replaced: replaced }); } catch (e) {}
    return replaced;
  }

  function descendants(id) {
    var list = nodes(), out = [];
    (function walk(pid) {
      list.filter(function (n) { return n.parent_id === pid; }).forEach(function (n) { out.push(n); walk(n.id); });
    })(id);
    return out;
  }

  function editCount() {
    var n = 0;
    ['holders', 'titles', 'depts', 'notes'].forEach(function (k) {
      Object.keys(edits[k] || {}).forEach(function (id) {
        var v = edits[k][id];
        if (k === 'holders' ? v : (v !== '' && v != null)) n++;
      });
    });
    return n + edits.addNodes.length + edits.delIds.length + edits.addDepts.length + edits.delDepts.length;
  }

  function resetHTML() {
    var c = counts(), n = editCount();
    return '<div class="card st-block"><div class="st-bh">استرجاع</div>' +
      '<div class="hint">يرجّع الهيكل زي ما نزل من الأصل (' + (base.nodes || []).length + ' عقدة: 29 وظيفة و3 مجموعات)، وبيشيل أي تعديل عملته في الشجرة.' +
      (n ? ' عندك دلوقتي ' + n + ' تعديل.' : '') + ' السجلات والتدريب مش هيتأثروا.</div>' +
      '<button class="st-reset" type="button" data-st-reset="1">رجّع الهيكل الأصلي</button></div>';
  }

  function resetTree() {
    var n = editCount();
    var added = edits.addNodes.length;
    var msg = 'هيرجع الهيكل زي ما نزل من الأصل (' + (base.nodes || []).length + ' عقدة: 29 وظيفة و3 مجموعات).';
    if (n) {
      msg += '\n\nكل تعديلاتك على الشجرة هتتشال' + (added ? '، ومنها ' + added + ' وظيفة ضفتها بنفسك' : '') + '.';
    }
    msg += '\n\nالسجلات والتدريب والاستبيانات مش هيتأثروا. نكمل؟';
    if (!window.confirm(msg)) return;
    edits = { holders: {}, titles: {}, depts: {}, notes: {}, addNodes: [], delIds: [], addDepts: [], delDepts: [], unarchive: [] };
    state.editId = null; state.addParent = null; state.openNotes = {};
    save();
    render();
    toast('الهيكل رجع زي الأصل');
  }

  function render() {
    var root = $('stRoot');
    if (!root) return;
    if (loadErr) { root.innerHTML = '<div class="card st-block">' + esc(loadErr) + '</div>'; return; }
    if (!base) { root.innerHTML = '<div class="card st-block">بيتحمّل…</div>'; return; }
    var html = '';
    if (state.banner) html += '<div class="st-banner">' + esc(state.banner) + '</div>';
    if (state.editId || state.addParent) html += editorHTML();
    html += headerHTML() + treeHTML() + deptsHTML() + notesHTML() + resetHTML();
    root.innerHTML = html;
  }

  /* ===== التعديل ===== */
  function saveEditor() {
    var title = ($('st-f-title') || {}).value || '';
    title = title.trim();
    if (!title) { toast('اكتب اسم الوظيفة'); return; }
    var holderEl = $('st-f-holder'), deptEl = $('st-f-dept'), noteEl = $('st-f-note');
    var holder = holderEl ? holderEl.value.trim() : '';
    var dept = deptEl ? deptEl.value : '';
    var note = noteEl ? noteEl.value.trim() : '';

    if (state.addParent) {
      var list = nodes();
      var parent = list.filter(function (x) { return x.id === state.addParent; })[0] || null;
      edits.addNodes.push({
        id: uid(), parent_id: state.addParent, level: parent ? (parent.level || 0) + 1 : 0,
        type: 'post', title: title, holder: holder || null, vacant: !holder,
        unconfirmed: false, disputed: false, note: note, department: dept || null, order: 500
      });
      state.addParent = null;
      save(); render(); toast('الوظيفة اتضافت');
      return;
    }
    var id = state.editId;
    var added = edits.addNodes.filter(function (x) { return x.id === id; })[0];
    if (added) {
      added.title = title; added.holder = holder || null; added.vacant = !holder;
      added.department = dept || null; added.note = note;
    } else {
      edits.titles[id] = title;
      edits.holders[id] = holder || null;
      edits.depts[id] = dept;
      edits.notes[id] = note;
    }
    state.editId = null;
    save(); render(); toast('اتحفظ');
  }

  function delNode(id) {
    var added = edits.addNodes.filter(function (x) { return x.id === id; })[0];
    if (added) edits.addNodes = edits.addNodes.filter(function (x) { return x.id !== id; });
    else if (edits.delIds.indexOf(id) < 0) edits.delIds.push(id);
    /* الوظايف اللي تحته تتشال معاه */
    var list = nodes();
    list.filter(function (n) { return n.parent_id === id; }).forEach(function (n) { delNode(n.id); });
    state.editId = null;
    save(); render();
  }

  function toast(m) {
    var t = $('toast');
    if (!t) return;
    t.textContent = m;
    t.classList.add('on');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { t.classList.remove('on'); }, 2200);
  }

  function bind() {
    var root = $('stRoot');
    if (!root || root._bound) return;
    root._bound = true;
    root.addEventListener('click', function (e) {
      var el = e.target.closest('[data-st-node],[data-st-add],[data-st-note],[data-st-save],[data-st-cancel],[data-st-delnode],[data-st-adddept],[data-st-deldept],[data-st-reset],[data-st-unarchive]');
      if (!el) return;
      if (el.hasAttribute('data-st-reset')) { resetTree(); return; }
      if (el.hasAttribute('data-st-unarchive')) {
        var ua = el.getAttribute('data-st-unarchive');
        if (edits.unarchive.indexOf(ua) < 0) edits.unarchive.push(ua);
        save(); render(); toast('الوظيفة رجعت للشجرة');
        return;
      }
      if (el.hasAttribute('data-st-node')) { state.editId = el.getAttribute('data-st-node'); state.addParent = null; render(); window.scrollTo(0, 0); return; }
      if (el.hasAttribute('data-st-add')) { state.addParent = el.getAttribute('data-st-add'); state.editId = null; render(); window.scrollTo(0, 0); return; }
      if (el.hasAttribute('data-st-note')) { var k = el.getAttribute('data-st-note'); state.openNotes[k] = !state.openNotes[k]; render(); return; }
      if (el.hasAttribute('data-st-save')) { saveEditor(); return; }
      if (el.hasAttribute('data-st-cancel')) { state.editId = null; state.addParent = null; render(); return; }
      if (el.hasAttribute('data-st-delnode')) {
        var id = el.getAttribute('data-st-delnode');
        var below = descendants(id).length;
        var q = below
          ? 'هتتشال الوظيفة دي و' + below + ' عقدة تحتها. نكمل؟'
          : 'تمسح الوظيفة دي؟';
        if (window.confirm(q)) delNode(id);
        return;
      }
      if (el.hasAttribute('data-st-adddept')) {
        var inp = $('st-newdept'), v = inp ? inp.value.trim() : '';
        if (!v) { toast('اكتب اسم القسم'); return; }
        if (edits.delDepts.indexOf(v) >= 0) edits.delDepts = edits.delDepts.filter(function (x) { return x !== v; });
        if (edits.addDepts.indexOf(v) < 0 && departments().indexOf(v) < 0) edits.addDepts.push(v);
        save(); render(); toast('القسم اتضاف');
        return;
      }
      if (el.hasAttribute('data-st-deldept')) {
        var d = el.getAttribute('data-st-deldept');
        edits.addDepts = edits.addDepts.filter(function (x) { return x !== d; });
        if (edits.delDepts.indexOf(d) < 0) edits.delDepts.push(d);
        save(); render(); toast('القسم اتشال من القايمة');
        return;
      }
    });
  }

  function injectCSS() {
    if ($('st-style')) return;
    var st = document.createElement('style');
    st.id = 'st-style';
    st.textContent = [
      '.st-head{padding:13px 14px;margin-bottom:10px}',
      '.st-head b{display:block;font-size:15px}',
      '.st-head small{display:block;font-size:11px;color:var(--muted);margin-top:2px}',
      '.st-cov{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;text-align:center;margin-top:11px}',
      '.st-cov b{display:block;font-size:19px;font-weight:800;color:var(--teal-d)}',
      '.st-cov small{display:block;font-size:10px;color:var(--muted)}',
      '.st-tree{display:grid;gap:6px;margin-bottom:10px}',
      '.st-row{display:flex;align-items:stretch;gap:6px}',
      '.st-main{flex:1;min-width:0;text-align:right;background:var(--card);border:1px solid var(--line);border-radius:13px;padding:10px 12px;min-height:56px;display:flex;flex-direction:column;justify-content:center;gap:4px}',
      '.st-group .st-main{background:var(--teal-soft);border-color:#cfe4ea}',
      '.st-group .st-t{font-weight:800;color:var(--teal-d)}',
      '.st-t{font-size:13px;font-weight:600;line-height:1.4}',
      '.st-t small{display:block;font-size:10.5px;color:var(--muted);font-weight:400;margin-top:2px}',
      '.st-marks{display:flex;flex-wrap:wrap;gap:4px}',
      '.st-badge{font-size:9.5px;font-weight:800;padding:2px 7px;border-radius:99px;white-space:nowrap}',
      '.st-vac{background:#fff3d6;color:#8a5b06}',
      '.st-unc{background:#eef2ff;color:#3c4ea8}',
      '.st-dis{background:#fdeceb;color:var(--red)}',
      '.st-add{background:#e6f4ec;color:var(--green)}',
      '.st-plus{width:42px;flex:none;border:1px solid var(--line);background:var(--card);border-radius:13px;font-size:17px;color:var(--teal-d);font-weight:700}',
      '.st-note{font-size:10.5px;color:var(--muted);line-height:1.7;background:#f7fafb;border-radius:9px;padding:7px 9px;margin:2px 0 4px}',
      '.st-note.clamp{display:block;max-height:50px;overflow:hidden}',
      '.st-notewrap{margin:2px 0 4px}',
      '.st-nbtn{border:0;background:transparent;color:var(--muted);font-size:10.5px;font-weight:700;padding:2px 0;text-decoration:underline;min-height:48px}',
      '.st-block{padding:13px 14px;margin-bottom:10px}',
      '.st-bh{font-size:12px;font-weight:800;color:var(--teal-d);margin-bottom:9px}',
      '.st-depts{display:grid;gap:5px}',
      '.st-dept{display:flex;align-items:center;gap:8px;font-size:12.5px;padding:7px 0;border-bottom:1px dotted #e6eef2}',
      '.st-dept span:first-child{flex:1}',
      '.st-dept small{display:block;font-size:10px;color:var(--muted);font-weight:400}',
      '.st-x{border:0;background:transparent;color:#a9bcc6;font-size:16px;width:48px;min-height:48px}',
      '.st-legend{display:grid;gap:7px}',
      '.st-lg small{display:block;font-size:10.5px;color:var(--muted);line-height:1.6;margin-top:3px}',
      '.st-nitem{padding:8px 0;border-bottom:1px dotted #e6eef2}',
      '.st-nitem b{display:block;font-size:12.5px}',
      '.st-nitem small{display:block;font-size:10.5px;color:var(--muted);line-height:1.7;margin-top:3px}',
      '.st-del{width:100%;margin-top:10px;border:1px solid #e3a9a4;background:#fdeceb;color:var(--red);border-radius:11px;padding:11px;font-size:12.5px;font-weight:700}',
      '.st-banner{background:#e6f4ec;border:1px solid #8fcfae;color:#0f5132;border-radius:12px;padding:10px 12px;font-size:11.5px;line-height:1.7;font-weight:700;margin-bottom:10px}',
      '.st-reset{width:100%;margin-top:10px;min-height:48px;border:1px solid var(--line);background:#f8fbfc;color:var(--ink);border-radius:12px;padding:11px;font-size:13px;font-weight:700}',
      '.st-arch{display:flex;align-items:center;gap:8px;background:#fff9ec;border:1px dashed #e8cf9a;border-radius:10px;padding:8px 10px;margin:2px 0 4px}',
      '.st-arch span{flex:1;font-size:11px;color:#8a5b06;line-height:1.6}',
      '.st-arch b{font-size:12px}',
      '.st-arch small{display:block;font-size:10px;color:#8a5b06;opacity:.85;margin-top:2px}',
      '.st-back{flex:none;border:1px solid #e8cf9a;background:#fff;color:#8a5b06;border-radius:9px;padding:7px 12px;font-size:11.5px;font-weight:800;min-height:48px}'
    ].join('');
    document.head.appendChild(st);
  }

  return {
    open: function () {
      injectCSS();
      load();
      bind();
      var go = function () {
        var replaced = migrate();
        if (replaced) {
          var c = counts();
          state.banner = 'الهيكل اترجع من الملف الرسمي للمستشفى (' + c.posts + ' وظيفة). أي تعديل كان في الشجرة اتشال، والسجلات والتدريب زي ما هي.';
        }
        render();
      };
      if (base) go();
      else { render(); loadBase().then(go); }
    }
  };
})();
