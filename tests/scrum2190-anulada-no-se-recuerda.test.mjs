// tests/scrum2190-anulada-no-se-recuerda.test.mjs — SCRUM-2190, la mitad del SERVIDOR.
//
// El defecto: `POST /admin/invoices/:id/send-reminder` solo rechazaba las pagadas, y
// `POST /admin/invoices/:id/resend-whatsapp` no miraba el estado. Con una factura ANULADA, el cliente
// recibía un WhatsApp pidiéndole el pago y la segunda ruta podía además crear otro cobro. En el
// recordatorio automático la consulta ya descarta la anulada, pero la RESERVA del candado no volvía a
// mirar el estado: una factura anulada entre la lectura del lote y su turno salía igual.
//
// ── EL BANCO ── la app REAL (`dist/app.js`) por HTTP, con su sesión y su rol, y el cron de `dist/` tal
// cual. Se doblan la base y Meta (dry-run de la casa: lo que saldría queda en `__waDryRunOutbox`). El
// alta del cobro (`POST …/charges`) sale de verdad por `node-fetch` hacia un servidor de este proceso,
// que lo CUENTA (mismo molde que scrum1787p). Ningún envío ni cobro real.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { montarAppReal, bancoDePrisma, sesionesDe } from './_banco-camino-real.mjs';
import { telefonoDePrueba } from '../scripts/_telefonos-prueba.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // El recordatorio manual vuelve a mirar solo las pagadas.
    fichero: 'src/modules/system/app/routes/invoicesAdmin.routes.ts',
    de: "if (!puedeCobrarPorPasarela(invoice)) return res.status(409).json({ ok: false, error: 'invoice_annulled' });",
    a: '',
    cae: 'SCRUM-2190 · send-reminder con una anulada',
  },
  {
    // El reenvío vuelve a no mirar el estado: crea el cobro y manda.
    fichero: 'src/modules/billing/domain/invoiceWhatsApp.service.ts',
    de: "if (!puedeCobrarPorPasarela(invoice)) return { ok: false, reason: 'invoice_annulled' };",
    a: '',
    cae: 'SCRUM-2190 · resend-whatsapp con una anulada',
  },
  {
    // El servicio la rechaza, pero la ruta lo cuenta como un 200 «no enviado».
    fichero: 'src/modules/system/app/routes/invoicesAdmin.routes.ts',
    de: "if (r.reason === 'invoice_annulled' || r.reason === 'invoice_rectified') {",
    a: "if (r.reason === 'zz-nunca' || r.reason === 'invoice_rectified') {",
    cae: 'SCRUM-2190 · resend-whatsapp con una anulada',
  },
  {
    // La reserva del aviso de 7 días vuelve a no mirar el estado.
    fichero: 'src/modules/billing/domain/invoiceReminder.service.ts',
    de: "where: { id, status: 'pending', reminder7SentAt: null }",
    a: 'where: { id, reminder7SentAt: null }',
    cae: 'SCRUM-2190 · automático: anulada a mitad de pasada',
  },
  {
    // Y la del aviso de 14 días.
    fichero: 'src/modules/billing/domain/invoiceReminder.service.ts',
    de: "where: { id, status: 'pending', reminder14SentAt: null }",
    a: 'where: { id, reminder14SentAt: null }',
    cae: 'SCRUM-2190 · automático: anulada a mitad de pasada',
  },
];

// ANTES de cargar `dist/`: `config` se congela al importarse, y `BASE_URL` es `PUBLIC_BASE_URL`.
let cobrosPedidos = 0;
const pasarela = http.createServer((req, res) => {
  if (req.method === 'POST' && req.url === '/charges') cobrosPedidos += 1;
  req.resume();
  res.setHeader('content-type', 'application/json');
  res.end(JSON.stringify({ id: 700 }));
});
await new Promise((ok) => pasarela.listen(0, '127.0.0.1', ok));
process.env.PUBLIC_BASE_URL = `http://127.0.0.1:${pasarela.address().port}`;

const app = await montarAppReal();
after(() => { app.cerrar(); pasarela.closeAllConnections(); pasarela.close(); });
const { sendInvoicePaymentReminders } = await import('../dist/modules/billing/domain/invoiceReminder.service.js');

const MIO = 21900;
const DIA = 24 * 60 * 60 * 1000;
const ses = sesionesDe(MIO, { id: 9, role: 'tecnico', merchantId: MIO });
const merchant = { ...ses.merchant, name: 'Taller 2190', whatsappPhone: telefonoDePrueba(21901), country: 'ES', timezone: 'Europe/Madrid', flags: null };
const cliente = { id: 501, merchantId: MIO, name: 'Cliente 2190', phone: telefonoDePrueba(21902), mobile: null, email: null, waOptOut: false };

// `chargeId: null`: la factura todavía no tiene cobro, así que el reenvío tendría que crearlo.
const factura = (cambios = {}) => ({
  id: 1, merchantId: MIO, customerId: cliente.id, number: 'F260001', status: 'pending', type: 'F1',
  total: '419.87', currency: 'EUR', chargeId: null, quoteId: null, payMethods: null, stageLabel: null,
  createdAt: new Date(Date.now() - 30 * DIA), dueDate: null,
  reminder7SentAt: null, reminder14SentAt: null, merchant, customer: cliente, charge: null, ...cambios,
});

/** Lo que cumple un `where` plano: solo los campos que la reserva usa. */
const casa = (fila, where) => ['id', 'status', 'reminder7SentAt', 'reminder14SentAt']
  .every((k) => !(k in where) || (where[k] && where[k].not === null ? fila[k] !== null : fila[k] === where[k]));

/** Programa la base con UNA factura y corre `hacer`; devuelve lo que salió, lo cobrado y lo reservado. */
async function conFactura(f, hacer, { alLeerElLote = () => {} } = {}) {
  cobrosPedidos = 0;
  let reservas = 0;
  bancoDePrisma().programar({
    authSession: ses.tabla,
    merchant: { findUnique: async () => merchant, findFirst: async () => merchant, findMany: async () => [merchant] },
    customer: { findFirst: async (a) => (a?.where?.waOptOut === true ? null : cliente), findUnique: async () => cliente, findMany: async () => [] },
    invoice: {
      findFirst: async (a) => (a?.where?.id === f.id && a.where.merchantId === MIO ? { ...f } : null),
      findUnique: async (a) => (a?.where?.id === f.id && a.where.merchantId === MIO ? { ...f } : null),
      findMany: async ({ where }) => {
        const campo = 'reminder7SentAt' in where ? 'reminder7SentAt' : 'reminder14SentAt' in where ? 'reminder14SentAt' : null;
        if (!campo || f.status !== where.status || f[campo] !== null) return [];
        const lote = [{ ...f }];
        if (campo === 'reminder14SentAt') alLeerElLote(f); // los dos lotes ya están leídos
        return lote;
      },
      updateMany: async ({ where, data }) => {
        if (!casa(f, where)) return { count: 0 };
        if (data.reminder7SentAt || data.reminder14SentAt) reservas += 1;
        Object.assign(f, data);
        return { count: 1 };
      },
    },
    charge: {
      findUnique: async (a) => ({ id: a?.where?.id ?? 700, merchantId: MIO, status: 'pending', receiptToken: 'tok-2190' }),
      findFirst: async (a) => ({ id: a?.where?.id ?? 700, merchantId: MIO, status: 'pending', receiptToken: 'tok-2190' }),
    },
    whatsAppMessage: { count: async () => 0, create: async () => ({ id: 1 }), findFirst: async () => null },
  });
  const buzon = [];
  globalThis.__waDryRunOutbox = buzon;
  const anterior = process.env.WHATSAPP_DRY_RUN;
  process.env.WHATSAPP_DRY_RUN = '1';
  const { log, error, warn } = console;
  console.log = console.error = console.warn = () => {};
  try {
    const r = await hacer();
    return { r, salieron: buzon.length, cobros: cobrosPedidos, reservas };
  } finally {
    Object.assign(console, { log, error, warn });
    delete globalThis.__waDryRunOutbox;
    if (anterior === undefined) delete process.env.WHATSAPP_DRY_RUN; else process.env.WHATSAPP_DRY_RUN = anterior;
  }
}

const llamar = (ruta) => () => app.pedir(`/admin/invoices/1/${ruta}`, { token: ses.PROPIETARIO, metodo: 'POST', cuerpo: {} });
const pasada = () => sendInvoicePaymentReminders(new Date(new Date().setUTCHours(10, 0, 0, 0)));
const VENCIDA = { dueDate: new Date(Date.now() - 10 * DIA) };

test('SCRUM-2190 · send-reminder con una anulada: 409, sin WhatsApp y sin cobro', async () => {
  const x = await conFactura(factura({ status: 'annulled', chargeId: 700 }), llamar('send-reminder'));
  assert.equal(x.salieron, 0, '🔴 al cliente le ha salido un WhatsApp pidiéndole el pago de una factura anulada');
  assert.equal(x.r.status, 409, `contesta ${x.r.status} ${String(x.r.texto).slice(0, 200)}`);
  assert.deepEqual(x.r.json, { ok: false, error: 'invoice_annulled' });
  assert.equal(x.cobros, 0);
});

test('SCRUM-2190 · resend-whatsapp con una anulada: 409, sin WhatsApp y sin crear el cobro', async () => {
  const x = await conFactura(factura({ status: 'annulled' }), llamar('resend-whatsapp'));
  assert.equal(x.cobros, 0, '🔴 el reenvío ha creado un cobro para una factura anulada');
  assert.equal(x.salieron, 0, '🔴 al cliente le ha salido un WhatsApp con el pago de una factura anulada');
  assert.equal(x.r.status, 409, `contesta ${x.r.status} ${String(x.r.texto).slice(0, 200)}`);
  // SCRUM-2190d: la ficha pinta `message`; sin él, el profesional leía «invoice_annulled».
  assert.deepEqual(x.r.json, { ok: false, error: 'invoice_annulled', message: 'Esta factura está anulada: ya no hay nada que cobrar.' });
});

test('SCRUM-2190 · CONTROL: pendiente y vencida siguen saliendo por send-reminder, y la pagada da su 409', async () => {
  for (const [nombre, f] of [['pendiente', factura({ chargeId: 700 })], ['vencida', factura({ chargeId: 700, ...VENCIDA })]]) {
    const x = await conFactura(f, llamar('send-reminder'));
    assert.equal(x.r.status, 200, `${nombre}: ${x.r.status} ${String(x.r.texto).slice(0, 200)}`);
    assert.equal(x.salieron, 1, `${nombre}: tenía que salir su recordatorio`);
  }
  const p = await conFactura(factura({ status: 'paid', chargeId: 700 }), llamar('send-reminder'));
  assert.equal(p.r.status, 409);
  assert.equal(p.r.json.error, 'invoice_already_paid');
  assert.equal(p.salieron, 0);
});

test('SCRUM-2190 · CONTROL: pendiente, vencida y pagada siguen igual por resend-whatsapp (crean su cobro y salen)', async () => {
  for (const [nombre, f] of [['pendiente', factura()], ['vencida', factura(VENCIDA)], ['pagada', factura({ status: 'paid' })]]) {
    const x = await conFactura(f, llamar('resend-whatsapp'));
    assert.equal(x.r.status, 200, `${nombre}: ${x.r.status} ${String(x.r.texto).slice(0, 200)}`);
    assert.equal(x.cobros, 1, `${nombre}: 🔴 CIEGO si es 0, el banco no ve nacer el cobro`);
    assert.equal(x.salieron, 1, `${nombre}: tenía que salir su mensaje`);
  }
});

test('SCRUM-2190 · automático: anulada a mitad de pasada, no se reserva ni sale ninguno de los dos avisos', async () => {
  const sana = await conFactura(factura({ chargeId: 700, charge: { id: 700 } }), pasada);
  assert.equal(sana.salieron, 2, '🔴 CIEGO: sin anular tienen que salir el de 7 y el de 14 días');
  assert.equal(sana.reservas, 2);

  const x = await conFactura(factura({ chargeId: 700, charge: { id: 700 } }), pasada, {
    alLeerElLote: (f) => { f.status = 'annulled'; },
  });
  assert.equal(x.reservas, 0, '🔴 el candado se ha puesto en una factura que ya está anulada');
  assert.equal(x.salieron, 0, '🔴 ha salido el recordatorio de una factura anulada durante la pasada');
});

test('SCRUM-2190 · automático: una anulada de antes ni entra en el lote', async () => {
  const x = await conFactura(factura({ status: 'annulled', chargeId: 700, charge: { id: 700 } }), pasada);
  assert.equal(x.reservas, 0);
  assert.equal(x.salieron, 0);
});
