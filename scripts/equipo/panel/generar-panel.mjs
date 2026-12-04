// scripts/equipo/panel/generar-panel.mjs — SCRUM-1870 · el panel de versiones, GENERADO y no a mano
//
//   node scripts/equipo/panel/generar-panel.mjs <panel.data.json> --salida <pagina.html> [--tokens <tokens.css>]
//
// Lee los datos (contrato: panel.schema.json, en este directorio) y escribe el HTML COMPLETO del panel.
// Lo que promete (pieza A3 con el equipo J, SCRUM-1835 c.22778): «panel generado, no a mano, con
// números CALCULADOS y "medido a las" por fila».
//
//   · Ningún número del panel viene de los datos. El % de cada versión es Dentro ÷ total de SU tabla;
//     cada KPI es una cuenta de filas; la hora de la cabecera es el intervalo de los «medidoA» de las
//     filas. No hay reloj: los mismos datos dan los mismos bytes.
//   · Si los datos traen una cifra escrita a mano (una clave «pct», un «33 %» en un texto) o una fila
//     sin «medidoA», el generador PARA, dice dónde, y NO escribe nada (salida 1).
//   · El panel es PÚBLICO. Un correo, un teléfono o un importe en cualquier texto PARA el generador.
//   · Los colores salen de public/tokens.css, que se lee al generar: si le falta --brand o --logo-cyan,
//     PARA (salida 2) en vez de pintar con un color que no es de la casa.
//
//   · SCRUM-1943 (modo «product owner»): arriba, un RESUMEN EJECUTIVO de cuatro cuentas de filas
//     (entró hoy · en el robot · en obra · espera decisión); debajo, una tarjeta por versión con la
//     barra partida por estado y las piezas agrupadas, lo vivo arriba y lo «dentro» plegado. «Entró
//     hoy» necesita «dentroEl» (opcional): sin él el panel dice que no lo sabe, nunca 0.
//
// Salidas: 0 escrito · 1 datos inválidos · 2 no pude leer (datos, tokens o argumentos).
// Lo atan tests/scrum1870-generador-panel.test.mjs, tests/scrum1943-panel-resumen.test.mjs y sus
// MUTACIONES_QUE_ME_TUMBAN.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.resolve(AQUI, '..', '..', '..');
export const TOKENS_POR_DEFECTO = path.join(RAIZ, 'public', 'tokens.css');

export const ESTADOS_VERSION = ['terminada', 'en-obra', 'arrancada', 'propuesta'];
export const ESTADOS_PIEZA = ['dentro', 'robot', 'obra', 'cola'];
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;
const TICKET = /^SCRUM-\d+[a-z]?$/;
const REF = /^(#\d+|c\.\d+)$/;
const REF_DE_EJEMPLO = /^(#0+|c\.0+)$/;
const ID_VERSION = /^\d+\.\d+$/;
// S0-S5 y J1-J6, más el orquestador de cada equipo: `orq` (S) y `orqJ` (J). Una pieza que hizo el
// orquestador lleva su sello; mapearla a un puesto falsearía el dato (orquestador, 26-nov).
const PUESTO = /^([SJ]\d|orq|orqJ)$/;
const equipoDelPuesto = (p) => (p === 'orq' ? 'S' : p === 'orqJ' ? 'J' : p[0]);

// Claves que, si aparecen, son una cifra escrita a mano: se nombran como tal, no como «clave desconocida».
const CLAVE_DE_CIFRA = /^(pct|porcentaje|progreso|percent|percentage|total|cifra|valor|n|numero|número|cuantas|cuántas|hechas|dentro)$/i;
// Un porcentaje dentro de un texto: «33 %», «33%», «33 por ciento».
const PORCENTAJE_EN_TEXTO = /\d\s*(%|por\s*ciento)/i;
// Lo que nunca puede salir en un panel público.
const PUBLICO = [
  { re: /[^\s@<>()]+@[^\s@<>()]+\.[a-z]{2,}/i, que: 'un correo' },
  { re: /(\d[\d.,]*\s*(€|eur\b|euros?\b))|(€\s*\d)/i, que: 'un importe' },
  { re: /(\+\d{2}[\s-]?\d[\d\s-]{7,})|\b[6-9]\d{2}[\s-]?\d{3}[\s-]?\d{3}\b/, que: 'un teléfono' },
];

const CLAVES = {
  raiz: ['ejemplo', 'versiones', 'kpis'],
  version: ['id', 'nombre', 'estado', 'ficha', 'objetivo', 'terminadaEl', 'piezas'],
  // «dentroEl» (SCRUM-1943): OPCIONAL y aditivo. Cuándo entró en main; sin él, «entró hoy» no se sabe.
  pieza: ['ticket', 'titulo', 'detalle', 'quien', 'estado', 'ref', 'medidoA', 'dentroEl'],
  quien: ['equipo', 'puesto'],
  kpi: ['etiqueta', 'version', 'cuenta'],
};
export const OBLIGATORIAS = {
  raiz: ['versiones', 'kpis'],
  version: ['id', 'nombre', 'estado', 'ficha', 'objetivo', 'piezas'],
  pieza: ['ticket', 'titulo', 'quien', 'estado', 'ref', 'medidoA'],
  quien: ['equipo', 'puesto'],
  kpi: ['etiqueta', 'version', 'cuenta'],
};

const esObjeto = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const esTexto = (v) => typeof v === 'string' && v.trim().length > 0;
const instante = (v) => typeof v === 'string' && ISO.test(v) && !Number.isNaN(Date.parse(v));
const refsDe = (ref) => (ref === null || ref === undefined ? [] : Array.isArray(ref) ? ref : [ref]);

function revisarClaves(obj, tipo, donde, errores) {
  for (const k of Object.keys(obj)) {
    if (CLAVES[tipo].includes(k)) continue;
    if (CLAVE_DE_CIFRA.test(k)) {
      errores.push(`${donde}: «${k}» es una cifra escrita a mano. El panel la CALCULA de las filas; quítala de los datos.`);
    } else {
      errores.push(`${donde}: clave «${k}» que no está en panel.schema.json.`);
    }
  }
  for (const k of OBLIGATORIAS[tipo]) {
    if (!(k in obj)) errores.push(`${donde}: falta «${k}» (obligatoria en panel.schema.json).`);
  }
}

// Todos los textos, con su ruta, para las dos reglas que valen en cualquier campo.
function* textos(v, ruta) {
  if (typeof v === 'string') yield [ruta, v];
  else if (Array.isArray(v)) for (let i = 0; i < v.length; i++) yield* textos(v[i], `${ruta}[${i}]`);
  else if (esObjeto(v)) for (const [k, x] of Object.entries(v)) yield* textos(x, ruta ? `${ruta}.${k}` : k);
}

/**
 * Devuelve la lista de errores de los datos; vacía = válidos. No lanza.
 */
export function validarPanel(datos) {
  const errores = [];
  if (!esObjeto(datos)) return ['los datos no son un objeto JSON.'];
  revisarClaves(datos, 'raiz', 'raíz', errores);
  const ejemplo = 'ejemplo' in datos;
  if (ejemplo && !esTexto(datos.ejemplo)) errores.push('raíz: «ejemplo», si está, es un texto que dice que los datos son inventados.');

  for (const [ruta, t] of textos(datos, '')) {
    if (PORCENTAJE_EN_TEXTO.test(t)) {
      errores.push(`${ruta}: porcentaje escrito a mano («${t}»). Los % los calcula el panel de las filas.`);
    }
    for (const p of PUBLICO) {
      if (p.re.test(t)) errores.push(`${ruta}: lleva ${p.que} y el panel es PÚBLICO («${t}»).`);
    }
  }

  const versiones = Array.isArray(datos.versiones) ? datos.versiones : [];
  if ('versiones' in datos && (!Array.isArray(datos.versiones) || datos.versiones.length === 0)) {
    errores.push('raíz: «versiones» es una lista con al menos una versión.');
  }
  const ids = new Set();
  versiones.forEach((v, i) => {
    const dv = `versiones[${i}]${esObjeto(v) && v.id ? ` (${v.id})` : ''}`;
    if (!esObjeto(v)) { errores.push(`${dv}: no es un objeto.`); return; }
    revisarClaves(v, 'version', dv, errores);
    if (!(typeof v.id === 'string' && ID_VERSION.test(v.id))) errores.push(`${dv}: «id» con forma 1.1.`);
    else if (ids.has(v.id)) errores.push(`${dv}: «id» repetido.`);
    else ids.add(v.id);
    if ('nombre' in v && !esTexto(v.nombre)) errores.push(`${dv}: «nombre» vacío.`);
    if ('objetivo' in v && !esTexto(v.objetivo)) errores.push(`${dv}: «objetivo» vacío.`);
    if ('estado' in v && !ESTADOS_VERSION.includes(v.estado)) errores.push(`${dv}: «estado» es uno de ${ESTADOS_VERSION.join(' · ')}.`);
    if ('ficha' in v && !(typeof v.ficha === 'string' && TICKET.test(v.ficha))) errores.push(`${dv}: «ficha» es un SCRUM-N.`);
    if (v.estado === 'terminada' && !instante(v.terminadaEl)) errores.push(`${dv}: terminada sin «terminadaEl» (ISO con zona).`);
    if (v.estado !== 'terminada' && 'terminadaEl' in v) errores.push(`${dv}: «terminadaEl» sólo en una versión terminada.`);
    if ('piezas' in v && !Array.isArray(v.piezas)) { errores.push(`${dv}: «piezas» es una lista.`); return; }
    const piezas = v.piezas || [];
    if (v.estado === 'terminada') {
      if (piezas.length === 0) errores.push(`${dv}: terminada SIN piezas. Una versión vacía no se da por terminada.`);
      if (piezas.some((p) => esObjeto(p) && p.estado !== 'dentro')) errores.push(`${dv}: terminada con piezas que no están «dentro».`);
    }
    piezas.forEach((p, j) => {
      const dp = `${dv} · piezas[${j}]${esObjeto(p) && esTexto(p.titulo) ? ` («${p.titulo}»)` : ''}`;
      if (!esObjeto(p)) { errores.push(`${dp}: no es un objeto.`); return; }
      revisarClaves(p, 'pieza', dp, errores);
      if ('ticket' in p && p.ticket !== null && !(typeof p.ticket === 'string' && TICKET.test(p.ticket))) errores.push(`${dp}: «ticket» es SCRUM-N o null.`);
      if ('titulo' in p && !esTexto(p.titulo)) errores.push(`${dp}: «titulo» vacío.`);
      if ('detalle' in p && !esTexto(p.detalle)) errores.push(`${dp}: «detalle», si está, no va vacío.`);
      if ('estado' in p && !ESTADOS_PIEZA.includes(p.estado)) errores.push(`${dp}: «estado» es uno de ${ESTADOS_PIEZA.join(' · ')}.`);
      if ('medidoA' in p && !instante(p.medidoA)) errores.push(`${dp}: «medidoA» no es un instante ISO con zona («${p.medidoA}»).`);
      if ('dentroEl' in p && p.estado !== 'dentro') errores.push(`${dp}: «dentroEl» sólo en una pieza «dentro» (es cuándo entró en main).`);
      else if ('dentroEl' in p && !instante(p.dentroEl)) errores.push(`${dp}: «dentroEl» no es un instante ISO con zona («${p.dentroEl}»).`);
      if ('quien' in p) {
        if (!Array.isArray(p.quien)) errores.push(`${dp}: «quien» es una lista (vacía = sin asignar).`);
        else p.quien.forEach((q, k) => {
          const dq = `${dp} · quien[${k}]`;
          if (!esObjeto(q)) { errores.push(`${dq}: no es un objeto.`); return; }
          revisarClaves(q, 'quien', dq, errores);
          if ('equipo' in q && !['S', 'J'].includes(q.equipo)) errores.push(`${dq}: «equipo» es S o J.`);
          if ('puesto' in q && !(typeof q.puesto === 'string' && PUESTO.test(q.puesto))) errores.push(`${dq}: «puesto» con forma S2, J1, orq u orqJ.`);
          else if (typeof q.puesto === 'string' && equipoDelPuesto(q.puesto) !== q.equipo) errores.push(`${dq}: el puesto ${q.puesto} no es del equipo ${q.equipo}.`);
        });
      }
      if ('ref' in p) {
        const rs = refsDe(p.ref);
        const forma = p.ref === null || (typeof p.ref === 'string') || (Array.isArray(p.ref) && p.ref.length > 0);
        if (!forma || rs.some((r) => !(typeof r === 'string' && REF.test(r)))) {
          errores.push(`${dp}: «ref» es #PR o c.N (o una lista de ellos, o null).`);
        } else {
          if ((p.estado === 'dentro' || p.estado === 'robot') && !rs.some((r) => r.startsWith('#'))) {
            errores.push(`${dp}: «${p.estado}» sin #PR. Lo que dice estar en main o en el robot se tiene que poder comprobar.`);
          }
          if (ejemplo && rs.some((r) => !REF_DE_EJEMPLO.test(r))) errores.push(`${dp}: datos de ejemplo con una ref real (${rs.join(' ')}): en el ejemplo, #0000 o c.0.`);
          if (!ejemplo && rs.some((r) => REF_DE_EJEMPLO.test(r))) errores.push(`${dp}: ref de ejemplo (${rs.join(' ')}) en datos que no se declaran «ejemplo».`);
        }
      }
    });
  });

  const kpis = Array.isArray(datos.kpis) ? datos.kpis : [];
  if ('kpis' in datos && !Array.isArray(datos.kpis)) errores.push('raíz: «kpis» es una lista.');
  kpis.forEach((k, i) => {
    const dk = `kpis[${i}]`;
    if (!esObjeto(k)) { errores.push(`${dk}: no es un objeto.`); return; }
    revisarClaves(k, 'kpi', dk, errores);
    if ('etiqueta' in k && !esTexto(k.etiqueta)) errores.push(`${dk}: «etiqueta» vacía.`);
    if ('version' in k && !ids.has(k.version)) errores.push(`${dk}: la versión «${k.version}» no está en «versiones».`);
    if ('cuenta' in k && !(Array.isArray(k.cuenta) && k.cuenta.length > 0 && k.cuenta.every((e) => ESTADOS_PIEZA.includes(e))
      && new Set(k.cuenta).size === k.cuenta.length)) errores.push(`${dk}: «cuenta» es una lista sin repetidos de ${ESTADOS_PIEZA.join(' · ')}.`);
  });
  return errores;
}

/** El bloque :root de tokens.css, sin comentarios. PARA si faltan los dos tokens de marca. */
export function leerTokens(css) {
  const sin = String(css).replace(/\/\*[\s\S]*?\*\//g, '');
  const m = sin.match(/:root\s*\{([^}]*)\}/);
  if (!m) throw new Error('tokens.css sin bloque :root');
  const cuerpo = m[1].split('\n').map((l) => l.trim()).filter(Boolean).join('\n  ');
  for (const t of ['--brand', '--logo-cyan']) {
    if (!new RegExp(`${t}\\s*:`).test(cuerpo)) throw new Error(`tokens.css sin ${t}`);
  }
  return `:root{\n  ${cuerpo}\n}`;
}

// ── Cálculos: TODO número del panel sale de aquí ────────────────────────────────────────────────
export function cuentaDe(version, estados) {
  return (version.piezas || []).filter((p) => estados.includes(p.estado)).length;
}
export function porcentajeDe(version) {
  const total = (version.piezas || []).length;
  if (total === 0) return null; // sin filas no hay porcentaje: un cero no es «0 %»
  return Math.round((cuentaDe(version, ['dentro']) * 100) / total);
}

const MADRID = 'Europe/Madrid';
const fmtHora = new Intl.DateTimeFormat('es-ES', { timeZone: MADRID, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const fmtDia = new Intl.DateTimeFormat('es-ES', { timeZone: MADRID, day: 'numeric', month: 'short' });
const fmtClaveDia = new Intl.DateTimeFormat('en-CA', { timeZone: MADRID, year: 'numeric', month: '2-digit', day: '2-digit' });
export const horaMadrid = (iso) => fmtHora.format(new Date(iso));
const diaMadrid = (iso) => fmtDia.format(new Date(iso)).replace('.', '');
const claveDia = (iso) => fmtClaveDia.format(new Date(iso));

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const JIRA = 'https://yaqu.atlassian.net/browse/';
const PR = 'https://github.com/lwislg99/cobroflash-backend/pull/';

function enlaceRef(r, ticket, ejemplo) {
  if (ejemplo) return `<span>${esc(r)}</span>`;
  if (r.startsWith('#')) return `<a href="${PR}${r.slice(1)}">${esc(r)}</a>`;
  if (ticket) return `<a href="${JIRA}${esc(ticket)}?focusedCommentId=${r.slice(2)}">${esc(r)}</a>`;
  return `<span>${esc(r)}</span>`;
}

// ── SCRUM-1943 · el panel en modo «product owner»: lo vivo arriba, lo hecho plegado ───────────────
// Orden de las versiones en la página: lo que se mueve primero, lo cerrado al final.
const ORDEN_VERSION = { 'en-obra': 0, arrancada: 1, propuesta: 2, terminada: 3 };
// Los grupos de piezas de una tarjeta, de lo más vivo a lo menos. «dentro» va aparte y plegado.
const GRUPOS_VIVOS = [
  ['robot', 'En el robot', 'PR con CI corriendo'],
  ['obra', 'En obra', 'construyéndose'],
  ['cola', 'En cola', 'decidida, sin empezar'],
];
const NOMBRE_PIEZA = { dentro: 'dentro', robot: 'en el robot', obra: 'en obra', cola: 'en cola' };

const ultimaMedida = (datos) => datos.versiones.flatMap((v) => v.piezas.map((p) => p.medidoA))
  .sort((a, b) => Date.parse(a) - Date.parse(b)).at(-1);

/**
 * El resumen ejecutivo: cuatro cuentas de filas, ninguna de los datos.
 *   hoy      → piezas «dentro» con «dentroEl» en el día (Madrid) de la ÚLTIMA medida; null si NINGUNA
 *              pieza «dentro» trae «dentroEl» (no se sabe: no es 0).
 *   robot    → piezas en el robot · obra → piezas en obra (de todas las versiones).
 *   decision → versiones «propuesta»: esperan a que alguien diga que se hacen.
 * Sin reloj: «hoy» sale de las filas, así que los mismos datos dan los mismos bytes.
 */
export function resumenEjecutivo(datos) {
  const todas = datos.versiones.flatMap((v) => v.piezas.map((p) => ({ ...p, version: v })));
  const vivas = todas.filter((p) => p.version.estado !== 'terminada');
  const ultima = ultimaMedida(datos);
  const diaDelPanel = ultima ? claveDia(ultima) : null;
  const conFecha = todas.filter((p) => p.estado === 'dentro' && 'dentroEl' in p);
  const sinFecha = todas.filter((p) => p.estado === 'dentro' && !('dentroEl' in p) && p.version.estado !== 'terminada');
  const hoy = conFecha.length === 0 ? null
    : conFecha.filter((p) => claveDia(p.dentroEl) === diaDelPanel);
  const robot = vivas.filter((p) => p.estado === 'robot');
  const obra = vivas.filter((p) => p.estado === 'obra');
  const decision = datos.versiones.filter((v) => v.estado === 'propuesta');
  return { diaDelPanel: ultima ? diaMadrid(ultima) : null, hoy, sinFecha, robot, obra, decision };
}

function chipVersion(v, grande = false) {
  const pct = porcentajeDe(v);
  const g = grande ? ' chip-lg' : '';
  if (v.estado === 'terminada') return `<span class="chip${g} c-ok">Terminada</span>`;
  if (v.estado === 'en-obra') return `<span class="chip${g} c-obra">En obra${pct === null ? '' : ` · ${pct} %`}</span>`;
  if (v.estado === 'arrancada') return `<span class="chip${g} c-obra">Arrancada</span>`;
  return `<span class="chip${g} c-next">Propuesta</span>`;
}

function sellos(quien) {
  if (!quien.length) return '<span class="sello nadie" title="sin asignar">¿?</span>';
  return quien.map((q) => `<span class="sello ${q.equipo === 'S' ? 'eq-s' : 'eq-j'}">${esc(q.puesto)}</span>`).join('');
}

const ancla = (v) => `v-${esc(v.id)}`;

// ── Resumen ejecutivo ───────────────────────────────────────────────────────────────────────────
function listaPiezas(piezas, vacio) {
  if (!piezas.length) return `<ul><li class="nada">${vacio}</li></ul>`;
  const max = 3;
  const items = piezas.slice(0, max).map((p) => `<li><a href="#${ancla(p.version)}"><b>${esc(p.titulo)}</b><span>${esc(p.version.id)}</span></a></li>`);
  if (piezas.length > max) items.push(`<li class="mas">y ${piezas.length - max} más</li>`);
  return `<ul>${items.join('')}</ul>`;
}

function casilla(clave, titulo, n, sub, lista, extra = '') {
  const sinDato = n === null;
  return `<article class="res r-${clave}${sinDato ? ' sin-dato' : ''}" data-resumen="${clave}" data-n="${sinDato ? 'sin-dato' : n}">
      <h3><span class="punto" aria-hidden="true"></span>${titulo}</h3>
      <p class="rn">${sinDato ? '—' : n}</p>
      <p class="rs">${sub}</p>
      ${lista}${extra}
    </article>`;
}

function resumenHtml(datos) {
  const r = resumenEjecutivo(datos);
  const dia = r.diaDelPanel ? `${esc(r.diaDelPanel)} · día de la última medida` : 'sin filas medidas';
  const hoy = r.hoy === null
    ? casilla('hoy', 'Entró hoy', null, dia,
      '<p class="falta">Sin dato: ninguna pieza «dentro» trae <code>dentroEl</code> (cuándo entró en main). <code>medidoA</code> no sirve: es cuándo se midió la fila.</p>')
    : casilla('hoy', 'Entró hoy', r.hoy.length, dia, listaPiezas(r.hoy, 'Nada entró ese día'),
      r.sinFecha.length ? `<p class="falta">${r.sinFecha.length} ${r.sinFecha.length === 1 ? 'pieza dentro no trae' : 'piezas dentro no traen'} <code>dentroEl</code>: puede faltar alguna.</p>` : '');
  const decision = r.decision.length
    ? `<ul>${r.decision.map((v) => `<li><a href="#${ancla(v)}"><b>${esc(v.nombre)}</b><span>${esc(v.id)}</span></a></li>`).join('')}</ul>`
    : '<ul><li class="nada">Nada pendiente</li></ul>';
  return `<section class="resumen" aria-label="Resumen ejecutivo">
    ${hoy}
    ${casilla('robot', 'En el robot', r.robot.length, 'PR con CI corriendo', listaPiezas(r.robot, 'Nada en el robot'))}
    ${casilla('obra', 'En obra', r.obra.length, 'construyéndose', listaPiezas(r.obra, 'Nada en obra'))}
    ${casilla('decision', 'Espera decisión', r.decision.length, r.decision.length === 1 ? 'versión propuesta' : 'versiones propuestas', decision)}
  </section>`;
}

// ── Tarjeta de versión ──────────────────────────────────────────────────────────────────────────
function filaPieza(p, diaDelPanel, ejemplo) {
  const rs = refsDe(p.ref);
  const ref = rs.length ? rs.map((r) => enlaceRef(r, p.ticket, ejemplo)).join(' · ') : '—';
  const ticket = p.ticket
    ? (ejemplo ? `<span class="tk">${esc(p.ticket)}</span>` : `<a class="tk" href="${JIRA}${esc(p.ticket)}">${esc(p.ticket)}</a>`)
    : '<span class="tk">sin ticket</span>';
  const dia = claveDia(p.medidoA) === diaDelPanel ? '' : ` del ${diaMadrid(p.medidoA)}`;
  return `<tr><td class="p">${ticket}<b>${esc(p.titulo)}</b>${p.detalle ? `<span class="det">${esc(p.detalle)}</span>` : ''}</td>`
    + `<td class="q">${sellos(p.quien)}</td>`
    + `<td class="m"><time datetime="${esc(p.medidoA)}">a las ${horaMadrid(p.medidoA)}${dia}</time></td>`
    + `<td class="r">${ref}</td></tr>`;
}

function tabla(piezas, diaDelPanel, ejemplo) {
  return `<table>
        <thead><tr><th>Pieza</th><th>Quién</th><th>Medido</th><th>Ref.</th></tr></thead>
        <tbody>
          ${piezas.map((p) => filaPieza(p, diaDelPanel, ejemplo)).join('\n          ')}
        </tbody>
      </table>`;
}

const ancho = (n, total) => `${Math.round((n * 10000) / total) / 100}%`;

function barra(v) {
  const pct = porcentajeDe(v);
  if (pct === null) return '';
  const total = v.piezas.length;
  const dentro = cuentaDe(v, ['dentro']);
  const tramos = ESTADOS_PIEZA
    .map((e) => [e, cuentaDe(v, [e])])
    .filter(([, n]) => n > 0)
    .map(([e, n]) => `<span class="t-${e}" style="--w:${ancho(n, total)}" title="${n} ${NOMBRE_PIEZA[e]}"></span>`)
    .join('');
  const desglose = ESTADOS_PIEZA.map((e) => {
    const n = cuentaDe(v, [e]);
    return `<li class="d-${e}${n ? '' : ' cero'}"><i aria-hidden="true"></i><b>${n}</b> ${NOMBRE_PIEZA[e]}</li>`;
  }).join('');
  return `<div class="prog">
      <div class="barra" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100" aria-label="Progreso de la versión ${esc(v.id)}"><div class="tramos">${tramos}</div></div>
      <div class="pctb"><span class="pct">${pct} %</span><span class="de">${dentro} de ${total} dentro</span></div>
    </div>
    <ul class="desglose">${desglose}</ul>`;
}

function grupos(v, diaDelPanel, ejemplo) {
  if (!v.piezas.length) return '<p class="vacia">Sin piezas en la tabla todavía.</p>';
  const dentro = v.piezas.filter((p) => p.estado === 'dentro');
  if (v.estado === 'terminada') {
    return `<details class="grupo g-dentro">
      <summary><span class="punto" aria-hidden="true"></span>${dentro.length === 1 ? 'Ver la pieza' : `Ver las ${dentro.length} piezas`}</summary>
      ${tabla(dentro, diaDelPanel, ejemplo)}
    </details>`;
  }
  const vivos = GRUPOS_VIVOS.map(([e, titulo, pista]) => {
    const ps = v.piezas.filter((p) => p.estado === e);
    if (!ps.length) return '';
    return `<div class="grupo g-${e}">
      <h4><span class="punto" aria-hidden="true"></span>${titulo}<span class="cnt">${ps.length}</span><span class="pista">${pista}</span></h4>
      ${tabla(ps, diaDelPanel, ejemplo)}
    </div>`;
  }).filter(Boolean);
  if (dentro.length) {
    vivos.push(`<details class="grupo g-dentro">
      <summary><span class="punto" aria-hidden="true"></span>Dentro<span class="cnt">${dentro.length}</span><span class="pista">mergeado en main</span></summary>
      ${tabla(dentro, diaDelPanel, ejemplo)}
    </details>`);
  }
  return vivos.join('\n    ');
}

function tarjeta(v, diaDelPanel, ejemplo) {
  const ficha = ejemplo
    ? `<span class="fx">Ficha ${esc(v.ficha)}</span>`
    : `<a href="${JIRA}${esc(v.ficha)}">${v.estado === 'terminada' ? `Terminada el ${diaMadrid(v.terminadaEl)} · ` : 'Ficha '}${esc(v.ficha)} ↗</a>`;
  return `<section class="card v-${esc(v.estado)}" id="${ancla(v)}" aria-labelledby="${ancla(v)}-t">
    <header class="cab">
      <div class="tit"><span class="vid">Versión ${esc(v.id)}</span><h3 id="${ancla(v)}-t">${esc(v.nombre)}</h3></div>
      <div class="est">${chipVersion(v, true)}${ficha}</div>
    </header>
    <p class="obj" title="${esc(v.objetivo)}">${esc(v.objetivo)}</p>
    ${barra(v)}
    ${grupos(v, diaDelPanel, ejemplo)}
  </section>`;
}

function cabeceraDeMedida(datos) {
  const todos = datos.versiones.flatMap((v) => v.piezas.map((p) => p.medidoA)).sort((a, b) => Date.parse(a) - Date.parse(b));
  if (!todos.length) return { texto: 'Sin filas medidas', dia: '' };
  const [a, z] = [todos[0], todos[todos.length - 1]];
  const dia = claveDia(z);
  const desde = claveDia(a) === dia ? horaMadrid(a) : `${horaMadrid(a)} del ${diaMadrid(a)}`;
  const texto = horaMadrid(a) === horaMadrid(z) && claveDia(a) === dia
    ? `Filas medidas contra GitHub y Jira a las ${horaMadrid(z)} del ${diaMadrid(z)}`
    : `Filas medidas contra GitHub y Jira entre las ${desde} y las ${horaMadrid(z)} del ${diaMadrid(z)}`;
  return { texto, dia };
}

const OSCURO = `--ink:#eef3ef; --body:#c3ccc6; --muted:#8e9992; --bg:#0b100d; --surface:#131a15; --surface-2:#18201a; --border:#56605a; --borde:#232c26; --linea-suave:#1f2722;
    --brand:#34d399; --brand-700:#6ee7b7; --brand-tint:#0c261b; --brand-tint-ink:#6ee7b7;
    --eq-j:#c4b5fd; --eq-j-tint:#241a3d; --robot:#7dd3fc; --robot-tint:#0b2536;
    --obra:#fbbf24; --obra-tint:#2b2108; --cola:#8e9992; --cola-tint:#1c231e; --bar-bg:#232c26; --sombra:none; --sombra-res:none;`;

const ORDEN_TEMA = `(function(){var r=document.documentElement,k='yaqu-panel-tema';
try{var t=localStorage.getItem(k);if(t==='dark'||t==='light')r.setAttribute('data-theme',t)}catch(e){}
var b=document.getElementById('tema');if(!b)return;
b.addEventListener('click',function(){var a=r.getAttribute('data-theme');
var oscuro=a?a==='dark':window.matchMedia('(prefers-color-scheme: dark)').matches;
var n=oscuro?'light':'dark';r.setAttribute('data-theme',n);try{localStorage.setItem(k,n)}catch(e){}});})();`;

/** El HTML completo. LANZA si los datos no son válidos: no hay camino que pinte datos sin validar. */
export function generarPanel(datos, tokensCss) {
  const errores = validarPanel(datos);
  if (errores.length) {
    const e = new Error(`datos inválidos: ${errores.length} error(es)`);
    e.errores = errores;
    throw e;
  }
  const raiz = leerTokens(tokensCss);
  const ejemplo = 'ejemplo' in datos;
  const { texto, dia } = cabeceraDeMedida(datos);
  const porId = new Map(datos.versiones.map((v) => [v.id, v]));
  const kpis = datos.kpis.map((k) => `<div class="kpi"><div class="n">${cuentaDe(porId.get(k.version), k.cuenta)}</div><div class="l">${esc(k.etiqueta)}</div></div>`);
  const ordenadas = datos.versiones.map((v, i) => [v, i])
    .sort(([a, i], [b, j]) => ORDEN_VERSION[a.estado] - ORDEN_VERSION[b.estado] || i - j)
    .map(([v]) => v);
  const indice = ordenadas.map((v) => `<a href="#${ancla(v)}"><b>${esc(v.id)}</b><span class="n">${esc(v.nombre)}</span>${chipVersion(v)}</a>`);
  const fichas = datos.versiones.map((v) => (ejemplo ? esc(v.id) : `<a href="${JIRA}${esc(v.ficha)}">${esc(v.id)}</a>`)).join(' · ');
  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="color-scheme" content="light dark">
<meta name="generator" content="scripts/equipo/panel/generar-panel.mjs (SCRUM-1870 · SCRUM-1943)">
<title>YaQu · Versiones</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet">
<style>
/* Tokens de la casa: copiados AL GENERAR de public/tokens.css (DESIGN.md). No se editan aquí. */
${raiz}
/* Capa del panel: lo que tokens.css no tiene (estados de pieza, equipo J) y el modo oscuro. */
:root{
  --linea-suave:#eceeeb; --borde:#e2e5e1; --surface-2:#fafbf9; --eq-j:#6d28d9; --eq-j-tint:#f1ebfd; --robot:#0369a1; --robot-tint:#e0f2fe;
  --obra:#b45309; --obra-tint:#fdf3e3; --cola:#6a746e; --cola-tint:#eef0ee; --bar-bg:#e9ece8;
  --sombra:0 1px 2px rgba(16,24,40,.04); --sombra-res:var(--shadow-md);
}
@media (prefers-color-scheme: dark){
  :root:not([data-theme="light"]){
    ${OSCURO}
  }
}
:root[data-theme="dark"]{
    ${OSCURO}
}
:root[data-theme="dark"]{color-scheme:dark} :root[data-theme="light"]{color-scheme:light}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);color:var(--body);font:15px/1.55 Inter,system-ui,-apple-system,"Segoe UI",sans-serif;-webkit-font-smoothing:antialiased;font-feature-settings:"cv11","ss01"}
main{max-width:1040px;margin:0 auto;padding:18px 14px 56px}
a{color:var(--brand-700);text-decoration:none;font-weight:600}
a:focus-visible,button:focus-visible,summary:focus-visible{outline:none;box-shadow:var(--ring);border-radius:6px}
code{font:600 .92em ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
h1{position:absolute;left:-9999px}

/* Cabecera */
.topbar{display:flex;align-items:center;justify-content:space-between;gap:12px}
.marca{display:flex;align-items:center;gap:10px;min-width:0}
.logo{flex:none;width:36px;height:36px;border-radius:11px;background:linear-gradient(135deg,var(--brand-bright),var(--logo-cyan));display:grid;place-items:center;color:var(--brand-ink);font-weight:800;font-size:17px}
.marca .t{display:block;font-size:18px;font-weight:800;color:var(--ink);letter-spacing:-.015em;line-height:1.15}
.marca .s{display:block;font-size:11px;font-weight:700;color:var(--muted);letter-spacing:.1em;text-transform:uppercase}
.tema{flex:none;appearance:none;border:1px solid var(--borde);background:var(--surface);color:var(--ink);width:40px;height:40px;border-radius:var(--r-full);cursor:pointer;display:grid;place-items:center;font-size:17px;line-height:1}
.tema .sol{display:none}
@media (prefers-color-scheme: dark){ :root:not([data-theme="light"]) .tema .luna{display:none} :root:not([data-theme="light"]) .tema .sol{display:inline} }
:root[data-theme="dark"] .tema .luna{display:none} :root[data-theme="dark"] .tema .sol{display:inline}
.foto{margin:12px 0 0;font-size:12.5px;color:var(--muted);display:flex;align-items:center;gap:7px}
.foto::before{content:"";flex:none;width:7px;height:7px;border-radius:50%;background:var(--brand);box-shadow:0 0 0 3px var(--brand-tint)}
.aviso{margin:14px 0 0;padding:10px 14px;border-radius:var(--r-md);background:var(--obra-tint);color:var(--obra);font-weight:700;font-size:13px}
.sec{margin:28px 0 10px;font-size:11.5px;font-weight:800;letter-spacing:.11em;text-transform:uppercase;color:var(--muted)}

/* Resumen ejecutivo */
.resumen{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.res{position:relative;min-width:0;background:var(--surface);border:1px solid var(--borde);border-radius:var(--r-lg);box-shadow:var(--sombra-res);padding:14px 14px 12px;overflow:hidden}
.res::before{content:"";position:absolute;left:0;right:0;top:0;height:3px;background:var(--acento)}
.res h3{margin:0;display:flex;align-items:center;gap:7px;font-size:12.5px;font-weight:700;color:var(--muted)}
.punto{flex:none;width:8px;height:8px;border-radius:50%;background:var(--acento)}
.rn{margin:6px 0 0;font-size:36px;line-height:1;font-weight:800;color:var(--ink);letter-spacing:-.03em;font-variant-numeric:tabular-nums}
.res.sin-dato .rn{color:var(--muted)}
.rs{margin:5px 0 0;font-size:12px;color:var(--muted)}
.res ul{list-style:none;margin:12px 0 0;padding:10px 0 0;border-top:1px solid var(--linea-suave);display:grid;gap:5px}
.res li{font-size:12.5px;min-width:0}
.res li a{display:flex;justify-content:space-between;align-items:baseline;gap:8px;color:var(--ink);font-weight:500}
.res li a:hover b{text-decoration:underline}
.res li b{font-weight:600;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.res li span{flex:none;font-size:11px;font-weight:800;color:var(--muted);letter-spacing:.04em}
.res li.nada,.res li.mas{color:var(--muted)}
.falta{margin:12px 0 0;padding:10px 0 0;border-top:1px solid var(--linea-suave);font-size:12px;color:var(--muted)}
.r-hoy{--acento:var(--brand)} .r-robot{--acento:var(--robot)} .r-obra{--acento:var(--obra)} .r-decision{--acento:var(--eq-j)}

/* Cifras declaradas por la tanda (kpis de los datos) */
.kpis{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}
.kpi{display:flex;align-items:baseline;gap:8px;background:var(--surface);border:1px solid var(--borde);border-radius:var(--r-full);padding:6px 14px 6px 12px}
.kpi .n{font-size:15px;font-weight:800;color:var(--ink);font-variant-numeric:tabular-nums}
.kpi .l{font-size:12.5px;color:var(--muted);font-weight:600}

/* Índice de versiones */
.indice{display:flex;gap:8px;overflow-x:auto;padding:2px 2px 6px;margin:0 -2px;scrollbar-width:thin}
.indice a{flex:none;display:flex;align-items:center;gap:8px;background:var(--surface);border:1px solid var(--borde);border-radius:var(--r-full);padding:6px 8px 6px 12px;color:var(--ink);font-weight:600;font-size:13px}
.indice a b{font-weight:800;color:var(--muted);font-size:12px}
.indice .n{max-width:16ch;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}

/* Chips */
.chip{display:inline-block;font-size:11px;font-weight:700;padding:3px 9px;border-radius:var(--r-full);letter-spacing:.02em;white-space:nowrap}
.chip-lg{font-size:12.5px;padding:5px 12px;font-weight:800}
.c-ok{background:var(--brand-tint);color:var(--brand-tint-ink)}
.c-obra{background:var(--obra-tint);color:var(--obra)}
.c-robot{background:var(--robot-tint);color:var(--robot)}
.c-cola{background:var(--cola-tint);color:var(--cola)}
.c-next{background:var(--eq-j-tint);color:var(--eq-j)}

/* Tarjeta de versión */
section.card{background:var(--surface);border:1px solid var(--borde);border-radius:var(--r-lg);box-shadow:var(--sombra);padding:18px 16px 16px;margin-bottom:14px;scroll-margin-top:12px}
section.card.v-terminada{background:var(--surface-2)}
.cab{display:flex;flex-direction:column;gap:10px}
.vid{display:block;font-size:11.5px;font-weight:800;color:var(--muted);letter-spacing:.09em;text-transform:uppercase}
.cab h3{margin:3px 0 0;font-size:20px;font-weight:800;color:var(--ink);letter-spacing:-.02em;line-height:1.2}
.est{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
.est a,.est .fx{font-size:12.5px}
.est .fx{color:var(--muted);font-weight:600}
.obj{margin:10px 0 16px;font-size:14px;color:var(--body);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.prog{display:flex;align-items:center;gap:14px}
.barra{flex:1;height:12px;border-radius:var(--r-full);background:var(--bar-bg);overflow:hidden}
.tramos{display:flex;height:100%;animation:llenar 1s cubic-bezier(.25,.9,.3,1) both}
.tramos>span{display:block;height:100%;flex:0 0 var(--w)}
.tramos>span+span{box-shadow:inset 2px 0 0 var(--surface)}
.t-dentro{background:linear-gradient(90deg,var(--brand),var(--brand-bright))}
.t-robot{background:var(--robot)} .t-obra{background:var(--obra)} .t-cola{background:var(--cola);opacity:.45}
@keyframes llenar{from{clip-path:inset(0 100% 0 0)}to{clip-path:inset(0 0 0 0)}}
@media (prefers-reduced-motion:reduce){.tramos{animation:none}}
.pctb{flex:none;display:flex;flex-direction:column;align-items:flex-end;line-height:1.1}
.pct{font-weight:800;color:var(--ink);font-size:20px;letter-spacing:-.02em;font-variant-numeric:tabular-nums}
.de{font-size:11.5px;color:var(--muted);font-weight:600}
.desglose{list-style:none;margin:10px 0 0;padding:0;display:flex;flex-wrap:wrap;gap:4px 14px;font-size:12.5px;color:var(--muted)}
.desglose li{display:flex;align-items:center;gap:6px}
.desglose b{color:var(--ink);font-weight:800;font-variant-numeric:tabular-nums}
.desglose i{width:8px;height:8px;border-radius:50%;background:var(--acento)}
.desglose .cero{opacity:.5}
.d-dentro,.g-dentro{--acento:var(--brand)} .d-robot,.g-robot{--acento:var(--robot)} .d-obra,.g-obra{--acento:var(--obra)} .d-cola,.g-cola{--acento:var(--cola)}
.vacia{margin:4px 0 0;font-size:13px;color:var(--muted)}

/* Grupos de piezas */
.grupo{margin-top:18px}
.grupo h4,.grupo summary{display:flex;align-items:center;gap:8px;margin:0;font-size:12px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:var(--ink)}
.cnt{font-variant-numeric:tabular-nums;background:var(--cola-tint);color:var(--ink);border-radius:var(--r-full);padding:1px 8px;font-size:11px;letter-spacing:0}
.pista{font-weight:500;text-transform:none;letter-spacing:0;color:var(--muted);font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
details.grupo{border-top:1px solid var(--linea-suave);padding-top:14px}
details.grupo summary{cursor:pointer;list-style:none;padding:2px 0;color:var(--muted)}
details.grupo summary::-webkit-details-marker{display:none}
details.grupo summary::after{content:"";margin-left:auto;flex:none;width:7px;height:7px;border-right:2px solid var(--muted);border-bottom:2px solid var(--muted);transform:translateY(-2px) rotate(45deg);transition:transform .2s}
details.grupo[open] summary::after{transform:translateY(2px) rotate(-135deg)}
details.grupo[open] summary{color:var(--ink)}

/* Tabla: en el móvil cada fila es una ficha; desde 720px, tabla */
table{width:100%;border-collapse:collapse;margin-top:6px}
thead{display:none}
tbody tr{display:grid;grid-template-columns:auto 1fr auto;align-items:center;gap:6px 10px;padding:11px 0;border-bottom:1px solid var(--linea-suave)}
tbody tr:last-child{border-bottom:none}
td{display:block;padding:0;font-size:13.5px;min-width:0}
td.p{grid-column:1/-1;color:var(--ink)}
td.p b{font-weight:600}
td.p .tk{display:block;font-size:11.5px;font-weight:700;color:var(--muted);letter-spacing:.02em}
td.p a.tk{color:var(--muted)}
td.p .det{display:block;font-size:12.5px;color:var(--muted);margin-top:1px}
td.q{white-space:nowrap}
td.m,td.r{color:var(--muted);font-size:12px}
td.r{text-align:right;white-space:nowrap}
.sello{display:inline-grid;place-items:center;min-width:26px;height:20px;padding:0 5px;margin-right:3px;border-radius:6px;font-size:11px;font-weight:800}
.sello.eq-s{background:var(--brand-tint);color:var(--brand-tint-ink)}
.sello.eq-j{background:var(--eq-j-tint);color:var(--eq-j)}
.sello.nadie{background:var(--robot-tint);color:var(--robot)}

.leyenda{display:flex;gap:8px 16px;flex-wrap:wrap;margin:26px 0 0;font-size:12px;color:var(--muted);align-items:center}
footer{color:var(--muted);font-size:12.5px;margin-top:18px;line-height:1.7}

@media (min-width:720px){
  main{padding:32px 24px 64px}
  .marca .t{font-size:20px}
  .cab{flex-direction:row;align-items:flex-start;justify-content:space-between}
  .est{flex-direction:column;align-items:flex-end;gap:6px}
  section.card{padding:22px 24px 18px}
  table{table-layout:fixed}
  thead{display:table-header-group}
  .grupo ~ .grupo thead{display:none}
  tr>:nth-child(2){width:18%} tr>:nth-child(3){width:20%} tr>:nth-child(4){width:14%}
  tbody tr{display:table-row;padding:0;border:none}
  th{font-size:10.5px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:var(--muted);text-align:left;padding:8px 10px;border-bottom:1px solid var(--linea-suave)}
  th:first-child,td:first-child{padding-left:0} th:last-child,td:last-child{padding-right:0;text-align:right}
  td{display:table-cell;padding:10px;border-bottom:1px solid var(--linea-suave);vertical-align:top}
  tbody tr:last-child td{border-bottom:none}
  td.m{white-space:nowrap}
}
@media (min-width:900px){ .resumen{grid-template-columns:repeat(4,1fr)} }
</style>
</head>
<body>
<main>
  <h1>YaQu · Panel de versiones</h1>
  <div class="topbar">
    <div class="marca"><div class="logo" aria-hidden="true">Y</div><div><span class="t">Panel de versiones</span><span class="s">YaQu · producto</span></div></div>
    <button class="tema" id="tema" type="button" aria-label="Cambiar entre modo claro y oscuro"><span class="luna" aria-hidden="true">☾</span><span class="sol" aria-hidden="true">☀</span></button>
  </div>
  <p class="foto">${esc(texto)}</p>
${ejemplo ? `  <div class="aviso" role="note">DATOS DE EJEMPLO · ${esc(datos.ejemplo)}</div>\n` : ''}
  <h2 class="sec">Resumen</h2>
  ${resumenHtml(datos)}
${kpis.length ? `  <div class="kpis" aria-label="Cifras de la tanda">
    ${kpis.join('\n    ')}
  </div>\n` : ''}
  <h2 class="sec">Versiones</h2>
  <nav class="indice" aria-label="Versiones">
    ${indice.join('\n    ')}
  </nav>

  ${ordenadas.map((v) => tarjeta(v, dia, ejemplo)).join('\n\n  ')}

  <div class="leyenda">
    <span><span class="sello eq-s">S2</span> puesto del equipo S</span>
    <span><span class="sello eq-j">J2</span> puesto del equipo J</span>
    <span><span class="chip c-ok">Dentro</span> mergeado en main</span>
    <span><span class="chip c-robot">Robot</span> PR con CI corriendo</span>
    <span><span class="chip c-obra">Obra</span> construyéndose</span>
    <span><span class="chip c-cola">Cola</span> decidida, sin empezar</span>
  </div>
  <footer>
    Generado por <code>scripts/equipo/panel/generar-panel.mjs</code>: cada porcentaje es Dentro ÷ total de su tabla, y cada cifra del resumen y de la tanda es una cuenta de filas, calculados al generar; ninguno se escribe a mano. «Entró hoy» cuenta las piezas cuyo <code>dentroEl</code> cae en el día de la última medida. Cada fila dice a qué hora (de Madrid) se midió.<br>
    Fichas: ${fichas}
  </footer>
</main>
<script>${ORDEN_TEMA}</script>
</body>
</html>
`;
}

// ── Línea de órdenes ───────────────────────────────────────────────────────────────────────────
function argumentos(argv) {
  const a = { datos: null, salida: null, tokens: TOKENS_POR_DEFECTO };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--salida') a.salida = argv[++i];
    else if (argv[i] === '--tokens') a.tokens = argv[++i];
    else if (!a.datos) a.datos = argv[i];
    else return null;
  }
  return a.datos && a.salida ? a : null;
}

export function main(argv) {
  const a = argumentos(argv);
  if (!a) {
    console.error('uso: node scripts/equipo/panel/generar-panel.mjs <panel.data.json> --salida <pagina.html> [--tokens <tokens.css>]');
    return 2;
  }
  let datos, tokens;
  try { datos = JSON.parse(fs.readFileSync(a.datos, 'utf8')); } catch (e) {
    console.error(`🔴 NO PUDE LEER los datos (${a.datos}): ${e.message}. No se escribe nada.`);
    return 2;
  }
  try { tokens = fs.readFileSync(a.tokens, 'utf8'); leerTokens(tokens); } catch (e) {
    console.error(`🔴 NO PUDE LEER los tokens (${a.tokens}): ${e.message}. No se escribe nada.`);
    return 2;
  }
  const errores = validarPanel(datos);
  if (errores.length) {
    console.error(`🔴 PANEL NO GENERADO · ${errores.length} error(es) en ${a.datos}. No se escribe nada:`);
    for (const e of errores) console.error(`   · ${e}`);
    return 1;
  }
  const html = generarPanel(datos, tokens);
  fs.writeFileSync(a.salida, html, 'utf8');
  const piezas = datos.versiones.reduce((n, v) => n + v.piezas.length, 0);
  console.log(`✔ panel escrito en ${a.salida} · ${datos.versiones.length} versiones · ${piezas} piezas · ${Buffer.byteLength(html)} B`);
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2));
}
