// tests/scrum2085-clientes-fichero-roto-y-xls-html.test.mjs — SCRUM-2085
//
// Dos ficheros que el importador de CLIENTES trataba mal:
//   · un fichero ROTO (un .xlsx cortado al bajarlo) daba 500. Tiene que contestar `fichero_ilegible`, como
//     productos y proveedores, con el texto ya firmado (SCRUM-2050 c.23629).
//   · un «.xls» que por dentro es HTML —así lo exportan algunos programas— se leía como texto y salían filas
//     de basura. Tiene que contestar `formato_no_admitido`.
// En los dos, en analizar y en ejecutar, sin escribir nada. Por HTTP contra `dist/app.js` entero; los ficheros
// se montan aquí, con teléfonos del rango imposible (SCRUM-262).
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { montarAppReal, bancoDePrisma, sesionesDe } from './_banco-camino-real.mjs';
import { xlsxDe } from './_xlsx-de-prueba.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { // el fichero roto volvería a dar 500 en la vista previa
    fichero: 'src/modules/system/app/routes/customersAdmin.routes.ts',
    de: "if (err instanceof FicheroIlegible) return res.status(400).json({ error: 'fichero_ilegible' });\n    if (err instanceof FormatoNoAdmitido) return res.status(400).json({ error: 'formato_no_admitido' });\n    console.error('[POST /admin/customers/import/analizar]'",
    a: "if (err instanceof FormatoNoAdmitido) return res.status(400).json({ error: 'formato_no_admitido' });\n    console.error('[POST /admin/customers/import/analizar]'",
    cae: 'un fichero ROTO: fichero_ilegible en los tres importadores, en analizar y en ejecutar, sin escribir nada',
  },
  { // lo mismo, al ejecutar
    fichero: 'src/modules/system/app/routes/customersAdmin.routes.ts',
    de: "if (err instanceof FicheroIlegible) return res.status(400).json({ error: 'fichero_ilegible' });\n    if (err instanceof FormatoNoAdmitido) return res.status(400).json({ error: 'formato_no_admitido' });\n    console.error('[POST /admin/customers/import/ejecutar]'",
    a: "if (err instanceof FormatoNoAdmitido) return res.status(400).json({ error: 'formato_no_admitido' });\n    console.error('[POST /admin/customers/import/ejecutar]'",
    cae: 'un fichero ROTO: fichero_ilegible en los tres importadores, en analizar y en ejecutar, sin escribir nada',
  },
  { // lo que no admitimos se contestaría como si estuviera roto
    fichero: 'src/modules/system/domain/importadorClientes/motor.ts',
    de: 'if (err instanceof FormatoNoAdmitido) throw err;',
    a: '',
    cae: 'un «.xls» que por dentro es HTML o XML: formato_no_admitido en los tres, sin escribir nada',
  },
  { // el HTML volvería a leerse como texto
    fichero: 'src/modules/system/domain/importadorClientes/odsYDocx.ts',
    de: '|| ES_MARCADO.test(',
    a: '|| /^$(?=x)/.test(',
    cae: 'un «.xls» que por dentro es HTML o XML: formato_no_admitido en los tres, sin escribir nada',
  },
  { // un CSV de verdad que empieza por «<» se rechazaría
    fichero: 'src/modules/system/domain/importadorClientes/odsYDocx.ts',
    de: '(?:html|head|body|meta|style|table|div|center|font)[\\s>]',
    a: '',
    cae: 'CONTROL: un CSV que empieza por «<» o que lleva HTML dentro se sigue leyendo',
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
const IMPORTADORES = ['customers', 'products', 'providers'];

/** Los tres importadores, en los dos pasos, contestan 400 con ese código y no escriben. */
async function rechazan(nombre, bytes, error) {
  for (const que of IMPORTADORES) {
    const b = base();
    const fichero = bytes.toString('base64');
    const a = await pedir(b.jefe, que, 'analizar', { fichero });
    assert.deepEqual([a.status, a.json], [400, { error }], `${que} · analizar · ${nombre}`);
    const huella = createHash('sha256').update(bytes).digest('hex');
    const e = await pedir(b.jefe, que, 'ejecutar', { fichero, huella, mapeo: { filaCabecera: null, columnas: ['nombre'] } });
    assert.deepEqual([e.status, e.json], [400, { error }], `${que} · ejecutar · ${nombre}`);
    assert.equal(b.escrituras.length, 0, `${que} · ${nombre}`);
  }
}

const FILAS = [['Nombre', 'Teléfono', 'Dirección'], ['Ana Gómez', '000550101', 'C/ Mayor 1'], ['Luis Pardo', '000550103', 'Avda. Sur 2']];
const tabla = `<table border="1">${FILAS.map((f) => `<tr>${f.map((x) => `<td>${x}</td>`).join('')}</tr>`).join('')}</table>`;
const utf8 = (s) => Buffer.from(s, 'utf8');

test('un fichero ROTO: fichero_ilegible en los tres importadores, en analizar y en ejecutar, sin escribir nada', async () => {
  const xlsx = await xlsxDe(FILAS.map((f, i) => [i + 1, f]));
  const ods = readFileSync(new URL('./fixtures/scrum1956t/clientes.ods', import.meta.url));
  assert.ok(xlsx.length > 400 && ods.length > 400, 'CIEGO: las muestras no tienen contenido que cortar');
  await rechazan('.xlsx cortado por la mitad', xlsx.subarray(0, xlsx.length >> 1), 'fichero_ilegible');
  await rechazan('.ods cortado por la mitad', ods.subarray(0, ods.length >> 1), 'fichero_ilegible');
  const danado = Buffer.from(ods);
  danado.fill(0xff, 400, ods.length - 800); // el índice se lee y lo de dentro no
  await rechazan('.ods con el contenido dañado', danado, 'fichero_ilegible');
});

test('un «.xls» que por dentro es HTML o XML: formato_no_admitido en los tres, sin escribir nada', async () => {
  const casos = {
    'tabla suelta': utf8(tabla),
    'página entera': utf8(`<!DOCTYPE html>\r\n<html><head><meta charset="utf-8"></head><body>${tabla}</body></html>`),
    'la que guarda Excel, con su espacio de nombres': utf8(`<html xmlns:o="urn:schemas-microsoft-com:office:office">${tabla}</html>`),
    'con BOM, saltos delante y en mayúsculas': utf8(`\uFEFF\r\n  <TABLE>${tabla}</TABLE>`),
    'empieza por la codificación': utf8(`<meta http-equiv="Content-Type" content="text/html; charset=utf-8">${tabla}`),
    'empieza por un comentario': utf8(`<!-- exportado -->${tabla}`),
    'en windows-1252': Buffer.from(`<style>td{}</style>${tabla}`, 'latin1'),
    'hoja XML de Excel 2003': utf8('<?xml version="1.0"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"/>'),
  };
  for (const [nombre, bytes] of Object.entries(casos)) await rechazan(nombre, bytes, 'formato_no_admitido');
});

test('CONTROL: un CSV que empieza por «<» o que lleva HTML dentro se sigue leyendo', async () => {
  for (const [titulo, nombre] of [['<Nombre>', 'Ana Gómez'], ['<tabla> Nombre', 'Ana Gómez'], ['<5 años', 'Ana Gómez'], ['Nombre', '<table>Ana</table>']]) {
    const csv = [[titulo, 'Teléfono', 'Dirección'], [nombre, '000550101', 'C/ Mayor 1']].map((f) => f.join(';')).join('\r\n');
    const r = await pedir(base().jefe, 'customers', 'analizar', { fichero: utf8(csv).toString('base64') });
    assert.deepEqual([r.status, r.json.origen, r.json.recuento?.entrada], [200, 'csv', 2], `${titulo} · ${nombre} · ${r.texto}`);
  }
});
