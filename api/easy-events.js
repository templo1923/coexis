// api/easy-events.js — Events URL, UNA sola vez en Easy Dashboard
// https://TU-DOMINIO.vercel.app/api/easy-events
// Aquí NO llegan mensajes. Llegan estados: conectado, desconectado, calidad.
export default async function handler(req, res) {
  if (req.method === 'GET') return res.status(200).send('ok');
  if (req.method === 'POST') {
    console.log('Easy events', JSON.stringify(req.body || {}).slice(0, 4000));
    return res.status(200).json({ received: true });
  }
  return res.status(405).json({ error: 'Method not allowed' });
}
