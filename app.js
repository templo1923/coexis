// app.js — SOLO frontend. No hay key, no hay SDK de Meta.
document.addEventListener('DOMContentLoaded', () => {
  const btn = document.getElementById('btnConnect');
  if (!btn) return;
  btn.addEventListener('click', async () => {
    const external_ref = document.getElementById('externalRef').value.trim();
    const webhook_url = document.getElementById('webhookUrl').value.trim();
    const webhook_verify_token = document.getElementById('verifyToken').value.trim();
    let redirect_url = document.getElementById('redirectUrl').value.trim();
    const msg = document.getElementById('msg');
    const debug = document.getElementById('debug');

    if (!external_ref || !webhook_url || !webhook_verify_token) {
      msg.textContent = 'Faltan: external_ref, webhook_url y verify_token. Los 3 son por conexión.';
      msg.style.color = 'red'; return;
    }
    if (!webhook_url.startsWith('https://')) {
      msg.textContent = 'webhook_url debe ser https:// — Meta no acepta http.';
      msg.style.color = 'red'; return;
    }
    if (webhook_url.length > 200) {
      msg.textContent = 'webhook_url supera 200 caracteres (límite de Easy). Acórtala.';
      msg.style.color = 'red'; return;
    }
    if (!redirect_url) redirect_url = window.location.origin + '/connect/return';

    btn.disabled = true; btn.textContent = 'Creando sesión en Easy...'; msg.textContent = '';
    try {
      const res = await fetch('/api/easy-connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ external_ref, webhook_url, webhook_verify_token, redirect_url })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || JSON.stringify(data));
      const hosted = data.hosted_url || data.url || data.connect_url;
      if (!hosted) throw new Error('Easy no devolvió hosted_url: ' + JSON.stringify(data));
      window.location.href = hosted;
    } catch (e) {
      msg.textContent = 'Error: ' + e.message; msg.style.color = 'red';
      debug.style.display = 'block'; debug.textContent = String(e.message);
      btn.disabled = false; btn.textContent = 'Conectar WhatsApp con Coexistence →';
    }
  });
});
