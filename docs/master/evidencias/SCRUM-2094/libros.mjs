// SCRUM-2094 (S5) · Hace los LIBROS (.xlsx y .ods) del examen ampliado a partir de las HOJAS escritas en cada caso.
//
// Cada caso con LIBRO lleva su contenido a la vista en HOJAS. Aquí solo se empaqueta:
//   · .xlsx: a mano, con `archiver` (ya es dependencia del repo), para poder escribir los números COMO LOS GUARDA EXCEL
//     por dentro («8.4700000000000006») y las celdas combinadas sin que otro programa los retoque;
//   · .ods: el mismo .xlsx, pasado por LibreOffice, que es quien hace los .ods de verdad.
// Los libros quedan CONGELADOS por sha256 en ampliado/ancla.json. Volver a correr esto cambia los bytes (la hora va
// dentro del zip) y el ancla se pone roja: solo se corre al crear un caso nuevo.
//
// Celda: null = no existe · texto · { n: '8.47' } = número, tal cual · { fecha: '2026-02-03' } = fecha de Excel.
// Uso:  node docs/master/evidencias/SCRUM-2094/libros.mjs <directorio de casos> [caso.mjs …]
//       LibreOffice se busca en SOFFICE o en su sitio de Windows. Nunca pisa un libro que ya exista.
import { ZipArchive } from 'archiver';
import { PassThrough } from 'node:stream';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const SS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const OD = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const PK = 'http://schemas.openxmlformats.org/package/2006';
const xml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const col = (i) => String.fromCharCode(65 + i);
const serie = (iso) => Math.round((Date.parse(`${iso}T00:00:00Z`) - Date.UTC(1899, 11, 30)) / 86400000);
const celda = (v, ref) => {
  if (v == null) return '';
  if (v.fecha) return `<c r="${ref}" s="1"><v>${serie(v.fecha)}</v></c>`;
  if (v.n) return `<c r="${ref}"><v>${v.n}</v></c>`;
  return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${xml(v)}</t></is></c>`;
};
const hoja = ({ filas, combinadas = [] }) => `<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="${SS}"><sheetData>${
  filas.map((f, r) => `<row r="${r + 1}">${f.map((v, i) => celda(v, `${col(i)}${r + 1}`)).join('')}</row>`).join('')
}</sheetData>${combinadas.length ? `<mergeCells count="${combinadas.length}">${combinadas.map((m) => `<mergeCell ref="${m}"/>`).join('')}</mergeCells>` : ''}</worksheet>`;

async function xlsx(hojas) {
  const a = new ZipArchive({ zlib: { level: 9 } }), p = new PassThrough(), trozos = [];
  p.on('data', (c) => trozos.push(c));
  const fin = new Promise((ok, mal) => { p.on('end', ok); a.on('error', mal); });
  a.pipe(p);
  const tipo = 'application/vnd.openxmlformats-officedocument.spreadsheetml';
  a.append(`<?xml version="1.0"?><Types xmlns="${PK}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${tipo}.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${tipo}.styles+xml"/>${hojas.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${tipo}.worksheet+xml"/>`).join('')}</Types>`, { name: '[Content_Types].xml' });
  a.append(`<?xml version="1.0"?><Relationships xmlns="${PK}/relationships"><Relationship Id="rId1" Type="${OD}/officeDocument" Target="xl/workbook.xml"/></Relationships>`, { name: '_rels/.rels' });
  a.append(`<?xml version="1.0"?><workbook xmlns="${SS}" xmlns:r="${OD}"><sheets>${hojas.map((h, i) => `<sheet name="${xml(h.nombre)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`, { name: 'xl/workbook.xml' });
  a.append(`<?xml version="1.0"?><Relationships xmlns="${PK}/relationships">${hojas.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${OD}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${hojas.length + 1}" Type="${OD}/styles" Target="styles.xml"/></Relationships>`, { name: 'xl/_rels/workbook.xml.rels' });
  a.append(`<?xml version="1.0"?><styleSheet xmlns="${SS}"><fonts count="1"><font/></fonts><fills count="1"><fill/></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0"/><xf numFmtId="14" applyNumberFormat="1"/></cellXfs></styleSheet>`, { name: 'xl/styles.xml' });
  hojas.forEach((h, i) => a.append(hoja(h), { name: `xl/worksheets/sheet${i + 1}.xml` }));
  await a.finalize(); await fin;
  return Buffer.concat(trozos);
}

function ods(bytes) {
  const soffice = process.env.SOFFICE ?? 'C:/Program Files/LibreOffice/program/soffice.com';
  if (!existsSync(soffice)) throw new Error(`no encuentro LibreOffice (${soffice}): sin él no hay .ods`);
  const tmp = mkdtempSync(join(tmpdir(), 'scrum2094-'));
  try {
    writeFileSync(join(tmp, 'libro.xlsx'), bytes);
    execFileSync(soffice, [`-env:UserInstallation=${pathToFileURL(join(tmp, 'perfil')).href}`, '--headless', '--convert-to', 'ods', '--outdir', tmp, join(tmp, 'libro.xlsx')], { stdio: 'ignore' });
    return readFileSync(join(tmp, 'libro.ods'));
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}

const [dirArg, ...pedidos] = process.argv.slice(2);
if (!dirArg) { console.error('uso: libros.mjs <directorio de casos> [caso.mjs …]'); process.exit(2); }
const dir = resolve(dirArg);
for (const f of pedidos.length ? pedidos : readdirSync(dir).filter((x) => x.endsWith('.mjs'))) {
  const caso = await import(pathToFileURL(join(dir, f)).href);
  if (!caso.LIBRO) continue;
  const destino = join(dir, caso.LIBRO);
  if (existsSync(destino)) { console.log(`${caso.LIBRO}: ya existe, no se toca`); continue; }
  const libro = await xlsx(caso.HOJAS);
  writeFileSync(destino, caso.LIBRO.endsWith('.ods') ? ods(libro) : libro);
  console.log(`${caso.LIBRO}: hecho`);
}
