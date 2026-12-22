/* IPC tracker — طبقة المزامنة (v3.19.118، لسه مش موصولة بالشاشات).
   كل تسجيلة بتتحفظ محليًا الأول، وأي تغيير بيدخل outbox، والمزامنة بتحاول ترفعه لما النت يرجع.
   القراءة دايمًا من الكاش المحلي، فمفيش شاشة بتستنى الشبكة. نفس مشروع Firebase المجاني. */
window.IPCSync = (function () {
  'use strict';
  var OUTBOX = 'syncOutbox', META = 'syncMeta';
  var SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
  var api = { ready: false, online: (typeof navigator === 'undefined' ? true : navigator.onLine) };

  function nowIso() { return new Date().toISOString(); }
  function box() { try { return IPCStore.getBlob(OUTBOX) || { items: [] }; } catch (e) { return { items: [] }; } }
  function saveBox(b) { try { IPCStore.setBlob(OUTBOX, b); } catch (e) {} emit(); }
  function meta() { try { return IPCStore.getBlob(META) || {}; } catch (e) { return {}; } }
  function saveMeta(patch) { try { IPCStore.setBlob(META, Object.assign(meta(), patch || {})); } catch (e) {} emit(); }
  function emit() { try { window.dispatchEvent(new CustomEvent('ipc-sync', { detail: api.status() })); } catch (e) {} }

  api.status = function () {
    var b = box(), m = meta();
    return {
      pending: (b.items || []).length,
      online: !!api.online,
      lastSync: m.lastSync || '',
      lastError: m.lastError || ''
    };
  };

  api.queue = function (kind, record, opts) {
    if (!record || !record.id) throw new Error('record.id مطلوب');
    var b = box();
    b.items = (b.items || []).filter(function (x) { return !(x.kind === kind && x.id === record.id); });
    b.items.push({ kind: kind, id: String(record.id), op: (opts && opts.op) || 'upsert', payload: record, at: nowIso() });
    saveBox(b);
    return b.items.length;
  };

  /* ربط البيانات المحلية بالحساب أول دخول */
  api.claimLocal = function (user, member) {
    if (!user || !member) return Promise.resolve({ claimed: 0 });
    var facilityId = member.facilityId || '', claimed = 0;
    ['surveillance', 'rounds', 'field', 'hygiene', 'training'].forEach(function (key) {
      var blob = null;
      try { blob = IPCStore.getBlob(key); } catch (e) { return; }
      if (!blob || typeof blob !== 'object') return;
      var recs = Array.isArray(blob.cases) ? blob.cases : (Array.isArray(blob.records) ? blob.records : (Array.isArray(blob) ? blob : null));
      if (!recs) return;
      recs.forEach(function (r) {
        if (!r || !r.id || r.ownerUid) return;
        r.ownerUid = user.uid;
        r.facilityId = facilityId;
        r.updatedAt = r.updatedAt || nowIso();
        claimed++;
        api.queue(key, r);
      });
      try { IPCStore.setBlob(key, blob); } catch (e) {}
    });
    saveMeta({ lastClaim: claimed, claimedBy: user.uid });
    return Promise.resolve({ claimed: claimed });
  };

  var fns = null;
  function sdk() {
    if (fns) return Promise.resolve(fns);
    return Promise.all([import(SDK + 'firebase-app.js'), import(SDK + 'firebase-firestore.js')]).then(function (m) {
      var app = m[0].initializeApp(window.IPC_FIREBASE_CONFIG);
      fns = { db: m[1].getFirestore(app), doc: m[1].doc, setDoc: m[1].setDoc, collection: m[1].collection,
              query: m[1].query, where: m[1].where, orderBy: m[1].orderBy, limit: m[1].limit,
              getDocs: m[1].getDocs, serverTimestamp: m[1].serverTimestamp };
      return fns;
    });
  }

  api.flush = function () {
    var b = box();
    if (!b.items || !b.items.length) return Promise.resolve({ pushed: 0 });
    if (!api.online) return Promise.resolve({ pushed: 0, offline: true });
    return sdk().then(function (f) {
      var batch = b.items.slice(), done = [];
      return batch.reduce(function (p, item) {
        return p.then(function () {
          var id = item.kind + '_' + item.id;
          var body = Object.assign({}, item.payload, { kind: item.kind, deleted: !!item.payload.deleted, updatedAt: item.at, serverAt: f.serverTimestamp() });
          return f.setDoc(f.doc(f.db, 'records', id), body, { merge: true }).then(function () { done.push(item); });
        });
      }, Promise.resolve()).then(function () {
        var rest = box().items.filter(function (x) { return done.indexOf(x) < 0; });
        saveBox({ items: rest });
        saveMeta({ lastSync: nowIso(), lastError: '' });
        return { pushed: done.length, left: rest.length };
      }).catch(function (e) {
        saveMeta({ lastError: String(e && e.code || e) });
        return { pushed: done.length, error: String(e && e.code || e) };
      });
    });
  };

  /* العضو: كل تسجيلات منشأته · المشرف: كل المنشآت (من غير فلتر منشأة) */
  api.pull = function (opts) {
    if (!api.online) return Promise.resolve({ pulled: 0, offline: true });
    return sdk().then(function (f) {
      var ref = f.collection(f.db, 'records');
      var fid = (opts && opts.facilityId) || '';
      var q = (opts && opts.allFacilities)
        ? f.query(ref, f.orderBy('updatedAt'), f.limit(1000))
        : f.query(ref, f.where('facilityId', '==', fid), f.orderBy('updatedAt'), f.limit(500));
      return f.getDocs(q).then(function (snap) {
        var out = [];
        snap.forEach(function (d) { out.push(Object.assign({ id: d.id }, d.data())); });
        saveMeta({ lastPull: nowIso(), lastPullCount: out.length });
        return { pulled: out.length, records: out };
      }).catch(function (e) {
        saveMeta({ lastError: String(e && e.code || e) });
        return { pulled: 0, error: String(e && e.code || e) };
      });
    });
  };

  api.start = function (opts) {
    api.ready = true;
    window.addEventListener('online', function () { api.online = true; emit(); api.flush(); });
    window.addEventListener('offline', function () { api.online = false; emit(); });
    setInterval(function () { api.flush(); }, (opts && opts.everyMs) || 60000);
    return api.flush();
  };

  return api;
})();
