// عناصر التحكم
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

// عناصر المعاينة
const previewStatusBar = document.getElementById("previewStatusBar");
const previewHeader = document.getElementById("previewHeader");
const previewIcon = document.getElementById("previewIcon");
const previewTitle = document.getElementById("previewTitle");
const screenAppName = document.getElementById("screenAppName");
const screenUrlText = document.getElementById("screenUrlText");
const runLivePreview = document.getElementById("runLivePreview");
const liveIframe = document.getElementById("liveIframe");
const screenPlaceholder = document.querySelector(".screen-placeholder");

// عناصر نافذة البريد الإلكتروني
const buildAppBtn = document.getElementById("buildAppBtn");
const buildModal = document.getElementById("buildModal");
const copyEmailBtn = document.getElementById("copyEmailBtn");
const sendGmailBtn = document.getElementById("sendGmailBtn");
const sendDefaultMailBtn = document.getElementById("sendDefaultMailBtn");
const closeBuildModal = document.getElementById("closeBuildModal");

let currentMode = "url"; // url أو html

// التبديل بين وضع الرابط ووضع كود HTML
tabBtns.forEach(btn => {
    btn.addEventListener("click", () => {
        tabBtns.forEach(b => b.classList.remove("active"));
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

// التحقق من الحقل الإجباري وتجهيز رابط Gmail
buildAppBtn.addEventListener("click", () => {
    const appIdea = appIdeaInput.value.trim();

    if (!appIdea) {
        appIdeaInput.classList.add("input-error");
        ideaError.classList.remove("hidden");
        appIdeaInput.focus();
        return;
    }

    const appName = appNameInput.value.trim() || "تطبيقي الملكي";
    const pkgName = packageNameInput.value.trim() || "com.kingapp.myapp";
    const sourceInfo = currentMode === "url" 
        ? `رابط الموقع: ${appUrlInput.value.trim()}` 
        : `نوع المشروع: كود HTML مخصص`;

    const features = [
        optSplash.checked ? "شاشة ترحيب" : null,
        optFullscreen.checked ? "ملء الشاشة" : null,
        optZoom.checked ? "تفعيل التكبير" : null,
        optJs.checked ? "تفعيل JavaScript" : null
    ].filter(Boolean).join("، ") || "افتراضية";

    const targetEmail = "kingapp.19k@gmail.com";
    const subject = `طلب إنشاء تطبيق عبر KingApp: ${appName}`;
    const body = `مرحباً فريق KingApp،\n\n` +
                 `أرغب بإنشاء تطبيقي بالمواصفات التالية:\n` +
                 `• اسم التطبيق: ${appName}\n` +
                 `• فكرة التطبيق: ${appIdea}\n` +
                 `• اسم الحزمة (Package): ${pkgName}\n` +
                 `• ${sourceInfo}\n` +
                 `• لون شريط الحالة: ${themeColorInput.value}\n` +
                 `• الخصائص المفعلة: ${features}\n\n` +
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
