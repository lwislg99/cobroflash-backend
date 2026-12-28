// SCRUM-1762ba · EL «⋯» NO SE CIERRA SOLO NADA MÁS ABRIRSE. Al pulsarlo baja 1 px (`:active`) y el navegador lo compensa desplazando la
// página 1 px: el menú tomaba eso por un desplazamiento y se cerraba, y quien pulsaba no veía nada. Aquí se abre el «⋯» de verdad (api.js) y
// se le mandan los avisos que manda el navegador. Las cifras con ratón y navegador están en docs/master/SCRUM-1762.md.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { cargarDashboard } from './_banco-vistas.mjs';

const RAIZ = fileURLToPath(new URL('..', import.meta.url));

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/api.js', de: 'Math.abs(window.scrollY - alAbrir.y) <= 2', a: 'Math.abs(window.scrollY - alAbrir.y) <= 0', cae: 'SCRUM-1762ba ① · la página movida 1 o 2 px, en cualquier sentido, no cierra el menú' },
  { fichero: 'public/dashboard/js/api.js', de: 'Math.abs(window.scrollY - alAbrir.y) <= 2', a: 'Math.abs(window.scrollY - alAbrir.y) <= 1', cae: 'SCRUM-1762ba ① · la página movida 1 o 2 px, en cualquier sentido, no cierra el menú' },
  { fichero: 'public/dashboard/js/api.js', de: '    alAbrir = { x: window.scrollX, y: window.scrollY };\n', a: '', cae: 'SCRUM-1762ba ① · la página movida 1 o 2 px, en cualquier sentido, no cierra el menú' },
  { fichero: 'public/dashboard/js/api.js', de: 'Math.abs(window.scrollY - alAbrir.y) <= 2', a: 'Math.abs(window.scrollY - alAbrir.y) <= 3', cae: 'SCRUM-1762ba ② · 3 px o más, arriba, abajo o de lado, sí lo cierran' },
  { fichero: 'public/dashboard/js/api.js', de: 'Math.abs(window.scrollY - alAbrir.y) <= 2', a: 'window.scrollY - alAbrir.y <= 2', cae: 'SCRUM-1762ba ② · 3 px o más, arriba, abajo o de lado, sí lo cierran' },
  { fichero: 'public/dashboard/js/api.js', de: ' && Math.abs(window.scrollX - alAbrir.x) <= 2) return;', a: ') return;', cae: 'SCRUM-1762ba ② · 3 px o más, arriba, abajo o de lado, sí lo cierran' },
  { fichero: 'public/dashboard/js/api.js', de: 'Math.abs(window.scrollX - alAbrir.x) <= 2) return;', a: 'Math.abs(window.scrollX - alAbrir.x) <= 2) { alAbrir = { x: window.scrollX, y: window.scrollY }; return; }', cae: 'SCRUM-1762ba ③ · se cuenta desde donde estaba al abrir: pasos de 1 px también cierran' },
  { fichero: 'public/dashboard/js/api.js', de: "e.type === 'scroll' && e.target === document;", a: "e.target === document || e.type === 'resize';", cae: 'SCRUM-1762ba ④ · cambiar el tamaño de la ventana y mover una caja con barra propia lo cierran' },
  { fichero: 'public/dashboard/js/api.js', de: "e.type === 'scroll' && e.target === document;", a: "e.type === 'scroll';", cae: 'SCRUM-1762ba ④ · cambiar el tamaño de la ventana y mover una caja con barra propia lo cierran' },
];

/** El «⋯» abierto con la página en (x, y), en escritorio. */
function abierto(x = 0, y = 136) {
  const { ctx } = cargarDashboard(RAIZ);
  Object.assign(ctx, { innerWidth: 1280, innerHeight: 900, scrollX: x, scrollY: y });
  const boton = ctx.overflowMenu([ctx.document.createElement('button')]);
  boton.getBoundingClientRect = () => ({ width: 36, height: 36, top: 400, bottom: 436, left: 1200, right: 1236 });
  const estaAbierto = () => boton.getAttribute('aria-expanded') === 'true';
  for (const f of boton._oyentes.click) f({ target: boton, stopPropagation() {} });
  assert.ok(estaAbierto(), '🔴 CIEGO: el «⋯» no se ha abierto');
  const avisa = (type, target) => {
    const oyen = [...((ctx._oyentes || {})[type] || [])];
    assert.ok(oyen.length, `🔴 CIEGO: con el menú abierto nadie escucha «${type}»`);
    for (const f of oyen) f({ type, target });
  };
  return {
    estaAbierto, ctx, avisa,
    mueve(dx, dy) { ctx.scrollX += dx; ctx.scrollY += dy; avisa('scroll', ctx.document); return estaAbierto(); },
  };
}

test('SCRUM-1762ba ① · la página movida 1 o 2 px, en cualquier sentido, no cierra el menú', () => {
  for (const d of [1, -1, 2, -2]) {
    assert.equal(abierto().mueve(0, d), true, `🔴 con la página movida ${d} px el menú se cierra solo: se pulsa y no se ve nada`);
    assert.equal(abierto(40).mueve(d, 0), true, `🔴 con la página movida ${d} px de lado el menú se cierra solo`);
  }
  const m = abierto();
  assert.deepEqual([m.mueve(0, 1), m.mueve(0, -1), m.mueve(0, 1)], [true, true, true], '🔴 ir y volver 1 px cierra el menú');
});

test('SCRUM-1762ba ② · 3 px o más, arriba, abajo o de lado, sí lo cierran', () => {
  for (const d of [3, -3, 100, -100]) {
    assert.equal(abierto().mueve(0, d), false, `🔴 con la página movida ${d} px el menú se queda flotando lejos de su botón`);
    assert.equal(abierto(200).mueve(d, 0), false, `🔴 con la página movida ${d} px de lado el menú se queda flotando`);
  }
});

test('SCRUM-1762ba ③ · se cuenta desde donde estaba al abrir: pasos de 1 px también cierran', () => {
  for (const paso of [1, -1]) {
    const m = abierto();
    assert.deepEqual([m.mueve(0, paso), m.mueve(0, paso), m.mueve(0, paso)], [true, true, false], '🔴 un desplazamiento lento no cierra el menú');
  }
});

test('SCRUM-1762ba ④ · cambiar el tamaño de la ventana y mover una caja con barra propia lo cierran', () => {
  const v = abierto();
  v.avisa('resize', v.ctx.window);
  assert.equal(v.estaAbierto(), false, '🔴 al cambiar el tamaño de la ventana el menú se queda donde estaba el botón');
  const c = abierto();
  c.avisa('scroll', c.ctx.document.createElement('div'));
  assert.equal(c.estaAbierto(), false, '🔴 al mover la caja que lleva el botón el menú se queda flotando');
});
