// api/easy-status.js — Consulta sesión por ?session_id=...
export default async function handler(req, res) {
  const { session_id } = req.query || {};
  const apiKey = process.env.EASYCOEXISTENCE_API_KEY;
  if (!apiKey) return res.status(500).json({ error: 'Falta EASYCOEXISTENCE_API_KEY' });
  if (!session_id) return res.status(400).json({ error: 'Falta session_id' });
  const EASY_BASE = process.env.EASYCOEXISTENCE_BASE_URL || 'https://api.easycoexistence.com';
  try {
    const r = await fetch(`${EASY_BASE}/connect-sessions/${session_id}`, { headers: { 'Authorization': `Bearer ${apiKey}` } });
    const data = await r.json().catch(() => ({}));
    return res.status(r.status).json(data);
  } catch (e) {
    return res.status(500).json({ error: String(e.message || e) });
  }
}
