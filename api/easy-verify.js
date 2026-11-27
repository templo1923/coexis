// Verificacion segun docs Easy + Graph API:
// - Token valido: GET /{phone_number_id} y GET /{waba_id}/message_templates con el token de credentials
// - Webhook: se verifica con webhook_url + last_error de Easy, NO con subscribed_apps.
//   Meta entrega directo a webhook_url. Si last_error empieza con "webhook_url was not applied", NO quedo.
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const { waba_id, phone_number_id, access_token, webhook_url, last_error, token_ready } = req.body || {};
  if (!waba_id || !phone_number_id) return res.status(400).json({ error: 'Faltan waba_id o phone_number_id' });
  if (!access_token) {
    return res.status(200).json({
      token_ready: !!token_ready,
      phone: { ok: false, note: 'Sin access_token: token_ready es false o la conexion no lo entrego. Hay que reconectar.' },
      waba_templates: { ok: false, note: 'Sin token no se puede consultar templates.' },
      webhook: { ok: false, aplicado: false, note: 'Sin token no se puede verificar completo.' },
      todo_ok: false,
      last_error: last_error || null
    });
  }
  const graph = 'https://graph.facebook.com/v25.0';
  async function get(path) {
    const r = await fetch(`${graph}${path}${path.includes('?') ? '&' : '?'}access_token=${encodeURIComponent(access_token)}`);
    const j = await r.json().catch(() => ({}));
    return { ok: r.ok, status: r.status, data: j };
  }
  const phone = await get(`/${phone_number_id}?fields=id,display_phone_number,verified_name,quality_rating,messaging_limit_tier,code_verification_status`);
  // Templates segun docs Messages: GET /{waba_id}/message_templates
  const templates = await get(`/${waba_id}/message_templates?fields=name,status,category,language&limit=1`);

  const webhookNoAplicado = last_error && String(last_error).startsWith('webhook_url was not applied');
  let webhookPing = { ok: false, status: 0, note: 'Sin webhook_url' };
  if (webhook_url && !webhookNoAplicado) {
    try {
      const pr = await fetch(webhook_url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ test: true, object: 'whatsapp_business_account' }) });
      webhookPing = { ok: true, status: pr.status, note: 'Tu endpoint responde (200/400/405 = vivo). La verificacion real de Meta es last_error.' };
    } catch (e) { webhookPing = { ok: false, status: 0, note: 'fetch failed: ' + e.message }; }
  } else if (webhookNoAplicado) {
    webhookPing = { ok: false, status: 0, note: 'Easy dice: ' + last_error };
  }

  return res.status(200).json({
    token_ready: !!token_ready,
    phone: { ok: phone.ok, status: phone.status, ...phone.data },
    waba_templates: { ok: templates.ok, status: templates.status, count: Array.isArray(templates.data?.data) ? templates.data.data.length : 0, sample: templates.data },
    webhook: { ok: !webhookNoAplicado && !!webhook_url, aplicado: !webhookNoAplicado, webhook_url: webhook_url || '', last_error: last_error || null, ping: webhookPing },
    todo_ok: phone.ok && templates.ok && !webhookNoAplicado && !!webhook_url
  });
}
