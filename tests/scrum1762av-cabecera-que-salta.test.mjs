// SCRUM-1762av · LA CABECERA DEL TRABAJO SALTA DE FILA ANTES QUE TAPAR EL TÍTULO. Con un rótulo de tramo largo, la columna del botón de cobrar
// dejaba el título en 0 px a 1280 y se salía de la pantalla a 1024. Aquí se pinta la ficha de verdad y se resuelve qué declaración de las hojas
// gana para cada pieza a cada ancho. Lo que miden las cajas en un navegador está en docs/master/SCRUM-1762.md: esto no pinta píxeles.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parsearReglas } from './_censo-anillo-foco.mjs';
import { cargarDashboard, hojasDelDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = fileURLToPath(new URL('..', import.meta.url));

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/css/styles.css', de: '.detail-page--trabajo .detail-head { display: flex; gap: 12px 24px; }', a: '.detail-page--trabajo .detail-head { gap: 12px 24px; }', cae: 'SCRUM-1762av ① · de 721 a 1200 las acciones van en su fila, y el título se queda con más de 285 px' },
  { fichero: 'public/dashboard/css/styles.css', de: '.detail-page--trabajo .detail-head > .detail-head-izq { flex: 99 1 18rem; }', a: '.detail-page--trabajo .detail-head > .detail-head-izq { flex: 99 1 8rem; }', cae: 'SCRUM-1762av ① · de 721 a 1200 las acciones van en su fila, y el título se queda con más de 285 px' },
  { fichero: 'public/dashboard/css/styles.css', de: '.detail-page--trabajo .detail-head > .detail-head-dinero ~ .detail-head-acciones { flex: 1 0 100%; }', a: '.detail-page--trabajo .detail-head > .detail-head-dinero ~ .detail-head-acciones { flex: 0 1 auto; }', cae: 'SCRUM-1762av ① · de 721 a 1200 las acciones van en su fila, y el título se queda con más de 285 px' },
  { fichero: 'public/dashboard/css/styles.css', de: '.detail-page--trabajo .detail-head-acciones > .btn-primary[data-accion="cta"] { max-width: calc(100% - 9rem); padding-block: 6px; white-space: normal; overflow-wrap: anywhere; line-height: 1.2; }', a: '.detail-page--trabajo .detail-head-acciones > .btn-primary[data-accion="cta"] { max-width: calc(100% - 9rem); padding-block: 6px; overflow-wrap: anywhere; line-height: 1.2; }', cae: 'SCRUM-1762av ② · de 721 a 1200 el botón de cobrar parte en líneas y deja sitio a los de su fila' },
  { fichero: 'public/dashboard/css/styles.css', de: '.detail-page--trabajo .detail-head-acciones > .btn-primary[data-accion="cta"] { max-width: calc(100% - 9rem); padding-block: 6px; white-space: normal; overflow-wrap: anywhere; line-height: 1.2; }', a: '.detail-page--trabajo .detail-head-acciones > .btn-primary[data-accion="cta"] { max-width: calc(100% - 9rem); padding-block: 6px; white-space: normal; line-height: 1.2; }', cae: 'SCRUM-1762av ② · de 721 a 1200 el botón de cobrar parte en líneas y deja sitio a los de su fila' },
  { fichero: 'public/dashboard/css/styles.css', de: '.detail-page--trabajo .detail-head-acciones > .btn-primary[data-accion="cta"] { max-width: calc(100% - 9rem); padding-block: 6px; white-space: normal; overflow-wrap: anywhere; line-height: 1.2; }', a: '.detail-page--trabajo .detail-head-acciones > .btn-primary[data-accion="cta"] { max-width: 100%; padding-block: 6px; white-space: normal; overflow-wrap: anywhere; line-height: 1.2; }', cae: 'SCRUM-1762av ② · de 721 a 1200 el botón de cobrar parte en líneas y deja sitio a los de su fila' },
  { fichero: 'public/dashboard/css/styles.css', de: '.detail-page--trabajo .detail-head > .detail-head-acciones { max-width: 40rem; }', a: '.detail-page--trabajo .detail-head > .detail-head-acciones { max-width: 80rem; }', cae: 'SCRUM-1762av ③ · desde 1201 el botón largo baja por debajo del título, y con «Anticipo» no cambia nada' },
  { fichero: 'public/dashboard/css/styles.css', de: '.detail-page--trabajo .detail-head > .detail-head-acciones { max-width: 40rem; }', a: '.detail-page--trabajo .detail-head > .detail-head-acciones { max-width: 36rem; }', cae: 'SCRUM-1762av ③ · desde 1201 el botón largo baja por debajo del título, y con «Anticipo» no cambia nada' },
  { fichero: 'public/dashboard/css/styles.css', de: '.detail-page--trabajo .detail-head > .detail-head-acciones::before { content: ""; flex: none; width: 0; height: 36px; margin-right: -8px; }', a: '.detail-page--trabajo .detail-head > .detail-head-acciones::before { flex: none; width: 0; height: 36px; margin-right: -8px; }', cae: 'SCRUM-1762av ③ · desde 1201 el botón largo baja por debajo del título, y con «Anticipo» no cambia nada' },
  { fichero: 'public/dashboard/css/styles.css', de: '.detail-page--trabajo .detail-head > .detail-head-acciones::before { content: ""; flex: none; width: 0; height: 36px; margin-right: -8px; }', a: '.detail-page--trabajo .detail-head > .detail-head-acciones::before { content: ""; flex: none; width: 0; height: 36px; }', cae: 'SCRUM-1762av ③ · desde 1201 el botón largo baja por debajo del título, y con «Anticipo» no cambia nada' },
  { fichero: 'public/dashboard/css/styles.css', de: '@media (min-width: 721px) and (max-width: 1200px) {\n  .detail-page--trabajo .detail-head { display: flex;', a: '@media (max-width: 1200px) {\n  .detail-page--trabajo .detail-head { display: flex;', cae: 'SCRUM-1762av ④ · hasta 720 la cabecera es la de antes' },
];

// ── Las hojas del panel, como las resuelve un navegador para UN nodo ────────────────────────────────────────────────────────────────
const LAS_REGLAS = hojasDelDashboard(RAIZ).flatMap((f) => parsearReglas(fs.readFileSync(f, 'utf8')));
assert.ok(LAS_REGLAS.length > 1000, `🔴 CIEGO: sólo leo ${LAS_REGLAS.length} reglas en las hojas del panel`);
/** Sólo anchos: lo demás (impresión, movimiento, puntero) no decide aquí y se da por no cumplido. */
const cumple = (media, ancho) => media.every((m) => /\(/.test(m) && [...m.matchAll(/\(([^)]*)\)/g)].every(([, c]) => {
  const x = /^(min|max)-width:\s*([\d.]+)px$/.exec(c.trim());
  return !!x && (x[1] === 'min' ? ancho >= +x[2] : ancho <= +x[2]);
}));
const atributo = (n, a) => { const d = a.startsWith('data-') && n.dataset ? n.dataset[a.slice(5).replace(/-(\w)/g, (_, l) => l.toUpperCase())] : undefined; return d ?? (n.getAttribute ? n.getAttribute(a) : null); };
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
    if (p[i - 1] === '~') { const h = nodo._padre ? nodo._padre.hijos : []; return h.slice(0, h.indexOf(nodo)).some((x) => desde(x, i - 2)); }
    for (let x = nodo._padre; x; x = x._padre) if (desde(x, i - 1)) return true;
    return false;
  };
  return desde(n, p.length - 1);
}
const peso = (s) => (s.match(/#[\w-]+/g) || []).length * 1e4 + (s.match(/\.[\w-]+|\[[^\]]*\]|:(?!not\()[\w-]+/g) || []).length * 100 + (s.match(/(^|[\s>(])[a-z][\w-]*/gi) || []).length;
/** Lo que gana para `n` a ese ancho, propiedad a propiedad. Con `pseudo` (`::before`), lo que gana para el suyo. */
function estilo(n, ancho, pseudo = '') {
  const gana = {};
  for (const r of LAS_REGLAS) {
    if (!cumple(r.medias, ancho)) continue;
    const pesos = r.selectores.filter((s) => s.endsWith(pseudo)).map((s) => s.slice(0, s.length - pseudo.length)).filter((s) => casa(n, s)).map(peso);
    if (!pesos.length) continue;
    for (const [p, crudo] of r.decls) {
      const fuerza = Math.max(...pesos) + (/!important/.test(crudo) ? 1e8 : 0);
      if (!gana[p] || fuerza >= gana[p].fuerza) gana[p] = { valor: crudo.replace(/\s*!important/, ''), fuerza };
    }
  }
  return Object.fromEntries(Object.entries(gana).map(([p, x]) => [p, x.valor]));
}

// ── La ficha del trabajo ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────
const TRAMO = { label: 'Señal para reservar los materiales y empezar la obra', amount: 12345.67, currency: 'EUR' };
const CLIENTE = { id: 5, name: 'Ana', phone: '34000000001', mobile: null };
const TRABAJO = { id: 42, status: 'terminado', createdAt: '2026-09-01T09:00:00Z', titulo: 'ZZ baño', customer: CLIENTE, asignados: [], operario: null, gastos: [], notes: '',
  albaranes: [], partes: [], invoices: [], quote: null, direccion: null, totalAceptado: 24691.34, totalCobrado: 0, tipoOperacion: 'OPERACIONES_SUELTAS',
  remaining: { amount: 24691.34, currency: 'EUR' }, pendingStagesCount: 2, nextStage: TRAMO, hasCustomPlan: true };

const pieza = (n, clase) => { const x = todos(n).find((k) => String(k.className || '').split(/\s+/).includes(clase)); assert.ok(x, `SUELO: la ficha no pinta .${clase}`); return x; };
async function cabecera() {
  const b = cargarDashboard(RAIZ);
  b.ctx.apiRequest = async (u) => (/\/admin\/jobs\/42$/.test(String(u)) ? structuredClone(TRABAJO) : /partes/.test(u) ? { partes: [] } : /merchant|\/me$/.test(u) ? { name: 'Taller' } : []);
  b.ctx.appUserRole = 'admin';
  b.ctx.appModoEmision = 'fiscal';
  b.ctx.showToast = () => {};
  const r = await pintarVista(b, 'renderJobDetailView', 42);
  assert.equal(r.error, null, `SUELO: la ficha no monta (${r.error && r.error.message})`);
  const head = pieza(r.contenedor, 'detail-head');
  const p = { head, izq: pieza(head, 'detail-head-izq'), dinero: pieza(head, 'detail-head-dinero'), acciones: pieza(head, 'detail-head-acciones') };
  p.cta = p.acciones.hijos[0];
  assert.match(String(p.cta.textContent), /Cobrar siguiente tramo: Señal .* \(12\.345,67\s€\)$/, 'SUELO: el botón de cobrar no es el primero de las acciones');
  assert.ok(p.dinero._padre === head && p.acciones._padre === head && p.izq._padre === head, 'SUELO: las tres piezas no son hermanas');
  return p;
}
const rem = (x) => { const m = /^([\d.]+)rem$/.exec(String(x)); return m ? +m[1] * 16 : NaN; };
/** Lo que mide la cabecera por dentro, medido en Chromium: hasta 768 se van 24 px de márgenes; desde 769, 296 con el menú. */
const dentro = (ancho) => ancho - (ancho <= 768 ? 24 : 296);

test('SCRUM-1762av ① · de 721 a 1200 las acciones van en su fila, y el título se queda con más de 285 px', async () => {
  const p = await cabecera();
  for (const ancho of [721, 800, 900, 1001, 1024, 1100, 1200]) {
    const h = estilo(p.head, ancho);
    assert.deepEqual([h.display, h['flex-wrap'], h.gap], ['flex', 'wrap', '12px 24px'], `🔴 a ${ancho} px la cabecera no salta de fila`);
    assert.equal(estilo(p.acciones, ancho).flex, '1 0 100%', `🔴 a ${ancho} px las acciones le quitan el sitio al título`);
    const [titulo, dinero] = [p.izq, p.dinero].map((n) => rem(String(estilo(n, ancho).flex).split(' ')[2]));
    const juntos = titulo + 24 + dinero <= dentro(ancho);
    assert.ok((juntos ? dentro(ancho) - 24 - dinero : dentro(ancho)) >= 285 && titulo >= 285, `🔴 a ${ancho} px el título se queda en nada`);
  }
});

test('SCRUM-1762av ② · de 721 a 1200 el botón de cobrar parte en líneas y deja sitio a los de su fila', async () => {
  const p = await cabecera();
  for (const ancho of [721, 800, 1001, 1200]) {
    const e = estilo(p.cta, ancho);
    assert.deepEqual([e['white-space'], e['overflow-wrap'], e['max-width']], ['normal', 'anywhere', 'calc(100% - 9rem)'], `🔴 a ${ancho} px`);
  }
});

test('SCRUM-1762av ③ · desde 1201 el botón largo baja por debajo del título, y con «Anticipo» no cambia nada', async () => {
  const p = await cabecera();
  for (const ancho of [1201, 1280, 1440]) {
    const tope = rem(estilo(p.acciones, ancho)['max-width']);
    // Medido: con «Anticipo (12.345,67 €)» la fila de acciones ocupa 604 px. Si no le caben, el escritorio de siempre cambia.
    assert.ok(tope >= 604, `🔴 a ${ancho} px «Anticipo» ya no cabe en su fila`);
    assert.ok(dentro(ancho) - 24 - tope >= 240, `🔴 a ${ancho} px el título se queda en nada`);
    const hueco = estilo(p.acciones, ancho, '::before');
    assert.deepEqual([hueco.content, hueco.width, hueco['margin-right'], estilo(p.acciones, ancho).gap], ['""', '0', '-8px', '8px'], '🔴 el hueco no empuja al botón largo por debajo del título, o mueve al que cabe');
    assert.ok(parseFloat(hueco.height) <= parseFloat(estilo(p.cta, ancho)['min-height']), '🔴 el hueco hace más alta la fila de siempre');
  }
});

test('SCRUM-1762av ④ · hasta 720 la cabecera es la de antes', async () => {
  const p = await cabecera();
  for (const ancho of [360, 390, 430, 720]) {
    assert.deepEqual([estilo(p.izq, ancho).flex, estilo(p.dinero, ancho).flex, estilo(p.acciones, ancho).flex, estilo(p.acciones, ancho)['max-width'], estilo(p.acciones, ancho, '::before').content, estilo(p.cta, ancho)['max-width']],
      ['1 1 auto', '1 1 100%', undefined, undefined, undefined, '100%'], `🔴 a ${ancho} px`);
  }
});
