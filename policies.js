/* IPC tracker — «السياسات»: نصوص السياسات جوه التطبيق، والمشرف بس هو اللي يعدّل.
   كل حفظ بيعمل نسخة جديدة (v1, v2, ...) والنسخ القديمة بتتحفظ ويمكن الرجوع لأي واحدة.
   كل حاجة على الجهاز (IPCStore). اللي مش مشرف بيقرأ بس. */
window.IPCPolicies = (function () {
  'use strict';

  var data = { items: [] };
  var state = { view: 'list', id: null, draft: null, err: '' };

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function uid() { return 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function now() { return new Date().toISOString(); }
  function dmy(iso) { var p = String(iso || '').slice(0, 10).split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : ''; }
  function admin() { try { return !!(window.IPCAdmin && IPCAdmin.isAdmin && IPCAdmin.isAdmin()); } catch (e) { return false; } }

  function load() {
    var d = null;
    try { d = IPCStore.getBlob ? IPCStore.getBlob('policies') : null; } catch (e) { d = null; }
    data = d && Array.isArray(d.items) ? d : { items: [] };
  }
  function save() { try { if (IPCStore.setBlob) IPCStore.setBlob('policies', data); } catch (e) {} }
  function item(id) { for (var i = 0; i < data.items.length; i++) if (data.items[i].id === id) return data.items[i]; return null; }

  function injectCSS() {
    if ($('polCss')) return;
    var st = document.createElement('style');
    st.id = 'polCss';
    st.textContent = [
      '.pl-row{display:flex;align-items:center;gap:9px;background:#fff;border:1px solid var(--line);border-radius:12px;padding:11px 12px;margin-bottom:7px}',
      '.pl-r1{flex:1;min-width:0}',
      '.pl-r1 b{display:block;font-size:13.5px;line-height:1.5;color:var(--ink);overflow-wrap:anywhere}',
      '.pl-r1 small{display:block;font-size:11px;color:var(--muted);margin-top:3px}',
      '.pl-btn{flex:0 0 auto;min-width:62px;min-height:48px;display:flex;align-items:center;justify-content:center;border:1px solid var(--teal);border-radius:11px;color:var(--teal-d);background:#f2f8fa;font-size:12.5px;font-weight:800;font-family:inherit}',
      '.pl-v{display:inline-block;font-size:10.5px;font-weight:800;color:#0b6b5f;background:#e6f4f1;border-radius:7px;padding:2px 7px;margin-inline-start:6px}',
      '.pl-body{white-space:pre-wrap;font-size:13.5px;line-height:2;color:var(--ink);background:#fff;border:1px solid var(--line);border-radius:13px;padding:13px 14px;overflow-wrap:anywhere}',
      '.pl-in{width:100%;border:1px solid var(--line);border-radius:11px;padding:11px 12px;font-size:13.5px;font-family:inherit;background:#fff;color:var(--ink)}',
      '.pl-ta{width:100%;min-height:240px;border:1px solid var(--line);border-radius:12px;padding:12px;font-size:13.5px;line-height:2;font-family:inherit;background:#fff;color:var(--ink);resize:vertical}',
      '.pl-lbl{display:block;font-size:12px;font-weight:700;color:var(--teal-d);margin:10px 2px 6px}',
      '.pl-note{font-size:11.5px;line-height:1.8;color:var(--muted);background:#f6f8f9;border-radius:11px;padding:10px 11px;margin-top:10px}',
      '.pl-warn{font-size:12px;line-height:1.8;color:#8a5a00;background:#fff7e6;border:1px solid #f0dcae;border-radius:11px;padding:10px 11px;margin-bottom:10px}'
    ].join('');
    document.head.appendChild(st);
  }

  function listView() {
    var isAd = admin();
    var h = '<div class="card rn-block" style="padding:13px 14px"><div class="rn-bh">سياسات مكافحة العدوى</div>' +
      '<div class="rn-hint">نصوص السياسات المعتمدة جوه التطبيق، وكل تعديل بيسيب نسخة قديمة محفوظة.</div></div>';
    if (!isAd) h += '<div class="pl-warn">التعديل للمشرف بس. إنت بتقرأ النسخة المعتمدة الأخيرة.</div>';
    else h += '<button class="btn btn-primary" type="button" data-pl="new" style="width:100%;margin-bottom:10px">سياسة جديدة</button>';
    if (!data.items.length) {
      h += '<div class="hint">مفيش سياسات لسه.' + (isAd ? ' ابدأ بـ«سياسة جديدة».' : '') + '</div>';
    }
    data.items.slice().sort(function (a, b) { return String(b.updatedAt).localeCompare(String(a.updatedAt)); }).forEach(function (it) {
      var v = (it.versions && it.versions.length) ? it.versions[it.versions.length - 1] : null;
      h += '<div class="pl-row"><div class="pl-r1"><b>' + esc(it.title || 'بدون عنوان') +
        '<span class="pl-v">v' + (it.versions ? it.versions.length : 0) + '</span></b>' +
        '<small>آخر تعديل ' + esc(dmy(it.updatedAt)) + (it.updatedBy ? ' · ' + esc(it.updatedBy) : '') + '</small></div>' +
        '<button class="pl-btn" type="button" data-pl="view" data-id="' + esc(it.id) + '">فتح</button></div>';
    });
    h += '<div class="pl-note">النسخ بتتحفظ على الجهاز ده. لو أكتر من مشرف بيعدّلوا، كل واحد عنده نسخه؛ المزامنة بين الأجهزة مش مفعّلة بعد.</div>';
    return h;
  }

  function viewView() {
    var it = item(state.id);
    if (!it) return '<div class="card rn-block">السياسة مش موجودة.</div>';
    var v = it.versions && it.versions.length ? it.versions[it.versions.length - 1] : { body: '', at: it.updatedAt, by: it.updatedBy };
    var h = '<button class="back" type="button" data-pl="back" style="padding:6px 0">→ رجوع</button>';
    h += '<div class="card rn-block" style="padding:13px 14px"><div class="rn-bh">' + esc(it.title) +
      '<span class="pl-v">v' + (it.versions ? it.versions.length : 0) + '</span></div>' +
      '<div class="rn-hint">آخر تعديل ' + esc(dmy(v.at || it.updatedAt)) + (v.by ? ' · ' + esc(v.by) : '') + '</div></div>';
    h += '<div class="pl-body">' + (v.body ? esc(v.body) : '<span style="color:var(--muted)">النص فاضي لسه.</span>') + '</div>';
    h += '<div class="rn-two" style="margin-top:10px">';
    if (admin()) h += '<button class="btn btn-primary" type="button" data-pl="edit" data-id="' + esc(it.id) + '">تعديل</button>';
    h += '<button class="btn" type="button" data-pl="hist" data-id="' + esc(it.id) + '">النسخ (' + (it.versions ? it.versions.length : 0) + ')</button></div>';
    return h;
  }

  function editView() {
    var it = state.id ? item(state.id) : null;
    var v = it && it.versions && it.versions.length ? it.versions[it.versions.length - 1] : { body: '' };
    var d = state.draft || { title: it ? it.title : '', body: v.body || '' };
    var h = '<button class="back" type="button" data-pl="back" style="padding:6px 0">→ رجوع</button>';
    h += '<div class="card rn-block" style="padding:13px 14px"><div class="rn-bh">' + (it ? 'تعديل سياسة' : 'سياسة جديدة') + '</div>' +
      '<div class="rn-hint">الحفظ بيعمل نسخة جديدة. النسخة القديمة مش بتتمسح.</div></div>';
    if (state.err) h += '<div class="pl-warn">' + esc(state.err) + '</div>';
    h += '<div class="card rn-block" style="padding:12px 13px">' +
      '<label class="pl-lbl" for="plT">عنوان السياسة</label>' +
      '<input id="plT" class="pl-in" value="' + esc(d.title) + '" placeholder="مثال: سياسة نظافة الأيدي" autocomplete="off">' +
      '<label class="pl-lbl" for="plB">النص</label>' +
      '<textarea id="plB" class="pl-ta" placeholder="اكتب نص السياسة هنا">' + esc(d.body) + '</textarea>' +
      '<div class="rn-two" style="margin-top:10px"><button class="btn btn-primary" type="button" data-pl="save" data-id="' + esc(it ? it.id : '') + '">حفظ نسخة</button>' +
      '<button class="btn" type="button" data-pl="back">إلغاء</button></div></div>';
    return h;
  }

  function histView() {
    var it = item(state.id);
    if (!it) return '<div class="card rn-block">السياسة مش موجودة.</div>';
    var h = '<button class="back" type="button" data-pl="view" data-id="' + esc(it.id) + '" style="padding:6px 0">→ رجوع للسياسة</button>';
    h += '<div class="card rn-block" style="padding:13px 14px"><div class="rn-bh">نسخ «' + esc(it.title) + '»</div>' +
      '<div class="rn-hint">الأحدث فوق. الرجوع لنسخة قديمة بيعمل نسخة جديدة بنصها، مش بيمسح اللي بعدها.</div></div>';
    var vs = (it.versions || []).slice().reverse();
    if (!vs.length) h += '<div class="hint">مفيش نسخ.</div>';
    vs.forEach(function (v, i) {
      var n = vs.length - i;
      h += '<div class="pl-row"><div class="pl-r1"><b>نسخة v' + n + '</b><small>' + esc(dmy(v.at)) + (v.by ? ' · ' + esc(v.by) : '') + ' · ' + (v.body ? v.body.length + ' حرف' : 'فاضية') + '</small></div>' +
        '<button class="pl-btn" type="button" data-pl="vopen" data-id="' + esc(it.id) + '" data-n="' + n + '">عرض</button></div>';
    });
    return h;
  }

  function vopenView() {
    var it = item(state.id);
    if (!it || !it.versions) return '<div class="card rn-block">النسخة مش موجودة.</div>';
    var n = Number(state.vn), v = it.versions[n - 1];
    if (!v) return '<div class="card rn-block">النسخة مش موجودة.</div>';
    var h = '<button class="back" type="button" data-pl="hist" data-id="' + esc(it.id) + '" style="padding:6px 0">→ رجوع للنسخ</button>';
    h += '<div class="card rn-block" style="padding:13px 14px"><div class="rn-bh">' + esc(it.title) + '<span class="pl-v">v' + n + '</span></div>' +
      '<div class="rn-hint">' + esc(dmy(v.at)) + (v.by ? ' · ' + esc(v.by) : '') + '</div></div>';
    h += '<div class="pl-body">' + (v.body ? esc(v.body) : '<span style="color:var(--muted)">فاضية.</span>') + '</div>';
    if (admin()) h += '<button class="btn btn-primary" type="button" data-pl="restore" data-id="' + esc(it.id) + '" data-n="' + n + '" style="width:100%;margin-top:10px">رجّع النسخة دي</button>';
    return h;
  }

  function render() {
    var root = $('polRoot');
    if (!root) return;
    var h = '';
    if (state.view === 'view') h = viewView();
    else if (state.view === 'edit') h = editView();
    else if (state.view === 'hist') h = histView();
    else if (state.view === 'vopen') h = vopenView();
    else h = listView();
    root.innerHTML = h;
  }

  function doSave(id) {
    if (!admin()) { state.err = 'التعديل للمشرف بس.'; render(); return; }
    var t = (($('plT') || {}).value || '').trim();
    var b = (($('plB') || {}).value || '').replace(/\s+$/, '');
    if (!t) { state.err = 'العنوان مطلوب.'; state.draft = { title: t, body: b }; render(); return; }
    if (!b) { state.err = 'نص السياسة مطلوب.'; state.draft = { title: t, body: b }; render(); return; }
    var by = '';
    try { by = (IPCAdmin && IPCAdmin.profile && (IPCAdmin.profile() || {}).name) || ''; } catch (e) { by = ''; }
    var it = id ? item(id) : null;
    if (!it) { it = { id: uid(), title: t, versions: [], updatedAt: now(), updatedBy: by }; data.items.push(it); }
    it.title = t;
    it.versions = it.versions || [];
    it.versions.push({ at: now(), by: by, body: b });
    it.updatedAt = now(); it.updatedBy = by;
    save();
    state.err = ''; state.draft = null; state.view = 'view'; state.id = it.id;
    render(); window.scrollTo(0, 0);
  }

  function bind() {
    var root = $('polRoot');
    if (!root || root._pl) return;
    root._pl = true;
    root.addEventListener('click', function (e) {
      var t = e.target.closest('[data-pl]');
      if (!t) return;
      var a = t.getAttribute('data-pl'), id = t.getAttribute('data-id') || '';
      if (a === 'new') { state.view = 'edit'; state.id = null; state.draft = null; state.err = ''; render(); window.scrollTo(0, 0); return; }
      if (a === 'view') { state.view = 'view'; state.id = id; render(); window.scrollTo(0, 0); return; }
      if (a === 'edit') { state.view = 'edit'; state.id = id; state.draft = null; state.err = ''; render(); window.scrollTo(0, 0); return; }
      if (a === 'hist') { state.view = 'hist'; state.id = id; render(); window.scrollTo(0, 0); return; }
      if (a === 'vopen') { state.view = 'vopen'; state.id = id; state.vn = Number(t.getAttribute('data-n')); render(); window.scrollTo(0, 0); return; }
      if (a === 'back') { state.view = 'list'; state.id = null; state.draft = null; state.err = ''; render(); window.scrollTo(0, 0); return; }
      if (a === 'save') { doSave(id); return; }
      if (a === 'restore') {
        if (!admin()) return;
        var it = item(id); var n = Number(t.getAttribute('data-n'));
        if (!it || !it.versions || !it.versions[n - 1]) return;
        var src = it.versions[n - 1];
        var by = '';
        try { by = (IPCAdmin && IPCAdmin.profile && (IPCAdmin.profile() || {}).name) || ''; } catch (e2) { by = ''; }
        it.versions.push({ at: now(), by: by, body: src.body, restoredFrom: n });
        it.updatedAt = now(); it.updatedBy = by;
        save(); state.view = 'view'; render(); window.scrollTo(0, 0);
      }
    });
  }

  return { open: function () { injectCSS(); load(); bind(); state.view = 'list'; state.id = null; state.draft = null; state.err = ''; render(); } };
})();
