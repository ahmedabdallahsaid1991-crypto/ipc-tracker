/* IPC tracker — الدخول بـFirebase Authentication (Email/Password).
   الجلسة بتتحفظ على الجهاز (browserLocalPersistence) فبتفضل بعد ما يقفل التطبيق.
   مفيش أي مزامنة للبيانات: البيانات المحلية زي ما هي، والتطبيق بيفتح من غير نت.
   لو الـSDK مش قادر يوصل (مفيش نت)، بيرجع "offline" والتطبيق بيكمّل محلي. */
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import {
  getAuth, setPersistence, browserLocalPersistence,
  signInWithEmailAndPassword, createUserWithEmailAndPassword,
  onAuthStateChanged, signOut, sendPasswordResetEmail
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';

const cfg = window.IPC_FIREBASE_CONFIG || {};
let auth = null, app = null, user = null;

function ready() {
  app = initializeApp(cfg);
  auth = getAuth(app);
  return setPersistence(auth, browserLocalPersistence).catch(() => {});
}

const started = ready()
  .then(() => new Promise((resolve) => {
    let done = false;
    const t = setTimeout(() => { if (!done) { done = true; resolve(null); } }, 6000);
    onAuthStateChanged(auth, (u) => {
      user = u || null;
      window.dispatchEvent(new CustomEvent('ipc-auth', { detail: { user: user } }));
      if (!done) { done = true; clearTimeout(t); resolve(user); }
    });
  }))
  .catch(() => null);

function msgOf(e) {
  const c = (e && e.code) || '';
  if (c.indexOf('invalid-email') >= 0) return 'الإيميل مش مكتوب صح.';
  if (c.indexOf('user-not-found') >= 0) return 'الحساب ده مش موجود — اضغط «إنشاء حساب جديد» الأول.';
  if (c.indexOf('wrong-password') >= 0) return 'الباسورد غلط.';
  if (c.indexOf('invalid-credential') >= 0) return 'الإيميل أو الباسورد غلط — ولو الحساب جديد اضغط «إنشاء حساب جديد» الأول.';
  if (c.indexOf('email-already-in-use') >= 0) return 'الإيميل ده متسجل قبل كده — سجّل دخول.';
  if (c.indexOf('weak-password') >= 0) return 'الباسورد ضعيف — 6 حروف على الأقل.';
  if (c.indexOf('too-many-requests') >= 0) return 'محاولات كتير — استنى شوية وجرب تاني.';
  if (c.indexOf('network') >= 0) return 'مفيش نت — جرب لما الشبكة ترجع.';
  if (c.indexOf('operation-not-allowed') >= 0) return 'تسجيل الإيميل/الباسورد مش مفعّل في المشروع.';
  return 'حصلت مشكلة: ' + (c || (e && e.message) || 'غير معروفة');
}

window.IPCAuth = {
  started,
  current: () => user,
  isReady: () => !!auth,
  signIn: (email, pass) => started.then(() => signInWithEmailAndPassword(auth, email, pass)).then((r) => r.user),
  signUp: (email, pass) => started.then(() => createUserWithEmailAndPassword(auth, email, pass)).then((r) => r.user),
  reset: (email) => started.then(() => sendPasswordResetEmail(auth, email)),
  signOut: () => started.then(() => signOut(auth)).then(() => { user = null; }),
  msgOf
};
