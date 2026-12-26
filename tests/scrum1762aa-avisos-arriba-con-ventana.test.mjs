// SCRUM-1762aa · con una ventana abierta, el aviso flotante sale arriba y por delante de ella; sin ventana, donde siempre.
//
// Iba en la capa 400 y las ventanas en la 500: «Elige fecha y hora primero.» salía detrás y no se veía. Subirlo de capa sin moverlo se
// comía el clic de «Enviar por WhatsApp». Lo que se ve y lo que tapa está medido en navegador, en docs/master/SCRUM-1762.md.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { leerFuente } from './_guard-texto.mjs';
import { cargarDashboard } from './_banco-vistas.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');
const CSS = leerFuente(path.join(RAIZ, 'public/dashboard/css/styles.css'), { ancla: '.modal-overlay' });

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/api.js', de: '  colocarPila(pila);\n', a: '', cae: 'SCRUM-1762aa ①' },
  { fichero: 'public/dashboard/js/api.js', de: ", #home-prefs-backdrop')]", a: "')]", cae: 'SCRUM-1762aa ①' },
  { fichero: 'public/dashboard/js/api.js', de: "some((v) => v.style.display !== 'none')", a: 'some(() => true)', cae: 'SCRUM-1762aa ①' },
  { fichero: 'public/dashboard/js/api.js', de: 'if (pila.children.length) colocarPila(pila);', a: 'void 0;', cae: 'SCRUM-1762aa ②' },
  { fichero: 'public/dashboard/js/api.js', de: '.observe(document.body, { childList: true });', a: ';', cae: 'SCRUM-1762aa ②' },
  { fichero: 'public/dashboard/css/styles.css', de: 'bottom: auto !important; z-index: 510 !important; }', a: 'bottom: auto !important; z-index: 400 !important; }', cae: 'SCRUM-1762aa ③' },
  { fichero: 'public/dashboard/css/styles.css', de: 'bottom: auto !important; z-index: 510 !important; }', a: 'z-index: 510 !important; }', cae: 'SCRUM-1762aa ③' },
];

function montar() {
  const b = cargarDashboard(RAIZ);
  const doc = b.ctx.document;
  const p = { cambiaElBody: null };
  // El banco no trae MutationObserver: se le pone uno que se dispara a mano.
  b.ctx.MutationObserver = class {
    constructor(f) { this.f = f; }
    observe(nodo, que) { if (nodo === doc.body && que.childList) p.cambiaElBody = this.f; }
  };
  p.ventana = (pon) => { const v = b.mk('div'); pon(v); doc.body.appendChild(v); return v; };
  p.avisar = (t) => b.ctx.showToast(t, 'error');
  p.pila = () => doc.getElementById('yaqu-toasts');
  p.arriba = () => p.pila().classList.contains('sobre-ventana');
  return p;
}
const modal = (v) => { v.className = 'modal-overlay'; };

test('SCRUM-1762aa ① · arriba con una ventana abierta, «Personalizar Inicio» incluida; abajo sin ella o si está escondida', () => {
  const casos = [
    ['sin ventana', null, false],
    ['ventana', modal, true],
    ['Personalizar Inicio', (v) => { v.id = 'home-prefs-backdrop'; }, true],
    ['ventana escondida', (v) => { modal(v); v.style.display = 'none'; }, false],
  ];
  for (const [que, pon, arriba] of casos) {
    const p = montar();
    if (pon) p.ventana(pon);
    p.avisar('Elige fecha y hora primero.');
    assert.equal(p.pila().hijos.length, 1, `🔴 CIEGO: ${que}: no ha salido el aviso`);
    assert.equal(p.arriba(), arriba, `🔴 ${que}: ${arriba ? 'el aviso queda detrás o encima de los botones' : 'el aviso se ha ido de su sitio'}`);
  }
});

test('SCRUM-1762aa ② · el aviso ya puesto sube al abrirse una ventana, y baja al cerrarse: no se queda sobre la cabecera', () => {
  const p = montar();
  p.avisar('No se pudo guardar');
  assert.equal(p.arriba(), false);
  assert.equal(typeof p.cambiaElBody, 'function', '🔴 nadie mira si se abre o se cierra una ventana');
  const v = p.ventana(modal);
  p.cambiaElBody();
  assert.equal(p.arriba(), true, '🔴 el aviso que ya estaba queda detrás');
  v.remove();
  p.cambiaElBody();
  assert.equal(p.arriba(), false, '🔴 la ventana se ha ido y el aviso sigue tapando la cabecera');
});

test('SCRUM-1762aa ③ · la hoja lo pone arriba y por delante de las ventanas', () => {
  const regla = CSS.split('\n').find((l) => l.startsWith('#yaqu-toasts.sobre-ventana {'));
  assert.ok(regla, '🔴 la clase no hace nada');
  assert.match(regla, /top: calc\(8px/);
  assert.match(regla, /bottom: auto !important/, '🔴 su `bottom` va en línea: sin esto se estira de arriba abajo');
  const ventanas = Number(CSS.match(/\n\.modal-overlay \{ z-index: (\d+); \}/)?.[1]);
  assert.ok(ventanas > 0, '🔴 CIEGO: no encuentro la capa de las ventanas');
  assert.ok(Number(regla.match(/z-index: (\d+) !important/)?.[1]) > ventanas, '🔴 el aviso sale detrás de la ventana');
});
