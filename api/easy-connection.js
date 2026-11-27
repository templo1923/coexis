// Segun docs EasyCoexistence:
// GET /connect-sessions/:id -> connection_id, token_ready, webhook_url, last_error
// GET /connections/:id?credentials=1 -> waba_id, phone_number_id, webhook_url, credentials { graph_api_base, send_endpoint, access_token }
// Sin ?credentials=1 NO viene token.
// Docs: https://easycoexistence.com/docs/platforms/credentials
export default async function handler(req, res) {
  const { session, connection_id: qConnId, external_ref } = req.query || {};
  if (!session && !qConnId && !external_ref) return res.status(400).json({ error: 'Falta session o connection_id' });

  const apiKey = process.env.EASYCOEXISTENCE_API_KEY || process.env.EC_API_KEY;
  if (!apiKey) return res.status(500).json({ error: 'Falta EASYCOEXISTENCE_API_KEY en Vercel' });
  const base = 'https://easycoexistence.com/api/v1';
  const headers = { 'Authorization': `Bearer ${apiKey}`, 'Content-Type': 'application/json' };

  async function get(url) {
    const r = await fetch(url, { headers });
    const j = await r.json().catch(() => ({}));
    return { ok: r.ok, status: r.status, json: j };
  }

  // 1. Sesion -> connection_id
  let sess = null;
  if (session) {
    const s = await get(`${base}/connect-sessions/${session}`);
    if (s.ok) sess = s.json;
  }
  let connection_id = qConnId || (sess && sess.connection_id) || null;

  // 2. Si no hay connection_id, buscar por external_ref en /connections?external_ref=
  if (!connection_id && external_ref) {
    const list = await get(`${base}/connections?external_ref=${encodeURIComponent(external_ref)}`);
    const arr = list.json && Array.isArray(list.json.data) ? list.json.data : [];
    if (arr.length > 0) connection_id = arr[0].id;
  }
  if (!connection_id) {
    return res.status(404).json({
      error: 'La sesion no tiene connection_id todavia. Revisa que status sea connected.',
      session: sess || null,
      hint: 'El redirect de Easy trae ?session=...&connection_id=... - usa ese connection_id'
    });
  }

  // 3. Conexion con credenciales - ESTE es el que trae el token
  const connRes = await get(`${base}/connections/${connection_id}?credentials=1`);
  if (!connRes.ok) {
    return res.status(connRes.status).json({ error: 'No se pudo traer la conexion', detail: connRes.json, connection_id });
  }
  const c = connRes.json;
  const cred = c.credentials || {};

  return res.status(200).json({
    session: session || '',
    connection_id,
    connect_session_id: c.connect_session_id || (sess && sess.id) || '',
    external_ref: c.external_ref || (sess && sess.external_ref) || external_ref || '',
    status: c.status || (sess && sess.status) || 'connected',
    // Estos SI vienen de /connections/:id segun docs
    phone: c.phone || '',
    name: c.name || '',
    waba_id: c.waba_id || '',
    phone_number_id: c.phone_number_id || '',
    quality_rating: c.quality_rating || '',
    messaging_tier: c.messaging_tier || '',
    token_ready: c.token_ready ?? (sess && sess.token_ready) ?? false,
    // webhook_url es donde Meta entrega directo, segun docs Messages
    webhook_url: c.webhook_url || (sess && sess.webhook_url) || '',
    // last_error: si empieza con "webhook_url was not applied" => el webhook NO quedo
    last_error: (sess && sess.last_error) || c.last_error || null,
    webhook_aplicado: !((sess && sess.last_error && String(sess.last_error).startsWith('webhook_url was not applied'))),
    // Credenciales - solo con ?credentials=1
    graph_api_base: cred.graph_api_base || 'https://graph.facebook.com/v25.0',
    send_endpoint: cred.send_endpoint || '',
    access_token: cred.access_token || null,
    // verify_token NO lo devuelve la API, es el que tu mandaste al crear la sesion.
    // Por eso la landing lo guarda en sessionStorage al crear la sesion, no lo pide a Easy.
    // Si es null, el token no esta listo (token_ready false) o la conexion esta suspendida.
    token_note: cred.note || null
  });
}
