// مسار الملف: api/config.js
export default function handler(req, res) {
    // السماح بطلبات POST فقط
    if (req.method !== "POST") {
        return res.status(405).json({ error: "Method Not Allowed" });
    }

    const { password } = req.body || {};

    // التحقق من الكلمة السرية المخزنة في متغيرات Vercel
    if (!password || password !== process.env.APP_SECRET_PASS) {
        return res.status(401).json({ error: "كلمة السر السرية غير صحيحة!" });
    }

    // إرجاع إعدادات Firebase من متغيرات البيئة في Vercel
    return res.status(200).json({
        apiKey: process.env.FIREBASE_API_KEY,
        authDomain: process.env.FIREBASE_AUTH_DOMAIN,
        projectId: process.env.FIREBASE_PROJECT_ID,
        storageBucket: process.env.FIREBASE_STORAGE_BUCKET,
        messagingSenderId: process.env.FIREBASE_MESSAGING_SENDER_ID,
        appId: process.env.FIREBASE_APP_ID
    });
}
