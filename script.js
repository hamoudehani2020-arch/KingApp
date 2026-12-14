import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore, collection, addDoc, query, where, getDocs } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

let auth = null;
let db = null;
let currentUser = null;
let currentSource = "url";

// 1. نظام التبويبات والأزرار
const tabBtns = document.querySelectorAll(".tab-btn");
const tabContents = document.querySelectorAll(".tab-content");

function switchTab(tabId) {
  tabBtns.forEach(btn => btn.classList.toggle("active", btn.dataset.tab === tabId));
  tabContents.forEach(sec => {
    sec.classList.toggle("active", sec.id === tabId);
    sec.classList.toggle("hidden", sec.id !== tabId);
  });
}

tabBtns.forEach(btn => {
  btn.addEventListener("click", () => {
    if (btn.dataset.tab === "tab-preview") updatePreview();
    switchTab(btn.dataset.tab);
  });
});

const backBtn = document.querySelector(".back-to-builder");
if (backBtn) {
  backBtn.addEventListener("click", () => switchTab("tab-builder"));
}

// 2. أزرار التبديل بين رابط موقع أو كود مخصص
document.querySelectorAll(".source-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".source-btn").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    currentSource = btn.dataset.source;
    document.getElementById("source-url-box").classList.toggle("hidden", currentSource !== "url");
    document.getElementById("source-code-box").classList.toggle("hidden", currentSource !== "code");
  });
});

// 3. تحديث شاشة الهاتف للمعاينة الحية
function updatePreview() {
  const title = document.getElementById("app-name").value || "تطبيقي الملكي";
  const color = document.getElementById("theme-color").value;
  const iframe = document.getElementById("preview-iframe");

  document.getElementById("preview-title").textContent = title;
  document.getElementById("phone-statusbar").style.background = color;

  if (currentSource === "url") {
    iframe.removeAttribute("srcdoc");
    iframe.src = document.getElementById("app-url").value || "https://example.com";
  } else {
    iframe.removeAttribute("src");
    iframe.srcdoc = document.getElementById("app-code").value;
  }
}

// 4. زر المتابعة الرئيسي
const continueBtn = document.getElementById("btn-continue-email");
if (continueBtn) {
  continueBtn.addEventListener("click", async () => {
    const appName = document.getElementById("app-name").value.trim() || "تطبيقي الملكي";
    const appPkg = document.getElementById("app-package").value.trim() || "com.kingapp.myapp";
    const appIdea = document.getElementById("app-idea").value.trim();
    const themeColor = document.getElementById("theme-color").value;
    const sourceContent = currentSource === "url"
      ? document.getElementById("app-url").value.trim()
      : document.getElementById("app-code").value.trim();

    if (!appIdea) {
      alert("⚠️ يرجى كتابة فكرة التطبيق قبل المتابعة!");
      document.getElementById("app-idea").focus();
      return;
    }

    let orderId = "طلب مباشر";

    if (db && currentUser) {
      try {
        const docRef = await addDoc(collection(db, "apps"), {
          uid: currentUser.uid,
          email: currentUser.email,
          name: appName,
          packageId: appPkg,
          idea: appIdea,
          sourceType: currentSource,
          content: sourceContent,
          themeColor: themeColor,
          createdAt: new Date().toISOString()
        });
        orderId = docRef.id;
        document.getElementById("order-id").textContent = orderId;
        document.getElementById("order-success").classList.remove("hidden");
        loadSavedApps();
      } catch (e) {
        console.warn("لم يتم الحفظ السحابي، سيتم المتابعة عبر البريد:", e);
      }
    }

    const subject = encodeURIComponent(`طلب إنشاء تطبيق جديد - ${appName}`);
    const body = encodeURIComponent(
      `مرحباً فريق KingApp 👑،\n\n` +
      `أرغب ببناء تطبيقي بالمواصفات التالية:\n` +
      `• رقم الطلب: ${orderId}\n` +
      `• اسم التطبيق: ${appName}\n` +
      `• اسم الحزمة (Package ID): ${appPkg}\n` +
      `• نوع المصدر: ${currentSource === "url" ? "رابط موقع (URL)" : "كود مخصص"}\n` +
      `• الرابط / الكود:\n${sourceContent}\n` +
      `• لون شريط الحالة: ${themeColor}\n` +
      `• فكرة التطبيق:\n${appIdea}\n`
    );

    window.location.href = `mailto:kingapp.19k@gmail.com?subject=${subject}&body=${body}`;
  });
}

// 5. نافذة تسجيل الدخول والخروج
const authModal = document.getElementById("auth-modal");
document.getElementById("login-btn").addEventListener("click", () => authModal.classList.remove("hidden"));
document.getElementById("close-modal-btn").addEventListener("click", () => authModal.classList.add("hidden"));

document.getElementById("google-login-btn").addEventListener("click", async () => {
  if (!auth) {
    alert("⚠️ جاري تحميل الاتصال بالسحابة...");
    return;
  }
  try {
    const provider = new GoogleAuthProvider();
    await signInWithPopup(auth, provider);
    authModal.classList.add("hidden");
  } catch (err) {
    alert("تعذر تسجيل الدخول: " + err.message);
  }
});

document.getElementById("logout-btn").addEventListener("click", () => {
  if (auth) signOut(auth);
});

// 6. قراءة الإعدادات من موقعك السري (valuessecrecy.vercel.app)
async function initFirebase() {
  try {
    const res = await fetch("https://valuessecrecy.vercel.app");
    const htmlText = await res.text();

    const parser = new DOMParser();
    const doc = parser.parseFromString(htmlText, "text/html");
    const secretEl = doc.getElementById("secret-data");

    if (!secretEl) {
      console.error("لم يتم العثور على وسم secret-data في الموقع السري.");
      return;
    }

    const firebaseConfig = JSON.parse(secretEl.textContent.trim());

    const app = initializeApp(firebaseConfig);
    auth = getAuth(app);
    db = getFirestore(app);

    onAuthStateChanged(auth, (user) => {
      currentUser = user;
      if (user) {
        document.getElementById("login-btn").classList.add("hidden");
        document.getElementById("user-info").classList.remove("hidden");
        document.getElementById("user-avatar").src = user.photoURL || "";
        document.getElementById("user-name").textContent = user.displayName || "مستخدم";
        loadSavedApps();
      } else {
        document.getElementById("login-btn").classList.remove("hidden");
        document.getElementById("user-info").classList.add("hidden");
        document.getElementById("saved-apps-list").innerHTML = '<p class="muted">سجّل الدخول لعرض تطبيقاتك المحفوظة...</p>';
      }
    });
  } catch (err) {
    console.error("تعذر قراءة البيانات من الموقع السري:", err);
  }
}

// 7. تحميل التطبيقات المحفوظة
async function loadSavedApps() {
  if (!db || !currentUser) return;
  const listEl = document.getElementById("saved-apps-list");
  listEl.innerHTML = "<p>جاري تحميل تطبيقاتك...</p>";

  try {
    const q = query(collection(db, "apps"), where("uid", "==", currentUser.uid));
    const snap = await getDocs(q);

    if (snap.empty) {
      listEl.innerHTML = "<p>لا توجد تطبيقات محفوظة بعد.</p>";
      return;
    }

    listEl.innerHTML = "";
    snap.forEach(doc => {
      const data = doc.data();
      listEl.innerHTML += `
        <div class="saved-item">
          <strong>👑 ${data.name}</strong>
          <div style="font-size:0.8rem; color:#94a3b8;">${data.packageId}</div>
          <p style="font-size:0.85rem; margin-top:4px;">${data.idea}</p>
        </div>
      `;
    });
  } catch (err) {
    listEl.innerHTML = "<p>حدث خطأ أثناء جلب التطبيقات.</p>";
  }
}

initFirebase();
