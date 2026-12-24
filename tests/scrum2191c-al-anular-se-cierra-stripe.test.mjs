// tests/scrum2191c-al-anular-se-cierra-stripe.test.mjs — SCRUM-2191c
//
// ① La página de Stripe nace con caducidad de 31 minutos. ② Al anular, las que el cobro tuviera abiertas se
// cierran, en la cuenta donde se crearon, después de anular; si Stripe falla, la factura queda anulada
// igual. Rutas REALES de `dist/`; base y Stripe son dobles: ni red, ni claves, ni se anula nada de verdad.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { casaFactura } from './_banco-rectificada.mjs';
import { dobleDeLaBase } from './_envio-doblado.mjs';

// Mutaciones que lee `scripts/meta-guard-mutaciones.mjs` por AST. Cada campo, LITERAL.
export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/billing/app/routes/payCard.routes.ts', de: '      expires_at: Math.floor(Date.now() / 1000) + CADUCA_EN_MINUTOS * 60,\n', a: '', cae: 'SCRUM-2191c · la página de pago nace con 31 minutos de vida' },
  { fichero: 'src/modules/system/app/routes/invoicesAdmin.routes.ts', de: '    void cerrarPagosDeStripe(invoice);\n', a: '', cae: 'SCRUM-2191c · al anular se cierra la página abierta, y después de anular' },
  { fichero: 'src/modules/billing/domain/cerrarPagosDeStripe.ts', de: 'const cuenta = connect ? { stripeAccount: comercio!.stripeAccountId! } : undefined;', a: 'const cuenta = undefined;', cae: 'SCRUM-2191c · se cierran todas, cada una en su cuenta' },
  { fichero: 'src/modules/billing/domain/cerrarPagosDeStripe.ts', de: "if (status !== 'open') continue;", a: '', cae: 'SCRUM-2191c · una pagada o ya caducada no se toca' },
  { fichero: 'src/modules/billing/domain/cerrarPagosDeStripe.ts', de: 'if (!(await cobroDeFacturaAnulada({ id: chargeId, merchantId }))) return;', a: '', cae: 'SCRUM-2191c · con otra factura viva en el mismo cobro no se cierra nada' },
  { fichero: 'src/modules/billing/domain/cerrarPagosDeStripe.ts', de: 'apuntar(`la página ${sesion}`, e);', a: 'throw e;', cae: 'SCRUM-2191c · si Stripe falla, la factura queda anulada, el fallo se apunta y se sigue con las demás' },
];

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require_ = createRequire(path.join(RAIZ, 'package.json'));
const R = (p) => require_.resolve(`./dist/${p}.js`);
const M = 2191;
const CUENTA = 'acct_TEST2191c';
const poner = (ruta, exports) => { require_.cache[ruta] = { id: ruta, filename: ruta, loaded: true, exports }; };

/** `sesiones`: { id: { cuenta, status } } de Stripe. `eventos`: lo que YaQu apuntó al crearlas. */
function montar({ facturas, eventos = [], sesiones = {}, cobroDelPresupuesto = null, stripeFalla = [], cuentaConectada = CUENTA }) {
  const visto = { pasos: [], creada: null, consultaDeEventos: null };
  const filas = facturas.map((f) => ({ merchantId: M, number: `F-${f.id}`, type: 'F1', status: 'pending', chargeId: 7, quoteId: null, rectifiesId: null, total: '121.00', lines: [], merchant: { id: M, country: 'MX', flags: {} }, ...f }));
  const una = ({ where }) => filas.find((f) => casaFactura(f, where, filas)) ?? null;
  // Fuera de España la anulación no pasa por el sellado: se mide el enganche, no el registro fiscal.
  const comercio = { id: M, taxId: null, country: 'MX', status: 'active', flags: { PAYMENTS_CONNECT_ENABLED: true }, connectStatus: 'active', stripeAccountId: cuentaConectada };
  const prisma = dobleDeLaBase({
    'invoice.findFirst': una,
    'invoice.findMany': ({ where }) => filas.filter((f) => casaFactura(f, where, filas)),
    'invoice.update': ({ where, data }) => {
      const f = una({ where });
      if (!f) throw Object.assign(new Error('no casa'), { code: 'P2025' });
      Object.assign(f, data); visto.pasos.push(`factura:${data.status}`);
      return f;
    },
    'albaran.updateMany': () => ({ count: 0 }),
    'albaranLineaFacturada.deleteMany': () => ({ count: 0 }),
    'merchant.findUnique': () => comercio,
    'quote.findFirst': ({ where }) => (cobroDelPresupuesto && where.merchantId === M && (where.id === 5 || where.chargeId === cobroDelPresupuesto) ? { id: 5, chargeId: cobroDelPresupuesto } : null),
    'charge.findUnique': () => ({ id: 7, receiptToken: 'tok', status: 'pending', amount: 121, currency: 'EUR', concept: 'Obra', merchantId: M, merchant: comercio, customer: null }),
    'event.create': ({ data }) => data,
    'event.findMany': ({ where }) => { visto.consultaDeEventos = where; return eventos.filter((e) => where.type === 'card_session_created' && where.chargeId === (e.chargeId ?? 7) && where.charge.merchantId === M && (e.hace ?? 0) <= Date.now() - where.ts.gte.getTime()).map((payload) => ({ payload })); },
  });
  const buscar = (id, opciones) => {
    if (stripeFalla.includes(id)) throw new Error('Stripe no contesta');
    const s = sesiones[id];
    if (!s || s.cuenta !== opciones?.stripeAccount) throw new Error(`resource_missing: ${id}`);
    return s;
  };
  poner(R('core/db/prisma'), { prisma });
  poner(R('integrations/stripe'), { stripeEnabled: true, stripe: { checkout: { sessions: {
    create: async (params) => { visto.creada = params; return { id: 'cs_nueva', url: 'https://checkout.stripe.test/x' }; },
    retrieve: async (id, opciones) => ({ id, status: buscar(id, opciones).status }),
    expire: async (id, opciones) => {
      const s = buscar(id, opciones);
      if (s.status === 'open') { s.status = 'expired'; visto.pasos.push(`cerrada:${id}`); return; }
      throw new Error(`no está abierta: ${id}`);
    },
  } } } });
  for (const m of ['billing/domain/rectificadaEntera', 'billing/domain/cobroDeFacturaAnulada', 'billing/domain/cerrarPagosDeStripe', 'billing/app/routes/payCard.routes', 'system/app/routes/invoicesAdmin.routes']) {
    delete require_.cache[R(`modules/${m}`)];
  }
  return { visto, filas };
}

async function llamar(modulo, metodo, ruta, req) {
  const capa = require_(R(modulo)).default.stack.find((l) => l.route?.path === ruta && l.route.methods[metodo]);
  assert.ok(capa, `🔴 CIEGO: no existe ${metodo} ${ruta}`);
  const r = { estado: 200, cuerpo: null, destino: null };
  const res = { status(n) { r.estado = n; return res; }, json(x) { r.cuerpo = x; return res; }, send(x) { r.cuerpo = x; return res; }, setHeader() { return res; }, redirect(n, u) { r.estado = n; r.destino = u; return res; } };
  await capa.route.stack.at(-1).handle({ merchantId: M, userRole: 'admin', teamMemberId: null, headers: {}, ip: '127.0.0.1', socket: {}, query: {}, body: {}, ...req }, res);
  return r;
}

/** Anula la 1 y espera a que acabe lo que la ruta deja andando. Devuelve además lo que se apuntó. */
async function anular() {
  const apuntado = [];
  const { error } = console;
  console.error = (...a) => apuntado.push(a.join(' '));
  try {
    const r = await llamar('modules/system/app/routes/invoicesAdmin.routes', 'post', '/:id/annul', { params: { id: '1' }, body: { motivo: 'duplicada' } });
    for (let i = 0; i < 20; i += 1) await new Promise((ok) => setImmediate(ok));
    return { ...r, apuntado: apuntado.filter((l) => l.includes('SCRUM-2191c')) };
  } finally { console.error = error; }
}
const enCuenta = (session_id) => ({ session_id, connect: true });
const abierta = () => ({ cuenta: CUENTA, status: 'open' });

test('SCRUM-2191c · la página de pago nace con 31 minutos de vida', async () => {
  const { visto } = montar({ facturas: [{ id: 1 }] });
  const antes = Math.floor(Date.now() / 1000);
  const r = await llamar('modules/billing/app/routes/payCard.routes', 'get', '/card/:token', { params: { token: 'tok' } });
  const despues = Math.floor(Date.now() / 1000);
  assert.equal(r.destino, 'https://checkout.stripe.test/x', '🔴 CIEGO: no se ha abierto la página');
  const { expires_at: caduca } = visto.creada;
  assert.ok(caduca >= antes + 31 * 60 && caduca <= despues + 31 * 60, `caduca a los ${(caduca - antes) / 60} minutos`);
});

test('SCRUM-2191c · al anular se cierra la página abierta, y después de anular', async () => {
  const { visto } = montar({ facturas: [{ id: 1 }], eventos: [enCuenta('cs_1')], sesiones: { cs_1: abierta() } });
  const r = await anular();
  assert.equal(r.cuerpo.status, 'annulled');
  assert.deepEqual(visto.pasos, ['factura:annulled', 'cerrada:cs_1']);
  assert.deepEqual(r.apuntado, []);
});

test('SCRUM-2191c · se cierran todas, cada una en su cuenta', async () => {
  const { visto } = montar({
    facturas: [{ id: 1 }], eventos: [enCuenta('cs_1'), { session_id: 'cs_2', connect: false }, enCuenta('cs_3')],
    sesiones: { cs_1: abierta(), cs_2: { cuenta: undefined, status: 'open' }, cs_3: abierta() }, // la 2, de plataforma
  });
  const { apuntado } = await anular();
  assert.deepEqual(visto.pasos, ['factura:annulled', 'cerrada:cs_1', 'cerrada:cs_2', 'cerrada:cs_3']);
  assert.deepEqual(apuntado, []);
});

test('SCRUM-2191c · una pagada o ya caducada no se toca', async () => {
  const { visto } = montar({
    facturas: [{ id: 1 }], eventos: [enCuenta('cs_1'), enCuenta('cs_2')],
    sesiones: { cs_1: { cuenta: CUENTA, status: 'complete' }, cs_2: { cuenta: CUENTA, status: 'expired' } },
  });
  const { apuntado } = await anular();
  assert.deepEqual(visto.pasos, ['factura:annulled']);
  assert.deepEqual(apuntado, [], 'una página que ya no está abierta no es un fallo');
});

test('SCRUM-2191c · con otra factura viva en el mismo cobro no se cierra nada', async () => {
  const { visto } = montar({ facturas: [{ id: 1 }, { id: 2 }], eventos: [enCuenta('cs_1')], sesiones: { cs_1: abierta() } });
  await anular();
  assert.deepEqual(visto.pasos, ['factura:annulled']);
});

test('SCRUM-2191c · si Stripe falla, la factura queda anulada, el fallo se apunta y se sigue con las demás', async () => {
  const { visto, filas } = montar({
    facturas: [{ id: 1 }], eventos: [enCuenta('cs_1'), enCuenta('cs_2')], sesiones: { cs_1: abierta(), cs_2: abierta() }, stripeFalla: ['cs_1'],
  });
  const r = await anular();
  assert.equal(r.estado, 200);
  assert.equal(filas[0].status, 'annulled');
  assert.deepEqual(visto.pasos, ['factura:annulled', 'cerrada:cs_2']);
  assert.equal(r.apuntado.length, 1);
  assert.match(r.apuntado[0], /F-1: no se pudo cerrar la página cs_1 en Stripe: Stripe no contesta/);
});

test('SCRUM-2191c · conectada y el comercio ya sin cuenta: se apunta, no se busca en la de plataforma', async () => {
  const { visto } = montar({ facturas: [{ id: 1 }], eventos: [enCuenta('cs_1')], sesiones: { cs_1: { cuenta: undefined, status: 'open' } }, cuentaConectada: null });
  const { apuntado } = await anular();
  assert.deepEqual(visto.pasos, ['factura:annulled']);
  assert.match(apuntado.join(), /ya no tiene cuenta conectada/);
});

test('SCRUM-2191c · sin cobro propio, se cierra la página del cobro de su presupuesto; sin ninguno, nada', async () => {
  const con = montar({ facturas: [{ id: 1, chargeId: null, quoteId: 5 }], cobroDelPresupuesto: 7, eventos: [enCuenta('cs_1')], sesiones: { cs_1: abierta() } });
  await anular();
  assert.deepEqual(con.visto.pasos, ['factura:annulled', 'cerrada:cs_1']);
  const sin = montar({ facturas: [{ id: 1, chargeId: null }], eventos: [enCuenta('cs_1')], sesiones: { cs_1: abierta() } });
  await anular();
  assert.deepEqual(sin.visto.pasos, ['factura:annulled']);
  assert.equal(sin.visto.consultaDeEventos, null);
});
