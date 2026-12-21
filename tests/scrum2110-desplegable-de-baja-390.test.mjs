// tests/scrum2110-desplegable-de-baja-390.test.mjs — SCRUM-2110
//
// Sin gate: lee styles.css, importadorCatalogo.js e importadorVistaPrevia.js. Ni BD, ni red, ni navegador.
//
// EL DEFECTO (yaqu.app, 21-dic-2026): en la vista previa del importador de productos, a 390 px, el desplegable
// CERRADO de la columna «Descatalogado» se leía «De baja (“Sí” = …». El texto es firmado (SCRUM-1656 c.23779) y
// no se toca. La causa es de maquetación: el desplegable iba a `width:100%` de su celda, y a 390 la celda se
// queda en su mínimo (150 px, menos el relleno: 130 px de desplegable), cuando «De baja (“Sí” = no activo)» pide
// 203. Un `width` en porcentaje no empuja a la celda de una tabla: su aportación al mínimo de la columna es 0.
// Con seis columnas pasaba también a 1280 (148 px). Medido en navegador con
// `docs/master/evidencias/SCRUM-2110/medir-2110.mjs` (antes: 22 hallazgos; después: 0).
//
// LA CURA: `min-width: max-content` en `.imp-rol`. El ancho natural de un <select> es el de su opción MÁS ancha,
// así que la columna crece hasta que cualquier opción se lee entera, la elegida o la que se elija después. La
// tabla ya vive en una caja con scroll horizontal (`.imp-tabla-scroll`): crece la tabla, no la página.
//
// La GEOMETRÍA la mide el banco de navegador de arriba; este test vigila lo que la sostiene:
//   ① `.imp-rol` declara `min-width: max-content`;
//   ② ninguna regla que alcance a ese desplegable le pone tope (`max-width`) ni otro mínimo (`min-width`);
//   ③ las dos vistas pintan el desplegable de columna con la clase `imp-rol` (si cambia, la regla deja de
//      aplicarse en silencio).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { soloCodigo } from './_solo-codigo.mjs';

// El catálogo del meta-guard (`scripts/meta-guard-mutaciones.mjs`, SCRUM-1387).
export const MUTACIONES_QUE_ME_TUMBAN = [
  { // La cura, quitada: vuelve el desplegable a lo que da la celda.
    fichero: 'public/dashboard/css/styles.css',
    de: '.imp-rol { width:100%;min-width:max-content }',
    a: '.imp-rol { width:100% }',
    cae: 'SCRUM-2110 ① ·',
  },
  { // Un tope en móvil que la anula.
    fichero: 'public/dashboard/css/styles.css',
    de: '  .imp-tabla th, .imp-tabla td { min-width:150px }',
    a: '  .imp-tabla th, .imp-tabla td { min-width:150px }\n  .imp-tabla .imp-rol { max-width:130px }',
    cae: 'SCRUM-2110 ② ·',
  },
  { // El desplegable de productos deja de llevar la clase.
    fichero: 'public/dashboard/js/importadorCatalogo.js',
    de: "return '<td><select class=\"imp-rol csv-campo-select\" data-col=\"'",
    a: "return '<td><select class=\"csv-campo-select\" data-col=\"'",
    cae: 'SCRUM-2110 ③ ·',
  },
];

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const leer = (r) => fs.readFileSync(path.join(RAIZ, r), 'utf8');
const CSS = soloCodigo(leer('public/dashboard/css/styles.css'), 'styles.css');
// Cada regla con su lista de selectores; las de dentro de un @media cuentan igual (también aplican a 390).
const REGLAS = CSS.replace(/@media[^{]*\{/g, '').split('}')
  .map((b) => { const [sel, cuerpo = ''] = b.split('{'); return { sel: sel.split(',').map((s) => s.trim().replace(/\s+/g, ' ')), cuerpo }; })
  .filter((r) => r.sel.some(Boolean));
const declaraciones = (cuerpo, prop) => cuerpo.split(';')
  .map((d) => d.split(':').map((x) => x.trim()))
  .filter(([p]) => p === prop)
  .map(([, v]) => v);

// Lo que alcanza al desplegable de columna: su clase, la clase que comparte con otros selects del CSV, o un
// `select` dentro de la tabla del importador.
const alcanzaAlDesplegable = (s) => /(^|[\s>+~])\.imp-rol\b/.test(s) || /(^|[\s>+~])\.csv-campo-select\b/.test(s)
  || /\.imp-tabla\b.*\bselect\b/.test(s);

test('SCRUM-2110 ① · `.imp-rol` declara `min-width: max-content`: el desplegable pide el ancho de su opción más ancha', () => {
  const propias = REGLAS.filter((r) => r.sel.includes('.imp-rol'));
  assert.ok(propias.length >= 1, '🔴 NO SUPE MIRAR: no encuentro ninguna regla `.imp-rol` en styles.css (¿se ha movido la hoja?)');
  const minimos = propias.flatMap((r) => declaraciones(r.cuerpo, 'min-width'));
  assert.ok(minimos.includes('max-content'),
    `🔴 \`.imp-rol\` no declara \`min-width: max-content\` (declara: ${JSON.stringify(minimos)}). Sin él, el desplegable `
    + 'va al ancho que le da la celda, y a 390 px «De baja (“Sí” = no activo)» se lee «De baja (“Sí” = …».');
});

test('SCRUM-2110 ② · ninguna regla que alcance al desplegable de columna le pone tope ni otro mínimo', () => {
  const alcanzan = REGLAS.filter((r) => r.sel.some(alcanzaAlDesplegable));
  // Población: `.imp-rol` y `.csv-campo-select`, como poco.
  assert.ok(alcanzan.length >= 2, `🔴 NO SUPE MIRAR: solo ${alcanzan.length} reglas alcanzan al desplegable; esperaba ≥ 2`);
  const malas = alcanzan.flatMap((r) => [
    ...declaraciones(r.cuerpo, 'max-width').filter((v) => v !== 'none').map((v) => `${r.sel.join(', ')} { max-width:${v} }`),
    ...declaraciones(r.cuerpo, 'min-width').filter((v) => v !== 'max-content').map((v) => `${r.sel.join(', ')} { min-width:${v} }`),
    ...declaraciones(r.cuerpo, 'width').filter((v) => v !== '100%' && v !== 'auto').map((v) => `${r.sel.join(', ')} { width:${v} }`),
  ]);
  assert.deepEqual(malas, [],
    `🔴 una regla le pone medida al desplegable de columna y le gana a \`min-width: max-content\` (${alcanzan.length} reglas miradas).`);
});

test('SCRUM-2110 ③ · productos/proveedores y clientes pintan el desplegable de columna con la clase `imp-rol`', () => {
  for (const f of ['public/dashboard/js/importadorCatalogo.js', 'public/dashboard/js/importadorVistaPrevia.js']) {
    const js = soloCodigo(leer(f), path.basename(f));
    assert.match(js, /'<td[^>]*><select class="imp-rol csv-campo-select" data-col="'/,
      `🔴 ${f} ya no pinta el desplegable de columna como \`<select class="imp-rol csv-campo-select" data-col=…>\`: `
      + 'la regla de SCRUM-2110 dejaría de aplicarse sin que nada se pusiera en rojo.');
  }
});
