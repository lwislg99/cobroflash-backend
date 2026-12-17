// tests/scrum1956t-formatos-del-importador.test.mjs — SCRUM-1956t
//
// Qué hace el importador con un fichero que no es ni .xlsx ni CSV. Antes: .ods y .docx daban 500, y un .xls,
// un .doc, un PDF o una foto se leían como texto y salía una vista previa de basura.
//   · .ods y .docx se LEEN (regla 36: sí del fundador, tarjeta formatos-importador-17dic, 17-dic 17:58:36Z).
//   · .xls, .doc, PDF y foto contestan `formato_no_admitido`, y no se escribe nada.
//
// Por HTTP contra `dist/app.js` entero. Las muestras de `fixtures/scrum1956t/` las hizo LibreOffice 7.6 con
// clientes inventados (teléfonos del rango imposible, SCRUM-262); los casos de borde se montan aquí a mano.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PassThrough } from 'node:stream';
import { ZipArchive } from 'archiver';
import { montarAppReal, bancoDePrisma, sesionesDe } from './_banco-camino-real.mjs';
import { xlsxDe } from './_xlsx-de-prueba.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { // .xls, .doc, PDF y foto volverían a leerse como texto
    fichero: 'src/modules/system/domain/importadorClientes/odsYDocx.ts',
    de: 'if (esDeOtroPrograma(bytes)) throw new FormatoNoAdmitido();',
    a: 'void esDeOtroPrograma;',
    cae: '.xls, .doc, PDF y foto: formato_no_admitido en analizar y en ejecutar, sin escribir nada',
  },
  { // un ZIP cualquiera volvería a dar 500
    fichero: 'src/modules/system/domain/importadorClientes/odsYDocx.ts',
    de: 'if (!esOds) throw new FormatoNoAdmitido();',
    a: 'if (!esOds) return null;',
    cae: 'un ZIP que no es hoja ni Word, un .xlsb y un Word sin tabla: formato_no_admitido',
  },
  { // LibreOffice junta las filas iguales en una: se perderían clientes
    fichero: 'src/modules/system/domain/importadorClientes/odsYDocx.ts',
    de: 'for (let i = 0; i < veces && filas.length < MAX_FILAS_LEIDAS; i++) filas.push(fila);',
    a: 'filas.push(fila);',
    cae: '.ods: filas y celdas repetidas, números, fechas, comentarios y el relleno del final',
  },
  { // el comentario de una celda acabaría dentro del nombre
    fichero: 'src/modules/system/domain/importadorClientes/odsYDocx.ts',
    de: "const MUDAS = new Set(['office:annotation', 'mc:Fallback']);",
    a: 'const MUDAS = new Set<string>();',
    cae: '.ods: filas y celdas repetidas, números, fechas, comentarios y el relleno del final',
  },
  { // una celda combinada correría las demás una columna
    fichero: 'src/modules/system/domain/importadorClientes/odsYDocx.ts',
    de: "case 'w:gridSpan': if (nivel === 1) ancho = veces(attrs()['w:val']); break;",
    a: '',
    cae: '.docx: celdas combinadas, dos tablas seguidas, tabla dentro de una celda y texto partido',
  },
  { // clientes contestaría 500 en vez del código que la pantalla sabe decir
    fichero: 'src/modules/system/app/routes/customersAdmin.routes.ts',
    de: "if (err instanceof FormatoNoAdmitido) return res.status(400).json({ error: 'formato_no_admitido' });\n    console.error('[POST /admin/customers/import/analizar]'",
    a: "console.error('[POST /admin/customers/import/analizar]'",
    cae: '.xls, .doc, PDF y foto: formato_no_admitido en analizar y en ejecutar, sin escribir nada',
  },
  { // lo mismo, en la otra ruta
    fichero: 'src/modules/system/app/routes/customersAdmin.routes.ts',
    de: "if (err instanceof FormatoNoAdmitido) return res.status(400).json({ error: 'formato_no_admitido' });\n    console.error('[POST /admin/customers/import/ejecutar]'",
    a: "console.error('[POST /admin/customers/import/ejecutar]'",
    cae: '.xls, .doc, PDF y foto: formato_no_admitido en analizar y en ejecutar, sin escribir nada',
  },
];

const app = await montarAppReal();
after(() => app.cerrar());

const MERCHANT = 4242;
const TECNICO = { id: 9, merchantId: MERCHANT, name: 'Eva', role: 'technician', isActive: true, status: 'active' };
function base() {
  const ses = sesionesDe(MERCHANT, TECNICO);
  const escrituras = [];
  const apunta = async ({ data }) => { escrituras.push(data); return { id: escrituras.length, ...data }; };
  bancoDePrisma().programar({
    authSession: ses.tabla,
    merchant: { findUnique: async () => ses.merchant },
    teamMember: { findUnique: async () => TECNICO, findFirst: async () => TECNICO },
    customer: { create: apunta }, product: { create: apunta }, provider: { create: apunta },
  });
  return { escrituras, jefe: ses.PROPIETARIO };
}
const pedir = (token, que, paso, cuerpo) => app.pedir(`/admin/${que}/import/${paso}`, { token, metodo: 'POST', cuerpo });
const muestra = (n) => readFileSync(new URL(`./fixtures/scrum1956t/${n}`, import.meta.url));
const huellaDe = async (bytes) => (await import('node:crypto')).createHash('sha256').update(bytes).digest('hex');
const analizar = async (bytes, que = 'customers') => pedir(base().jefe, que, 'analizar', { fichero: bytes.toString('base64') });

async function zipDe(entradas) {
  const a = new ZipArchive({ zlib: { level: 9 } });
  const p = new PassThrough();
  const trozos = [];
  p.on('data', (c) => trozos.push(c));
  const fin = new Promise((ok, mal) => { p.on('end', ok); a.on('error', mal); });
  a.pipe(p);
  for (const [name, contenido] of entradas) a.append(contenido, { name, store: name === 'mimetype' });
  await a.finalize();
  await fin;
  return Buffer.concat(trozos);
}
const odsDe = (tablas) => zipDe([
  ['mimetype', 'application/vnd.oasis.opendocument.spreadsheet'],
  ['content.xml', `<?xml version="1.0" encoding="UTF-8"?><office:document-content xmlns:office="o" xmlns:table="t" xmlns:text="x"><office:body><office:spreadsheet>${tablas}</office:spreadsheet></office:body></office:document-content>`],
]);
const docxDe = (cuerpo) => zipDe([
  ['[Content_Types].xml', '<Types/>'],
  ['word/document.xml', `<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="w" xmlns:mc="m"><w:body>${cuerpo}</w:body></w:document>`],
]);
const c = (t) => `<table:table-cell office:value-type="string"><text:p>${t}</text:p></table:table-cell>`;
const tc = (t, pr = '') => `<w:tc>${pr && `<w:tcPr>${pr}</w:tcPr>`}<w:p><w:r><w:t>${t}</w:t></w:r></w:p></w:tc>`;
// El motor guarda el teléfono con su 34; aquí se compara el número tal como estaba en el fichero.
const importados = (plan) => plan.filas.filter((f) => f.estado === 'importar').map((f) => [f.fila, f.cliente.name, (f.cliente.mobile ?? f.cliente.phone).slice(2), f.cliente.billingAddress]);

const CLIENTES = [
  ['Ana Gómez', '000550101', 'C/ Mayor 1'],
  ['Eva & Hijos', '000550102', 'Plaza Real 3'],
  ['Luis Pardo', '000550103', 'Avda. Sur 2'],
];

test('los .ods y .docx que guarda LibreOffice entran enteros, igual que su .xlsx', async () => {
  for (const [fichero, origen] of [['clientes.ods', 'ods'], ['tabla.docx', 'docx']]) {
    const r = await analizar(muestra(fichero));
    assert.equal(r.status, 200, `${fichero}: ${r.texto}`);
    assert.equal(r.json.origen, origen);
    assert.equal(r.json.codificacion, null, 'no hay codificación que elegir');
    assert.deepEqual(r.json.recuento, { entrada: 4, importar: 3, rechazadas: 0, ignoradas: 1 });
    assert.deepEqual(importados(r.json).map(([, ...x]) => x), CLIENTES, fichero);
    assert.deepEqual(r.json.filas.filter((f) => f.cliente).map((f) => f.cliente.email), ['ana@ejemplo.es', 'eva@ejemplo.es', 'luis@ejemplo.es']);
  }
});

// FF D8 FF = JPEG · 89 PNG · RIFF…WEBP · ftyp = HEIC, la foto del iPhone · BM = mapa de bits.
const relleno = Buffer.from(Array.from({ length: 900 }, (_, i) => (i * 7919) % 256));
const conFirma = (s) => Buffer.concat([Buffer.from(s, 'latin1'), relleno]);
const AJENOS = {
  '.xls de LibreOffice': muestra('clientes.xls'),
  '.doc de LibreOffice': muestra('tabla.doc'),
  '.doc que por dentro es RTF': Buffer.from('{\\rtf1\\ansi Nombre;Tel\\par Ana;000550101\\par }', 'latin1'),
  'PDF de LibreOffice': muestra('tabla.pdf'),
  'foto JPEG': conFirma('\xff\xd8\xff\xe0\x00\x10JFIF\x00'),
  'foto PNG': conFirma('\x89PNG\r\n\x1a\n'),
  'foto GIF': conFirma('GIF89a'),
  'foto WEBP': conFirma('RIFF\x10\x04\x00\x00WEBPVP8 '),
  'foto HEIC (iPhone)': conFirma('\x00\x00\x00\x18ftypheic'),
  'foto TIFF': conFirma('II*\x00'),
  'foto BMP': conFirma('BM\x00\x04\x00\x00\x00\x00\x00\x00'),
};

test('.xls, .doc, PDF y foto: formato_no_admitido en analizar y en ejecutar, sin escribir nada', async () => {
  for (const [nombre, bytes] of Object.entries(AJENOS)) {
    const b = base();
    const fichero = bytes.toString('base64');
    const a = await pedir(b.jefe, 'customers', 'analizar', { fichero });
    assert.deepEqual([a.status, a.json], [400, { error: 'formato_no_admitido' }], `analizar · ${nombre}`);
    const e = await pedir(b.jefe, 'customers', 'ejecutar', { fichero, huella: await huellaDe(bytes), mapeo: { filaCabecera: null, columnas: ['nombre'] } });
    assert.deepEqual([e.status, e.json], [400, { error: 'formato_no_admitido' }], `ejecutar · ${nombre}`);
    assert.equal(b.escrituras.length, 0, nombre);
  }
});

test('un ZIP que no es hoja ni Word, un .xlsb y un Word sin tabla: formato_no_admitido', async () => {
  const casos = {
    'ZIP de fotos': await zipDe([['foto1.jpg', 'x'], ['foto2.jpg', 'y']]),
    'texto de LibreOffice (.odt)': await zipDe([['mimetype', 'application/vnd.oasis.opendocument.text'], ['content.xml', '<a/>']]),
    'presentación (.pptx)': await zipDe([['[Content_Types].xml', '<Types/>'], ['ppt/presentation.xml', '<a/>']]),
    'Excel binario (.xlsb)': await zipDe([['[Content_Types].xml', '<Types/>'], ['xl/workbook.bin', 'x']]),
    'Word sin ninguna tabla': await docxDe('<w:p><w:r><w:t>Ana Gómez, 000550101</w:t></w:r></w:p>'),
  };
  for (const [nombre, bytes] of Object.entries(casos)) {
    const r = await analizar(bytes);
    assert.deepEqual([r.status, r.json], [400, { error: 'formato_no_admitido' }], nombre);
  }
});

test('CONTROL: lo que ya se leía se sigue leyendo (.xlsx, CSV, y un CSV que empieza como una firma)', async () => {
  const filas = [['Nombre', 'Teléfono', 'Dirección'], ...CLIENTES];
  const x = await analizar(await xlsxDe(filas.map((f, i) => [i + 1, f])));
  assert.deepEqual([x.status, x.json.origen, importados(x.json).map(([, ...y]) => y)], [200, 'xlsx', CLIENTES]);
  for (const titulo of ['Nombre', 'BM', 'RIFF', 'II', 'GIF8']) {
    const r = await analizar(Buffer.from([[titulo, 'Teléfono', 'Dirección'], ...CLIENTES].map((f) => f.join(';')).join('\r\n'), 'utf8'));
    assert.deepEqual([r.status, r.json.origen, r.json.recuento.entrada], [200, 'csv', 4], titulo);
  }
});

test('.ods: filas y celdas repetidas, números, fechas, comentarios y el relleno del final', async () => {
  const fila = (celdas, rep = '') => `<table:table-row${rep}>${celdas}<table:table-cell table:number-columns-repeated="16380"/></table:table-row>`;
  const r = await analizar(await odsDe(
    `<table:table>${fila(c('Nombre') + c('Teléfono') + c('Dirección') + c('Notas'))}`
    + fila('<table:table-cell table:number-columns-repeated="4"/>', ' table:number-rows-repeated="2"')
    // A la vista «3,40E+10»; guardado, el teléfono entero: manda lo guardado, como en el .xlsx.
    + fila(`<table:table-cell office:value-type="string"><office:annotation><text:p>ojo, mal pagador</text:p></office:annotation><text:p>Ana<text:s/>Gómez</text:p></table:table-cell>`
      + '<table:table-cell office:value-type="float" office:value="34000550101"><text:p>3,40E+10</text:p></table:table-cell>'
      + `${c('C/ Mayor 1')}<table:table-cell office:value-type="date" office:date-value="2026-03-09T00:00:00"><text:p>9 de marzo</text:p></table:table-cell>`)
    + fila(`${c('Comunidad')}<table:table-cell/>${c('Plaza &amp; Real 3')}`, ' table:number-rows-repeated="3"')
    + '<table:table-row table:number-rows-repeated="1048569"><table:table-cell table:number-columns-repeated="16384"/></table:table-row></table:table>'
    + `<table:table>${fila(c('Otra hoja'))}</table:table>`,
  ));
  assert.equal(r.status, 200, r.texto);
  assert.equal(r.json.ncol, 4, 'el relleno de la derecha no son columnas');
  assert.equal(r.json.filas.length, 7, 'el millón de filas vacías del final no son filas, y la segunda hoja no se lee');
  const ana = r.json.filas.find((f) => f.fila === 4);
  assert.equal(ana.cliente.name, 'Ana Gómez', 'el comentario de la celda no es parte del nombre');
  assert.deepEqual(r.json.columnas.map((x) => x.muestras[0]), ['Ana Gómez', '34000550101', 'C/ Mayor 1', '2026-03-09']);
  assert.deepEqual(r.json.filas.slice(4).map((f) => f.fila), [5, 6, 7], 'las tres filas iguales están, con su número');
  assert.equal(r.json.columnas[2].muestras.filter((m) => m === 'Plaza & Real 3').length, 3);
});

test('.docx: celdas combinadas, dos tablas seguidas, tabla dentro de una celda y texto partido', async () => {
  const tr = (...celdas) => `<w:tr>${celdas.join('')}</w:tr>`;
  const r = await analizar(await docxDe(
    `<w:tbl>${tr(tc('Nombre'), tc('Teléfono'), tc('Dirección'), tc('Notas'))}`
    // Word parte el texto en trozos; las paradas de tabulación del párrafo (w:tabs) no son texto.
    + tr('<w:tc><w:p><w:pPr><w:tabs><w:tab w:val="left"/></w:tabs></w:pPr><w:r><w:t>Ana </w:t></w:r><w:r><w:t>Gómez</w:t></w:r></w:p></w:tc>', tc('000550101'), tc('C/ Mayor 1'), tc('avisar'))
    + tr(tc('Eva &amp; Hijos', '<w:gridSpan w:val="2"/>'), tc('Plaza Real 3'), tc('llaves'))
    + '</w:tbl><w:p/>'
    + `<w:tbl>${tr(tc('Luis Pardo'), tc('000550103'), '<w:tc><w:tbl><w:tr><w:tc><w:p><w:r><w:t>Avda. Sur 2</w:t></w:r></w:p></w:tc></w:tr></w:tbl><w:p/></w:tc>', tc('portal B'))}</w:tbl>`,
  ));
  assert.equal(r.status, 200, r.texto);
  assert.deepEqual(r.json.columnas.map((x) => x.muestras), [
    ['Ana Gómez', 'Eva & Hijos', 'Luis Pardo'],
    ['000550101', '000550103'],
    ['C/ Mayor 1', 'Plaza Real 3', 'Avda. Sur 2'],
    ['avisar', 'llaves', 'portal B'],
  ]);
});

test('un .ods enorme se corta por filas y un fichero que se hincha al abrirlo no se abre', async () => {
  const muchas = await analizar(await odsDe(`<table:table><table:table-row>${c('Nombre')}</table:table-row><table:table-row table:number-rows-repeated="900000">${c('Ana')}</table:table-row></table:table>`));
  assert.deepEqual([muchas.status, muchas.json], [400, { error: 'demasiadas_filas', max: 5000 }]);
  const bomba = await analizar(await odsDe(`<table:table>${' '.repeat(70 * 1024 * 1024)}</table:table>`));
  assert.deepEqual([bomba.status, bomba.json], [400, { error: 'fichero_ilegible' }], 'no se lee: igual que un .xlsx roto (SCRUM-2085)');
});

test('productos y proveedores usan el mismo lector', async () => {
  for (const que of ['products', 'providers']) {
    for (const nombre of ['.xls de LibreOffice', '.doc de LibreOffice', 'PDF de LibreOffice', 'foto JPEG']) {
      const r = await analizar(AJENOS[nombre], que);
      assert.deepEqual([r.status, r.json.error], [400, 'formato_no_admitido'], `${que} · ${nombre}`);
    }
  }
  const r = await analizar(await odsDe(`<table:table><table:table-row>${c('Descripción')}${c('Precio')}</table:table-row><table:table-row>${c('Grifo monomando')}<table:table-cell office:value-type="currency" office:value="1234.5"><text:p>1.234,50 €</text:p></table:table-cell></table:table-row></table:table>`), 'products');
  assert.deepEqual([r.status, r.json.recuento.importar], [200, 1], r.texto);
});
