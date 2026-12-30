// SCRUM-1762bs · El papel del albarán dice UNA fecha de entrega, y el alta repetida con otro lugar u otra fecha no se
// da por la misma. Quien firma en obra ve ese mismo día. Con el PDF de verdad y la ruta de verdad; la base, doblada. Un albarán YA firmado sale como se firmó.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { inyectarBase, moduloDeDist, MERCHANT, CLIENTE } from './_envio-doblado.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';
import { textoDePdf, contiene } from './_pdf-texto.mjs';
import { cargarDashboard, todos } from './_banco-vistas.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/jobs/infra/albaranPdf.service.ts', de: '? fmtDia(params.fechaEntrega) : fmtInstante(params.fecha)', a: '? fmtInstante(params.fechaEntrega) : fmtInstante(params.fecha)', cae: 'SCRUM-1762bs · la cabecera dice el día de entrega escrito, también al oeste de Greenwich' },
  { fichero: 'src/modules/jobs/infra/albaranPdf.service.ts', de: '? fmtDia(params.fechaEntrega) : fmtInstante(params.fecha)', a: '? fmtInstante(params.fecha) : fmtInstante(params.fecha)', cae: 'SCRUM-1762bs · sin firmar, el papel dice una sola fecha de entrega' },
  { fichero: 'src/modules/jobs/domain/albaranFechaDeEntrega.ts', de: '?.papelConUnaFechaDeEntrega === true', a: '?.papelConUnaFechaDeEntrega !== false', cae: 'SCRUM-1762bs · un albarán firmado antes sale como se firmó' },
  { fichero: 'src/modules/jobs/domain/albaran.service.ts', de: '    papelConUnaFechaDeEntrega: true, // SCRUM-1762bs', a: '    // SCRUM-1762bs', cae: 'SCRUM-1762bs · lo que se firma desde hoy conserva la cabecera que se firmó, y el hash no mira la marca' },
  { fichero: 'src/modules/jobs/domain/contenidoDelAlbaran.ts', de: 'diaDeEntregaEnCabecera(f.albaran) ?? f.albaran.fecha', a: 'f.albaran.fecha', cae: 'SCRUM-1762bs · el envío se compara con la fecha que el papel enseña' },
  { fichero: 'src/modules/jobs/app/routes/jobs.routes.ts', de: 'lugarEntrega: yaExiste.lugarEntrega, fechaEntrega: yaExiste.fechaEntrega', a: 'lugarEntrega: contenido.lugarEntrega, fechaEntrega: contenido.fechaEntrega', cae: 'SCRUM-1762bs · el alta repetida con otro lugar u otra fecha no se da por la misma' },
  { fichero: 'src/modules/jobs/domain/albaranIdempotencia.ts', de: "  ['lugarEntrega', 'el lugar de entrega'],\n", a: '', cae: 'SCRUM-1762bs · el alta repetida con otro lugar u otra fecha no se da por la misma' },
  { fichero: 'src/modules/jobs/domain/albaranIdempotencia.ts', de: "  ['fechaEntrega', 'la fecha de entrega'],\n", a: '', cae: 'SCRUM-1762bs · el alta repetida con otro lugar u otra fecha no se da por la misma' },
  { fichero: 'src/modules/jobs/domain/albaranIdempotencia.ts', de: "  ['docHeaderText', 'el texto de cabecera'],\n", a: '', cae: 'SCRUM-1762bs · el alta repetida con otra cabecera u otro «ocultar precios» tampoco se da por la misma' },
  { fichero: 'src/modules/jobs/domain/albaranIdempotencia.ts', de: "  ['ocultarPreciosEnDocumento', 'ocultar los precios'],\n", a: '', cae: 'SCRUM-1762bs · el alta repetida con otra cabecera u otro «ocultar precios» tampoco se da por la misma' },
  { fichero: 'src/modules/jobs/domain/albaranIdempotencia.ts', de: 'entrante[campo] !== undefined && ', a: '', cae: 'SCRUM-1762bs · lo que no viaja en el reintento no cuenta como cambiado' },
  { fichero: 'src/modules/jobs/app/routes/jobs.routes.ts', de: 'const viaja = (campo: string): boolean => req.body?.[campo] !== undefined;', a: 'const viaja = (_: string): boolean => true;', cae: 'SCRUM-1762bs · lo que no viaja en el reintento no cuenta como cambiado' },
  { fichero: 'src/modules/jobs/app/routes/jobs.routes.ts', de: "? normalizarLugarEntrega(req.body.lugarEntrega) : undefined", a: '? req.body.lugarEntrega : undefined', cae: 'SCRUM-1762bs · el reintento de lo mismo sigue recibiendo su albarán' },
  { fichero: 'public/dashboard/js/albaranDetailView.js', de: 'fecha: alb.fechaEntrega ? ', a: 'fecha: false ? ', cae: 'SCRUM-1762bs · quien firma en obra ve el mismo día de entrega que dirá el papel, con red y sin ella' },
  { fichero: 'public/dashboard/js/albaranDetailView.js', de: "new Date(alb.fechaEntrega).toLocaleDateString('es-ES', { timeZone: 'UTC' })", a: "new Date(alb.fechaEntrega).toLocaleDateString('es-ES')", cae: 'SCRUM-1762bs · el día que ve quien firma no se corre con la zona del móvil' },
  { fichero: 'src/modules/jobs/domain/precarga.service.ts', de: '    fechaEntrega: a.fechaEntrega,', a: '    fechaEntrega: null,', cae: 'SCRUM-1762bs · quien firma en obra ve el mismo día de entrega que dirá el papel, con red y sin ella' },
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
const { albaranParaFirmar } = moduloDeDist('../dist/modules/jobs/domain/precarga.service.js');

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
async function conAlta(prueba, primero = {}) {
  creados = [];
  const primera = await alta(primero);
  assert.equal(primera.code, 201, `🔴 CIEGO: el alta no llega a crear (${JSON.stringify(primera.body)})`);
  assert.equal(primera.body.lugarEntrega, 'Calle Inventada 1');
  await prueba(primera);
  assert.equal(creados.length, 1, '🔴 el reintento ha creado otro albarán');
}

const CON_TODO = { docHeaderText: 'Cabecera inventada', ocultarPreciosEnDocumento: true };
const IGUAL = { docHeaderText: '', ocultarPreciosEnDocumento: false }; // como los manda la hoja sin tocarlos

test('SCRUM-1762bs · el reintento de lo mismo sigue recibiendo su albarán', () => conAlta(async (primera) => {
  for (const igual of [IGUAL, {}, { lugarEntrega: '  Calle Inventada 1 ' }]) {
    const r = await alta(igual);
    assert.deepEqual([r.code, r.body.idempotencia, r.body.numero], [200, 'repetida', primera.body.numero]);
  }
}, IGUAL));

// La hoja no manda un campo cuando no ha podido leerlo: eso no es cambiarlo, aunque el primero sí lo trajera.
test('SCRUM-1762bs · lo que no viaja en el reintento no cuenta como cambiado', () => conAlta(async (primera) => {
  for (const campo of ['lugarEntrega', 'fechaEntrega', 'docHeaderText', 'ocultarPreciosEnDocumento']) {
    const r = await alta({ ...CON_TODO, [campo]: undefined });
    assert.deepEqual([r.code, r.body.idempotencia, r.body.numero], [200, 'repetida', primera.body.numero], `🔴 sin ${campo}: ${JSON.stringify(r.body.diferencias)}`);
  }
}, CON_TODO));

test('SCRUM-1762bs · el alta repetida con otra cabecera u otro «ocultar precios» tampoco se da por la misma', () => conAlta(async () => {
  for (const [cambio, diferencias] of [
    [{ docHeaderText: 'Otra cabecera' }, ['el texto de cabecera']], [{ docHeaderText: '' }, ['el texto de cabecera']],
    [{ ocultarPreciosEnDocumento: false }, ['ocultar los precios']],
  ]) {
    const r = await alta({ ...CON_TODO, ...cambio });
    assert.deepEqual([r.code, r.body.diferencias], [409, diferencias], `🔴 con ${JSON.stringify(cambio)} lo nuevo se pierde sin avisar`);
  }
}, CON_TODO));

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

// ── Quien firma en obra ─────────────────────────────────────────────────────────────────
/** Abre la ficha de verdad, pulsa «Firmar aquí mismo» y devuelve la línea que el recuadro enseña encima de la firma. */
async function loQueVeQuienFirma(fila, { sinRed = false } = {}) {
  const banco = cargarDashboard(process.cwd());
  const alb = JSON.parse(JSON.stringify(servicio.serializeAlbaran({ ...fila, lugarEntrega: 'Calle Inventada 1' })));
  banco.ctx.apiRequest = async (url) => {
    if (sinRed) throw Object.assign(new Error('red'), { sinRed: true });
    return /\/admin\/albaranes\/\d+$/.test(url) ? { ...alb, customer: { name: 'Ana' } } : {};
  };
  banco.ctx.leerAlbaranPrecargado = async () => ({ albaran: JSON.parse(JSON.stringify(albaranParaFirmar({ ...fila, lugarEntrega: 'Calle Inventada 1' }, 'Baño', 'Ana'))) });
  let pad = null;
  banco.ctx.openSignaturePad = (o) => { pad = o; };
  const c = banco.mk('div');
  banco.ctx.document.body.appendChild(c);
  await banco.ctx.renderAlbaranDetailView(c, fila.id);
  const boton = todos(c).find((n) => String(n.tagName).toLowerCase() === 'button' && /Firmar aquí mismo/.test(n.textContent));
  assert.ok(boton, '🔴 CIEGO: la ficha no ofrece firmar');
  boton.disparar('click');
  for (let i = 0; i < 40 && !pad; i++) await new Promise((r) => setTimeout(r, 0));
  assert.ok(pad?.albaran?.lugar === 'Calle Inventada 1', '🔴 CIEGO: no se ha abierto el recuadro con el albarán');
  return pad.albaran.fecha;
}

test('SCRUM-1762bs · quien firma en obra ve el mismo día de entrega que dirá el papel, con red y sin ella', async () => {
  for (const sinRed of [false, true]) assert.equal(await loQueVeQuienFirma(FILAS.get(401), { sinRed }), '30/11/2026', `🔴 sinRed=${sinRed}: firma viendo otro día`);
});

test('SCRUM-1762bs · sin día de entrega, quien firma ve la fecha de siempre', async () => {
  assert.equal(await loQueVeQuienFirma(FILAS.get(402)), '2/12/2026');
});

test('SCRUM-1762bs · el día que ve quien firma no se corre con la zona del móvil', async () => {
  const antes = process.env.TZ;
  process.env.TZ = 'America/Lima';
  try {
    assert.equal(new Date('2026-11-30').getDate(), 29, '🔴 CIEGO: el proceso no ha cambiado de zona');
    assert.equal(await loQueVeQuienFirma(FILAS.get(401)), '30/11/2026');
  } finally { if (antes === undefined) delete process.env.TZ; else process.env.TZ = antes; }
});
