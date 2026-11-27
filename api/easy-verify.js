export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const { waba_id, phone_number_id, access_token, app_id, webhook_url } = req.body || {};
  if (!waba_id || !phone_number_id || !access_token) {
    return res.status(400).json({ error: 'Faltan waba_id, phone_number_id o access_token' });
  }

  const graph = 'https://graph.facebook.com/v25.0';
  const get = async (path) => {
    const r = await fetch(`${graph}${path}${path.includes('?') ? '&' : '?'}access_token=${encodeURIComponent(access_token)}`);
    const j = await r.json().catch(() => ({}));
    return { ok: r.ok, status: r.status, data: j };
  };

  // 1. El número existe y su calidad / límite
  const phone = await get(`/${phone_number_id}?fields=id,display_phone_number,verified_name,quality_rating,messaging_limit_tier,code_verification_status`);
  // 2. La WABA existe
  const waba = await get(`/${waba_id}?fields=id,name,account_review_status`);
  // 3. Qué apps están suscritas a esta WABA -> aquí sale la app de Easy
  const subs = await get(`/${waba_id}/subscribed_apps`);
  // 4. Ping al webhook de tu panel: ¿responde o está muerto?
  let webhookPing = { ok: false, status: 0, note: 'Sin webhook_url' };
  if (webhook_url) {
    try {
      const pr = await fetch(webhook_url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ test: true, object: 'whatsapp_business_account' }) });
      // 200, 400 o 405 = vivo, está escuchando. Solo fetch failed / timeout = muerto
      webhookPing = { ok: pr.status !== 0, status: pr.status, note: pr.status === 200 ? 'Responde OK' : 'Responde, está vivo' };
    } catch (e) {
      webhookPing = { ok: false, status: 0, note: 'fetch failed: ' + e.message };
    }
  }

  // App suscrita
  const apps = subs.data?.data || [];
  const appIds = apps.map(a => a.id);

  return res.status(200).json({
    phone: { ok: phone.ok, ...phone.data },
    waba: { ok: waba.ok, ...waba.data },
    subscribed_apps: { ok: subs.ok, apps, app_ids: appIds, count: apps.length },
    // La app que debe salir aquí es la de Easy. Si sale, Meta sí la tiene suscrita.
    app_id_esperada: app_id || '',
    app_id_coincide: app_id ? appIds.includes(String(app_id)) : null,
    webhook_url_esperada: webhook_url || '',
    webhook_ping: webhookPing,
    // OJO: el callback de Meta siempre es el de Easy, porque Easy es el Tech Provider.
    // Tu webhook de SellerChat no se ve en /subscriptions, se ve en el campo webhook_url de Easy.
    // Por eso el check real es: webhook_url de Easy == webhook_url de tu formulario + ping OK
    todo_ok: phone.ok && waba.ok && webhookPing.ok
  });
}
