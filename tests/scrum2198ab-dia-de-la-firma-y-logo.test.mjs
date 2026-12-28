// tests/scrum2198ab-dia-de-la-firma-y-logo.test.mjs — SCRUM-2198ab
//
// Dos fechas de un parte firmado por el técnico. La de la revisión: es la del día en que se firmó aunque suba después,
// y nada más del parte lleva esa hora. Y la del logo: con solo esa firma, el papel ya no cambia de aspecto.
// Rutas de verdad sobre una base de mentira, y el PDF de verdad.
import test from 'node:test';
import assert from 'node:assert/strict';
import { firmaDePrueba } from './_imagenes-de-prueba.mjs';
import { inyectarBase, moduloDeDist, MERCHANT } from './_envio-doblado.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';
import { posicionesAlPintar } from './_posiciones-del-pdf.mjs';
import { pngLiso } from './_png-liso.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: 'firmadoEl: diaDeLaRevision(req.body?.firmadaHaceMs, firmadoTecnicoAt)', a: 'firmadoEl: firmadoTecnicoAt', cae: 'la revisión es del día en que se firmó' },
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: 'const firmadoTecnicoAt = new Date();', a: 'const firmadoTecnicoAt = new Date(Date.now() - Number(req.body?.firmadaHaceMs ?? 0));', cae: 'solo cambia la fecha de la revisión' },
  { fichero: 'src/modules/jobs/domain/job.service.ts', de: 'haceMs >= 0 && ', a: '', cae: 'fuera de los siete días' },
  { fichero: 'src/modules/jobs/domain/job.service.ts', de: ' && haceMs <= FIRMA_EN_LA_COLA_MAX_MS', a: '', cae: 'fuera de los siete días' },
  { fichero: 'src/modules/jobs/domain/job.service.ts', de: "typeof haceMs === 'number' && ", a: '', cae: 'fuera de los siete días' },
  { fichero: 'src/modules/jobs/domain/job.service.ts', de: '= 7 * 24 *', a: '= 6 * 24 *', cae: 'fuera de los siete días' },
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: '        logoTamano: tamanoDelLogoEnDocumento(merchant, new Date(parte.firmadoTecnicoAt)),\n', a: '', cae: 'el logo se queda como estaba' },
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: '        logoConTope: logoConTope(new Date(parte.firmadoTecnicoAt)),\n', a: '', cae: 'antes del tope' },
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: '...(!parte.firmadoAt && parte.firmadoTecnicoAt ? {', a: '...(parte.firmadoTecnicoAt ? {', cae: 'con las dos firmas manda' },
  { fichero: 'src/modules/system/merchantAdmin.ts', de: '    ?? await parteSoloDelTecnicoDesde(tx, merchantId, desde));', a: ');', cae: 'el logo se queda como estaba' },
  { fichero: 'src/modules/system/merchantAdmin.ts', de: 'firmadoAt: { equals: null }, firmadoTecnicoAt: { gte: desde } }', a: 'firmadoAt: { equals: null } }', cae: 'sin firmar no cuenta' },
];

const RUTAS = '../dist/modules/jobs/app/routes/partes.routes.js';
const DIA = 86400000;
const AT = new Date('2026-12-01T10:00:00.000Z');
const PUNTO = [{ puntoId: 'red', elementoId: null }];
const LISTA = {
  lista: { id: 3, nombre: 'Trimestral', version: 1, norma: null, fechaNorma: null, items: [{ id: 'red', seccion: 'Alimentación', texto: 'Llega corriente', ambito: 'instalacion' }] },
  instalacion: null, elementos: [], casillas: PUNTO, respuestas: [{ ...PUNTO[0], resultado: 'bien', nota: null, fotos: [] }], piezas: [],
};
const parteNuevo = (extra) => ({
  id: 7, merchantId: MERCHANT, jobId: 21, customerId: null, numero: 'PT-1', titulo: null, fecha: AT, createdAt: AT, estado: 'borrador', invoiceId: null,
  obra: null, referencia: null, entrada: null, salida: null, desplazamientos: null, kilometros: null, tecnicosIds: [], tecnicos: [], tipo: null, notas: null,
  lineas: [{ id: 'l1', bloque: 'mano_obra', unds: 1, descripcion: 'Revisión' }], queHayQueHacerPropio: [], checklist: null, contenidoHash: null, contenidoVersion: null,
  firmadoAt: null, firmadoPorNombre: null, firmadoPorCalidad: null, signatureUrl: null, firmadoTecnicoAt: null, firmadoTecnicoNombre: null, signatureTecnicoUrl: null, ...extra,
});
const s = { parte: null, hecha: null, plan: null, negocio: null };
const empezar = (parte, negocio) => Object.assign(s, {
  parte: parteNuevo(parte), hecha: null, plan: null,
  negocio: { id: MERCHANT, name: 'Tu empresa', country: 'ES', timezone: 'Europe/Madrid', flags: {}, logoUrl: null, logoTamano: null, logoTamanoHistorial: null, ...negocio },
});
/** Lee el `where` como Prisma: igual, `equals`, `gte` y `not`. Lo que no conoce, rompe. */
const casa = (fila, where) => Object.entries(where).every(([k, v]) => {
  if (v === null || typeof v !== 'object') return fila[k] === v;
  return Object.entries(v).every(([op, x]) => {
    if (op === 'gte') return fila[k] !== null && fila[k] >= x;
    if (op === 'equals') return fila[k] === x;
    assert.equal(op, 'not', `CIEGO: no entiendo ${op}`);
    return fila[k] !== x;
  });
});
const nada = async () => null;
inyectarBase({
  'parteTrabajo.findFirst': async ({ where }) => (casa(s.parte, where) ? { ...s.parte } : null),
  'parteTrabajo.findMany': async ({ where }) => (casa(s.parte, where) ? [{ ...s.parte }] : []),
  'parteTrabajo.update': async ({ data }) => ({ ...Object.assign(s.parte, Object.fromEntries(Object.entries(data).filter(([, v]) => v !== undefined))) }),
  'merchant.findUnique': async () => ({ ...s.negocio }),
  'merchant.update': async ({ data }) => ({ ...Object.assign(s.negocio, data) }),
  'job.findFirst': async () => ({ id: 21, status: 'en_curso', customerId: null, direccion: null, maintenancePlanId: 9 }),
  'job.updateMany': async ({ data }) => { s.hecha = data.maintenanceCompletedOn; return { count: 1 }; },
  'maintenancePlan.findFirst': async () => ({ id: 9, intervalMonths: 3 }),
  'maintenancePlan.updateMany': async ({ data }) => { s.plan = data; return { count: 1 }; },
  'invoice.findFirst': nada, 'quote.findFirst': nada, 'albaran.findFirst': nada,
  'attachment.findMany': async () => [], 'parteTramo.findMany': async () => [],
  $queryRaw: async () => [{ id: 21 }],
}, [RUTAS]);
const router = moduloDeDist(RUTAS).default;
const { diaDeLaRevision } = moduloDeDist('../dist/modules/jobs/domain/job.service.js');
const { updateMerchantProfile } = moduloDeDist('../dist/modules/system/merchantAdmin.js');
const { LOGO_CON_TOPE_DESDE } = moduloDeDist('../dist/core/documentos/tamanoDelLogo.js');

async function pedir(metodo, ruta, body) {
  const capa = router.stack.find((l) => l.route?.path === ruta && l.route.methods[metodo]);
  assert.ok(capa, `CIEGO: no encuentro ${metodo} ${ruta}`);
  const r = { status: 200, data: undefined };
  const res = { status(x) { r.status = x; return res; }, json(j) { r.data = j; return res; }, send(j) { r.data = j; return res; }, end(j) { r.data = j; return res; }, setHeader() {}, set() { return res; }, type() { return res; } };
  await capa.route.stack.at(-1).handle(reqDeSesion({ rol: 'admin', merchantId: MERCHANT, params: { id: '7' }, query: {}, body, headers: {} }), res);
  return r;
}
const firmar = async (extra) => {
  const r = await pedir('post', '/:id/firmar-tecnico', { signatureData: firmaDePrueba('Teo'), firmadoTecnicoNombre: 'Teo', ...extra });
  assert.equal(r.status, 200, JSON.stringify(r.data));
};
const enMadrid = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' }).format(d);
const iso = (d) => d?.toISOString().slice(0, 10);
const enTresMeses = (dia) => { const [y, m, d] = dia.split('-').map(Number); return iso(new Date(Date.UTC(y, m + 2, Math.min(d, new Date(Date.UTC(y, m + 3, 0)).getUTCDate())))); };

// ═══ EL DÍA DE LA REVISIÓN ════════════════════════════════════════════════════════════════════

test('SCRUM-2198ab · 🔴 firmada sin cobertura y subida dos días después: la revisión es del día en que se firmó', async () => {
  empezar({ checklist: LISTA });
  await firmar({ firmadaHaceMs: 2 * DIA });
  const suDia = enMadrid(new Date(s.parte.firmadoTecnicoAt.getTime() - 2 * DIA));
  assert.deepEqual([iso(s.hecha), iso(s.plan?.lastDoneOn), iso(s.plan?.nextDueAt)], [suDia, suDia, enTresMeses(suDia)], '🔴 lleva el día en que subió');
});

test('SCRUM-2198ab · 🔴 solo cambia la fecha de la revisión: la hora de la firma y la huella son las de siempre', async () => {
  empezar({ checklist: LISTA });
  await firmar();
  const { contenidoHash } = s.parte;
  const antes = Date.now();
  empezar({ checklist: LISTA });
  await firmar({ firmadaHaceMs: 2 * DIA });
  assert.ok(s.parte.firmadoTecnicoAt.getTime() >= antes, '🔴 la hora de la firma del parte ya no es la de YaQu');
  assert.ok(contenidoHash && s.parte.contenidoHash === contenidoHash, '🔴 cambia la huella');
});

test('SCRUM-2198ab · un móvil con la versión de antes no lo manda, y todo sigue igual', async () => {
  empezar({ checklist: LISTA });
  await firmar();
  const hoy = enMadrid(s.parte.firmadoTecnicoAt);
  assert.deepEqual([iso(s.hecha), iso(s.plan.lastDoneOn), iso(s.plan.nextDueAt)], [hoy, hoy, enTresMeses(hoy)]);
});

test('SCRUM-2198ab · 🔴 en el futuro, fuera de los siete días o sin sentido: vale la hora en que llegó', () => {
  const llegada = new Date('2027-01-02T09:00:00.000Z');
  const da = (v) => diaDeLaRevision(v, llegada).toISOString();
  assert.equal(da(2 * DIA), '2026-12-31T09:00:00.000Z');
  assert.equal(da(7 * DIA), '2026-12-26T09:00:00.000Z', '🔴 siete días justos no valen');
  for (const mala of [-1, -DIA, 7 * DIA + 1, 1e300, Infinity, NaN, undefined, null, '172800000', true, [DIA], {}]) {
    assert.equal(da(mala), llegada.toISOString(), `🔴 vale ${String(mala)}`);
  }
});

// ═══ EL LOGO ══════════════════════════════════════════════════════════════════════════════════

const logo = async () => {
  let r;
  const p = await posicionesAlPintar(async () => { r = await pedir('get', '/:id/pdf'); });
  assert.equal(r.status, 200, `CIEGO: el parte no sale: ${JSON.stringify(r.data)}`);
  assert.equal(p.imagenes.length >= 1, true, 'CIEGO: no sale el logo');
  return p.imagenes[0];
};
const alto = async () => (await logo()).alto.toFixed(1);
const espera = () => new Promise((ok) => setTimeout(ok, 5));
const elegir = async (t) => { await espera(); await updateMerchantProfile(MERCHANT, { logoTamano: t }); await espera(); };
const FIRMA_TECNICO = () => ({ estado: 'firmado', firmadoTecnicoAt: new Date(), firmadoTecnicoNombre: 'Teo' });

test('SCRUM-2198ab · 🔴 con solo la firma del técnico, el logo se queda como estaba aunque luego se elija otro', async () => {
  empezar({}, { logoUrl: pngLiso(500, 500) }); // cuadrado: mide lo mismo con tope y sin él
  await elegir(150);
  Object.assign(s.parte, FIRMA_TECNICO());
  assert.equal(await alto(), '60.0');
  await elegir(70);
  assert.equal(await alto(), '60.0', '🔴 el papel firmado cambia al elegir 70');
  await elegir(120);
  assert.equal(await alto(), '60.0', '🔴 el papel firmado cambia al elegir 120');
  assert.deepEqual(s.negocio.logoTamanoHistorial.map((e) => e.tamano), [150, 120], 'el 70 no lo usó nadie');
});

test('SCRUM-2198ab · un parte sin firmar no cuenta: sale con el de hoy y no ocupa sitio en el historial', async () => {
  empezar({ estado: 'pendiente_firma' }, { logoUrl: pngLiso(500, 500) });
  await elegir(150); await elegir(120);
  assert.equal(await alto(), '48.0');
  assert.deepEqual(s.negocio.logoTamanoHistorial.map((e) => e.tamano), [120], '🔴 sin firmar no cuenta como usado');
});

test('SCRUM-2198ab · con las dos firmas manda la del cliente, como hasta ahora', async () => {
  empezar({}, { logoUrl: pngLiso(500, 500) });
  await elegir(150);
  Object.assign(s.parte, FIRMA_TECNICO());
  await elegir(120);
  s.parte.firmadoAt = new Date();
  await elegir(70);
  assert.equal(await alto(), '48.0');
});

test('SCRUM-2198ab · 🔴 firmado por el técnico antes del tope de ancho, sale como salía', async () => {
  empezar({ estado: 'pendiente_firma' }, { logoUrl: pngLiso(1000, 100) });
  const deHoy = (await logo()).ancho;
  Object.assign(s.parte, FIRMA_TECNICO(), { firmadoTecnicoAt: new Date(LOGO_CON_TOPE_DESDE.getTime() - 1) });
  const antiguo = (await logo()).ancho;
  assert.ok(Math.abs(antiguo - 400) < 0.01, `🔴 medía 400 pt y sale a ${antiguo}`);
  assert.ok(antiguo - deHoy > 5, 'CIEGO: las dos formas miden lo mismo');
  s.parte.firmadoTecnicoAt = LOGO_CON_TOPE_DESDE;
  assert.equal((await logo()).ancho, deHoy);
});
