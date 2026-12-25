/* IPC tracker — «كل المستشفيات»: شاشة المشرف.
   بتقرا كل مستندات النظام: المنشآت، العاملين (من غير تليفونات)، المرورات، التدريب، الامتحانات، الترصد.
   مفيش أي رقم تليفون هنا — الأرقام في staff_contact وممنوعة على الشاشة دي. مفيش دور مديرية. */
window.IPCGov = (function () {
  'use strict';
  var st = { busy: false, err: '', data: null, tried: 0 };

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function pct(n) { return (n == null || isNaN(n)) ? '—' : (Math.round(n * 10) / 10) + '٪'; }
  function avg(list) {
    var v = list.filter(function (x) { return typeof x === 'number' && !isNaN(x); });
    if (!v.length) return null;
    var s = 0; v.forEach(function (x) { s += x; });
    return s / v.length;
  }
  function byFac(list, fid) { return list.filter(function (x) { return String(x.facilityId || '') === String(fid); }); }

  function reveal() {
    try {
      if (window.IPCCloud && IPCCloud.isAdmin && IPCCloud.isAdmin()) {
        var b = document.getElementById('nav-gov');
        /* الزرار بيتخفي بـhidden (شريط التبويبات بيستخدم hidden مش style)، فلازم نشيل الاتنين */
        if (b) { b.hidden = false; b.style.display = ''; }
        return true;
      }
    } catch (e) {}
    return false;
  }

  function injectCSS() {
    if (document.getElementById('gv-style')) return;
    var s = document.createElement('style');
    s.id = 'gv-style';
    s.textContent = [
      '.gv-card{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:14px;margin-bottom:10px}',
      '.gv-h{font-size:14px;font-weight:800;color:var(--teal-d);margin-bottom:4px}',
      '.gv-sub{font-size:11px;color:var(--muted);margin-bottom:10px}',
      '.gv-tbl{width:100%;border-collapse:collapse;font-size:12px}',
      '.gv-tbl th{background:#f4f8fa;color:var(--muted);font-weight:700;font-size:10.5px;padding:7px 6px;text-align:right;border-bottom:1px solid var(--line)}',
      '.gv-tbl td{padding:8px 6px;border-bottom:1px solid #eef3f6;text-align:right}',
      '.gv-tbl td.n{font-variant-numeric:tabular-nums;white-space:nowrap;text-align:center}',
      '.gv-tbl th{text-align:center}.gv-tbl th:first-child{text-align:right}',
      '.gv-tbl td.n small{display:block;font-size:10px;color:var(--muted);font-weight:400}',
      '.gv-tbl td.n b{font-size:14px}',
      '.gv-tbl tr:last-child td{border-bottom:0}',
      '.gv-name{font-weight:700}',
      '.gv-note{font-size:11px;color:var(--muted);line-height:1.6;margin-top:8px}',
      '.gv-wrap{overflow-x:auto}',
      '.gv-empty{font-size:12px;color:var(--muted);padding:8px 0}'
    ].join('\n');
    document.head.appendChild(s);
  }

  function load() {
    st.busy = true; st.err = '';
    var C = window.IPCCloud;
    if (!C || !C.loadGovDashboard) { st.busy = false; st.err = 'السحابة مش محمّلة'; render(); return; }
    C.loadGovDashboard().then(function (d) { st.data = d; st.busy = false; render(); })
      .catch(function (e) { st.busy = false; st.err = (e && e.message) || 'مش قادر أجيب بيانات المحافظة'; render(); });
  }

  function rows() {
    var d = st.data;
    if (!d) return [];
    var out = [];
    var facs = (d.facilities || []).slice().sort(function (a, b) { return String(a.name || '').localeCompare(String(b.name || ''), 'ar'); });
    var seen = {};
    facs.forEach(function (f) { seen[String(f.id)] = 1; });
    // أي مستند لمستشفى مش مسجل في facilities يظهر باسم «منشأة غير مسجلة»
    (d.staff || []).concat(d.rounds || [], d.training || [], d.attempts || []).forEach(function (x) {
      var fid = String(x.facilityId || '');
      if (fid && !seen[fid]) { seen[fid] = 1; facs.push({ id: fid, name: '', facilityName: x.facilityName || '' }); }
    });
    facs.forEach(function (f) {
      var fid = String(f.id);
      var staff = byFac(d.staff, fid).length;
      var rounds = byFac(d.rounds, fid);
      var train = byFac(d.training, fid);
      var att = byFac(d.attempts, fid);
      var done = train.filter(function (t) { var x = t.t || {}; return !!(x.a && x.b && x.c); }).length;
      out.push({
        id: fid,
        name: f.name || f.facilityName || 'منشأة غير مسجلة',
        staff: staff,
        rounds: rounds.length,
        roundsAvg: avg(rounds.map(function (r) { return typeof r.pct === 'number' ? r.pct : null; })),
        trainees: train.length,
        done: done,
        exams: att.length,
        examsAvg: avg(att.map(function (a) { return typeof a.pct === 'number' ? a.pct : null; }))
      });
    });
    return out;
  }

  function render() {
    var root = document.getElementById('govRoot');
    if (!root) return;
    var d = st.data, h = '';
    if (st.err) {
      h += '<div class="gv-card"><div class="gv-h">كل المستشفيات</div><div class="gv-empty">' + esc(st.err) + '</div></div>';
      root.innerHTML = h; return;
    }
    if (st.busy && !d) { root.innerHTML = '<div class="gv-card"><div class="gv-empty">بيحمّل…</div></div>'; return; }
    var rws = rows();
    var tot = { staff: 0, rounds: 0, trainees: 0, done: 0, exams: 0 };
    rws.forEach(function (r) { tot.staff += r.staff; tot.rounds += r.rounds; tot.trainees += r.trainees; tot.done += r.done; tot.exams += r.exams; });
    h += '<div class="gv-card"><div class="gv-h">كل المستشفيات (' + rws.length + ')</div>' +
      '<div class="gv-sub">أرقام التدريب والامتحانات والمرورات لكل مستشفى على النظام</div>';
    if (!rws.length) {
      h += '<div class="gv-empty">مفيش مستشفيات مسجلة لسه.</div>';
    } else {
      h += '<div class="gv-wrap"><table class="gv-tbl"><thead><tr>' +
        '<th>المستشفى</th><th>العاملون</th><th>المرورات</th><th>التدريب</th><th>الامتحانات</th>' +
        '</tr></thead><tbody>';
      rws.forEach(function (r) {
        h += '<tr><td class="gv-name">' + esc(r.name) + '</td>' +
          '<td class="n"><b>' + r.staff + '</b></td>' +
          '<td class="n"><b>' + r.rounds + '</b><small>' + pct(r.roundsAvg) + '</small></td>' +
          '<td class="n"><b>' + r.trainees + '</b><small>أتم ' + r.done + '</small></td>' +
          '<td class="n"><b>' + r.exams + '</b><small>' + pct(r.examsAvg) + '</small></td></tr>';
      });
      h += '</tbody></table></div>';
      h += '<div class="gv-note">الإجمالي: ' + tot.staff + ' عامل · ' + tot.rounds + ' مرور · ' + tot.trainees + ' متدرب (أتم ' + tot.done + ') · ' + tot.exams + ' امتحان.</div>';
    }
    /* الترصد: آخر ملخص شهري لكل مستشفى (أرقام مجمعة، من غير أسماء مرضى) */
    var svRows = (d.surv || []).slice();
    h += '<div class="gv-card"><div class="gv-h">الترصد — معدلات العدوى</div>' +
      '<div class="gv-sub">آخر ملخص شهري رفعه كل مستشفى. المعدل لكل ١٠٠٠ يوم، واللي مقامه مش مسجل بيظهر «—».</div>';
    if (!svRows.length) {
      h += '<div class="gv-empty">مفيش ملخصات ترصد مرفوعة لسه.</div>';
    } else {
      var latest = {};
      svRows.forEach(function (s) {
        var f = String(s.facilityId || '');
        var cur = latest[f];
        if (!cur || String(s.month || '') > String(cur.month || '') || (String(s.month || '') === String(cur.month || '') && String(s.uploadedAt || '') > String(cur.uploadedAt || ''))) latest[f] = s;
      });
      h += '<div class="gv-wrap"><table class="gv-tbl"><thead><tr><th>المستشفى</th><th>الشهر</th><th>حالات</th><th>CLABSI</th><th>CAUTI</th><th>VAP</th></tr></thead><tbody>';
      Object.keys(latest).forEach(function (f) {
        var s = latest[f], rr = {};
        (s.rates || []).forEach(function (x) { rr[x.key] = x.value; });
        function vv(k) { var x = rr[k]; return (x == null) ? '—' : x; }
        h += '<tr><td class="gv-name">' + esc(s.facilityName || 'منشأة غير مسجلة') + (s.dept ? '<small>' + esc(s.dept) + '</small>' : '') + '</td>' +
          '<td class="n">' + esc(s.month || '—') + '</td>' +
          '<td class="n"><b>' + (s.cases == null ? '—' : s.cases) + '</b></td>' +
          '<td class="n">' + vv('clabsi') + '</td><td class="n">' + vv('cauti') + '</td><td class="n">' + vv('vap') + '</td></tr>';
      });
      h += '</tbody></table></div>';
      h += '<div class="gv-note">الأرقام من ملخصات المستشفيات نفسها؛ المستشفى اللي مرفعش لسه بيبان «—».</div>';
    }
    h += '</div>';
    h += '<div class="gv-note">الشاشة دي للمشرف: بتقرا سجل العاملين (الاسم والوظيفة والحالة) والمرورات والتدريب والامتحانات وملخصات الترصد لكل المستشفيات. أرقام التليفونات مش موجودة هنا خالص.</div>';
    h += '</div>';
    root.innerHTML = h;
  }

  function open() {
    injectCSS();
    var root = document.getElementById('govRoot');
    if (root && !st.data && !st.busy) { root.innerHTML = '<div class="gv-card"><div class="gv-empty">بيحمّل…</div></div>'; load(); }
    else render();
  }

  /* إظهار زر الشاشة لما يبقى الحساب مشرف */
  (function waitGov() {
    if (reveal()) return;
    st.tried++;
    if (st.tried < 40) setTimeout(waitGov, 1500);
  })();

  return { open: open, refresh: function () { st.data = null; load(); } };
})();
