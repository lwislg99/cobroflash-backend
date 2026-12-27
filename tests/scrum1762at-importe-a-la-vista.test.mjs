// SCRUM-1762at · EL IMPORTE DEL BOTÓN SE LEE ENTERO. A 390 px «🪙 Cobrar siguiente tramo: … (importe)» se salía por la derecha, y lo que
// quedaba fuera era el importe. Aquí se pintan las dos fichas de verdad y se resuelve qué declaración de las hojas gana para su botón a cada
// ancho. Lo que mide la caja en un navegador está en docs/master/SCRUM-1762.md: esto no pinta píxeles.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parsearReglas } from './_censo-anillo-foco.mjs';
import { cargarDashboard, hojasDelDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = fileURLToPath(new URL('..', import.meta.url));

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/css/styles.css', de: '.detail-page--trabajo .detail-head-acciones > .btn-primary[data-accion="cta"] { max-width: 100%; white-space: normal; overflow-wrap: anywhere; line-height: 1.2; }', a: '.detail-page--trabajo .detail-head-acciones > .btn-primary[data-accion="cta"] { max-width: 100%; overflow-wrap: anywhere; line-height: 1.2; }', cae: 'SCRUM-1762at ① · en el móvil, el botón de cobrar de la ficha del trabajo parte en líneas y no baja de 44 px' },
  { fichero: 'public/dashboard/css/styles.css', de: '.detail-page--trabajo .detail-head-acciones > .btn-primary[data-accion="cta"] { max-width: 100%; white-space: normal; overflow-wrap: anywhere; line-height: 1.2; }', a: '.detail-page--trabajo .detail-head-acciones > .btn-primary[data-accion="cta"] { white-space: normal; overflow-wrap: anywhere; line-height: 1.2; }', cae: 'SCRUM-1762at ① · en el móvil, el botón de cobrar de la ficha del trabajo parte en líneas y no baja de 44 px' },
  { fichero: 'public/dashboard/css/styles.css', de: '.detail-page--trabajo .detail-head-acciones > .btn-primary[data-accion="cta"] { max-width: 100%; white-space: normal; overflow-wrap: anywhere; line-height: 1.2; }', a: '.detail-page--trabajo .detail-head-acciones > .btn-primary[data-accion="cta"] { max-width: 100%; white-space: normal; line-height: 1.2; }', cae: 'SCRUM-1762at ① · en el móvil, el botón de cobrar de la ficha del trabajo parte en líneas y no baja de 44 px' },
  { fichero: 'public/dashboard/css/styles.css', de: '.detail-page--trabajo .detail-head-acciones > .btn-primary[data-accion="cta"] { max-width: 100%; white-space: normal; overflow-wrap: anywhere; line-height: 1.2; }', a: '.detail-page--trabajo .detail-head-acciones > .btn-primary[data-accion="cobrar"] { max-width: 100%; white-space: normal; overflow-wrap: anywhere; line-height: 1.2; }', cae: 'SCRUM-1762at ① · en el móvil, el botón de cobrar de la ficha del trabajo parte en líneas y no baja de 44 px' },
  { fichero: 'public/dashboard/css/styles.css', de: '@media (max-width: 1000px) {\n  .detail-page--trabajo .detail-head-acciones > .btn-primary[data-accion="cta"] { max-width: 100%; white-space: normal; overflow-wrap: anywhere; line-height: 1.2; }', a: '@media (max-width: 380px) {\n  .detail-page--trabajo .detail-head-acciones > .btn-primary[data-accion="cta"] { max-width: 100%; white-space: normal; overflow-wrap: anywhere; line-height: 1.2; }', cae: 'SCRUM-1762at ① · en el móvil, el botón de cobrar de la ficha del trabajo parte en líneas y no baja de 44 px' },
  { fichero: 'public/dashboard/css/styles.css', de: '@media (max-width: 1000px) {\n  .detail-page--trabajo .detail-head-acciones > .btn-primary[data-accion="cta"] { max-width: 100%; white-space: normal; overflow-wrap: anywhere; line-height: 1.2; }', a: '@media (min-width: 1px) {\n  .detail-page--trabajo .detail-head-acciones > .btn-primary[data-accion="cta"] { max-width: 100%; white-space: normal; overflow-wrap: anywhere; line-height: 1.2; }', cae: 'SCRUM-1762at ② · en el ordenador, el botón de cobrar queda como estaba' },
  { fichero: 'public/dashboard/css/styles.css', de: '  .presupuesto-ficha .btn-primary { overflow-wrap: anywhere; }\n', a: '', cae: 'SCRUM-1762at ③ · en el móvil, «Generar siguiente tramo» parte también un rótulo sin espacios; en el ordenador, como estaba' },
  { fichero: 'public/dashboard/css/styles.css', de: '.presupuesto-ficha .btn-primary { white-space: normal; max-width: 100%; }', a: '.presupuesto-ficha .btn-primary { max-width: 100%; }', cae: 'SCRUM-1762at ③ · en el móvil, «Generar siguiente tramo» parte también un rótulo sin espacios; en el ordenador, como estaba' },
];

// ── Las hojas del panel, como las resuelve un navegador para UN nodo ────────────────────────────────────────────────────────────────
const LAS_REGLAS = hojasDelDashboard(RAIZ).flatMap((f) => parsearReglas(fs.readFileSync(f, 'utf8')));
assert.ok(LAS_REGLAS.length > 1000, `🔴 CIEGO: sólo leo ${LAS_REGLAS.length} reglas en las hojas del panel`);
/** Sólo anchos: lo demás (impresión, movimiento, puntero) no decide aquí y se da por no cumplido. */
const cumple = (media, ancho) => media.every((m) => [...m.matchAll(/\(([^)]*)\)/g)].every(([, c]) => {
  const x = /^(min|max)-width:\s*([\d.]+)px$/.exec(c.trim());
  return !!x && (x[1] === 'min' ? ancho >= +x[2] : ancho <= +x[2]);
}));
const atributo = (n, a) => (a.startsWith('data-') && n.dataset && n.dataset[a.slice(5).replace(/-(\w)/g, (_, l) => l.toUpperCase())]) ?? (n.getAttribute ? n.getAttribute(a) : null);
/** Un compuesto (`button.x[data-y="z"]:not(.w)`). Con un pseudo de estado (`:hover`) no casa: el botón está en reposo. */
function casaUno(n, c) {
  const resto = c.replace(/:not\(([^()]*)\)/g, '');
  if (/:/.test(resto)) return false;
  if ([...c.matchAll(/:not\(([^()]*)\)/g)].some(([, dentro]) => dentro.split(',').some((d) => (d.trim() === ':disabled' ? !!n.disabled : casaUno(n, d.trim()))))) return false;
  const clases = String(n.className || '').split(/\s+/);
  const tag = /^[a-z][\w-]*/i.exec(resto);
  return (!tag || String(n.tagName).toLowerCase() === tag[0].toLowerCase())
    && [...resto.matchAll(/\.([\w-]+)/g)].every(([, x]) => clases.includes(x))
    && [...resto.matchAll(/#([\w-]+)/g)].every(([, x]) => n.id === x)
    && [...resto.matchAll(/\[([\w-]+)(?:="([^"]*)")?\]/g)].every(([, a, v]) => (v === undefined ? atributo(n, a) != null : atributo(n, a) === v));
}
function casa(n, selector) {
  const p = selector.replace(/\s*>\s*/g, ' > ').split(/\s+(?![^()]*\))/);
  const desde = (nodo, i) => {
    if (!nodo || !casaUno(nodo, p[i])) return false;
    if (i === 0) return true;
    if (p[i - 1] === '>') return desde(nodo._padre, i - 2);
    for (let x = nodo._padre; x; x = x._padre) if (desde(x, i - 1)) return true;
    return false;
  };
  return desde(n, p.length - 1);
}
const peso = (s) => (s.match(/#[\w-]+/g) || []).length * 1e4 + (s.match(/\.[\w-]+|\[[^\]]*\]|:(?!not\()[\w-]+/g) || []).length * 100 + (s.match(/(^|[\s>(])[a-z][\w-]*/gi) || []).length;
/** Lo que gana para `n` a ese ancho, propiedad a propiedad. */
function estilo(n, ancho) {
  const gana = {};
  for (const r of LAS_REGLAS) {
    if (!cumple(r.medias, ancho)) continue;
    const pesos = r.selectores.filter((s) => casa(n, s)).map(peso);
    if (!pesos.length) continue;
    for (const [p, crudo] of r.decls) {
      const fuerza = Math.max(...pesos) + (/!important/.test(crudo) ? 1e8 : 0);
      if (!gana[p] || fuerza >= gana[p].fuerza) gana[p] = { valor: crudo.replace(/\s*!important/, ''), fuerza };
    }
  }
  const v = (p) => (gana[p] ? gana[p].valor : null);
  return { parte: v('white-space'), sinEspacios: v('overflow-wrap'), tope: v('max-width'), alto: v('min-height'), letra: v('font-size'), linea: v('line-height') };
}

// ── Las dos fichas ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────
const TRAMO = { label: 'Señal para reservar los materiales y empezar la obra', amount: 12345.67, currency: 'EUR' };
const CLIENTE = { id: 5, name: 'Ana', phone: '34000000001', mobile: null };
const TRABAJO = { id: 42, status: 'terminado', createdAt: '2026-09-01T09:00:00Z', titulo: 'ZZ baño', customer: CLIENTE, asignados: [], operario: null, gastos: [], notes: '',
  albaranes: [], partes: [], invoices: [], quote: null, direccion: null, totalAceptado: 24691.34, totalCobrado: 0, tipoOperacion: 'OPERACIONES_SUELTAS',
  remaining: { amount: 24691.34, currency: 'EUR' }, pendingStagesCount: 2, nextStage: TRAMO, hasCustomPlan: true };
const PRESUPUESTO = { id: 7, status: 'accepted', currency: 'EUR', total: '24691.34', createdAt: '2026-09-01T09:00:00Z', customer: CLIENTE, lines: [], invoices: [],
  hasCustomPlan: true, billingPlan: [TRAMO, { ...TRAMO, label: 'Resto' }], nextStage: TRAMO, decision: { paymentTerms: 'FULL_UPFRONT', acceptedAt: '2026-09-02T09:00:00Z' } };

async function boton(vista, id, dato, re) {
  const b = cargarDashboard(RAIZ);
  b.ctx.apiRequest = async (u) => (new RegExp(`/admin/(jobs|quotes)/${id}$`).test(String(u)) ? structuredClone(dato) : /partes/.test(u) ? { partes: [] } : /merchant|\/me$/.test(u) ? { name: 'Taller' } : []);
  b.ctx.appUserRole = 'admin';
  b.ctx.appModoEmision = 'fiscal';
  b.ctx.showToast = () => {};
  const r = await pintarVista(b, vista, id);
  assert.equal(r.error, null, `SUELO: ${vista} no monta (${r.error && r.error.message})`);
  const x = todos(r.contenedor).find((n) => n.tagName === 'BUTTON' && re.test(String(n.textContent)));
  assert.ok(x, `SUELO: ${vista} no pinta el botón`);
  assert.match(String(x.textContent), /Señal para reservar los materiales y empezar la obra \(12\.345,67\s€\)$/, 'SUELO: el botón no lleva el rótulo y el importe');
  return x;
}

test('SCRUM-1762at ① · en el móvil, el botón de cobrar de la ficha del trabajo parte en líneas y no baja de 44 px', async () => {
  const x = await boton('renderJobDetailView', 42, TRABAJO, /Cobrar siguiente tramo/);
  for (const ancho of [360, 390, 430]) {
    assert.deepEqual(estilo(x, ancho), { parte: 'normal', sinEspacios: 'anywhere', tope: '100%', alto: '44px', letra: '18.66px', linea: '1.2' }, `🔴 a ${ancho} px el importe vuelve a salirse`);
  }
  // Echado, el móvil pasa de 720: el botón se cortaba igual.
  assert.equal(estilo(x, 844).parte, 'normal', '🔴 con el móvil echado el importe vuelve a salirse');
});

test('SCRUM-1762at ② · en el ordenador, el botón de cobrar queda como estaba', async () => {
  const x = await boton('renderJobDetailView', 42, TRABAJO, /Cobrar siguiente tramo/);
  assert.deepEqual(estilo(x, 1280), { parte: 'nowrap', sinEspacios: null, tope: null, alto: '36px', letra: '18.66px', linea: '1' }, '🔴 a 1280 el botón ha cambiado');
});

test('SCRUM-1762at ③ · en el móvil, «Generar siguiente tramo» parte también un rótulo sin espacios; en el ordenador, como estaba', async () => {
  const x = await boton('renderQuoteDetailView', 7, PRESUPUESTO, /Generar siguiente tramo/);
  for (const ancho of [360, 390, 430]) {
    assert.deepEqual(estilo(x, ancho), { parte: 'normal', sinEspacios: 'anywhere', tope: '100%', alto: '44px', letra: '18.66px', linea: '1' }, `🔴 a ${ancho} px`);
  }
  assert.deepEqual(estilo(x, 1280), { parte: 'normal', sinEspacios: null, tope: '100%', alto: '36px', letra: '18.66px', linea: '1' }, '🔴 a 1280 el botón ha cambiado');
});
