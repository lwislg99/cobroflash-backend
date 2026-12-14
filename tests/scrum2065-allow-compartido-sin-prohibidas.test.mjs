// tests/scrum2065-allow-compartido-sin-prohibidas.test.mjs — SCRUM-2065
//
// Una regla de `permissions.allow` deja que una sesión ejecute esa orden SIN preguntar. Las de
// `.claude/settings.json` viajan en git, así que valen en las máquinas de los dos equipos. El 14-dic-2026 una
// regla que permitía `npx prisma` pasó por tres sesiones sin que ninguna la cruzara con `CLAUDE.md`, que lo
// prohíbe; la vio a ojo el orquestador de Luis (SCRUM-2043, c.23513). Esto es el mecanismo que faltaba.
//
//   ① ninguna regla del fichero compartido nombra una orden prohibida. Imprime cuántas reglas leyó.
//   ② control positivo: la lista que llegó a estar en la rama (`dd9f1605e`) da exactamente UNA, la 7.
//   ③ control negativo: esa misma lista con la 7 en su forma permitida da cero.
//   ④ sin `permissions` o sin `allow` es «no he mirado», no «está limpio». `allow: []` es población 0.
//
// CÓMO SE CASA: por SUBCADENA declarada en `PROHIBIDAS[].casa`, tal cual, con mayúsculas y espacios.
// LO QUE NO MIRA: una regla ANCHA que permita la orden sin nombrarla (`Bash(npx *)`, `Bash(*)`), ni otra
// manera de escribirla (`npx -y prisma`). Tampoco las prohibiciones con condición (`db push` contra
// producción, `prisma generate` desde un árbol enlazado): ésas no se deciden leyendo la regla.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const COMPARTIDO = '.claude/settings.json';

/**
 * Las órdenes que `CLAUDE.md` prohíbe en TODAS sus formas. Se DECLARAN, no se deducen: una entrada nueva
 * entra a mano, con su frase literal y su ticket o regla.
 */
export const PROHIBIDAS = [
  {
    casa: 'npx prisma',
    origen: 'SCRUM-385',
    cita: './node_modules/.bin/prisma generate   # nunca `npx prisma` (SCRUM-385).',
  },
  {
    casa: 'migrate dev',
    origen: 'regla dura 3 de CLAUDE.md',
    cita: '`migrate dev` está PROHIBIDO (el hook lo bloquea).',
  },
];

/** Las reglas de `permissions.allow`, o el MOTIVO por el que no se pudieron leer. Nunca un cero callado. */
export function leerAllow(texto) {
  let json;
  try {
    json = JSON.parse(texto);
  } catch (e) {
    return { motivo: `no es JSON: ${e.message}` };
  }
  if (!json || typeof json.permissions !== 'object' || json.permissions === null) {
    return { motivo: 'no existe la clave `permissions`' };
  }
  if (!('allow' in json.permissions)) return { motivo: 'no existe la clave `permissions.allow`' };
  const { allow } = json.permissions;
  if (!Array.isArray(allow)) return { motivo: '`permissions.allow` no es una lista' };
  const rara = allow.findIndex((r) => typeof r !== 'string');
  if (rara !== -1) return { motivo: `la regla ${rara + 1} de \`permissions.allow\` no es un texto` };
  return { reglas: allow };
}

export const nombraLaOrden = (regla, prohibida) => regla.includes(prohibida.casa);

/** Una fila por cada regla que nombra una orden prohibida, con su posición contando desde 1. */
export function ofensivas(reglas, prohibidas = PROHIBIDAS) {
  return reglas.flatMap((regla, i) => prohibidas
    .filter((p) => nombraLaOrden(regla, p))
    .map((p) => ({ posicion: i + 1, regla, casa: p.casa, origen: p.origen, cita: p.cita })));
}

const poblacion = (reglas) => `${reglas.length} regla(s) de permissions.allow leídas, comparadas con `
  + `${PROHIBIDAS.length} orden(es) prohibida(s)`;

// Copiada de `git show dd9f1605e:.claude/settings.json`: la lista que llegó a estar en la rama de SCRUM-2043.
const LISTA_DE_DD9F1605E = [
  'Bash(git add *)',
  "Bash(git commit -m ' *)",
  'Bash(npm run *)',
  'PowerShell(npm run *)',
  'Bash(node .agents/skills/impeccable/scripts/context.mjs)',
  'Read(//tmp/**)',
  'PowerShell(npx prisma generate)',
  'PowerShell(npm test *)',
  'PowerShell(git add *)',
  'Bash(git fetch *)',
];

test('SCRUM-2065 · ① ninguna regla de permissions.allow del fichero compartido nombra una orden prohibida', (t) => {
  const leido = leerAllow(fs.readFileSync(path.join(RAIZ, COMPARTIDO), 'utf8'));
  assert.equal(leido.motivo, undefined, `NO PUDE MIRAR ${COMPARTIDO}: ${leido.motivo}. Cero no es «está limpio».`);
  t.diagnostic(`${COMPARTIDO}: ${poblacion(leido.reglas)}`);
  const malas = ofensivas(leido.reglas);
  assert.equal(malas.length, 0, `${COMPARTIDO} deja ejecutar SIN preguntar lo que CLAUDE.md prohíbe `
    + `(${poblacion(leido.reglas)}):\n`
    + malas.map((m) => `  · regla ${m.posicion}: ${m.regla} → nombra «${m.casa}» (${m.origen}). `
      + `CLAUDE.md dice: «${m.cita}»`).join('\n')
    + '\nSe cambia la regla, no este test (regla 41).');
});

test('SCRUM-2065 · ② control positivo: la lista de dd9f1605e da exactamente una, y cada entrada caza la suya', (t) => {
  t.diagnostic(`lista sembrada: ${poblacion(LISTA_DE_DD9F1605E)}`);
  assert.deepEqual(
    ofensivas(LISTA_DE_DD9F1605E).map(({ posicion, regla, casa, origen }) => ({ posicion, regla, casa, origen })),
    [{ posicion: 7, regla: 'PowerShell(npx prisma generate)', casa: 'npx prisma', origen: 'SCRUM-385' }],
  );
  // Una regla sembrada por entrada, y entre las dos cubren la lista entera: ninguna entrada sin su positivo.
  const sembradas = ['Bash(npx prisma studio)', 'Bash(./node_modules/.bin/prisma migrate dev *)'];
  assert.deepEqual(ofensivas(sembradas).map((m) => m.casa), PROHIBIDAS.map((p) => p.casa));
});

test('SCRUM-2065 · ③ control negativo: la misma lista con la 7 en su forma permitida da cero', () => {
  const corregida = LISTA_DE_DD9F1605E.map((r) => (
    r === 'PowerShell(npx prisma generate)' ? 'PowerShell(./node_modules/.bin/prisma generate)' : r));
  assert.equal(corregida.length, LISTA_DE_DD9F1605E.length);
  assert.notDeepEqual(corregida, LISTA_DE_DD9F1605E, 'la sustitución no se aplicó: este negativo no mide nada');
  assert.deepEqual(ofensivas(corregida), []);
});

test('SCRUM-2065 · ④ sin permissions o sin allow es NO PUDE MIRAR; una lista vacía es población cero', () => {
  assert.deepEqual(leerAllow('{"hooks":{}}'), { motivo: 'no existe la clave `permissions`' });
  assert.deepEqual(leerAllow('{"permissions":{"deny":[]}}'), { motivo: 'no existe la clave `permissions.allow`' });
  assert.deepEqual(leerAllow('{"permissions":{"allow":"Bash(*)"}}'), { motivo: '`permissions.allow` no es una lista' });
  assert.deepEqual(leerAllow('{"permissions":{"allow":["Bash(ls)",7]}}'),
    { motivo: 'la regla 2 de `permissions.allow` no es un texto' });
  assert.match(leerAllow('{').motivo, /^no es JSON: /);
  assert.deepEqual(leerAllow('{"permissions":{"allow":[]}}'), { reglas: [] });
  assert.match(poblacion([]), /^0 regla\(s\) de permissions\.allow leídas/);
});

// Las del meta-guard (`scripts/meta-guard-mutaciones.mjs`). Van al FINAL a propósito: la segunda se muta a sí
// misma, y su ancla sólo es inequívoca si la línea de código va antes que la cita (`ambiguedadDelAncla`).
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // Vuelve a entrar en el compartido la regla que se coló en SCRUM-2043.
    fichero: '.claude/settings.json',
    de: '"allow": [',
    a: '"allow": [\n      "PowerShell(npx prisma generate)",',
    cae: 'SCRUM-2065 · ① ninguna regla de permissions.allow del fichero compartido nombra una orden prohibida',
  },
  {
    // El comparador se queda sordo: sólo casaría una regla que fuera la orden a secas, sin herramienta.
    fichero: 'tests/scrum2065-allow-compartido-sin-prohibidas.test.mjs',
    de: 'export const nombraLaOrden = (regla, prohibida) => regla.includes(prohibida.casa);',
    a: 'export const nombraLaOrden = (regla, prohibida) => regla === prohibida.casa;',
    cae: 'SCRUM-2065 · ② control positivo: la lista de dd9f1605e da exactamente una, y cada entrada caza la suya',
  },
];
