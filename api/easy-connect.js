// api/easy-connect.js — Backend Vercel. La key SOLO aquí, desde process.env
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Use POST' });
  const { external_ref, webhook_url, webhook_verify_token, redirect_url } = req.body || {};
  if (!external_ref || !webhook_url || !webhook_verify_token || !redirect_url) {
    return res.status(400).json({ error: 'Faltan external_ref, webhook_url, webhook_verify_token, redirect_url' });
  }
  if (!webhook_url.startsWith('https://')) return res.status(400).json({ error: 'webhook_url debe ser https' });
  if (webhook_url.length > 200) return res.status(400).json({ error: 'webhook_url supera 200 caracteres' });

  const apiKey = process.env.EASYCOEXISTENCE_API_KEY;
  if (!apiKey) return res.status(500).json({ error: 'Falta EASYCOEXISTENCE_API_KEY en Vercel > Settings > Environment Variables' });

  const EASY_BASE = process.env.EASYCOEXISTENCE_BASE_URL || 'https://api.easycoexistence.com';
  try {
    const r = await fetch(`${EASY_BASE}/connect-sessions`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ channel: 'whatsapp', external_ref, redirect_url, webhook_url, webhook_verify_token }),
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) return res.status(r.status).json({ error: data.message || data.error || JSON.stringify(data), raw: data });
    return res.status(200).json({
      session_id: data.session_id || data.id,
      hosted_url: data.hosted_url || data.url || data.connect_url,
      external_ref: data.external_ref || external_ref,
      raw: data,
    });
  } catch (e) {
    return res.status(500).json({ error: String(e.message || e) });
  }
}
