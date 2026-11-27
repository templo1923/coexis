// api/easy-webhook.js — SOLO para prueba local / cuando webhook_url apunta a esta landing
// Si webhook_url apunta a tu panel real, Meta va directo allá y este archivo NO se usa.
export default async function handler(req, res) {
  if (req.method === 'GET') {
    const mode = req.query['hub.mode'];
    const token = req.query['hub.verify_token'];
    const challenge = req.query['hub.challenge'];
    const expected = process.env.EASY_WEBHOOK_VERIFY_TOKEN;
    if (mode === 'subscribe' && token && expected && token === expected) return res.status(200).send(challenge);
    return res.status(403).send('Verify token no coincide');
  }
  if (req.method === 'POST') {
    console.log('Easy webhook POST', JSON.stringify(req.body || {}).slice(0, 4000));
    return res.status(200).send('EVENT_RECEIVED');
  }
  return res.status(405).send('Method not allowed');
}
