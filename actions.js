/* IPC tracker — «الإجراءات»: سجل واحد لكل إجراء بيطلع من أي ملاحظة.
   كل إجراء: المسؤول، تاريخ الاستحقاق، الحالة (مفتوح / شغال / اتقفل)، وإعادة فحص بتاريخ ومين قفل.
   الحفظ على الجهاز (IPCStore blob 'actions'). أي موديول يقدر يرمي إجراء عبر IPCActions.raise(). */
window.IPCActions = (function () {
  'use strict';

  var data = { items: [] };
  var state = { filter: 'all' };

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function uid() { return 'a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function today() { return new Date().toISOString().slice(0, 10); }
  function dmy(iso) { var p = String(iso || '').slice(0, 10).split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : ''; }
  function toISO(t) {
    var s = String(t || '').trim();
    var m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s);
    if (m) return m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
    return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : '';
  }
  function me() {
    try { var p = (window.IPCAdmin && IPCAdmin.profile) ? (IPCAdmin.profile() || {}) : {}; return p.name || ''; } catch (e) { return ''; }
  }
  function load() {
    var d = null;
    try { d = IPCStore.getBlob ? IPCStore.getBlob('actions') : null; } catch (e) { d = null; }
    data = (d && Array.isArray(d.items)) ? d : { items: [] };
  }
  function save() { try { if (IPCStore.setBlob) IPCStore.setBlob('actions', data); } catch (e) {} }

  function isOverdue(a) { return a.status !== 'closed' && a.dueDate && a.dueDate < today(); }
  function isDueToday(a) { return a.status !== 'closed' && a.dueDate === today(); }
  function stLabel(s) { return s === 'closed' ? 'اتقفل' : (s === 'doing' ? 'شغال' : 'مفتوح'); }

  function raise(p) {
    var a = {
      id: uid(), title: String((p && p.title) || '').trim(), source: String((p && p.source) || '').trim(),
      owner: String((p && p.owner) || '').trim(), dueDate: toISO((p && p.due) || '') || '',
      status: 'open', note: String((p && p.note) || '').trim(),
      createdAt: Date.now(), createdBy: me(), closedAt: '', closedBy: '', recheckDate: ''
    };
    if (!a.title) return null;
    data.items.push(a); save();
    return a;
  }

  function css() {
    if ($('acCss')) return;
    var st = document.createElement('style');
    st.id = 'acCss';
    st.textContent = [
      '.ac-sum{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;text-align:center;padding:12px 13px;margin-bottom:10px}',
      '.ac-sum b{display:block;font-size:19px;font-weight:800;color:var(--teal-d)}',
      '.ac-sum small{display:block;font-size:9.5px;color:var(--muted);line-height:1.3}',
      '.ac-sum .red b{color:#b3261e}.ac-sum .amb b{color:#a8620a}.ac-sum .grn b{color:#1b7a4b}',
      '.ac-row{background:#fff;border:1px solid var(--line);border-radius:12px;padding:11px 12px;margin-bottom:8px}',
      '.ac-h{display:flex;gap:8px;align-items:flex-start}',
      '.ac-t{flex:1;min-width:0}.ac-t b{display:block;font-size:13px;line-height:1.5;color:var(--ink);overflow-wrap:anywhere}',
      '.ac-t small{display:block;font-size:10.5px;color:var(--muted);margin-top:3px;line-height:1.5}',
      '.ac-st{flex:none;font-size:10px;font-weight:800;border-radius:99px;padding:3px 8px;white-space:nowrap}',
      '.ac-st.open{background:#eef3f6;color:#41535e}.ac-st.doing{background:#fff3d6;color:#8a5b06}.ac-st.closed{background:#e6f4ec;color:#0f5132}',
      '.ac-late{background:#fdeceb;color:#9b1c1c}',
      '.ac-btns{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-top:9px}',
      '.ac-btns .btn{min-height:44px;font-size:11.5px;padding:6px 4px}',
      '.ac-close{background:#fff;border:1px solid var(--line);border-radius:11px;padding:10px;margin-top:8px}',
      '.ac-in{width:100%;min-height:44px;border:1px solid var(--line);border-radius:10px;padding:9px 11px;font-size:13px;font-family:inherit;background:#fff;color:var(--ink)}',
      '.ac-lbl{display:block;font-size:11px;color:var(--muted);margin:8px 0 4px;font-weight:700}',
      '.ac-in.bad{border-color:#c0392b;background:#fdeceb}',
      '.ac-err{display:none;font-size:11.5px;font-weight:800;color:#9b1c1c;margin-top:5px}',
      '.ac-empty{padding:16px;text-align:center;color:var(--muted);font-size:12px}'
    ].join('');
    document.head.appendChild(st);
  }

  function counts() {
    var o = { open: 0, doing: 0, late: 0, today: 0, closed: 0 };
    data.items.forEach(function (a) {
      if (a.status === 'closed') { o.closed++; return; }
      if (a.status === 'doing') o.doing++; else o.open++;
      if (isOverdue(a)) o.late++;
      if (isDueToday(a)) o.today++;
    });
    return o;
  }

  function pass(a) {
    var f = state.filter;
    if (f === 'all') return true;
    if (f === 'late') return isOverdue(a);
    if (f === 'today') return isDueToday(a);
    return a.status === f;
  }

  function rowHTML(a) {
    var cls = a.status === 'closed' ? 'closed' : (a.status === 'doing' ? 'doing' : 'open');
    var meta = [];
    if (a.owner) meta.push('المسؤول: ' + a.owner);
    if (a.dueDate) meta.push('الاستحقاق: ' + dmy(a.dueDate) + (isOverdue(a) ? ' (متأخر)' : (isDueToday(a) ? ' (النهاردة)' : '')));
    if (a.source) meta.push('المصدر: ' + a.source);
    if (a.status === 'closed') {
      meta.push('اتقفل ' + (a.closedAt ? dmy(a.closedAt) : '') + (a.closedBy ? ' · ' + a.closedBy : '') + (a.recheckDate ? ' · إعادة فحص ' + dmy(a.recheckDate) : ''));
    }
    var h = '<div class="ac-row"><div class="ac-h"><div class="ac-t"><b>' + esc(a.title) + '</b>' +
      '<small>' + esc(meta.join(' · ')) + '</small></div>' +
      '<span class="ac-st ' + cls + (isOverdue(a) ? ' ac-late' : '') + '">' + (isOverdue(a) ? 'متأخر' : stLabel(a.status)) + '</span></div>';
    if (a.status !== 'closed') {
      h += '<div class="ac-btns">' +
        '<button class="btn' + (a.status === 'doing' ? ' btn-primary' : '') + '" type="button" data-ac-doing="' + a.id + '">شغال</button>' +
        '<button class="btn" type="button" data-ac-close="' + a.id + '">اتقفل</button>' +
        '<button class="btn" type="button" data-ac-del="' + a.id + '" style="border-color:#e3a9a4;color:#9b1c1c;background:#fdeceb">امسح</button></div>';
      if (state.closing === a.id) {
        h += '<div class="ac-close"><div class="ac-lbl">مين قفل الإجراء</div>' +
          '<input class="ac-in" id="ac-by" value="' + esc(me()) + '" autocomplete="off">' +
          '<div class="ac-err" id="ac-by-err">اكتب مين قفل الإجراء</div>' +
          '<div class="ac-lbl">تاريخ إعادة الفحص (اختياري)</div>' +
          '<input class="ac-in" id="ac-re" inputmode="numeric" placeholder="يوم/شهر/سنة">' +
          '<div class="ac-btns" style="grid-template-columns:1fr 1fr"><button class="btn btn-primary" type="button" data-ac-confirm="' + a.id + '">تأكيد الإقفال</button>' +
          '<button class="btn" type="button" data-ac-cancel="1">إلغاء</button></div></div>';
      }
    } else {
      h += '<div class="ac-btns" style="grid-template-columns:1fr 1fr"><button class="btn" type="button" data-ac-reopen="' + a.id + '">رجّعه مفتوح</button>' +
        '<button class="btn" type="button" data-ac-del="' + a.id + '" style="border-color:#e3a9a4;color:#9b1c1c;background:#fdeceb">امسح</button></div>';
    }
    return h + '</div>';
  }

  function render() {
    var root = $('acRoot');
    if (!root) return;
    var c = counts();
    var h = '<div class="card ac-sum">' +
      '<div><b>' + c.open + '</b><small>مفتوح</small></div>' +
      '<div class="amb"><b>' + c.doing + '</b><small>شغال</small></div>' +
      '<div class="red"><b>' + c.late + '</b><small>متأخر</small></div>' +
      '<div class="grn"><b>' + c.closed + '</b><small>اتقفل</small></div></div>';

    var chips = [['all', 'الكل'], ['late', 'متأخر'], ['today', 'مستحق النهاردة'], ['open', 'مفتوح'], ['doing', 'شغال'], ['closed', 'مقفول']];
    h += '<div class="chips" style="margin-bottom:10px">' + chips.map(function (x) {
      return '<button class="chip-btn' + (state.filter === x[0] ? ' on' : '') + '" type="button" data-ac-f="' + x[0] + '">' + x[1] + '</button>';
    }).join('') + '</div>';

    var list = data.items.filter(pass).slice().sort(function (a, b) {
      var ra = a.status === 'closed' ? 1 : 0, rb = b.status === 'closed' ? 1 : 0;
      if (ra !== rb) return ra - rb;
      var da = a.dueDate || '9999', db = b.dueDate || '9999';
      if (da !== db) return da < db ? -1 : 1;
      return b.createdAt - a.createdAt;
    });
    h += '<div class="card" style="padding:12px 13px;margin-bottom:10px"><div class="rn-bh">الإجراءات (' + list.length + ')</div>';
    if (!list.length) h += '<div class="ac-empty">مفيش إجراء في الفلتر ده.</div>';
    else h += list.map(rowHTML).join('');
    h += '</div>';

    h += '<div class="card" style="padding:12px 13px"><div class="rn-bh">إجراء جديد</div>' +
      '<div class="ac-lbl">الإجراء</div><input class="ac-in" id="ac-title" placeholder="اكتب الإجراء المطلوب" autocomplete="off">' +
      '<div class="ac-lbl">المسؤول</div><input class="ac-in" id="ac-owner" placeholder="اسم المسؤول" autocomplete="off">' +
      '<div class="ac-lbl">تاريخ الاستحقاق</div><input class="ac-in" id="ac-due" inputmode="numeric" placeholder="يوم/شهر/سنة">' +
      '<div class="ac-lbl">المصدر (اختياري)</div><input class="ac-in" id="ac-source" placeholder="مثال: مرور يومي — قسم الداخلي" autocomplete="off">' +
      '<button class="btn btn-primary" type="button" data-ac-add="1" style="width:100%;margin-top:10px">ضيف الإجراء</button></div>';
    root.innerHTML = h;
  }

  function bind() {
    var root = $('acRoot');
    if (!root || root._ac) return;
    root._ac = true;
    root.addEventListener('click', function (e) {
      var t = e.target.closest('[data-ac-f],[data-ac-add],[data-ac-doing],[data-ac-close],[data-ac-confirm],[data-ac-cancel],[data-ac-del],[data-ac-reopen]');
      if (!t) return;
      var id = t.getAttribute('data-ac-doing') || t.getAttribute('data-ac-close') || t.getAttribute('data-ac-confirm') || t.getAttribute('data-ac-del') || t.getAttribute('data-ac-reopen');
      var a = null;
      data.items.forEach(function (x) { if (x.id === id) a = x; });
      if (t.hasAttribute('data-ac-f')) { state.filter = t.getAttribute('data-ac-f'); render(); return; }
      if (t.hasAttribute('data-ac-cancel')) { state.closing = null; render(); return; }
      if (t.hasAttribute('data-ac-add')) {
        var title = (($('ac-title') || {}).value || '').trim();
        if (!title) { toast('اكتب الإجراء الأول'); return; }
        raise({
          title: title, owner: (($('ac-owner') || {}).value || '').trim(),
          due: (($('ac-due') || {}).value || '').trim(), source: (($('ac-source') || {}).value || '').trim()
        });
        render(); toast('الإجراء اتضاف');
        return;
      }
      if (!a) return;
      if (t.hasAttribute('data-ac-doing')) { a.status = a.status === 'doing' ? 'open' : 'doing'; save(); render(); return; }
      if (t.hasAttribute('data-ac-close')) { state.closing = a.id; render(); return; }
      if (t.hasAttribute('data-ac-confirm')) {
        var byEl = $('ac-by'), byV = ((byEl || {}).value || '').trim();
        if (!byV) {
          var errEl = $('ac-by-err');
          if (byEl) { byEl.classList.add('bad'); try { byEl.focus(); } catch (e2) {} }
          if (errEl) errEl.style.display = 'block';
          toast('اكتب مين قفل');
          return;
        }
        a.status = 'closed';
        a.closedAt = today();
        a.closedBy = byV;
        a.recheckDate = toISO((($('ac-re') || {}).value || '').trim());
        state.closing = null; save(); render(); toast('الإجراء اتقفل');
        return;
      }
      if (t.hasAttribute('data-ac-reopen')) { a.status = 'open'; a.closedAt = ''; a.closedBy = ''; a.recheckDate = ''; save(); render(); return; }
      if (t.hasAttribute('data-ac-del')) {
        if (!window.confirm('امسح الإجراء ده؟')) return;
        data.items = data.items.filter(function (x) { return x.id !== a.id; });
        save(); render(); toast('الإجراء اتمسح');
        return;
      }
    });
  }

  function toast(m) {
    var t = document.getElementById('toast');
    if (!t) return;
    t.textContent = m; t.classList.add('on');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { t.classList.remove('on'); }, 2200);
  }

  return {
    open: function () { css(); load(); bind(); render(); },
    raise: raise,
    count: function () { load(); return data.items.filter(function (a) { return a.status !== 'closed'; }).length; }
  };
})();
