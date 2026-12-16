/* IPC tracker — سجل المتدربين: من القوة البشرية للمستشفى، مقسم قسم × فئة،
   بثلاث بنود لكل شخص (احتياطات قياسية، عزل، تدريب تخصصي على القسم).
   «مكتمل» = الثلاثة متعلمين. نسبة التدريب = المكتملون ÷ اللي على رأس العمل فقط. */
window.IPCRegister = (function () {
  'use strict';

  /* فروق بذرة نوفمبر 2026 عن سبتمبر — أسماء ووظائف وأقسام ومواقف بس، مفيش أرقام قومية ولا هواتف. */
  var NOV_DELTA = { source: '', base: 'nov-2026', 'new': [], gone: [], chg: [] };

  var ITEMS = [['a', 'احتياطات قياسية'], ['b', 'عزل'], ['c', 'تدريب تخصصي على القسم']];
  var STATUSES = ['على رأس العمل', 'إجازة', 'نقل', 'انقطاع', 'خرج'];
  var CATS = ['أطباء', 'تمريض', 'فنيين', 'صيادلة', 'أسنان', 'علاج طبيعي', 'إداريين', 'عمال', 'غير محدد'];
  var KEY = 'register';

  var data = null, state = { q: '', filter: 'all', seedErr: '', adding: false, edit: null, msg: '', review: null, changes: null, bulk: null, sel: {}, cloud: null, cloudErr: '', signedIn: false, govReq: false, govs: null };

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function uid() { return 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

  function load() {
    var d = null;
    try { d = IPCStore.getBlob ? IPCStore.getBlob(KEY) : null; } catch (e) { d = null; }
    data = d && d.people ? d : null;
    if (!data) { data = { people: [], seeded: false }; }
    if (!Array.isArray(data.people)) data.people = [];
  }
  function save() { try { if (IPCStore.setBlob) IPCStore.setBlob(KEY, data); } catch (e) {} }

  /* القوة البشرية مبقتش بتيجي من ملف على الموقع. بتتستورد من Excel على الجهاز،
     أو بتتقرا من المخزن الخاص بعد تسجيل الدخول. مفيش ملف علني فيها. */
  function seed() { return Promise.resolve(); }

  function done(p) { return !!(p.t && p.t.a && p.t.b && p.t.c); }
  function onDuty(p) { return p.status === 'على رأس العمل'; }

  function summary() {
    var total = data.people.length, duty = 0, complete = 0, byStatus = {};
    data.people.forEach(function (p) {
      byStatus[p.status || 'غير محدد'] = (byStatus[p.status || 'غير محدد'] || 0) + 1;
      if (onDuty(p)) { duty++; if (done(p)) complete++; }
    });
    return { total: total, duty: duty, complete: complete, byStatus: byStatus, pct: duty ? Math.round(complete * 1000 / duty) / 10 : null };
  }

  function normName(s) {
    return String(s || '').replace(/[\u064B-\u0652]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
  }
  function normPhone(v) {
    var d = String(v == null ? '' : v).replace(/\D/g, '');
    if (!d) return '';
    if (d.length === 10 && d.charAt(0) === '1') d = '0' + d;
    return d;
  }
  /* التواريخ في ملف الإكسل بتيجي أرقام سيريال أو نص بصيغ مختلفة — بنوحّدها dd/mm/yyyy */
  function normDate(v) {
    var s = String(v == null ? '' : v).replace(/\s+/g, ' ').trim();
    if (!s) return '';
    if (/^\d{5}(\.\d+)?$/.test(s)) {
      var n = Math.floor(Number(s));
      if (n > 20000 && n < 80000) {
        var d = new Date(Date.UTC(1899, 11, 30) + n * 86400000);
        return ('0' + d.getUTCDate()).slice(-2) + '/' + ('0' + (d.getUTCMonth() + 1)).slice(-2) + '/' + d.getUTCFullYear();
      }
    }
    var m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (m) return ('0' + m[3]).slice(-2) + '/' + ('0' + m[2]).slice(-2) + '/' + m[1];
    m = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
    if (m) return ('0' + m[1]).slice(-2) + '/' + ('0' + m[2]).slice(-2) + '/' + m[3];
    return s;
  }

  function mapStatus(raw) {
    var v = String(raw || '').trim();
    if (!v) return '';
    if (/^اساس|^أساس/.test(v)) return 'على رأس العمل';
    if (/منتدب|منتدبة|منتدبه|انتداب|معار/.test(v)) return 'نقل';
    if (/مأمورية/.test(v)) return 'إجازة';
    if (/زمال|نياب|تنفيذ/.test(v)) return 'على رأس العمل';
    return '';
  }
  function catOf(job, qual, spec) {
    var t = [job, qual, spec].join(' ');
    var order = [['تمريض', /تمريض|ممرض/], ['صيادلة', /صيدل/], ['أسنان', /أسنان|اسنان/], ['علاج طبيعي', /علاج طبيع/],
      ['فنيين', /فني|فنى|تكنولوجي|أجهزة طبية|اجهزة طبية|تغذية|إحصاء|احصاء|معمل|أشعة|اشعة|مسعف|بصريات|تخدير|صيانة|زراعى|زراعي|مراقب صح|هندسة|كيميائ|علوم طبية/],
      ['أطباء', /ط\s*\.?\s*م|طبيب|استشار|أخصائي|اخصائي|مقيم|نائب المدير|مدير المستشفي/],
      ['عمال', /عامل|عمال/], ['إداريين', /اداري|إداري|كاتب|سكرتار|باحث|شئون|محاسب|مدير مالي/]];
    for (var i = 0; i < order.length; i++) if (order[i][1].test(t)) return order[i][0];
    return 'غير محدد';
  }

  /* بيختار عمود بالاسم. الترتيب: تطابق كامل، وبعده احتواء.
     skip: عناوين مالهاش علاقة (زي «تاريخ إستلام العمل» اللي فيها كلمة العمل). */
  function pickCol(hdr, names, skip) {
    var i, j, h;
    for (i = 0; i < hdr.length; i++) {
      h = String(hdr[i] || '').replace(/\s+/g, ' ').trim();
      if (skip && skip.test(h)) continue;
      for (j = 0; j < names.length; j++) if (h === names[j]) return i;
    }
    for (i = 0; i < hdr.length; i++) {
      h = String(hdr[i] || '').replace(/\s+/g, ' ').trim();
      if (h.length > 40) continue;
      if (skip && skip.test(h)) continue;
      for (j = 0; j < names.length; j++) if (h.indexOf(names[j]) >= 0) return i;
    }
    return -1;
  }

  function applyRows(rows) {
    var hi = -1;
    for (var i = 0; i < Math.min(rows.length, 8); i++) {
      if (rows[i].some(function (c) {
        var t = String(c || '').replace(/\s+/g, ' ').trim();
        return t === 'الأسم' || t === 'الاسم' || t === 'الاسم بالكامل';
      })) { hi = i; break; }
    }
    if (hi < 0) { state.msg = 'مفيش صف عناوين فيه «الأسم» في الملف.'; return; }
    var hdr = rows[hi];
    var cN = pickCol(hdr, ['الأسم', 'الاسم']);
    var cPh = pickCol(hdr, ['رقم الهاتف', 'الهاتف', 'الموبايل', 'تليفون']);
    var cSt = pickCol(hdr, ['الموقف من العمل']);
    var cSpec = pickCol(hdr, ['التخصص', 'القسم']);
    var cJob = pickCol(hdr, ['العمل او الوظيفة', 'الوظيفة', 'العمل'], /تاريخ|الموقف/);
    var cQual = pickCol(hdr, ['المؤهل']);
    var cG = pickCol(hdr, ['الدرج']);
    var cSex = pickCol(hdr, ['النوع']);
    var cHired = pickCol(hdr, ['تاريخ التعيين']);
    var cStarted = pickCol(hdr, ['تاريخ إستلام العمل', 'تاريخ استلام العمل']);
    if (cN < 0) { state.msg = 'مفيش عمود اسم في الملف.'; return; }
    var byName = {};
    data.people.forEach(function (p) { byName[normName(p.name)] = p; });
    var seen = {}, added = 0, updated = 0, phones = 0, changes = [];
    rows.slice(hi + 1).forEach(function (r) {
      var name = String(r[cN] || '').replace(/\s+/g, ' ').trim();
      if (!name) return;
      var key = normName(name);
      seen[key] = 1;
      var phone = cPh >= 0 ? normPhone(r[cPh]) : '';
      var p = byName[key];
      if (p) {
        if (phone && p.phone !== phone) { p.phone = phone; phones++; }
        var nSt = cSt >= 0 ? (mapStatus(r[cSt]) || p.status) : '';
        if (cSt >= 0 && nSt && nSt !== p.status) changes.push({ id: p.id, name: name, field: 'status', old: p.status, next: nSt });
        var nSpec = cSpec >= 0 ? String(r[cSpec] || '').replace(/\s+/g, ' ').trim() : '';
        if (nSpec && p.spec && nSpec !== p.spec) changes.push({ id: p.id, name: name, field: 'spec', old: p.spec, next: nSpec });
        var nJob = cJob >= 0 ? String(r[cJob] || '').replace(/\s+/g, ' ').trim() : '';
        if (nJob && p.job && nJob !== p.job) changes.push({ id: p.id, name: name, field: 'job', old: p.job, next: nJob });
        if (!p.spec && cSpec >= 0 && r[cSpec]) p.spec = String(r[cSpec]).trim();
        if (!p.job && cJob >= 0 && r[cJob]) p.job = String(r[cJob]).trim();
        if (!p.qual && cQual >= 0 && r[cQual]) p.qual = String(r[cQual]).trim();
        if (!p.grade && cG >= 0 && r[cG]) p.grade = String(r[cG]).trim();
        if (!p.sex && cSex >= 0 && r[cSex]) p.sex = String(r[cSex]).trim();
        if (!p.hired && cHired >= 0 && r[cHired]) p.hired = normDate(r[cHired]);
        if (!p.started && cStarted >= 0 && r[cStarted]) p.started = normDate(r[cStarted]);
        updated++;
      } else {
        var job = cJob >= 0 ? String(r[cJob] || '').trim() : '';
        var qual = cQual >= 0 ? String(r[cQual] || '').trim() : '';
        var spec = cSpec >= 0 ? String(r[cSpec] || '').trim() : '';
        var st = mapStatus(cSt >= 0 ? r[cSt] : '');
        p = {
          id: uid(), name: name, job: job, spec: spec, ward: '', cat: catOf(job, qual, spec),
          status: st || 'غير محدد', statusRaw: cSt >= 0 ? String(r[cSt] || '').trim() : '',
          qual: qual, sex: cSex >= 0 ? String(r[cSex] || '').trim() : '', grade: cG >= 0 ? String(r[cG] || '').trim() : '',
          hired: cHired >= 0 ? normDate(r[cHired]) : '', started: cStarted >= 0 ? normDate(r[cStarted]) : '', phone: phone, t: { a: false, b: false, c: false }
        };
        data.people.push(p); byName[key] = p; added++;
        if (phone) phones++;
      }
    });
    var missing = data.people.filter(function (p) { return !seen[normName(p.name)]; });
    state.review = missing.map(function (p) { return { id: p.id, name: p.name, status: '' }; });
    state.changes = changes;
    state.msg = 'الملف اتقرأ: ' + added + ' اسم جديد، ' + updated + ' موجود، ' + phones + ' رقم هاتف اتحدّث.';
    save();
    cloudPush();
  }

  /* ===== تحديث تلقائي لبذرة نوفمبر 2026 =====
     بيضيف الجدد، ويعلّم اللي مش موجود في ملف نوفمبر من غير ما يمسحه،
     وبيحوّل الفروق لتغييرات بانتظار الاعتماد — مفيش أي حالة أو تعديل يدوي بيتكتب فوقه. */
  function syncNov() {
    /* مفيش فروق مدمجة في الكود خلاص — الفروق بقت جزء من الاستيراد نفسه. */
    if (!NOV_DELTA['new'].length && !NOV_DELTA.gone.length && !NOV_DELTA.chg.length) return Promise.resolve();
    if (data.sync && data.sync.nov2026) return Promise.resolve();
    return Promise.resolve(NOV_DELTA)
      .then(function (j) {
        var by = {};
        data.people.forEach(function (p) { by[normName(p.name)] = p; });
        var added = 0, marked = 0, pend = [];
        (j['new'] || []).forEach(function (n) {
          var k = normName(n.n);
          if (!k || by[k]) return;
          var raw = n.status || '';
          var p = {
            id: uid(), name: n.n, job: n.job || '', spec: n.dept || '', ward: '',
            cat: catOf(n.job, '', n.dept), status: mapStatus(raw) || 'غير محدد', statusRaw: raw,
            qual: '', sex: '', grade: '', hired: '', started: '', phone: '',
            t: { a: false, b: false, c: false }, src: 'nov-2026'
          };
          data.people.push(p); by[k] = p; added++;
        });
        (j.gone || []).forEach(function (g) {
          var p = by[normName(g.n)];
          if (!p) return;
          if (!p.missing) { p.missing = 'مش موجود في ملف نوفمبر'; marked++; }
        });
        var FMAP = { 'الموقف': ['statusRaw', 'الموقف'], 'القسم': ['spec', 'القسم'], 'الوظيفة': ['job', 'الوظيفة'] };
        (j.chg || []).forEach(function (c) {
          var p = by[normName(c.n)];
          var m = FMAP[c.field];
          if (!p || !m) return;
          var cur = String(p[m[0]] || '').trim();
          var from = String(c.old || '').trim(), to = String(c.next || '').trim();
          if (cur === to) return;      /* مطبّق خلاص */
          if (cur !== from) return;    /* اتغيّر بإيد المستخدم — منلمسوش */
          pend.push({ id: p.id, name: p.name, label: m[1], key: m[0], old: from, next: to, at: 'nov-2026' });
        });
        data.pendingChanges = (data.pendingChanges || []).concat(pend);
        data.sync = { nov2026: true, at: new Date().toISOString(), base: j.base || 'nov-2026', added: added, marked: marked, pending: pend.length };
        save();
      })
      .catch(function (e) { state.syncErr = String((e && e.message) || e || 'فشل'); });
  }

  function syncCard() {
    var sy = data.sync;
    var pend = data.pendingChanges || [];
    if (!sy && !pend.length && !state.syncErr) return '';
    var html = '<div class="card tf-block"><div class="tf-bh">تحديث ملف نوفمبر 2026</div>';
    if (state.syncErr && !sy) {
      html += '<div class="hint">التحديث التلقائي مش قادر ينزل الملف دلوقتي (' + esc(state.syncErr) + ') — هيحاول تاني أول ما النت يرجع.</div></div>';
      return html;
    }
    html += '<div class="rg-sum">' +
      '<div><b>' + data.people.length + '</b><small>المسجلين دلوقتي</small></div>' +
      '<div><b>' + (sy ? sy.added : 0) + '</b><small>جدد اتضافوا</small></div>' +
      '<div><b>' + (sy ? sy.marked : 0) + '</b><small>اتعلّم «مش موجود»</small></div>' +
      '<div><b>' + pend.length + '</b><small>تغييرات بانتظار الاعتماد</small></div></div>' +
      '<div class="hint">التحديث بيضيف الجدد ويعلّم اللي مش موجود في ملف نوفمبر، ومبيمسحش حد ومبيكتبش فوق أي حالة انت ظبطتها بإيدك. تغييرات الموقف/القسم/الوظيفة مش بتتطبق لوحدها — بتحتاج اعتمادك.</div>';
    if (pend.length) {
      html += pend.map(function (c, i) {
        return '<div class="rg-rv"><span>' + esc(c.name) + ' <small>(' + esc(c.label) + ')</small><br><small>' + esc(c.old || '—') + ' ← ' + esc(c.next || '—') + '</small></span>' +
          '<button class="btn small" type="button" data-rg-pend="' + i + '">اعتمد</button></div>';
      }).join('');
    }
    html += '</div>';
    return html;
  }

  function uploadCard() {
    var html = '<div class="card tf-block"><div class="tf-bh">استيراد ملف Excel</div>' +
      '<div class="hint">اختار ملف القوة البشرية من جهازك. أرقام التليفون بتتحفظ على الجهاز ده بس، ومش بتترفع على النت.</div>' +
      '<input id="rg-file" type="file" accept=".xlsx" class="rg-file">' +
      (state.msg ? '<div class="rg-msg">' + esc(state.msg) + '</div>' : '');
    if (state.review && state.review.length) {
      html += '<div class="tf-bh" style="margin-top:10px">' + state.review.length + ' اسم في السجل مش موجود في الملف — إيه اللي حصل لهم؟</div>';
      html += state.review.slice(0, 400).map(function (r) {
        return '<div class="rg-rv"><span>' + esc(r.name) + '</span><select class="rg-sel" data-rg-rv="' + r.id + '">' +
          '<option value="">سيبها زي ما هي</option>' +
          STATUSES.map(function (s) { return '<option' + (r.status === s ? ' selected' : '') + '>' + esc(s) + '</option>'; }).join('') +
          '</select></div>';
      }).join('');
      html += '<button class="btn btn-primary" type="button" data-rg-rvapply="1" style="width:100%;margin-top:8px">طبّق على اللي اخترته</button>';
    }
    if (state.changes && state.changes.length) {
      var FL = { status: 'الموقف', spec: 'التخصص/القسم', job: 'الوظيفة' };
      html += '<div class="tf-bh" style="margin-top:12px">' + state.changes.length + ' تغيير في الملف عن السجل — مش بيتطبق لوحده</div>';
      html += state.changes.slice(0, 200).map(function (c, i) {
        return '<div class="rg-rv"><span>' + esc(c.name) + ' <small>(' + (FL[c.field] || c.field) + ')</small><br><small>' + esc(c.old) + ' ← ' + esc(c.next) + '</small></span>' +
          '<button class="btn small" type="button" data-rg-chg="' + i + '">اعتمد</button></div>';
      }).join('');
    }
    html += '</div>';
    return html;
  }

  function bulkCard() {
    if (!state.bulk) return '';
    var q = state.bulk.q.toLowerCase(), ward = state.bulk.ward;
    var list = data.people.filter(function (p) {
      if (q && (p.name || '').toLowerCase().indexOf(q) < 0 && (p.spec || '').toLowerCase().indexOf(q) < 0) return false;
      return !p.ward;
    }).slice(0, 200);
    var html = '<div class="card tf-block"><div class="tf-bh">تخصيص قسم لمجموعة</div>' +
      '<div class="rg-two"><input id="rg-bward" class="tf-in" placeholder="اسم القسم (العناية…)" value="' + esc(ward) + '">' +
      '<input id="rg-bq" class="tf-in" placeholder="دور بالاسم" value="' + esc(state.bulk.q) + '"></div>' +
      '<div class="hint">بيظهر اللي قسمهم لسه غير محدد بس. علّم اللي عايزهم واضغط «ضيفهم للقسم».</div>';
    html += list.map(function (p) {
      var on = !!state.sel[p.id];
      return '<label class="rg-pick"><input type="checkbox" data-rg-pick="' + p.id + '"' + (on ? ' checked' : '') + '><span>' + esc(p.name) + ' <i>' + esc(p.spec || '') + '</i></span></label>';
    }).join('') || '<div class="hint">مفيش حد مطابق.</div>';
    html += '<div class="rg-two" style="margin-top:8px"><button class="btn btn-primary" type="button" data-rg-bapply="1">ضيفهم للقسم (' + Object.keys(state.sel).length + ')</button>' +
      '<button class="btn" type="button" data-rg-bcancel="1">إلغاء</button></div></div>';
    return html;
  }

  function updateSummary() {
    var s = summary();
    if ($('rg-total')) $('rg-total').textContent = s.total;
    if ($('rg-duty')) $('rg-duty').textContent = s.duty;
    if ($('rg-complete')) $('rg-complete').textContent = s.complete;
    if ($('rg-pct')) $('rg-pct').textContent = (s.pct == null ? '—' : s.pct + '٪');
    var box = $('rg-status');
    if (box) {
      box.innerHTML = STATUSES.map(function (x) { return '<span>' + esc(x) + ' <b>' + (s.byStatus[x] || 0) + '</b></span>'; }).join('') +
        '<span>غير محدد <b>' + (s.byStatus['غير محدد'] || 0) + '</b></span>';
    }
  }

  function markRow(row, p) {
    if (!row) return;
    row.classList.toggle('done', done(p));
    var ok = row.querySelector('.rg-ok');
    if (done(p) && !ok) {
      var b = document.createElement('span');
      b.className = 'rg-ok'; b.textContent = 'مكتمل';
      var top = row.querySelector('.rg-top');
      if (top) top.appendChild(b);
    } else if (!done(p) && ok) { ok.parentNode.removeChild(ok); }
  }

  function personRow(p) {
    var items = ITEMS.map(function (it) {
      var on = !!(p.t && p.t[it[0]]);
      return '<button class="rg-item' + (on ? ' on' : '') + '" type="button" data-rg-t="' + it[0] + '" data-rg-p="' + p.id + '">' + esc(it[1]) + '</button>';
    }).join('');
    var st = '<select class="rg-sel" data-rg-st="' + p.id + '">' + STATUSES.concat(['غير محدد']).map(function (s) {
      return '<option' + (p.status === s ? ' selected' : '') + '>' + esc(s) + '</option>';
    }).join('') + '</select>';
    var phone = p.phone ? '<a class="rg-tel" href="tel:' + esc(p.phone) + '">' + esc(p.phone) + '</a>' : '';
    return '<div class="rg-p' + (done(p) ? ' done' : '') + '">' +
      '<div class="rg-top"><b>' + esc(p.name) + '</b>' + (done(p) ? '<span class="rg-ok">مكتمل</span>' : '') +
        (p.missing ? '<span class="rg-miss">' + esc(p.missing) + '</span>' : '') + '</div>' +
      '<div class="rg-meta">' + esc(p.cat || 'غير محدد') + (p.spec ? ' · ' + esc(p.spec) : '') + (p.job ? ' · ' + esc(p.job) : '') + phone + '</div>' +
      '<div class="rg-items">' + items + '</div>' +
      '<div class="rg-foot"><span class="rg-lb">الحالة</span>' + st + '</div>' +
      '<div class="rg-foot"><span class="rg-lb">القسم</span><input class="rg-ward-in" data-rg-ward="' + p.id + '" value="' + esc(p.ward || '') + '" placeholder="العناية / الحضانة…" autocomplete="off"></div>' +
      '</div>';
  }

  function groups() {
    var out = {}, q = state.q.trim().toLowerCase();
    data.people.forEach(function (p) {
      if (state.filter !== 'all' && (p.status || 'غير محدد') !== state.filter) return;
      if (q && (p.name || '').toLowerCase().indexOf(q) < 0 && (p.spec || '').toLowerCase().indexOf(q) < 0 && (p.job || '').toLowerCase().indexOf(q) < 0) return;
      var ward = p.ward || 'غير محدد';
      out[ward] = out[ward] || {};
      var c = p.cat || 'غير محدد';
      out[ward][c] = out[ward][c] || [];
      out[ward][c].push(p);
    });
    return out;
  }

  /* ===== السجل السحابي =====
     العضو المعتمد بيقرا سجل مستشفاه من Firestore. المشرف بس هو اللي بيرفع/يعدّل. */
  function cloudPull() {
    if (!window.IPCCloud || !window.IPCCloud.ready) return Promise.resolve();
    var st = window.IPCCloud.reload ? window.IPCCloud.reload() : window.IPCCloud.ready;
    return st.then(function (r) {
      var m = r && r.member;
      state.signedIn = !!(r && r.user);
      if (!m) { state.cloud = null; if (data) render(); return; }
      state.cloud = { status: m.status || '', role: m.role || 'member', facilityId: m.facilityId || '', facilityName: m.facilityName || '', facilityGov: m.facilityGov || '', staffId: m.staffId || '', uid: m.uid || '' };
      if (m.status !== 'active' || !m.facilityId) { if (data) render(); return; }
      return window.IPCCloud.loadStaff(m.facilityId).then(function (people) {
        if (people && people.length) {
          data.people = people; data.seeded = true; data.source = 'cloud';
          save(); render();
        }
        return window.IPCCloud.loadTraining ? window.IPCCloud.loadTraining(m.facilityId) : [];
      }).then(function (tr) {
        if (!tr || !tr.length) return;
        var byStaff = {};
        tr.forEach(function (x) { if (x.staffId) byStaff[x.staffId] = x.t; });
        var changed = 0;
        data.people.forEach(function (p) { if (byStaff[p.id]) { p.t = byStaff[p.id]; changed++; } });
        if (changed) { save(); render(); }
      });
    }).catch(function (e) { state.cloudErr = String((e && e.code) || e || ''); if (data) render(); });
  }
  function cloudPush() {
    if (!state.cloud || state.cloud.role !== 'admin' || !state.cloud.facilityId || !window.IPCCloud) return;
    state.msg = 'بيرفع السجل للسحابة…'; render();
    window.IPCCloud.pushStaff(state.cloud.facilityId, data.people, function (n, all) {
      state.msg = 'بيرفع للسحابة: ' + n + ' من ' + all;
    }).then(function (n) {
      state.msg = 'السجل اترفع للسحابة: ' + n + ' اسم — أي عضو معتمد في المستشفى هيشوفه.';
      render();
    }).catch(function (e) {
      state.msg = 'الرفع للسحابة فشل: ' + String((e && e.code) || e || '') + ' — السجل محفوظ على الجهاز.';
      render();
    });
  }

  /* عضو مسجل دخول من غير عضوية: لازم يقدر يطلب الانضمام من هنا، لأن شاشة الدخول بتتقفل بعد الدخول */
  function joinCard() {
    if (!window.IPCCloud || !state.signedIn || state.cloud) return '';
    return '<div class="card tf-block" id="rg-join">' +
      '<div class="tf-bh">اطلب الانضمام لمستشفى</div>' +
      '<div class="hint" style="margin-bottom:8px">اكتب اسم مستشفاك والمحافظة. لو المستشفى مسجلة بالفعل هتظهر لك وتنضم لسجلها، والمشرف بيوافق في الحالتين.</div>' +
      '<input id="rg-join-fac" class="tf-in" placeholder="اسم المستشفى" list="rg-fac-list" autocomplete="off">' +
      '<datalist id="rg-fac-list"></datalist>' +
      '<input id="rg-join-gov" class="tf-in" placeholder="المحافظة" list="rg-gov-list" autocomplete="off" style="margin-top:8px">' +
      '<datalist id="rg-gov-list"></datalist>' +
      '<div id="rg-join-near" style="margin-top:6px"></div>' +
      '<div id="rg-join-hint" class="hint" style="margin-top:6px"></div>' +
      '<button class="btn btn-primary" type="button" data-rg-join="1" style="width:100%;margin-top:8px">اطلب الانضمام</button>' +
      '<div class="hint" style="margin-top:10px">مش تابع لمستشفى؟ <button class="btn" type="button" data-rg-govmode="1" style="min-height:40px;padding:0 12px;margin-top:6px">طلب عضوية مديرية</button></div>' +
      govReqCard() + '</div>';
  }

  /* طلب عضوية مديرية: المحافظة بتتختار من قايمة govs عشان govId يبقى واحد في كل النظام */
  function govReqCard() {
    if (!state.govReq) return '';
    var list = state.govs;
    if (list === null) {
      if (window.IPCCloud && window.IPCCloud.listGovs) {
        state.govs = [];
        window.IPCCloud.listGovs().then(function (l) {
          state.govs = Array.isArray(l) ? l : [];
          try { render(); } catch (e) {}
        }).catch(function () { state.govs = []; try { render(); } catch (e) {} });
      } else { state.govs = []; }
      return '<div id="rg-gov-box" class="hint" style="margin-top:8px">بيحمّل المحافظات…</div>';
    }
    if (!list.length) {
      return '<div id="rg-gov-box" class="hint" style="margin-top:8px">قايمة المحافظات مش متاحة دلوقتي. جرّب تاني بعد شوية، أو اطلب الانضمام لمستشفى.</div>';
    }
    return '<div id="rg-gov-box" style="margin-top:8px;border-top:1px solid var(--line);padding-top:10px">' +
      '<div class="tf-bh" style="font-size:13px">طلب عضوية مديرية</div>' +
      '<div class="hint" style="margin-bottom:8px">اختار محافظتك من القايمة. المشرف بيراجع الطلب، وبعد الموافقة بتظهر لك شاشة «مستشفيات المحافظة».</div>' +
      '<select id="rg-gov-sel" class="tf-in">' +
      '<option value="">— اختار المحافظة —</option>' +
      list.map(function (g) { return '<option value="' + String(g.id).replace(/"/g, '&quot;') + '">' + String(g.name).replace(/</g, '&lt;') + '</option>'; }).join('') +
      '</select>' +
      '<button class="btn btn-primary" type="button" data-rg-govreq="1" style="width:100%;margin-top:8px">اطلب عضوية المديرية</button>' +
      '<button class="btn" type="button" data-rg-govcancel="1" style="width:100%;margin-top:6px">إلغاء</button></div>';
  }
  var RG_GOVS = ['مطروح','الإسكندرية','البحيرة','الجيزة','القاهرة','القليوبية','الشرقية','الدقهلية','المنوفية','الغربية','كفر الشيخ','دمياط','بورسعيد','الإسماعيلية','السويس','شمال سيناء','جنوب سيناء','بني سويف','الفيوم','المنيا','أسيوط','سوهاج','قنا','الأقصر','أسوان','البحر الأحمر','الوادي الجديد'];
  function joinLists() {
    if (!window.IPCCloud || !window.IPCCloud.listFacilities) return;
    window.IPCCloud.listFacilities().then(function (list) {
      window.__rgFacs = list || [];
      var dl = document.getElementById('rg-fac-list');
      if (dl) dl.innerHTML = window.__rgFacs.map(function (f) { return '<option value="' + String(f.name || '').replace(/"/g, '&quot;') + '"></option>'; }).join('');
      var gl = document.getElementById('rg-gov-list');
      if (gl) {
        var names = RG_GOVS.slice();
        window.__rgFacs.forEach(function (f) { if (f.gov && names.indexOf(f.gov) < 0) names.push(f.gov); });
        gl.innerHTML = names.map(function (g) { return '<option value="' + String(g).replace(/"/g, '&quot;') + '"></option>'; }).join('');
      }
      joinHint();
    });
  }
  function joinHint() {
    var f = document.getElementById('rg-join-fac'), g = document.getElementById('rg-join-gov');
    var h = document.getElementById('rg-join-hint'), near = document.getElementById('rg-join-near');
    if (!f || !h || !window.IPCCloud || !window.IPCCloud.matchFacility) return;
    var nm = (f.value || '').replace(/\s+/g, ' ').trim();
    var gv = ((g && g.value) || '').replace(/\s+/g, ' ').trim();
    if (near) near.innerHTML = '';
    if (!nm) { h.textContent = ''; return; }
    var m = window.IPCCloud.matchFacility(nm, gv, window.__rgFacs || []);
    if (m.exact) { h.textContent = 'مسجلة بالفعل: ' + (m.exact.name || '') + (m.exact.gov ? ' — ' + m.exact.gov : '') + '. هتنضم لسجلها.'; return; }
    if (m.near.length) {
      h.textContent = 'فيه مستشفيات قريبة — اختار منها بدل سجل جديد:';
      if (near) {
        near.innerHTML = m.near.slice(0, 5).map(function (x, i) {
          return '<button type="button" class="btn" data-rg-pick="' + i + '" style="margin:4px 4px 0 0;padding:8px 12px;font-size:12.5px">' + String(x.name || '') + (x.gov ? ' — ' + x.gov : '') + '</button>';
        }).join('');
        Array.prototype.forEach.call(near.querySelectorAll('[data-rg-pick]'), function (btn) {
          btn.addEventListener('click', function () {
            var x = m.near[Number(btn.getAttribute('data-rg-pick'))];
            f.value = x.name || ''; if (g) g.value = x.gov || '';
            joinHint();
          });
        });
      }
      return;
    }
    h.textContent = gv ? 'مستشفى جديدة — المشرف هيراجعها قبل ما تتضاف.' : 'اكتب المحافظة كمان.';
  }

  function render() {
    var root = $('regRoot');
    if (!root) return;
    if (!data) { root.innerHTML = '<div class="card tf-block">بيتحمّل…</div>'; return; }
    if (state.seedErr) { root.innerHTML = '<div class="card tf-block">' + esc(state.seedErr) + '</div>'; return; }
    var s = summary();
    var html = joinCard() + '<div class="card tf-block"><div class="tf-bh">سجل المتدربين — القوة البشرية</div>' +
      '<div class="rg-sum">' +
      '<div><b id="rg-total">' + s.total + '</b><small>إجمالي المسجلين</small></div>' +
      '<div><b id="rg-duty">' + s.duty + '</b><small>على رأس العمل</small></div>' +
      '<div><b id="rg-complete">' + s.complete + '</b><small>مكتمل</small></div>' +
      '<div><b id="rg-pct">' + (s.pct == null ? '—' : s.pct + '٪') + '</b><small>نسبة التدريب</small></div></div>' +
      '<div class="hint">' + (state.cloud && state.cloud.status === 'active' ? 'السجل ده فيه أسماء وأرقام هواتف الزملاء وبياناتهم الوظيفية. بيشوفه أعضاء المستشفى المعتمدين بس، وكل عضو بيسجّل تدريبه هو. ' : '') + (state.cloud ? (state.cloud.status === 'active' ? 'سجل سحابي — ' + esc(state.cloud.facilityName || state.cloud.facilityId) + (state.cloud.facilityGov ? ' — ' + esc(state.cloud.facilityGov) : '') + (state.cloud.role === 'admin' ? ' (مشرف)' : '') : (state.cloud.status === 'pending' ? 'طلبك مستني موافقة المشرف — مش هتشوف السجل لحد ما يتوافق عليه.' : 'العضوية موقوفة — السجل مش متاح.')) : 'السجل على الجهاز ده بس — سجّل دخولك كعضو معتمد عشان تشوف سجل المستشفى.') + '</div>' +
'<div class="hint">نسبة التدريب = المكتملون (الثلاثة بنود) ÷ اللي على رأس العمل بس. الباقي بيظهر بالحالة زي ما هو.</div>' +
      '<div class="rg-st" id="rg-status">' + STATUSES.map(function (x) {
        return '<span>' + esc(x) + ' <b>' + (s.byStatus[x] || 0) + '</b></span>';
      }).join('') + '<span>غير محدد <b>' + (s.byStatus['غير محدد'] || 0) + '</b></span></div>' +
      '</div>';

    if (!s.total) html += '<div class="card tf-block"><div class="hint">مفيش قوة بشرية على الجهاز ده. استوردها من ملف Excel من الزرار اللي تحت.</div></div>';
    html += '<div class="card tf-block"><div class="rg-tools">' +
      '<input id="rg-q" class="tf-in" placeholder="دور بالاسم أو القسم" value="' + esc(state.q) + '" autocomplete="off">' +
      '<select id="rg-filter" class="rg-sel"><option value="all"' + (state.filter === 'all' ? ' selected' : '') + '>كل الحالات</option>' +
      STATUSES.map(function (x) { return '<option' + (state.filter === x ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join('') +
      '<option' + (state.filter === 'غير محدد' ? ' selected' : '') + '>غير محدد</option></select>' +
      '<button class="btn btn-primary" type="button" data-rg-add="1">إضافة شخص</button></div>' +
      (state.adding ? addForm() : '') +
      '<button class="btn" type="button" data-rg-bulk="1" style="width:100%">تخصيص قسم لمجموعة</button></div>';
    html += syncCard();
    html += uploadCard();
    html += bulkCard();

    var g = groups(), wards = Object.keys(g);
    if (!wards.length) html += '<div class="card tf-block"><div class="hint">مفيش حد مطابق للبحث.</div></div>';
    wards.forEach(function (w) {
      var cats = Object.keys(g[w]);
      var count = cats.reduce(function (a, c) { return a + g[w][c].length; }, 0);
      html += '<div class="card tf-block"><div class="tf-bh">' + esc(w) + ' <i class="rg-n">(' + count + ')</i>' +
        (w === 'غير محدد' ? '<span class="rg-warn">القسم لسه متحددش لحد من دول — حدده من صف الشخص</span>' : '') + '</div>';
      cats.forEach(function (c) {
        html += '<div class="rg-cat">' + esc(c) + ' <i class="rg-n">' + g[w][c].length + '</i></div>';
        g[w][c].forEach(function (p) { html += personRow(p); });
      });
      html += '</div>';
    });
    root.innerHTML = html;
  }

  function addForm() {
    return '<div class="rg-add"><div class="fld"><label>الاسم</label><input id="rg-name" class="tf-in" autocomplete="off"></div>' +
      '<div class="rg-two"><div class="fld"><label>القسم (الورد)</label><input id="rg-ward" class="tf-in" autocomplete="off" placeholder="العناية / الحضانة…"></div>' +
      '<div class="fld"><label>الفئة</label><select id="rg-cat" class="rg-sel">' + CATS.map(function (c) { return '<option>' + esc(c) + '</option>'; }).join('') + '</select></div></div>' +
      '<div class="rg-two"><div class="fld"><label>الحالة</label><select id="rg-status" class="rg-sel">' + STATUSES.map(function (c) { return '<option>' + esc(c) + '</option>'; }).join('') + '</select></div>' +
      '<div class="fld"><label>التخصص كما هو مكتوب</label><input id="rg-spec" class="tf-in" autocomplete="off"></div></div>' +
      '<div class="rg-two"><button class="btn btn-primary" type="button" data-rg-save="1">حفظ</button><button class="btn" type="button" data-rg-cancel="1">إلغاء</button></div></div>';
  }

  function bind() {
    var root = $('regRoot');
    if (!root || root._bound) return;
    root._bound = true;
    root.addEventListener('click', function (e) {
      var t = e.target.closest('[data-rg-govmode],[data-rg-govreq],[data-rg-govcancel],[data-rg-join],[data-rg-t],[data-rg-add],[data-rg-save],[data-rg-cancel],[data-rg-bulk],[data-rg-bapply],[data-rg-bcancel],[data-rg-rvapply],[data-rg-chg],[data-rg-pend]');
      if (!t) return;
      if (t.hasAttribute('data-rg-t')) {
        var id = t.getAttribute('data-rg-p'), k = t.getAttribute('data-rg-t');
        var p = data.people.filter(function (x) { return x.id === id; })[0];
        if (!p) return;
        if (state.cloud && state.cloud.status === 'active' && state.cloud.role !== 'admin' && state.cloud.staffId !== p.id) {
          toast('بتسجّل تدريبك انت بس — مش تدريب حد تاني.');
          return;
        }
        p.t = p.t || {}; p.t[k] = !p.t[k];
        save();
        t.classList.toggle('on', !!p.t[k]);
        markRow(t.closest('.rg-p'), p);
        updateSummary();
        if (state.cloud && state.cloud.status === 'active' && window.IPCCloud && window.IPCCloud.saveTraining) {
          var me = window.IPCCloud.user();
          var ownerUid = (state.cloud.role === 'admin') ? (p.uid || me.uid) : me.uid;
          window.IPCCloud.saveTraining(ownerUid, state.cloud.facilityId, p.id, p.t).catch(function (e) {
            toast('التدريب مش اترفع للسحابة: ' + String((e && e.code) || '') + ' — محفوظ على الجهاز.');
          });
        }
        return;
      }
      if (t.hasAttribute('data-rg-govmode')) { state.govReq = true; state.govs = null; render(); return; }
      if (t.hasAttribute('data-rg-govcancel')) { state.govReq = false; render(); return; }
      if (t.hasAttribute('data-rg-govreq')) {
        var sel = document.getElementById('rg-gov-sel');
        var gid = sel ? sel.value : '';
        if (!gid) { toast('اختار المحافظة من القايمة'); return; }
        var gname = sel.options[sel.selectedIndex] ? sel.options[sel.selectedIndex].text : '';
        var CN = window.IPCCloud;
        if (!CN || !CN.requestGovMembership) { toast('السحابة مش محمّلة'); return; }
        CN.requestGovMembership(gid, gname).then(function () {
          toast('طلب عضوية المديرية اتبعت للمشرف');
          state.govReq = false;
          return cloudPull();
        }).catch(function (e) { toast('الطلب مش اتبعت: ' + String((e && e.code) || (e && e.message) || '')); });
        return;
      }
      if (t.hasAttribute('data-rg-join')) {
        var fEl = document.getElementById('rg-join-fac'), gEl = document.getElementById('rg-join-gov');
        var nm2 = ((fEl && fEl.value) || '').replace(/\s+/g, ' ').trim();
        var gv2 = ((gEl && gEl.value) || '').replace(/\s+/g, ' ').trim();
        if (!nm2) { toast('اكتب اسم المستشفى'); return; }
        if (!gv2) { toast('اكتب المحافظة'); return; }
        var hit2 = window.IPCCloud.matchFacility ? window.IPCCloud.matchFacility(nm2, gv2, window.__rgFacs || []).exact : null;
        window.IPCCloud.requestMembership(hit2 ? hit2.id : '', nm2, gv2).then(function () {
          toast('طلبك اتبعت للمشرف');
          return cloudPull();
        }).catch(function (e) { toast('الطلب مش اتبعت: ' + String((e && e.code) || '')); });
        return;
      }
      if (t.hasAttribute('data-rg-add')) { state.adding = true; render(); return; }
      if (t.hasAttribute('data-rg-bulk')) { state.bulk = state.bulk ? null : { ward: '', q: '' }; state.sel = {}; render(); return; }
      if (t.hasAttribute('data-rg-bcancel')) { state.bulk = null; state.sel = {}; render(); return; }
      if (t.hasAttribute('data-rg-bapply')) {
        var w = ((state.bulk && state.bulk.ward) || ($('rg-bward') || {}).value || '').trim();
        var nn = 0;
        data.people.forEach(function (p) { if (state.sel[p.id]) { p.ward = w; nn++; } });
        save(); state.bulk = null; state.sel = {}; render(); toast(nn + ' اتنقلوا لـ ' + (w || 'بدون اسم')); return;
      }
      if (t.hasAttribute('data-rg-rvapply')) {
        var kk = 0;
        (state.review || []).forEach(function (r) {
          if (!r.status) return;
          data.people.forEach(function (p) { if (p.id === r.id) { p.status = r.status; kk++; } });
        });
        save(); state.review = null; state.msg = kk + ' حالة اتحدثت.'; render(); return;
      }
      if (t.hasAttribute('data-rg-pend')) {
        var pi = Number(t.getAttribute('data-rg-pend'));
        var pc = (data.pendingChanges || [])[pi];
        if (!pc) return;
        data.people.forEach(function (pp) {
          if (pp.id !== pc.id) return;
          if (pc.key === 'statusRaw') { pp.statusRaw = pc.next; pp.status = mapStatus(pc.next) || pp.status; }
          else pp[pc.key] = pc.next;
        });
        data.pendingChanges.splice(pi, 1); save(); render(); toast('التغيير اتعتمد'); return;
      }
      if (t.hasAttribute('data-rg-chg')) {
        var ci = Number(t.getAttribute('data-rg-chg'));
        var c = (state.changes || [])[ci];
        if (!c) return;
        data.people.forEach(function (pp) { if (pp.id === c.id) pp[c.field] = c.next; });
        state.changes.splice(ci, 1); save(); render(); toast('التغيير اتعتمد'); return;
      }
      if (t.hasAttribute('data-rg-cancel')) { state.adding = false; render(); return; }
      if (t.hasAttribute('data-rg-save')) {
        var name = (($('rg-name') || {}).value || '').trim();
        if (!name) { toast('اكتب الاسم'); return; }
        data.people.push({
          id: uid(), name: name, job: '', spec: (($('rg-spec') || {}).value || '').trim(),
          ward: (($('rg-ward') || {}).value || '').trim(), cat: ($('rg-cat') || {}).value || 'غير محدد',
          status: ($('rg-status') || {}).value || 'على رأس العمل', statusRaw: '', qual: '', sex: '', grade: '',
          hired: '', started: '', phone: '', t: { a: false, b: false, c: false }
        });
        save(); state.adding = false; render(); toast('اتضاف');
        return;
      }
    });
    root.addEventListener('change', function (e) {
      var el = e.target;
      if (el.id === 'rg-filter') { state.filter = el.value; render(); return; }
      if (el.hasAttribute('data-rg-rv')) {
        (state.review || []).forEach(function (r) { if (r.id === el.getAttribute('data-rg-rv')) r.status = el.value; });
        return;
      }
      if (el.hasAttribute('data-rg-pick')) {
        if (el.checked) state.sel[el.getAttribute('data-rg-pick')] = true; else delete state.sel[el.getAttribute('data-rg-pick')];
        var btn = document.querySelector('[data-rg-bapply]');
        if (btn) btn.textContent = 'ضيفهم للقسم (' + Object.keys(state.sel).length + ')';
        return;
      }
      if (el.hasAttribute('data-rg-ward')) {
        var wid = el.getAttribute('data-rg-ward');
        data.people.forEach(function (p) { if (p.id === wid) p.ward = el.value.trim(); });
        save(); render(); return;
      }
      if (el.hasAttribute('data-rg-st')) {
        var id = el.getAttribute('data-rg-st');
        data.people.forEach(function (p) { if (p.id === id) p.status = el.value; });
        save(); updateSummary(); return;
      }
    });
    root.addEventListener('change', function (e) {
      if (e.target.id === 'rg-file' && e.target.files && e.target.files[0]) {
        var f = e.target.files[0];
        if (!window.IPCXlsx) { state.msg = 'قارئ الملفات مش محمّل.'; render(); return; }
        state.msg = 'بيتقرأ…'; render();
        IPCXlsx.read(f).then(function (rows) { applyRows(rows); render(); })
          .catch(function (err) { state.msg = 'الملف مش مقروء: ' + err.message; render(); });
      }
    });
    root.addEventListener('input', function (e) {
      if (e.target.id === 'rg-bward' && state.bulk) { state.bulk.ward = e.target.value; return; }
      if (e.target.id === 'rg-bq' && state.bulk) { state.bulk.q = e.target.value; var ps = e.target.selectionStart; render(); var bq = $('rg-bq'); if (bq) { bq.focus(); try { bq.setSelectionRange(ps, ps); } catch (err2) {} } return; }
      if (e.target.id === 'rg-join-fac' || e.target.id === 'rg-join-gov') { joinHint(); return; }
      if (e.target.id === 'rg-q') { state.q = e.target.value; var pos = e.target.selectionStart; render(); var q = $('rg-q'); if (q) { q.focus(); try { q.setSelectionRange(pos, pos); } catch (err) {} } }
    });
  }

  try {
    window.addEventListener('ipc-auth', function () {
      setTimeout(function () { try { if (data) cloudPull(); } catch (e) {} }, 1200);
    });
  } catch (e) {}

  function toast(m) {
    var t = $('toast');
    if (!t) return;
    t.textContent = m; t.classList.add('on');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { t.classList.remove('on'); }, 2400);
  }

  function css() {
    if ($('rg-style')) return;
    var st = document.createElement('style');
    st.id = 'rg-style';
    st.textContent = [
      '.rg-sum{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;text-align:center;margin-bottom:8px}',
      '.rg-sum b{display:block;font-size:17px;font-weight:800;color:var(--teal-d)}',
      '.rg-sum small{display:block;font-size:9.5px;color:var(--muted);line-height:1.3}',
      '.rg-st{display:flex;flex-wrap:wrap;gap:5px;margin-top:6px}',
      '.rg-st span{font-size:10.5px;background:#f2f7f9;border-radius:99px;padding:4px 9px;color:var(--muted);font-weight:700}',
      '.rg-st b{color:var(--teal-d)}',
      '.rg-tools{display:grid;gap:8px}',
      '.rg-sel{min-height:48px;border:1px solid var(--line);border-radius:11px;background:#f8fbfc;color:var(--ink);padding:8px 10px;font-size:12px;font-weight:700;font-family:inherit}',
      '.rg-cat{font-size:11.5px;font-weight:800;color:var(--muted);margin:10px 0 4px}',
      '.rg-n{font-style:normal;font-size:10px;color:var(--muted);font-weight:700}',
      '.rg-warn{display:block;font-size:10px;font-weight:600;color:#8a5b06;margin-top:3px}',
      '.rg-p{border:1px solid var(--line);border-radius:12px;padding:9px 10px;margin-bottom:7px;background:#fff}',
      '.rg-p.done{border-color:#8fcfae;background:#f6fbf8}',
      '.rg-top{display:flex;align-items:center;gap:8px}',
      '.rg-top b{font-size:12.5px;line-height:1.4}',
      '.rg-ok{margin-inline-start:auto;font-size:10px;font-weight:800;color:#0f5132;background:#e6f4ec;border-radius:99px;padding:3px 8px}',
      '.rg-miss{margin-inline-start:auto;font-size:10px;font-weight:800;color:#8a5a12;background:#fdf1dc;border-radius:99px;padding:3px 8px}',
      '.rg-meta{font-size:10px;color:var(--muted);margin-top:2px;line-height:1.5}',
      '.rg-tel{display:inline-block;margin-inline-start:6px;color:var(--teal-d);font-weight:800;text-decoration:none;direction:ltr}',
      '.rg-items{display:flex;flex-wrap:wrap;gap:5px;margin-top:7px}',
      '.rg-item{min-height:40px;border:1px solid var(--line);background:#f8fbfc;color:var(--muted);border-radius:10px;padding:7px 9px;font-size:11px;font-weight:700;font-family:inherit}',
      '.rg-item.on{background:var(--teal);border-color:var(--teal);color:#fff}',
      '.rg-foot{display:flex;align-items:center;gap:8px;margin-top:7px}',
      '.rg-lb{font-size:10px;color:var(--muted);font-weight:700}',
      '.rg-foot .rg-sel{flex:1}',
      '.rg-ward-in{flex:1;min-height:40px;border:1px solid var(--line);border-radius:10px;background:#f8fbfc;color:var(--ink);padding:7px 9px;font-size:11.5px;font-weight:600;font-family:inherit}',
      '.rg-file{display:block;width:100%;margin:8px 0;font-size:12px;padding:10px;border:1px dashed var(--line);border-radius:11px;background:#f8fbfc}',
      '.rg-msg{background:#e6f4ec;color:#0f5132;border-radius:9px;padding:7px 9px;font-size:11px;font-weight:700;margin-top:6px}',
      '.rg-rv{display:flex;align-items:center;gap:8px;padding:5px 0;border-bottom:1px dotted #eef3f6}',
      '.rg-rv span{flex:1;font-size:11.5px;font-weight:700}',
      '.rg-rv .rg-sel{max-width:46%}',
      '.rg-pick{display:flex;align-items:center;gap:8px;padding:7px 0;border-bottom:1px dotted #eef3f6;font-size:11.5px}',
      '.rg-pick input{width:22px;height:22px;accent-color:#0f766e;flex:none}',
      '.rg-pick i{font-style:normal;color:var(--muted);font-size:10px}',
      '.rg-add{border-top:1px solid var(--line);margin-top:8px;padding-top:8px;display:grid;gap:7px}',
      '.rg-two{display:grid;grid-template-columns:1fr 1fr;gap:7px}'
    ].join('');
    document.head.appendChild(st);
  }

  return {
    /* بيتنادى بعد تسجيل الدخول أو الخروج عشان السجل يتحدّث فورًا */
    refresh: function () { if (!data) { load(); } cloudPull(); },
    open: function () {
      css(); load(); bind();
      if (!data.seeded && !data.people.length) { render(); seed().then(function () { return syncNov(); }).then(render); cloudPull(); }
      else { render(); syncNov().then(function () { if (!state.syncErr) render(); }); cloudPull(); }
    }
  };
})();
