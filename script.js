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
import {
  getFirestore,
  collection,
  addDoc,
  query,
  where,
  getDocs,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

let app, auth, db;
let currentUser = null;
const provider = new GoogleAuthProvider();

// 1. تهيئة النظام وجلب مفاتيح Firebase من index1.html في valuessecrecy
async function initKingApp() {
  try {
    const response = await fetch("https://valuessecrecy.vercel.app/index1.html");
    if (!response.ok) throw new Error(`HTTP ${response.status}`);

    const rawText = await response.text();
    // تنظيف النص في حال وجود أي فراغات أو وسوم زائدة قبل استخراج JSON
    const jsonMatch = rawText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error("تنسيق JSON غير صالح في الخزنة");

    const firebaseConfig = JSON.parse(jsonMatch[0]);

    app = initializeApp(firebaseConfig);
    auth = getAuth(app);
    db = getFirestore(app);

    // معالجة نتيجة تسجيل الدخول عبر Redirect (خاصة لمتصفحات الجوال)
    await getRedirectResult(auth).catch((err) => console.warn("Redirect check:", err));

    // مراقبة حالة المستخدم
    onAuthStateChanged(auth, (user) => {
      currentUser = user;
      updateAuthUI(user);
      if (user) {
        loadSavedApps(user.uid);
      }
    });
  } catch (error) {
    console.error("فشل تهيئة Firebase:", error);
    alert("تعذر الاتصال بالخزنة، تأكد من إعدادات CORS في valuessecrecy أو اتصال الإنترنت.");
  }
}

// 2. تحديث واجهة تسجيل الدخول في الشريط العلوي
function updateAuthUI(user) {
  const loginTriggerBtn = document.querySelector("#loginBtn, .login-btn, [data-action='login']");
  const userProfileBox = document.getElementById("userProfile");

  if (user) {
    if (loginTriggerBtn) {
      loginTriggerBtn.innerHTML = `👤 ${user.displayName || "حسابي"} (خروج)`;
      loginTriggerBtn.onclick = async () => {
        if (confirm("هل تريد تسجيل الخروج من KingApp؟")) {
          await signOut(auth);
        }
      };
    }
    if (userProfileBox) {
      userProfileBox.style.display = "flex";
      userProfileBox.textContent = user.email;
    }
  } else {
    if (loginTriggerBtn) {
      loginTriggerBtn.innerHTML = "تسجيل الدخول";
      loginTriggerBtn.onclick = openLoginModal;
    }
    if (userProfileBox) {
      userProfileBox.style.display = "none";
    }
  }
}

// 3. فتح نافذة تسجيل الدخول وتنفيذ الدخول عبر Google
function openLoginModal() {
  const modal = document.getElementById("loginModal") || document.querySelector(".modal");
  if (modal) {
    modal.style.display = "flex";
  } else {
    handleGoogleSignIn();
  }
}

async function handleGoogleSignIn() {
  if (!auth) {
    alert("جاري تحميل النظام، انتظر ثانية ثم أعد المحاولة...");
    return;
  }
  try {
    await signInWithPopup(auth, provider);
    const modal = document.getElementById("loginModal") || document.querySelector(".modal");
    if (modal) modal.style.display = "none";
  } catch (error) {
    if (error.code === "auth/popup-blocked" || error.code === "auth/popup-closed-by-user") {
      await signInWithRedirect(auth, provider);
    } else {
      console.error("Google Sign-In Error:", error);
      alert("خطأ في تسجيل الدخول: " + error.message);
    }
  }
}

// 4. ربط أزرار الواجهة والتبويبات والمعاينة الحية
function setupUIEvents() {
  // ربط زر تسجيل الدخول عبر Google داخل النافذة المنبثقة
  const googleSignInBtn = document.querySelector("#googleLoginBtn, .google-btn, [data-provider='google']");
  if (googleSignInBtn) {
    googleSignInBtn.addEventListener("click", handleGoogleSignIn);
  }

  // إغلاق النافذة المنبثقة عند الضغط خارجها أو على زر الإغلاق
  const closeModalBtn = document.querySelector(".close-modal, #closeLoginModal");
  if (closeModalBtn) {
    closeModalBtn.addEventListener("click", () => {
      const modal = document.getElementById("loginModal") || document.querySelector(".modal");
      if (modal) modal.style.display = "none";
    });
  }

  // التبديل بين التبويبات (صانع التطبيقات / المعاينة الحية / تطبيقاتي المحفوظة / الأدمن)
  const tabButtons = document.querySelectorAll("[data-tab], .tab-btn");
  const tabContents = document.querySelectorAll(".tab-content, [data-tab-content]");

  tabButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.getAttribute("data-tab");
      if (!target) return;

      tabButtons.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");

      tabContents.forEach((section) => {
        const match = section.id === target || section.getAttribute("data-tab-content") === target;
        section.style.display = match ? "block" : "none";
      });

      if (target === "preview" || target === "live-preview") {
        updateLivePreview();
      }
    });
  });

  // زر متابعة وإرسال الطلب عبر البريد + الحفظ في Firestore
  const submitBtn = document.querySelector("#submitAppBtn, .submit-btn, button[type='submit']");
  if (submitBtn) {
    submitBtn.addEventListener("click", async (e) => {
      e.preventDefault();
      await submitAppRequest();
    });
  }
}

// 5. تحديث المعاينة الحية للهاتف
function updateLivePreview() {
  const urlInput = document.querySelector("input[type='url'], #appUrl");
  const colorInput = document.querySelector("input[type='color'], #statusBarColor");
  const previewFrame = document.querySelector("#previewFrame, iframe");
  const previewStatusBar = document.querySelector("#previewStatusBar, .phone-status-bar");

  if (previewStatusBar && colorInput) {
    previewStatusBar.style.backgroundColor = colorInput.value;
  }
  if (previewFrame && urlInput && urlInput.value.trim()) {
    previewFrame.src = urlInput.value.trim();
  }
}

// 6. جمع بيانات التطبيق، حفظها في Firebase، وفتح البريد لإرسالها إلى kingapp.19k@gmail.com
async function submitAppRequest() {
  const appName = (document.querySelector("#appName, input[placeholder*='تطبيقي الملكي']")?.value || "").trim();
  const packageId = (document.querySelector("#packageId, input[placeholder*='com.kingapp']")?.value || "").trim();
  const appIdea = (document.querySelector("#appIdea, textarea")?.value || "").trim();
  const appUrl = (document.querySelector("#appUrl, input[type='url']")?.value || "").trim();
  const statusColor = document.querySelector("#statusBarColor, input[type='color']")?.value || "#d49b00";

  if (!appName || !packageId) {
    alert("يرجى إدخال اسم التطبيق واسم الحزمة (Package ID) أولاً.");
    return;
  }

  const appData = {
    appName,
    packageId,
    appIdea,
    appUrl,
    statusColor,
    userId: currentUser ? currentUser.uid : "guest",
    userEmail: currentUser ? currentUser.email : "غير مسجل",
    createdAt: new Date().toISOString()
  };

  // حفظ في Firestore إذا كان المستخدم مسجلاً
  if (db && currentUser) {
    try {
      await addDoc(collection(db, "apps"), {
        ...appData,
        timestamp: serverTimestamp()
      });
      loadSavedApps(currentUser.uid);
    } catch (err) {
      console.warn("لم يتم الحفظ في Firestore:", err);
    }
  }

  // تجهيز رسالة البريد الإلكتروني إلى kingapp.19k@gmail.com
  const subject = encodeURIComponent(`طلب إنشاء تطبيق جديد: ${appName} (${packageId})`);
  const body = encodeURIComponent(
    `مرحباً فريق KingApp، أرغب بتحويل مشروعي إلى تطبيق أندرويد APK:\n\n` +
    `• اسم التطبيق: ${appName}\n` +
    `• اسم الحزمة (Package ID): ${packageId}\n` +
    `• رابط الموقع / المصدر: ${appUrl || "كود مخصص"}\n` +
    `• فكرة التطبيق ومميزاته: ${appIdea || "غير محدد"}\n` +
    `• لون شريط الحالة: ${statusColor}\n` +
    `• حساب المستخدم: ${appData.userEmail}\n`
  );

  window.location.href = `mailto:kingapp.19k@gmail.com?subject=${subject}&body=${body}`;
}

// 7. جلب التطبيقات المحفوظة للمستخدم من Firestore
async function loadSavedApps(uid) {
  const listContainer = document.getElementById("savedAppsList");
  if (!db || !listContainer) return;

  try {
    const q = query(collection(db, "apps"), where("userId", "==", uid));
    const snapshot = await getDocs(q);

    if (snapshot.empty) {
      listContainer.innerHTML = "<p style='text-align:center;color:#aaa;'>لا توجد تطبيقات محفوظة بعد.</p>";
      return;
    }

    listContainer.innerHTML = "";
    snapshot.forEach((doc) => {
      const data = doc.data();
      const card = document.createElement("div");
      card.style.cssText = "background:#1e1e1e;padding:12px;border-radius:10px;margin-bottom:10px;border:1px solid #333;";
      card.innerHTML = `
        <strong style="color:#f5b014;">👑 ${data.appName}</strong>
        <div style="font-size:12px;color:#bbb;margin-top:4px;">الحزمة: ${data.packageId}</div>
        <div style="font-size:12px;color:#888;margin-top:2px;">الرابط: ${data.appUrl || "كود مخصص"}</div>
      `;
      listContainer.appendChild(card);
    });
  } catch (err) {
    console.error("خطأ في جلب التطبيقات المحفوظة:", err);
  }
}

// تشغيل التهيئة عند تحميل الصفحة
document.addEventListener("DOMContentLoaded", () => {
  setupUIEvents();
  initKingApp();
});
