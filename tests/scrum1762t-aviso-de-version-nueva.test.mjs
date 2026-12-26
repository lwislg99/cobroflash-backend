// SCRUM-1762t · «HAY UNA VERSIÓN NUEVA DE YAQU» CABE ENTERO. A 390 px era un óvalo que cortaba su propio texto.
//
// La geometría se midió en navegador a 320, 390, 768 y 1280 (`docs/master/SCRUM-1762.md`). Aquí se corre el
// `checkAppVersion` del producto y se fija lo que la sostiene en `styles.css`: sitio, hueco, botón y sin estilos en línea.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { cargarDashboard } from './_banco-vistas.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');
const CSS = fs.readFileSync(path.join(RAIZ, 'public', 'dashboard', 'css', 'styles.css'), 'utf8');

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/app.js', de: "toast.className = 'aviso-version';", a: "toast.style.cssText = 'left:50%;transform:translateX(-50%)';",
    cae: 'el aviso sale con su texto y su botón, sin estilos en línea' },
  { fichero: 'public/dashboard/js/app.js', de: "btn.className = 'aviso-version__recargar';", a: '',
    cae: 'el aviso sale con su texto y su botón, sin estilos en línea' },
  { fichero: 'public/dashboard/css/styles.css', de: 'position: fixed; left: 16px; right: 16px; bottom: calc(90px', a: 'position: fixed; left: 50%; right: auto; bottom: calc(90px',
    cae: 'tiene la pantalla entera menos 16 px por lado' },
  { fichero: 'public/dashboard/css/styles.css', de: 'right: 16px; bottom: calc(90px + env(safe-area-inset-bottom)); z-index: 400;', a: 'right: 16px; bottom: 20px; z-index: 400;',
    cae: 'por encima de la barra de abajo' },
  { fichero: 'public/dashboard/css/styles.css', de: '.aviso-version__recargar { min-height: 44px; }', a: '.aviso-version__recargar { min-height: 30px; }',
    cae: 'el botón mide 44 px en móvil' },
  { fichero: 'public/dashboard/css/styles.css', de: 'body:has(.aviso-version) .view-container { padding-bottom: calc(192px', a: 'body:has(.aviso-version) .view-container { padding-bottom: calc(88px',
    cae: 'por encima de la barra de abajo' },
];

// Los comentarios no estorban: un selector se busca pegado a la llave o al cierre de lo anterior.
/** Lo que declara `selector`, suelto y dentro de `@media (max-width: 768px)`. */
const reglas = (selector) => [...CSS.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => m[1].split('*/').at(-1).trim() === selector).map((m) => m[2]);
const px = (texto, prop) => { const m = new RegExp(`(?:^|[;\\s])${prop}:\\s*(?:calc\\()?(\\d+)px`).exec(texto); return m ? Number(m[1]) : null; };

test('SCRUM-1762t · 🔴 el aviso sale con su texto y su botón, sin estilos en línea; y con la misma versión no sale', async () => {
  const b = cargarDashboard(RAIZ, {});
  const puestos = [];
  b.ctx.document.body.appendChild = (n) => { puestos.push(n); return n; };
  let version = 'uno';
  b.ctx.fetch = async () => ({ ok: true, json: async () => ({ version }) });
  await b.ctx.checkAppVersion(); await b.ctx.checkAppVersion();
  assert.equal(puestos.length, 0, 'CONTROL: con la misma versión no hay aviso');
  version = 'dos';
  await b.ctx.checkAppVersion(); await b.ctx.checkAppVersion();
  assert.equal(puestos.length, 1, 'sale una vez');
  const [aviso] = puestos; const [texto, boton] = aviso.children;
  assert.deepEqual([aviso.id, aviso.className, texto.textContent, boton.textContent, boton.className],
    ['yaqu-version-toast', 'aviso-version', 'Hay una versión nueva de YaQu. Recarga para actualizar.', 'Recargar', 'aviso-version__recargar']);
  for (const n of [aviso, texto, boton]) assert.equal(n.style.cssText || '', '', '🔴 estilo en línea');
});

test('SCRUM-1762t · 🔴 tiene la pantalla entera menos 16 px por lado, y no es una píldora', () => {
  const [r] = reglas('.aviso-version');
  assert.ok(r, '🔴 CIEGO: no encuentro `.aviso-version`');
  assert.deepEqual([px(r, 'left'), px(r, 'right')], [16, 16], '🔴 con `left: 50%` el navegador solo le da media pantalla');
  assert.match(r, /border-radius: var\(--r-lg\)/, '🔴 con una píldora la curva se come las esquinas del texto');
});

test('SCRUM-1762t · 🔴 va por encima de la barra de abajo y del «?», y lo último de la página se puede subir por encima de él', () => {
  const [aviso] = reglas('.aviso-version');
  const abajo = px(aviso, 'bottom');
  assert.ok(abajo >= 20 + 48, `🔴 a ${abajo} px tapa el «?» de ayuda`);
  assert.match(aviso, /bottom: calc\([^;]*safe-area-inset-bottom/, '🔴 sin la muesca del móvil pisa la barra de Gastos');
  const [hueco] = reglas('body:has(.aviso-version) .view-container');
  assert.ok(px(hueco, 'padding-bottom') >= abajo + 87, '🔴 el último botón de la página se queda debajo del aviso (87 px de alto a 320)');
});

test('SCRUM-1762t · 🔴 el botón mide 44 px en móvil y 36 en escritorio', () => {
  assert.deepEqual(reglas('.aviso-version__recargar').map((r) => px(r, 'min-height')), [36, 44]);
  assert.match(CSS, /@media \(max-width: 768px\) \{\s*\.aviso-version__recargar \{/);
});
