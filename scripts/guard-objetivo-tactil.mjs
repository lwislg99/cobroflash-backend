// scripts/guard-objetivo-tactil.mjs — SCRUM-542 · panel en SCRUM-782 · dos más en SCRUM-791
//                                    · la ficha 360 del cliente en SCRUM-795
//
// Mide EN NAVEGADOR (Edge vía puppeteer-core) el ÁREA QUE RECIBE EL TOQUE de cada objetivo
// interactivo, contra los 44 px de AB6, en CINCO superficies:
//
//   · LA LANDING (`/`) a 1280 y 360 px — lo que este guard hizo desde SCRUM-542.
//   · EL PANEL · lista de Clientes a 929 y 390 px — desde SCRUM-782.
//   · EL PANEL · editor de presupuesto y ficha de Trabajo a 929 y 390 px — desde SCRUM-791.
//   · EL PANEL · ficha 360 del cliente a 929 y 390 px — desde SCRUM-795. Entra porque ese
//     ticket le AÑADE un objetivo («🔗 Portal», 30,5–30,9 px) y porque nadie la había medido
//     nunca: el banco la montaba con 2 nodos por llamarla sin su id.
//
// 🔴 SON CINCO Y NO DIECIOCHO, y eso es una decisión medida: SCRUM-787 censó el panel entero
// —76 objetivos cortos distintos, de los que 57 son `.btn-sm`— y dejó escrito que MEDIR es barato
// pero VIGILAR se paga en cada PR. Estas dos entran por su motivo: el editor es la pantalla que
// más se usa, y la ficha de Trabajo tiene los dos peores del árbol (14,0 y 19,6 px) y se usa de
// pie en obra. Las otras quince NO las vigila nada que BLOQUEE: `npm run censo:tactil-panel` corre
// en cada PR desde SCRUM-1179-C, pero en el job INFORMATIVO de guards de navegador, sale 0 aunque
// encuentre botones cortos y deja su número en el resumen del job. Cuenta, no frena ningún PR. No se
// cite como red para retirar una pantalla de aquí.
//
// 🔴 EL NÚMERO DEL CENSO, RE-FECHADO EL 7-sep-2026 (SCRUM-795): 82 objetivos cortos distintos,
// 62 de ellos `.btn-sm`. No son 6 nuevos defectos: son los 7 de la ficha 360, que hasta hoy el
// censo NO PODÍA montar y declaraba «no medida». El 76 de SCRUM-787 no se toca — era verdad
// sobre la población que aquel día se podía medir.
//
// 🔴 POR QUÉ ENTRA EL PANEL, Y POR QUÉ NO BASTABA CON RENOMBRAR ESTE GUARD.
//
// Hasta hoy este fichero hacía `goto('/')` y nada más: medía LA LANDING y se llamaba
// «objetivo-tactil», sin decir de qué. Quien leyera el nombre creería que la casa está cubierta.
// SCRUM-582 metió tres casillas de selección en la lista de Clientes y NADIE las midió: cuando se
// midieron a mano (SCRUM-782) daban **19 px de área de toque contra los 44 de AB6**, a 929 y a 390.
//
// Se valoró la otra salida —renombrarlo a `guard:objetivo-tactil-landing` y declarar su alcance— y
// se descartó MIDIENDO: el nombre aparece 33 veces en 17 ficheros, tres de ellos tests que fijan
// la cadena exacta (`scrum522` lo lleva en una lista, `scrum542` exige que aparezca UNA vez en
// package.json), o sea un diff mayor y más arriesgado que añadir la cobertura… y que además
// dejaría el panel igual de descubierto. Cubrir quita el agujero Y hace verdadero el nombre.
//
// ⚠️ Y LA CEGUERA ERA DOBLE: `INTERACTIVOS` tampoco incluía `input[type="checkbox"]`, así que
// visitar la página no habría bastado — habría dado «✅ todo cumple» sin mirar el control del que
// iba el ticket. Eso se arregló en `_medidor-de-toque.mjs`, y allí está escrito por qué.
//
// ── POR QUÉ ESTE GUARD NO SE PARECE AL DE SCRUM-543 ──────────────────────────────────────────
// `guard-a11y-landing.mjs` vigila DOS táctiles escritos a mano (el logo y «Ver planes →»). Sirve
// para lo que nació. Pero una lista a mano sólo protege lo que alguien se acordó de apuntar: el
// enlace que se añada mañana no está en ella y su 17 px pasa sin que nadie lo vea.
// Aquí el censo es DERIVADO del DOM: se pregunta al navegador qué hay que se pueda pulsar.
//
// ── LAS TRES COSAS QUE HACEN QUE ESTA MEDICIÓN VALGA ──────────────────────────────────────────
//
// ① HACE SCROLL, Y ESO NO ES UN DETALLE.
//    `elementsFromPoint` SÓLO VE EL VIEWPORT. Sin llevar cada elemento a la vista, todo lo que
//    esté bajo el pliegue —el pie, que es justo donde están los peores— devuelve «no se alcanza»
//    y el censo sale con cero defectos. Es el modo de fallo REAL que se midió en este ticket:
//    el primer censo dio «0 táctiles a 360 px» y era CEGUERA, NO LIMPIEZA.
//    Por eso el arranque trae un CONTROL del propio scroll (§ `controlDelScroll`): comprueba que
//    sin scroll el pie NO se alcanza y con scroll SÍ. Si las dos respuestas fueran iguales, el
//    scroll no estaría haciendo nada y este guard no sabría lo que cree saber.
//
// ② EL ÁRBITRO ES «QUÉ ACTIVARÍA EL DEDO AQUÍ», NO «ESTÁ EL ELEMENTO EN LA PILA».
//    El idioma de la casa era `elementsFromPoint(x,y).includes(el)`. Eso da por bueno un
//    elemento TAPADO por otro: sigue en la pila, pero el toque se lo lleva el de encima. Con
//    áreas ampliadas por pseudo-elemento —que es como la casa arregla los táctiles en línea— dos
//    enlaces seguidos se solapan, y con `.includes` los dos parecen cumplir mientras uno de los
//    dos es INALCANZABLE.
//    Aquí se mira el elemento de ENCIMA y se le pregunta a qué interactivo pertenece:
//        elementsFromPoint(x,y)[0].closest(INTERACTIVOS) === el
//    Eso acierta con los hijos (el `<span class="ar">→</span>` de dentro de un enlace pertenece a
//    su enlace) y deja de mentir con los solapes.
//
// ③ LA CAJA CSS NO DECIDE. `min-height:44px` puede estar puesto y el área real ser otra: un
//    enlace en línea con `display:inline` ignora el alto, y un `::after` ampliado lo cambia sin
//    tocar la caja. Se mide expandiendo desde el centro hasta que el punto deja de pertenecer al
//    elemento. Verificar que el fichero cambió no es verificar que el comportamiento cambió.
//
// ── SUELO ────────────────────────────────────────────────────────────────────────────────────
// Un cero aquí PARECE una respuesta. Por eso: si el censo no encuentra táctiles, o si falta
// alguno de los CONOCIDOS declarados abajo, el guard NO dice «todo bien»: dice que no supo mirar.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
// SCRUM-562 · el árbitro y el afinado viven en UN solo sitio, con su porqué. Aquí estaban
// en línea, y una copia en línea es lo que dejó que este guard y el de SCRUM-543 midieran
// distinto durante dos días.
import { FUENTE_MEDIDOR, INTERACTIVOS, MINIMO_TACTIL, MINIMO_ESCRITORIO, CORTE_MOVIL, minimoPara } from './_medidor-de-toque.mjs';
// SCRUM-782 · la vista del panel, montada por el banco y serializada. `scripts/` importando de
// `tests/` no es nuevo: ya lo hacen censo-internos-de-prisma, censo-tablero-vs-arbol y
// diagnostico-dependencias.
import { paginaDeClientes, paginaDeVista, CLIENTES_DE_MUESTRA, DETALLE_360_DE_MUESTRA, ARGUMENTOS_DE_VISTA } from './_pagina-panel.mjs';
import { todos } from '../tests/_banco-vistas.mjs';

/** SCRUM-915d · abre, sólo por clases de estado, todos los pasos del editor y la fila de Ajustes. */
function abrirTodosLosPasos(contenedor) {
  for (const n of todos(contenedor)) {
    const c = String(n.className || '');
    if (/\bquote-paso(-parte)?\b/.test(c)) n.className = c.replace(/\bis-cerrado\b/, 'is-abierto');
    if (/\bquote-(ajustes|fila)\b/.test(n.className)) n.className = n.className.replace(/\bis-plegado\b/, 'is-desplegado');
    if (/\bquote-fila__detalle\b/.test(c)) n.hidden = false;
  }
}

/**
 * SCRUM-1789 · la ficha del Trabajo va por PESTAÑAS desde 3a8f4cb22 (SCRUM-1768, 20-nov-2026): sólo
 * la abierta se ve, y las demás llevan `hidden`. La fila de la factura pendiente cae en la de
 * Facturas, que no es la que abre por defecto, así que «Marcar como PAGADA» y «📲 Confirmar Bizum
 * recibido» salían en caja 0×0 («sin pintar») y el guard decía CIEGO en cada run. El tamaño de un
 * botón no depende de qué pestaña esté abierta (la misma razón que `abrirTodosLosPasos`): se abren
 * TODOS los paneles por su ROL, no por su clase, para medir lo que hay en cada uno.
 */
function abrirTodasLasPestanas(contenedor) {
  for (const n of todos(contenedor)) {
    if (n.getAttribute && n.getAttribute('role') === 'tabpanel') n.hidden = false;
  }
}

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC = path.join(RAIZ, 'public');
import { lanzarNavegador } from './_navegador.mjs';
import { levantarServidor } from './_servidor.mjs';
import { veredictoDe, recorrerCasos, vigilarArranque } from './_hallazgos-y-ciegos.mjs';
// SCRUM-1846 · el banco lee dist/ con un require perezoso: sin dist/, sale con 2 y no con 1.
vigilarArranque();
// SCRUM-1603d · la caja y el toque de los campos de Clientes, con la misma forma que censo:tactil-panel.
import { lineasDeCampos, sondaTapadaMal } from './_censo-distintos.mjs';
import { enlacesDelPanel, TIPOS_DE_FUENTE, esperarFuentes, cegueraDeLaFuente, decirFuente } from './_hojas-del-panel.mjs';
// SCRUM-522 · la ruta ya no se escribe aqui. Era una ruta de WINDOWS por defecto, identica en
// los nueve guards, y por eso ninguno podia correr en el runner de CI —Ubuntu— donde de verdad
// hacen falta. `rutaDelNavegador` busca en los sitios conocidos y, si no hay ninguno, PARA
// declarandose ciega en vez de devolver una ruta plausible. `EDGE_PATH` sigue mandando.
// SCRUM-620 (2/2) · PUERTO EFÍMERO POR DEFECTO. `0` le pide al sistema uno libre, y el que
// toca de verdad se lee del `levantarServidor`. Quita las colisiones de raíz: contra la pasada
// anterior del propio guard (sockets en TIME_WAIT, el caso de SCRUM-617) y contra los otros.
// ⚠️ El efímero es HIGIENE; no sustituye al diagnóstico del commit anterior, que sigue
// diciendo con código 4 lo que pasa si un puerto pedido está ocupado.
let PUERTO = 0;

/**
 * AB6 y la definición de «pulsable» salen del medidor único: aquí no se redeclaran.
 *
 * 🔴 SCRUM-711 · YA NO HAY UN MÍNIMO PARA TODOS LOS ANCHOS. Cada medición pide el suyo con
 * `minimoPara(ancho)`: 44 px hasta 768 y 36 por encima, que es lo que dice DESIGN.md («≥44px en
 * móvil; el escritorio se queda en 36px a propósito»). Antes se exigían 44 también a 929 y a 1280,
 * y eso tumbaba a «Nuevo cliente» a 37 px en escritorio por cumplir la regla de diseño.
 * Decisión del fundador del 15-sep-2026: alinear el guard con DESIGN.md, no relajarlo — y sin
 * quedarse ciego en escritorio: las SONDAS DE UMBRAL de más abajo lo comprueban en cada pasada.
 */
const ANCHOS = [1280, 360];

/**
 * Secciones que NACEN TAPADAS y que hay que destapar PARA MEDIR.
 *
 * ⚠️ Se destapa EN EL DOM DE UNA PESTAÑA DE USAR Y TIRAR. `public/index.html` no se toca: el
 *    `hidden` sigue en el fichero y en producción. Es el mismo recurso que ya usa
 *    `guard-a11y-landing.mjs` con su campo `destapar`.
 * ⚠️ Y se destapa PORQUE SI NO, NO SE MIDE. Un táctil de 17 px dentro de una sección tapada no
 *    es un táctil correcto: es un defecto con fecha de estreno. El día que la sección se
 *    publique ya nadie va a volver a mirar.
 */
const DESTAPAR = [
  {
    sel: '#announce',
    motivo: 'la barra de anuncio nace `hidden` y su CSS la deja `visibility:hidden`: ocupa sitio '
      + 'pero no recibe toque. Sin destapar, «Ver planes →» no se mide.',
  },
  {
    sel: '#gremios',
    motivo: 'sección en propuesta (SCRUM-555). Sus seis `a.p-link` son enlaces REALES a '
      + '/register.html: el día que se publique son táctiles de verdad, y hoy son los únicos '
      + '`.p-link` que un dedo puede pulsar.',
  },
];

/**
 * SUELO CON NOMBRES. No basta con «encontré alguno»: estos tienen que aparecer MEDIDOS.
 * Si uno falta, o el scroll dejó de funcionar, o alguien retiró algo — en ambos casos el verde
 * de los demás no significa nada y hay que decirlo.
 */
const CONOCIDOS = {
  1280: [
    { nombre: 'el logo', busca: (m) => m.sel === 'A.logo' },
    { nombre: 'los 3 enlaces del nav', busca: (m) => m.sel.startsWith('A.t'), cuantos: 3 },
    { nombre: '«Volver a empezar»', busca: (m) => m.sel === 'BUTTON.try-reset' },
    { nombre: 'los 5 del pie', busca: (m) => m.seccion === 'footer', cuantos: 5 },
    { nombre: '«Ver planes →» (destapado)', busca: (m) => m.seccion === 'announce' },
    { nombre: 'los 6 a.p-link de #gremios (destapado)', busca: (m) => m.seccion === 'gremios', cuantos: 6 },
  ],
  360: [
    { nombre: 'el logo', busca: (m) => m.sel === 'A.logo' },
    { nombre: '«Volver a empezar»', busca: (m) => m.sel === 'BUTTON.try-reset' },
    { nombre: 'los 5 del pie', busca: (m) => m.seccion === 'footer', cuantos: 5 },
  ],
};

/**
 * EXCEPCIONES DECLARADAS. Un elemento aquí NO cumple 44 px y se sabe por qué.
 * Cada una lleva motivo y quién la retira. Sin eso, no es una excepción: es un umbral bajado.
 */
const EXCEPCIONES = [];

const TIPOS = { '.css': 'text/css', '.js': 'text/javascript', '.html': 'text/html', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml', ...TIPOS_DE_FUENTE };
// SCRUM-1603 · las hojas del panel salen DEL ÍNDICE, con `/fonts/inter.css`: sin ella se medía con
// la fuente de reserva (Segoe UI en Windows) y el campo `.input` daba 36 px donde la app da 34.
const HOJAS_DEL_PANEL = enlacesDelPanel(PUBLIC);
// SCRUM-782 · LA PÁGINA DEL PANEL. Se monta con el banco de vistas y se SERIALIZA: el marcado que
// llega al navegador lo produce el PRODUCTO (`renderCustomersView`), no una tabla escrita aquí.
// Si no se puede montar, se dice y se sale CIEGO — no se mide media casa y se llama verde.
const PANEL = await paginaDeClientes(RAIZ);
const PANEL_HTML = PANEL.html && `<!doctype html><html lang="es"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${HOJAS_DEL_PANEL}
</head><body><div class="view-container">${PANEL.html}</div></body></html>`;

// ═══ SCRUM-791 · LAS DOS SUPERFICIES QUE PROPUSO EL CENSO DE SCRUM-787 ═══════════════════════
//
// Entran ÉSTAS y no las dieciocho: medir es barato, vigilar se paga en cada PR. El censo dejó el
// número (76 objetivos cortos distintos en el panel) y estas dos son las que el asesor aceptó:
//
//   · `renderQuotesView`    — 8 cortos, y es la pantalla que más se usa: el presupuesto en 30
//                             segundos es el producto entero.
//   · `renderJobDetailView` — 6 cortos, y tiene LOS DOS PEORES DEL ÁRBOL (14,0 y 19,6 px de área
//                             de toque). Se usa DE PIE EN OBRA, con una mano y con guantes.
//
// ⚠️ `renderSettingsView` tiene MÁS (10) y NO entra: es configuración —se toca sentado y una vez—
// y arrastra 9 nodos «sin pintar» que nadie ha mirado. Un guard sobre una población que no se sabe
// leer entra ciego. Entra el día que alguien mire esos nueve.
//
// Los datos de muestra son los del censo de SCRUM-787: sin ellos las dos se quedan en su estado
// vacío y medirían otra pantalla.
const DATOS_791 = (url) => {
  const u = String(url || '');
  if (u.includes('/admin/merchant')) return { id: 1, name: 'Fontanería Soler' };
  if (/\/admin\/customers/.test(u)) return CLIENTES_DE_MUESTRA;
  if (/\/albaranes\//.test(u)) return { id: 1, estado: 'borrador', lines: [], items: [] };
  return [];
};
/** El elemento de la SONDA: 12 px, deliberadamente por debajo de todo. */
const SONDA_TEXTO = '·';
const SONDA_HTML = '<button id="__sonda-791" style="width:12px;height:12px;padding:0;border:0">' + SONDA_TEXTO + '</button>';

/**
 * SCRUM-711 · LAS SONDAS DE UMBRAL. La de 12 px demuestra que el medidor ve algo pequeño; éstas
 * demuestran que el guard aplica EL MÍNIMO DE CADA ANCHO, y lo hacen en cada pasada:
 *     40 px a ≤768 → CAE    ·    30 px a >768 → CAE    ·    37 px a >768 → PASA
 * La de 30 es la que impide quedarse ciego en escritorio: un `btn-sm` haciendo de acción primaria.
 * La de 37 es la que impide volver a exigir 44 allí: es exactamente lo que medía «Nuevo cliente».
 * `min-height:0` y `box-sizing` para que midan lo que dicen, sin reglas de la hoja por medio.
 */
const SONDA_40 = 'sonda-40';
const SONDA_30 = 'sonda-30';
const SONDA_37 = 'sonda-37';
const SONDAS_UMBRAL_HTML =
  '<button style="display:block;box-sizing:border-box;width:120px;height:40px;min-height:0;padding:0;border:0;margin:12px 0">' + SONDA_40 + '</button>'
  + '<button style="display:block;box-sizing:border-box;width:120px;height:30px;min-height:0;padding:0;border:0;margin:12px 0">' + SONDA_30 + '</button>'
  + '<button style="display:block;box-sizing:border-box;width:120px;height:37px;min-height:0;padding:0;border:0;margin:12px 0">' + SONDA_37 + '</button>';

/**
 * SCRUM-1603d · LA SONDA TAPADA: un campo `.input` de 40 px con los 10 de arriba cubiertos por un bloque
 * que no es interactivo. Caja 40, toque 30: si la línea impresa dijera la misma cifra dos veces, se ve.
 * Se añade a la página de Clientes DESPUÉS de medirla, así que no entra en ningún recuento.
 */
const SONDA_TAPADA_HTML = '<div style="position:relative;width:120px;height:40px;margin:12px 0">'
  + '<input id="__sonda-1603" class="input" style="display:block;box-sizing:border-box;width:120px;height:40px;min-height:0;padding:0;border:0;margin:0">'
  + '<div style="position:absolute;left:0;top:0;width:120px;height:10px"></div></div>';
const envolver = (cuerpo) => `<!doctype html><html lang="es"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${HOJAS_DEL_PANEL}
</head><body><div class="view-container">${cuerpo}</div></body></html>`;

// ═══ SCRUM-795 · LOS DATOS DE LA FICHA 360 ════════════════════════════════════════════════════
//
// El fixture vive en `_pagina-panel.mjs`, compartido con el censo de SCRUM-787: el guard vigila y
// el censo cuenta, y tienen que estar hablando de LA MISMA pantalla.
const DATOS_795 = (url) => {
  const u = String(url || '');
  if (/\/admin\/customers\/\d+\/detail/.test(u)) return DETALLE_360_DE_MUESTRA;
  if (u.includes('/admin/merchant')) return { id: 1, name: 'Fontanería Soler' };
  return [];
};

// ═══ SCRUM-1167 · LOS DATOS DE PROVEEDORES ═══════════════════════════════════════════════════
//
// Una fila, para que se pinten sus acciones («Editar», «Desactivar», «Borrar»). Sin ella la vista
// se queda en su estado vacío y no habría ningún «Borrar» que medir. Sin teléfono a propósito:
// no hace falta ninguno para medir un botón.
const DATOS_1167 = (url) => {
  const u = String(url || '');
  if (u.includes('/admin/merchant')) return { id: 1, name: 'Fontanería Soler' };
  if (/\/admin\/providers/.test(u)) {
    return { ok: true, items: [{ id: 5, name: 'ZZPROVEEDOR de prueba', phone: null, email: 'p@x.com', isActive: true }] };
  }
  return [];
};

/**
 * SCRUM-1172 · EL TRABAJO CON UNA FACTURA PENDIENTE DE COBRO — para que salgan «📲 Confirmar
 * Bizum recibido», «Marcar como PAGADA», el «⋯» de las secundarias (Recordar pago/Reenviar por
 * WhatsApp) y «Enlace de pago», que son justo los botones de COBRO que el ticket manda medir
 * PRIMERO. Vive AQUÍ, no en `_pagina-panel.mjs`: el fixture compartido (`TRABAJO_DE_MUESTRA`) lo
 * usa también `censo:tactil-panel`, y tocarlo le cambiaría el número a ESE instrumento sin que
 * este ticket lo haya medido — la misma lección de SCRUM-1167 con `DATOS_1167`, un fixture local
 * para una superficie local.
 */
const DATOS_1172 = (url) => {
  const u = String(url || '');
  if (u.includes('/admin/merchant')) return { id: 1, name: 'Fontanería Soler' };
  if (/\/admin\/jobs\/\d+\/gastos/.test(u)) return [];
  if (/\/admin\/jobs\/\d+$/.test(u)) {
    return {
      id: 1, titulo: 'Reforma de baño', status: 'en_curso',
      // El teléfono en el RANGO IMPOSIBLE `34 0XX XXX XXX` (SCRUM-262), como el resto de esta casa.
      customer: { id: 5, name: 'Ana Ruiz', phone: '34000000005' },
      direccion: 'Calle Mayor 1',
      albaranes: [],
      quote: null,
      invoices: [{
        id: 30, number: 'F-2026-0030', status: 'pending',
        total: 250, currency: 'EUR', createdAt: '2026-09-01T09:00:00.000Z',
        // `chargeId` pinta el botón de Bizum; `payToken`, el «Enlace de pago». Sin los dos, la
        // fila de cobro se queda con SOLO «Marcar como PAGADA» y no mide lo que el ticket manda.
        // SCRUM-1840 · y `estadoDelCobro: 'pending'`: desde 1840 el Bizum solo se pinta con el cobro
        // pendiente (el único que el servidor deja confirmar). Sin él, este guard sale CIEGO.
        chargeId: 99, payToken: 'tok-1172', estadoDelCobro: 'pending',
      }],
    };
  }
  return [];
};

/**
 * 🔴 SCRUM-1167 · LA CLASE DE LAS ACCIONES IRREVERSIBLES SE MIDE POR SU EFECTO, NO POR ESTAR.
 *
 * SCRUM-786 le puso `accion-irreversible-btn-44` a «Borrar» proveedor y su test comprobaba que el
 * botón LLEVARA la clase. La llevaba, y medía 30 px en escritorio: `.btn.btn-sm` (0,2,0) le ganaba
 * a `.accion-irreversible-btn-44` (0,1,0). Tres capas verdes y el botón mal.
 *
 * Aquí se exige lo que la clase promete: 44 px de área de toque EN TODOS LOS ANCHOS —también en
 * escritorio, donde el mínimo general es 36—, porque el criterio del fundador (SCRUM-786, com.
 * 16266) es que una acción irreversible no se pulse de refilón. NO hay excepción posible: estos
 * botones no pasan por la lista de excusas. Y la superficie declara qué irreversibles TIENE que
 * encontrar: si no aparecen, es ceguera, no limpieza.
 */
const CLASE_IRREVERSIBLE = 'accion-irreversible-btn-44';

const SUPERFICIES_791 = [
  // 🔴 SCRUM-794 · 6-sep-2026 · 8 → 7, y el que falta VA NOMBRADO. Este suelo hizo justo lo que
  // se le pide: saltó en cuanto la pantalla dejó de pintar uno de los objetivos censados. No era
  // un fallo, era el aviso, así que se DECIDE en vez de bajar el número y seguir.
  //
  // El que se ha ido está identificado corriendo ESTE MISMO guard sobre el árbol de antes
  // (`ff4e1c4a`), no restando 8 − 7: allí salían DOS excusados con el mismo selector
  // —`BUTTON.btn.btn-secondary «+ Añadir línea»` y `«Limpiar formulario»`, los dos a 36,8 px— y
  // aquí sólo queda el segundo. El primero era el duplicado del rótulo que el fundador mandó
  // borrar: había dos «+ Añadir línea» idénticos y se queda el de abajo, que mide 44,9 px y por
  // eso nunca estuvo entre los cortos. O sea que la vista no ha dejado de pintar nada que
  // debiera: hay un objetivo menos porque hay un botón menos, y encima uno que no cumplía AB6.
  //
  // 🔴 SCRUM-711 · 15-sep-2026 · 7 → 4, y los tres que faltan VAN NOMBRADOS. El guard pasó a exigir el
  // mínimo de CADA ancho (44 hasta 768, 36 por encima, como DESIGN.md) y estos tres sólo eran cortos
  // en escritorio. Identificados comparando la salida de ESTE guard con 44 fijo y con el mínimo por
  // ancho, no restando:
  //     «Generar presupuesto»         BUTTON.btn.btn-primary                    36,7 px a 929 · cumple a 390
  //     «Limpiar formulario»          BUTTON.btn.btn-secondary                  36,7 px a 929 · cumple a 390
  //     «💾 Guardar como plantilla»   BUTTON.btn-ghost.btn-sm.quote-header-btn  36,7 px a 929 · cumple a 390
  // Siguen los cuatro que son cortos TAMBIÉN en móvil: «✨ Sugerir con IA», «📋 Usar plantilla»,
  // «+ Añadir descuento» y las casillas de 17 px. Nada de la pantalla ha dejado de pintarse.
  // 🔴 SCRUM-915d · EL EDITOR SE MIDE CON TODOS SUS PASOS ABIERTOS, y es una decisión declarada.
  // Desde los pasos (v3), al entrar sólo se ve el paso Cliente: medido tal cual, este guard veía 5
  // pulsables y se declaraba CIEGO (sus cortos declarados viven en Conceptos y en Condiciones). El
  // tamaño de un botón no depende de qué paso esté abierto, así que `abrirTodosLosPasos` cambia
  // SÓLO las clases de estado antes de serializar y la población vuelve a ser la de siempre. Lo que
  // esto provoca —la visibilidad— no es lo que juzga; que los pasos se abran y se cierren como deben
  // lo juzga `guard:pasos-del-editor`.
  // 🔴 SCRUM-1148 · 26-sep-2026 · 4 → 2, y los dos que salen VAN NOMBRADOS. Regla por contenedor a
  // 44 px (`.quote-lines-header > .btn-sm`), medidos con ESTE guard antes y después:
  //     «✨ Sugerir con IA»    BUTTON.btn-ghost.btn-sm                   30,7 → cumple a 929 y a 390
  //     «📋 Usar plantilla»    BUTTON.btn-ghost.btn-sm.quote-header-btn  30,7 → cumple a 929 y a 390
  // 🔴 SCRUM-1158 · 15-oct-2026 · 2 → 1, y el que sale VA NOMBRADO:
  //     «+ Añadir descuento»   BUTTON.btn-ghost.btn-sm   43,6 → cumple a 929 y a 390
  // No cambió el botón: cambió el BANCO. Su 43,6 era el `<span>` «Descuento global», que el
  // producto oculta con `hidden` y el mini-DOM pintaba (no reflejaba la propiedad). Con el banco
  // arreglado ese campo ya no sale en la página serializada y el botón mide sus 44. Lo nombró el
  // detector de sobrantes, medido con ESTE guard antes y después. Sigue: las casillas de 17 px.
  // S2: 🔴 SCRUM-962f · 1 → 0. El último corto eran las casillas de «Ajustes del documento» a 17 px
  // S2: (radios «Razón social / Nombre comercial» y «Incluir descripción en el PDF»): ahora su etiqueta
  // S2: sube a 44 y el control lleva un `::before` de 44 (styles.css, bloque SCRUM-962f). Medido con
  // S2: ESTE guard antes (1, verde) y después (0: CIEGO + excepción SOBRANTE, que es lo que pide bajar).
  { ruta: '/__quotes', vista: 'renderQuotesView', titulo: 'editor de presupuesto', distintosEsperados: 0,
    origen: 'SCRUM-962f (22-oct-2026, casillas de Ajustes del documento a 44)', preparar: abrirTodosLosPasos },
  // 🔴 SCRUM-848 · `datos` NO es una excepción nueva ni un número tocado: es la SUPERFICIE.
  //
  // Sin él, el banco montaba esta ficha con `{}` — un Trabajo SIN `status`, que el producto no
  // puede producir. Mientras `jobNextAction` caía al nivel 5 con cualquier estado eso pasaba por
  // una pantalla normal; SCRUM-823 le puso puerta por estado y el CTA del héroe desapareció, así
  // que el suelo saltó: 5 cortos donde el censo midió 6, y `BUTTON.btn-primary` «caducada».
  //
  // El guard tenía razón en ponerse rojo. Lo que no era medible es lo que se ha arreglado: se le
  // da un Trabajo que EXISTE. `distintosEsperados` sigue en 6 y las cinco excepciones están
  // intactas — y con la superficie real vuelven a salir exactamente 6, con `BUTTON.btn-primary
  // «+ Nuevo albarán»` a 37,0 px, que es literalmente lo que su excepción decía. Si el diagnóstico
  // fuera otro, el número no habría caído justo ahí.
  //
  // El fixture es el COMPARTIDO con el censo de SCRUM-787 (`_pagina-panel.mjs`): con uno propio,
  // el veredicto del guard y el número del censo dejarían de hablar de la misma pantalla.
  //
  // 🔴 SCRUM-711 · 15-sep-2026 · 6 → 5, y el que falta es justo el que nombraba el párrafo de arriba:
  // `BUTTON.btn-primary «+ Nuevo albarán»` a 37,0 px. Sólo era corto a 929; con el mínimo de
  // escritorio de DESIGN.md (36) cumple, y su excepción se retiró.
  // 🔴 SCRUM-962 · 22-sep-2026 · 5 → 1: arreglados la miga «Trabajos» (`.detail-miga-link` con
  // `min-height`+`min-width`), «+ Nuevo albarán»/«Parte de trabajo»/«+ Añadir gasto» y «Cambiar»
  // (opt-in `.job-toolbar-btn-44`, sin tocar `.btn-sm` en general). Queda la casilla de 14 px
  // (deuda declarada, mismo patrón que `.quote-line__suplido`: la etiqueta lleva el área, no el
  // checkbox nativo — ver `docs/master/SCRUM-962.md`).
  // 🔴 SCRUM-917g · 25-sep-2026 · 1 → 0, RETIRADA — Y ERA UN ERROR, corregido en SCRUM-1172
  // (27-sep-2026; ver la entrada de `renderJobDetailView` en `SUPERFICIES_791`, más abajo). «La
  // casilla de precios sale de la barra de Documentos»: la única deuda CONOCIDA (la casilla de
  // 14 px) dejó de estar. Con CERO deuda CONOCIDA la ficha salió de esta lista citando
  // `npm run censo:tactil-panel` como red — y esa red **no corre en ningún sitio automático ni
  // bloquea nada** (medido por S0, SCRUM-1172: no está en los workflows, ni en
  // `guards-visuales.mjs`, ni en `test`). (SCRUM-1178, 15-oct-2026: desde SCRUM-1179-C SÍ corre en
  // cada PR, en el job informativo; cuenta, pero sigue sin bloquear nada.) Cero deuda CONOCIDA no es cero deuda: es que nadie
  // miraba, y detrás había botones de COBRO a 30 px («📲 Confirmar Bizum recibido», acciones de
  // cobro, «Enlace de pago»).
  //
  // 🔴 Y EL PRECEDENTE QUE CITABA ESTA MISMA LÍNEA ERA FALSO, y se retira aquí: decía que la ficha
  // salía «igual que providers/templates/albaranDetail». `git log -S` sobre esos tres nombres de
  // vista en este fichero da CERO apariciones — Plantillas y el detalle del Albarán NUNCA
  // entraron en este guard (no es que se retiraran: nunca estuvieron), y Proveedores YA VOLVIÓ
  // (SCRUM-1167, con su propia deuda real). Un precedente inventado es peor que ninguno: justifica
  // la siguiente retirada con una cita que no resiste `git log`.
  //
  // Las quince superficies restantes del censo de SCRUM-787 (Plantillas y el detalle del Albarán
  // entre ellas) SIGUEN sin vigilarse aquí — eso es cierto y se mantiene así, con `distintosEsperados`
  // ausente a propósito: un número inventado no defendería nada que el «detector de sobrantes» de
  // abajo no proteja solo. Se miden con `npm run censo:tactil-panel`, que es un CENSO —desde
  // SCRUM-1179-C corre en cada PR en el job informativo, pero NO bloquea— y así hay que leerlo: sin
  // la promesa de una red que no existe.
  // 🔴 SCRUM-795 · LA FICHA 360, y por qué entra AHORA y no en SCRUM-791.
  //
  // El censo de SCRUM-787 no pudo proponerla: la 360 nunca llegó a montarse. El banco llamaba a
  // todas las vistas con UN argumento y ésta necesita dos —`renderCustomer360View(caja, id)`, como
  // hace `app.js:314`—, así que se quedaba en 2 nodos y el censo la declaraba NO MEDIDA. No era
  // una vista sin objetivos cortos: era una vista sin medir. Entra con `args`.
  //
  // Y entra porque este ticket le AÑADE un objetivo: el botón «🔗 Portal», que para un cliente sin
  // token no existía. Meter el botón y no meter la vista sería dejar la deuda sin contador.
  // SCRUM-1841 c.22708 · 7 → 6: la cabecera de acciones llega a 44 px por contenedor; suelo recalculado, solo endurece.
  // SCRUM-1845 c.22728 · 6 → 2 (SCRUM-1850): pestañas, enlaces y campo a 44 por contenedor; quedan los dos `.btn-sm` no primarios. Solo endurece.
  { ruta: '/__cliente360', vista: 'renderCustomer360View', titulo: 'ficha 360 del cliente',
    datos: DATOS_795, args: ARGUMENTOS_DE_VISTA.renderCustomer360View, distintosEsperados: 2,
    origen: 'SCRUM-1850 (25-nov-2026, pestañas, enlaces y campo de la ficha a 44 px por contenedor)' },
  // 🔴 SCRUM-1167 · PROVEEDORES VUELVE, y por qué. SCRUM-786 la sacó de aquí con «cero deuda
  // conocida», y la deuda existía: «Borrar» medía 30 px en escritorio. Una superficie que no se
  // vigila no tiene deuda conocida porque nadie la mira. Vuelve con `irreversibles`: los textos de
  // las acciones irreversibles que TIENE que encontrar, medidas contra 44 px en todos los anchos.
  { ruta: '/__proveedores', vista: 'renderProvidersView', titulo: 'lista de Proveedores',
    datos: DATOS_1167, irreversibles: ['Borrar'], distintosEsperados: 2,
    origen: 'SCRUM-1167 (27-sep-2026, medido con la lista de excepciones VACÍA)' },
  // 🔴 SCRUM-1172 · LA FICHA DEL TRABAJO VUELVE — y por el mismo motivo que Proveedores en 1167:
  // SCRUM-917g la retiró con «cero deuda conocida», y la deuda existía: 17 de sus 20 `btn-sm`
  // medían 30 px, varios de COBRO («📲 Confirmar Bizum recibido», «Marcar como PAGADA», el «⋯» de
  // las secundarias, «Enlace de pago»). S2 ya los sube a 44 en el código (SCRUM-1172, parte S2,
  // `.job-toolbar-btn-44`); esto es la parte de S3: que el navegador lo compruebe, con los datos
  // que hacen SALIR a los botones de cobro (`DATOS_1172`, arriba) — sin factura pendiente no hay
  // Bizum que medir, y medir la pantalla vacía sería medir otra pantalla.
  //
  // Argumentos: `renderJobDetailView(container, jobId)` — SIN `id` no hay fetch y la vista no monta.
  // 🔴 SCRUM-1193 · 28-sep-2026 · 1 → 0, RETIRADA A PROPÓSITO porque el CÓDIGO MEJORÓ: el único corto
  // era el «⋯» de `overflowMenu`, que sube a 44 × 44 en el propio componente (styles.css,
  // `.overflow-trigger.btn-ghost.btn-sm`). Medido con este guard en Edge: la ficha cumple a 929 y a
  // 390 con la lista de excepciones VACÍA. Lo que impide que un cero sea ceguera no es este número:
  // son `conocidos` (los botones de cobro, con nombre, tienen que salir) y las sondas del umbral.
  { ruta: '/__job', vista: 'renderJobDetailView', titulo: 'ficha del Trabajo',
    datos: DATOS_1172, args: [1], distintosEsperados: 0, preparar: abrirTodasLasPestanas,
    // SCRUM-1855 · el Bizum solo se pinta con Bizum manual encendido: sin la bandera, este guard sale CIEGO.
    globales: { appBizumManualEnabled: true },
    // Los de COBRO primero (aceptación #4): si cualquiera deja de pintarse, CIEGO — no un cero que
    // parezca limpieza. «Marcar como PAGADA» y «📲 Confirmar Bizum recibido» son los dos que la
    // fixture de `DATOS_1172` existe para sacar a pantalla.
    conocidos: ['Marcar como PAGADA', '📲 Confirmar Bizum recibido'],
    origen: 'SCRUM-1193 (28-sep-2026, medido con la lista de excepciones VACÍA: 0 cortos; SCRUM-1172 midió 1, el «⋯», ya arreglado)' },
];
for (const s of SUPERFICIES_791) {
  const p = await paginaDeVista(RAIZ, s.vista, { datos: s.datos || DATOS_791, args: s.args || [], minimoNodos: 10, preparar: s.preparar || null, globales: s.globales || {} });
  s.aviso = p.aviso;
  s.html = p.html && envolver(p.html);
  s.htmlSonda = p.html && envolver(p.html + SONDA_HTML + SONDAS_UMBRAL_HTML);
}

const srv = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p === '/__panel' && PANEL_HTML) {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    return res.end(PANEL_HTML);
  }
  // SCRUM-791 · las dos superficies nuevas y sus gemelas con sonda.
  for (const s of SUPERFICIES_791) {
    if (p === s.ruta && s.html) {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end(s.html);
    }
    if (p === s.ruta + '__sonda' && s.htmlSonda) {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end(s.htmlSonda);
    }
  }
  if (p === '/') p = '/index.html';
  const abs = path.join(PUBLIC, p);
  if (!abs.startsWith(PUBLIC) || !fs.existsSync(abs) || fs.statSync(abs).isDirectory()) { res.writeHead(404); return res.end('no'); }
  res.writeHead(200, { 'Content-Type': TIPOS[path.extname(abs)] || 'application/octet-stream' });
  res.end(fs.readFileSync(abs));                 // del DISCO en cada petición
});

const decir = (s) => console.log(s);

// ═════════════════════════════════════════════════════════════════════════════════════════════
// SCRUM-1336 · «NO SUPE MIRAR» NO ES «HAY UN BOTÓN CORTO».
//
// Aquí había UNA cuenta (`fallos`) y un solo `mal()` para las dos cosas, y las dos salían con 1.
// Visto correr (docs/master/evidencias/scrum1336/): con la barra de anuncio fuera de la página
// —tres «NO SUPE MIRAR / CIEGO» y ningún botón corto— salía 1 y decía «3 problema(s). AB6 no se
// baja». Quien lo viera buscaba un botón de 30 px donde sólo había un censo que no encontró qué medir.
//
// Ahora son dos sumideros y el código lo da `veredictoDe`: 1 si hay hallazgos, 2 si sólo hay ciegos.
//
//   hallazgo ....... se ha MEDIDO y está mal: un táctil corto, una irreversible por debajo de 44, o
//                    una excepción que ya no hace falta.
//   noSupeMirar .... no se ha podido medir, o el INSTRUMENTO falla su propio control (el scroll no
//                    discrimina, una sonda de tamaño conocido sale mal, falta un conocido). De eso
//                    no se da veredicto.
//
// 🔴 Y UN JUICIO QUE UN CIEGO VUELVE FALSO: «EXCEPCIÓN CADUCA / SOBRANTE» se deduce de NO haber
// visto corto un selector en NINGÚN ancho. Si algún ancho de esa superficie no se midió, no haberlo
// visto no dice nada: contarlo como hallazgo sería pintar el mismo ciego de 1 por otra puerta. Con
// algún ancho sin medir, las excepciones de esa superficie quedan SIN JUZGAR, y se dice.
//
// Los dos sumideros son del módulo y no de cada ancho a propósito: si un ancho LANZA a mitad, lo
// que ya había encontrado no se pierde.
// ═════════════════════════════════════════════════════════════════════════════════════════════
const hallazgos = [];
const ciegos = [];
const hallazgo = (s) => { console.error(s); hallazgos.push(s); };
const noSupeMirar = (s) => { console.error(s); ciegos.push(s); };
/** Lo que devuelve cada ancho a `recorrerCasos`: sus cuentas ya están apuntadas arriba. */
const YA_APUNTADO = Object.freeze({ hallazgos: Object.freeze([]), ciegos: Object.freeze([]) });

// SCRUM-620 · el servidor se levanta por el módulo común: el ÚNICO sitio donde se decide
// qué pasa si NO se puede. Antes cada guard hacía su propio `listen` sin tratar el error, y un
// puerto ocupado subía como excepción → exit 1 → la puerta lo pintaba `rojo(1)`, o sea «he
// encontrado un defecto». Ahora para con 4 y lo dice.
PUERTO = await levantarServidor(srv, PUERTO);
// SCRUM-617 · el arranque pasa por el módulo común: es el ÚNICO sitio donde se decide cómo
// arranca el navegador. Antes cada guard lo escribía a mano y el flag de aislamiento se
// propagó por COPIA de uno a otro — por eso el más antiguo (contraste) se quedó sin él. Y aquí
// está lo que arregla este ticket: si no levanta, `lanzarNavegador` PARA con código 3 («no
// pude arrancarlo»), que no es 2 («no lo encuentro») ni 1 («he encontrado un defecto»).
// La comprobación de existencia que había aquí SALE: segunda copia del suelo; el módulo común
// ya para con 2 si no hay navegador.
process.on('exit', () => { try { srv.close(); } catch { /* ya cerrado */ } });
const navegador = await lanzarNavegador(puppeteer, { headless: 'new' });

// SCRUM-1603 · TRAS CADA `goto`, LA FUENTE. `font-display: swap` pinta con la de reserva hasta que
// llega Inter: medir en el `load` a pelo mide unas veces una y otras la otra. Toda navegación de este
// guard va seguida de esto, y una página cuyas caras no cargan es un CIEGO, no un verde.
// ⚠️ El `goto` se queda escrito en cada sitio, con su URL literal: `_solape-de-guards.mjs` (SCRUM-548)
// sabe qué página mide cada guard LEYENDO esos `goto`, y un ayudante que navegara por dentro los
// volvería invisibles (medido: el `5×/index.html` bajaba a 4× y `scrum548` caía).
const fuentesVistas = new Map();
const esperarLaFuente = async (page, ruta) => {
  const f = await esperarFuentes(page);
  const ceguera = cegueraDeLaFuente(f, ruta);
  if (ceguera) noSupeMirar('   ' + ceguera);
  fuentesVistas.set(decirFuente(f), (fuentesVistas.get(decirFuente(f)) || 0) + 1);
  return f;
};

/** El código que corre DENTRO de la página. Va como cadena para poder inyectarlo dos veces. */
const MEDIDOR = `(async (INTERACTIVOS, MIN, DESTAPAR_SELS, CON_SCROLL) => {
  const espera = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

  const destapados = [];
  for (const s of DESTAPAR_SELS) {
    const n = document.querySelector(s);
    if (!n) { destapados.push({ sel: s, ok: false }); continue; }
    n.removeAttribute('hidden');
    n.style.visibility = 'visible';
    n.style.display = '';
    destapados.push({ sel: s, ok: true });
  }
  await espera();

  const nombreDe = (el) => {
    let c = '';
    if (el.className && typeof el.className === 'string') c = el.className.trim().split(/\\s+/).filter(Boolean).join('.');
    return el.tagName + (c ? '.' + c : '');
  };
  const porQueNo = (el, x, y) => {
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden') return 'visibility:hidden';
    if (cs.display === 'none') return 'display:none';
    if (cs.pointerEvents === 'none') return 'pointer-events:none';
    if (Number(cs.opacity) === 0) return 'opacity:0';
    let p = el.parentElement;
    while (p) {
      const pc = getComputedStyle(p);
      const quien = '<' + p.tagName.toLowerCase() + (p.id ? '#' + p.id : '') + '>';
      if (pc.visibility === 'hidden') return 'un ancestro ' + quien + ' tiene visibility:hidden';
      if (pc.display === 'none') return 'un ancestro ' + quien + ' tiene display:none';
      if (Number(pc.opacity) === 0) return 'un ancestro ' + quien + ' tiene opacity:0';
      p = p.parentElement;
    }
    const arriba = document.elementsFromPoint(x, y)[0];
    if (!arriba) return 'no hay nada en ese punto: el elemento cae fuera del viewport';
    return 'lo tapa ' + nombreDe(arriba);
  };

  const todos = [...document.querySelectorAll(INTERACTIVOS)];
  const medidos = [], sinPintar = [], noTocables = [];

  for (const el of todos) {
    const r0 = el.getBoundingClientRect();
    const ficha = () => ({
      sel: nombreDe(el),
      texto: (el.textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 40) || '(sin texto)',
      seccion: (() => { const s = el.closest('section, footer, nav, header, div[id]'); return s ? (s.id || s.tagName.toLowerCase()) : '(suelto)'; })(),
    });
    if (!r0.width || !r0.height) { sinPintar.push({ ...ficha(), motivo: 'caja de 0×0' }); continue; }

    // 🔴 EL SCROLL, el árbitro y el afinado, los tres, viven en _medidor-de-toque.mjs.
    //    (Sin acentos graves: esto va DENTRO de un literal de plantilla y los cerraría.)
    const m = await window.__areaDeToque(el, INTERACTIVOS, { scroll: CON_SCROLL });
    const r = el.getBoundingClientRect();
    if (m.error) {
      const cx = r.left + r.width / 2;
      // El medidor dice QUE no se pudo; el porqué lo averigua este guard, que es quien lo reporta.
      const motivo = m.error.includes('no lo alcanza') ? porQueNo(el, cx, r.top + r.height / 2) : m.error;
      noTocables.push({ ...ficha(), caja: m.caja ?? +r.height.toFixed(1), motivo });
      continue;
    }
    medidos.push({ ...ficha(), caja: m.caja, tocable: m.tocable, cumple: m.tocable >= MIN });
  }
  return { medidos, sinPintar, noTocables, total: todos.length, destapados };
})`;

// SCRUM-1336 · `recorrerCasos` y no un `for`: un ancho que LANZA es un ciego de ESE ancho, y el otro se mide igual.
const recorridoLanding = await recorrerCasos(ANCHOS, async (ancho) => {
  const page = await navegador.newPage();
  const MIN = minimoPara(ancho);
  await page.setViewport({ width: ancho, height: 900 });
  await page.goto(`http://127.0.0.1:${PUERTO}/`, { waitUntil: 'load' });
  await esperarLaFuente(page, '/');

  decir('\n════════════════════════════════════════════════════════════════════════════');
  decir(`ANCHO ${ancho} px`);
  decir('════════════════════════════════════════════════════════════════════════════');

  // ── ⓪ CONTROL DEL SCROLL: ¿está el scroll haciendo algo, o me lo estoy creyendo? ─────────
  const sinScroll = await page.evaluate(`${FUENTE_MEDIDOR};${MEDIDOR}(${JSON.stringify(INTERACTIVOS)}, ${MIN}, ${JSON.stringify(DESTAPAR.map((d) => d.sel))}, false)`);
  await page.goto(`http://127.0.0.1:${PUERTO}/`, { waitUntil: 'load' });   // página limpia
  await esperarLaFuente(page, '/');
  const r = await page.evaluate(`${FUENTE_MEDIDOR};${MEDIDOR}(${JSON.stringify(INTERACTIVOS)}, ${MIN}, ${JSON.stringify(DESTAPAR.map((d) => d.sel))}, true)`);

  const pieSin = sinScroll.medidos.filter((m) => m.seccion === 'footer').length;
  const pieCon = r.medidos.filter((m) => m.seccion === 'footer').length;
  decir(`⓪ control del scroll · enlaces del pie medidos SIN scroll: ${pieSin}  ·  CON scroll: ${pieCon}`);
  if (pieCon === 0) {
    noSupeMirar('   🔴 NO SUPE MIRAR: ni con scroll aparece el pie. El cero de abajo sería ceguera.');
  } else if (pieSin >= pieCon) {
    noSupeMirar('   🔴 EL CONTROL NO DISCRIMINA: sin scroll se mide lo mismo. O el scroll no hace falta '
      + '(y este guard cree saber algo que no sabe), o el medidor no está usándolo.');
  } else {
    decir(`   ✅ el scroll es lo que hace visible el pie (+${pieCon - pieSin}). Sin él, este censo mentiría.`);
  }

  for (const d of DESTAPAR) {
    const hecho = r.destapados.find((x) => x.sel === d.sel);
    if (!hecho || !hecho.ok) {
      noSupeMirar(`   🔴 NO SUPE MIRAR: el destapar declarado \`${d.sel}\` ya no existe en la página. `
        + 'O la sección se retiró (actualiza DESTAPAR y di por qué) o el censo está ciego ahí.');
    }
  }

  decir(`\n① censo derivado · interactivos en el DOM: ${r.total}  ·  medidos: ${r.medidos.length}`
    + `  ·  sin pintar: ${r.sinPintar.length}  ·  presentes pero no tocables: ${r.noTocables.length}`);

  // ── ① SUELO ────────────────────────────────────────────────────────────────────────────
  if (r.medidos.length === 0) {
    noSupeMirar('   🔴 CIEGO: cero táctiles medidos. Eso no es «no hay defectos», es «no supe mirar».');
    await page.close();
    return YA_APUNTADO;
  }
  for (const c of CONOCIDOS[ancho] || []) {
    const n = r.medidos.filter(c.busca).length;
    const esperados = c.cuantos || 1;
    if (n < esperados) noSupeMirar(`   🔴 CIEGO: falta(n) ${c.nombre} — esperaba ${esperados}, medí ${n}. El verde del resto no vale.`);
  }

  // ── ② LOS QUE NO SE PUDIERON MEDIR, CON SU MOTIVO ──────────────────────────────────────
  if (r.noTocables.length) {
    decir('\n② presentes pero NO tocables (no son «pequeños»: es que ahí el dedo no los activa):');
    for (const m of r.noTocables) decir(`   · [${m.seccion}] ${m.sel} «${m.texto}» — caja ${m.caja}px — ${m.motivo}`);
  }

  // ── ③ EL VEREDICTO ─────────────────────────────────────────────────────────────────────
  const cortos = r.medidos.filter((m) => !m.cumple);
  const excusados = cortos.filter((m) => EXCEPCIONES.some((e) => e.sel === m.sel));
  const culpables = cortos.filter((m) => !EXCEPCIONES.some((e) => e.sel === m.sel));

  decir(`\n③ contra AB6 (${MIN} px) · cumplen: ${r.medidos.length - cortos.length}`
    + `  ·  se quedan cortos: ${cortos.length}  ·  de ésos, excusados con motivo: ${excusados.length}`);
  for (const m of culpables) {
    hallazgo(`   ✖ ${m.tocable}px < ${MIN} · [${m.seccion}] ${m.sel} «${m.texto}» (caja CSS ${m.caja}px)`);
  }
  for (const m of excusados) {
    const e = EXCEPCIONES.find((x) => x.sel === m.sel);
    decir(`   ⚠️ EXCEPCIÓN ${m.tocable}px · ${m.sel} — ${e.motivo}`);
  }
  if (!culpables.length) decir(`   ✅ todo lo que se puede pulsar llega a ${MIN} px.`);

  await page.close();
  return YA_APUNTADO;
}, (ancho) => `LANDING @${ancho}px`);
for (const c of recorridoLanding.ciegos) noSupeMirar(`   🔴 NO SUPE MIRAR · ${c}`);

/**
 * 🔴 SCRUM-782 · EXCEPCIONES **DEL PANEL**, y por qué existen separadas de las de la landing.
 *
 * En cuanto este guard miró la lista de Clientes por primera vez encontró TRECE objetivos cortos
 * que nadie había medido nunca: los botones `.btn-sm` de la pantalla, a **30,8–31,0 px** contra
 * los 44 de AB6 (caja CSS de 30 px). No son un estreno de hoy: llevan ahí desde que existen esas
 * acciones. Lo que estrena hoy es que se VEN.
 *
 * NO SE ABSORBEN CALLANDO Y NO SE ARREGLAN AQUÍ, y las dos mitades tienen motivo:
 *
 *   · Arreglar `.btn-sm` es tocar una clase compartida por TODA la aplicación —la usan la lista de
 *     clientes, la de presupuestos, los detalles…— y eso cambia el alto de botones en pantallas
 *     que este ticket no ha medido. Es una decisión de producto, no de una sesión.
 *   · Dejarlos sin declarar sería peor: el guard saldría rojo por algo ajeno a su ticket y el
 *     siguiente que lo viera lo apagaría, que es como muere un guard.
 *
 * ⚠️ LA EXCEPCIÓN ESTÁ ACOTADA AL PANEL A PROPÓSITO. Metida en la lista compartida excusaría
 * cualquier `.btn-sm` corto que apareciera MAÑANA en la landing, y eso sí sería bajar el umbral.
 *
 * QUIÉN LA RETIRA: el fundador, decidiendo qué hacer con `.btn-sm` (subirla a 44, o darle área con
 * un pseudo como se ha hecho aquí con la casilla). El día que se decida, esta lista se vacía.
 */
// SCRUM-1149 (J2, 20-oct-2026) · VACÍA. El fundador decidió el 21-sep (SCRUM-786 c.16266) la opción ③:
// reglas por contenedor, nunca `.btn-sm` global. La de la lista de Clientes (`.clientes-lista`,
// styles.css) da 36/44 px a «⬆ Importar clientes», «⬇ Clientes CSV», «Editar», «Portal» y
// «📊 Historial», y este guard pidió borrar las dos entradas por sobrantes. Una entrada nueva aquí
// vuelve a dejar sin vigilar a TODOS los botones de su selector en esta lista.
const EXCEPCIONES_PANEL = [];

// ═══ SCRUM-782 · SEGUNDA SUPERFICIE: EL PANEL (lista de Clientes) ═══════════════════════════
//
// A 929 y 390 px, que son los anchos con los que se midió el defecto. No se reutilizan los 1280 y
// 360 de la landing: 929 es donde el editor pasa a dos columnas y 390 es el móvil de referencia
// de esta casa, y son los que el ticket dejó medidos.
const ANCHOS_PANEL = [929, 390];
/** Por selector: si en ALGUNA anchura se queda corto, su excepción sigue haciendo falta. */
const vistosEnPanel = new Map();
/** SCRUM-1336 · en cuántos anchos se llegó a medir el panel. Con alguno sin medir, sus excepciones no se juzgan. */
let anchosDelPanelMedidos = 0;

if (!PANEL_HTML) {
  noSupeMirar(`   🔴 CIEGO: no he podido montar la vista del panel (${PANEL.aviso}). `
    + 'El verde de la landing NO cubre esta superficie, así que esto no se traga.');
} else {
  const recorridoPanel = await recorrerCasos(ANCHOS_PANEL, async (ancho) => {
    const page = await navegador.newPage();
    const MIN = minimoPara(ancho);
    await page.setViewport({ width: ancho, height: 900 });
    await page.goto(`http://127.0.0.1:${PUERTO}/__panel`, { waitUntil: 'load' });
    await esperarLaFuente(page, '/__panel');

    decir('\n════════════════════════════════════════════════════════════════════════════');
    decir(`PANEL · lista de Clientes · ANCHO ${ancho} px`);
    decir('════════════════════════════════════════════════════════════════════════════');

    const r = await page.evaluate(`${FUENTE_MEDIDOR};${MEDIDOR}(${JSON.stringify(INTERACTIVOS)}, ${MIN}, ${JSON.stringify([])}, true)`);

    decir(`① censo derivado · interactivos en el DOM: ${r.total}  ·  medidos: ${r.medidos.length}`
      + `  ·  sin pintar: ${r.sinPintar.length}  ·  presentes pero no tocables: ${r.noTocables.length}`);

    // ── SUELO ①: sin táctiles medidos no hay veredicto, hay ceguera.
    if (r.medidos.length === 0) {
      noSupeMirar('   🔴 CIEGO: cero táctiles medidos en el panel. Eso no es «no hay defectos».');
      await page.close();
      return YA_APUNTADO;
    }

    // ── SUELO ②, EL QUE IMPORTA: las CASILLAS DE SELECCIÓN tienen que estar entre lo medido.
    // Es el suelo que faltaba antes de SCRUM-782: el selector no las veía y el guard habría dado
    // verde sin mirarlas. Si un día vuelven a desaparecer del censo, esto lo dice.
    const casillas = r.medidos.filter((m) => m.sel.startsWith('INPUT'));
    const MINIMO_CASILLAS = ancho === 390 ? 4 : 5;   // a 390 la cabecera va oculta (`thead:none`)
    if (casillas.length < MINIMO_CASILLAS) {
      noSupeMirar(`   🔴 CIEGO: sólo ${casillas.length} casillas medidas y esperaba al menos `
        + `${MINIMO_CASILLAS}. O el selector volvió a dejarlas fuera, o la vista dejó de pintarlas: `
        + 'en los dos casos el verde de abajo no significa nada.');
    } else {
      decir(`   ✅ suelo: ${casillas.length} casillas de selección MEDIDAS (mínimo ${MINIMO_CASILLAS}).`);
    }

    if (r.noTocables.length) {
      decir('\n② presentes pero NO tocables (no son «pequeños»: ahí el dedo no los activa):');
      for (const m of r.noTocables) decir(`   · [${m.seccion}] ${m.sel} «${m.texto}» — caja ${m.caja}px — ${m.motivo}`);
    }

    const cortos = r.medidos.filter((m) => !m.cumple);
    const excusados = cortos.filter((m) => EXCEPCIONES_PANEL.some((e) => e.sel === m.sel));
    const culpables = cortos.filter((m) => !EXCEPCIONES_PANEL.some((e) => e.sel === m.sel));
    decir(`\n③ contra AB6 (${MIN} px) · cumplen: ${r.medidos.length - cortos.length}`
      + `  ·  se quedan cortos: ${cortos.length}  ·  de ésos, excusados con motivo: ${excusados.length}`);
    for (const m of culpables) {
      hallazgo(`   ✖ ${m.tocable}px < ${MIN} · [${m.seccion}] ${m.sel} «${m.texto}» (caja CSS ${m.caja}px)`);
    }
    // Las excepciones se IMPRIMEN una a una: una deuda que no se ve por pantalla deja de existir.
    for (const m of excusados) {
      const e = EXCEPCIONES_PANEL.find((x) => x.sel === m.sel);
      decir(`   ⚠️ EXCEPCIÓN ${m.tocable}px · ${m.sel} «${m.texto}» — ${e.motivo}`);
    }
    // Se apuntan para el control de sobrantes, que va DESPUÉS del bucle (ver abajo).
    for (const m of r.medidos) {
      if (!vistosEnPanel.has(m.sel)) vistosEnPanel.set(m.sel, { corto: false });
      if (!m.cumple) vistosEnPanel.get(m.sel).corto = true;
    }
    anchosDelPanelMedidos += 1;
    if (!culpables.length) decir(`   ✅ todo lo que se puede pulsar en el panel llega a ${MIN} px (o está excusado con motivo).`);

    // ── SCRUM-1603d · LA CAJA Y EL TOQUE de los `INPUT.input`, cumplan o no: es lo que se compara entre
    // Windows y el CI. Informa; el veredicto sigue siendo el de ③. Sin campos, o con la sonda mal, la
    // cifra no vale y se dice.
    const campos = lineasDeCampos(r.medidos, ancho);
    decir('\n④ caja y toque de los campos INPUT.input (informativo):');
    for (const l of campos) decir(l);
    if (!campos.length) noSupeMirar(`   🔴 CIEGO: ningún INPUT.input medido en Clientes @${ancho}px, y la vista lo pinta.`);
    await page.evaluate((html) => document.querySelector('.view-container').insertAdjacentHTML('beforeend', html), SONDA_TAPADA_HTML);
    const rt = await page.evaluate(`${FUENTE_MEDIDOR};${MEDIDOR}(${JSON.stringify('#__sonda-1603')}, ${MIN}, ${JSON.stringify([])}, true)`);
    const lineaSonda = lineasDeCampos(rt.medidos, ancho);
    for (const l of lineaSonda) decir(`${l} ← sonda tapada`);
    const mal = sondaTapadaMal(lineaSonda);
    if (mal) noSupeMirar(`   🔴 CIEGO: la sonda tapada de Clientes @${ancho}px no cuadra (${mal}): las cajas de arriba no valen.`);

    await page.close();
    return YA_APUNTADO;
  }, (ancho) => `PANEL/clientes @${ancho}px`);
  for (const c of recorridoPanel.ciegos) noSupeMirar(`   🔴 NO SUPE MIRAR · ${c}`);
}

// ═══ SCRUM-791 · LAS DOS SUPERFICIES NUEVAS ══════════════════════════════════════════════════
//
// Bucle APARTE, y a propósito: el de Clientes y sus `EXCEPCIONES_PANEL` no se tocan. Lo que
// funciona sigue igual y esto se suma.
//
// 🔴 LAS EXCEPCIONES VAN ACOTADAS A SU SUPERFICIE. Metidas en la lista compartida excusarían el
// mismo selector en CUALQUIER pantalla —incluida una que aparezca mañana—, y eso no es declarar
// una deuda: es bajar el umbral. Cada superficie declara las suyas y responde de ellas.
const EXCEPCIONES_791 = {
  renderQuotesView: [
    // 🔴 SCRUM-1158 · aquí estaba `BUTTON.btn-ghost.btn-sm` «+ Añadir descuento», la última, y era DEL
    // BANCO: caja de 44 px y 43,6 de toque a 390 porque el `<span>` «Descuento global» —oculto con
    // `hidden` en el producto, que nunca lo pinta junto al botón— salía visible en la página
    // serializada. El mini-DOM ya refleja `hidden` y el botón cumple a 929 y a 390. Retirada; la
    // nombró el detector de sobrantes.
    // SCRUM-1148 · aquí estaba `BUTTON.btn-ghost.btn-sm.quote-header-btn` «📋 Usar plantilla»: cumple
    // a 929 y a 390 con la regla por contenedor. Retirada; la nombró el detector de sobrantes.
    // 🔴 SCRUM-711 · AQUÍ HABÍA DOS EXCEPCIONES MÁS, y se retiran porque ya no tienen causa:
    // `BUTTON.btn.btn-primary` «Generar presupuesto» y `BUTTON.btn.btn-secondary` «Limpiar formulario».
    // Los dos miden 36,7 px a 929 y cumplen a 390: sólo existían porque el guard exigía 44 en
    // escritorio, más de lo que dice DESIGN.md. Con el mínimo por ancho, el detector de sobrantes
    // las nombró a las dos. (La de «Limpiar formulario» ya había perdido una víctima en SCRUM-794.)
    // S2: SCRUM-962f · aquí estaba `INPUT` «casillas del editor a 17,0 px… Sin decidir». Decidido y
    // S2: hecho: se les da área EN ESTE SITIO (acotado a `.quote-ajustes`), como pedía el motivo. Cumple a
    // S2: 929 y a 390; la nombró el detector de sobrantes. Retirada.
  ],
  // 🔴 SCRUM-795 · LA FICHA 360 · SIETE CORTOS DE SIETE, y uno lo pongo YO.
  //
  // Medido el 7-sep-2026 a 929 y 390 px con la superficie recién metida y ESTA LISTA VACÍA, que es
  // la única forma de ver lo que hay antes de excusar nada: 7 interactivos, 7 por debajo de 44.
  //
  // 🔴 EL QUE AÑADE ESTE TICKET NO SE ESCONDE DETRÁS DE LA DEUDA VIEJA. El botón «🔗 Portal» mide
  // 30,9 px a 929 y 30,6 a 390 (caja CSS 30, área de toque 80 × 30) y ANTES NO EXISTÍA para un
  // cliente sin token: donde no había objetivo corto ahora hay uno. Que la clase sea vieja no hace
  // vieja la deuda.
  //
  // ⚠️ Y HAY QUE DECIR CÓMO FALLA ESTE MECANISMO: las excepciones casan por SELECTOR, y
  // `BUTTON.btn-secondary.btn-sm` es el mismo para «✎ Editar» (que ya estaba) y para «🔗 Portal»
  // (que pongo yo). Una sola línea excusa a los dos y no sabe distinguirlos. No se arregla aquí
  // —tocar el emparejador cambiaría el veredicto de las otras dos superficies, que son de otras
  // sesiones—, así que se declara: el motivo NOMBRA a los dos y el guard imprime cada elemento con
  // su texto y sus píxeles, uno por uno. Quien lea la salida ve «🔗 Portal 30,9px» escrito.
  renderCustomer360View: [
    { sel: 'BUTTON.btn-ghost.btn-sm', motivo: 'clase compartida `.btn-sm` (30,5–31,0 px) — «← Volver a Clientes» y «Ver →». Pre-existentes. Las retira el fundador al decidir sobre `.btn-sm` (SCRUM-786; SCRUM-787 midió que 57 de los 76 cortos del panel son de esa clase).' },
    // SCRUM-1841 c.22708 · retiradas `BUTTON.btn-secondary.btn-sm` y `BUTTON.btn-primary.btn-sm`: cumplen por contenedor; las nombró el detector de sobrantes.
    // SCRUM-1845 c.22728 · retirada `BUTTON` (SCRUM-1850): las pestañas cumplen por `.c360-pestanas > button`; la nombró el detector de sobrantes.
  ],
  // 🔴 SCRUM-1167 · medido el 27-sep-2026 con esta lista VACÍA: tres cortos a 929 (30,7 px) y
  // ninguno a 390. «Borrar» era uno de los tres y se ARREGLA en el código (no se excusa: las
  // irreversibles no pasan por esta lista). Quedan los dos de abajo, y se declaran porque son
  // `.btn-sm` de siempre, la misma decisión pendiente del fundador que en las demás pantallas.
  renderProvidersView: [
    { sel: 'BUTTON.btn.btn-secondary.btn-sm', motivo: 'clase compartida `.btn-sm` — «Editar» y «Desactivar/Activar» de cada fila, 30,7 px a 929 y 44 px a 390 (la tabla apila en móvil). Pre-existentes, no irreversibles. Las retira el fundador al decidir sobre `.btn-sm` (SCRUM-786/787).' },
  ],
  // SCRUM-917g bajó su última deuda conocida (la casilla de 14 px) a cero y la superficie SALIÓ de
  // SUPERFICIES_791 citando una red que no corre (SCRUM-1172). SCRUM-711 retiró aquí `BUTTON.
  // btn-primary` «+ Nuevo albarán» (37,0 px, sólo corto en escritorio) y SCRUM-962 las tres de
  // «Cambiar»/«+ Nuevo albarán»/«Parte de trabajo»/miga «Trabajos» — las nombró el detector de
  // sobrantes/caducas, no se inventan.
  //
  // 🔴 SCRUM-1172 · Y AL VOLVER A MEDIR, HABÍA UNA DEUDA NUEVA QUE NADIE HABÍA VISTO: el «⋯» de las
  // acciones secundarias (Recordar pago/Reenviar por WhatsApp) mide 30-31 px. No es un `btn-sm` DE
  // ESTA PANTALLA: `overflowMenu` vive en `public/dashboard/js/api.js` y lo comparten otras vistas,
  // así que subirlo aquí no es una decisión de esta sesión ni de este ticket —que es el INSTRUMENTO,
  // no el arreglo—. Se declara, con su cifra, y se reporta aparte (ver docs/master/SCRUM-1172.md).
  // SCRUM-1193 · RETIRADA: el «⋯» sube a 44 × 44 en el propio componente (styles.css,
  // `.overflow-trigger.btn-ghost.btn-sm`), así que la excepción ya no tiene causa. La ficha queda
  // vigilada sin excusas.
  renderJobDetailView: [],
};

for (const s of SUPERFICIES_791) {
  if (!s.html) {
    noSupeMirar(`   🔴 CIEGO: no he podido montar «${s.vista}» (${s.aviso}). No se cuenta como cero: `
      + 'esa superficie NO está medida.');
    continue;
  }
  const excs = EXCEPCIONES_791[s.vista] || [];
  const vistos = new Map();          // selector → { corto } — para el detector de sobrantes
  const distintos = new Set();       // sel|texto — para el suelo que reencuentra lo ya medido
  let anchosMedidos = 0;             // SCRUM-1336 · con alguno sin medir, sus excepciones no se juzgan

  const recorridoSuperficie = await recorrerCasos(ANCHOS_PANEL, async (ancho) => {
    const page = await navegador.newPage();
    const MIN = minimoPara(ancho);
    await page.setViewport({ width: ancho, height: 900 });

    // ✅ LA SONDA, superficie por superficie y anchura por anchura. Un objetivo de 12 px inyectado
    // TIENE que salir corto. La superficie que no lo caza NO está medida, aunque devuelva cero —
    // y un cero así parecería cobertura. La sonda vive en una página aparte servida en memoria:
    // no se toca ningún fichero del árbol.
    await page.goto(`http://127.0.0.1:${PUERTO}${s.ruta}__sonda`, { waitUntil: 'load' });
    await esperarLaFuente(page, `${s.ruta}__sonda`);
    const rs = await page.evaluate(`${FUENTE_MEDIDOR};${MEDIDOR}(${JSON.stringify(INTERACTIVOS)}, ${MIN}, ${JSON.stringify([])}, true)`);
    const sonda = rs.medidos.find((m) => m.sel === 'BUTTON' && m.texto === SONDA_TEXTO);
    if (!sonda) {
      noSupeMirar(`   🔴 SUPERFICIE NO MEDIDA · ${s.vista} @${ancho}px: la sonda de 12 px ni siquiera se ha `
        + 'medido. Todo lo que diga esta superficie es ceguera.');
    } else if (sonda.cumple) {
      noSupeMirar(`   🔴 SUPERFICIE NO MEDIDA · ${s.vista} @${ancho}px: la sonda de 12 px sale como que `
        + `CUMPLE los ${MIN} px. El medidor no está midiendo lo que cree.`);
    }
    // SCRUM-711 · las sondas de umbral: lo que TIENE que caer y lo que TIENE que pasar a este ancho.
    const esperadas = ancho <= CORTE_MOVIL
      ? [[SONDA_40, false]]
      : [[SONDA_30, false], [SONDA_37, true]];
    const umbrales = [];
    for (const [texto, debePasar] of esperadas) {
      const u = rs.medidos.find((m) => m.sel === 'BUTTON' && m.texto === texto);
      if (!u) {
        noSupeMirar(`   🔴 SUPERFICIE NO MEDIDA · ${s.vista} @${ancho}px: la sonda «${texto}» ni siquiera se ha medido.`);
        continue;
      }
      umbrales.push(`${texto} ${u.tocable}px ${u.cumple ? 'pasa' : 'cae'}`);
      if (u.cumple !== debePasar) {
        // SCRUM-1336 · ES UN CIEGO, no un hallazgo: la sonda la pone este guard, no la pantalla. Si
        // una sonda de tamaño conocido sale mal, lo roto es el instrumento, y lo que diga de los
        // botones de verdad a este ancho no vale.
        noSupeMirar(`   🔴 UMBRAL MAL APLICADO · ${s.vista} @${ancho}px: «${texto}» mide ${u.tocable} px contra un mínimo de ${MIN} y `
          + (debePasar
            ? 'CAE: el guard vuelve a exigir en escritorio más de lo que dice DESIGN.md.'
            : 'PASA: el guard se ha quedado ciego a ese umbral.'));
      }
    }

    await page.goto(`http://127.0.0.1:${PUERTO}${s.ruta}`, { waitUntil: 'load' });
    await esperarLaFuente(page, s.ruta);
    const r = await page.evaluate(`${FUENTE_MEDIDOR};${MEDIDOR}(${JSON.stringify(INTERACTIVOS)}, ${MIN}, ${JSON.stringify([])}, true)`);

    decir('\n════════════════════════════════════════════════════════════════════════════');
    decir(`PANEL · ${s.titulo} (${s.vista}) · ANCHO ${ancho} px`);
    decir('════════════════════════════════════════════════════════════════════════════');
    decir(`① censo derivado · interactivos en el DOM: ${r.total}  ·  medidos: ${r.medidos.length}`
      + `  ·  sin pintar: ${r.sinPintar.length}  ·  presentes pero no tocables: ${r.noTocables.length}`
      + `  ·  sonda: ${sonda ? (sonda.cumple ? '🔴 NO cazada' : '✅ cazada') : '🔴 ausente'}`
      + `  ·  umbral (${MIN} px): ${umbrales.join(' · ') || '🔴 sin medir'}`);

    if (r.medidos.length === 0) {
      noSupeMirar(`   🔴 CIEGO: cero táctiles medidos en ${s.vista}. Eso no es «no hay defectos».`);
      await page.close();
      return YA_APUNTADO;
    }
    if (r.noTocables.length) {
      decir('\n② presentes pero NO tocables (no son «pequeños»: ahí el dedo no los activa):');
      for (const m of r.noTocables) decir(`   · [${m.seccion}] ${m.sel} «${m.texto}» — caja ${m.caja}px — ${m.motivo}`);
    }

    const cortos = r.medidos.filter((m) => !m.cumple);
    for (const m of cortos) distintos.add(`${m.sel}|${m.texto}`);
    const excusados = cortos.filter((m) => excs.some((e) => e.sel === m.sel));
    const culpables = cortos.filter((m) => !excs.some((e) => e.sel === m.sel));
    decir(`\n③ contra AB6 (${MIN} px) · cumplen: ${r.medidos.length - cortos.length}`
      + `  ·  se quedan cortos: ${cortos.length}  ·  de ésos, excusados con motivo: ${excusados.length}`);
    for (const m of culpables) {
      hallazgo(`   ✖ ${m.tocable}px < ${MIN} · [${m.seccion}] ${m.sel} «${m.texto}» (caja CSS ${m.caja}px)`);
    }
    for (const m of excusados) {
      const e = excs.find((x) => x.sel === m.sel);
      decir(`   ⚠️ EXCEPCIÓN ${m.tocable}px · ${m.sel} «${m.texto}» — ${e.motivo}`);
    }
    // 🔴 SCRUM-1167 · las irreversibles: 44 px en TODOS los anchos, sin excusa posible.
    for (const texto of s.irreversibles || []) {
      const suyas = r.medidos.filter((m) => m.texto === texto && m.sel.split('.').includes(CLASE_IRREVERSIBLE));
      if (!suyas.length) {
        noSupeMirar(`   🔴 CIEGO · ${s.vista} @${ancho}px: no he medido ninguna acción irreversible «${texto}» con `
          + `\`${CLASE_IRREVERSIBLE}\`. O la vista dejó de pintarla, o dejó de llevar la clase: el verde no vale.`);
        continue;
      }
      for (const m of suyas) {
        if (m.tocable < MINIMO_TACTIL) {
          hallazgo(`   ✖ IRREVERSIBLE ${m.tocable}px < ${MINIMO_TACTIL} · ${m.sel} «${m.texto}» (caja CSS ${m.caja}px) — `
            + 'lleva la clase de 44 px y NO mide 44: la clase pierde la cascada.');
        } else {
          decir(`   ✅ irreversible «${m.texto}» ${m.tocable}px ≥ ${MINIMO_TACTIL} (caja CSS ${m.caja}px).`);
        }
      }
    }
    // 🔴 SCRUM-1172 · FAIL-CLOSED SOBRE BOTONES CONCRETOS, no sólo sobre el recuento de cortos: el
    // suelo de `distintosEsperados` (abajo) sólo mira lo que se queda CORTO — si un botón de COBRO
    // dejara de pintarse ENTERO (no que midiera poco, que desapareciera), esa cuenta no lo vería.
    // Aceptación #4 pide que los de cobro vayan primero: se comprueba que SIGUEN saliendo, con
    // nombre, antes de creer que la pantalla mide lo que promete medir.
    for (const texto of s.conocidos || []) {
      const hallados = r.medidos.filter((m) => m.texto === texto);
      if (!hallados.length) {
        noSupeMirar(`   🔴 CIEGO · ${s.vista} @${ancho}px: no he medido ningún botón «${texto}». O el fixture `
          + 'dejó de activarlo, o la pantalla dejó de pintarlo: en los dos casos el verde de arriba no lo cubre.');
      }
    }
    for (const m of r.medidos) {
      if (!vistos.has(m.sel)) vistos.set(m.sel, { corto: false });
      if (!m.cumple) vistos.get(m.sel).corto = true;
    }
    anchosMedidos += 1;
    if (!culpables.length) decir(`   ✅ todo lo pulsable de ${s.titulo} llega a ${MIN} px (o está excusado con motivo).`);
    await page.close();
    return YA_APUNTADO;
  }, (ancho) => `${s.vista} @${ancho}px`);
  for (const c of recorridoSuperficie.ciegos) noSupeMirar(`   🔴 NO SUPE MIRAR · ${c}`);

  // 🔴 EL SUELO QUE DECIDE: el guard tiene que REENCONTRAR lo que ya midió el censo de SCRUM-787.
  // Si encuentra MENOS, ha entrado ciego — y ése es el peor resultado posible, porque la
  // superficie PARECERÍA cubierta. Se cuentan elementos DISTINTOS (selector + texto), no
  // mediciones: el mismo botón medido a dos anchuras es UNO, y confundirlo fue el error del dato
  // de partida de SCRUM-787 (los «13» de Clientes eran 11 sumados dos veces).
  if (distintos.size < s.distintosEsperados) {
    noSupeMirar(`   🔴 CIEGO · ${s.vista}: he encontrado ${distintos.size} objetivos cortos DISTINTOS y `
      + `${s.origen || 'el censo de SCRUM-787'} midió ${s.distintosEsperados}. Faltan ${s.distintosEsperados - distintos.size}: `
      + 'o la vista ya no pinta lo mismo con estos datos, o el censo dejó de verlos. Un verde aquí '
      + 'diría que la pantalla está cubierta cuando no lo está.');
  } else {
    // El ORIGEN del suelo va en el mensaje: la ficha 360 no la midió SCRUM-787 —no podía, no
    // montaba—, y atribuirle su número sería inventarle una medición a otro ticket.
    decir(`\n   ✅ suelo de ${s.vista}: ${distintos.size} objetivos cortos DISTINTOS `
      + `(${s.origen || 'el censo de SCRUM-787'} midió ${s.distintosEsperados}).`);
  }

  // Y el detector de sobrantes, ACOTADO a esta superficie y SOBRE LAS DOS ANCHURAS — que es la
  // corrección que ya costó un falso rojo en Clientes: `BUTTON.btn-ghost.btn-sm` cumple a 390 y no
  // a 929, así que una excepción sólo sobra cuando ya no hace falta EN NINGUNA.
  if (anchosMedidos < ANCHOS_PANEL.length && excs.length) {
    decir(`   · SIN JUZGAR · ${s.vista}: sus ${excs.length} excepción(es) no se revisan — sólo se midió en ${anchosMedidos} de ${ANCHOS_PANEL.length} anchos, y «ya no hace falta» se deduce de no haberla visto corta en NINGUNO.`);
  }
  for (const e of (anchosMedidos < ANCHOS_PANEL.length ? [] : excs)) {
    const v = vistos.get(e.sel);
    if (!v) {
      hallazgo(`   🔴 EXCEPCIÓN CADUCA · ${s.vista}: \`${e.sel}\` ya no aparece en esa pantalla. Bórrala.`);
    } else if (!v.corto) {
      hallazgo(`   🔴 EXCEPCIÓN SOBRANTE · ${s.vista}: \`${e.sel}\` cumple su mínimo (${MINIMO_TACTIL} px en móvil, ${MINIMO_ESCRITORIO} en escritorio) en TODAS las `
        + 'anchuras medidas. Bórrala: mientras esté, ese objetivo no está vigilado.');
    }
  }
}

// 🔴 UNA EXCEPCIÓN QUE YA NO HACE FALTA ES UNA MENTIRA CON ANTIGÜEDAD: si alguien arregla
// `.btn-sm` y nadie limpia la lista, el guard deja de vigilar esos botones para siempre.
//
// ⚠️ SE COMPRUEBA SOBRE LAS DOS ANCHURAS, NO DENTRO DEL BUCLE. La primera versión lo hacía por
// anchura y saltó en falso: `BUTTON.btn-ghost.btn-sm` cumple a 390 px —la tabla apila y el botón
// gana sitio— y NO cumple a 929. Una excepción sólo sobra cuando ya no hace falta EN NINGUNA.
if (anchosDelPanelMedidos < ANCHOS_PANEL.length) {
  decir(`   · SIN JUZGAR · panel/clientes: sus ${EXCEPCIONES_PANEL.length} excepción(es) no se revisan — sólo se midió en ${anchosDelPanelMedidos} de ${ANCHOS_PANEL.length} anchos, y «ya no hace falta» se deduce de no haberla visto corta en NINGUNO.`);
}
for (const e of (anchosDelPanelMedidos < ANCHOS_PANEL.length ? [] : EXCEPCIONES_PANEL)) {
  const v = vistosEnPanel.get(e.sel);
  if (!v) {
    hallazgo(`   🔴 EXCEPCIÓN CADUCA: \`${e.sel}\` ya no aparece en el panel. Bórrala: una excepción `
      + 'para algo que no existe es ruido que tapa a la siguiente.');
  } else if (!v.corto) {
    hallazgo(`   🔴 EXCEPCIÓN SOBRANTE: \`${e.sel}\` cumple su mínimo (${MINIMO_TACTIL} px en móvil, ${MINIMO_ESCRITORIO} en escritorio) en TODAS las anchuras `
      + 'medidas. Bórrala de EXCEPCIONES_PANEL: mientras esté, ese botón no está vigilado.');
  }
}

await navegador.close();
srv.close();

// SCRUM-1603 · con qué fuente se ha medido, y en cuántas páginas: la población de la fuente.
for (const [linea, n] of fuentesVistas) decir(`⟦fuente⟧ ${linea} · en ${n} página(s)`);
if (!fuentesVistas.size) noSupeMirar('   🔴 NO SUPE MIRAR la fuente: ninguna página pasó por `esperarLaFuente`.');

decir('\n' +'─'.repeat(76));
const veredictoFinal = veredictoDe({ hallazgos, ciegos });
if (veredictoFinal.codigo !== 0) {
  if (hallazgos.length) {
    console.error(`🔴 SCRUM-542 · ${hallazgos.length} problema(s). AB6 no se baja: si algún caso no llega a su mínimo `
      + `—${MINIMO_TACTIL} px en móvil, ${MINIMO_ESCRITORIO} en escritorio, como dice DESIGN.md—, va a EXCEPCIONES con su motivo y quién la retira.`);
  }
  if (ciegos.length) console.error(`🔴 SCRUM-542 · NO SUPE MIRAR ${ciegos.length} cosa(s): de eso no se da veredicto, ni bueno ni malo.`);
  console.error(veredictoFinal.linea);
  process.exit(veredictoFinal.codigo);
}
// El mensaje final NOMBRA LAS SEIS. Un «todo bien» que no dice de qué es cómo este guard
// empezó: se llamaba «objetivo-tactil» y sólo miraba la landing (SCRUM-782).
//
// 🔴 SCRUM-1172 · Y DICE LA VERDAD SOBRE LAS QUE FALTAN: `npm run censo:tactil-panel` es un CENSO.
// Hasta SCRUM-1179-C no corría en ningún workflow. Desde entonces corre en cada PR como paso
// INFORMATIVO del job de guards de navegador, que TAMPOCO es obligatorio (sólo `build + tests` lo
// es), y sale 0 aunque cuente botones cortos. Citarlo como si vigilara es EXACTAMENTE el error que
// SCRUM-1172 vino a cerrar: una red que no bloquea no es una red.
decir('✅ objetivos de toque: todos llegan a su mínimo —44 px de AB6 en móvil, 36 en escritorio como dice DESIGN.md— (o están excusados con motivo, ver EXCEPCIONES_791) — '
  + 'LANDING (1280 y 360) · PANEL/clientes, editor de presupuesto, ficha de Trabajo (con sus botones de COBRO), '
  + 'ficha 360 del cliente (929 y 390) · lista de Proveedores (929 y 390), con sus acciones irreversibles a 44 px '
  + 'en los dos anchos. SCRUM-542 + SCRUM-782 + SCRUM-791 + SCRUM-795 + SCRUM-1167 + SCRUM-1172. Las demás vistas '
  + 'del panel NO están vigiladas por ningún guard que bloquee: `npm run censo:tactil-panel` (SCRUM-787) '
  + 'las CUENTA en cada PR, en el resumen del job informativo de guards de navegador (SCRUM-1179-C), sin frenar ningún PR '
  + '— no es una red, es un número que hay que ir a leer.');
// La línea de las dos cuentas sale SIEMPRE, también en verde: si sólo saliera con algo que contar,
// que no esté no distinguiría «0 hallazgos · 0 ciegos» de «nadie llegó a contar».
console.log(veredictoFinal.linea);
