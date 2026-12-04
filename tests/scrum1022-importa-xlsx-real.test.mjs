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
// SCRUM-1955 · las dos rutas viejas (`/import/preparar`, `/import`) y `xlsxATextoCsv` se retiraron
// con el modal viejo. Queda `pareceXlsx`, que el motor nuevo (`importadorClientes/motor.ts:
// leerFichero`) sigue usando para decidir por la firma; el .xlsx real por las rutas nuevas lo
// mide `tests/scrum1905-importador-motor.test.mjs` («/import/analizar devuelve el plan (CSV y xlsx)»).

import test from 'node:test';
import assert from 'node:assert/strict';
import { ZipArchive } from 'archiver';
import { PassThrough } from 'node:stream';
import { pareceXlsx } from '../dist/modules/system/domain/importarClientes.service.js';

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

// ── control: la firma ────────────────────────────────────────────────────────

test('SCRUM-1022 · CONTROL: pareceXlsx distingue el ZIP de un CSV normal', async () => {
  const xlsx = await construirXlsxReal([['a']]);
  assert.equal(pareceXlsx(xlsx), true);
  assert.equal(pareceXlsx(Buffer.from('nombre;telefono\nJosé;612345678\n', 'utf8')), false);
  assert.equal(pareceXlsx(Buffer.from([])), false, 'un buffer vacío no debe reventar la comprobación');
});
