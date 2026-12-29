// tests/_banco-volver-a-facturar.mjs — SCRUM-2195. Una base en memoria con estado, y las rutas de `dist/` encima.
//
// A diferencia de `_banco-emision-con-estado.mjs`, ESTA DESHACE: si la transacción lanza, las tablas vuelven a como
// estaban al empezar. Es lo que hace falta para medir que un fallo a mitad no deja nada a medias. Las consultas se
// EVALÚAN (`where` con relaciones, `select` anidado); un operador o una relación que no conozca, LANZA.
//
// 🔴 LÍMITES: no aísla ni pone en fila dos transacciones a la vez, no hace de cerrojo y no conoce las restricciones
// del esquema. Las carreras se miden contra Postgres: docs/master/evidencias/SCRUM-2195/cruce.mjs.
//
// El PDF, el correo y su disco temporal son los de `_banco-emision-con-estado.mjs`, que hay que cargar antes que `dist/`.
import { requiere, rutaDe, asentar } from './_banco-emision-con-estado.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';

process.env.WHATSAPP_DRY_RUN = '1';
export const NEGOCIO = 9195;
export const AJENO = 9196;
export const CLIENTE = 55;

const TABLAS = ['merchant', 'customer', 'quote', 'job', 'invoice', 'charge', 'event', 'parteTrabajo', 'expense', 'albaran', 'albaranLineaFacturada', 'auditLog', 'customerEvent', 'invoicePayment', 'whatsAppMessage',
  'equipment', 'maintenanceFee', 'maintenanceFeePeriod', 'maintenancePlan']; // SCRUM-2198an
export const base = { tablas: {}, fallar: null, siguiente: 1000 };

const una = (t, campo) => (f) => (f[campo] == null ? null : base.tablas[t].find((x) => x.id === f[campo]) ?? null);
const varias = (t, campo) => (f) => base.tablas[t].filter((x) => x[campo] === f.id);
const RELACIONES = {
  invoice: { merchant: una('merchant', 'merchantId'), customer: una('customer', 'customerId'), quote: una('quote', 'quoteId'), charge: una('charge', 'chargeId'), rectifies: una('invoice', 'rectifiesId'), rectifiedBy: varias('invoice', 'rectifiesId'), asignados: () => [], payments: varias('invoicePayment', 'invoiceId') },
  quote: { merchant: una('merchant', 'merchantId'), customer: una('customer', 'customerId'), charge: una('charge', 'chargeId'), Invoice: varias('invoice', 'quoteId'), Expense: varias('expense', 'quoteId'), asignados: () => [] },
  charge: { merchant: una('merchant', 'merchantId'), customer: una('customer', 'customerId'), events: varias('event', 'chargeId'), invoices: varias('invoice', 'chargeId'), Quote: varias('quote', 'chargeId') },
  expense: { quote: una('quote', 'quoteId'), provider: () => null, merchant: una('merchant', 'merchantId') },
  job: { assignees: () => [] },
};
const DESTINO = { merchant: 'merchant', customer: 'customer', quote: 'quote', charge: 'charge', rectifies: 'invoice', rectifiedBy: 'invoice', Invoice: 'invoice', invoices: 'invoice', Expense: 'expense', events: 'event', Quote: 'quote', payments: 'invoicePayment' };

const valor = (v) => (v instanceof Date ? v.getTime() : v);
const contiene = (tiene, pide) => pide.every((m) => (Array.isArray(tiene) ? tiene : []).some((l) => Object.entries(m).every(([k, x]) => String(l[k]) === String(x))));
function casa(tabla, f, where) {
  return Object.entries(where ?? {}).every(([k, v]) => {
    if (v === undefined) return true;
    if (k === 'AND') return [].concat(v).every((w) => casa(tabla, f, w));
    if (k === 'OR') return v.some((w) => casa(tabla, f, w));
    if (k === 'NOT') return ![].concat(v).some((w) => casa(tabla, f, w));
    const relacion = RELACIONES[tabla]?.[k];
    if (relacion) {
      const suyo = relacion(f);
      if (v === null) return suyo === null;
      if (Array.isArray(suyo)) {
        if ('some' in v) return suyo.some((x) => casa(DESTINO[k], x, v.some));
        if ('none' in v) return !suyo.some((x) => casa(DESTINO[k], x, v.none));
        throw new Error(`🔴 EL BANCO NO SABE ${tabla}.${k}: ${JSON.stringify(v)}`);
      }
      const pide = 'is' in v ? v.is : v;
      return pide === null ? suyo === null : suyo !== null && casa(DESTINO[k], suyo, pide);
    }
    const tiene = f[k] === undefined ? null : f[k];
    if (v === null || typeof v !== 'object' || v instanceof Date) return valor(tiene) === valor(v);
    return Object.entries(v).every(([op, x]) => {
      if (x === undefined) return true;
      if (op === 'not') return valor(tiene) !== valor(x);
      if (op === 'in') return x.includes(tiene);
      if (op === 'notIn') return !x.includes(tiene);
      if (op === 'startsWith') return typeof tiene === 'string' && tiene.startsWith(x);
      if (op === 'array_contains') return contiene(tiene, x);
      if (tiene === null) return false;
      if (op === 'gt') return valor(tiene) > valor(x);
      if (op === 'gte') return valor(tiene) >= valor(x);
      if (op === 'lt') return valor(tiene) < valor(x);
      if (op === 'lte') return valor(tiene) <= valor(x);
      throw new Error(`🔴 EL BANCO NO SABE \`${tabla}.${k}: { ${op} }\``);
    });
  });
}

function proyectar(tabla, f, { select, include } = {}) {
  if (!f) return null;
  const salida = select ? {} : { ...f };
  for (const [k, pedido] of Object.entries(select ?? include ?? {})) {
    if (!pedido) continue;
    const relacion = RELACIONES[tabla]?.[k];
    if (!relacion) {
      if (include) throw new Error(`🔴 EL BANCO NO SABE la relación ${tabla}.${k}`);
      salida[k] = f[k] === undefined ? null : f[k];
      continue;
    }
    const args = pedido === true ? {} : pedido;
    const suyo = relacion(f);
    salida[k] = Array.isArray(suyo)
      ? ordenar(suyo.filter((x) => casa(DESTINO[k], x, args.where)), args.orderBy).map((x) => proyectar(DESTINO[k], x, args))
      : proyectar(DESTINO[k], suyo, args);
  }
  return salida;
}

function ordenar(filas, orderBy) {
  const claves = [].concat(orderBy ?? []).flatMap((o) => Object.entries(o));
  return [...filas].sort((a, b) => {
    for (const [c, s] of claves) {
      const [x, y] = [valor(a[c]), valor(b[c])];
      if (x > y) return s === 'desc' ? -1 : 1;
      if (x < y) return s === 'desc' ? 1 : -1;
    }
    return 0;
  });
}

const AL_NACER = {
  invoice: () => ({ status: 'pending', type: 'F1', paidAt: null, chargeId: null, quoteId: null, stageLabel: null, rectifiesId: null, vfEstado: 'pendiente_de_sellado', vfHash: null, vfAnulHash: null, reminder7SentAt: null, reminder14SentAt: null, createdAt: new Date() }),
};
function modelo(t) {
  const filas = () => base.tablas[t];
  const buscar = (a) => ordenar(filas().filter((f) => casa(t, f, a?.where)), a?.orderBy);
  const una1 = async (a) => proyectar(t, buscar(a)[0] ?? null, a);
  const escribir = (f, data) => {
    for (const [k, v] of Object.entries(data ?? {})) {
      if (v === undefined) continue;
      if (v && typeof v === 'object' && 'increment' in v) f[k] = Number(f[k] ?? 0) + v.increment;
      else if (RELACIONES[t]?.[k]) continue; // escritura anidada: nada de lo que aquí se mide la lee
      else if (typeof v === 'object' && typeof v?.toFixed === 'function') f[k] = v.toString(); // un Decimal no se puede clonar
      else f[k] = v;
    }
  };
  const suma = (fs, campos) => Object.fromEntries(Object.keys(campos ?? {}).map((c) => [c, fs.length ? fs.reduce((s, f) => s + Number(f[c] ?? 0), 0) : null]));
  const m = {
    findUnique: una1, findFirst: una1,
    findMany: async (a) => buscar(a).slice(0, a?.take ?? Infinity).map((f) => proyectar(t, f, a)),
    count: async (a) => buscar(a).length,
    aggregate: async (a) => ({ _sum: suma(buscar(a), a._sum), _count: { id: buscar(a).length, _all: buscar(a).length }, _max: {} }),
    create: async (a) => {
      const f = { id: ++base.siguiente, ...(AL_NACER[t]?.() ?? {}) };
      escribir(f, a.data);
      filas().push(f);
      return proyectar(t, f, a);
    },
    update: async (a) => {
      const f = buscar(a)[0];
      if (!f) throw Object.assign(new Error('Record to update not found.'), { code: 'P2025' });
      escribir(f, a.data);
      return proyectar(t, f, a);
    },
    updateMany: async (a) => { const fs = buscar(a); for (const f of fs) escribir(f, a.data); return { count: fs.length }; },
    deleteMany: async (a) => { const fs = new Set(buscar(a)); base.tablas[t] = filas().filter((f) => !fs.has(f)); return { count: fs.size }; },
  };
  return new Proxy(m, {
    get: (o, k) => {
      if (k === 'then') return undefined;
      if (!(k in o)) throw new Error(`🔴 EL BANCO NO SABE ${t}.${String(k)}`);
      return async (a) => {
        if (base.fallar?.(`${t}.${String(k)}`, a)) throw new Error('fallo a propósito del banco');
        return o[k](a);
      };
    },
  });
}
const modelos = Object.fromEntries(TABLAS.map((t) => [t, modelo(t)]));
/** Lo que estas rutas leen de paso y aquí no hay: vacío. Escribir en una tabla que no está, lanza. */
const vacia = (t) => new Proxy({}, {
  get: (_o, k) => async () => {
    if (k === 'findMany' || k === 'groupBy') return [];
    if (k === 'findFirst' || k === 'findUnique') return null;
    if (k === 'count') return 0;
    if (k === 'aggregate') return { _sum: {}, _max: {}, _count: 0 };
    throw new Error(`🔴 EL BANCO NO TIENE la tabla ${t} (${String(k)})`);
  },
});
const cliente = (enTx) => new Proxy({}, {
  get: (_o, p) => {
    const k = String(p);
    if (k === 'then') return undefined;
    if (k === '$transaction') {
      if (enTx) return undefined;
      return async (que) => {
        if (Array.isArray(que)) return Promise.all(que);
        const antes = structuredClone(base.tablas);
        try { return await que(cliente(true)); } catch (e) { base.tablas = antes; throw e; }
      };
    }
    if (k === '$executeRaw' || k === '$queryRaw') return async () => 1; // el cerrojo: aquí no hay carreras
    return modelos[k] ?? vacia(k);
  },
});
const fPrisma = rutaDe('dist/core/db/prisma.js');
requiere.cache[fPrisma] = { id: fPrisma, filename: fPrisma, loaded: true, exports: { prisma: cliente(false) } };

export const L = (concept, price, extra = {}) => ({ concept, qty: 1, price, tax: 0.21, ...extra });

/** Vacía la base y pone un negocio, su cliente y otro negocio. */
export function empezar() {
  base.tablas = Object.fromEntries(TABLAS.map((t) => [t, []]));
  base.fallar = null;
  base.siguiente = 1000;
  globalThis.__waDryRunOutbox = [];
  for (const id of [NEGOCIO, AJENO]) {
    base.tablas.merchant.push({
      id, name: 'Taller de prueba', legalName: null, taxId: 'B27000001', country: 'ES', email: 'taller@ejemplo.invalid', flags: { INVOICING_ES_ENABLED: true },
      timezone: 'Europe/Madrid', address: 'Calle 1', logoUrl: null, defaultCurrency: 'EUR', llevaLibrosPorSii: false, notifyEmailOnPaid: false, plan: 'pro',
      invoiceSeriesPrefix: null, nextInvoiceNumber: 1, nextRectInvoiceNumber: 1, invoiceSeriesYear: null, invoiceStartSeq: null, invoiceStartYear: null,
    });
  }
  base.tablas.customer.push({ id: CLIENTE, merchantId: NEGOCIO, name: 'Cliente de prueba', legalName: null, taxId: null, address: null, email: null, phone: '34000000001', whatsappPhone: null, waOptOut: false, tipoDestinatario: null });
}

/** Un trabajo con su presupuesto aceptado. `lineas` y `paymentTerms` deciden el plan. */
export function trabajo({ id = 80, quoteId = 600, lineas = [L('Obra', 1000)], paymentTerms = 'FULL_UPFRONT', customBillingPlan = null } = {}) {
  const total = (lineas.reduce((s, l) => s + l.price * l.qty, 0) * 1.21).toFixed(2);
  base.tablas.quote.push({
    id: quoteId, merchantId: NEGOCIO, customerId: CLIENTE, jobId: id, status: 'accepted', quoteNumber: 18, revision: 0, lines: lineas, tiers: null, total,
    discountGlobalAmount: null, paymentTerms, customBillingPlan, currency: 'EUR', docFooterText: null, chargeId: null, createdAt: new Date(), acceptedAt: new Date(),
  });
  base.tablas.job.push({ id, merchantId: NEGOCIO, quoteId, customerId: CLIENTE, status: 'en_curso', titulo: 'Obra', totalCobrado: 0, createdAt: new Date() });
}

/** Llama a la ruta de `dist/` entera (con sus guardas), como una sesión de administrador. */
export async function pedir(modulo, metodo, ruta, { params = {}, body = {}, query = {}, merchantId = NEGOCIO } = {}) {
  const router = requiere(rutaDe(`dist/modules/${modulo}.routes.js`)).default;
  const capa = router.stack.find((l) => l.route?.path === ruta && l.route.methods[metodo]);
  if (!capa) throw new Error(`🔴 CIEGO: no existe ${metodo} ${ruta}`);
  let salida = null;
  const res = { statusCode: 200, status(n) { this.statusCode = n; return res; }, json(j) { salida = { estado: this.statusCode, cuerpo: JSON.parse(JSON.stringify(j)) }; return res; }, setHeader() { return res; } };
  const req = reqDeSesion({ rol: 'admin', merchantId, teamMemberId: null, params, query, body, headers: {} });
  for (const l of capa.route.stack) {
    let sigue = false;
    await l.handle(req, res, () => { sigue = true; });
    if (!sigue || salida) break;
  }
  await asentar();
  if (!salida) throw new Error(`🔴 CIEGO: ${ruta} no contestó`);
  return salida;
}
