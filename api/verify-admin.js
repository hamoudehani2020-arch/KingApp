export default function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ ok: false, error: "Method Not Allowed" });
  }

  const { pin } = req.body || {};
  const secretPin = process.env.ADMIN_PIN;

  if (!secretPin) {
    return res.status(500).json({ ok: false, error: "المتغير ADMIN_PIN غير مضاف في إعدادات Vercel" });
  }

  if (String(pin).trim() === String(secretPin).trim()) {
    return res.status(200).json({ ok: true });
  }

  return res.status(401).json({ ok: false, error: "رمز الـ PIN غير صحيح" });
}
