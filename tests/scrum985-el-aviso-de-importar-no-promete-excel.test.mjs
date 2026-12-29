// SCRUM-985 · EL AVISO DE IMPORTAR NO PROMETE LO QUE EL IMPORTADOR NO LEE.
//
// El tooltip del botón de importar clientes decía «CSV o Excel» y el importador solo lee `.csv` y
// `.txt`: no hay lector de `.xlsx` en `src/` ni en `package.json`. Un profesional con su lista en un
// `.xlsx` llegaba al modal y no podía subirla. Un aviso que miente es peor que ninguno.
//
// Dos preguntas, y las dos se hacen sobre el árbol REAL, no sobre una copia de la frase:
//   1. ¿Qué promete el aviso? → el `title` del botón de `customersView.js`.
//   2. ¿Qué lee el importador? → el `accept` del `<input type="file">` de la vista previa
//      (`importadorVistaPrevia.js`; hasta SCRUM-1962, el de `csvImport.js`), y el lector de hojas
//      de cálculo entre las dependencias.
//
// Y un censo: la palabra «Excel» / «xlsx» en `public/` solo puede aparecer en UN sitio, la frase de
// `csvImport.js` que dice de dónde sale el `.csv` («que exporta tu Excel») — ahí Excel es el programa
// de origen del fichero, no un formato que se acepte. Si mañana alguien la escribe en otro aviso, este
// test cae y obliga a decidir: o se lee `.xlsx` de verdad (dependencia nueva: la decide el fundador,
// regla 36) o el texto no lo promete.
//
// SCRUM-1022c (25-sep-2026) · CAMBIÓ LA CONDICIÓN, NO EL GUARD. Cuando se escribió (21-sep) el
// servidor NO leía `.xlsx`, y exigir el tooltip «… CSV», `accept=".csv,.txt"` y «que exporta tu
// Excel» era exactamente lo correcto: impedía prometer lo que no se hacía. Con SCRUM-1022 (#1723,
// 23-sep) el servidor lee `.xlsx` de verdad (`read-excel-file`, autorizada) y la pantalla lo seguía
// escondiendo: el selector no lo ofrecía y sólo llegaba arrastrándolo, que en móvil no existe.
// Así que la pantalla lo ofrece y este guard se reescribe A PROPÓSITO, sin relajarlo (regla 41):
// sigue exigiendo que el aviso no prometa más de lo que el importador lee, y ahora ATA la promesa al
// lector del SERVIDOR — si alguien quita `pareceXlsx` de las rutas de importar, el `.xlsx` de la
// pantalla vuelve a ser mentira y este fichero cae. Firma: SCRUM-1022 comentario 17016, registrada
// en docs/microcopy/2026-09-25-SCRUM-1022-importar-xlsx.md. El registro del 21-sep (SCRUM-985) NO
// se borra: fue cierto y es la constancia de por qué se escribió así.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const leer = (rel) => fs.readFileSync(path.join(RAIZ, rel), 'utf8');

// SCRUM-1022c: era «… CSV» (SCRUM-985, comentario 16104); con el .xlsx leído, SCRUM-1022 comentario 17016.
const TEXTO_FIRMADO = 'Importar clientes desde un fichero CSV o Excel';

// Lo ÚNICO que puede nombrar Excel en `public/`, por fichero y por fragmento. Un fragmento, no un
// número de línea: referenciar por posición caduca.
const EXCEL_PERMITIDO = [
  // SCRUM-1022c: el servidor lee `.xlsx` (lo exige el test del `accept`), así que la pantalla lo nombra.
  // SCRUM-1955 parte 2: las tres de csvImport.js salen con el fichero; la vista previa lleva los mismos tres fragmentos.
  { fichero: 'public/dashboard/js/customersView.js', fragmento: 'importBtn.title = "Importar clientes desde un fichero CSV o Excel"' },
  // SCRUM-1022c (comentario 17019): el título del modal nombra los dos formatos; el botón, ninguno.
  // SCRUM-1905b: la vista previa que sustituye a ese modal pinta LOS MISMOS tres fragmentos firmados, y su
  // servidor (`/import/analizar`, `leerFichero`) también lee `.xlsx`. Aprobado por el orquestador (r41).
  { fichero: 'public/dashboard/js/importadorVistaPrevia.js', fragmento: 'o el <strong>.xlsx</strong> de tu Excel' },
  { fichero: 'public/dashboard/js/importadorVistaPrevia.js', fragmento: 'accept=".csv,.txt,.xlsx,.ods,.docx"' },
  { fichero: 'public/dashboard/js/importadorVistaPrevia.js', fragmento: "titulo: '⬆ Importar clientes desde CSV o Excel'" },
  // SCRUM-2050f: los mismos textos firmados (SCRUM-2050 c.23629), en la pantalla de clientes.
  { fichero: 'public/dashboard/js/importadorVistaPrevia.js', fragmento: 'Guárdalo como Excel (.xlsx) o CSV y vuelve a subirlo.' },
  { fichero: 'public/dashboard/js/importadorVistaPrevia.js', fragmento: 'Ábrelo en Excel, guárdalo otra vez y vuelve a subirlo.' },
  // SCRUM-2050: el importador de productos y proveedores. Su servidor lee `.xlsx` con el mismo `leerFichero`
  // (`importadorCatalogo/peticion.ts:41`). Inventario aprobado por el orquestador (17-dic-2026, r41).
  { fichero: 'public/dashboard/js/importadorCatalogo.js', fragmento: 'o el <strong>.xlsx</strong> de tu Excel' },
  { fichero: 'public/dashboard/js/importadorCatalogo.js', fragmento: 'accept=".csv,.txt,.xlsx,.ods,.docx"' },
  { fichero: 'public/dashboard/js/importadorCatalogo.js', fragmento: "titulo: '⬆ Importar productos desde CSV o Excel'" },
  { fichero: 'public/dashboard/js/importadorCatalogo.js', fragmento: "titulo: '⬆ Importar proveedores desde CSV o Excel'" },
  { fichero: 'public/dashboard/js/importadorCatalogo.js', fragmento: 'Guárdalo como Excel (.xlsx) o CSV y vuelve a subirlo.' },
  { fichero: 'public/dashboard/js/importadorCatalogo.js', fragmento: 'Ábrelo en Excel, guárdalo otra vez y vuelve a subirlo.' },
  // SCRUM-2198q: «Traer de un Excel», en «Mantenimientos». Su servidor lee `.xlsx` con el mismo lector (`importadorCatalogo/peticion.ts`).
  // Textos firmados en SCRUM-2198 c.25140 y c.25145.
  { fichero: 'public/dashboard/js/mantenimientosView.js', fragmento: "traer: 'Traer de un Excel'" },
  { fichero: 'public/dashboard/js/traerInstalaciones.js', fragmento: "titulo: 'Traer instalaciones de un Excel'" },
  { fichero: 'public/dashboard/js/traerInstalaciones.js', fragmento: "formatos: 'Excel (.xlsx), CSV, .ods o Word (.docx). Hasta 2.500 filas.'" },
  { fichero: 'public/dashboard/js/traerInstalaciones.js', fragmento: "queSube: 'Vale el Excel que ya tienes: da igual el orden de las columnas. Antes de crear nada verás qué hemos entendido.'" },
  { fichero: 'public/dashboard/js/traerInstalaciones.js', fragmento: "traerClientes: 'Traer clientes de un Excel'" },
  { fichero: 'public/dashboard/js/traerInstalaciones.js', fragmento: "cadaCuantoAyuda: 'Tu Excel no lo dice. Lo pondremos en todas.'" },
  { fichero: 'public/dashboard/js/traerInstalaciones.js', fragmento: "noVuelve: 'Lo que se quita no se puede recuperar. Para tenerlo otra vez, vuelve a traer el Excel.'" },
  { fichero: 'public/dashboard/js/traerInstalaciones.js', fragmento: "traerOtro: 'Traer otro Excel'" },
  { fichero: 'public/dashboard/js/traerInstalaciones.js', fragmento: "cliente_dudoso: 'Hay más de un cliente que encaja: pon su NIF en el Excel'" },
  { fichero: 'public/dashboard/js/traerInstalaciones.js', fragmento: "misma_instalacion_con_otra_serie: 'Se repite en el Excel con otro número de serie: no sabemos si es otra'" },
  { fichero: 'public/dashboard/js/traerInstalaciones.js', fragmento: "sin_nombre_de_instalacion: 'Sin nombre en el Excel: le ponemos este'" },
  { fichero: 'public/dashboard/js/traerInstalaciones.js', fragmento: "entrada.accept = '.xlsx,.csv,.txt,.ods,.docx';" },
  // SCRUM-2198ax: «Traer mi lista», en «Mantenimientos». Su servidor lee `.xlsx` (`abrirArchivoDeLista.ts`); lo prueba scrum2198ax P2.
  // Textos firmados en SCRUM-2198 c.25423. Piezas nuevas apuntadas con la frase del fundador del 27-dic-2026 (SCRUM-1656 c.25120).
  { fichero: 'public/dashboard/js/traerLista.js', fragmento: "formatos: 'PDF, Word (.docx), Excel (.xlsx), .ods o CSV.'" },
  { fichero: 'public/dashboard/js/traerLista.js', fragmento: "foto_no_se_lee: 'Todavía no leemos fotos. Trae la lista en Word o Excel, o escríbela aquí abajo.'" },
  { fichero: 'public/dashboard/js/traerLista.js', fragmento: "excel_antiguo: 'Es un Excel antiguo (.xls). Ábrelo, guárdalo como .xlsx y vuelve a elegirlo.'" },
  { fichero: 'public/dashboard/js/traerLista.js', fragmento: "formato_no_admitido: 'Este tipo de archivo no lo podemos leer. Tráelo en Word o Excel, o pega el texto aquí abajo.'" },
  // SCRUM-2198ay: textos firmados en SCRUM-2198 c.25426; permiso del fundador, c.25428. El lector de PDF existe (`leerPdfEnHilo.ts`); lo prueba scrum2198ay.
  { fichero: 'public/dashboard/js/traerLista.js', fragmento: "pdf_sin_texto: 'Este PDF es una foto o un escaneado, sin texto que podamos leer. Trae la lista en Word o Excel, o escríbela aquí abajo.'" },
  { fichero: 'public/dashboard/js/traerLista.js', fragmento: "entrada.accept = '.pdf,.docx,.xlsx,.ods,.csv,.txt';" },
  // SCRUM-1086 (23-sep-2026): «sin post-its ni Excel» no promete leerlo — dice que no hace falta.
  { fichero: 'public/index.html', fragmento: 'sin post-its ni Excel' },
  // SCRUM-1959 (copy con firma nominal del fundador, 4-dic-2026): «Migración desde tus Excel» en la
  // página de consultorías. Promete lo que existe: el importador lee `.xlsx` (SCRUM-1022, test del `accept`).
  // SCRUM-2002 (11-dic-2026, OK del orquestador): la v3 pone un icono delante y la frase pasa a un <div>; el texto
  // es el mismo y la declaración lo sigue exigiendo LITERAL, solo cambia la etiqueta que la envuelve.
  { fichero: 'public/consultoria/index.html', fragmento: '<div>Migración desde tus Excel<span>' },
];

function ficherosDePublic() {
  const salida = [];
  (function andar(dir) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) andar(p);
      else if (/\.(js|html)$/.test(e.name)) salida.push(p);
    }
  })(path.join(RAIZ, 'public'));
  return salida;
}

/** Líneas que nombran Excel/xlsx. Pura: el texto llega por argumento (así se le puede fabricar un caso). */
export function menciones(texto) {
  return texto.split('\n')
    .map((linea, i) => ({ linea: i + 1, texto: linea }))
    .filter((l) => /excel|xlsx/i.test(l.texto));
}

test('SCRUM-985 · el tooltip de importar clientes dice exactamente el texto firmado', () => {
  const src = leer('public/dashboard/js/customersView.js');
  const m = src.match(/importBtn\.title\s*=\s*"([^"]*)"/);
  assert.ok(m, '🔴 no encuentro el `title` del botón de importar: el test miraría a ciegas');
  assert.equal(m[1], TEXTO_FIRMADO);
});

/** SCRUM-1962 · cada una tumba el caso que nombra; con el test de main (el `accept` del modal viejo), VIVÍA. */
export const MUTACIONES_QUE_ME_TUMBAN = [
  { // La pantalla que ve el profesional deja de ofrecer el `.xlsx` que el servidor sí lee.
    fichero: 'public/dashboard/js/importadorVistaPrevia.js',
    de: 'accept=".csv,.txt,.xlsx,.ods,.docx"', a: 'accept=".csv,.txt,.ods,.docx"', cae: 'SCRUM-985 · SCRUM-1022c · SCRUM-2050f — los dos selectores ofrecen exactamente lo que el servidor lee' },
  { // SCRUM-2050f · Clientes deja de ofrecer el `.ods` y el `.docx` que el servidor sí lee.
    fichero: 'public/dashboard/js/importadorVistaPrevia.js',
    de: 'accept=".csv,.txt,.xlsx,.ods,.docx"', a: 'accept=".csv,.txt,.xlsx"', cae: 'SCRUM-985 · SCRUM-1022c · SCRUM-2050f — los dos selectores ofrecen exactamente lo que el servidor lee' },
  { // SCRUM-2050f · Productos y proveedores ofrecen un `.xls`, que el servidor rechaza.
    fichero: 'public/dashboard/js/importadorCatalogo.js',
    de: 'accept=".csv,.txt,.xlsx,.ods,.docx"', a: 'accept=".csv,.txt,.xlsx,.ods,.docx,.xls"', cae: 'SCRUM-985 · SCRUM-1022c · SCRUM-2050f — los dos selectores ofrecen exactamente lo que el servidor lee' },
];

// SCRUM-1962 (10-dic-2026, S3): el selector que se mide es el de la vista previa, la pantalla que abre el
// botón «Importar» desde SCRUM-1905b. Hasta hoy se medía el del modal viejo (`csvImport.js`), que
// SCRUM-1955 dejó sin quien lo abra: el `accept` que ve el profesional no lo vigilaba nadie (hallazgo de
// J2 en SCRUM-1962). Misma pregunta, misma igualdad de conjunto; cambia el fichero.
//
// SCRUM-2050f (17-dic-2026, OK del orquestador) · CAMBIÓ LO QUE SE LEE, NO EL GUARD: el fundador dijo sí a `.ods`
// y `.docx` (SCRUM-1956 c.23747) y el motor los lee desde SCRUM-1956t. Productos y proveedores usan el mismo
// lector, así que se miden los dos selectores, con la misma igualdad de conjunto.
const SELECTORES_DE_IMPORTAR = ['public/dashboard/js/importadorVistaPrevia.js', 'public/dashboard/js/importadorCatalogo.js'];
const LO_QUE_SE_LEE = ['.csv', '.docx', '.ods', '.txt', '.xlsx'];

function loQueOfrece(selector) {
  const m = leer(selector).match(/type="file"[^>]*\baccept="([^"]*)"/);
  assert.ok(m, `🔴 no encuentro el \`accept\` del \`<input type="file">\` de ${selector}`);
  return m[1].split(',').map((s) => s.trim()).filter(Boolean);
}

test('SCRUM-985 · SCRUM-1022c · SCRUM-2050f — los dos selectores ofrecen exactamente lo que el servidor lee', () => {
  // Igualdad de CONJUNTO: ni falta uno que se lee (función invisible) ni sobra un .xls o un .pdf que no se lee.
  for (const selector of SELECTORES_DE_IMPORTAR) assert.deepEqual(loQueOfrece(selector).sort(), LO_QUE_SE_LEE, selector);

  // La condición que hace verdad el `.xlsx`: el lector del servidor mira la firma del fichero.
  // Sin esto, el `accept` volvería a prometer lo que no se lee, que es lo que este fichero impide.
  // SCRUM-1955: /import/preparar y /import (las dos rutas que la miraban) se retiraron; el fichero
  // lo lee ahora `leerFichero` del motor, por el que pasan /import/analizar y /import/ejecutar.
  const motor = leer('src/modules/system/domain/importadorClientes/motor.ts');
  const llamadas = motor.split('\n').filter((l) => !/^\s*(\/\/|\*)/.test(l) && /\bpareceXlsx\(bytes\)/.test(l));
  assert.equal(llamadas.length, 1,
    `🔴 el lector del importador (importadorClientes/motor.ts) debería mirar la firma del .xlsx; veo ${llamadas.length}`);
});

// Lo que hace verdad al selector es el motor, no la lista de arriba: se le dan ficheros de verdad, hechos con LibreOffice.
test('SCRUM-2050f · el motor lee el .ods y el .docx que se ofrecen, y el .xls y el .pdf ni se leen ni se ofrecen', async () => {
  const { leerFichero } = await import('../dist/modules/system/domain/importadorClientes/motor.js');
  const muestra = (n) => fs.readFileSync(path.join(RAIZ, 'tests/fixtures/scrum1956t', n));
  for (const [nombre, origen] of [['clientes.ods', 'ods'], ['tabla.docx', 'docx']]) {
    const tabla = await leerFichero(muestra(nombre));
    assert.equal(tabla.origen, origen, nombre);
    assert.ok(JSON.stringify(tabla).includes('Ana Gómez'), `🔴 ${nombre}: se abre, pero sin sus datos`);
  }
  for (const nombre of ['clientes.xls', 'tabla.pdf']) {
    await assert.rejects(leerFichero(muestra(nombre)), (e) => e.constructor.name === 'FormatoNoAdmitido', nombre);
    for (const selector of SELECTORES_DE_IMPORTAR) {
      assert.ok(!loQueOfrece(selector).includes(path.extname(nombre)), `🔴 ${selector} ofrece ${path.extname(nombre)}, que el motor rechaza`);
    }
  }
});

test('SCRUM-985 · SCRUM-1022 — el lector de hojas de cálculo es el autorizado', () => {
  // SCRUM-1022 (23-sep-2026, comentario 16597): el fundador autorizó `read-excel-file` (regla 36)
  // para que el SERVIDOR lea un .xlsx real. La promesa en pantalla llegó después y con su propia
  // firma (SCRUM-1022c, comentario 17016): el `title`, el `accept` y el texto del modal.
  const pkg = JSON.parse(leer('package.json'));
  const deps = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies });
  assert.ok(deps.length > 10, `🔴 CIEGO: solo veo ${deps.length} dependencias en package.json`);
  const lectores = deps.filter((d) => /^(xlsx|exceljs|node-xlsx|read-excel-file|sheetjs.*|@e965\/xlsx)$/i.test(d));
  assert.deepEqual(lectores, ['read-excel-file'],
    '🔴 el lector de hojas de cálculo no es (solo) el autorizado en SCRUM-1022: si es otro o hay '
    + 'varios, revisa la autorización; si no hay ninguno, esta tanda no instaló lo que dice que instaló.');
});

test('SCRUM-985 · «Excel»/«xlsx» en `public/` solo aparece donde está declarado (y el censo VE el árbol)', () => {
  const ficheros = ficherosDePublic();
  assert.ok(ficheros.length >= 50,
    `🔴 CIEGO: el censo solo ve ${ficheros.length} ficheros de public/ (se esperan ≥50): un cero no sería «limpio», sería «no miré»`);

  const halladas = [];
  for (const f of ficheros) {
    const rel = path.relative(RAIZ, f).split(path.sep).join('/');
    for (const m of menciones(fs.readFileSync(f, 'utf8'))) halladas.push({ rel, ...m });
  }

  const permitidas = halladas.filter((h) => EXCEL_PERMITIDO.some((p) => p.fichero === h.rel && h.texto.includes(p.fragmento)));
  const sospechosas = halladas.filter((h) => !permitidas.includes(h));

  // El suelo del propio censo: lo permitido TIENE que verse. Si no, la lista de permitidos apunta a
  // una frase que ya no existe y el «cero sospechosas» de abajo no probaría nada.
  for (const p of EXCEL_PERMITIDO) {
    assert.ok(permitidas.some((h) => h.rel === p.fichero),
      `🔴 el censo no ve «${p.fragmento}» en ${p.fichero}: o se movió la frase o el censo está ciego`);
  }
  assert.deepEqual(sospechosas.map((h) => `${h.rel}:${h.linea}  ${h.texto.trim()}`), [],
    '🔴 un aviso nombra Excel/xlsx fuera de la única frase declarada. ¿Lee de verdad hojas de cálculo?');
});

// SCRUM-1022c: «CSV o Excel» vuelve al tooltip, ahora cierto; el control sigue midiendo el DETECTOR.
test('SCRUM-985 · CONTROL: el detector ve la frase que se retiró', () => {
  const viejo = 'importBtn.title = "Importar clientes desde un fichero CSV o Excel";';
  assert.equal(menciones(viejo).length, 1, '🔴 el detector no ve «CSV o Excel»: un cero no probaría nada');
  assert.equal(menciones('importBtn.title = "Importar clientes desde un fichero CSV";').length, 0);
  assert.equal(menciones('un .xlsx no se lee').length, 1);
});
