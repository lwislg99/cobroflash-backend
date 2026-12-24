// tests/scrum774c-los-censos-miden-una-foto.test.mjs — SCRUM-774 (parte C)
//
// Los árboles de trabajo comparten refs: otra sesión hace `fetch` y las tuyas se mueven a media medida.
// Un censo que las lee dos veces publica un informe de dos árboles sin que nada falle. Aquí se MUEVEN las
// refs en medio y se exige que el informe siga siendo el de la foto (`instantanea()`, SCRUM-753).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { repoFixture, temporalDeFixtureGit, gitDeFixture } from './_censo-fixture.mjs';
import { instantanea } from '../scripts/_censo-alcanzabilidad.mjs';
import { censar } from '../scripts/censo-tablero-vs-arbol.mjs';
import { rastroDeLosTickets } from '../scripts/_rastro-del-ticket.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const gitEn = (raiz) => (...a) => execFileSync('git', a, { cwd: raiz, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
function clonDe(origen, raiz = temporalDeFixtureGit('foto-774c-')) {
  gitDeFixture(['clone', '--quiet', origen, raiz]);
  const g = gitEn(raiz);
  g('config', 'user.email', 'banco@example.invalid');
  g('config', 'user.name', 'banco');
  return { raiz, g };
}

/** Un origen propio (copia de la fixture de la casa) y un clon desechable suyo. */
function clon() {
  const origen = temporalDeFixtureGit('foto-774c-origen-');
  gitDeFixture(['clone', '--quiet', '--bare', repoFixture(), origen]);
  return { origen, ...clonDe(origen) };
}

test('SCRUM-774c · el censo del tablero sigue describiendo su foto aunque las refs se muevan después', () => {
  const { raiz, g } = clon();
  g('push', '--quiet', 'origin', 'HEAD:refs/heads/scrum-9771-estaba');
  const foto = instantanea({ raiz, traer: false });

  // Lo que hace otra sesión en medio: trae ramas nuevas y poda la que estaba.
  // DOS nuevas por una que se va: si fueran las mismas, el recuento cuadraría aunque fuera de otra lectura.
  g('push', '--quiet', 'origin', 'HEAD:refs/heads/scrum-9772-llega-tarde');
  g('push', '--quiet', 'origin', 'HEAD:refs/heads/scrum-9777-tambien');
  g('push', '--quiet', 'origin', '--delete', 'scrum-9771-estaba');

  const c = censar({ raiz, foto });
  const fila = (n) => c.filas.find((f) => f.numero === n);
  assert.ok(fila(9771), 'la rama que estaba en la foto ha desaparecido del censo: se han releído las refs');
  assert.ok(fila(9771).fuentes.includes('ramas'), 'el motor releyó las refs para este ticket en vez de usar las de la foto');
  assert.equal(fila(9772), undefined, 'ha entrado una rama que no estaba en la foto');
  assert.equal(c.poblacion.ticketsCensados, c.filas.length, 'la población y las filas son de dos lecturas distintas (el 454/453)');

  // Control: una foto NUEVA sí ve el movimiento. Sin él, lo de arriba pasaría con un censo que no lee nada.
  const despues = censar({ raiz, foto: instantanea({ raiz, traer: false }) });
  assert.ok(despues.filas.some((f) => f.numero === 9772) && !despues.filas.some((f) => f.numero === 9771));
});

test('SCRUM-774c · los commits de un ticket se cuentan contra la punta de la foto, no contra la de ahora', () => {
  const { raiz, g } = clon();
  g('push', '--quiet', 'origin', 'HEAD:refs/heads/scrum-9773-sin-commits');
  const foto = instantanea({ raiz, traer: false });
  g('commit', '--quiet', '--allow-empty', '-m', 'SCRUM-9773: entra a media medida');
  g('push', '--quiet', 'origin', 'HEAD:refs/heads/main'); // mueve también la ref de seguimiento, que es lo que se comparte

  const de = (f) => censar({ raiz, foto: f }).filas.find((x) => x.numero === 9773).commits.length;
  assert.equal(de(foto), 0, 'se ha contado un commit que no estaba en la punta de la foto');
  assert.equal(de(instantanea({ raiz, traer: false })), 1, 'control: con la foto nueva ese commit SÍ se ve');
});

test('SCRUM-774c · el rastro usa la foto que le dan y no saca otra', () => {
  const { raiz, g } = clon();
  const inst = instantanea({ raiz, traer: false });
  g('push', '--quiet', 'origin', 'HEAD:refs/heads/scrum-9774-llega-tarde');
  const r = rastroDeLosTickets({ raiz, inst });
  assert.equal(r.inst, inst);
  assert.equal(r.porTicket.has(9774), false);
  assert.equal(rastroDeLosTickets({ raiz, traer: false }).porTicket.has(9774), true, 'control: sin foto dada, saca una nueva y la ve');
});

test('SCRUM-774c · el censo del reparto firma con el sha del que leyó las entradas', (t) => {
  // El script mide el repo donde VIVE, así que se corre una copia dentro del clon.
  const { origen } = clon();
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'foto-774c-'));
  t.after(() => fs.rmSync(base, { recursive: true, force: true, maxRetries: 5 }));
  const raiz = path.join(base, 'mio');
  clonDe(origen, raiz);
  // Otra sesión mete una entrada en main y una rama. Este clon aún no ha hecho `fetch`.
  const otra = clonDe(origen, path.join(base, 'otra'));
  fs.writeFileSync(path.join(base, 'otra', 'docs', 'master', 'SCRUM-9775.md'), '# SCRUM-9775 · entra mientras este clon no miraba\n');
  otra.g('add', 'docs/master/SCRUM-9775.md');
  otra.g('commit', '--quiet', '-m', 'SCRUM-9775: entrada nueva');
  const nuevo = otra.g('rev-parse', 'HEAD');
  otra.g('push', '--quiet', 'origin', 'HEAD:refs/heads/main', 'HEAD:refs/heads/scrum-9776-otra');

  fs.cpSync(path.join(RAIZ, 'scripts'), path.join(raiz, 'scripts'), { recursive: true });
  fs.mkdirSync(path.join(raiz, 'tests'), { recursive: true });
  for (const f of fs.readdirSync(path.join(RAIZ, 'tests')).filter((x) => /^_.*\.mjs$/.test(x))) {
    fs.copyFileSync(path.join(RAIZ, 'tests', f), path.join(raiz, 'tests', f));
  }
  const jira = path.join(raiz, 'jira.json');
  fs.writeFileSync(jira, JSON.stringify([{ key: 'SCRUM-9775', estado: 'Tareas por hacer' }]));
  const p = spawnSync(process.execPath, [path.join(raiz, 'scripts', 'censo-reparto.mjs'), '--jira', jira], { cwd: raiz, encoding: 'utf8' });
  assert.equal(p.status, 0, p.stderr);
  assert.ok(p.stdout.includes(`= ${nuevo}`), 'no firma con la punta recién traída');
  assert.match(p.stdout, /SCRUM-9775 .*docs\/master\/SCRUM-9775\.md/,
    'firma con un commit cuyas entradas no ha leído: SCRUM-9775 está en ese commit y no sale como desfase');
});

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // el censo del tablero vuelve a releer las refs al contar la población
    fichero: 'scripts/censo-tablero-vs-arbol.mjs',
    de: 'poblacion: poblacionDe(raiz, foto)',
    a: 'poblacion: poblacionDe(raiz)',
    cae: 'SCRUM-774c · el censo del tablero sigue describiendo su foto aunque las refs se muevan después',
  },
  {
    // el motor recibe el nombre de main y no el sha de la foto
    fichero: 'scripts/censo-tablero-vs-arbol.mjs',
    de: 'nombresDeRama, ...(foto.sha ? { ref: foto.sha } : {}) });',
    a: 'nombresDeRama });',
    cae: 'SCRUM-774c · los commits de un ticket se cuentan contra la punta de la foto, no contra la de ahora',
  },
];
