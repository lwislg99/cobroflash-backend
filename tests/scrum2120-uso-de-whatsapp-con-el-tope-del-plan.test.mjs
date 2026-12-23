// tests/scrum2120-uso-de-whatsapp-con-el-tope-del-plan.test.mjs — SCRUM-2120
//
// W2 del máster: «WhatsApp fair use soft 300 plantillas/mes (aviso, nunca corte)», 1.000 en Equipo.
// El tope vivía en `entitlements.ts` y no lo leía nadie: la tarjeta de Configuración lleva un 300
// escrito a mano, así que a un Equipo le decía 300. Aquí se fija lo que el SERVIDOR entrega en
// `GET /admin/metrics/whatsapp` → `fairUse: { used, limit }`, o `null` si no se pudo contar.
//
// Cómo mide: `getWhatsAppMetrics` y `getEntitlements` REALES de `dist/`, con una base en memoria que
// evalúa el filtro que se le pide. Lo que el doble no conoce lo apunta: el servicio se traga los errores.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';

const RAIZ = path.resolve(import.meta.dirname, '..');
const requiere = createRequire(import.meta.url);

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // El defecto del ticket: el tope vuelve a ser un número suelto y no el del plan.
    fichero: 'src/modules/messaging/domain/whatsappLog.service.ts',
    de: 'limit: getEntitlements(comercio?.plan, { merchantId }).waFairUseMonthly,',
    a: 'limit: 300,',
    cae: 'el tope es el del plan',
  },
  {
    // Vuelve a contar lo que el proveedor rechazó, que ni sale ni se cobra.
    fichero: 'src/modules/messaging/domain/whatsappLog.service.ts',
    de: 'used: await prisma.whatsAppMessage.count({ where: plantillasDesde(merchantId, monthStart) }),',
    a: 'used: rows.length,',
    cae: 'las rechazadas no cuentan',
  },
  {
    // «No pude mirar» vuelve a leerse como «no has gastado nada».
    fichero: 'src/modules/messaging/domain/whatsappLog.service.ts',
    de: 'fairUse: null, // SCRUM-2120',
    a: 'fairUse: { used: 0, limit: 300 }, // SCRUM-2120',
    cae: 'si la base no contesta',
  },
];

const COMERCIO = 7;
const AHORA = new Date('2026-07-15T16:00:00Z');

const rotos = [];
function casa(fila, where) {
  for (const [k, v] of Object.entries(where)) {
    if (k === 'OR') { if (!v.some((w) => casa(fila, w))) return false; continue; }
    if (k === 'AND') { if (!v.every((w) => casa(fila, w))) return false; continue; }
    if (k === 'createdAt') { if (!(fila.createdAt.getTime() >= v.gte.getTime())) return false; continue; }
    if (v && typeof v === 'object' && 'not' in v) { if (fila[k] === v.not) return false; continue; }
    if (v && typeof v === 'object') { rotos.push(k); throw new Error(`filtro que el doble no conoce: ${k}`); }
    if (fila[k] !== v) return false;
  }
  return true;
}

let FILAS = [];
let PLAN = 'pro';
let CAIDA = false;
const escrituras = [];
const prohibida = (cual) => async () => { escrituras.push(cual); throw new Error(`escritura: ${cual}`); };
const db = {
  merchant: {
    // Sólo devuelve lo que se le PIDE: si el servicio no selecciona `plan`, aquí llega sin él.
    findUnique: async ({ select }) => {
      const m = { timezone: 'Europe/Madrid', plan: PLAN };
      return Object.fromEntries(Object.keys(select).map((k) => [k, m[k]]));
    },
  },
  whatsAppMessage: {
    count: async (a) => { if (CAIDA) throw new Error('base caída'); return FILAS.filter((f) => casa(f, a.where)).length; },
    findMany: async (a) => { if (CAIDA) throw new Error('base caída'); return FILAS.filter((f) => casa(f, a.where)); },
    create: prohibida('create'), createMany: prohibida('createMany'), update: prohibida('update'),
  },
};
const fP = requiere.resolve(path.join(RAIZ, 'dist/core/db/prisma.js'));
requiere.cache[fP] = { id: fP, filename: fP, loaded: true, exports: { prisma: db } };
const { getWhatsAppMetrics } = requiere(path.join(RAIZ, 'dist/modules/messaging/domain/whatsappLog.service.js'));

let serie = 0;
const plantilla = (mas = {}) => ({
  merchantId: COMERCIO, type: 'template', templateName: 'quote_decision_es', status: 'sent',
  waMessageId: `wamid.${++serie}`, costEstimate: 0.023, createdAt: new Date('2026-07-10T08:00:00Z'), ...mas,
});
const varias = (n, mas) => Array.from({ length: n }, () => plantilla(mas));

async function medir({ filas, plan = 'pro', caida = false }) {
  FILAS = filas; PLAN = plan; CAIDA = caida;
  const m = await getWhatsAppMetrics(COMERCIO, AHORA);
  assert.deepEqual(rotos, [], '🔴 CIEGO: el doble recibió un filtro que no sabe evaluar');
  return m;
}

test('SCRUM-2120 · 🔴 el tope es el del plan: 1.000 en Equipo y 300 en los demás', async () => {
  const vistos = {};
  for (const plan of ['trial', 'pro', 'founding', 'equipo']) {
    const m = await medir({ filas: varias(240), plan });
    assert.equal(m.fairUse?.used, 240, `suelo: ${plan} ve las 240 del mes`);
    vistos[plan] = m.fairUse.limit;
  }
  assert.deepEqual(vistos, { trial: 300, pro: 300, founding: 300, equipo: 1000 });
});

test('SCRUM-2120 · 🔴 las rechazadas no cuentan; las que siguen en cola y los avisos al profesional, sí', async () => {
  const m = await medir({
    filas: [
      ...varias(20),
      ...varias(4, { status: 'queued', waMessageId: null }),
      ...varias(3, { templateName: 'merchant_alert_es' }),
      ...varias(9, { status: 'failed', waMessageId: null }),
    ],
  });
  assert.equal(m.month.total, 36, 'suelo: las 36 filas están en el mes, y su cifra no se mueve');
  assert.equal(m.fairUse?.used, 27, '20 enviadas + 4 en cola + 3 avisos: lo que ha salido o puede haber salido');
});

test('SCRUM-2120 · 🔴 sólo cuenta ESTE comercio, ESTE mes y sólo plantillas', async () => {
  const m = await medir({
    filas: [
      ...varias(5),
      ...varias(50, { merchantId: COMERCIO + 1 }),
      ...varias(60, { type: 'service' }),
      ...varias(70, { type: 'inbound' }),
      ...varias(80, { createdAt: new Date('2026-06-30T21:59:00Z') }), // 23:59 del 30 de junio en Madrid
      ...varias(2, { createdAt: new Date('2026-06-30T22:30:00Z') }), //  00:30 del 1 de julio en Madrid
    ],
  });
  assert.equal(m.fairUse?.used, 7);
});

test('SCRUM-2120 · 🔴 aviso, NUNCA corte: pasado el tope se dice la cifra entera, y contar no escribe nada', async () => {
  const m = await medir({ filas: varias(412) });
  assert.deepEqual(m.fairUse, { used: 412, limit: 300 }, 'no se recorta a 300');
  assert.deepEqual(escrituras, []);
});

test('SCRUM-2120 · 🔴 si la base no contesta, `fairUse` es null: «no pude mirar» no es «0 de 300»', async () => {
  const m = await medir({ filas: varias(5), caida: true });
  assert.equal(m.fairUse, null);
  const control = await medir({ filas: varias(5) });
  assert.equal(control.fairUse?.used, 5, 'control: con la base en pie, sí cuenta');
});
