// استيراد مكتبات Firebase (تأكد من إضافتها أو استيرادها كـ module في index.html)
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

let auth, db;
let currentUser = null;

// 1. جلب بيانات Firebase من الرابط السري وتهيئة التطبيق
async function initFirebaseFromVault() {
    try {
        const response = await fetch("https://valuessecrecy.vercel.app");
        if (!response.ok) throw new Error("فشل الاتصال بخزنة الإعدادات");
        
        const firebaseConfig = await response.json();
        const app = initializeApp(firebaseConfig);
        auth = getAuth(app);
        db = getFirestore(app);

        // مراقبة حالة تسجيل الدخول
        onAuthStateChanged(auth, (user) => {
            currentUser = user;
            updateAuthUI(user);
        });
        console.log("✅ تم ربط Firebase بنجاح");
    } catch (error) {
        console.error("❌ خطأ في جلب إعدادات Firebase:", error);
    }
}

// دوال تسجيل الدخول والخروج
window.loginWithGoogle = async () => {
    if (!auth) return alert("جاري تحميل نظام الدخول، حاول بعد لحظة...");
    try {
        await signInWithPopup(auth, new GoogleAuthProvider());
    } catch (err) {
        alert("خطأ في تسجيل الدخول عبر Google: " + err.message);
    }
};

window.loginWithGithub = async () => {
    if (!auth) return alert("جاري تحميل نظام الدخول، حاول بعد لحظة...");
    try {
        await signInWithPopup(auth, new GithubAuthProvider());
    } catch (err) {
        alert("خطأ في تسجيل الدخول عبر GitHub: " + err.message);
    }
};

window.logoutUser = async () => {
    if (auth) await signOut(auth);
};

// تحديث واجهة المستخدم حسب حالة الدخول
function updateAuthUI(user) {
    const authBox = document.getElementById("authStatusBox");
    if (!authBox) return;

    if (user) {
        authBox.innerHTML = `
            <span style="color:#ffb703; font-weight:700;">👑 ${user.displayName || user.email}</span>
            <button onclick="logoutUser()" class="copy-btn">خروج</button>
        `;
    } else {
        authBox.innerHTML = `
            <button onclick="loginWithGoogle()" class="copy-btn">دخول Google</button>
            <button onclick="loginWithGithub()" class="copy-btn">دخول GitHub</button>
        `;
    }
}

// 2. حفظ الطلب في Firestore عند الضغط على زر البناء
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
        console.log("✅ تم حفظ الطلب في قاعدة البيانات");
    } catch (e) {
        console.error("⚠️ تعذر حفظ الطلب في Firestore:", e);
    }
}

// تشغيل التهيئة عند فتح الصفحة
initFirebaseFromVault();
