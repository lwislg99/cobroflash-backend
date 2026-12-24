// SCRUM-1637g · «Top clientes» y «Top servicios» siguen en rejilla con datos, y la barra de cada servicio no lleva estilo
// en línea.
//
// La rejilla iba en el `style` del bloque y `applyHomePrefs` la borraba al vaciar `display`: se veía mientras cargaba y
// luego una tarjeta debajo de otra. Ahora la pone la hoja. El ancho de la barra es un atributo del SVG, que la política
// CSP estricta sí deja pintar. Lo que mide el navegador (una o dos columnas, píxeles) está en `docs/master/SCRUM-1637.md`.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { leerFuente } from './_guard-texto.mjs';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');
const JS = fs.readFileSync(path.join(RAIZ, 'public/dashboard/js/homeView.js'), 'utf8');
const CSS = leerFuente(path.join(RAIZ, 'public/dashboard/css/styles.css'), { ancla: '#top-grids' });

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/css/styles.css', de: '#top-grids { display: grid; ', a: '#top-grids { ', cae: 'SCRUM-1637g ①' },
  { fichero: 'public/dashboard/css/styles.css', de: 'minmax(280px, 1fr)); gap: 14px; margin-top: 24px;', a: 'minmax(480px, 1fr)); gap: 14px; margin-top: 24px;', cae: 'SCRUM-1637g ①' },
  { fichero: 'public/dashboard/js/homeView.js', de: "el.style.display = prefs && prefs[k] === false ? 'none' : '';", a: "el.style.display = prefs && prefs[k] === false ? 'none' : 'block';", cae: 'SCRUM-1637g ②' },
  { fichero: 'public/dashboard/js/homeView.js', de: "el.style.display = prefs && prefs[k] === false ? 'none' : '';", a: "if (prefs && prefs[k] === false) el.style.display = 'none';", cae: 'SCRUM-1637g ②' },
  { fichero: 'public/dashboard/js/homeView.js', de: '<div id="top-grids" data-home-block="tops">', a: '<div id="top-grids">', cae: 'SCRUM-1637g ②' },
  { fichero: 'public/dashboard/js/homeView.js', de: '<rect width="${Math.round(s.count/max*100)}%"', a: '<rect width="${s.count}%"', cae: 'SCRUM-1637g ③' },
  { fichero: 'public/dashboard/js/homeView.js', de: '<rect width="${Math.round(s.count/max*100)}%"', a: '<rect style="width:${Math.round(s.count/max*100)}%"', cae: 'SCRUM-1637g ③' },
  { fichero: 'public/dashboard/js/homeView.js', de: '<svg class="top-servicio-barra" aria-hidden="true"', a: '<svg class="top-servicio-barra"', cae: 'SCRUM-1637g ③' },
  { fichero: 'public/dashboard/css/styles.css', de: '.top-servicio-barra > rect { fill: var(--green-500); }', a: '', cae: 'SCRUM-1637g ④' },
  { fichero: 'public/dashboard/css/styles.css', de: '.top-servicio-barra { display: block; width: 100%; ', a: '.top-servicio-barra { ', cae: 'SCRUM-1637g ④' },
];

const regla = (selector) => [...CSS.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => m[1].trim() === selector).map((m) => m[2].trim());

const SERVICIOS = [{ name: 'Caldera', count: 8 }, { name: 'Radiador', count: 3 }, { name: 'Purgado', count: 1 }];
const METRICAS = { onboarding: {}, sparkline: [], weekly: {}, topCustomers: [{ name: 'Cliente de muestra', invoices: 2, total: 50 }], topServices: SERVICIOS, recentActivity: [] };
async function inicio(homePrefs) {
  const datos = (u) => (String(u).includes('/admin/merchant') ? { id: 1, name: 'Negocio de muestra', homePrefs }
    : String(u).includes('/admin/metrics/home') ? METRICAS : []);
  const banco = cargarDashboard(RAIZ, { datos, rol: 'admin' });
  const r = await pintarVista(banco, 'renderHomeView');
  for (let n = 0; n < 6; n++) await new Promise((res) => setImmediate(res));
  assert.equal(r.error, null, `🔴 NO PUDE MIRAR: Inicio no se monta: ${r.error && r.error.message}`);
  const nodos = todos(r.contenedor);
  const tops = nodos.find((n) => n.id === 'top-grids');
  assert.ok(tops, '🔴 CIEGO: el Inicio no pinta el bloque de los Top');
  return { banco, nodos, tops };
}

test('SCRUM-1637g ① · la rejilla de los Top la pone la hoja, sin depender de una clase de quita y pon', () => {
  assert.deepEqual(regla('#top-grids'), ['display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 14px; margin-top: 24px;'],
    '🔴 sin `display: grid` en su regla, las dos tarjetas quedan una debajo de otra también en el ordenador');
});

test('SCRUM-1637g ② · con datos sigue en rejilla; «Personalizar» lo oculta y lo devuelve', async () => {
  const { banco, tops } = await inicio(null);
  assert.equal(tops.style.display, '', '🔴 un `display` en línea tapa la rejilla de la hoja');
  banco.ctx.applyHomePrefs({ tops: false });
  assert.equal(tops.style.display, 'none', '🔴 quitar «Top clientes y servicios» ya no lo oculta');
  banco.ctx.applyHomePrefs({ tops: true });
  assert.equal(tops.style.display, '', '🔴 al volver a enseñarlo no recupera la rejilla');
  assert.equal((await inicio({ tops: false })).tops.style.display, 'none', '🔴 la preferencia guardada no se respeta al abrir');
});

test('SCRUM-1637g ③ · cada barra mide su parte del servicio más hecho, en un atributo del SVG', async () => {
  const { nodos } = await inicio(null);
  const barras = nodos.filter((n) => n.tagName && n.tagName.toLowerCase() === 'rect' && n.parentNode && /top-servicio-barra/.test(n.parentNode.className || n.parentNode.getAttribute('class') || ''));
  assert.deepEqual(barras.map((b) => b.getAttribute('width')), ['100%', '38%', '13%'], '🔴 la barra no dice lo que dice la cifra de al lado');
  for (const b of barras) assert.equal(b.parentNode.getAttribute('aria-hidden'), 'true', '🔴 la barra repite la cifra: el lector de pantalla no debe oírla');
  assert.equal(JS.includes('style="'), false, '🔴 un estilo en línea no se pinta con la política estricta');
});

test('SCRUM-1637g ④ · la barra conserva su aspecto: 4 px, verde sobre gris, a todo el ancho', () => {
  assert.deepEqual(regla('.top-servicio-barra'), ['display: block; width: 100%; background: var(--neutral-100); border-radius: var(--radius-full); height: 4px; overflow: hidden;']);
  assert.deepEqual(regla('.top-servicio-barra > rect'), ['fill: var(--green-500);'], '🔴 sin relleno propio, un <rect> sale negro');
});
