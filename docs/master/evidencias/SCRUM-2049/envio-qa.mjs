// SCRUM-2049 · Envío REAL de WhatsApp en la cuenta QA (merchant 46), sólo al cliente #83.
// Autorizado por el orquestador el 13-dic-2026 (fundador: «te doy permiso para lo de whatsapp»):
// máximo 6 mensajes en total. Cada orden escribe UNA cosa y lo dice.
//   node envio-qa.mjs crear              crea el presupuesto de prueba (borrador), no envía
//   node envio-qa.mjs enviar <quoteId>   POST /admin/quotes/:id/send-whatsapp (1 mensaje)
//   node envio-qa.mjs estado             GET del historial de WhatsApp del #83
// Cerrojos: la sesión tiene que ser la del merchant 46 y el presupuesto, del cliente #83.
import fs from 'node:fs';

const BASE = 'https://yaqu.app';
const MERCHANT = 46;
const CLIENTE = 83;
const cookie = fs.readFileSync('C:/Users/Admin/.yaqu-qa-sesion.txt', 'utf8').trim().split(';')[0];
const h = { cookie, 'content-type': 'application/json' };
const pedir = async (metodo, ruta, cuerpo) => {
  const r = await fetch(BASE + ruta, { method: metodo, headers: h, redirect: 'manual', body: cuerpo ? JSON.stringify(cuerpo) : undefined });
  return { estado: r.status, hora: r.headers.get('date'), json: await r.json().catch(() => null) };
};

const [, , orden, arg] = process.argv;
const me = await pedir('GET', '/admin/me');
if (me.json?.merchantId !== MERCHANT) { console.log('PARADO: la sesión no es la de QA', me.estado); process.exit(2); }

if (orden === 'crear') {
  const r = await pedir('POST', '/quote/create', {
    merchant_id: MERCHANT,
    customer_id: CLIENTE,
    title: '[QA-2049] Prueba de WhatsApp de punta a punta',
    currency: 'EUR',
    lines: [{ concept: '[QA-2049] Revisión de prueba (no es un trabajo real)', qty: 1, price: 10, tax: 0.21 }],
  });
  console.log(r.hora, 'POST /quote/create', r.estado, JSON.stringify(r.json).slice(0, 600));
} else if (orden === 'enviar') {
  const id = Number(arg);
  const q = await pedir('GET', `/admin/quotes/${id}`);
  const cid = q.json?.customer?.id ?? q.json?.customerId ?? q.json?.quote?.customerId;
  if (cid !== CLIENTE) { console.log('PARADO: el presupuesto no es del cliente #83', id, cid, Object.keys(q.json || {})); process.exit(2); }
  const r = await pedir('POST', `/admin/quotes/${id}/send-whatsapp`);
  const limpio = JSON.stringify(r.json).replace(/\d{9,}/g, '<tel>');
  console.log(r.hora, `POST /admin/quotes/${id}/send-whatsapp`, r.estado, limpio);
} else if (orden === 'estado') {
  const r = await pedir('GET', `/admin/customers/${CLIENTE}/whatsapp`);
  for (const m of r.json?.mensajes || []) console.log(JSON.stringify(m));
} else {
  console.log('orden desconocida'); process.exit(3);
}
