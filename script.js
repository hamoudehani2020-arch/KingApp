import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { 
  getAuth, 
  GoogleAuthProvider, 
  signInWithPopup, 
  signInWithRedirect, 
  getRedirectResult, 
  onAuthStateChanged, 
  signOut 
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";

let auth;
const provider = new GoogleAuthProvider();

// 1. جلب إعدادات Firebase بأمان من valuessecrecy.vercel.app
async function initKingApp() {
  try {
    const response = await fetch("https://valuessecrecy.vercel.app/api/config"); // عدّل المسار إذا كان ملف JSON مباشراً
    if (!response.ok) throw new Error("فشل جلب إعدادات Firebase");
    
    const firebaseConfig = await response.json();
    const app = initializeApp(firebaseConfig);
    auth = getAuth(app);

    // التحقق من نتيجة إعادة التوجيه (في حال استُخدم Redirect على الجوال)
    await getRedirectResult(auth);

    // مراقبة حالة تسجيل الدخول
    onAuthStateChanged(auth, (user) => {
      updateUI(user);
    });

    setupEventListeners();
  } catch (error) {
    console.error("خطأ في تهيئة KingApp:", error);
    alert("تعذر الاتصال بالخادم، تأكد من الإنترنت أو إعدادات CORS.");
  }
}

// 2. ربط أزرار تسجيل الدخول والخروج
function setupEventListeners() {
  const googleBtn = document.getElementById("google-login-btn");
  const logoutBtn = document.getElementById("logout-btn");

  if (googleBtn) {
    googleBtn.addEventListener("click", async () => {
      if (!auth) return alert("يرجى الانتظار حتى يكتمل تحميل النظام...");
      try {
        await signInWithPopup(auth, provider);
      } catch (error) {
        // إذا حظر المتصفح النافذة المنبثقة أو ظهرت شاشة سوداء، ننتقل لإعادة التوجيه
        if (error.code === "auth/popup-blocked" || error.code === "auth/popup-closed-by-user") {
          await signInWithRedirect(auth, provider);
        } else {
          console.error("خطأ تسجيل الدخول:", error);
          alert("خطأ في تسجيل الدخول: " + error.message);
        }
      }
    });
  }

  if (logoutBtn) {
    logoutBtn.addEventListener("click", () => signOut(auth));
  }
}

// 3. تحديث واجهة المستخدم بعد الدخول
function updateUI(user) {
  const loginSection = document.getElementById("login-section");
  const userInfo = document.getElementById("user-info");
  
  if (user) {
    if (loginSection) loginSection.style.display = "none";
    if (userInfo) {
      userInfo.style.display = "block";
      userInfo.innerText = `أهلاً بك، ${user.displayName || user.email}`;
    }
  } else {
    if (loginSection) loginSection.style.display = "block";
    if (userInfo) userInfo.style.display = "none";
  }
}

initKingApp();
