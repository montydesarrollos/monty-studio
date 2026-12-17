// Avisos a Telegram cuando el bot de Kapso pasa un chat a asesor.
// Kapso manda aquí el evento whatsapp.message.sent; si el bot escribió
// "Te comunico con un asesor" o el mensaje de "validamos tu pago", avisamos por Telegram.
//
// Variables de entorno en Vercel:
//   TELEGRAM_BOT_TOKEN    token que da @BotFather
//   TELEGRAM_CHAT_ID      (opcional) chat de Telegram; por defecto el de Arturo
//   KAPSO_WEBHOOK_SECRET  secreto del webhook en Kapso (opcional pero recomendado)

import crypto from 'node:crypto';

const DISPARADORES = [
  { texto: 'te comunico con un asesor', motivo: 'Pidió hablar con un asesor (o el bot no supo responder)' },
  { texto: 'validamos tu pago', motivo: 'Mandó comprobante de pago 💰' },
];

function firmaValida(raw, firma, secreto) {
  if (!secreto) return true;
  if (!firma) return false;
  const esperada = crypto.createHmac('sha256', secreto).update(raw).digest('hex');
  const a = Buffer.from(esperada);
  const b = Buffer.from(String(firma));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function escaparHtml(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function revisarEvento(evento, payload) {
  if (evento && evento !== 'whatsapp.message.sent') return null;
  const msg = payload?.message;
  if (!msg || msg?.kapso?.direction === 'inbound') return null;
  const cuerpo = (msg?.text?.body || '').toLowerCase();
  const hit = DISPARADORES.find(d => cuerpo.includes(d.texto));
  if (!hit) return null;
  const conv = payload.conversation || {};
  const tel = String(conv.phone_number || msg.to || '').replace(/\D/g, '');
  const nombre = conv.contact_name || 'Sin nombre';
  return {
    motivo: hit.motivo,
    texto:
      `🔔 <b>Chat para asesor</b>\n` +
      `<b>Cliente:</b> ${escaparHtml(nombre)}\n` +
      `<b>WhatsApp:</b> ${tel ? `<a href="https://wa.me/${tel}">+${tel}</a>` : 'desconocido'}\n` +
      `<b>Motivo:</b> ${escaparHtml(hit.motivo)}\n\n` +
      `Asígnate el chat en el Inbox de Kapso para que el bot deje de contestar.`,
  };
}

async function avisarTelegram(texto) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chat = process.env.TELEGRAM_CHAT_ID || '8941023248'; // chat de Arturo
  if (!token || !chat) throw new Error('Faltan TELEGRAM_BOT_TOKEN o TELEGRAM_CHAT_ID');
  const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chat, text: texto, parse_mode: 'HTML', disable_web_page_preview: true }),
  });
  if (!r.ok) throw new Error(`Telegram respondió ${r.status}`);
}

export async function GET() {
  return Response.json({ ok: true, servicio: 'avisos Kapso → Telegram' });
}

export async function POST(request) {
  const raw = await request.text();
  if (!firmaValida(raw, request.headers.get('x-webhook-signature'), process.env.KAPSO_WEBHOOK_SECRET)) {
    return new Response('firma inválida', { status: 401 });
  }
  let body;
  try { body = JSON.parse(raw); } catch { return new Response('json inválido', { status: 400 }); }

  const evento = request.headers.get('x-webhook-event');
  const lista = body?.batch && Array.isArray(body.data) ? body.data : [body];
  let enviados = 0;
  for (const p of lista) {
    const aviso = revisarEvento(evento, p);
    if (!aviso) continue;
    try { await avisarTelegram(aviso.texto); enviados++; }
    catch (e) { console.error('Error al avisar por Telegram:', e.message); }
  }
  // Siempre 200 para que Kapso no reintente en bucle.
  return Response.json({ ok: true, enviados });
}
