// tests/_banco-rectificada.mjs — SCRUM-2190c. Unas facturas en memoria y las pantallas de `dist/` leyéndolas.
//
// El `where` de cada consulta de facturas se EVALÚA de verdad (relación `rectifies` incluida); un operador
// que no conoce, LANZA. Las demás tablas contestan vacío. Nada sale de la máquina.
import { inyectarBase, moduloDeDist, MERCHANT } from './_envio-doblado.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';

export { MERCHANT, moduloDeDist };
const D = '../dist/modules/';
export const MODULOS = {
  rectificada: `${D}billing/domain/rectificadaEntera.js`,
  metricas: `${D}metrics/domain/metrics.service.js`,
  saldo: `${D}system/domain/saldoPendiente.js`,
  resumen: `${D}messaging/domain/weeklyDigest.service.js`,
  informes: `${D}reports/app/routes/reports.routes.js`,
  listado: `${D}system/invoiceAdmin.js`,
  avisos: `${D}billing/domain/invoiceReminder.service.js`,
  facturas: `${D}system/app/routes/invoicesAdmin.routes.js`,
  clientes: `${D}system/app/routes/customersAdmin.routes.js`,
  cobroMuerto: `${D}billing/domain/cobroDeFacturaAnulada.js`, // SCRUM-2190d
  trabajos: `${D}jobs/domain/job.service.js`, // SCRUM-2190l
  reenvio: `${D}billing/domain/invoiceWhatsApp.service.js`, // SCRUM-2190d
};
const DIA = 86_400_000;

export const original = (o = {}) => ({
  id: 1, merchantId: MERCHANT, customerId: 55, number: 'F260001', type: 'F1', status: 'pending', total: '121.00',
  currency: 'EUR', lines: [{ concept: 'Obra', qty: 1, price: 100, tax: 0.21 }], createdAt: new Date(Date.now() - 30 * DIA),
  paidAt: null, rectifiesId: null, quoteId: null, chargeId: null, reminder7SentAt: null, reminder14SentAt: null, ...o,
});
export const r1 = (o = {}) => original({
  id: 2, number: 'F260001R', type: 'R1', status: 'paid', total: '-121.00', lines: [], createdAt: new Date(), paidAt: new Date(),
  rectifiesId: 1, ...o,
});

export function casaFactura(f, where, todas) {
  return Object.entries(where ?? {}).every(([k, v]) => {
    if (v === undefined) return true;
    if (k === 'AND') return v.every((w) => casaFactura(f, w, todas));
    if (k === 'OR') return v.some((w) => casaFactura(f, w, todas));
    if (k === 'NOT') return !casaFactura(f, v, todas);
    if (k === 'customer') return true; // todos los del banco tienen teléfono
    if (k === 'rectifies') { const o = todas.find((x) => x.id === f.rectifiesId); return !!o && casaFactura(o, v.is, todas); }
    if (v === null || typeof v !== 'object') return f[k] === v;
    return Object.entries(v).every(([op, x]) => {
      if (op === 'not') return f[k] !== x;
      if (op === 'in') return x.includes(f[k]);
      if (op === 'notIn') return !x.includes(f[k]);
      if (f[k] === null) return false;
      if (op === 'gte') return f[k] >= x;
      if (op === 'gt') return f[k] > x;
      if (op === 'lte') return f[k] <= x;
      if (op === 'lt') return f[k] < x;
      throw new Error(`🔴 EL BANCO NO SABE \`${k}: { ${op} }\``);
    });
  });
}

/**
 * Pone estas facturas en la base. `reservas` acumula los candados de recordatorio que se pongan.
 * `ademas`: respuestas de otras tablas que ese caso necesite (`'quote.findFirst'`?).
 */
export function conFacturas(facturas, { alLeerElLote = () => {}, ademas = {} } = {}) {
  const reservas = [];
  const buscar = (where) => facturas.filter((f) => casaFactura(f, where, facturas));
  const suma = (fs) => ({ _sum: { total: fs.length ? fs.reduce((s, f) => s + Number(f.total), 0) : null }, _count: { id: fs.length, _all: fs.length } });
  const negocio = { id: MERCHANT, name: 'Taller', legalName: null, country: 'ES', timezone: 'Europe/Madrid', defaultCurrency: 'EUR', flags: null, email: null };
  const cliente = { id: 55, merchantId: MERCHANT, name: 'Cliente', phone: null, mobile: null, waOptOut: false, portalToken: null };
  const relaciones = (f) => ({
    ...f, merchant: negocio, customer: cliente, quote: null, charge: null,
    rectifies: facturas.find((x) => x.id === f.rectifiesId) ?? null,
  });
  const vacias = {};
  for (const m of ['quote', 'expense', 'customer', 'quoteRequest', 'charge', 'job', 'event', 'customerEvent', 'product', 'teamMember', 'parteTrabajo', 'albaran', 'factura']) {
    Object.assign(vacias, {
      [`${m}.findMany`]: () => [], [`${m}.count`]: () => 0, [`${m}.groupBy`]: () => [], [`${m}.findFirst`]: () => null,
      [`${m}.aggregate`]: () => ({ _sum: { total: null, amount: null }, _count: { id: 0 } }),
    });
  }
  inyectarBase({
    ...vacias,
    'customer.findFirst': () => cliente,
    'customer.findUnique': () => cliente,
    'customer.findMany': () => [cliente],
    'merchant.findUnique': () => negocio,
    'merchant.findMany': () => [negocio],
    'invoice.findMany': ({ where }) => {
      const filas = buscar(where).map(relaciones);
      if ('reminder14SentAt' in where) alLeerElLote();
      return filas;
    },
    'invoice.findFirst': ({ where }) => buscar(where).map(relaciones)[0] ?? null,
    'invoice.findUnique': ({ where }) => buscar(where).map(relaciones)[0] ?? null,
    'invoice.count': ({ where }) => buscar(where).length,
    'invoice.aggregate': ({ where }) => suma(buscar(where)),
    'invoice.groupBy': ({ where }) => {
      const fs = buscar(where);
      return fs.length ? [{ customerId: 55, ...suma(fs) }] : [];
    },
    'invoice.updateMany': ({ where, data }) => {
      const fs = buscar(where);
      for (const f of fs) {
        if (data.reminder7SentAt || data.reminder14SentAt) reservas.push(f.id);
        Object.assign(f, data);
      }
      return { count: fs.length };
    },
    ...ademas,
  }, Object.values(MODULOS));
  return { reservas };
}

/** Llama al último manejador de una ruta del router, como lo haría una sesión de administrador. */
export async function pedir(modulo, metodo, ruta, { params = {}, query = {}, body = {} } = {}) {
  const capa = moduloDeDist(modulo).default.stack.find((l) => l.route?.path === ruta && l.route.methods[metodo]);
  if (!capa) throw new Error(`🔴 CIEGO: no existe ${metodo} ${ruta}`);
  let estado = 200; let cuerpo;
  const res = { status(n) { estado = n; return res; }, json(j) { cuerpo = j; return res; }, setHeader() { return res; } };
  await capa.route.stack.at(-1).handle(reqDeSesion({ rol: 'admin', merchantId: MERCHANT, params, query, body, headers: {}, teamMemberId: null }), res);
  return { estado, cuerpo };
}

/** Lo que cada pantalla dice, sobre estas facturas. */
export async function pantallas(facturas) {
  conFacturas(facturas);
  const inicio = await moduloDeDist(MODULOS.metricas).getHomeMetrics(MERCHANT);
  const operario = await moduloDeDist(MODULOS.metricas).getInicioOperario(MERCHANT, null, null);
  const semana = (await moduloDeDist(MODULOS.resumen).getDigestPreview(MERCHANT)).stats;
  const anio = { query: { year: String(new Date().getFullYear()) } };
  const x2 = await pedir(MODULOS.informes, 'get', '/x2', anio);
  const pl = await pedir(MODULOS.informes, 'get', '/pl', anio);
  const ficha = await pedir(MODULOS.clientes, 'get', '/:id/detail', { params: { id: '55' } });
  const lista = await moduloDeDist(MODULOS.listado).listInvoicesAdmin(MERCHANT, 'pending');
  const todas = await moduloDeDist(MODULOS.listado).listInvoicesAdmin(MERCHANT, 'all');
  for (const r of [x2, pl, ficha]) if (r.estado !== 200) throw new Error(`🔴 CIEGO: ${JSON.stringify(r)}`);
  return { inicio, operario, semana, x2: x2.cuerpo, pl: pl.cuerpo, ficha: ficha.cuerpo.stats, lista, todas };
}

/** Las seis cifras de lo pendiente, juntas. */
export const pendienteDe = (p) => ({
  inicio: p.inicio.pendingAmount, operario: p.operario.pendingCount, semana: p.semana.pendiente.amount,
  informe: p.x2.pendingTotal, ficha: p.ficha.totalPending, lista: p.lista.length,
});
