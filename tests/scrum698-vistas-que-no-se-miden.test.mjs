// tests/scrum698-vistas-que-no-se-miden.test.mjs — SCRUM-698
//
// ═════════════════════════════════════════════════════════════════════════════════════════
// LAS PANTALLAS QUE NINGÚN GUARD PODÍA MIRAR, Y EL FALLO QUE NO DECÍA QUIÉN FUE.
//
// SCRUM-697 dejó dos hallazgos al cerrar. Éste los cierra, y ninguno era del producto:
//
// ① SEIS VISTAS NO LLEGABAN A MONTARSE en el banco. Medido una por una, con su error y su
//    línea, ANTES de tocar nada:
//      · cinco fallaban porque el `fetch` del banco devuelve `{}` cuando nadie le pasa datos,
//        y `{}.filter` no existe. Con la forma mínima que cada una PIDE, las cinco se montan.
//      · `settings` fallaba por `insertAdjacentHTML`, una API del DOM que el banco NO TENÍA
//        (cero menciones en el fichero). Mismo hueco que `prepend` (SCRUM-460) y `parentNode`
//        (SCRUM-609): una pantalla entera fuera de alcance por el banco, no por la vista.
//    NINGUNA es un fallo de producto, y por eso no se ha tocado una línea de `public/`.
//
// ② 🔴 `reportsView` DISPARA SU CARGA SIN ESPERARLA, y su rechazo huérfano MATABA EL PROCESO
//    ENTERO. Eso es SCRUM-672 con otra cara y es lo caro: un fichero que muere a nivel de
//    proceso SE LLEVA SUS TESTS CON ÉL, sin un `fail` que diga quién fue. La tanda sigue
//    verde con menos cobertura, y el porcentaje de verdes puede hasta MEJORAR. El suelo del
//    total lo cazaría después; esto lo cierra antes.
//
// 🔴 EL SUELO DE ESTE FICHERO, Y ES LA TRAMPA QUE HAY QUE EVITAR: un censo que dijera «26 de
// 26 se montan» no probaría que se ha arreglado nada — probaría que se ha dejado de mirar. Por
// eso se miden DOS POBLACIONES: cuántas se montan DESNUDAS (sin datos) y cuántas CON la forma
// mínima. La primera es la que vigila que nadie rompa una vista; la segunda, que todas sean
// alcanzables.
// ═════════════════════════════════════════════════════════════════════════════════════════
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos, datosDeMuestra } from './_banco-vistas.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Ninguna lista a mano: las vistas son las que el banco publica. Una lista envejece. */
function vistasDelBanco() {
  const b = cargarDashboard(RAIZ);
  return Object.keys(b.ctx)
    .filter((k) => /^render[A-Z].*View$/.test(k) && typeof b.ctx[k] === 'function')
    .sort();
}

async function montarTodas(opciones) {
  const rotas = [];
  const montadas = [];
  for (const v of vistasDelBanco()) {
    const r = await pintarVista(cargarDashboard(RAIZ, opciones), v);
    if (r.error) rotas.push(`${v} → ${String(r.error.message).slice(0, 60)}`);
    else montadas.push(v);
  }
  return { rotas, montadas };
}

// ═══ ① LA POBLACIÓN, Y SU SUELO ══════════════════════════════════════════════════════════

test('SCRUM-698 · SUELO: el censo VE las vistas del panel, y son muchas', () => {
  const vistas = vistasDelBanco();
  assert.ok(vistas.length >= 20,
    `🔴 CIEGO: el censo sólo ve ${vistas.length} vistas. Todo lo que diga este fichero se apoya `
    + 'en esta población: si no la ve, sus ceros no valen nada.');
  // Y que la lista no sea una invención: las que el ticket nombraba tienen que estar.
  for (const v of ['renderReportsView', 'renderSettingsView', 'renderTeamView']) {
    assert.ok(vistas.includes(v), `🔴 «${v}» ha desaparecido del panel o el censo dejó de verla.`);
  }
});

// ═══ ② TODAS SE MONTAN, Y LAS QUE NO SE NOMBRAN ══════════════════════════════════════════

test('SCRUM-698 · 🔴 con la forma mínima, TODAS las vistas del panel se montan', async () => {
  const { rotas, montadas } = await montarTodas({ datos: datosDeMuestra });
  assert.ok(montadas.length >= 20,
    `🔴 SUELO: sólo ${montadas.length} vistas montadas. Un cero de «rotas» sobre una población `
    + 'recortada no significa nada.');
  assert.deepEqual(rotas, [],
    `🔴 estas pantallas del panel NO llegan a montarse, así que ningún guard apoyado en el banco `
    + `puede afirmar nada sobre ellas: ${rotas.join(' · ')}.`);
});

test('SCRUM-698 · 🔴 y SIN datos, la lista de las que necesitan fixture NO CRECE', async () => {
  // 🔴 ÉSTE ES EL QUE VIGILA DE VERDAD. El de arriba pasaría aunque alguien rompiera una vista,
  // si el fixture le tapara el fallo. Aquí se mira la pantalla DESNUDA: la que hoy se monta sin
  // datos tiene que seguir haciéndolo, y si aparece una nueva en la lista es que se ha roto.
  const { rotas } = await montarTodas(undefined);
  const nombres = rotas.map((r) => r.split(' → ')[0]).sort();
  // 🔴 SCRUM-707 · SALE `renderAlbaranDetailView`, Y NO PORQUE ALGUIEN LE HAYA DADO DATOS.
  //
  // Nunca los necesitó: **reventaba**. Sin `alb.estado`, `destinoEfectivo` devolvía `undefined` y
  // `cubos[undefined].push(...)` lanzaba `TypeError: Cannot read properties of undefined`. Medido
  // el 8-sep-2026 quitando y poniendo la línea del arreglo:
  //
  //     sin el arreglo → Cannot read properties of undefined (reading 'push')
  //     con el arreglo → monta, 23 nodos
  //
  // ⚠️ Y ESO ES LO CARO DE ESTA LISTA: la pantalla llevaba tiempo aquí clasificada como «le faltan
  // datos», que suena a limitación del banco, cuando lo que tenía era un defecto de producto. Una
  // lista de excepciones sin la CAUSA al lado convierte un fallo en una característica.
  assert.deepEqual(nombres, [
    'renderPlansView',
    'renderQuoteRequestsView',
    'renderTeamView',
    'renderTemplatesView',
  ],
  '🔴 ha cambiado el conjunto de vistas que necesitan datos para montarse. Si hay una NUEVA, '
  + 'alguien ha roto una pantalla que se montaba sola. Si falta una, se ha arreglado y hay que '
  + `quitarla de aquí diciéndolo. Lo que hay ahora: ${nombres.join(', ')}.`);

  // 🔴 Y EL SUELO DE ESTE SUELO: si la lista se quedara VACÍA sin que nadie lo haya hecho, es
  // que el censo dejó de mirar. Un cero aquí es una noticia que hay que escribir, no un verde.
  assert.ok(nombres.length > 0,
    '🔴 CERO vistas necesitan datos. O alguien las ha arreglado todas —y entonces este test '
    + 'sobra y se retira A MANO— o el censo ha dejado de montar nada.');
});

// ═══ ③ EL RECHAZO HUÉRFANO: LO CARO ══════════════════════════════════════════════════════

test('SCRUM-698 · 🔴 un rechazo huérfano NO mata el proceso: se recoge y NOMBRA la vista', async () => {
  const r = await pintarVista(cargarDashboard(RAIZ), 'renderReportsView');
  assert.equal(r.error, null, `🔴 la vista de informes ha dejado de montarse: ${r.error}`);

  // El contenido de `rechazos` no se fija —eso caduca—, pero SÍ que exista el canal y que,
  // cuando haya algo, diga de qué vista salió. «El proceso se cayó» no dice quién fue.
  assert.ok(Array.isArray(r.rechazos),
    '🔴 `pintarVista` ya no devuelve `rechazos`: sin ese canal, una promesa suelta que rechace '
    + 'vuelve a tumbar el proceso entero y a llevarse los tests del fichero sin un `fail`.');
  for (const m of r.rechazos) {
    assert.match(m, /^renderReportsView: /,
      `🔴 el rechazo «${m}» no dice de qué vista salió, que es justo lo que el proceso muriéndose `
      + 'no decía.');
  }
});

test('SCRUM-698 · 🔴 EL MECANISMO: una vista con una promesa suelta se recoge, no revienta', async () => {
  // Se inyecta el defecto EN EL BANCO, no en el producto: una vista que dispara algo que
  // rechaza y no lo espera — exactamente lo que hace `reportsView`. Si `pintarVista` no
  // recogiera el rechazo, esto no fallaría: mataría el proceso y se llevaría el fichero entero.
  const banco = cargarDashboard(RAIZ);
  banco.ctx.renderVistaDePrueba = (c) => {
    Promise.reject(new Error('la carga que nadie espera'));
    c.appendChild(banco.mk('span'));
  };
  const r = await pintarVista(banco, 'renderVistaDePrueba');

  assert.equal(r.error, null, '🔴 la vista no se ha montado.');
  assert.equal(todos(r.contenedor).length, 2,
    '🔴 la vista no llegó a pintar: el rechazo la ha interrumpido en vez de quedar recogido.');
  assert.deepEqual(r.rechazos, ['renderVistaDePrueba: la carga que nadie espera'],
    `🔴 el rechazo huérfano no se ha recogido con su vista delante. Salió: ${JSON.stringify(r.rechazos)}.`);
});

test('SCRUM-698 · 🔴 y los oyentes de rechazo SE DEVUELVEN al terminar', async () => {
  // Si no se devolvieran, a partir de la primera vista montada un fallo async de CUALQUIER otro
  // test dejaría de verse. El arreglo sería peor que el defecto, y en silencio.
  //
  // ⚠️ ESTE TEST HUBO QUE ARREGLARLO, y lo cazó su propia prueba de rojo. La primera versión
  // comparaba `process.listeners(…).length` antes y después: una diferencia RELATIVA que no cae
  // si el daño ya se hizo en una llamada anterior —y para cuando llega este test ya se han
  // montado vistas de sobra—. Antes y después valían cero, así que pasaba siempre. Ahora se
  // pone un oyente PROPIO y se exige que SIGA AHÍ: eso es absoluto y no depende de quién haya
  // corrido antes.
  const mio = () => {};
  process.on('unhandledRejection', mio);
  try {
    await pintarVista(cargarDashboard(RAIZ), 'renderReportsView');
    assert.ok(process.listeners('unhandledRejection').includes(mio),
      '🔴 `pintarVista` se ha quedado con los oyentes de rechazo que apartó. A partir de aquí, un '
      + 'fallo async de otro test pasaría desapercibido — y eso es peor que el defecto que este '
      + 'ticket vino a arreglar, porque falla en silencio.');
  } finally {
    process.off('unhandledRejection', mio);
  }
});

// ═══ ④ `insertAdjacentHTML`, LA API QUE FALTABA ══════════════════════════════════════════

test('SCRUM-698 · 🔴 `insertAdjacentHTML` coloca en las CUATRO posiciones', () => {
  const b = cargarDashboard(RAIZ);
  const padre = b.mk('div');
  const n = b.mk('p');
  padre.appendChild(n);

  n.insertAdjacentHTML('afterbegin', '<b>uno</b>');
  assert.deepEqual(n.hijos.map((h) => h.tagName), ['B'], '🔴 `afterbegin` no ha metido nada dentro.');
  n.insertAdjacentHTML('beforeend', '<i>dos</i>');
  assert.deepEqual(n.hijos.map((h) => h.tagName), ['B', 'I'], '🔴 `beforeend` no va al final.');

  n.insertAdjacentHTML('beforebegin', '<em>antes</em>');
  n.insertAdjacentHTML('afterend', '<u>despues</u>');
  assert.deepEqual(padre.hijos.map((h) => h.tagName), ['EM', 'P', 'U'],
    '🔴 `beforebegin`/`afterend` no colocan al hermano en su sitio.');
  assert.equal(padre.hijos[0]._padre, padre, '🔴 el hermano insertado no sabe quién es su padre.');
});

test('SCRUM-698 · CONTROL NEGATIVO: sin padre no se inventa un sitio, y una posición mala LANZA', () => {
  const b = cargarDashboard(RAIZ);
  const suelto = b.mk('div');
  suelto.insertAdjacentHTML('beforebegin', '<b>x</b>');
  assert.deepEqual(suelto.hijos, [],
    '🔴 sin padre, `beforebegin` ha metido el marcado DENTRO. El navegador no hace nada; '
    + 'inventarle un sitio pondría el nodo donde el producto no lo pidió.');

  assert.throws(() => suelto.insertAdjacentHTML('encima-del-todo', '<b>x</b>'), /no válida/,
    '🔴 una posición inexistente se ha tratado como buena: el marcado acabaría en un sitio '
    + 'cualquiera y la vista mediría otra cosa.');
});

test('SCRUM-698 · 🔴 y `settings` se monta POR ESO, no por casualidad', async () => {
  // El caso real que lo destapó: la vista pone la nota del IBAN con `insertAdjacentHTML`.
  const r = await pintarVista(cargarDashboard(RAIZ, { datos: datosDeMuestra }), 'renderSettingsView');
  assert.equal(r.error, null, `🔴 ajustes vuelve a no montarse: ${r.error}`);
  assert.ok(todos(r.contenedor).length > 100,
    `🔴 ajustes monta sólo ${todos(r.contenedor).length} nodos: se está quedando a medias.`);
});

// ═══ ⑤ CONTROL POSITIVO ══════════════════════════════════════════════════════════════════

test('SCRUM-698 · CONTROL POSITIVO: las vistas que ya se montaban dan los MISMOS nodos', async () => {
  // Lo que NO debe cambiar. Números medidos sobre `origin/main` ANTES de tocar el banco: si el
  // cambio moviera el montaje de una pantalla que no venía a arreglar, se vería aquí.
  //
  // 🔴 CONFLICTO RESUELTO SUMANDO, no eligiendo (3-sep-2026): DOS tickets subieron números
  // DISTINTOS de este mismo array. Quedarse con un lado habría borrado en silencio la línea
  // base del otro, y un control positivo con una línea base borrada deja de controlar. Los dos
  // comentarios se conservan porque documentan dos números distintos.
  //
  // 🔴 SCRUM-591 (3-sep-2026) · `renderQuotesView` 236 → 237, y el motivo importa porque este
  // control existe para que un arreglo DEL BANCO no mueva pantallas ajenas: la subida NO es del
  // banco, es del PRODUCTO — el selector de cliente pasa a ofrecer «+ Nuevo cliente» sin salir
  // del documento, y eso es UNA `<option>` más. AISLADO, no supuesto: quitando ese `appendChild`
  // con el resto del ticket puesto, este control vuelve a 236 y pasa. Las otras tres, intactas.
  //
  // 🔴 SCRUM-599 · CLIENTES SUBE DE 62 A 63, Y ES DELIBERADO. El guard hizo su trabajo: cazó un
  // nodo nuevo y obligó a decir cuál. Identificado POR IDENTIDAD antes de tocar el número —no por
  // posición ni por texto—: es el ÚNICO `<kbd>` de la vista, con la tecla «N», dentro del botón
  // que registra el destino del atajo (`atajoNuevo.accionDe('customers')`).
  //
  // ⚠️ Y un matiz que la medición corrigió: **el botón NO es nuevo**. Ya estaba en `main` como
  // «+ Nuevo cliente»; lo que entra es la TECLA que se pinta dentro. Por eso sube UNO y no dos.
  //
  // La exigencia no baja: sigue siendo una igualdad exacta, sin rango ni tolerancia. Lo que sube
  // es la línea base, con su motivo escrito aquí para que el siguiente sepa de dónde salió.
  // 🔴 SCRUM-591 + SCRUM-594 · DOS SUBIDAS QUE SE ACUMULAN, Y EL MERGE NO PODÍA SUMARLAS.
  //
  // Main lo dejó en 237 (SCRUM-591: la opción «+ Nuevo cliente» del selector) y esta rama en 241
  // (SCRUM-594: el bloque del descuento global). Las dos son del PRODUCTO y ninguna anula a la
  // otra, así que quedarse con cualquiera de los dos números perdería el cambio del otro **en
  // silencio y en verde** — que es exactamente el conflicto que este árbol lleva días cazando.
  // El número de abajo está MEDIDO sobre el árbol ya mezclado, no sumado a ojo.
  //
  // Los cinco de SCRUM-594, identificados POR IDENTIDAD antes de tocar nada: `.quote-dto-global`,
  // su botón «+ Añadir descuento», la etiqueta `.quote-dto-global__campo`, su rótulo y su input.
  // Y lo que NO sube: `.quote-line__dto` da 0 aquí, porque el campo de la línea vive en la hoja
  // de ajustes de cada fila y esta pantalla no monta el editor de líneas.
  //
    // 🔴 SCRUM-582 (CONT-09) · `renderCustomersView` 63 → 68. CINCO nodos, y aquí están CUÁLES,
    // identificados POR IDENTIDAD antes de tocar el número —no por posición ni por su texto—:
    //
    //   1. el `<th data-columna="seleccion">`, que sale de `FC.COLUMNAS` como los otros ocho
    //   2. su casilla de cabecera — `aria-label="Seleccionar todos"`, padre `<th>`
    //   3. el `<div>` de la barra de selección
    //   4. la casilla ESPEJO de la barra — mismo `aria-label`, padre `<div>`
    //   5. el `<span>` del contador
    //
    // La barra existe porque esta tabla es `table--stack-mobile` y a ≤640px su CSS hace
    // `thead{display:none}`: sin ella, en el móvil no habría forma de «seleccionar todos».
    //
    // Las casillas POR FILA no entran en este número: el banco monta la vista sin datos, así que
    // no hay filas. Es otra medición y no se mezcla con ésta.
    //
    // 🔴 4-sep-2026 · `renderQuotesView` 242 → 253, y son DOS tickets a la vez. Las dos subidas
    // son del PRODUCTO, no del banco, y SE SUMAN:
    //   · SCRUM-602 · +8 · el control de la dirección de la obra (los dos subárboles del
    //     `.field`), aislados por identidad.
    //   · SCRUM-587 · +3 · la tira que PROPONE el descuento pactado — el `div.alert`, su `<span>`
    //     y el botón—, que nace `hidden` y sólo se enseña si ese cliente trae descuento y queda
    //     alguna línea sin él.
    // MEDIDO sobre el árbol mezclado y comprobado por mitades: sin la tira da 250, sin los dos
    // `.field` da 245. Las otras tres vistas, intactas.
    //
    // 🔴 SCRUM-586 (CONT-13) · 6-sep-2026 · `renderQuotesView` 253 → 256. TRES nodos, y aquí están
    // CUÁLES, identificados POR IDENTIDAD sobre el árbol montado antes de tocar el número —no
    // restando 256 − 253, que es como se cuela un cuarto nodo sin que nadie lo vea:
    //
    //   1. `div.alert.info.quote-propuesta-pago` — la tira que propone las formas de pago pactadas
    //   2. su `span.quote-propuesta-pago__texto`
    //   3. su `button.btn-ghost.btn-sm` (hoy con el marcador de microcopy sin firmar)
    //
    // Es la MISMA forma que la tira del 587 —medida: su subárbol también da 3— porque una deriva
    // de la otra. Nace `hidden` y sólo se enseña si el cliente elegido trae formas pactadas que
    // cambien alguna casilla, así que estos tres nodos existen SIEMPRE y se ven CASI NUNCA: por eso
    // suben el número aunque la pantalla parezca la de ayer.
  // 🔴 SCRUM-589 (CONT-18) · 6-sep-2026 · `renderQuotesView` 256 → 263. SIETE nodos, y aquí están
  // CUÁLES, identificados POR IDENTIDAD sobre el árbol montado ANTES de tocar el número — no
  // restando 263 − 256, que es como se cuela un octavo nodo sin que nadie lo vea:
  //
  //   1. `div.inline-options` — la elección de con qué nombre sale el cliente
  //   2. y 3. sus dos `label.radio-label`
  //   4. y 5. sus dos `input[type=radio][name="df-nombre"]`
  //   6. y 7. los dos `#TEXT` de los rótulos: « Razón social» y « Nombre comercial»
  //
  // AISLADO Y COMPROBADO: los siete son EXACTAMENTE el subárbol del `div.inline-options`
  // (`todos(div)` devuelve 7), así que el delta entero vive dentro del control nuevo y este
  // ticket no ha movido ni un nodo del resto de la pantalla. Las otras tres vistas, intactas.
  //
  // La subida es del PRODUCTO, no del banco: el bloque «Datos del cliente en el documento» pasa
  // de decir qué campos salen a decir además CUÁL de los dos nombres del cliente se imprime.
  // 🔴 SCRUM-794 · 6-sep-2026 · `renderQuotesView` 263 → 262. Es la PRIMERA BAJADA que registra
  // este número, y por eso conviene decir qué la hace legítima: no es una vista que se haya
  // dejado de montar (eso lo cazaría el `r.error` de abajo), es UN nodo que el fundador mandó
  // borrar. Había DOS botones «+ Añadir línea» con el mismo rótulo y la misma función en la
  // sección «2. Líneas»; se queda el de abajo.
  //
  // IDENTIFICADO POR IDENTIDAD sobre el árbol de ANTES, no restando 263 − 262:
  //
  //   1. `button.btn.btn-secondary` con textContent «+ Añadir línea», el de la cabecera.
  //
  // Y AISLADO: su subárbol medido es de 1 nodo —`textContent` en el banco es una propiedad, no
  // un hijo, así que no arrastra ningún `#TEXT`—, y el botón que se queda
  // (`button.btn-ghost.quote-add-line`) sigue montándose con su subárbol de 1. El delta entero
  // es el botón borrado: este ticket no ha movido ni un nodo del resto de la pantalla, y las
  // otras tres vistas siguen intactas.
  // 🔴 SCRUM-713 · 8-sep-2026 · `renderQuotesView` 262 → 264, y NINGUNA de las otras tres se mueve
  // —que es la mitad del valor de este control—. Los dos nodos, POR IDENTIDAD sobre el árbol
  // montado y no restando 264 − 262: el `input[type=search]` del bloque «1. Cliente» (subárbol de
  // 1) y la `<option disabled>` que el selector pinta cuando la lista viene VACÍA, que es como
  // este banco la monta (subárbol de 1). AISLADO: quitando los dos, el árbol vuelve a 262 exactos.
  // 🔴 SCRUM-669 · 15-sep-2026 · `renderQuotesView` 264 → 261, y NINGUNA de las otras tres se
  // mueve —que es, otra vez, la mitad del valor de este control—. Los tres nodos, POR IDENTIDAD
  // sobre el árbol montado y no restando 264 − 261: son `3 × span.price-final-hint`, el aviso
  // «Final: …» que quedaba siempre vacío desde que DOC-08 sacó el margen de la línea. AISLADO:
  // devolviendo `priceHint` a la vista el árbol vuelve a 264 y aparecen esos 3 exactos.
  // 🔴 SCRUM-886 · 16-sep-2026 · `renderCustomersView` 68 → 69, y NINGUNA de las otras tres se
  // mueve. El nodo, POR IDENTIDAD sobre el árbol montado y no restando: `a.btn-secondary.btn-sm`
  // con «⬇ Clientes CSV» y `href` a `/admin/exports/customers.csv`, la entrada a la exportación
  // que el fundador pidió también en Clientes (subárbol de 1). AISLADO: quitando su `appendChild`
  // el árbol vuelve a 68 exactos y a cero entradas a esa ruta.
  // 🔴 SCRUM-897 · 17-sep-2026 · `renderQuotesView` 261 → 237, y NINGUNA de las otras tres se
  // mueve (166, 69 y 109, RECALCULADAS con este contador sobre el árbol arreglado). Lo mueve el
  // BANCO, no la vista: `innerHTML = …` apilaba la pintada nueva sobre la vieja. Los 24, POR
  // IDENTIDAD sobre el árbol de main: las 3 pintadas anteriores de `.quote-totals` (18) y de
  // `.quote-total-kpi` (6). Edge, con los mismos scripts y datos, pinta 227 elementos = 237 − 10
  // `#text`; en productos y clientes, banco y Edge ya coincidían etiqueta a etiqueta.
  // 🔴 SCRUM-901 · 17-sep-2026 · `renderHomeView` 109 → 144, y NINGUNA de las otras tres se mueve
  // (237, 166 y 69, RECALCULADAS con este contador). Lo mueve el BANCO, en dos arreglos medidos
  // uno a uno con los consumidores: el marcado ANIDA (109 → 93: los 16 esqueletos de `#kpi-grid`
  // y `#activity-feed` que quedaban como hermanos y ya se van al repintar) y la vista se monta
  // DENTRO del documento (93 → 144: `renderSetupChecklist` por fin encuentra `.kpi-grid` con
  // `document.querySelector` y pinta «Completa tu configuración», 51 nodos). Edge, con los mismos
  // scripts y datos, pinta 143: la Inicio del banco coincide FIRMA A FIRMA salvo UN nodo, el
  // `.alert.warning` «No hemos podido comprobar…», porque el banco no tiene IndexedDB (declarado).
  // 🔴 SCRUM-915d · 18-sep-2026 · `renderQuotesView` 237 → 282, y NINGUNA de las otras tres se mueve.
  // Lo mueve la VISTA: el andamio de los pasos, contado POR IDENTIDAD (sin `#text`): paso Cliente
  // 6 (resumen, «Cambiar», guía, pie, aviso, «Continuar») · Conceptos 3 (resumen, «Cambiar», guía) ·
  // pie de los totales 4 (pie, aviso, «Atrás», «Continuar») · Condiciones 21 (resumen, «Cambiar»,
  // guía, y 3 filas × fila/cabecera/título/valor/botón/detalle) · Ajustes 6 (valor, «Cambiar», pie,
  // aviso, «Atrás», «Continuar») · Revisar 5 (título, «Cambiar», guía, resumen, «Atrás») = 45.
  // 🔴 SCRUM-915e1 · 20-sep-2026 · `renderQuotesView` 282 → 283, y NINGUNA de las otras tres se
  // mueve. Lo mueve la VISTA. El nodo, POR IDENTIDAD sobre los dos árboles y no restando:
  // `p.quote-preview-subtitle` = «Se actualiza mientras escribes», que sale **1** aquí y **0** en
  // `origin/main`; subárbol de 1, sin hijos. Lo demás del corte no cuenta nodos: `.preview-footer`
  // sigue siendo 1 en los dos (cambia su TEXTO, a la fecha real de «Válido hasta»), y el
  // `createElement("linesBody")` → `"tbody"` renombra la etiqueta de un nodo que ya estaba.
  // 🔴 SCRUM-915e2 · 20-sep-2026 · `renderQuotesView` 283 → 286, y NINGUNA de las otras tres se
  // mueve. Lo mueve la VISTA. Los tres nodos, POR IDENTIDAD: comparando las FIRMAS (etiqueta +
  // clase + texto) de los dos árboles, lo único que sobra en la rama es 3 ×
  // `button.quote-ver-documento` = «Ver documento», uno por cada paso que no es el último. En el
  // otro lado no falta nada, así que el delta no esconde una resta compensada.
  // 🔴 SCRUM-915h · 21-sep-2026 · `renderQuotesView` 286 → 245, y NINGUNA de las otras tres se
  // mueve. Lo mueve la VISTA. Los −41, POR IDENTIDAD (firmas etiqueta + clase de los dos árboles):
  // −34 son las DOS líneas en blanco que el editor ya no abre (la v3 pide UNA; 17 nodos cada una:
  // `div.quote-line` + 4 `label` con su `span` + 3 `input` + total + ficha + acciones + asa + ⋯) y
  // −7 son `div.quote-totals` con sus dos filas de apoyo (Base imponible e IVA: `div` + `span` +
  // `strong` cada una), que se van al documento de la derecha. Lo único que SOBRA en la rama es la
  // ficha de la línea que queda con la clase `is-de-siempre`: el MISMO nodo con otra clase, no uno
  // nuevo. No falta nada más, así que el delta no esconde una resta compensada.
  // 🔴 SCRUM-915i · 21-sep-2026 · `renderQuotesView` 245 → 244, y las otras tres intactas. Por
  // identidad (firmas de los dos árboles): faltan el subtítulo `p.quotes-desc` y los dos botones que
  // se van al menú «⋯» de arriba («Limpiar formulario», «💾 Guardar como plantilla»), y sobran
  // `div.quotes-header-row` y el `button.overflow-trigger` «⋯». El título es el mismo `h2`.
  // 🔴 SCRUM-979 · 21-sep-2026 · `renderCustomersView` 69 → 78, y NINGUNA de las otras tres se
  // mueve. Lo mueve la VISTA. Los nueve, POR IDENTIDAD (firmas etiqueta + clase de los dos árboles,
  // `origin/main` 3ac838a5 contra la rama), y en el otro lado no falta nada: el `select.input` del
  // filtro por última visita (1) con sus 4 `option` («Cualquier fecha de visita» y 6/12/24 meses),
  // el `th` de «Última visita» (1, `col-hide-mobile`) y su casilla en el selector de columnas
  // (`label.columnas-opcion` + `input` + `span` = 3).
  // 🔴 SCRUM-915j · 21-sep-2026 · `renderQuotesView` 244 → 248, y las otras tres intactas. Por
  // identidad: el subárbol de `ul.quote-clientes` (`ul` · `li.quote-clientes__nota` · `li` ·
  // `button.quote-cliente-opcion--nuevo`) = 4, y no falta nada: el `<select name="customer_id">` es el
  // mismo nodo con `hidden`.
  // 🔴 SCRUM-1008 · 24-sep-2026 · `renderProductsView` 166 → 176, y las otras tres intactas. Los
  // DIEZ, POR IDENTIDAD sobre el árbol montado y no restando: la nueva `div.quote-form-row` del
  // alta con sus tres `div.field` (SKU · Referencia del proveedor · Unidad), cada uno con su
  // `label` y su `input` — 1 + 3×(1+1+1) = 10. El modal de EDICIÓN no cuenta: `buildEditModal`
  // se construye perezosamente al pulsar «Editar», y sin datos no hay fila que editar.
  // 🔴 SCRUM-1075 · 25-sep-2026 · `renderHomeView` 144 → 145, y las otras tres intactas. El UNO,
  // POR IDENTIDAD: `div#home-resumen-trimestre`, el hueco del aviso de fin de trimestre. Sin
  // `datos` este banco sirve `{}` a los tres endpoints que consulta (`vat`/`recibidas`/`pl`), así
  // que `pintarResumenTrimestreEnHome` mide «sin datos» (aceptación #4) y lo deja VACÍO — el nodo
  // que suma es el contenedor mismo, no su aviso.
  // 🔴 SCRUM-1174 · 27-sep-2026 · `renderQuotesView` 248 → 255, y las otras tres intactas. Por
  // identidad: el subárbol de `div.quote-texto-documento` (el envoltorio + 2 × `div.field` · `label`
  // · `textarea`) = 7, que es todo el delta.
  // SCRUM-1180 · 28-sep-2026 · `renderQuotesView` 255 → 256: el envoltorio `div.quote-clausulas`,
  // oculto y vacío porque el negocio del banco no tiene cláusulas. Las otras tres, intactas.
  // SCRUM-1144 · 15-oct-2026 · `renderQuotesView` 256 → 258: dentro de `div.quote-direccion-obra`,
  // el `button.btn-ghost` «Elegir un sitio guardado» y la `div.sitios-guardados`, cerrada y
  // vacía hasta que se pulsa. 2 = todo el delta. Las otras tres, intactas.
  // 🔴 SCRUM-1135 · 28-sep-2026 · `renderCustomersView` 78 → 82, y las otras tres intactas. Los
  // CUATRO, POR IDENTIDAD sobre el árbol montado: `div.barra-seleccion-etiquetar` (el bloque de
  // etiquetar la selección, dentro de la barra) + `input.input` («Etiqueta») + dos
  // `button.btn-secondary` («Añadir etiqueta», «Quitar etiqueta») = 4, todo el delta. Se montan con
  // el rol admin del banco; para un técnico no se pintan.
  // 🔴 SCRUM-1043a · 23-oct-2026 · `renderCustomersView` 82 → 89, y las otras tres intactas. Los
  // SIETE, POR IDENTIDAD (firmas etiqueta + clase + texto de los dos árboles, `public/` de main
  // 5da02178a contra la rama; nada resta): `div.customers-tabs` + `button.customers-tab` «Con cobro
  // pendiente» + `option` «Más pendiente de cobro» + `th` «Pendiente de cobro» + su casilla en el
  // selector de columnas (`label.columnas-opcion` + `input` + `span`) = 7. Textos firmados en
  // SCRUM-1043 c.20536; el techo, autorizado por el orquestador en SCRUM-1043 c.20582. Rol admin del
  // banco; al técnico no se le pintan.
  // 🔴 SCRUM-1390y · 27-oct-2026 · `renderHomeView` 145 → 148, y las otras tres intactas. Lo mueve
  // la VISTA. POR IDENTIDAD (firmas etiqueta + clase de los dos árboles, `homeView.js` de origin/main
  // 77ce98573 contra la rama, el resto de `public/` igual): este banco sirve `{}` a
  // `/admin/metrics/home`, y una respuesta SIN `recentActivity` ya no es el vacío (c.20438, punto 2):
  // sobran `div.state-error` + `div.state-error-ico` + `div.state-error-msg` +
  // `button.state-error-retry` = 4 dentro de `#activity-feed`, y falta el `div` de «Sin actividad
  // reciente» = 1. +4 − 1 = +3, todo el delta. «Completa tu configuración» sigue entera (scrum901).
  // SCRUM-1716b · 12-nov-2026 · `renderQuotesView` 258 → 267, y las otras tres intactas. Lo mueve la
  // VISTA, POR IDENTIDAD dentro de `div.quote-dto-global`: `div.segmented` + 2 × (`label.segmented-option`
  // · `input` radio · `span` «€»/«%») + `p.quote-dto-global__equivale` + `p.aviso-falta-campo`, los tres
  // ocultos hasta pulsar «+ Añadir descuento». 9 = todo el delta. Rótulos firmados en SCRUM-1716 c.21704.
  // 🔴 SCRUM-1762c · 20-nov-2026 · `renderHomeView` 148 → 151, y las otras tres intactas. Lo mueve la
  // VISTA, POR IDENTIDAD: `div#home-configuracion` (la ranura nueva de «Completa tu configuración», al
  // final) + `div#home-hoy` (el admin ya NO lo quita: «Para hoy» arriba; vacío aquí porque el banco no
  // sirve una lista) + `span.con-icono--hecho` (el ✓ que sustituye al 🎉 en el héroe vacío) = 3, todo el
  // delta. El checklist sigue entero, solo cambia de sitio.
  // SCRUM-1807e · 25-nov-2026 · `renderQuotesView` 267 → 268, y las otras tres intactas. Lo mueve la
  // VISTA, POR IDENTIDAD: `button.quote-add-apartado` «+ Añadir apartado» (firmado, SCRUM-1656 c.22787),
  // detrás de «+ Añadir descuento» (26-nov: antes, entre línea y descuento; SCRUM-915h). 1 = todo el delta.
  // SCRUM-1902 · 3-dic-2026 · `renderQuotesView` 268 → 269, y las otras tres intactas. Lo mueve la
  // VISTA, POR IDENTIDAD (medido): `div.quote-margen-vivo`, oculto y sin hijos sin base del documento
  // (firmado, SCRUM-1656 c.23145 nº37 y nº39). 1 = todo el delta.
  // 🔴 SCRUM-1941 · 8-dic-2026 · `renderCustomersView` 89 → 90, y las otras tres intactas. Lo mueve la
  // VISTA, POR IDENTIDAD: `button.btn-secondary.barra-seleccion-eliminar` «Eliminar seleccionados» en la
  // barra de selección, hermano del bloque de etiquetar (firmado, SCRUM-1656 c.23198 nº52 R1; delegación
  // en c.23260). Oculto con cero marcados; rol admin del banco, al técnico no se le pinta. 1 = todo el delta.
  // SCRUM-2050d · 17-dic-2026 · `renderProductsView` 176 → 175, y las otras tres intactas. Lo mueve la VISTA, POR
  // IDENTIDAD: sale el `input[type=file]` oculto del importador CSV viejo; el nuevo elige el fichero dentro de su
  // modal, que no se monta hasta pulsar el botón. 1 = todo el delta.
  for (const [vista, nodos] of [['renderQuotesView', 269], ['renderProductsView', 175],
    ['renderCustomersView', 90], ['renderHomeView', 151]]) {
    const r = await pintarVista(cargarDashboard(RAIZ), vista);
    assert.equal(r.error, null, `🔴 ${vista} ha dejado de montarse: ${r.error}`);
    assert.equal(todos(r.contenedor).length, nodos,
      `🔴 ${vista} monta ${todos(r.contenedor).length} nodos y antes montaba ${nodos}. Este `
      + 'ticket no debía mover ni uno.');
  }
});

test('SCRUM-698 · CONTROL NEGATIVO: el fixture NO se impone a quien ya pasaba los suyos', async () => {
  // `datosDeMuestra` se OFRECE, no es el defecto de `cargarDashboard`. Si lo fuera, cambiaría lo
  // que reciben todas las vistas que hoy se montan y movería mediciones ajenas sin pedirlo.
  const conLoSuyo = await pintarVista(
    cargarDashboard(RAIZ, { datos: () => ({ items: [], quotes: [] }) }), 'renderQuotesView');
  assert.equal(conLoSuyo.error, null, '🔴 pasar datos propios ha dejado de funcionar.');

  const desnuda = await pintarVista(cargarDashboard(RAIZ), 'renderQuotesView');
  // SCRUM-591 + SCRUM-594 + SCRUM-602 + SCRUM-587 · las CUATRO subidas, acumuladas y MEDIDAS
  // sobre el árbol mezclado (ver arriba). Lo que este control vigila —que el fixture no se
  // imponga— sigue intacto: lo que importa es que los dos montajes den el mismo número, sea cual sea.
  // SCRUM-586 (6-sep-2026): la QUINTA subida, +3 por la tira de formas de pago. Identificada por
  // identidad en el bloque de arriba. Este control sigue vigilando lo suyo —que los dos montajes
  // den el MISMO número—, no cuál sea ese número.
  // SCRUM-589 (6-sep-2026): la SEXTA subida, +7 por la elección de con qué nombre sale el
  // cliente. Los siete están identificados por identidad en el bloque de arriba y son el
  // subárbol completo de su `div.inline-options`. Lo que este control vigila —que el fixture no
  // se imponga, o sea que los DOS montajes den el mismo número— sigue intacto.
  // SCRUM-794 (6-sep-2026): la SÉPTIMA anotación y la primera que RESTA, −1 por el
  // «+ Añadir línea» duplicado que se borra. Identificado por identidad en el bloque de arriba.
  // Lo que este control vigila —que el fixture no se imponga, o sea que los DOS montajes den el
  // mismo número— sigue intacto: le da igual cuál sea ese número, y por eso baja sin perder nada.
  // SCRUM-713 (8-sep-2026): la OCTAVA anotación, +2 — el buscador de cliente y la `<option>` con
  // que el selector avisa de que la lista viene vacía. Identificados por identidad en el bloque de
  // arriba. Lo que este control vigila —que los DOS montajes den el mismo número— sigue intacto, y
  // aquí los dos vienen sin clientes: el de `datos` propios manda `{items, quotes}`, que no es una
  // lista de clientes, y el desnudo no manda nada. Los dos pintan el aviso, y por eso siguen
  // coincidiendo.
  // SCRUM-669 (15-sep-2026): la NOVENA anotación, −3 — los tres avisos «Final: …», retirados con
  // el margen que los justificaba. Identificados por identidad en el bloque de arriba. Lo que este
  // control vigila —que los DOS montajes den el mismo número— sigue intacto: el aviso se retiró de
  // la vista, así que no lo pinta ninguno de los dos.
  // SCRUM-897 (17-sep-2026): la DÉCIMA anotación, −24, y la única que no viene de la vista sino
  // del banco: `innerHTML` dejó de apilar pintadas. Recalculado sobre el árbol arreglado con los
  // DOS montajes: el de `datos` propios y el desnudo dan 237 los dos, así que siguen coincidiendo.
  // SCRUM-915d (18-sep-2026): la UNDÉCIMA anotación, +45 — el andamio de los pasos, identificado
  // por identidad en el bloque de arriba. Los DOS montajes siguen dando el mismo número: 282.
  // SCRUM-915e1 (20-sep-2026): la DUODÉCIMA anotación, +1 — el rótulo «Se actualiza mientras
  // escribes» (`p.quote-preview-subtitle`), identificado por identidad en el bloque de arriba. Lo
  // que este control vigila —que los DOS montajes den el mismo número— sigue intacto: el rótulo es
  // fijo y no depende de los datos, así que lo pintan los dos. Los dos dan 283.
  // SCRUM-915e2 (20-sep-2026): la DECIMOTERCERA anotación, +3 — los tres «Ver documento»
  // (`button.quote-ver-documento`), identificados por identidad en el bloque de arriba. Lo que este
  // control vigila —que los DOS montajes den el mismo número— sigue intacto: los botones cuelgan
  // del pie de los pasos, que no depende de los datos. Los dos dan 286.
  // SCRUM-915h (21-sep-2026): la DECIMOCUARTA anotación, −41 — dos líneas en blanco menos y el
  // bloque `.quote-totals` fuera del editor, identificados por identidad en el bloque de arriba. Lo
  // que este control vigila —que los DOS montajes den el mismo número— sigue intacto: ni el número
  // de líneas al abrir ni el bloque de totales dependen de los datos. Los dos dan 245.
  // SCRUM-915i (21-sep-2026): la DECIMOQUINTA, −1 — la cabecera (sin subtítulo, con su fila y su
  // «⋯»), identificada por identidad en el bloque de arriba. Tampoco depende de los datos: 244.
  // SCRUM-915j (21-sep-2026): la DECIMOSEXTA, +4 — el subárbol de `ul.quote-clientes`, identificado
  // por identidad en el bloque de arriba. Lo que este control vigila —que los DOS montajes den el
  // mismo número— sigue intacto: con o sin `datos` el banco monta la vista sin clientes, y el
  // subárbol vacío son los mismos 4. Los dos dan 248.
  // SCRUM-1174 (27-sep-2026): la DECIMOSÉPTIMA, +7 — los dos textos del documento, identificados por
  // identidad en el bloque de arriba. El componente se monta con valores vacíos y no depende de los
  // datos, así que lo pintan los dos montajes. Los dos dan 255.
  // SCRUM-1180 (28-sep-2026): +1, el envoltorio de las cláusulas, oculto y vacío en los dos montajes. Los dos dan 256.
  // SCRUM-1144 (15-oct-2026): +2, el botón y la lista cerrada de los sitios guardados; no dependen de
  // los datos, así que los pintan los dos montajes. Los dos dan 258.
  // SCRUM-1716b (12-nov-2026): +9, el selector €/% con su pista y su error, ocultos y sin datos;
  // los pintan los dos montajes. Los dos dan 267.
  // SCRUM-1807e (25-nov-2026): +1, el botón «+ Añadir apartado»; no depende de los datos, así que lo
  // pintan los dos montajes. Los dos dan 268.
  // SCRUM-1902 (3-dic-2026): +1, el bloque oculto del margen en vivo; no depende de los datos, así que
  // lo pintan los dos montajes. Los dos dan 269.
  assert.equal(todos(desnuda.contenedor).length, 269,
    '🔴 montar sin `datos` ya no da lo de siempre: el fixture se ha colado como valor por '
    + 'defecto y está moviendo lo que miden otros.');
});
