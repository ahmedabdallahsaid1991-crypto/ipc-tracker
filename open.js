/* IPC tracker — العضو المفتوح: بيسجّل نفسه بالاسم والفئة، بيمتحن من مسار الفريق الطبي،
   وبيشوف نتيجته هو بس. محتاجين موافقة مشرف، والنتيجة بتوصل للمشرف كطابور مراجعة.
   كله مقفول ورا فلاج واحد تحت — لغاية ما صلاحياته تتحدد. */
window.IPC_OPEN_MEMBER = {
  enabled: false,          /* ← الفلاج. خليها true وانشر، وبس. */
  size: 15,                /* عدد أسئلة امتحان العضو المفتوح */
  label: 'عضو مفتوح'
};

window.IPCOpen = (function () {
  'use strict';

  var CATS = [{ id: 'nur', t: 'تمريض' }, { id: 'doc', t: 'طبيب' }, { id: 'wkr', t: 'عامل' }, { id: 'tech', t: 'فني' }];
  var CAT_ALIAS = { 'تمريض': 'nur', 'طبيب بشري': 'doc', 'طبيب أسنان': 'doc', 'طبيب': 'doc', 'صيدلي': 'tech', 'علاج طبيعي': 'tech', 'فني': 'tech', 'عمال': 'wkr', 'عامل': 'wkr', 'فئات أخرى': 'tech' };
  var data = { attempts: [], lastWho: '' };
  var st = { exam: null, answers: {}, startedAt: 0, done: null, view: 'exam', err: '', msg: '', busy: false };
  var cloud = { ready: false, member: null, all: null, admin: false, err: '' };
  var booted = false;

  function $(id) { return document.getElementById(id); }
  function flag() { return !!(window.IPC_OPEN_MEMBER && window.IPC_OPEN_MEMBER.enabled === true); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function uid() { return 'att' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); }
  function arDate(ts) {
    try { return new Date(ts).toLocaleDateString('ar-EG', { day: 'numeric', month: 'short', year: 'numeric' }); }
    catch (e) { return ''; }
  }
  function toast(m) {
    var t = $('toast');
    if (!t) return;
    t.textContent = m;
    t.classList.add('on');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { t.classList.remove('on'); }, 2400);
  }
  function load() {
    var d = null;
    try { d = IPCStore.getBlob ? IPCStore.getBlob('open') : null; } catch (e) { d = null; }
    data = (d && typeof d === 'object') ? d : {};
    if (!Array.isArray(data.attempts)) data.attempts = [];
    if (typeof data.lastWho !== 'string') data.lastWho = '';
  }
  function save() { try { if (IPCStore.setBlob) IPCStore.setBlob('open', data); } catch (e) {} }

  /* ===== الدور والفلاج ===== */
  function member() { return cloud.member; }
  function isOpen() {
    var m = member();
    return !!(flag() && m && m.status === 'active' && m.role === 'open');
  }
  function isAdmin() {
    var m = member();
    return !!(flag() && m && m.status === 'active' && m.role === 'admin');
  }

  /* ===== القفل: العضو المفتوح بيشوف شاشته وبس ===== */
  function lock() {
    if (!isOpen()) return;
    var btns = document.querySelectorAll('#tabs button');
    for (var i = 0; i < btns.length; i++) {
      if (btns[i].getAttribute('data-screen') !== 'myexam') btns[i].style.display = 'none';
    }
    var g = $('gnav'); if (g) g.style.display = 'none';
    var s = $('gsBtn'); if (s) s.style.display = 'none';
    var d = $('dock'); if (d) d.style.display = 'none';
    var add = $('dockAdd'); if (add) add.style.display = 'none';
    var b = document.querySelector('#tabs button[data-screen="myexam"]');
    if (b) { try { b.click(); } catch (e) {} }
  }
  function unlock() {
    var btns = document.querySelectorAll('#tabs button');
    for (var i = 0; i < btns.length; i++) btns[i].style.display = '';
    var g = $('gnav'); if (g) g.style.display = '';
    var s = $('gsBtn'); if (s) s.style.display = '';
    hideOwn();
  }
  /* شاشات العضو المفتوح ما بتظهرش غير لصاحبها */
  function hideOwn() {
    var b1 = document.querySelector('#tabs button[data-screen="myexam"]');
    var b2 = document.querySelector('#tabs button[data-screen="openrev"]');
    if (b1) b1.style.display = 'none';
    if (b2) b2.style.display = 'none';
  }

  /* ===== الستايل ===== */
  function injectCSS() {
    if ($('op-style')) return;
    var el = document.createElement('style');
    el.id = 'op-style';
    el.textContent = [
      '.op-card{background:var(--card);border:1px solid var(--line);border-radius:20px;box-shadow:var(--shadow);padding:14px;margin-bottom:10px}',
      '.op-head b{display:block;font-size:15px}',
      '.op-head small{display:block;font-size:11px;color:var(--muted);margin-top:3px}',
      '.op-q{font-size:13.5px;font-weight:700;line-height:1.6;margin:0 0 8px}',
      '.op-opt{display:block;width:100%;text-align:right;min-height:48px;border:1px solid var(--line);background:#f8fbfc;border-radius:11px;padding:10px 12px;font-size:13px;font-weight:600;color:var(--ink);margin-bottom:6px}',
      '.op-opt.on{background:#e6f4ef;border-color:#8fcfae;color:#0f5132}',
      '.op-opt.ok{background:#e6f4ec;border-color:#8fcfae;color:var(--green)}',
      '.op-opt.bad{background:#fdeceb;border-color:#e3a9a4;color:var(--red)}',
      '.op-num{font-size:10px;font-weight:800;color:var(--muted);background:#f2f7f9;border-radius:6px;padding:2px 6px;margin-inline-end:6px}',
      '.op-score{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;text-align:center;margin-bottom:10px}',
      '.op-score b{display:block;font-size:20px;font-weight:800;color:var(--teal-d)}',
      '.op-score small{display:block;font-size:10px;color:var(--muted)}',
      '.op-item{border-top:1px solid #eef3f6;padding:9px 0}',
      '.op-item:first-of-type{border-top:0;padding-top:0}',
      '.op-item p{font-size:12.5px;font-weight:600;line-height:1.6;margin:0 0 4px}',
      '.op-meta{font-size:10.5px;color:var(--muted);font-weight:700;line-height:1.7}',
      '.op-tag{font-size:10px;font-weight:800;border-radius:6px;padding:2px 6px;background:#f2f7f9;color:var(--muted)}',
      '.op-tag.ok{background:#e6f4ec;color:var(--green)}',
      '.op-tag.pend{background:#fdf3e3;color:#8a5a00}',
      '.op-err{font-size:11.5px;line-height:1.7;color:#9b1c1c;background:#fdeceb;border:1px solid #e3a9a4;border-radius:10px;padding:8px 10px;margin-top:8px;font-weight:700}',
      '.op-err:empty{display:none}',
      '.op-note{background:#fff7e8;border:1px solid #f0dcb4;color:#7a4d05;border-radius:12px;padding:9px 11px;font-size:11.5px;line-height:1.7;margin-bottom:10px;font-weight:600}',
      '.op-btn{min-height:48px}'
    ].join('');
    document.head.appendChild(el);
  }

  /* ===== التسجيل الذاتي (في بوابة الدخول) ===== */
  function gateForm() {
    if ($('op-gate')) return;
    var card = document.querySelector('#authGate .authcard');
    if (!card) return;
    var box = document.createElement('div');
    box.id = 'op-gate';
    box.style.cssText = 'margin-top:12px;padding-top:12px;border-top:1px dashed #d8e3e8';
    box.innerHTML =
      '<div style="font-size:12px;font-weight:800;color:#0f5f66;margin-bottom:8px">امتحن كعضو مفتوح (من غير انضمام للمستشفى)</div>' +
      '<div class="fld"><label for="op-name">الاسم</label><input id="op-name" type="text" placeholder="اسمك كما تحب أن يظهر"></div>' +
      '<div class="fld" style="margin-top:8px"><label for="op-cat">الفئة</label><select id="op-cat">' +
      CATS.map(function (c) { return '<option value="' + c.id + '">' + c.t + '</option>'; }).join('') + '</select></div>' +
      '<div class="fld" style="margin-top:8px"><label for="op-email">الإيميل</label><input id="op-email" type="email" inputmode="email" autocomplete="username"></div>' +
      '<div class="fld" style="margin-top:8px"><label for="op-pass">الباسورد (6 حروف على الأقل)</label><input id="op-pass" type="password" autocomplete="new-password"></div>' +
      '<div class="op-err" id="op-gate-err"></div>' +
      '<button class="btn btn-primary" type="button" id="op-gate-go" style="width:100%;margin-top:8px;min-height:48px">سجّل وابدأ الامتحان</button>';
    card.insertBefore(box, card.querySelector('.authnote') || null);
    $('op-gate-go').addEventListener('click', doRegister);
  }
  function doRegister() {
    var name = (($('op-name') || {}).value || '').trim();
    var cat = (($('op-cat') || {}).value || 'nur');
    var email = (($('op-email') || {}).value || '').trim();
    var pass = (($('op-pass') || {}).value || '');
    var err = $('op-gate-err');
    function fail(m) { if (err) err.textContent = m; }
    if (name.length < 3) return fail('اكتب اسمك (٣ حروف على الأقل).');
    if (!email) return fail('اكتب إيميلك.');
    if (pass.length < 6) return fail('الباسورد ٦ حروف على الأقل.');
    if (!window.IPCAuth || !window.IPCAuth.signUp) return fail('تسجيل الدخول لسه بيحمّل — جرب تاني بعد لحظة.');
    fail('');
    var btn = $('op-gate-go');
    if (btn) { btn.disabled = true; btn.textContent = 'بيتسجل…'; }
    window.IPCAuth.signUp(email, pass).then(function () {
      return window.IPCAuth.started;
    }).then(function () {
      if (!window.IPCCloud || !window.IPCCloud.selfRegisterOpen) throw new Error('cloud');
      return window.IPCCloud.selfRegisterOpen(name, cat);
    }).then(function () {
      toast('اتسجلت — يلا نبدأ');
      return window.IPCCloud.reload ? window.IPCCloud.reload() : null;
    }).then(function () {
      if (btn) { btn.disabled = false; btn.textContent = 'سجّل وابدأ الامتحان'; }
      boot(true);
    }).catch(function (e) {
      if (btn) { btn.disabled = false; btn.textContent = 'سجّل وابدأ الامتحان'; }
      fail(window.IPCAuth && window.IPCAuth.msgOf ? window.IPCAuth.msgOf(e) : ('حصلت مشكلة: ' + ((e && (e.code || e.message)) || 'غير معروفة')));
    });
  }

  /* ===== الامتحان ===== */
  function startExam() {
    st.err = ''; st.msg = ''; st.busy = true; paint();
    var cat = (member() && member().cat) || 'nur';
    var size = Number(window.IPC_OPEN_MEMBER.size) || 15;
    Promise.resolve(window.IPCExam ? IPCExam.load() : null).then(function () {
      var exams = window.IPCExam.sample({ dept: 'بدون قسم محدد', cat: cat, count: 1, size: size, diff: 'mix', sections: null });
      var ex = exams && exams[0];
      if (!ex) throw new Error('nogen');
      st.exam = ex; st.answers = {}; st.startedAt = Date.now(); st.done = null; st.busy = false;
      paint(); window.scrollTo(0, 0);
    }).catch(function () {
      st.busy = false; st.err = 'مش قادر أجهّز الامتحان دلوقتي — اتأكد إن فيه نت وجرب تاني.';
      paint();
    });
  }
  function optOrder(q) {
    if (window.IPCShuffle) return window.IPCShuffle.order(q.id, q.options, !!q.fixed);
    var o = []; for (var i = 0; i < (q.options || []).length; i++) o.push(i);
    return o;
  }
  function choose(qid, oi) { st.answers[qid] = oi; paint(); }
  function submit() {
    var ex = st.exam;
    if (!ex) return;
    var unanswered = ex.qs.filter(function (q) { return st.answers[q.id] == null; });
    if (unanswered.length) { st.err = 'فيه ' + unanswered.length + ' سؤال لسه ما اتجاوبش.'; paint(); return; }
    var correct = 0;
    var rows = ex.qs.map(function (q) {
      var ok = st.answers[q.id] === q.answer;
      if (ok) correct++;
      return { id: q.id, chosen: st.answers[q.id], answer: q.answer, ok: !!ok };
    });
    var rec = {
      id: uid(), ts: Date.now(), examNo: ex.no, size: ex.qs.length, correct: correct,
      pct: ex.qs.length ? Math.round((correct / ex.qs.length) * 1000) / 10 : null,
      cat: (member() && member().cat) || '', catName: catName((member() && member().cat) || ''),
      name: (member() && member().name) || '', track: 'med', rows: rows, cloud: 'sending'
    };
    st.done = rec; st.err = '';
    data.attempts.push(rec);
    save(); paint();
    pushAttempt(rec).then(function () { paint(); });
  }
  function catName(id) {
    var t = '';
    CATS.forEach(function (c) { if (c.id === id) t = c.t; });
    return t;
  }
  function pushAttempt(rec) {
    if (!window.IPCCloud || !window.IPCCloud.pushAttempt || !cloud.ready) { rec.cloud = 'local'; save(); return Promise.resolve(rec); }
    return window.IPCCloud.pushAttempt(rec).then(function () {
      rec.cloud = 'sent'; rec.sentAt = Date.now(); save(); return rec;
    }).catch(function (e) {
      rec.cloud = 'local'; rec.cloudErr = String((e && (e.code || e.message)) || ''); save(); return rec;
    });
  }

  /* ===== الشاشات ===== */
  function examView() {
    var m = member() || {};
    var h = '<div class="op-card op-head"><b>امتحاني</b><small>' + esc(m.name || '') + ' · ' + esc(catName(m.cat || '') || '') +
      ' · امتحان من بنك الفريق الطبي، ' + (Number(window.IPC_OPEN_MEMBER.size) || 15) + ' سؤال</small></div>';
    if (st.err) h += '<div class="op-err">' + esc(st.err) + '</div>';
    if (!st.exam && !st.done) {
      h += '<div class="op-card"><div class="op-note">امتحان واحد في المرة، ونتيجتك بتظهرلك هنا وبتوصل لفريق مكافحة العدوى. مفيش حد تاني بيشوف نتيجتك.</div>' +
        '<button class="btn btn-primary op-btn" type="button" data-op="start" style="width:100%">' + (st.busy ? 'بيجهّز…' : 'ابدأ امتحان') + '</button></div>';
      h += myAttemptsCard();
      return h;
    }
    if (st.done) return resultCard() + myAttemptsCard();
    var ex = st.exam;
    var answered = ex.qs.filter(function (q) { return st.answers[q.id] != null; }).length;
    h += '<div class="op-card op-head"><b>الأسئلة</b><small>' + answered + ' من ' + ex.qs.length + ' اتجاوبوا</small></div>';
    ex.qs.forEach(function (q) {
      h += '<div class="op-card"><p class="op-q"><span class="op-num">' + q.n + '</span>' + esc(q.q) + '</p>';
      optOrder(q).forEach(function (oi) {
        h += '<button class="op-opt' + (st.answers[q.id] === oi ? ' on' : '') + '" type="button" data-op="pick" data-q="' + esc(q.id) + '" data-i="' + oi + '">' + esc(q.options[oi]) + '</button>';
      });
      h += '</div>';
    });
    h += '<div class="op-card"><button class="btn btn-primary op-btn" type="button" data-op="submit" style="width:100%">سلّم الامتحان</button>' +
      '<div class="op-meta" style="margin-top:8px">لازم تجاوب كل الأسئلة قبل التسليم.</div></div>';
    return h;
  }

  function resultCard() {
    var r = st.done;
    var h = '<div class="op-card op-head"><b>نتيجتك</b><small>' + esc(arDate(r.ts)) + ' · امتحان رقم ' + r.examNo + '</small></div>';
    h += '<div class="op-card"><div class="op-score">' +
      '<div><b>' + r.correct + '</b><small>صح</small></div>' +
      '<div><b>' + (r.size - r.correct) + '</b><small>غلط</small></div>' +
      '<div><b>' + (r.pct == null ? '—' : r.pct + '٪') + '</b><small>النسبة</small></div>' +
      '</div>' +
      '<div class="op-meta">' + (r.cloud === 'sent' ? 'النتيجة اتروحت لفريق مكافحة العدوى.' : 'النتيجة محفوظة على جهازك — مش اتبعتت للسيرفر (مفيش نت أو تسجيل دخول).') + '</div>' +
      '<button class="btn op-btn" type="button" data-op="again" style="width:100%;margin-top:10px">امتحان تاني</button></div>';
    h += '<div class="op-card"><div class="op-head" style="margin-bottom:8px"><b>مراجعة الأسئلة</b></div>';
    st.exam.qs.forEach(function (q) {
      var mine = st.answers[q.id];
      h += '<div class="op-item"><p><span class="op-num">' + q.n + '</span>' + esc(q.q) + '</p>';
      optOrder(q).forEach(function (oi) {
        var cls = oi === q.answer ? ' ok' : (oi === mine ? ' bad' : '');
        h += '<div class="op-opt' + cls + '" style="margin-bottom:4px">' + esc(q.options[oi]) + '</div>';
      });
      h += '<div class="op-meta">' + (mine === q.answer ? 'إجابتك صح' : 'إجابتك غلط') + (q.src ? (' · المصدر: ' + esc(q.src)) : '') + '</div></div>';
    });
    h += '</div>';
    return h;
  }

  function myAttemptsCard() {
    var list = data.attempts.slice(-8).reverse();
    if (!list.length) return '';
    var h = '<div class="op-card"><div class="op-head" style="margin-bottom:8px"><b>امتحاناتي</b></div>';
    list.forEach(function (a) {
      h += '<div class="op-item"><p>امتحان ' + a.examNo + ' · ' + esc(arDate(a.ts)) + '</p>' +
        '<div class="op-meta">' + a.correct + ' من ' + a.size + ' · ' + (a.pct == null ? '—' : a.pct + '٪') +
        ' · <span class="op-tag' + (a.cloud === 'sent' ? ' ok' : ' pend') + '">' + (a.cloud === 'sent' ? 'اتبعتت' : 'على الجهاز') + '</span></div></div>';
    });
    h += '</div>';
    return h;
  }

  /* ===== المشرف: طابور نتائج الأعضاء المفتوحين ===== */
  function reviewView() {
    var h = '<div class="op-card op-head"><b>امتحانات واردة</b><small>نتائج الأعضاء المفتوحين — الاسم اللي سجّلوا بيه، الدرجة، وتفاصيل الامتحان</small></div>';
    if (!cloud.ready) {
      h += '<div class="op-card"><div class="op-note">محتاج تسجيل دخول بحساب مشرف عشان تشوف الطابور.</div></div>';
      return h;
    }
    if (!cloud.all) {
      h += '<div class="op-card"><div class="op-meta">بيحمّل…</div><button class="btn op-btn" type="button" data-op="refresh" style="width:100%;margin-top:8px">تحديث</button></div>';
      pullAll();
      return h;
    }
    if (!cloud.all.length) {
      h += '<div class="op-card"><div class="op-meta">مفيش نتايج لسه.</div><button class="btn op-btn" type="button" data-op="refresh" style="width:100%;margin-top:8px">تحديث</button></div>';
      return h;
    }
    h += '<div class="op-card"><div class="op-meta">' + cloud.all.length + ' نتيجة. الأحدث فوق.</div>' +
      '<button class="btn op-btn" type="button" data-op="refresh" style="width:100%;margin-top:8px">تحديث</button></div>';
    var names = staffNames();
    cloud.all.slice(0, 60).forEach(function (a) {
      h += '<div class="op-card"><p class="op-q">' + esc(a.name || 'بدون اسم') + ' · ' + esc(catName(a.cat) || a.cat || '') + '</p>' +
        '<div class="op-meta">' + esc(arDate(a.localTs || a.ts || Date.now())) + ' · امتحان ' + esc(a.examNo || '—') + ' · ' +
        esc(a.correct) + ' من ' + esc(a.size) + (a.pct == null ? '' : (' · ' + esc(a.pct) + '٪')) + '</div>';
      if (a.staffId) h += '<div class="op-meta">متربط برقم المتدرب: <b>' + esc(a.staffName || a.linkedName || '') + '</b></div>';
      else if (a.linkedName) h += '<div class="op-meta">متربط بالاسم بس: <b>' + esc(a.linkedName) + '</b> — محتاج تأكيد في سجل المتدربين</div>';
      else if (names.length) {
        h += '<div class="fld" style="margin-top:8px"><label>اربطه بمتدرب في السجل</label><select data-op-link="' + esc(a.id) + '">' +
          '<option value="">— اختار —</option>' + names.map(function (n) { return '<option value="' + esc(n) + '">' + esc(n) + '</option>'; }).join('') +
          '</select></div>';
      }
      h += '</div>';
    });
    return h;
  }
  /* أسماء السجل للربط: من سيرفر المستشفى، ولو مفيش نت من سجل الجهاز */
  function staffNames() {
    if (Array.isArray(cloud.names)) return cloud.names;
    loadNames();
    var local = [];
    try {
      var d = IPCStore.getBlob ? IPCStore.getBlob('register') : null;
      if (d && Array.isArray(d.people)) local = d.people.map(function (p) { return String(p.name || '').trim(); }).filter(Boolean);
    } catch (e) {}
    return local.slice(0, 400);
  }
  function loadNames() {
    if (!cloud.ready || !window.IPCCloud || !window.IPCCloud.loadStaff) return;
    var fac = (cloud.member && cloud.member.facilityId) || '';
    if (!fac) return;
    cloud.names = null;
    window.IPCCloud.loadStaff(fac).then(function (people) {
      cloud.names = (people || []).map(function (p) { return String(p.name || '').trim(); }).filter(Boolean);
      paint();
    }).catch(function () { cloud.names = []; });
  }
  function pullAll() {
    if (!window.IPCCloud || !window.IPCCloud.listAttempts || !cloud.admin) return;
    loadNames();
    window.IPCCloud.listAttempts().then(function (list) {
      cloud.all = (Array.isArray(list) ? list : []).sort(function (a, b) { return Number(b.localTs || 0) - Number(a.localTs || 0); });
      paint();
    }).catch(function () { cloud.all = []; paint(); });
  }
  function linkAttempt(id, name) {
    if (!id || !name) return;
    if (!window.IPCCloud || !window.IPCCloud.setAttemptLink) return;
    window.IPCCloud.setAttemptLink(id, name).then(function () {
      toast('اتربط بـ ' + name);
      cloud.all = null; pullAll();
    }).catch(function () { toast('مش قادر أربطه دلوقتي'); });
  }

  /* ===== الرسم ===== */
  function paint() {
    var a = $('myexamRoot'), b = $('openrevRoot');
    if (a) a.innerHTML = examView();
    if (b) b.innerHTML = reviewView();
  }
  function openMyExam() { injectCSS(); load(); paint(); }
  function openReview() { injectCSS(); paint(); }

  function bind() {
    document.addEventListener('click', function (e) {
      var el = e.target.closest('[data-op]');
      if (!el) return;
      var act = el.getAttribute('data-op');
      if (act === 'start') { startExam(); return; }
      if (act === 'pick') { choose(el.getAttribute('data-q'), Number(el.getAttribute('data-i'))); return; }
      if (act === 'submit') { submit(); return; }
      if (act === 'again') { st.exam = null; st.done = null; st.answers = {}; paint(); window.scrollTo(0, 0); return; }
      if (act === 'refresh') { cloud.all = null; pullAll(); paint(); return; }
    });
    document.addEventListener('change', function (e) {
      var sel = e.target.closest('[data-op-link]');
      if (sel) linkAttempt(sel.getAttribute('data-op-link'), sel.value);
    });
  }

  /* ===== التشغيل ===== */
  function boot(force) {
    if (booted && !force) return;
    booted = true;
    injectCSS();
    load();
    var myBtn = document.querySelector('#tabs button[data-screen="myexam"]');
    var revBtn = document.querySelector('#tabs button[data-screen="openrev"]');
    hideOwn();
    if (!flag()) { unlock(); return; }
    if (!window.IPCCloud || !window.IPCCloud.ready) {
      gateForm();
      return;
    }
    Promise.resolve(window.IPCCloud.ready).then(function (r) {
      cloud.member = (r && r.member) || null;
      cloud.ready = !!(r && r.user);
      cloud.admin = !!(cloud.member && cloud.member.status === 'active' && cloud.member.role === 'admin');
      if (isOpen()) {
        if (myBtn) myBtn.style.display = '';
        lock();
        openMyExam();
      } else {
        unlock();
        if (cloud.ready) gateFormHide();
        if (isAdmin() && revBtn) { revBtn.style.display = ''; pullAll(); }
      }
    }).catch(function () { gateForm(); });
  }
  function gateFormHide() { var g = $('op-gate'); if (g) g.style.display = 'none'; }

  bind();
  document.addEventListener('DOMContentLoaded', function () { setTimeout(boot, 1500); });
  window.addEventListener('ipc-auth', function () { setTimeout(function () { boot(true); }, 1200); });

  return { boot: boot, openMyExam: openMyExam, openReview: openReview, _flag: flag, _isOpen: isOpen };
})();
