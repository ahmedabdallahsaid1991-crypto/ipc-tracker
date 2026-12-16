/* IPC tracker — «السيرولوجي»: استمارة مستقلة لمراقبة الفحص المصلي في وحدة الغسيل الكلوي.
   كل بند منقول بنصه من الدليل القومي المصري لمكافحة العدوى 2020 (الجزء الثاني) ومرقّم بصفحته.
   مفيش بنود متألفة: لو الورق مش فيه بند، مش هيبقى هنا.
   ملاحظة مقصودة: مين بيملأ الاستمارة (المعمل ولا الوحدة) لسه قرار عند أحمد — الشاشة بتسجّل اللي بيملأها بالاسم بدل ما تفترض. */
window.IPCSerology = (function () {
  'use strict';
  var DEFS = [
  {
    "k": "reg",
    "t": "السجلات المطلوبة في وحدة الغسيل الكلوي",
    "page": 54,
    "items": [
      "سجل مجمع بعدد وأسماء جميع مرضى الغسيل الكلوي بالوحدة سنويًا",
      "سجل خاص لكل مريض يحتوي على: التاريخ المرضى، تاريخ بداية جلسات الغسيل، التحليل السيرولوجي القبلي لبداية الغسيل، نتائج التحاليل السيرولوجية والكيميائية، رقم ماكينة الغسيل، عمليات نقل الدم، أيام وفترات الجلسات",
      "سجل مجمع خاص بنتائج التحاليل السيرولوجية لجميع المرضى بالوحدة",
      "سجل مجمع خاص بعمليات نقل الدم لجميع المرضى بالوحدة",
      "سجل خاص بنتائج التحاليل الكيميائية لجميع المرضى بالوحدة",
      "سجل خاص بأسماء الفريق الصحي بالوحدة والتطعيمات الخاصة بهم",
      "سجل خاص بتطعيمات المرضى ضد الالتهاب الكبدي الفيروسي «بي»"
    ]
  },
  {
    "k": "screen",
    "t": "الفحص الدوري للمرضى (الالتهاب الكبدي «بي»)",
    "page": 55,
    "items": [
      "تطعيم المرضى ضد فيروس الالتهاب الكبدي «بي»",
      "الالتزام بتطبيق الاحتياطات القياسية لمكافحة العدوى على جميع المرضى الخاضعين للغسيل الكلوي",
      "إجراء تحليل إنزيم الكبد (ALT) شهريًا",
      "الفحص المصلي (السيرولوجي) المنتظم كل 3 أشهر أو كل 6 أشهر على الأكثر لمولدات الأجسام المضادة «السطحية» لفيروس الالتهاب الكبدي «بي» (HBsAg)",
      "المراجعة السريعة لنتائج الفحص"
    ]
  },
  {
    "k": "conv",
    "t": "عند حدوث تحول مصلي إيجابي لمولدات الأجسام المضادة «السطحية» (HBsAg)",
    "page": 56,
    "items": [
      "مراجعة نتائج الفحوص المعملية الدورية لجميع المرضى للتعرف على حالات إضافية إن وجدت",
      "إعادة إجراء فحص مولدات الأجسام المضادة «السطحية» لفيروس الالتهاب الكبدي «بي» (HBsAg) لجميع المرضى",
      "عزل الحالات الإيجابية مع ضرورة الاستشارة والتقييم الطبي",
      "التقصي عن مصادر وأسباب العدوى المحتملة لتحديد ما إذا كان قد تم انتقالها داخل وحدة الغسيل الكلوي أو خارجها، وكذلك استعراض الأساليب والإجراءات المستخدمة في وحدة الغسيل",
      "إعادة اختبار مولدات الأجسام المضادة «السطحية» (HBsAg) بعد ثلاثة أشهر للمرضى المصابين مع عمل اختبارات الأجسام المضادة (Anti-HBs) لتحديد الحاجة إلى الاستشارة والتقييم الطبي"
    ]
  },
  {
    "k": "iso",
    "t": "العزل",
    "page": 56,
    "items": [
      "تخصيص مكان منفصل لعلاج المرضى الإيجابيين لمولدات الأجسام المضادة «السطحية» لفيروس الالتهاب الكبدي «بي» (HBsAg)",
      "تخصيص ماكينات وأجهزة وأدوات وإمدادات وأدوية لهؤلاء المرضى",
      "تخصيص فريق صحي للتعامل مع مرضى الغسيل الكلوي المصابين بالالتهاب الكبدي الفيروسي «بي» أثناء الجلسات"
    ]
  }
];
  var data = { records: [] };
  var state = { id: null, view: 'reg', rid: null };

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function uid() { return 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); }
  function today() { return new Date().toISOString().slice(0, 10); }
  function dmy(iso) { var p = String(iso || '').split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : ''; }
  function toISO(txt) {
    var t = String(txt || '').trim(), m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(t);
    if (m) return m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
    if (/^\d{4}-\d{2}-\d{2}$/.test(t)) return t;
    return '';
  }

  function load() {
    var d = null;
    try { d = IPCStore.getBlob ? IPCStore.getBlob('serology') : null; } catch (e) { d = null; }
    data = d && Array.isArray(d.records) ? d : { records: [] };
    if (!Array.isArray(data.reg)) data.reg = [];
    if (!Array.isArray(data.rate)) data.rate = [];
  }
  function save() { try { if (IPCStore.setBlob) IPCStore.setBlob('serology', data); } catch (e) {} }
  function cur() { for (var i = 0; i < data.records.length; i++) if (data.records[i].id === state.id) return data.records[i]; return null; }
  function blank() { return { id: uid(), at: new Date().toISOString(), date: today(), fac: '', unit: '', by: '', drawAt: '', labAt: '', labResult: '', answers: {}, notes: {} }; }

  function total(rec) {
    var yes = 0, no = 0, na = 0, miss = 0;
    DEFS.forEach(function (s) {
      s.items.forEach(function (t, i) {
        var a = (rec.answers || {})[s.k + ':' + i];
        if (a === 'y') yes++; else if (a === 'n') no++; else if (a === 'na') na++; else miss++;
      });
    });
    var denom = yes + no;
    return { yes: yes, no: no, na: na, miss: miss, pct: denom ? Math.round(yes * 1000 / denom) / 10 : null, denom: denom };
  }

  function injectCSS() {
    if ($('srCss')) return;
    var st = document.createElement('style');
    st.id = 'srCss';
    st.textContent = [
      '.sr-item{background:#fff;border:1px solid var(--line);border-radius:12px;padding:10px 11px;margin-bottom:7px}',
      '.sr-q{font-size:12.5px;line-height:1.7;color:var(--ink);margin-bottom:8px}',
      '.sr-yn{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}',
      '.sr-b{min-height:44px;border:1px solid var(--line);border-radius:10px;background:#fff;font-family:inherit;font-size:12.5px;font-weight:800;color:var(--muted)}',
      '.sr-b.on.y{background:#e6f4ee;border-color:#9ccdb8;color:#0b6b5f}',
      '.sr-b.on.n{background:#fdeceb;border-color:#e3a9a4;color:#a52a20}',
      '.sr-b.on.na{background:#eef1f3;border-color:#c3ccd2;color:#4b5b64}',
      '.sr-src{font-size:10.5px;color:var(--muted);margin-top:2px}',
      '.sr-sum{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:10px}',
      '.sr-sum div{background:#fff;border:1px solid var(--line);border-radius:12px;padding:9px 4px;text-align:center}',
      '.sr-sum b{display:block;font-size:16px;color:var(--teal-d)}',
      '.sr-f{display:block;margin-bottom:12px}',
      '.sr-f label{display:block;font-size:12px;font-weight:700;color:var(--teal-d);margin:0 2px 6px;text-align:start}',
      '.sr-f input{display:block;width:100%;box-sizing:border-box;min-height:46px;border:1px solid var(--line);border-radius:11px;padding:11px 12px;font-size:13.5px;font-family:inherit;background:#fff;color:var(--ink)}',
      '.sr-sec{padding:12px 12px 9px;border-bottom:1px solid #e6ebee;margin-bottom:9px}',
      '.sr-sec-t{font-size:13.5px;font-weight:800;color:var(--teal-d);line-height:1.6;overflow-wrap:anywhere}',
      '.sr-sec-s{font-size:10.5px;color:var(--muted);margin-top:4px}',
      '.sr-sum small{font-size:10.5px;color:var(--muted)}'
    ].join('');
    document.head.appendChild(st);
  }

  function listView() {
    var h = '<div class="card rn-block" style="padding:13px 14px"><div class="rn-bh">السيرولوجي — وحدة الغسيل الكلوي</div>' +
      '<div class="rn-hint">استمارة مستقلة لمراقبة الفحص المصلي. كل بند منقول بنصه من الدليل القومي المصري 2020 (الجزء الثاني) ومكتوب جنبه رقم الصفحة.</div></div>';
    h += '<div class="pk-hint" style="font-size:11.5px;line-height:1.8;color:#8a5a00;background:#fff7e6;border:1px solid #f0dcae;border-radius:11px;padding:10px 11px;margin-bottom:10px">' +
      'مين بيملأ الاستمارة (المعمل ولا وحدة الكلى) لسه محتاج قرار من أحمد. عشان كده الاستمارة بتسأل على اسم اللي بيملأها بدل ما تفترض.</div>';
    h += '<button class="btn btn-primary" type="button" data-sr="new" style="width:100%;margin-bottom:10px">استمارة جديدة</button>';
    if (!data.records.length) h += '<div class="hint">مفيش استمارات محفوظة لسه.</div>';
    data.records.slice().reverse().forEach(function (r) {
      var t = total(r);
      h += '<div class="rn-row"><div class="rn-r1"><b>' + esc(r.fac || 'بدون منشأة') + '</b><small>' + esc(dmy(r.date)) + (r.by ? ' · ' + esc(r.by) : '') + '</small></div>' +
        '<span class="rn-pct">' + (t.pct == null ? '—' : t.pct + '٪') + '</span>' +
        '<button class="rn-x" type="button" data-sr="open" data-id="' + esc(r.id) + '">فتح</button>' +
        '<button class="del-btn" type="button" data-sr-del="' + esc(r.id) + '">امسح</button></div>';
    });
    return h;
  }

  function formView() {
    var r = cur();
    if (!r) return '<div class="card rn-block">الاستمارة مش موجودة.</div>';
    var t = total(r);
    var h = '<button class="back" type="button" data-sr="back" style="padding:6px 0">→ رجوع</button>';
    h += '<div class="sr-sum"><div><b>' + t.yes + '</b><small>ملتزم</small></div><div><b>' + t.no + '</b><small>غير ملتزم</small></div>' +
      '<div><b>' + t.na + '</b><small>لا ينطبق</small></div><div><b>' + (t.pct == null ? '—' : t.pct + '٪') + '</b><small>النسبة</small></div></div>';
    h += '<div class="card rn-block" style="padding:12px 13px;margin-bottom:10px">' +
      '<div class="sr-f"><label for="sr-fac">المنشأة / المستشفى</label><input id="sr-fac" data-sr-f="fac" value="' + esc(r.fac) + '" placeholder="اسم المنشأة" autocomplete="off"></div>' +
      '<div class="sr-f"><label for="sr-unit">الوحدة</label><input id="sr-unit" data-sr-f="unit" value="' + esc(r.unit) + '" placeholder="وحدة الغسيل الكلوي" autocomplete="off"></div>' +
      '<div class="sr-f"><label for="sr-by">اللي بيملأ الاستمارة (الاسم والوظيفة)</label><input id="sr-by" data-sr-f="by" value="' + esc(r.by) + '" placeholder="مثال: مسؤول مكافحة العدوى" autocomplete="off"></div>' +
      '<div class="sr-f"><label for="sr-date">التاريخ (يوم/شهر/سنة)</label><input id="sr-date" data-sr-f="dateTxt" inputmode="numeric" value="' + esc(dmy(r.date)) + '" placeholder="13/12/2026" autocomplete="off"></div></div>';
    h += '<div class="card rn-block" style="padding:12px 13px;margin-bottom:10px"><div class="sr-sec-t" style="font-size:13px">العينة والنتيجة</div>' +
      '<div class="rn-hint" style="margin:6px 0 10px">السحب بيتم في الوحدة، والنتيجة بترجع من المعمل.</div>' +
      '<div class="sr-f"><label for="sr-draw">تاريخ سحب العينة (في الوحدة)</label><input id="sr-draw" data-sr-f="drawAtTxt" inputmode="numeric" value="' + esc(dmy(r.drawAt)) + '" placeholder="يوم/شهر/سنة" autocomplete="off"></div>' +
      '<div class="sr-f"><label for="sr-labdate">تاريخ استلام النتيجة من المعمل</label><input id="sr-labdate" data-sr-f="labAtTxt" inputmode="numeric" value="' + esc(dmy(r.labAt)) + '" placeholder="يوم/شهر/سنة" autocomplete="off"></div>' +
      '<div class="sr-f" style="margin-bottom:0"><label for="sr-labres">نتيجة المعمل</label><input id="sr-labres" data-sr-f="labResult" value="' + esc(r.labResult) + '" placeholder="مثال: HBsAg سالب" autocomplete="off"></div></div>';
    DEFS.forEach(function (s) {
      h += '<div class="card rn-block" style="padding:0 11px 10px"><div class="sr-sec"><div class="sr-sec-t">' + esc(s.t) + '</div>' +
        '<div class="sr-sec-s">المصدر: الدليل القومي لمكافحة العدوى 2020 — الجزء الثاني · ص' + s.page + '</div></div>';
      s.items.forEach(function (txt, i) {
        var a = (r.answers || {})[s.k + ':' + i];
        h += '<div class="sr-item"><div class="sr-q">' + (i + 1) + '. ' + esc(txt) + '<div class="sr-src">المصدر: الدليل القومي 2020 — الجزء الثاني، ص' + s.page + '</div></div>' +
          '<div class="sr-yn">' +
          '<button class="sr-b' + (a === 'y' ? ' on y' : '') + '" type="button" data-sr-a="y" data-k="' + s.k + ':' + i + '">ملتزم</button>' +
          '<button class="sr-b' + (a === 'n' ? ' on n' : '') + '" type="button" data-sr-a="n" data-k="' + s.k + ':' + i + '">غير ملتزم</button>' +
          '<button class="sr-b' + (a === 'na' ? ' on na' : '') + '" type="button" data-sr-a="na" data-k="' + s.k + ':' + i + '">لا ينطبق</button>' +
          '</div></div>';
      });
      h += '</div>';
    });
    h += '<div class="rn-two"><button class="btn btn-primary" type="button" data-sr="save">حفظ</button><button class="btn" type="button" data-sr="back">رجوع</button></div>';
    h += '<div class="rn-hint" style="margin-top:8px">النسبة = الملتزم ÷ (الملتزم + غير الملتزم)، و«لا ينطبق» بيتشال من المقام.</div>';
    return h;
  }

  /* ===== بيان ترصد حالات مرضى الكلى — نفس ورقة المعمل بالحرف =====
     الأعمدة بالترتيب: الرقم · الاسم · HIV · HBsAg · HCV · ملاحظات، وتحت توقيع قسم المعمل ومدير المستشفى. */
  var REG_COLS = [['hiv', 'HIV'], ['hbsag', 'HBsAg'], ['hcv', 'HCV']];
  var REG_VALS = ['-', '+', 'سلبي', 'إيجابي'];

  function hospBits() {
    var m = {};
    try { m = (window.IPCCloud && IPCCloud.member) ? (IPCCloud.member() || {}) : {}; } catch (e) { m = {}; }
    return { gov: m.facilityGov || '', hosp: m.facilityName || '', dir: m.facilityGov ? ('مديرية الشئون الصحية بـ ' + m.facilityGov) : '' };
  }
  function regRow() { return { id: uid(), name: '', hiv: '', hbsag: '', hcv: '', note: '' }; }

  function regView() {
    var bits = hospBits();
    var h = '<div class="card" style="padding:13px 14px;margin-bottom:10px">' +
      '<div style="text-align:center;line-height:1.7">' +
      (bits.gov ? '<div style="font-size:11px;color:var(--muted)">محافظة ' + esc(bits.gov) + '</div>' : '') +
      (bits.dir ? '<div style="font-size:11px;color:var(--muted)">' + esc(bits.dir) + '</div>' : '') +
      (bits.hosp ? '<div style="font-size:11px;color:var(--muted)">' + esc(bits.hosp) + '</div>' : '') +
      '<div style="font-size:13px;font-weight:800;margin-top:4px">بيان ترصد حالات مرضى الكلى' + (bits.hosp ? ' بـ' + esc(bits.hosp) : '') + '</div>' +
      '</div></div>';
    h += chipsBar('reg');
    h += '<div class="card" style="padding:10px">';
    h += '<div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:12px">' +
      '<thead><tr style="background:#eef3f6;font-size:10.5px">' +
      '<th style="border:1px solid #cfd8dc;padding:5px 3px;width:26px">الرقم</th>' +
      '<th style="border:1px solid #cfd8dc;padding:5px 4px;min-width:112px">الاسم</th>' +
      REG_COLS.map(function (c) { return '<th style="border:1px solid #cfd8dc;padding:5px 2px;width:62px">' + c[1] + '</th>'; }).join('') +
      '<th style="border:1px solid #cfd8dc;padding:5px 4px;width:78px">ملاحظات</th>' +
      '<th style="border:1px solid #cfd8dc;padding:5px 2px;width:28px"></th></tr></thead><tbody>';
    data.reg.forEach(function (r, i) {
      h += '<tr>' +
        '<td style="border:1px solid #e3ebef;text-align:center;font-size:11px">' + (i + 1) + '</td>' +
        '<td style="border:1px solid #e3ebef;min-width:112px"><input data-sr-cell="' + r.id + '|name" value="' + esc(r.name) + '" placeholder="اسم المريض" style="width:100%;min-width:104px;border:0;padding:7px 4px;font:inherit;background:transparent" autocomplete="off"></td>' +
        REG_COLS.map(function (c) {
          return '<td style="border:1px solid #e3ebef;text-align:center">' +
            '<select data-sr-cell="' + r.id + '|' + c[0] + '" style="width:100%;border:0;background:transparent;font:inherit;font-size:12px;padding:7px 0;text-align:center">' +
            '<option value=""></option>' + REG_VALS.map(function (v) { return '<option value="' + v + '"' + (r[c[0]] === v ? ' selected' : '') + '>' + v + '</option>'; }).join('') +
            '</select></td>';
        }).join('') +
        '<td style="border:1px solid #e3ebef"><input data-sr-cell="' + r.id + '|note" value="' + esc(r.note || '') + '" style="width:100%;border:0;padding:7px 4px;font:inherit;font-size:11.5px;background:transparent" autocomplete="off"></td>' +
        '<td style="border:1px solid #e3ebef;text-align:center"><button type="button" data-sr-rowdel="' + r.id + '" style="border:0;background:transparent;color:#b4453c;font-weight:800;padding:6px">×</button></td>' +
        '</tr>';
    });
    h += '</tbody></table></div>';
    if (!data.reg.length) h += '<div class="hint" style="margin-top:8px">مفيش صفوف لسه — دوس «ضيف مريض».</div>';
    h += '<button class="btn btn-primary" type="button" data-sr-rowadd="1" style="width:100%;margin-top:10px;min-height:48px">ضيف مريض</button>';
    h += '<button class="btn" type="button" data-sr-regprint="1" style="width:100%;margin-top:8px;min-height:48px">طباعة البيان — A4</button>';
    h += '<div class="hint" style="margin-top:6px">الخانات بتتكتب زي الورق: «-» أو «+» أو سلبي/إيجابي. الطباعة بتطلع نفس الورقة: نفس الأعمدة والترتيب وخانات التوقيع.</div>';
    h += '</div>';
    return h;
  }

  function regPrint() {
    var bits = hospBits();
    var rows = data.reg.slice();
    var min = 29;
    var html = '';
    rows.forEach(function (r, i) {
      html += '<tr><td>' + (i + 1) + '</td><td class="nm">' + esc(r.name) + '</td>' +
        REG_COLS.map(function (c) { return '<td>' + esc(r[c[0]] || '') + '</td>'; }).join('') +
        '<td class="nt">' + esc(r.note || '') + '</td></tr>';
    });
    for (var i = rows.length; i < min; i++) html += '<tr><td>' + (i + 1) + '</td><td></td><td></td><td></td><td></td><td></td></tr>';
    var css = '@page{size:A4 portrait;margin:12mm}' +
      'body{font-family:"Segoe UI",Tahoma,Arial,sans-serif;direction:rtl;margin:0;color:#111}' +
      '.head{text-align:center;line-height:1.9;font-size:11px}' +
      '.ttl{font-size:14px;font-weight:800;margin:6px 0 10px;text-align:center}' +
      'table{width:100%;border-collapse:collapse;font-size:10.5px}' +
      'th,td{border:1px solid #333;padding:4px 3px;text-align:center;height:20px}' +
      'th{background:#eee;font-size:10px}' +
      'td.nm{text-align:right;padding-right:6px}td.nt{text-align:right;font-size:9.5px}' +
      '.sign{display:flex;justify-content:space-between;margin-top:26px;font-size:11px;font-weight:700}' +
      '.sign div{width:42%;text-align:center}.sign .lbl{margin-bottom:34px}' +
      '.stamp{font-size:9px;color:#555;font-weight:400}';
    var doc = '<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>بيان ترصد حالات مرضى الكلى</title>' +
      '<style>' + css + '</style></head><body>' +
      '<div class="head">' +
      (bits.gov ? 'محافظة ' + esc(bits.gov) + '<br>' : '') +
      (bits.dir ? esc(bits.dir) + '<br>' : '') +
      (bits.hosp ? esc(bits.hosp) : '') +
      '</div>' +
      '<div class="ttl">بيان ترصد حالات مرضى الكلى' + (bits.hosp ? ' بـ' + esc(bits.hosp) : '') + '</div>' +
      '<table><thead><tr><th style="width:28px">الرقم</th><th>الاسم</th><th style="width:52px">HIV</th><th style="width:60px">HBsAg</th><th style="width:52px">HCV</th><th style="width:90px">ملاحظات</th></tr></thead><tbody>' +
      html + '</tbody></table>' +
      '<div class="sign"><div><div class="lbl">مدير المستشفى</div><div class="stamp">(ختم)</div></div>' +
      '<div><div class="lbl">قسم المعمل</div><div class="stamp">(ختم)</div></div></div>' +
      '</body></html>';
    var w = window.open('', '_blank');
    if (!w) { alert('المتصفح منع فتح نافذة الطباعة — اسمح بالنوافذ المنبثقة وجرب تاني'); return; }
    w.document.open(); w.document.write(doc); w.document.close();
    setTimeout(function () { try { w.focus(); w.print(); } catch (e) {} }, 700);
  }
  window.__srRegPrintHTML = function () { return { rows: data.reg.length }; };

  /* ===== معدل التحول السيرولوجي لفيروس بي — استمارة ربع سنوية ===== */
  var MONTHS = ['يناير', 'فبراير', 'مارس', 'إبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  var RFIELDS = [
    ['hosp', 'اسم المستشفى', 'text'],
    ['date', 'تاريخ التحليل', 'date'],
    ['due', 'الميعاد المحدد للإرسال', 'date'],
    ['place', 'مكان إجراء الفحص', 'text'],
    ['total', 'إجمالي اعداد المرضى بالوحدة', 'num'],
    ['samples', 'إجمالي اعداد العينات المسحوبة', 'num'],
    /* الحروف زي مفتاح الورقة الرسمية:
       (ص) = السالبة لفيروس بي قبل التحليل · (س) = السالبة لـ بي اللي تحولت إيجابي عن آخر تحليل
       (ب) = السالبة لفيروس سي قبل التحليل · (أ) = السالبة لـ سي اللي تحولت إيجابي عن آخر تحليل */
    ['negBefore', 'عدد الحالات السالبة لفيروس بي قبل إجراء التحليل (ص)', 'num'],
    ['posBefore', 'عدد الحالات الإيجابية لفيروس بي قبل إجراء التحليل', 'num'],
    ['negNow', 'عدد الحالات السالبة لفيروس بي طبقا للتحليل الحالي', 'num'],
    ['posNow', 'عدد الحالات الإيجابية لفيروس بي طبقا للتحليل الحالي', 'num'],
    ['toPos', 'عدد الحالات السالبة لفيروس بي التي تحولت إيجابي عن آخر تحليل (س)', 'num'],
    ['negBeforeC', 'عدد الحالات السالبة لفيروس سي قبل إجراء التحليل (ب)', 'num'],
    ['posBeforeC', 'عدد الحالات الإيجابية لفيروس سي قبل إجراء التحليل', 'num'],
    ['negNowC', 'عدد الحالات السالبة لفيروس سي طبقا للتحليل الحالي', 'num'],
    ['posNowC', 'عدد الحالات الإيجابية لفيروس سي طبقا للتحليل الحالي', 'num'],
    ['toPosC', 'عدد الحالات السالبة لفيروس سي التي تحولت إيجابي عن آخر تحليل (أ)', 'num']
  ];
  function n(v) { if (v === '' || v == null) return null; var x = Number(String(v).replace(/[٠-٩]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); })); return isFinite(x) ? x : null; }
  function pct(a, b) {
    var x = n(a), y = n(b);
    if (x == null || y == null || y === 0) return null;
    return Math.round((x / y) * 1000) / 10;
  }
  function rateBlank() {
    return { id: uid(), at: new Date().toISOString(), m1: 'يناير', m2: 'إبريل', m3: 'يوليو', year: String(new Date().getFullYear()),
      hosp: '', date: today(), due: '', place: '', total: '', samples: '', negBefore: '', posBefore: '', negNow: '', posNow: '', toPos: '', toNeg: '',
      negBeforeC: '', posBeforeC: '', negNowC: '', posNowC: '', toPosC: '' };
  }
  function rateCur() { for (var i = 0; i < data.rate.length; i++) if (data.rate[i].id === state.rid) return data.rate[i]; return null; }
  function rateLabel(r) { return 'بيان ' + (r.m1 || '') + ' · ' + (r.m2 || '') + ' · ' + (r.m3 || '') + ' ' + (r.year || ''); }

  function chipsBar(active) {
    function c(k, t) { return '<button class="chip-btn' + (active === k ? ' on' : '') + '" type="button" data-sr-view="' + k + '">' + t + '</button>'; }
    return '<div class="chips" style="margin-bottom:8px">' + c('reg', 'بيان المرضى') + c('rate', 'معدل التحول السيرولوجي') + c('forms', 'استمارات الفحص') + '</div>';
  }

  function rateList() {
    var h = '<div class="card" style="padding:13px 14px;margin-bottom:10px;text-align:center;line-height:1.7">' +
      '<div style="font-size:13px;font-weight:800">معدل التحول السيرولوجي لفيروس بي</div>' +
      '<div style="font-size:11px;color:var(--muted)">استمارة ربع سنوية — يناير · إبريل · يوليو · أكتوبر</div></div>';
    h += '<div class="card" style="padding:10px">';
    if (!data.rate.length) h += '<div class="hint">مفيش بيانات لسه — دوس «تقرير جديد».</div>';
    data.rate.slice().reverse().forEach(function (r) {
      var ra = pct(r.toPosC, r.negBeforeC), rc = pct(r.toPos, r.negBefore), rv = pct(r.samples, r.total);
      h += '<button type="button" data-sr-rateopen="' + r.id + '" style="width:100%;text-align:right;background:#f6f9fa;border:1px solid #e3ebef;border-radius:12px;padding:10px 12px;margin-bottom:8px;font:inherit">' +
        '<b style="font-size:12.5px">' + esc(rateLabel(r)) + '</b>' +
        '<div style="font-size:11px;color:var(--muted);margin-top:3px">تحول بي (س/ص): ' + (rc == null ? 'مش محسوب' : rc + '٪') +
        ' · تحليل سي (أ/ب): ' + (ra == null ? 'مش محسوب' : ra + '٪') +
        ' · نسبة السحب: ' + (rv == null ? 'مش محسوب' : rv + '٪') + '</div></button>';
    });
    h += '<button class="btn btn-primary" type="button" data-sr-ratenew="1" style="width:100%;margin-top:6px;min-height:48px">تقرير جديد</button></div>';
    return h;
  }

  function rateForm() {
    var r = rateCur();
    if (!r) { state.rid = null; return rateList(); }
    var ra = pct(r.toPosC, r.negBeforeC), rc = pct(r.toPos, r.negBefore), rv = pct(r.samples, r.total);
    var h = '<div class="card" style="padding:10px">';
    h += '<button class="btn" type="button" data-sr-rateback="1" style="min-height:44px;margin-bottom:10px">→ رجوع للقائمة</button>';
    h += '<div style="font-size:12px;font-weight:800;margin-bottom:6px">شهور التقرير والسنة</div>';
    h += '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px">';
    [['m1', 'الشهر الأول'], ['m2', 'الشهر الثاني'], ['m3', 'الشهر الثالث']].forEach(function (f) {
      h += '<label style="flex:1 1 30%;font-size:10.5px;color:var(--muted)">' + f[1] +
        '<select data-sr-rf="' + f[0] + '" style="width:100%;padding:9px 6px;border:1px solid #cfd8dc;border-radius:9px;font:inherit;font-size:12px;background:#fff">' +
        MONTHS.map(function (m) { return '<option value="' + m + '"' + (r[f[0]] === m ? ' selected' : '') + '>' + m + '</option>'; }).join('') + '</select></label>';
    });
    h += '<label style="flex:1 1 30%;font-size:10.5px;color:var(--muted)">السنة<select data-sr-rf="year" style="width:100%;padding:9px 6px;border:1px solid #cfd8dc;border-radius:9px;font:inherit;font-size:12px;background:#fff">' +
      [2025, 2026, 2027, 2028].map(function (y) { return '<option value="' + y + '"' + (String(r.year) === String(y) ? ' selected' : '') + '>' + y + '</option>'; }).join('') + '</select></label>';
    h += '</div>';
    RFIELDS.forEach(function (f) {
      var t = f[2] === 'num' ? 'number' : (f[2] === 'date' ? 'date' : 'text');
      var val = f[2] === 'date' ? (r[f[0]] || '') : (r[f[0]] == null ? '' : r[f[0]]);
      h += '<label style="display:block;margin-bottom:9px"><span style="font-size:11px;color:#4a5b64">' + esc(f[1]) + '</span>' +
        '<input type="' + t + '"' + (f[2] === 'num' ? ' inputmode="numeric" min="0"' : '') + ' data-sr-rf="' + f[0] + '" value="' + esc(val) + '" ' +
        'style="width:100%;margin-top:3px;padding:11px 10px;border:1px solid #cfd8dc;border-radius:10px;font:inherit;font-size:14px;background:#fff;text-align:right"></label>';
    });
    h += '<div style="background:#eef5f7;border-radius:12px;padding:10px 12px;margin-top:4px">' +
      '<div style="font-size:11.5px;font-weight:800;margin-bottom:6px">المعدلات (بتتحسب لوحدها)</div>' +
      '<div style="font-size:11.5px;line-height:1.9">معدل التحول السيرولوجي لفيروس بي (س/ص) = (س) ' + (n(r.toPos) == null ? '—' : n(r.toPos)) + ' ÷ (ص) ' + (n(r.negBefore) == null ? '—' : n(r.negBefore)) + ' = <b>' + (rc == null ? 'مش محسوب' : rc + '٪') + '</b></div>' +
      '<div style="font-size:11.5px;line-height:1.9">معدل التحليل السيرولوجي لفيروس سي (أ/ب) = (أ) ' + (n(r.toPosC) == null ? '—' : n(r.toPosC)) + ' ÷ (ب) ' + (n(r.negBeforeC) == null ? '—' : n(r.negBeforeC)) + ' = <b>' + (ra == null ? 'مش محسوب' : ra + '٪') + '</b></div>' +
      '<div style="font-size:11.5px;line-height:1.9">نسبة السحب = العينات المسحوبة ' + (n(r.samples) == null ? '—' : n(r.samples)) + ' ÷ إجمالي المرضى ' + (n(r.total) == null ? '—' : n(r.total)) + ' = <b>' + (rv == null ? 'مش محسوب' : rv + '٪') + '</b></div>' +
      '<div style="font-size:10px;color:#6b7b84;margin-top:6px">لو المقام صفر أو فاضي بيطلع «مش محسوب» — مفيش صفر بالغلط.</div></div>';
    h += '<button class="btn btn-primary" type="button" data-sr-rateprint="1" style="width:100%;margin-top:10px;min-height:48px">طباعة الاستمارة — A4 عرضي</button>';
    h += '</div>';
    return h;
  }

  function ratePrint() {
    var r = rateCur(); if (!r) return;
    var bits = hospBits();
    var hosp = r.hosp || bits.hosp || '';
    var ra = pct(r.toPosC, r.negBeforeC), rc = pct(r.toPos, r.negBefore), rv = pct(r.samples, r.total);
    /* نفس ترتيب الورقة: معدل التحول (س/ص) · حالات بي · معدل التحليل (أ/ب) · حالات سي · الإجماليات · بيانات الفحص */
    var cols = [
      ['معدل التحول السرولوجي لفيروس بي (س/ص)', rc == null ? '' : rc + '٪'],
      ['عدد الحالات السالبة لفيروس بي التي تحولت إيجابي عن أخر تحليل (س)', r.toPos],
      ['عدد الحالات الإيجابية لفيروس بي طبقا للتحليل الحالى', r.posNow],
      ['عدد الحالات السالبة لفيروس بي طبقا للتحليل الحالى', r.negNow],
      ['عدد الحالات الإيجابية لفيروس بي قبل إجراء التحليل', r.posBefore],
      ['عدد الحالات السالبة لفيروس بي قبل إجراء التحليل (ص)', r.negBefore],
      ['معدل التحليل السرولوجي لفيروس سي (أ/ب)', ra == null ? '' : ra + '٪'],
      ['عدد الحالات السالبة لفيروس سي التي تحولت إيجابي عن أخر تحليل (أ)', r.toPosC],
      ['عدد الحالات الإيجابية لفيروس سي طبقا للتحليل الحالى', r.posNowC],
      ['عدد الحالات السالبة لفيروس سي طبقا للتحليل الحالى', r.negNowC],
      ['عدد الحالات الإيجابية لفيروس سي قبل إجراء التحليل', r.posBeforeC],
      ['عدد الحالات السالبة لفيروس سي قبل إجراء التحليل (ب)', r.negBeforeC],
      ['إجمالي عدد العينات المسحوبة', r.samples],
      ['إجمالي عدد المرضى بالوحدة', r.total],
      ['نسبة السحب (العينات ÷ المرضى)', rv == null ? '' : rv + '٪'],
      ['مكان إجراء الفحص', r.place],
      ['الميعاد المحدد للارسال', r.due ? dmy(r.due) : ''],
      ['تاريخ التحليل', r.date ? dmy(r.date) : ''],
      ['اسم المستشفى', hosp]
    ];
    var css = '@page{size:A4 landscape;margin:10mm}' +
      'body{font-family:"Segoe UI",Tahoma,Arial,sans-serif;direction:rtl;margin:0;color:#000}' +
      '.head{text-align:center;font-size:11px;line-height:1.7}' +
      '.ttl{font-size:11.5px;font-weight:800;margin:8px 0 8px;text-align:center}' +
      'table{width:100%;border-collapse:collapse;table-layout:fixed}' +
      'th,td{border:1px solid #000;padding:4px 3px;text-align:center;vertical-align:middle;font-size:9px}' +
      'th{background:#f1f1f1;font-size:8.5px;line-height:1.35;height:170px;vertical-align:middle;padding:6px 3px}' +
      'td{height:44px;font-size:11.5px}' +
      '.note{font-size:8.5px;margin-top:8px;text-align:right;line-height:1.6}' +
      '.sign{display:flex;justify-content:space-between;margin-top:22px;font-size:9.5px;font-weight:700}' +
      '.sign div{text-align:center;flex:1}.sign .lbl{margin-bottom:26px}' +
      '.stamp{font-size:8px;color:#555;font-weight:400}';
    var doc = '<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>معدل التحول السيرولوجي</title><style>' + css + '</style></head><body>' +
      '<div class="head">محافظة ' + esc(bits.gov || 'مطروح') + '<br>' + esc(bits.dir || 'مديرية الشئون الصحية') + '<br>' + esc(bits.hosp || hosp) + '</div>' +
      '<div class="ttl">نتائج التحليل الفيروسي لمرضى الغسيل الكلوي' + (hosp ? ' بـ' + esc(hosp) : '') + ' عن شهر ' + esc(r.m1 || '') + ' و ' + esc(r.m2 || '') + ' و ' + esc(r.m3 || '') + ' عام ' + esc(r.year || '') + 'م</div>' +
      '<table><thead><tr>' + cols.map(function (c) { return '<th>' + esc(c[0]) + '</th>'; }).join('') + '</tr></thead>' +
      '<tbody><tr>' + cols.map(function (c) { return '<td>' + esc(c[1] == null ? '' : String(c[1])) + '</td>'; }).join('') + '</tr></tbody></table>' +
      '<div class="note">يتم إجراء التحليل السيرولوجي لجميع المرضى بوحدة الغسيل الكلوي كل ثلاثة أشهر (يناير – إبريل – يوليو – أكتوبر) ويتم الإرسال إلى المديرية إدارة مكافحة العدوى بحد أقصى يوم 1 من الشهر التالي لموعد التحليل.</div>' +
      '<div class="sign">' +
      '<div><div class="lbl">يعتمد<br>مدير المستشفى</div><div class="stamp">(ختم)</div></div>' +
      '<div><div class="lbl">رئيس فريق مكافحة العدوى</div><div class="stamp">(ختم)</div></div>' +
      '<div><div class="lbl">مسئول ترصد مكافحة العدوى</div><div class="stamp">(ختم)</div></div>' +
      '<div><div class="lbl">رئيس قسم الغسيل الكلوي</div><div class="stamp">(ختم)</div></div>' +
      '<div><div class="lbl">مشرفة قسم الغسيل الكلوي</div><div class="stamp">(ختم)</div></div>' +
      '<div><div class="lbl">محرر البيان</div><div class="stamp">(ختم)</div></div></div>' +
      '</body></html>';
    var w = window.open('', '_blank');
    if (!w) { alert('المتصفح منع فتح نافذة الطباعة — اسمح بالنوافذ المنبثقة وجرب تاني'); return; }
    w.document.open(); w.document.write(doc); w.document.close();
    setTimeout(function () { try { w.focus(); w.print(); } catch (e) {} }, 700);
  }

  function render() {
    var root = $('srRoot');
    if (!root) return;
    if (state.id) { root.innerHTML = formView(); return; }
    if (state.rid) { root.innerHTML = chipsBar('rate') + rateForm(); return; }
    if (state.view === 'rate') { root.innerHTML = chipsBar('rate') + rateList(); return; }
    if (state.view === 'forms') { root.innerHTML = chipsBar('forms') + listView(); return; }
    root.innerHTML = regView();
  }

  function bind() {
    var root = $('srRoot');
    if (!root || root._sr) return;
    root._sr = true;
    root.addEventListener('click', function (e) {
      var t = e.target.closest('[data-sr],[data-sr-a],[data-sr-del],[data-sr-view],[data-sr-rowadd],[data-sr-rowdel],[data-sr-regprint],[data-sr-ratenew],[data-sr-rateopen],[data-sr-rateback],[data-sr-rateprint]');
      if (!t) return;
      if (t.hasAttribute('data-sr-view')) { state.view = t.getAttribute('data-sr-view'); state.id = null; state.rid = null; render(); window.scrollTo(0, 0); return; }
      if (t.hasAttribute('data-sr-ratenew')) { var nr2 = rateBlank(); data.rate.push(nr2); save(); state.view = 'rate'; state.rid = nr2.id; render(); window.scrollTo(0, 0); return; }
      if (t.hasAttribute('data-sr-rateopen')) { state.view = 'rate'; state.rid = t.getAttribute('data-sr-rateopen'); render(); window.scrollTo(0, 0); return; }
      if (t.hasAttribute('data-sr-rateback')) { state.rid = null; render(); window.scrollTo(0, 0); return; }
      if (t.hasAttribute('data-sr-rateprint')) { ratePrint(); return; }
      if (t.hasAttribute('data-sr-rowadd')) { data.reg.push(regRow()); save(); render(); return; }
      if (t.hasAttribute('data-sr-rowdel')) {
        var rid = t.getAttribute('data-sr-rowdel');
        data.reg = data.reg.filter(function (x) { return x.id !== rid; });
        save(); render(); return;
      }
      if (t.hasAttribute('data-sr-regprint')) { regPrint(); return; }
      if (t.hasAttribute('data-sr-del')) {
        var dId = t.getAttribute('data-sr-del');
        var rec = null;
        data.records.forEach(function (x) { if (x.id === dId) rec = x; });
        if (!rec) return;
        if (window.IPCDel) {
          IPCDel.ask({
            id: rec.id, label: 'استمارة سيرولوجي — ' + (rec.fac || 'بدون منشأة'), date: rec.date, by: rec.by || '', cloud: false,
            del: function () { data.records = data.records.filter(function (x) { return x.id !== dId; }); save(); },
            after: function () { render(); }
          });
        }
        return;
      }
      if (t.hasAttribute('data-sr-a')) {
        var r = cur(); if (!r) return;
        var k = t.getAttribute('data-k'), a = t.getAttribute('data-sr-a');
        r.answers = r.answers || {};
        r.answers[k] = r.answers[k] === a ? '' : a;
        save();
        var grp = t.parentNode, bs = grp.querySelectorAll('[data-sr-a]');
        for (var i = 0; i < bs.length; i++) {
          var bb = bs[i], v = bb.getAttribute('data-sr-a');
          bb.className = 'sr-b' + (r.answers[k] === v ? ' on ' + v : '');
        }
        var tt = total(r), cells = document.querySelectorAll('#srRoot .sr-sum b');
        if (cells.length === 4) {
          cells[0].textContent = tt.yes; cells[1].textContent = tt.no;
          cells[2].textContent = tt.na; cells[3].textContent = (tt.pct == null ? '—' : tt.pct + '٪');
        }
        return;
      }
      var act = t.getAttribute('data-sr');
      if (act === 'new') { var nr = blank(); data.records.push(nr); save(); state.id = nr.id; render(); window.scrollTo(0, 0); return; }
      if (act === 'open') { state.id = t.getAttribute('data-id'); render(); window.scrollTo(0, 0); return; }
      if (act === 'back') { state.id = null; render(); window.scrollTo(0, 0); return; }
      if (act === 'save') { save(); state.id = null; render(); window.scrollTo(0, 0); }
    });
    root.addEventListener('input', function (e) {
      var el = e.target; if (!el || !el.getAttribute) return;
      var rf = el.getAttribute('data-sr-rf');
      if (rf) {
        var rr = rateCur(); if (!rr) return;
        rr[rf] = el.value; save();
        var box = el.closest('.card');
        var ra2 = pct(rr.toPosC, rr.negBeforeC), rc2 = pct(rr.toPos, rr.negBefore), rv2 = pct(rr.samples, rr.total);
        var bs = box ? box.querySelectorAll('div[style*="eef5f7"] div') : [];
        if (bs.length >= 4) {
          bs[1].innerHTML = 'معدل التحول السيرولوجي لفيروس بي (س/ص) = (س) ' + (n(rr.toPos) == null ? '—' : n(rr.toPos)) + ' ÷ (ص) ' + (n(rr.negBefore) == null ? '—' : n(rr.negBefore)) + ' = <b>' + (rc2 == null ? 'مش محسوب' : rc2 + '٪') + '</b>';
          bs[2].innerHTML = 'معدل التحليل السيرولوجي لفيروس سي (أ/ب) = (أ) ' + (n(rr.toPosC) == null ? '—' : n(rr.toPosC)) + ' ÷ (ب) ' + (n(rr.negBeforeC) == null ? '—' : n(rr.negBeforeC)) + ' = <b>' + (ra2 == null ? 'مش محسوب' : ra2 + '٪') + '</b>';
          bs[3].innerHTML = 'نسبة السحب = العينات المسحوبة ' + (n(rr.samples) == null ? '—' : n(rr.samples)) + ' ÷ إجمالي المرضى ' + (n(rr.total) == null ? '—' : n(rr.total)) + ' = <b>' + (rv2 == null ? 'مش محسوب' : rv2 + '٪') + '</b>';
        }
        return;
      }
      var cell = el.getAttribute('data-sr-cell');
      if (cell) {
        var parts = cell.split('|'), row = null;
        data.reg.forEach(function (x) { if (x.id === parts[0]) row = x; });
        if (row) { row[parts[1]] = el.value; save(); }
        return;
      }
      var f = el.getAttribute('data-sr-f'); if (!f) return;
      var r = cur(); if (!r) return;
      if (f === 'dateTxt') { r.date = toISO(el.value) || r.date; save(); return; }
      if (f === 'drawAtTxt') { r.drawAt = toISO(el.value) || r.drawAt; save(); return; }
      if (f === 'labAtTxt') { r.labAt = toISO(el.value) || r.labAt; save(); return; }
      r[f] = el.value; save();
    });
  }

  return { open: function () { injectCSS(); load(); bind(); state.id = null; if (!state.view) state.view = 'reg'; render(); } };
})();
