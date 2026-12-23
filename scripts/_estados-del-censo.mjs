// scripts/_estados-del-censo.mjs — SCRUM-1858
//
// Los estados que el censo táctil sabe abrir después de montar una vista, con el oyente del producto.
// Vivía dentro de `censo-objetivo-tactil-panel.mjs`, que al importarse mide todo: aquí se puede probar.
import { serializar } from './_pagina-panel.mjs';
import { todos } from '../tests/_banco-vistas.mjs';

// ═══ SCRUM-1593 · LAS PESTAÑAS, ABIERTAS COMO LAS ABRE EL PRODUCTO ═══════════════════════════
// Se pulsa cada `[role="tab"]` no seleccionado con el oyente que le puso la vista, y el estado que
// queda se serializa. La barra se vuelve a buscar tras cada clic: Configuración la REPINTA entera.
// Lo que no se pudo abrir no se mide ni se inventa: se apunta en `avisos` y su contenido sigue oculto,
// así que cae en el «no medidos» de abajo.
const rotuloDe = (n) => String(n.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 30) || '(sin rótulo)';
const pestanasDe = (c) => todos(c).filter((x) => typeof x.getAttribute === 'function' && x.getAttribute('role') === 'tab');
/** Pulsa un nodo con su oyente, espera a que se asiente y devuelve lo que haya reventado. */
async function pulsar(nodo) {
  const rechazos = [];
  const anota = (e) => rechazos.push(String((e && e.message) || e).slice(0, 70));
  process.on('unhandledRejection', anota);
  try {
    nodo.click();
    for (let j = 0; j < 10; j++) await new Promise((ok) => setImmediate(ok));
  } catch (e) {
    rechazos.push('reventó al pulsarla: ' + String(e.message).slice(0, 70));
  } finally {
    process.off('unhandledRejection', anota);
  }
  return rechazos;
}

export async function abrirPestanas(fn, contenedor, htmlBase, serializa = serializar) {
  const estados = [];
  const avisos = [];
  const iniciales = pestanasDe(contenedor);
  // SCRUM-1858 · la que la vista abre SOLA ya está medida: es el estado de montar. Se apunta por ÍNDICE y
  // antes de pulsar: leer `aria-selected` en el bucle la encuentra ya cerrada por la pestaña anterior,
  // la re-pulsa y da un «no cambia nada» falso («Partes», en la ficha del Trabajo).
  const abiertasAlMontar = new Set(iniciales.flatMap((t, k) => (t.getAttribute('aria-selected') === 'true' ? [k] : [])));
  for (const k of iniciales.keys()) {
    if (abiertasAlMontar.has(k)) continue;
    const t = pestanasDe(contenedor)[k];
    if (!t) { avisos.push(`${fn}: la pestaña ${k + 1} de ${iniciales.length} ya no está tras pulsar otra`); continue; }
    const rotulo = rotuloDe(t);
    const rechazos = await pulsar(t);
    if (rechazos.length) { avisos.push(`${fn} · pestaña «${rotulo}»: ${rechazos.join(' · ')}`); continue; }
    const html = serializa(contenedor);
    if (html === htmlBase || estados.some((e) => e.html === html)) {
      avisos.push(`${fn} · pestaña «${rotulo}»: pulsarla no cambia nada en el banco`);
      continue;
    }
    estados.push({ estado: `pestaña «${rotulo}»`, html });
  }
  return { estados, avisos, pestanas: iniciales.length };
}

// ═══ SCRUM-1858 · LAS FILAS QUE ABREN UN DETALLE EN LA MISMA PANTALLA ═════════════════════════
// Una fila no es una pestaña: lo que abre no está ni oculto, no existe hasta el clic. Por eso el parte
// de la oficina (sus casillas de precio) no salía ni en «no medidos». Se declara vista a vista, con el
// id de la lista, y se pulsa la PRIMERA fila: las demás abren la misma pantalla con otro dato.
export const LISTAS_CON_DETALLE = Object.freeze({ renderPartesOficinaView: 'po-lista' });

export async function abrirFila(fn, contenedor, htmlBase) {
  const idDeLaLista = LISTAS_CON_DETALLE[fn];
  if (!idDeLaLista) return { estados: [], avisos: [], filas: 0 };
  const lista = todos(contenedor).find((x) => x.id === idDeLaLista);
  const filas = lista ? lista.hijos.filter((x) => x.tagName === 'BUTTON') : [];
  if (!filas.length) return { estados: [], avisos: [`${fn}: no hay ninguna fila que pulsar en #${idDeLaLista}`], filas: 0 };
  const fila = `fila 1 de ${filas.length}`;
  const rechazos = await pulsar(filas[0]);
  if (rechazos.length) return { estados: [], avisos: [`${fn} · ${fila}: ${rechazos.join(' · ')}`], filas: filas.length };
  const html = serializar(contenedor);
  if (html === htmlBase) return { estados: [], avisos: [`${fn} · ${fila}: pulsarla no cambia nada en el banco`], filas: filas.length };
  return { estados: [{ estado: fila, html }], avisos: [], filas: filas.length };
}
