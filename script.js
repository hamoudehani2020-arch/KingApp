import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
    getAuth,
    GoogleAuthProvider,
    GithubAuthProvider,
    signInWithPopup,
    onAuthStateChanged,
    signOut
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
    getFirestore,
    collection,
    addDoc,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const VAULT_URL = "https://valuessecrecy.vercel.app";

let auth = null;
let db = null;
let currentUser = null;

// جلب إعدادات Firebase من الرابط الخارجي دون كشف أي مفاتيح في GitHub
async function initFirebaseFromVault() {
    try {
        const response = await fetch(VAULT_URL);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);

        const rawText = await response.text();
        let firebaseConfig;

        try {
            firebaseConfig = JSON.parse(rawText);
        } catch {
            // في حال كانت الصفحة تعرض JSON داخل عناصر HTML، نستخرج كائن JSON من النص
            const doc = new DOMParser().parseFromString(rawText, "text/html");
            const textContent = doc.body.textContent || "";
            const jsonMatch = textContent.match(/\{[\s\S]*"apiKey"[\s\S]*\}/);
            if (!jsonMatch) throw new Error("تعذر استخراج كائن JSON من رابط الإعدادات");
            firebaseConfig = JSON.parse(jsonMatch[0]);
        }

        const app = initializeApp(firebaseConfig);
        auth = getAuth(app);
        db = getFirestore(app);

        onAuthStateChanged(auth, (user) => {
            currentUser = user;
            updateAuthUI(user);
        });
    } catch (error) {
        console.error("خطأ في تحميل إعدادات Firebase من Vault:", error);
    }
}

// دوال تسجيل الدخول والخروج
window.loginWithGoogle = async () => {
    if (!auth) {
        alert("جاري تحميل نظام تسجيل الدخول، يرجى الانتظار لحظة والمحاولة مجدداً.");
        return;
    }
    try {
        await signInWithPopup(auth, new GoogleAuthProvider());
    } catch (err) {
        alert("فشل تسجيل الدخول عبر Google: " + err.message);
    }
};

window.loginWithGithub = async () => {
    if (!auth) {
        alert("جاري تحميل نظام تسجيل الدخول، يرجى الانتظار لحظة والمحاولة مجدداً.");
        return;
    }
    try {
        await signInWithPopup(auth, new GithubAuthProvider());
    } catch (err) {
        alert("فشل تسجيل الدخول عبر GitHub: " + err.message);
    }
};

window.logoutUser = async () => {
    if (auth) await signOut(auth);
};

function updateAuthUI(user) {
    const authBox = document.getElementById("authStatusBox");
    if (!authBox) return;

    if (user) {
        const displayName = user.displayName || user.email || "مستخدم KingApp";
        authBox.innerHTML = `
            <span style="color:#ffb703; font-weight:700; font-size:0.85rem;">👑 ${displayName}</span>
            <button onclick="logoutUser()" class="copy-btn">خروج</button>
        `;
    } else {
        authBox.innerHTML = `
            <button onclick="loginWithGoogle()" class="copy-btn">دخول Google</button>
            <button onclick="loginWithGithub()" class="copy-btn">دخول GitHub</button>
        `;
    }
}

// حفظ طلب التطبيق في قاعدة بيانات Firestore
async function saveRequestToFirestore(requestData) {
    if (!db) return;
    try {
        await addDoc(collection(db, "app_requests"), {
            ...requestData,
            userId: currentUser ? currentUser.uid : "guest",
            userEmail: currentUser ? currentUser.email : "غير مسجل",
            status: "قيد المراجعة",
            createdAt: serverTimestamp()
        });
    } catch (err) {
        console.error("تعذر حفظ الطلب في قاعدة البيانات:", err);
    }
}

// ==========================================
// عناصر التحكم والمعاينة في واجهة KingApp
// ==========================================
const tabBtns = document.querySelectorAll(".tab-btn");
const urlInputGroup = document.getElementById("urlInputGroup");
const htmlInputGroup = document.getElementById("htmlInputGroup");

const appNameInput = document.getElementById("appName");
const packageNameInput = document.getElementById("packageName");
const appIdeaInput = document.getElementById("appIdea");
const ideaError = document.getElementById("ideaError");
const appUrlInput = document.getElementById("appUrl");
const appHtmlInput = document.getElementById("appHtml");
const appIconInput = document.getElementById("appIcon");
const themeColorInput = document.getElementById("themeColor");
const optFullscreen = document.getElementById("optFullscreen");
const optSplash = document.getElementById("optSplash");
const optZoom = document.getElementById("optZoom");
const optJs = document.getElementById("optJs");

const previewStatusBar = document.getElementById("previewStatusBar");
const previewHeader = document.getElementById("previewHeader");
const previewIcon = document.getElementById("previewIcon");
const previewTitle = document.getElementById("previewTitle");
const screenAppName = document.getElementById("screenAppName");
const screenUrlText = document.getElementById("screenUrlText");
const runLivePreview = document.getElementById("runLivePreview");
const liveIframe = document.getElementById("liveIframe");
const screenPlaceholder = document.querySelector(".screen-placeholder");

const buildAppBtn = document.getElementById("buildAppBtn");
const buildModal = document.getElementById("buildModal");
const copyEmailBtn = document.getElementById("copyEmailBtn");
const sendGmailBtn = document.getElementById("sendGmailBtn");
const sendDefaultMailBtn = document.getElementById("sendDefaultMailBtn");
const closeBuildModal = document.getElementById("closeBuildModal");

let currentMode = "url";

// التبديل بين وضع الرابط ووضع كود HTML
tabBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
        tabBtns.forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        currentMode = btn.dataset.type;

        if (currentMode === "url") {
            urlInputGroup.classList.remove("hidden");
            htmlInputGroup.classList.add("hidden");
            screenUrlText.textContent = appUrlInput.value || "https://example.com";
        } else {
            urlInputGroup.classList.add("hidden");
            htmlInputGroup.classList.remove("hidden");
            screenUrlText.textContent = "Custom HTML Code Mode";
        }
        resetPreviewScreen();
    });
});

// تحديث الاسم والرابط مباشرة في شاشة الهاتف
appNameInput.addEventListener("input", () => {
    const val = appNameInput.value.trim() || "تطبيقي الملكي";
    previewTitle.textContent = val;
    screenAppName.textContent = val;
});

appUrlInput.addEventListener("input", () => {
    if (currentMode === "url") {
        screenUrlText.textContent = appUrlInput.value.trim() || "https://example.com";
    }
});

// إزالة رسالة الخطأ بمجرد الكتابة في حقل فكرة التطبيق
appIdeaInput.addEventListener("input", () => {
    if (appIdeaInput.value.trim() !== "") {
        appIdeaInput.classList.remove("input-error");
        ideaError.classList.add("hidden");
    }
});

// تغيير لون شريط الحالة
themeColorInput.addEventListener("input", () => {
    previewStatusBar.style.backgroundColor = themeColorInput.value;
});

// وضع ملء الشاشة
optFullscreen.addEventListener("change", () => {
    if (optFullscreen.checked) {
        previewHeader.classList.add("hidden");
    } else {
        previewHeader.classList.remove("hidden");
    }
});

// رفع ومعاينة أيقونة التطبيق
appIconInput.addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (file) {
        const reader = new FileReader();
        reader.onload = (event) => {
            previewIcon.src = event.target.result;
        };
        reader.readAsDataURL(file);
    }
});

// تشغيل المعاينة الحية داخل إطار الهاتف
runLivePreview.addEventListener("click", () => {
    screenPlaceholder.classList.add("hidden");
    liveIframe.classList.remove("hidden");

    if (currentMode === "url") {
        liveIframe.src = appUrlInput.value.trim() || "https://example.com";
    } else {
        const htmlContent = appHtmlInput.value || "<h2 style='font-family:sans-serif;text-align:center;margin-top:50px;'>أهلاً بك في KingApp!</h2>";
        liveIframe.srcdoc = htmlContent;
    }
});

function resetPreviewScreen() {
    liveIframe.classList.add("hidden");
    liveIframe.src = "about:blank";
    screenPlaceholder.classList.remove("hidden");
}

// التحقق من الحقل الإجباري، الحفظ في Firestore، وتجهيز رابط Gmail
buildAppBtn.addEventListener("click", async () => {
    const appIdea = appIdeaInput.value.trim();

    if (!appIdea) {
        appIdeaInput.classList.add("input-error");
        ideaError.classList.remove("hidden");
        appIdeaInput.focus();
        return;
    }

    const appName = appNameInput.value.trim() || "تطبيقي الملكي";
    const pkgName = packageNameInput.value.trim() || "com.kingapp.myapp";
    const sourceValue = currentMode === "url" ? appUrlInput.value.trim() : appHtmlInput.value.trim();
    const sourceInfo = currentMode === "url"
        ? `رابط الموقع: ${sourceValue}`
        : `نوع المشروع: كود HTML مخصص\nالكود:\n${sourceValue.slice(0, 800)}`;

    const featuresList = [
        optSplash.checked ? "شاشة ترحيب" : null,
        optFullscreen.checked ? "ملء الشاشة" : null,
        optZoom.checked ? "تفعيل التكبير" : null,
        optJs.checked ? "تفعيل JavaScript" : null
    ].filter(Boolean);

    const featuresText = featuresList.join("، ") || "افتراضية";

    // حفظ الطلب في قاعدة البيانات
    await saveRequestToFirestore({
        appName,
        packageName: pkgName,
        appIdea,
        mode: currentMode,
        source: sourceValue,
        themeColor: themeColorInput.value,
        features: featuresList
    });

    const targetEmail = "kingapp.19k@gmail.com";
    const subject = `طلب إنشاء تطبيق عبر KingApp: ${appName}`;
    const body = `مرحباً فريق KingApp،\n\n` +
                 `أرغب بإنشاء تطبيقي بالمواصفات التالية:\n` +
                 `• اسم التطبيق: ${appName}\n` +
                 `• فكرة التطبيق: ${appIdea}\n` +
                 `• اسم الحزمة (Package): ${pkgName}\n` +
                 `• ${sourceInfo}\n` +
                 `• لون شريط الحالة: ${themeColorInput.value}\n` +
                 `• الخصائص المفعلة: ${featuresText}\n\n` +
                 `بانتظار إنشاء التطبيق وتسليمي توقيعه (SHA-26) وملف توقيع التطبيق (.k12).`;

    const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(targetEmail)}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    const mailtoUrl = `mailto:${targetEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

    sendGmailBtn.href = gmailUrl;
    sendDefaultMailBtn.href = mailtoUrl;
    buildModal.classList.add("active");
});

// زر نسخ البريد الإلكتروني
copyEmailBtn.addEventListener("click", () => {
    navigator.clipboard.writeText("kingapp.19k@gmail.com").then(() => {
        copyEmailBtn.textContent = "تم النسخ ✅";
        setTimeout(() => {
            copyEmailBtn.textContent = "نسخ 📋";
        }, 2000);
    });
});

// إغلاق النافذة
closeBuildModal.addEventListener("click", () => {
    buildModal.classList.remove("active");
});

buildModal.addEventListener("click", (e) => {
    if (e.target === buildModal) {
        buildModal.classList.remove("active");
    }
});

// بدء تهيئة Firebase من Vault فور تحميل الصفحة
initFirebaseFromVault();
