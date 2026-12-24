// tests/scrum702-suelo-misma-poblacion.test.mjs — SCRUM-702
//
// ═════════════════════════════════════════════════════════════════════════════════════════
// EL SUELO CANTÓ «HA PERDIDO 9 TESTS» Y NO FALTABA NI UNO — qué era en realidad
//
// ── 🔴 LO PRIMERO, PORQUE CAMBIA EL DIAGNÓSTICO: NO ERA EL SISTEMA OPERATIVO ─────────────
//
// La sospecha de partida era que Windows y Ubuntu cuentan distinto. **Medido, no es así.** Dos
// árboles, los dos entornos, el número que el guard lee (`# tests` del TAP):
//
//     c71635ce   local (Windows) 4812   ·   CI (Ubuntu) 4812
//     4e9e114d   local (Windows) 4928   ·   CI (Ubuntu) 4928   ← y NOMBRE A NOMBRE idénticos
//
// El TAP del CI se sacó del artefacto `tanda-tap` de esos mismos commits. Lo que **sí** difiere
// entre los dos entornos es `# skipped` (84 en local, 74 en el CI: allí hay bases de datos que
// aquí no) y algún `# fail`. Pero `# skipped` no entra en `# tests`, que es lo que se compara.
//
// ── ✅ SCRUM-708 (8-sep-2026) · Y ESO YA NO SE APOYA SÓLO EN DOS ÁRBOLES ─────────────────
// Este ticket dejó declarado un hueco encima de la refutación de arriba: **se sostiene en dos
// árboles, y un tercero podría comportarse distinto.** Cerrado, y sin necesitar un tercer
// sistema operativo, porque la propiedad tiene CAUSA y la causa se mide desde cualquier máquina:
//
//   🔒 `# tests` sólo puede cambiar entre entornos si una lectura del entorno decide que un test
//      SE REGISTRE. Un `skip` no vale: un test saltado se registra igual y suma en `# tests`
//      —por eso `# skipped` va aparte—, así que saltar más o menos cosas no mueve el número.
//
// Medido por AST sobre los **1.009 `.mjs` de `tests/` y `scripts/`** —`if`, ternario y `&&`, y
// siguiendo también las variables que nacen del entorno—: **0 ficheros condicionan el registro de
// un test al entorno.** Con control positivo del instrumento: un cebo `if (process.env.CI) test(…)`
// sí sale, así que el cero no es ceguera.
//
// ⚠️ Y el caso que quedaba fuera de ese barrido —un fichero que REVIENTE al cargar en otro SO, y
// que por tanto no registre nada— **lo caza el detector de mudos de este mismo fichero**: `node
// --test` emite `not ok N - fichero.test.mjs`, que es exactamente su patrón. No hace falta el
// tercer árbol para saberlo; haría falta para el registro DINÁMICO sobre una colección que
// dependiera del entorno, que no se ha encontrado ninguno pero tampoco se ha barrido como tal.
//
// ── LO QUE ERA: EL ÁRBOL, NO LA MÁQUINA ─────────────────────────────────────────────────
//
// El suelo se DECLARA en un commit y se EVALÚA en otro, y `main` se mueve deprisa. Medido sobre
// los artefactos del CI de la noche del 2-sep-2026:
//
//     22:19  cc67773b  main       4805
//     22:30  c71635ce  scrum-694  4812      ← una rama con SUS tests dentro
//     22:33  21a1920b  main       4812
//     22:42  1ef99272  main       4832
//     22:58  b1ae3fd9  main       4841      ← 36 tests en cuarenta minutos
//
// Y la prueba con nombre: el commit `deeb89a9` (rama `scrum-697`) declaró `SUELO_TESTS = 4814`
// mientras **su propio CI medía 4805**. Cualquier rama hermana que no tuviera esos tests quedaba
// nueve por debajo sin haber perdido nada. Por eso es la primera vez que canta: 4766 y 4798 no
// estaban mejor medidos, estaban más flojos.
//
// ── EL ARREGLO: MIRAR EL DEFECTO, NO SU SOMBRA ──────────────────────────────────────────
//
// El total es un INDICIO —compara con un número declarado en otro sitio y en otro momento—. El
// defecto que SCRUM-672 persigue, en cambio, deja una firma EXACTA en el mismo TAP que se está
// evaluando: cuando un fichero de `tests/` carga y no registra ni un test, `node --test` emite
// una entrada con el NOMBRE DEL FICHERO. Y la emite **en verde**.
//
// Eso es «la misma población» de verdad: sale del TAP que se juzga, así que no puede
// equivocarse por haberse medido sobre otro árbol.
// ═════════════════════════════════════════════════════════════════════════════════════════
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { soloCodigo } from './_solo-codigo.mjs';
import { ficherosMudosDelTap, veredictoDelSuelo, SALIDA_POR_DEBAJO } from '../scripts/_suelo-de-la-tanda.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Un TAP sano, con la forma que emite `node --test`. */
const TAP_SANO = [
  'TAP version 13',
  '# Subtest: hace lo que dice',
  'ok 1 - hace lo que dice',
  '# Subtest: y lo otro',
  'ok 2 - y lo otro',
  '1..2',
  '# tests 2',
  '# pass 2',
  '# fail 0',
].join('\n');

/**
 * El MISMO TAP con un fichero mudo. La línea `ok 3 - b.test.mjs` no está inventada: es
 * literalmente lo que emitió `node --test` en el laboratorio con un fichero que cargaba bien y
 * no registraba nada.
 */
const TAP_CON_MUDO = [
  'TAP version 13',
  '# Subtest: hace lo que dice',
  'ok 1 - hace lo que dice',
  '# Subtest: y lo otro',
  'ok 2 - y lo otro',
  '# Subtest: b.test.mjs',
  'ok 3 - b.test.mjs',
  '1..3',
  '# tests 3',
  '# pass 3',
  '# fail 0',
].join('\n');

// ═════════════════════════════════════════════════════════════════════════════════════════
// 🔴 EL DETECTOR DEL FICHERO MUDO — el defecto visto, no deducido del recuento
// ═════════════════════════════════════════════════════════════════════════════════════════

test('SCRUM-702 · 🔴 CONTROL POSITIVO: un fichero que no registra tests se caza por su nombre', () => {
  assert.deepEqual(ficherosMudosDelTap(TAP_CON_MUDO), ['b.test.mjs'],
    '🔴 no se ve el fichero mudo en el TAP. Es el defecto que SCRUM-672 persigue y viene EN '
    + 'VERDE: sin esto sólo se notaría de refilón, por un total que además baja menos de lo que '
    + 'se ha perdido, porque la entrada del fichero suma uno.');
});

test('SCRUM-702 · 🔴 CONTROL NEGATIVO: un TAP sano no tiene ni un mudo', () => {
  // Si el detector viera mudos donde no los hay, el guard saltaría siempre y alguien lo apagaría
  // — que es como mueren los guards buenos.
  assert.deepEqual(ficherosMudosDelTap(TAP_SANO), []);
  assert.deepEqual(ficherosMudosDelTap(''), [], '🔴 inventa mudos sobre un TAP vacío');
});

test('SCRUM-702 · 🔴 y un test que HABLA de un fichero no es un fichero mudo', () => {
  // La distinción es la que decide si esto es usable: hay tests cuyo nombre MENCIONA un fichero
  // de test, y no pueden hacer saltar nada. Sólo cuenta el nombre que es EXACTAMENTE el fichero.
  const tap = [
    'ok 1 - SCRUM-694 · scrum625-formato-importe-pdf.test.mjs sigue usando el mecanismo',
    'ok 2 - repara tests/scrum419-ci-declara-lo-que-no-corre.test.mjs cuando toca',
    '# tests 2',
  ].join('\n');
  assert.deepEqual(ficherosMudosDelTap(tap), [],
    '🔴 un test que NOMBRA un fichero se está contando como fichero mudo: el guard saltaría por '
    + 'la forma de escribir un título.');
});

test('SCRUM-702 · el veredicto pone el fichero mudo POR DELANTE del recuento', () => {
  // Si mandara el margen, el mensaje acusaría al árbol de algo que está localizado y con nombre.
  const v = veredictoDelSuelo(TAP_CON_MUDO, 99999);
  assert.equal(v.ok, false);
  assert.equal(v.salida, SALIDA_POR_DEBAJO);
  assert.match(v.titulo, /NO REGISTRARON NI UN TEST/, '🔴 con un mudo delante manda el recuento');
  assert.match(v.titulo, /b\.test\.mjs/, '🔴 el mensaje no NOMBRA el fichero que se ha quedado mudo');
});

// ═════════════════════════════════════════════════════════════════════════════════════════
// 🔴 EL CONTROL QUE DECIDE: no hemos apagado el guard
// ═════════════════════════════════════════════════════════════════════════════════════════

test('SCRUM-702 · 🔴 una pérdida REAL de tests SIGUE cantando', () => {
  // Lo que este ticket viene a quitar es un falso positivo. Si de paso apagara el guard, sería
  // peor que el ruido: un test que desaparece no falla, y nadie se entera.
  const v = veredictoDelSuelo(TAP_SANO, 10);
  assert.equal(v.ok, false, '🔴 SE HA APAGADO EL GUARD: 2 tests contra un suelo de 10 y dice que bien');
  assert.equal(v.salida, SALIDA_POR_DEBAJO);
  assert.match(v.titulo, /8 TEST\(S\) POR DEBAJO/, '🔴 no dice cuántos faltan');
});

test('SCRUM-702 · 🔴 y el mensaje distingue ÁRBOL de COBERTURA', () => {
  // Hoy decía «LA TANDA HA PERDIDO 9 TESTS» cuando no se había perdido ninguno: acertaba el
  // veredicto tanto como el diagnóstico, o sea nada. Un guard puede acertar y mentir en el
  // porqué, y quien lo lee actúa sobre el porqué.
  const v = veredictoDelSuelo(TAP_SANO, 10);
  assert.match(v.detalle, /DESCARTA QUE SEA OTRO ÁRBOL/,
    '🔴 el mensaje no ofrece la causa que de verdad se midió: el suelo declarado sobre otro árbol.');
  assert.match(v.detalle, /mezcla `main`/,
    '🔴 no dice qué HACER en el caso más probable, que es una rama salida de un main anterior.');
  assert.equal(/HA PERDIDO \d+ TEST/.test(v.titulo), false,
    '🔴 el título vuelve a AFIRMAR una pérdida que no ha comprobado. Por debajo del suelo es un '
    + 'indicio; el que afirma es el de los ficheros mudos.');
});

test('SCRUM-702 · CONTROL NEGATIVO: por encima del suelo y sin mudos, no dice nada', () => {
  const v = veredictoDelSuelo(TAP_SANO, 2);
  assert.equal(v.ok, true);
  assert.deepEqual(v.mudos, []);
});

// ═════════════════════════════════════════════════════════════════════════════════════════
// 🔴 EL CENSO: cuántas comprobaciones más dependen del entorno
// ═════════════════════════════════════════════════════════════════════════════════════════
//
// Aparecieron dos sin buscarlas —el suelo y `scrum480`—, y dos encontradas por accidente casi
// nunca son dos. Medido el 3-sep-2026 sobre el CÓDIGO (no sobre los comentarios, que hablan de
// esto a menudo): 11 ficheros de `tests/` y `scripts/` leen una señal del entorno.
//
// De los que están en `tests/`, sólo UNO cambia el veredicto según dónde corra —`scrum480`, y lo
// declara y lo razona—. Los demás normalizan rutas por plataforma o, en `scripts/`, deciden si
// imprimir una anotación de GitHub. El tope no dice «esto está mal»: dice que la próxima que
// entre se vea.

/**
 * Medido el 3-sep-2026. Este número BAJA con motivo; si sube, hay que mirar la nueva.
 *
 * **12 desde el 4-sep-2026 (SCRUM-727)**, y la nueva se declara aquí como pide el mensaje de
 * fallo: `tests/scrum727-constancia-del-vigia.test.mjs` **FIJA** `GITHUB_ACTIONS` en el entorno del
 * subproceso que arranca, en vez de leerlo. Es lo contrario del defecto que este tope vigila —
 * ponerlo a mano hace que el vigía recorra el MISMO camino en CI y en el portátil, anotación
 * incluida; heredarlo habría dado dos comportamientos y un verde que no significa lo mismo en cada
 * sitio. No condiciona ningún aserto.
 *
 * **13 desde el 6-sep-2026 (SCRUM-765)**, y la nueva se declara aquí como pide el mensaje de
 * fallo: `tests/scrum765-la-puerta-y-el-suelo.test.mjs` lee `process.platform` para pedirle a
 * `fs.symlinkSync` el tipo de enlace de DIRECTORIO que existe en cada sistema —`junction` en
 * Windows, `dir` en el resto—. **No condiciona ningún aserto: el guard exige lo mismo en las dos
 * plataformas**, y el `process.platform` está justo para eso. Nace de lo contrario: la primera
 * versión de ese guard llevaba pares `argv[1]`/`import.meta.url` CONGELADOS de una sonda de
 * Windows, pasaba aquí y **caía en el CI de Linux**. Ahora arranca procesos de verdad en la
 * plataforma en la que corre, y esta línea es lo único que hace falta para que el caso del enlace
 * —el defecto que destapó CI— se pueda PROBAR en las dos en vez de saltarse en una.
 */
// 🔴 SCRUM-716c (8-sep-2026) · SUBE A 14, y se dice qué hace la nueva.
//
// `tests/scrum716c-la-memoria-del-vigia.test.mjs` **NEUTRALIZA** `GITHUB_ACTIONS` en el
// entorno del hijo (`GITHUB_ACTIONS: ''`) antes de ejecutar el vigía. No es una lectura para
// decidir: es lo contrario — es para que el vigía recorra EL MISMO camino en CI y en el
// portátil. Heredarla haría que en CI emitiera sus anotaciones `::error` y el test midiera
// una cosa distinta en cada sitio, que es exactamente lo que este guard existe para impedir.
// Es la misma decisión, y por el mismo motivo, que ya tomó `scrum727-constancia-del-vigia`.
// 🔴 SCRUM-708 (8-sep-2026) · SUBE A 15, y NO por un fichero nuevo: por uno que YA ESTABA y el
// censo no veía. Medido sobre `origin/main` = f1c84a8a: el censo veía 14 de 14, justo en su
// propio tope, y se le escapaba `tests/_banco-camino-real.mjs:125`:
//
//     process.env.NODE_ENV = process.env.NODE_ENV || 'test';
//
// No es una lectura cualquiera. Ese banco monta la app REAL para medir PERMISOS, y NODE_ENV
// decide QUÉ app se monta: `/dev` (`app.ts:371`), `/outbox` (`app.ts:186`), el `isProd` de
// `authMiddleware.ts:80`, el modo de MercadoPago y los `throw` de `env.ts`. Con NODE_ENV puesto,
// ese banco mediría OTRA superficie — y su propia cabecera dice que eso, en un test de permisos,
// «es lo peor que puede pasar».
//
// ⚠️ HOY NO DIVERGE: ni `ci.yml` ni el arranque local fijan NODE_ENV, así que en los dos sitios
// vale `test`. Pero «hoy no diverge» y «no puede divergir» no son lo mismo, y el censo no podía
// notar la diferencia porque no miraba esa señal.
//
// 🔒 Y ÉSE ES EL PATRÓN, no el descuido: las señales están PARTIDAS para que el censo no se cace
// a sí mismo, y ese mismo cuidado es lo que deja la lista cerrada en cuatro. Lo que protege la
// lista de la autorreferencia es lo mismo que impide que crezca. El blindaje es correcto y no se
// toca; lo que se amplía es lo que MIRA.
// SCRUM-858b (17-sep-2026) · 15 → 17, y las dos lecturas nuevas son `process.platform`, ninguna
// asevera en un solo entorno:
//   · `scripts/tanda-con-veredicto.mjs` para el árbol de la tanda muda con `taskkill /T` en Windows
//     y con el grupo de procesos en POSIX: son dos mecanismos, no dos veredictos.
//   · `tests/scrum858b-la-tanda-sin-veredicto.test.mjs` busca huérfanos con `wmic` o `ps`, y salta
//     la propagación de señales en Windows (no hay señales POSIX que propagar) CON su motivo: el CI
//     de Linux la mide.
// SCRUM-1113 (25-sep-2026) · 17 → 18, A PROPÓSITO y avisando: es la subida que el autor de
// `scripts/censo-afirmaciones-de-skills.mjs` dejó escrita como «se sube avisando, no de paso», y la
// decidió el orquestador (opción ii del ticket). Ese censo lee `process.platform` para una sola
// cosa: una ruta `C:\…` en un disco que no es Windows sale NO COMPROBABLE en vez de FALSA. Antes
// salía FALSA en CI por construcción, y en Windows cambiaba según lo que hubiera instalado quien
// corría el test (la de `gh` pasó a CIERTA el 18-sep-2026 y tumbó `scrum939b` sólo en esas
// máquinas). El veredicto sigue sin ser el mismo en cada sitio, pero ahora lo DICE: fuera de
// Windows sale del lado malo con su motivo, y nunca como CIERTA. No se ha subido ningún otro tope.
// SCRUM-1091 (26-sep-2026) · 18 → 19: `tests/scrum1091-guard-cwd-posix.test.mjs` lee
// `process.platform` para decidir si sus 4 casos end-to-end pueden correr — el defecto que arregla
// (`/c/…` sin traducir en Windows) depende de `path.isAbsolute`/`resolve` NATIVOS, y este repo NO
// tiene runner Windows en CI (`ci.yml` es `ubuntu-latest`). Fuera de win32 esos 4 casos se saltan
// CON motivo declarado (no en silencio); los otros 4, deterministas con `path.win32` explícito,
// corren en cualquier host y no leen esta señal.
// SCRUM-1345 (1-oct-2026) · 19 → 20, decidido por el orquestador del equipo de Javier con el
// trinquete saltado delante: `tests/scrum976-guards-entrada-con-techo.test.mjs` lee `process.env.CI`
// y ÉSTA SÍ condiciona un aserto, como `scrum480`. Su caso ④ lanza `guards:entrada` de verdad, y el
// presupuesto de tiempo de ese comando sólo se juzga donde la carga es constante: en CI (15,4 s de
// máximo en 597 pasadas) el caso es tan estricto como antes; en local (el mismo árbol, de 10 s a más
// de 90 según los núcleos libres) un plazo agotado se DICE con `diagnostic` y no tumba la tanda. Lo
// que no cambia con el entorno: un guard en rojo cae en los dos sitios. La señal se lee por
// PRESENCIA (existe la variable, valga lo que valga), y el caso imprime SIEMPRE «presupuesto juzgado:
// SÍ / NO», también cuando juzga, para que el modo de cada pasada conste.
// SCRUM-935d (23-oct-2026, S3) · 20 → 22, las dos del mismo cambio, y una SÍ cambia el comportamiento:
//   · `scripts/meta-guard-mutaciones.mjs` lee `GITHUB_ACTIONS` en `presupuestoDelPaso` para saber si
//     corre dentro del job de CI, cuyo `timeout-minutes` lo mata sin dejarle decir nada. En CI deja de
//     EMPEZAR guards cuando se acerca a ese techo y sale CIEGO nombrando lo que no juzgó; fuera de CI
//     no hay techo y lo recorre entero. Lo que NO cambia con el entorno: lo que juzga lo juzga igual
//     en los dos sitios, y un corte nunca sale verde (va a `ciegos`, salida ≠ 0). Con `META_PRESUPUESTO_S` el corte se provoca a mano
//     en local, que es como se midió (registro de SCRUM-935d).
//   · `tests/scrum935d-el-corte-dice-lo-que-deja.test.mjs` no lee el entorno: le PASA a esa función
//     pura un `env` escrito a mano con y sin `GITHUB_ACTIONS`, para probar las dos ramas en cualquier
//     máquina. Es la decisión de `scrum727` y `scrum716c`: fijarlo, no heredarlo.
// SCRUM-1620 (29-oct-2026, S3) · 22 → 23, y la nueva NO lee el entorno: es el caso de `scrum935d`.
//   · `tests/scrum1620-el-censo-por-partes.test.mjs` le PASA a `avisoDeNoCabe` (función pura del
//     meta-guard) un `env` escrito a mano con `GITHUB_ACTIONS: 'true'`, para probar el aviso
//     `::warning … NO CABE` en cualquier máquina; y lo nombra en el `de:` de la mutación que declara
//     sobre esa línea del script. Ningún aserto depende de dónde corre. La lectura de verdad sigue
//     siendo la de `scripts/meta-guard-mutaciones.mjs`, ya contada en 935d.
// SCRUM-1792b (24-nov-2026, J6) · 23 → 24, firmado por el fundador en SCRUM-1792 c.22646 (regla 41):
// «Subir el tope a 24 (Recomendado)»; descartada «Quitar los casos de Windows». Es el caso de 1091:
//   · `tests/scrum1792-regla7-ruta-msys.test.mjs` lee `process.platform` para decidir si corren sus
//     3 casos de extremo a extremo (`git worktree remove` y `rm -r`/`rmdir /s` con la ruta `/c/…`, y
//     el control con `C:\…`) y la forma MSYS del control sin enlace. Montan una junction DE VERDAD en
//     un temporal y llaman a `evaluar()` SIN inyectarle plataforma ni sonda: son los únicos que
//     prueban que `.claude/hooks/guard-dangerous.mjs`, en su regla 7, toma por defecto la plataforma
//     y el `lstat` reales, y los que reproducen el incidente. Fuera de win32 no hay `/c/…` que
//     traducir a un disco que exista: se saltan CON motivo (el CI es `ubuntu-latest`). El grupo
//     determinista del mismo fichero inyecta la plataforma y una sonda falsa, corre en cualquier
//     host y no lee esta señal.
// SCRUM-1648b (27-nov-2026, J6) · 24 → 25, ordenado por el orquestador J en SCRUM-1648 c.22949 sobre
// la decisión del jefe c.22932; es el caso de 1792:
//   · `tests/scrum1648b-guard-dangerous-powershell-y-cwd.test.mjs` lee `process.platform` sólo para
//     saltar, con motivo, sus 5 casos de extremo a extremo con `X:\…` sin comillas, la forma MSYS y
//     una junction DE VERDAD: junction, letra de unidad y PowerShell sólo existen en win32. Su grupo
//     determinista inyecta `plataforma: 'win32'` y una sonda falsa, y corre igual en cualquier host.
// SCRUM-2082 (24-dic-2026, S5) · 25 → 26, autorizado por el fundador en la ventana del orquestador el
// 24-dic-2026 a las 03:04:21Z (transcripción ed676fd1-feb4-4658-bda2-01f4bf9fb3fc.jsonl, uuid
// d12fb58e-d4a7-4c09-bb0b-165d91d95dd1): «sube el 2082 y cambia esa prueba a 26».
//   · `scripts/_sql-despliegue.mjs` lee `process.platform` como valor por defecto de
//     `dentroDeRailway(env, plataforma)`: con `railway run` en un Windows o un Mac, el guion que aplica
//     el SQL de producción no se cree dentro de Railway y sale 2 sin conectar. No condiciona ninguna
//     aserción: `tests/scrum2005b-sql-al-desplegar.test.mjs` inyecta win32, darwin y linux, y mide lo
//     mismo en cualquier host.
const TOPE_LEEN_EL_ENTORNO = 26;

/**
 * 🔴 PARTIDAS A PROPÓSITO, para que el censo NO SE CACE A SÍ MISMO. Escritas enteras, este
 * fichero contendría TODAS las señales en su propio código y se contaría — que es el error que
 * `scrum636` documenta al revés («escrita entera para que el censo no se cace solo», porque allí
 * la trampa era la contraria). La alternativa, excluirse de la lista, es peor: dejaría este
 * fichero fuera de vigilancia para siempre.
 */
const SENALES = [
  'process.env' + '.CI',
  'GITHUB' + '_ACTIONS',
  'process' + '.platform',
  'process.env' + '.RUNNER',
  'process.env' + '.NODE_ENV',
];

function censoDeEntorno() {
  const filas = [];
  for (const dir of ['tests', 'scripts']) {
    for (const nombre of fs.readdirSync(path.join(RAIZ, dir))) {
      if (!nombre.endsWith('.mjs')) continue;
      const rel = dir + '/' + nombre;
      const codigo = soloCodigo(fs.readFileSync(path.join(RAIZ, rel), 'utf8'), nombre);
      const cuales = SENALES.filter((s) => codigo.includes(s));
      if (cuales.length) filas.push(rel + '  (' + cuales.join(', ') + ')');
    }
  }
  return filas;
}

test('SCRUM-702 · 🔴 SUELO: el censo de dependencias del entorno VE las que hay', () => {
  // Un cero aquí no sería una buena noticia: sabemos de al menos dos, así que sería el detector
  // roto. «No hay» y «no supe mirar» son el mismo número con significados opuestos.
  const censo = censoDeEntorno();
  assert.ok(censo.length > 0,
    '🔴 el censo no encuentra NI UNA lectura del entorno, y hay al menos dos conocidas '
    + '(`scrum480` y `suelo-de-la-tanda`). El detector ha dejado de ver.');
  assert.ok(censo.some((f) => f.startsWith('tests/scrum480-fin-de-linea')),
    '🔴 el censo no ve `scrum480`, que es la que se encontró por accidente y sí condiciona un '
    + 'assert. Si no la ve, no está midiendo lo que dice.');
});

test('SCRUM-708 · 🔴 el censo SIGUE viendo la lectura de NODE_ENV que se le escapaba', () => {
  // El tope es un `<=`: si alguien quita `NODE_ENV` de SENALES, el censo baja de 15 a 14, cumple
  // el tope y SE QUEDA VERDE. El hallazgo se desharía solo y sin ruido. Por eso esto no mira el
  // número: mira el FICHERO, que es lo que el censo dejó de ver durante SCRUM-702 entero.
  const censo = censoDeEntorno();
  assert.ok(censo.some((f) => f.startsWith('tests/_banco-camino-real.mjs')),
    '🔴 el censo ha dejado de ver `tests/_banco-camino-real.mjs`, que lee NODE_ENV y monta la app '
    + 'REAL para medir permisos. NODE_ENV decide QUÉ app se monta (/dev, /outbox, el isProd de '
    + 'authMiddleware, MercadoPago, los throw de env.ts). Si esta señal se ha quitado de SENALES, '
    + 'el censo vuelve a 14, cumple el tope y no dice nada: ése es el defecto que SCRUM-708 midió.'
    + '\n  ' + censo.join('\n  '));
});

test('SCRUM-702 · 🔴 no entra NINGUNA dependencia del entorno nueva sin declararla', () => {
  const censo = censoDeEntorno();
  assert.ok(censo.length <= TOPE_LEEN_EL_ENTORNO,
    '🔴 hay ' + censo.length + ' ficheros leyendo una señal del entorno y el tope es '
    + TOPE_LEEN_EL_ENTORNO + '. Una comprobación que sólo asevera en un entorno no se comprueba '
    + 'en el otro, y eso no se ve en ningún verde. Si la nueva es legítima, sube el tope EN EL '
    + 'MISMO COMMIT y di qué hace.\n  ' + censo.join('\n  '));
});
