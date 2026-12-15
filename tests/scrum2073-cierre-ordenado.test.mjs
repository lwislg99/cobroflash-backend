// tests/scrum2073-cierre-ordenado.test.mjs — SCRUM-2073 (S1): cada despliegue cortaba yaqu.app
//
// Medido por S5 (SCRUM-2053, 15-dic 13:40Z): en 6 de 6 despliegues una petición se quedaba colgada al cambiar de
// commit. `src/index.ts` arrancaba con `app.listen` y en `src/` no había NINGÚN manejador de SIGTERM: el proceso viejo
// moría con lo que tuviera en vuelo. Aquí se mide, con un servidor de verdad en un proceso hijo
// (`_hijo-cierre-ordenado.mjs`), que al recibir SIGTERM:
//   ① la petición EN VUELO termina bien; una conexión NUEVA ya no entra; se corre lo de `alCerrar` (crons, Prisma);
//      y el proceso sale 0, antes del tope;
//   ② una petición que no acaba nunca no retiene el proceso: al llegar al tope se cortan las conexiones, se corre
//      `alCerrar` igual, y sale 1 (forzado);
//   ③ dos señales seguidas cierran UNA vez;
//   ④ `src/index.ts` lo instala sobre el servidor de `app.listen`, con los crons y Prisma en `alCerrar`.
// La señal se emite dentro del hijo (por IPC), igual en todas las plataformas: sin rama por sistema (scrum702).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { fork } from 'node:child_process';
import ts from 'typescript';

const RAIZ = path.resolve(import.meta.dirname, '..');
const HIJO = path.join(RAIZ, 'tests', '_hijo-cierre-ordenado.mjs');

/** Lo que este test tiene que tumbar (SCRUM-1387). */
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'src/core/http/cierreOrdenado.ts',
    de: '  for (const senal of senales) proceso.on(senal, () => { void cerrar(senal); });',
    a: '',
    cae: 'SCRUM-2073 · ① al recibir SIGTERM la petición en vuelo acaba, la nueva no entra, se corre alCerrar y sale 0',
  },
  {
    fichero: 'src/core/http/cierreOrdenado.ts',
    de: '    server.closeAllConnections();',
    a: '',
    cae: 'SCRUM-2073 · ② una petición que no acaba no retiene el proceso: al tope se corta y sale 1',
  },
  {
    fichero: 'src/core/http/cierreOrdenado.ts',
    de: '    for (const paso of alCerrar) {',
    a: '    for (const paso of alCerrar.slice(1)) {',
    cae: 'SCRUM-2073 · ① al recibir SIGTERM la petición en vuelo acaba, la nueva no entra, se corre alCerrar y sale 0',
  },
  {
    fichero: 'src/core/http/cierreOrdenado.ts',
    de: '  const cerrar = (motivo: string): Promise<number> => (enCurso ??= ',
    a: '  const cerrar = (motivo: string): Promise<number> => (enCurso = ',
    cae: 'SCRUM-2073 · ③ dos señales seguidas cierran UNA vez',
  },
  {
    fichero: 'src/index.ts',
    de: '  instalarCierreOrdenado({ server, alCerrar: [detenerCronJobs, () => prisma.$disconnect()] });',
    a: '',
    cae: 'SCRUM-2073 · ④ src/index.ts lo instala sobre el servidor de app.listen, con los crons y Prisma en alCerrar',
  },
  {
    fichero: 'src/core/cron/cron.ts',
    de: '  for (const tarea of cron.getTasks().values()) await tarea.stop();',
    a: '  for (const tarea of [...cron.getTasks().values()].slice(1)) await tarea.stop();',
    cae: 'SCRUM-2073 · ⑤ detenerCronJobs para TODOS los jobs que node-cron tiene registrados',
  },
];

/** Arranca el hijo y devuelve su puerto, su salida y cómo mandarle la señal. */
async function hijo(topeMs) {
  const p = fork(HIJO, [], { cwd: RAIZ, env: { ...process.env, TOPE_MS: String(topeMs) }, stdio: ['ignore', 'pipe', 'pipe', 'ipc'] });
  let salida = '';
  p.stdout.on('data', (d) => { salida += d; });
  p.stderr.on('data', (d) => { salida += d; });
  const puerto = await new Promise((ok, mal) => { p.once('message', (m) => ok(m.puerto)); p.once('exit', (c) => mal(new Error(`el hijo salió ${c}: ${salida}`))); });
  const fin = new Promise((ok) => p.once('exit', (codigo) => ok({ codigo, ms: Date.now() })));
  // La señal va por IPC y el hijo la emite en su propio proceso, IGUAL en todas las plataformas: lo que se mide son
  // los manejadores de `instalarCierreOrdenado`, que son los mismos. Sin rama por sistema (scrum702: una comprobación
  // que solo asevera en un entorno no se comprueba en el otro). Entregar la señal del sistema es cosa de Node.
  const senal = () => p.send('SIGTERM');
  return { p, puerto, fin, senal, salida: () => salida };
}
const pedir = (puerto, ruta) => new Promise((ok) => {
  const req = http.get({ host: '127.0.0.1', port: puerto, path: ruta, agent: false }, (r) => {
    let t = ''; r.on('data', (d) => { t += d; }); r.on('end', () => ok({ status: r.statusCode, texto: t }));
  });
  req.on('error', (e) => ok({ error: e.code || e.message }));
});
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

test('SCRUM-2073 · ① al recibir SIGTERM la petición en vuelo acaba, la nueva no entra, se corre alCerrar y sale 0', { timeout: 30000 }, async () => {
  const h = await hijo(5000);
  assert.equal((await pedir(h.puerto, '/rapido')).texto, 'rapido', 'control: el servidor contesta antes de la señal');
  const enVuelo = pedir(h.puerto, '/lento');
  await esperar(150);
  const t0 = Date.now();
  h.senal();
  await esperar(150);
  const nueva = await pedir(h.puerto, '/rapido');
  const r = await enVuelo;
  // Con tope: si el hijo no sale (sin manejador, la señal no hace nada), se mata y es ROJO, no un test colgado.
  const fin = await Promise.race([h.fin, esperar(8000).then(() => null)]);
  if (!fin) h.p.kill('SIGKILL');
  assert.ok(fin, `🔴 el proceso sigue vivo 8 s después de la señal\n${h.salida()}`);
  const { codigo, ms } = fin;
  assert.deepEqual(r, { status: 200, texto: 'ok' }, `🔴 la petición en vuelo no terminó bien: ${JSON.stringify(r)}\n${h.salida()}`);
  assert.ok(nueva.error, `🔴 una conexión NUEVA entró tras la señal: ${JSON.stringify(nueva)}`);
  assert.match(h.salida(), /ALCERRAR/, '🔴 no se corrió alCerrar');
  assert.equal(codigo, 0, h.salida());
  assert.ok(ms - t0 < 4000, `tardó ${ms - t0} ms: no debía esperar al tope`);
});

test('SCRUM-2073 · ② una petición que no acaba no retiene el proceso: al tope se corta y sale 1', { timeout: 30000 }, async () => {
  const h = await hijo(400);
  const colgada = pedir(h.puerto, '/colgado');
  await esperar(150);
  const t0 = Date.now();
  h.senal();
  const salida = await Promise.race([h.fin, esperar(5000).then(() => null)]);
  if (!salida) h.p.kill('SIGKILL');
  assert.ok(salida, `🔴 el proceso sigue vivo 5 s después de la señal con un tope de 400 ms\n${h.salida()}`);
  assert.equal(salida.codigo, 1, h.salida());
  assert.ok(salida.ms - t0 >= 350, `salió a los ${salida.ms - t0} ms: antes del tope`);
  assert.match(h.salida(), /ALCERRAR/);
  assert.ok((await colgada).error, 'la petición colgada se corta, no recibe respuesta');
});

test('SCRUM-2073 · ③ dos señales seguidas cierran UNA vez', { timeout: 30000 }, async () => {
  const { instalarCierreOrdenado } = await import('../dist/core/http/cierreOrdenado.js');
  const { EventEmitter } = await import('node:events');
  const proceso = new EventEmitter();
  const server = http.createServer(() => {});
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const pasos = []; const salidas = [];
  instalarCierreOrdenado({ server, proceso, topeMs: 1000, alCerrar: [() => { pasos.push(1); }], salir: (c) => salidas.push(c), log: () => {} });
  proceso.emit('SIGTERM');
  proceso.emit('SIGINT');
  proceso.emit('SIGTERM');
  await esperar(200);
  assert.deepEqual(pasos, [1], '🔴 alCerrar corrió más de una vez');
  assert.deepEqual(salidas, [0]);
});

test('SCRUM-2073 · ⑤ detenerCronJobs para TODOS los jobs que node-cron tiene registrados', { timeout: 30000 }, async () => {
  const { createRequire } = await import('node:module');
  const requiere = createRequire(path.join(RAIZ, 'tests', 'x.mjs'));
  const cron = requiere('node-cron');
  const { detenerCronJobs } = requiere('../dist/core/cron/cron.js');
  const a = cron.schedule('0 0 1 1 *', () => {});
  const b = cron.schedule('0 0 2 1 *', () => {});
  assert.deepEqual([a.getStatus(), b.getStatus()], ['idle', 'idle'], 'control: recién programados, en marcha');
  await detenerCronJobs();
  assert.deepEqual([a.getStatus(), b.getStatus()], ['stopped', 'stopped'], '🔴 queda un cron en marcha mientras se drena');
});

test('SCRUM-2073 · ④ src/index.ts lo instala sobre el servidor de app.listen, con los crons y Prisma en alCerrar', { timeout: 30000 }, () => {
  const rel = 'src/index.ts';
  const sf = ts.createSourceFile(rel, fs.readFileSync(path.join(RAIZ, rel), 'utf8'), ts.ScriptTarget.Latest, true);
  let servidor = null; let instala = null;
  (function w(n) {
    if (ts.isVariableDeclaration(n) && n.initializer && ts.isCallExpression(n.initializer)
        && n.initializer.expression.getText(sf) === 'app.listen') servidor = n.name.getText(sf);
    if (ts.isCallExpression(n) && n.expression.getText(sf) === 'instalarCierreOrdenado') instala = n;
    ts.forEachChild(n, w);
  })(sf);
  assert.ok(servidor, '🔴 el resultado de app.listen no se guarda: sin él no hay nada que cerrar');
  assert.ok(instala, '🔴 src/index.ts no instala el cierre ordenado');
  const txt = instala.getText(sf);
  assert.match(txt, new RegExp(`\\bserver: ${servidor}\\b|\\{ ${servidor}\\b`), `🔴 no lo instala sobre «${servidor}»`);
  assert.match(txt, /detenerCronJobs/, '🔴 los crons siguen corriendo mientras se drena');
  assert.match(txt, /prisma\.\$disconnect\(\)/, '🔴 Prisma no se cierra');
});
