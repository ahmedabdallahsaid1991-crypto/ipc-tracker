/* IPC tracker — طبقة البيانات (محلي أولاً)
   كل حاجة بتتخزن على الجهاز (localStorage). مفيش شبكة هنا خالص.
   عشان نضيف المزامنة مع السحابة بعدين: نضيف ملف firebase-sync.js جنب الملف ده،
   وهو بينادي IPCStore.setAdapter({push, pull}) — من غير أي تغيير في الشاشات. */
window.IPCStore = (function () {
  'use strict';

  var KEY = 'ipc_tracker_v1';        // كل السجلات
  var DKEY = 'ipc_tracker_draft_v1'; // الملاحظة اللي بتتكتب دلوقتي
  var SKEY = 'ipc_tracker_settings_v1';
  var mem = null;
  var listeners = [];

  function uid(p) {
    return (p || 'r') + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function read() {
    if (mem) return mem;
    try { mem = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { mem = null; }
    if (!mem || !Array.isArray(mem.records)) mem = { version: 1, deviceId: uid('d'), records: [] };
    if (!mem.deviceId) mem.deviceId = uid('d');
    return mem;
  }

  function flush() {
    try { localStorage.setItem(KEY, JSON.stringify(read())); } catch (e) {}
    emit();
  }

  function emit() {
    for (var i = 0; i < listeners.length; i++) { try { listeners[i](); } catch (e) {} }
  }

  function cmp(a, b) {
    var da = a.date || '', db = b.date || '';
    if (da !== db) return db < da ? -1 : 1;
    var sa = a.start || '', sb = b.start || '';
    if (sa !== sb) return sb < sa ? -1 : 1;
    return (b.createdAt || 0) - (a.createdAt || 0);
  }

  function list() {
    return read().records.filter(function (r) { return !r.deleted; }).sort(cmp);
  }

  function get(id) {
    var rs = read().records;
    for (var i = 0; i < rs.length; i++) if (rs[i].id === id) return rs[i];
    return null;
  }

  function save(rec) {
    var st = read();
    var now = Date.now();
    var copy = JSON.parse(JSON.stringify(rec));
    copy.updatedAt = now;
    if (!copy.createdAt) copy.createdAt = now;
    copy.sync = { state: 'local', rev: (copy.sync && copy.sync.rev ? copy.sync.rev + 1 : 1), syncedAt: null };
    var found = -1;
    for (var i = 0; i < st.records.length; i++) if (st.records[i].id === copy.id) { found = i; break; }
    if (found >= 0) st.records[found] = copy; else st.records.push(copy);
    flush();
    return copy;
  }

  /* الحذف بيحط علامة (tombstone) مش بيمسح الصف، عشان المزامنة بعدين تعرف تنقل الحذف */
  function remove(id) {
    var r = get(id);
    if (!r) return false;
    r.deleted = true;
    r.updatedAt = Date.now();
    r.sync = { state: 'local', rev: (r.sync && r.sync.rev ? r.sync.rev + 1 : 1), syncedAt: null };
    flush();
    return true;
  }

  function settings() {
    try { return JSON.parse(localStorage.getItem(SKEY) || '{}') || {}; } catch (e) { return {}; }
  }

  function saveSettings(patch) {
    var s = settings();
    for (var k in patch) if (Object.prototype.hasOwnProperty.call(patch, k)) s[k] = patch[k];
    try { localStorage.setItem(SKEY, JSON.stringify(s)); } catch (e) {}
    return s;
  }

  function getDraft() {
    try { return JSON.parse(localStorage.getItem(DKEY) || 'null'); } catch (e) { return null; }
  }
  function setDraft(d) {
    try { d ? localStorage.setItem(DKEY, JSON.stringify(d)) : localStorage.removeItem(DKEY); } catch (e) {}
  }
  function clearDraft() { try { localStorage.removeItem(DKEY); } catch (e) {} }

  function exportJSON() {
    return JSON.stringify({ app: 'ipc-tracker', version: 1, exportedAt: new Date().toISOString(), records: list() }, null, 2);
  }

  /* الاستيراد بيدمج بالسجلات الموجودة: نفس المعرف ونسخة أحدث بتغلب، والباقي بيتضاف */
  function importJSON(text) {
    var data;
    try { data = JSON.parse(text); } catch (e) { return { ok: false, error: 'الملف مش JSON صالح' }; }
    var recs = data && Array.isArray(data.records) ? data.records : (Array.isArray(data) ? data : null);
    if (!recs) return { ok: false, error: 'الملف مفيهوش سجلات' };
    var st = read(), added = 0, updated = 0;
    recs.forEach(function (r) {
      if (!r || !r.id || !Array.isArray(r.opportunities)) return;
      var i = -1;
      for (var j = 0; j < st.records.length; j++) if (st.records[j].id === r.id) { i = j; break; }
      if (i < 0) { st.records.push(r); added++; }
      else if ((r.updatedAt || 0) > (st.records[i].updatedAt || 0)) { st.records[i] = r; updated++; }
    });
    flush();
    return { ok: true, added: added, updated: updated };
  }

  /* ===== مخزن عام لموديولات تانية (التدريب مثلاً) ===== */
  function getBlob(key) {
    try { return JSON.parse(localStorage.getItem('ipc_blob_' + key) || 'null'); } catch (e) { return null; }
  }
  function setBlob(key, val) {
    try { localStorage.setItem('ipc_blob_' + key, JSON.stringify(val)); } catch (e) {}
    return true;
  }

  function onChange(fn) {
    listeners.push(fn);
    return function () {
      var i = listeners.indexOf(fn);
      if (i >= 0) listeners.splice(i, 1);
    };
  }

  /* ===== نقطة الوصل للسحابة (فاضية دلوقتي بالعمد) =====
     adapter = { push: function(changes){return Promise}, pull: function(since){return Promise<records[]>} }
     المزامنة لما تيجي: firebase-sync.js بينادي IPCStore.setAdapter(adapter) وخلاص. */
  var adapter = null;

  function setAdapter(a) { adapter = a; }

  function pendingChanges() {
    return read().records.filter(function (r) { return !r.sync || r.sync.state !== 'synced'; });
  }

  function applyRemote(recs) {
    if (!Array.isArray(recs) || !recs.length) return { merged: 0 };
    var st = read(), merged = 0;
    recs.forEach(function (r) {
      if (!r || !r.id) return;
      var i = -1;
      for (var j = 0; j < st.records.length; j++) if (st.records[j].id === r.id) { i = j; break; }
      if (i < 0) { r.sync = { state: 'synced', rev: (r.sync && r.sync.rev) || 1, syncedAt: Date.now() }; st.records.push(r); merged++; }
      else if ((r.updatedAt || 0) > (st.records[i].updatedAt || 0)) {
        r.sync = { state: 'synced', rev: (r.sync && r.sync.rev) || 1, syncedAt: Date.now() };
        st.records[i] = r; merged++;
      }
    });
    flush();
    return { merged: merged };
  }

  function syncNow() {
    if (!adapter) return Promise.resolve({ ok: false, reason: 'no-adapter' });
    var changes = pendingChanges();
    return Promise.resolve(adapter.push(changes)).then(function () {
      changes.forEach(function (c) {
        var r = get(c.id);
        if (r && r.sync) { r.sync.state = 'synced'; r.sync.syncedAt = Date.now(); }
      });
      flush();
      return adapter.pull ? adapter.pull(null) : [];
    }).then(function (remote) {
      if (Array.isArray(remote)) applyRemote(remote);
      return { ok: true, pushed: changes.length };
    }).catch(function (e) {
      return { ok: false, reason: (e && e.message) || 'error' };
    });
  }

  return {
    deviceId: function () { return read().deviceId; },
    list: list,
    get: get,
    save: save,
    remove: remove,
    settings: settings,
    saveSettings: saveSettings,
    getDraft: getDraft,
    setDraft: setDraft,
    clearDraft: clearDraft,
    exportJSON: exportJSON,
    importJSON: importJSON,
    onChange: onChange,
    getBlob: getBlob,
    setBlob: setBlob,
    setAdapter: setAdapter,
    pendingChanges: pendingChanges,
    applyRemote: applyRemote,
    syncNow: syncNow
  };
})();

/* ===== ترتيب عرض الاختيارات =====
   خلط ثابت لكل سؤال (مبني على id السؤال) عشان الإجابة الصح ما تتوقعش من مكانها،
   ونفس الترتيب بيظهر في التدريب والامتحان الورقي وورقة الإجابة والامتحان الإلكتروني.
   البيانات المخزنة ومفتاح الإجابة ما بيتغيروش — الترتيب للعرض بس.
   أي سؤال اختياراته بتشير لمكان اختيار تاني (كل ما سبق، أ و ب، 1 أو 2) بيتعرض زي ما هو. */
window.IPCShuffle = (function () {
  'use strict';
  var POS = /كل ما سبق|كل ما ذكر|كل مما سبق|جميع ما سبق|كل الاجابات|كل الإجابات|لا شيء مم|لا شئ مم|(^|[\s(])(أ|ب|ج|د|هـ)\s*(و|,|،|أو)\s*(أ|ب|ج|د|هـ)|(^|\s)[1-4]\s*(و|أو|,|،)\s*[1-4](\s|$)/;
  function hash(s) {
    var h = 2166136261;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return h >>> 0;
  }
  function rnd(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function identity(n) { var o = []; for (var i = 0; i < n; i++) o.push(i); return o; }
  function refersToPosition(options) {
    if (!options || options.length < 3) return true;
    for (var i = 0; i < options.length; i++) if (POS.test(String(options[i] || ''))) return true;
    return false;
  }
  function order(id, options, fixed) {
    var n = options ? options.length : 0;
    var base = identity(n);
    if (fixed || refersToPosition(options)) return base;
    var r = rnd(hash(String(id || '')));
    for (var j = n - 1; j > 0; j--) { var k = Math.floor(r() * (j + 1)); var t = base[j]; base[j] = base[k]; base[k] = t; }
    var same = true;
    for (var m = 0; m < n; m++) if (base[m] !== m) { same = false; break; }
    if (same && n > 1) { var t2 = base[0]; base[0] = base[1]; base[1] = t2; }
    return base;
  }
  function posOf(ord, idx) { var p = (ord || []).indexOf(idx); return p < 0 ? idx : p; }
  return { order: order, posOf: posOf, refersToPosition: refersToPosition, identity: identity };
})();
