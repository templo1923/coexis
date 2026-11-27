export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const apiKey = process.env.EASYCOEXISTENCE_API_KEY || process.env.EC_API_KEY;
  const baseUrl = (process.env.EASYCOEXISTENCE_BASE_URL || 'https://easycoexistence.com/api/v1').replace(/\/$/, '');

  if (!apiKey) {
    return res.status(500).json({ error: 'Falta EASYCOEXISTENCE_API_KEY en Vercel' });
  }

  const { webhook_url, webhook_verify_token, external_ref } = req.body || {};

  try {
    const r = await fetch(`${baseUrl}/connect-sessions`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        channel: 'whatsapp',
        redirect_url: 'https://coexis-one.vercel.app/connect-return.html',
        external_ref: external_ref || 'maik',
        webhook_url,
        webhook_verify_token
      })
    });

    const data = await r.json().catch(() => ({}));

    if (!r.ok) {
      // Esto es lo importante: ahora sí te va a decir el error real de Easy
      return res.status(r.status).json({ error: data.message || data.code || 'Error de Easy', detail: data });
    }

    return res.status(200).json(data);
  } catch (e) {
    return res.status(500).json({ error: 'fetch failed en backend: ' + e.message });
  }
}
