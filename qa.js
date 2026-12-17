/* IPC tracker — «اسألني»: حد بيسأل سؤال، والتطبيق يجاوب من مكتبة إجابات منشورة،
   ولو السؤال جديد يتحفظ في طابور ويتصدّر كملف JSON عشان يتجاوب ويتنشر تاني.
   مفيش إجابة بتتولّد في المتصفح: المكتبة ملف answers.json بيتنشر مع التطبيق.
   كل حاجة على الجهاز (localStorage) زي باقي التطبيق. */
window.IPCAsk = (function () {
  'use strict';

  var LIB_URL = './answers.json';
  var MATCH = 0.55;   /* ≥ ده: نفس السؤال — نعرض الإجابة المخزّنة */
  var NEAR = 0.40;    /* بين الاتنين: قريب — بنسأل صاحبه الأول */
  var BUILD = (window.__IPC_BUILD_ID || '');
  var CATS = ['طبيب بشري', 'طبيب أسنان', 'صيدلي', 'علاج طبيعي', 'تمريض', 'فني', 'عمال', 'فئات أخرى', 'غير محدد'];

  var lib = null;         /* {version, updated, entries:[]} */
  var libState = 'idle';  /* idle | loading | ok | err */
  var view = 'ask';       /* ask | lib | queue */
  var last = null;        /* نتيجة آخر سؤال */
  var msg = '';
  var data = { asked: [], imported: [], counts: {}, cand: {}, lastWho: '', lastCat: 'غير محدد' };
  /* السحابة: العضو المعتمد بيسأل، والمشرف بيقرا الطابور كله. لو مفيش اتصال أو تسجيل دخول
     السؤال بيفضل على الجهاز، والشاشة بتقول كده بصراحة — مش بنقول «اتروح للفريق» وهو ما راحش. */
  var cloud = { ready: false, member: null, admin: false, mine: [], all: null, err: '', tried: false };

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function uid() { return 'qa' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); }
  function today() {
    var d = new Date();
    function p(n) { return (n < 10 ? '0' : '') + n; }
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }
  function arDate(ts) {
    try {
      return new Date(ts).toLocaleDateString('ar-EG', { day: 'numeric', month: 'short', year: 'numeric' });
    } catch (e) { return ''; }
  }
  function toast(m) {
    var t = $('toast');
    if (!t) return;
    t.textContent = m;
    t.classList.add('on');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { t.classList.remove('on'); }, 2400);
  }

  /* ===== تخزين ===== */
  function load() {
    var d = null;
    try { d = IPCStore.getBlob ? IPCStore.getBlob('ask') : null; } catch (e) { d = null; }
    data = (d && typeof d === 'object') ? d : {};
    if (!Array.isArray(data.asked)) data.asked = [];
    if (!Array.isArray(data.imported)) data.imported = [];
    if (!data.counts || typeof data.counts !== 'object') data.counts = {};
    if (!data.cand || typeof data.cand !== 'object') data.cand = {};
    if (typeof data.lastWho !== 'string') data.lastWho = '';
    if (!data.lastCat) data.lastCat = 'غير محدد';
  }
  function save() { try { if (IPCStore.setBlob) IPCStore.setBlob('ask', data); } catch (e) {} }

  /* ===== تطبيع عربي للمقارنة (مش للعرض) ===== */
  var STOP = { 'من': 1, 'في': 1, 'علي': 1, 'على': 1, 'عن': 1, 'الي': 1, 'الى': 1, 'هل': 1, 'ما': 1, 'ماذا': 1, 'هو': 1, 'هي': 1, 'مع': 1, 'او': 1, 'و': 1, 'ثم': 1, 'ان': 1, 'انه': 1, 'لازم': 1, 'يجب': 1, 'يكون': 1, 'يتم': 1, 'بيتم': 1, 'ازاي': 1, 'كيف': 1, 'امتي': 1, 'متي': 1, 'ليه': 1, 'لماذا': 1, 'ايه': 1, 'اي': 1, 'عشان': 1, 'لكن': 1, 'دي': 1, 'ده': 1, 'دا': 1, 'اللي': 1, 'التي': 1, 'الذي': 1, 'كل': 1, 'اذا': 1, 'لو': 1, 'فيه': 1, 'فيه': 1, 'مش': 1, 'the': 1, 'of': 1, 'is': 1, 'a': 1, 'to': 1, 'and': 1, 'for': 1, 'in': 1, 'on': 1 };

  function norm(s) {
    return String(s == null ? '' : s)
      .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
      .replace(/[\u0623\u0625\u0622\u0671]/g, '\u0627')
      .replace(/\u0629/g, '\u0647')
      .replace(/\u0649/g, '\u064A')
      .replace(/\u0624/g, '\u0648')
      .replace(/\u0626/g, '\u064A')
      .replace(/[^\u0621-\u064Aa-zA-Z0-9 ]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim().toLowerCase();
  }
  function toks(s) {
    var out = [];
    norm(s).split(' ').forEach(function (w) {
      if (!w || w.length < 2 || STOP[w]) return;
      if (w.length > 4 && w.indexOf('\u0627\u0644') === 0) w = w.slice(2);
      if (w && !STOP[w]) out.push(w);
    });
    return out;
  }
  function uniq(arr) {
    var o = {}, r = [];
    arr.forEach(function (w) { if (!o[w]) { o[w] = 1; r.push(w); } });
    return r;
  }
  function bigrams(s) {
    var t = norm(s).replace(/ /g, ''), o = {};
    for (var i = 0; i < t.length - 1; i++) { var g = t.slice(i, i + 2); o[g] = (o[g] || 0) + 1; }
    return o;
  }
  function dice(a, b) {
    var A = bigrams(a), B = bigrams(b), ka = Object.keys(A), kb = Object.keys(B);
    if (!ka.length || !kb.length) return 0;
    var inter = 0;
    ka.forEach(function (g) { if (B[g]) inter += Math.min(A[g], B[g]); });
    return (2 * inter) / (ka.length + kb.length);
  }
  /* كلمات بتقلب المعنى لو اختلفت بين السؤالين — ساعتها مش بنقول «نفس السؤال»، بنسأل */
  var NEG = { '\u0645\u0634': 1, '\u0644\u0627': 1, '\u0645\u0645\u0646\u0648\u0639': 1, '\u0645\u0627\u064A\u0646\u0641\u0639\u0634': 1, '\u0627\u0628\u062F\u0627': 1, '\u063A\u064A\u0631': 1 };
  var ANT = [['\u0642\u0628\u0644', '\u0628\u0639\u062F'], ['\u0645\u0639\u0642\u0645', '\u0645\u0644\u0648\u062B'], ['\u0645\u0633\u0645\u0648\u062D', '\u0645\u0645\u0646\u0648\u0639'], ['\u0646\u0638\u064A\u0641', '\u0645\u0644\u0648\u062B'], ['\u062F\u0627\u064A\u0645\u0627', '\u0627\u0628\u062F\u0627'], ['\u064A\u062C\u0628', '\u064A\u0645\u0646\u0639']];
  function conflict(a, b) {
    var sa = {}, sb = {}, k;
    toks(a).forEach(function (w) { sa[w] = 1; });
    toks(b).forEach(function (w) { sb[w] = 1; });
    for (k in NEG) if (!!sa[k] !== !!sb[k]) return true;
    for (var i = 0; i < ANT.length; i++) {
      if ((sa[ANT[i][0]] && sb[ANT[i][1]]) || (sa[ANT[i][1]] && sb[ANT[i][0]])) return true;
    }
    return false;
  }
  /* درجة التشابه 0..1 — كلمات مشتركة + تقارب الحروف */
  function score(a, b) {
    var na = norm(a), nb = norm(b);
    if (!na || !nb) return 0;
    if (na === nb) return 1;
    var A = uniq(toks(a)), B = uniq(toks(b));
    var tok = 0;
    if (A.length && B.length) {
      var sb = {}; B.forEach(function (w) { sb[w] = 1; });
      var inter = 0; A.forEach(function (w) { if (sb[w]) inter++; });
      var jac = inter / (A.length + B.length - inter);
      var cont = inter / Math.min(A.length, B.length);
      var ratio = Math.min(A.length, B.length) / Math.max(A.length, B.length);
      tok = 0.55 * jac + 0.45 * cont * (0.5 + 0.5 * ratio);
    }
    var s = 0.78 * tok + 0.22 * dice(a, b);
    s = Math.max(0, Math.min(1, s));
    if (conflict(a, b)) s = Math.min(s, 0.45);
    return s;
  }

  /* ===== المكتبة ===== */
  function entries() {
    var out = [], seen = {};
    var base = (lib && Array.isArray(lib.entries)) ? lib.entries : [];
    function push(e) {
      if (!e || !e.q) return;
      var id = e.id || ('q' + String(e.q).slice(0, 12));
      if (seen[id]) {          /* المستورد بيغلب المنشور لو أحدث */
        var i = seen[id];
        if ((e.date || '') >= (out[i].date || '')) out[i] = e;
        return;
      }
      seen[id] = out.length;
      out.push(e);
    }
    base.forEach(push);
    data.imported.forEach(push);
    return out;
  }
  function entryById(id) {
    var all = entries();
    for (var i = 0; i < all.length; i++) if (all[i].id === id) return all[i];
    return null;
  }
  function refsOf(e) {
    var r = e.refs || e.references || [];
    if (!Array.isArray(r)) return [];
    return r.map(function (x) {
      if (typeof x === 'string') return { label: x, url: /^https?:/i.test(x) ? x : '' };
      return { label: x.label || x.title || x.url || '', url: x.url || '' };
    }).filter(function (x) { return x.label || x.url; });
  }
  function best(q, list) {
    var b = null;
    (list || entries()).forEach(function (e) {
      if ((e.status || 'answered') === 'pending') return;
      var s = score(q, e.q);
      if (!b || s > b.s) b = { s: s, e: e };
    });
    return b;
  }
  function loadLib(force) {
    if (libState === 'loading') return;
    if (lib && !force) return;
    libState = 'loading';
    var url = LIB_URL + (BUILD ? ('?v=' + BUILD) : '');
    fetch(url, { cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(function (j) {
      lib = (j && typeof j === 'object') ? j : { entries: [] };
      if (!Array.isArray(lib.entries)) lib.entries = [];
      libState = 'ok';
      resolveQueue();
      paint();
    }).catch(function () {
      libState = 'err';
      paint();
    });
  }
  /* أي سؤال في الطابور بقى له إجابة في المكتبة بيتعلّم لوحده */
  function resolveQueue() {
    var all = entries(), changed = false;
    data.asked.forEach(function (it) {
      if (it.resolved) return;
      var b = best(it.q, all);
      if (b && b.s >= MATCH) { it.resolved = b.e.id; it.resolvedAt = Date.now(); changed = true; }
    });
    if (changed) save();
  }

  /* ===== السحابة ===== */
  function initCloud() {
    if (cloud.tried || !window.IPCCloud || !window.IPCCloud.ready) return;
    cloud.tried = true;
    Promise.resolve(window.IPCCloud.ready).then(function (r) {
      var m = (r && r.member) || null;
      cloud.ready = !!(r && r.user);
      cloud.member = m;
      cloud.admin = !!(m && m.status === 'active' && m.role === 'admin');
      if (cloud.ready) { retryPending(); pullMine(); if (cloud.admin) pullAll(); }
      paint();
    }).catch(function () { cloud.err = 'cloud'; paint(); });
  }
  function pushOne(it) {
    if (!cloud.ready || !window.IPCCloud || !window.IPCCloud.pushQuestion) {
      it.cloud = 'local'; save(); return Promise.resolve(it);
    }
    it.cloud = 'sending'; save();
    return window.IPCCloud.pushQuestion(it).then(function () {
      it.cloud = 'sent'; it.sentAt = Date.now(); delete it.cloudErr; save(); paint();
      return it;
    }).catch(function (e) {
      it.cloud = 'local';
      it.cloudErr = String((e && (e.code || e.message)) || 'error');
      save(); paint();
      return it;
    });
  }
  function retryPending() {
    data.asked.forEach(function (it) {
      if (it.resolved) return;
      if (it.cloud === 'sent' || it.cloud === 'sending') return;
      pushOne(it);
    });
  }
  function pullMine() {
    if (!cloud.ready || !window.IPCCloud || !window.IPCCloud.myQuestions) return;
    window.IPCCloud.myQuestions().then(function (list) {
      cloud.mine = Array.isArray(list) ? list : [];
      var byId = {};
      cloud.mine.forEach(function (x) { byId[x.id] = x; });
      data.asked.forEach(function (it) {
        if (byId[it.id]) { it.cloud = 'sent'; it.remote = byId[it.id].status || 'pending'; }
      });
      save(); paint();
    }).catch(function () {});
  }
  function pullAll() {
    if (!cloud.admin || !window.IPCCloud || !window.IPCCloud.listQuestions) return;
    window.IPCCloud.listQuestions().then(function (list) {
      cloud.all = (Array.isArray(list) ? list : []).sort(function (a, b) {
        return (Number(b.localTs || 0) - Number(a.localTs || 0));
      });
      paint();
    }).catch(function () { cloud.all = null; paint(); });
  }

  /* ===== ستايل ===== */
  function injectCSS() {
    if ($('qa-style')) return;
    var st = document.createElement('style');
    st.id = 'qa-style';
    st.textContent = [
      '.qa-tabs{display:flex;gap:6px;margin-bottom:10px}',
      '.qa-tabs .chip-btn{flex:1}',
      '.qa-st{display:inline-block;font-size:10.5px;font-weight:800;border-radius:8px;padding:3px 8px;margin-bottom:8px}',
      '.qa-st.ok{color:#0f5132;background:#e6f4ec}',
      '.qa-st.pend{color:#8a5a00;background:#fdf3e3}',
      '.qa-st.esc{color:#8a1c1c;background:#fdeceb}',
      '.qa-q{font-size:13.5px;font-weight:700;line-height:1.6;margin:0 0 8px}',
      '.qa-a{font-size:13px;line-height:1.85;background:#f4f8fa;border-radius:11px;padding:10px 12px;white-space:pre-wrap}',
      '.qa-esc{font-size:12.5px;line-height:1.8;background:#fdeceb;border:1px solid #e3a9a4;color:#8a1c1c;border-radius:11px;padding:10px 12px;font-weight:700}',
      '.qa-refs{margin-top:9px;display:grid;gap:6px}',
      '.qa-ref{display:flex;gap:7px;align-items:flex-start;font-size:11.5px;line-height:1.6;background:#fff;border:1px solid var(--line);border-radius:10px;padding:8px 10px}',
      '.qa-ref a{color:var(--teal-d);text-decoration:none;word-break:break-all}',
      '.qa-ref b{font-weight:800;flex:none;color:var(--teal-d)}',
      '.qa-meta{font-size:10.5px;color:var(--muted);font-weight:700;margin-top:9px;line-height:1.6}',
      '.qa-item{border-top:1px solid #eef3f6;padding:10px 0}',
      '.qa-item:first-of-type{border-top:0;padding-top:0}',
      '.qa-item p{font-size:12.5px;font-weight:600;line-height:1.6;margin:0 0 5px}',
      '.qa-item .qa-meta{margin-top:4px}',
      '.qa-btnrow{display:flex;gap:7px;flex-wrap:wrap;margin-top:9px}',
      '.qa-btnrow .btn{flex:1 1 46%;min-height:48px;font-size:12px}',
      '.qa-tag{font-size:10px;font-weight:800;border-radius:6px;padding:2px 6px;background:#f2f7f9;color:var(--muted)}',
      '.qa-tag.on{background:#e6f4ec;color:var(--green)}',
      '.qa-copy{width:100%;margin-top:8px;font-size:11px;font-family:ui-monospace,monospace;direction:ltr;text-align:left;min-height:120px}',
      '.qa-steps{font-size:11.5px;line-height:1.9;color:#33484f;margin:0;padding-inline-start:18px}'
    ].join('');
    document.head.appendChild(st);
  }

  /* ===== واجهة ===== */
  function tabs() {
    function t(k, s) { return '<button class="chip-btn' + (view === k ? ' on' : '') + '" type="button" data-qa-view="' + k + '">' + s + '</button>'; }
    return '<div class="qa-tabs">' + t('ask', 'اسأل') + t('lib', 'المكتبة') + t('queue', 'أسئلة في الانتظار') + '</div>';
  }

  function askView() {
    var who = data.lastWho || '', cat = data.lastCat || 'غير محدد';
    var h = '<div class="card tr-head"><b>اسألني</b><small>اسأل في مكافحة العدوى، والرد بييجي من مكتبة الإجابات اللي فريق مكافحة العدوى معتمدها</small></div>';
    h += '<div class="card tr-block">' +
      '<div class="fld"><label>السؤال</label><textarea class="tr-ta" id="qa-q" rows="4" placeholder="اكتب سؤالك هنا…"></textarea></div>' +
      '<div class="tr-two" style="margin-top:8px">' +
      '<div class="fld"><label>اسمك (اختياري)</label><input id="qa-who" type="text" value="' + esc(who) + '" placeholder="الاسم"></div>' +
      '<div class="fld"><label>الفئة</label><select id="qa-cat">' + CATS.map(function (c) {
        return '<option value="' + esc(c) + '"' + (c === cat ? ' selected' : '') + '>' + esc(c) + '</option>';
      }).join('') + '</select></div>' +
      '</div>' +
      '<button class="btn btn-primary" type="button" data-qa-ask="1" style="width:100%;margin-top:10px">ابعت السؤال</button>' +
      '<div class="tr-err" id="qa-err">' + esc(msg) + '</div>' +
      '</div>';
    if (last) h += resultCard();
    h += mineCard();
    h += '<div class="tr-note">الردود من مكتبة معتمدة، والتطبيق بيقارن سؤالك بالأسئلة اللي اتسألت قبل كده. لو السؤال جديد بيتحفظ في الطابور ويتبعت لفريق مكافحة العدوى، ولحد ما الإجابة تتنشر بيظهر «قيد الإجابة» — التطبيق مابيخترعش إجابة.</div>';
    return h;
  }

  /* حالة السؤال بلغة صريحة: وصل للفريق ولا لسه على الجهاز */
  function askState(it) {
    if (it.resolved) return { chip: 'اتجاوب', line: 'الإجابة ظهرت في المكتبة.' };
    if (it.cloud === 'sent' || it.remote) {
      return { chip: 'قيد الإجابة', line: 'السؤال اتروح لفريق مكافحة العدوى (' + arDate(it.sentAt || it.ts) + '). الإجابة بتظهر هنا لوحدها أول ما تتنشر في المكتبة — مش محتاج تسأل تاني.' };
    }
    if (it.cloud === 'sending') return { chip: 'بيتبعت', line: 'بيتبعت لفريق مكافحة العدوى دلوقتي…' };
    return { chip: 'محفوظ على الجهاز', line: 'السؤال محفوظ على الجهاز ومش اتبعت للسيرفر (مفيش نت أو تسجيل دخول). من «الطابور» تقدر تنزّله كملف وتبعته لفريق مكافحة العدوى.' };
  }

  function mineCard() {
    var list = data.asked.slice(-6).reverse();
    if (!list.length) return '';
    var h = '<div class="card tr-block"><div class="tr-bh">أسئلتي</div>';
    list.forEach(function (it) {
      var e = it.resolved ? entryById(it.resolved) : null;
      if (e) {
        h += '<div class="qa-item">' + entryBody(e, false) +
          '<div class="qa-meta">سؤالك: ' + esc(it.q) + ' · ' + esc(arDate(it.ts)) + '</div></div>';
      } else {
        var st = askState(it);
        h += '<div class="qa-item"><p>' + esc(it.q) + '</p>' +
          '<div class="qa-meta">' + esc(arDate(it.ts)) + ' · ' + esc(st.chip) + '</div></div>';
      }
    });
    h += '</div>';
    return h;
  }

  function resultCard() {
    if (last.kind === 'match') {
      var e = last.entry;
      return '<div class="card tr-block">' + entryBody(e, true) +
        '<div class="qa-meta">اتسأل قبل كده ' + timesOf(e) + ' مرة — والمرة دي اتسجلت.</div></div>';
    }
    if (last.kind === 'near') {
      return '<div class="card tr-block"><div class="qa-st pend">يمكن قريب من سؤال قديم</div>' +
        '<p class="qa-q">' + esc(last.entry.q) + '</p>' +
        '<div class="qa-meta">ده أقرب سؤال في المكتبة. هو نفس سؤالك؟</div>' +
        '<div class="qa-btnrow"><button class="btn btn-primary" type="button" data-qa-same="1">أيوه، نفس السؤال</button>' +
        '<button class="btn" type="button" data-qa-new="1">لأ، ده سؤال جديد</button></div></div>';
    }
    var it = last.item;
    var st = askState(it);
    return '<div class="card tr-block"><div class="qa-st pend">قيد الإجابة</div>' +
      '<p class="qa-q">' + esc(it.q) + '</p>' +
      '<div class="qa-meta">' + esc(st.line) + '</div>' +
      '<div class="qa-btnrow"><button class="btn" type="button" data-qa-view="queue">شوف أسئلتي</button></div></div>';
  }

  function timesOf(e) {
    return (Number(e.asked || 0) + Number(data.counts[e.id] || 0)) || 0;
  }

  function entryBody(e, open) {
    var st = (e.status || 'answered');
    var chip = st === 'escalate' ? '<div class="qa-st esc">ارجع لفريق مكافحة العدوى</div>'
      : st === 'pending' ? '<div class="qa-st pend">قيد الإجابة</div>'
        : '<div class="qa-st ok">مُجاب</div>';
    var h = chip + '<p class="qa-q">' + esc(e.q) + '</p>';
    if (st === 'escalate') {
      h += '<div class="qa-esc">' + esc(e.a || e.note || 'السؤال ده محتاج رأي فريق مكافحة العدوى — مش منشور له رد ثابت.') + '</div>';
    } else if (e.a) {
      h += '<div class="qa-a">' + esc(e.a) + '</div>';
    } else {
      h += '<div class="qa-esc">لسه مفيش إجابة منشورة للسؤال ده.</div>';
    }
    var rs = refsOf(e);
    if (rs.length) {
      h += '<div class="qa-refs">' + rs.map(function (r, i) {
        return '<div class="qa-ref"><b>' + (i + 1) + '</b><span>' + esc(r.label) +
          (r.url ? ' <a href="' + esc(r.url) + '" target="_blank" rel="noopener">' + esc(r.url) + '</a>' : '') + '</span></div>';
      }).join('') + '</div>';
    }
    h += '<div class="qa-meta">' +
      (e.answered_by ? ('أجاب: ' + esc(e.answered_by) + ' · ') : '') +
      (e.date ? esc(e.date) : '') +
      ' · اتسأل ' + timesOf(e) + ' مرة</div>';
    if (open) {
      var isCand = !!(data.cand[e.id] || e.approved_exam);
      h += '<div class="qa-btnrow"><button class="btn' + (isCand ? ' btn-primary' : '') + '" type="button" data-qa-cand="' + esc(e.id) + '">' +
        (isCand ? '✓ مرشح للامتحان' : 'علّمه مرشح للامتحان') + '</button></div>';
    }
    return h;
  }

  function libView() {
    var all = entries();
    var h = '<div class="card tr-head"><b>مكتبة الأسئلة</b><small>' + all.length + ' سؤال' +
      (lib && lib.updated ? (' · آخر تحديث ' + esc(lib.updated)) : '') + '</small></div>';
    if (libState === 'loading' || libState === 'idle') {
      h += '<div class="empty">بيحمّل المكتبة…</div>';
      loadLib();
      return h;
    }
    if (libState === 'err') {
      h += '<div class="tr-err">المكتبة مش واصلة (ممكن مفيش نت). الأسئلة اللي سألتها محفوظة على الجهاز ومش هتضيع.</div>';
    }
    if (!all.length) {
      h += '<div class="empty">المكتبة فاضية لسه. أي سؤال هيتحفظ في الطابور لحد ما الإجابات تتنشر.</div>';
      return h;
    }
    var cand = all.filter(function (e) { return data.cand[e.id] || e.approved_exam; });
    h += '<div class="tr-note">التكرار بيتحسب على الجهاز ده، وبيطلع مع ملف الطابور عشان يتحدّث في المكتبة المنشورة. ' +
      (cand.length ? (cand.length + ' سؤال متعلّم كمرشح للامتحان.') : 'مفيش أسئلة متعلّمة كمرشح للامتحان.') + '</div>';
    if (cand.length) {
      h += '<div class="card tr-block"><button class="btn" type="button" data-qa-exc="1" style="width:100%">تنزيل المرشحين للامتحان (JSON)</button>' +
        '<div class="hint" style="margin-top:6px">الملف ده بيتحوّل لسؤال اختيار من متعدد بعد مراجعتك. مفيش سؤال بيروح لبنك الامتحان لوحده.</div></div>';
    }
    all.forEach(function (e) {
      h += '<div class="card tr-block">' + entryBody(e, true) + '</div>';
    });
    return h;
  }

  function pending() { return data.asked.filter(function (x) { return !x.resolved; }); }
  function resolvedList() { return data.asked.filter(function (x) { return !!x.resolved; }); }

  function queueView() {
    var p = pending(), r = resolvedList();
    var h = '<div class="card tr-head"><b>أسئلتي — أسئلة في الانتظار</b><small>' + p.length + ' مستني إجابة · ' + r.length + ' اتجاوب' +
      (cloud.ready ? ' · متصل بالسيرفر' : ' · على الجهاز') + '</small></div>';
    if (p.length) {
      h += '<div class="card tr-block"><div class="tr-bh">مستنية إجابة (' + p.length + ')</div>';
      p.forEach(function (it) {
        var st = askState(it);
        h += '<div class="qa-item"><p>' + esc(it.q) + '</p>' +
          '<div class="qa-meta">' + esc(it.who || 'بدون اسم') + ' · ' + esc(it.cat || 'غير محدد') + ' · ' + esc(arDate(it.ts)) +
          ' · <span class="qa-tag' + (it.cloud === 'sent' ? ' on' : '') + '">' + esc(st.chip) + '</span></div>' +
          '<div class="qa-meta">' + esc(st.line) + '</div></div>';
      });
      h += '</div>';
    }
    if (r.length) {
      h += '<div class="card tr-block"><div class="tr-bh">اتجاوب (' + r.length + ')</div>';
      r.forEach(function (it) {
        var e = entryById(it.resolved);
        h += '<div class="qa-item"><p>' + esc(it.q) + '</p>' +
          '<div class="qa-meta">الإجابة ظهرت في المكتبة' + (e && e.date ? (' · ' + esc(e.date)) : '') + '</div>';
        if (e) h += entryBody(e, false);
        h += '</div>';
      });
      h += '</div>';
    }
    if (!p.length && !r.length) h += '<div class="empty">مفيش أسئلة لسه. أول ما تسأل، السؤال بيظهر هنا.</div>';
    if (cloud.admin) h += teamQueueCard();
    h += teamToolsCard();
    return h;
  }

  /* لو الحساب مشرف (فريق مكافحة العدوى): الطابور كله من السيرفر */
  function teamQueueCard() {
    var h = '<div class="card tr-block"><div class="tr-bh">طابور فريق مكافحة العدوى (من السيرفر)</div>';
    if (!cloud.all) {
      h += '<div class="hint">بيحمّل… لو فضل كده مفيش اتصال.</div>';
      pullAll();
    } else if (!cloud.all.length) {
      h += '<div class="hint">مفيش أسئلة على السيرفر لسه.</div>';
    } else {
      h += '<div class="hint">' + cloud.all.length + ' سؤال من الأعضاء المعتمدين. الأحدث فوق.</div>';
      cloud.all.slice(0, 50).forEach(function (x) {
        h += '<div class="qa-item"><p>' + esc(x.q) + '</p><div class="qa-meta">' +
          esc(x.who || 'بدون اسم') + ' · ' + esc(x.cat || '') + (x.facilityName ? (' · ' + esc(x.facilityName)) : '') +
          ' · ' + esc(arDate(x.localTs || Date.now())) + ' · <span class="qa-tag">' + esc(x.status || 'pending') + '</span></div></div>';
      });
    }
    h += '<div class="qa-btnrow"><button class="btn" type="button" data-qa-reload="1">تحديث</button>' +
      '<button class="btn" type="button" data-qa-expall="1">تنزيل طابور الفريق (JSON)</button></div></div>';
    return h;
  }

  /* أدوات الإجابة — للمشرف؛ الأعضاء العاديين مش محتاجينها */
  function teamToolsCard() {
    var p = pending();
    var h = '<div class="card tr-block"><div class="tr-bh">لو انت من فريق مكافحة العدوى</div>' +
      '<ol class="qa-steps">' +
      '<li>الأسئلة الجديدة بتوصل هنا وبالسيرفر (لو الحساب مشرف) — أو في ملف الطابور.</li>' +
      '<li>الإجابة بتتكتب بره التطبيق وتتنشر في مكتبة answers.json، فتظهر لكل الأعضاء تلقائي.</li>' +
      '<li>مفيش إجابة بتتولد جوه التطبيق، ومفيش سؤال بيروح لبنك الامتحان لوحده.</li>' +
      '</ol><div class="qa-btnrow">' +
      '<button class="btn" type="button" data-qa-exp="1">تنزيل أسئلتي اللي على الجهاز (' + p.length + ')</button>' +
      '<button class="btn" type="button" data-qa-copy="1">انسخها كنص</button>' +
      '<button class="btn" type="button" data-qa-import="1">استيراد ردود (JSON)</button>' +
      '<button class="btn" type="button" data-qa-reload="1">حدّث المكتبة</button>' +
      '</div>' +
      '<input type="file" id="qa-file" accept=".json,application/json" style="display:none">' +
      '<div class="tr-err" id="qa-qerr">' + esc(msg) + '</div></div>';
    return h;
  }

  function inner() {
    if (view === 'lib') return tabs() + libView();
    if (view === 'queue') return tabs() + queueView();
    return tabs() + askView();
  }
  function paint() {
    var box = $('qaRoot');
    if (box) box.innerHTML = inner();
  }

  function html() {
    injectCSS();
    load();
    if (!lib) loadLib();
    initCloud();
    return '<div id="qaRoot">' + inner() + '</div>';
  }

  /* ===== أفعال ===== */
  function readForm() {
    var q = (($('qa-q') || {}).value || '').trim();
    var who = (($('qa-who') || {}).value || '').trim();
    var cat = (($('qa-cat') || {}).value || 'غير محدد');
    return { q: q, who: who, cat: cat };
  }
  function doAsk() {
    var f = readForm();
    msg = '';
    if (f.q.length < 8) { msg = 'اكتب السؤال الأول — ٨ حروف على الأقل.'; paint(); return; }
    data.lastWho = f.who;
    data.lastCat = f.cat;
    var b = best(f.q);
    if (b && b.s >= MATCH) {
      data.counts[b.e.id] = Number(data.counts[b.e.id] || 0) + 1;
      last = { kind: 'match', entry: b.e, s: b.s, q: f.q };
      save(); paint(); toast('لقينا الإجابة في المكتبة');
      return;
    }
    var it = { id: uid(), q: f.q, who: f.who, cat: f.cat, ts: Date.now(), sent: false };
    data.asked.push(it);
    save();
    if (b && b.s >= NEAR) { last = { kind: 'near', entry: b.e, s: b.s, item: it }; }
    else { last = { kind: 'new', item: it }; }
    paint();
    pushOne(it).then(function () { paint(); });
    toast('السؤال اتحفظ');
  }
  function confirmSame() {
    if (!last || last.kind !== 'near') return;
    data.counts[last.entry.id] = Number(data.counts[last.entry.id] || 0) + 1;
    data.asked = data.asked.filter(function (x) { return x.id !== last.item.id; });
    last = { kind: 'match', entry: last.entry, s: last.s, q: last.item.q };
    save(); paint(); toast('اتحسب على السؤال القديم');
  }
  function confirmNew() {
    if (!last || last.kind !== 'near') return;
    last = { kind: 'new', item: last.item };
    paint(); toast('اتحفظ كسؤال جديد');
  }
  function queueJson() {
    var p = pending();
    p.forEach(function (it) { it.sent = true; });
    save();
    var rep = {};
    Object.keys(data.counts).forEach(function (k) { if (data.counts[k]) rep[k] = data.counts[k]; });
    return {
      app: 'ipc-tracker', kind: 'ask-queue', build: BUILD, exported: new Date().toISOString(),
      pending: p.map(function (it) {
        return { id: it.id, q: it.q, who: it.who || '', cat: it.cat || '', asked_at: new Date(it.ts).toISOString(), near: (it.near || '') };
      }),
      repeats: rep
    };
  }
  function candidatesJson() {
    var all = entries().filter(function (e) { return data.cand[e.id] || e.approved_exam; });
    return {
      app: 'ipc-tracker', kind: 'ask-exam-candidates', build: BUILD, exported: new Date().toISOString(),
      entries: all.map(function (e) {
        return { id: e.id, q: e.q, a: e.a || '', refs: refsOf(e), answered_by: e.answered_by || '', date: e.date || '' };
      })
    };
  }
  function download(name, obj) {
    try {
      var blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url; a.download = name;
      document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(url); if (a.parentNode) a.parentNode.removeChild(a); }, 1500);
      return true;
    } catch (e) { return false; }
  }
  function copyQueue() {
    var txt = JSON.stringify(queueJson(), null, 2);
    var box = $('qaRoot');
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(function () { toast('الطابور اتنسخ'); }, function () { showCopy(txt); });
    } else showCopy(txt);
    if (box) { /* نص للنسخ اليدوي برضه */ }
  }
  function showCopy(txt) {
    var box = $('qaRoot');
    if (!box) return;
    var old = $('qa-copytxt');
    if (old) old.parentNode.removeChild(old);
    var ta = document.createElement('textarea');
    ta.id = 'qa-copytxt'; ta.className = 'tr-ta qa-copy'; ta.rows = 10; ta.value = txt;
    box.appendChild(ta);
    ta.focus(); ta.select();
    toast('انسخ النص اللي ظهر تحت');
  }
  function importFile(file) {
    var fr = new FileReader();
    fr.onload = function () {
      var j = null;
      try { j = JSON.parse(String(fr.result)); } catch (e) { j = null; }
      var arr = null;
      if (Array.isArray(j)) arr = j;
      else if (j && Array.isArray(j.entries)) arr = j.entries;
      else if (j && Array.isArray(j.library)) arr = j.library;
      if (!arr) { msg = 'الملف مش فيه إجابات (المطلوب entries أو library أو مصفوفة).'; paint(); return; }
      var n = 0;
      arr.forEach(function (e) {
        if (!e || !e.q) return;
        if (!e.id) e.id = 'imp-' + String(e.q).slice(0, 16);
        data.imported = data.imported.filter(function (x) { return x.id !== e.id; });
        data.imported.push(e);
        n++;
      });
      msg = '';
      save(); resolveQueue();
      libState = 'ok';
      paint();
      toast('اتضاف ' + n + ' إجابة للمكتبة');
    };
    fr.readAsText(file);
  }

  function bind(root) {
    if (!root || root._qaBound) return;
    root._qaBound = true;
    root.addEventListener('click', function (e) {
      var el = e.target.closest('[data-qa-view],[data-qa-ask],[data-qa-same],[data-qa-new],[data-qa-cand],[data-qa-exp],[data-qa-copy],[data-qa-import],[data-qa-exc],[data-qa-reload]');
      if (!el) return;
      if (el.hasAttribute('data-qa-view')) { view = el.getAttribute('data-qa-view'); msg = ''; paint(); window.scrollTo(0, 0); return; }
      if (el.hasAttribute('data-qa-ask')) { doAsk(); return; }
      if (el.hasAttribute('data-qa-same')) { confirmSame(); return; }
      if (el.hasAttribute('data-qa-new')) { confirmNew(); return; }
      if (el.hasAttribute('data-qa-cand')) {
        var id = el.getAttribute('data-qa-cand');
        data.cand[id] = !data.cand[id];
        save(); paint();
        toast(data.cand[id] ? 'اتعلّم كمرشح للامتحان' : 'اتشال من المرشحين');
        return;
      }
      if (el.hasAttribute('data-qa-exp')) {
        var ok = download('ask-queue-' + (BUILD || today()) + '.json', queueJson());
        paint();
        toast(ok ? 'ملف الطابور اتنزّل' : 'التنزيل مافتحش — استخدم «انسخ الطابور كنص»');
        return;
      }
      if (el.hasAttribute('data-qa-exc')) {
        var ok2 = download('ask-candidates-' + (BUILD || today()) + '.json', candidatesJson());
        toast(ok2 ? 'ملف المرشحين اتنزّل' : 'التنزيل مافتحش');
        return;
      }
      if (el.hasAttribute('data-qa-expall')) {
        var all = (cloud.all || []).map(function (x) {
          return { id: x.id, q: x.q, who: x.who || '', cat: x.cat || '', facility: x.facilityName || '', asked_at: x.localTs || 0, status: x.status || 'pending' };
        });
        var ok3 = download('ask-team-queue-' + (BUILD || today()) + '.json', { app: 'ipc-tracker', kind: 'ask-team-queue', build: BUILD, exported: new Date().toISOString(), pending: all });
        toast(ok3 ? 'ملف الطابور اتنزّل' : 'التنزيل مافتحش');
        return;
      }
      if (el.hasAttribute('data-qa-copy')) { copyQueue(); return; }
      if (el.hasAttribute('data-qa-reload')) {
        lib = null; libState = 'idle'; msg = ''; loadLib(true);
        pullMine(); if (cloud.admin) pullAll();
        paint(); toast('بيحدّث…');
        return;
      }
      if (el.hasAttribute('data-qa-import')) { var f = $('qa-file'); if (f) f.click(); return; }
    });
    root.addEventListener('change', function (e) {
      var f = e.target;
      if (f && f.id === 'qa-file' && f.files && f.files[0]) importFile(f.files[0]);
    });
  }

  return {
    html: html, bind: bind,
    _score: score, _norm: norm,
    _pendingCount: function () { load(); return pending().length; }
  };
})();
