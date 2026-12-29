// tests/scrum2198as-sin-fecha.test.mjs — SCRUM-2198as · las alarmas sin revisión, en «Lo que vence»
//
// Traídas de un Excel sin fecha no salían en ninguna lista de lo que toca. Aquí, la pantalla; la cuenta, en `scrum2198as-buscar`.
import test from 'node:test';
import assert from 'node:assert/strict';
import { agenda, fila, instalacion, montar, OPCIONES, plan, plano } from './_banco-mantenimientos.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/mantenimientosView.js', de: "if (r.sinFecha || elegidas.has('sin_fecha')) cifra", a: 'cifra', cae: 'SCRUM-2198as F1' },
  { fichero: 'public/dashboard/js/mantenimientosView.js', de: "if (k === 'estado' && (r.sinFecha || d.elegidos.has('sin_fecha')))", a: 'if (false)', cae: 'SCRUM-2198as F2' },
  { fichero: 'public/dashboard/js/mantenimientosView.js', de: 'if (r.sinFecha) barra.hidden = false;', a: '', cae: 'SCRUM-2198as F3' },
  { fichero: 'public/dashboard/js/mantenimientosView.js', de: 'hayFiltros(clave) ? sinResultados() : vacia()', a: 'sinResultados()', cae: 'SCRUM-2198as F3' },
  { fichero: 'public/dashboard/js/mantenimientosView.js', de: 'if (r.active === false || !r.nextDueOn) return;', a: 'if (r.active === false) return;', cae: 'SCRUM-2198as F2' },
];
const SIN = { ...plan(null, 13, null), title: '', estado: 'sin_fecha', city: 'Getafe', address: null, technicians: [], installation: instalacion(13, 'Azotea') };
const abrir = (responde) => montar((ruta, search) => {
  if (ruta === 'GET /revisiones/buscar') return responde(search);
  return undefined;
});
const cifras = (p) => p.los('estado').map((b) => [plano(b), b.getAttribute('aria-pressed')]);

test('SCRUM-2198as F1 · si todas tienen fecha, la pantalla de siempre: ni la cifra ni la opción', async () => {
  const p = await abrir(() => agenda([fila(plan(1, 11, '2026-12-01'), 'Barra')]));
  assert.deepEqual(cifras(p).map(([t]) => t), ['2 vencidas', '1 a punto', '3 más adelante']);
  await p.pulsar(p.filtro('estado'));
  assert.equal(p.opcion('Sin fecha'), undefined);
});

test('SCRUM-2198as F2 · 🔴 las que no tienen fecha se cuentan arriba, y al pulsarlas se ven y se abre su ficha', async () => {
  const p = await abrir((search) => (/estado=sin_fecha/.test(search) ? agenda([SIN], { sinFecha: 1 }) : agenda([fila(plan(1, 11, '2026-12-01'), 'Barra')], { sinFecha: 1 })));
  assert.deepEqual(cifras(p).at(-1), ['1 sin fecha', 'false']);
  await p.pulsar(p.filtro('estado'));
  assert.ok(p.opcion('Sin fecha'), '🔴 «Estado» no la ofrece');
  await p.pulsar(p.los('estado').at(-1));
  assert.match(p.ultima(), /estado=sin_fecha/);
  assert.match(p.hash(), /estado=sin_fecha/, 'se conserva al recargar');
  assert.match(p.texto(), /Sin fecha.*Azotea.*Los Olivos/);
  assert.doesNotMatch(p.texto(), /NaN|undefined|null|Invalid|1970/);
  assert.equal(p.cual('crear-visita'), undefined, '🔴 ofrece una visita de una revisión que no existe');
  await p.pulsar(p.cual('abrir'));
  assert.match(p.ultima(), /^\/instalaciones\/13$/);
});

test('SCRUM-2198as F3 · 🔴 si ninguna tiene fecha, se dice cuántas son en vez de «no hay nada»', async () => {
  const vacio = await abrir(() => agenda([], { opciones: { ...OPCIONES, estado: [] } }));
  assert.equal(vacio.cual('estado'), undefined, 'sin instalaciones, la pantalla vacía de siempre');
  const p = await abrir(() => agenda([], { sinFecha: 12, opciones: { ...OPCIONES, estado: [] } }));
  assert.deepEqual(cifras(p).at(-1), ['12 sin fecha', 'false']);
  assert.match(p.texto(), /Aún no hay revisiones apuntadas/);
  assert.doesNotMatch(p.texto(), /con estos filtros|Quita alguno/);
});
