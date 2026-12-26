// SCRUM-1762v · «VERLA» ABRE LA FOTO RECIÉN ELEGIDA, Y EL CLIENTE DEL PRESUPUESTO SE LEE ENTERO.
//
// ① En «Nuevo gasto», «Verla» hacía `window.open('data:…')`, que ningún navegador abre como página: no pasaba nada.
// ② En la ficha del presupuesto, un nombre o un correo largo se cortaba por la derecha.
// Las dos se midieron en navegador a 390, 768 y 1280 (`docs/master/SCRUM-1762.md`). Aquí se corre el alta del producto
// y se fija en `styles.css` lo que hace partir el texto.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { leerFuente } from './_guard-texto.mjs';
import { cargarDashboard, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');
const FOTO = 'data:image/jpeg;base64,/9j/4AAQ';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/expensesView.js', de: "if (previewEsDeUnaFotoNueva) window.abrirVisorDeFotos([{ id: 'nueva', url: preview.src }], 0, btnVerla);\n      else ", a: '',
    cae: 'la foto recién elegida se ve en el visor' },
  { fichero: 'public/dashboard/js/expensesView.js', de: 'if (previewEsDeUnaFotoNueva) window.abrirVisorDeFotos(', a: 'if (preview.src) window.abrirVisorDeFotos(',
    cae: 'la foto ya guardada se abre como siempre' },
  { fichero: 'public/dashboard/js/expensesView.js', de: "preview.addEventListener('error', () => { if (previewEsDeUnaFotoNueva) btnVerla.style.display = 'none'; });", a: '',
    cae: 'lo que el navegador no sabe pintar no deja un «Verla» muerto' },
  { fichero: 'public/dashboard/js/parteFotos.js', de: "texto || (fechaEl.textContent ? SIN_TEXTO : '')", a: 'texto || SIN_TEXTO',
    cae: 'la foto recién elegida se ve en el visor' },
  { fichero: 'public/dashboard/css/styles.css', de: 'color: var(--body); margin: 0; min-width: 0; overflow-wrap: anywhere; }', a: 'color: var(--body); margin: 0; }',
    cae: 'el nombre y el correo largos parten en renglones' },
];

const attr = (n, a) => (n && n.getAttribute ? n.getAttribute(a) : null);
const pausa = () => new Promise((r) => setTimeout(r, 5));

/** El alta del producto abierta con `gasto`; `abiertas` apunta cada `window.open`. */
function abrir(gasto) {
  const cuerpo = { ok: true, status: 200, headers: { get: () => 'application/json' }, json: async () => [], text: async () => '[]' };
  const b = cargarDashboard(RAIZ, { red: { fetch: async () => cuerpo } });
  const abiertas = [];
  b.ctx.open = (...a) => { abiertas.push(a); return null; };
  b.ctx.window.open = b.ctx.open;
  b.ctx.FileReader = class { readAsDataURL(f) { this.result = f.uri; queueMicrotask(() => this.onload()); } };
  b.ctx.openExpenseModal(gasto);
  const el = (id) => b.ctx.document.getElementById(id);
  const visores = () => todos(b.ctx.document.body).filter((n) => attr(n, 'data-foto-visor') !== null);
  const elegir = async () => { el('exp-receipt').files = [{ name: 't.jpg', uri: FOTO }]; el('exp-receipt').disparar('change'); await pausa(); };
  return { el, visores, abiertas, elegir };
}

test('SCRUM-1762v · 🔴 la foto recién elegida se ve en el visor, y no se pide al navegador que abra un `data:`', async () => {
  const { el, visores, abiertas, elegir } = abrir(null);
  await elegir();
  assert.equal(el('exp-foto-preview').src, FOTO, 'CIEGO: la miniatura no llegó a cargar');
  assert.equal(visores().length, 0, 'CONTROL: antes de pulsar no hay visor');
  el('exp-foto-ver').disparar('click');
  const [v] = visores();
  assert.ok(v, '🔴 «Verla» no abre nada');
  const dentro = todos(v);
  assert.equal(attr(dentro.find((n) => attr(n, 'data-foto-visor-img') !== null), 'src'), FOTO, '🔴 no es la foto elegida');
  assert.equal(dentro.find((n) => attr(n, 'data-foto-visor-texto') !== null).textContent, '', '🔴 un guion suelto bajo la foto');
  assert.deepEqual(abiertas, [], '🔴 los navegadores no abren un `data:` como página');
  dentro.find((n) => String(n.className || '').includes('modal-close')).disparar('click');
  assert.equal(visores().length, 0, '🔴 el ✕ no cierra el visor');
  assert.ok(el('exp-modal'), '🔴 cerrar la foto se lleva el gasto a medio escribir');
});

test('SCRUM-1762v · 🔴 la foto ya guardada se abre como siempre: su dirección, en otra pestaña', () => {
  const { el, visores, abiertas } = abrir({ id: 52, tieneFoto: true, date: '2026-10-01T09:00:00.000Z' });
  el('exp-foto-preview').src = '/admin/expenses/52/foto';
  el('exp-foto-ver').disparar('click');
  assert.deepEqual(abiertas, [['/admin/expenses/52/foto', '_blank', 'noopener']]);
  assert.equal(visores().length, 0);
});

test('SCRUM-1762v · 🔴 lo que el navegador no sabe pintar no deja un «Verla» muerto; el de la guardada se queda', async () => {
  const nueva = abrir(null);
  await nueva.elegir();
  assert.equal(nueva.el('exp-foto-ver').style.display, 'inline-block', 'CONTROL: con una foto que se ve, «Verla» está');
  nueva.el('exp-foto-preview').disparar('error');
  assert.equal(nueva.el('exp-foto-ver').style.display, 'none');
  await nueva.elegir();
  assert.equal(nueva.el('exp-foto-ver').style.display, 'inline-block', '🔴 al elegir otra foto, «Verla» no vuelve');
  const guardada = abrir({ id: 52, tieneFoto: true, date: '2026-10-01T09:00:00.000Z' });
  guardada.el('exp-foto-preview').disparar('error');
  assert.equal(guardada.el('exp-foto-ver').style.display, 'inline-block', '🔴 la guardada se abre en su pestaña aunque la miniatura falle');
});

test('SCRUM-1762v · 🔴 el nombre y el correo largos parten en renglones en la ficha del presupuesto', () => {
  const css = leerFuente(path.join(RAIZ, 'public/dashboard/css/styles.css'), { ancla: '.detail-dl dd' });
  const reglas = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => m[1].split('*/').at(-1).trim() === '.detail-dl dd').map((m) => m[2]);
  assert.equal(reglas.length, 1, 'CIEGO: no encuentro `.detail-dl dd`');
  assert.match(reglas[0], /overflow-wrap: anywhere/, '🔴 la palabra más larga ensancha la columna y se corta');
  const ficha = leerFuente(path.join(RAIZ, 'public/dashboard/js/quotesDetailView.js'), { ancla: "addDefRow(custDl, 'Email'" });
  assert.match(ficha, /custDl\.className = 'detail-dl';/, 'CIEGO: el bloque «Cliente» ya no usa esa clase');
});
