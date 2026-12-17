/* IPC tracker — «الاقتراحات»: اقتراحات تعديل السياسات وفجوات التدريب.
   الاقتراحات بتيجي من ملف suggestions.json اللي بيعمله وكيل المقارنة. التطبيق بيعرضها
   وبيسجل قرار المشرف (مقترح / مقبول / مرفوض) وبيعمل مسودة نسخة جديدة للسياسة من غير ما يمس النص الأصلي.
   مفيش نص طبي بيتولّد جوه التطبيق: اللي مش في الملف مش موجود. */
window.IPCSugg = (function () {
  'use strict';

  var base = { items: [], meta: {}, status: [], statusBy: {} };
  var dec = { items: {} };
  var loaded = false, loading = null, bound = false;
  var state = { kind: 'all', status: 'all', openPol: {}, needAuth: '' };
  function signedIn() { try { return !!(window.IPCCloud && IPCCloud.user && IPCCloud.user()); } catch (e) { return false; } }
  function canRead() { try { return !!(window.IPCCloud && IPCCloud.canReadTexts && IPCCloud.canReadTexts()); } catch (e) { return false; } }

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function nowISO() { return new Date().toISOString(); }
  function dmy(iso) { var p = String(iso || '').slice(0, 10).split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : ''; }
  function by() { try { return ((window.IPCAdmin && IPCAdmin.profile && IPCAdmin.profile()) || {}).name || ''; } catch (e) { return ''; } }
  function admin() { try { return !!(window.IPCAdmin && IPCAdmin.isAdmin && IPCAdmin.isAdmin()); } catch (e) { return false; } }

  function loadDec() { try { var d = IPCStore.getBlob ? IPCStore.getBlob('suggdec') : null; dec = (d && d.items) ? d : { items: {} }; } catch (e) { dec = { items: {} }; } }
  function saveDec() { try { if (IPCStore.setBlob) IPCStore.setBlob('suggdec', dec); } catch (e) {} }
  function getPol() { try { return (IPCStore.getBlob ? IPCStore.getBlob('policies') : null) || { items: [] }; } catch (e) { return { items: [] }; } }
  function setPol(p) { try { if (IPCStore.setBlob) IPCStore.setBlob('policies', p); } catch (e) {} }

  /* ---------- تحميل ملف الاقتراحات ---------- */
  function ensureLoaded(cb) {
    if (loaded) { if (cb) cb(); return; }
    if (loading) { if (cb) loading.then(cb); return; }
    loading = (window.__IPC_SUGG
        ? Promise.resolve({ ok: true, json: function () { return window.__IPC_SUGG; } })
        : fetch('./suggestions.json', { cache: 'default' }))
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        var arr = j ? (Array.isArray(j) ? j : (Array.isArray(j.items) ? j.items : (Array.isArray(j.suggestions) ? j.suggestions : []))) : [];
        base.meta = { generated: (j && j.generated) || '', rule: (j && (j.note || j.rule)) || '', counts: (j && j.counts) || null };
        base.status = (j && Array.isArray(j.policy_status)) ? j.policy_status : [];
        base.statusBy = {};
        base.status.forEach(function (x) { if (x && x.policy_code) base.statusBy[String(codeNum(x.policy_code))] = x; });
        base.items = arr.filter(function (x) { return x && (x.id || x.title); }).map(function (x, i) {
          var o = JSON.parse(JSON.stringify(x));
          o.id = String(o.id || (((o.policy_code || o.target || 'sg') + '-' + h32(String(o.title || o.short || i))).replace(/\s+/g, '')));
          if (!o.target && o.policy_code) o.target = o.policy_code;
          if (!o.kind) o.kind = (o.policy_code || o.target || o.policyId) ? 'policy' : 'training';
          if (!o.title && o.name) o.title = o.name;
          if (!o.targetLabel && o.policy_name) o.targetLabel = o.policy_name;
          if (!o.why) {
            var ref = o.reference || {}, t = String(ref.type || '');
            var rt = '';
            if (t === 'وطني') {
              rt = 'الدليل القومي';
              if (ref.part) rt += ' — الجزء ' + ref.part;
              if (ref.pages) rt += '، ص ' + ref.pages;
              if (String(ref.precision || '') === 'فصل') rt += ' (داخل الفصل)';
            } else if (t === 'دولي') {
              rt = 'مرجع دولي' + (ref.name ? ': ' + ref.name : '') + (ref.url ? ' — ' + ref.url : '');
            } else if (t === 'داخلي') {
              rt = 'تعارض داخلي' + (ref.note ? ': ' + ref.note : '');
            } else {
              rt = t;
            }
            o.why = (String(o.reason || '').trim() + (rt ? ' (' + rt + ')' : '')).trim();
          }
          return o;
        });
        loaded = true;
      })
      .catch(function () { loaded = true; base.items = []; })
      .then(function () { loading = null; if (cb) cb(); });
  }

  /* ---------- الحالات ---------- */
  /* معرّف ثابت مربوط بالمحتوى: لو الملف اتحدّث، القرارات القديمة تفضل على نفس الاقتراح */
  function h32(str) {
    var h = 5381, i = 0;
    for (i = 0; i < str.length; i++) h = ((h * 33) ^ str.charCodeAt(i)) >>> 0;
    return h.toString(36);
  }
  function codeNum(x) { var m = /(\d+)/.exec(String(x || '')); return m ? Number(m[1]) : 9999; }
  function polStatus(num) { return base.statusBy[String(num)] || null; }
  function priRank(p) { return p === 'عالية' ? 0 : (p === 'متوسطة' ? 1 : (p === 'منخفضة' ? 2 : 3)); }
  /* ترتيب الاقتراحات بيمشي مع ترتيب السياسات اللي المستخدم اختاره في تاب «السياسات» */
  function polOrder() {
    var pol = getPol();
    var o = (pol && pol.order) || 'pri';
    var meta = {};
    (pol.items || []).forEach(function (x) {
      if (x && x.num != null) meta[String(x.num)] = x;
    });
    function lastEdit(x) {
      var best = '';
      (x.versions || []).forEach(function (v) { if (v && v.at && String(v.at) > best) best = String(v.at); });
      if (!best && x.updatedAt) best = String(x.updatedAt);
      return best;
    }
    function rankOf(sg) {
      var m = meta[String(codeNum(sg.policy_code))] || {};
      if (o === 'num') return codeNum(sg.policy_code);
      if (o === 'name') return String(m.title || sg.policy_name || '');
      if (o === 'edit') return lastEdit(m) || '';
      return priRank(m.priority || sg.priority);
    }
    return { o: o, rankOf: rankOf };
  }
  function sortList(arr) {
    var po = polOrder();
    return arr.slice().sort(function (a, b) {
      var ra = po.rankOf(a), rb = po.rankOf(b);
      var d;
      if (typeof ra === 'string' || typeof rb === 'string') d = String(ra).localeCompare(String(rb), 'ar');
      else d = ra - rb;
      if (po.o === 'edit') d = -d;              /* آخر تعديل: الأحدث فوق */
      if (d) return d;
      return codeNum(a.policy_code) - codeNum(b.policy_code);
    });
  }
  function readTxt(x) {
    var r = String(x || '');
    if (r === 'full') return 'مقروءة كاملة';
    if (r.indexOf('condensed') === 0) return 'مقروءة جزئيًا';
    return r || '';
  }

  function statusOf(sg) {
    var d = dec.items[sg.id];
    return (d && d.status) || 'proposed';
  }
  function stTxt(s) { return s === 'accepted' ? 'مقبول' : (s === 'rejected' ? 'مرفوض' : 'مقترح'); }
  function kindTxt(k) { return k === 'training' ? 'تدريب' : 'سياسة'; }

  /* ---------- ربط الاقتراح بالسياسة ---------- */
  function polFind(pol, sg) {
    var items = pol.items || [];
    var t = String(sg.target || sg.policyId || '').trim();
    var i;
    if (t) { for (i = 0; i < items.length; i++) if (items[i].id === t) return items[i]; }
    var num = (sg.targetNum != null ? sg.targetNum : (/^ic\s*(\d+)$/i.exec(t) || [])[1]);
    if (num != null && num !== '') { for (i = 0; i < items.length; i++) if (String(items[i].num) === String(num)) return items[i]; }
    var tt = String(sg.targetTitle || '').trim();
    if (tt) { for (i = 0; i < items.length; i++) if ((items[i].title || '').indexOf(tt) >= 0) return items[i]; }
    return null;
  }
  function polLabel(sg, pol) {
    if (sg.targetLabel) return sg.targetLabel;
    var it = polFind(pol, sg);
    if (it) return (it.num ? ('IC ' + it.num + ' — ') : '') + (it.title || '');
    return sg.target ? String(sg.target) : 'سياسة مش محددة';
  }
  function draftNum(it, idx) { return (it.versions ? it.versions.length : 0) + idx + 1; }

  /* ---------- أفعال ---------- */
  function accept(sg) {
    var st = { status: 'accepted', at: nowISO(), by: by() };
    if (sg.kind !== 'training') {
      var pol = getPol();
      var it = polFind(pol, sg);
      if (!it) { toast('السياسة مش موجودة على الجهاز — استنى تحميل السياسات'); return; }
      it.drafts = it.drafts || [];
      var have = false;
      for (var i = 0; i < it.drafts.length; i++) if (it.drafts[i].suggId === sg.id) have = true;
      if (!have) {
        it.drafts.push({ suggId: sg.id, at: st.at, by: st.by, title: sg.title || '', body: String(sg.text || ''), why: sg.why || '' });
        setPol(pol);
        st.draft = true;
      }
    }
    dec.items[sg.id] = st; saveDec();
    toast(sg.kind === 'training' ? 'القرار اتسجل' : 'اتقبل — اتفتحت مسودة جديدة للسياسة');
  }
  function reject(sg) {
    dec.items[sg.id] = { status: 'rejected', at: nowISO(), by: by() };
    saveDec(); toast('اترفض');
  }
  function undo(sg) { delete dec.items[sg.id]; saveDec(); toast('رجّع لمقترح'); }

  function dropDraft(polId, suggId) {
    var pol = getPol(), it = null;
    (pol.items || []).forEach(function (x) { if (x.id === polId) it = x; });
    if (!it || !it.drafts) return;
    if (!window.confirm('امسح المسودة دي؟')) return;
    it.drafts = it.drafts.filter(function (d) { return d.suggId !== suggId; });
    setPol(pol); refreshHost(true); toast('المسودة اتمسحت');
  }
  function openDraft(polId, suggId) {
    var pol = getPol(), it = null;
    (pol.items || []).forEach(function (x) { if (x.id === polId) it = x; });
    if (!it) return;
    var d = (it.drafts || []).filter(function (x) { return x.suggId === suggId; })[0];
    if (!d) return;
    if (window.IPCPolicies && IPCPolicies.editWith) IPCPolicies.editWith(polId, d.body);
  }

  /* ---------- تعليم النص بالأحمر ---------- */
  /* لو المقتطف بياخد سطر عنوان قصير بعده (زي «المسئول») نقصّه — لسه نص حرفي، بس أقصر */
  function trimEx(c) {
    c = String(c == null ? '' : c).trim();
    var nl = c.lastIndexOf('\n');
    if (nl <= 20) return c;
    var tail = c.slice(nl + 1).trim();
    /* نقصّ بس لو الذيل عنوان صغير مش جملة (مفيش نقطة/نقطتين/علامة استفهام في آخره) */
    if (tail.length && tail.length <= 26 && !/[.:؛؟!]$/.test(tail)) return c.slice(0, nl).trim();
    return c;
  }
  function excerpts(sg) {
    var out = [];
    if (sg.excerpt) out.push(String(sg.excerpt));
    if (sg.quote) out.push(String(sg.quote));
    var src = String(sg.reason || '') + ' ' + String(sg.title || '') + ' ' + String(sg.text || '');
    var re = /«([^»]{12,140})»/g, m;
    while ((m = re.exec(src))) out.push(m[1]);
    return out;
  }
  function polItem(polId) {
    var pol = getPol(), it = null;
    (pol.items || []).forEach(function (x) { if (x.id === polId) it = x; });
    return { pol: pol, it: it };
  }
  function hitsFor(polId, raw) {
    if (!raw) return [];
    var p = polItem(polId), pol = p.pol, it = p.it;
    if (!it) return [];
    var out = [];
    base.items.forEach(function (sg) {
      if (sg.kind === 'training') return;
      if (polFind(pol, sg) !== it) return;
      if (statusOf(sg) === 'rejected') return;
      var cands = excerpts(sg);
      var done = false;
      for (var i = 0; i < cands.length && !done; i++) {
        var c = cands[i];
        if (!c || c.length < 12) continue;
        var tries = [trimEx(c), c];
        for (var k = 0; k < tries.length && !done; k++) {
          var t = tries[k];
          if (!t || t.length < 12) continue;
          var idx = raw.indexOf(t);
          if (idx < 0) continue;
          if (raw.indexOf(t, idx + 1) >= 0) continue;
          out.push({ start: idx, end: idx + t.length, sg: sg });
          done = true;
        }
      }
    });
    return out.sort(function (a, b) { return a.start - b.start; });
  }
  function red(polId, raw) {
    var p = polItem(polId), pol = p.pol, it = p.it;
    if (!it) return null;
    var mine = base.items.filter(function (sg) { return sg.kind !== 'training' && polFind(pol, sg) === it && statusOf(sg) !== 'rejected'; });
    var hs = hitsFor(polId, raw);
    var html = '', pos = 0, n = 0;
    hs.forEach(function (h) {
      if (h.start < pos) return;
      n++;
      html += esc(String(raw).slice(pos, h.start));
      html += '<mark class="pl-hit" data-sg-open="' + esc(polId) + '">' + esc(String(raw).slice(h.start, h.end)) +
        '<i class="pl-hitn">' + n + '</i></mark>';
      pos = h.end;
    });
    html += esc(String(raw).slice(pos));
    return { html: n ? html : '', count: n, total: mine.length, unmatched: mine.length - n };
  }

  /* ---------- عرض ---------- */
  function css() {
    if ($('sgCss')) return;
    var st = document.createElement('style');
    st.id = 'sgCss';
    st.textContent = [
      '.sg-card{background:#fff;border:1px solid var(--line);border-radius:12px;padding:11px 12px;margin-bottom:9px}',
      '.sg-h{display:flex;gap:6px;align-items:center;margin-bottom:5px}',
      '.sg-k{font-size:10px;font-weight:800;border-radius:99px;padding:3px 9px;background:#eef3f6;color:#41535e}',
      '.sg-ty{background:#fff9ec;color:#7a4d05;border:1px solid #f0dcb4}',
      '.sg-st{font-size:10px;font-weight:800;border-radius:99px;padding:3px 9px;margin-inline-start:auto}',
      '.sg-st.p{background:#fff3d6;color:#8a5b06}.sg-st.a{background:#e6f4ec;color:#0f5132}.sg-st.r{background:#fdeceb;color:#9b1c1c}',
      '.sg-t{font-size:13px;font-weight:800;line-height:1.55;display:block}',
      '.sg-tg{font-size:11px;color:var(--muted);margin-top:3px}',
      '.sg-sh{font-size:12px;font-weight:800;color:#0b6b5f;margin-top:5px;line-height:1.6}',
      '.sg-empty{background:#fff9ec;border:1px solid #f0dcb4;border-radius:11px;padding:10px 11px;margin-top:9px}',
      '.sg-empty b{display:block;font-size:12px;color:#7a4d05;margin-bottom:5px}',
      '.sg-empty div{font-size:11.5px;line-height:1.8;color:#7a4d05}',
      '.sg-tx{font-size:12.5px;line-height:1.85;margin-top:7px;background:#f7fafb;border-radius:9px;padding:8px 10px;white-space:pre-wrap}',
      '.sg-why{font-size:11px;color:#7a4d05;background:#fff9ec;border:1px solid #f0dcb4;border-radius:9px;padding:7px 9px;margin-top:7px;line-height:1.7}',
      '.sg-btns{display:flex;gap:7px;margin-top:9px}',
      '.sg-btns .btn{flex:1;min-height:46px}',
      '.sg-meta{font-size:10.5px;color:var(--muted);margin-top:7px;line-height:1.7}',
      '.sg-bh{display:flex;gap:8px;align-items:center;margin-bottom:8px}',
      '.sg-bh b{flex:1;font-size:12.5px}',
      '.sg-note{font-size:10.5px;color:var(--muted);line-height:1.75;margin-top:8px}'
    ].join('');
    document.head.appendChild(st);
  }

  function whyTxt(sg) {
    var w = String(sg.why || '').trim();
    if (!w) {
      var p = String(sg.part || '').trim(), pg = String(sg.page || '').trim();
      if (p || pg) w = 'الدليل القومي' + (p ? ' — الجزء ' + p : '') + (pg ? '، ص ' + pg : '');
    }
    return w;
  }

  function card(sg, opts) {
    opts = opts || {};
    var pol = getPol();
    var st = statusOf(sg);
    var d = dec.items[sg.id] || {};
    var h = '<div class="sg-card"><div class="sg-h"><span class="sg-k">' + kindTxt(sg.kind) + '</span>' +
      (sg.type ? '<span class="sg-k sg-ty">' + esc(sg.type) + '</span>' : '') +
      '<span class="sg-st ' + (st === 'accepted' ? 'a' : (st === 'rejected' ? 'r' : 'p')) + '">' + stTxt(st) + '</span></div>' +
      '<span class="sg-t">' + esc(sg.title || 'بدون عنوان') + '</span>' +
      '<div class="sg-tg">' + esc(sg.kind === 'training' ? (sg.targetLabel || sg.targetUnit || sg.targetQuestion || '') : polLabel(sg, pol)) +
        (sg.priority ? ' · أولوية ' + esc(sg.priority) : '') + '</div>' +
      (sg.short && sg.short !== sg.title ? '<div class="sg-sh">' + esc(sg.short) + '</div>' : '');
    if (sg.text) h += '<div class="sg-tx">' + esc(sg.text) + '</div>';
    var w = whyTxt(sg);
    if (w) h += '<div class="sg-why"><b>السبب:</b> ' + esc(w) + '</div>';
    if (sg.note) h += '<div class="sg-meta">' + esc(sg.note) + '</div>';
    if (st === 'proposed') {
      h += '<div class="sg-btns">' +
        '<button class="btn btn-primary" type="button" data-sg-act="accept" data-id="' + esc(sg.id) + '">قبول</button>' +
        '<button class="btn" type="button" data-sg-act="reject" data-id="' + esc(sg.id) + '">رفض</button></div>';
    } else {
      h += '<div class="sg-meta">' + stTxt(st) + ' ' + esc(dmy(d.at)) + (d.by ? ' · ' + esc(d.by) : '') + '</div>' +
        '<div class="sg-btns">';
      if (sg.kind !== 'training' && st === 'accepted') h += '<button class="btn" type="button" data-sg-open-pol="' + esc(sg.id) + '">افتح المسودة</button>';
      if (sg.kind === 'training') h += '<button class="btn" type="button" data-sg-jump="' + esc(sg.id) + '">افتح التدريب</button>';
      h += '<button class="btn" type="button" data-sg-act="undo" data-id="' + esc(sg.id) + '">رجّع لمقترح</button></div>';
    }
    if (opts.noTarget) return h + '</div>';
    return h + '</div>';
  }

  /* ---------- بلوك جوه صفحة السياسة ---------- */
  function policyBlock(polId) {
    css(); loadDec(); bindOnce();
    if (!canRead()) {
      return '<div class="card rn-block" style="padding:12px 13px"><div class="sg-bh"><b>اقتراحات تعديل</b></div>' +
        '<div class="sg-note">الاقتراحات بقت على سيرفر المستشفى، ومحدش يقراها غير حساب مفعّل في المنشأة. سجّل الدخول عشان تشوفها.</div></div>';
    }
    if (!loaded) ensureLoaded(function () { if (window.IPCPolicies && IPCPolicies.refresh) IPCPolicies.refresh(); });
    var pol = getPol(), it = null;
    (pol.items || []).forEach(function (x) { if (x.id === polId) it = x; });
    var mine = base.items.filter(function (sg) {
      if (sg.kind === 'training') return false;
      var t = polFind(pol, sg);
      return !!(t && t.id === polId);
    });
    var drafts = (it && it.drafts) || [];
    var open = !!state.openPol[polId];
    var pend = mine.filter(function (sg) { return statusOf(sg) === 'proposed'; }).length;
    var st = it ? polStatus(it.num) : null;
    mine = sortList(mine);
    var h = '<div class="card rn-block" style="padding:12px 13px"><div class="sg-bh"><b>اقتراحات تعديل (' + mine.length + ')' +
      (pend ? ' — ' + pend + ' لسه' : '') + '</b></div>';
    if (st && mine.length) {
      h += '<div class="sg-note" style="margin:0 0 8px">حكم المقارنة: ' + esc(st.verdict || '') +
        (st.read_status ? ' · ' + esc(readTxt(st.read_status)) : '') + (st.priority ? ' · أولوية ' + esc(st.priority) : '') + '</div>';
    }
    h += '<button class="btn' + (mine.length && pend ? ' btn-primary' : '') + '" type="button" data-sg-open="' + esc(polId) + '" style="width:100%">' +
      (open ? 'اقفل لايحة الاقتراحات' : 'اقترح تعديل') + '</button>';
    if (open) {
      if (!loaded) h += '<div class="hint" style="margin-top:9px">بيتحمّل…</div>';
      else if (!mine.length) {
        h += '<div class="sg-empty"><b>مفيش اقتراحات على السياسة دي</b>' +
          (st ? ('<div>' + esc(st.verdict || '') + '</div><div>' +
            [readTxt(st.read_status), st.priority ? 'أولوية ' + st.priority : '', st.pages_extract ? 'صفحات مقروءة: ' + st.pages_extract : ''].filter(Boolean).map(esc).join(' · ') +
            '</div>') : '<div>الملف مالوش اقتراح على السياسة دي ومفيش حكم مكتوب ليها.</div>') + '</div>';
      }
      else h += '<div style="margin-top:9px">' + mine.map(function (sg) { return card(sg); }).join('') + '</div>';
    }
    if (drafts.length) {
      h += '<div class="sg-bh" style="margin-top:12px"><b>مسودات من الاقتراحات (' + drafts.length + ')</b></div>';
      drafts.forEach(function (d, i) {
        h += '<div class="sg-card" style="margin-bottom:7px"><span class="sg-t">مسودة v' + draftNum(it, i) + ' — ' + esc(d.title || 'بدون عنوان') + '</span>' +
          '<div class="sg-meta">' + esc(dmy(d.at)) + (d.by ? ' · ' + esc(d.by) : '') + ' · مسودة، مش منشورة — النص الأصلي زي ما هو</div>' +
          '<div class="sg-btns"><button class="btn btn-primary" type="button" data-sg-draft="' + esc(polId) + '|' + esc(d.suggId) + '">افتحها في التعديل</button>' +
          '<button class="btn" type="button" data-sg-drop="' + esc(polId) + '|' + esc(d.suggId) + '">امسح</button></div></div>';
      });
    }
    h += '<div class="sg-note">الاقتراحات بتيجي من ملف المقارنة بالدليل القومي. القبول بيسجل التاريخ والاسم وبيعمل مسودة نسخة جديدة — النص الأصلي مش بيتغير.</div></div>';
    return h;
  }

  /* ---------- شاشة الاقتراحات ---------- */
  function counts() {
    var o = { proposed: 0, accepted: 0, rejected: 0 };
    base.items.forEach(function (sg) { o[statusOf(sg)]++; });
    return o;
  }
  function screenView() {
    var h = '<div class="card rn-block" style="padding:12px 13px"><div class="sg-bh"><b>الاقتراحات</b></div>' +
      '<div class="rn-hint">اقتراحات تعديل السياسات وفجوات التدريب، بتيجي من ملف المقارنة بالدليل القومي. التطبيق بيعرضها وبيسجل قرارك، ومش بيكتب نصوص لوحده.</div>' +
      (base.meta.rule ? '<div class="sg-note">قاعدة الملف: ' + esc(base.meta.rule) + '</div>' : '') +
      (admin() ? '<button class="btn" type="button" data-sg-import="1" style="width:100%;margin-top:9px">استيراد ملف اقتراحات (JSON)</button>' +
        '<input type="file" id="sgImp" accept="application/json,.json" class="hide">' : '') + '</div>';
    if (!canRead()) {
      return h + '<div class="pl-warn"><b>' + (signedIn() ? 'الحساب ده مش مفعّل في منشأة الحمام المركزي.' : 'سجّل الدخول عشان تشوف الاقتراحات.') + '</b><br>' +
        'الاقتراحات فيها مقتطفات من نصوص سياسات المستشفى، فبقت على السيرفر ومحدش يقراها غير حساب مفعّل في المنشأة.</div>';
    }
    if (!loaded) return h + '<div class="hint">بيتحمّل…</div>';
    if (!base.items.length) return h + '<div class="empty">مفيش اقتراحات لسه.</div>';
    var c = counts();
    var mc = base.meta.counts;
    if (mc) {
      h += '<div class="sg-note" style="margin:0 4px 8px">' + (mc.total || base.items.length) + ' اقتراح على ' + (mc.policies_with_suggestions || '—') + ' سياسة من ' + (mc.policies_total || '—') +
        ' · ناقص ' + ((mc.by_type && mc.by_type['ناقص']) || 0) + ' · قديم متعارض ' + ((mc.by_type && mc.by_type['قديم متعارض']) || 0) + ' · توضيح ' + ((mc.by_type && mc.by_type['توضيح']) || 0) + '</div>';
    }
    h += '<div class="chips" style="margin-bottom:8px">' +
      [['all', 'الكل'], ['policy', 'سياسات'], ['training', 'تدريب']].map(function (x) {
        return '<button type="button" class="chip-btn' + (state.kind === x[0] ? ' on' : '') + '" data-sg-f="kind" data-v="' + x[0] + '">' + x[1] + '</button>';
      }).join('') + '</div>';
    h += '<div class="chips" style="margin-bottom:8px">' +
      [['all', 'الكل'], ['proposed', 'مقترح (' + c.proposed + ')'], ['accepted', 'مقبول (' + c.accepted + ')'], ['rejected', 'مرفوض (' + c.rejected + ')']].map(function (x) {
        return '<button type="button" class="chip-btn' + (state.status === x[0] ? ' on' : '') + '" data-sg-f="status" data-v="' + x[0] + '">' + x[1] + '</button>';
      }).join('') + '</div>';
    var list = base.items.filter(function (sg) {
      if (state.kind !== 'all' && (sg.kind === 'training' ? 'training' : 'policy') !== state.kind) return false;
      if (state.status !== 'all' && statusOf(sg) !== state.status) return false;
      return true;
    });
    if (!list.length) return h + '<div class="empty">مفيش اقتراحات في الفلتر ده.</div>';
    h += sortList(list).map(function (sg) { return card(sg); }).join('');
    return h;
  }

  function render() {
    var root = $('suggRoot');
    if (root) root.innerHTML = screenView();
  }
  function refreshHost(fromPolicy) {
    if (fromPolicy) { if (window.IPCPolicies && IPCPolicies.refresh) IPCPolicies.refresh(); return; }
    var root = $('suggRoot');
    if (root && root.offsetParent !== null) render();
    else if (window.IPCPolicies && IPCPolicies.refresh) IPCPolicies.refresh();
  }

  function findSg(id) { for (var i = 0; i < base.items.length; i++) if (base.items[i].id === id) return base.items[i]; return null; }

  /* ---------- استيراد ملف اقتراحات من الجهاز ودمجه على السيرفر ---------- */
  function importRows(text) {
    var j = null;
    try { j = JSON.parse(text); } catch (e) { throw new Error('الملف مش JSON صالح'); }
    var arr = (j && (j.suggestions || j.items)) || [];
    if (!arr.length) throw new Error('الملف مفيهوش اقتراحات');
    var rows = arr.map(function (x, i) {
      var o = JSON.parse(JSON.stringify(x));
      o.id = String(o.id || (((o.policy_code || 'sg') + '-' + h32(String(o.title || i))).replace(/\s+/g, '')));
      return o;
    });
    var meta = { note: (j && j.note) || '', counts: (j && j.counts) || null, policy_status: (j && j.policy_status) || [], generated: (j && j.generated) || '', excerpt_stats: (j && j.excerpt_stats) || null };
    return { rows: rows, meta: meta };
  }

  function bindOnce() {
    if (bound) return;
    bound = true;
    document.addEventListener('click', function (e) {
      var t = e.target.closest ? e.target.closest('[data-sg-act],[data-sg-open],[data-sg-draft],[data-sg-drop],[data-sg-jump],[data-sg-open-pol],[data-sg-f],[data-sg-seed]') : null;
      if (!t) return;
      var inSugg = !!(t.closest && t.closest('#suggRoot'));
      if (t.hasAttribute('data-sg-import')) {
        var inp = document.getElementById('sgImp');
        if (inp) inp.click();
        return;
      }
      if (t.hasAttribute('data-sg-seed')) {
        toast('بيرفع…');
        var self = window.IPCSugg;
        if (self && self.seedFromCloud) self.seedFromCloud().then(function (n) { toast('اترفع ' + n + ' اقتراح للسيرفر'); }).catch(function (e) { toast('الرفع فشل: ' + ((e && (e.code ? e.code + ' — ' : '')) || '') + ((e && e.message) || 'مش معروف')); });
        return;
      }
      if (t.hasAttribute('data-sg-f')) {
        var f = t.getAttribute('data-sg-f'), v = t.getAttribute('data-v');
        if (f === 'kind') state.kind = v; else state.status = v;
        render(); return;
      }
      if (t.hasAttribute('data-sg-open')) {
        var pid = t.getAttribute('data-sg-open');
        state.openPol[pid] = !state.openPol[pid];
        refreshHost(true); return;
      }
      if (t.hasAttribute('data-sg-act')) {
        var sg = findSg(t.getAttribute('data-id'));
        if (!sg) return;
        var a = t.getAttribute('data-sg-act');
        if (a === 'accept') accept(sg); else if (a === 'reject') reject(sg); else undo(sg);
        refreshHost(!inSugg); return;
      }
      if (t.hasAttribute('data-sg-draft')) {
        var p = t.getAttribute('data-sg-draft').split('|');
        openDraft(p[0], p[1]); return;
      }
      if (t.hasAttribute('data-sg-drop')) {
        var q = t.getAttribute('data-sg-drop').split('|');
        dropDraft(q[0], q[1]); return;
      }
      if (t.hasAttribute('data-sg-open-pol')) {
        var s2 = findSg(t.getAttribute('data-sg-open-pol'));
        if (!s2) return;
        var pol = getPol(), it = polFind(pol, s2);
        if (!it) { toast('السياسة مش موجودة على الجهاز'); return; }
        var tab = document.querySelector('[data-screen="pol"]');
        if (tab) tab.click();
        if (window.IPCPolicies && IPCPolicies.openPolicy) IPCPolicies.openPolicy(it.id);
        return;
      }
      if (t.hasAttribute('data-sg-jump')) {
        var s3 = findSg(t.getAttribute('data-sg-jump'));
        var tab2 = document.querySelector('[data-screen="training"]');
        if (tab2) tab2.click();
        if (!s3 || !window.IPCTraining) return;
        if (s3.targetUnit && IPCTraining.openUnit) IPCTraining.openUnit(s3.targetUnit);
        else if (IPCTraining.openKeys) IPCTraining.openKeys();
        return;
      }
    });
    document.addEventListener('change', function (e) {
      var el = e.target;
      if (!el || el.id !== 'sgImp') return;
      var f = el.files && el.files[0];
      if (!f) return;
      toast('بيستورد…');
      var fr = new FileReader();
      fr.onload = function () {
        var payload;
        try { payload = importRows(String(fr.result || '')); }
        catch (err) { toast('الاستيراد فشل: ' + ((err && err.message) || 'الملف مش مقروء')); return; }
        var C = window.IPCCloud;
        if (!C || !C.mergeSuggestions) { toast('الاستيراد فشل: السحابة مش محمّلة'); return; }
        C.mergeSuggestions(payload.rows, payload.meta).then(function (r) {
          toast('تم الدمج: ' + r.total + ' اقتراح · جديد ' + r.added + ' · محدّث ' + r.updated);
          loaded = false; loading = null; window.__IPC_SUGG = null;
          if (window.IPCSugg && window.IPCSugg.open) window.IPCSugg.open();
        }).catch(function (err) {
          toast('الاستيراد فشل: ' + ((err && (err.code ? err.code + ' — ' : '')) || '') + ((err && err.message) || 'مش معروف'));
        });
      };
      fr.readAsText(f);
      el.value = '';
    });
  }

  function toast(m) { try { if (window.toast) window.toast(m); } catch (e) {} }

  return {
    red: red,
    open: function () {
      css(); loadDec(); bindOnce();
      state.kind = 'all'; state.status = 'all';
      render();
      if (!canRead()) return;
      if (!loaded && window.IPCCloud && IPCCloud.loadSuggestions) {
        IPCCloud.loadSuggestions().then(function (r) {
          var items = (r && r.items) || [];
          var m = (r && r.meta) || {};
          window.__IPC_SUGG = { suggestions: items, note: m.note || '', counts: m.counts || null, policy_status: m.policy_status || [], generated: m.generated || '', excerpt_stats: m.excerpt_stats || null };
          loaded = false;
          loading = null; /* محاولة قديمة (ملف مش موجود) متفضلش هي المصدر */
          ensureLoaded(render);
        }).catch(function () { ensureLoaded(render); });
        return;
      }
      ensureLoaded(render);
    },
    seedFromCloud: function () {
      if (!admin()) { toast('الرفع للمشرف بس'); return Promise.resolve(0); }
      return fetch('./suggestions.json', { cache: 'default' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
        var arr = (j && j.suggestions) || [];
        if (!arr.length) throw new Error('ملف suggestions.json مجابش ولا صف — يمكن نسخة قديمة متخزنة في الكاش');
        var rows = arr.map(function (x, i) {
          var o = JSON.parse(JSON.stringify(x));
          o.id = String(o.id || (((o.policy_code || 'sg') + '-' + h32(String(o.title || i))).replace(/\s+/g, '')));
          return o;
        });
        var meta = { note: (j && j.note) || '', counts: (j && j.counts) || null, policy_status: (j && j.policy_status) || [], generated: (j && j.generated) || '', excerpt_stats: (j && j.excerpt_stats) || null };
        return window.IPCCloud.seedSuggestions(rows, meta);
      });
    },
    policyBlock: policyBlock,
    count: function () { return base.items.filter(function (sg) { return statusOf(sg) === 'proposed'; }).length; },
    refresh: function () { loadDec(); render(); }
  };
})();
