export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const apiKey = process.env.EASYCOEXISTENCE_API_KEY || process.env.EC_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'Falta EASYCOEXISTENCE_API_KEY en Vercel' });
  }

  // FIJO, no usa la variable BASE_URL que te está tumbando el fetch
  const url = 'https://easycoexistence.com/api/v1/connect-sessions';

  const { webhook_url, webhook_verify_token, external_ref } = req.body || {};

  try {
    const r = await fetch(url, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        channel: 'whatsapp',
        redirect_url: 'https://coexis-one.vercel.app/connect-return.html',
        external_ref: external_ref || 'prueba-maikol-01',
        webhook_url,
        webhook_verify_token
      })
    });

    const data = await r.json().catch(() => ({}));
    if (!r.ok) {
      return res.status(r.status).json({ error: data.message || data.code || 'Error de Easy', detail: data, url });
    }
    return res.status(200).json(data);
  } catch (e) {
    return res.status(500).json({
      error: 'fetch failed en backend',
      url,
      message: e.message,
      cause: String(e.cause || '')
    });
  }
}
