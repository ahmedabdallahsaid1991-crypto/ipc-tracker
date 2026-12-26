import io, re, hashlib
src = io.open('/tmp/ipcwork/index.html', encoding='utf-8').read()
h = hashlib.md5()
for f in ('rwd.css', 'preview/demo.js'):
    h.update(io.open('/tmp/ipcwork/' + f, 'rb').read())
VER = h.hexdigest()[:8]
s = src

s = s.replace('<meta charset="utf-8">',
  '<meta charset="utf-8">\n<base href="../">\n<script src="preview/demo.js?v=__VER__"></script>', 1)
s = re.sub(r'<link rel="stylesheet" href="\./rwd\.css[^>]*>\n', '', s)
s = s.replace('</head>',
  '<link rel="stylesheet" href="rwd.css?v=__VER__">\n</head>', 1)
s = s.replace('<div class="top">\n  <div class="wrap">',
  '<div class="top">\n  <div class="wrap">\n    <div class="pv-banner"><span class="pv-dot"></span><span><b>نسخة معاينة</b> — بيانات تجريبية · نفس التصميم الحالي مع تحسين التوافق</span></div>', 1)
s = re.sub(r"if \('serviceWorker' in navigator\) \{\s*window\.addEventListener\('load', function \(\) \{ navigator\.serviceWorker\.register\('\./sw\.js'\)\.catch\(function \(\) \{\}\); \}\);\s*\}",
           "/* معاينة: الـservice worker متوقف */", s, count=1)
s = s.replace('</body>', '''<script>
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
s = s.replace('<title>IPC tracker — متابعة مكافحة العدوى</title>',
              '<title>معاينة التوافق — IPC tracker</title>', 1)
s = s.replace('__VER__', VER)
io.open('/tmp/ipcwork/preview-rwd/index.html', 'w', encoding='utf-8').write(s)
print('wrote preview-rwd/index.html', len(s))
