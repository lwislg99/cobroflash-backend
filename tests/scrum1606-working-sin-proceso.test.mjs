// SCRUM-1606 · «working» en el registro no es «trabaja»: lo dice el PROCESO.
//
// El latido lee el `state.json` de cada trabajo. Si la máquina se reinicia a mitad de un turno, ese fichero
// se queda en «working» para siempre, y el latido callaba el PR rojo de esa sesión: «alguien vuelve». No
// vuelve nadie. Aquí van las dos mitades (viva y muerta) y la tercera: no poder mirar no es ninguna de las dos.
import test from 'node:test';
import assert from 'node:assert/strict';
import { seccionSesiones } from '../scripts/equipo/latido.mjs';
import { procesoDe } from '../scripts/clase-de-sesion.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // El defecto: el registro dice «working» y se le cree sin mirar si hay proceso.
    fichero: 'scripts/equipo/latido.mjs',
    de: 'const vivas = dicenWorking.filter((s) => conProceso(s) !== false);',
    a: 'const vivas = dicenWorking;',
    cae: 'SCRUM-1606 · 🔴 «working» SIN proceso con un PR rojo → se dice que nadie vuelve',
  },
  {
    // «No pude mirar» sale igual que «trabaja».
    fichero: 'scripts/equipo/latido.mjs',
    de: 'if (malo && !vivas.some((s) => conProceso(s) === true)) sinMirar.push(`#${f.numero}`);',
    a: '',
    cae: 'SCRUM-1606 · 🔴 si no se pudo leer la lista de procesos, se DICE: ni muerta ni «trabaja» a secas',
  },
  {
    // El relevo muerto cuenta como «en su puesto trabaja…».
    fichero: 'scripts/equipo/latido.mjs',
    de: "r.estado === 'working' && conProceso(r) !== false && ",
    a: "r.estado === 'working' && ",
    cae: 'SCRUM-1606 · 🔴 un relevo «working» sin proceso no es alguien en el puesto',
  },
];

const AHORA = Date.parse('2026-12-24T02:00:00Z');
const H = 36e5;
const sesion = (id, nombre, estado, extra = {}) => ({ id, nombre, estado, actualizado: AHORA - 20 * 60000, creado: AHORA - 5 * H, prs: [], ramas: ['scrum-10-x'], ...extra });
const FILAS = [{ numero: 10, rama: 'scrum-10-x', causa: 'ROJO-OBLIGATORIO' }];
const ramasDe = (s) => s.ramas;
// La forma de `claude agents --json`: la muerta sigue en la lista, en «working» y sin `pid`.
const PANEL = [{ id: 'aaaa1111', name: 'sesion-5', state: 'working', pid: 4242, status: 'busy' }, { id: 'bbbb2222', name: 'sesion-3', state: 'working' }];
const segun = (panel) => (s) => { const p = procesoDe(panel, s.id); return p === null ? undefined : p > 0; };
const mirar = (sesiones, conProceso, extra = {}) => seccionSesiones({ sesiones, filasPR: FILAS, ramasDe, conProceso, ahora: AHORA, ...extra });

test('SCRUM-1606 · 🔴 «working» SIN proceso con un PR rojo → se dice que nadie vuelve', () => {
  const s = mirar([sesion('bbbb2222', 'sesion-3', 'working')], segun(PANEL));
  assert.equal(s.alertas.length, 1, '🔴 el registro dice «working», pero no hay proceso: el PR rojo no puede callarse');
  assert.match(s.alertas[0].linea, /sesion-3 \(bbbb2222, working SIN PROCESO\) ya NO trabaja y el PR #10.*nadie vuelve/);
});

test('SCRUM-1606 · CONTROL: «working» CON proceso → alguien vuelve, y no se acusa a nadie', () => {
  const s = mirar([sesion('aaaa1111', 'sesion-5', 'working')], segun(PANEL));
  assert.deepEqual(s.alertas, []);
  assert.doesNotMatch(s.poblacion, /NO PUDE MIRAR si tiene proceso/);
});

test('SCRUM-1606 · 🔴 si no se pudo leer la lista de procesos, se DICE: ni muerta ni «trabaja» a secas', () => {
  const s = mirar([sesion('bbbb2222', 'sesion-3', 'working')], segun(null));
  assert.deepEqual(s.alertas, [], 'sin poder mirar no se da por muerta a una que puede estar viva');
  assert.match(s.poblacion, /1 PR con problema .*NO PUDE MIRAR si tiene proceso \(#10\)/);
});

test('SCRUM-1606 · 🔴 un relevo «working» sin proceso no es alguien en el puesto', () => {
  const antes = sesion('cccc3333', 'sesion-3', 'done', { creado: AHORA - 9 * H });
  const relevo = sesion('bbbb2222', 'sesion-3', 'working', { ramas: [], creado: AHORA - 2 * H });
  const dichoA = () => 'te toca el PR #10';
  const muerto = mirar([antes, relevo], segun(PANEL), { dichoA });
  assert.equal(muerto.alertas.length, 1);
  assert.match(muerto.alertas[0].linea, /nadie vuelve/);
  // CONTROL: el mismo relevo, vivo, sí lo lleva.
  assert.deepEqual(mirar([antes, relevo], () => true, { dichoA }).alertas, []);
});

test('SCRUM-1606 · sólo se pregunta por el proceso cuando hay un PR que decidir', () => {
  let veces = 0;
  const cuenta = () => { veces++; return true; };
  seccionSesiones({ sesiones: [sesion('aaaa1111', 'sesion-5', 'working')], filasPR: [], ramasDe, conProceso: cuenta, ahora: AHORA });
  assert.equal(veces, 0, 'leer la lista cuesta segundos: sin PR que atribuir no se lee');
  mirar([sesion('aaaa1111', 'sesion-5', 'working')], cuenta);
  assert.ok(veces > 0, 'SUELO: con un PR sí se pregunta');
});
