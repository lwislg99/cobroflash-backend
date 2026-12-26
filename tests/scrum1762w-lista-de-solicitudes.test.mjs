// SCRUM-1762w · la lista de Solicitudes, en el lenguaje de la de Presupuestos (SCRUM-1762p): sin estilos en línea, el error se
// anuncia, los iconos son de la casa, el contacto no arrastra un « · » suelto, y el gris de los datos se lee.
//
// Las medidas en pantalla están en docs/master/SCRUM-1762.md.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { leerFuente } from './_guard-texto.mjs';
import { cargarDashboard, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');
const JS = leerFuente(path.join(RAIZ, 'public/dashboard/js/quoteRequestsView.js'), { ancla: 'renderQuoteRequestsView' });
const CSS = leerFuente(path.join(RAIZ, 'public/dashboard/css/styles.css'), { ancla: '.sol-titulo' });

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/quoteRequestsView.js', de: "  listWrap.className = 'sol-tarjetas';", a: "  listWrap.style.cssText = 'display:flex';", cae: 'SCRUM-1762w · solicitudes ①' },
  { fichero: 'public/dashboard/js/quoteRequestsView.js', de: "[req.customer?.email, req.customer?.phone].filter(Boolean).map(escReq).join(' · ')", a: "escReq(req.customer?.email || '') + ' · ' + escReq(req.customer?.phone || '')", cae: 'SCRUM-1762w · solicitudes ②' },
  { fichero: 'public/dashboard/js/quoteRequestsView.js', de: '.filter(Boolean).map(escReq)', a: '.filter(Boolean)', cae: 'SCRUM-1762w · solicitudes ②' },
  { fichero: 'public/dashboard/js/quoteRequestsView.js', de: '<p class="alert error sol-error" role="alert">', a: '<p class="sol-error">', cae: 'SCRUM-1762w · solicitudes ③' },
  { fichero: 'public/dashboard/js/quoteRequestsView.js', de: '  alertEl.hidden = true;\n', a: '', cae: 'SCRUM-1762w · solicitudes ③' },
  { fichero: 'public/dashboard/js/quoteRequestsView.js', de: '<div class="empty-state-icon con-icono con-icono--solicitud"></div>', a: '<div class="empty-state-icon">📋</div>', cae: 'SCRUM-1762w · solicitudes ④' },
  { fichero: 'public/dashboard/css/styles.css', de: '.con-icono--foto { --icono-menu:', a: '.con-icono--camara { --icono-menu:', cae: 'SCRUM-1762w · solicitudes ④' },
  { fichero: 'public/dashboard/css/styles.css', de: '.sol-fotos-rotulo, .empty-state-desc) { color: var(--muted); }', a: '.sol-fotos-rotulo, .empty-state-desc) { color: var(--neutral-400); }', cae: 'SCRUM-1762w · solicitudes ⑤' },
  { fichero: 'public/dashboard/css/styles.css', de: '.solicitudes-cabecera-acciones > .input { width: auto; min-height: 44px; }', a: '.solicitudes-cabecera-acciones > .input { width: auto; }', cae: 'SCRUM-1762w · solicitudes ⑤' },
  { fichero: 'public/dashboard/js/quoteRequestsView.js', de: "  filterSel.className = 'input';\n", a: '', cae: 'SCRUM-1762w · solicitudes ⑤' },
];

const base = { status: 'pending', createdAt: '2026-12-01T10:00:00Z', description: 'Cambiar dos enchufes.', attachments: [] };
const LISTA = [
  { ...base, id: 1, customer: { name: 'Marta Ejemplo', email: 'marta@ejemplo.es', phone: '+34012345678' } },
  { ...base, id: 2, customer: { name: 'Bar La Esquina', phone: '+34012345679' } },
  { ...base, id: 3, customer: { name: 'Ana Prueba', email: 'a<b>@ejemplo.es' } },
  { ...base, id: 4, customer: null },
];

async function montar(lista) {
  const b = cargarDashboard(RAIZ);
  b.ctx.appUserRole = 'admin';
  b.ctx.apiRequest = async () => lista();
  const c = b.mk('div');
  b.ctx.document.body.appendChild(c);
  b.ctx.renderQuoteRequestsView(c);
  await new Promise((r) => setTimeout(r, 30));
  const con = (clase, raiz = c) => todos(raiz).filter((n) => String(n.className || '').split(/\s+/).includes(clase));
  return { c, con };
}

test('SCRUM-1762w · solicitudes ① · la lista no pone un solo estilo en línea', () => {
  assert.deepEqual(JS.match(/style\s*=\s*\\?["']|\.style\b/g) || [], [], '🔴 estilo en línea: va en styles.css');
});

test('SCRUM-1762w · solicitudes ② · el contacto une lo que hay, sin separador suelto y sin meter marcado', () => {
  const plantilla = JS.match(/<div[^>]*class="sol-contacto"[^>]*>\$\{(.+?)\}<\/div>/)?.[1];
  assert.ok(plantilla, '🔴 CIEGO: no encuentro el renglón del contacto');
  const esc = JS.match(/function escReq\(str\) \{[\s\S]*?\n\}/)?.[0];
  assert.ok(esc, '🔴 CIEGO: no encuentro escReq');
  const pintar = new Function('req', `${esc}; return ${plantilla};`);
  assert.deepEqual(LISTA.map(pintar), ['marta@ejemplo.es · +34012345678', '+34012345679', 'a&lt;b&gt;@ejemplo.es', '']);
});

test('SCRUM-1762w · solicitudes ③ · el error se ve como error y se anuncia; sin aviso no hay caja', async () => {
  const mal = await montar(() => { throw new Error('sin red'); });
  const caja = mal.con('sol-error')[0];
  assert.ok(caja, '🔴 CIEGO: no se ha pintado el error');
  assert.equal(caja.getAttribute('role'), 'alert', '🔴 el error no se anuncia');
  assert.match(caja.className, /\balert error\b/, '🔴 el error es una línea suelta de texto pequeño');
  const bien = await montar(() => LISTA);
  assert.equal(todos(bien.c).filter((n) => n.getAttribute && n.getAttribute('data-solicitud')).length, 4, '🔴 CIEGO: no se han pintado las cuatro');
  assert.deepEqual(bien.con('alert').map((n) => n.hidden), [true], '🔴 una caja de aviso vacía');
});

test('SCRUM-1762w · solicitudes ④ · los iconos son del juego de la casa y tienen dibujo', () => {
  assert.deepEqual(JS.match(/>(?:📋|📎)/gu) || [], [], '🔴 un emoji hace de icono');
  const iconos = [...new Set(JS.match(/con-icono--[\w-]+/g) || [])];
  assert.deepEqual(iconos.sort(), ['con-icono--foto', 'con-icono--solicitud']);
  assert.deepEqual(iconos.filter((c) => !CSS.includes(`.${c} {`)), [], '🔴 un icono sin dibujo: se ve un cuadro negro');
});

test('SCRUM-1762w · solicitudes ⑤ · el filtro mide 44 px y el gris de los datos llega al contraste mínimo', () => {
  assert.ok(JS.includes("filterSel.className = 'input';"), '🔴 el filtro ya no lleva el control de la casa');
  assert.match(CSS, /\[data-lista="solicitudes"\] \.solicitudes-cabecera-acciones > \.input \{ width: auto; min-height: 44px; \}/);
  const gris = CSS.match(/\[data-lista="solicitudes"\] :is\(([^)]*)\) \{ color: var\(--muted\); \}/)?.[1] || '';
  for (const c of ['.sol-subtitulo', '.sol-contacto', '.sol-fecha', '.sol-fotos-rotulo']) assert.ok(gris.includes(c), `🔴 ${c} vuelve al gris claro`);
  assert.ok(JS.includes("setAttribute('data-lista', 'solicitudes')"), '🔴 sin el gancho, ninguna de estas reglas se aplica');
});
