// scripts/guard-trabajo-movil-primera-pantalla.mjs — SCRUM-2031 · EN EL MÓVIL, LA FICHA DEL TRABAJO
// ENSEÑA SUS PESTAÑAS Y «ABRIR PARTE» SIN BAJAR.
//
// Uso:  npm run guard:trabajo-movil-primera-pantalla
//
// ── QUÉ SE MIDE ──────────────────────────────────────────────────────────────────────────────
// Hallazgo de la sesión 6 en yaqu.app (11-dic-2026, cuenta +qa, 390×844). Al abrir un trabajo, el
// orden era: cabecera, la tarjeta del CLIENTE (y≈498), «+ Nuevo presupuesto», y sólo entonces las
// pestañas (y=960) y «Abrir parte» (y=1089). Repetido aquí, en el árbol de `main` del 21-dic:
// pestañas en y=1057 y «Abrir parte» en y=1186 con un trabajo en curso. El rail iba delante con `order:-1`
// (SCRUM-318) y, además, medía 200 px de ancho en una columna de 366.
//
// Se monta lo REAL: `renderJobDetailView` con los scripts y las hojas del índice (`_banco-lista.mjs`),
// y sólo `apiRequest` doblado. Las cajas son las del DOM pintado (`getBoundingClientRect`), no el CSS leído.
//   🔴 A · a 390×844 y a 360×800, la tira de pestañas acaba dentro de la primera pantalla.
//   🔴 B · en `agendado` y `en_curso` (los estados con «Abrir parte» relleno), «Abrir parte» también.
//   🔴 C · el rail sigue en la página con TODOS sus bloques y ocupa el ancho de la columna.
//   🔴 D · «+ Nuevo presupuesto» va pegado al rail, justo detrás (es del bloque PRESUPUESTO).
//   ✅ E · POSITIVO · a 1280 nada cambia: cada caja mide y está donde estaba en el árbol de partida.
//   ✅ F · EL INSTRUMENTO VE: en el commit de ANTES del arreglo (`ANTES_DEL_ARREGLO`), a 390, las pestañas
//          de un trabajo en curso NO caben. Si cupieran, este guard no distinguiría «arreglado» de «no
//          miro» y sale 2. Es un commit FIJO (SCRUM-2031b): con la partida de la rama, el guard se quedó
//          ciego en cuanto el arreglo entró en `main`, y tumbó también los PR de detrás.
//
// El árbol de partida (E) es el `merge-base` de la rama con `origin/main` (`arbolDePartida`, SCRUM-816), no la
// punta de `main`: otra rama que entre no cambia lo que se compara.
//
// ⚠️ LO QUE NO MIDE, declarado: 320 px (la cabecera sola ya pasa de 568 de alto: es otra pantalla y otro
// ticket), el teclado en pantalla, otro navegador que no sea Chromium, ni la pestaña que se abre al llegar
// (la elige `montarPestanasDeLaFicha`; aquí sólo se lee).
//
// `PRIMERA_PANTALLA_PUBLICO=<carpeta public>` mide OTRO árbol como «hoy» (el rojo primero, contra `main`).
//
// ── SUELO ────────────────────────────────────────────────────────────────────────────────────
// Si una ficha no pinta su cabecera, su tira de pestañas o su rail con los cuatro bloques sembrados, el
// caso es CIEGO (2): una ficha a medio pintar tiene menos que medir y saldría «limpia».
//
// Salidas: 0 de acuerdo · 1 hallazgo · 2 NO SUPE MEDIR · 3 no arrancó el navegador.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { veredictoDe } from './_hallazgos-y-ciegos.mjs';
import { servirListas, abrirNavegador, abrirVista, arbolDePartida, arbolDelCommit } from './_banco-lista.mjs';
import { trabajosDeMuestra, EQUIPO } from './_trabajos-de-muestra.mjs';
import { telefonoDePrueba } from './_telefonos-prueba.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // El rail vuelve delante de las pestañas: es el código de antes de este ticket.
    fichero: 'public/dashboard/css/styles.css',
    de: '  .detail-page--trabajo .detail-lateral > [data-presupuesto-del-trabajo] { order: 1; }\n',
    a: '  .detail-page--trabajo .detail-lateral > [data-presupuesto-del-trabajo] { order: -1; }\n',
    cae: '🔴 A · las pestañas no caben en la primera pantalla',
  },
  {
    // Sin el `stretch`, el rail se encoge a su contenido en la columna flex.
    fichero: 'public/dashboard/css/styles.css',
    de: 'flex-direction: column; gap: 16px; align-items: stretch; }',
    a: 'flex-direction: column; gap: 16px; }',
    cae: '🔴 C · el rail no ocupa el ancho de la columna',
  },
  {
    // «+ Nuevo presupuesto» se separa del rail y sube solo a la cabeza de la columna.
    fichero: 'public/dashboard/css/styles.css',
    de: '  .detail-page--trabajo .detail-lateral > .detail-rail,\n  .detail-page--trabajo .detail-lateral > [data-presupuesto-del-trabajo] { order: 1; }\n',
    a: '  .detail-page--trabajo .detail-lateral > .detail-rail { order: 1; }\n  .detail-page--trabajo .detail-lateral > [data-presupuesto-del-trabajo] { order: -1; }\n',
    cae: '🔴 D · «+ Nuevo presupuesto» no va pegado al rail',
  },
];

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUBLICO_HOY = process.env.PRIMERA_PANTALLA_PUBLICO ? path.resolve(process.env.PRIMERA_PANTALLA_PUBLICO) : path.join(RAIZ, 'public');

const VENTANAS = [
  { id: '390×844', width: 390, height: 844, movil: true },
  { id: '360×800', width: 360, height: 800, movil: true },
  { id: '1280×800', width: 1280, height: 800, movil: false },
];
// `en_curso` con «Abrir parte» relleno; `agendado` también lo tiene (SCRUM-1900c); `terminado` abre en «Lo
// que falta» y sólo cuenta para las pestañas.
const ESTADOS = [
  { estado: 'agendado', conAbrirParte: true },
  { estado: 'en_curso', conAbrirParte: true },
  { estado: 'terminado', conAbrirParte: false },
];
/** El primer padre del merge de SCRUM-2031 (b08ea4dd6): el último `main` con el defecto. No se mueve. */
const ANTES_DEL_ARREGLO = '949429fb2b9fb7241bfef1f9ea4884a51f2d5f02';
const BLOQUES_DEL_RAIL = 4; // CLIENTE, DÓNDE, PRESUPUESTO, RESPONSABLE: los cuatro que siembra `trabajo()`

/** Un trabajo con TODO lo que alarga el rail: dos teléfonos, WhatsApp, nota, dirección, presupuesto y responsable. */
function trabajo(estado) {
  return {
    ...trabajosDeMuestra(1, { conDocumentos: false })[0],
    id: 1,
    status: estado,
    titulo: 'Cambio de caldera',
    direccion: 'Calle Mayor 12, 3.º B',
    scheduledAt: '2026-12-22T09:30:00.000Z',
    albaranes: [],
    invoices: [],
    charge: null,
    entregaPendiente: null,
    remaining: null,
    customer: {
      id: 7, name: 'Ana Inventada', phone: telefonoDePrueba(1), mobile: telefonoDePrueba(2),
      numeroWhatsApp: telefonoDePrueba(2), notes: 'Timbre roto, llamar al móvil', email: null, taxId: null,
    },
    operario: { id: 3, name: 'Luis Técnico' },
    asignados: [EQUIPO[0]],
  };
}

const datos = (job) => `(function (ruta) {
  var J = ${JSON.stringify(job)};
  if (/\\/admin\\/jobs\\/1\\/gastos/.test(ruta)) return [];
  if (/\\/admin\\/jobs\\/1\\/historial/.test(ruta)) return { eventos: [] };
  if (/\\/admin\\/jobs\\/1/.test(ruta)) return J;
  if (/\\/admin\\/team/.test(ruta)) return ${JSON.stringify(EQUIPO)};
  if (/\\/admin\\/merchant/.test(ruta)) return { id: 1, name: 'Fontanería Soler' };
  return [];
})`;

const RUTAS = ESTADOS.map(({ estado }) => ({ ruta: `/ficha-${estado}`, fnVista: 'renderJobDetailView', datos: datos(trabajo(estado)), args: '[1]' }));

// Lo que corre en la página (en cadena: censo de SCRUM-258). Cajas en coordenadas de la PÁGINA (con el scroll).
const MEDIR = `(() => {
  const caja = (el) => {
    if (!el || el.offsetParent === null) return null;
    const r = el.getBoundingClientRect();
    return { y: Math.round(r.top + scrollY), fin: Math.round(r.bottom + scrollY), x: Math.round(r.left), ancho: Math.round(r.width), alto: Math.round(r.height) };
  };
  const v = document.querySelector('#view-container');
  const rail = v.querySelector('aside.detail-rail');
  const tira = v.querySelector('[role="tablist"].detail-pestanas');
  return {
    pantalla: innerHeight,
    cabecera: caja(v.querySelector('.detail-head')),
    pestanas: caja(tira),
    columna: caja(tira && tira.parentElement),
    abrirParte: caja(v.querySelector('[data-abrir-parte]')),
    rail: caja(rail),
    bloquesRail: rail ? rail.children.length : 0,
    presupuesto: caja(v.querySelector('[data-presupuesto-del-trabajo]')),
  };
})()`;

const hallazgos = [];
const ciegos = [];
const di = (s) => console.log(s);
const hallazgo = (s) => { hallazgos.push(s); console.error(s); };
const ciego = (s) => { ciegos.push(s); console.error('⬜ ' + s); };

const antes = arbolDePartida(RAIZ, '2031');
if (!antes.publico) {
  // Sin partida no hay con qué comparar E: no se mide nada, y eso es un ciego.
  ciego('no resuelvo el punto de partida de la rama (merge-base con origin/main): sin él no hay con qué comparar');
}
const defecto = arbolDelCommit(RAIZ, ANTES_DEL_ARREGLO, '2031-defecto');
if (!defecto.publico) {
  ciego(`F · el commit ${ANTES_DEL_ARREGLO} (antes del arreglo de SCRUM-2031) no está en este clon: sin él no compruebo que el instrumento VE el defecto. ¿Checkout sin «fetch-depth: 0»?`);
}
if (ciegos.length) {
  antes.limpiar();
  defecto.limpiar();
  const sinPartida = veredictoDe({ hallazgos, ciegos });
  console.error(sinPartida.linea);
  process.exit(sinPartida.codigo);
}
di(`hoy: ${PUBLICO_HOY}`);
di(`partida: ${antes.base.sha} (${antes.ficheros.length} ficheros de public/)`);
di(`con el defecto: ${defecto.base.sha} (${defecto.ficheros.length} ficheros de public/)`);

const servHoy = await servirListas(PUBLICO_HOY, RUTAS);
const servAntes = await servirListas(antes.publico, RUTAS);
const servDefecto = await servirListas(defecto.publico, RUTAS);
const { browser, quien } = await abrirNavegador(puppeteer);
di('navegador: ' + quien);

// La entrada de la ficha se anima (≤ 200 ms, DESIGN.md): medida a mitad, la misma caja salía en y=27, 28 o 30
// según la pasada (medido en la primera versión de esta sonda). Se ACABAN las animaciones finitas antes de medir;
// las infinitas (un indicador de carga) se dejan, que `finish()` sobre ellas lanza.
const ACABAR_ANIMACIONES = `(() => {
  let n = 0;
  for (const a of document.getAnimations()) {
    const t = a.effect && a.effect.getComputedTiming ? a.effect.getComputedTiming() : null;
    if (t && Number.isFinite(t.endTime)) { a.finish(); n += 1; }
  }
  return n;
})()`;

async function medir(puerto, estado, v) {
  const { page, errores } = await abrirVista(browser, puerto, `/ficha-${estado}`, v.width, v.height);
  try {
    await page.evaluate(ACABAR_ANIMACIONES);
    return { errores, ...(await page.evaluate(MEDIR)) };
  } finally {
    await page.close();
  }
}

/** El suelo: sin cabecera, sin tira o sin los bloques sembrados del rail, el caso no se juzga. */
function suelo(m, donde) {
  const falta = [];
  if (m.errores && m.errores.length) falta.push('errores en la página: ' + m.errores.join(' | '));
  if (!m.cabecera) falta.push('sin cabecera');
  if (!m.pestanas) falta.push('sin tira de pestañas');
  if (!m.rail) falta.push('sin rail');
  else if (m.bloquesRail !== BLOQUES_DEL_RAIL) falta.push(`el rail pinta ${m.bloquesRail} bloques de ${BLOQUES_DEL_RAIL}`);
  if (!m.presupuesto) falta.push('sin «+ Nuevo presupuesto»');
  if (falta.length) { ciego(`${donde} · ${falta.join(' · ')}`); return false; }
  return true;
}

const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
let vistoElDefecto = false;
let medidos = 0;

try {
  // F · el instrumento ve el defecto en el commit de antes del arreglo (en curso, a 390).
  const v390 = VENTANAS[0];
  const def = await medir(servDefecto.puerto, 'en_curso', v390);
  if (suelo(def, `con el defecto · en_curso · ${v390.id}`)) {
    vistoElDefecto = def.pestanas.fin > def.pantalla;
    di(`  · F · con el defecto · en_curso · ${v390.id} · pestañas ${def.pestanas.y}–${def.pestanas.fin} · pantalla ${def.pantalla}`);
  }

  for (const { estado, conAbrirParte } of ESTADOS) {
    for (const v of VENTANAS) {
      const donde = `${estado} · ${v.id}`;
      const hoy = await medir(servHoy.puerto, estado, v);
      const ant = await medir(servAntes.puerto, estado, v);
      if (!suelo(hoy, `hoy · ${donde}`) || !suelo(ant, `partida · ${donde}`)) continue;
      medidos += 1;

      if (!v.movil) {
        // E · a 1280, cada caja como en el árbol de partida.
        const cambiadas = ['cabecera', 'pestanas', 'abrirParte', 'rail', 'presupuesto'].filter((k) => !igual(hoy[k], ant[k]));
        for (const k of cambiadas) hallazgo(`🔴 E · a 1280 ha cambiado «${k}» · ${donde} · partida ${JSON.stringify(ant[k])} · hoy ${JSON.stringify(hoy[k])}`);
        if (!cambiadas.length) di(`  ✔ ${donde} · E · las cinco cajas como en la partida`);
        continue;
      }

      // A · las pestañas, enteras en la primera pantalla.
      if (hoy.pestanas.fin > hoy.pantalla) {
        hallazgo(`🔴 A · las pestañas no caben en la primera pantalla · ${donde} · acaban en y=${hoy.pestanas.fin} y la pantalla mide ${hoy.pantalla}`);
      }
      // B · «Abrir parte», entero en la primera pantalla.
      if (conAbrirParte) {
        if (!hoy.abrirParte) hallazgo(`🔴 B · «Abrir parte» no se ve · ${donde}`);
        else if (hoy.abrirParte.fin > hoy.pantalla) hallazgo(`🔴 B · «Abrir parte» no cabe en la primera pantalla · ${donde} · acaba en y=${hoy.abrirParte.fin} de ${hoy.pantalla}`);
      }
      // C · el rail, entero y a todo el ancho de la columna.
      if (hoy.rail.ancho !== hoy.columna.ancho) {
        hallazgo(`🔴 C · el rail no ocupa el ancho de la columna · ${donde} · mide ${hoy.rail.ancho} de ${hoy.columna.ancho}`);
      }
      // D · «+ Nuevo presupuesto», justo detrás del rail (16 px de hueco, el de la columna).
      const hueco = hoy.presupuesto.y - hoy.rail.fin;
      if (hueco < 0 || hueco > 24) {
        hallazgo(`🔴 D · «+ Nuevo presupuesto» no va pegado al rail · ${donde} · rail acaba en y=${hoy.rail.fin} y el botón empieza en y=${hoy.presupuesto.y}`);
      }
      di(`  · ${donde} · pestañas ${hoy.pestanas.y}–${hoy.pestanas.fin}` + (hoy.abrirParte ? ` · «Abrir parte» ${hoy.abrirParte.y}–${hoy.abrirParte.fin}` : '')
        + ` · rail ${hoy.rail.y}–${hoy.rail.fin} (${hoy.rail.ancho} px) · pantalla ${hoy.pantalla} · partida: pestañas ${ant.pestanas.y}–${ant.pestanas.fin}`);
    }
  }
} finally {
  await browser.close();
  servHoy.srv.close();
  servAntes.srv.close();
  servDefecto.srv.close();
  antes.limpiar();
  defecto.limpiar();
}

const total = ESTADOS.length * VENTANAS.length;
if (!vistoElDefecto && ciegos.length === 0) {
  ciego('F · en el commit de antes del arreglo las pestañas de un trabajo en curso caben a 390: el instrumento no distingue «arreglado» de «no miro»');
}
di(`población: ${medidos} de ${total} fichas medidas (${ESTADOS.length} estados × ${VENTANAS.length} ventanas), cada una en hoy y en la partida`);
const v = veredictoDe({ hallazgos, ciegos });
console.log(v.linea);
process.exit(v.codigo);
