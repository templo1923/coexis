export default async function handler(req, res) {
  const { session, external_ref } = req.query || {};
  if (!session && !external_ref) return res.status(400).json({ error: 'Falta session' });

  const apiKey = process.env.EASYCOEXISTENCE_API_KEY || process.env.EC_API_KEY;
  const base = 'https://easycoexistence.com/api/v1';
  const headers = { 'Authorization': `Bearer ${apiKey}`, 'Content-Type': 'application/json' };

  async function tryGet(url){
    try{
      const r = await fetch(url, { headers });
      const j = await r.json().catch(()=> ({}));
      return { url, ok: r.ok, status: r.status, json: j };
    }catch(e){ return { url, ok: false, status: 0, json: { message: e.message } }; }
  }

  // Busca recursivo cualquier key en un objeto anidado
  function deepFind(obj, keys, out = {}){
    if(!obj || typeof obj !== 'object') return out;
    if(Array.isArray(obj)){ obj.forEach(o => deepFind(o, keys, out)); return out; }
    for(const k of Object.keys(obj)){
      if(keys.includes(k) && obj[k] && !out[k]) out[k] = obj[k];
      if(typeof obj[k] === 'object') deepFind(obj[k], keys, out);
    }
    return out;
  }
  function collectObjects(j, arr = []){
    if(!j || typeof j !== 'object') return arr;
    if(Array.isArray(j)){ j.forEach(o => collectObjects(o, arr)); return arr; }
    arr.push(j);
    if(Array.isArray(j.data)) j.data.forEach(o => collectObjects(o, arr));
    if(Array.isArray(j.connections)) j.connections.forEach(o => collectObjects(o, arr));
    if(j.connection) collectObjects(j.connection, arr);
    if(j.data && typeof j.data === 'object' && !Array.isArray(j.data)) collectObjects(j.data, arr);
    return arr;
  }

  const tries = [];
  if(session) tries.push(await tryGet(`${base}/connect-sessions/${session}`));
  if(external_ref) tries.push(await tryGet(`${base}/connections?external_ref=${encodeURIComponent(external_ref)}`));
  tries.push(await tryGet(`${base}/connections`));
  if(session) tries.push(await tryGet(`${base}/connections/${session}`));

  // Junta todo lo que devolvió Easy
  let allObjs = [];
  tries.forEach(t => { allObjs = allObjs.concat(collectObjects(t.json)); });

  // Busca el objeto que sí tenga IDs - filtra por external_ref si se puede
  let best = null;
  for(const o of allObjs){
    const f = deepFind(o, ['waba_id','whatsapp_business_account_id','phone_number_id','phone_id','access_token','token','app_id']);
    if(f.waba_id || f.phone_number_id){
      if(external_ref && o.external_ref && String(o.external_ref) !== String(external_ref)) continue;
      if(external_ref && o.external_ref === external_ref){ best = o; break; }
      if(!best) best = o;
    }
  }
  // Si no hay best, usa el primer objeto con webhook_url (el session)
  if(!best) best = allObjs[0] || {};

  const found = deepFind(best, ['waba_id','whatsapp_business_account_id','phone_number_id','phone_id','access_token','token','system_user_token','app_id','application_id','phone_number','number','display_phone_number','webhook_url','callback_url','webhook_verify_token','verify_token','external_ref','inbound_mode']);
  // También busca en TODOS los objetos por si el token está en otro lado
  const foundAll = deepFind(allObjs, ['waba_id','whatsapp_business_account_id','phone_number_id','phone_id','access_token','token','app_id']);

  const merged = {
    session: session || '',
    external_ref: found.external_ref || external_ref || foundAll.external_ref || '',
    status: 'connected',
    number: found.phone_number || found.display_phone_number || found.number || '',
    waba_id: found.waba_id || found.whatsapp_business_account_id || foundAll.waba_id || foundAll.whatsapp_business_account_id || '',
    phone_number_id: found.phone_number_id || found.phone_id || foundAll.phone_number_id || foundAll.phone_id || '',
    app_id: found.app_id || found.application_id || foundAll.app_id || '',
    access_token: found.access_token || found.token || found.system_user_token || foundAll.access_token || foundAll.token || '',
    webhook_url: found.webhook_url || found.callback_url || '',
    webhook_verify_token: found.webhook_verify_token || found.verify_token || '',
    inbound_mode: found.inbound_mode || 'Directo a tu sistema',
    debug_tries: tries.map(t => ({ url: t.url, ok: t.ok, status: t.status, keys: Object.keys(t.json || {}) }))
  };

  // Si Easy no devolvió IDs por API, lo decimos claro para que los pegues manual
  if(!merged.waba_id || !merged.phone_number_id || !merged.access_token){
    merged.needs_manual = true;
    merged.manual_reason = 'Easy no devolvió WABA / Phone ID / Token por API en esta cuenta. Cópialos de Easy > Conexión > Usa la Cloud API de 【entity-Meta¦canonical_name=Meta】 directamente y pégalos abajo.';
  }

  return res.status(200).json(merged);
}
