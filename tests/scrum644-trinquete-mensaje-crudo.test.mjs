// tests/scrum644-trinquete-mensaje-crudo.test.mjs — SCRUM-644
//
// NADA VIGILABA QUE UNA VISTA NUEVA VOLVIERA A PINTAR `e.message`.
//
// SCRUM-641 arregló `productsView.js`; SCRUM-644 arregla `providersView.js`. Pero arreglar copias
// no cierra la puerta, y ésa es la familia de defecto de esta casa: el dinero (seis copias), el
// contador de scripts (cuatro conflictos), el vocabulario de códigos (dos capas). **El entregable
// de este ticket es el trinquete**, no los dos ficheros.
//
// ─────────────────────────────────────────────────────────────────────────────────────────
// LO QUE ESTE FICHERO FIJA
//
// ① Un `.message` del servidor pintado sin traducir HACE CAER LA TANDA, nombrando fichero y línea.
// ② El censo heredado —57 sitios en 16 ficheros— NO CRECE. Si baja, se anota.
// ③ `productsView` y `providersView` se quedan en CERO: lo arreglado no se desarregla.
// ④ Las rutas MASIVAS siguen tragándose el P2002. Es idempotencia deliberada de ONBOARD-2.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { censo, crudosDe, PINTORES, TRADUCTORES } from './_censo-mensaje-crudo.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');
const leer = (rel) => fs.readFileSync(path.join(RAIZ, rel), 'utf8');
const MARCADOR = '[PENDIENTE microcopy oficial]';

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// 🔴 SUELO, EN LAS DOS DIRECCIONES
// ═══════════════════════════════════════════════════════════════════════════════════════════════

test('SCRUM-644 · 🔴 SUELO: el detector VE un `.message` pintado crudo', () => {
  assert.equal(crudosDe('c.js', 'setAlert("error", e.message || "x");').length, 1,
    '🔴 el detector no ve el caso conocido. Entonces su cero de abajo no significaría nada.');
  assert.equal(crudosDe('c.js', 'setStatus("error", err && err.message ? err.message : "x");').length, 1,
    '🔴 el detector no ve la forma con ternario, que es la mitad de los sitios del censo.');
});

test('SCRUM-644 · 🔴 CONTROL NEGATIVO: lo que SÍ pasa por el traductor no se acusa', () => {
  // Sin esto, un detector que acusara siempre también pasaría la prueba de arriba — y entonces
  // arreglar un sitio no lo sacaría del censo, que es justo lo que hace inútil a un trinquete.
  assert.equal(crudosDe('c.js', 'setAlert("error", mensajeDeErrorProveedor(e && e.message, "x"));').length, 0,
    '🔴 acusa a un sitio YA traducido.');
  assert.equal(crudosDe('c.js', 'setAlert("error", "texto fijo");').length, 0,
    '🔴 acusa a un aviso con texto literal, que no viene del servidor.');
  assert.equal(crudosDe('c.js', 'const t = e.message; guardar(t);').length, 0,
    '🔴 acusa a un `.message` que NO se pinta. Leerlo para decidir no es enseñarlo.');
});

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// 🔴 EL TRINQUETE — el entregable
//
// El censo heredado se declara ENTERO, fichero a fichero. No se arregla aquí: `jobDetailView` y
// `quotesDetailView` son de otros carriles, y `products` lo lleva S1 en CAT-01. Lo que este
// trinquete impide es que la lista CREZCA.
// ═══════════════════════════════════════════════════════════════════════════════════════════════

/**
 * Medido el 2-sep-2026 sobre `public/dashboard/js` (66 ficheros). Cada número es un TECHO.
 *
 * 🔴 Bajar está bien y hay que ANOTARLO aquí en el mismo commit que lo baja. Subir hace caer la
 * tanda nombrando fichero y línea. Un fichero que no esté en esta tabla tiene techo CERO.
 */
const CENSO_HEREDADO = Object.freeze({
  // 9 → 4 (SCRUM-1233k, 23-dic-2026): emitir, enviar a firmar, convertir en factura y enviar por WhatsApp pasan
  // por `mensajeParaPersona`; el quinto era holgura (el censo ya contaba 8). Los 4 que quedan caen en un texto aprobado.
  // 4 → 2 (SCRUM-1233l): la foto y «Duplicar» pasan por el helper.
  'albaranDetailView.js': 2,
  // api.js: 1 → 0 (SCRUM-1233k): el correo de `waFallbackBar`. Sale de la tabla: su techo es CERO.
  'app.js': 1,
  // csvImport.js: 2 → 0 (SCRUM-1955 parte 2, 11-dic-2026): el fichero se borra con sus 2 sitios. Sale de la tabla.
  'customersView.js': 3,
  'expensesView.js': 1,
  'exportView.js': 1,
  'homeView.js': 2,
  // 4 → 2 (SCRUM-1233r): «Enviar por WhatsApp» y «Cobrar por Bizum», por `mensajeParaPersona`.
  // 2 → 1 (SCRUM-1233w): lo bajó el arreglo de anular y rectificar (SCRUM-1233v).
  'invoiceDetailView.js': 1,
  // 11 → 9 (SCRUM-1233, 29-sep-2026): la dirección de la obra y «consolidar» pasan por
  // `mensajeParaPersona`, que entra en TRADUCTORES.
  // 9 → 5 (SCRUM-1233j, 2-nov-2026): los cuatro `(e?.data?.message || e.message)` crudos de
  // «No se pudo completar la acción», «…guardar el tipo de trabajo», «…crear el albarán» y
  // «Error actualizando estado» pasan por `mensajeDeFallo` (helper local → `mensajeParaPersona`).
  // 5 → 4 (SCRUM-1233l): «Reenviar por WhatsApp» de una factura, por `mensajeParaPersona`.
  'jobDetailView.js': 4,
  // jobsView.js: 2 → 0 (SCRUM-1233f, 15-oct-2026). Salen, uno a uno, los dos que se contaron el 2-sep
  // sobre 19ea5a4052340cbe9598451c9ede91f2c1a07170:
  //   · :281 showToast(… invalid_transition … 'No se pudo guardar: ' + … err.message)
  //   · :361 showToast('No se pudo generar el cobro: ' + (err?.data?.message || err.message))
  // Este censo dejó de verlos con el PR #1134 (SCRUM-727, merge d1b65eb91b6940246d87d0931188c24fc92ee0d9,
  // 7-sep): pasaron por `avisoDeFallo`, que los pinta a través de una VARIABLE, y eso solo lo ve el censo
  // de SCRUM-1233. Allí el techo de jobsView quedó a 0 con SCRUM-1233e (`mensajeParaPersona`).
  'plansView.js': 2,
  // 9 → 3 y 5 → 1 (SCRUM-1233o): todo lo que leía `err.message` pasa por `mensajeParaPersona`. Los que quedan leen `data.message`
  // del cuerpo de una respuesta, y solo uno (marcar como pagada) cae en el código del error en vez de en un texto.
  'quotesDetailView.js': 3,
  'quotesView.js': 1,
  // settingsView.js: 3 → 1 (SCRUM-1828b, 24-nov-2026): la carga («No se han podido cargar los datos») y
  // el guardado («Error al guardar») pasan por `mensajeParaPersona`. 1 → 0 (SCRUM-1828c): la vista
  // previa del resumen semanal, también. Sale de la tabla: su techo es CERO.
  'teamView.js': 1,
});

test('SCRUM-644 · 🔴 SUELO del censo: mira el dashboard entero y encuentra la población', () => {
  const r = censo(RAIZ);
  assert.ok(r.ficherosMirados > 50,
    `🔴 el censo sólo ha mirado ${r.ficherosMirados} ficheros: no está mirando el dashboard.`);
  assert.ok(r.hallazgos.length > 0,
    '🔴 el censo no encuentra NI UN sitio. O están todos arreglados —y entonces hay que vaciar la\n'
    + '  tabla de arriba en este mismo commit— o el detector se ha quedado ciego.');
});

test('SCRUM-644 · 🔴 EL TRINQUETE: ningún fichero pinta MÁS `.message` crudos que su techo', () => {
  const porFichero = new Map();
  for (const h of censo(RAIZ).hallazgos) {
    const base = h.fichero.split('/').pop();
    if (!porFichero.has(base)) porFichero.set(base, []);
    porFichero.get(base).push(h);
  }

  const excesos = [];
  for (const [base, sitios] of porFichero) {
    const techo = CENSO_HEREDADO[base] || 0;
    if (sitios.length > techo) {
      excesos.push(`  ${base}: ${sitios.length} sitios y el techo es ${techo}\n`
        + sitios.map((s) => `      ${s.fichero}:${s.linea}  ${s.pintor}(…)  ${s.fragmento}`).join('\n'));
    }
  }
  assert.deepEqual(excesos, [],
    '🔴 SE PINTA UN `.message` DEL SERVIDOR SIN TRADUCIR. Un identificador como `name_duplicate`\n'
    + '  en pantalla no es un mensaje mal redactado: es una tubería interna asomando a la interfaz.\n'
    + '  Pásalo por un traductor de la pantalla, como `mensajeDeErrorProveedor` (SCRUM-644) o\n'
    + '  `mensajeDeErrorCatalogo` (SCRUM-641). NO en `api.js`: es zona sin marcador por decisión.\n\n'
    + excesos.join('\n'));
});

test('SCRUM-644 · 🔴 y el censo heredado NO CRECE por la puerta de atrás', () => {
  // El de arriba caza un fichero que se pase de su techo. Éste caza que la TABLA engorde: subir un
  // número para que el otro test pase es exactamente cómo muere un trinquete.
  const total = Object.values(CENSO_HEREDADO).reduce((a, b) => a + b, 0);
  // 57 → 53 (SCRUM-1233f): la tabla sumaba 55 desde SCRUM-1233 (jobDetailView 11 → 9, sin bajar este
  // tope) y jobsView sale con sus 2. El tope es la suma de la tabla, no un número con holgura.
  // 53 → 49 (SCRUM-1233j): jobDetailView 9 → 5, los cuatro sitios que ya pasan por `mensajeDeFallo`.
  // 49 → 44 (SCRUM-1955 parte 2, 11-dic-2026): csvImport.js 2 → 0; la tabla ya sumaba 46 desde antes, 3 de holgura que nadie había bajado
  // 44 → 38 (SCRUM-1233k): albaranDetailView 9 → 4 y api.js 1 → 0.
  // 38 → 35 (SCRUM-1233l): albaranDetailView 4 → 2 y jobDetailView 5 → 4.
  // 35 → 25 (SCRUM-1233o): quotesDetailView 9 → 3 y quotesView 5 → 1.
  // 25 → 23 (SCRUM-1233r): invoiceDetailView 4 → 2.
  // 23 → 22 (SCRUM-1233w): invoiceDetailView 2 → 1.
  assert.ok(total <= 22,
    `🔴 el censo heredado ha subido a ${total}. Sólo puede BAJAR. Si un fichero necesita más sitios,\n`
    + '  el arreglo es traducirlos, no ampliarle el techo.');
  assert.equal(censo(RAIZ).hallazgos.length <= total, true,
    '🔴 hay más sitios en el árbol que en la tabla.');
});

test('SCRUM-644 · 🔴 lo ARREGLADO se queda en cero: products, providers y jobs (SCRUM-1233f)', () => {
  for (const base of ['productsView.js', 'providersView.js', 'jobsView.js']) {
    const sitios = crudosDe(base, leer(`public/dashboard/js/${base}`));
    assert.deepEqual(sitios.map((s) => s.linea), [],
      `🔴 ${base} vuelve a pintar un \`.message\` crudo. SCRUM-641/644 lo cerraron:\n`
      + sitios.map((s) => `      :${s.linea}  ${s.fragmento}`).join('\n'));
    assert.equal(CENSO_HEREDADO[base], undefined,
      `🔴 ${base} ha vuelto a la tabla del censo heredado. Su techo es CERO.`);
  }
});

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// ANTES Y DESPUÉS, ejecutando el traductor de verdad
// ═══════════════════════════════════════════════════════════════════════════════════════════════

/** `providersView.js` cuelga sus funciones de `window`, como en el navegador. */
function cargarProvidersView() {
  const win = {};
  const fuente = leer('public/dashboard/js/providersView.js');
  new Function('window', 'document', 'console', fuente)(
    win, { createElement: () => ({ style: {}, classList: { add() {} }, appendChild() {} }) },
    { warn() {} },
  );
  return win;
}

test('SCRUM-644 · 🔴 ANTES: la mitad A sigue metiendo el código crudo en el Error', () => {
  // No se ha tocado: es lo que hace que el defecto exista. Lo que cambia es quién lo pinta.
  const fuente = leer('public/dashboard/js/providersView.js');
  assert.match(fuente, /throw new Error\(data\?\.error \|\| "Error creando proveedor"\)/,
    '🔴 la mitad A ha cambiado. Este control compara ANTES contra DESPUÉS y necesita el ANTES.');

  // Y ésta es la cadena que llegaba a la pantalla, ejecutada:
  const data = { ok: false, error: 'name_duplicate' };
  const e = new Error(data?.error || 'Error creando proveedor.');
  assert.equal(e.message || 'Error creando proveedor.', 'name_duplicate',
    '🔴 el identificador ya no gana al respaldo; entonces el defecto no era éste.');
});

test('SCRUM-644 · 🔴 DESPUÉS: sale el TEXTO APROBADO, no el identificador', () => {
  // SCRUM-1124 (comentario 17002, firma delegada del orquestador): el texto de `name_duplicate`
  // quedó firmado. Consta en `docs/microcopy/2026-09-25-SCRUM-1124-proveedor-duplicado.md`.
  const win = cargarProvidersView();
  assert.equal(typeof win.mensajeDeErrorProveedor, 'function',
    '🔴 `providersView` no expone su traductor: el control no puede ejecutarlo.');

  const salida = win.mensajeDeErrorProveedor('name_duplicate', 'Error creando proveedor.');
  assert.equal(salida, 'Ya tienes un proveedor con ese nombre',
    `🔴 el texto aprobado ha cambiado, sale «${salida}».`);
  assert.equal(salida.includes('name_duplicate'), false,
    `🔴 el identificador sigue llegando a la pantalla: «${salida}»`);
});

test('SCRUM-644 · un código SIN mapear TODAVÍA cae al marcador de último recurso', () => {
  // El respaldo genérico existe: sin él, un código inesperado sin mensaje en castellano se
  // quedaría sin nada que pintar.
  const win = cargarProvidersView();
  const salida = win.mensajeDeErrorProveedor('un_codigo_nuevo_sin_mapear', '');
  assert.ok(salida.startsWith(MARCADOR),
    `🔴 un código sin mapear y sin respaldo ya no cae al marcador de último recurso: «${salida}».`);
});

test('SCRUM-644 · un código SIN mapear cae al respaldo en castellano, no al identificador', () => {
  const win = cargarProvidersView();
  const salida = win.mensajeDeErrorProveedor('empty_update', 'Error actualizando proveedor.');
  assert.equal(salida, 'Error actualizando proveedor.',
    `🔴 un código sin mapear no cae al respaldo: «${salida}»`);
  // Y una frase de verdad pasa entera: no se pisa lo que ya estaba bien escrito.
  assert.equal(win.mensajeDeErrorProveedor('No se pudo conectar', 'x'), 'No se pudo conectar');
});

test('SCRUM-644 · `provider_in_use` conserva su texto EXACTO: se mudó, no se reescribió', () => {
  const win = cargarProvidersView();
  assert.equal(
    win.mensajeDeErrorProveedor('provider_in_use', 'Error borrando proveedor.'),
    'No se puede borrar el proveedor porque está asignado a uno o más productos.',
    '🔴 el texto que ya existía ha cambiado. Mudarlo al mapa no autoriza a reescribirlo (regla 30).');
});

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// LA LECCIÓN DE SCRUM-575: SE CUENTAN MARCAS, NO RÓTULOS
// ═══════════════════════════════════════════════════════════════════════════════════════════════

test('SCRUM-644 · 🔴 el censo de marcadores cuenta MARCAS, no el literal', () => {
  // Si se contara el literal `[PENDIENTE microcopy oficial]`, este fichero sumaría UNO —la
  // constante— aunque lleve varias superficies marcadas. Es el defecto de SCRUM-575: otro ticket
  // reutiliza la constante, el censo no sube, y entra una pantalla sin firmar en silencio.
  const fuente = leer('public/dashboard/js/providersView.js');
  const literales = fuente.split(MARCADOR).length - 1;
  const usos = fuente.split('PRV_MARCADOR_MICROCOPY').length - 1;
  assert.equal(literales, 1, '🔴 el marcador se ha escrito a mano más de una vez.');
  assert.ok(usos > literales,
    `🔴 SUELO: sólo ${usos} referencias a la constante. Si contar el literal diera lo mismo que\n`
    + '  contar las marcas, este test no estaría midiendo la diferencia que denuncia.');
});

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// CONTROL NEGATIVO: LO QUE NO SE PUEDE ROMPER
// ═══════════════════════════════════════════════════════════════════════════════════════════════

test('SCRUM-644 · 🔴 las rutas MASIVAS siguen tragándose el P2002 (idempotencia de ONBOARD-2)', () => {
  // `POST /load-catalog` y `POST /import` ignoran el duplicado A PROPÓSITO: se pueden relanzar sin
  // romper nada. Si empezaran a devolver 409, esto no sería un arreglo: sería romper una decisión.
  const rutas = leer('src/modules/products/app/routes/products.routes.ts');
  assert.equal(rutas.split("if (e?.code !== 'P2002') throw e").length - 1, 2,
    '🔴 las dos rutas masivas ya no ignoran el P2002. Eso rompe la idempotencia de ONBOARD-2.');
  // Y las SINGULARES sí lo traducen: es la distinción que hace que lo de arriba no sea un descuido.
  assert.ok(rutas.includes("error: 'name_duplicate'"),
    '🔴 las rutas singulares han dejado de devolver `name_duplicate`.');
});

test('SCRUM-644 · las dos listas del censo se escriben A MANO (criterio de SCRUM-645)', () => {
  // Si el censo dedujera los pintores o los traductores, un caso nuevo entraría solo: se daría por
  // bueno sin que nadie lo decidiera, o quedaría fuera sin que nadie se enterara.
  const modulo = leer('tests/_censo-mensaje-crudo.mjs');
  assert.match(modulo, /export const PINTORES = Object\.freeze\(\[/, '🔴 los pintores ya no se declaran.');
  assert.match(modulo, /export const TRADUCTORES = Object\.freeze\(\[/, '🔴 los traductores ya no se declaran.');
  assert.ok(PINTORES.length >= 2 && TRADUCTORES.length >= 2, '🔴 alguna lista se ha vaciado.');
  assert.equal(/import[^\n]*from '\.\.\/public/.test(modulo), false,
    '🔴 el censo ha empezado a importar del código que vigila. Entonces hereda la lista de quien\n'
    + '  emite y el trinquete queda inerte — es justo lo que SCRUM-645 cerró en la puerta.');
});
