// tests/_banco-vistas.mjs — SCRUM-417 · CARGAR una vista del dashboard, no leerla.
//
// ═════════════════════════════════════════════════════════════════════════════════════════
// EL AGUJERO QUE TAPA
//
// «existe en el router» y «se abre en el navegador» NO son la misma afirmación. El test de
// SCRUM-420 comprobaba que cada entrada de la barra tuviera su `case` en `renderView` — lo único
// que se podía medir desde Node entonces— y una pantalla que revienta al cargar pasa esa
// comprobación y le falla al profesional igual.
//
// `tests/public-js-parsea.test.mjs` cubre el escalón de antes: que el fichero PARSEE. Es el que
// habría cazado el defecto histórico de `exportView.js` (un backtick dentro del template literal,
// arreglado en `d5cd3b7c`). Pero parsear no es ejecutar, y ejecutar no es pintar.
//
// ═════════════════════════════════════════════════════════════════════════════════════════
// 🔴 LAS TRES VECES QUE ESTE BANCO DIO ROJO Y EL ROJO ERA SUYO
//
// Se escriben porque son la diferencia entre un banco y un generador de falsos hallazgos. Las
// tres versiones anteriores «encontraron defectos» en `exportView.js` que NO existen:
//
//   1. `getElementById` devolvía `null` siempre → «Cannot read properties of null». La vista hace
//      `container.innerHTML = …` y luego busca por id, que es lo que funciona en el navegador
//      cuando el contenedor está en el documento. **El mini-DOM tiene que resolver los id que
//      declara el marcado asignado.**
//   2. Se cargaba `exportView.js` SOLO → «ERROR_NO_ES_FICHERO is not defined». Es un `const` de
//      nivel superior de `api.js`, y los scripts clásicos **comparten script scope**. **Hay que
//      cargar los `<script src>` de `index.html` EN ORDEN y en UN SOLO contexto.**
//   3. `window` era un objeto aparte del global → «la vista no publica su función». En el
//      navegador `window` ES el global. **`ctx.window = ctx`.**
//
// > Un banco infiel no mide de menos: mide OTRA COSA, y su rojo se lee igual que un hallazgo.
//
// ═════════════════════════════════════════════════════════════════════════════════════════
// ⚠️ LÍMITES CONOCIDOS · lo que este banco NO hace como el navegador, y lo SABE
//
// Decisión del orquestador (17-sep-2026, al cerrar SCRUM-901): se declaran aquí y **no llevan
// ticket mientras ningún test mida mal por su causa**. Si aparece uno, se abre ticket con ESA víctima
// y se arregla con su rojo: no antes, y no «por si acaso».
//
//   1. SIN IndexedDB por defecto. `cargarDashboard` no lo inyecta, así que la Inicio pinta «No hemos
//      podido comprobar si te queda algo por subir» (+1 nodo frente a Edge, SCRUM-901). Inyectarlo
//      cambiaría lo que reciben TODAS las vistas medidas a cambio de un solo nodo explicado. Quien lo
//      necesite lo pide: `_banco-almacen-local.mjs` ya lo monta con `fake-indexeddb`.
//   2. SIN cierres implícitos. `<p>`, `<li>`, `<td>` u `<option>` sin su `</…>` NO se cierran al abrir
//      el siguiente: lo que venga detrás queda DENTRO. El navegador sí los cierra.
//   3. SIN el `<tbody>` que el navegador inserta cuando un `<tr>` va directo en `<table>`. Aquí el
//      `<tr>` es hijo de la tabla; en Edge, nieto.
//   4. `textContent` NO se agrega. El texto de un elemento es el que va justo detrás de su etiqueta de
//      apertura, no la suma de sus descendientes: `<span>a <b>b</b></span>` da «a» y no «a b».
//   5. SIN nodos de texto nacidos del marcado (SCRUM-1486, consecuencia del 4). `firstChild` y
//      `nextSibling` devuelven el primer hijo y el siguiente hermano que el banco TIENE: de
//      `<div> <b>x</b></div>` el navegador da el espacio y aquí sale el `<b>`. Para colocar con
//      `insertBefore` el orden entre elementos es el mismo; para LEER ese nodo, no.
//
// Sin dependencias nuevas (regla 36): `node:vm` y un DOM de mentira, como el de SCRUM-296.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
// SCRUM-670 · el ÚNICO sitio del repo donde se lee un `<script>` de un marcado.
import { scriptsDeLaPagina, rutaDelDashboard, hojasDeLaPagina } from './_scripts-de-la-pagina.mjs';
// SCRUM-694 · el filtro de comentarios es ÉSTE, nunca uno a mano.
import { soloCodigo } from './_solo-codigo.mjs';
const require = createRequire(import.meta.url);

// ═════════════════════════════════════════════════════════════════════════════════════════
// SCRUM-451 · `querySelector` DE VERDAD — el hueco que dejó ciegas a dos vistas
//
// Era `() => null`, fijo. Con eso, `invoicesView` y `productsView` **reventaban al montarlas**
// (`Cannot read properties of null (reading 'addEventListener')`), y SCRUM-448 tuvo que declararlas
// SIN MEDIR: nadie podía saber qué hacen sin cobertura, y una es la de facturas.
//
// 🔴 Y LO PEOR NO ERA QUE FALTARA: era que MENTÍA EN SILENCIO. Un `null` fijo es indistinguible de
// «ese nodo no existe», así que un test podía dar por bueno «no está» sin que nadie hubiera mirado.
// Por eso, además de resolver, esto **anota lo que no sabe resolver** en `reg.selectoresNoSoportados`:
// un banco que no sabe algo tiene que poder declararse ciego, no devolver `null` y callarse.
//
// LO QUE SOPORTA: listas separadas por comas · descendencia por espacio · y selectores simples
// compuestos de `etiqueta`, `#id`, `.clase`, `[attr]` y `[attr="valor"]` (con `data-*`).
// LO QUE NO: `>`, `+`, `~`, `*` y pseudoclases. Eso NO devuelve `null` a secas: se anota.
// ═════════════════════════════════════════════════════════════════════════════════════════

const SIMPLE = /^([a-zA-Z][\w-]*)?((?:[#.][\w-]+|\[[^\]]+\])*)$/;

// SCRUM-634 · un atributo del marcado: con comillas dobles, simples, o SIN VALOR
// (`<input required>`), que en el navegador vale cadena vacía y NO `null` — que es justo la
// diferencia entre «está puesto» y «no está».
const ATRIBUTO = /(?:^|\s)([A-Za-z_:][\w:.-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'))?/g;

// SCRUM-634 · LOS CAMPOS QUE EN EL NAVEGADOR **REFLEJAN** un atributo del mismo nombre, con el
// valor que `nodo()` les da de fábrica. Si uno trae algo distinto del de fábrica pero `_attrs`
// no lo tiene, el banco TIENE el dato y la consulta NO LO VE: eso se grita, no se calla.
//
// FUERA A PROPÓSITO: `value` y `checked`, porque en el navegador el campo NO refleja el
// atributo después de escribir o de marcar —ahí devolver `false` es lo FIEL, no un hueco—; e
// `id` y `class`, que el matcher ya resuelve por su campo unas líneas más abajo.
// SCRUM-901 · para el parser que anida: los elementos que no tienen cierre (no abren nada) y los
// que guardan TEXTO dentro aunque lleve `<`.
const VACIOS = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
const CRUDOS = new Set(['script', 'style', 'textarea']);

// El contenido de un `<textarea>` es RCDATA: el navegador resuelve sus entidades y quita UN salto de
// línea inicial. Solo se conocen las que usa el panel; cualquier otra revienta en vez de pasar
// literal, porque `&foo;` servido tal cual sería un valor que el navegador nunca daría.
const ENTIDADES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
export function contenidoDeTextarea(crudo) {
  const sinSalto = String(crudo).replace(/^\r?\n/, '');
  return sinSalto.replace(/&(#x[0-9a-f]+|#[0-9]+|[a-z][a-z0-9]*);/gi, (todo, e) => {
    if (e[0] === '#') return String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10));
    if (Object.prototype.hasOwnProperty.call(ENTIDADES, e)) return ENTIDADES[e];
    throw new Error(`banco-vistas: el <textarea> trae la entidad «${todo}», que el banco no sabe resolver. No se sirve como texto: el navegador daría otro valor.`);
  });
}

const REFLEJADOS = new Map([
  ['type', ''], ['name', ''], ['href', ''], ['src', ''],
  ['title', ''], ['placeholder', ''], ['download', ''], ['disabled', false],
]);

function casaSimple(n, sel) {
  const m = SIMPLE.exec(sel.trim());
  if (!m) return null; // no soportado
  if (m[1] && n.tagName !== m[1].toUpperCase()) return false;
  for (const t of (m[2] || '').match(/[#.][\w-]+|\[[^\]]+\]/g) || []) {
    if (t[0] === '#') { if (n.id !== t.slice(1)) return false; continue; }
    if (t[0] === '.') {
      if (!String(n.className || '').split(/\s+/).includes(t.slice(1))) return false;
      continue;
    }
    const a = /^\[([\w-]+)(?:\s*=\s*["']?([^"'\]]*)["']?)?\]$/.exec(t);
    if (!a) return null;
    const valor = a[1].startsWith('data-')
      ? n.dataset[a[1].slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase())]
      : (a[1] === 'class' ? n.className : (a[1] === 'id' ? n.id : n.getAttribute(a[1])));
    if (valor === undefined || valor === null) {
      // SCRUM-634 · AQUÍ VIVÍA EL NULL MUDO. Ahora solo hay dos salidas, y ninguna calla:
      //   · el atributo no está en ninguna parte del nodo → `false`, que es la verdad;
      //   · el nodo SÍ lleva el dato en su campo reflejado y `_attrs` no → se GRITA.
      //
      // El segundo caso es el único que queda tras copiar todo el marcado: un nodo hecho con
      // `createElement` al que la vista le asigna el CAMPO (`i.name = 'x'`) en vez del atributo.
      const defecto = REFLEJADOS.get(a[1]);
      if (defecto !== undefined && n[a[1]] !== undefined && n[a[1]] !== defecto) {
        throw new Error(
          `[banco de vistas] el selector "${sel}" pregunta por el atributo "${a[1]}", que este `
          + `<${String(n.tagName).toLowerCase()}> SÍ lleva en su campo `
          + `(${JSON.stringify(n[a[1]])}) pero no en sus atributos. El banco no puede `
          + `contestar y NO va a devolver null: usa setAttribute() al construir el nodo, o `
          + `pon el atributo en el marcado. (SCRUM-634)`,
        );
      }
      return false;
    }
    if (a[2] !== undefined && String(valor) !== a[2]) return false;
  }
  return true;
}

/** ¿Casa `n` con un selector con descendencia («a b c»)? Sube por `_padre` para los antepasados. */
function casa(n, sel) {
  const partes = sel.trim().split(/\s+/);
  const propio = casaSimple(n, partes[partes.length - 1]);
  if (propio !== true) return propio; // false, o null si no se sabe
  let p = n._padre;
  for (let i = partes.length - 2; i >= 0; i--) {
    let encontrado = false;
    while (p) {
      const r = casaSimple(p, partes[i]);
      if (r === null) return null;
      if (r) { encontrado = true; p = p._padre; break; }
      p = p._padre;
    }
    if (!encontrado) return false;
  }
  return true;
}

/** Busca en el subárbol de `raiz` (sin incluirla, como en el navegador). */
function buscar(raiz, selector, reg, soloUno) {
  const out = [];
  for (const sel of String(selector).split(',')) {
    const pila = [...raiz.hijos];
    while (pila.length) {
      const n = pila.shift();
      const r = casa(n, sel);
      if (r === null) {
        if (reg && !reg.selectoresNoSoportados.includes(selector)) reg.selectoresNoSoportados.push(selector);
        break;
      }
      if (r && !out.includes(n)) { out.push(n); if (soloUno) return out; }
      pila.unshift(...n.hijos);
    }
  }
  return out;
}

/**
 * SCRUM-457 · UN `localStorage` QUE GUARDA DE VERDAD.
 *
 * 🔴 Antes era `{ getItem: () => null, setItem() {}, removeItem() {} }`: un almacén donde escribir
 * no escribe. Con eso, «después del logout no queda ni un dato» sale VERDE aunque el logout no
 * borre absolutamente nada — porque nunca hubo nada que borrar. Es el mismo verde vacío que el
 * `fetch` que ignoraba el `signal` en SCRUM-451, y con las consecuencias del art. 32 detrás.
 *
 * Se implementa el API entero que usa el purgado —`length` y `key(i)`, no solo get/set/remove—
 * porque recorrer el almacén es justamente lo que hay que poder medir. `key(i)` se reindexa al
 * borrar, igual que en el navegador: un bucle que borre mientras recorre se salta la mitad, y ese
 * defecto tiene que poder salir aquí.
 *
 * @param inicial objeto `{clave: valor}` con lo que ya hubiera guardado.
 */
export function almacenDeTeclas(inicial = {}) {
  const m = new Map(Object.entries(inicial || {}));
  return {
    get length() { return m.size; },
    key: (i) => [...m.keys()][i] ?? null,
    getItem: (k) => (m.has(String(k)) ? m.get(String(k)) : null),
    setItem(k, v) { m.set(String(k), String(v)); },
    removeItem(k) { m.delete(String(k)); },
    clear() { m.clear(); },
    /** Solo para los tests: lo que queda dentro, para poder afirmar sobre ello. */
    _contenido: () => Object.fromEntries(m),
  };
}

/** Un nodo del DOM de mentira: lo justo para que una vista corra y se pueda mirar lo que pintó. */
/**
 * 🔴 SCRUM-697 · INSERTAR **MUEVE**. Un nodo está en un sitio, no en dos.
 *
 * En el navegador, meter un nodo en un padre lo desengancha del que tuviera. Aquí las cuatro
 * inserciones sólo hacían `hijos.push`/`unshift`, así que el nodo se quedaba colgando de los
 * DOS y todo recorrido pasaba dos veces por él y por su descendencia.
 *
 * Lo destapó `customersView`, que hace DOM de manual perfectamente legítimo: mete la tabla en
 * el `table-scroll` (l. 183) y luego la mueve al `data-card` (l. 207). Medido: la vista se
 * llama UNA vez, crea UNA tabla, y aun así el recorrido daba 60 nodos para 41 —`tablas[0] ===
 * tablas[1]` era `true`—, de donde salían «16 `<th>` para 8 columnas».
 *
 * NO producía rojos falsos: producía MEDICIONES falsas, que es de donde salen los verdes
 * falsos. Y el modo de fallo más probable era el peor — ver un test pedir 8, verlo caer con 16
 * y «arreglarlo» poniendo 16, fosilizando el defecto dentro de la aserción.
 *
 * ⚠️ NO SE HACE CON `removeChild`, y esto es lo delicado: `removeChild` DESREGISTRA el id a
 * propósito (SCRUM-444), porque en el navegador `getElementById` no encuentra lo que ya no
 * está en el documento. Pero MOVER no es QUITAR: el nodo sigue en el documento. Si el
 * desenganche borrase el id, toda vista que mueva un nodo con id lo perdería en silencio —
 * peor que el defecto que se venía a quitar. Se desengancha por IDENTIDAD y sin tocar
 * `reg.porId`.
 */
function desengancha(h) {
  if (h && h._padre) h._padre.hijos = h._padre.hijos.filter((x) => x !== h);
}

/**
 * 🔴 SCRUM-917f · `append` y `prepend` ACEPTAN CADENAS, como el navegador.
 *
 * `ParentNode.append(...nodos o cadenas)` admite strings y los mete como nodos de texto. Aquí no:
 * el bucle hacía `x._padre = n` sobre cada argumento, y sobre un primitivo eso es un `TypeError`
 * en modo estricto. Resultado, medido en SCRUM-917e: `jobDetailView` hacía `l.append(e, ' ', v)`
 * —DOM de manual, perfectamente legítimo— y **la vista entera reventaba al montarse**, así que los
 * dos contratos de SCRUM-817 caían en su SUELO sin llegar a mirar el orden que vigilan.
 *
 * Lo que hace este hueco distinto de `prepend` (SCRUM-460) o `insertAdjacentHTML` (SCRUM-698) es
 * que aquí el banco y el navegador DISCREPABAN en silencio: `guard:detalle-trabajo-917` daba 92 de
 * 92 en Chrome sobre la misma línea que tumbaba la suite. **Un verde de navegador y un rojo de
 * banco estaban midiendo cosas distintas**, y el que se creyó fue el bonito.
 *
 * ⚠️ Convierte SÓLO strings y números, que es lo que convierte el navegador. `null` y `undefined`
 * se dejan pasar tal cual para no cambiar lo que ya hacía el `if (x)` de las dos inserciones.
 */
function comoNodo(x, reg) {
  if (typeof x !== 'string' && typeof x !== 'number') return x;
  const t = nodo('#text', reg);
  t.textContent = String(x);
  return t;
}

/** SCRUM-1278 · los eventos que en el navegador SUBEN por el árbol (`bubbles: true`). */
const TIPOS_QUE_SUBEN = new Set(['click', 'dblclick', 'input', 'change', 'submit', 'keydown', 'keyup', 'keypress', 'mousedown', 'mouseup', 'pointerdown', 'pointerup', 'contextmenu']);

/**
 * 🔴 SCRUM-1825 · `dataset` ES el atributo, en las dos direcciones, como en el navegador.
 *
 * Era un objeto suelto que `setAttribute` rellenaba y `removeAttribute` vaciaba (SCRUM-451, 1821),
 * pero lo que la vista hacía SOBRE `dataset` no llegaba a `_attrs`: `delete el.dataset.x` dejaba
 * `hasAttribute('data-x')`, `getAttribute` y la página de `serializar` diciendo que seguía, y
 * `el.dataset.x = 'v'` no lo creaba. En `public/` se borra por `dataset` en 5 sitios.
 *
 * Ahora es un `Proxy` sobre `_attrs`, que es la ÚNICA fuente: leer, poner, borrar, `in` y enumerar
 * van a `data-<guiones>`. El valor se guarda como cadena, como `DOMStringMap`.
 *
 * ⚠️ EL OBJETIVO DEL PROXY ES SÓLO UN ESPEJO PARA LA INSPECCIÓN. `assert` pinta un Proxy por su
 * objetivo, sin pasar por las trampas (medido: `{}` para un `dataset` con datos). Se refresca en
 * cada escritura de un `data-*` (aquí y en `setAttribute`/`removeAttribute`, las únicas que tocan
 * `_attrs`); NADIE lo lee para contestar.
 */
const aCamello = (s) => s.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
const aAtributo = (k) => {
  // Como el navegador: un nombre con «-minúscula» no tiene atributo que le corresponda.
  if (/-[a-z]/.test(k)) {
    const e = new Error(`dataset: «${k}» no es un nombre válido (lleva «-» seguido de minúscula)`);
    e.name = 'SyntaxError';
    throw e;
  }
  return 'data-' + k.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase());
};
function datasetDe(n) {
  const espejo = {};
  const tiene = (k) => typeof k === 'string' && !/-[a-z]/.test(k)
    && Object.prototype.hasOwnProperty.call(n._attrs, aAtributo(k));
  const claves = () => Object.keys(n._attrs).filter((a) => a.startsWith('data-')).map((a) => aCamello(a.slice(5)));
  const poner = (k, v) => { n._attrs[aAtributo(k)] = String(v); reflejar(); return true; };
  function reflejar() {
    for (const k of Object.keys(espejo)) delete espejo[k];
    for (const k of claves()) espejo[k] = n._attrs[aAtributo(k)];
  }
  // Lo que no es un `data-*` se busca en `Object.prototype` (`toString`, `hasOwnProperty`…), como
  // en `DOMStringMap`; nunca en el espejo.
  const ds = new Proxy(espejo, {
    get: (o, k, r) => (tiene(k) ? n._attrs[aAtributo(k)] : Reflect.get(Object.prototype, k, r)),
    set: (o, k, v, r) => (typeof k === 'string' ? poner(k, v) : Reflect.set(o, k, v, r)),
    defineProperty: (o, k, d) => (typeof k === 'string' ? poner(k, d.value) : Reflect.defineProperty(o, k, d)),
    deleteProperty: (o, k) => {
      if (typeof k !== 'string') return Reflect.deleteProperty(o, k);
      if (!/-[a-z]/.test(k)) delete n._attrs[aAtributo(k)];
      reflejar();
      return true;
    },
    has: (o, k) => tiene(k) || Reflect.has(Object.prototype, k),
    ownKeys: () => claves(),
    getOwnPropertyDescriptor: (o, k) => (tiene(k)
      ? { value: n._attrs[aAtributo(k)], writable: true, enumerable: true, configurable: true }
      : undefined),
  });
  return { ds, reflejar };
}

export function nodo(tag, reg) {
  const n = {
    tagName: String(tag).toUpperCase(),
    className: '', _id: '', type: '', value: '', disabled: false, checked: false,
    href: '', download: '', title: '', placeholder: '', name: '', src: '',
    style: { cssText: '', color: '', display: '', setProperty() {} },
    hijos: [], _texto: '', _html: '', _padre: null, // `dataset`: al final, sobre `_attrs` (SCRUM-1825)
    // SCRUM-697 · las CUATRO inserciones desenganchan antes de insertar. Si sólo lo hiciera
    // `appendChild`, la próxima vista que use `prepend` traería el mismo síntoma con otra
    // cara y costaría otro ticket entenderlo.
    appendChild(h) { if (h) { desengancha(h); h._padre = n; } n.hijos.push(h); return h; },
    // SCRUM-917f · las cadenas entran como nodos de texto, igual que en el navegador (ver `comoNodo`).
    append(...bruto) {
      const h = bruto.map((x) => comoNodo(x, reg));
      for (const x of h) { if (x) { desengancha(x); x._padre = n; } }
      n.hijos.push(...h);
    },
    // ⚠️ SCRUM-444 · al quitar un nodo se DESREGISTRA su id. En el navegador, `getElementById` no
    // encuentra lo que ya no está en el documento; aquí seguía encontrándolo, así que un test que
    // borrara un contenedor y lo volviera a pedir recibía el nodo MUERTO y seguía escribiendo en
    // él. Lo cazó la prueba de rojo de SCRUM-444: la inyección del defecto salía VERDE porque la
    // pila borrada se «encontraba» igual.
    // 🔴 SCRUM-1221 · y los de TODO SU SUBÁRBOL, como ya hacían `_soltarHijos` (SCRUM-897) y el
    // montaje de `pintarVista`. Sólo se desregistraba el propio nodo: tras `overlay.remove()`,
    // `getElementById` seguía encontrando el «continuar» de dentro (medido por S4 en SCRUM-993).
    removeChild(h) {
      n.hijos = n.hijos.filter((x) => x !== h);
      if (h) {
        h._padre = null;
        for (const d of todos(h)) if (d && d._id && reg.porId.get(d._id) === d) reg.porId.delete(d._id);
      }
    },
    // 🔴 SCRUM-1486 · `insertBefore` MIRA SU REFERENCIA. Recibía UN argumento y hacía `unshift`
    // siempre: lo insertado iba el primero, se pidiera donde se pidiera. No faltaba la API —eso
    // revienta y se ve—: EXISTÍA y hacía otra cosa en silencio. Medido antes de tocarla (el censo,
    // con sus cifras, en `docs/master/SCRUM-1486.md`): había tests montando un DOM con el título y
    // el subtítulo de Ajustes invertidos, o con el selector de Productos el primero de su bloque.
    //
    // ⚠️ VA JUNTO A `firstChild` Y `nextSibling`, que tampoco existían (daban `undefined`). Arreglar
    // sólo esta línea EMPEORABA el banco: `x.insertBefore(nuevo, x.firstChild)` caía bien por
    // accidente —referencia `undefined` + `unshift`— y con un `insertBefore` fiel y sin
    // `firstChild` se iría al final.
    //
    // · sin referencia (`null`, y `undefined` como lo trata el navegador) → al final;
    // · la referencia es el propio nodo → se queda donde estaba (el estándar toma su siguiente);
    // · la referencia NO es hija de este padre → LANZA, como el navegador (`NotFoundError`), y antes
    //   de mover nada. Adivinarle un sitio es lo que este arreglo viene a quitar; mismo criterio
    //   que la posición inexistente de `_colocarAdyacente`.
    insertBefore(h, ref) {
      let r = ref || null;
      if (r && !n.hijos.includes(r)) {
        const e = new Error('insertBefore: el nodo de referencia no es hijo de este padre');
        e.name = 'NotFoundError';
        throw e;
      }
      if (r && r === h) r = h.nextSibling;
      if (h) { desengancha(h); h._padre = n; }
      const i = r ? n.hijos.indexOf(r) : -1;
      n.hijos.splice(i < 0 ? n.hijos.length : i, 0, h);
      return h;
    },
    // SCRUM-1486 · `null` cuando no hay, como el navegador: nunca `undefined`. (Lo que NO devuelven
    // es un nodo de texto nacido del marcado: límite 5 de la cabecera.)
    get firstChild() { return n.hijos[0] || null; },
    get nextSibling() {
      const p = n._padre;
      if (!p) return null;
      const i = p.hijos.indexOf(n);
      return (i >= 0 && p.hijos[i + 1]) || null;
    },
    // SCRUM-460 · `prepend`. No existía, y por eso `albaranDetailView` REVENTABA al montarse —
    // quedó reportado como hueco en SCRUM-451 y ahora bloqueaba el test que decide de H1. Nada
    // podía depender de él antes, porque llamarlo era un `TypeError`.
    prepend(...bruto) {
      const h = bruto.map((x) => comoNodo(x, reg));
      for (const x of h) { if (x) { desengancha(x); x._padre = n; } }
      n.hijos.unshift(...h);
    },
    // 🔴 SCRUM-698 · `insertAdjacentHTML`. NO EXISTÍA, y por eso `renderSettingsView` REVENTABA
    // al montarse: la vista pone la nota del IBAN con
    // `fIban.wrapper.querySelector('label').insertAdjacentHTML('afterend', …)`, que es DOM de
    // manual y perfectamente legítimo. Es el mismo hueco que `prepend` (SCRUM-460) y
    // `parentNode` (SCRUM-609): una pantalla entera fuera del alcance del banco por una API que
    // el banco no tenía, no por nada del producto.
    //
    // Se apoya en el mismo parser que `innerHTML` —no se escribe un segundo— y respeta las
    // cuatro posiciones del estándar. `beforebegin`/`afterend` necesitan padre: sin él el
    // navegador NO hace nada, y aquí tampoco, en vez de inventarse un sitio donde ponerlo.
    /**
     * SCRUM-760 · LA COLOCACIÓN, EN UN SOLO SITIO. La usan `insertAdjacentHTML` y
     * `insertAdjacentElement`: son la MISMA regla del estándar con distinta materia prima, y
     * escribirla dos veces es cómo una de las dos se queda atrás el día que alguien corrija un
     * borde. Recibe los nodos YA desenganchados de su cuna.
     */
    _colocarAdyacente(posicion, nuevos, quien) {
      const dentro = (i) => { for (const h of nuevos) { desengancha(h); h._padre = n; } n.hijos.splice(i, 0, ...nuevos); };
      const fuera = (desplaza) => {
        const p = n._padre;
        if (!p) return; // el navegador no hace nada sin padre; aquí tampoco se inventa uno
        const i = p.hijos.indexOf(n);
        for (const h of nuevos) { desengancha(h); h._padre = p; }
        p.hijos.splice(i < 0 ? p.hijos.length : i + desplaza, 0, ...nuevos);
      };
      const donde = String(posicion || '').toLowerCase();
      if (donde === 'afterbegin') dentro(0);
      else if (donde === 'beforeend') dentro(n.hijos.length);
      else if (donde === 'beforebegin') fuera(0);
      else if (donde === 'afterend') fuera(1);
      // Una posición que no existe NO se trata como `beforeend`: el navegador lanza, y adivinar
      // aquí pondría el marcado en un sitio que el producto no pidió.
      else throw new SyntaxError(`${quien}: posición no válida «${posicion}»`);
    },
    insertAdjacentHTML(posicion, html) {
      const cuna = nodo('div', reg);
      cuna.innerHTML = String(html ?? '');
      const nuevos = cuna.hijos.slice();
      for (const h of nuevos) h._padre = null;
      n._colocarAdyacente(posicion, nuevos, 'insertAdjacentHTML');
    },
    /**
     * 🔴 SCRUM-760 · `insertAdjacentElement`. NO EXISTÍA, y por eso `attachVoiceInput` REVENTABA
     * en cuanto una vista pintaba el micro (`voiceInput.js:85-86`): **el camino del DICTADO
     * entero era inalcanzable para el banco**, que es justo lo que este ticket tiene que poder
     * mirar. Y no era sólo la voz — `productsView.js:1036` lo llama SIN CONDICIÓN.
     *
     * Es el mismo hueco que `prepend` (SCRUM-460), `parentNode` (SCRUM-609) e
     * `insertAdjacentHTML` (SCRUM-698): una pantalla fuera del alcance del banco por una API que
     * el banco no tenía, no por nada del producto. Se corrige AQUÍ y no se rodea desde el test.
     *
     * Devuelve el elemento insertado, como el estándar.
     */
    insertAdjacentElement(posicion, el) {
      if (!el) return null;
      n._colocarAdyacente(posicion, [el], 'insertAdjacentElement');
      return el;
    },
    // ⚠️ SCRUM-444 · `children`, `firstElementChild` y un `remove()` QUE DE VERDAD QUITA.
    //
    // Antes `remove()` era un NO-OP y `children` no existía. Con eso, una vista que gestione una
    // lista de nodos —quitar el más antiguo, contar los vivos— se medía en un DOM **donde quitar
    // no quita**: el test pasaría o fallaría por motivos que no son los del producto. Es la clase
    // de banco infiel que advierte la cabecera de este fichero, y por eso se corrige aquí en vez
    // de rodearlo desde el test.
    // SCRUM-609 · `parentNode`. No existía, y por eso `productsView` REVENTABA al montarse en
    // cuanto una vista hizo `x.parentNode.insertBefore(...)` — que es DOM de manual. El banco ya
    // guardaba el padre en `_padre`; sólo le faltaba el nombre estándar. Se corrige AQUÍ y no se
    // rodea desde la vista: la cabecera de este fichero lo dice — un banco infiel hace que el
    // test mida el banco y no el producto.
    get parentNode() { return n._padre; },
    // 🔴 SCRUM-1038 · `selectedOptions` de un `<select>`. NO EXISTÍA, y por eso
    // `expensesView.js` (`aplicarNifSegunProveedor`, `provSel.selectedOptions[0]`) REVENTABA en
    // cuanto algo asignaba `.value` a un proveedor — DOM de manual perfectamente legítimo, y el
    // único selector del panel que lee esta propiedad. Es el mismo hueco que `prepend`
    // (SCRUM-460) o `classList` (SCRUM-792): una pieza fuera del alcance del banco por una API
    // que el banco no tenía. Se corrige AQUÍ y no se rodea desde el test ni desde la vista.
    // Aproximación deliberada: el `<option>` cuyo `value` casa con el `.value` del `<select>` —
    // que es lo que importa a quien lee `dataset` del elegido— y no el estado `.selected` de
    // cada opción, que este mini-DOM no sincroniza al asignar `.value` (el navegador sí).
    get selectedOptions() {
      if (n.tagName !== 'SELECT') return [];
      return n.hijos.filter((h) => h.tagName === 'OPTION' && h.value === n.value);
    },
    get children() { return n.hijos; },
    get firstElementChild() { return n.hijos[0] || null; },
    get lastElementChild() { return n.hijos[n.hijos.length - 1] || null; },
    remove() { if (n._padre) n._padre.removeChild(n); },
    // SCRUM-1682 · `replaceWith`. NO EXISTÍA, y la sección del tiempo del parte se repinta con él.
    replaceWith(...nuevos) { n._colocarAdyacente('beforebegin', nuevos, 'replaceWith'); n.remove(); },
    // 🔴 SCRUM-1278 · `replaceChildren`. NO EXISTÍA, y `expensesView.js` lo usa para rellenar el filtro
    // por trabajo: el `TypeError` se lo tragaba el `try` de la carga y Gastos salía con su cartel de
    // error. Quita como `removeChild` (desregistrando ids) y pone como `append` (cadenas = texto).
    replaceChildren(...bruto) {
      for (const h of n.hijos.slice()) n.removeChild(h);
      n.append(...bruto);
    },
    // ⚠️ SCRUM-444 · UN `id` ASIGNADO A MANO TAMBIÉN SE ENCUENTRA.
    //
    // `reg.porId` sólo se rellenaba desde `innerHTML`, así que
    // `const d = createElement('div'); d.id = 'x'; body.appendChild(d);` NO se encontraba nunca con
    // `getElementById('x')` — cuando en el navegador sí. Eso iba a producir un **falso hallazgo**
    // en SCRUM-444: la pila de avisos se buscaba, no aparecía, y se creaba una nueva por aviso, con
    // lo que «no se apilan» habría sido culpa del banco y no del producto.
    get id() { return n._id; },
    set id(v) { n._id = String(v); if (n._id) reg.porId.set(n._id, n); },
    // SCRUM-285: los oyentes se GUARDAN y se pueden disparar. Antes eran un no-op y por eso
    // SCRUM-417 declaró «no se pulsa nada» como hueco. Hacía falta de verdad: los dos estados
    // vacíos de Cobros —«no hay ninguno» y «tu filtro los esconde»— solo se distinguen PULSANDO un
    // filtro, y son la diferencia entre informar y decirle al profesional que no le deben nada.
    _oyentes: {},
    addEventListener(tipo, fn) { (n._oyentes[tipo] = n._oyentes[tipo] || []).push(fn); },
    removeEventListener(tipo, fn) {
      n._oyentes[tipo] = (n._oyentes[tipo] || []).filter((f) => f !== fn);
    },
    /**
     * Dispara los oyentes de un tipo. Devuelve cuántos corrieron: 0 se lee igual que «no pasó nada».
     *
     * 🔴 SCRUM-1278 · Y SUBE, COMO EN EL NAVEGADOR. Antes sólo corrían los oyentes del propio nodo, con
     * `target` = ese nodo. Un clic de verdad nace en el hijo más profundo y SUBE por sus antepasados
     * con `target` = el hijo: así, pulsar la celda de una fila llega al oyente de la fila con
     * `e.target` = la celda. Sin eso, el defecto de SCRUM-1275 (el oyente de la fila de Facturas lee
     * una `cb` que no existe) no se reproducía nunca en el banco: el clic sintético no llegaba a la
     * fila desde dentro. `stopPropagation` corta la subida; los tipos que en el navegador no suben
     * (`focus`, `blur`…) siguen sin subir.
     *
     * ⚠️ Lo que DEVUELVE sigue siendo lo de siempre: cuántos oyentes tiene EL PROPIO nodo. Hay tests
     * que lo usan para afirmar «este botón tiene su oyente» (`scrum660`, `scrum915d`); contar también
     * los de los antepasados les haría decir que sí a un botón sin oyente dentro de una fila con uno.
     */
    disparar(tipo) {
      const sube = TIPOS_QUE_SUBEN.has(tipo);
      let parado = false;
      const propios = ((n._oyentes && n._oyentes[tipo]) || []).length;
      const ev = {
        type: tipo, target: n, currentTarget: n, bubbles: sube, defaultPrevented: false,
        preventDefault() { ev.defaultPrevented = true; }, stopPropagation() { parado = true; },
      };
      for (let x = n; x && !parado; x = sube ? x._padre : null) {
        ev.currentTarget = x;
        const fns = (x._oyentes && x._oyentes[tipo]) || [];
        for (const f of fns.slice()) f.call(x, ev);
      }
      return propios;
    },
    dispararClick() { return n.disparar('click'); },
    click() { return n.disparar('click'); },
    focus() {}, blur() {},
    // 🔴 SCRUM-1278 · `scrollIntoView`. NO EXISTÍA: S2 lo midió en el barrido de clics de 1275. Una
    // vista que lo llama al abrir acababa en su catch con un TypeError y el banco medía el cartel.
    // Sin maquetación no hay nada que desplazar: basta con que exista.
    scrollIntoView() {},
    // 🔴 SCRUM-591 · `reset()`. NO LO TENÍA, y por eso el formulario de alta de cliente REVENTABA
    // al abrirse desde el banco (`modalForm.reset is not a function`) — en el navegador lo abre
    // un profesional todos los días. Un banco al que le falta un método del navegador no mide de
    // menos: hace imposible medir, que es lo que este fichero lleva seis tickets corrigiendo.
    //
    // Se limita a lo que un `<form>.reset()` hace y que aquí es observable: devolver los controles
    // de su subárbol a su valor de partida. NO se simula `defaultValue` —el mini-DOM no lo
    // tiene— y por eso se vacía: es lo que hace el navegador con un formulario recién construido,
    // que es el único caso que este banco monta.
    reset() {
      for (const h of todos(n)) {
        if (['INPUT', 'TEXTAREA', 'SELECT'].includes(h.tagName)) { h.value = ''; h.checked = false; }
      }
    },
    // SCRUM-451 · los atributos se GUARDAN. Antes `setAttribute` era un no-op y `getAttribute`
    // devolvía `null` siempre, así que `[aria-hidden="true"]` o `[type="checkbox"]` no se podían
    // resolver — y una vista que pusiera un atributo y luego lo buscara medía el banco, no el
    // producto. `id`, `class` y `data-*` se reflejan en sus campos, como en el navegador.
    _attrs: {},
    setAttribute(k, v) {
      const clave = String(k); n._attrs[clave] = String(v);
      if (clave === 'id') n.id = String(v);
      else if (clave === 'class') n.className = String(v);
      else if (clave === 'style') {
        // 🔴 SCRUM-1038 · UN `style="display:none"` DEL MARCADO NO SE REFLEJABA en `.style`, que
        // nacía siempre `{ display: '' }` sin mirar el atributo. El mismo hueco que `value`/
        // `checked` (SCRUM-901: «un campo recién parseado parte de su atributo»), con otra cara:
        // el modal de gasto esconde el botón de SCRUM-1038 con `style="display:none"` en su
        // plantilla, y `#exp-error` nace igual — un test que leyera `.style.display` ANTES de que
        // el producto lo tocara por JS veía `''` y no `'none'`, que es exactamente lo que el
        // navegador NO hace. Se parsea la declaración en línea, propiedad a propiedad, como hace
        // `CSSStyleDeclaration`; lo que la vista asigne DESPUÉS por JS (`el.style.display = 'x'`)
        // sigue funcionando igual, porque `.style` sigue siendo el mismo objeto mutable.
        for (const decl of String(v).split(';')) {
          const i = decl.indexOf(':');
          if (i === -1) continue;
          const prop = decl.slice(0, i).trim().replace(/-([a-z])/g, (_, c) => c.toUpperCase());
          if (prop) n.style[prop] = decl.slice(i + 1).trim();
        }
      } else if (clave.startsWith('data-')) {
        // SCRUM-1825 · `dataset` lee de `_attrs`: aquí sólo se refresca el espejo de la inspección.
        reflejarDataset();
      }
    },
    // 🔴 SCRUM-1158 · `hidden` ES el atributo, en los DOS sentidos, como en el navegador. Antes no
    // existía: `el.hidden = true` dejaba un campo suelto que `serializar` no emite, y un `<span
    // hidden>` del marcado daba `.hidden === undefined`. Medido sobre 73e41ab0 con
    // `docs/master/evidencias/scrum1158/censo-hidden-desacorde.mjs`: 23 elementos que el producto
    // oculta salían VISIBLES en la página que miden los guards de navegador (17 interactivos dentro).
    // Y la dirección peor —nace `hidden` en el marcado, el producto lo enseña con `.hidden = false`
    // y el banco lo seguía ocultando— es la que da VERDES: el guard no ve lo que el usuario sí.
    get hidden() { return Object.prototype.hasOwnProperty.call(n._attrs, 'hidden'); },
    set hidden(v) { if (v) n._attrs.hidden = ''; else delete n._attrs.hidden; },
    getAttribute: (k) => (Object.prototype.hasOwnProperty.call(n._attrs, String(k)) ? n._attrs[String(k)] : null),
    hasAttribute: (k) => Object.prototype.hasOwnProperty.call(n._attrs, String(k)),
    // 🔴 SCRUM-1821 · quitar un `data-*` lo quita TAMBIÉN de `dataset`, como en el navegador. Antes
    // sólo salía de `_attrs`, y el selector `[data-x]` lee `dataset`: el nodo seguía casando con
    // `[data-x]` después de que la vista se lo quitara (hallazgo de S4, 24-nov-2026).
    // SCRUM-1825 · desde que `dataset` es una vista de `_attrs`, borrarlo de `_attrs` YA lo quita de
    // `dataset`; aquí sólo se refresca el espejo de la inspección.
    removeAttribute(k) {
      const clave = String(k); delete n._attrs[clave];
      if (clave.startsWith('data-')) reflejarDataset();
    },
    querySelector: (s) => buscar(n, s, reg, true)[0] || null,
    querySelectorAll: (s) => buscar(n, s, reg, false),
    /** Como el del navegador: se mira a SÍ MISMO y luego sube. */
    closest(s) {
      let p = n;
      while (p) { if (casa(p, s) === true) return p; p = p._padre; }
      return null;
    },
    /**
     * 🔴 SCRUM-792 · `classList` DE VERDAD. Era `{ add(){}, remove(){}, toggle(){}, contains: () => false }`:
     * cuatro no-ops y un `contains` que MENTÍA SIEMPRE que no.
     *
     * Lo que costaba, medido: `customersView` marca la barra de selección con
     * `classList.toggle('barra-seleccion--vacia', …)`, y el banco se tragaba la llamada sin
     * cambiar `className`. El marcado serializado salía SIN la clase, así que el guard de
     * navegador medía una barra que en el producto está oculta y aquí salía visible — y el fallo
     * se leía como un defecto del CSS que no existía.
     *
     * Es el mismo hueco que `prepend` (SCRUM-460), `parentNode` (SCRUM-609),
     * `insertAdjacentHTML` (SCRUM-698) e `insertAdjacentElement` (SCRUM-760): una pieza entera
     * fuera del alcance del banco por una API que el banco no tenía, no por nada del producto.
     * Se corrige AQUÍ y no se rodea desde el test.
     *
     * ⚠️ Y el `contains: () => false` era peor que un no-op: un test que preguntara «¿tiene la
     * clase?» recibía un NO firme sobre un nodo que sí la tenía. Ahora se apoya en `className`,
     * que es de donde el resto del banco lee las clases (`clasesDeLasHojas`, los tests que
     * filtran por clase), así que no hay dos verdades.
     */
    classList: {
      add(...cs) { const s = new Set(String(n.className || '').split(/\s+/).filter(Boolean)); for (const c of cs) if (c) s.add(String(c)); n.className = [...s].join(' '); },
      remove(...cs) { const s = new Set(String(n.className || '').split(/\s+/).filter(Boolean)); for (const c of cs) s.delete(String(c)); n.className = [...s].join(' '); },
      contains(c) { return String(n.className || '').split(/\s+/).filter(Boolean).includes(String(c)); },
      toggle(c, forzar) {
        // El estándar: con el segundo argumento manda ÉL; sin él, alterna. Si aquí se ignorara,
        // `toggle(x, false)` AÑADIRÍA la clase — el contrario exacto de lo que pide el llamador.
        const tiene = n.classList.contains(c);
        const poner = forzar === undefined ? !tiene : !!forzar;
        if (poner) n.classList.add(c); else n.classList.remove(c);
        return poner;
      },
    },
    getBoundingClientRect: () => ({ width: 0, height: 0, top: 0, left: 0 }),
    // 🔴 SCRUM-897 · LO QUE SE QUITA SALE DEL DOCUMENTO, como en `removeChild` (SCRUM-444): pierde
    // su padre y los id de todo su subárbol dejan de resolverse. Lo usan `innerHTML` y, desde
    // SCRUM-901, `textContent`, que vaciaba la lista pero dejaba los id vivos y el padre puesto.
    _soltarHijos() {
      for (const h of n.hijos) {
        if (!h) continue;
        h._padre = null;
        for (const d of todos(h)) if (d._id && reg.porId.get(d._id) === d) reg.porId.delete(d._id);
      }
      n.hijos = [];
    },
    set textContent(v) { n._texto = String(v); n._soltarHijos(); },
    get textContent() { return n._texto; },
    set innerHTML(v) {
      n._html = String(v);
      // 🔴 SCRUM-897 · ASIGNAR `innerHTML` REEMPLAZA. Antes se vaciaba SOLO con `''`; con marcado,
      // lo nuevo se APILABA sobre lo de antes. Medido sobre 018d1807 con dos sondas: la vista de
      // presupuestos daba 261 nodos en el banco y 227 elementos en Edge (+10 #text del banco), y
      // los 24 que sobraban eran pintadas viejas de `.quote-totals` y `.quote-total-kpi`.
      n._soltarHijos();
      if (v === '') return;
      // Lo que hace el navegador: el marcado se vuelve árbol. Sin esto, toda vista que pinte con
      // `innerHTML` y luego busque por id daría un rojo falso.
      //
      // SCRUM-285: se representan TODAS las etiquetas con atributos, no solo las que llevan `id`,
      // y se les copia `id`, `class`, `data-*` y su texto. Antes solo entraban las de `id`, así que
      // un bloque marcado con `data-…` —el estado vacío de Cobros— era invisible para el banco y su
      // test daba un rojo que era del banco.
      // SCRUM-451: se representan TAMBIÉN las etiquetas SIN atributos. Antes se saltaban, y con eso
      // un `card.innerHTML = '<div>…</div>'` seguido de `card.querySelector('div')` devolvía `null`
      // y la vista reventaba —`settingsView` lo hace— por un hueco del banco, no del producto.
      //
      // 🔴 SCRUM-901 · EL MARCADO ANIDA. Era plano «a propósito»: cada etiqueta, hija directa del
      // nodo. Medido sobre 8c354ff3, eso dejaba la Inicio a medio cargar: los esqueletos que el
      // marcado pone DENTRO de `#kpi-grid` eran hermanos suyos, y repintar `#kpi-grid` no los
      // quitaba (+16 frente a Edge). Y `.kpi-grid .kpi-card` no casaba nunca.
      // Lo que hace: pila de abiertos; `</x>` cierra hasta el `x` abierto más cercano (y se ignora
      // si no hay ninguno); los elementos VACÍOS y el `/>` (SVG) no abren; comentarios fuera; en
      // `script`, `style` y `textarea` lo de dentro es texto. Lo que NO hace, y se declara: cierres
      // implícitos (`<p>`, `<li>`, `<td>` sin cerrar) ni el `<tbody>` que el navegador inserta.
      // El texto de cada elemento sigue siendo el que va justo detrás de su apertura.
      const pila = [n];
      const marcado = String(v);
      const TOKEN = /<!--[\s\S]*?(?:-->|$)|<\/([a-zA-Z][\w-]*)[^>]*>|<([a-zA-Z][\w-]*)((?:"[^"]*"|'[^']*'|[^'">])*)>([^<]*)/g;
      for (let m = TOKEN.exec(marcado); m; m = TOKEN.exec(marcado)) {
        if (m[0].startsWith('<!--')) continue;
        if (m[1]) {
          const nombre = m[1].toUpperCase();
          for (let i = pila.length - 1; i > 0; i--) if (pila[i].tagName === nombre) { pila.length = i; break; }
          continue;
        }
        const etiqueta = m[2].toLowerCase();
        const autocerrado = /\/\s*$/.test(m[3] || '');
        const h = nodo(m[2], reg);
        // SCRUM-634 · SE COPIAN **TODOS** LOS ATRIBUTOS, no solo `id`, `class` y `data-*`.
        //
        // Antes solo entraban esos tres. Y como el matcher SÍ da por soportado un selector
        // como `[name="cost"]`, preguntarlo devolvía `null` EN SILENCIO: indistinguible de
        // «ese nodo no existe». Son 36 consultas del dashboard las que caían justo ahí.
        //
        // Se copian vía `setAttribute` —no como campos sueltos— porque el matcher resuelve
        // por `getAttribute`, y ese método ya refleja `id`, `class` y `data-*` a sus campos.
        for (const a of String(m[3] || '').matchAll(ATRIBUTO)) {
          h.setAttribute(a[1], a[2] !== undefined ? a[2] : (a[3] !== undefined ? a[3] : ''));
        }
        // 🔴 SCRUM-901 · UN CAMPO RECIÉN PARSEADO PARTE DE SU ATRIBUTO. `REFLEJADOS` deja fuera
        // `value` y `checked` porque DESPUÉS de escribir la propiedad ya no sigue al atributo, y eso
        // es fiel. Pero al nacer del marcado el navegador sí los toma de él: un `<input value="X">`
        // tiene `.value === 'X'`. Aquí salía vacío, y el test de scrum889 tuvo que leer el
        // atributo porque `.value` decía que la línea repintada estaba en blanco.
        if (h.hasAttribute('value')) h.value = h.getAttribute('value');
        if (h.hasAttribute('checked')) h.checked = true;
        let texto = m[4] || '';
        const crudo = CRUDOS.has(etiqueta) && !autocerrado;
        if (crudo) {
          // Lo de dentro es texto hasta su cierre, aunque lleve `<`.
          const desde = m.index + m[0].length - texto.length;
          const cierre = marcado.toLowerCase().indexOf(`</${etiqueta}`, desde);
          const hasta = cierre === -1 ? marcado.length : cierre;
          texto = marcado.slice(desde, hasta);
          const fin = cierre === -1 ? -1 : marcado.indexOf('>', cierre);
          TOKEN.lastIndex = fin === -1 ? marcado.length : fin + 1;
        }
        // 🔴 SCRUM-1285 (pedido por el orquestador para S4) · UN `<textarea>` NACIDO DEL MARCADO TIENE
        // `.value`. En el navegador su valor por defecto es su contenido: entidades resueltas, SIN
        // recortar, y quitando solo el primer salto de línea tras la apertura. Aquí `.value` salía
        // vacío, y toda vista con un `<textarea>` se medía como si la persona no hubiera escrito nada,
        // sin un solo rojo. Una entidad que el banco no sabe resolver NO se deja pasar como texto:
        // revienta, que un valor falso es peor que un fallo.
        if (etiqueta === 'textarea' && !autocerrado) h.value = contenidoDeTextarea(texto);
        texto = texto.trim();
        if (texto) h.textContent = texto;
        // SCRUM-609 · el hijo nacido del marcado SABE QUIÉN ES SU PADRE. No lo sabía: el parser
        // sólo lo metía en `hijos`, así que `h.parentNode` era null y cualquier vista que hiciera
        // `x.parentNode.insertBefore(...)` —DOM de manual— reventaba al montarse.
        const padre = pila[pila.length - 1];
        h._padre = padre;
        padre.hijos.push(h);
        if (!crudo && !autocerrado && !VACIOS.has(etiqueta)) pila.push(h);
      }
    },
    get innerHTML() { return n._html; },
  };
  // 🔴 SCRUM-1825 · `dataset` sobre `_attrs` (ver `datasetDe`). Propio y enumerable como antes —que
  // los mensajes de `assert` lo sigan enseñando—, pero de sólo lectura, como en el navegador:
  // `el.dataset = {…}` lanza `TypeError` en vez de dejar un objeto suelto que ya no es el atributo.
  const { ds, reflejar: reflejarDataset } = datasetDe(n);
  Object.defineProperty(n, 'dataset', { value: ds, writable: false, enumerable: true, configurable: false });
  // 🔴 SCRUM-1221 · UN FALLO DEL TEST TIENE QUE VERSE COMO FALLO, no como «la máquina no da».
  // `assert` construye su mensaje inspeccionando el valor con `getters: true` y `depth: 1000`. Los
  // accesores de este nodo (`parentNode`, `children`, `innerHTML`…) devuelven objetos NUEVOS en cada
  // lectura, que la detección de ciclos no reconoce, y el árbol crece sin fin: medido sobre la lista
  // de clientes (93 nodos), 273 k caracteres a profundidad 4, 9,7 M a 8, y a 1000
  // `RangeError: Array buffer allocation failed` a los ~94 s. Un `assert.equal(nodo, null)` rojo
  // salía como un OOM, y un OOM se archivaba como «cosa de la máquina».
  // En el navegador esos accesores viven en el prototipo, no son propios ni enumerables; `_padre`
  // tampoco es del nodo en ningún DOM. Se ocultan a la inspección (sin cambiar lo que devuelven).
  for (const [k, d] of Object.entries(Object.getOwnPropertyDescriptors(n))) {
    if (d.get || d.set || k === '_padre') Object.defineProperty(n, k, { ...d, enumerable: false });
  }
  return n;
}

export function todos(n, out = []) { out.push(n); for (const h of n.hijos) todos(h, out); return out; }

/**
 * SCRUM-2009 · la lista de Trabajos abre en «Por hacer» (D1-A, SCRUM-2006 c.23354): los terminados
 * y los cerrados ya no están en la primera pintura. Un test que mira la lista ENTERA pulsa «Todos»,
 * como haría el usuario, y lo hace por aquí para que nadie lo escriba a su manera.
 * Falla CIEGO si la pestaña no existe o nadie la escucha: sin eso, el test miraría «Por hacer»
 * creyendo que mira todo.
 */
export function verTodosLosTrabajos(contenedor) {
  const tab = todos(contenedor).find((n) => n.tagName === 'BUTTON' && n.dataset && n.dataset.tab === 'all');
  if (!tab) throw new Error('🔴 CIEGO: la lista de Trabajos no tiene la pestaña «Todos»');
  if (!(tab.click() >= 1)) throw new Error('🔴 CIEGO: la pestaña «Todos» no tiene quien la escuche');
}

/**
 * Los `<script src>` LOCALES de `dashboard/index.html`, EN SU ORDEN, relativos a
 * `public/dashboard` (`js/api.js`) — que es como este banco los abre.
 *
 * SCRUM-670 · YA NO TIENE REGEX PROPIA. La que había —`<script src="./X"></script>`— veía **0**
 * ante un `defer`, un atributo de más o la etiqueta partida en dos líneas, y en cambio SÍ contaba
 * un `<script>` COMENTADO, que el navegador no carga. Las dos cosas en silencio: la primera dejaba
 * una vista sin cargar y sin vigilar, la segunda hacía cargar un fichero que nadie pide.
 *
 * Devuelve `clasicos` a propósito: los `type="module"` NO comparten ámbito global, así que
 * ejecutarlos aquí en un solo contexto —que es lo que hace fiel a este banco para los clásicos—
 * mediría otra cosa. Hoy no hay ninguno, y `scrum670` cae el día que entre el primero.
 */
export function scriptsDelDashboard(raiz) {
  const html = fs.readFileSync(path.join(raiz, 'public/dashboard/index.html'), 'utf8');
  return scriptsDeLaPagina(html).clasicos.map(rutaDelDashboard);
}

// ═════════════════════════════════════════════════════════════════════════════════════════
// SCRUM-666 · EL CSS EXTERNO, que hasta hoy este banco NO MIRABA
//
// El hueco lo declaró SCRUM-660 al entregar: «el banco no aplica CSS externo; un `display:none`
// en `styles.css` no se detecta». No era el hueco de un campo: era el de TODOS los controles de
// visibilidad que se escriban de aquí en adelante, y producía **verdes falsos** — la clase cara.
//
// ── LO QUE SE MIDIÓ ANTES DE ESCRIBIR ESTO ───────────────────────────────────────────────
// El índice carga DOS hojas locales (`/tokens.css` y `./css/styles.css`) más una remota de
// Google Fonts, que no se lee ni se debe. De 625 reglas, **31 pueden ocultar** (24 `display:none`
// y 7 `opacity:0`; 7 de ellas dentro de `@keyframes`, o sea fotogramas que NO ocultan de verdad).
//
// 🔴 Y EL DATO QUE MANDA EN EL DISEÑO: de las 35 partes de selector que ocultan, el matcher de
// SCRUM-451 resuelve 22 (63 %) — pero las DOS que tocan el editor de líneas, que es justo lo que
// mide el control de SCRUM-660, usan `:not(:focus-within) >` y **no las resuelve ninguna**.
//
// O sea: un lector que aplicara sólo lo que sabe resolver diría «se ve» precisamente donde no
// sabe mirar. Por eso aquí manda la doctrina que este fichero lleva tres tickets desterrando
// (SCRUM-451, 444, 634): **lo que no se sabe resolver se ANOTA, no se contesta**.
// ═════════════════════════════════════════════════════════════════════════════════════════

/**
 * Las hojas de estilo LOCALES que declara el índice. Las remotas (fuentes) se ignoran.
 *
 * SCRUM-676 · la regex que vivía aquí exigía `rel="stylesheet"` ANTES de `href` y sólo con
 * comillas dobles. Medido: no veía la hoja remota del índice —que lleva `href` primero— ni
 * habría visto ninguna con comillas simples, y contaba las COMENTADAS. Ahora deriva del
 * extractor único, que es el que sabe todo eso. Sobre el índice real devuelve lo mismo que
 * antes: eso es el control negativo del cambio, no la prueba de que la regex vieja valiera.
 */
export function hojasDelDashboard(raiz) {
  const html = fs.readFileSync(path.join(raiz, 'public/dashboard/index.html'), 'utf8');
  return hojasDeLaPagina(html).locales
    .map((h) => (h.startsWith('/') ? path.join(raiz, 'public', h.slice(1)) : path.join(raiz, 'public/dashboard', h.replace(/^\.\//, ''))));
}

/** Las cinco formas de ocultar que pedía el encargo. `@keyframes` NO cuenta: son fotogramas. */
function formasDeOcultar(cuerpo) {
  const c = cuerpo.replace(/\s+/g, ' ').toLowerCase();
  const f = [];
  if (/(^|[;{\s])display\s*:\s*none/.test(c)) f.push('display:none');
  if (/visibility\s*:\s*hidden/.test(c)) f.push('visibility:hidden');
  if (/(^|[;\s])opacity\s*:\s*0(\s|;|$)/.test(c)) f.push('opacity:0');
  if (/(^|[;\s])(width|height)\s*:\s*0(px|%|em|rem)?\s*(;|$)/.test(c)) f.push('tamaño cero');
  if (/(^|[;\s])(left|top)\s*:\s*-\s*\d{3,}/.test(c) || /clip\s*:\s*rect\(\s*0/.test(c)) f.push('fuera de pantalla');
  return f;
}

/**
 * Las reglas que pueden OCULTAR algo, sacadas de las hojas del índice.
 *
 * 🔴 SUELO: si no encuentra NINGUNA regla, LANZA. Cero reglas y «no supe abrir el fichero» son
 * el mismo número con significados opuestos, y este banco existe justamente para no confundirlos.
 */
export function reglasQueOcultan(raiz, hojas = null) {
  const ficheros = hojas || hojasDelDashboard(raiz);
  if (!ficheros.length) throw new Error('[banco] el índice no declara ninguna hoja de estilo local');
  const out = [];
  let leidas = 0;
  for (const f of ficheros) {
    const css = fs.readFileSync(f, 'utf8'); // si no existe, LANZA: es el suelo, no un cero mudo
    leidas++;
    const t = css.replace(/\/\*[\s\S]*?\*\//g, '');
    const pila = [];
    let buf = ''; let i = 0;
    while (i < t.length) {
      const ch = t[i];
      if (ch === '{') {
        const sel = buf.trim(); buf = '';
        if (sel.startsWith('@')) { pila.push(sel.split(/\s+/)[0]); } else {
          const cierra = t.indexOf('}', i);
          if (cierra === -1) break;
          const dentroDe = pila[pila.length - 1] || null;
          const formas = formasDeOcultar(t.slice(i + 1, cierra));
          // Los fotogramas de una animación no ocultan: describen un instante.
          if (formas.length && dentroDe !== '@keyframes') {
            out.push({ hoja: path.basename(f), selector: sel, formas, dentroDe });
          }
          i = cierra;
        }
      } else if (ch === '}') { pila.pop(); buf = ''; } else { buf += ch; }
      i++;
    }
  }
  if (!out.length) {
    throw new Error(`[banco] SUELO: leí ${leidas} hoja(s) y NO encontré ni una regla que oculte. `
      + 'Eso no es «no hay»: es «no supe mirar», y devolverlo como cero sería un verde falso.');
  }
  return out;
}

/**
 * ¿Lo esconde el CSS externo? Tres respuestas, y la tercera es la que hace que esto sirva:
 *
 *   · `{ oculto: true,  … }` — una regla que el matcher SABE resolver casa con el nodo o un padre
 *   · `{ oculto: false, … }` — ninguna casa, y ninguna quedó sin resolver: se ve
 *   · `{ oculto: null,  ciego: [...] }` — hay reglas que MENCIONAN una clase del nodo y cuyo
 *     selector el matcher NO sabe resolver. **No se contesta «se ve»**: se declara ciego.
 *
 * Esa tercera es la doctrina de SCRUM-451 aplicada aquí: devolver «visible» ante lo que no se
 * sabe mirar es el `null` mudo que este fichero lleva tres tickets desterrando.
 */
export function ocultoPorCss(n, reglas) {
  const cadena = [];
  for (let x = n; x; x = x._padre) cadena.push(x);
  const clasesDelNodo = new Set();
  for (const x of cadena) {
    for (const c of String(x.className || '').split(/\s+/).filter(Boolean)) clasesDelNodo.add(c);
    if (x.id) clasesDelNodo.add(x.id);
  }

  const ciego = [];
  for (const r of reglas) {
    // Una regla sin ninguna forma de ocultación no esconde nada, por mucho que su selector case.
    // `reglasQueOcultan` no las produce, pero esto se puede llamar con una lista a mano — y lo
    // cazó el CONTROL NEGATIVO de SCRUM-666, no una revisión: marcaba una regla de color.
    if (!r.formas || !r.formas.length) continue;
    for (const parte of r.selector.split(',').map((s) => s.trim()).filter(Boolean)) {
      let casaAlguno = null;
      for (const x of cadena) {
        const v = casa(x, parte); // el matcher de SCRUM-451: true | false | null (no soportado)
        if (v === null) { casaAlguno = null; break; }
        if (v === true) { casaAlguno = true; break; }
        casaAlguno = false;
      }
      if (casaAlguno === true) {
        return { oculto: true, porQue: `${r.hoja}: ${parte} { ${r.formas.join('; ')} }`, ciego: [] };
      }
      if (casaAlguno === null) {
        // No se sabe resolver. Sólo se declara ciego si la regla MENCIONA algo que el nodo tiene:
        // apuntar todas las que no se saben resolver haría el aviso inútil por ruidoso.
        const menciona = (parte.match(/[#.][\w-]+/g) || []).some((t) => clasesDelNodo.has(t.slice(1)));
        if (menciona) ciego.push(`${r.hoja}: ${parte} { ${r.formas.join('; ')} }`);
      }
    }
  }
  if (ciego.length) return { oculto: null, porQue: null, ciego };
  return { oculto: false, porQue: null, ciego: [] };
}

// ═════════════════════════════════════════════════════════════════════════════════════════
// SCRUM-666b · «¿LA ESCONDE UNA REGLA?» NO ES «¿TIENE ALGUNA REGLA?»
//
// SCRUM-666 (PR #916) le dio a este banco las hojas de estilo, y con eso `ocultoPorCss` sabe
// contestar si una regla ESCONDE un nodo. Pero eso deja fuera el caso peor, que es el que llegó
// a producción: una vista pintada con clases que **no existen en ninguna hoja**.
//
//     ocultoPorCss(<div class="clase-que-nadie-ha-escrito-jamas">) → { oculto: false }
//
// `false` se lee como «se ve». Y una clase sin ni una regla no se ve: se pinta DESNUDA. El banco
// no distinguía «tiene estilo y no lo esconde» de «no tiene estilo ninguno», que son la respuesta
// buena y la peor noticia posible dando el mismo verde.
//
// ── LO MEDIDO EL 4-sep-2026, ANTES DE ESCRIBIR ESTO ──────────────────────────────────────
// Las dos hojas locales definen **377 clases**. Contra ellas, las 27 vistas del panel escriben
// **22 clases que no tienen ni una regla**, repartidas en 9 ficheros. Una sola está al 100 %:
//
//     parteDetailView.js → 4 clases, 4 sin regla. La pantalla entera sin una línea de CSS.
//
// 🔴 Y EL DATO QUE DECIDE EL DISEÑO: de esas 22, el barrido por PINTADO sólo ve 2. Las otras 20
// —las 4 del parte incluidas— viven en ramas que el banco no llega a ejecutar: vistas que no
// montan, o que se van por su rama de error. Medir «lo que se pintó» habría dejado fuera
// justamente el caso que motivó el ticket, así que el barrido que manda es el ESTÁTICO.
// ═════════════════════════════════════════════════════════════════════════════════════════

/**
 * Toda clase que aparezca en un SELECTOR de las hojas locales del índice — `@media` incluido.
 *
 * 🔴 EL `@media` NO ES UN DETALLE, es la diferencia entre medir y mentir. La primera versión de
 * esto sólo miraba profundidad 0 y declaraba huérfanas `col-hide-mobile`, `table--cards-mobile` y
 * `quote-line__qty`, que están las tres definidas **dentro de una media query**. Un instrumento
 * que no entra en `@media` no encuentra menos: encuentra las de otro sitio.
 *
 * 🔴 Y EL CUERPO DE LA REGLA NO DEFINE NADA: `content: ".foo"` no crea la clase `foo`. Por eso se
 * salta hasta el `}` en cuanto se abre un bloque de declaraciones, en vez de barrer el fichero
 * entero con un regex.
 *
 * ⚠️ Los comentarios se quitan ANTES, y eso cazó un caso real: `styles.css:1276` explica en un
 * comentario una regla `.quote-lines-table` que ya **no existe**. Contarla habría dado por
 * estilada una clase que se pinta desnuda — la autorreferencia de siempre, aquí al revés.
 *
 * SUELO: si salen menos de 100 clases, LANZA. Cero clases y «no supe leer la hoja» son el mismo
 * número con significados opuestos, y este fichero existe para no confundirlos.
 */
export function clasesDeLasHojas(raiz, hojas = null) {
  const ficheros = hojas || hojasDelDashboard(raiz);
  if (!ficheros.length) throw new Error('[banco] el índice no declara ninguna hoja de estilo local');
  const out = new Set();
  for (const f of ficheros) {
    const t = fs.readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    let buf = ''; let i = 0;
    while (i < t.length) {
      const ch = t[i];
      if (ch === '{') {
        const sel = buf.trim(); buf = '';
        if (sel.startsWith('@')) {
          // `@media`, `@supports` y `@layer` contienen MÁS selectores: se entra. `@keyframes` y
          // `@font-face` sólo llevan declaraciones, así que se saltan enteros.
          if (/^@(keyframes|font-face|page|property|counter-style)/i.test(sel)) {
            let prof = 1; let j = i + 1;
            while (j < t.length && prof > 0) { if (t[j] === '{') prof++; else if (t[j] === '}') prof--; j++; }
            i = j - 1;
          }
        } else {
          for (const m of sel.matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)) out.add(m[1]);
          const cierra = t.indexOf('}', i);
          i = cierra === -1 ? t.length : cierra;
        }
      } else if (ch === '}') { buf = ''; } else { buf += ch; }
      i++;
    }
  }
  if (out.size < 100) {
    throw new Error(`[banco] SUELO: leí ${ficheros.length} hoja(s) y sólo saqué ${out.size} clase(s). `
      + 'Eso no es «hay pocas»: es «no supe leer los selectores», y devolverlo sería un verde falso.');
  }
  return out;
}

/**
 * Las clases que un fuente de vista ESCRIBE en un `class="…"`, y cuántos atributos no supo leer.
 *
 * 🔴 SE DEVUELVE `ilegibles` A PROPÓSITO, y es la mitad del valor: un extractor que se comiera la
 * mitad de los atributos en silencio informaría «ninguna clase huérfana» por no haber mirado. El
 * consumidor exige que la cobertura sea alta ANTES de creerse el cero (SCRUM-559, el umbral con
 * holgura que sólo detectaba la ceguera total).
 *
 * ⚠️ Los comentarios se quitan con `soloCodigo` (SCRUM-693), no a mano: documentar una clase
 * retirada citándola no puede contar como pintarla. Es el trinquete de SCRUM-694.
 *
 * Los trozos interpolados (`${…}`) se descartan: no son un nombre de clase, son una decisión en
 * tiempo de ejecución. Lo que rodea a la interpolación sí se lee.
 */
export function clasesEscritas(fuente, nombre = 'x.js') {
  const src = soloCodigo(fuente, nombre);
  const clases = new Set();
  let atributos = 0; let ilegibles = 0;
  for (const m of src.matchAll(/\bclass\s*=\s*(["'`])/g)) {
    atributos++;
    const comilla = m[1];
    const desde = m.index + m[0].length;
    // Hasta la comilla de cierre, saltándose lo interpolado — que puede llevar comillas dentro.
    let i = desde; let valor = ''; let ok = false;
    while (i < src.length) {
      if (src[i] === comilla) { ok = true; break; }
      if (src[i] === '$' && src[i + 1] === '{') {
        let prof = 1; i += 2;
        while (i < src.length && prof > 0) { if (src[i] === '{') prof++; else if (src[i] === '}') prof--; i++; }
        // 🔴 UN NUL, NO UN ESPACIO — y la diferencia la cazó la medición, no una revisión.
        // Con espacio, `class="status-pill status-pill-${v}"` producía el token
        // `status-pill-`, que no es ninguna clase: es la MITAD de un nombre. Salía en el
        // censo como huérfana y habría mandado a alguien a escribir una regla inventada.
        // El NUL no separa: CONTAMINA el token que toca, y el filtro de abajo lo tira por
        // no casar con el patrón. Lo que va suelto entre espacios (`class="a ${x} b"`) se
        // sigue leyendo entero, que es lo que hay que conservar.
        valor += '\u0000';
        continue;
      }
      valor += src[i]; i++;
    }
    if (!ok) { ilegibles++; continue; }
    for (const c of valor.split(/\s+/)) if (/^-?[_a-zA-Z][\w-]*$/.test(c)) clases.add(c);
  }
  return { clases, atributos, ilegibles };
}

/**
 * SCRUM-559 · CUÁNTOS SCRIPTS DECLARA EL INDEX DEL DASHBOARD. Recuento EXACTO, no un mínimo.
 *
 * 🔴 POR QUÉ EXACTO Y NO `>= N`. Dos guards vigilan esta población —el de colisiones de
 * declaraciones y el de carga de vistas (SCRUM-417)— y los dos usaban un umbral con holgura:
 * `>= 25` sobre 60 (35 de holgura) y `>= 40` sobre 60 (20). Medido en SCRUM-559:
 *
 *   · poner `defer` en las 60 (60 → 0)  → los dos suelos disparan: se declaran ciegos. Bien.
 *   · poner `defer` en UNA  (60 → 59)   → 🔴 16/16 EN VERDE, y ese fichero deja de estar
 *     vigilado POR LOS DOS sin que ninguno diga una palabra.
 *
 * Un umbral con holgura sólo detecta la ceguera TOTAL; la pérdida PARCIAL le pasa por debajo y
 * el guard informa cero en verde, que es peor que un rojo: parece una respuesta.
 *
 * ⚠️ Y EL NÚMERO VIVE AQUÍ, en un solo sitio, a propósito: si cada guard fijara el suyo, el día
 * que el index crezca uno se actualizaría y el otro no, y volveríamos a tener una población
 * vigilada a medias — que es justo el defecto que esto cierra.
 *
 * SI ESTE NÚMERO TIENE QUE CAMBIAR, es porque alguien añadió o quitó un `<script>`: se actualiza
 * AQUÍ, en el mismo commit que lo añade. Que sea una decisión explícita es el objetivo, no un
 * efecto colateral.
 */
// ⚠️ Aquí vivía el historial de las SEIS colisiones de este contador, entrada por entrada.
// Se retira con el contador: **ya no puede volver a pasar**, porque lo que se declara es la
// LISTA y dos ramas que añaden scripts distintos no pueden escribir lo mismo (SCRUM-662).
/**
 * LOS SCRIPTS DEL DASHBOARD — UNA LISTA, NO UNA CUENTA (SCRUM-662).
 *
 * ⚠️ Aquí hubo un número, y ese número colisionó SEIS veces. La séptima fue la que lo mató, y
 * merece quedar en una línea: **los dos lados escribieron `= 69` por scripts DISTINTOS** —una
 * rama sumaba `quoteApartados.js` y main sumaba `tiposDeIva.js`—. Lo único que hizo visible el
 * choque fue que el comentario de al lado llevaba meses engordando y también chocó; sin esa
 * casualidad, git habría fundido «= 69» sin marcadores y main se habría quedado declarando un
 * script menos de los que carga. Un comentario haciendo de mecanismo por accidente.
 *
 * 🔴 UNA CUENTA NO DISTINGUE «TU SCRIPT» DE «MI SCRIPT»; UNA LISTA SÍ. Dos ramas que añaden
 * cosas distintas producen listas distintas: o git las funde y quedan las dos —correcto—, o
 * chocan donde se ve. Nunca «coinciden» por accidente, que era el fallo.
 *
 * ── QUÉ PROTEGE, Y PARA QUIÉN ────────────────────────────────────────────────────────────
 * Sus dos consumidores no querían un número: querían no estar CIEGOS. `dashboard-colisión`
 * comprueba que lee el índice entero antes de decir «cero colisiones», y el banco de SCRUM-417
 * que carga todas las vistas antes de decir «ninguna falla». SCRUM-559 ya midió el fallo real:
 * quitar UNA etiqueta dejaba a los dos en verde con ese fichero fuera de vigilancia. La lista
 * responde eso mejor que la cuenta, porque además **dice cuál**.
 *
 * ── POR QUÉ LA LISTA Y NO LA SECUENCIA ───────────────────────────────────────────────────
 * Se compara como CONJUNTO —ordenada alfabéticamente, no por orden de carga— a conciencia:
 *
 *   · Lo que rompe el producto no es «el orden» en abstracto: son DEPENDENCIAS concretas, y
 *     esas van declaradas abajo con su motivo y se comprueban por separado.
 *   · Exigir las 69 posiciones convertiría cualquier inserción en un conflicto de diseño y
 *     prometería un orden que nadie mantiene: `public/sw.js` lleva su lista en OTRA secuencia
 *     desde antes de este ticket, y SCRUM-274 pasa porque compara con `new Set`.
 *
 * Alfabética y no en orden de carga también por esto: dos inserciones en sitios distintos del
 * alfabeto se funden solas y correctamente, en vez de chocar por vecindad.
 */
export const SCRIPTS_DEL_DASHBOARD = Object.freeze([
  'aiQuoteAssistant.js',
  'albaranActionsRegistry.js',
  // SCRUM-831 · el siguiente paso de un albarán, sacado de `jobDetailView.js` para que la LISTA
  // pudiera nombrarlo: es el movimiento de SCRUM-366 por tercera vez. Sus relaciones de orden se
  // declaran abajo — si cargara después de sus consumidores, la pantalla revienta al abrirse.
  'albaranAccion.js',
  // SCRUM-606 (ALB-01): el buscador de presupuesto de «Nuevo albarán». Va ANTES de
  // `albaranesView.js`, que es quien lo abre, y después de `modalHeader.js` y `atajoNuevo.js`,
  // de los que lee la cabecera del modal y el rótulo. Ambas relaciones se DECLARAN abajo.
  'albaranDesdePresupuestoModal.js',
  'albaranDetailView.js',
  'albaranesView.js',
  'almacenLocal.js',
  'api.js',
  'app.js',
  // SCRUM-918 · la decisión de arrancar sin red. Va ANTES de `app.js`, que la usa al arrancar.
  'arranqueSinCobertura.js',
  // SCRUM-885 · la regla del aviso «el documento del cobro no ha salido», compartida por el
  // detalle de la factura y el del trabajo. La llaman al confirmar y al pintar, no al cargarse.
  'avisoDocumentoSinEnviar.js',
  // SCRUM-1941 · el modal de «Eliminar seleccionados» (Clientes) y de «Deshacer esta importación».
  // Va ANTES de `customersView.js`, que lee sus textos al pintar la barra de selección.
  'borradoEnBloque.js',
  'borradorRetenciones.js', // SCRUM-1721 · la tarjeta del borrador 111/115 de Informes
  // SCRUM-713 · la regla con la que el presupuesto filtra sus clientes al teclear, y los tres
  // textos que enseña al hacerlo. Va ANTES de `quotesView.js`, que la llama al MONTAR el selector
  // —no sólo al buscar—, así que cargarla después dejaría la pantalla sin selector de cliente.
  'buscadorDeClientes.js',
  'cobrosView.js',
  'clienteContado.js', // SCRUM-1769c: encontrar al cliente en «Trabajo nuevo»
  'clienteVolverALlamar.js', // SCRUM-1056 (CRM-15)
  'colaDeFirmas.js',
  'contacto.js',
  // SCRUM-600 (DOC-10) · la única composición del cuerpo de `POST /admin/invoices`. Va ANTES de
  // `quotesView.js` y de `nuevaFacturaModal.js`: son las dos pantallas que la llaman.
  'cuerpoDelDocumentoSuelto.js',
  'customerDetailView.js',
  'customersView.js',
  // SCRUM-587 (CONT-14) · el descuento pactado con el cliente, PROPUESTO. Va DESPUÉS de
  // `quoteDescuentos.js`, del que lee la aritmética y sin el cual se niega a funcionar, y ANTES
  // de `quotesView.js`, que le pide la propuesta al elegir cliente.
  'descuentoPorDefecto.js',
  'estadoFirma.js',
  // SCRUM-595 (DOC-05) · el bloque de etiquetas de la ficha, COMPARTIDO por las dos fichas de
  // documento. Va DESPUÉS de `filtroClientes.js`, de donde saca las decisiones y los textos, y
  // ANTES de `quotesDetailView.js` e `invoiceDetailView.js`, que lo montan.
  'etiquetasDelDocumento.js',
  'expensesView.js',
  'exportView.js',
  'facturaPreEmision.js',
  'filtroClientes.js',
  // SCRUM-586 (CONT-13) · las formas de pago pactadas con el cliente, PROPUESTAS. Va ANTES de
  // `quotesView.js`, que le pide la propuesta al elegir cliente. A diferencia de su hermana del
  // 587, NO cuelga de `quoteDescuentos.js` —aquí no hay aritmética que leer—, así que declara UNA
  // sola relación de orden y no dos.
  'formaDePagoPorDefecto.js',
  // SCRUM-2025 · qué casillas de forma de pago salen, según `viasDeCobro`. Pura; la usa el editor.
  'formasDePagoDisponibles.js',
  // SCRUM-1898b · los gastos del trabajo: alta corta del operario, lista de la ficha y panel del
  // editor. Sus dos consumidores se declaran en DEPENDENCIAS_DE_CARGA.
  'gastosDelTrabajo.js',
  'gastosEnElEditor.js',
  'globalSearch.js',
  'homeView.js',
  'importadorVistaPrevia.js', // SCRUM-1905b · la vista previa editable del importador de clientes
  'importadorCatalogo.js', // SCRUM-2050 · el importador de productos y proveedores
  // SCRUM-845 · qué se puede hacer con una FACTURA, sacado de dentro de `renderInvoiceDetailView`
  // para que la LISTA pudiera preguntarlo. Es el movimiento de SCRUM-366 por CUARTA vez, y el
  // primero que encontró un instrumento —`censo:decisiones-encerradas`— en vez de una persona.
  // Sus relaciones de orden se declaran abajo.
  'invoiceAccion.js',
  'invoiceActionsRegistry.js',
  'invoiceDetailView.js',
  'invoicesView.js',
  'jobActionsRegistry.js',
  'jobCobroHuecos.js',
  'jobDetailView.js',
  'jobDocsReparto.js',
  // SCRUM-2046 · las frases del historial del trabajo. Su consumidor se declara en DEPENDENCIAS_DE_CARGA.
  'jobHistorial.js',
  'jobNextAction.js',
  // SCRUM-823 · agendar un Trabajo, sacado de `jobsView.js` para que el DETALLE pueda nombrarlo:
  // es el movimiento de SCRUM-366 en espejo. Sus DOS relaciones de orden se declaran abajo, y no
  // es una formalidad — si se cargara después de sus consumidores, la pantalla revienta al abrirse.
  'jobAgendar.js',
  // SCRUM-651 (2-sep-2026): entra `jobNuevoModal.js`, el modal para abrir un Trabajo SIN
  // presupuesto —una averia, el caso mas frecuente del primer cliente real—. Va ANTES de
  // `jobsView.js`, que lo consume, y despues de `modalHeader.js`, del que usa `cabeceraModal`.
  //
  // 🔴 ESTA RAMA TRAIA UN NUMERO (`= 67`) Y NO SE HA CONSERVADO NADA DE EL. El conflicto se
  // resolvio quedandose con el mecanismo de main: SCRUM-662 mato el contador y puso esta lista,
  // porque una cuenta no distingue «tu script» de «mi script» y colisiono siete veces. Traer de
  // vuelta el numero —o su historial, que main retira a proposito— habria deshecho ese ticket.
  //
  // La entrada se DERIVO del `index.html` ya mezclado, no se heredo de ningun lado: son 71
  // `<script src=`, la lista de main tenia 70, y la diferencia era exactamente este fichero.
  'jobNuevoModal.js',
  'jobRailBlocks.js',
  'jobAsignados.js',
  // SCRUM-917g (F) · «El trabajo» plegable: las cinco líneas del detalle (tipo, nombre, quién,
  // notas, gastos) y lo que dice cada una cerrada. Va ANTES de `jobDetailView.js`, que la monta;
  // el orden se declara abajo. Entrada DERIVADA del `index.html` ya fusionado con main, no sumada.
  'jobTrabajoPlegable.js',
  // SCRUM-597 (DOC-07, 7-sep-2026): entran DOS. `economiaVisible.js` responde quién ve coste
  // y margen (P-DOC-3) y va ANTES de `productsView.js`, `quotesView.js` e
  // `invoiceDetailView.js`, que lo consultan. `documentoAsignados.js` es el selector de
  // quién lleva el documento y va ANTES de los dos detalles que lo montan.
  'documentoAsignados.js',
  // SCRUM-1927 · el ✦ de procedencia de la IA, UN componente. Va ANTES de su consumidor (abajo).
  'distintivoIA.js',
  'economiaVisible.js',
  'facturasRecibidasView.js', // SCRUM-1040 (CON-04)
  'jobsCierreTrabajo.js',
  'jobsView.js',
  'libroRegistroView.js',
  'filtroDesplegable.js', // SCRUM-2198
  'traerInstalaciones.js', // SCRUM-2198q
  'revisionDeFuera.js', // SCRUM-2198ao
  'cuotasPorFacturar.js', // SCRUM-2198ar
  'listaPorBloques.js', // SCRUM-2198au
  'traerLista.js', // SCRUM-2198ax
  'mantenimientosView.js', // SCRUM-2198
  'margenCatalogo.js',
  'modalHeader.js',
  'ventanaYAtras.js', // SCRUM-1762bm: «Atrás» cierra la ventana abierta
  'vueltaAlSitio.js', // SCRUM-1762bx: «Atrás» te deja donde estabas
  'confirmarEnvio.js', // SCRUM-1907b (S2): la confirmación de envío; ANTES de las vistas que la llaman
  'nifEspanol.js',
  // SCRUM-867: aquí estaba `nuevaFacturaModal.js`. Se retiró del índice y del SHELL con su
  // fichero: el panel ya no lo carga, así que el banco tampoco puede esperarlo.
  'onboardingView.js',
  'paidViaEtiquetas.js',
  'parteDetailView.js',
  // SCRUM-1938 · fotos del parte y pestaña «Fotos» del trabajo. Sin relación de orden que declarar: sus
  // consumidores (`parteDetailView.js`, `jobDetailView.js`) la buscan en `window` al PINTAR, no al cargar.
  'parteFotos.js',
  'parteLista.js', // SCRUM-2198
  'parteOficinaView.js',
  'parteTecnicos.js', // SCRUM-2146
  'parteVisita.js',
  'pasarTrabajo.js', // SCRUM-2008
  'patronDetalleAcciones.js',
  'plansView.js',
  'plantillaConOpciones.js', // SCRUM-1545d · guardar y usar una plantilla con 3 opciones
  'prefijosPais.js',
  'presupuestoDelTrabajo.js', // SCRUM-1980 · «¿Qué entra en el presupuesto?»: elegir partes y gastos del trabajo
  'productsView.js',
  'providersView.js',
  'puertaSerie.js',
  'quoteActionsRegistry.js',
  'quoteApartados.js',
  // SCRUM-594 (DOC-04) · la aritmética de los descuentos del presupuesto. Va ANTES de
  // `quotesView.js`, que la consume en `recalcTotals` y al componer el payload.
  'quoteDescuentos.js',
  'quoteCaducidad.js', // SCRUM-633
  'quoteDireccionObra.js', // SCRUM-602 (DOC-12)
  'sitiosGuardados.js', // SCRUM-1144 · va ANTES de `quotesView.js`, que la consume
  'quoteRevisiones.js',
  'quoteAtajosVencimiento.js',
  'quoteMargen.js',
  'quoteRequestsView.js',
  'quoteSuplido.js',
  'quotesDetailView.js',
  // SCRUM-599 · el registro del atajo «N». Va ANTES que las vistas: ellas se registran en él.
  'atajoNuevo.js',
  'quotesListView.js',
  'quotesTabs.js',
  'quotesView.js',
  'registroServiceWorker.js', // SCRUM-1637f: el registro del service worker, que iba en línea en el índice
  'rotulosDelDocumento.js',
  'reportsView.js',
  'resistenciaAlmacen.js',
  'selectorMetodoCobro.js',
  'semaforoFiscal.js',
  'settingsSubmenus.js',
  'settingsView.js',
  'signaturePad.js',
  'switchFormaJuridica.js',
  'switchTipoArticulo.js',
  'teamView.js',
  'templatesView.js',
  'terminadoSinCobrar.js',
  'textoDelDocumento.js',
  'tipoDestinatarioPendiente.js',
  'tiposDeIva.js',
  'tutorial.js',
  'voiceInput.js',
]);
/**
 * LAS DEPENDENCIAS DE CARGA — la mitad que la cuenta NUNCA vigiló.
 *
 * Los scripts clásicos comparten ámbito y se ejecutan en el orden del índice: si el consumidor
 * carga antes que la pieza que consume, la pantalla revienta al abrirse. Un recuento correcto
 * no dice nada de esto — si un merge reordena sin añadir ni quitar, la cuenta sigue cuadrando y
 * el producto carga mal.
 */
export const DEPENDENCIAS_DE_CARGA = Object.freeze([
  { antes: 'filtroClientes.js', despues: 'customersView.js', motivo: 'SCRUM-581: pestañas y orden de la lista' },
  // SCRUM-595 (DOC-05) · las etiquetas del documento reutilizan la pieza de CONT-07 en CUATRO
  // sitios más. Las vistas leen `window.filtroClientes` SIN fallback, a propósito: degradar en
  // silencio escondería una pantalla rota en vez de enseñarla. Lo que sostiene esa decisión es
  // este orden, así que se declara — que es lo que impide que un merge lo reordene y nadie note
  // nada hasta que un profesional abra la lista de facturas.
  { antes: 'filtroClientes.js', despues: 'etiquetasDelDocumento.js', motivo: 'SCRUM-595: de ahí saca las decisiones y los textos' },
  { antes: 'filtroClientes.js', despues: 'quotesListView.js', motivo: 'SCRUM-595: el filtro por etiqueta del presupuesto' },
  { antes: 'filtroClientes.js', despues: 'invoicesView.js', motivo: 'SCRUM-595: el filtro por etiqueta de la factura' },
  { antes: 'etiquetasDelDocumento.js', despues: 'quotesDetailView.js', motivo: 'SCRUM-595: la ficha monta el bloque' },
  { antes: 'etiquetasDelDocumento.js', despues: 'invoiceDetailView.js', motivo: 'SCRUM-595: la ficha monta el bloque' },
  { antes: 'margenCatalogo.js', despues: 'productsView.js', motivo: 'SCRUM-609: la aritmética del margen' },
  // SCRUM-597 (DOC-07): si `economiaVisible.js` se cargara DESPUÉS, `window.veoEconomia` no
  // existiría al montar la pantalla y los campos de coste y margen se pintarían a un técnico —
  // que es exactamente lo que el ticket cierra. Se declaran los TRES consumidores.
  { antes: 'economiaVisible.js', despues: 'productsView.js', motivo: 'SCRUM-597: quién ve coste y margen en la ficha del catálogo' },
  { antes: 'economiaVisible.js', despues: 'quotesView.js', motivo: 'SCRUM-597: si la columna «Coste» de la línea se pinta o no' },
  { antes: 'documentoAsignados.js', despues: 'quotesDetailView.js', motivo: 'SCRUM-597: el selector de quién lleva el documento' },
  { antes: 'documentoAsignados.js', despues: 'invoiceDetailView.js', motivo: 'SCRUM-597: el mismo selector en la factura' },
  { antes: 'margenCatalogo.js', despues: 'reportsView.js', motivo: 'SCRUM-764: el criterio de margen negativo' },
  { antes: 'borradorRetenciones.js', despues: 'reportsView.js', motivo: 'SCRUM-1721: Informes monta la tarjeta del borrador 111/115' },
  // SCRUM-1898b · la ficha lee `TEXTOS_GASTOS_DEL_TRABAJO` y `pintarFilasDeGastos` al pintar, y el
  // editor el panel de gastos. Hoy los leen al RENDERIZAR, no al cargar; se declara igual para que
  // un merge que los reordene no convierta ese «hoy» en una pantalla rota mañana.
  { antes: 'gastosDelTrabajo.js', despues: 'jobDetailView.js', motivo: 'SCRUM-1898b: «+ Gasto» y la lista de gastos de la ficha' },
  { antes: 'jobHistorial.js', despues: 'jobDetailView.js', motivo: 'SCRUM-2046: las frases de la pestaña «Historial» de la ficha' },
  { antes: 'pasarTrabajo.js', despues: 'jobsView.js', motivo: 'SCRUM-2008: «Pasar a otro técnico» en el «⋯» de la lista' },
  { antes: 'pasarTrabajo.js', despues: 'jobDetailView.js', motivo: 'SCRUM-2008: «Pasar a otro técnico» bajo los asignados de la ficha' },
  { antes: 'distintivoIA.js', despues: 'importadorVistaPrevia.js', motivo: 'SCRUM-1927: el ✦ de las sugerencias de la vista previa' },
  { antes: 'importadorVistaPrevia.js', despues: 'importadorCatalogo.js', motivo: 'SCRUM-2050: lo común (recuento, motivos, letras de columna) sale de `abrirImportadorVistaPrevia.comun`' },
  { antes: 'filtroDesplegable.js', despues: 'mantenimientosView.js', motivo: 'SCRUM-2198: los campos de filtro de la lista' },
  { antes: 'importadorCatalogo.js', despues: 'traerInstalaciones.js', motivo: 'SCRUM-2198q: los motivos y los errores ya firmados salen de `abrirImportadorCatalogo.textos`' },
  { antes: 'revisionDeFuera.js', despues: 'mantenimientosView.js', motivo: 'SCRUM-2198ao: «Ya está hecha» y «Revisiones hechas»' },
  { antes: 'cuotasPorFacturar.js', despues: 'mantenimientosView.js', motivo: 'SCRUM-2198ar: los nombres de los estados del filtro, y la pestaña «Cuotas»' },
  { antes: 'listaPorBloques.js', despues: 'mantenimientosView.js', motivo: 'SCRUM-2198au: los bloques y los puntos del editor de listas' },
  { antes: 'traerLista.js', despues: 'mantenimientosView.js', motivo: 'SCRUM-2198ax: traer la lista de revisión de la empresa' },
  { antes: 'traerInstalaciones.js', despues: 'mantenimientosView.js', motivo: 'SCRUM-2198q: «Traer de un Excel» se abre desde «Mantenimientos»' },
  { antes: 'gastosEnElEditor.js', despues: 'quotesView.js', motivo: 'SCRUM-1898b (c): el panel «+ Gastos de este trabajo» del editor' },
  // SCRUM-1980 · la ficha ofrece «Presupuesto del trabajo» solo si la pantalla está cargada (lo mira al
  // PINTAR, no al cargar); se declara igual, como los gastos de arriba.
  { antes: 'presupuestoDelTrabajo.js', despues: 'jobDetailView.js', motivo: 'SCRUM-1980: el botón «Presupuesto del trabajo» del «⋯» de la ficha' },
  { antes: 'switchTipoArticulo.js', despues: 'productsView.js', motivo: 'SCRUM-609: el switch Producto|Servicio' },
  { antes: 'quoteApartados.js', despues: 'quotesDetailView.js', motivo: 'SCRUM-655: apartados, numeración y descripción' },
  { antes: 'signaturePad.js', despues: 'parteDetailView.js', motivo: 'SCRUM-652: el parte abre el pad de firma' },
  // SCRUM-823 · las DOS pantallas ejecutan «Agendar» desde aquí. `jobsView` además le pide
  // `jobsModal`, que se mudó con él, así que sin este orden la lista no monta.
  // SCRUM-831 · las TRES superficies que preguntan cuál es el siguiente paso de un albarán. Y
  // `albaranAccion` lee el registro y el resolutor del patrón, así que va detrás de los dos.
  { antes: 'albaranActionsRegistry.js', despues: 'albaranAccion.js', motivo: 'SCRUM-831: la tabla de acciones que lee' },
  { antes: 'patronDetalleAcciones.js', despues: 'albaranAccion.js', motivo: 'SCRUM-831: `destinoEfectivo`, el resolutor' },
  { antes: 'albaranAccion.js', despues: 'albaranesView.js', motivo: 'SCRUM-831: la primaria de cada fila' },
  { antes: 'albaranAccion.js', despues: 'jobDetailView.js', motivo: 'SCRUM-831: las filas de documento del Trabajo' },
  // SCRUM-845 · `invoiceAccion` lee el registro de factura y el resolutor del patrón, igual que su
  // hermano del albarán, así que va detrás de los dos.
  //
  // ⚠️ Y NO se declara `invoiceAccion.js` → `invoicesView.js`, que sería lo simétrico: en el índice
  // la LISTA carga ANTES, y es correcto. La llama al PINTAR la tabla, no al cargarse, y para
  // entonces el documento está entero. Declarar aquí un orden que el índice no cumple pondría rojo
  // un guard por una dependencia que no existe — y el arreglo cómodo sería mover el `<script>`,
  // tocando el orden de una pantalla que hoy funciona.
  { antes: 'invoiceActionsRegistry.js', despues: 'invoiceAccion.js', motivo: 'SCRUM-845: la tabla de acciones que lee' },
  { antes: 'patronDetalleAcciones.js', despues: 'invoiceAccion.js', motivo: 'SCRUM-845: `destinoEfectivo`, el resolutor' },
  { antes: 'invoiceAccion.js', despues: 'invoiceDetailView.js', motivo: 'SCRUM-845: el estado y el destino de cada acción' },
  { antes: 'jobAgendar.js', despues: 'jobsView.js', motivo: 'SCRUM-823: agendar y el modal de la casa' },
  { antes: 'jobAgendar.js', despues: 'jobDetailView.js', motivo: 'SCRUM-823: el CTA «Agendar» del héroe' },
  // SCRUM-917g · la vista arma «El trabajo» con `construirBloqueElTrabajo` y sus líneas al MONTAR el
  // detalle: cargada después, `window.construirLineaPlegable` no existe y la ficha no se pinta.
  { antes: 'jobTrabajoPlegable.js', despues: 'jobDetailView.js', motivo: 'SCRUM-917g: la tarjeta «El trabajo» y sus cinco líneas' },
  { antes: 'clienteContado.js', despues: 'jobNuevoModal.js', motivo: 'SCRUM-1769c: el buscador de cliente de «Trabajo nuevo»' },
  { antes: 'colaDeFirmas.js', despues: 'parteDetailView.js', motivo: 'SCRUM-652: firma con la cola que ya existe' },
  // SCRUM-593 (DOC-03): la pieza se carga antes que sus DOS consumidores. `jobDetailView.js`
  // YA la consume (el campo de cabecera del albaran); `quotesView.js` la consumira cuando salga
  // SCRUM-598 de ese fichero, y la dependencia se declara igualmente: si un merge la reordenara
  // antes de que exista el consumidor, el rojo aparecería en la pantalla del profesional.
  { antes: 'textoDelDocumento.js', despues: 'jobDetailView.js', motivo: 'SCRUM-593: el campo de cabecera del albaran' },
  { antes: 'textoDelDocumento.js', despues: 'quotesView.js', motivo: 'SCRUM-593: los dos textos libres (consumidor tras SCRUM-598)' },
  // SCRUM-587 (CONT-14): las DOS direcciones se declaran, porque la pieza está en medio. Si un
  // merge la colocara antes que `quoteDescuentos.js`, se quedaría sin la aritmética que lee —y
  // ella LANZA en vez de improvisar una segunda, así que el rojo saldría en la pantalla.
  { antes: 'quoteDescuentos.js', despues: 'descuentoPorDefecto.js', motivo: 'SCRUM-587: lee `dtoDeLinea` y no reimplementa la aritmética' },
  { antes: 'descuentoPorDefecto.js', despues: 'quotesView.js', motivo: 'SCRUM-587: el editor le pide la propuesta al elegir cliente' },
  // SCRUM-586 (CONT-13): UNA sola dirección, y la ausencia de la segunda es la diferencia con la
  // línea de arriba. La pieza no lee aritmética de nadie, así que no tiene un «antes» del que
  // colgar; lo que sí rompería el producto es cargarla DESPUÉS del editor, porque entonces
  // `window.formaDePagoPorDefecto` no existe cuando el editor se monta y la tira no aparecería
  // JAMÁS — en silencio y con la tanda verde, que es el modo en que este defecto se esconde.
  { antes: 'formaDePagoPorDefecto.js', despues: 'quotesView.js', motivo: 'SCRUM-586: el editor le pide la propuesta al elegir cliente' },
  // SCRUM-2025 · misma forma que la de arriba: cargada después, el editor no la encontraría y
  // dejaría salir la Tarjeta sin Connect, en silencio.
  { antes: 'formasDePagoDisponibles.js', despues: 'quotesView.js', motivo: 'SCRUM-2025: el editor decide con ella qué casillas de pago salen' },
  // SCRUM-713 · y ésta NO es del mismo tipo que la de arriba: el editor la llama al MONTAR, dentro
  // de `pintarOpcionesDeCliente`, no al elegir cliente. Cargarla después no dejaría el selector sin
  // buscador — lo dejaría SIN CLIENTES, porque el montaje reventaría antes de pintarlos.
  { antes: 'buscadorDeClientes.js', despues: 'quotesView.js', motivo: 'SCRUM-713: el editor filtra y rotula el selector de cliente con ella' },
  // SCRUM-606 (ALB-01) · las TRES del buscador de presupuesto. La del rótulo no es cosmética:
  // el modal titula con `atajoNuevo.textoDe('albaranes')`, así que si se cargara antes se
  // quedaría sin título y el marcador de microcopy sin firmar no se vería en pantalla.
  { antes: 'modalHeader.js', despues: 'albaranDesdePresupuestoModal.js', motivo: 'SCRUM-606: la cabecera del modal sale de `cabeceraModal`' },
  { antes: 'atajoNuevo.js', despues: 'albaranDesdePresupuestoModal.js', motivo: 'SCRUM-606: el título del modal ES el rótulo del botón, leído de su fuente única' },
  { antes: 'albaranDesdePresupuestoModal.js', despues: 'albaranesView.js', motivo: 'SCRUM-606: el botón «Nuevo albarán» de la lista abre este modal' },
  // SCRUM-1144 · las DOS pantallas montan el control al pintarse, no al pulsar: cargada después,
  // `window.sitiosGuardados` no existiría y el editor y la ficha del Trabajo reventarían al abrir.
  { antes: 'sitiosGuardados.js', despues: 'quotesView.js', motivo: 'SCRUM-1144: «Elegir un sitio guardado» bajo la dirección de la obra' },
  { antes: 'sitiosGuardados.js', despues: 'jobDetailView.js', motivo: 'SCRUM-1144: el mismo control bajo la dirección de la obra del Trabajo' },
]);

/** Nombre a secas, venga con prefijo `js/` o sin él, y sea cadena u objeto `{fichero}`. */
export function nombreDeScript(x) {
  const s = typeof x === 'string' ? x : (x && x.fichero) || '';
  return String(s).replace(/^js[/]/, '');
}

/**
 * Contrasta lo LEÍDO del índice contra la lista declarada. Devuelve qué sobra y qué falta —
 * nombrado, que es lo que una cuenta no podía dar.
 */
export function contrastarScripts(leidos) {
  const vistos = (Array.isArray(leidos) ? leidos : []).map(nombreDeScript).filter(Boolean);
  const declarados = new Set(SCRIPTS_DEL_DASHBOARD);
  const set = new Set(vistos);
  return {
    vistos,
    sobran: [...set].filter((n) => !declarados.has(n)).sort(),
    faltan: SCRIPTS_DEL_DASHBOARD.filter((n) => !set.has(n)),
  };
}
/**
 * Monta el dashboard como lo monta el navegador y devuelve el contexto vivo.
 *
 * @param opciones.datos  qué devuelve `apiRequest` (por defecto `{}`)
 * @param opciones.rol    `window.appUserRole` (varias vistas se bifurcan por él)
 */
/**
 * SCRUM-474 fase 2 · LOS CUBOS DEL FILTRO DE COBROS, por donde llegan de verdad.
 *
 * En el producto los recibe `app.js` en el ARRANQUE (`/admin/me`) y los deja en
 * `window.appCobrosCubos`, así que el banco los pone en el contexto igual. Servirlos con la
 * respuesta de `/admin/cobros` mediría una pantalla que ningún navegador pinta.
 *
 * Salen de `cubosDeMetodo` **importada de `dist`** —la misma función que sirve la ruta—, no de una
 * lista escrita aquí: un banco con su propia lista es un verde que no significa nada.
 */
let _cubosDelArranque = null;
function cubosDelArranque() {
  if (!_cubosDelArranque) {
    const m = require('../dist/modules/billing/domain/metodoDeCobro.js');
    _cubosDelArranque = m.cubosDeMetodo(m.ROTULO_SIN_METODO);
  }
  return _cubosDelArranque;
}

/**
 * 🔴 SCRUM-1278 · LO QUE LAS VISTAS SE TRAGAN EN UN `catch`, APUNTADO.
 *
 * `loadExpenses` envuelve la carga en un `try` y, si algo lanza, pinta «No se han podido cargar los
 * gastos» SIN `console.error`. Al banco le faltaba `new Option` y la vista acababa ahí: `pintarVista`
 * devolvía `error: null`, la consola vacía y un contenedor con el cartel de error, y cualquier test o
 * censo contaba controles DE UN CARTEL DE FALLO sin sospechar nada (S2, 29-sep-2026).
 *
 * Arreglar `Option` cura Gastos hoy; mañana faltará otra cosa. Lo estructural es que el banco VEA lo
 * que se traga una vista: al cargar cada script, cada `catch (x) {` y cada `.catch((x) => {` /
 * `.catch(function (x) {` recibe al principio de su bloque una llamada a `__bancoAtrapado(x, i)`.
 *
 * Por qué es inocuo: es una sentencia de expresión que no lanza (se protege dentro) y no devuelve
 * nada que se use; va en la MISMA línea, así que las trazas siguen apuntando a su sitio; y no lleva
 * comillas, así que si el patrón casara dentro de una cadena o un comentario no rompe su sintaxis.
 * Lo que NO ve: `catch {` sin variable y `.catch(fn)` con una función ya definida. Se dice aquí.
 */
export function instrumentarCatch(fuente, rel, sitios) {
  const inicios = [0];
  for (let i = 0; i < fuente.length; i++) if (fuente[i] === '\n') inicios.push(i + 1);
  const linea = (pos) => { let lo = 0, hi = inicios.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (inicios[m] <= pos) lo = m; else hi = m - 1; } return lo + 1; };
  const patron = /(\bcatch\s*\(\s*([A-Za-z_$][\w$]*)\s*\)\s*\{)|(\.catch\(\s*(?:function\s*)?\(?\s*([A-Za-z_$][\w$]*)\s*\)?\s*(?:=>)?\s*\{)/g;
  return fuente.replace(patron, (todo, _a, varA, _b, varB, pos) => {
    const i = sitios.length;
    sitios.push(`${rel}:${linea(pos)}`);
    return `${todo} __bancoAtrapado(${varA || varB}, ${i});`;
  });
}

/**
 * S2 · SCRUM-1907b · «CON LA CONFIRMACIÓN DE ENVÍO ACEPTADA».
 *
 * Desde 1907b ningún botón de envío al cliente hace el POST al pulsarlo: abre la confirmación con el
 * destinatario (`confirmarEnvio.js`) y espera a «Enviar». Los tests que miden lo que pasa DESPUÉS del
 * envío (el aviso, el reintento, el `sent:false`…) no miden la confirmación: la dan por aceptada.
 *
 * No se sustituye la pieza por un `async () => true`: se envuelve la REAL. Se deja que pinte su caja, se
 * lee su frase (la devuelve el registro) y se pulsa su «Enviar». Si la pieza no pinta —fail-closed, sin
 * destinatario que enseñar—, aquí no hay nada que pulsar y el envío NO sale, igual que en el navegador.
 * La confirmación en sí la mide `tests/scrum1907b-confirmaciones-de-envio.test.mjs`.
 */
export function aceptarConfirmacionesDeEnvio(ctx) {
  const real = ctx.confirmarEnvio;
  if (typeof real !== 'function') throw new Error('🔴 CIEGO: el banco no cargó `confirmarEnvio.js`');
  const frases = [];
  ctx.confirmarEnvio = (datos) => {
    const promesa = real(datos);
    const donde = datos && (datos.donde || datos.junto);
    const caja = donde && donde.nextSibling;
    if (caja && caja.getAttribute && caja.getAttribute('data-confirmar-envio') !== null) {
      const n = todos(caja);
      const frase = n.find((x) => x.getAttribute && x.getAttribute('data-confirmar-envio-frase') !== null);
      frases.push(frase ? String(frase.textContent) : '');
      const enviar = n.find((x) => x.getAttribute && x.getAttribute('data-confirmar-envio-enviar') !== null);
      if (enviar) enviar.click();
    }
    return promesa;
  };
  return frases;
}

/** Los nombres de error que dicen «el PROGRAMA falló» (hueco del banco o defecto), no «la red falló». */
export const ERRORES_DE_PROGRAMA = Object.freeze(['TypeError', 'ReferenceError', 'SyntaxError', 'RangeError']);

export function cargarDashboard(raiz, opciones = {}) {
  // `selectoresNoSoportados`: SCRUM-451 · lo que el mini-DOM NO sabe resolver. Un banco que no sabe
  // algo se declara ciego; devolver `null` y callarse es lo que dejó dos vistas sin medir.
  const reg = { porId: new Map(), errores: [], idsNoResueltos: [], selectoresNoSoportados: [], atrapados: [], sitiosDeCatch: [] };
  const mk = (t) => nodo(t, reg);

  const doc = {
    createElement: mk, createElementNS: mk,
    createDocumentFragment: () => mk('fragment'),
    createTextNode: (t) => { const n = mk('#text'); n.textContent = t; return n; },
    getElementById(id) {
      const n = reg.porId.get(id) || null;
      if (!n) reg.idsNoResueltos.push(id);
      return n;
    },
    // El `document` busca en TODO el árbol: su `body` es la raíz que ven las vistas.
    querySelector: (sel) => doc.body.querySelector(sel),
    querySelectorAll: (sel) => doc.body.querySelectorAll(sel),
    addEventListener() {}, removeEventListener() {},
    body: mk('body'), documentElement: mk('html'), head: mk('head'),
    readyState: 'complete', cookie: '',
  };

  const ctx = {
    document: doc,
    location: { href: 'https://yaqu.app/dashboard/', hash: '', pathname: '/dashboard/', search: '', origin: 'https://yaqu.app' },
    // SCRUM-362 (H7): si el test trae un ESCENARIO DE RED (`_banco-red.mjs`), manda el suyo — ahí
    // `onLine` puede mentir, que es medio escenario de «acepta y no entrega».
    navigator: opciones.red?.navigator
      ?? { userAgent: 'banco', language: 'es-ES', onLine: true, serviceWorker: { register: async () => ({}) } },
    localStorage: almacenDeTeclas(opciones.localStorage),
    sessionStorage: almacenDeTeclas(opciones.sessionStorage),
    // 🔴 EL FIXTURE VA EN `fetch`, NO EN `apiRequest` — corregido en SCRUM-432.
    //
    // SCRUM-417 dejó aquí un `apiRequest` de mentira y declaró como hueco que «el banco sirve `{}`
    // a apiRequest». El hueco era real y **la causa estaba mal escrita**: `api.js` define su propio
    // `apiRequest` de nivel superior, así que al cargarse **PISA** el del banco. Lo que las vistas
    // llamaban era el de verdad, contra un `fetch` que devolvía `{}` pasara lo que pasara.
    //
    // Servir los datos por `fetch` es lo que hace el banco fiel: se ejercita `apiRequest` ENTERO
    // —sus errores tipados, su `res.json()`, su trato del 204— en vez de saltárselo.
    //
    // `datos` puede ser un valor (igual para toda ruta) o una función `(ruta, opciones)`.
    //
    // SCRUM-474 fase 2 · `/admin/cobros` pasó de array a `{ cobros, cubos }`. El banco sirve la
    // MISMA forma que el servidor —y los cubos salen de la MISMA función, importada de `dist`, no
    // de una lista escrita aquí— para que un test que pase un array siga midiendo la pantalla real
    // y no una respuesta que ningún servidor devuelve.
    // 🔴 SCRUM-848 · LA RUTA SE LE PASA AL FIXTURE, igual que ya se hacía con `fetch` aquí debajo.
    //
    // No se hacía, y la consecuencia era invisible: un fixture por ruta —`(url) => …`, que es como
    // están escritos los de `censo-objetivo-tactil-panel` y `DATOS_795`— se llamaba SIN url, así
    // que caía siempre en su rama por defecto. Toda vista que pida por `apiRequest` —la ficha de
    // Trabajo, entre otras— quedaba fuera del alcance de su propia fixture y se montaba con `[]`.
    //
    // Así se medía la ficha de Trabajo con un Trabajo SIN `status`, que el producto no puede
    // producir (`Job.status` tiene `@default` en el esquema). Mientras la escalera caía al nivel 5
    // con cualquier estado no se notó; SCRUM-823 le puso puerta por estado y entonces la pantalla
    // medida dejó de tener acción de héroe. El guard lo cazó, y tenía razón.
    //
    // El segundo argumento va también: `apiRequest(ruta, opciones)` es su firma real, y un fixture
    // que quiera distinguir un POST de un GET necesita verlo.
    //
    // 🔴 SCRUM-848b · CORRECCIÓN MEDIDA, 15-sep-2026 — ESTA LÍNEA NO ERA LA CAUSA.
    // Lo de arriba describe un arreglo real pero INERTE para las vistas, y conviene saberlo antes
    // de volver a tocar aquí. Medido revirtiéndola y renderizando `renderCustomer360View` con un
    // fixture por ruta: MISMO html (3.062 bytes) y el fixture recibiendo su ruta igual. El motivo
    // está treinta líneas más arriba, escrito desde SCRUM-432: `api.js` declara su propio
    // `apiRequest` y al cargarse PISA éste, así que las vistas piden por `fetch` — y a `fetch` el
    // banco SIEMPRE le pasó la url. Los fixtures por ruta nunca estuvieron ciegos por aquí.
    // Lo que curó la ficha de Trabajo fue el OTRO cambio de SCRUM-848: darle `datos` a la
    // superficie `/__jobdetail`. La línea se queda —es correcta y es la firma buena—, pero si
    // algún día una vista se mide con datos que nadie eligió, el defecto NO estará aquí.
    // Lo fija `tests/scrum848b-el-fixture-llega-a-la-pantalla.test.mjs`.
    apiRequest: async (ruta, opts) => (typeof opciones.datos === 'function' ? opciones.datos(String(ruta), opts) : (opciones.datos ?? {})),
    // SCRUM-362 (H7): con escenario de red, el `fetch` es el suyo. Sin él, el de siempre —una red
    // que responde bien— para no cambiar lo que ya miden los demás tests.
    fetch: opciones.red?.fetch ?? (async (url, opts) => ({
      ok: true, status: 200,
      headers: { get: () => 'application/json' },
      json: async () => (typeof opciones.datos === 'function' ? opciones.datos(String(url), opts) : (opciones.datos ?? {})),
      blob: async () => ({}), text: async () => '',
    })),
    setTimeout, clearTimeout, setInterval, clearInterval, queueMicrotask,
    requestAnimationFrame: (f) => setTimeout(f, 0),
    Intl, Date, Array, Number, String, Boolean, Object, JSON, isNaN, parseInt, parseFloat,
    Math, Promise, Error, TypeError, RegExp, Map, Set, Symbol, encodeURIComponent, decodeURIComponent,
    // 🔴 SCRUM-1278 · `new Option(texto, valor)`. NO EXISTÍA, y `expensesView.js` (`opcionesDeTrabajo`)
    // lo usa para el filtro por trabajo: el `ReferenceError` caía DENTRO del `try` de `loadExpenses` y
    // la lista de Gastos salía con su cartel de error, «medida» y sin que nadie lo supiera (S2, 29-sep).
    Option: function Option(texto = '', valor, porDefecto = false, elegido = false) {
      const o = nodo('option', reg);
      o.textContent = String(texto);
      o.value = valor === undefined ? String(texto) : String(valor);
      o.selected = !!elegido;
      o.defaultSelected = !!porDefecto;
      return o;
    },
    // Lo que cae en un `catch` de las vistas mientras se montan (ver `instrumentarCatch`).
    __bancoAtrapado(e, i) {
      try {
        reg.atrapados.push({ sitio: reg.sitiosDeCatch[i] || '?', nombre: (e && e.name) || typeof e, mensaje: String((e && e.message) || e).slice(0, 200) });
      } catch { /* el banco no puede cambiar lo que hace la vista */ }
    },
    URL: globalThis.URL, URLSearchParams: globalThis.URLSearchParams,
    Blob: class {}, FormData: class {}, FileReader: class {}, AbortController,
    TextEncoder, TextDecoder, btoa: globalThis.btoa, atob: globalThis.atob,
    console: { log() {}, warn() {}, info() {}, debug() {}, error(...a) { reg.errores.push(a.map(String).join(' ')); } },
    alert() {}, confirm: () => true, prompt: () => null, open: () => ({ focus() {} }),
    // 🔴 SCRUM-660 · `window.addEventListener`. NO LO TENÍA, y por eso `renderQuotesView`
    // REVENTABA a media pintada — medido: con la vista de `origin/main`, sin ningún cambio de
    // producto, el banco daba `window.addEventListener is not a function`.
    //
    // La consecuencia era peor que un test menos: la pantalla de presupuestos se pintaba HASTA
    // ese punto y luego paraba, así que sus LÍNEAS nunca llegaban a existir en el banco. Todo lo
    // que viva en una línea —el selector de IVA de SCRUM-611, entre otras cosas— era
    // estructuralmente inalcanzable para cualquier control de pantalla, y eso es exactamente el
    // hueco que 611 declaró al entregar: «si alguien dejara el <select> sin insertar o tras un
    // display:none, todos seguirían verdes».
    //
    // Se GUARDAN los oyentes, como hacen los nodos, en vez de tragárselos: un banco que acepta
    // registros y luego no los puede disparar mide una pantalla que no existe.
    _oyentes: {},
    addEventListener(tipo, fn) { (ctx._oyentes[tipo] = ctx._oyentes[tipo] || []).push(fn); },
    removeEventListener(tipo, fn) {
      ctx._oyentes[tipo] = (ctx._oyentes[tipo] || []).filter((f) => f !== fn);
    },
    matchMedia: () => ({ matches: false, addEventListener() {}, addListener() {} }),
    appUserRole: opciones.rol ?? 'admin',
    // SCRUM-474 fase 2 · lo que `app.js` deja aquí al arrancar. Va SIEMPRE, también con escenario
    // de red caída: en el producto llega antes de que la vista pida nada, y esa es justamente la
    // propiedad que los suelos de SCRUM-448 miden — la barra de filtros existe aunque la red no.
    appCobrosCubos: opciones.cobrosCubos ?? cubosDelArranque(),
  };
  // 🔴 En el navegador `window` ES el objeto global. Sin esto, un `function f(){}` de nivel
  // superior no aparecería en `window` y el banco diría que la vista no publica su función.
  ctx.window = ctx; ctx.globalThis = ctx; ctx.self = ctx;
  vm.createContext(ctx);

  const scripts = scriptsDelDashboard(raiz);
  const fallos = [];
  for (const rel of scripts) {
    const f = path.join(raiz, 'public/dashboard', rel);
    if (!fs.existsSync(f)) { fallos.push({ fichero: rel, error: 'declarado en index.html y NO EXISTE en el árbol' }); continue; }
    try {
      vm.runInContext(instrumentarCatch(fs.readFileSync(f, 'utf8'), rel, reg.sitiosDeCatch), ctx, { filename: rel });
    } catch (e) {
      // El navegador descarta el fichero ENTERO ante un error de carga; se anota con su sitio.
      const linea = (e.stack || '').split('\n').find((l) => l.includes(rel)) || '';
      fallos.push({ fichero: rel, error: `${e.name}: ${e.message}`, sitio: linea.trim() });
    }
  }
  return { ctx, reg, scripts, fallos, mk };
}

/**
 * Pinta una vista y devuelve lo que salió. **No lanza**: devuelve el error, para que el test
 * pueda enseñar el mensaje en vez de morir con una traza sin contexto.
 */
/**
 * 🔴 SCRUM-698 · LA FORMA MÍNIMA PARA QUE UNA VISTA LLEGUE A MONTARSE.
 *
 * El `fetch` del banco devuelve `{}` cuando nadie le pasa `datos`, y `{}.filter` no existe: por
 * eso CINCO pantallas del panel no llegaban a montarse —`quoteRequests`, `team`, `templates`,
 * `plans` y `albaranDetail`— y ningún guard apoyado en el banco podía afirmar NADA sobre ellas.
 * Medido: no falla ninguna de las cinco por su código; fallan porque se les sirve `{}`.
 *
 * ⚠️ QUÉ ES Y QUÉ NO ES. Esto NO es el contrato del backend y no se puede usar para afirmar nada
 * sobre el CONTENIDO de una pantalla: es la forma mínima que hace falta para que la vista llegue
 * a pintarse, derivada de lo que cada una PIDE. Quien quiera medir contenido pasa sus propios
 * datos, como se ha hecho siempre — este fixture no le quita el sitio a nadie.
 *
 * Y por eso NO se pone como valor por defecto de `cargarDashboard`: cambiar lo que reciben las
 * vistas que hoy se montan movería mediciones ajenas sin que nadie lo pidiera. Se ofrece, no se
 * impone.
 */
export function datosDeMuestra(url) {
  const u = String(url || '');
  // Un objeto con `plans`: la vista hace `plans[0]` sin comprobarlo antes.
  if (/\/billing\/plans/.test(u)) return { plans: [], currentPlan: null, founding: null };
  // Un albarán con ESTADO CONOCIDO. El estado importa: `destinoEfectivo` devuelve `undefined`
  // para un estado que el registro no contempla, y la vista revienta al agrupar los botones.
  if (/\/albaranes\//.test(u)) return { id: 1, estado: 'borrador', lines: [], items: [] };
  // Las listas del panel esperan un array. Es lo que devuelven sus endpoints.
  return [];
}

// 🔴 SCRUM-795 · `argumentos`: LO QUE EL PRODUCTO YA LE PASA A LA VISTA, y el banco no.
//
// `app.js:314` monta la ficha 360 con DOS argumentos —`renderCustomer360View(contenedor, id)`—
// y aquí se llamaba siempre con uno. Consecuencia medida: la 360 montaba 2 nodos y el censo la
// dejaba fuera declarándose ciego («⚠️ sólo 2 nodos»). El suelo funcionaba; lo que faltaba era
// poder darle el id. Con un resto OPCIONAL, los 91 sitios que llaman sin argumentos —contados
// el 7-sep-2026 sobre 6fb51ab7 con `git grep -c 'pintarVista('`— se comportan EXACTAMENTE
// igual: ninguno pasa un tercer argumento, comprobado uno a uno. Quien necesite montar una
// vista con parámetro lo pide explícitamente. No hay tabla de argumentos escondida en el banco:
// el que sabe qué id hace falta es el que mide, no el banco.
export async function pintarVista(banco, nombreFn, ...argumentos) {
  const fn = banco.ctx[nombreFn];
  if (typeof fn !== 'function') {
    return { error: new Error(`la vista no publica \`${nombreFn}\` (es ${typeof fn})`), contenedor: null };
  }
  const contenedor = banco.mk('div');
  // 🔴 SCRUM-901 · LA VISTA SE MONTA DENTRO DEL DOCUMENTO. El contenedor quedaba suelto, así que
  // `document.querySelector` —que recorre `document.body`— no veía nada de la vista, aunque
  // `getElementById` sí (tira del registro). Medido sobre 8c354ff3: `renderSetupChecklist` no
  // encontraba `.kpi-grid` y la Inicio salía sin «Completa tu configuración», −51 frente a Edge.
  // Como el panel, que pinta cada vista en el MISMO hueco, la montada antes sale del documento,
  // con sus id.
  const cuerpo = banco.ctx.document.body;
  const anterior = banco.montada;
  if (anterior && anterior._padre === cuerpo) {
    cuerpo.removeChild(anterior);
    for (const d of todos(anterior)) if (d._id && banco.reg.porId.get(d._id) === d) banco.reg.porId.delete(d._id);
  }
  cuerpo.appendChild(contenedor);
  banco.montada = contenedor;
  const idsAntes = banco.reg.idsNoResueltos.length;
  const atrapadosAntes = banco.reg.atrapados.length;
  const consolaAntes = banco.reg.errores.length;

  // 🔴 SCRUM-698 · LOS RECHAZOS HUÉRFANOS SE RECOGEN, NO MATAN EL PROCESO.
  //
  // `reportsView` dispara su carga SIN esperarla (`load()`, `loadVat()`), así que su promesa no
  // pasa por aquí: cuando rechaza, no hay nadie que la maneje y el proceso ENTERO se cae. Y eso,
  // en una tanda, es el defecto de SCRUM-672 con otra cara: **el fichero muere y se lleva sus
  // tests con él**, sin un `fail` que diga quién fue. El total baja y el porcentaje de verdes
  // puede incluso mejorar.
  //
  // No se puede resolver envolviendo la vista —la promesa huérfana no vuelve por ningún sitio—,
  // así que se apartan los oyentes MIENTRAS dura el montaje y se devuelven en un `finally`.
  //
  // 🔴 ESTO NO ES TRAGARSE NADA: los rechazos SE DEVUELVEN en `rechazos`, con su vista delante,
  // para que un test pueda exigir que estén vacíos y NOMBRAR al culpable. Lo que se aparta es el
  // veredicto automático del runner, no la medición.
  const rechazos = [];
  const oyentes = process.listeners('unhandledRejection');
  process.removeAllListeners('unhandledRejection');
  const anota = (e) => rechazos.push(`${nombreFn}: ${String((e && e.message) || e).slice(0, 120)}`);
  process.on('unhandledRejection', anota);
  const devolverOyentes = () => {
    process.off('unhandledRejection', anota);
    for (const o of oyentes) process.on('unhandledRejection', o);
  };

  try {
    const r = fn(contenedor, ...argumentos);
    // 🔴 SCRUM-448 · SE ESPERA LA VISTA **O** UNOS TICKS, LO QUE PASE ANTES.
    //
    // El `await r` a secas colgaba el test PARA SIEMPRE en cuanto la vista era `async` y esperaba
    // una petición que no vuelve — que es justo el escenario «acepta y no entrega» de SCRUM-362, o
    // sea el que este banco existe para poder montar. El propio banco no podía usar su escenario.
    //
    // Con el tope, la vista queda **a medio pintar**, que es exactamente lo que hay que mirar: qué
    // enseña el producto MIENTRAS la respuesta no ha llegado. No es una tolerancia: es la única
    // forma de observar un estado que por definición no termina.
    const ticks = (async () => { for (let i = 0; i < 10; i++) await new Promise((res) => setImmediate(res)); })();
    if (r && typeof r.then === 'function') await Promise.race([r, ticks]);
    await ticks;
  } catch (e) {
    devolverOyentes();
    return { error: e, contenedor, rechazos };
  }
  devolverOyentes();
  // 🔴 SCRUM-1278 · lo que la vista se tragó MIENTRAS se montaba. Un error de PROGRAMA tragado quiere
  // decir que lo pintado es el camino de error, no la pantalla: la vista NO se ha medido. Se devuelve
  // aparte (`noMedida`) con su sitio, para que quien mide lo diga en vez de contar un cartel.
  const atrapados = banco.reg.atrapados.slice(atrapadosAntes);
  const deProgramaTragados = atrapados.filter((a) => ERRORES_DE_PROGRAMA.includes(a.nombre));
  return {
    error: null,
    contenedor,
    nodos: todos(contenedor).length,
    idsNoResueltos: banco.reg.idsNoResueltos.slice(idsAntes),
    atrapados,
    noMedida: deProgramaTragados.length
      ? `${nombreFn} acabó en su camino de error: ${deProgramaTragados.map((a) => `${a.nombre}: ${a.mensaje} (${a.sitio})`).join(' · ')}`
      : null,
    erroresDeEstaVista: banco.reg.errores.slice(consolaAntes),
    erroresDeConsola: banco.reg.errores.slice(),
    // Vacío casi siempre. Cuando no lo esté, dice QUÉ vista dejó la promesa suelta y con qué
    // error — que es justo lo que el proceso muriéndose no decía.
    rechazos,
  };
}

/**
 * Las DEPENDENCIAS declaradas que se estén incumpliendo, sobre el orden REAL del índice.
 *
 * Recibe los nombres EN ORDEN DE CARGA. Devuelve las parejas rotas, cada una con su motivo — que
 * es lo que hace accionable el fallo: «X va antes de Y» sin decir por qué se arregla moviendo el
 * que no era.
 */
export function dependenciasRotas(nombresEnOrden) {
  const orden = (Array.isArray(nombresEnOrden) ? nombresEnOrden : []).map(nombreDeScript);
  const rotas = [];
  for (const d of DEPENDENCIAS_DE_CARGA) {
    const a = orden.indexOf(d.antes);
    const b = orden.indexOf(d.despues);
    if (a === -1 || b === -1) { rotas.push({ ...d, falta: true }); continue; }
    if (a > b) rotas.push({ ...d, falta: false, posAntes: a, posDespues: b });
  }
  return rotas;
}
