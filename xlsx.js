/* IPC tracker — قارئ Excel مبسّط (xlsx) للاستخدام في المتصفح من غير أي مكتبة خارجية.
   بيقرأ أول ورقة في الملف ويرجّع صفوف نصية. ضغط deflate عبر DecompressionStream. */
window.IPCXlsx = (function () {
  'use strict';

  function u16(dv, o) { return dv.getUint16(o, true); }
  function u32(dv, o) { return dv.getUint32(o, true); }

  function findEOCD(dv) {
    var n = dv.byteLength;
    for (var i = n - 22; i >= 0 && i >= n - 66000; i--) if (u32(dv, i) === 0x06054b50) return i;
    return -1;
  }

  function entries(dv) {
    var eocd = findEOCD(dv);
    if (eocd < 0) throw new Error('الملف مش xlsx صالح');
    var count = u16(dv, eocd + 10), off = u32(dv, eocd + 16), out = {};
    for (var i = 0; i < count; i++) {
      if (u32(dv, off) !== 0x02014b50) break;
      var method = u16(dv, off + 10);
      var csize = u32(dv, off + 20);
      var nlen = u16(dv, off + 28), elen = u16(dv, off + 30), clen = u16(dv, off + 32);
      var lho = u32(dv, off + 42);
      var name = new TextDecoder('utf-8').decode(new Uint8Array(dv.buffer, dv.byteOffset + off + 46, nlen));
      out[name] = { method: method, csize: csize, lho: lho };
      off += 46 + nlen + elen + clen;
    }
    return out;
  }

  function rawBytes(dv, e) {
    var nlen = u16(dv, e.lho + 26), elen = u16(dv, e.lho + 28);
    var start = e.lho + 30 + nlen + elen;
    return new Uint8Array(dv.buffer, dv.byteOffset + start, e.csize);
  }

  function inflate(bytes) {
    if (typeof DecompressionStream === 'undefined') return Promise.reject(new Error('المتصفح مش بيدعم فك الضغط'));
    var ds = new DecompressionStream('deflate-raw');
    var stream = new Blob([bytes]).stream().pipeThrough(ds);
    return new Response(stream).arrayBuffer().then(function (b) { return new Uint8Array(b); });
  }

  function text(dv, e) {
    var bytes = rawBytes(dv, e);
    if (e.method === 0) return Promise.resolve(new TextDecoder('utf-8').decode(bytes));
    return inflate(bytes).then(function (u) { return new TextDecoder('utf-8').decode(u); });
  }

  function colIndex(ref) {
    var m = /^([A-Z]+)/.exec(ref || '');
    if (!m) return 0;
    var s = m[1], n = 0;
    for (var i = 0; i < s.length; i++) n = n * 26 + (s.charCodeAt(i) - 64);
    return n - 1;
  }

  function parseShared(xml) {
    var out = [];
    if (!xml) return out;
    var doc = new DOMParser().parseFromString(xml, 'application/xml');
    var sis = doc.getElementsByTagName('si');
    for (var i = 0; i < sis.length; i++) {
      var ts = sis[i].getElementsByTagName('t'), s = '';
      for (var j = 0; j < ts.length; j++) s += ts[j].textContent || '';
      out.push(s);
    }
    return out;
  }

  function parseSheet(xml, shared) {
    var doc = new DOMParser().parseFromString(xml, 'application/xml');
    var rowsEl = doc.getElementsByTagName('row'), rows = [];
    for (var i = 0; i < rowsEl.length; i++) {
      var cells = rowsEl[i].getElementsByTagName('c'), row = [];
      for (var j = 0; j < cells.length; j++) {
        var c = cells[j], idx = colIndex(c.getAttribute('r')), t = c.getAttribute('t'), val = '';
        if (t === 'inlineStr') {
          var is = c.getElementsByTagName('t');
          for (var k = 0; k < is.length; k++) val += is[k].textContent || '';
        } else {
          var v = c.getElementsByTagName('v')[0];
          if (v) {
            val = v.textContent || '';
            if (t === 's') val = shared[Number(val)] || '';
          }
        }
        while (row.length < idx) row.push('');
        row[idx] = val;
      }
      rows.push(row);
    }
    return rows;
  }

  return {
    read: function (file) {
      return file.arrayBuffer().then(function (buf) {
        var dv = new DataView(buf), ent = entries(dv);
        var sheetName = null;
        for (var k in ent) if (/^xl\/worksheets\/sheet1\.xml$/.test(k)) sheetName = k;
        if (!sheetName) { for (var k2 in ent) if (/^xl\/worksheets\//.test(k2)) { sheetName = k2; break; } }
        if (!sheetName) return Promise.reject(new Error('مفيش ورقة بيانات في الملف'));
        var pShared = ent['xl/sharedStrings.xml'] ? text(dv, ent['xl/sharedStrings.xml']) : Promise.resolve('');
        return Promise.all([pShared, text(dv, ent[sheetName])]).then(function (r) {
          return parseSheet(r[1], parseShared(r[0]));
        });
      });
    }
  };
})();
