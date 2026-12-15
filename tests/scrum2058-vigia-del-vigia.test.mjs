// tests/scrum2058-vigia-del-vigia.test.mjs — SCRUM-2058 · el vigía del despliegue calla y nadie lo dice
//
// El 14-dic el cron «cada 2 h» de `vigia-despliegue.yml` calló 13,7 h, y al lanzarlo a mano su paso
// «Cerrar el aviso (SCRUM-1605)» cayó en rojo porque la API de Issues no contestó una vez. Medido el
// 15-dic: 99 ejecuciones por cron desde el 7-nov, hueco mediano 8,2 h, p90 14,4 h, máximo 24,7 h.
//
// Lo que se prueba, siempre DENTRO del mecanismo (la decisión pura, el CLI que corre el workflow con un
// `gh` doble, y el cableado del YAML):
//   ① reintentos: la API que falla 2 veces contesta al 3.º; la que falla 3 sigue siendo rojo;
//   ② el juicio: una ejecución vieja se relanza sin abrir Issue; si ya se relanzó, Issue; si la API no
//      contesta, rojo; nunca verde sin haber mirado;
//   ③ el aviso: el relanzamiento que falla da Issue + rojo; al volver a mirar, el aviso se cierra;
//   ④ el YAML: un solo `gh workflow run`, con el nombre literal; `actions: write` sólo en `relanzar`.
// Lo que NO prueba: que GitHub dispare los eventos, ni que el GITHUB_TOKEN cree la ejecución (registro).
// Las mutaciones que lo tumban, en `docs/master/evidencias/SCRUM-2058/mutar-2058.mjs`.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

// Catálogo del meta-guard (SCRUM-1387): cada mecanismo, visto en rojo dentro de este test. Lo corre también
// `docs/master/evidencias/SCRUM-2058/mutar-2058.mjs`, que las lee de aquí.
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // Sin reintentos: un solo intento contra la API.
    fichero: 'scripts/vigia-despliegue-aviso.mjs',
    de: 'for (let i = 1; i <= n; i++) {',
    a: 'for (let i = 1; i <= 1; i++) {',
    cae: 'la API que falla 2 veces contesta al 3.º intento',
  },
  {
    // El CLI con los intentos agotados no da salida 1.
    fichero: 'scripts/vigia-despliegue-aviso.mjs',
    de: "if (!r.ok) { console.error(`gh api · NO CONTESTÓ",
    a: "if (false) { console.error(`gh api · NO CONTESTÓ",
    cae: 'CLI `api` con un gh que falla 3 veces',
  },
  {
    // Sin margen: una ejecución de hace 13,6 h pasa por «al día».
    fichero: 'scripts/vigia-despliegue-aviso.mjs',
    de: 'if (ahora - tUltima <= margenH * 3.6e6) {',
    a: 'if (ahora - tUltima <= 1e15) {',
    cae: 'ejecución vieja (el 14-dic, 13,6 h)',
  },
  {
    // Relanza otra vez en el mismo hueco.
    fichero: 'scripts/vigia-despliegue-aviso.mjs',
    de: 'if (relanzada) {',
    a: 'if (false) {',
    cae: 'si YA SE RELANZÓ en este hueco',
  },
  {
    // Con el aviso abierto, relanza.
    fichero: 'scripts/vigia-despliegue-aviso.mjs',
    de: 'if (base.aviso !== null) {',
    a: 'if (false) {',
    cae: 'con el aviso YA ABIERTO no se relanza otra vez',
  },
  {
    // La API sin ejecuciones se lee como «al día».
    fichero: 'scripts/vigia-despliegue-aviso.mjs',
    de: 'if (!lista) return ciego(',
    a: "if (!lista) return { veredicto: 'al-dia', motivo: '', ...base } || ciego(",
    cae: 'si la API falla, ROJO',
  },
  {
    // Un relanzamiento fallido sale verde.
    fichero: 'scripts/vigia-despliegue-aviso.mjs',
    de: "if (relanzamiento === 'confirmado') {",
    a: 'if (true) {',
    cae: 'si el relanzamiento falla, Issue y ROJO',
  },
  {
    // El workflow a relanzar, por variable en vez de literal.
    fichero: '.github/workflows/vigia-del-vigia.yml',
    de: 'gh workflow run vigia-despliegue.yml --repo',
    a: 'gh workflow run "$WORKFLOW" --repo',
    cae: 'un solo `gh workflow run`, con vigia-despliegue.yml LITERAL',
  },
  {
    // Escritura en Actions a nivel de workflow.
    fichero: '.github/workflows/vigia-del-vigia.yml',
    de: 'permissions: {}',
    a: 'permissions:\n  actions: write',
    cae: '`actions: write` SÓLO en el job `relanzar`',
  },
  {
    // Vuelve el `gh api` sin reintento en «Cerrar el aviso».
    fichero: '.github/workflows/vigia-despliegue.yml',
    de: 'if ! ISSUES="$(node scripts/vigia-despliegue-aviso.mjs api "repos/$REPO/issues?state=open&per_page=100" --paginate)"; then',
    a: 'if ! ISSUES="$(gh api "repos/$REPO/issues?state=open&per_page=100" --paginate 2>/dev/null)"; then',
    cae: '«Cerrar el aviso» pide los Issues CON reintentos',
  },
];

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MODULO = path.join(RAIZ, 'scripts', 'vigia-despliegue-aviso.mjs');
const m = await import(pathToFileURL(MODULO).href);
const { TITULO_DE_CORRIDA_DE_SIMULACRO } = await import(pathToFileURL(path.join(RAIZ, 'scripts', 'equipo', 'latido.mjs')).href);
const WF = path.join(RAIZ, '.github', 'workflows');
// SIN las líneas de comentario (A23 nº 2): el comentario que explica el lanzamiento CONTIENE «gh workflow run».
// Se parte por /\r?\n/ (A23 nº 3). Los comentarios al final de una línea de código se quedan: aquí no los hay en lo que se mira.
const YAML_VV = fs.readFileSync(path.join(WF, 'vigia-del-vigia.yml'), 'utf8')
  .split(/\r?\n/).filter((l) => !/^\s*#/.test(l)).join('\n');
const YAML_VD = fs.readFileSync(path.join(WF, 'vigia-despliegue.yml'), 'utf8');

const H = 3.6e6;
const AHORA = Date.parse('2026-12-14T15:00:00Z');
const hace = (horas) => new Date(AHORA - horas * H).toISOString();
/** Una ejecución con la forma de la API de Actions. */
const run = (o) => ({ id: 1, event: 'schedule', status: 'completed', conclusion: 'success', display_title: 'Vigía del despliegue',
  html_url: 'https://github.com/x/y/actions/runs/1', ...o, run_started_at: o.run_started_at || o.created_at });
// El caso real del 14-dic: la última por cron, a las 01:25:47Z; a las 15:00Z llevaba 13,6 h.
const VIEJA = run({ id: 49191644329, created_at: '2026-12-14T01:25:47Z' });
const AVISO = { number: 3700, body: `calla…\n\n${m.MARCA_DE_SILENCIO}\n` };
const OTRO = { number: 3701, body: 'otro Issue' };
const juzgar = (runs, issues = [OTRO]) => m.juzgarSilencio({ runs: { workflow_runs: runs }, issues, ahora: AHORA });

// ── ① reintentos ──────────────────────────────────────────────────────────────────────────────

test('① reintentos: la API que falla 2 veces contesta al 3.º intento, sin dar rojo', async () => {
  let llamadas = 0;
  const esperas = [];
  const r = await m.conReintentos(() => { llamadas++; if (llamadas <= 2) throw new Error('HTTP 502'); return 'ok'; },
    { intentos: 3, esperaMs: 10, dormir: async (ms) => { esperas.push(ms); } });
  assert.deepEqual([r.ok, r.valor, r.intentos, llamadas], [true, 'ok', 3, 3]);
  assert.deepEqual(esperas, [10, 20], 'espera creciente entre intentos');
  assert.equal(r.errores.length, 2);
});

test('① reintentos: la API que falla 3 veces sigue siendo ROJO (ok:false), y 0 intentos no es «bien»', async () => {
  let llamadas = 0;
  const r = await m.conReintentos(() => { llamadas++; throw new Error('HTTP 502'); }, { intentos: 3, esperaMs: 0 });
  assert.deepEqual([r.ok, llamadas, r.errores.length], [false, 3, 3]);
  let nunca = 0;
  const cero = await m.conReintentos(() => { nunca++; return 'x'; }, { intentos: 0 });
  assert.deepEqual([cero.ok, nunca], [false, 0]);
  assert.equal(m.INTENTOS_DE_LA_API, 3);
});

/** Un `gh` doble: falla las `fallos` primeras llamadas y luego contesta `salida`. Cuenta sus llamadas en un fichero. */
function dobleDeGh(fallos, salida) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'scrum2058-'));
  const contador = path.join(dir, 'llamadas.txt');
  const doble = path.join(dir, 'gh-doble.mjs');
  fs.writeFileSync(doble, [
    "import fs from 'node:fs';",
    `const f = ${JSON.stringify(contador)};`,
    "const n = (fs.existsSync(f) ? Number(fs.readFileSync(f, 'utf8')) : 0) + 1;",
    'fs.writeFileSync(f, String(n));',
    `if (n <= ${fallos}) { process.stderr.write('HTTP 502: Bad Gateway'); process.exit(1); }`,
    `process.stdout.write(${JSON.stringify(salida)});`,
  ].join('\n'));
  const llamar = (...args) => spawnSync(process.execPath, [MODULO, 'api', ...args], {
    encoding: 'utf8',
    env: { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, VIGIA_GH: JSON.stringify([process.execPath, doble]), VIGIA_ESPERA_MS: '0' },
  });
  return { llamar, llamadas: () => Number(fs.readFileSync(contador, 'utf8')) };
}

test('① CLI `api` con un gh que falla 2 veces: reintenta y devuelve la respuesta entera (salida 0)', () => {
  const salida = JSON.stringify([AVISO, OTRO]);
  const d = dobleDeGh(2, salida);
  const r = d.llamar('repos/x/y/issues?state=open', '--paginate');
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stdout, salida);
  assert.equal(d.llamadas(), 3);
  assert.match(r.stderr, /intento 1\/3: gh api salió 1: HTTP 502/);
});

test('🔴 ① CLI `api` con un gh que falla 3 veces: salida 1 y NADA en stdout (no «[]»)', () => {
  const d = dobleDeGh(3, '[]');
  const r = d.llamar('repos/x/y/issues?state=open');
  assert.equal(r.status, 1);
  assert.equal(r.stdout, '');
  assert.equal(d.llamadas(), 3);
  assert.match(r.stderr, /NO CONTESTÓ tras 3 intento/);
  // CONTROL: el mismo doble sin fallos contesta a la primera.
  const bien = dobleDeGh(0, '[1]');
  assert.deepEqual([bien.llamar('x').status, bien.llamadas()], [0, 1]);
});

// ── ② el juicio ───────────────────────────────────────────────────────────────────────────────

test('🔴 ② ejecución vieja (el 14-dic, 13,6 h) sin relanzar ni aviso → RELANZAR, y no abre Issue', () => {
  const j = juzgar([VIEJA]);
  assert.equal(j.veredicto, 'relanzar', j.motivo);
  assert.equal(j.edadH, 13.6);
  assert.deepEqual([j.leidas, j.miraron], [1, 1]);
  const d = m.decidirAvisoDelSilencio({ juicio: j, relanzamiento: 'confirmado', issues: [OTRO] });
  assert.deepEqual([d.accion, d.rojo, d.veredicto], ['nada', false, 'relanzado']);
});

test('② al día: miró hace 7 h (margen 8) → al-dia; y lo que no miró no cuenta como mirar', () => {
  assert.equal(juzgar([run({ created_at: hace(7) })]).veredicto, 'al-dia');
  // un simulacro, una cancelada y una en marcha recientes NO son «miró»
  const ruido = [
    run({ created_at: hace(1), display_title: `${m.PREFIJO_DE_SIMULACRO} (producción NO está congelada)`, conclusion: 'failure' }),
    run({ created_at: hace(2), conclusion: 'cancelled' }),
    VIEJA,
  ];
  const j = juzgar(ruido);
  assert.notEqual(j.veredicto, 'al-dia', 'ni un simulacro ni una cancelada son el vigía mirando');
  assert.equal(j.miraron, 1);
  // un rojo del vigía SÍ es mirar: el vigía cantando también es el vigía corriendo
  assert.equal(juzgar([run({ created_at: hace(3), conclusion: 'failure' })]).veredicto, 'al-dia');
});

test('🔴 ② si YA SE RELANZÓ en este hueco: espera dentro del plazo y, pasado, CALLADO (Issue), sin relanzar otra vez', () => {
  const relanzada = (o) => run({ id: 2, event: 'workflow_dispatch', ...o });
  assert.equal(juzgar([relanzada({ created_at: hace(10 / 60), status: 'in_progress', conclusion: null }), VIEJA]).veredicto, 'esperando');
  for (const r of [
    relanzada({ created_at: hace(50 / 60), status: 'queued', conclusion: null }), // pasado el plazo de 45 min
    relanzada({ created_at: hace(1), conclusion: 'cancelled' }), // terminó sin mirar
  ]) {
    const j = juzgar([r, VIEJA]);
    assert.equal(j.veredicto, 'callado', j.motivo);
    const d = m.decidirAvisoDelSilencio({ juicio: j, issues: [OTRO] });
    assert.deepEqual([d.accion, d.rojo], ['crear', true]);
    assert.ok(d.cuerpo.includes(m.MARCA_DE_SILENCIO));
  }
  // una relanzada ANTERIOR a la última que miró no cuenta para este hueco
  assert.equal(juzgar([VIEJA, relanzada({ created_at: hace(20), conclusion: 'cancelled' })]).veredicto, 'relanzar');
});

test('🔴 ② con el aviso YA ABIERTO no se relanza otra vez: callado, y no se duplica el Issue', () => {
  const j = juzgar([VIEJA], [OTRO, AVISO]);
  assert.equal(j.veredicto, 'callado');
  assert.equal(j.aviso, 3700);
  const d = m.decidirAvisoDelSilencio({ juicio: j, issues: [OTRO, AVISO] });
  assert.deepEqual([d.accion, d.rojo, d.numero], ['nada', true, 3700]);
});

test('🔴 ② si la API falla, ROJO: sin ejecuciones, sin Issues, lista vacía u hora ilegible → no-pude-mirar', () => {
  const ciegos = [
    m.juzgarSilencio({ runs: null, issues: [], ahora: AHORA }),
    m.juzgarSilencio({ runs: { workflow_runs: [VIEJA] }, issues: null, ahora: AHORA }),
    m.juzgarSilencio({ runs: { workflow_runs: [] }, issues: [], ahora: AHORA }),
    m.juzgarSilencio({ runs: { message: 'Bad credentials' }, issues: [], ahora: AHORA }),
    juzgar([run({ created_at: 'ayer' })]),
    juzgar([run({ created_at: new Date(AHORA + 2 * H).toISOString() })]),
    m.juzgarSilencio({ runs: { workflow_runs: [VIEJA] }, issues: [], ahora: NaN }),
  ];
  for (const j of ciegos) {
    assert.equal(j.veredicto, 'no-pude-mirar', j.motivo);
    const d = m.decidirAvisoDelSilencio({ juicio: j, issues: [] });
    assert.deepEqual([d.accion, d.rojo], ['crear', true], j.motivo);
  }
  // y si tampoco llegan los Issues, rojo igual (no-se-sabe), nunca «nada»
  const sin = m.decidirAvisoDelSilencio({ juicio: ciegos[0], issues: null });
  assert.deepEqual([sin.accion, sin.rojo], ['no-se-sabe', true]);
  // un juicio que no llegó (el job `juzgar` cayó) es no-pude-mirar
  for (const juicio of [null, {}, { veredicto: 'relanzado' }, { veredicto: 'otra cosa' }]) {
    assert.deepEqual([m.decidirAvisoDelSilencio({ juicio, issues: [] }).veredicto, m.decidirAvisoDelSilencio({ juicio, issues: [] }).rojo], ['no-pude-mirar', true]);
  }
});

// ── ③ el aviso ────────────────────────────────────────────────────────────────────────────────

test('🔴 ③ si el relanzamiento falla, Issue y ROJO (fallo al lanzar, no aparece, o el job cayó)', () => {
  const j = juzgar([VIEJA]);
  for (const relanzamiento of ['fallo-al-lanzar', 'no-aparece-en-2-min', 'failure', 'cancelled', '', undefined]) {
    const d = m.decidirAvisoDelSilencio({ juicio: j, relanzamiento, issues: [OTRO], mencion: '@lwislg99', runUrl: 'https://x/run/9' });
    assert.deepEqual([d.accion, d.rojo, d.veredicto], ['crear', true, 'callado'], String(relanzamiento));
    assert.match(d.cuerpo, /^@lwislg99 · /);
    assert.match(d.cuerpo, /FALLÓ/);
  }
});

test('③ al volver a mirar se CIERRA el aviso; sin aviso abierto, nada; «esperando» nunca toca el Issue', () => {
  const al = juzgar([run({ created_at: hace(1) })], [AVISO]);
  const c = m.decidirAvisoDelSilencio({ juicio: al, issues: [AVISO], runUrl: 'u' });
  assert.deepEqual([c.accion, c.numero, c.rojo], ['cerrar', 3700, false]);
  assert.match(c.comentario, /vuelve a mirar producción/);
  assert.equal(m.decidirAvisoDelSilencio({ juicio: al, issues: [OTRO] }).accion, 'nada');
  // al día pero sin poder mirar los Issues: rojo (no-se-sabe si había que cerrar)
  assert.deepEqual([m.decidirAvisoDelSilencio({ juicio: al, issues: null }).accion, m.decidirAvisoDelSilencio({ juicio: al, issues: null }).rojo], ['no-se-sabe', true]);
  const esp = m.decidirAvisoDelSilencio({ juicio: { ...al, veredicto: 'esperando' }, issues: [AVISO] });
  assert.deepEqual([esp.accion, esp.rojo], ['nada', false]);
});

test('③ relanzamiento confirmado sólo con una workflow_dispatch creada DESDE el lanzamiento', () => {
  const desde = '2026-12-14T15:00:00Z';
  assert.equal(m.relanzamientoConfirmado({ workflow_runs: [run({ event: 'workflow_dispatch', created_at: '2026-12-14T15:00:20Z' })] }, desde), true);
  assert.equal(m.relanzamientoConfirmado({ workflow_runs: [run({ event: 'workflow_dispatch', created_at: '2026-12-14T14:00:00Z' })] }, desde), false);
  assert.equal(m.relanzamientoConfirmado({ workflow_runs: [run({ event: 'schedule', created_at: '2026-12-14T15:00:20Z' })] }, desde), false);
  assert.equal(m.relanzamientoConfirmado(null, desde), false);
  assert.equal(m.relanzamientoConfirmado({ workflow_runs: [] }, 'nunca'), false);
});

test('🔴 ③ CLI de punta a punta: ficheros de la API → juicio → aviso, como lo corre el workflow', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'scrum2058-cli-'));
  const f = (n, v) => { const p = path.join(dir, n); fs.writeFileSync(p, JSON.stringify(v)); return p; };
  const cli = (...a) => spawnSync(process.execPath, [MODULO, ...a], { encoding: 'utf8', env: { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot } });
  const runs = f('runs.json', { total_count: 1, workflow_runs: [VIEJA] });
  const issues = f('issues.json', [OTRO]);
  const j = cli('silencio-juzgar', '--runs', runs, '--issues', issues, '--ahora', '2026-12-14T15:00:00Z');
  assert.equal(j.status, 0);
  assert.equal(JSON.parse(j.stdout).veredicto, 'relanzar');
  const juicio = f('juicio.json', JSON.parse(j.stdout));
  const a = JSON.parse(cli('silencio-avisar', '--juicio', juicio, '--issues', issues, '--relanzamiento', 'failure').stdout);
  assert.deepEqual([a.accion, a.rojo], ['crear', true]);
  // el fichero de Issues que no está (la API no contestó y el workflow lo borró) NO es «[]»
  const ciego = cli('silencio-juzgar', '--runs', runs, '--issues', path.join(dir, 'no-esta.json'), '--ahora', '2026-12-14T15:00:00Z');
  assert.deepEqual([ciego.status, JSON.parse(ciego.stdout).veredicto], [2, 'no-pude-mirar']);
  const sinJuicio = cli('silencio-avisar', '--juicio', path.join(dir, 'no-esta.json'), '--issues', path.join(dir, 'no-esta.json'));
  assert.deepEqual([sinJuicio.status, JSON.parse(sinJuicio.stdout).rojo], [1, true]);
});

// ── ④ el YAML ─────────────────────────────────────────────────────────────────────────────────

/** El bloque de un job de primer nivel (`  nombre:`) hasta el siguiente. */
function job(nombre) {
  const i = YAML_VV.indexOf(`\n  ${nombre}:\n`);
  assert.ok(i >= 0, `no está el job «${nombre}»`);
  const resto = YAML_VV.slice(i + 1);
  const fin = resto.slice(1).search(/\n {2}[a-z][\w-]*:\n/);
  return fin < 0 ? resto : resto.slice(0, fin + 1);
}

test('🔴 ④ YAML: un solo `gh workflow run`, con vigia-despliegue.yml LITERAL, y sin reintento alrededor', () => {
  const lanzamientos = YAML_VV.match(/gh workflow run[^\n]*/g) || [];
  assert.deepEqual(lanzamientos, ['gh workflow run vigia-despliegue.yml --repo "$REPO" --ref main; then']);
  assert.equal(m.WORKFLOW_DEL_VIGIA, 'vigia-despliegue.yml');
  assert.ok(fs.existsSync(path.join(WF, m.WORKFLOW_DEL_VIGIA)), 'el workflow que relanza existe');
  assert.ok(job('relanzar').includes('gh workflow run'), 'el lanzamiento vive en el job `relanzar`');
  assert.match(job('relanzar'), /RESULTADO="confirmado"/, 'escribe la palabra que `decidirAvisoDelSilencio` espera');
});

test('🔴 ④ YAML: `actions: write` SÓLO en el job `relanzar`; el workflow no pide nada a nivel global', () => {
  assert.match(YAML_VV, /\npermissions: \{\}\n/);
  assert.equal((YAML_VV.match(/actions: write/g) || []).length, 1);
  assert.match(job('relanzar'), /permissions:\n\s+contents: read\n\s+actions: write\n/);
  assert.doesNotMatch(job('juzgar'), /write/);
  assert.match(job('avisar'), /permissions:\n\s+contents: read\n\s+issues: write\n/);
  assert.doesNotMatch(job('avisar'), /actions:/);
});

test('④ YAML: salta al acabar el CI de main (no sólo por cron), de una en una, y `avisar` corre aunque caiga lo de antes', () => {
  assert.match(YAML_VV, /workflow_run:\n\s+workflows: \["CI"\]\n\s+types: \[completed\]\n\s+branches: \[main\]/);
  assert.match(YAML_VV, /schedule:\n\s+- cron: /);
  assert.match(YAML_VV, /cancel-in-progress: false/);
  assert.match(job('avisar'), /if: always\(\) && needs\.juzgar\.result != 'skipped'/);
  assert.match(job('relanzar'), /if: needs\.juzgar\.outputs\.veredicto == 'relanzar'/);
  // el rojo final: cualquier cosa que no sea «false» explícito sale 1
  assert.match(job('avisar'), /if \[ "\$ROJO" != "false" \]; then[\s\S]*?exit 1/);
});

test('🔴 ④ vigia-despliegue.yml: «Cerrar el aviso» pide los Issues CON reintentos y sigue en rojo si se agotan', () => {
  const i = YAML_VD.indexOf('- name: Cerrar el aviso si producción vuelve a estar al día (SCRUM-1605)');
  const paso = YAML_VD.slice(i, YAML_VD.indexOf('\n      - name: ', i + 1));
  assert.match(paso, /if ! ISSUES="\$\(node scripts\/vigia-despliegue-aviso\.mjs api "repos\/\$REPO\/issues\?state=open&per_page=100" --paginate\)"; then\n\s+echo "::error::NO PUDE MIRAR/);
  assert.doesNotMatch(paso, /gh api "repos\/\$REPO\/issues/, 'ninguna lectura de Issues sin reintento');
  assert.match(paso, /ESTADO="\$\(node scripts\/vigia-despliegue-aviso\.mjs api "repos\/\$REPO\/issues\/\$NUMERO" --jq '\.state'\)"/);
});

test('④ el simulacro se aparta igual aquí que en el latido (una sola cadena)', () => {
  assert.equal(m.PREFIJO_DE_SIMULACRO, TITULO_DE_CORRIDA_DE_SIMULACRO);
  assert.match(YAML_VD, new RegExp(`run-name: .*'${m.PREFIJO_DE_SIMULACRO}`));
});
