// tests/scrum2031b-la-partida-fija-no-caduca.test.mjs — SCRUM-2031b
//
// `guard:trabajo-movil-primera-pantalla` comprobaba que el instrumento VE el defecto mirando el punto de partida
// de la rama. Al mergear el arreglo, la partida ya lo llevaba y el guard se quedó ciego en `main` y en todos los PR
// de detrás (21-dic-2026, run 50895349115). Es la familia de SCRUM-843: un control que caduca con el éxito.
// Aquí se comprueba, sin navegador, que el defecto se busca en un commit que lo tiene y que no se mueve.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { arbolDelCommit } from '../scripts/_banco-lista.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const GUARD = 'scripts/guard-trabajo-movil-primera-pantalla.mjs';
const CSS = 'dashboard/css/styles.css';
/** La regla del arreglo de SCRUM-2031: la primera de las mutaciones que declara el guard. */
const ARREGLO = '.detail-page--trabajo .detail-lateral > [data-presupuesto-del-trabajo] { order: 1; }';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { // El commit no está y se devuelve otro árbol en vez de decirlo.
    fichero: 'scripts/_banco-lista.mjs',
    de: "    return arbolDe(raiz, null, etiqueta);\n",
    a: "    return arbolDe(raiz, { sha: 'HEAD' }, etiqueta);\n",
    cae: 'SCRUM-2031b · un commit que no está en el clon no da ningún árbol',
  },
  { // El commit «de antes» pasa a ser uno que ya lleva el arreglo: el guard volvería a quedarse ciego.
    fichero: 'scripts/guard-trabajo-movil-primera-pantalla.mjs',
    de: "const ANTES_DEL_ARREGLO = '949429fb2b9fb7241bfef1f9ea4884a51f2d5f02';",
    a: "const ANTES_DEL_ARREGLO = 'b08ea4dd69aac6e10777835985c4b54af9b2ed7e';",
    cae: 'SCRUM-2031b · el commit fijo del guard es de antes del arreglo, y hoy el arreglo está',
  },
];

test('SCRUM-2031b · el commit fijo del guard es de antes del arreglo, y hoy el arreglo está', () => {
  const m = /^const ANTES_DEL_ARREGLO = '([0-9a-f]{40})';$/m.exec(fs.readFileSync(path.join(RAIZ, GUARD), 'utf8'));
  assert.ok(m, '🔴 el guard ya no fija un commit de 40 caracteres para ver el defecto');
  // En la historia de la rama: así lo trae cualquier checkout completo, sin pedir otra ref.
  execFileSync('git', ['merge-base', '--is-ancestor', m[1], 'HEAD'], { cwd: RAIZ });
  const antes = arbolDelCommit(RAIZ, m[1], 'test-2031b');
  try {
    assert.ok(antes.publico, `🔴 el commit ${m[1]} no está en este clon`);
    assert.ok(antes.ficheros.length > 50, 'CONTROL: el árbol trae el panel entero');
    assert.ok(!fs.readFileSync(path.join(antes.publico, CSS), 'utf8').includes(ARREGLO), '🔴 el commit «de antes» ya lleva el arreglo: el guard se quedaría ciego');
  } finally {
    antes.limpiar();
  }
  assert.ok(fs.readFileSync(path.join(RAIZ, 'public', CSS), 'utf8').includes(ARREGLO), 'CONTROL: la regla que se busca es la que hay hoy');
});

test('SCRUM-2031b · un commit que no está en el clon no da ningún árbol', () => {
  const nada = arbolDelCommit(RAIZ, '0123456789abcdef0123456789abcdef01234567', 'test-2031b');
  try {
    assert.equal(nada.publico, null, '🔴 se ha devuelto otro árbol sin decirlo');
    assert.equal(nada.base, null);
  } finally {
    nada.limpiar();
  }
});
