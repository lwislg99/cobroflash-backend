// SCRUM-1952 · LA FIRMA SE VE EN EL PARTE FIRMADO, Y EL PARTE SE PUEDE VER COMO PDF.
//
// Pedido del fundador (4-dic-2026, literal): «¿no estaría bien que en el parte se vea la firma, o haya
// forma de ver la firma, o verlo rollo en un PDF de firma?».
//
// Medido antes de tocar (docs/master/SCRUM-1952.md ①): el trazo SÍ se guarda (`signature_url` y
// `signature_tecnico_url`, data-URI), pero no viajaba a la pantalla —a propósito, para no engordar el
// listado— y el parte no tenía PDF. Este fichero ata las dos mitades:
//
//   · DOMINIO (sin banco): `firmasParaVer` dice, por firma, el trazo (sólo si es una imagen de verdad),
//     quién, en calidad de qué y cuándo EN LA ZONA DEL NEGOCIO; sin firma, `null`; firmado sin trazo
//     (los de antes de SCRUM-653), el nombre sin imagen inventada.
//   · PDF (sin banco): el motor de la casa (pdfkit) con las líneas, el tiempo, las fotos, las dos firmas,
//     el cliente y la huella; y NI LA PALABRA «factura».
//   · PANTALLA (banco de vistas): el recuadro firmado enseña el trazo, la calidad y «Firmado el … a las …»;
//     «Descargar PDF» sólo desde la primera firma y abre `/admin/partes/:id/pdf`.
//   · RUTAS (estructura, siempre; y contra Postgres desechable con `LIBRO_PG_URL`): el trazo viaja en el
//     DETALLE y no en el listado; el PDF da 409 en borrador y pasa por `findParte` (merchant y sus obras).
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { cargarDashboard } from './_banco-vistas.mjs';
import { parseBDSegura } from '../scripts/_db-guard.mjs';
import { withMerchant } from './_merchant-fixture.mjs'; // SCRUM-113

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = pathToFileURL(path.join(RAIZ, 'dist')).href + '/';
const leer = (rel) => fs.readFileSync(path.join(RAIZ, rel), 'utf8');

// Mutaciones del catálogo (meta-guard, A3): cada una tumba al menos un test de este fichero.
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // El trazo deja de filtrarse: cualquier cadena llegaría al `src` de la imagen.
    fichero: 'src/modules/jobs/domain/firmasDelParte.ts',
    de: '  return RE_TRAZO.test(valor) ? valor : null;',
    a: '  return valor || null;',
    cae: 'DOMINIO: un trazo que no es una imagen PNG/JPEG en base64 no se pinta',
  },
  {
    // La hora sale en UTC en vez de en la zona del negocio.
    fichero: 'src/modules/jobs/domain/firmasDelParte.ts',
    de: "  const hora = d.toLocaleTimeString('es-ES', { timeZone: zona,",
    a: "  const hora = d.toLocaleTimeString('es-ES', { timeZone: 'UTC',",
    cae: 'DOMINIO: las dos firmas, con trazo, quién, calidad y cuándo en la zona del negocio',
  },
  {
    fichero: 'public/dashboard/js/parteDetailView.js',
    de: "      pintarDescargarPdf(parte, editable) +\n",
    a: '',
    cae: 'PANTALLA: «Descargar PDF» sólo desde la primera firma, y abre el PDF del parte',
  },
  {
    // El candado del borrador desaparece: el PDF de un parte a medio rellenar parecería el firmado.
    fichero: 'src/modules/jobs/app/routes/partes.routes.ts',
    de: "    if (found.parte.estado === 'borrador') return res.status(409).json({ error: 'parte_sin_firmar' });",
    a: '    void 0;',
    cae: 'RUTAS (estructura): el PDF pasa por findParte y cierra en borrador; el trazo, sólo en el detalle',
  },
];

// Un PNG de 1×1 de verdad (pdfkit lo decodifica: una cadena cualquiera no valdría).
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const TRAZO = `data:image/png;base64,${PNG}`;
// Distinto del del cliente (para no confundirlos) y válido: los mismos bytes con la otra cabecera que la
// ruta de firma admite. pdfkit decide el formato por los bytes, no por la cabecera.
const TRAZO_TEC = `data:image/jpeg;base64,${PNG}`;

// 4-dic-2026 09:32 UTC = 10:32 en Madrid (invierno, UTC+1).
const A_LAS = new Date('2026-12-04T09:32:00.000Z');
const A_LAS_TEC = new Date('2026-12-04T09:40:00.000Z');

const FILA_FIRMADA = Object.freeze({
  id: 13, estado: 'firmado',
  firmadoAt: A_LAS, firmadoPorNombre: 'Ana Pérez', firmadoPorCalidad: 'el_propio_cliente', signatureUrl: TRAZO,
  firmadoTecnicoAt: A_LAS_TEC, firmadoTecnicoNombre: 'Israel', signatureTecnicoUrl: TRAZO_TEC,
});

// ═══ DOMINIO ═══════════════════════════════════════════════════════════════════════════════════
const dom = await import(DIST + 'modules/jobs/domain/firmasDelParte.js');

test('SCRUM-1952 · DOMINIO: las dos firmas, con trazo, quién, calidad y cuándo en la zona del negocio', () => {
  const f = dom.firmasParaVer(FILA_FIRMADA, 'Europe/Madrid');
  assert.deepEqual(f.cliente, {
    trazo: TRAZO, nombre: 'Ana Pérez', calidad: 'El propio cliente',
    fecha: '4 de diciembre de 2026', hora: '10:32', at: A_LAS.toISOString(),
  });
  assert.deepEqual(f.tecnico, {
    trazo: TRAZO_TEC, nombre: 'Israel', calidad: null,
    fecha: '4 de diciembre de 2026', hora: '10:40', at: A_LAS_TEC.toISOString(),
  });
  // Control: la zona manda. En UTC es la hora de la fila.
  assert.equal(dom.firmasParaVer(FILA_FIRMADA, 'UTC').cliente.hora, '09:32');
});

test('SCRUM-1952 · DOMINIO: sin firma es null; firmado sin trazo (antes de SCRUM-653) da el nombre sin imagen', () => {
  const nada = dom.firmasParaVer({ estado: 'borrador', firmadoAt: null, firmadoTecnicoAt: null }, 'UTC');
  assert.deepEqual(nada, { cliente: null, tecnico: null });
  const viejo = dom.firmasParaVer({ ...FILA_FIRMADA, signatureUrl: null, firmadoTecnicoAt: null }, 'UTC');
  assert.equal(viejo.cliente.trazo, null, '🔴 se inventa una imagen para una firma que no guardó el trazo');
  assert.equal(viejo.cliente.nombre, 'Ana Pérez');
  assert.equal(viejo.tecnico, null, 'la ranura del técnico sin firmar es null aunque haya trazo en la fila');
});

test('SCRUM-1952 · DOMINIO: un trazo que no es una imagen PNG/JPEG en base64 no se pinta', () => {
  for (const malo of ['data:,', 'javascript:alert(1)', 'data:image/svg+xml;base64,PHN2Zz4=', `${TRAZO}" onerror="x`, 'https://x.y/z.png']) {
    assert.equal(dom.firmasParaVer({ ...FILA_FIRMADA, signatureUrl: malo }, 'UTC').cliente.trazo, null, `🔴 se pinta «${malo}»`);
  }
  assert.equal(dom.firmasParaVer({ ...FILA_FIRMADA, signatureUrl: TRAZO.replace('png', 'jpeg') }, 'UTC').cliente.trazo,
    TRAZO.replace('png', 'jpeg'), 'control: un JPEG sí');
});

test('SCRUM-1952 · DOMINIO: una calidad que no es de las seis no se enseña con el marcador', () => {
  const f = dom.firmasParaVer({ ...FILA_FIRMADA, firmadoPorCalidad: 'id_retirado' }, 'UTC');
  assert.equal(f.cliente.calidad, null, '🔴 la pantalla enseñaría «[PENDIENTE microcopy oficial]»');
  assert.equal(dom.firmasParaVer({ ...FILA_FIRMADA, firmadoPorCalidad: 'otro:Vecina del 3.º' }, 'UTC').cliente.calidad, 'Vecina del 3.º');
});

// ═══ PDF ═══════════════════════════════════════════════════════════════════════════════════════

/**
 * Las imágenes que VE quien abre el PDF. pdfkit guarda un PNG con alfa como DOS objetos imagen (la
 * imagen y su máscara `/SMask`), así que contar `/Subtype /Image` a secas da el doble: se restan las máscaras.
 */
function imagenesDelPdf(buf) {
  const crudo = buf.toString('latin1');
  return (crudo.match(/\/Subtype \/Image/g) || []).length - (crudo.match(/\/SMask \d+ 0 R/g) || []).length;
}

/** El texto de un PDF de pdfkit: flujos `FlateDecode` inflados y cadenas HEX de cada `TJ` (memoria del banco). */
function textoDelPdf(buf) {
  const crudo = buf.toString('latin1');
  const dec = new TextDecoder('windows-1252');
  const ops = [];
  let i = 0;
  while ((i = crudo.indexOf('stream', i)) !== -1) {
    let ini = i + 'stream'.length;
    if (crudo[ini] === '\r') ini++;
    if (crudo[ini] === '\n') ini++;
    const fin = crudo.indexOf('endstream', ini);
    if (fin === -1) break;
    let contenido = null;
    try { contenido = zlib.inflateSync(buf.subarray(ini, fin)).toString('latin1'); } catch { /* imagen u otro */ }
    if (contenido) {
      for (const m of contenido.matchAll(/\[([^\]]*)\]\s*TJ/g)) {
        const hex = [...m[1].matchAll(/<([0-9a-fA-F]*)>/g)].map((h) => h[1]).join('');
        ops.push(dec.decode(Buffer.from(hex, 'hex')));
      }
    }
    i = fin + 'endstream'.length;
  }
  return ops.join('\n');
}

const PARAMS_PDF = () => ({
  numero: 'PT-2026-013',
  fecha: new Date('2026-12-04T08:00:00.000Z'),
  zona: 'Europe/Madrid',
  emisor: { nombre: 'Fontanería QA', nif: 'B00000000', direccion: 'C/ Mayor 1', telefono: '600000000', logoUrl: null },
  cliente: { nombre: 'Cliente 1952', nif: '12345678Z' },
  obra: 'C/ Obra 7, 2.º', referencia: 'REF-9', tipo: 'mantenimiento',
  tecnicos: ['Israel', 'Marta'], entrada: '09:00', salida: '11:30', desplazamientos: 1, kilometros: 12.5,
  lineas: [
    { bloque: 'materiales', unds: 3, descripcion: 'Latiguillo 1/2' },
    { bloque: 'mano_obra', unds: 2, descripcion: 'Cambio de grifo' },
  ],
  notas: 'Queda probado sin fugas',
  tiempo: {
    tramos: [
      { dia: '2026-12-04', inicioHora: '09:00', finHora: '10:15', duracionMin: 75, origen: 'fichaje', corriendo: false },
      { dia: '2026-12-04', inicioHora: null, finHora: null, duracionMin: 30, origen: 'manual', corriendo: false },
    ],
    totalCerradosMin: 105,
  },
  fotos: [{ data: Buffer.from(PNG, 'base64'), mime: 'image/png', texto: 'Antes', createdAt: new Date('2026-12-04T08:10:00.000Z') }],
  firmas: dom.firmasParaVer(FILA_FIRMADA, 'Europe/Madrid'),
  contenidoHash: 'a'.repeat(64),
});

test('SCRUM-1952 · PDF: el motor de la casa, con cliente, líneas, tiempo, fotos, las dos firmas y la huella', async () => {
  const { generatePartePdf } = await import(DIST + 'modules/jobs/infra/partePdf.service.js');
  const buf = await generatePartePdf(PARAMS_PDF());
  assert.ok(Buffer.isBuffer(buf) && buf.subarray(0, 5).toString() === '%PDF-', '🔴 no sale un PDF');
  const t = textoDelPdf(buf);
  // Suelo del extractor: si no ve el número, todo lo demás sería comparar contra el vacío.
  assert.ok(t.includes('PT-2026-013'), `🔴 CIEGO: el extractor no ve ni el número (${t.length} car.)`);
  for (const visto of [
    'PARTE DE TRABAJO', 'Parte PT-2026-013 · 04/12/2026', 'Cliente: ', 'Cliente 1952', '12345678Z', 'Emisor: ', 'Fontanería QA',
    'C/ Obra 7, 2.º', 'REF-9', 'Mantenimiento', 'Israel, Marta', '09:00', '11:30', '12,5',
    'Mano de obra', 'Materiales', 'UNDS', 'Descripción', 'Cambio de grifo', 'Latiguillo 1/2', 'Queda probado sin fugas',
    'Tiempo en la obra', '1 h 15 min', '30 min', 'a mano', 'Total', '1 h 45 min',
    'Fotos', 'Antes',
    'Firma del cliente', 'Firma del técnico', 'Firmado por: ', 'Ana Pérez', 'En calidad de: ', 'El propio cliente',
    'Firmado el 4 de diciembre de 2026 a las 10:32', 'Firmado el 4 de diciembre de 2026 a las 10:40',
    `Huella del contenido (SHA-256): ${'a'.repeat(64)}`,
  ]) assert.ok(t.includes(visto), `🔴 el PDF no dice «${visto}»`);
  // Mano de obra ANTES que materiales, como el papel y la pantalla.
  assert.ok(t.indexOf('Cambio de grifo') < t.indexOf('Latiguillo 1/2'), '🔴 el orden de los bloques no es el del papel');
  // Tres imágenes: los dos trazos y la foto.
  const imagenes = imagenesDelPdf(buf);
  assert.equal(imagenes, 3, `🔴 imágenes en el PDF: ${imagenes} (esperadas 3: dos firmas y una foto)`);
});

test('SCRUM-1952 · PDF: ni la palabra «factura» (cero claims fiscales), ni en el papel ni en su fuente', async () => {
  const { generatePartePdf } = await import(DIST + 'modules/jobs/infra/partePdf.service.js');
  const t = textoDelPdf(await generatePartePdf(PARAMS_PDF()));
  assert.ok(t.length > 200, '🔴 CIEGO: sin texto no hay nada que mirar');
  assert.doesNotMatch(t, /factur|verifactu|hacienda|aeat/i, '🔴 el PDF del parte nombra lo fiscal');
  for (const rel of ['src/modules/jobs/infra/partePdf.service.ts', 'src/modules/jobs/domain/firmasDelParte.ts']) {
    assert.doesNotMatch(leer(rel), /factur/i, `🔴 ${rel} lleva la palabra: un día acaba impresa`);
  }
  // Ni precios: el papel firmado lleva la columna IMPORTE en blanco.
  assert.doesNotMatch(t, /€|IMPORTE|PRECIO/i, '🔴 el PDF del parte enseña dinero');
});

test('SCRUM-1952 · PDF: sin firmas, sin trazo, sin fotos y sin tiempo sale igual (y dice qué firma falta)', async () => {
  const { generatePartePdf } = await import(DIST + 'modules/jobs/infra/partePdf.service.js');
  const p = {
    ...PARAMS_PDF(), fotos: [], tiempo: null, contenidoHash: null, notas: null, obra: null, referencia: null,
    firmas: dom.firmasParaVer({ ...FILA_FIRMADA, signatureUrl: null, firmadoTecnicoAt: null }, 'Europe/Madrid'),
  };
  const buf = await generatePartePdf(p);
  const t = textoDelPdf(buf);
  assert.ok(t.includes('PT-2026-013'), '🔴 CIEGO');
  assert.ok(t.includes('Ana Pérez'), 'el firmante sin trazo sigue constando');
  assert.ok(t.includes('Falta la firma del técnico.'), '🔴 no dice qué firma falta');
  assert.ok(!t.includes('Huella del contenido'), 'sin huella no se imprime el rótulo vacío');
  assert.equal((buf.toString('latin1').match(/\/Subtype \/Image/g) || []).length, 0, '🔴 sale una imagen que no existe');
  // Control del contador: el PDF de arriba, con sus tres, no da cero.
  assert.equal(imagenesDelPdf(await generatePartePdf(PARAMS_PDF())), 3, '🔴 CIEGO: el contador de imágenes no ve las que hay');
});

// ═══ PANTALLA ══════════════════════════════════════════════════════════════════════════════════
const responder = (cuerpo) => ({
  ok: true, status: 200, headers: { get: () => 'application/json' },
  json: async () => cuerpo, blob: async () => ({}), text: async () => JSON.stringify(cuerpo),
});
const NAVEGADOR = { userAgent: 'banco', language: 'es-ES', onLine: true, serviceWorker: { register: async () => ({}) } };

const BASE = Object.freeze({
  id: 13, jobId: 79, customerId: 5, numero: 'PT-2026-013', clienteNombre: 'Cliente 1952',
  fecha: '2026-12-04T08:00:00.000Z', obra: '', referencia: '', entrada: '09:00', salida: '11:00',
  desplazamientos: 0, kilometros: 0, tecnicos: [], tipo: 'mantenimiento',
  lineas: [{ bloque: 'mano_obra', unds: 2, descripcion: 'Cambio de grifo' }],
  notas: '', estado: 'borrador', firmoElCliente: false, firmoElTecnico: false,
  puedeEditarContenido: { ok: true, motivo: null }, puedeEditarPrecios: { ok: true, motivo: null },
  firmas: { cliente: null, tecnico: null },
});
const FIRMADO = {
  ...BASE, estado: 'firmado', firmoElCliente: true, firmoElTecnico: true,
  firmadoPorNombre: 'Ana Pérez', firmadoTecnicoNombre: 'Israel',
  puedeEditarContenido: { ok: false, motivo: 'firmado' },
  firmas: {
    cliente: { trazo: TRAZO, nombre: 'Ana Pérez', calidad: 'El propio cliente', fecha: '4 de diciembre de 2026', hora: '10:32', at: A_LAS.toISOString() },
    tecnico: { trazo: TRAZO_TEC, nombre: 'Israel', calidad: null, fecha: '4 de diciembre de 2026', hora: '10:40', at: A_LAS_TEC.toISOString() },
  },
};

/**
 * El texto de una caja, leído de sus párrafos. El DOM del banco NO compone el `textContent` de un padre a
 * partir del marcado que se le metió con `innerHTML` (medido: la caja daba «» con tres <p> dentro).
 */
const textoDe = (n) => [...n.querySelectorAll('p,span,b,button,h4,h5,li')].map((x) => String(x.textContent || '')).join('\n');

async function pintarParte(parte) {
  const fetch = async (url) => (/\/admin\/partes\/13$/.test(String(url)) ? responder(parte) : responder({}));
  const banco = cargarDashboard(RAIZ, { red: { fetch, navigator: NAVEGADOR } });
  const w = banco.ctx.window;
  const abiertos = [];
  w.open = (url, destino) => { abiertos.push([url, destino]); return null; };
  const contenedor = banco.mk('div');
  banco.ctx.document.body.appendChild(contenedor);
  assert.equal(await w.renderParteDetailView(contenedor, 13), true, '🔴 CIEGO: la ficha del parte no se pintó en el banco');
  assert.ok(contenedor.querySelector('[data-parte-firmas]'), '🔴 CIEGO: se pintó otra cosa que la ficha del parte');
  return { contenedor, abiertos };
}

test('SCRUM-1952 · PANTALLA: el recuadro firmado enseña el trazo, la calidad y «Firmado el … a las …»', async () => {
  const { contenedor } = await pintarParte(FIRMADO);
  for (const [quien, trazo, alt, cuando] of [
    ['cliente', TRAZO, 'Firma del cliente', 'Firmado el 4 de diciembre de 2026 a las 10:32'],
    ['tecnico', TRAZO_TEC, 'Firma del técnico', 'Firmado el 4 de diciembre de 2026 a las 10:40'],
  ]) {
    const caja = contenedor.querySelector(`[data-parte-caja-firma="${quien}"]`);
    assert.ok(caja, `🔴 CIEGO: no hay caja de la firma del ${quien}`);
    const img = caja.querySelector('img[data-parte-firma-trazo]');
    assert.ok(img, `🔴 la firma del ${quien} no se ve`);
    assert.equal(img.getAttribute('src'), trazo, `🔴 el trazo del ${quien} no es el suyo`);
    assert.equal(img.getAttribute('alt'), alt);
    assert.ok(textoDe(caja).includes(cuando), `🔴 la caja del ${quien} no dice «${cuando}»`);
  }
  const cliente = textoDe(contenedor.querySelector('[data-parte-caja-firma="cliente"]'));
  assert.ok(cliente.includes('Firmado por el cliente Ana Pérez'), 'lo de siempre sigue: quién');
  assert.ok(cliente.includes('En calidad de: El propio cliente'), '🔴 no dice en calidad de qué');
  assert.ok(!textoDe(contenedor.querySelector('[data-parte-caja-firma="tecnico"]')).includes('En calidad de'),
    'el técnico no firma «en calidad de» (SCRUM-653)');
});

test('SCRUM-1952 · PANTALLA: firmado sin trazo no pinta una imagen; un borrador no pinta ninguna', async () => {
  const sinTrazo = { ...FIRMADO, firmas: { ...FIRMADO.firmas, cliente: { ...FIRMADO.firmas.cliente, trazo: null } } };
  const { contenedor } = await pintarParte(sinTrazo);
  const caja = contenedor.querySelector('[data-parte-caja-firma="cliente"]');
  assert.equal(caja.querySelector('img'), null, '🔴 se pinta una imagen sin trazo');
  assert.ok(textoDe(caja).includes('Firmado el 4 de diciembre de 2026 a las 10:32'), 'el cuándo sigue');
  const b = await pintarParte(BASE);
  assert.equal(b.contenedor.querySelector('img[data-parte-firma-trazo]'), null, '🔴 un borrador enseña una firma');
});

test('SCRUM-1952 · PANTALLA: «Descargar PDF» sólo desde la primera firma, y abre el PDF del parte', async () => {
  const borrador = await pintarParte(BASE);
  assert.equal(borrador.contenedor.querySelector('[data-parte-pdf]'), null, '🔴 el borrador ofrece el PDF (el servidor da 409)');
  for (const parte of [FIRMADO, { ...FIRMADO, firmoElCliente: false, firmas: { ...FIRMADO.firmas, cliente: null } }]) {
    const { contenedor, abiertos } = await pintarParte(parte);
    const boton = contenedor.querySelector('[data-parte-pdf]');
    assert.ok(boton, '🔴 el parte firmado no ofrece el PDF');
    assert.equal(String(boton.textContent).trim(), 'Descargar PDF');
    assert.ok(String(boton.className).includes('btn-secondary'), 'secundario: la principal es la firma que falte o volver');
    boton.click();
    assert.deepEqual(abiertos, [['/admin/partes/13/pdf', '_blank']], '🔴 el botón no abre el PDF del parte');
  }
});

// ═══ RUTAS — estructura (siempre) ══════════════════════════════════════════════════════════════
test('SCRUM-1952 · RUTAS (estructura): el PDF pasa por findParte y cierra en borrador; el trazo, sólo en el detalle', () => {
  const src = leer('src/modules/jobs/app/routes/partes.routes.ts');
  const ini = src.indexOf("router.get('/:id/pdf'");
  assert.ok(ini > 0, '🔴 no hay GET /:id/pdf');
  const cuerpo = src.slice(ini, src.indexOf('\n});', ini));
  assert.ok(cuerpo.indexOf('findParte(req)') > 0, '🔴 el PDF no pasa por findParte (merchant y sus obras)');
  const cierre = cuerpo.indexOf("if (found.parte.estado === 'borrador') return res.status(409)");
  assert.ok(cierre > 0, '🔴 el PDF de un borrador no cierra con 409');
  assert.ok(cierre < cuerpo.indexOf('generatePartePdf('), '🔴 el 409 llega después de generar');
  assert.match(cuerpo, /application\/pdf/);
  // El trazo, sólo en el detalle: el serializador común (listado, escrituras) no lo lleva.
  const ser = src.slice(src.indexOf('function serializeParteParaElTecnico'), src.indexOf('function datosDeOficina'));
  assert.doesNotMatch(ser, /signatureUrl|signatureTecnicoUrl|firmasParaVer/, '🔴 los trazos viajan en el listado');
  const detalle = src.slice(src.indexOf("router.get('/:id', "), src.indexOf("router.patch('/:id', "));
  assert.match(detalle, /firmas: firmasParaVer\(/, '🔴 el detalle no manda las firmas');
  const decl = leer('src/core/http/adminRouteDeclarations.ts');
  assert.match(decl, /method: 'GET',\s+path: '\/admin\/partes\/:id\/pdf'/, '🔴 la ruta del PDF no está declarada para el técnico');
});

// ═══ RUTAS CONTRA POSTGRES (banco desechable) ══════════════════════════════════════════════════
const URL_BANCO = process.env.LIBRO_PG_URL || '';
if (URL_BANCO) {
  const p = parseBDSegura(URL_BANCO);
  if (!p || !['127.0.0.1', 'localhost', '::1'].includes(p.host) || !p.base.endsWith('_test')) {
    throw new Error('🔴 LIBRO_PG_URL no es un banco desechable (loopback y base «*_test»). No se toca nada.');
  }
  process.env.DATABASE_URL = URL_BANCO;
}

const pedir = (url, { method = 'GET', headers = {} } = {}) => new Promise((ok, mal) => {
  const u = new URL(url);
  const req = http.request({ host: u.hostname, port: u.port, path: u.pathname + u.search, method, headers, agent: false }, (r) => {
    const trozos = [];
    r.on('data', (t) => trozos.push(t));
    r.on('end', () => {
      const cuerpo = Buffer.concat(trozos);
      ok({
        status: r.statusCode,
        cabecera: (n) => { const v = r.headers[n.toLowerCase()]; return v === undefined ? null : [].concat(v).join(', '); },
        cuerpo,
        json: () => { try { return JSON.parse(cuerpo.toString('utf8')); } catch { return null; } },
      });
    });
  });
  req.on('error', mal);
  req.end();
});

test('SCRUM-1952 · RUTAS: el detalle trae las firmas, el listado no; el PDF sale firmado y se cierra a quien no toca',
  { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable) · receta en docs/RUNBOOKS.md' }, async () => {
    const { prisma } = await import(DIST + 'core/db/prisma.js');
    const { app } = await import(DIST + 'app.js');
    const server = app.listen(0);
    await new Promise((r) => server.once('listening', r));
    const base = `http://127.0.0.1:${server.address().port}`;
    const stamp = Date.now();
    try {
      await withMerchant(prisma, { name: 'QA 1952', email: `qa-1952-${stamp}@test.local` }, async (m) => {
        await withMerchant(prisma, { name: 'QA 1952 otro', email: `qa-1952b-${stamp}@test.local` }, async (otro) => {
          const tecA = await prisma.teamMember.create({ data: { merchantId: m.id, name: 'Técnico A', email: `tec-1952-a-${stamp}@test.local`, role: 'tecnico', status: 'active' } });
          const tecB = await prisma.teamMember.create({ data: { merchantId: m.id, name: 'Técnico B', email: `tec-1952-b-${stamp}@test.local`, role: 'tecnico', status: 'active' } });
          const cliente = await prisma.customer.create({ data: { merchantId: m.id, name: 'Cliente 1952' } });
          const jobA = await prisma.job.create({ data: { merchantId: m.id, customerId: cliente.id, status: 'en_curso', titulo: 'De A', operarioId: tecA.id } });
          let n = 0;
          const parte = (extra = {}) => prisma.parteTrabajo.create({
            data: { merchantId: m.id, jobId: jobA.id, customerId: cliente.id, numero: `T1952-${++n}`, fecha: new Date(Date.now() + n * 1000),
              lineas: [{ bloque: 'mano_obra', unds: 1, descripcion: 'Grifo' }], tecnicos: [], estado: 'borrador', ...extra },
          });
          const pBorrador = await parte();
          const pFirmado = await parte({
            estado: 'firmado', firmadoAt: A_LAS, firmadoPorNombre: 'Ana', firmadoPorCalidad: 'el_propio_cliente', signatureUrl: TRAZO,
            contenidoHash: 'b'.repeat(64), contenidoVersion: 2,
          });
          await prisma.attachment.create({ data: { merchantId: m.id, entityType: 'parte', entityId: pFirmado.id, kind: 'photo', url: '', mime: 'image/png', data: Buffer.from(PNG, 'base64'), texto: 'Antes' } });

          const mkCookie = async (merchantId, teamMemberId) => {
            const token = 'qa1952-' + crypto.randomBytes(12).toString('hex');
            await prisma.authSession.create({ data: { merchantId, teamMemberId, token, type: 'magic_link', expiresAt: new Date(Date.now() + 600000) } });
            const res = await pedir(`${base}/auth/verify?token=${token}`);
            const cookie = (res.cabecera('set-cookie') || '').split(';')[0];
            assert.ok(cookie.startsWith('pf_session='), 'no se obtuvo cookie de sesión');
            return cookie;
          };
          const cA = await mkCookie(m.id, tecA.id);
          const cB = await mkCookie(m.id, tecB.id);
          const cAdmin = await mkCookie(m.id, null);
          const cOtro = await mkCookie(otro.id, null);
          const get = (cookie, ruta) => pedir(`${base}${ruta}`, { headers: { cookie } });

          // ── El DETALLE trae las firmas; el LISTADO no trae trazos ─────────────────────────
          const det = await get(cA, `/admin/partes/${pFirmado.id}`);
          assert.equal(det.status, 200, `control: A abre su parte (${det.status})`);
          assert.equal(det.json().firmas.cliente.trazo, TRAZO, '🔴 el detalle no trae el trazo');
          assert.equal(det.json().firmas.cliente.calidad, 'El propio cliente');
          assert.equal(det.json().firmas.tecnico, null);
          const lista = await get(cA, '/admin/partes');
          assert.equal(lista.status, 200);
          assert.ok(!lista.cuerpo.toString('utf8').includes(PNG), '🔴 el listado lleva los trazos');

          // ── El PDF ─────────────────────────────────────────────────────────────────────
          const pdf = await get(cA, `/admin/partes/${pFirmado.id}/pdf`);
          assert.equal(pdf.status, 200, `🔴 el técnico no puede ver el PDF de su parte (${pdf.status})`);
          assert.match(pdf.cabecera('content-type') || '', /application\/pdf/);
          assert.equal(pdf.cuerpo.subarray(0, 5).toString(), '%PDF-');
          const t = textoDelPdf(pdf.cuerpo);
          assert.ok(t.includes('T1952-2'), `🔴 CIEGO: el PDF servido no lleva el número (${t.length} car.)`);
          assert.ok(t.includes('Cliente 1952') && t.includes('Ana') && t.includes('Antes'), '🔴 el PDF servido no lleva cliente, firmante o foto');
          assert.equal(imagenesDelPdf(pdf.cuerpo), 2, 'la firma y la foto');
          assert.doesNotMatch(t, /factur/i);

          // ── Cierres ────────────────────────────────────────────────────────────────────
          const fallos = [];
          const fuga = (f) => { try { f(); } catch (e) { fallos.push(e.message); } };
          const enBorrador = await get(cAdmin, `/admin/partes/${pBorrador.id}/pdf`);
          fuga(() => assert.equal(enBorrador.status, 409, '🔴 el PDF de un borrador se sirve'));
          const deOtroTec = await get(cB, `/admin/partes/${pFirmado.id}/pdf`);
          fuga(() => assert.equal(deOtroTec.status, 404, '🔴 B ve el PDF del parte de A'));
          const deOtroMerchant = await get(cOtro, `/admin/partes/${pFirmado.id}/pdf`);
          fuga(() => assert.equal(deOtroMerchant.status, 404, '🔴 otro merchant ve el PDF'));
          const admin = await get(cAdmin, `/admin/partes/${pFirmado.id}/pdf`);
          assert.equal(admin.status, 200, 'control: el propietario lo ve');
          assert.deepEqual(fallos, [], `🔴 ${fallos.length} fuga(s):\n  ${fallos.join('\n  ')}`);
          await prisma.attachment.deleteMany({ where: { merchantId: { in: [m.id, otro.id] } } });
        });
      });
    } finally {
      server.closeAllConnections?.();
      server.close();
      await prisma.$disconnect().catch(() => {});
    }
  });
