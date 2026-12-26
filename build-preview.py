import io, re, sys, hashlib
src = io.open('/tmp/ipcwork/index.html', encoding='utf-8').read()
# كسر الكاش: بصمة على ملفات المعاينة عشان أي تعديل يظهر فورًا للمراجع
_h = hashlib.md5()
for _f in ('preview/theme.css', 'preview/theme.js', 'preview/demo.js'):
    _h.update(io.open('/tmp/ipcwork/' + _f, 'rb').read())
VER = _h.hexdigest()[:8]
s = src

# 1) base href + demo shim
s = s.replace('<meta charset="utf-8">',
  '<meta charset="utf-8">\n<base href="../">\n<script src="preview/demo.js?v=' + VER + '"></script>', 1)

# 2) theme css before </head>
s = s.replace('</head>',
  '<link rel="stylesheet" href="preview/theme.css?v=__VER__">\n</head>', 1)

s = re.sub(r'<link rel="stylesheet" href="\./rwd\.css[^>]*>\n', '', s)

# 3) preview banner inside the header wrap
s = s.replace('<div class="top">\n  <div class="wrap">',
  '<div class="top">\n  <div class="wrap">\n    <div class="pv-banner"><span class="pv-dot"></span><span><b>نسخة معاينة</b> — بيانات تجريبية · التصميم الجديد</span></div>', 1)

# 4) drop service worker registration in the preview
s = re.sub(r"if \('serviceWorker' in navigator\) \{\s*window\.addEventListener\('load', function \(\) \{ navigator\.serviceWorker\.register\('\./sw\.js'\)\.catch\(function \(\) \{\}\); \}\);\s*\}",
           "/* معاينة: الـservice worker متوقف */", s, count=1)

# 5) theme.js + guard before </body>
s = s.replace('</body>', '''<script src="preview/theme.js?v=__VER__"></script>
<script>
(function(){
  if (!window.__IPC_DEMO_BLOCKED) return;
  document.addEventListener('DOMContentLoaded', function(){
    var d = document.createElement('div');
    d.setAttribute('style','position:fixed;inset:0;z-index:99999;background:#0a4a37;color:#fff;display:flex;align-items:center;justify-content:center;padding:24px;text-align:center;font:600 15px/1.8 Cairo,Tahoma,sans-serif');
    d.textContent = 'المعاينة محتاجة متصفح حديث — افتحها من كروم أو سفاري.';
    document.body.appendChild(d);
  });
})();
</script>
</body>''', 1)

# 6) title
s = s.replace('<title>IPC tracker — متابعة مكافحة العدوى</title>',
              '<title>معاينة التصميم — IPC tracker</title>', 1)

s = s.replace('__VER__', VER)
io.open('/tmp/ipcwork/preview/index.html', 'w', encoding='utf-8').write(s)
print('wrote preview/index.html', len(s))
