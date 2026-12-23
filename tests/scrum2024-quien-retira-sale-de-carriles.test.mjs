// SCRUM-2024 · QUIÉN PUEDE FIGURAR EN «retira» SALE DE LA LISTA DE PUESTOS, NO DE UNA COPIA.
//
// `scripts/_censo-gemelo-crudo.mjs` escribía a mano `/^(?:S[0-5]|J[1-6])$/`. El 11-dic-2026 nacieron S6
// y S7 (SCRUM-2019) y se quedaron fuera: una deuda a su nombre habría tumbado el guard de SCRUM-1452
// como «DEUDA sin el puesto que la retira». Ahora sale de `PUESTOS` de `scripts/_carriles.mjs`, y este
// test tampoco escribe la lista.
//
//   ① cada puesto de `_carriles.mjs` puede retirar una entrada (población: se cuadra que S6 y S7 están);
//   ② lo que no es un puesto EXACTO, no.
import test from 'node:test';
import assert from 'node:assert/strict';
import { PUESTOS as LISTA } from '../scripts/_carriles.mjs';
import { PUESTOS as PUEDE_RETIRAR } from '../scripts/_censo-gemelo-crudo.mjs';

// El catálogo del meta-guard (`scripts/meta-guard-mutaciones.mjs`, SCRUM-1387).
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // Vuelve la lista escrita a mano del defecto.
    fichero: 'scripts/_censo-gemelo-crudo.mjs',
    de: "export const PUESTOS = new RegExp(`^(?:${PUESTOS_DE_CARRILES.join('|')})$`);",
    a: "export const PUESTOS = /^(?:S[0-5]|J[1-6])$/;",
    cae: 'SCRUM-2024 ① ·',
  },
  {
    // Deja de exigir el puesto entero.
    fichero: 'scripts/_censo-gemelo-crudo.mjs',
    de: "export const PUESTOS = new RegExp(`^(?:${PUESTOS_DE_CARRILES.join('|')})$`);",
    a: "export const PUESTOS = new RegExp(`(?:${PUESTOS_DE_CARRILES.join('|')})`);",
    cae: 'SCRUM-2024 ② ·',
  },
];

test('SCRUM-2024 ① · todo puesto de _carriles.mjs puede retirar una entrada del censo', () => {
  for (const p of ['S0', 'S6', 'S7', 'J1']) assert.ok(LISTA.includes(p), `🔴 SUELO: ${p} no está en la lista de _carriles.mjs: este test no miraría el caso`);
  assert.deepEqual(LISTA.filter((p) => !PUEDE_RETIRAR.test(p)), [], '🔴 puestos que existen y no pueden figurar en «retira»');
});

test('SCRUM-2024 ② · lo que no es un puesto exacto no puede retirar nada', () => {
  const noPuestos = ['S8', 'J0', 'J7', 'S70', 'JS1', 's7', ' S7', 'S7 ', '', 'ORQ', 'undefined'];
  assert.deepEqual(noPuestos.filter((p) => PUEDE_RETIRAR.test(p)), []);
});
