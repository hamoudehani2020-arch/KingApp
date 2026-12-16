import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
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
  doc,
  updateDoc,
  deleteDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const VAULT_URL = "https://valuessecrecy.vercel.app";

let auth = null;
let db = null;
let currentUser = null;
let currentSource = "url";
let isAdminUnlocked = false;

// ==========================================
// 1. تفعيل أزرار الواجهة والتبويبات فوراً
// ==========================================
document.addEventListener("DOMContentLoaded", () => {
  // التبديل بين التبويبات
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
      if (targetId === "tab-admin" && isAdminUnlocked) loadAllAdminOrders();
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
  const emailLoginBtn = document.getElementById("email-login-btn");
  const emailRegisterBtn = document.getElementById("email-register-btn");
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

  // تسجيل الدخول بالبريد الإلكتروني وكلمة المرور
  emailLoginBtn?.addEventListener("click", async () => {
    if (!auth) return alert("جاري تحميل إعدادات Firebase، انتظر ثانيتين وحاول مجدداً.");
    const email = document.getElementById("auth-email")?.value.trim();
    const pass = document.getElementById("auth-password")?.value;
    if (!email || !pass) return alert("⚠️ اكتب البريد الإلكتروني وكلمة المرور أولاً.");

    try {
      await signInWithEmailAndPassword(auth, email, pass);
      authModal?.classList.add("hidden");
    } catch (err) {
      alert("تعذر تسجيل الدخول: " + err.message);
    }
  });

  // إنشاء حساب جديد بالبريد الإلكتروني وكلمة المرور
  emailRegisterBtn?.addEventListener("click", async () => {
    if (!auth) return alert("جاري تحميل إعدادات Firebase، انتظر ثانيتين وحاول مجدداً.");
    const email = document.getElementById("auth-email")?.value.trim();
    const pass = document.getElementById("auth-password")?.value;
    if (!email || !pass) return alert("⚠️ اكتب البريد الإلكتروني وكلمة المرور (6 أحرف على الأقل).");

    try {
      await createUserWithEmailAndPassword(auth, email, pass);
      authModal?.classList.add("hidden");
      alert("✅ تم إنشاء حسابك وتسجيل الدخول بنجاح!");
    } catch (err) {
      alert("تعذر إنشاء الحساب: " + err.message);
    }
  });

  // تسجيل الدخول عبر Google
  googleLoginBtn?.addEventListener("click", async () => {
    if (!auth) return alert("جاري تحميل إعدادات Firebase، انتظر ثانيتين وحاول مجدداً.");
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });

    try {
      await signInWithPopup(auth, provider);
      authModal?.classList.add("hidden");
    } catch (err) {
      alert("ملاحظة: تعذر فتح نافذة Google على هذا المتصفح (" + err.code + "). يمكنك الدخول مباشرة بالبريد وكلمة المرور في الأعلى!");
    }
  });

  // تسجيل الخروج
  logoutBtn?.addEventListener("click", async () => {
    if (auth) await signOut(auth);
  });

  // زر المتابعة وإرسال الطلب عبر البريد والحفظ في السحابة
  const continueBtn = document.getElementById("btn-continue-email");
  continueBtn?.addEventListener("click", handleBuildAndSend);

  // ==========================================
  // التحقق من رمز الأدمن عبر متغير البيئة ADMIN_PIN في Vercel
  // ==========================================
  const unlockBtn = document.getElementById("admin-unlock-btn");
  const lockBtn = document.getElementById("admin-lock-btn");
  const refreshAdminBtn = document.getElementById("admin-refresh-btn");
  const pinInput = document.getElementById("admin-pin-input");

  unlockBtn?.addEventListener("click", async () => {
    const enteredPin = pinInput?.value.trim();
    if (!enteredPin) {
      alert("⚠️ أدخل رمز الـ PIN أولاً.");
      pinInput?.focus();
      return;
    }

    unlockBtn.disabled = true;
    const originalText = unlockBtn.textContent;
    unlockBtn.textContent = "⏳ جاري التحقق...";

    try {
      const response = await fetch("/api/verify-admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin: enteredPin })
      });

      const result = await response.json();

      if (response.ok && result.ok) {
        isAdminUnlocked = true;
        pinInput.value = "";
        document.getElementById("admin-lock-box")?.classList.add("hidden");
        document.getElementById("admin-panel-box")?.classList.remove("hidden");
        loadAllAdminOrders();
      } else {
        alert("❌ " + (result.error || "رمز الـ PIN غير صحيح!"));
        pinInput.value = "";
        pinInput?.focus();
      }
    } catch (err) {
      alert("تعذر الاتصال بخادم التحقق: " + err.message);
    } finally {
      unlockBtn.disabled = false;
      unlockBtn.textContent = originalText;
    }
  });

  lockBtn?.addEventListener("click", () => {
    isAdminUnlocked = false;
    document.getElementById("admin-panel-box")?.classList.add("hidden");
    document.getElementById("admin-lock-box")?.classList.remove("hidden");
  });

  refreshAdminBtn?.addEventListener("click", () => {
    if (isAdminUnlocked) loadAllAdminOrders();
  });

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
        apkUrl: "",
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

    onAuthStateChanged(auth, (user) => {
      currentUser = user;
      const loginBtn = document.getElementById("login-btn");
      const userInfo = document.getElementById("user-info");
      const userName = document.getElementById("user-name");
      const userAvatar = document.getElementById("user-avatar");

      if (user) {
        loginBtn?.classList.add("hidden");
        userInfo?.classList.remove("hidden");
        const nameLabel = user.displayName || (user.email ? user.email.split("@")[0] : "المستخدم");
        if (userName) userName.textContent = nameLabel;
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

// ==========================================
// 3. عرض التطبيقات المحفوظة للمستخدم (مع زر التحميل إن توفر رابط APK)
// ==========================================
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

      const downloadHtml = data.apkUrl
        ? `<a href="${data.apkUrl}" target="_blank" style="display:inline-block; margin-top:6px; background:#10b981; color:#000; padding:4px 10px; border-radius:8px; font-size:0.78rem; font-weight:800; text-decoration:none;">📥 تحميل APK</a>`
        : "";

      item.innerHTML = `
        <div>
          <strong>👑 ${data.appName || "تطبيق بدون اسم"}</strong>
          <div style="font-size:0.8rem; color:#94a3b8; margin-top:4px;">${data.appPackage || ""}</div>
          ${downloadHtml}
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

// ==========================================
// 4. وظائف لوحة تحكم الأدمن (عرض الكل + تحديث الحالة ورابط APK + حذف)
// ==========================================
async function loadAllAdminOrders() {
  const adminList = document.getElementById("admin-orders-list");
  if (!adminList || !db) return;

  adminList.innerHTML = `<p class="muted">جاري جلب جميع الطلبات من السحابة...</p>`;
  try {
    const snap = await getDocs(collection(db, "app_requests"));
    if (snap.empty) {
      adminList.innerHTML = `<p class="muted">لا توجد طلبات تطبيقات في قاعدة البيانات حالياً.</p>`;
      return;
    }

    adminList.innerHTML = "";
    snap.forEach((docSnap) => {
      const data = docSnap.data();
      const id = docSnap.id;

      const card = document.createElement("div");
      card.style.cssText = "background:#1b2436; border:1px solid #273349; border-radius:14px; padding:14px; display:flex; flex-direction:column; gap:10px;";

      card.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <strong style="color:#f59e0b; font-size:1rem;">👑 ${data.appName || "بدون اسم"}</strong>
          <span style="font-size:0.75rem; color:#94a3b8;" dir="ltr">${data.appPackage || ""}</span>
        </div>
        <div style="font-size:0.84rem; color:#cbd5e1;"><strong>الفكرة:</strong> ${data.appIdea || "-"}</div>
        <div style="font-size:0.8rem; color:#94a3b8;">
          <strong>المصدر (${data.sourceType || "url"}):</strong>
          <span dir="ltr" style="word-break:break-all;">${(data.sourceValue || "").slice(0, 120)}</span>
        </div>
        <div style="font-size:0.78rem; color:#64748b;">المستخدم: ${data.userEmail || "زائر"}</div>

        <div style="display:flex; flex-wrap:wrap; gap:8px; margin-top:4px;">
          <select id="status-${id}" style="flex:1; min-width:130px; padding:8px; border-radius:8px; background:#121826; color:#f8fafc; border:1px solid #273349;">
            <option value="قيد المراجعة" ${data.status === "قيد المراجعة" ? "selected" : ""}>⏳ قيد المراجعة</option>
            <option value="جاري البناء" ${data.status === "جاري البناء" ? "selected" : ""}>🔨 جاري البناء</option>
            <option value="جاهز للتحميل" ${data.status === "جاهز للتحميل" ? "selected" : ""}>✅ جاهز للتحميل</option>
          </select>
          <input type="url" id="apk-${id}" placeholder="رابط تحميل APK (MediaFire / Drive)" value="${data.apkUrl || ""}" dir="ltr" style="flex:2; min-width:180px; padding:8px; border-radius:8px; background:#121826; color:#f8fafc; border:1px solid #273349;" />
        </div>

        <div style="display:flex; gap:8px; justify-content:flex-end;">
          <button type="button" data-save-id="${id}" class="btn-outline" style="border-color:#10b981; color:#10b981;">💾 حفظ التحديث</button>
          <button type="button" data-del-id="${id}" class="btn-danger-sm">🗑️ حذف</button>
        </div>
      `;

      // زر حفظ تحديث الحالة ورابط التحميل
      card.querySelector(`[data-save-id="${id}"]`).addEventListener("click", async () => {
        const newStatus = document.getElementById(`status-${id}`).value;
        const newApkUrl = document.getElementById(`apk-${id}`).value.trim();
        try {
          await updateDoc(doc(db, "app_requests", id), {
            status: newStatus,
            apkUrl: newApkUrl
          });
          alert("✅ تم تحديث الطلب بنجاح!");
        } catch (err) {
          alert("خطأ أثناء التحديث: " + err.message);
        }
      });

      // زر حذف الطلب
      card.querySelector(`[data-del-id="${id}"]`).addEventListener("click", async () => {
        if (!confirm("هل أنت متأكد من حذف هذا الطلب نهائياً؟")) return;
        try {
          await deleteDoc(doc(db, "app_requests", id));
          card.remove();
        } catch (err) {
          alert("خطأ أثناء الحذف: " + err.message);
        }
      });

      adminList.appendChild(card);
    });
  } catch (err) {
    adminList.innerHTML = `<p class="muted">تعذر جلب الطلبات: ${err.message}</p>`;
  }
}
