/* IPC tracker — «حالة المنشأة»: درجة IPCAF على ٨ محاور من ٨٠٠ + المستوى + أهم ٥ حاجات.
   كل محور بياخد رقمه من بيانات التطبيق نفسها، ومكتوب تحتيه مصدره وأرقامه.
   اللي مفيش له بيانات بيبان «مش محسوب» وبيتقفل بالإدخال اليدوي. مفيش رقم مخترع. */
window.IPCStatus = (function () {
  'use strict';

  var man = {};          /* الإدخال اليدوي لكل محور */
  var cache = null;

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function blob(k) { try { return IPCStore.getBlob ? IPCStore.getBlob(k) : null; } catch (e) { return null; } }
  function pct(a, b) { return b ? Math.round(a * 1000 / b) / 10 : null; }
  function clamp(v) { return Math.max(0, Math.min(100, Math.round(Number(v) || 0))); }
  function dmy(iso) { var p = String(iso || '').slice(0, 10).split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : ''; }
  function today() { return new Date().toISOString().slice(0, 10); }
  function daysAgo(n) { var d = new Date(); d.setDate(d.getDate() - n); return d.toISOString().slice(0, 10); }

  function loadMan() {
    try { man = JSON.parse(localStorage.getItem('ipc_facstatus') || '{}') || {}; } catch (e) { man = {}; }
  }
  function saveMan() { try { localStorage.setItem('ipc_facstatus', JSON.stringify(man)); } catch (e) {} }

  /* ---------- المحاور ---------- */
  function ax1() { /* برنامج مكافحة العدوى: وجود ٤ مستندات حاكمة */
    var has = {
      'الهيكل': !!blob('structure'),
      'التوصيف الوظيفي': !!blob('jobs'),
      'الخطط': !!blob('plans'),
      'سياسة/برنامج الترصد (IC 41)': false
    };
    var pol = blob('policies') || { items: [] };
    (pol.items || []).forEach(function (it) {
      if (it.id === 'ic41' && it.versions && it.versions.some(function (v) { return v && v.body; })) has['سياسة/برنامج الترصد (IC 41)'] = true;
    });
    var n = 0, miss = [];
    Object.keys(has).forEach(function (k) { if (has[k]) n++; else miss.push(k); });
    return { v: clamp(n * 25), src: 'المستندات الحاكمة في التطبيق: ' + n + ' من 4' + (miss.length ? ' · ناقص: ' + miss.join('، ') : '') };
  }

  function ax2() { /* الإرشادات: نسبة السياسات اللي نصها موجود */
    var pol = blob('policies') || { items: [] };
    var items = (pol.items || []).filter(function (x) { return x.kind === 'policy' || x.num != null; });
    var withText = items.filter(function (x) { return (x.versions || []).some(function (v) { return v && v.body; }); }).length;
    if (!items.length) return { v: null, src: 'مفيش سجلات سياسات على الجهاز' };
    return { v: clamp(pct(withText, items.length)), src: 'السياسات اللي نصها موجود: ' + withText + ' من ' + items.length };
  }

  function ax3() { /* التدريب: نسبة التغطية */
    var t = blob('training') || {};
    var trainees = t.trainees || [], head = t.headcount || {};
    var totH = 0;
    Object.keys(head).forEach(function (k) { totH += Number(head[k]) || 0; });
    var done = trainees.filter(function (x) {
      var m = x.marks || {};
      return ['u01', 'u02', 'u03', 'u04', 'u05', 'u16'].every(function (u) { var k = m['unit:' + u]; return k && k.done; }) && m['dept:' + (x.dept || '')] && m['dept:' + (x.dept || '')].done;
    }).length;
    if (!totH) return { v: null, src: trainees.length ? ('مسجلين ' + trainees.length + ' ومفيش قوة كلية مدخلة') : 'مفيش سجل متدربين على الجهاز' };
    return { v: clamp(pct(done, totH)), src: 'أتموا التدريب: ' + done + ' من قوة ' + totH };
  }

  function ax4() { /* الترصد: نسبة المعدلات اللي ليها بيانات */
    var s = blob('surveillance') || {};
    var d = s.den || s.denominators || {};
    var keys = ['patientDays', 'urinaryCatheterDays', 'centralLineDays', 'ventilatorDays'];
    var filled = keys.filter(function (k) { return Number(d[k]) > 0; }).length;
    if (!filled) return { v: null, src: 'مفيش مقامات ترصد مدخلة' };
    return { v: clamp(pct(filled, keys.length)), src: 'مقامات الترصد المدخلة: ' + filled + ' من ' + keys.length };
  }

  function ax5() { /* نظافة الأيدي: نسبة الالتزام من الملاحظات */
    var recs = [];
    try { recs = IPCStore.list() || []; } catch (e) { recs = []; }
    var hh = recs.filter(function (r) { return r.kind === 'hh' && (r.opportunities || []).length; });
    if (!hh.length) return { v: null, src: 'مفيش ملاحظات نظافة أيدي محفوظة' };
    var ok = 0, tot = 0;
    hh.forEach(function (r) { (r.opportunities || []).forEach(function (o) { tot++; if (o.act !== 'لم يتم' && o.act !== 'عدم غسل أو تطهير الأيدي') ok++; }); });
    return { v: clamp(pct(ok, tot)), src: 'فرص ملاحظة: ' + tot + ' · التزم ' + ok + ' (' + hh.length + ' ملاحظة)' };
  }

  function ax6() { /* المراقبة والتدقيق: مرورات آخر ٣٠ يوم */
    var rd = blob('rounds') || { visits: [] };
    var from = daysAgo(30);
    var n = (rd.visits || []).filter(function (v) { return v && v.date && v.date >= from; }).length;
    return { v: clamp(pct(Math.min(n, 30), 30)), src: 'مرورات محفوظة آخر ٣٠ يوم: ' + n + ' (الهدف ٣٠)' };
  }

  function ax7() { /* الكوادر والإشغال: على رأس العمل من الإجمالي */
    var s = cache && cache.staff;
    if (!s || !s.total) return { v: null, src: 'مفيش بيانات موظفين من السيرفر' };
    return { v: clamp(pct(s.onDuty, s.total)), src: 'على رأس العمل: ' + s.onDuty + ' من ' + s.total };
  }

  function ax8() { /* البيئة والمعدات: نسبة قسم البيئة في آخر مرور يومي */
    var rd = blob('rounds') || { visits: [] };
    var vs = (rd.visits || []).filter(function (v) { return v && v.kind === 'daily_hosp' && v.answers; }).sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); });
    if (!vs.length) return { v: null, src: 'مفيش مرور يومي محفوظ' };
    var v = vs[0], ans = v.answers || {};
    var yes = 0, no = 0;
    Object.keys(ans).forEach(function (k) {
      var si = Number(String(k).split(':')[0]);
      if (si === 0 || si === 3 || si === 6 || si === 9) { /* محيط + نفايات + مطبخ + معمل */
        if (ans[k] === 'y') yes++; else if (ans[k] === 'n') no++;
      }
    });
    if (!(yes + no)) return { v: null, src: 'آخر مرور (' + dmy(v.date) + ') مالوش إجابات في أقسام البيئة' };
    return { v: clamp(pct(yes * 2 + no, (yes + no) * 2)), src: 'أقسام البيئة في مرور ' + dmy(v.date) + ': ' + yes + ' نعم · ' + no + ' لا' };
  }


  /* عزل التلامس: آخر استمارة تقييم احتياطات (39 بند، 2/1/0/NA) — مؤشر مساند بره الـ٨٠٠.
     بيقرأ من نفس مخزن «العزل» (blob iso) اللي شاشة التقييم وتاب العزل في المرورات بيكتبوا فيه،
     عشان الرقم يتحسب مرة واحدة ومفيش عد مزدوج مع بنود العزل اللي جوّا المرور الشهري. */
  function isoInd() {
    var d = blob('iso') || {};
    var fac = Array.isArray(d.fac) ? d.fac : [];
    if (!fac.length) return { pct: null, src: 'مفيش استمارة تقييم احتياطات عزل التلامس محفوظة' };
    var latest = fac.slice().sort(function (a, b) { return String(b.date || '').localeCompare(String(a.date || '')); })[0];
    var ans = latest.answers || {}, sc = 0, ap = 0, na = 0;
    Object.keys(ans).forEach(function (k) {
      var v = ans[k];
      if (v === 'y') { sc += 2; ap++; } else if (v === 'p') { sc += 1; ap++; } else if (v === 'z') { ap++; } else if (v === 'na') { na++; }
    });
    if (!ap) return { pct: null, src: 'آخر استمارة (' + dmy(latest.date) + ') ملهاش بنود محسوبة' };
    return {
      pct: Math.round(sc * 1000 / (2 * ap)) / 10,
      src: 'آخر استمارة ' + dmy(latest.date) + ' · ' + (latest.hosp || 'بدون مستشفى') +
        (latest.dept ? ' — ' + latest.dept : '') + ' · ' + sc + ' من ' + (2 * ap) + ' (' + ap + ' بند محسوب، ' + na + ' NA)'
    };
  }

  var AXES = [
    { id: 'a1', t: 'برنامج مكافحة العدوى', f: ax1 },
    { id: 'a2', t: 'الإرشادات والسياسات', f: ax2 },
    { id: 'a3', t: 'التدريب والتعليم', f: ax3 },
    { id: 'a4', t: 'ترصد العدوى', f: ax4 },
    { id: 'a5', t: 'نظافة الأيدي (الاستراتيجية متعددة الوسائل)', f: ax5 },
    { id: 'a6', t: 'المراقبة والتدقيق والتغذية الراجعة', f: ax6 },
    { id: 'a7', t: 'الكوادر والإشغال', f: ax7 },
    { id: 'a8', t: 'البيئة والمعدات', f: ax8 }
  ];

  function level(total, n) {
    if (!n) return 'مش محسوب';
    var p = total / (n * 100) * 800;
    if (p < 200) return 'ضعيف';
    if (p < 400) return 'أساسي';
    if (p < 600) return 'متوسط';
    return 'متقدم';
  }

  function compute() {
    var rows = AXES.map(function (a) {
      var auto = a.f();
      var manual = man[a.id];
      var hasMan = manual != null && manual !== '';
      return {
        id: a.id, t: a.t,
        v: hasMan ? clamp(manual) : auto.v,
        src: auto.src,
        manual: hasMan,
        autoV: auto.v
      };
    });
    var scored = rows.filter(function (r) { return r.v != null; });
    var total = scored.reduce(function (s, r) { return s + r.v; }, 0);
    return { rows: rows, total: total, scored: scored.length, level: level(total, scored.length) };
  }

  function css() {
    if ($('fsCss')) return;
    var st = document.createElement('style');
    st.id = 'fsCss';
    st.textContent = [
      '.fs-top{padding:14px;margin-bottom:10px;text-align:center}',
      '.fs-big{font-size:34px;font-weight:800;color:var(--teal-d);line-height:1.1}',
      '.fs-big span{font-size:15px;color:var(--muted);font-weight:700}',
      '.fs-lvl{display:inline-block;margin-top:7px;font-size:12px;font-weight:800;border-radius:99px;padding:4px 12px;background:#eef3f6;color:#41535e}',
      '.fs-lvl.l1{background:#fdeceb;color:#9b1c1c}.fs-lvl.l2{background:#fff3d6;color:#8a5b06}.fs-lvl.l3{background:#e6f4f1;color:#0b6b5f}.fs-lvl.l4{background:#e6f4ec;color:#0f5132}',
      '.fs-note{font-size:11px;color:var(--muted);margin-top:8px;line-height:1.7}',
      '.fs-ax{background:#fff;border:1px solid var(--line);border-radius:12px;padding:11px 12px;margin-bottom:8px}',
      '.fs-ah{display:flex;gap:8px;align-items:center}',
      '.fs-ah b{flex:1;font-size:12.5px;line-height:1.5}',
      '.fs-v{font-size:15px;font-weight:800;color:var(--teal-d);white-space:nowrap}',
      '.fs-v.none{color:var(--muted);font-size:12px}',
      '.fs-src{font-size:10.5px;color:var(--muted);line-height:1.65;margin-top:5px}',
      '.fs-bar{height:7px;border-radius:99px;background:#eef3f6;margin-top:7px;overflow:hidden}',
      '.fs-bar i{display:block;height:100%;background:var(--teal)}',
      '.fs-man{display:flex;gap:7px;align-items:center;margin-top:8px}',
      '.fs-man input{width:76px;min-height:42px;border:1px solid var(--line);border-radius:10px;text-align:center;font-size:13px;font-family:inherit}',
      '.fs-man input.bad{border-color:#c0392b;background:#fdeceb}',
      '.fs-err{display:none;font-size:11.5px;font-weight:800;color:#9b1c1c;margin-top:6px}',
      '.fs-conv{font-size:10.5px;color:var(--muted);margin-top:6px;line-height:1.7}',
      '.fs-man button{min-height:42px}',
      '.fs-gap{background:#fff9ec;border:1px solid #f0dcb4;border-radius:11px;padding:10px 11px;margin-bottom:8px}',
      '.fs-gap b{display:block;font-size:12px;color:#7a4d05;margin-bottom:6px}',
      '.fs-gap ol{margin:0;padding-inline-start:18px;font-size:11.5px;line-height:1.9;color:#7a4d05}'
    ].join('');
    document.head.appendChild(st);
  }

  function render() {
    var root = $('fsRoot');
    if (!root) return;
    var r = compute();
    var lvlCls = r.level === 'ضعيف' ? 'l1' : (r.level === 'أساسي' ? 'l2' : (r.level === 'متوسط' ? 'l3' : (r.level === 'متقدم' ? 'l4' : '')));
    var shown = r.scored ? Math.round(r.total * (800 / (r.scored * 100))) : null;
    var lvlTxt = r.scored === 8 ? r.level : (r.scored ? ('مبدئي — محسوب ' + r.scored + ' من ٨') : 'مش محسوب');
    var manRows = r.rows.filter(function (x) { return x.manual; });
    var noteTxt;
    if (r.scored === 8) {
      noteTxt = manRows.length
        ? (manRows.length + ' محاور بإدخال يدوي: ' + manRows.map(function (x) { return x.t; }).join('، ') + ' — الباقي محسوب من بيانات التطبيق.')
        : 'كل المحاور محسوبة من بيانات التطبيق.';
    } else {
      noteTxt = 'محسوب ' + r.scored + ' من ٨ محاور' + (manRows.length ? ' (' + manRows.length + ' منها بإدخال يدوي)' : '') + '. المحور اللي مفيش له بيانات بيتقفل بالإدخال اليدوي تحت.';
    }
    var convHtml = '';
    if (r.scored) {
      convHtml = r.scored < 8
        ? ('<div class="fs-conv"><span>الرقم محوّل لمقياس الـ٨٠٠، مش مجموع ٨ محاور:</span> ' +
           '<span dir="ltr" style="unicode-bidi:isolate;white-space:nowrap">(' + r.total + ' ÷ ' + r.scored + ') × 8 = ' + shown + '</span></div>')
        : '<div class="fs-conv">مجموع الـ٨ محاور كلها — مفيش تحويل.</div>';
    }
    var h = '<div class="card fs-top"><div class="fs-big">' + (shown == null ? '—' : shown) + '<span> / 800</span></div>' +
      '<div class="fs-lvl ' + (r.scored === 8 ? lvlCls : '') + '">' + esc(lvlTxt) + '</div>' +
      convHtml +
      '<div class="fs-note">' + esc(noteTxt) + '</div></div>';

    var gaps = r.rows.filter(function (x) { return x.v != null; }).sort(function (a, b) { return a.v - b.v; }).slice(0, 5);
    if (gaps.length) {
      h += '<div class="fs-gap"><b>أهم ' + gaps.length + ' حاجات محتاجة شغل</b><ol>' +
        gaps.map(function (g) { return '<li>' + esc(g.t) + ' — ' + g.v + ' من 100</li>'; }).join('') + '</ol></div>';
    }

    h += r.rows.map(function (x, i) {
      return '<div class="fs-ax"><div class="fs-ah"><b>' + (i + 1) + '. ' + esc(x.t) + '</b>' +
        '<span class="fs-v' + (x.v == null ? ' none' : '') + '">' + (x.v == null ? 'مش محسوب' : x.v + ' / 100') + '</span></div>' +
        (x.v == null ? '' : '<div class="fs-bar"><i style="width:' + x.v + '%"></i></div>') +
        '<div class="fs-src">المصدر: ' + esc(x.src) + (x.manual ? ' · <b>الرقم ده إدخال يدوي</b>' : '') + '</div>' +
        '<div class="fs-man"><input inputmode="numeric" placeholder="0-100" id="fs-' + x.id + '" value="' + (man[x.id] != null ? esc(man[x.id]) : '') + '">' +
        '<button class="btn" type="button" data-fs-set="' + x.id + '">حط رقم يدوي</button>' +
        (man[x.id] != null ? '<button class="btn" type="button" data-fs-clear="' + x.id + '">رجّع للمحسوب</button>' : '') + '</div>' +
        '<div class="fs-err" id="fs-err-' + x.id + '">اكتب رقم من ٠ لـ ١٠٠</div></div>';
    }).join('');

    var iso = isoInd();
    h += '<div class="fs-ax" style="border-style:dashed"><div class="fs-ah"><b>مؤشر مساند: عزل التلامس (احتياطات العزل — 39 بند)</b>' +
      '<span class="fs-v' + (iso.pct == null ? ' none' : '') + '">' + (iso.pct == null ? 'مش محسوب' : iso.pct + ' / 100') + '</span></div>' +
      (iso.pct == null ? '' : '<div class="fs-bar"><i style="width:' + iso.pct + '%"></i></div>') +
      '<div class="fs-src">المصدر: ' + esc(iso.src) + '</div>' +
      '<div class="fs-src">الرقم ده مش داخل في الـ٨٠٠ — الدرجة فوق على ٨ محاور IPCAF بس.</div></div>';

    h += '<div class="fs-note" style="padding:0 4px">درجة IPCAF من ٨٠٠ على ٨ محاور (١٠٠ لكل محور). الأرقام هنا محسوبة من بيانات التطبيق نفسها، مش من استبيان IPCAF الرسمي، وكل محور مكتوب تحتيه من فين جاله الرقم.</div>';
    root.innerHTML = h;
  }

  function bind() {
    var root = $('fsRoot');
    if (!root || root._fs) return;
    root._fs = true;
    root.addEventListener('click', function (e) {
      var t = e.target.closest('[data-fs-set],[data-fs-clear]');
      if (!t) return;
      var id = t.getAttribute('data-fs-set') || t.getAttribute('data-fs-clear');
      if (t.hasAttribute('data-fs-clear')) { delete man[id]; saveMan(); render(); return; }
      var el = document.getElementById('fs-' + id);
      var raw = String(((el || {}).value == null ? '' : el.value)).trim();
      var errEl = document.getElementById('fs-err-' + id);
      var v = Number(raw);
      if (!raw || !isFinite(v) || v < 0 || v > 100) {
        if (el) { el.classList.add('bad'); try { el.focus(); } catch (e2) {} }
        if (errEl) { errEl.textContent = 'اكتب رقم من ٠ لـ ١٠٠'; errEl.style.display = 'block'; }
        return;
      }
      if (errEl) errEl.style.display = 'none';
      man[id] = clamp(v); saveMan(); render();
    });
  }

  return {
    open: function () {
      css(); loadMan(); bind();
      cache = cache || {};
      render();
      /* الكوادر من السيرفر لو متاح */
      if (!cache.staff && window.IPCCloud && IPCCloud.staffSummary) {
        var m = (IPCCloud.member && IPCCloud.member()) || null;
        var fid = m && m.facilityId;
        if (fid) {
          IPCCloud.staffSummary(fid).then(function (s) { cache.staff = s || null; render(); }).catch(function () {});
        }
      }
    },
    compute: compute
  };
})();
