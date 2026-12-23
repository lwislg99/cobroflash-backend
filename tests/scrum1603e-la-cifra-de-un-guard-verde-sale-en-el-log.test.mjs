// tests/scrum1603e-la-cifra-de-un-guard-verde-sale-en-el-log.test.mjs — SCRUM-1603e
//
// Sin gate: ni BD ni navegador. Corre la PUERTA de verdad (`scripts/guards-visuales.mjs`) sobre un
// árbol de usar y tirar, fuera del repo, con guards fabricados.
//
// La puerta sólo reproduce la salida de un guard cuando NO está verde. `guard:objetivo-tactil` imprime
// la caja y el toque de Clientes (`⟦caja⟧`) y pasa, así que esa cifra no salía en el log del CI
// (medido en el PR #3807: 0 apariciones en 1.064 líneas) y no se podía comparar con la de Windows.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { lineasDeCampos } from '../scripts/_censo-distintos.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// El catálogo del meta-guard (`scripts/meta-guard-mutaciones.mjs`, SCRUM-1387).
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // La puerta vuelve a callarse la cifra.
    fichero: 'scripts/guards-visuales.mjs',
    de: "  if (estado === 'verde') for (const l of lineasDeCifra(salida)) console.log(l);",
    a: '',
    cae: 'SCRUM-1603e ① ·',
  },
  {
    // Vuelca la salida entera del guard verde: el log se llena.
    fichero: 'scripts/guards-visuales.mjs',
    de: '.filter((l) => l.includes(MARCA_CIFRA))',
    a: '.filter((l) => l)',
    cae: 'SCRUM-1603e ① ·',
  },
  {
    // La cifra de un guard rojo saldría dos veces: aquí y en el volcado de los no verdes.
    fichero: 'scripts/guards-visuales.mjs',
    de: "  if (estado === 'verde') for (const l of lineasDeCifra(salida)) console.log(l);",
    a: '  for (const l of lineasDeCifra(salida)) console.log(l);',
    cae: 'SCRUM-1603e ② ·',
  },
];

// La línea la escribe el EMISOR de verdad: si cambia su marca, la puerta deja de verla y esto cae.
const [CIFRA] = lineasDeCampos([{ sel: 'INPUT.input', texto: '(sin texto)', caja: 44, tocable: 44.6 }], 929);
const RUIDO = 'esto no es una cifra';

/** Corre la puerta sobre un único guard fabricado que imprime ruido y su cifra, y sale con `codigo`. */
function correrLaPuerta(codigo) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'scrum1603e-'));
  try {
    fs.mkdirSync(path.join(dir, 'scripts'));
    const puerta = fs.readFileSync(path.join(RAIZ, 'scripts', 'guards-visuales.mjs'), 'utf8');
    const vecinos = [...puerta.matchAll(/from '\.\/([\w-]+\.mjs)'/g)].map((m) => m[1]);
    for (const f of ['guards-visuales.mjs', ...vecinos]) {
      fs.copyFileSync(path.join(RAIZ, 'scripts', f), path.join(dir, 'scripts', f));
    }
    fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({
      scripts: { '//guard:fabricado': 'levanta un navegador', 'guard:fabricado': 'node scripts/guard-fabricado.mjs' },
    }));
    fs.writeFileSync(path.join(dir, 'scripts', 'guard-fabricado.mjs'),
      `console.log(${JSON.stringify([RUIDO, CIFRA].join('\n'))});\nprocess.exitCode = ${codigo};\n`);
    // Entorno mínimo: el hijo no hereda el del CI, que escribiría en el resumen del job de verdad.
    const env = { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, EDGE_PATH: process.execPath };
    const r = spawnSync(process.execPath, [path.join(dir, 'scripts', 'guards-visuales.mjs')],
      { cwd: dir, env, encoding: 'utf8', timeout: 60000 });
    return { rc: r.status, salida: (r.stdout || '') + (r.stderr || '') };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

const veces = (texto, trozo) => texto.split(trozo).length - 1;

test('SCRUM-1603e ① · la cifra de un guard VERDE sale en el log de la puerta, y el resto de su salida no', () => {
  const { rc, salida } = correrLaPuerta(0);
  assert.equal(rc, 0, `la puerta no salió verde:\n${salida}`);
  assert.match(salida, /✔ guard:fabricado/, 'suelo: el guard fabricado se ha corrido');
  assert.equal(veces(salida, CIFRA.trim()), 1, `la cifra tiene que salir una vez:\n${salida}`);
  assert.equal(veces(salida, RUIDO), 0, `el resto de la salida de un verde no se vuelca:\n${salida}`);
});

test('SCRUM-1603e ② · un guard ROJO se vuelca entero, como antes, y su cifra no sale dos veces', () => {
  const { rc, salida } = correrLaPuerta(1);
  assert.equal(rc, 1, `la puerta no salió roja:\n${salida}`);
  assert.equal(veces(salida, RUIDO), 1, `el volcado del rojo lleva toda su salida:\n${salida}`);
  assert.equal(veces(salida, CIFRA.trim()), 1, `la cifra del rojo sale sólo en su volcado:\n${salida}`);
});
