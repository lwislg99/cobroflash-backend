// scripts/guard-escalera-por-estado.mjs — SCRUM-823
//
// LA MISMA ESCALERA EN LAS DOS PANTALLAS, ESTADO POR ESTADO Y CORRIENDO.
//
// 🔒 Una sola fuente alimentada con dos datos distintos no es una sola fuente — y una sola fuente
// que sólo UNA pantalla sabe ejecutar tampoco. SCRUM-823 le añade a `jobNextAction` un nivel que
// depende del estado del Trabajo, y esa escalera la usan la LISTA y el DETALLE. Si las dos dejan
// de decir —o de poder hacer— lo mismo, hemos vuelto al defecto que SCRUM-366 cerró.
//
// Lo que se mide, para cada uno de los CINCO estados reales de la FSM:
//   ① la LISTA y el DETALLE proponen EL MISMO rótulo. No «llaman a la misma función»: dicen lo
//     mismo, leído del DOM pintado.
//   ② «Agendar» se puede EJECUTAR en las dos: abre el modal de fecha, no navega y no deja el
//     botón colgado. Medido antes del ticket, el detalle se quedaba en «Enviando…» para siempre.
//   ②-bis (SCRUM-1900c) «▶ Empezar» no existe en ninguna de las dos; «Abrir parte» sí.
//   ③ un Trabajo CERRADO no propone nada en ninguna de las dos.
//
// Fuera de `npm test` porque la suite no arranca navegador (misma decisión que el resto de guards
// de navegador). La red que SÍ corre siempre es `tests/scrum823-la-escalera-mira-el-estado.test.mjs`.
//
// Salidas: 0 de acuerdo · 1 defecto · 2 NO SUPE MIRAR · 3 no arrancó el navegador.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { veredictoDe } from './_hallazgos-y-ciegos.mjs';
import { servirListas, abrirNavegador, abrirVista } from './_banco-lista.mjs';
import { trabajosDeMuestra, reglasDeDatos, EQUIPO } from './_trabajos-de-muestra.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const ESTADOS = ['pendiente_agendar', 'agendado', 'en_curso', 'terminado', 'cerrado'];

let fallos = 0;
let ciego = 0;
const di = (s) => console.log(s);
const mal = (s) => { console.error(s); fallos += 1; };
const nosupe = (s) => { console.error(s); ciego += 1; };

/** Un Trabajo por estado, con la forma que manda `serializeJob` desde SCRUM-816. */
function trabajoEn(estado) {
  return {
    ...trabajosDeMuestra(1, { conDocumentos: false })[0],
    id: 1,
    status: estado,
    scheduledAt: estado === 'pendiente_agendar' ? null : '2026-09-10T09:30:00.000Z',
    // Sin resto: así el nivel del dinero no tapa lo que este guard viene a mirar. El caso CON
    // resto lo cubre la matriz de `tests/scrum823-…`, que no necesita navegador.
    remaining: null,
    albaranes: [],
    invoices: [],
    charge: null,
    entregaPendiente: null,
    customer: { id: 1, name: 'Carmen Ruiz', phone: null, email: null, taxId: null },
    asignados: [EQUIPO[0]],
  };
}

const datosDetalle = (job) => `(function (ruta) {
  var J = ${JSON.stringify(job)};
  if (/\\/admin\\/jobs\\/1\\/gastos/.test(ruta)) return [];
  if (/\\/admin\\/jobs\\/1/.test(ruta)) return J;
  if (/\\/admin\\/team/.test(ruta)) return ${JSON.stringify(EQUIPO)};
  if (/\\/admin\\/merchant/.test(ruta)) return { id: 1, name: 'Fontanería Soler' };
  return [];
})`;

const RUTAS = [];
for (const estado of ESTADOS) {
  const job = trabajoEn(estado);
  RUTAS.push({ ruta: `/lista-${estado}`, fnVista: 'renderJobsView', datos: reglasDeDatos([job]) });
  RUTAS.push({ ruta: `/detalle-${estado}`, fnVista: 'renderJobDetailView', datos: datosDetalle(job), args: '[1]' });
}

const { srv, puerto } = await servirListas(path.join(RAIZ, 'public'), RUTAS);
const { browser, quien } = await abrirNavegador(puppeteer);
di('navegador: ' + quien);
process.on('exit', () => { try { srv.close(); } catch { /* ya cerrado */ } });

// 🔴 EL GRUPO «CERRADOS» NACE PLEGADO, y sin desplegarlo no hay fila que medir. La primera
// versión de este guard decía «NO SUPE MIRAR · cerrado: sin filas» en ① y, peor, en ③ daba
// «✅ sin acción principal» — un VERDE por no haber fila, no por no haber botón. Lo cazó su propio
// suelo. Se pulsa el «Ver N cerrados» del producto antes de mirar, con el mecanismo del producto.
//
// SCRUM-2009 · Y ANTES, «TODOS». La lista abre en «Por hacer» (D1-A, SCRUM-2006 c.23354), que no
// enseña terminados ni cerrados: sin pulsar «Todos», ① se quedaba ciego en el cerrado y ③ volvía a
// dar el verde por vacío de arriba («sin acción principal» con 49 nodos y CERO filas). Se pulsa la
// pestaña del producto y luego el «Ver N cerrados», los dos con su mecanismo.
const DESPLEGAR = `(() => {
  const todos = document.querySelector('#view-container .data-card-tab[data-tab="all"]');
  if (todos) todos.click();
  const b = document.querySelector('#view-container .jobs-grupo-abrir button');
  if (b) b.click();
  return !!b;
})()`;

// El rótulo de la ACCIÓN SIGUIENTE de cada pantalla. `null` = no propone nada, que es una respuesta.
//
// 🔴 REANCLADO POR SCRUM-917c (20-sep-2026), y el motivo importa más que el cambio.
// Esto buscaba `.jobs-acciones > button.btn-primary`: daba por hecho que la acción siguiente de la
// fila es un botón PRIMARIO. SCRUM-917c cambió eso a propósito — en la lista rediseñada hay **una
// sola primaria, la del dinero**, y la acción repetida del grupo bajó a secundaria, porque doce
// «Agendar» verdes idénticos no jerarquizan: si todo es primario, nada lo es. Esa decisión de
// producto es buena y se queda.
//
// El efecto fue que este guard dejó de encontrar su botón y se declaró **CIEGO (salida 2)** en
// `main`: «los cinco estados dan 1 rótulo distinto», «LISTA: no encuentro el primario que pulsar».
// Ojo: CIEGO, no rojo. No estaba diciendo que el producto falle, estaba diciendo que no había
// mirado nada — y sin su propio SUELO esto habría pasado por un verde.
//
// Lo que este guard defiende NO es el peso visual del botón: es que la lista y el detalle
// **propongan el MISMO RÓTULO** para el mismo Trabajo. Así que se ancla a la acción de la fila sea
// primaria o secundaria. Si alguna vez vuelve a anclarse al peso del botón, volverá a quedarse
// ciego el día que alguien reordene la jerarquía visual, que es cosa que pasa y debe poder pasar.
//
//   🔒 Antes de cambiar una POBLACIÓN, se censa quién mide sobre ella (A12).
//
const PRIMARIO_LISTA = `(() => {
  const tr = document.querySelector('#view-container tr.jobs-fila');
  if (!tr) return { error: 'sin filas que medir ni siquiera tras desplegar los grupos' };
  // La acción siguiente es la PRIMERA de la celda de acciones, con el peso que tenga hoy. Se
  // excluye el «⋯» (overflowMenu devuelve el propio botón, con clase overflow-trigger): es el
  // desplegable de todo lo demás, no una propuesta. La clase se comprobó LEYÉNDOLA en
  // api.js:overflowMenu, no de memoria; el texto se mira además por si la clase cambia.
  // (Sin acentos graves aquí dentro: este bloque VIVE en un template literal y los cerraría.)
  const b = [...tr.querySelectorAll('.jobs-acciones > button')]
    .find((x) => !x.classList.contains('overflow-trigger') && (x.textContent || '').trim() !== '⋯');
  return { rotulo: b ? b.textContent.trim() : null, nodos: document.querySelectorAll('#view-container *').length };
})()`;
// ── SCRUM-1725j · EN CURSO, LA ACCIÓN DE LA ESCALERA SE LEE DENTRO DEL «⋯», POR IDENTIDAD ─────────
//
// CAMBIA LO QUE EL GUARD MIRA, NO LO QUE EXIGE (autorizado con nombre por el orquestador el
// 20-nov-2026, por la delegación de SCRUM-1656 c.21978; copia literal en docs/master/SCRUM-1725.md,
// tramo 1725j; el mismo patrón que SCRUM-1725 c.22107 aplicó al detalle). P4 (firmado, SCRUM-1725
// c.22098): en EN CURSO la fila lleva «Abrir parte», que es el paso de hoy (N1, SCRUM-1700), y la
// acción de la escalera —el albarán— baja al «⋯». Buscándola en la caja de la fila el guard decía
// «la lista propone (ninguna)» sobre una lista que sí la propone, un gesto más allá.
//
// Se lee por su identidad (data-accion="escalera", que pone jobsView.js esté el botón donde esté) y
// con el «⋯» ABIERTO: overflowMenu solo cuelga sus entradas del documento al abrirse. La exigencia es
// la de siempre: MISMO RÓTULO que el detalle. Los otros cuatro estados siguen leyendo la caja.
//
// Fail-closed: sin «⋯», o con el «⋯» abierto y sin acción de escalera dentro, el rótulo es null y
// eso es un DEFECTO contra el detalle (no un ciego). Dos menús abiertos a la vez sí es no saber mirar.
// (Sin acentos graves aquí dentro: este bloque VIVE en un template literal y los cerraría.)
// SCRUM-1900c · y SIN AGENDAR: su paso en la fila es ahora «Abrir parte» y «Agendar» baja al «⋯» con
// su identidad (SCRUM-1900 c.23099; peso aprobado en SCRUM-1656 c.23119). La exigencia no cambia.
const ESTADOS_CON_LA_ESCALERA_EN_EL_MENU = ['en_curso', 'pendiente_agendar'];
const ABRIR_EL_MENU_DE_LA_FILA = `(() => {
  const tr = document.querySelector('#view-container tr.jobs-fila');
  if (!tr) return { error: 'sin filas que medir ni siquiera tras desplegar los grupos' };
  const d = tr.querySelector('.overflow-trigger');
  // Clic del DOM y no del ratón: el ratón de puppeteer desplaza la página para llegar al control, y
  // el menú se cierra con el scroll, a propósito (medido en guard-lista-trabajos-917, «pulsar»).
  if (d) d.click();
  return { habiaDisparador: !!d };
})()`;
const PRIMARIO_LISTA_EN_EL_MENU = `(() => {
  const paneles = [...document.querySelectorAll('.overflow-menu, .overflow-sheet')];
  if (paneles.length > 1) return { error: 'hay ' + paneles.length + ' «⋯» abiertos a la vez: no sé de qué fila leo' };
  const b = paneles.length ? paneles[0].querySelector('button[data-accion="escalera"]') : null;
  return {
    rotulo: b ? b.textContent.trim() : null,
    entradas: paneles.length ? paneles[0].children.length : 0,
    nodos: document.querySelectorAll('#view-container *').length,
  };
})()`;
const PRIMARIO_DETALLE = `(() => {
  const n = document.querySelectorAll('#view-container *').length;
  if (n < 20) return { error: 'la ficha no monta (' + n + ' nodos)' };
  // El CTA del héroe vive en la cabecera del patrón; el resto de primarias de la pantalla (como
  // «Consolidar seleccionados») no son la siguiente acción y no se comparan.
  // SCRUM-1725h (18-nov-2026, autorizado en SCRUM-1725 c.22107): REANCLADO POR IDENTIDAD, como la
  // lista en 917e. Desde 1749 el CTA va relleno solo cuando es el paso de hoy; buscarlo por su peso
  // (btn-primary) dejó el detalle CIEGO en ① ② ②-bis y MUDO en ③: un cerrado con CTA daba verde.
  // Se marca en jobDetailView.js con data-accion="cta", pese lo que pese.
  const b = document.querySelector('#view-container .detail-head button[data-accion="cta"]');
  return { rotulo: b ? b.textContent.trim() : null, nodos: n };
})()`;

di('\n══════════════════════════════════════════════════════════════════════════════════════');
di('① LA LISTA Y EL DETALLE DICEN LO MISMO, ESTADO POR ESTADO');
di('══════════════════════════════════════════════════════════════════════════════════════');
di('estado'.padEnd(20) + 'LISTA'.padEnd(24) + 'DETALLE');
di('─'.repeat(86));

let vistos = new Set();
for (const estado of ESTADOS) {
  const a = await abrirVista(browser, puerto, `/lista-${estado}`, 1280);
  await a.page.evaluate(DESPLEGAR);
  let rl;
  if (ESTADOS_CON_LA_ESCALERA_EN_EL_MENU.includes(estado)) {
    // SCRUM-1725j · se abre el «⋯» de la fila y se lee DENTRO (ver arriba). Si la fila no tiene «⋯»,
    // la lectura sigue y da null: la lista no propone nada, y eso se compara con el detalle.
    const abierto = await a.page.evaluate(ABRIR_EL_MENU_DE_LA_FILA);
    if (abierto.error) rl = abierto;
    else {
      await new Promise((r) => setTimeout(r, 120));
      rl = await a.page.evaluate(PRIMARIO_LISTA_EN_EL_MENU);
    }
  } else {
    rl = await a.page.evaluate(PRIMARIO_LISTA);
  }
  await a.page.close();
  const b = await abrirVista(browser, puerto, `/detalle-${estado}`, 1280);
  const rd = await b.page.evaluate(PRIMARIO_DETALLE);
  await b.page.close();

  if (rl.error || rd.error) {
    nosupe(`   🔴 NO SUPE MIRAR · ${estado}: ${rl.error || ''} ${rd.error || ''}`);
    continue;
  }
  const txt = (v) => (v === null ? '(ninguna)' : `«${v}»`);
  const igual = rl.rotulo === rd.rotulo;
  di(estado.padEnd(20) + txt(rl.rotulo).padEnd(24) + txt(rd.rotulo) + (igual ? '' : '   🔴 DISTINTAS'));
  if (!igual) {
    mal(`   🔴 ${estado}: la lista propone ${txt(rl.rotulo)} y el detalle ${txt(rd.rotulo)}.\n`
      + '      Es el defecto que SCRUM-366 cerró, otra vez: dos pantallas diciendo cosas distintas\n'
      + '      del mismo Trabajo.');
  }
  vistos.add(String(rl.rotulo));
}

// SUELO: si los cinco estados dieran lo mismo, «coinciden» sería cierto por vacío — que es
// exactamente lo que pasaba ANTES del ticket, cuando la escalera no miraba el estado.
if (vistos.size < 3) {
  nosupe(`\n   🔴 NO SUPE MIRAR: los cinco estados dan ${vistos.size} rótulo(s) distinto(s).\n`
    + '      Antes del ticket daban UNO para los cinco. Con menos de tres, «las dos pantallas\n'
    + '      coinciden» no prueba nada: coincidirían aunque la escalera no mirase el estado.');
} else {
  di(`\n   ✅ SUELO · los cinco estados dan ${vistos.size} rótulos distintos: hay algo que comparar`);
}

di('\n══════════════════════════════════════════════════════════════════════════════════════');
di('② «Agendar» SE PUEDE EJECUTAR EN LAS DOS — y no navega, y no deja el botón colgado');
di('══════════════════════════════════════════════════════════════════════════════════════');
// SCRUM-1900c · CAMBIA DÓNDE SE PULSA EN LA LISTA, NO LO QUE SE EXIGE. Con la variante B (SCRUM-1900
// c.23099) la fila sin agendar lleva «Abrir parte» como paso y «Agendar» baja al «⋯», con su
// identidad data-accion="escalera" (peso aprobado por el orquestador por delegación, SCRUM-1656
// c.23119). En la lista se abre el «⋯» y se pulsa ESA entrada; la entrada se va con el menú al
// pulsarla, así que lo que se mide del lado de la lista es el modal, el campo, que no navegue y que
// no escriba. El CTA del detalle sigue midiéndose entero (allí vivía el botón colgado).
for (const [ruta, quienEs, sel] of [
  [`/lista-pendiente_agendar`, 'LISTA', '.overflow-menu button[data-accion="escalera"], .overflow-sheet button[data-accion="escalera"]'],
  [`/detalle-pendiente_agendar`, 'DETALLE', '#view-container .detail-head button[data-accion="cta"]'],
]) {
  const { page } = await abrirVista(browser, puerto, ruta, 1280);
  const esLista = quienEs === 'LISTA';
  if (esLista) {
    const abierto = await page.evaluate(ABRIR_EL_MENU_DE_LA_FILA);
    if (abierto.error || !abierto.habiaDisparador) {
      nosupe(`   🔴 NO SUPE MIRAR · LISTA: ${abierto.error || 'la fila sin agendar no tiene «⋯»'}.`);
      await page.close();
      continue;
    }
    await new Promise((r) => setTimeout(r, 120));
  }
  const antes = await page.evaluate(`(() => {
    const b = document.querySelector('${sel}');
    return b ? { rotulo: b.textContent.trim() } : null;
  })()`);
  if (!antes) {
    nosupe(`   🔴 NO SUPE MIRAR · ${quienEs}: no encuentro «Agendar» que pulsar.`);
    await page.close();
    continue;
  }
  if (antes.rotulo !== 'Agendar') {
    mal(`   🔴 ${quienEs}: la acción de un Trabajo sin fecha dice «${antes.rotulo}».`);
    await page.close();
    continue;
  }
  // Clic del DOM en la lista: el ratón de puppeteer desplaza la página y el «⋯» se cierra con el
  // scroll, a propósito (ver ABRIR_EL_MENU_DE_LA_FILA).
  if (esLista) await page.evaluate(`document.querySelector('${sel}').click()`);
  else await page.click(sel);
  await new Promise((r) => setTimeout(r, 500));
  const despues = await page.evaluate(`(() => {
    const b = document.querySelector('${esLista ? '#view-container tr.jobs-fila' : sel}');
    return {
      rotulo: ${esLista ? "'Agendar'" : "b ? b.textContent.trim() : '(desapareció)'"},
      deshabilitado: ${esLista ? 'false' : 'b ? b.disabled : null'},
      modal: !!document.querySelector('.modal-overlay'),
      campoFecha: !!document.querySelector('#jobs-agendar-fecha'),
      navegaciones: window.__navegaciones.length,
      escrituras: window.__peticiones.filter((p) => p.metodo !== 'GET').length,
    };
  })()`);
  const bien = despues.modal && despues.campoFecha && despues.navegaciones === 0
    && despues.deshabilitado === false && despues.rotulo === 'Agendar';
  di(`   ${quienEs}: modal ${despues.modal ? '✅' : '🔴'} · campo de fecha ${despues.campoFecha ? '✅' : '🔴'} · `
    + `navegó ${despues.navegaciones === 0 ? 'no ✅' : '🔴 SÍ'} · botón «${despues.rotulo}»`
    + `${despues.deshabilitado ? ' 🔴 DESHABILITADO' : ' ✅'} · escrituras ${despues.escrituras}`);
  if (!bien) {
    mal(`   🔴 ${quienEs} no ejecuta «Agendar» como debe. Un nivel de la escalera sin ejecutor deja\n`
      + '      el botón en «Enviando…» para siempre: medido en Edge antes de este ticket.');
  }
  await page.close();
}

di('\n══════════════════════════════════════════════════════════════════════════════════════');
di('②-bis «▶ Empezar» YA NO EXISTE en ninguna de las dos — el paso del agendado es «Abrir parte»');
di('══════════════════════════════════════════════════════════════════════════════════════');
// SCRUM-1900c · RE-ESPECIFICADO. Aquí se exigía que «▶ Empezar» escribiera `agendado → en_curso` en
// las dos. Esa transición de un clic no tiene vuelta atrás en la FSM (SCRUM-1909), y la variante B
// (SCRUM-1900 c.23099; plan aprobado en SCRUM-1656 c.23114) la retira: empezar es abrir el primer
// parte, y eso lo hace el servidor (SCRUM-1900b). Lo que se exige ahora, en un Trabajo AGENDADO:
//   · ninguna de las dos ofrece «Empezar» — ni en la pantalla ni dentro del «⋯» de la fila;
//   · las dos ofrecen «Abrir parte» (CONTROL POSITIVO: si no, «no hay Empezar» sería cierto por vacío);
//   · montar la pantalla no escribe nada.
for (const [ruta, quienEs] of [['/lista-agendado', 'LISTA'], ['/detalle-agendado', 'DETALLE']]) {
  const { page } = await abrirVista(browser, puerto, ruta, 1280);
  if (quienEs === 'LISTA') {
    const abierto = await page.evaluate(ABRIR_EL_MENU_DE_LA_FILA);
    if (abierto.error || !abierto.habiaDisparador) {
      nosupe(`   🔴 NO SUPE MIRAR · LISTA: ${abierto.error || 'la fila agendada no tiene «⋯»'}.`);
      await page.close();
      continue;
    }
    await new Promise((r) => setTimeout(r, 120));
  }
  const r = await page.evaluate(`(() => {
    const textos = [...document.querySelectorAll('#view-container button, .overflow-menu button, .overflow-sheet button')]
      .map((b) => (b.textContent || '').replace(/\\s+/g, ' ').trim());
    return {
      nodos: document.querySelectorAll('#view-container *').length,
      empezar: textos.filter((t) => /Empezar/.test(t)),
      abrirParte: textos.filter((t) => t === 'Abrir parte').length,
      escrituras: window.__peticiones.filter((p) => p.metodo !== 'GET').map((p) => p.metodo + ' ' + p.ruta),
    };
  })()`);
  if (r.nodos < 20) { nosupe(`   🔴 NO SUPE MIRAR · ${quienEs}: la pantalla no monta (${r.nodos} nodos).`); await page.close(); continue; }
  if (r.abrirParte < 1) { nosupe(`   🔴 NO SUPE MIRAR · ${quienEs}: sin «Abrir parte», «no hay Empezar» no prueba nada.`); await page.close(); continue; }
  di(`   ${quienEs}: «Empezar» ${r.empezar.length ? '🔴 ' + JSON.stringify(r.empezar) : 'ninguno ✅'} · «Abrir parte» ${r.abrirParte} ✅ · escrituras ${r.escrituras.length ? '🔴 ' + r.escrituras.join(' | ') : '0 ✅'}`);
  if (r.empezar.length) mal(`   🔴 ${quienEs}: vuelve a ofrecer ${JSON.stringify(r.empezar)} (SCRUM-1900c: empezar es abrir el primer parte).`);
  if (r.escrituras.length) mal(`   🔴 ${quienEs}: montar la pantalla escribió: ${r.escrituras.join(' | ')}`);
  await page.close();
}

di('\n══════════════════════════════════════════════════════════════════════════════════════');
di('③ UN TRABAJO CERRADO NO PROPONE NADA — en ninguna de las dos');
di('══════════════════════════════════════════════════════════════════════════════════════');
for (const [ruta, quienEs, sel] of [
  ['/lista-cerrado', 'LISTA', '#view-container tr.jobs-fila .jobs-acciones > button:not(.overflow-trigger)'],
  ['/detalle-cerrado', 'DETALLE', '#view-container .detail-head button[data-accion="cta"]'],
]) {
  const { page } = await abrirVista(browser, puerto, ruta, 1280);
  await page.evaluate(DESPLEGAR);
  const r = await page.evaluate(`(() => {
    const b = document.querySelector('${sel}');
    return { hay: !!b, rotulo: b ? b.textContent.trim() : null, nodos: document.querySelectorAll('#view-container *').length,
      filas: document.querySelectorAll('#view-container tr.jobs-fila').length };
  })()`);
  if (r.nodos < 20) nosupe(`   🔴 NO SUPE MIRAR · ${quienEs}: la pantalla no monta (${r.nodos} nodos).`);
  // SCRUM-2009 · SUELO de la LISTA: sin la fila del cerrado, «no propone nada» es cierto por vacío
  // (pasó: con la lista abriendo en «Por hacer», 49 nodos y cero filas daban ✅).
  else if (quienEs === 'LISTA' && r.filas < 1) nosupe(`   🔴 NO SUPE MIRAR · LISTA: ninguna fila de Trabajo a la vista: el cerrado no se ha pintado.`);
  else if (r.hay) mal(`   🔴 ${quienEs}: un Trabajo CERRADO propone «${r.rotulo}». Cerrar es irreversible.`);
  else di(`   ✅ ${quienEs}: sin acción principal (${r.nodos} nodos pintados, o sea la pantalla está ahí)`);
  await page.close();
}

// ── ③-bis · Y LA PUERTA QUE LA ESCALERA NO VIGILA ────────────────────────────────────────
//
// Arreglar lo que el producto PROPONE y dejar abierto lo que PERMITE es media reparación. La
// barra de la sección de Documentos no pasa por la escalera —es un `btn-secondary`— y seguía
// ofreciendo dar de alta un albarán sobre un Trabajo cerrado.
{
  const CONTAR = `(() => {
    const barra = document.querySelector('#view-container .job-doc-toolbar');
    const visible = !!barra && !barra.hidden && barra.offsetParent !== null;
    return {
      hayBarra: !!barra,
      visible,
      nodos: document.querySelectorAll('#view-container *').length,
    };
  })()`;
  // CONTROL POSITIVO primero: en un Trabajo EN CURSO la barra TIENE que verse. Sin esto, un
  // «no se ve» en el cerrado podría significar que la sección entera dejó de pintarse.
  const a = await abrirVista(browser, puerto, '/detalle-en_curso', 1280);
  const enCurso = await a.page.evaluate(CONTAR);
  await a.page.close();
  const b = await abrirVista(browser, puerto, '/detalle-cerrado', 1280);
  const cerrado = await b.page.evaluate(CONTAR);
  await b.page.close();

  if (!enCurso.hayBarra) {
    nosupe('   🔴 NO SUPE MIRAR: la barra de «+ Nuevo albarán» no existe ni en un Trabajo EN CURSO.\n'
      + '      Entonces «no está en el cerrado» no significa nada.');
  } else if (!enCurso.visible) {
    mal('   🔴 la barra de «+ Nuevo albarán» tampoco se ve en un Trabajo EN CURSO: se ha escondido de más.');
  } else if (cerrado.visible) {
    mal('   🔴 un Trabajo CERRADO sigue ofreciendo «+ Nuevo albarán» en la sección de Documentos.\n'
      + '      La escalera ya no lo propone, pero esta barra no pasa por ella: el mismo defecto por otra puerta.');
  } else {
    di('   ✅ la barra de «+ Nuevo albarán»: se ve en EN CURSO y no en CERRADO (control positivo incluido)');
  }
}

await browser.close();
srv.close();
di('');
if (ciego) console.error(`🔴 NO SUPE MIRAR en ${ciego} sitio(s): un silencio así no es un verde.`);
if (fallos) console.error(`🔴 ${fallos} defecto(s).`);
// SCRUM-1320 · el veredicto sale de las DOS cuentas (`_hallazgos-y-ciegos.mjs`): el hallazgo da el
// código aunque haya ciegos, y la línea dice las dos. Antes el ciego se miraba primero y lo tapaba.
const veredictoFinal = veredictoDe({ hallazgos: fallos, ciegos: ciego });
if (veredictoFinal.codigo !== 0) { console.error(veredictoFinal.linea); process.exit(veredictoFinal.codigo); }
di('✅ las dos pantallas dicen y hacen lo mismo en los cinco estados.');
