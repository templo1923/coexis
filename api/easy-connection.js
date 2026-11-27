export default async function handler(req, res) {
  const { session, external_ref } = req.query || {};
  if (!session) return res.status(400).json({ error: 'Falta session' });

  const apiKey = process.env.EASYCOEXISTENCE_API_KEY || process.env.EC_API_KEY;
  const base = 'https://easycoexistence.com/api/v1';
  const headers = { 'Authorization': `Bearer ${apiKey}`, 'Content-Type': 'application/json' };

  // Easy a veces lo expone como connect-session y a veces como connection, probamos los 2
  const tries = [
    `${base}/connect-sessions/${session}`,
    `${base}/connections/${session}`,
    `${base}/connections?session_id=${session}`,
    external_ref ? `${base}/connections?external_ref=${external_ref}` : null,
  ].filter(Boolean);

  let data = null, lastError = null;
  for (const url of tries) {
    try {
      const r = await fetch(url, { headers });
      const j = await r.json().catch(() => ({}));
      if (r.ok && (j.id || j.connection || j.data || j.phone_number_id || j.waba_id)) {
        data = j.data || j.connection || j;
        break;
      }
      lastError = j;
    } catch (e) { lastError = { message: e.message }; }
  }

  if (!data) return res.status(404).json({ error: 'No se pudo traer la conexión de Easy', detail: lastError, tries });

  // Normalizamos como lo pide tu panel
  return res.status(200).json({
    session,
    external_ref: data.external_ref || external_ref || '',
    status: data.status || 'connected',
    number: data.phone_number || data.number || data.display_phone_number || '',
    waba_id: data.waba_id || data.whatsapp_business_account_id || '',
    phone_number_id: data.phone_number_id || data.phone_id || '',
    app_id: data.app_id || data.application_id || '',
    access_token: data.access_token || data.token || '',
    webhook_url: data.webhook_url || data.callback_url || '',
    webhook_verify_token: data.webhook_verify_token || data.verify_token || '',
    inbound_mode: data.inbound_mode || data.mode || '',
    raw: data
  });
}
