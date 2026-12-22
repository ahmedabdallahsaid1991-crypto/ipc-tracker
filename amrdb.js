/* IPC tracker — «الأمراض والمضادات» (قاعدة البيانات المترابطة).
   الملفات اللي بتتحمّل على الجهاز: diseases.json · drugs.json · empiric.json · sources.json
   وكل قيمة جواها شكلها {v, src:[{s,name,publisher,year,loc,url,intl}]} — المصدر جوه كل حقل.
   البيانات طبية: مش بتتحط في الريبو العام ومش بتترفع على أي موقع. */
window.IPCAmrDb = (function () {
  'use strict';

  var data = null;
  var st = { q: '', tab: 'all', view: 'home', id: null, open: {} };

  function $(id) { return document.getElementById(id); }
  function arN(n) { return String(n == null ? '' : n).replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[+d]; }); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function toast(m) { try { if (window.toast) window.toast(m); } catch (e) {} }

  /* ---------- تخزين على الجهاز ---------- */
  function blank() { return { status: '', generated: '', sources: {}, diseases: [], pathogens: [], drugs: [], empiric: [], share: null, ab: null }; }
  function load() {
    var d = null;
    try { d = IPCStore.getBlob ? IPCStore.getBlob('amrdb') : null; } catch (e) { d = null; }
    if (!d || typeof d !== 'object') d = blank();
    ['diseases', 'pathogens', 'drugs', 'empiric'].forEach(function (k) { if (!Array.isArray(d[k])) d[k] = []; });
    var changed = false;
    if (!d.sources || typeof d.sources !== 'object') d.sources = {};
    else {
      Object.keys(d.sources).forEach(function (k) {
        var before = JSON.stringify(d.sources[k]);
        fixSrc(d.sources[k]);
        if (JSON.stringify(d.sources[k]) !== before) changed = true;
      });
    }
    if (typeof d.status === 'string') { var st2 = fixIC(d.status); if (st2 !== d.status) { d.status = st2; changed = true; } }
    data = d;
    if (changed) save();
    return d;
  }
  function save() { try { if (IPCStore.setBlob) IPCStore.setBlob('amrdb', data); } catch (e) {} }

  /* ---------- استيراد أي ملف من الأربعة (وبيدمج) ---------- */
  function merge(j) {
    if (!j || typeof j !== 'object') return 0;
    load();
    var n = 0;
    if (Array.isArray(j.diseases) && j.diseases.length) { data.diseases = j.diseases; n += j.diseases.length; }
    if (Array.isArray(j.pathogens) && j.pathogens.length) { data.pathogens = j.pathogens; n += j.pathogens.length; }
    if (Array.isArray(j.drugs) && j.drugs.length) { data.drugs = j.drugs; n += j.drugs.length; }
    if (Array.isArray(j.empiric) && j.empiric.length) { data.empiric = j.empiric; n += j.empiric.length; }
    if (j.sources && typeof j.sources === 'object' && !Array.isArray(j.sources)) {
      Object.keys(j.sources).forEach(function (k) { data.sources[k] = fixSrc(j.sources[k]); });
      n += 1;
    }
    if (j.aware_access_share) { data.share = j.aware_access_share; n += 1; }
    if (Array.isArray(j.surgical_prophylaxis)) { data.surgical = j.surgical_prophylaxis; n += 1; }
    if (j.local_antibiogram) { data.ab = j.local_antibiogram; n += 1; }
    /* الحزمة الواحدة بتحتوي كمان دليل العلاج — بيدخل تاب «دليل العلاج» على طول */
    if (j.guide && window.IPCTherapy && window.IPCTherapy.setGuide) {
      try { var g2 = window.IPCTherapy.setGuide(j.guide); if (g2) n += g2; } catch (e) {}
    }
    if (j.status) data.status = fixIC(j.status);
    if (j.generated) data.generated = j.generated;
    if (n) save();
    return n;
  }
  function setDb(j) { return merge(j); }
  function counts() {
    return { d: data.diseases.length, dr: data.drugs.length, e: data.empiric.length, p: data.pathogens.length, s: Object.keys(data.sources).length };
  }

  /* ---------- فهارس ---------- */
  function byId(arr, id) { for (var i = 0; i < arr.length; i++) if (arr[i].id === id) return arr[i]; return null; }
  function disease(id) { return byId(data.diseases, id); }
  function drug(id) { return byId(data.drugs, id); }
  function pathogen(id) { return byId(data.pathogens, id); }
  function pName(id) { var p = pathogen(id); return p ? p.name_ar : id; }
  function dName(id) { var d = disease(id); return d ? d.name_ar : id; }
  function drName(id) { var d = drug(id); return d ? d.name_ar : id; }
  function empiricOf(id) { return data.empiric.filter(function (e) { return e.disease === id; }); }
  function tierOf(d) {
    var t = d && d.hospital_tier;
    if (t && t.v) return t.v;
    var o = d && d.tier;
    if (o && o.v) return o.v;
    return 'غير محدد';
  }
  var TIERCLS = { 'الإتاحة': 't-a', 'الحرص': 't-b', 'التقييد': 't-c' };
  function tierChip(d) {
    var v = tierOf(d);
    var cls = TIERCLS[v] || 't-d';
    return '<span class="ad-tier ' + cls + '">التصريح: ' + esc(v) + '</span>';
  }

  /* ---------- شيب المصدر ---------- */
  function srcChips(arr) {
    if (!arr || !arr.length) return '';
    var out = [];
    arr.forEach(function (s0) {
      if (!s0) return;
      var lab = (s0.s || '') + (s0.loc ? ' · ' + String(s0.loc).slice(0, 26) : '');
      var ttl = [s0.name, s0.publisher, s0.year].filter(Boolean).join(' — ');
      out.push('<span class="ad-src' + (s0.intl ? ' intl' : '') + '" data-ad-src="' + esc(encodeURIComponent(JSON.stringify(s0))) + '" title="' + esc(ttl) + '">' + esc(lab) + '</span>');
    });
    return out.length ? '<div class="ad-srcs">' + out.join(' ') + '</div>' : '';
  }
  function srcRow(arr) { return arr && arr.length ? '<div class="ad-srcs">' + arr.map(function (s0) {
    var lab = (s0.s || '') + (s0.loc ? ' · ' + String(s0.loc).slice(0, 26) : '');
    return '<span class="ad-src' + (s0.intl ? ' intl' : '') + '" data-ad-src="' + esc(encodeURIComponent(JSON.stringify(s0))) + '">' + esc(lab) + '</span>';
  }).join(' ') + '</div>' : ''; }
  /* قيمة + شيب مصدرها */
  function field(f, label, cls) {
    if (!f) return '';
    /* بعض الحقول بتيجي مصفوفة قيم، كل قيمة بمصدرها (زي settings) */
    if (Array.isArray(f)) {
      var vals = [], srcs = [];
      f.forEach(function (it) {
        if (it && typeof it === 'object' && 'v' in it) {
          if (it.v != null && it.v !== '') vals.push(String(it.v));
          (it.src || []).forEach(function (s0) { srcs.push(s0); });
        } else if (it != null && it !== '') vals.push(String(it));
      });
      if (!vals.length) return '';
      return '<div class="ad-f' + (cls ? ' ' + cls : '') + '">' + (label ? '<u>' + esc(label) + '</u>' : '') +
        '<div class="ad-v">' + esc(vals.join('، ')) + '</div>' + srcRow(srcs) + '</div>';
    }
    var v = (f && typeof f === 'object' && 'v' in f) ? f.v : f;
    if (v == null || v === '') return '';
    var txt = Array.isArray(v) ? v.join('، ') : String(v);
    return '<div class="ad-f' + (cls ? ' ' + cls : '') + '">' + (label ? '<u>' + esc(label) + '</u>' : '') +
      '<div class="ad-v">' + esc(txt) + '</div>' + srcRow(f.src) + '</div>';
  }

  /* ---------- الحساسية المحلية ---------- */
  function abOrgans() { return (data.ab && Array.isArray(data.ab.organisms)) ? data.ab.organisms : []; }
  function abFor(localKey) {
    if (!localKey) return null;
    var list = abOrgans();
    for (var i = 0; i < list.length; i++) if (list[i].name === localKey) return list[i];
    return null;
  }
  function abDrugRow(d0) {
    var flag = String(d0.flag || '');
    if (flag === 'intrinsic') return '<div class="ad-abd intr"><b>' + esc(d0.drug) + '</b><span class="ad-flag">مقاومة داخلية</span></div>';
    var cells = '<span class="ad-cell s">' + arN(d0.s) + '٪</span><span class="ad-cell i">' + arN(d0.i) + '٪</span><span class="ad-cell r">' + arN(d0.r) + '٪</span><span class="ad-cell n">n=' + arN(d0.n) + '</span>';
    return '<div class="ad-abd' + (flag === 'low_n' ? ' lown' : '') + '"><b>' + esc(d0.drug) + '</b>' +
      (flag === 'low_n' ? '<span class="ad-flag">n أقل من ٥</span>' : '') + cells + '</div>';
  }
  function abBlock(o) {
    if (!o) return '';
    if (!o.isolates || !o.drugs || !o.drugs.length) return '<div class="ad-abempty">مفيش بيانات محلية لـ ' + esc(o.name) + '</div>';
    return '<div class="ad-abh"><span>حساس · I · مقاوم · العدد</span><b>' + arN(o.isolates) + ' عزلة</b></div>' +
      (o.drugs || []).map(abDrugRow).join('');
  }

  /* ---------- بحث ---------- */
  function norm(s) { return String(s || '').toLowerCase(); }
  function results() {
    var q = norm(st.q).trim();
    var out = { d: [], dr: [], p: [] };
    if (!q) {
      if (st.tab === 'all' || st.tab === 'd') out.d = data.diseases;
      if (st.tab === 'all' || st.tab === 'dr') out.dr = data.drugs;
      if (st.tab === 'all' || st.tab === 'p') out.p = data.pathogens;
      return out;
    }
    out.d = data.diseases.filter(function (x) {
      return norm(x.name_ar).indexOf(q) >= 0 || norm(x.name_en).indexOf(q) >= 0 || norm(x.group).indexOf(q) >= 0;
    });
    out.dr = data.drugs.filter(function (x) {
      return norm(x.name_ar).indexOf(q) >= 0 || norm(x.inn).indexOf(q) >= 0 || norm(x.class && x.class.v).indexOf(q) >= 0;
    });
    out.p = data.pathogens.filter(function (x) {
      return norm(x.name_ar).indexOf(q) >= 0 || norm(x.local_key).indexOf(q) >= 0 || norm(x.id).indexOf(q) >= 0;
    });
    return out;
  }

  /* ---------- CSS ---------- */
  function css() {
    if ($('adCss')) return;
    var s = document.createElement('style');
    s.id = 'adCss';
    s.textContent = [
      '.ad-in{width:100%;border:1px solid var(--line);border-radius:11px;padding:11px 12px;font-size:13.5px;font-family:inherit;background:#fff;color:var(--ink);min-height:48px}',
      '.ad-tabs{display:flex;gap:6px;margin-top:8px;overflow-x:auto;-webkit-overflow-scrolling:touch}',
      '.ad-tabs button{flex:0 0 auto;min-height:40px;padding:0 12px;border:1px solid var(--line);background:#f4f8f7;border-radius:999px;font-family:inherit;font-size:12px;font-weight:800;color:#28545c}',
      '.ad-tabs button.on{background:#0e7c72;border-color:#0e7c72;color:#fff}',
      '.ad-row{display:flex;gap:9px;align-items:center;background:#fff;border:1px solid var(--line);border-radius:12px;padding:10px 11px;margin-bottom:7px;min-height:56px}',
      '.ad-r1{flex:1;min-width:0}',
      '.ad-r1 b{display:block;font-size:13.5px;color:var(--ink);overflow-wrap:anywhere}',
      '.ad-r1 small{display:block;font-size:11.5px;color:var(--muted);margin-top:3px;line-height:1.6;overflow-wrap:anywhere}',
      '.ad-tag{display:inline-block;font-size:10px;font-weight:800;border-radius:6px;padding:1px 6px;margin-inline-end:4px;background:#f1f3f4;color:#5a6a73}',
      '.ad-f{padding:8px 0;border-top:1px solid #eef2f4;font-size:13px;line-height:1.8}',
      '.ad-f:first-child{border-top:0}',
      '.ad-f u{display:block;font-size:11px;font-weight:800;color:#6b7a83;text-decoration:none;margin-bottom:2px}',
      '.ad-v{color:var(--ink);overflow-wrap:anywhere}',
      '.ad-srcs{display:flex;flex-wrap:wrap;gap:4px;margin-top:5px}',
      '.ad-src{display:inline-block;font-size:9.5px;font-weight:800;border-radius:6px;padding:1px 6px;background:#eef3f6;color:#41535e;cursor:pointer}',
      '.ad-src.intl{background:#e8f0fb;color:#24507f}',
      '.ad-chip{display:inline-block;font-size:11.5px;font-weight:800;border-radius:999px;padding:4px 10px;margin:0 0 5px 5px;background:#e6f4f1;color:#0b6b5f;border:1px solid #cfe8e3}',
      '.ad-chip.intl{background:#e8f0fb;color:#24507f;border-color:#cfe0f5}',
      '.ad-aware{display:inline-block;font-size:11px;font-weight:800;border-radius:999px;padding:3px 9px;border:1px solid #c9dbe8;background:#eef5fa;color:#2b5f86}',
      '.ad-aware.Reserve{background:#fdecec;border-color:#f3c9c9;color:#a3282a}',
      '.ad-aware.Watch{background:#fff4e2;border-color:#f0cf9e;color:#8a4b00}',
      '.ad-aware.Access{background:#e6f4ec;border-color:#c6e3d1;color:#186b34}',
      '.ad-abd{display:flex;flex-wrap:wrap;gap:5px;align-items:center;font-size:12px;padding:5px 0;border-top:1px solid #f1f4f5}',
      '.ad-abd b{flex:1 1 100%;font-size:12px;font-weight:800;color:var(--ink)}',
      '.ad-abd.intr{opacity:.85}',
      '.ad-abd.intr b{color:#4b5563}',
      '.ad-flag{font-size:9.5px;font-weight:800;border-radius:6px;padding:1px 6px;background:#fbeccd;color:#8a5a00}',
      '.ad-cell{font-size:11px;font-weight:800;border-radius:6px;padding:1px 6px;background:#f6f8f9}',
      '.ad-cell.s{color:#186b34}.ad-cell.i{color:#8a5a00}.ad-cell.r{color:#a3282a}.ad-cell.n{color:#6b7a83}',
      '.ad-abh{display:flex;justify-content:space-between;font-size:10.5px;color:#6b7a83;padding:2px 0 5px}',
      '.ad-abempty{font-size:12px;font-weight:800;color:#5a6a73;background:#f6f8f9;border-radius:9px;padding:10px;text-align:center}',
      '.ad-line{background:#fff;border:1px solid var(--line);border-radius:12px;padding:10px 11px;margin-bottom:8px}',
      '.ad-lh{font-size:11.5px;font-weight:800;color:#0b6b5f;margin-bottom:6px;display:flex;justify-content:space-between;gap:8px}',
      '.ad-drug{display:block;width:100%;text-align:start;background:#f6fbfa;border:1px solid #d9ece8;border-radius:10px;padding:8px 9px;margin-bottom:6px;font-family:inherit}',
      '.ad-drug b{display:block;font-size:13px;color:#0b6b5f}',
      '.ad-drug small{display:block;font-size:11.5px;color:#3c4c55;margin-top:2px;line-height:1.7}',
      '.ad-drug .ad-srcs{margin-top:4px}',
      '.ad-tier{display:inline-block;font-size:10px;font-weight:800;border-radius:6px;padding:1px 6px;background:#f1f3f4;color:#5a6a73;margin-top:4px}',
      '.ad-tier.t-a{background:#e6f4ec;color:#186b34}',
      '.ad-tier.t-b{background:#fff4e2;color:#8a4b00}',
      '.ad-tier.t-c{background:#fdecec;color:#a3282a}',
      '.ad-tier.t-d{background:#f1f3f4;color:#5a6a73}',
      '.ad-conf{background:#f6f8f9;border:1px solid #e6ebee;border-radius:11px;padding:9px 10px;margin-top:8px}',
      '.ad-conf u{display:block;font-size:11px;font-weight:800;color:#6b7a83;text-decoration:none;margin-bottom:4px}',
      '.ad-conf .ad-v{font-size:12px;color:#3c4c55}',
      '.ad-back{background:none;border:0;font-family:inherit;font-size:13px;font-weight:800;color:#0e7c72;padding:8px 0;min-height:48px}',
      '.ad-note{font-size:11.5px;line-height:1.8;color:#5a6a73;background:#f6f8f9;border-radius:11px;padding:10px 11px;margin-top:8px}',
      '.ad-warn{font-size:11.5px;font-weight:800;line-height:1.85;color:#8a4b00;background:#fff4e2;border:1px solid #f0cf9e;border-radius:11px;padding:10px 11px;margin-bottom:8px}',
      '.ad-draft{font-size:11.5px;font-weight:800;line-height:1.7;color:#8a5a00;background:#fff7e6;border:1px solid #f0dcae;border-radius:11px;padding:9px 11px;margin-bottom:8px}',
      '.ad-det{margin:6px 0}',
      '.ad-det>summary{font-size:12px;font-weight:800;color:#28545c;padding:8px 0;min-height:44px;display:flex;align-items:center;justify-content:space-between;gap:8px}',
      '.ad-det>summary small{font-size:10.5px;font-weight:800;color:#0e7c72;background:#e6f4f1;border-radius:99px;padding:2px 8px}'
    ].join('');
    document.head.appendChild(s);
  }

  /* ---------- شاشات ---------- */
  function importCard() {
    var c = counts();
    var missing = [];
    if (!c.d) missing.push('diseases.json');
    if (!c.dr) missing.push('drugs.json');
    if (!c.e) missing.push('empiric.json');
    if (!c.s) missing.push('sources.json');
    return '<div class="card"><div class="rn-bh">الأمراض والمضادات</div>' +
      '<div class="rn-hint">ملف واحد (حزمة قاعدة البيانات) فيه الأمراض والمضادات وخطوط العلاج والمصادر والأنتيبيوجرام ودليل العلاج — بيتحمّل مرة واحدة.<br>محمّل على الجهاز: ' + arN(c.d) + ' مرض · ' + arN(c.dr) + ' مضاد · ' + arN(c.e) + ' خط علاج · ' + arN(c.s) + ' مصدر' +
      (!c.d && !c.dr && !c.e && !c.s ? '<br>مفيش حزمة محمّلة على الجهاز ده.' : (missing.length ? '<br>ناقص: ' + esc(missing.join(' · ')) : '')) +
      '<br>الملفات بتتحفظ على الجهاز بس ومش بتترفع على أي موقع.</div>' +
      '<button class="btn btn-primary" type="button" data-ad="imp" style="width:100%;margin-top:8px">تحميل قاعدة البيانات</button>' +
      '<input type="file" id="adFile" class="hide" accept=".json,application/json" multiple></div>';
  }

  var REVIEW_NOTE = 'المحتوى الطبي ده لسه ما اتعتمدش، وبانتظار مراجعة د. أحمد عبدالله سعيد. لحد ما يعتمدها اعتبره مسودة للمراجعة مش مرجع للوصف.';
  /* ترقيم السياسة: ترويسة ملف سياسة المضادات مكتوب فيها I.C 33، وفهرس التطبيق يرقّمها IC 29 */
  function fixIC(t) { return String(t == null ? '' : t).replace(/\bI\.?C[ .-]*33\b/g, 'IC 29'); }
  function fixSrc(o) {
    if (!o || typeof o !== 'object') return o;
    ['name', 'name_ar', 'title', 'note'].forEach(function (k) { if (typeof o[k] === 'string') o[k] = fixIC(o[k]); });
    return o;
  }
  function draftBanner() {
    if (!data || !data.status) return '';
    return '<div class="ad-draft">' + esc(data.status) + (data.generated ? ' · <bdi dir="ltr">' + esc(data.generated) + '</bdi>' : '') +
      '<div style="font-weight:400;margin-top:4px">' + esc(REVIEW_NOTE) + '</div></div>';
  }

  function homeView() {
    var c = counts(), r = results();
    var h = '';
    h += '<div class="card"><div class="rn-bh">الأمراض والمضادات</div>' +
      '<div class="rn-hint">' + arN(c.d) + ' مرض · ' + arN(c.dr) + ' مضاد · ' + arN(c.p) + ' ميكروب · ' + arN(c.e) + ' خط علاج. بحث واحد بالمرض أو المضاد أو الميكروب.</div>' +
      '<div class="fld" style="margin-top:8px"><input class="ad-in" data-ad-q value="' + esc(st.q) + '" placeholder="ابحث باسم المرض أو المضاد أو الميكروب…" autocomplete="off"></div>' +
      '<div class="ad-tabs">' +
      [['all', 'الكل'], ['d', 'أمراض'], ['dr', 'مضادات'], ['p', 'ميكروبات']].map(function (t) {
        return '<button type="button" data-ad-tab="' + t[0] + '" class="' + (st.tab === t[0] ? 'on' : '') + '">' + t[1] + '</button>';
      }).join('') + '</div></div>';

    if (!st.q && st.tab === 'all') {
      if (data.share && data.share.rows_access_percent != null) {
        h += '<div class="card"><div class="rn-bh">AWaRe Access (٢٠٢٥)</div>' +
          '<div class="rn-hint">' + esc(data.share.definition || '') + '</div>' +
          '<div class="ad-v" style="font-size:15px;font-weight:800;margin-top:6px">' + arN(data.share.rows_access_percent) + '٪ من خطوط العلاج التجريبي (' + arN(data.share.rows_with_access_first_line) + ' من ' + arN(data.share.rows_total) + ')</div>' +
          '<div class="rn-hint" style="margin-top:4px">' + esc(data.share.target_note || '') + '</div>' +
          srcRow(data.share.src) + '</div>';
      }
      h += '<div class="card ad-row" style="cursor:pointer" data-ad-srcs><div class="ad-r1"><b>المصادر</b><small>' + arN(c.s) + ' مستند — كل قيمة في القاعدة مربوطة بمصدرها</small></div><span class="pl-btn">عرض</span></div>';
    }

    function row(kind, id, title, sub) {
      return '<div class="ad-row"><div class="ad-r1"><b>' + esc(title) + '</b><small>' + esc(sub) + '</small></div>' +
        '<button class="pl-btn" type="button" data-ad-open="' + kind + '|' + esc(id) + '">فتح</button></div>';
    }
    if (r.d.length) {
      h += '<div class="card"><div class="rn-bh">أمراض <small style="font-weight:800;color:#0e7c72">' + arN(r.d.length) + '</small></div>' +
        r.d.map(function (x) { return row('d', x.id, x.name_ar, (x.group ? x.group + ' · ' : '') + (x.name_en || '')); }).join('') + '</div>';
    }
    if (r.dr.length) {
      h += '<div class="card"><div class="rn-bh">مضادات <small style="font-weight:800;color:#0e7c72">' + arN(r.dr.length) + '</small></div>' +
        r.dr.map(function (x) { return row('dr', x.id, x.name_ar, (x.class && x.class.v ? x.class.v + ' · ' : '') + (x.inn || '') + ' · AWaRe ' + (x.aware && x.aware.v ? x.aware.v : '—') + ' · ' + tierOf(x)); }).join('') + '</div>';
    }
    if (r.p.length) {
      h += '<div class="card"><div class="rn-bh">ميكروبات <small style="font-weight:800;color:#0e7c72">' + arN(r.p.length) + '</small></div>' +
        r.p.map(function (x) { return row('p', x.id, x.name_ar, (x.gram ? 'جرام ' + x.gram : '') + (x.local_key ? ' · ' + x.local_key : '')); }).join('') + '</div>';
    }
    if (!r.d.length && !r.dr.length && !r.p.length) h += '<div class="card"><div class="rn-hint">مفيش نتايج للبحث ده.</div></div>';
    return h;
  }

  function backBtn() { return '<button class="ad-back" type="button" data-ad-back>→ رجوع</button>'; }

  function diseaseView(id) {
    var x = disease(id);
    if (!x) return '<div class="card"><div class="rn-hint">المرض مش موجود.</div></div>';
    var h = backBtn() + '<div class="card"><div class="rn-bh">' + esc(x.name_ar) + '</div>' +
      '<div class="rn-hint">' + esc(x.name_en || '') + (x.group ? ' · ' + esc(x.group) : '') + '</div>' +
      field(x.settings, 'المكان') + field(x.dx, 'التشخيص') + '</div>';

    var plist = (x.pathogens && x.pathogens.v) || [];
    if (plist.length) {
      h += '<div class="card"><div class="rn-bh">الميكروبات المتوقعة</div><div style="margin-top:6px">' +
        plist.map(function (pid) {
          var p = pathogen(pid);
          return '<span class="ad-chip" data-ad-open="p|' + esc(pid) + '">' + esc(p ? p.name_ar : pid) + '</span>';
        }).join('') + '</div>' + srcRow(x.pathogens.src) + '</div>';
    }

    var emps = empiricOf(id);
    if (emps.length) {
      h += emps.map(function (e, i) {
        var hh = '<div class="ad-line"><div class="ad-lh"><span>خط العلاج ' + arN(i + 1) + '</span>' + (e.setting && e.setting.v ? '<span>' + esc(e.setting.v) + '</span>' : '') + '</div>';
        function drugList(f, label) {
          if (!f || !f.v) return '';
          var arr = Array.isArray(f.v) ? f.v : [f.v];
          var out = '<div class="ad-f"><u>' + esc(label) + '</u>';
          arr.forEach(function (it) {
            var dd = drug(it.drug);
            out += '<button class="ad-drug" type="button" data-ad-open="dr|' + esc(it.drug) + '"><b>' + esc(dd ? dd.name_ar : it.drug) + '</b>' +
              (it.dose ? '<small>' + esc(it.dose) + '</small>' : '') +
              tierChip(dd) +
              (it.dose_src ? '<div class="ad-srcs">' + it.dose_src.map(function (s0) {
                var lab = (s0.s || '') + (s0.loc ? ' · ' + String(s0.loc).slice(0, 24) : '');
                return '<span class="ad-src' + (s0.intl ? ' intl' : '') + '" data-ad-src="' + esc(encodeURIComponent(JSON.stringify(s0))) + '">' + esc(lab) + '</span>';
              }).join(' ') + '</div>' : '') +
              '</button>';
          });
          out += srcRow(f.src) + '</div>';
          return out;
        }
        hh += drugList(e.first_line, 'العلاج التجريبي الأول');
        hh += drugList(e.allergy_alt, 'البديل في الحساسية');
        hh += field(e.duration, 'المدة');
        hh += field(e.escalate, 'التصعيد');
        hh += field(e.deescalate, 'التنزيل');
        hh += '</div>';
        return hh;
      }).join('');
    }
    return h;
  }

  function drugView(id) {
    var x = drug(id);
    if (!x) return '<div class="card"><div class="rn-hint">المضاد مش موجود.</div></div>';
    var aw = (x.aware && x.aware.v) ? x.aware.v : '';
    var h = backBtn() + '<div class="card"><div class="rn-bh">' + esc(x.name_ar) + '</div>' +
      '<div class="rn-hint">' + esc(x.inn || '') + (x.class && x.class.v ? ' · ' + esc(x.class.v) : '') + '</div>' +
      '<div style="margin-top:8px"><span class="ad-aware ' + esc(aw) + '">WHO AWaRe 2025: ' + esc(aw || '—') + '</span></div>' +
      (x.aware && x.aware.src ? srcRow(x.aware.src) : '') +
      '<div class="ad-f"><u>مستوى التصريح</u><div class="ad-v">' + tierChip(x) + '</div>' +
      (x.hospital_tier && x.hospital_tier.brand_note ? '<div class="rn-hint" style="margin-top:3px">' + esc(x.hospital_tier.brand_note) + '</div>' : '') +
      (x.hospital_tier ? srcRow(x.hospital_tier.src) : '') +
      (!x.hospital_tier && x.tier && x.tier.note ? '<div class="rn-hint" style="margin-top:3px">' + esc(x.tier.note) + '</div>' : '') + '</div>' +
      (x.aware_vs_hospital ? '<div class="ad-conf"><u>مقارنة السياسة وAWaRe</u>' +
        '<div class="ad-v" style="font-weight:700">' + esc(x.aware_vs_hospital.v || '') + '</div>' +
        srcRow(x.aware_vs_hospital.src) + '</div>' : '') +
      field(x.class, 'المجموعة') + '</div>';

    var sp = (x.spectrum && x.spectrum.v) || [];
    if (sp.length) {
      h += '<div class="card"><div class="rn-bh">الطيف</div><div style="margin-top:6px">' +
        sp.map(function (pid) { var p = pathogen(pid); return '<span class="ad-chip" data-ad-open="p|' + esc(pid) + '">' + esc(p ? p.name_ar : pid) + '</span>'; }).join('') +
        '</div>' + srcRow(x.spectrum.src) + '</div>';
    }
    h += '<div class="card"><div class="rn-bh">الجرعات والأشكال</div>' +
      field(x.forms_eg, 'الأشكال في مصر') + field(x.dose_adult, 'جرعة البالغ') + field(x.renal, 'تعديل القصور الكلوي') + field(x.warnings, 'تحذيرات') + '</div>';

    var used = data.empiric.filter(function (e) {
      function has(f) { return f && Array.isArray(f.v) && f.v.some(function (it) { return it && it.drug === id; }); }
      return has(e.first_line) || has(e.allergy_alt);
    });
    if (used.length) {
      h += '<div class="card"><div class="rn-bh">مستخدم في</div>' + used.map(function (e) {
        var dd = disease(e.disease);
        return '<div class="ad-row"><div class="ad-r1"><b>' + esc(dd ? dd.name_ar : e.disease) + '</b>' +
          '<small>' + (e.setting && e.setting.v ? esc(e.setting.v) : '') + '</small></div>' +
          '<button class="pl-btn" type="button" data-ad-open="d|' + esc(e.disease) + '">فتح</button></div>';
      }).join('') + '</div>';
    }
    return h;
  }

  function pathogenView(id) {
    var x = pathogen(id);
    if (!x) return '<div class="card"><div class="rn-hint">الميكروب مش موجود.</div></div>';
    var h = backBtn() + '<div class="card"><div class="rn-bh">' + esc(x.name_ar) + '</div>' +
      '<div class="rn-hint">' + (x.gram ? 'جرام ' + esc(x.gram) : '') + (x.local_key ? ' · الأنتيبيوجرام: ' + esc(x.local_key) : '') + '</div>' +
      (x.local_note ? '<div class="ad-note">' + esc(x.local_note) + '</div>' : '') + '</div>';
    var ds = data.diseases.filter(function (d) { return ((d.pathogens && d.pathogens.v) || []).indexOf(id) >= 0; });
    if (ds.length) {
      h += '<div class="card"><div class="rn-bh">أمراض بتحصل بيها</div>' + ds.map(function (d) {
        return '<div class="ad-row"><div class="ad-r1"><b>' + esc(d.name_ar) + '</b><small>' + esc(d.group || '') + '</small></div>' +
          '<button class="pl-btn" type="button" data-ad-open="d|' + esc(d.id) + '">فتح</button></div>';
      }).join('') + '</div>';
    }
    var drs = data.drugs.filter(function (d) { return ((d.spectrum && d.spectrum.v) || []).indexOf(id) >= 0; });
    if (drs.length) {
      h += '<div class="card"><div class="rn-bh">مضادات بتغطيه</div>' + drs.map(function (d) {
        return '<div class="ad-row"><div class="ad-r1"><b>' + esc(d.name_ar) + '</b><small>AWaRe ' + esc((d.aware && d.aware.v) || '—') + ' · ' + esc(tierOf(d)) + '</small></div>' +
          '<button class="pl-btn" type="button" data-ad-open="dr|' + esc(d.id) + '">فتح</button></div>';
      }).join('') + '</div>';
    }
    return h;
  }

  function sourcesView() {
    var keys = Object.keys(data.sources);
    if (!keys.length) return backBtn() + '<div class="card"><div class="rn-hint">مفيش مصادر محمّلة.</div></div>';
    var eg = keys.filter(function (k) { return !data.sources[k].intl; });
    var intl = keys.filter(function (k) { return data.sources[k].intl; });
    function block(list, t) {
      if (!list.length) return '';
      return '<div class="card"><div class="rn-bh">' + t + '</div>' + list.map(function (k) {
        var s0 = data.sources[k];
        return '<div class="ad-f"><div class="ad-v"><b>' + esc(k) + '</b> — ' + esc(s0.name_ar || '') + '</div>' +
          '<div class="rn-hint" style="margin-top:2px">' + esc(s0.publisher || '') + (s0.year ? ' · ' + esc(s0.year) : '') + '</div>' +
          (s0.superseded_by ? '<div class="rn-hint" style="margin-top:2px;color:#8a5a00">نسخة سابقة — استُبدلت بـ ' + esc(s0.superseded_by) + '</div>' : '') +
          (s0.url ? '<div style="font-size:10.5px;margin-top:3px;overflow-wrap:anywhere"><a href="' + esc(s0.url) + '" target="_blank" rel="noopener">' + esc(s0.url) + '</a></div>' : '<div class="rn-hint">مفيش لينك في الملف</div>') + '</div>';
      }).join('') + '</div>';
    }
    var h = backBtn() + '<div class="card"><div class="rn-bh">المصادر</div><div class="rn-hint">' + arN(keys.length) + ' مستند — كل قيمة في القاعدة مربوطة بمصدرها بالشيب اللي تحتها.</div></div>';
    if (data.ab) h += '<div class="card"><div class="rn-bh">الأنتيبيوجرام المحلي</div><div class="ad-f"><div class="ad-v">' + esc(data.ab.source || '') +
      (data.ab.period && data.ab.period.from ? ' — الفترة: <bdi dir="ltr">' + esc(data.ab.period.from + ' → ' + (data.ab.period.to || '')) + '</bdi>' : '') +
      '</div><div class="rn-hint">' + esc(data.ab.collected || '') + '</div></div></div>';
    return h + block(eg, 'مصري') + block(intl, 'سند دولي');
  }

  function render() {
    var root = $('adbRoot');
    if (!root) return;
    css();
    var c = counts();
    var h = '';
    if (!c.d && !c.dr && !c.e) h = importCard();
    else {
      if (st.view === 'd') h = diseaseView(st.id);
      else if (st.view === 'dr') h = drugView(st.id);
      else if (st.view === 'p') h = pathogenView(st.id);
      else if (st.view === 'srcs') h = sourcesView();
      else h = homeView();
      h = draftBanner() + h;
    }
    root.innerHTML = h;
  }

  function bind() {
    var root = $('adbRoot');
    if (!root || root.__ad) return;
    root.__ad = 1;
    root.addEventListener('click', function (e) {
      var s0 = e.target.closest('[data-ad-src]');
      if (s0) {
        var d0 = null;
        try { d0 = JSON.parse(decodeURIComponent(s0.getAttribute('data-ad-src'))); } catch (er) { d0 = null; }
        if (d0) {
          if (d0.url) { try { window.open(d0.url, '_blank', 'noopener'); } catch (er) {} }
          toast([d0.name, d0.publisher, d0.year, d0.loc].filter(Boolean).join(' — '));
        }
        return;
      }
      var t = e.target.closest('[data-ad],[data-ad-tab],[data-ad-open],[data-ad-back],[data-ad-srcs]');
      if (!t) return;
      if (t.hasAttribute('data-ad-tab')) { st.tab = t.getAttribute('data-ad-tab'); render(); return; }
      if (t.hasAttribute('data-ad-srcs')) { st.view = 'srcs'; render(); window.scrollTo(0, 0); return; }
      if (t.hasAttribute('data-ad-open')) {
        var p = String(t.getAttribute('data-ad-open')).split('|');
        st.view = p[0]; st.id = p[1]; render(); window.scrollTo(0, 0); return;
      }
      if (t.hasAttribute('data-ad-back')) { st.view = 'home'; st.id = null; render(); window.scrollTo(0, 0); return; }
      if (t.getAttribute('data-ad') === 'imp') { var f = $('adFile'); if (f) f.click(); return; }
    });
    root.addEventListener('input', function (e) {
      if (e.target && e.target.hasAttribute && e.target.hasAttribute('data-ad-q')) {
        st.q = e.target.value; var y = window.scrollY; render(); window.scrollTo(0, y);
      }
    });
    root.addEventListener('change', function (e) {
      if (!e.target || e.target.id !== 'adFile') return;
      var files = e.target.files;
      if (!files || !files.length) return;
      var total = 0, left = files.length;
      Array.prototype.forEach.call(files, function (file) {
        var fr = new FileReader();
        fr.onload = function () {
          var j = null;
          try { j = JSON.parse(String(fr.result || '')); } catch (err) { j = null; }
          if (j) total += merge(j);
          if (--left === 0) {
            if (!total) { toast('مفيش بيانات في الملفات دي'); return; }
            st.view = 'home'; st.id = null; render();
            toast('اتحمّل: ' + counts().d + ' مرض · ' + counts().dr + ' مضاد · ' + counts().e + ' خط');
          }
        };
        fr.readAsText(file);
      });
    });
  }

  /* البيانات بقت جوه التطبيق: بتتحمّل لوحدها من ملف الحزمة، ومفيش زرار تحميل. */
  function autoload() {
    if (data && (data.diseases.length || data.drugs.length)) return Promise.resolve(true);
    return fetch('./amr-db.json?v=' + '202612201340', { cache: 'default' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { if (!j) return false; var n = merge(j); render(); return !!n; })
      .catch(function () { return false; });
  }
  /* نسخة كاملة من السيرفر (بما فيها مستوى التصريح ومقارنة سياسة المستشفى) — للأعضاء بس. */
  function memberLayer() {
    var m = null;
    try { m = window.IPCCloud && IPCCloud.member ? IPCCloud.member() : null; } catch (e) { m = null; }
    if (!m || !window.IPCCloud || !IPCCloud.loadAmrLayer) return Promise.resolve(false);
    return IPCCloud.loadAmrLayer().then(function (L) {
      if (!L || !L.amr) return false;
      var n = merge(L.amr);
      if (n) render();
      return !!n;
    }).catch(function () { return false; });
  }
  function open() {
    load(); bind();
    st.q = ''; st.tab = 'all'; st.view = 'home'; st.id = null;
    render();
    autoload().then(function () { return memberLayer(); });
  }

  return {
    open: open, setDb: setDb,
    count: function () { load(); return counts(); }
  };
})();
