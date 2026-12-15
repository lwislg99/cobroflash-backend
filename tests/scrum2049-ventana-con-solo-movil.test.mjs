// tests/scrum2049-ventana-con-solo-movil.test.mjs — SCRUM-2049 (D1)
//
// Cuando un cliente nos escribe, `recordInboundWaMessage` apunta un entrante y con él se abre la
// ventana de 24 h (el texto es gratis). Buscaba al cliente SÓLO por `phone`. Desde SCRUM-590 el canal
// es `mobile`, así que un cliente con sólo móvil nunca abría ventana: plantilla de pago siempre, y lo
// que sólo viaja en ventana (la reseña, el adicional sin plantilla) no le llegaba nunca.
// Visto en la cuenta QA: el cliente #83 tiene sólo `mobile` (RUNBOOKS, «Entrantes de WhatsApp»).
//
// Se doblan los clientes y los mensajes, y el `where` SE EVALÚA contra las filas: un doble que
// devolviera la ficha sin mirarlo daría verde con el defecto puesto.
import test from 'node:test';
import assert from 'node:assert/strict';

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'src/modules/messaging/domain/whatsappLog.service.ts',
    de: 'where: { OR: [{ phone: { in: grafias } }, { mobile: { in: grafias } }] },',
    a: 'where: { phone: { in: grafias } },',
    cae: 'cliente con sólo móvil: su mensaje abre la ventana de 24 h',
  },
  {
    fichero: 'src/modules/messaging/domain/whatsappLog.service.ts',
    de: 'where: { OR: [{ phone: { in: grafias } }, { mobile: { in: grafias } }] },',
    a: 'where: { mobile: { in: grafias } },',
    cae: 'control: cliente con el número en `phone`, como siempre',
  },
  {
    fichero: 'src/modules/messaging/domain/whatsappLog.service.ts',
    de: '.filter((c) => canalDeWhatsApp(c) === phone);',
    a: ';',
    cae: 'escribe desde el otro número de su ficha: no abre la ventana del que recibe',
  },
];

const MOVIL = '34000002049'; // rango imposible (SCRUM-262)
const FIJO = '34000002050';
const AJENO = '34000002051';

const clientes = [];
const mensajes = [];

/** Evalúa el subconjunto de `where` que usa esta consulta. Una forma que no conoce LANZA. */
function casa(fila, where) {
  return Object.entries(where).every(([k, v]) => {
    if (k === 'OR') return v.some((w) => casa(fila, w));
    if (v && typeof v === 'object' && Array.isArray(v.in)) return v.in.includes(fila[k]);
    if (v && typeof v === 'object' && v.gte instanceof Date) return fila[k] >= v.gte;
    if (v === null || typeof v !== 'object') return fila[k] === v;
    throw new Error(`scrum2049: el doble no sabe evaluar ${k}: ${JSON.stringify(v)}`);
  });
}

global.prisma = {
  customer: { findMany: async ({ where }) => clientes.filter((c) => casa(c, where)) },
  whatsAppMessage: {
    createMany: async ({ data }) => { for (const d of data) mensajes.push({ createdAt: new Date(), ...d }); return { count: data.length }; },
    findFirst: async ({ where }) => mensajes.find((m) => casa(m, where)) ?? null,
  },
};
const { recordInboundWaMessage, isServiceWindowOpen } = await import('../dist/modules/messaging/domain/whatsappLog.service.js');

function sembrar(...filas) {
  clientes.length = 0; mensajes.length = 0;
  clientes.push(...filas);
}

test('cliente con sólo móvil: su mensaje abre la ventana de 24 h', async () => {
  sembrar({ id: 83, merchantId: 46, phone: null, mobile: MOVIL });
  assert.equal(await isServiceWindowOpen(46, 83), false, 'precondición: antes de escribir está cerrada');
  await recordInboundWaMessage(MOVIL);
  assert.equal(mensajes.length, 1, 'el entrante no se apuntó: la ventana nunca se abre para quien sólo tiene móvil');
  assert.equal(await isServiceWindowOpen(46, 83), true);
});

test('cliente con sólo móvil guardado con «+»: también', async () => {
  sembrar({ id: 84, merchantId: 46, phone: null, mobile: `+${MOVIL}` });
  await recordInboundWaMessage(MOVIL);
  assert.equal(await isServiceWindowOpen(46, 84), true);
});

test('control: cliente con el número en `phone`, como siempre', async () => {
  sembrar({ id: 85, merchantId: 46, phone: MOVIL, mobile: null });
  await recordInboundWaMessage(MOVIL);
  assert.equal(await isServiceWindowOpen(46, 85), true);
});

test('el mismo número en los dos campos: UN entrante, no dos', async () => {
  sembrar({ id: 86, merchantId: 46, phone: MOVIL, mobile: MOVIL });
  await recordInboundWaMessage(MOVIL);
  assert.equal(mensajes.length, 1);
});

test('el número de otro no abre la ventana de nadie', async () => {
  sembrar({ id: 87, merchantId: 46, phone: FIJO, mobile: MOVIL });
  await recordInboundWaMessage(AJENO);
  assert.equal(mensajes.length, 0);
  assert.equal(await isServiceWindowOpen(46, 87), false);
});

test('escribe desde el otro número de su ficha: no abre la ventana del que recibe', async () => {
  // YaQu le escribe al móvil. La ventana de Meta es de ESE número: un texto gratis no le llegaría.
  sembrar({ id: 88, merchantId: 46, phone: FIJO, mobile: MOVIL });
  await recordInboundWaMessage(FIJO);
  assert.equal(await isServiceWindowOpen(46, 88), false);
  await recordInboundWaMessage(MOVIL);
  assert.equal(await isServiceWindowOpen(46, 88), true, 'y desde el móvil sí');
});
