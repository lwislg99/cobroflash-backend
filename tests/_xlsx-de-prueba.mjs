// tests/_xlsx-de-prueba.mjs — un .xlsx de verdad, hecho a mano, para los bancos del importador.
// Es el de `scrum1905-importador-motor.test.mjs` (SCRUM-1905), sacado aquí para SCRUM-2050.
import { ZipArchive } from 'archiver';
import { PassThrough } from 'node:stream';

const NS_SS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const NS_ROFF = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const NS_REL = 'http://schemas.openxmlformats.org/package/2006/relationships';
const letra = (i) => String.fromCharCode(65 + i);
const xml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/** `filas`: [nº de fila de Excel, celdas], con `null` = celda inexistente y número = celda numérica. */
function hojaXml(filas) {
  return `<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="${NS_SS}"><sheetData>` + filas.map(([r, cs]) =>
    `<row r="${r}">` + cs.map((v, i) => (v == null ? '' : typeof v === 'number'
      ? `<c r="${letra(i)}${r}"><v>${v}</v></c>`
      : `<c r="${letra(i)}${r}" t="inlineStr"><is><t>${xml(v)}</t></is></c>`)).join('') + '</row>').join('')
    + '</sheetData></worksheet>';
}
/**
 * Cada argumento es una hoja, en su orden (SCRUM-2096: antes, solo una). Una hoja es su lista de filas o, para darle
 * NOMBRE (SCRUM-2099), `{ nombre, filas }`; sin nombre se llama «Hoja{n}», como hasta ahora.
 */
export async function xlsxDe(...entradas) {
  const nombres = entradas.map((h, i) => (Array.isArray(h) ? `Hoja${i + 1}` : h.nombre));
  const hojas = entradas.map((h) => (Array.isArray(h) ? h : h.filas));
  const porHoja = (f) => hojas.map((_, i) => f(i + 1)).join('');
  const a = new ZipArchive({ zlib: { level: 9 } });
  const p = new PassThrough();
  const trozos = [];
  p.on('data', (c) => trozos.push(c));
  const fin = new Promise((ok, mal) => { p.on('end', ok); a.on('error', mal); });
  a.pipe(p);
  a.append(`<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${porHoja((n) => `<Override PartName="/xl/worksheets/sheet${n}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`)}</Types>`, { name: '[Content_Types].xml' });
  a.append(`<?xml version="1.0"?><Relationships xmlns="${NS_REL}"><Relationship Id="rId1" Type="${NS_ROFF}/officeDocument" Target="xl/workbook.xml"/></Relationships>`, { name: '_rels/.rels' });
  a.append(`<?xml version="1.0"?><workbook xmlns="${NS_SS}" xmlns:r="${NS_ROFF}"><sheets>${porHoja((n) => `<sheet name="${xml(nombres[n - 1]).replace(/"/g, '&quot;')}" sheetId="${n}" r:id="rId${n}"/>`)}</sheets></workbook>`, { name: 'xl/workbook.xml' });
  a.append(`<?xml version="1.0"?><Relationships xmlns="${NS_REL}">${porHoja((n) => `<Relationship Id="rId${n}" Type="${NS_ROFF}/worksheet" Target="worksheets/sheet${n}.xml"/>`)}</Relationships>`, { name: 'xl/_rels/workbook.xml.rels' });
  hojas.forEach((filas, i) => a.append(hojaXml(filas), { name: `xl/worksheets/sheet${i + 1}.xml` }));
  await a.finalize();
  await fin;
  return Buffer.concat(trozos);
}
