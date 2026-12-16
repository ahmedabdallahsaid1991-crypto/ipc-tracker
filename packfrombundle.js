/* IPC tracker — يحسب نسب الحزم من «سجل الحزم لكل مريض» (bundlepat).
   المطابقة بين الحزمتين مبنية على عدد المعايير في الاستمارة المطبوعة، مش على اجتهاد:
     ssi (6 معايير)      → استمارة 8: عمليات جراحية (6 عناصر، وضع dev)
     cauti — الكتلة 0 (7) → استمارة 5: قسطرة بولية — التركيب (7 عناصر، وضع dev)
     cauti — الكتلة 1 (6) → استمارة 6: قسطرة بولية — العناية (6 عناصر، وضع care)
     vap (6 معايير)      → استمارة 7: التنفس الصناعي (6 عناصر، وضع care)
   القسطرة المركزية (3 و4) ملهاش مصدر في السجل، فتفضل إدخال يدوي.

   الحساب:
     dev  → الملاحظة = عدد المرضى · الملتزم بالعنصر = مرضى اتسجل لهم العنصر في يوم واحد على الأقل
            الحزمة كاملة = مرضى اتسجلت لهم كل العناصر.
     care → أيام الملاحظة = مجموع أيام كل مريض (الأيام اللي فيها أي تسجيل في الكتلة)
            أيام التزام العنصر = مجموع الأيام اللي اتسجل فيها العنصر
            الحزمة كاملة = الأيام اللي اتسجلت فيها كل عناصر الكتلة
            90%+ = المرضى اللي نسبة التزامهم بالعنصر ≥ 90% من أيامهم. */
window.IPCPackFromBundle = (function () {
  'use strict';

  /* formId → {type, block, mode, n} */
  var MAP = {
    f8: { type: 'ssi', block: 0, mode: 'dev', n: 6 },
    f5: { type: 'cauti', block: 0, mode: 'dev', n: 7 },
    f6: { type: 'cauti', block: 1, mode: 'care', n: 6 },
    f7: { type: 'vap', block: 0, mode: 'care', n: 6 }
  };

  function recs() {
    try {
      var d = window.IPCStore && IPCStore.getBlob ? IPCStore.getBlob('bundlepat') : null;
      return (d && Array.isArray(d.recs)) ? d.recs : [];
    } catch (e) { return []; }
  }

  /* يفك مفاتيح العلامات لنوع وكتلة ويوم: "block:crit:day" */
  function marksOf(r, block) {
    var out = {}, days = {};
    var m = r && r.marks ? r.marks : {};
    Object.keys(m).forEach(function (k) {
      if (!m[k]) return;
      var p = String(k).split(':');
      if (p.length < 3) return;
      var b = Number(p[0]), c = Number(p[1]), d = Number(p[2]);
      if (b !== block || !isFinite(c) || !d) return;
      (out[c] = out[c] || {})[d] = 1;
      days[d] = 1;
    });
    return { crit: out, days: Object.keys(days).map(Number) };
  }

  function compute() {
    var list = recs(), out = {};
    Object.keys(MAP).forEach(function (fid) {
      var spec = MAP[fid];
      var byDept = {};
      list.forEach(function (r) {
        if (!r || r.type !== spec.type) return;
        var dept = String(r.dept || '').trim() || 'بدون قسم';
        (byDept[dept] = byDept[dept] || []).push(r);
      });
      var rows = [];
      Object.keys(byDept).forEach(function (dept) {
        var rs = byDept[dept];
        if (spec.mode === 'dev') {
          var b = [], all = 0, a = rs.length;
          for (var i = 0; i < spec.n; i++) b.push(0);
          rs.forEach(function (r) {
            var mk = marksOf(r, spec.block).crit, hitAll = true;
            for (var j = 0; j < spec.n; j++) {
              if (mk[j]) b[j]++; else hitAll = false;
            }
            if (hitAll) all++;
          });
          rows.push({ dept: dept, a: a, b: b, all: all, auto: true, src: 'bundlepat' });
        } else {
          var daysTotal = 0, allD = 0, d = [], b90 = [], devs = 0;
          for (var q = 0; q < spec.n; q++) { d.push(0); b90.push(0); }
          rs.forEach(function (r) {
            var mk = marksOf(r, spec.block);
            var nd = mk.days.length;
            if (!nd) return;
            devs++; daysTotal += nd;
            for (var j2 = 0; j2 < spec.n; j2++) {
              var cd = mk.crit[j2] ? Object.keys(mk.crit[j2]).length : 0;
              d[j2] += cd;
              if (cd / nd >= 0.9) b90[j2]++;
            }
            /* الحزمة كاملة = الأيام اللي اتسجلت فيها كل العناصر */
            mk.days.forEach(function (day) {
              var ok = true;
              for (var j3 = 0; j3 < spec.n; j3++) {
                if (!(mk.crit[j3] && mk.crit[j3][day])) { ok = false; break; }
              }
              if (ok) allD++;
            });
          });
          rows.push({ dept: dept, days: daysTotal, d: d, allD: allD, devs: devs, b90: b90, auto: true, src: 'bundlepat' });
        }
      });
      out[fid] = rows;
    });
    return out;
  }

  /* بيحط الصفوف المحسوبة في مخزن packrates، ويستبدل الصفوف المحسوبة القديمة بس */
  function merge(targetRows) {
    var calc = compute(), added = 0, removed = 0;
    Object.keys(MAP).forEach(function (fid) {
      var list = (targetRows && targetRows[fid]) || [];
      var kept = list.filter(function (r) { if (r && r.auto) { removed++; return false; } return true; });
      var add = (calc[fid] || []).slice();
      added += add.length;
      targetRows[fid] = kept.concat(add);
    });
    return { added: added, removed: removed, forms: Object.keys(MAP) };
  }

  return { compute: compute, merge: merge, map: MAP };
})();
