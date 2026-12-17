/* IPC tracker — مسح أي سجل محفوظ.
   تأكيد باسم السجل وتاريخه، واللي سجّله أو المشرف بس، ومسح من السيرفر كمان لو كان مرفوع،
   وبعد المسح كل نسبة أو ملخص بيتحسب من السجلات بيتحدث فورًا. */
window.IPCDel = (function () {
  'use strict';

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function norm(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); }
  function dmy(iso) { var p = String(iso || '').slice(0, 10).split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : ''; }
  function me() { try { return ((window.IPCAdmin && IPCAdmin.profile && IPCAdmin.profile()) || {}).name || ''; } catch (e) { return ''; } }
  function isAdmin() { try { return !!(window.IPCAdmin && IPCAdmin.isAdmin && IPCAdmin.isAdmin()); } catch (e) { return false; } }
  function toast(m) { try { if (window.toast) window.toast(m); } catch (e) {} }

  /* اللي سجّل السجل أو المشرف بس */
  function can(it) {
    if (isAdmin()) return true;
    var who = norm(it && it.by), m = norm(me());
    return !!(who && m && who === m);
  }

  function css() {
    if ($('delCss')) return;
    var st = document.createElement('style');
    st.id = 'delCss';
    st.textContent = [
      '.del-btn{border:1px solid #e3a9a4;background:#fdeceb;color:#9b1c1c;border-radius:10px;padding:8px 12px;font-size:12px;font-weight:800;font-family:inherit;min-height:48px;min-width:64px}',
      '.del-wrap{position:fixed;inset:0;background:rgba(16,38,45,.45);z-index:90;display:flex;align-items:center;justify-content:center;padding:18px}',
      '.del-card{background:#fff;border-radius:16px;padding:16px 15px;width:100%;max-width:360px;box-shadow:0 12px 40px rgba(0,0,0,.22)}',
      '.del-t{font-size:15px;font-weight:800;color:#9b1c1c;margin-bottom:9px}',
      '.del-lbl{font-size:13px;font-weight:800;line-height:1.6}',
      '.del-d{font-size:11.5px;color:var(--muted);margin-top:4px}',
      '.del-note{font-size:11px;color:var(--muted);line-height:1.75;margin-top:9px;background:#f7fafb;border-radius:9px;padding:8px 10px}',
      '.del-btns{display:flex;gap:8px;margin-top:13px}',
      '.del-btns .btn{flex:1;min-height:48px}',
      '.del-yes{background:#9b1c1c;border-color:#9b1c1c;color:#fff}'
    ].join('');
    document.head.appendChild(st);
  }

  function close() { var w = $('delWrap'); if (w && w.parentNode) w.parentNode.removeChild(w); }

  /* it = { id, label, date, by, cloud, del:function, after:function } */
  function deny(it) {
    var w = document.createElement('div');
    w.className = 'del-wrap'; w.id = 'delWrap';
    w.innerHTML = '<div class="del-card"><div class="del-t" style="color:#7a4d05">مش مسموح تمسح السجل ده</div>' +
      '<div class="del-lbl">' + esc(it.label || 'سجل') + '</div>' +
      (it.by ? '<div class="del-d">اللي سجّله: ' + esc(it.by) + '</div>' : '') +
      '<div class="del-note">المسح للي سجّل السجل أو المشرف بس.</div>' +
      '<div class="del-btns"><button class="btn" type="button" data-del-no="1">تمام</button></div></div>';
    document.body.appendChild(w);
    w.addEventListener('click', function (e) {
      if (e.target === w || e.target.closest('[data-del-no]')) close();
    });
  }

  function ask(it) {
    css(); close();
    if (!can(it)) { deny(it); return; }
    var w = document.createElement('div');
    w.className = 'del-wrap'; w.id = 'delWrap';
    w.innerHTML = '<div class="del-card"><div class="del-t">امسح السجل ده؟</div>' +
      '<div class="del-lbl">' + esc(it.label || 'سجل') + '</div>' +
      (it.date ? '<div class="del-d">التاريخ: ' + esc(dmy(it.date)) + '</div>' : '') +
      (it.by ? '<div class="del-d">اللي سجّله: ' + esc(it.by) + '</div>' : '') +
      '<div class="del-note">هيتمسح من الجهاز' + (it.cloud ? '، ومن السيرفر كمان لو كان مرفوع' : '') + '. المسح مابيرجعش.</div>' +
      '<div class="del-btns"><button class="btn" type="button" data-del-no="1">إلغاء</button>' +
      '<button class="btn del-yes" type="button" data-del-yes="1">امسح</button></div></div>';
    document.body.appendChild(w);
    w.addEventListener('click', function (e) {
      if (e.target === w || e.target.closest('[data-del-no]')) { close(); return; }
      if (e.target.closest('[data-del-yes]')) { close(); run(it); }
    });
  }

  function run(it) {
    var localOk = false;
    try { if (it.del) { it.del(); localOk = true; } } catch (e) { localOk = false; }
    if (it.cloud && window.IPCCloud && IPCCloud.deleteRound) {
      IPCCloud.deleteRound(it.id).then(function (ok) {
        toast(ok ? 'اتمسح من الجهاز ومن السيرفر' : 'اتمسح من الجهاز — السيرفر رفض المسح');
      }).catch(function () { toast('اتمسح من الجهاز — السيرفر مش متاح دلوقتي'); });
    } else {
      toast(localOk ? 'السجل اتمسح' : 'مش قادر أمسح السجل');
    }
    try { if (it.after) it.after(); } catch (e) {}
    try { if (window.IPCRefreshGlobals) IPCRefreshGlobals(); } catch (e) {}
  }

  return { ask: ask, can: can, css: css, me: me };
})();
