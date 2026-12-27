/* IPC tracker — استمارتا الترصد ٢٠٢٦: ABUTI (عدوى مجرى البول بدون أعراض) و LCBI / MBI-LCBI (عدوى مجرى الدم).
   الحقول مأخوذة حرفيًا من تعريفات الترصد ٢٠٢٦ (u26). العناصر الأربعة اللي التعريف المصري مش بيحددها
   (قايمة الميكروبات الشائعة، حد انخفاض الضغط، شروط MBI-LCBI، وLCBI 1 بدون أعراض) مأخوذة من NHSN/CDC
   ومعلَّمة على الاستمارة «للمراجعة — مش من نص التعريف المصري». */
window.IPCSurvForms = (function () {
  'use strict';
  var REVIEW = 'للمراجعة — مش من نص التعريف المصري';
  var data = { rows: [] }, st = { view: 'list', id: null, kind: 'abuti' };
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function uid() { return 'sf' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); }
  function today() { return new Date().toISOString().slice(0, 10); }

  var DEFS = {
    abuti: {
      t: 'ABUTI — عدوى مجرى البول بدون أعراض',
      src: 'تعريفات الترصد ٢٠٢٦ (u26) + NHSN/CDC للعناصر المعلّمة',
      sections: [
        { t: 'بيانات الحالة', f: [
          { k: 'unit', t: 'الوحدة/القسم', ty: 'text', req: 1 },
          { k: 'patient', t: 'المريض', ty: 'text', req: 1 },
          { k: 'adm', t: 'تاريخ دخول المستشفى', ty: 'date', req: 1 },
          { k: 'onset', t: 'تاريخ العدوى', ty: 'date', req: 1, note: 'من اليوم التقويمي الثالث أو بعده = مكتسبة من المنشأة' }
        ] },
        { t: 'شروط ABUTI (نص التعريف المصري)', f: [
          { k: 'no_symptoms', t: 'مفيش أعراض بولية (ألم عند التبول/تكرار/إلحاح/ألم فوق العانة أو أسفل الظهر/حرارة > ٣٨)', ty: 'bool', req: 1 },
          { k: 'uc_100k', t: 'مزرعة بول ≥ ١٠٠٬٠٠٠ CFU/ml', ty: 'bool', req: 1 },
          { k: 'uc_value', t: 'قيمة المزرعة (CFU/ml)', ty: 'num' },
          { k: 'org_le2', t: 'عدد الميكروبات في المزرعة ≤ ٢', ty: 'bool', req: 1 },
          { k: 'org', t: 'نوع الميكروب في البول', ty: 'text' },
          { k: 'bc_match', t: 'مزرعة دم متوافقة بنفس الميكروب', ty: 'bool' },
          { k: 'bc_org', t: 'الميكروب في مزرعة الدم', ty: 'text' },
          { k: 'commensal', t: 'أو ميكروب شائع (Commensal) متطابق في الدم والبول', ty: 'bool' },
          { k: 'shock', t: 'رجفة أو انخفاض ضغط الدم (شرط مسار الـCommensal)', ty: 'bool' }
        ] },
        { t: 'عناصر من NHSN/CDC (معلّمة)', f: [
          { k: 'hypotension', t: 'انخفاض ضغط الدم: SBP أقل من ٩٠ مم زئبق', ty: 'bool', rv: 1 },
          { k: 'commensal_list', t: 'الميكروب من قايمة الميكروبات الشائعة المعتمدة (NHSN)', ty: 'bool', rv: 1 }
        ] }
      ]
    },
    lcbi: {
      t: 'LCBI / MBI-LCBI — عدوى مجرى الدم',
      src: 'تعريفات الترصد ٢٠٢٦ (u26) + NHSN/CDC للعناصر المعلّمة',
      sections: [
        { t: 'بيانات الحالة', f: [
          { k: 'unit', t: 'الوحدة/القسم', ty: 'text', req: 1 },
          { k: 'patient', t: 'المريض', ty: 'text', req: 1 },
          { k: 'adm', t: 'تاريخ دخول المستشفى', ty: 'date', req: 1 },
          { k: 'onset', t: 'تاريخ العدوى', ty: 'date', req: 1 },
          { k: 'age_le1', t: 'العمر: عام أو أقل', ty: 'bool' }
        ] },
        { t: 'الفئة والشروط (نص التعريف المصري)', f: [
          { k: 'cls', t: 'الفئة', ty: 'sel', opts: ['LCBI 1', 'LCBI 2', 'LCBI 3', 'MBI-LCBI 1', 'MBI-LCBI 2', 'MBI-LCBI 3'], req: 1 },
          { k: 'org_type', t: 'نوع الميكروب', ty: 'sel', opts: ['ممرض (بكتيريا/فطر)', 'ميكروب شائع على الجلد'], req: 1 },
          { k: 'n_cultures', t: 'عدد مزارع الدم', ty: 'num', req: 1 },
          { k: 'cult_dates', t: 'تواريخ سحب المزارع (سحبتين منفصلتين في نفس اليوم أو يومين متتاليين)', ty: 'text' },
          { k: 'fever', t: 'حرارة > ٣٨', ty: 'bool' },
          { k: 'rigors', t: 'رجفة', ty: 'bool' },
          { k: 'hypotension', t: 'انخفاض ضغط الدم', ty: 'bool' },
          { k: 'other_site', t: 'فيه عدوى في موضع تاني؟ (لازم لا)', ty: 'bool', req: 1 },
          { k: 'cvc', t: 'قسطرة وريدية مركزية موجودة', ty: 'bool' },
          { k: 'excluded', t: 'الميكروب من قايمة المستبعدات؟ (السالمونيلا/الشيجيلا/اليرسينيا/الكامبيلوباكتر/الليستيريا/الفبريو/الإيكولاي الممرضة/C. difficile/الجيارديا) — لازم لا', ty: 'bool', req: 1 }
        ] },
        { t: 'عناصر من NHSN/CDC (معلّمة)', f: [
          { k: 'mbi_criteria', t: 'شروط MBI-LCBI لكل مستوى (نوع الميكروب + عدد المزارع + الفئة العمرية)', ty: 'text', rv: 1 },
          { k: 'hypotension_def', t: 'انخفاض ضغط الدم: SBP أقل من ٩٠ مم زئبق', ty: 'bool', rv: 1 },
          { k: 'commensal_list', t: 'الميكروب من قايمة الميكروبات الشائعة (NHSN)', ty: 'bool', rv: 1 },
          { k: 'lcbi1_no_sx', t: 'LCBI 1 يتحسب من غير أعراض', ty: 'bool', rv: 1 }
        ] }
      ]
    }
  };

  var CSS = '.sf-wrap{padding:4px 0 20px}.sf-top{display:flex;align-items:center;gap:10px;margin-bottom:8px}.sf-top b{flex:1;font-size:14px}' +
    '.sf-src{font-size:11px;color:#5b6b72;margin-bottom:10px}' +
    '.sf-sec{margin-bottom:10px;padding:10px}.sf-f{display:block;margin-bottom:10px;font-size:13px}' +
    '.sf-f.sf-b{display:flex;align-items:flex-start;gap:8px}' +
    '.sf-l{display:block;font-weight:600;margin-bottom:4px;font-size:12.5px}' +
    '.sf-f input[type=text],.sf-f input[type=date],.sf-f input[type=number],.sf-f select{width:100%;min-height:40px;border:1px solid #cfdedb;border-radius:10px;padding:8px;font-family:inherit;font-size:13px;background:#fff}' +
    '.sf-rv{display:block;margin-top:4px;font-style:normal;font-size:10.5px;color:#9a5b00;background:#fff6e5;border-radius:8px;padding:4px 6px}' +
    '.sf-nt{display:block;margin-top:4px;font-style:normal;font-size:10.5px;color:#5b6b72}' +
    '.sf-res{display:flex;flex-direction:column;gap:4px;margin:10px 0;padding:12px;border-radius:12px;font-size:13px}' +
    '.sf-res.ok{background:#e8f6ef;color:#116b46}.sf-res.no{background:#fdecec;color:#8a1f1f}' +
    '.sf-save{width:100%;margin-bottom:8px}.sf-note{font-size:11px;color:#5b6b72}' +
    '.sf-new{display:flex;gap:8px;margin-bottom:10px}.sf-new .btn{flex:1}' +
    '.sf-row{display:flex;align-items:center;gap:8px;width:100%;min-height:44px;border:0;border-bottom:1px solid #eef2f1;background:none;font-family:inherit;font-size:12.5px;text-align:right;cursor:pointer}' +
    '.sf-k{font-weight:700;color:#0f6b5f}.sf-v{margin-inline-start:auto;font-weight:700}.sf-v.ok{color:#116b46}.sf-v.no{color:#8a1f1f}';
  function css() { if (document.getElementById('sf-css')) return; var st = document.createElement('style'); st.id = 'sf-css'; st.textContent = CSS; document.head.appendChild(st); }

  function load() { var d = null; try { d = IPCStore.getBlob ? IPCStore.getBlob('survforms') : null; } catch (e) { d = null; } data = d && typeof d === 'object' ? d : { rows: [] }; if (!Array.isArray(data.rows)) data.rows = []; }
  function save() { try { if (IPCStore.setBlob) IPCStore.setBlob('survforms', data); } catch (e) {} }
  function cur() { if (!st.id) return null; for (var i = 0; i < data.rows.length; i++) if (data.rows[i].id === st.id) return data.rows[i]; return null; }

  function verdict(r) {
    var v = r.v || {};
    if (r.kind === 'abuti') {
      if (!(v.no_symptoms && v.uc_100k && v.org_le2)) return { ok: false, why: 'شروط ABUTI الأساسية ناقصة (مفيش أعراض + مزرعة ≥ ١٠٠٬٠٠٠ + ميكروبين أو أقل)' };
      if (!(v.bc_match || (v.commensal && v.shock))) return { ok: false, why: 'محتاج مزرعة دم متوافقة، أو ميكروب شائع متطابق مع رجفة/انخفاض ضغط' };
      return { ok: true, why: 'مطابق لتعريف ABUTI' };
    }
    if (v.excluded) return { ok: false, why: 'الميكروب من قايمة المستبعدات' };
    if (v.other_site) return { ok: false, why: 'فيه عدوى في موضع تاني' };
    var n = parseInt(v.n_cultures || 0, 10) || 0;
    var cls = v.cls || '';
    if (cls === 'LCBI 1') return (v.org_type === 'ممرض (بكتيريا/فطر)' && n >= 1) ? { ok: true, why: 'مطابق LCBI 1' } : { ok: false, why: 'LCBI 1 محتاج ميكروب ممرض من مزرعة واحدة على الأقل' };
    if (cls === 'LCBI 2' || cls === 'LCBI 3') {
      if (v.org_type !== 'ميكروب شائع على الجلد') return { ok: false, why: 'LCBI 2/3 محتاج ميكروب شائع على الجلد' };
      if (n < 2) return { ok: false, why: 'LCBI 2/3 محتاج مزرعتين على الأقل' };
      if (!(v.fever || v.rigors || v.hypotension)) return { ok: false, why: 'محتاج حرارة > ٣٨ أو رجفة أو انخفاض ضغط' };
      if (cls === 'LCBI 3' && !v.age_le1) return { ok: false, why: 'LCBI 3 للمرضى عمر عام أو أقل' };
      if (cls === 'LCBI 2' && v.age_le1) return { ok: false, why: 'العمر عام أو أقل يتحسب LCBI 3 مش 2' };
      return { ok: true, why: 'مطابق ' + cls };
    }
    if (cls.indexOf('MBI') === 0) return v.mbi_criteria ? { ok: true, why: 'MBI-LCBI — الشروط التفصيلية متسجلة (معلّمة للمراجعة)' } : { ok: false, why: 'MBI-LCBI محتاج شروط المستوى (معلّمة للمراجعة)' };
    return { ok: false, why: 'اختار الفئة' };
  }

  function field(f, r) {
    var v = (r.v || {})[f.k];
    var h = '<label class="sf-f' + (f.ty === 'bool' ? ' sf-b' : '') + '">';
    if (f.ty === 'bool') {
      h += '<input type="checkbox" data-sfk="' + esc(f.k) + '"' + (v ? ' checked' : '') + '> <span>' + esc(f.t) + '</span>';
    } else if (f.ty === 'sel') {
      h += '<span class="sf-l">' + esc(f.t) + (f.req ? ' *' : '') + '</span><select data-sfk="' + esc(f.k) + '"><option value="">—</option>' +
        (f.opts || []).map(function (o) { return '<option' + (v === o ? ' selected' : '') + '>' + esc(o) + '</option>'; }).join('') + '</select>';
    } else {
      h += '<span class="sf-l">' + esc(f.t) + (f.req ? ' *' : '') + '</span><input type="' + (f.ty === 'date' ? 'date' : f.ty === 'num' ? 'number' : 'text') + '" data-sfk="' + esc(f.k) + '" value="' + esc(v == null ? '' : v) + '">';
    }
    if (f.rv) h += '<em class="sf-rv">' + esc(REVIEW) + ' — مرجع: NHSN/CDC</em>';
    else if (f.note) h += '<em class="sf-nt">' + esc(f.note) + '</em>';
    return h + '</label>';
  }

  function renderForm() {
    var r = cur(); if (!r) { st.view = 'list'; return renderList(); }
    var d = DEFS[r.kind];
    var vd = verdict(r);
    var h = '<div class="sf-wrap"><div class="sf-top"><button class="btn" type="button" data-sf="back">→ رجوع</button><b>' + esc(d.t) + '</b></div>' +
      '<div class="sf-src">' + esc(d.src) + '</div>';
    d.sections.forEach(function (s) {
      h += '<div class="card sf-sec"><div class="tr-bh">' + esc(s.t) + '</div>' + s.f.map(function (f) { return field(f, r); }).join('') + '</div>';
    });
    h += '<div class="card sf-res ' + (vd.ok ? 'ok' : 'no') + '"><b>' + (vd.ok ? '✓ مطابق' : '✗ مش مطابق') + '</b><span>' + esc(vd.why) + '</span></div>' +
      '<button class="btn btn-primary sf-save" type="button" data-sf="save">حفظ الحالة</button>' +
      '<div class="sf-note">العناصر المعلّمة «' + esc(REVIEW) + '» قيمها من NHSN/CDC، ومحتاجة مراجعة د. أحمد.</div></div>';
    return h;
  }

  function renderList() {
    var h = '<div class="sf-wrap"><div class="sf-top"><b>الترصد ٢٠٢٦ — ABUTI و LCBI</b></div>' +
      '<div class="sf-new"><button class="btn btn-primary" type="button" data-sf="new" data-k="abuti">حالة ABUTI جديدة</button>' +
      '<button class="btn btn-primary" type="button" data-sf="new" data-k="lcbi">حالة LCBI جديدة</button></div>';
    if (!data.rows.length) h += '<div class="hint">مفيش حالات مسجلة لسه.</div>';
    else {
      h += '<div class="card"><div class="tr-bh">الحالات المسجلة (' + data.rows.length + ')</div>';
      data.rows.slice().reverse().forEach(function (r) {
        var vd = verdict(r);
        h += '<button class="sf-row" type="button" data-sf="open" data-id="' + esc(r.id) + '"><span class="sf-k">' + (r.kind === 'abuti' ? 'ABUTI' : 'LCBI') + '</span>' +
          '<span>' + esc(r.v.patient || '—') + ' · ' + esc(r.v.unit || '—') + '</span><span class="sf-v ' + (vd.ok ? 'ok' : 'no') + '">' + (vd.ok ? 'مطابق' : 'مش مطابق') + '</span></button>';
      });
      h += '</div>';
    }
    return h + '</div>';
  }

  function render() { var root = $('sfRoot'); if (!root) return; root.innerHTML = st.view === 'form' ? renderForm() : renderList(); }

  function onInput(e) {
    var el = e.target.closest ? e.target.closest('[data-sfk]') : null;
    if (!el) return;
    var r = cur(); if (!r) return;
    var k = el.getAttribute('data-sfk');
    r.v[k] = el.type === 'checkbox' ? el.checked : el.value;
    r.at = new Date().toISOString();
    var res = document.querySelector('.sf-res');
    if (res) { var vd = verdict(r); res.className = 'card sf-res ' + (vd.ok ? 'ok' : 'no'); res.innerHTML = '<b>' + (vd.ok ? '✓ مطابق' : '✗ مش مطابق') + '</b><span>' + esc(vd.why) + '</span>'; }
  }
  function onClick(e) {
    var b = e.target.closest ? e.target.closest('[data-sf]') : null; if (!b) return;
    var a = b.getAttribute('data-sf');
    if (a === 'new') { st.kind = b.getAttribute('data-k'); st.id = uid(); data.rows.push({ id: st.id, kind: st.kind, date: today(), v: {}, at: new Date().toISOString() }); st.view = 'form'; render(); return; }
    if (a === 'open') { st.id = b.getAttribute('data-id'); st.view = 'form'; render(); return; }
    if (a === 'back') { st.view = 'list'; st.id = null; render(); return; }
    if (a === 'save') { save(); st.view = 'list'; st.id = null; render(); }
  }

  function open() { css(); load(); st.view = 'list'; st.id = null; var root = $('sfRoot'); if (!root) return; root.addEventListener('input', onInput); root.addEventListener('change', onInput); root.addEventListener('click', onClick); render(); }
  return { open: open, _verdict: verdict, _defs: DEFS };
})();
