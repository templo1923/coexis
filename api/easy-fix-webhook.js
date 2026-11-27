// Segun docs connect-links: si last_error empieza con "webhook_url was not applied",
// se arregla con PUT /connections/:id/webhook
// Docs: https://easycoexistence.com/docs/platforms/connect-links
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const { connection_id, webhook_url, webhook_verify_token } = req.body || {};
  if (!connection_id || !webhook_url || !webhook_verify_token) {
    return res.status(400).json({ error: 'Faltan connection_id, webhook_url y webhook_verify_token (los 3 juntos, como en la sesion)' });
  }
  const apiKey = process.env.EASYCOEXISTENCE_API_KEY || process.env.EC_API_KEY;
  const r = await fetch(`https://easycoexistence.com/api/v1/connections/${connection_id}/webhook`, {
    method: 'PUT',
    headers: { 'Authorization': `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ webhook_url, webhook_verify_token })
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) return res.status(r.status).json({ error: 'PUT webhook fallo', detail: j });
  return res.status(200).json({ ok: true, ...j });
}
