// SCRUM-1762bs · El papel del albarán dice UNA fecha de entrega, y el alta repetida con otro lugar u otra fecha no se
// da por la misma. Con el PDF de verdad y la ruta de verdad; la base, doblada. Un albarán YA firmado sale como se firmó.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { inyectarBase, moduloDeDist, MERCHANT, CLIENTE } from './_envio-doblado.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';
import { textoDePdf, contiene } from './_pdf-texto.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/jobs/infra/albaranPdf.service.ts', de: '? fmtDia(params.fechaEntrega) : fmtInstante(params.fecha)', a: '? fmtInstante(params.fechaEntrega) : fmtInstante(params.fecha)', cae: 'SCRUM-1762bs · la cabecera dice el día de entrega escrito, también al oeste de Greenwich' },
  { fichero: 'src/modules/jobs/infra/albaranPdf.service.ts', de: '? fmtDia(params.fechaEntrega) : fmtInstante(params.fecha)', a: '? fmtInstante(params.fecha) : fmtInstante(params.fecha)', cae: 'SCRUM-1762bs · sin firmar, el papel dice una sola fecha de entrega' },
  { fichero: 'src/modules/jobs/domain/albaranFechaDeEntrega.ts', de: '?.papelConUnaFechaDeEntrega === true', a: '?.papelConUnaFechaDeEntrega !== false', cae: 'SCRUM-1762bs · un albarán firmado antes sale como se firmó' },
  { fichero: 'src/modules/jobs/domain/albaran.service.ts', de: '    papelConUnaFechaDeEntrega: true, // SCRUM-1762bs', a: '    // SCRUM-1762bs', cae: 'SCRUM-1762bs · lo que se firma desde hoy conserva la cabecera que se firmó, y el hash no mira la marca' },
  { fichero: 'src/modules/jobs/domain/contenidoDelAlbaran.ts', de: 'diaDeEntregaEnCabecera(f.albaran) ?? f.albaran.fecha', a: 'f.albaran.fecha', cae: 'SCRUM-1762bs · el envío se compara con la fecha que el papel enseña' },
  { fichero: 'src/modules/jobs/app/routes/jobs.routes.ts', de: 'lugarEntrega: yaExiste.lugarEntrega, fechaEntrega: yaExiste.fechaEntrega', a: 'lugarEntrega: contenido.lugarEntrega, fechaEntrega: contenido.fechaEntrega', cae: 'SCRUM-1762bs · el alta repetida con otro lugar u otra fecha no se da por la misma' },
  { fichero: 'src/modules/jobs/domain/albaranIdempotencia.ts', de: '    lugarEntrega: c.lugarEntrega ?? null,', a: '', cae: 'SCRUM-1762bs · el alta repetida con otro lugar u otra fecha no se da por la misma' },
  { fichero: 'src/modules/jobs/domain/albaranIdempotencia.ts', de: '    fechaEntrega: dia(c.fechaEntrega),', a: '', cae: 'SCRUM-1762bs · el alta repetida con otro lugar u otra fecha no se da por la misma' },
  { fichero: 'src/modules/jobs/app/routes/jobs.routes.ts', de: 'const contenido = { jobId: job.id, modoValoracion, lineas, notas, lugarEntrega: normalizarLugarEntrega(req.body?.lugarEntrega)', a: 'const contenido = { jobId: job.id, modoValoracion, lineas, notas, lugarEntrega: req.body?.lugarEntrega', cae: 'SCRUM-1762bs · el reintento de lo mismo sigue recibiendo su albarán' },
];

const SERVICIO = '../dist/modules/jobs/domain/albaran.service.js';
const RUTAS = '../dist/modules/jobs/app/routes/jobs.routes.js';
const LINEAS = [{ concepto: 'Termo', cantidad: 1, unidad: 'ud' }];
// Inventado: entregado el 30 de noviembre, albarán hecho el 2 de diciembre.
const CREADO = new Date('2026-12-02T10:00:00Z');
const ENTREGA = new Date('2026-11-30');
const FIRMA = new Date('2026-12-03T10:00:00Z');
const base = {
  merchantId: MERCHANT, jobId: 77, version: 1, modoValoracion: 'SIN_VALORAR', ocultarPreciosEnDocumento: false, estado: 'emitido',
  signatureUrl: null, firmadoAt: null, evidenciaFirma: null, firmadoPorNombre: null, firmadoPorCalidad: null, notas: null,
  docHeaderText: null, fechaEntrega: ENTREGA, lugarEntrega: null, pdfUrl: null, invoiceId: null, parteId: null, customerName: 'Ana',
  customerLegalName: null, customerTaxId: null, customerEmail: null, customerPhone: null, claveIdempotencia: null,
  fecha: CREADO, createdAt: CREADO, updatedAt: CREADO, lineas: LINEAS,
};
const sobre = (extra) => ({ v: 1, canal: 'remoto', firmadoAt: FIRMA.toISOString(), firmante: 'Ana', hashAlg: 'sha256', contentHash: 'ab'.repeat(32), ...extra });
const firmado = { estado: 'firmado', firmadoAt: FIRMA };
const FILAS = new Map([
  { ...base, id: 401, numero: 'AL-1762BS-1' },
  { ...base, id: 402, numero: 'AL-1762BS-2', fechaEntrega: null },
  { ...base, id: 403, numero: 'AL-1762BS-3', ...firmado, evidenciaFirma: sobre() },
  { ...base, id: 404, numero: 'AL-1762BS-4', ...firmado }, // anterior al sobre
].map((a) => [a.id, a]));

let zona = 'Europe/Madrid';
let creados = [];
const trabajo = () => ({ id: 77, merchantId: MERCHANT, customerId: CLIENTE, titulo: 'Baño', direccion: null, quoteId: 5, operarioId: null });
const respuestas = {
  'albaran.findUnique': ({ where }) => {
    const clave = where.merchantId_claveIdempotencia;
    if (clave) return creados.find((a) => a.claveIdempotencia === clave.claveIdempotencia) ?? null;
    return { ...FILAS.get(where.id) };
  },
  'albaran.create': ({ data }) => { const fila = { ...base, ...data, id: 900 + creados.length }; creados.push(fila); return fila; },
  'albaran.update': ({ where, data }) => ({ ...FILAS.get(where.id), ...data }),
  $queryRaw: () => [{ id: 77 }], // el cerrojo de la fila del trabajo
  'job.findUnique': trabajo,
  'job.findFirst': trabajo,
  'customer.findUnique': () => ({ id: CLIENTE, name: 'Ana', legalName: null, taxId: null }),
  'merchant.findUnique': () => ({ id: MERCHANT, name: 'Fontanería', legalName: null, taxId: null, address: null, logoUrl: null, whatsappPhone: null, timezone: zona }),
};
inyectarBase(respuestas, [SERVICIO, RUTAS]);
const servicio = moduloDeDist(SERVICIO);
const { contenidoDelAlbaranFirmado } = moduloDeDist('../dist/modules/jobs/domain/contenidoDelAlbaran.js');

async function papel(id, opciones) {
  const { diskPath } = await servicio.ensureAlbaranPdf(id, true, opciones);
  try {
    const t = textoDePdf(diskPath);
    assert.ok(t.length > 200, `🔴 CIEGO: sólo ${t.length} caracteres del PDF`);
    return t;
  } finally { fs.rmSync(diskPath, { force: true }); }
}
const cabecera = (dia) => `Emitido: 02/12/2026 · Entrega/ejecución: ${dia}`;

test('SCRUM-1762bs · sin firmar, el papel dice una sola fecha de entrega', async () => {
  const t = await papel(401);
  assert.ok(contiene(t, 'Fecha de entrega: 30/11/2026'), '🔴 CIEGO: el papel no trae la fecha de entrega');
  assert.ok(contiene(t, cabecera('30/11/2026')), '🔴 la cabecera dice otra fecha de entrega que el renglón de debajo');
  assert.ok(!contiene(t, 'Entrega/ejecución: 02/12/2026'), '🔴 dos fechas de entrega en el mismo papel');
});

test('SCRUM-1762bs · la cabecera dice el día de entrega escrito, también al oeste de Greenwich', async () => {
  zona = 'America/Lima';
  try { assert.ok(contiene(await papel(401), 'Entrega/ejecución: 30/11/2026'), '🔴 el día de entrega se corre con la zona'); } finally { zona = 'Europe/Madrid'; }
});

test('SCRUM-1762bs · sin fecha de entrega, la cabecera sale como salía', async () => {
  const t = await papel(402);
  assert.ok(contiene(t, cabecera('02/12/2026')) && !contiene(t, 'Fecha de entrega'));
});

test('SCRUM-1762bs · un albarán firmado antes sale como se firmó', async () => {
  for (const [id, opciones] of [[403], [404], [403, { sinPrecios: true }]]) {
    const t = await papel(id, opciones);
    assert.ok(contiene(t, cabecera('02/12/2026')) && contiene(t, 'Fecha de entrega: 30/11/2026'), `🔴 ha cambiado el papel del ${id}, ya firmado`);
  }
});

const firma = { canal: 'remoto', ip: null, ua: null, tokenId: null, firmadoAt: FIRMA, firmadoPorNombre: 'Ana', firmadoPorCalidad: null };

test('SCRUM-1762bs · lo que se firma desde hoy conserva la cabecera que se firmó, y el hash no mira la marca', async () => {
  const fila = FILAS.get(401);
  const s = await servicio.buildFirmaEvidencia({ albaran: fila, ...firma });
  FILAS.set(405, { ...fila, id: 405, numero: 'AL-1762BS-5', ...firmado, evidenciaFirma: s });
  assert.ok(contiene(await papel(405), cabecera('30/11/2026')), '🔴 al firmar vuelve la otra fecha');
  const hash = servicio.computeAlbaranContentHash({
    numero: fila.numero, fecha: fila.fecha, modoValoracion: fila.modoValoracion, lineas: fila.lineas, notas: null,
    ...s.contenidoCongelado, contenidoCongelado: s.contenidoCongelado, fechaEntrega: fila.fechaEntrega, firmadoPorNombre: 'Ana', firmadoPorCalidad: null,
  }, s.v);
  assert.equal(s.contentHash, hash, '🔴 la marca ha entrado en el contenido sellado');
});

test('SCRUM-1762bs · el envío se compara con la fecha que el papel enseña', async () => {
  const evidenciaFirma = await servicio.buildFirmaEvidencia({ albaran: FILAS.get(401), ...firma });
  const de = (extra) => JSON.stringify(contenidoDelAlbaranFirmado({ albaran: { ...FILAS.get(401), ...firmado, ...extra }, job: trabajo(), negocio: null, cliente: null, presupuesto: null }));
  const otra = { fecha: FIRMA };
  assert.equal(de({ evidenciaFirma, ...otra }), de({ evidenciaFirma }), '🔴 un dato que ya no se ve hace otro envío');
  assert.notEqual(de({ evidenciaFirma: sobre(), ...otra }), de({ evidenciaFirma: sobre() }), '🔴 en los firmados antes, esa fecha sí se ve');
});

// ── El alta que se repite porque la respuesta se perdió ──────────────────────────────────
const router = moduloDeDist(RUTAS);
const ruta = (router.default ?? router).stack.find((l) => l.route?.path === '/:id/albaranes' && l.route?.methods?.post);
async function alta(cambios) {
  const res = { code: 200, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; }, setHeader() { return this; } };
  const req = reqDeSesion({ rol: 'admin', merchantId: MERCHANT, params: { id: '77' }, body: { lineas: LINEAS, claveIdempotencia: 'k-1762bs', lugarEntrega: 'Calle Inventada 1', fechaEntrega: '2026-11-30', ...cambios } });
  await ruta.route.stack.at(-1).handle(req, res, () => {});
  return res;
}
async function conAlta(prueba) {
  creados = [];
  const primera = await alta({});
  assert.equal(primera.code, 201, `🔴 CIEGO: el alta no llega a crear (${JSON.stringify(primera.body)})`);
  assert.equal(primera.body.lugarEntrega, 'Calle Inventada 1');
  await prueba(primera);
  assert.equal(creados.length, 1, '🔴 el reintento ha creado otro albarán');
}

test('SCRUM-1762bs · el reintento de lo mismo sigue recibiendo su albarán', () => conAlta(async (primera) => {
  for (const igual of [{}, { lugarEntrega: '  Calle Inventada 1 ' }]) {
    const r = await alta(igual);
    assert.deepEqual([r.code, r.body.idempotencia, r.body.numero], [200, 'repetida', primera.body.numero]);
  }
}));

test('SCRUM-1762bs · el alta repetida con otro lugar u otra fecha no se da por la misma', () => conAlta(async (primera) => {
  const LUGAR = 'el lugar de entrega', FECHA = 'la fecha de entrega';
  for (const [cambio, diferencias] of [
    [{ notas: 'Otra' }, ['las notas']], // el control: así se comporta con los demás campos
    [{ lugarEntrega: 'Calle Inventada 2' }, [LUGAR]], [{ lugarEntrega: '' }, [LUGAR]],
    [{ fechaEntrega: '2026-12-01' }, [FECHA]], [{ fechaEntrega: '' }, [FECHA]],
    [{ lugarEntrega: 'Calle Inventada 2', fechaEntrega: '2026-12-01' }, [LUGAR, FECHA]],
  ]) {
    const r = await alta(cambio);
    assert.equal(r.code, 409, `🔴 con ${JSON.stringify(cambio)} contesta ${r.code} y devuelve el de antes: lo nuevo se pierde sin avisar`);
    assert.deepEqual([r.body.error, r.body.numeroOriginal, r.body.diferencias], ['clave_idempotencia_reutilizada', primera.body.numero, diferencias]);
  }
}));
