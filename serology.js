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
  var state = { id: null };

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
    h += '<div class="chips" style="margin-bottom:8px">' +
      '<button class="chip-btn on" type="button" data-sr-view="reg">البيان</button>' +
      '<button class="chip-btn" type="button" data-sr-view="forms">استمارات الفحص</button></div>';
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

  function render() {
    var root = $('srRoot');
    if (!root) return;
    if (state.id) { root.innerHTML = formView(); return; }
    if (state.view === 'forms') { root.innerHTML = '<div class="chips" style="margin-bottom:8px"><button class="chip-btn" type="button" data-sr-view="reg">البيان</button><button class="chip-btn on" type="button" data-sr-view="forms">استمارات الفحص</button></div>' + listView(); return; }
    root.innerHTML = regView();
  }

  function bind() {
    var root = $('srRoot');
    if (!root || root._sr) return;
    root._sr = true;
    root.addEventListener('click', function (e) {
      var t = e.target.closest('[data-sr],[data-sr-a],[data-sr-del],[data-sr-view],[data-sr-rowadd],[data-sr-rowdel],[data-sr-regprint]');
      if (!t) return;
      if (t.hasAttribute('data-sr-view')) { state.view = t.getAttribute('data-sr-view'); state.id = null; render(); window.scrollTo(0, 0); return; }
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
