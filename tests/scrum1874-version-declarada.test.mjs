// tests/scrum1874-version-declarada.test.mjs — SCRUM-1874 · cada registro NUEVO dice a qué versión pertenece
//
// D: `scripts/equipo/version-declarada.mjs` + `docs/equipo/version-en-curso`. C: `scripts/equipo/sin-version.mjs`.
//
// 🔴 EL GUARD ES INFORMATIVO (decisión del orquestador; renovada el 23-dic-2026, SCRUM-1874c): sobre el árbol REAL este
// fichero sólo CUENTA (lo imprime como diagnóstico) y no cae por un registro sin línea. Lo que SÍ cae
// es el instrumento: si deja de nombrar un registro nuevo sin línea, si da por nuevo uno viejo, o si
// sin base dice «0» en vez de NO PUDE MIRAR. Los casos de repositorio corren en `os.tmpdir()`, fuera
// del árbol (SCRUM-824), con un `main` propio para que `baseDeLaRama` tenga contra qué medir.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import {
  juzgarRegistro, lineasDeVersion, parsearVersion, leerVersionesAbiertas, medirRama, OBLIGATORIO, FICHERO_EN_CURSO,
} from '../scripts/equipo/version-declarada.mjs';
import { leerLista, cotejar, lineaSinVersion, edadLegible, registrosDeLaSemana, porDia, rachaDe } from '../scripts/equipo/sin-version.mjs';
import { baseDeLaRama } from './_base-de-la-rama.mjs';
import { temporal, borrarTemporal } from './_temporal.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CLI = path.join(RAIZ, 'scripts', 'equipo', 'version-declarada.mjs');
const ABIERTAS = [{ nombre: '1.1', ticket: 'SCRUM-1835' }, { nombre: '2.2', ticket: null }];

// 🔴 MUTACIONES_QUE_ME_TUMBAN · SCRUM-745. Cada una imita el defecto que este test promete cazar.
// Se ejecutan con `npm run meta:mutaciones`: aplica, exige el ROJO, restaura y compara bytes.
export const MUTACIONES_QUE_ME_TUMBAN = [
  // ① «NUEVO» DEJA DE SER «AÑADIDO»: también cuentan los modificados, y un registro viejo tocado se acusa.
  {
    fichero: 'scripts/equipo/version-declarada.mjs',
    de: "'--diff-filter=A', base.sha",
    a: "'--diff-filter=AM', base.sha",
    cae: 'SCRUM-1874 · 🔴 un registro NUEVO sin línea se NOMBRA; uno viejo tocado, no',
  },
  // ② LOS SIN RASTREAR SE PIERDEN: el registro que aún no se ha commiteado (el de guards:entrada antes del push).
  {
    fichero: 'scripts/equipo/version-declarada.mjs',
    de: "'ls-files', '--others', '--exclude-standard', '--', 'docs/master/'",
    a: "'ls-files', '--', 'docs/master/NADA'",
    cae: 'SCRUM-1874 · 🔴 un registro NUEVO sin línea se NOMBRA; uno viejo tocado, no',
  },
  // ③ UNA VERSIÓN CERRADA PASA: se compara sólo que haya línea, no cuál.
  {
    fichero: 'scripts/equipo/version-declarada.mjs',
    de: '  const abierta = abiertas.find((a) => a.nombre === v.nombre);',
    a: '  const abierta = abiertas.find((a) => a.nombre === v.nombre) || {};',
    cae: 'SCRUM-1874 · 🔴 juzgarRegistro: sin línea, otra versión, dos líneas y mal formada NO pasan',
  },
  // ④ SIN BASE SE DICE «0 NUEVOS»: el «no pude mirar» se lee como «todos declaran».
  {
    fichero: 'scripts/equipo/version-declarada.mjs',
    de: "  if (!nuevos.base) return { ciego: nuevos.motivo };",
    a: "  if (!nuevos.base) return { abiertas: abiertas.texto, base: { sha: '0000000000000', ref: '?' }, filas: [], sinDeclarar: [] };",
    cae: 'SCRUM-1874 · 🔴 sin base de la rama: NO PUDE MIRAR (salida 2), nunca «0 nuevos»',
  },
  // ⑤ EL COTEJO DE RONDA PIERDE EL PR: la rama pisa la fila del PR abierto y sale como «rama».
  {
    fichero: 'scripts/equipo/sin-version.mjs',
    de: '  for (const r of ramas) if (!porRama.has(r.rama)) porRama.set(',
    a: '  for (const r of ramas) porRama.set(',
    cae: 'SCRUM-1874 · 🔴 cotejar: PR y rama se cuentan UNA vez; sin número aparte; la línea tiene la forma pedida',
  },
  // ⑥ SÓLO CUENTA LA PRIMERA DE LA LISTA: se vuelve a «una versión en curso» y se rechazan las demás abiertas.
  {
    fichero: 'scripts/equipo/version-declarada.mjs',
    de: 'juzgarRegistro(texto, abiertas.versiones)',
    a: 'juzgarRegistro(texto, abiertas.versiones.slice(0, 1))',
    cae: 'SCRUM-1874c · 🔴 la LISTA de abiertas: una que no es la primera PASA; una cerrada o desconocida CAE',
  },
  // ⑦ LA SEMANA JUZGA CON LA LISTA DE HOY: cerrar una versión vuelve malos los registros que nacieron bien.
  {
    fichero: 'scripts/equipo/sin-version.mjs',
    de: "git('show', `${commit}:${FICHERO_EN_CURSO}`)",
    a: "git('show', `${sha}:${FICHERO_EN_CURSO}`)",
    cae: 'SCRUM-1874c · 🔴 la semana: cada registro se juzga con las abiertas de SU merge, y un día vacío no es un 0 %',
  },
  // ⑧ UN DÍA SIN REGISTROS ROMPE LA RACHA (o la suma): c.24067 dice que se salta.
  {
    fichero: 'scripts/equipo/sin-version.mjs',
    de: 'if (d.pct === null) continue;',
    a: 'if (d.pct === null) return { dias, rota: d.dia };',
    cae: 'SCRUM-1874d · 🔴 la racha: un día sin registros se SALTA (ni rompe ni suma), y hoy no cuenta hasta que acaba',
  },
];

// ── repositorios de usar y tirar ──────────────────────────────────────────────────────────────
const g = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
function escribir(dir, rel, texto) {
  fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
  fs.writeFileSync(path.join(dir, rel), texto, 'utf8');
}
/** Repo con `main` (version-en-curso + un registro VIEJO sin línea) y una rama encima. */
function repo({ conMain = true } = {}) {
  const dir = temporal('scrum1874-'); // os.tmpdir(), y se borra al salir aunque un assert caiga (SCRUM-864c)
  g(dir, 'init', '-q', '-b', conMain ? 'main' : 'otra');
  g(dir, 'config', 'user.email', 'banco@example.invalid');
  g(dir, 'config', 'user.name', 'banco');
  g(dir, 'config', 'core.autocrlf', 'false');
  escribir(dir, FICHERO_EN_CURSO, '1.1 (SCRUM-1835)\n');
  escribir(dir, 'docs/master/SCRUM-1.md', '# SCRUM-1 · viejo, de antes de la regla\n');
  g(dir, 'add', '-A');
  g(dir, 'commit', '-q', '-m', 'base');
  if (conMain) g(dir, 'checkout', '-q', '-b', 'scrum-9-rama');
  return dir;
}
const tirar = (dir) => borrarTemporal(dir);
// `--anotar` es lo que pide el paso del CI: las líneas `::warning`. Por argumento y no por el entorno,
// para que ni el script ni este test lean una señal del entorno (tope de SCRUM-702).
const correr = (dir, ...mas) => spawnSync(process.execPath, [CLI, '--raiz', dir, ...mas], { encoding: 'utf8', timeout: 30_000 });

// ─────────────────────────────────────────────────────────────────────────────────────────────
test('SCRUM-1874 · 🔴 juzgarRegistro: sin línea, otra versión, dos líneas y mal formada NO pasan', () => {
  assert.deepEqual(juzgarRegistro('# SCRUM-9\n\ncuerpo', ABIERTAS), { ok: false, motivo: 'sin línea «Versión:»' });
  const otra = juzgarRegistro('Versión: 1.0 (SCRUM-1700)\n', ABIERTAS);
  assert.equal(otra.ok, false, 'una pieza atribuida a una versión CERRADA pasó como declarada');
  assert.match(otra.motivo, /nombra la 1\.0, que no está abierta; abiertas: 1\.1 · 2\.2/);
  assert.equal(juzgarRegistro('Versión: 1.1 (SCRUM-1)\n', ABIERTAS).ok, false, 'la 1.1 con otro ticket pasó');
  assert.equal(juzgarRegistro('Versión: 1.1\nVersión: mantenimiento\n', ABIERTAS).ok, false, 'dos líneas pasaron');
  assert.equal(juzgarRegistro('Versión: la que toque, ya veremos\n', ABIERTAS).ok, false, 'texto libre pasó');
  assert.equal(juzgarRegistro('Versión: mantenimiento (SCRUM-1835)\n', ABIERTAS).ok, false, 'mantenimiento con otro ticket pasó');
  assert.equal(juzgarRegistro('Versión:\n', ABIERTAS).ok, false, 'una línea vacía pasó');
  // La línea va AL PRINCIPIO de la línea: citada en prosa no cuenta.
  assert.equal(juzgarRegistro('se escribe «Versión: 1.1 (SCRUM-1835)» al principio\n', ABIERTAS).ok, false);
});

test('SCRUM-1874 · CONTROL juzgarRegistro: las formas buenas pasan (también en CRLF y en negrita)', () => {
  assert.deepEqual(juzgarRegistro('# SCRUM-9\r\n\r\nVersión: 1.1 (SCRUM-1835)\r\n', ABIERTAS), { ok: true, como: 'abierta' });
  assert.deepEqual(juzgarRegistro('Versión: 1.1\n', ABIERTAS), { ok: true, como: 'abierta' });
  assert.deepEqual(juzgarRegistro('**Versión:** 1.1 (SCRUM-1835)\n', ABIERTAS), { ok: true, como: 'abierta' });
  assert.deepEqual(juzgarRegistro('Versión: mantenimiento (SCRUM-1859)\n', ABIERTAS), { ok: true, como: 'mantenimiento' });
  assert.deepEqual(juzgarRegistro('Versión: mantenimiento\n', ABIERTAS), { ok: true, como: 'mantenimiento' });
  assert.deepEqual(lineasDeVersion('a\nVersión: x\nb'), ['x']);
  assert.deepEqual(parsearVersion('1.1 (SCRUM-1835)'), { nombre: '1.1', ticket: 'SCRUM-1835' });
});

test('SCRUM-1874c · el fichero de versiones abiertas es una lista de NÚMEROS y se lee; los malos NO dan versión', () => {
  const real = leerVersionesAbiertas(RAIZ);
  assert.ok(!real.error, `🔴 ${FICHERO_EN_CURSO} del árbol no se lee: ${real.error}`);
  assert.ok(real.versiones.length > 0);
  const dir = temporal('scrum1874-f-');
  try {
    assert.match(leerVersionesAbiertas(dir).error, /no existe/);
    for (const [contenido, dice] of [['\n', /ninguna versión abierta/], ['2.1\n2.1\n', /dos veces/],
      ['2.1\n2.2 Con su nombre largo\n', /no es un número/], ['2.1\nmantenimiento (SCRUM-1859)\n', /no es un número/]]) {
      escribir(dir, FICHERO_EN_CURSO, contenido);
      assert.match(leerVersionesAbiertas(dir).error || '(sin error)', dice, `«${contenido}» dio versión`);
    }
    escribir(dir, FICHERO_EN_CURSO, '2.1\r\n2.2\r\n'); // CRLF: dos versiones, no una rara
    assert.deepEqual(leerVersionesAbiertas(dir).versiones.map((v) => v.nombre), ['2.1', '2.2']);
  } finally { tirar(dir); }
});

test('SCRUM-1874 · 🔴 un registro NUEVO sin línea se NOMBRA; uno viejo tocado, no', () => {
  const dir = repo();
  try {
    escribir(dir, 'docs/master/SCRUM-1.md', '# SCRUM-1 · viejo, con un tramo nuevo\n\nmás texto\n'); // viejo TOCADO
    escribir(dir, 'docs/master/SCRUM-9.md', '# SCRUM-9 · nuevo, commiteado, sin línea\n');
    escribir(dir, 'docs/master/SCRUM-10.md', '# SCRUM-10 · nuevo y bien\n\nVersión: 1.1 (SCRUM-1835)\n');
    g(dir, 'add', '-A');
    g(dir, 'commit', '-q', '-m', 'rama');
    escribir(dir, 'docs/master/SCRUM-11.md', '# SCRUM-11 · nuevo SIN RASTREAR, sin línea\n');
    escribir(dir, 'docs/otra/SCRUM-12.md', '# fuera de docs/master: no es un registro\n');

    const r = medirRama(dir);
    assert.ok(!r.ciego, `salió ciego en un repo con main: ${r.ciego}`);
    assert.deepEqual(r.filas.map((f) => f.fichero), ['docs/master/SCRUM-10.md', 'docs/master/SCRUM-11.md', 'docs/master/SCRUM-9.md'],
      'la población de «nuevos» no es la que git da como añadida + sin rastrear');
    assert.deepEqual(r.sinDeclarar.map((f) => f.fichero), ['docs/master/SCRUM-11.md', 'docs/master/SCRUM-9.md']);

    // La línea de órdenes: INFORMATIVO → sale 0, pero los NOMBRA; con `--anotar` (el CI), como ::warning sobre el fichero.
    const cli = correr(dir, '--anotar');
    assert.equal(cli.status, OBLIGATORIO ? 1 : 0, `salida ${cli.status}\n${cli.stdout}${cli.stderr}`);
    assert.match(cli.stdout, /registros NUEVOS \.\.\. 3 · declaran 1 · sin declarar 2/);
    assert.match(cli.stdout, /::warning file=docs\/master\/SCRUM-9\.md::SCRUM-1874 · sin línea «Versión:»/);
    assert.match(cli.stdout, /::warning file=docs\/master\/SCRUM-11\.md::/);
    assert.doesNotMatch(cli.stdout, /SCRUM-1\.md/, 'acusó al registro VIEJO que la rama sólo toca');
  } finally { tirar(dir); }
});

test('SCRUM-1874c · 🔴 la LISTA de abiertas: una que no es la primera PASA; una cerrada o desconocida CAE', () => {
  const dir = repo();
  try {
    escribir(dir, FICHERO_EN_CURSO, '2.1\n2.2\n');
    escribir(dir, 'docs/master/SCRUM-20.md', '# la primera de la lista\n\nVersión: 2.1\n');
    escribir(dir, 'docs/master/SCRUM-21.md', '# abierta, y NO es la primera\n\nVersión: 2.2\n');
    escribir(dir, 'docs/master/SCRUM-22.md', '# cerrada\n\nVersión: 1.10 (SCRUM-1973)\n');
    escribir(dir, 'docs/master/SCRUM-23.md', '# desconocida, con ticket\n\nVersión: Hotfix del piloto (SCRUM-1893)\n');
    escribir(dir, 'docs/master/SCRUM-24.md', '# de ninguna versión\n\nVersión: mantenimiento (SCRUM-1859)\n');
    const cli = correr(dir, '--anotar');
    assert.equal(cli.status, OBLIGATORIO ? 1 : 0, `salida ${cli.status}\n${cli.stdout}${cli.stderr}`);
    assert.match(cli.stdout, /registros NUEVOS \.\.\. 5 · declaran 3 · sin declarar 2/);
    for (const n of [22, 23]) assert.match(cli.stdout, new RegExp(`::warning file=docs/master/SCRUM-${n}\\.md::`), `la ${n} no se marcó`);
    for (const n of [20, 21, 24]) assert.doesNotMatch(cli.stdout, new RegExp(`::warning file=docs/master/SCRUM-${n}\\.md::`), `la ${n} se marcó y es buena`);
  } finally { tirar(dir); }
});

test('SCRUM-1874 · 🔴 sin base de la rama: NO PUDE MIRAR (salida 2), nunca «0 nuevos»', () => {
  const dir = repo({ conMain: false }); // sin main ni origin: merge-base no resuelve
  try {
    escribir(dir, 'docs/master/SCRUM-9.md', '# SCRUM-9 sin línea\n');
    assert.match(medirRama(dir).ciego || '(no salió ciego)', /sin base de la rama/);
    const cli = correr(dir);
    assert.equal(cli.status, 2, `sin base tenía que salir 2 y salió ${cli.status}\n${cli.stdout}`);
    assert.match(cli.stdout, /NO PUDE MIRAR/);
  } finally { tirar(dir); }
});

test('SCRUM-1874 · CONTROL: una rama que no crea registros da 0 nuevos y sale 0 (el cero bueno)', () => {
  const dir = repo();
  try {
    const cli = correr(dir);
    assert.equal(cli.status, 0, cli.stdout);
    assert.match(cli.stdout, /registros NUEVOS \.\.\. 0/);
  } finally { tirar(dir); }
});

test('SCRUM-1874 · el árbol REAL: se mide y se CUENTA (informativo: no cae por un registro sin línea)', (t) => {
  // La base se pregunta al motor canónico (SCRUM-723), no a la punta móvil de `origin/main`.
  if (!baseDeLaRama(RAIZ)) {
    t.skip('sin base de la rama en este checkout (baseDeLaRama da null): el CI la trae, ci.yml');
    return;
  }
  const r = medirRama(RAIZ);
  assert.ok(!r.ciego, `🔴 con base de la rama resuelta, el árbol real salió ciego: ${r.ciego}`);
  t.diagnostic(`versiones abiertas ${r.abiertas} · registros nuevos ${r.filas.length} · sin declarar ${r.sinDeclarar.length}`
    + (r.sinDeclarar.length ? ` (${r.sinDeclarar.map((f) => f.fichero).join(', ')})` : ''));
  // El registro de este ticket se estrena a sí mismo declarando «mantenimiento» (descripción de SCRUM-1874).
  const propio = fs.readFileSync(path.join(RAIZ, 'docs', 'master', 'SCRUM-1874.md'), 'utf8');
  assert.deepEqual(juzgarRegistro(propio, leerVersionesAbiertas(RAIZ).versiones), { ok: true, como: 'mantenimiento' });
});

test('SCRUM-1874c · 🔴 la semana: cada registro se juzga con las abiertas de SU merge, y un día vacío no es un 0 %', () => {
  const dir = repo();
  try {
    const entrar = (rama, n, texto, lista) => {
      g(dir, 'checkout', '-q', '-B', rama, 'main');
      escribir(dir, `docs/master/SCRUM-${n}.md`, texto);
      if (lista) escribir(dir, FICHERO_EN_CURSO, lista);
      g(dir, 'add', '-A');
      g(dir, 'commit', '-q', '-m', rama);
      g(dir, 'checkout', '-q', 'main');
      g(dir, 'merge', '-q', '--no-ff', '-m', `merge ${rama}`, rama);
    };
    entrar('scrum-30-a', 30, '# buena con la lista de entonces\n\nVersión: 1.1 (SCRUM-1835)\n');
    entrar('scrum-31-b', 31, '# cierra la 1.1\n\nVersión: 2.1\n', '2.1\n2.2\n');
    entrar('scrum-32-c', 32, '# nombra la 1.1 ya CERRADA\n\nVersión: 1.1 (SCRUM-1835)\n');
    const punta = g(dir, 'rev-parse', 'HEAD').trim(); // un SHA, como el que le pasa `--semana`
    const ahora = new Date(g(dir, 'log', '-1', '--format=%cI', 'HEAD').trim());
    const filas = registrosDeLaSemana(dir, punta, ahora);
    const de = (n) => filas.find((f) => f.fichero === `docs/master/SCRUM-${n}.md`);
    assert.deepEqual([30, 31, 32].map((n) => de(n)?.ok), [true, true, false], JSON.stringify(filas));
    assert.equal(registrosDeLaSemana(dir, punta, new Date(ahora.getTime() + 8 * 86400000)).length, 0, 'contó registros de fuera de la ventana');
  } finally { tirar(dir); }

  const dias = porDia([{ dia: '2026-12-23', ok: true }, { dia: '2026-12-23', ok: false }, { dia: '2026-12-21', ok: true }], new Date('2026-12-23T09:00:00Z'));
  assert.deepEqual(dias.map((d) => [d.dia, d.pct]), [
    ['2026-12-17', null],
    ['2026-12-18', null],
    ['2026-12-19', null],
    ['2026-12-20', null],
    ['2026-12-21', 100],
    ['2026-12-22', null],
    ['2026-12-23', 50],
  ]);
});

test('SCRUM-1874d · 🔴 la racha: un día sin registros se SALTA (ni rompe ni suma), y hoy no cuenta hasta que acaba', () => {
  const ahora = new Date('2026-12-23T09:00:00Z');
  const bien = (...dias) => dias.map((d) => ({ dia: `2026-12-${d}`, ok: true }));
  const mal = (d) => ({ dia: `2026-12-${d}`, ok: false });
  // 7 días CON registros, con un fin de semana vacío (19 y 20) en medio: son 9 días de calendario.
  const siete = bien(14, 15, 16, 17, 18, 21, 22);
  assert.deepEqual(rachaDe([...siete, mal(13)], ahora, 28), { dias: 7, rota: '2026-12-13' });
  // El vacío tampoco suma: quitando uno de los días con registros quedan 6, aunque pasen los mismos días.
  assert.deepEqual(rachaDe([...siete.filter((f) => f.dia !== '2026-12-16'), mal(13)], ahora, 28), { dias: 6, rota: '2026-12-13' });
  // Hoy está a medias: ni un mal rato la rompe ni uno bueno la completa.
  assert.equal(rachaDe([...siete, mal(23)], ahora, 28).dias, 7);
  assert.equal(rachaDe(bien(23), ahora, 28).dias, 0);
  // El umbral es POR ENCIMA del 90 %: 9 de 10 la rompe.
  const nueve = Array.from({ length: 9 }, () => bien(22)[0]);
  assert.deepEqual(rachaDe([...nueve, mal(22)], ahora, 28), { dias: 0, rota: '2026-12-22' });
  // Sin nada que la rompa en la ventana, se dice (`rota: null`): quien mide tiene que mirar más atrás.
  assert.deepEqual(rachaDe(siete, ahora, 28), { dias: 7, rota: null });
});

// ── C · el cotejo de ronda ─────────────────────────────────────────────────────────────────────
test('SCRUM-1874 · 🔴 leerLista: comentarios fuera, una línea sin clave es ERROR (no se salta)', () => {
  const { tickets, errores } = leerLista('# de Jira, 27-nov\n\nSCRUM-1835 1.1\nscrum-0042\nSCRUM-1870   1.1 (SCRUM-1835)\n');
  assert.deepEqual([...tickets.entries()], [[1835, '1.1'], [42, ''], [1870, '1.1 (SCRUM-1835)']]);
  assert.deepEqual(errores, []);
  const mala = leerLista('SCRUM-1\n1870 1.1\n');
  assert.equal(mala.errores.length, 1, 'una línea sin clave SCRUM-N se perdió en silencio');
  assert.match(mala.errores[0], /línea 2/);
});

test('SCRUM-1874 · 🔴 cotejar: PR y rama se cuentan UNA vez; sin número aparte; la línea tiene la forma pedida', () => {
  const ahora = new Date('2026-11-27T12:00:00Z');
  const r = cotejar({
    prs: [{ numero: 3471, rama: 'scrum-1870-generador-panel', creado: '2026-11-25T12:00:00Z' },
      { numero: 3500, rama: 'scrum-1835b-algo', creado: '2026-11-27T09:30:00Z' }],
    ramas: [{ rama: 'scrum-1870-generador-panel', fecha: '2026-11-26T10:00:00Z' },
      { rama: 'scrum-38-staging-expres', fecha: '2026-07-13T00:00:00Z' },
      { rama: 'espera/sin-numero', fecha: '2026-10-01T00:00:00Z' }],
    conVersion: new Map([[1835, '1.1']]),
  });
  assert.deepEqual(r.sinVersion.map((f) => f.rama), ['scrum-38-staging-expres', 'scrum-1870-generador-panel'],
    'la rama con PR abierto salió dos veces, o una con versión se coló');
  assert.deepEqual(r.conVersion.map((f) => f.pr), [3500]);
  assert.deepEqual(r.sinNumero.map((f) => f.rama), ['espera/sin-numero']);
  const conPr = r.sinVersion.find((f) => f.pr);
  assert.equal(lineaSinVersion(conPr, ahora), 'PR #3471 (scrum-1870) sin versión declarada, edad 2 d');
  assert.equal(lineaSinVersion(r.sinVersion[0], ahora), 'rama scrum-38-staging-expres (scrum-38) sin versión declarada, edad 137 d');
  assert.equal(edadLegible('2026-11-27T09:30:00Z', ahora), '2 h');
  assert.equal(edadLegible(null, ahora), '?', 'una fecha ilegible no puede leerse como «de hoy»');
});
