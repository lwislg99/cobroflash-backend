// tests/scrum755-el-contador-que-cuadro-solo.test.mjs — SCRUM-755
//
// ═════════════════════════════════════════════════════════════════════════════════════════
// UN CONTADOR QUE PUEDE DESINCRONIZARSE Y VOLVER A CUADRAR SOLO NO ES UN CONTADOR
//
// ── LO QUE PASÓ ─────────────────────────────────────────────────────────────────────────
// `INV_SIN_APROBAR` valía 1. SCRUM-648 fase B estrenó su ranura de microcopy SIN SUBIRLO, así
// que durante un día el contador DECÍA 1 HABIENDO 2. Al firmarse aquel rótulo y retirarse su
// marcador, volvió a haber 1 — y el contador quedó correcto **solo**.
//
// 🔴 EL FINAL FELIZ ES EL PROBLEMA: nunca detectó nada. Estuvo equivocado un día y volvió a
// acertar por coincidencia. Si nadie hubiera firmado, seguiría diciendo 1 con 2 marcadores en
// pantalla y NADA lo habría dicho.
//
// ── ¿SE PODÍA DERIVAR EN VEZ DE RECORDARSE? NO, Y ESTÁ MEDIDO ───────────────────────────
// Era la primera pregunta, y la respuesta honesta es que no, por dos motivos MEDIDOS y no
// razonados:
//
//   1. **Son unidades distintas.** El contador cuenta RANURAS (textos pendientes de firma); el
//      árbol da SITIOS DE LLAMADA. `quotesView.js` pinta el mismo rótulo pendiente en varias
//      líneas y su contador dice **una** ranura, correctamente. En `productsView.js` pasa lo
//      mismo con su respaldo. Derivar el contador de los sitios daría otro número y ROMPERÍA
//      lo que hoy está bien. El desglose por fichero, con su hora, está en el censo de abajo.
//   2. **Hay ranuras SIN marcador en pantalla**, por decisión de cada ticket
//      (`filtroClientes.js` declara 7 y no pinta ninguno; `jobDetailView.js`, 2 y ninguno).
//      Eso no está en el árbol: no hay nada que leer.
//
// Así que el contador se queda, y lo que se construye es lo de la obligación 2: que ESTRENAR
// UNA RANURA CON MARCADOR sin decirlo ponga algo en rojo. Antes no ponía nada — está medido
// abajo, en el ticket, con la suite entera en verde tras inyectar una ranura nueva.
//
// ── QUÉ CUBRE Y QUÉ NO ──────────────────────────────────────────────────────────────────
// ✅ Cubre: cualquier ranura NUEVA que pinte el marcador, en CUALQUIER fichero del panel —
//    también en los que no declaran contador ninguno, que son la mayoría de los que lo pintan.
// 🔴 NO cubre: una ranura pendiente que nazca SIN marcador. Eso es una decisión de ticket que
//    no deja rastro mecánico, y decir lo contrario sería vender cobertura que no existe.
// ═════════════════════════════════════════════════════════════════════════════════════════
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url'; // NUNCA `new URL().pathname`: no decodifica (SCRUM-730)

import { ranurasDelPanel, ranurasDe, contadoresDe, MARCA } from './_ranuras-con-marcador.mjs';
import { marcadoresDeclarados } from './_marcadores-declarados.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const JS = path.join(RAIZ, 'public/dashboard/js');

/**
 * EL CENSO CONGELADO — medido el 7-sep-2026 contra `origin/main` = 349350c8.
 *
 * Por FICHERO y cantidad de SITIOS, igual que el censo de SCRUM-243: anclar a `fichero:línea`
 * pondría esto en rojo cada vez que alguien añade un import diez líneas más arriba, y un guard
 * que grita sin motivo se acaba puenteando igual que uno que no grita nunca.
 *
 * Este número NO es el contador de nadie: es lo que el árbol pinta. Cuando cambie —arriba o
 * abajo— hay que tocarlo A MANO, y ahí es donde alguien se acuerda de mirar el `*_SIN_APROBAR`
 * del fichero. Ése es todo el mecanismo: convertir «nadie se enteró» en «alguien lo afirmó».
 */
const CENSO_DE_SITIOS = {
  // 🔴 SCRUM-1124 (25-sep-2026) · `albaranDesdePresupuestoModal.js` SALE (tenía 6): el
  // orquestador firmó los seis textos por delegación del fundador (comentario 17002). Consta en
  // `docs/microcopy/2026-09-25-SCRUM-1124-buscador-albaran-presupuesto.md`. Entrada BORRADA, no
  // puesta a 0.
  // 🔴 SCRUM-597 · 8-sep-2026 · `documentoAsignados.js` SALE: el fundador firmó los cinco
  // rótulos («me parecen genial los rótulos»), registrados en
  // `docs/microcopy/2026-09-08-SCRUM-597-quien-lleva-el-documento.md`. La entrada se BORRA, no
  // se pone a 0 (SCRUM-424 / SCRUM-405): `censoActual()` sólo lista ficheros CON marcadores, y
  // el trinquete APRIETA. Un marcador censado sigue en pantalla; uno firmado desaparece.
  // 🔴 SCRUM-722 · 7-sep-2026 · `atajoNuevo.js` SALE: el fundador firmó «Nuevo albarán». La
  // entrada se borra, no se pone a 0. 29 → 28 sitios.
  //
  // ⚠️ Y DE PASO, LO QUE ESTE FICHERO VINO A EVITAR ESTUVO A PUNTO DE REPETIRSE: ese marcador
  // llevaba TRES DÍAS en pantalla y lo encontró de rebote un barrido que medía otra cosa. Este
  // censo lo tenía contado —hacía su trabajo—, pero contar no es avisar: mientras el número
  // cuadre, nadie mira si lo que cuenta está delante de un cliente. Ese eje lo cubre desde hoy
  // `guard:marcadores-en-pantalla` (SCRUM-722), que mide el DOM renderizado y no el árbol.
  // 🔴 SCRUM-1041 · 22-sep-2026 · `exportView.js` SALE (tenía 2: las dos apariciones EXACTAS de
  // `[PENDIENTE microcopy oficial]`, líneas 87 y 100 — las otras dos, `[PENDIENTE]` corto en
  // 90 y 94, no casaban con `MARCA` y por eso nunca contaron aquí). Firmados por el orquestador
  // por delegación del fundador (com. 16306 de SCRUM-1041). La entrada se BORRA, no se pone a 0
  // (SCRUM-424 / SCRUM-405). 26 → 24 sitios.
  // 🔴 SCRUM-1040 · 22-sep-2026 · `facturasRecibidasView.js` ENTRA con 1, A CONCIENCIA: 24 → 25.
  // Pantalla nueva, mismo patrón que `libroRegistroView.js` — título, rótulo interno, estado
  // vacío y aviso de descuadre salen de una sola constante `MARCADOR` (vía `rotulo()`), así que
  // aprobar el copy los apaga de golpe. El rótulo de la BARRA no cuenta aquí: SCRUM-420 §④ le
  // prohíbe llevar marcador, así que sale como texto plano desde que nace.
  // 🔴 SCRUM-1388 (2-oct-2026) · `facturasRecibidasView.js` SALE (tenía 1): el fundador firmó el
  // 1-oct-2026 título, error de carga, vacío y descuadre, y la constante `MARCADOR` se retiró entera
  // con su `rotulo()`. Consta en `docs/microcopy/2026-10-01-SCRUM-1388-facturas-recibidas.md`.
  // Entrada BORRADA, no puesta a 0.
  // 🔴 SCRUM-1124 (25-sep-2026) · `invoicesView.js` SALE (tenía 1): el orquestador firmó
  // «Estado no reconocido: ${codigo}» por delegación del fundador (comentario 17002). Consta en
  // `docs/microcopy/2026-09-25-SCRUM-1124-estado-cobro-sin-mapear.md`. Entrada BORRADA.
  // 🔴 SCRUM-1041 (24-dic-2026) · `libroRegistroView.js` SALE (tenía 1): el fundador autorizó por
  // escrito los cinco avisos y la constante `MARCADOR` se retiró entera con su `rotulo()`. Consta en
  // `docs/microcopy/2026-12-24-SCRUM-1041-avisos-del-libro.md`. Entrada BORRADA. 9 → 8 sitios.
  // 🔴 SCRUM-1124 (25-sep-2026) · `parteDetailView.js` SALE (tenía 1): la constante `var M` que
  // sostenía las últimas seis ranuras estaba huérfana desde su propia firma
  // (`docs/microcopy/2026-09-04-SCRUM-720-los-diez-que-faltaban.md`) por un cierre de ticket
  // incompleto; retirada al comprobarlo. Entrada BORRADA.
  // 🔴 SCRUM-631b (26-sep-2026) · `productsView.js` BAJA de 3 a 2: `PV_NOMBRE_ACTIVO_DUPLICADO`
  // quedó firmado (SCRUM-631 comentario 17180; `docs/microcopy/2026-09-26-SCRUM-631-nombre-activo-
  // duplicado.md`) y perdió su concatenación con `PV_MARCADOR_MICROCOPY`. Quedan los DOS respaldos
  // de último recurso (`mensajeDeErrorCatalogo`, líneas 130 y 132), sin literal propio fuera de su
  // declaración — mismo reparto que `providersView.js`, justo debajo.
  'productsView.js': 2,
  // 🔴 SCRUM-1124 (25-sep-2026) · `providersView.js` BAJA de 3 a 2: `name_duplicate` quedó
  // firmado (comentario 17002; `docs/microcopy/2026-09-25-SCRUM-1124-proveedor-duplicado.md`).
  // Quedan los DOS respaldos de último recurso (`PRV_MARCADOR_MICROCOPY`, sin literal propio
  // fuera de su declaración). La entrada NO se borra: sigue pintando 2 sitios por constante.
  'providersView.js': 2,
  // 🔴 SCRUM-632 · 8-sep-2026 · `quotesView.js` SUBE de 3 a 4, y a conciencia.
  //
  // Entra el rótulo del campo de DESCRIPCIÓN DE LA LÍNEA. El mecanismo no existe sin él: la
  // línea gana un dato nuevo —distinto de la descripción del PRODUCTO, decisión del fundador del
  // 8-sep-2026— y un campo sin rótulo no se puede usar; quien lo abra no sabría si escribe la
  // del catálogo o la del documento, que es justo la confusión que el ticket cierra.
  //
  // Sale de UNA sola constante, `MARCA_DESC_LINEA`, así que la firma lo apaga de golpe. El día
  // que llegue, este número BAJA a 3 — no se borra la entrada, porque quedan otros marcadores
  // en el fichero (SCRUM-424 / SCRUM-405: la entrada sólo se borra cuando no queda ninguno).
  //
  // 🔴 SCRUM-915k · 21-sep-2026 · `quotesView.js` SALE: el fundador firmó sus cuatro textos
  // (SCRUM-915, comentario 15868, 18-sep-2026) y los marcadores se retiraron en el mismo commit. La
  // entrada se BORRA, no se pone a 0. Total: 30 → 26 sitios (21-sep-2026, medido por este test, no
  // restado). Registro de la firma: `docs/microcopy/2026-09-21-SCRUM-915-marcadores-firmados.md`.
  'settingsView.js': 2,
  // SCRUM-576 (CONT-03) · 4 → 6 y de vuelta a 4. El campo «Empresa» del lado Persona entró con
  // sus dos ranuras marcadas (rótulo y opción de «ninguna») el 7-sep-2026, y el fundador **firmó
  // los dos textos esa misma noche**: «Empresa» y «Sin empresa». Salen ya sin marca.
  //
  // 🔴 EL NÚMERO BAJA A 4, NO A 0, Y LA ENTRADA SE QUEDA — que es la diferencia que importa. Las
  // cuatro que quedan son de SCRUM-574 y **no están firmadas**: la pregunta «Este contacto es»,
  // sus dos etiquetas, y las dos posiciones donde `MARCADOR` se expone. Borrar la entrada aquí
  // (precedente SCRUM-424/405) diría «este fichero ya no tiene nada que vigilar», y es falso.
  //
  // El censo de SCRUM-402 no se mueve —sigue en 1— y tampoco se movió al añadirlas: cuenta
  // LITERALES por AST, y el único literal de este fichero es la declaración de `MARCADOR`. Ése
  // es exactamente el hueco que este contador existe para tapar.
  // 🔴 SCRUM-530 · 15-sep-2026 · `reportsView.js` ENTRÓ con 1 sitio: 29 → 30. La tarjeta de
  // WhatsApp pasaba a decir que no puede pronunciarse cuando la muestra de 7 días no llega al
  // mínimo, en vez de callarse.
  //
  // 🔴 SCRUM-1124 (25-sep-2026) · `reportsView.js` SALE: el orquestador firmó «Aún no hay
  // suficientes envíos para calcular esto: ${sample} de ${minimo} en los últimos 7 días.» por
  // delegación del fundador (comentario 17002). Consta en
  // `docs/microcopy/2026-09-25-SCRUM-1124-muestra-insuficiente-whatsapp.md`. Entrada BORRADA.
  //
  // 🔴 SCRUM-1124 (25-sep-2026) · `switchFormaJuridica.js` SALE (tenía 4): los tres rótulos del
  // switch —pregunta, «Empresa», «Persona»— quedaron firmados por delegación del fundador
  // (comentario 17002). Consta en
  // `docs/microcopy/2026-09-25-SCRUM-1124-switch-forma-juridica.md`. La constante `MARCADOR` se
  // retiró entera. Entrada BORRADA, no puesta a 0.
  'tipoDestinatarioPendiente.js': 2,
};
const TOTAL_DE_SITIOS = Object.values(CENSO_DE_SITIOS).reduce((t, n) => t + n, 0);

/**
 * LOS QUE PINTAN Y NO CUENTAN — y **por qué**, que es la mitad que faltaba.
 *
 * Un hueco sin motivo escrito se lee como un olvido, y alguien lo «arregla» mañana inventando
 * contadores. Éstos NO son olvidos: **los siete están en el censo de `SCRUM-402`**, comprobado
 * mecánicamente abajo leyendo SUS claves, y cada uno tiene además al menos un test que lo nombra
 * y habla del marcador. O sea: hay instrumento, lo que no hay es un CONTADOR — y no lo hay porque
 * un contador cuenta RANURAS, que es un juicio humano, y ninguno de estos siete lo necesita para
 * lo que ya se les vigila.
 *
 * 🔴 LO QUE SÍ LES FALTABA, y es lo que cubre este fichero: el censo de SCRUM-402 cuenta
 * LITERALES, así que en los que pintan a través de una constante su número es el de la
 * DECLARACIÓN y no se mueve al añadir usos. Ahí es donde entraba una ranura nueva sin que nadie
 * la viera, y ahí es donde muerde el censo de sitios de arriba.
 */
const PINTAN_Y_NO_CUENTAN = {
  // 🔴 SCRUM-1041 · 22-sep-2026 · `exportView.js` SALE: ya no pinta marcador (ver
  // `CENSO_DE_SITIOS` arriba). Entrada BORRADA, no puesta a 0 (SCRUM-424 / SCRUM-405).
  // 🔴 SCRUM-1388 · 2-oct-2026 · `facturasRecibidasView.js` SALE: ya no pinta marcador (ver
  // `CENSO_DE_SITIOS` arriba). Entrada BORRADA.
  // 🔴 SCRUM-1041 · 24-dic-2026 · `libroRegistroView.js` SALE: ya no pinta marcador (ver
  // `CENSO_DE_SITIOS` arriba). Entrada BORRADA.
  'providersView.js': 'mensajes de error y respaldo de último recurso; `scrum644-trinquete-mensaje-crudo` los vigila',
  'settingsView.js': 'rótulo del modo de emisión, cubierto por `scrum298-modo-visible`',
  'tipoDestinatarioPendiente.js': 'el aviso entero es la ranura; `scrum615` y `scrum622` la sujetan',
};
// 🔴 SCRUM-1124 (25-sep-2026) · SALEN de aquí `parteDetailView.js`, `reportsView.js` y
// `switchFormaJuridica.js`: sus rótulos quedaron firmados (comentario 17002) y ya no pintan
// ningún marcador — `ranurasDelPanel` no los lista, así que tampoco tienen sitio en este dict.

/**
 * EL OTRO LADO DEL HUECO, y es el que decide la recomendación: ficheros que DECLARAN ranuras
 * pendientes y NO pintan ni un marcador. Un contador por fichero es el ÚNICO instrumento posible
 * aquí, porque en el árbol no hay nada que leer — y por eso los contadores no sobran: hacen falta
 * exactamente donde el árbol se queda mudo, y no donde ya habla.
 */
const CUENTAN_Y_NO_PINTAN = ['customersView.js', 'filtroClientes.js', 'jobDetailView.js', 'quoteDireccionObra.js'];

/**
 * Lo que tumba a este guard. Las dos ESTRENAN UNA RANURA sin tocar ningún contador, que es
 * exactamente lo que pasó en SCRUM-648 fase B y lo que hoy no ponía nada en rojo.
 * El campo `a` va como literal único, sin concatenar, para que el meta-guard pueda leerlo.
 */
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // 🔴 POR LA CONSTANTE, y ahí está la grieta que este guard cubre y el trinquete de SCRUM-402
    // no: aquél cuenta LITERALES por AST —lo dice él mismo— y el único literal de este fichero es
    // la DECLARACIÓN de `PV_MARCADOR_MICROCOPY`, que no se mueve por añadirle usos. Medido: con
    // esta mutación SCRUM-402 se queda VERDE. Es la forma exacta del incidente de SCRUM-648 B.
    //
    // 🔄 SCRUM-1124 · este ejemplo vivía en `invoicesView.js` (`INV_SIN_APROBAR`), retirado al
    // firmarse su rótulo. Se pasa a `productsView.js` (`PV_SIN_APROBAR`), que sigue sin firmar
    // del todo (`PV_NOMBRE_DUPLICADO` espera al fundador). 🔄 26-sep-2026 (SCRUM-631 comentario
    // 17180): el número bajó de 2 a 1 al firmarse `PV_NOMBRE_ACTIVO_DUPLICADO`; la diana de esta
    // mutación se actualiza con él, o deja de encontrarse en el árbol real.
    fichero: 'public/dashboard/js/productsView.js',
    de: 'const PV_SIN_APROBAR = 1;',
    a: 'const PV_SIN_APROBAR = 1;\nconst PV_ROTULO_NUEVO = PV_MARCADOR_MICROCOPY + \' nuevo\';',
    cae: 'SCRUM-755 · 🔴 EL ÁRBOL PINTA MÁS MARCADORES DE LOS DECLARADOS',
  },
  {
    fichero: 'public/dashboard/js/homeView.js',
    de: 'async function renderHomeView',
    a: 'const HOME_RANURA_NUEVA = \'[PENDIENTE microcopy oficial] rótulo nuevo\';\nasync function renderHomeView',
    cae: 'SCRUM-755 · 🔴 UN FICHERO NUEVO EMPIEZA A PINTAR MARCADOR',
  },
];

test('SCRUM-755 · SUELO: el lector VE los marcadores que hay (si no, el cero de abajo no vale)', () => {
  const panel = ranurasDelPanel(RAIZ);
  const total = Object.values(panel).reduce((t, s) => t + s.length, 0);
  // 🔴 SCRUM-1124 (25-sep-2026) · el suelo BAJA de 20 a 8: siete ficheros salieron del panel al
  // firmarse sus textos (comentario 17002) y el total real pasó de ~30 a 11 (CENSO_DE_SITIOS).
  // Un suelo de alcance se escribe a mano a propósito (SCRUM-377) y éste bajó porque la POBLACIÓN
  // bajó de verdad, medido, no porque el instrumento dejara de ver.
  assert.ok(total >= 8,
    `el lector sólo encuentra ${total} sitios con marcador en todo el panel. ` +
    'Un número bajo aquí no es una buena noticia: es un instrumento que dejó de mirar.');

  // 🔴 SCRUM-1124 · YA NO QUEDA NINGÚN SITIO «literal» EN EL ÁRBOL REAL: los siete ficheros que
  // salieron pintaban el suyo directo (sin constante) o eran el único literal de su fichero, y los
  // que quedan (`productsView.js`, `providersView.js`…) sólo pintan por constante, de último
  // recurso. Medido: `porVia.literal` real es 0 hoy. Comprobar «las DOS formas» contra el árbol ya
  // no puede depender de que alguna pantalla siga sin firmar — así que la vía «literal» se prueba
  // con un CONTROL, igual que hacen `scrum622`/`scrum748` cuando el caso real desaparece.
  const porVia = Object.values(panel).flat().reduce((a, s) => (a[s.via] = (a[s.via] || 0) + 1, a), {});
  assert.ok(porVia.constante > 0, 'el lector no ve ni un marcador puesto a través de su constante');

  const tmp = path.join(os.tmpdir(), `scrum755-control-literal-${Date.now()}.js`);
  fs.writeFileSync(tmp, `el.textContent = '${MARCA} control de la vía literal';\n`);
  try {
    const sitios = ranurasDe(tmp);
    assert.deepEqual(sitios.map((s) => s.via), ['literal'],
      'el lector ya no detecta la vía «literal» ni en un fixture construido a propósito: es el ' +
      'instrumento el que se quedó ciego, no que hayan desaparecido los literales.');
  } finally {
    fs.rmSync(tmp, { force: true });
  }
});

/**
 * ── POR QUÉ SON DOS TESTS Y NO UNO ──────────────────────────────────────────────────────────
 * Eran uno solo, «EL QUE DECIDE», y mis dos `MUTACIONES_QUE_ME_TUMBAN` nombraban dos tests que
 * NO EXISTÍAN. El meta-guard no lo contó como mudo —eso acusaría al guard— sino como **CIEGO**:
 * el test que la declaración nombra no aparecía en verde en la pasada limpia, así que ni se
 * mutaba. `vivas 127 · mudas 0 · ciegas 2 · exit 2`.
 *
 * 🔴 Y NO SE ARREGLA SÓLO RENOMBRANDO LA DECLARACIÓN. Cada mutación decía medir una cosa
 * distinta —una toca un fichero YA censado, la otra estrena uno nuevo— y las dos caían en el
 * mismo test. Renombrarlas al nombre real habría dejado las dos declaraciones apuntando al mismo
 * sitio: verde, sí, pero sin distinguir qué mide cada una. Se parte por sus dos ramas, con los
 * nombres que las declaraciones ya decían.
 */
const PISTA = '\n\n  Si la ranura es LEGÍTIMA: actualiza el censo de arriba Y MIRA el `*_SIN_APROBAR`' +
  '\n  del fichero — es justo el paso que se saltó SCRUM-648 fase B y por el que el contador' +
  '\n  estuvo un día diciendo 1 habiendo 2. Si la ranura ya está firmada, el número BAJA.';

test('SCRUM-755 · 🔴 EL ÁRBOL PINTA MÁS MARCADORES DE LOS DECLARADOS', () => {
  const panel = ranurasDelPanel(RAIZ);
  const reales = Object.fromEntries(Object.entries(panel).map(([f, s]) => [f, s.length]));

  const distintos = Object.keys(CENSO_DE_SITIOS)
    .filter((f) => f in reales && reales[f] !== CENSO_DE_SITIOS[f])
    .map((f) => `${f}: censo ${CENSO_DE_SITIOS[f]} → ahora ${reales[f]} (líneas ${panel[f].map((s) => s.linea).join(', ')})`);
  assert.deepEqual(distintos, [], `🔴 EL ÁRBOL YA NO PINTA LO QUE EL CENSO DICE:\n    ${distintos.join('\n    ')}${PISTA}`);

  const total = Object.values(reales).reduce((t, n) => t + n, 0);
  assert.equal(total, TOTAL_DE_SITIOS, `el total de sitios con marcador es ${total} y el censo declara ${TOTAL_DE_SITIOS}`);
});

test('SCRUM-755 · 🔴 UN FICHERO NUEVO EMPIEZA A PINTAR MARCADOR', () => {
  const panel = ranurasDelPanel(RAIZ);
  const reales = Object.fromEntries(Object.entries(panel).map(([f, s]) => [f, s.length]));

  const nuevos = Object.keys(reales).filter((f) => !(f in CENSO_DE_SITIOS));
  assert.deepEqual(nuevos, [], `🔴 FICHEROS QUE EMPIEZAN A PINTAR MARCADOR y no estaban en el censo:\n    ${nuevos.join('\n    ')}${PISTA}`);

  // La otra mitad del trinquete: si un fichero DEJA de pintar —porque se firmó su rótulo— hay que
  // anotarlo. Un trinquete que no se aprieta cuando puede deja de ser un trinquete.
  const idos = Object.keys(CENSO_DE_SITIOS).filter((f) => !(f in reales));
  assert.deepEqual(idos, [], `🔴 FICHEROS DEL CENSO QUE YA NO PINTAN MARCADOR (¿se firmó el rótulo?):\n    ${idos.join('\n    ')}${PISTA}`);
});

test('SCRUM-755 · los que pintan y no cuentan: cada uno con su MOTIVO escrito', () => {
  const panel = ranurasDelPanel(RAIZ);
  const hoy = Object.keys(panel).filter((f) => contadoresDe(path.join(JS, f)).length === 0).sort();
  assert.deepEqual(hoy, Object.keys(PINTAN_Y_NO_CUENTAN).sort(),
    '🔴 ha cambiado la lista de ficheros que pintan marcador SIN declarar contador.\n' +
    '  Si es uno nuevo: o declara su contador, o entra arriba CON SU MOTIVO — un hueco en blanco\n' +
    '  se lee como un olvido y alguien lo «arregla» inventando un número. Si uno ha salido porque\n' +
    '  ya cuenta lo suyo, quítalo: bajar es para lo que sirve un censo.');

  // Y el motivo no puede ser una cadena vacía puesta para callar al guard.
  for (const [f, motivo] of Object.entries(PINTAN_Y_NO_CUENTAN)) {
    assert.ok(motivo && motivo.length > 20, `«${f}» está en la lista con un motivo que no dice nada`);
  }
});

test('SCRUM-755 · ninguno de ellos está DESNUDO: los cubre el censo de SCRUM-402', () => {
  // No se copia aquí el censo de SCRUM-402: se LEEN sus claves. Copiarlo sería crear la segunda
  // lista a mano que este ticket entero viene a evitar.
  // SCRUM-1293 (1-oct-2026) · esas claves ya no están escritas dentro del test de SCRUM-402: viven
  // en `scripts/_marcadores-pendientes-declarados.json` (sección `panel`) y se leen con el MISMO
  // cargador que usa él. Sigue sin haber segunda lista. El suelo de abajo no cambia.
  const censo402 = new Set(Object.keys(marcadoresDeclarados().panel));

  // SUELO: si el lector no encuentra el censo ajeno, el «todos cubiertos» de abajo sería el
  // verde de no haber mirado.
  assert.ok(censo402.size > 5, `sólo leo ${censo402.size} entradas del censo de SCRUM-402: no lo estoy leyendo`);
  // 🔄 SCRUM-1124 · era `invoicesView.js`, que salió del censo de SCRUM-402 al firmarse su rótulo.
  // 🔄 SCRUM-1041 (24-dic-2026) · y luego `libroRegistroView.js`, que ha salido igual.
  assert.ok(censo402.has('providersView.js'), 'no encuentro una entrada conocida en el censo de SCRUM-402');

  const desnudos = Object.keys(PINTAN_Y_NO_CUENTAN).filter((f) => !censo402.has(f));
  assert.deepEqual(desnudos, [],
    `🔴 ESTOS PINTAN MARCADOR, NO CUENTAN, Y NO LOS CONOCE NADIE:\n    ${desnudos.join('\n    ')}\n\n` +
    '  Es el caso peor de los tres: ni contador que pueda desincronizarse ni censo que lo mire.');
});

test('SCRUM-755 · el otro lado del hueco: los que CUENTAN y no pintan siguen ahí', () => {
  // Éstos son la razón por la que los contadores NO sobran, y por la que la recomendación de este
  // ticket no es «un contador por fichero»: aquí el árbol no tiene nada que leer.
  const mudos = CUENTAN_Y_NO_PINTAN.filter((f) => {
    const cont = contadoresDe(path.join(JS, f));
    return cont.length > 0 && cont.reduce((t, c) => t + c.valor, 0) > 0 && ranurasDe(path.join(JS, f)).length === 0;
  });
  assert.deepEqual(mudos.sort(), [...CUENTAN_Y_NO_PINTAN].sort(),
    '🔴 ha cambiado el grupo de ficheros que declaran ranuras pendientes SIN pintar marcador.\n' +
    '  Si uno ha empezado a pintar, entra en el censo de sitios de arriba. Si su contador bajó a\n' +
    '  cero, sácalo de aquí. Este grupo es el argumento de por qué el contador sigue haciendo\n' +
    '  falta: es el único instrumento que puede verlos.');
});

test('SCRUM-755 · lo que este guard NO cubre, dicho aquí y no en una nota al pie', () => {
  // Una ranura pendiente SIN marcador no deja rastro en el árbol. Se comprueba que ese caso
  // EXISTE de verdad —no es una excusa teórica— para que nadie lea este fichero pensando que
  // cubre todo: `filtroClientes.js` declara 7 pendientes y no pinta ni un marcador.
  const fc = path.join(JS, 'filtroClientes.js');
  const contadores = contadoresDe(fc);
  const sitios = ranurasDe(fc);
  assert.ok(contadores.length > 0 && contadores[0].valor > 0,
    'filtroClientes.js ya no declara pendientes: busca otro ejemplo para este límite antes de borrarlo');
  assert.equal(sitios.length, 0,
    'filtroClientes.js ha empezado a pintar marcador: el ejemplo del límite ya no vale y hay que reescribirlo');
});

test('SCRUM-755 · EL LECTOR OFICIAL ME VE — la declaración no vale si el meta-guard no la lee', async () => {
  const { mutacionesDeclaradas } = await import('../scripts/meta-guard-mutaciones.mjs');
  const fuente = fs.readFileSync(path.join(RAIZ, 'tests/scrum755-el-contador-que-cuadro-solo.test.mjs'), 'utf8');
  const mias = mutacionesDeclaradas(fuente, 'scrum755.test.mjs');
  assert.equal(mias.length, MUTACIONES_QUE_ME_TUMBAN.length,
    `🔴 EL META-GUARD VE ${mias.length} DE MIS ${MUTACIONES_QUE_ME_TUMBAN.length} MUTACIONES. ` +
    'Una declaración con forma propia sale INVISIBLE y el meta-guard no lo dice: pasaría por ' +
    'cobertura sin serlo.');
});

test('SCRUM-755 · el marcador que se busca es el de la casa, no uno inventado aquí', () => {
  // Suelo del suelo: si alguien cambia el texto del marcador en el panel y no aquí, este guard
  // se quedaría mirando una cadena que ya no existe y saldría verde por no encontrar nada.
  // 🔄 SCRUM-1124 · el ejemplo era `invoicesView.js`, y salió del censo al firmarse su rótulo:
  // se pasa a `productsView.js`, que sigue llevando `PV_MARCADOR_MICROCOPY` de último recurso.
  const products = fs.readFileSync(path.join(JS, 'productsView.js'), 'utf8');
  assert.ok(products.includes(MARCA),
    `el marcador que busca este guard (${MARCA}) ya no aparece en productsView.js: ` +
    'o cambió el texto oficial, o el guard se quedó ciego. Las dos cosas se arreglan aquí.');
});
