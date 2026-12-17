// tests/scrum2089-el-censo-lee-mas-de-un-mega.test.mjs — SCRUM-2089
//
// El censo de tickets lee la historia con `git log`, y `execFileSync` corta en 1 MiB si nadie dice otra
// cosa. El 17-dic-2026 el historial pasó ese tope y el centinela de SCRUM-388 cayó en TODOS los PR con
// «spawnSync git ENOBUFS». Aquí se fabrica un historial de más de 1 MiB y se le pide lo mismo.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { censarTicket, avisoDeTope, TOPE_DE_LECTURA } from './_censo-tickets.mjs';
import { temporal, borrarTemporal } from './_temporal.mjs';

const MIB = 1024 * 1024;

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // Vuelve el tope de Node: el defecto del ticket.
    fichero: 'tests/_censo-tickets.mjs',
    de: 'export const TOPE_DE_LECTURA = 64 * 1024 * 1024;',
    a: 'export const TOPE_DE_LECTURA = 1024 * 1024;',
    cae: 'SCRUM-2089 · un historial de más de 1 MiB se lee entero',
  },
  {
    // El aviso llega tarde: sólo cuando ya no cabe.
    fichero: 'tests/_censo-tickets.mjs',
    de: 'if (bytes < tope / 2) return null;',
    a: 'if (bytes < tope) return null;',
    cae: 'SCRUM-2089 · a la mitad del tope avisa',
  },
];

test('SCRUM-2089 · un historial de más de 1 MiB se lee entero, sin ENOBUFS', () => {
  const raiz = temporal('scrum2089-');
  try {
    const g = (args, input) => execFileSync('git', args, { cwd: raiz, encoding: 'utf8', input, stdio: ['pipe', 'pipe', 'pipe'] });
    g(['init', '-q']);
    // Un solo commit con un asunto de 1,5 MiB: la misma salida de `git log` que miles de commits normales.
    const asunto = `SCRUM-7 ${'x'.repeat(1.5 * MIB)} fin`;
    g(['-c', 'user.name=prueba', '-c', 'user.email=prueba@example.invalid', '-c', 'commit.gpgsign=false',
      'commit', '-q', '--allow-empty', '-F', '-'], asunto);
    const sha = g(['rev-parse', 'HEAD']).trim();

    const r = censarTicket(7, { raiz, ref: sha });
    assert.equal(r.commits.length, 1, 'el commit tiene que salir en el censo');
    assert.ok(JSON.stringify(r.commits[0]).length > 1.5 * MIB, 'y con su asunto entero: no recortado');
  } finally {
    borrarTemporal(raiz);
  }
});

test('SCRUM-2089 · a la mitad del tope avisa, con la cifra; por debajo calla', () => {
  assert.equal(avisoDeTope(TOPE_DE_LECTURA / 2 - 1, 'git log'), null);
  const aviso = avisoDeTope(TOPE_DE_LECTURA / 2, 'git log');
  assert.match(aviso, /git log/);
  assert.match(aviso, /32\.0 MiB de 64 MiB/);
});
