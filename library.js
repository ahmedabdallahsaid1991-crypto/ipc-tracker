/* IPC tracker — «المكتبة»: الدليل القومي، العروض التدريبية، السياسات، ومراجع WHO/CDC العربية.
   كل الروابط اتفحصت واحدة واحدة قبل ما تدخل (الحجم وعدد الصفحات مكتوبين من الملف نفسه).
   الروابط بتفتح في تاب جديد؛ مفيش أي ملف PDF كبير محفوظ جوه التطبيق. */
window.IPCLibrary = (function () {
  'use strict';

  var ITEMS = [
  {
    "g": "الدليل القومي",
    "n": "الحزم الوقائية",
    "s2": "المصدر: الخطة التنفيذية لمكافحة المقاومة لمضادات الميكروبات 2023 — منع ومكافحة العدوى (وزارة الصحة والسكان — الإدارة العامة لمكافحة العدوى)",
    "t": "PDF",
    "s": "688 كيلوبايت",
    "p": 22,
    "u": "./refs/bundles-prevention-2023.pdf"
  },
  {
    "g": "الدليل القومي",
    "n": "الدليل القومي لمكافحة العدوى 2020 — الجزء الأول",
    "t": "PDF",
    "s": "13.00 ميجا",
    "p": 315,
    "u": "https://drive.google.com/file/d/1hE7pcm7VRw0V0twkfkn08wYR0m2aJGeR/view"
  },
  {
    "g": "الدليل القومي",
    "n": "الدليل القومي لمكافحة العدوى 2020 — الجزء الثاني",
    "t": "PDF",
    "s": "7.65 ميجا",
    "p": 354,
    "u": "https://drive.google.com/file/d/1QU5L9K_V4iFt9JlCsXuiCWZDq20vVei1/view"
  },
  {
    "g": "العروض",
    "n": "IPC Masterclass 2026-2027 — محتوى البرنامج واليوم التدريبي الأول",
    "s2": "المصدر: وزارة الصحة والسكان — الإدارة العامة لمكافحة العدوى · البرنامج التدريبي لفرق مكافحة العدوى في مستشفيات الوزارة: محتوى الأيام الخمسة وأجندتها والامتحان القبلي، ثم اليوم الأول: مقدمة مكافحة العدوى والمقاومة والاستخدام الرشيد، فريق مكافحة العدوى، سلسلة انتقال العدوى، نظافة الأيدي، والوقايات الشخصية",
    "t": "PDF",
    "s": "4.63 ميجا",
    "p": 90,
    "u": "./refs/ipc-masterclass-2026-27-part1.pdf"
  },
  {
    "g": "العروض",
    "n": "IPC Masterclass 2026-2027 — من اليوم التدريبي الثاني",
    "s2": "المصدر: وزارة الصحة والسكان — الإدارة العامة لمكافحة العدوى · تكملة البرنامج: إعادة معالجة الأدوات والتعقيم والتحقق منه، سحب العينات الميكروبية ونقلها، ضوابط عمل الفريق الصحي حسب المرض، والإجراءات بعد التعرض",
    "t": "PDF",
    "s": "4.72 ميجا",
    "p": 94,
    "u": "./refs/ipc-masterclass-2026-27-part2.pdf"
  },
  {
    "g": "العروض",
    "n": "اساليب العمل",
    "t": "PPSX",
    "s": "1.74 ميجا",
    "p": null,
    "u": "https://drive.google.com/file/d/1Ycc7n4oPOMYPNQXljR9_JCs6UW1ckhlA/view",
    "hidden": true,
    "dup_of": "./refs/moh-ipc-work-practices.pdf"
  },
  {
    "g": "العروض",
    "n": "مكافحة العدوي في بنك الدم.pptx",
    "t": "PPTX",
    "s": "3.92 ميجا",
    "p": null,
    "u": "https://docs.google.com/presentation/d/1YPKWePU9OAIA4jKIJCVQtzaZRxo14jw0/edit"
  },
  {
    "g": "العروض",
    "n": "ppp 2 الواقيات الشخصية.pptx",
    "t": "PPTX",
    "s": "3.32 ميجا",
    "p": null,
    "u": "https://docs.google.com/presentation/d/1Czwm96SBcfId-oQddFcBu7GkXBoaw4Ea/edit",
    "hidden": true,
    "dup_of": "./refs/moh-ipc-ppe.pdf"
  },
  {
    "g": "العروض",
    "n": "ppp 1 غسل الأيدي.pptx",
    "t": "PPTX",
    "s": "1.86 ميجا",
    "p": null,
    "u": "https://docs.google.com/presentation/d/1jm-jtomHYlGgVY8DNeNcxKA4ZcoIkZZd/edit",
    "hidden": true,
    "dup_of": "./refs/moh-ipc-harm-hh.pdf"
  },
  {
    "g": "العروض",
    "n": "Task D -نظافة وتطهير اليدين-مقدمة-A.S.up-Fin31-3-2016.ppt",
    "t": "PPT",
    "s": "0.54 ميجا",
    "p": null,
    "u": "https://docs.google.com/presentation/d/1X7Y3kNtzIV5NWt9h-QMJbkO29zyULXIU/edit"
  },
  {
    "g": "العروض",
    "n": "مكافحة العدوى محاضرة االتمريض سؤال واجابة2.pptx",
    "t": "PPTX",
    "s": "0.99 ميجا",
    "p": null,
    "u": "https://docs.google.com/presentation/d/1oEX5e7NIxwMHGMO5U3zk5i7wrqxAtEUZ/edit"
  },
  {
    "g": "العروض",
    "n": "ppp 4 إعادة معالجة التنظيف.ppt",
    "t": "PPT",
    "s": "1.19 ميجا",
    "p": null,
    "u": "https://docs.google.com/presentation/d/1wFXCZRAdbYUNFHelfVOYJEcYwlGSwKUE/edit",
    "hidden": true,
    "dup_of": "./refs/moh-ipc-cssd-cleaning.pdf"
  },
  {
    "g": "العروض",
    "n": "Antimicrobial  resistance  AMR.pptx",
    "t": "PPTX",
    "s": "4.19 ميجا",
    "p": null,
    "u": "https://docs.google.com/presentation/d/1Sa3WmjgOxsjrAkrZqPIraIH3-oEPjxnd/edit"
  },
  {
    "g": "العروض",
    "n": "ppp 3- 2020  الإحتياطات الصحية التنفسية وآداب السعال.ppt",
    "t": "PPT",
    "s": "0.84 ميجا",
    "p": null,
    "u": "https://docs.google.com/presentation/d/1-k3kW4I1dCbxXppbwpHNNzpi1s3gMBsy/edit",
    "hidden": true,
    "dup_of": "./refs/moh-ipc-respiratory.pdf"
  },
  {
    "g": "العروض",
    "n": "ppp 7 إعادة معالجة الأسطح  البيئية.ppt",
    "t": "PPT",
    "s": "0.83 ميجا",
    "p": null,
    "u": "https://docs.google.com/presentation/d/1wUqesN6NxQS2w8VCWYvrIZ7w9ta9jIGH/edit",
    "hidden": true,
    "dup_of": "./refs/moh-ipc-surfaces.pdf"
  },
  {
    "g": "العروض",
    "n": "Task A - نظرة عامة على أساليب وتطبيقات  العمل - Etman Style - Copy.ppt",
    "t": "PPT",
    "s": "1.70 ميجا",
    "p": null,
    "u": "https://docs.google.com/presentation/d/1mVIBYagIHDeJF013PYAyVwvTCO7IJgj0/edit",
    "hidden": true,
    "dup_of": "./refs/moh-ipc-work-practices.pdf"
  },
  {
    "g": "العروض",
    "n": "لمكافحة العدوى محاضرة الأمتياز.pptx",
    "t": "PPTX",
    "s": "0.52 ميجا",
    "p": null,
    "u": "https://docs.google.com/presentation/d/1tgDDKuxFQp57rmgamfuzuJa0fz7lWr5K/edit"
  },
  {
    "g": "العروض",
    "n": "Task B -انتقال العدوى في المنشآت الصحية- A.S.up.ppt",
    "t": "PPT",
    "s": "0.39 ميجا",
    "p": null,
    "u": "https://docs.google.com/presentation/d/1NS520pI6uqo5cVaLEIjd7qtODpv8YDIB/edit"
  },
  {
    "g": "العروض",
    "n": "ppp 5 التطهير.ppt",
    "t": "PPT",
    "s": "0.93 ميجا",
    "p": null,
    "u": "https://docs.google.com/presentation/d/1gdCIPAj60y8bcmVcY8SI1slgqbVjSkDf/edit",
    "hidden": true,
    "dup_of": "./refs/moh-ipc-disinfection.pdf"
  },
  {
    "g": "العروض",
    "hidden": true,
    "n": "L3 الحزم الوقائية لمنع العدوى.pptx",
    "t": "PPTX",
    "s": "1.03 ميجا",
    "p": null,
    "u": "https://docs.google.com/presentation/d/1PEzlX88zBk0gNmleRt7fge72RieTkZIT/edit"
  },
  {
    "g": "العروض",
    "n": "الاحتياطات القياسية المجمعة.ppt",
    "t": "PPT",
    "s": "8.17 ميجا",
    "p": null,
    "u": "https://docs.google.com/presentation/d/1YXBpO8OAPLkQ8cW05V8x7pWgrxyfz4E3/edit"
  },
  {
    "g": "العروض",
    "n": "Infection-contr3yyol-in-ICU.pptx",
    "t": "PPTX",
    "s": "24.30 ميجا",
    "p": null,
    "u": "https://docs.google.com/presentation/d/1oGGnGIfGMWAJfxBJex1iUG2P-2jn6cHy/edit"
  },
  {
    "g": "العروض",
    "n": "Infection control.pptx",
    "t": "PPTX",
    "s": "1.10 ميجا",
    "p": null,
    "u": "https://docs.google.com/presentation/d/139HtJVdTmICV5VrKKNbQMbYhtfUBVRZ2/edit"
  },
  {
    "g": "العروض",
    "n": "2- معالجة الالات تنظيف.ppsx",
    "t": "PPSX",
    "s": "2.36 ميجا",
    "p": null,
    "u": "https://drive.google.com/file/d/11XUVaaw7I7bDVcezjuL--nGxuaA7wXtW/view",
    "hidden": true,
    "dup_of": "./refs/moh-ipc-cssd-cleaning.pdf"
  },
  {
    "g": "العروض",
    "n": "4- معالجة الالات تعقييم.ppsx",
    "t": "PPSX",
    "s": "4.72 ميجا",
    "p": null,
    "u": "https://drive.google.com/file/d/1-M3LjXQ2OY7X7u-E4bAvjpe8M7ZMkXkm/view",
    "hidden": true,
    "dup_of": "./refs/moh-ipc-sterilization.pdf"
  },
  {
    "g": "العروض",
    "n": "5- معالجة الالات تصميم القسم.ppsx",
    "t": "PPSX",
    "s": "1.96 ميجا",
    "p": null,
    "u": "https://drive.google.com/file/d/17IxzS30nRjL4yE2XzoOOJhuMw3aa3bcg/view",
    "hidden": true,
    "dup_of": "./refs/moh-ipc-cssd-cleaning.pdf"
  },
  {
    "g": "العروض",
    "n": "3-معالجة الالات تطهير.ppsx",
    "t": "PPSX",
    "s": "0.99 ميجا",
    "p": null,
    "u": "https://drive.google.com/file/d/12m6vQ5ZUT0qfEFTAWSU3o941tp0CrH9D/view",
    "hidden": true,
    "dup_of": "./refs/moh-ipc-disinfection.pdf"
  },
  {
    "g": "العروض",
    "n": "9-نظافة البئة دار الطب.ppsx",
    "t": "PPSX",
    "s": "7.73 ميجا",
    "p": null,
    "u": "https://drive.google.com/file/d/1nVbNMPlIehPcj7PHX_35xLsa2M1_2yWO/view",
    "hidden": true,
    "dup_of": "./refs/moh-ipc-surfaces.pdf"
  },
  {
    "g": "العروض",
    "n": "8- التعامل مع المنسوجات.ppsx",
    "t": "PPSX",
    "s": "4.24 ميجا",
    "p": null,
    "u": "https://drive.google.com/file/d/1RuMWYDcQfx8YlHGgsICUf0sQXk381DwA/view",
    "hidden": true,
    "dup_of": "./refs/moh-ipc-textiles.pdf"
  },
  {
    "g": "العروض",
    "n": "6- الحقن الامن.ppsx",
    "t": "PPSX",
    "s": "1.76 ميجا",
    "p": null,
    "u": "https://drive.google.com/file/d/1RKhdGxD169Tgcy0cVU0o8-hLRDGTHIlr/view",
    "hidden": true,
    "dup_of": "./refs/moh-ipc-safe-injection.pdf"
  },
  {
    "g": "العروض",
    "n": "3- الواقيات الشخصية.ppsx",
    "t": "PPSX",
    "s": "3.14 ميجا",
    "p": null,
    "u": "https://drive.google.com/file/d/10YgzuGf306hYllukw7WcszukQ1ZHb8PY/view",
    "hidden": true,
    "dup_of": "./refs/moh-ipc-ppe.pdf"
  },
  {
    "g": "العروض",
    "n": "2- نظافة و تطهيرالدين.ppsx",
    "t": "PPSX",
    "s": "3.07 ميجا",
    "p": null,
    "u": "https://drive.google.com/file/d/1cMOFLiaxcu3Z8iWlfuS86DJTPqrrM-_r/view",
    "hidden": true,
    "dup_of": "./refs/moh-ipc-harm-hh.pdf"
  },
  {
    "g": "العروض",
    "n": "HIV Basics .pptx",
    "t": "PPTX",
    "s": "5.10 ميجا",
    "p": null,
    "u": "https://docs.google.com/presentation/d/1jd_kexsK1f3I9JDt7KwtbQSFME4N0POf/edit"
  },
  {
    "g": "العروض",
    "n": "KPIs.pptx",
    "t": "PPTX",
    "s": "3.31 ميجا",
    "p": null,
    "u": "https://docs.google.com/presentation/d/1tUMhgfO2lzcUjL7V8tI4YL4Bfwbavme3/edit"
  },
  {
    "g": "العروض",
    "n": "1-اهمية مكافحة العدوى دار الطب.ppsx",
    "t": "PPSX",
    "s": "2.28 ميجا",
    "p": null,
    "u": "https://drive.google.com/file/d/1MdoaydVTZigxJd0-XV0nL7z_RKHh5D3q/view",
    "hidden": true,
    "dup_of": "./refs/moh-ipc-harm-hh.pdf"
  },
  {
    "g": "العروض",
    "n": "1- معالجة الالات تعريفات.ppsx",
    "t": "PPSX",
    "s": "4.26 ميجا",
    "p": null,
    "u": "https://drive.google.com/file/d/1canG9lGPLUwhVeA5S-LeQ3vTEkht66xY/view",
    "hidden": true,
    "dup_of": "./refs/moh-ipc-cssd-cleaning.pdf"
  },
  {
    "g": "العروض",
    "n": "Catheter Associated Urinary Tract Infection 15-11-2021.pptx",
    "t": "PPTX",
    "s": "6.70 ميجا",
    "p": null,
    "u": "https://docs.google.com/presentation/d/17cUAkCT5Ee7EuHyZg4nSGws0OeIshRTV/edit"
  },
  {
    "g": "WHO",
    "n": "اللحظات الخمس لنظافة اليدين (ملصق رسمي)",
    "t": "PDF",
    "s": "484 كيلوبايت",
    "p": 1,
    "u": "https://cdn.who.int/media/docs/default-source/integrated-health-services-(ihs)/infection-prevention-and-control/5_moments_poster_arabic.pdf?sfvrsn=83e2fb0e_21"
  },
  {
    "g": "WHO",
    "n": "إطار تقييم مكافحة العدوى على مستوى المنشآت (IPCAF) — عربي",
    "t": "PDF",
    "s": "632 كيلوبايت",
    "p": 15,
    "u": "https://cdn.who.int/media/docs/default-source/integrated-health-services-(ihs)/hand-hygiene/tools/iran/ipcaf-arabic.pdf?sfvrsn=785ec6f2_2"
  },
  {
    "g": "WHO",
    "n": "الوقاية من العدوى ومكافحتها — المكتب الإقليمي لشرق المتوسط",
    "t": "PDF",
    "s": "2.58 ميجا",
    "p": 8,
    "u": "https://www.emro.who.int/images/stories/csr/infection-prevention-control-arabic.pdf"
  },
  {
    "g": "WHO",
    "n": "الوقاية من العدوى ومكافحتها أثناء رعاية حالات كوفيد-19 — إرشادات مبدئية",
    "t": "PDF",
    "s": "600 كيلوبايت",
    "p": 18,
    "u": "https://iris.who.int/bitstreams/de812869-b7c9-44d6-89ab-277c2ae08ded/download"
  },
  {
    "g": "CDC",
    "n": "توقف عن نشر الجراثيم — آداب السعال (ملصق)",
    "t": "PDF",
    "s": "62 كيلوبايت",
    "p": 2,
    "u": "https://portugues.cdc.gov/flu-resources/media/pdfs/2024/08/covercough_school8-5x11_keyed_Arabic.pdf"
  },
  {
    "g": "CDC",
    "n": "اصنع محلول غسل اليدين (ملصق)",
    "t": "PDF",
    "s": "528 كيلوبايت",
    "p": 1,
    "u": "https://portugues.cdc.gov/global-water-sanitation-hygiene/media/pdfs/327976-D_HandWashingSolution_ARABIC_508.pdf"
  },
  {
    "g": "العروض",
    "n": "الأضرار الناجمة عن انتشار العدوى والاحتياطات القياسية ونظافة اليدين",
    "s2": "المصدر: وزارة الصحة والسكان — قطاع الطب الوقائي والصحة العامة، الإدارة المركزية للصحة العامة، الإدارة العامة لمكافحة العدوى · مقدمة مكافحة العدوى وأضرار العدوى والاستراتيجية القومية، مصادر وطرق الانتقال، الاحتياطات القياسية، ونظافة اليدين: الغسل والدلك والمطهرات والغسل الجراحي وأحواض الوحدة",
    "t": "PDF",
    "s": "1.86 ميجا",
    "p": 40,
    "u": "./refs/moh-ipc-harm-hh.pdf"
  },
  {
    "g": "العروض",
    "n": "أدوات الوقاية الشخصية وتقييم المخاطر",
    "s2": "المصدر: وزارة الصحة والسكان — قطاع الطب الوقائي والصحة العامة، الإدارة المركزية للصحة العامة، الإدارة العامة لمكافحة العدوى · تقييم المخاطر قبل اختيار الواقيات، أغطية الرأس، القفازات وأنواعها واستخداماتها، حماية الوجه والعينين، الأقنعة الجراحية وعالية الكفاءة واختبار الملاءمة، العباءات والمرايل وواقيات القدم، وترتيب الارتداء والخلع",
    "t": "PDF",
    "s": "1.71 ميجا",
    "p": 34,
    "u": "./refs/moh-ipc-ppe.pdf"
  },
  {
    "g": "العروض",
    "n": "إعادة معالجة الآلات — تصميم قسم خدمات التعقيم والتنظيف",
    "s2": "المصدر: وزارة الصحة والسكان — قطاع الطب الوقائي والصحة العامة، الإدارة المركزية للصحة العامة، الإدارة العامة لمكافحة العدوى · تصميم القسم وتخطيطه ووظائفه وموقعه، دورة إزالة التلوث، تصنيف سبولدينج، مقاومة الميكروبات، التنظيف اليدوي وماكينات الغسيل والتطهير والموجات فوق الصوتية، والتحقق من فعالية التنظيف",
    "t": "PDF",
    "s": "0.81 ميجا",
    "p": 28,
    "u": "./refs/moh-ipc-cssd-cleaning.pdf"
  },
  {
    "g": "العروض",
    "n": "إعادة معالجة الآلات — التطهير ومستوياته",
    "s2": "المصدر: وزارة الصحة والسكان — قطاع الطب الوقائي والصحة العامة، الإدارة المركزية للصحة العامة، الإدارة العامة لمكافحة العدوى · مستويات إعادة المعالجة وتعريفاتها، التطهير بالغليان، العوامل المؤثرة على المطهرات، الجلوترالدهيد وفوق أكسيد الهيدروجين والأورثوفثالدهيد، التعقيم الكيميائي، والبريونات",
    "t": "PDF",
    "s": "0.56 ميجا",
    "p": 19,
    "u": "./refs/moh-ipc-disinfection.pdf"
  },
  {
    "g": "العروض",
    "n": "إعادة معالجة الآلات — التعقيم",
    "s2": "المصدر: وزارة الصحة والسكان — قطاع الطب الوقائي والصحة العامة، الإدارة المركزية للصحة العامة، الإدارة العامة لمكافحة العدوى · تعريف التعقيم وطرقه، البخار وأنواع الأوتوكلاف وأزمنة التعقيم، الحرارة الجافة، فترة التخزين وشروط منطقة التخزين، أكسيد الإيثيلين، بلازما فوق أكسيد الهيدروجين، والتعقيم الكيميائي",
    "t": "PDF",
    "s": "0.89 ميجا",
    "p": 25,
    "u": "./refs/moh-ipc-sterilization.pdf"
  },
  {
    "g": "العروض",
    "n": "مراقبة فعالية التعقيم — مؤشرات عملية التعقيم",
    "s2": "المصدر: وزارة الصحة والسكان — قطاع الطب الوقائي والصحة العامة، الإدارة المركزية للصحة العامة، الإدارة العامة لمكافحة العدوى · جودة البخار، المؤشرات الفيزيائية والكيميائية بفئاتها الستة، اختبار بويديك، المؤشرات البيولوجية وأنواع الحويصلات والحضن والقراءة السريعة، ودواعي الاستخدام",
    "t": "PDF",
    "s": "1.18 ميجا",
    "p": 30,
    "u": "./refs/moh-ipc-sterilization-monitoring.pdf"
  },
  {
    "g": "العروض",
    "n": "التعامل مع المنسوجات",
    "s2": "المصدر: وزارة الصحة والسكان — قطاع الطب الوقائي والصحة العامة، الإدارة المركزية للصحة العامة، الإدارة العامة لمكافحة العدوى · جمع ونقل المنسوجات الملوثة وأكياس الغسيل، الفرز والغسيل والتجفيف والتخزين، المراتب والوسادات، وشروط المغسلة المركزية",
    "t": "PDF",
    "s": "0.60 ميجا",
    "p": 13,
    "u": "./refs/moh-ipc-textiles.pdf"
  },
  {
    "g": "العروض",
    "n": "إعادة معالجة الأسطح ونظافة البيئة",
    "s2": "المصدر: وزارة الصحة والسكان — قطاع الطب الوقائي والصحة العامة، الإدارة المركزية للصحة العامة، الإدارة العامة لمكافحة العدوى · مستويات النظافة لكل منطقة، أساسيات التنظيف وطرقه ومواده وأدواته، العاملون وواقياتهم، جداول التنظيف، الانسكابات، الهيبوكلوريتات والفينولات، الميكروبات ذات الطبيعة الخاصة، والأساليب غير الفعالة",
    "t": "PDF",
    "s": "0.72 ميجا",
    "p": 32,
    "u": "./refs/moh-ipc-surfaces.pdf"
  },
  {
    "g": "العروض",
    "n": "مكافحة العدوى في قسم الغسيل الكلوي",
    "s2": "المصدر: وزارة الصحة والسكان — قطاع الطب الوقائي والصحة العامة، الإدارة المركزية للصحة العامة، الإدارة العامة لمكافحة العدوى · الغسيل الدموي والبريتوني ومكونات الكلية الصناعية، عوامل الخطورة، مصادر وطرق الانتقال، تصميم الوحدة والعزل، معالجة المياه ومراقبة جودتها، إجراءات التوصيل والفصل، إعداد الأدوية، المخلفات، الفحوصات الإجبارية في مصر، التعامل مع HBV وHCV وHDV، التطعيمات، الترصد والتدريب",
    "t": "PDF",
    "s": "1.33 ميجا",
    "p": 55,
    "u": "./refs/moh-ipc-hemodialysis.pdf"
  },
  {
    "g": "العروض",
    "n": "مكافحة العدوى داخل وحدات المناظير المرنة",
    "s2": "المصدر: وزارة الصحة والسكان — قطاع الطب الوقائي والصحة العامة، الإدارة المركزية للصحة العامة، الإدارة العامة لمكافحة العدوى · أنواع المناظير والملحقات، أسباب انتقال العدوى والميكروبات الخارجية، تصميم الوحدة والتهوية، مراحل إعادة المعالجة، ملحقات المنظار ووعاء الماء، مقارنة مطهرات المناظير والمواد الممنوعة، التسجيل والتوثيق وحد القبول، والتوصيات التشغيلية",
    "t": "PDF",
    "s": "1.31 ميجا",
    "p": 40,
    "u": "./refs/moh-ipc-endoscopy.pdf"
  },
  {
    "g": "العروض",
    "n": "مكافحة العدوى في قسم الأسنان",
    "s2": "المصدر: وزارة الصحة والسكان — قطاع الطب الوقائي والصحة العامة، الإدارة المركزية للصحة العامة، الإدارة العامة لمكافحة العدوى · الميكروبات وطرق الانتقال، مستويات نظافة الأيدي، القفازات والواقيات والحاجز المطاطي، إجراءات ما قبل وأثناء وبعد العلاج، الأدوات الحادة، سبولدينج وإعادة معالجة الأدوات، خطوط المياه والأدوات وحيدة الاستخدام، الأسنان المستخرجة والعينات والنفايات، البيئة والتصميم والمعمل وأشعة الأسنان",
    "t": "PDF",
    "s": "1.03 ميجا",
    "p": 29,
    "u": "./refs/moh-ipc-dental.pdf"
  },
  {
    "g": "العروض",
    "n": "مكافحة العدوى داخل غرف العمليات",
    "s2": "المصدر: وزارة الصحة والسكان — قطاع الطب الوقائي والصحة العامة، الإدارة المركزية للصحة العامة، الإدارة العامة لمكافحة العدوى · عدوى موضع الجراحة ومصادرها، موقع الجناح وتصميمه ومناطقه، التهوية واختبار الدخان، نظافة البيئة والانسكابات، حجم الجرعة المعدية، وقاية موضع الجراحة (المريض والعملية)، إعداد الجلد والمجال المعقم والواقيات، الحالات الملوثة والتخدير والعناية بالجروح، والصيانة",
    "t": "PDF",
    "s": "1.17 ميجا",
    "p": 38,
    "u": "./refs/moh-ipc-operating-rooms.pdf"
  },
  {
    "g": "العروض",
    "n": "مكافحة العدوى في قسم الرعاية المركزة",
    "s2": "المصدر: وزارة الصحة والسكان — قطاع الطب الوقائي والصحة العامة، الإدارة المركزية للصحة العامة، الإدارة العامة لمكافحة العدوى · عوامل الخطورة، مصادر وطرق الانتقال وأنواع العدوى، التقييم المبسط للخطر، التصميم والتهوية، نظافة الأيدي والواقيات، إعادة معالجة الأدوات داخل الوحدة، نظافة البيئة، المحاليل وأجهزتها، الإقامة والزيارة والعاملون",
    "t": "PDF",
    "s": "1.04 ميجا",
    "p": 33,
    "u": "./refs/moh-ipc-icu.pdf"
  },
  {
    "g": "العروض",
    "n": "الوقاية من العدوى في وحدة الرعاية المركزة للأطفال حديثي الولادة",
    "s2": "المصدر: وزارة الصحة والسكان — قطاع الطب الوقائي والصحة العامة، الإدارة المركزية للصحة العامة، الإدارة العامة لمكافحة العدوى · عوامل الخطورة وأنواع العدوى، توصيات الممارسات، تصميم الوحدة والمساحات، نظافة الأيدي والواقيات، القسطرة الطرفية وتحضير المحاليل، العناية بالعين والسرة والجلد، لبن الأم والألبان الصناعية، نظافة الحضانات والأسطح، العاملون والعزل والزيارة، والوقاية من عدوى الجهاز التنفسي",
    "t": "PDF",
    "s": "0.76 ميجا",
    "p": 43,
    "u": "./refs/moh-ipc-nicu.pdf"
  },
  {
    "g": "العروض",
    "n": "احتياطات العزل",
    "s2": "المصدر: وزارة الصحة والسكان — قطاع الطب الوقائي والصحة العامة، الإدارة المركزية للصحة العامة، الإدارة العامة لمكافحة العدوى · الاحتياطات القياسية مقابل احتياطات العزل وعناصرها، توصيات العزل، غرف العزل ومواصفاتها ونموذجاها، العزل الهوائي والرذاذ والتلامس والمركب، الإجراءات بعد الوفاة، ترتيب الواقيات، وعوامل أولوية العزل",
    "t": "PDF",
    "s": "0.58 ميجا",
    "p": 21,
    "u": "./refs/moh-ipc-isolation.pdf"
  },
  {
    "g": "العروض",
    "n": "مكافحة العدوى في المعمل",
    "s2": "المصدر: وزارة الصحة والسكان — قطاع الطب الوقائي والصحة العامة، الإدارة المركزية للصحة العامة، الإدارة العامة لمكافحة العدوى · المخاطر ومستويات الأمان الحيوي، الممارسات العامة والواقيات، الأدوات الحادة والعينات ومستوى الاحتواء، كبائن الأمان الحيوي بأنواعها وفلتر HEPA، وموقع معمل الدرن",
    "t": "PDF",
    "s": "0.97 ميجا",
    "p": 26,
    "u": "./refs/moh-ipc-laboratory.pdf"
  },
  {
    "g": "العروض",
    "n": "الحقن الآمن",
    "s2": "المصدر: وزارة الصحة والسكان — قطاع الطب الوقائي والصحة العامة، الإدارة المركزية للصحة العامة، الإدارة العامة لمكافحة العدوى · حجم المشكلة واستراتيجية منظمة الصحة العالمية، تعريف الحقن الآمن وعناصره، السلوكيات الممنوعة، قواعد الممارسة، الإصابات العرضية وترتيب إجراءات التحكم، القوارير والإبر الملوثة وفتح الأمبولات، حركة المريض وإعادة التغطية، أوعية الأدوات الحادة، وأقلام الأنسولين والحقن في النخاع الشوكي",
    "t": "PDF",
    "s": "1.29 ميجا",
    "p": 25,
    "u": "./refs/moh-ipc-safe-injection.pdf"
  },
  {
    "g": "العروض",
    "n": "الاحتياطات الصحية التنفسية وآداب السعال",
    "s2": "المصدر: وزارة الصحة والسكان — قطاع الطب الوقائي والصحة العامة، الإدارة المركزية للصحة العامة، الإدارة العامة لمكافحة العدوى · مجال الاحتياطات التنفسية والأمراض التي تغطيها، وخطوات التنفيذ: التعرف على المريض، توفير المستلزمات، التغطية، العزل والمسافة، ومسئوليات مقدم الخدمة",
    "t": "PDF",
    "s": "0.43 ميجا",
    "p": 10,
    "u": "./refs/moh-ipc-respiratory.pdf"
  },
  {
    "g": "العروض",
    "n": "تطبيقات أساليب العمل على الإجراءات الإكلينيكية والجراحة",
    "s2": "المصدر: وزارة الصحة والسكان — قطاع الطب الوقائي والصحة العامة، الإدارة المركزية للصحة العامة، الإدارة العامة لمكافحة العدوى · أساليب العمل وعناصرها، الأنواع الثلاثة ومتى تُستخدم، مطهرات الجلد قبل الإجراءات الاختراقية، تحديد الأسلوب لكل إجراء، حزم القسطرة الوريدية المركزية والبولية، والعناية بالجروح",
    "t": "PDF",
    "s": "0.75 ميجا",
    "p": 15,
    "u": "./refs/moh-ipc-work-practices.pdf"
  },
  {
    "g": "العروض",
    "n": "إدارة المخلفات الناتجة عن المنشآت الصحية",
    "s2": "المصدر: وزارة الصحة والسكان — قطاع الطب الوقائي والصحة العامة، الإدارة المركزية للصحة العامة، الإدارة العامة لمكافحة العدوى · تصنيف المخلفات ونسبها وفئاتها التسع، المصادر والفئات المعرضة، خطوات التعامل الست، الفصل وصناديق الأمان، التداول والتخزين المؤقت، النقل والمعالجة والتخلص النهائي، وخطة إدارة المخلفات ومسئوليات الإدارة",
    "t": "PDF",
    "s": "0.72 ميجا",
    "p": 32,
    "u": "./refs/moh-ipc-waste.pdf"
  },
  {
    "g": "العروض",
    "n": "Case study — قياس معدلات الالتزام بغسل الأيدي",
    "s2": "المصدر: وزارة الصحة والسكان — قطاع الطب الوقائي والصحة العامة، الإدارة المركزية للصحة العامة، الإدارة العامة لمكافحة العدوى · تعريف معدل الالتزام ومؤشرات منظمة الصحة العالمية، أسباب عدم الامتثال، الملاحظة المباشرة ومزاياها وعيوبها وقانون المراقبة، حساب نسبة الالتزام وخطوات المراقبة، تقييم البنية التحتية والاستهلاك، واستراتيجيات التحسين",
    "t": "PDF",
    "s": "0.87 ميجا",
    "p": 20,
    "u": "./refs/moh-ipc-hh-compliance.pdf"
  },
  {
    "g": "العروض",
    "n": "منظمة الصحة العالمية — شرائح مرافقة لأفلام تدريب نظافة اليدين (Save Lives: Clean Your Hands)",
    "s2": "المصدر: منظمة الصحة العالمية — Save Lives: Clean Your Hands · شرائح جلسات تدريب المدربين والمراقبين والعاملين، ومنها نموذج ملاحظة نظافة اليدين (Observation Form: scenario 1a, 1b, 1d)",
    "t": "PDF",
    "s": "0.50 ميجا",
    "p": 18,
    "u": "./refs/who-hh-training-films.pdf"
  },
  {
    "g": "العروض",
    "n": "IPC Masterclass 2026-2027 — اليوم التدريبي الثالث: الغسيل الكلوي والمناظير والأسنان",
    "s2": "المصدر: وزارة الصحة والسكان — قطاع الطب الوقائي والصحة العامة، الإدارة المركزية للصحة العامة، الإدارة العامة لمكافحة العدوى · البرنامج التدريبي IPC Masterclass 2026-2027 — اليوم الثالث: الغسيل الكلوي ومراجعة البروتوكول المصري، مناظير الجهاز الهضمي المرنة، وعيادة الأسنان",
    "t": "PDF",
    "s": "3.62 ميجا",
    "p": 88,
    "u": "./refs/ipc-masterclass-2026-27-day3.pdf"
  },
  {
    "g": "العروض",
    "n": "IPC Masterclass 2026-2027 — اليوم التدريبي الرابع: الرعايات المركزة والحزم الوقائية والحروق",
    "s2": "المصدر: وزارة الصحة والسكان — قطاع الطب الوقائي والصحة العامة، الإدارة المركزية للصحة العامة، الإدارة العامة لمكافحة العدوى · البرنامج التدريبي IPC Masterclass 2026-2027 — اليوم الرابع: الرعايات المركزة، الحزم الوقائية CLABSI وCAUTI وVAP، والحروق",
    "t": "PDF",
    "s": "3.00 ميجا",
    "p": 59,
    "u": "./refs/ipc-masterclass-2026-27-day4.pdf"
  },
  {
    "g": "معايير وزارة الصحة",
    "n": "معايير تقييم المستشفيات ٢٠٢٥ — وزارة الصحة",
    "s2": "النوع: مصري رسمي · وزارة الصحة والسكان، الإدارة المركزية لجودة الرعاية الصحية — الإدارة العامة لمتابعة المديريات · بنود تقييم بدرجات ٠/١/٢/NA: اشتراطات عامة ثم الأقسام والخدمات · دفعة ٢٨ ديسمبر ٢٠٢٦",
    "t": "PDF",
    "s": "2.65 ميجا",
    "p": 39,
    "u": "https://drive.google.com/file/d/1L7S0aOsrIq1VPOE0UVfy6TJhqX0-28c1/view"
  },
  {
    "g": "معايير وزارة الصحة",
    "n": "قائمة تحقق المهندس — الإدارة العامة للجودة",
    "s2": "النوع: مصري رسمي · وزارة الصحة والسكان، قطاع مكتب الوزير — الإدارة العامة للجودة · ١٢ قسمًا بدرجات ٠/١/٢: الهندسة الطبية، الطوارئ، العمليات، الإفاقة، المبتسرين، الغسيل الكلوي، الرعايات، بنك الدم، الأشعة، المعامل، العيادات الخارجية، العلاج الطبيعي · دفعة ٢٨ ديسمبر ٢٠٢٦",
    "t": "PDF",
    "s": "1.35 ميجا",
    "p": 22,
    "u": "https://drive.google.com/file/d/11Vd5VdGHHaAecePKSqP52YKal2nPKnxM/view"
  },
  {
    "g": "معايير وزارة الصحة",
    "n": "معايير التشغيل القياسية والقوى البشرية — الرعاية المركزة والتمريض",
    "s2": "النوع: مصري رسمي · وزارة الصحة والسكان، الإدارة المركزية للرعاية الحرجة والعاجلة (تجهيزات وأطباء وحدة الرعاية المركزة) والإدارة العامة للتمريض (إحصاء القوى العاملة التمريضية بنِسَب لكل قسم) · خطابان · دفعة ٢٨ ديسمبر ٢٠٢٦",
    "t": "PDF",
    "s": "2.42 ميجا",
    "p": 5,
    "u": "https://drive.google.com/file/d/1krj4UDDxJvdNGO2cCPCwncvS_KJKU4Vp/view"
  },
  {
    "g": "معايير وزارة الصحة",
    "n": "معايير الحضانات (NICU) — المستوى التأسيسي",
    "s2": "النوع: مصري رسمي · وزارة الصحة — NICU Standards, Foundation level · بنود بنظام تقييم N/P/M/NA تبدأ بالبنية التحتية والمواصفات العامة · ملف Word · دفعة ٢٨ ديسمبر ٢٠٢٦",
    "t": "DOC",
    "s": "772 كيلوبايت",
    "u": "https://drive.google.com/file/d/140UgC2ZV6-pIWmzbhg2do7aoXX794Hsd/view"
  },
  {
    "g": "اعتماد GAHAR",
    "n": "دليل معايير اعتماد مراكز العلاج الطبيعي — GAHAR 2021",
    "s2": "النوع: مصري اعتماد · الهيئة العامة للاعتماد والرقابة الصحية، إصدار ٢٠٢١ (ترجمة عربية والنص الإنجليزي هو المرجع عند الخلاف) · تنبيه: الغلاف يذكر سريانًا من ديسمبر ٢٠٢١ إلى ديسمبر ٢٠٢٥، فمحتاج نتأكد من الإصدار الأحدث · دفعة ٢٨ ديسمبر ٢٠٢٦",
    "t": "PDF",
    "s": "4.14 ميجا",
    "p": 145,
    "u": "https://drive.google.com/file/d/1zey1OJJ88_K0SKUgrQGIXC5N3inanLqS/view"
  },
  {
    "g": "استرشادي",
    "n": "معايير أقسام التعقيم المركزي (CSSD) — مترجمة",
    "s2": "النوع: استرشادي، مترجم وغير مصري (النص يذكر الهيئة السعودية في بند مؤهلات الموظفين) · سياسات وثلاث مناطق بضغط وتهوية ودرجات حرارة ورطوبة، ومؤشرات كيميائية فئة ٥/٦، وأولويات Critical/High/Medium · دفعة ٢٨ ديسمبر ٢٠٢٦",
    "t": "PDF",
    "s": "2.12 ميجا",
    "p": 8,
    "u": "https://drive.google.com/file/d/1ZZkyoiOi--9bbXtpjkbwjlmUpKt_re9c/view"
  },
  {
    "g": "استرشادي",
    "n": "معايير مكافحة العدوى في وحدة المغسلة — الجزائر",
    "s2": "النوع: استرشادي، غير مصري · وزارة الصحة الجزائرية — المغاسل المركزية: هدف وسياسة وإجراءات استلام وفرز ونقل وتخزين المنسوجات · دفعة ٢٨ ديسمبر ٢٠٢٦",
    "t": "PDF",
    "s": "931 كيلوبايت",
    "p": 22,
    "u": "https://drive.google.com/file/d/1cLljdTmQ47SsdDv99A3NzwIOCGrelEpD/view"
  },
  {
    "g": "دولي",
    "n": "معايير JCI لاعتماد المستشفيات — الطبعة الثالثة (بالعربية)",
    "s2": "النوع: دولي · Joint Commission International — معايير اعتماد المستشفيات، الطبعة الثالثة، ترجمة عربية · ١٤ فصلًا وظيفيًا ومنها PCI (تجّب العدوى والسيطرة عليها) ص١٤٩–١٦١ · مرجع للمقارنة، مش إلزامي على المنشآت المصرية · دفعة ٢٨ ديسمبر ٢٠٢٦",
    "t": "PDF",
    "s": "15.53 ميجا",
    "p": 228,
    "u": "https://drive.google.com/file/d/1x___mvhw_5rceMxn1xXnjoO8Ge94PgH_/view"
  }
];

  var GROUPS = ['الكل', 'الدليل القومي', 'معايير وزارة الصحة', 'اعتماد GAHAR', 'استرشادي', 'دولي', 'العروض', 'السياسات', 'WHO', 'CDC'];
  var state = { src: null, srcLoading: false, g: 'الكل', q: '' };

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }

  function injectCSS() {
    if ($('libCss')) return;
    var st = document.createElement('style');
    st.id = 'libCss';
    st.textContent = [
      '.lb-sum{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:10px}',
      '.lb-sum div{background:#fff;border:1px solid var(--line);border-radius:13px;padding:10px 6px;text-align:center}',
      '.lb-sum b{display:block;font-size:17px;color:var(--teal-d)}',
      '.lb-sum small{font-size:11px;color:var(--muted)}',
      '.lb-in{width:100%;border:1px solid var(--line);border-radius:11px;padding:11px 12px;font-size:13.5px;font-family:inherit;background:#fff;color:var(--ink);margin-bottom:9px}',
      '.lb-g{font-size:12px;font-weight:800;color:var(--teal-d);margin:14px 2px 7px;display:flex;justify-content:space-between;align-items:center}',
      '.lb-g span{font-weight:500;color:var(--muted);font-size:11px}',
      '.lb-row{display:flex;align-items:center;gap:9px;background:#fff;border:1px solid var(--line);border-radius:12px;padding:10px 11px;margin-bottom:7px}',
      '.lb-src{display:block;font-size:10.5px;color:var(--muted);line-height:1.65;margin:2px 0 0;font-style:normal}',
      '.lb-r1{flex:1;min-width:0}',
      '.lb-r1 b{display:block;font-size:13px;line-height:1.5;color:var(--ink);overflow-wrap:anywhere}',
      '.lb-r1 small{display:block;font-size:11px;color:var(--muted);margin-top:3px}',
      '.lb-open{flex:0 0 auto;min-width:62px;min-height:48px;display:flex;align-items:center;justify-content:center;border:1px solid var(--teal);border-radius:11px;color:var(--teal-d);background:#f2f8fa;font-size:12.5px;font-weight:800;text-decoration:none}',
      '.lb-note{font-size:11.5px;line-height:1.8;color:var(--muted);background:#f6f8f9;border-radius:11px;padding:10px 11px;margin-top:12px}'
    ].join('');
    document.head.appendChild(st);
  }

  /* الصفوف المعلّمة hidden بتفضل في الملف (نقدر نرجّعها) بس مش بتظهر في القائمة */
  function visible() { return ITEMS.filter(function (i) { return !i.hidden; }); }
  function counts() {
    var c = {};
    visible().forEach(function (i) { c[i.g] = (c[i.g] || 0) + 1; });
    return c;
  }

  function shown() {
    var q = state.q.trim();
    return visible().filter(function (i) {
      if (state.g !== 'الكل' && i.g !== state.g) return false;
      if (!q) return true;
      return (i.n + ' ' + i.g + ' ' + i.t).toLowerCase().indexOf(q.toLowerCase()) >= 0;
    });
  }

  function meta(i) {
    var p = [i.t, i.s];
    if (i.p) p.push(i.p + ' صفحة');
    else p.push('عدد الصفحات غير معروف');
    return p.join(' · ');
  }

  var SRCC = '.lb-deep{flex-wrap:wrap}.lb-st{width:100%;margin-top:6px;font-size:11px;font-weight:700;color:#8a5a12;background:#fdf3e3;border-radius:8px;padding:5px 8px}' +
    '.lb-parts{width:100%;margin-top:6px}' +
    '.lb-pt{font-size:11.5px;color:#43555f;line-height:1.8;padding-inline-start:10px;border-inline-start:2px solid #e3ecf0;margin-bottom:3px}' +
    '.lb-prov{width:100%;margin-top:6px;font-size:11.5px;color:#6b7b84;line-height:1.85;background:#f5f8f9;border-radius:8px;padding:7px 9px}' +
    '.lb-links{width:100%;margin-top:6px;display:flex;gap:10px;flex-wrap:wrap}' +
    '.lb-links a{font-size:11.5px;color:#0f766e}';
  function srcStyles() {
    if (document.getElementById('src-css')) return;
    var st = document.createElement('style'); st.id = 'src-css'; st.textContent = SRCC; document.head.appendChild(st);
  }
  function render() {
    srcStyles();
    var root = $('libRoot');
    if (!root) return;
    var c = counts();
    var total = visible().length;
    var h = '<div class="card rn-block" style="padding:13px 14px"><div class="rn-bh">المكتبة المرجعية</div>' +
      '<div class="rn-hint">الدليل القومي والعروض التدريبية بتاعة أحمد، والمراجع العربية من WHO وCDC. كل مرجع متأكد منه: الملف بيفتح، ونوعه وحجمه وعدد صفحاته من الملف نفسه.</div></div>';
    h += '<div class="lb-sum"><div><b>' + total + '</b><small>مرجع</small></div>' +
      '<div><b>' + ((c['الدليل القومي'] || 0) + (c['السياسات'] || 0)) + '</b><small>دليل وسياسات</small></div>' +
      '<div><b>' + ((c['WHO'] || 0) + (c['CDC'] || 0)) + '</b><small>WHO / CDC</small></div></div>';
    h += '<input id="lbQ" class="lb-in" placeholder="دوّر باسم المرجع" value="' + esc(state.q) + '" autocomplete="off">';
    /* التصنيفات الفاضية مش بتتعرض — مفيش مرجع ليه مصدر بيتشال من الشرايط */
    var gs = GROUPS.filter(function (g) { return g === 'الكل' || (c[g] || 0) > 0; });
    if (gs.indexOf(state.g) < 0) state.g = 'الكل';
    h += '<div class="chips" style="margin-bottom:6px">' + gs.map(function (g) {
      var n = g === 'الكل' ? total : (c[g] || 0);
      return '<button class="chip-btn' + (state.g === g ? ' on' : '') + '" type="button" data-lb-g="' + esc(g) + '">' + esc(g) + ' (' + n + ')</button>';
    }).join('') + '</div>';

    var list = shown();
    if (!list.length) h += '<div class="hint">مفيش مرجع بالاسم ده.</div>';
    var order = ['الدليل القومي', 'العروض', 'السياسات', 'WHO', 'CDC'];
    order.forEach(function (g) {
      var rows = list.filter(function (i) { return i.g === g; });
      if (!rows.length) return;
      h += '<div class="lb-g">' + esc(g) + '<span>' + rows.length + '</span></div>';
      rows.forEach(function (i) {
        h += '<div class="lb-row"><div class="lb-r1"><b>' + esc(i.n) + '</b>' + (i.s2 ? '<i class="lb-src">' + esc(i.s2) + '</i>' : '') + '<small>' + esc(meta(i)) + '</small></div>' +
          '<a class="lb-open" href="' + esc(i.u) + '" target="_blank" rel="noopener">فتح</a></div>';
      });
    });
    h += '<div class="lb-g">المراجع (المصادر)<span>' + (state.src ? state.src.length : 0) + '</span></div>';
    if (!state.src) {
      h += '<div class="hint">بيحمّل المراجع…</div>';
    } else {
      ['ar', 'en'].forEach(function (lg) {
        var rows = state.src.filter(function (x) { return (x.lang === 'en') === (lg === 'en'); });
        if (!rows.length) return;
        h += '<div class="lb-g">' + (lg === 'ar' ? 'مراجع عربية' : 'English references') + '<span>' + rows.length + '</span></div>';
        rows.forEach(function (x) {
          var lb = (lg === 'en' && x.label_en) ? x.label_en : (x.label || '');
          var sub = x.publisher || '';
          h += '<div class="lb-row' + (x.note ? ' lb-deep' : '') + '" id="ref-' + esc(x.id || '') + '"><div class="lb-r1"><b>' + esc(lb) + '</b>' +
            (sub ? '<i class="lb-src">' + esc(sub) + '</i>' : '') +
            '<small>' + esc(x.url ? 'مرجع إلكتروني' : 'مرجع مطبوع') + '</small></div>' +
            (x.url ? '<a class="lb-open" href="' + esc(x.url) + '" target="_blank" rel="noopener">فتح</a>' : '');
          if (x.status) h += '<div class="lb-st">' + esc(x.status) + '</div>';
          if (x.parts && x.parts.length) h += '<div class="lb-parts">' + x.parts.map(function (pt) {
            return '<div class="lb-pt">' + esc(pt.t || '') + (pt.d ? ' · ' + esc(pt.d) : '') + (pt.p ? ' · ' + esc(pt.p) : '') + '</div>';
          }).join('') + '</div>';
          if (x.note) h += '<div class="lb-prov"><b>ملاحظة المصدر:</b> ' + esc(x.note) + '</div>';
          if (x.links && x.links.length) h += '<div class="lb-links">' + x.links.slice(0, 4).map(function (u, k) {
            return '<a href="' + esc(u) + '" target="_blank" rel="noopener">رابط ' + (k + 1) + '</a>';
          }).join('') + '</div>';
          h += '</div>';
        });
      });
    }
    h += '<div class="lb-note">الدليل القومي (13 ميجا + 7.65 ميجا) والعروض بتفتح من درايف بتاع أحمد مش من التطبيق، عشان الريبو عام وحدود GitHub Pages. المراجع اللي مكتوب عليها عدد صفحات هي اللي اتفحصت فعلًا.</div>';
    root.innerHTML = h;
  }

  function bind() {
    var root = $('libRoot');
    if (!root || root._lb) return;
    root._lb = true;
    root.addEventListener('click', function (e) {
      var b = e.target.closest('[data-lb-g]');
      if (b) { state.g = b.getAttribute('data-lb-g'); render(); window.scrollTo(0, 0); }
    });
    root.addEventListener('input', function (e) {
      if (e.target && e.target.id === 'lbQ') { state.q = e.target.value; render(); var q = $('lbQ'); if (q) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); } }
    });
  }

  function loadSources() {
    if (state.srcLoading) return;
    state.srcLoading = true;
    fetch('./sources.json', { cache: 'default' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        var arr = (j && j.sources) || [];
        state.src = arr.filter(function (x) { return x && (x.label || x.label_en); });
        render();
      })
      .catch(function () { state.src = []; render(); });
  }
  return { open: function () { injectCSS(); bind(); if (!state.src) loadSources(); render(); } };
})();
