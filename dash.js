/* IPC tracker — لوحة المتدرب/المدرب وتحليل المستوى.
   كل رقم هنا من محاولات حقيقية محفوظة على الجهاز. لو المحاولات قليلة، الشاشة بتقول «مش كفاية»
   ومابتطلعش حكم على المستوى. مفيش تقدير ولا تخمين. */
window.IPCDash = (function () {
  'use strict';

  var SP = {
    hh: 'نظافة وتطهير الأيدي', pp: 'الاحتياطات القياسية', ppe: 'معدات الوقاية الشخصية',
    inj: 'الحقن الآمن', dev: 'الأجهزة وإعادة المعالجة', tex: 'المنسوجات',
    env: 'تنظيف وتطهير البيئة', wst: 'إدارة المخلفات', resp: 'الاحتياطات التنفسية'
  };
  var MIN_ITEMS = 3;   /* أقل من كده: مفيش حكم */
  var MIN_ATTEMPTS = 2;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function pctTxt(v) { return v == null ? '—' : (v % 1 ? v.toFixed(1) : String(v)) + '٪'; }
  function dmy(ts) {
    try { return new Date(ts).toLocaleDateString('ar-EG', { day: 'numeric', month: 'short', year: 'numeric' }); }
    catch (e) { return ''; }
  }
  function attempts() {
    try { return (window.IPCExam && IPCExam._attempts) ? IPCExam._attempts() : []; } catch (e) { return []; }
  }
  function regAttempts() {
    try { return (window.IPCTrainingRegister && IPCTrainingRegister.list) ? IPCTrainingRegister.list() : []; } catch (e) { return []; }
  }

  /* ===== التحليل ===== */
  function tally(rows, keyFn) {
    var map = {};
    rows.forEach(function (r) {
      var k = keyFn(r);
      if (!k) return;
      map[k] = map[k] || { key: k, asked: 0, right: 0 };
      map[k].asked++;
      if (r.ok) map[k].right++;
    });
    return Object.keys(map).map(function (k) {
      var x = map[k];
      x.pct = x.asked ? Math.round((x.right / x.asked) * 1000) / 10 : null;
      return x;
    });
  }
  function verdictOf(x) {
    if (x.asked < MIN_ITEMS) return { t: 'مش كفاية', c: 'na' };
    if (x.pct >= 85) return { t: 'قوي', c: 'ok' };
    if (x.pct >= 70) return { t: 'محتاج مراجعة', c: 'mid' };
    return { t: 'ضعيف — محتاج تدريب', c: 'bad' };
  }
  function analyze(list) {
    var rows = [];
    list.forEach(function (a) { (a.rows || []).forEach(function (r) { rows.push(r); }); });
    var bySec = tally(rows, function (r) { return r.sec; }).sort(function (a, b) { return (a.pct == null ? 999 : a.pct) - (b.pct == null ? 999 : b.pct); });
    var bySp = tally(rows, function (r) { return r.sp ? (SP[r.sp] || r.sp) : ''; }).sort(function (a, b) { return (a.pct == null ? 999 : a.pct) - (b.pct == null ? 999 : b.pct); });
    return { rows: rows.length, attempts: list.length, bySec: bySec, bySp: bySp };
  }

  /* ===== الرسم ===== */
  function table(list, title) {
    if (!list.length) return '';
    var h = '<div class="card tr-block"><div class="tr-bh">' + esc(title) + '</div>' +
      '<div class="db-tbl"><div class="db-tr db-th"><span>البند</span><span>أسئلة</span><span>صح</span><span>النسبة</span><span>الحكم</span></div>';
    list.forEach(function (x) {
      var v = verdictOf(x);
      h += '<div class="db-tr"><span class="db-n">' + esc(x.key) + '</span><span>' + x.asked + '</span><span>' + x.right + '</span>' +
        '<span>' + (v.c === 'na' ? '—' : pctTxt(x.pct)) + '</span><span class="db-v ' + v.c + '">' + esc(v.t) + '</span></div>';
    });
    return h + '</div></div>';
  }

  function weakList(an) {
    var weak = an.bySec.filter(function (x) { return x.asked >= MIN_ITEMS && x.pct < 70; });
    var weakSp = an.bySp.filter(function (x) { return x.asked >= MIN_ITEMS && x.pct < 70; });
    if (!weak.length && !weakSp.length) return '';
    var h = '<div class="card tr-block"><div class="tr-bh">اللي محتاج يتراجع</div>';
    if (weakSp.length) {
      h += '<div class="db-lbl">بالموضوع (علامة الاحتياطي)</div>';
      weakSp.slice(0, 6).forEach(function (x) {
        h += '<div class="db-line"><b>' + esc(x.key) + '</b> — ' + x.right + ' صح من ' + x.asked + ' (' + pctTxt(x.pct) + ')</div>';
      });
    }
    if (weak.length) {
      h += '<div class="db-lbl">بالقسم / باب البنك</div>';
      weak.slice(0, 8).forEach(function (x) {
        h += '<div class="db-line"><b>' + esc(x.key) + '</b> — ' + x.right + ' صح من ' + x.asked + ' (' + pctTxt(x.pct) + ')</div>';
      });
    }
    return h + '</div>';
  }

  function attemptsFor(id) {
    var all = attempts().filter(function (a) { return id && (a.traineeId === id || a.linkedId === id); });
    var reg = [];
    try { reg = (window.IPCTrainingRegister && IPCTrainingRegister.attempts) ? (IPCTrainingRegister.attempts(id) || []) : []; } catch (e) { reg = []; }
    var seen = {};
    all.forEach(function (a) { seen[a.at || a.no] = 1; });
    reg.forEach(function (a) { if (!seen[a.at || a.no]) all.push(a); });
    return all.sort(function (x, y) { return (y.at || 0) - (x.at || 0); });
  }
  function traineeCard(id) {
    var list = id ? attemptsFor(id) : attempts();
    var an = analyze(list);
    var h = '<div class="card tr-head"><b>تحليل المستوى</b><small>' + (id ? 'محاولات المتدرب من السجل' : 'محاولاتك على الجهاز ده') + ' وتحليل نقاط الضعف</small></div>';
    if (!list.length) {
      return h + '<div class="empty">مفيش محاولات لسه. اعمل امتحان إلكتروني من «الامتحانات» وبعدها هتلاقي هنا تحليل إجاباتك.</div>';
    }
    var avg = Math.round(list.reduce(function (a, x) { return a + (x.pct || 0); }, 0) / list.length * 10) / 10;
    var best = Math.max.apply(null, list.map(function (x) { return x.pct || 0; }));
    h += '<div class="card tr-block"><div class="db-sum">' +
      '<div><b>' + list.length + '</b><small>محاولة</small></div>' +
      '<div><b>' + pctTxt(avg) + '</b><small>متوسط</small></div>' +
      '<div><b>' + pctTxt(best) + '</b><small>أعلى درجة</small></div>' +
      '</div><div class="hint" style="margin-top:6px">آخر محاولة: ' + esc(dmy(list[0].at)) +
      (list[0].usedSec ? (' · الوقت المستغرق ' + Math.round(list[0].usedSec / 60) + ' دقيقة') : '') + '</div></div>';
    var lowN = list.length < MIN_ATTEMPTS, lowQ = an.rows < MIN_ITEMS * 2;
    if (lowN || lowQ) {
      h += '<div class="tr-note">البيانات قليلة للحكم على المستوى: ' + list.length + ' محاولة و' + an.rows + ' سؤال متجاوب — الأرقام اللي تحت وصف مبدئي لحد ما تزيد المحاولات.</div>';
    }
    h += table(an.bySp, 'بالموضوع (علامة الاحتياطي)');
    h += table(an.bySec, 'بالقسم / باب البنك');
    h += weakList(an);
    h += '<div class="card tr-block"><div class="tr-bh">آخر المحاولات</div>' +
      list.slice(0, 10).map(function (x) {
        return '<div class="db-att"><span>' + esc(dmy(x.at)) + ' · امتحان ' + esc(x.no) + '</span><span><b>' + x.score + '/' + x.total + '</b> · ' + pctTxt(x.pct) + '</span></div>';
      }).join('') + '</div>';
    return h;
  }

  function trainerCard() {
    var people = regAttempts();
    if (!people.length) {
      return '<div class="card tr-block"><div class="tr-bh">لوحة المدرب</div><div class="hint">مفيش متدربين في السجل. ضيفهم من «السجل» واربط المحاولات بيهم.</div></div>';
    }
    var h = '<div class="card tr-head"><b>لوحة المدرب</b><small>محاولات المتدربين المربوطة في السجل</small></div>';
    var rows = [];
    people.forEach(function (p) {
      var at = [];
      try { at = IPCTrainingRegister.attempts(p.id) || []; } catch (e) { at = []; }
      if (!at.length) { rows.push({ p: p, n: 0 }); return; }
      var avg = Math.round(at.reduce(function (a, x) { return a + (x.pct || 0); }, 0) / at.length * 10) / 10;
      rows.push({ p: p, n: at.length, avg: avg, last: at[0] });
    });
    rows.sort(function (a, b) { return (a.avg == null ? 999 : a.avg) - (b.avg == null ? 999 : b.avg); });
    h += '<div class="card tr-block"><div class="db-tbl"><div class="db-tr db-th"><span>المتدرب</span><span>محاولات</span><span>متوسط</span><span>آخر محاولة</span></div>';
    rows.forEach(function (r) {
      h += '<div class="db-tr"><span class="db-n">' + esc(r.p.name) + (r.p.dept ? ' · ' + esc(r.p.dept) : '') + '</span>' +
        '<span>' + r.n + '</span><span>' + (r.avg == null ? '—' : pctTxt(r.avg)) + '</span>' +
        '<span>' + (r.last ? esc(dmy(r.last.at)) : '—') + '</span></div>';
    });
    h += '</div>';
    if (rows.filter(function (r) { return r.n && r.n < MIN_ATTEMPTS; }).length) {
      h += '<div class="tr-note">المتدربين اللي عندهم محاولة واحدة بس مكتوب عندهم المتوسط لكنه مش كفاية للحكم.</div>';
    }
    return h + '</div>';
  }

  function injectCSS() {
    if (document.getElementById('db-style')) return;
    var el = document.createElement('style');
    el.id = 'db-style';
    el.textContent = [
      '.db-sum{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;text-align:center}',
      '.db-sum b{display:block;font-size:20px;font-weight:800;color:var(--teal-d)}',
      '.db-sum small{display:block;font-size:10px;color:var(--muted)}',
      '.db-tbl{border:1px solid var(--line);border-radius:12px;overflow:hidden}',
      '.db-tr{display:grid;grid-template-columns:1.7fr .6fr .5fr .7fr .9fr;gap:4px;padding:8px 9px;font-size:11px;align-items:center}',
      '.db-tr:nth-child(even){background:#f8fbfc}',
      '.db-th{background:#f4f8fa;color:var(--muted);font-weight:800;font-size:10px}',
      '.db-n{font-weight:700;line-height:1.4}',
      '.db-v{font-weight:800;font-size:10px;border-radius:6px;padding:2px 5px;text-align:center}',
      '.db-v.ok{background:#e6f4ec;color:var(--green)}',
      '.db-v.mid{background:#fff3d6;color:#8a5b06}',
      '.db-v.bad{background:#fdeceb;color:#a3221a}',
      '.db-v.na{background:#f2f7f9;color:#8497a1}',
      '.db-lbl{font-size:10.5px;font-weight:800;color:var(--muted);margin:8px 0 4px}',
      '.db-line{font-size:12px;line-height:1.8;padding:4px 0;border-bottom:1px dotted #e6eef2}',
      '.db-att{display:flex;justify-content:space-between;gap:10px;font-size:11.5px;padding:6px 0;border-bottom:1px dotted #e6eef2}'
    ].join('');
    document.head.appendChild(el);
  }

  function html() {
    injectCSS();
    var isAdmin = false;
    try { isAdmin = !!(window.IPCCloud && IPCCloud.isAdmin && IPCCloud.isAdmin()); } catch (e) { isAdmin = false; }
    return traineeCard() + (isAdmin ? trainerCard() : '');
  }
  function forTrainee(id) { injectCSS(); return traineeCard(id); }
  function trainerHTML() {
    injectCSS();
    var isAdmin = false;
    try { isAdmin = !!(window.IPCCloud && IPCCloud.isAdmin && IPCCloud.isAdmin()); } catch (e) { isAdmin = false; }
    return isAdmin ? trainerCard() : '';
  }

  return { html: html, forTrainee: forTrainee, trainerHTML: trainerHTML, _analyze: analyze, _verdict: verdictOf };
})();
