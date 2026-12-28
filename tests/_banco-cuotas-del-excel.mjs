// tests/_banco-cuotas-del-excel.mjs — SCRUM-2198ap · la ruta de VERDAD de importar instalaciones, con tablas de mentira que guardan
// lo que se escribe. Lo usan las dos pruebas en memoria de las cuotas del Excel. Todos los datos son inventados.
import http from 'node:http';
import { mock } from 'node:test';
import { createRequire } from 'node:module';
import { inyectarBase, moduloDeDist } from './_envio-doblado.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';

const express = createRequire(import.meta.url)('express');
delete process.env.MAINTENANCE_ENABLED;

/** Siempre es este día: hay avisos que dependen de cuánto falta. */
mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-28T10:00:00Z') });

export const A = 7;
/** Las tablas, y qué se ha escrito. Se vacían con `empezar()`. */
export const banco = { T: {}, escrito: [], serie: 0 };
const igual = (v, x) => (x instanceof Date ? +x === +v : v === x);
const cumple = (v, c) => (c === null || typeof c !== 'object' ? v === c : Object.entries(c).every(([op, x]) => ({ in: () => x.some((y) => igual(v, y)), not: () => v !== x })[op]()));
const casa = (f, w) => Object.entries(w).every(([k, c]) => (k === 'OR' ? c.some((o) => casa(f, o)) : c === undefined || cumple(f[k], c)));
const elige = (f, s) => (f && s ? Object.fromEntries(Object.keys(s).map((k) => [k, k === 'customer' ? { name: banco.T.customer.find((c) => c.id === f.customerId)?.name } : f[k]])) : f);
const NACE = {
  equipment: { customerSiteId: null, parentId: null, brand: null, modelName: null, serialNumber: null, installedOn: null, location: null, contractRef: null, externalRef: null, importLote: null },
  maintenancePlan: { active: true }, maintenanceFee: { importLote: null }, maintenanceFeePeriod: { invoiceId: null, closedAs: null },
};
export const poner = (t, d) => { const f = { id: ++banco.serie, archivedAt: null, ...NACE[t], ...d }; banco.T[t].push(f); return f; };

const doble = {
  'merchant.findUnique': ({ where }) => ({ id: where.id, country: 'ES', timezone: null, flags: { MAINTENANCE_ENABLED: true } }),
  $executeRaw: (trozos, ...v) => {
    const sentencia = trozos.join('?');
    if (sentencia.includes('pg_advisory_xact_lock')) return 0;
    const sujeta = /SELECT id FROM (equipments|maintenance_fees) .* FOR (KEY SHARE|UPDATE)/.exec(sentencia);
    if (sujeta) return banco.T[sujeta[1] === 'equipments' ? 'equipment' : 'maintenanceFee'].filter((f) => f.merchantId === v[0] && v[1].includes(f.id)).length;
    if (!sentencia.includes('INSERT INTO equipments')) throw new Error(`sentencia que el doble no conoce: ${sentencia}`);
    const [padres, tipos, nombres, merchantId, importLote] = v;
    padres.forEach((parentId, i) => {
      const { customerId, createdAt, updatedAt } = banco.T.equipment.find((e) => e.id === parentId);
      poner('equipment', { merchantId, customerId, parentId, type: tipos[i], name: nombres[i], importLote, createdAt, updatedAt });
    });
    return padres.length;
  },
};
const TABLAS = ['customer', 'customerSite', 'equipment', 'maintenanceChecklist', 'maintenancePlan', 'maintenanceFee', 'maintenanceFeePeriod', 'job', 'parteTrabajo', 'albaran', 'auditLog', 'quote', 'invoice', 'whatsAppMessage'];
for (const t of TABLAS) {
  const suyas = (where = {}) => banco.T[t].filter((f) => casa(f, where));
  const nace = (d) => { banco.escrito.push(t); return poner(t, d); };
  doble[`${t}.findMany`] = ({ where, select }) => suyas(where).map((f) => elige(f, select));
  doble[`${t}.findFirst`] = ({ where, select }) => elige(suyas(where)[0], select) ?? null;
  doble[`${t}.count`] = ({ where }) => suyas(where).length;
  doble[`${t}.groupBy`] = ({ by: [campo], where, orderBy, take }) => {
    const grupos = [...Map.groupBy(suyas(where), (f) => String(+f[campo] || f[campo])).values()].map((g) => ({ [campo]: g[0][campo], _count: { _all: g.length }, _min: { createdAt: g[0].createdAt } }));
    if (orderBy) grupos.sort((x, y) => y._min.createdAt - x._min.createdAt);
    return grupos.slice(0, take);
  };
  doble[`${t}.create`] = ({ data, select }) => elige(nace(data), select);
  doble[`${t}.createMany`] = ({ data }) => { data.forEach(nace); return { count: data.length }; };
  doble[`${t}.createManyAndReturn`] = ({ data, select }) => data.map((d) => elige(nace(d), select));
  doble[`${t}.deleteMany`] = ({ where }) => { const fuera = new Set(suyas(where)); banco.T[t] = banco.T[t].filter((f) => !fuera.has(f)); return { count: fuera.size }; };
}
inyectarBase(doble);

const lista = (id, name, meses, tope, norma) => ({ id, merchantId: A, name, intervalMonths: meses, maxIntervalMonths: tope, standardRef: norma, archivedAt: null });
/** Dos clientes nuestros, uno de otra empresa y las dos listas. Nada más. */
export function empezar() {
  banco.escrito = [];
  banco.serie = 1000;
  banco.T = { ...Object.fromEntries(TABLAS.map((t) => [t, []])),
    customer: ['Bar Sol', 'Hotel Luna'].map((name, i) => ({ id: i + 1, merchantId: A, name, legalName: null, taxId: null })),
    maintenanceChecklist: [lista(21, 'Anual', 12, 14, 'Orden INT/316/2011, anexo II'), lista(22, 'Trimestral', 3, 4, 'Orden INT/316/2011, anexo III')] };
}

const app = express();
app.use(express.json({ limit: '2mb' }));
app.use((req, _res, next) => { Object.assign(req, reqDeSesion({ rol: 'admin', merchantId: Number(req.headers['x-empresa'] ?? A) })); next(); });
app.use('/admin/maintenance', moduloDeDist('../dist/modules/maintenance/app/routes/maintenance.routes.js').default);
const servidor = await new Promise((ok) => { const s = app.listen(0, '127.0.0.1', () => ok(s)); });
export const cerrar = () => { servidor.closeAllConnections(); servidor.close(); };
/** Una petición a la ruta de verdad. Con `node:http` y sin `fetch`: ver SCRUM-560. `cuerpo` ya es texto. */
export const pedirCrudo = (method, ruta, cuerpo, empresa = A) => new Promise((ok, mal) => {
  const req = http.request({ host: '127.0.0.1', port: servidor.address().port, path: ruta, method, agent: false, headers: { 'content-type': 'application/json', 'x-empresa': String(empresa) } }, (res) => {
    let d = '';
    res.setEncoding('utf8').on('data', (t) => { d += t; }).on('end', () => { try { ok({ status: res.statusCode, cuerpo: JSON.parse(d) }); } catch (e) { mal(e); } });
  });
  req.on('error', mal);
  req.end(cuerpo);
});
