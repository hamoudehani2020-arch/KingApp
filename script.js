import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getFirestore,
  collection,
  addDoc,
  query,
  where,
  getDocs,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const VAULT_URL = "https://valuessecrecy.vercel.app";

let auth = null;
let db = null;
let currentUser = null;
let currentSource = "url";

// ==========================================
// 1. تفعيل أزرار الواجهة والتبويبات فوراً
// ==========================================
document.addEventListener("DOMContentLoaded", () => {
  // التبديل بين التبويبات الثلاثة (صانع التطبيقات / المعاينة / المحفوظة)
  const tabBtns = document.querySelectorAll(".tab-btn");
  const tabContents = document.querySelectorAll(".tab-content");

  tabBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      tabBtns.forEach((b) => b.classList.remove("active"));
      tabContents.forEach((c) => {
        c.classList.add("hidden");
        c.classList.remove("active");
      });

      btn.classList.add("active");
      const targetId = btn.getAttribute("data-tab");
      const targetSection = document.getElementById(targetId);
      if (targetSection) {
        targetSection.classList.remove("hidden");
        targetSection.classList.add("active");
      }

      if (targetId === "tab-preview") updateLivePreview();
      if (targetId === "tab-saved") loadSavedApps();
    });
  });

  // زر الرجوع من المعاينة إلى الإعدادات
  const backBtn = document.querySelector(".back-to-builder");
  if (backBtn) {
    backBtn.addEventListener("click", () => {
      document.querySelector('[data-tab="tab-builder"]')?.click();
    });
  }

  // التبديل بين رابط موقع (URL) وكود (HTML / CSS / JS)
  const sourceBtns = document.querySelectorAll(".source-btn");
  const urlBox = document.getElementById("source-url-box");
  const codeBox = document.getElementById("source-code-box");

  sourceBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      sourceBtns.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      currentSource = btn.getAttribute("data-source");

      if (currentSource === "url") {
        urlBox?.classList.remove("hidden");
        codeBox?.classList.add("hidden");
      } else {
        urlBox?.classList.add("hidden");
        codeBox?.classList.remove("hidden");
      }
    });
  });

  // تحديث اسم التطبيق ولون شريط الحالة في المعاينة الحية
  const appNameInput = document.getElementById("app-name");
  const themeColorInput = document.getElementById("theme-color");
  const previewTitle = document.getElementById("preview-title");
  const phoneStatusbar = document.getElementById("phone-statusbar");

  appNameInput?.addEventListener("input", () => {
    if (previewTitle) previewTitle.textContent = appNameInput.value.trim() || "تطبيقي الملكي";
  });

  themeColorInput?.addEventListener("input", () => {
    if (phoneStatusbar) phoneStatusbar.style.background = themeColorInput.value;
  });

  // أزرار فتح وإغلاق نافذة تسجيل الدخول
  const loginBtn = document.getElementById("login-btn");
  const authModal = document.getElementById("auth-modal");
  const closeModalBtn = document.getElementById("close-modal-btn");
  const googleLoginBtn = document.getElementById("google-login-btn");
  const logoutBtn = document.getElementById("logout-btn");

  loginBtn?.addEventListener("click", () => {
    authModal?.classList.remove("hidden");
  });

  closeModalBtn?.addEventListener("click", () => {
    authModal?.classList.add("hidden");
  });

  authModal?.addEventListener("click", (e) => {
    if (e.target === authModal) authModal.classList.add("hidden");
  });

  // تسجيل الدخول عبر Google
  googleLoginBtn?.addEventListener("click", async () => {
    if (!auth) {
      alert("جاري تحميل إعدادات Firebase، انتظر ثانيتين وحاول مجدداً.");
      return;
    }

    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });

    try {
      await signInWithPopup(auth, provider);
      authModal?.classList.add("hidden");
    } catch (err) {
      if (err.code === "auth/popup-blocked" || err.code === "auth/popup-closed-by-user") {
        await signInWithRedirect(auth, provider);
      } else {
        alert("سبب الخطأ: " + err.code + "\n" + err.message);
      }
    }
  });

  // تسجيل الخروج
  logoutBtn?.addEventListener("click", async () => {
    if (auth) await signOut(auth);
  });

  // زر المتابعة وإرسال الطلب عبر البريد والحفظ في السحابة
  const continueBtn = document.getElementById("btn-continue-email");
  continueBtn?.addEventListener("click", handleBuildAndSend);

  // بدء جلب إعدادات Firebase في الخلفية
  initFirebaseFromVault();
});

// تحديث شاشة المعاينة الحية
function updateLivePreview() {
  const iframe = document.getElementById("preview-iframe");
  const appName = document.getElementById("app-name")?.value.trim() || "تطبيقي الملكي";
  const themeColor = document.getElementById("theme-color")?.value || "#f59e0b";
  const previewTitle = document.getElementById("preview-title");
  const phoneStatusbar = document.getElementById("phone-statusbar");

  if (previewTitle) previewTitle.textContent = appName;
  if (phoneStatusbar) phoneStatusbar.style.background = themeColor;
  if (!iframe) return;

  if (currentSource === "url") {
    iframe.removeAttribute("srcdoc");
    iframe.src = document.getElementById("app-url")?.value.trim() || "https://example.com";
  } else {
    iframe.srcdoc = document.getElementById("app-code")?.value || "<h1>أهلاً بك في تطبيقي</h1>";
  }
}

// معالجة إرسال الطلب وحفظه
async function handleBuildAndSend() {
  const appIdeaEl = document.getElementById("app-idea");
  const appIdea = appIdeaEl?.value.trim() || "";

  if (!appIdea) {
    alert("⚠️ يرجى كتابة فكرة التطبيق أولاً!");
    appIdeaEl?.focus();
    return;
  }

  const appName = document.getElementById("app-name")?.value.trim() || "تطبيقي الملكي";
  const appPackage = document.getElementById("app-package")?.value.trim() || "com.kingapp.myapp";
  const themeColor = document.getElementById("theme-color")?.value || "#f59e0b";
  const sourceValue = currentSource === "url"
    ? (document.getElementById("app-url")?.value.trim() || "https://example.com")
    : (document.getElementById("app-code")?.value.trim() || "");

  const features = [
    document.getElementById("opt-splash")?.checked ? "شاشة ترحيب" : null,
    document.getElementById("opt-fullscreen")?.checked ? "ملء الشاشة" : null,
    document.getElementById("opt-zoom")?.checked ? "تفعيل التكبير" : null,
    document.getElementById("opt-js")?.checked ? "تفعيل JavaScript" : null
  ].filter(Boolean);

  // 1. الحفظ في Firestore إذا كان متصلاً
  if (db) {
    try {
      const docRef = await addDoc(collection(db, "app_requests"), {
        appName,
        appPackage,
        appIdea,
        sourceType: currentSource,
        sourceValue,
        themeColor,
        features,
        userId: currentUser ? currentUser.uid : "guest",
        userEmail: currentUser ? currentUser.email : "غير مسجل",
        status: "قيد المراجعة",
        createdAt: serverTimestamp()
      });

      const successBox = document.getElementById("order-success");
      const orderIdEl = document.getElementById("order-id");
      if (orderIdEl) orderIdEl.textContent = docRef.id;
      successBox?.classList.remove("hidden");
    } catch (e) {
      console.error("خطأ في الحفظ السحابي:", e);
    }
  }

  // 2. فتح البريد الإلكتروني لإرسال التفاصيل إلى kingapp.19k@gmail.com
  const targetEmail = "kingapp.19k@gmail.com";
  const subject = `طلب إنشاء تطبيق عبر KingApp: ${appName}`;
  const sourceText = currentSource === "url"
    ? `رابط الموقع: ${sourceValue}`
    : `كود HTML مخصص:\n${sourceValue.slice(0, 800)}`;

  const body = `مرحباً فريق KingApp،\n\n` +
    `• اسم التطبيق: ${appName}\n` +
    `• فكرة التطبيق: ${appIdea}\n` +
    `• اسم الحزمة: ${appPackage}\n` +
    `• ${sourceText}\n` +
    `• لون شريط الحالة: ${themeColor}\n` +
    `• الخصائص: ${features.join("، ") || "افتراضية"}\n\n` +
    `بانتظار إنشاء التطبيق وتسليمي توقيعه (SHA-26) وملف توقيع التطبيق (.k12).`;

  const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(targetEmail)}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  window.open(gmailUrl, "_blank");
}

// ==========================================
// 2. جلب بيانات Firebase من الرابط الخارجي (valuessecrecy.vercel.app)
// ==========================================
async function initFirebaseFromVault() {
  try {
    const res = await fetch(VAULT_URL);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const rawText = await res.text();
    let firebaseConfig;

    try {
      firebaseConfig = JSON.parse(rawText);
    } catch {
      const doc = new DOMParser().parseFromString(rawText, "text/html");
      const match = (doc.body.textContent || "").match(/\{[\s\S]*"apiKey"[\s\S]*\}/);
      if (!match) throw new Error("لم يتم العثور على إعدادات JSON في الصفحة");
      firebaseConfig = JSON.parse(match[0]);
    }

    const app = initializeApp(firebaseConfig);
    auth = getAuth(app);
    db = getFirestore(app);

    getRedirectResult(auth).catch((err) => {
      alert("فشل إكمال الدخول: " + err.code + "\n" + err.message);
    });

    onAuthStateChanged(auth, (user) => {
      currentUser = user;
      const loginBtn = document.getElementById("login-btn");
      const userInfo = document.getElementById("user-info");
      const userName = document.getElementById("user-name");
      const userAvatar = document.getElementById("user-avatar");

      if (user) {
        loginBtn?.classList.add("hidden");
        userInfo?.classList.remove("hidden");
        if (userName) userName.textContent = user.displayName || user.email || "المستخدم";
        if (userAvatar) userAvatar.src = user.photoURL || "https://placehold.co/40x40/f59e0b/000?text=👑";
        loadSavedApps();
      } else {
        loginBtn?.classList.remove("hidden");
        userInfo?.classList.add("hidden");
      }
    });
  } catch (err) {
    console.error("فشل تحميل إعدادات Firebase:", err);
  }
}

// عرض التطبيقات المحفوظة للمستخدم في تبويب "تطبيقاتي المحفوظة"
async function loadSavedApps() {
  const listEl = document.getElementById("saved-apps-list");
  if (!listEl) return;

  if (!currentUser || !db) {
    listEl.innerHTML = `<p class="muted">سجّل الدخول لعرض تطبيقاتك المحفوظة...</p>`;
    return;
  }

  listEl.innerHTML = `<p class="muted">جاري تحميل تطبيقاتك...</p>`;
  try {
    const q = query(collection(db, "app_requests"), where("userId", "==", currentUser.uid));
    const snap = await getDocs(q);

    if (snap.empty) {
      listEl.innerHTML = `<p class="muted">لا توجد تطبيقات محفوظة لحسابك بعد.</p>`;
      return;
    }

    listEl.innerHTML = "";
    snap.forEach((docSnap) => {
      const data = docSnap.data();
      const item = document.createElement("div");
      item.className = "saved-item";
      item.innerHTML = `
        <div>
          <strong>👑 ${data.appName || "تطبيق بدون اسم"}</strong>
          <div style="font-size:0.8rem; color:#94a3b8; margin-top:4px;">${data.appPackage || ""}</div>
        </div>
        <span style="background:rgba(245,158,11,0.15); color:#f59e0b; padding:4px 10px; border-radius:8px; font-size:0.8rem; font-weight:700;">
          ${data.status || "قيد المراجعة"}
        </span>
      `;
      listEl.appendChild(item);
    });
  } catch (err) {
    listEl.innerHTML = `<p class="muted">تعذر تحميل القائمة: ${err.message}</p>`;
  }
}
