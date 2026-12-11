// SCRUM-1022 · CLIENTES Y COBRO · el importador de clientes lee un .xlsx REAL.
//
// Medido en SCRUM-1022 (21-sep-2026): un .xlsx subido hoy no rompía nada, pero `decodificarCsv`
// (UTF-8 estricto → cae a windows-1252, que acepta cualquier byte) convertía el binario del ZIP en
// «texto» ilegible, y el usuario acababa viendo «Dinos cuál es la columna del nombre» — un mensaje
// verdadero pero engañoso: el problema no era la columna, era que el fichero nunca fue un CSV.
//
// El fundador autorizó `read-excel-file` (regla 36, comentario 16597 de SCRUM-1022). Esta tanda la
// instala y engancha en el PUNTO DE ENTRADA de las dos rutas (`customersAdmin.routes.ts:167/193`),
// mirando la FIRMA del fichero (`PK\x03\x04` = ZIP), no la extensión. `trocearCsv`, `proponerMapeo`
// e `importarClientes` NO cambian ni una línea: reciben el mismo shape de texto de siempre.
//
// El .xlsx es REAL (ZIP/OOXML válido, abrible por Excel), construido en memoria con `archiver`
// (dependencia YA presente, `^8.0.0` — la misma que usa el export de portabilidad, ninguna nueva
// para el test), con `inlineStr` (sin `sharedStrings.xml`).
//
// SCRUM-1955 parte 1 · las dos rutas viejas (`/import/preparar`, `/import`) se retiraron con el
// modal viejo; la importación la sirven `/import/analizar` y `/import/ejecutar` (SCRUM-1905b). Los
// casos de este fichero NO se retiran (guard 810b: ningún test baja en la parte 1): los de la ruta
// pasan a las rutas NUEVAS del mismo router con la misma intención —el .xlsx real se lee como
// tabla, no como basura binaria, y el cliente se crea igual que con un CSV—. `xlsxATextoCsv` lo
// borró la parte 2 (11-dic-2026), y su control pasó a `leerFichero` del motor.
// Handlers REALES del router con `reqDeSesion` (SCRUM-1344), como `scrum1905-importador-motor`.

import test from 'node:test';
import assert from 'node:assert/strict';
import { ZipArchive } from 'archiver';
import { PassThrough } from 'node:stream';
import { prisma } from '../dist/core/db/prisma.js';
import routerModulo from '../dist/modules/system/app/routes/customersAdmin.routes.js';
import { pareceXlsx } from '../dist/modules/system/domain/importarClientes.service.js';
import { leerFichero } from '../dist/modules/system/domain/importadorClientes/motor.js';
import { reqDeSesion } from './_arnes-de-router.mjs';

const router = routerModulo.default ?? routerModulo;
const MERCHANT = 1;

// ── construir un .xlsx real ──────────────────────────────────────────────────

const NS_CT = 'http://schemas.openxmlformats.org/package/2006/content-types';
const NS_REL = 'http://schemas.openxmlformats.org/package/2006/relationships';
const NS_SS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const NS_ROFF = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';

function xmlEscape(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function colLetter(i) {
  let n = i + 1;
  let s = '';
  while (n > 0) { const r = (n - 1) % 26; s = String.fromCharCode(65 + r) + s; n = Math.floor((n - 1) / 26); }
  return s;
}

function sheetXml(filas) {
  const rows = filas.map((fila, fi) => {
    const celdas = fila.map((v, ci) => `<c r="${colLetter(ci)}${fi + 1}" t="inlineStr"><is><t>${xmlEscape(v)}</t></is></c>`).join('');
    return `<row r="${fi + 1}">${celdas}</row>`;
  }).join('');
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>`
    + `<worksheet xmlns="${NS_SS}"><sheetData>${rows}</sheetData></worksheet>`;
}

const CONTENT_TYPES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>`
  + `<Types xmlns="${NS_CT}"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>`
  + `<Default Extension="xml" ContentType="application/xml"/>`
  + `<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>`
  + `<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`;
const ROOT_RELS = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>`
  + `<Relationships xmlns="${NS_REL}"><Relationship Id="rId1" Type="${NS_ROFF}/officeDocument" Target="xl/workbook.xml"/></Relationships>`;
const WORKBOOK = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>`
  + `<workbook xmlns="${NS_SS}" xmlns:r="${NS_ROFF}"><sheets><sheet name="Hoja1" sheetId="1" r:id="rId1"/></sheets></workbook>`;
const WORKBOOK_RELS = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>`
  + `<Relationships xmlns="${NS_REL}"><Relationship Id="rId1" Type="${NS_ROFF}/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`;

/** Construye un .xlsx real (ZIP/OOXML válido) con UNA hoja, con `archiver` (SCRUM-25/B, sin dependencia nueva). */
async function construirXlsxReal(filas) {
  const archive = new ZipArchive({ zlib: { level: 9 } });
  const pass = new PassThrough();
  const chunks = [];
  pass.on('data', (c) => chunks.push(c));
  const fin = new Promise((resolve, reject) => { pass.on('end', resolve); archive.on('error', reject); });
  archive.pipe(pass);
  archive.append(CONTENT_TYPES, { name: '[Content_Types].xml' });
  archive.append(ROOT_RELS, { name: '_rels/.rels' });
  archive.append(WORKBOOK, { name: 'xl/workbook.xml' });
  archive.append(WORKBOOK_RELS, { name: 'xl/_rels/workbook.xml.rels' });
  archive.append(sheetXml(filas), { name: 'xl/worksheets/sheet1.xml' });
  await archive.finalize();
  await fin;
  return Buffer.concat(chunks);
}

// ── invocar los handlers reales del router (patrón de scrum1905-importador-motor) ─

function handlerDe(path, metodo) {
  const capa = router.stack.find((l) => l.route?.path === path && l.route.methods[metodo]);
  assert.ok(capa, `no encuentro ${metodo.toUpperCase()} ${path}`);
  return capa.route.stack[capa.route.stack.length - 1].handle;
}

async function llamar(path, body, merchantId = MERCHANT) {
  let status = 200;
  let cuerpo = null;
  const res = { status(c) { status = c; return res; }, json(b) { cuerpo = b; return res; } };
  await handlerDe(path, 'post')(reqDeSesion({ rol: 'admin', merchantId, body }), res);
  return { status, cuerpo };
}

// `/import/ejecutar` da de alta con `ejecutarImportacion(merchantId, plan, prisma)`: una transacción
// por alta, con cerrojo y el número por empresa (SCRUM-1906). Se dobla SOLO `prisma.$transaction`.
function conClientesDoblados(clientes, fn) {
  const transaccionOriginal = prisma.$transaction;
  let siguiente = 1;
  const tx = {
    $executeRaw: async () => 1,
    merchant: { update: async () => ({ nextCustomerNumber: ++siguiente }) },
    customer: {
      findFirst: async ({ where }) => clientes.find((c) => c.merchantId === where.merchantId
        && (where.OR ?? []).some((cond) => Object.entries(cond).every(([k, v]) => (v && typeof v === 'object' && 'equals' in v
          ? String(c[k] ?? '').toLowerCase() === String(v.equals).toLowerCase() : c[k] === v)))) ?? null,
      create: async ({ data }) => { const c = { id: clientes.length + 1, ...data }; clientes.push(c); return { id: c.id }; },
    },
  };
  prisma.$transaction = async (f) => f(tx);
  return fn().finally(() => { prisma.$transaction = transaccionOriginal; });
}

// analizar → ejecutar con el plan que la persona vería, sin tocarlo (huella y mapeo propuestos).
async function importarPorLasRutasNuevas(bytes, clientes) {
  const fichero = bytes.toString('base64');
  const plan = await llamar('/import/analizar', { fichero });
  assert.equal(plan.status, 200, JSON.stringify(plan.cuerpo));
  const r = await conClientesDoblados(clientes, () => llamar('/import/ejecutar', {
    fichero, huella: plan.cuerpo.huella, mapeo: plan.cuerpo.mapeo,
  }));
  return { plan: plan.cuerpo, ...r };
}

// ── control: la firma ────────────────────────────────────────────────────────

test('SCRUM-1022 · CONTROL: pareceXlsx distingue el ZIP de un CSV normal', async () => {
  const xlsx = await construirXlsxReal([['a']]);
  assert.equal(pareceXlsx(xlsx), true);
  assert.equal(pareceXlsx(Buffer.from('nombre;telefono\nJosé;612345678\n', 'utf8')), false);
  assert.equal(pareceXlsx(Buffer.from([])), false, 'un buffer vacío no debe reventar la comprobación');
});

test('SCRUM-1022 · CONTROL: leerFichero da la misma tabla de un .xlsx que de su CSV', async () => {
  const xlsx = await construirXlsxReal([['nombre', 'telefono', 'email'], ['José García', '612345678', 'jose@example.com']]);
  const deXlsx = await leerFichero(xlsx);
  const deCsv = await leerFichero(Buffer.from('nombre;telefono;email\r\nJosé García;612345678;jose@example.com', 'utf8'));
  assert.equal(deXlsx.origen, 'xlsx', 'decide por la FIRMA del fichero');
  assert.equal(deCsv.origen, 'csv');
  assert.deepEqual(deXlsx.filas, deCsv.filas);
  assert.deepEqual(deXlsx.filas, [['nombre', 'telefono', 'email'], ['José García', '612345678', 'jose@example.com']]);
});

// ── rojo → verde: la ruta real (desde SCRUM-1955, las rutas NUEVAS del mismo router) ──

test('SCRUM-1022 · /import/analizar con un .xlsx real: NO cae en el mensaje engañoso de "falta nombre"', async () => {
  const xlsx = await construirXlsxReal([
    ['nombre', 'telefono', 'email'],
    ['José García', '612345678', 'jose@example.com'],
  ]);
  const { status, cuerpo } = await llamar('/import/analizar', { fichero: xlsx.toString('base64') });
  assert.equal(status, 200, JSON.stringify(cuerpo));
  assert.equal(cuerpo.origen, 'xlsx', 'decide por la FIRMA del fichero');
  assert.deepEqual(cuerpo.columnas.map((c) => c.cabecera), ['nombre', 'telefono', 'email'],
    'la cabecera que vería el usuario ya no es basura binaria');
  assert.deepEqual(cuerpo.columnas.map((c) => c.rol), ['nombre', 'telefono', 'correo']);
  assert.equal(cuerpo.recuento.importar, 1, JSON.stringify(cuerpo.recuento));
  assert.equal(cuerpo.recuento.rechazadas, 0, JSON.stringify(cuerpo.filas));
});

test('SCRUM-1022 · /import/ejecutar con un .xlsx real: crea el cliente (mismo camino que un CSV)', async () => {
  const xlsx = await construirXlsxReal([
    ['nombre', 'telefono', 'email'],
    ['José García', '612345678', 'jose@example.com'],
  ]);
  const clientes = [];
  const { status, cuerpo } = await importarPorLasRutasNuevas(xlsx, clientes);
  assert.equal(status, 200, JSON.stringify(cuerpo));
  assert.equal(cuerpo.recuento.creadas, 1, JSON.stringify(cuerpo));
  assert.equal(cuerpo.recuento.rechazadas, 0);
  assert.equal(clientes[0].name, 'José García');
  assert.equal(clientes[0].email, 'jose@example.com');
});

test('SCRUM-1022 · CONTROL POSITIVO: un CSV normal (no .xlsx) sigue exactamente igual que antes', async () => {
  const csv = Buffer.from('nombre;telefono;email\r\nAna López;699112233;ana@example.com\r\n', 'utf8');
  const clientes = [];
  const { plan, status, cuerpo } = await importarPorLasRutasNuevas(csv, clientes);
  assert.equal(plan.origen, 'csv');
  assert.equal(plan.codificacion, 'utf-8');
  assert.deepEqual(plan.columnas.map((c) => c.cabecera), ['nombre', 'telefono', 'email']);
  assert.equal(status, 200, JSON.stringify(cuerpo));
  assert.equal(cuerpo.recuento.creadas, 1, JSON.stringify(cuerpo));
  assert.equal(clientes[0].name, 'Ana López');
  // SCRUM-1906 por la RUTA: el alta lleva su número por empresa y su merchant, el de la sesión.
  assert.deepEqual([clientes[0].merchantId, clientes[0].numero], [MERCHANT, 1]);
});
