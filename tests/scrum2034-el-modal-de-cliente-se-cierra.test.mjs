// tests/scrum2034-el-modal-de-cliente-se-cierra.test.mjs — SCRUM-2034
//
// EL MODAL «NUEVO CLIENTE» SE CIERRA CON ESCAPE Y AL CAMBIAR DE PANTALLA POR LA DIRECCIÓN.
//
// Hallazgo de la sesión S6 en yaqu.app (SCRUM-2034, descripción y comentario c.23393): Escape no lo
// cerraba, y al cambiar el `#…` de la dirección se quedaba colgado del `body`, ENCIMA de la pantalla
// nueva, quedándose con los clics hasta recargar.
//
// Se EJECUTA, no se lee: el banco de vistas pinta Clientes, pulsa «Nuevo cliente» y dispara los
// oyentes de verdad. Los de `document` el banco no los guarda, así que se capturan aquí (como hace
// `tests/scrum1420-el-pad-avisa-al-cerrarse.test.mjs` con el pad); los de `window` sí los guarda
// (`_oyentes` de `tests/_banco-vistas.mjs`). El banco no dispara `hashchange` al cambiar
// `location.hash`: aquí se cambia el hash y se dispara el evento a mano, a TODOS los oyentes de
// `window` (el router del panel no se carga en el banco, así que sólo están los de la vista).
//
// «Cerrado» = ningún `.modal-overlay` conectado al `body`: es lo que hace `closeModal` desde
// SCRUM-777 (descuelga el nodo y lo reutiliza; `public/dashboard/js/customersView.js`, función
// `closeModal`). Lo que NO mide: un navegador de verdad, ni otros modales del panel.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // Escape deja de registrarse al abrir.
    fichero: 'public/dashboard/js/customersView.js',
    de: '      document.addEventListener("keydown", onTeclaDelModal);\n',
    a: '',
    cae: 'Escape con el foco en la página cierra el modal',
  },
  {
    // El oyente de Escape no se suelta al cerrar: se queda colgado de `document`.
    fichero: 'public/dashboard/js/customersView.js',
    de: '      document.removeEventListener("keydown", onTeclaDelModal);\n',
    a: '',
    cae: 'al cerrar se sueltan los dos oyentes',
  },
  {
    // El cambio de dirección deja de cerrarlo.
    fichero: 'public/dashboard/js/customersView.js',
    de: '      window.addEventListener("hashchange", onCambioDeDireccion);\n',
    a: '',
    cae: 'cambiar el # de la dirección cierra el modal',
  },
];

const tieneClase = (n, c) => String(n.className || '').split(/\s+/).includes(c);

/** Pinta Clientes, captura los oyentes de `document` y devuelve cómo abrir, teclear y mirar. */
async function montar() {
  const banco = cargarDashboard(RAIZ, { datos: {} });
  const ctx = banco.ctx;
  const doc = ctx.document;
  // El nodo `form` del banco no trae `reset`, y `openModal` lo llama (igual que en scrum575b).
  const crear = doc.createElement;
  doc.createElement = function (tag) {
    const n = crear.call(this, tag);
    if (String(tag).toLowerCase() === 'form' && typeof n.reset !== 'function') n.reset = function () {};
    return n;
  };
  // Oyentes de `document` de verdad, con el comportamiento del navegador: el mismo par
  // (tipo, función) registrado dos veces es UNO.
  const delDocumento = {};
  doc.addEventListener = (tipo, fn) => {
    const l = (delDocumento[tipo] = delDocumento[tipo] || []);
    if (!l.includes(fn)) l.push(fn);
  };
  doc.removeEventListener = (tipo, fn) => {
    delDocumento[tipo] = (delDocumento[tipo] || []).filter((f) => f !== fn);
  };

  const r = await pintarVista(banco, 'renderCustomersView');
  assert.equal(r.error, null, `🔴 la pantalla de Clientes revienta en el banco: ${r.error && r.error.message}`);
  const btnNuevo = todos(r.contenedor).find((n) => n.tagName === 'BUTTON' && String(n._texto || '').includes('Nuevo cliente'));
  assert.ok(btnNuevo, '🔴 SUELO: no encuentro el botón «Nuevo cliente» en la pantalla');

  const overlays = () => todos(doc.body).filter((n) => tieneClase(n, 'modal-overlay'));
  const teclas = () => (delDocumento.keydown || []).slice();
  const deDireccion = () => (ctx._oyentes.hashchange || []).slice();
  const evento = (key, target) => ({ key, target, preventDefault() {}, stopPropagation() {} });

  return {
    ctx,
    overlays,
    teclas,
    deDireccion,
    abrir() {
      btnNuevo.disparar('click');
      const ov = overlays();
      assert.equal(ov.length, 1, `🔴 SUELO: tras pulsar «Nuevo cliente» esperaba 1 .modal-overlay en el body y hay ${ov.length}`);
      return ov[0];
    },
    campoNombre: () => todos(doc.body).find((n) => n.tagName === 'INPUT' && n.name === 'name'),
    // Un keydown dentro del modal sube hasta `document`: se entrega a sus oyentes.
    pulsar(key, target = doc.body) {
      doc.activeElement = target;
      const ev = evento(key, target);
      for (const fn of teclas()) fn(ev);
    },
    irA(hash) {
      ctx.location.hash = hash;
      for (const fn of deDireccion()) fn({ type: 'hashchange' });
    },
  };
}

test('SCRUM-2034 · ① Escape con el foco en la página cierra el modal', async () => {
  const p = await montar();
  p.abrir();
  p.pulsar('Escape');
  assert.equal(p.overlays().length, 0,
    '🔴 tras Escape el modal «Nuevo cliente» sigue colgado del body (SCRUM-2034, paso 2)');
});

test('SCRUM-2034 · ② Escape con el foco en «Nombre» cierra el modal', async () => {
  const p = await montar();
  p.abrir();
  const nombre = p.campoNombre();
  assert.ok(nombre, '🔴 SUELO: no encuentro el campo «Nombre» (name="name") dentro del modal');
  p.pulsar('Escape', nombre);
  assert.equal(p.overlays().length, 0,
    '🔴 tras Escape con el foco en «Nombre» el modal sigue colgado del body');
});

test('SCRUM-2034 · ③ cambiar el # de la dirección cierra el modal', async () => {
  const p = await montar();
  p.abrir();
  p.irA('#quotes-new');
  assert.equal(p.overlays().length, 0,
    '🔴 tras cambiar a #quotes-new el modal sigue encima de la pantalla nueva (SCRUM-2034 c.23393)');
  p.irA('#jobs-detail/112');
  assert.equal(p.overlays().length, 0, 'y sigue cerrado en el segundo cambio');
});

test('SCRUM-2034 · ④ al cerrar se sueltan los dos oyentes, y un Escape de más no revienta', async () => {
  const p = await montar();
  const teclasAntes = p.teclas().length;
  const direccionAntes = p.deDireccion().length;
  p.abrir();
  assert.equal(p.teclas().length, teclasAntes + 1, '🔴 al abrir esperaba UN oyente de teclado nuevo en document');
  assert.equal(p.deDireccion().length, direccionAntes + 1, '🔴 al abrir esperaba UN oyente de hashchange nuevo en window');
  p.pulsar('Escape');
  assert.equal(p.overlays().length, 0, '🔴 Escape no lo cerró');
  assert.equal(p.teclas().length, teclasAntes, '🔴 FUGA: el oyente de Escape sigue en document tras cerrar');
  assert.equal(p.deDireccion().length, direccionAntes, '🔴 FUGA: el oyente de hashchange sigue en window tras cerrar');
  assert.doesNotThrow(() => p.pulsar('Escape'), 'un Escape con el modal cerrado no revienta');
  assert.equal(p.overlays().length, 0);
});

test('SCRUM-2034 · ⑤ otra tecla no lo cierra, y un oyente que llegue tarde con el modal cerrado no revienta', async () => {
  const p = await montar();
  p.abrir();
  const nombre = p.campoNombre();
  p.pulsar('Enter', nombre);
  p.pulsar('Tab', nombre);
  p.pulsar('Esc'); // nombre antiguo de la tecla: no se toma por Escape
  assert.equal(p.overlays().length, 1, '🔴 Enter, Tab u otra tecla han cerrado el modal');
  // Se guardan los oyentes del modal abierto y se llaman DESPUÉS de cerrar, como un evento
  // que llegara tarde: no tienen que reventar ni volver a colgar nada.
  const teclas = p.teclas();
  const direccion = p.deDireccion();
  assert.ok(teclas.length >= 1 && direccion.length >= 1, '🔴 SUELO: el modal abierto no registró sus oyentes');
  p.pulsar('Escape');
  assert.equal(p.overlays().length, 0);
  assert.doesNotThrow(() => {
    for (const fn of direccion) fn({ type: 'hashchange' });
    for (const fn of teclas) fn({ key: 'Escape', target: null, preventDefault() {}, stopPropagation() {} });
  }, 'un oyente llamado con el modal cerrado no revienta');
  assert.equal(p.overlays().length, 0, 'y no vuelve a colgar el modal');
});

test('SCRUM-2034 · ⑥ abrir, cerrar y volver a abrir: el mismo nodo, y el segundo Escape también cierra', async () => {
  const p = await montar();
  const teclasAntes = p.teclas().length;
  const primero = p.abrir();
  p.pulsar('Escape');
  assert.equal(p.overlays().length, 0, '🔴 el primer Escape no lo cerró');
  const segundo = p.abrir();
  assert.equal(segundo, primero, 'SCRUM-777: el nodo se reutiliza, no se reconstruye');
  // Abrir otra vez con el modal ya abierto no deja un segundo oyente.
  p.ctx.altaClienteModal.abrir('create', null);
  assert.equal(p.teclas().length, teclasAntes + 1, '🔴 abrir dos veces seguidas dejó dos oyentes de teclado');
  p.pulsar('Escape');
  assert.equal(p.overlays().length, 0, '🔴 el segundo Escape no lo cerró');
  assert.equal(p.teclas().length, teclasAntes, '🔴 FUGA tras el segundo cierre');
});
