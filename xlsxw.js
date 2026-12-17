/* IPC tracker — كاتب Excel (xlsx) مبسّط من غير أي مكتبة خارجية.
   بيبني ملف xlsx صالح (ZIP مخزّن بدون ضغط) بورقة أو أكتر، مع دعم:
   نص/رقم، عرض أعمدة، دمج خلايا، عنوان عريض، واتجاه الورقة من اليمين لليسار.
   الاستخدام: IPCXlsxW.build({ sheets: [ { name, cols, rows, merges, rtl } ] }) -> Blob */
window.IPCXlsxW = (function () {
  'use strict';

  /* ---------- CRC32 + ZIP (store) ---------- */
  var CRC = (function () {
    var t = new Int32Array(256);
    for (var n = 0; n < 256; n++) {
      var c = n;
      for (var k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      t[n] = c;
    }
    return t;
  })();
  function crc32(u8) {
    var c = -1;
    for (var i = 0; i < u8.length; i++) c = (c >>> 8) ^ CRC[(c ^ u8[i]) & 0xFF];
    return (c ^ -1) >>> 0;
  }
  function enc(s) { return new TextEncoder().encode(s); }

  function zip(files) {
    /* files: [{name, data:Uint8Array}] */
    var chunks = [], central = [], offset = 0;
    files.forEach(function (f) {
      var name = enc(f.name), data = f.data, crc = crc32(data);
      var lh = new Uint8Array(30 + name.length);
      var dv = new DataView(lh.buffer);
      dv.setUint32(0, 0x04034b50, true);
      dv.setUint16(4, 20, true); dv.setUint16(6, 0, true); dv.setUint16(8, 0, true);
      dv.setUint16(10, 0, true); dv.setUint16(12, 0, true);
      dv.setUint32(14, crc, true); dv.setUint32(18, data.length, true); dv.setUint32(22, data.length, true);
      dv.setUint16(26, name.length, true); dv.setUint16(28, 0, true);
      lh.set(name, 30);
      chunks.push(lh, data);

      var ch = new Uint8Array(46 + name.length);
      var cdv = new DataView(ch.buffer);
      cdv.setUint32(0, 0x02014b50, true);
      cdv.setUint16(4, 20, true); cdv.setUint16(6, 20, true);
      cdv.setUint16(8, 0, true); cdv.setUint16(10, 0, true);
      cdv.setUint16(12, 0, true); cdv.setUint16(14, 0, true);
      cdv.setUint32(16, crc, true); cdv.setUint32(20, data.length, true); cdv.setUint32(24, data.length, true);
      cdv.setUint16(28, name.length, true);
      cdv.setUint16(30, 0, true); cdv.setUint16(32, 0, true);
      cdv.setUint16(34, 0, true); cdv.setUint16(36, 0, true);
      cdv.setUint32(38, 0, true); cdv.setUint32(42, offset, true);
      ch.set(name, 46);
      central.push(ch);
      offset += lh.length + data.length;
    });
    var centralSize = central.reduce(function (a, c) { return a + c.length; }, 0);
    var end = new Uint8Array(22);
    var edv = new DataView(end.buffer);
    edv.setUint32(0, 0x06054b50, true);
    edv.setUint16(8, files.length, true); edv.setUint16(10, files.length, true);
    edv.setUint32(12, centralSize, true); edv.setUint32(16, offset, true);
    var all = chunks.concat(central, [end]);
    var total = all.reduce(function (a, c) { return a + c.length; }, 0);
    var out = new Uint8Array(total), pos = 0;
    all.forEach(function (c) { out.set(c, pos); pos += c.length; });
    return out;
  }

  /* ---------- أدوات XML ---------- */
  function xesc(s) {
    return String(s == null ? '' : s)
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function colName(n) { /* 1 -> A */
    var s = '';
    while (n > 0) { var m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); }
    return s;
  }

  function sheetXml(sh) {
    var rows = sh.rows || [];
    var cols = sh.cols || [];
    var merges = sh.merges || [];
    var maxCol = 0;
    rows.forEach(function (r) { if (r && r.length > maxCol) maxCol = r.length; });
    var x = [];
    x.push('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>');
    x.push('<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">');
    if (sh.rtl !== false) x.push('<sheetViews><sheetView workbookViewId="0" rightToLeft="1"/></sheetViews>');
    x.push('<sheetFormatPr defaultRowHeight="18"/>');
    if (cols.length) {
      x.push('<cols>');
      cols.forEach(function (c, i) {
        x.push('<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + (c.w || 12) + '" customWidth="1"/>');
      });
      x.push('</cols>');
    }
    x.push('<sheetData>');
    rows.forEach(function (row, ri) {
      if (!row) return;
      x.push('<row r="' + (ri + 1) + '"' + (row.h ? ' ht="' + row.h + '" customHeight="1"' : '') + '>');
      row.forEach(function (cell, ci) {
        if (cell == null) return;
        var v = (typeof cell === 'object') ? cell.v : cell;
        if (v == null || v === '') {
          if (typeof cell === 'object' && cell.b) {
            x.push('<c r="' + colName(ci + 1) + (ri + 1) + '" s="1"/>');
          }
          return;
        }
        var isNum = (typeof cell === 'object') ? (cell.t === 'n' || typeof v === 'number') : (typeof v === 'number');
        var style = (typeof cell === 'object' && cell.b) ? '1' : ((typeof cell === 'object' && cell.c) ? '2' : '0');
        if (isNum && isFinite(Number(v))) {
          x.push('<c r="' + colName(ci + 1) + (ri + 1) + '" s="' + style + '"><v>' + Number(v) + '</v></c>');
        } else {
          x.push('<c r="' + colName(ci + 1) + (ri + 1) + '" s="' + style + '" t="inlineStr"><is><t xml:space="preserve">' + xesc(v) + '</t></is></c>');
        }
      });
      x.push('</row>');
    });
    x.push('</sheetData>');
    if (merges.length) {
      x.push('<mergeCells count="' + merges.length + '">');
      merges.forEach(function (m) { x.push('<mergeCell ref="' + m + '"/>'); });
      x.push('</mergeCells>');
    }
    x.push('</worksheet>');
    return x.join('');
  }

  var STYLES = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
    '<fonts count="3">' +
    '<font><sz val="11"/><name val="Calibri"/></font>' +
    '<font><b/><sz val="11"/><name val="Calibri"/></font>' +
    '<font><sz val="11"/><name val="Calibri"/></font>' +
    '</fonts>' +
    '<fills count="3"><fill><patternFill patternType="none"/></fill>' +
    '<fill><patternFill patternType="gray125"/></fill>' +
    '<fill><patternFill patternType="solid"><fgColor rgb="FFD9E7E6"/><bgColor indexed="64"/></patternFill></fill></fills>' +
    '<borders count="2"><border/><border><left style="thin"><color rgb="FF9BB0AE"/></left><right style="thin"><color rgb="FF9BB0AE"/></right>' +
    '<top style="thin"><color rgb="FF9BB0AE"/></top><bottom style="thin"><color rgb="FF9BB0AE"/></bottom></border></borders>' +
    '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
    '<cellXfs count="3">' +
    '<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1" readingOrder="2"/></xf>' +
    '<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1" readingOrder="2"/></xf>' +
    '<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center" wrapText="1" readingOrder="2"/></xf>' +
    '</cellXfs>' +
    '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>' +
    '</styleSheet>';

  function build(spec) {
    var sheets = spec.sheets || [];
    var files = [];
    var ct = ['<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">',
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>',
      '<Default Extension="xml" ContentType="application/xml"/>',
      '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>',
      '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'];
    sheets.forEach(function (s, i) {
      ct.push('<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>');
    });
    ct.push('</Types>');
    files.push({ name: '[Content_Types].xml', data: enc(ct.join('')) });

    files.push({ name: '_rels/.rels', data: enc('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
      '</Relationships>') });

    var wb = ['<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
      '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>'];
    sheets.forEach(function (s, i) {
      wb.push('<sheet name="' + xesc((s.name || ('ورقة' + (i + 1))).slice(0, 31)) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>');
    });
    wb.push('</sheets></workbook>');
    files.push({ name: 'xl/workbook.xml', data: enc(wb.join('')) });

    var rels = ['<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'];
    sheets.forEach(function (s, i) {
      rels.push('<Relationship Id="rId' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>');
    });
    rels.push('<Relationship Id="rId' + (sheets.length + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>');
    rels.push('</Relationships>');
    files.push({ name: 'xl/_rels/workbook.xml.rels', data: enc(rels.join('')) });

    files.push({ name: 'xl/styles.xml', data: enc(STYLES) });
    sheets.forEach(function (s, i) {
      files.push({ name: 'xl/worksheets/sheet' + (i + 1) + '.xml', data: enc(sheetXml(s)) });
    });

    var bytes = zip(files);
    return new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }

  return { build: build, colName: colName };
})();
