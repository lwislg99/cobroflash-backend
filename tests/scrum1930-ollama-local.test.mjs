// tests/scrum1930-ollama-local.test.mjs — SCRUM-1930 (1.2·P2) · EL ADAPTADOR `ollama-local`
//
// Lo que se ata:
//   ① Falla CERRADO: solo `http://127.0.0.1:<puerto>`, solo fuera de producción y de Railway, sin proxy y
//      con un modelo que no sea de la nube de Ollama. Si no, «ninguno», y no sale NI UNA petición.
//   ② Pasa por la puerta de siempre: obedece la válvula del banco, el plazo `msMax` y la lista de tareas.
//   ③ La petición es la de la documentación de Ollama, y una redirección no se sigue.
//   ④ `CEREBRO_ADAPTADOR` / `CEREBRO_TAREAS` (decisión D3): sin ellas, «ninguno», como antes.
//
// Ollama es un servidor FALSO en 127.0.0.1. Hoy ninguna tarea del registro pasa su umbral, así que para
// ver una petición de verdad se carga una COPIA de dist/core/cerebro con una medida inventada que sí pasa
// (el patrón de SCRUM-1987): la válvula es la real.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { temporal } from './_temporal.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');
const require_ = createRequire(path.join(RAIZ, 'package.json'));
const DIST = path.join(RAIZ, 'dist/core/cerebro');
const real = require_(path.join(DIST, 'cerebro.js'));
const { PROMPTS } = require_(path.join(DIST, 'prompts.js'));

// El catálogo (SCRUM-1387), sobre el `dist` que ejecuta este test. Lo corre `npm run meta:mutaciones`.
export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'dist/core/cerebro/ollamaLocal.js', de: 'const origen = origenLocal(config.direccion);', a: 'const origen = config.direccion;', cae: 'SCRUM-1930 · ① una dirección que no es http://127.0.0.1:<puerto> no arranca, y no sale ni una petición' },
  { fichero: 'dist/core/cerebro/ollamaLocal.js', de: '!direccion.startsWith(LOCAL)', a: 'false', cae: 'SCRUM-1930 · ① una dirección que no es http://127.0.0.1:<puerto> no arranca, y no sale ni una petición' },
  { fichero: 'dist/core/cerebro/ollamaLocal.js', de: '/^[1-9]\\d{0,4}$/', a: '/^[1-9]\\d{0,4}/', cae: 'SCRUM-1930 · ① una dirección que no es http://127.0.0.1:<puerto> no arranca, y no sale ni una petición' },
  { fichero: 'dist/core/cerebro/ollamaLocal.js', de: ' && Number(puerto) <= 65_535', a: '', cae: 'SCRUM-1930 · ① una dirección que no es http://127.0.0.1:<puerto> no arranca, y no sale ni una petición' },
  { fichero: 'dist/core/cerebro/ollamaLocal.js', de: ' || !entornoDeDesarrollo()', a: '', cae: 'SCRUM-1930 · ① en producción, en Railway o por un proxy no arranca' },
  { fichero: 'dist/core/cerebro/ollamaLocal.js', de: "startsWith('RAILWAY_')", a: "startsWith('RAILWAY_NO')", cae: 'SCRUM-1930 · ① en producción, en Railway o por un proxy no arranca' },
  { fichero: 'dist/core/cerebro/ollamaLocal.js', de: '!env.NODE_USE_ENV_PROXY && ', a: '', cae: 'SCRUM-1930 · ① en producción, en Railway o por un proxy no arranca' },
  { fichero: 'dist/core/cerebro/ollamaLocal.js', de: "modelo.toLowerCase().endsWith('cloud')", a: 'false', cae: 'SCRUM-1930 · ① un modelo de la nube de Ollama no recibe ni un dato, tampoco con un nombre local' },
  { fichero: 'dist/core/cerebro/ollamaLocal.js', de: " || 'remote_host' in f || 'remote_model' in f", a: '', cae: 'SCRUM-1930 · ① un modelo de la nube de Ollama no recibe ni un dato, tampoco con un nombre local' },
  { fichero: 'dist/core/cerebro/ollamaLocal.js', de: "nombre: 'ollama-local',", a: "nombre: 'ollama-local', exentoDelUmbral: true,", cae: 'SCRUM-1930 · ② obedece la válvula del banco: hoy no sirve ninguna tarea ni llama a nadie' },
  { fichero: 'dist/core/cerebro/ollamaLocal.js', de: 'tareas.has(tarea) && ', a: '', cae: 'SCRUM-1930 · ② una tarea que no está en `tareas` no llega al modelo ni se anuncia' },
  { fichero: 'dist/core/cerebro/ollamaLocal.js', de: ', signal: senal', a: '', cae: 'SCRUM-1930 · ② el plazo msMax corta la petición: tiempo_agotado y el servidor ve el corte' },
  { fichero: 'dist/core/cerebro/ollamaLocal.js', de: ' || tope < 1', a: '', cae: 'SCRUM-1930 · ② un tope de tokens que no es un entero positivo no llama (para Ollama, -1 es «sin límite»)' },
  { fichero: 'dist/core/cerebro/ollamaLocal.js', de: 'num_predict: tope', a: 'num_predict: -1', cae: 'SCRUM-1930 · ③ la petición es la de la API de Ollama, con el prompt del repo y los datos tal cual' },
  { fichero: 'dist/core/cerebro/ollamaLocal.js', de: 'stream: false', a: 'stream: true', cae: 'SCRUM-1930 · ③ la petición es la de la API de Ollama, con el prompt del repo y los datos tal cual' },
  { fichero: 'dist/core/cerebro/ollamaLocal.js', de: "redirect: 'error', signal", a: "redirect: 'follow', signal", cae: 'SCRUM-1930 · ③ una redirección NO se sigue: el otro servidor no recibe nada' },
  { fichero: 'dist/core/cerebro/ollamaLocal.js', de: "if (j.done_reason === 'length')", a: 'if (false)', cae: 'SCRUM-1930 · ③ cada respuesta mala de Ollama es un fallo con su motivo, nunca una salida' },
  { fichero: 'dist/core/cerebro/ollamaLocal.js', de: 'j?.done !== true || ', a: '', cae: 'SCRUM-1930 · ③ cada respuesta mala de Ollama es un fallo con su motivo, nunca una salida' },
  { fichero: 'dist/core/cerebro/delComercio.js', de: "if (process.env.CEREBRO_ADAPTADOR !== 'ollama-local')", a: 'if (false)', cae: 'SCRUM-1930 · ④ CEREBRO_ADAPTADOR y CEREBRO_TAREAS: sin ellas «ninguno»; en producción, tampoco' },
];

const MAPEO = 'importador.mapeo_columnas';
const MODELO = 'qwen2.5:7b-instruct';
const ESQUEMA = { type: 'object', required: ['columnas'] };
const SALIDA = { filaCabecera: 0, columnas: { c0: 'nombre', c1: 'notas' } };
const NINGUNO = { ok: false, motivo: 'no_disponible', modelo: null, coste: { msPared: 0, tokensEntrada: null, tokensSalida: null, euros: 0 } };
const peticion = (cambios = {}) => ({
  tarea: MAPEO, entrada: { ncol: 2, filas: [['Nombre', 'Cosa'], ['Ana {ncol} $& Pérez', 'x']] }, esquemaSalida: ESQUEMA,
  presupuesto: { msMax: 5_000, tokensSalidaMax: 600 }, ...cambios,
});

// ── El entorno del test: limpio de lo que el adaptador mira, y restaurado ──────────────────────
const MIRADAS = /^(RAILWAY_.*|NODE_ENV|NODE_USE_ENV_PROXY|NODE_OPTIONS|CEREBRO_.*)$/i;
function conEntorno(extra, fn) {
  const antes = Object.fromEntries(Object.entries(process.env).filter(([k]) => MIRADAS.test(k)));
  const limpiar = () => { for (const k of Object.keys(process.env)) if (MIRADAS.test(k)) delete process.env[k]; };
  limpiar();
  Object.assign(process.env, extra);
  try { return fn(); } finally { limpiar(); Object.assign(process.env, antes); }
}

/** Un Ollama falso en loopback: apunta lo que recibe y contesta lo que diga `chat`. */
async function ollamaFalso(t, { ficha = { details: {} }, chat = {}, estado = 200, cabeceras = {}, tarda = false } = {}) {
  const visto = { rutas: [], cuerpos: [], cortadas: 0 };
  const bueno = { model: MODELO, message: { role: 'assistant', content: JSON.stringify(SALIDA) }, done: true, done_reason: 'stop', prompt_eval_count: 40, eval_count: 9 };
  const s = http.createServer((req, res) => {
    let texto = '';
    req.on('data', (c) => { texto += c; });
    req.on('end', () => {
      visto.rutas.push(`${req.method} ${req.url}`);
      visto.cuerpos.push(texto ? JSON.parse(texto) : null);
      const esFicha = req.url === '/api/show';
      if (!esFicha && tarda) { res.on('close', () => { visto.cortadas++; }); return; }
      res.writeHead(esFicha ? 200 : estado, { 'content-type': 'application/json', ...(esFicha ? {} : cabeceras) });
      res.end(typeof chat === 'string' && !esFicha ? chat : JSON.stringify(esFicha ? ficha : { ...bueno, ...chat }));
    });
  });
  await new Promise((ok) => s.listen(0, '127.0.0.1', ok));
  t.after(() => { s.closeAllConnections(); return new Promise((ok) => s.close(ok)); });
  return { visto, puerto: s.address().port, direccion: `http://127.0.0.1:${s.address().port}` };
}

/** Una copia de dist/core/cerebro donde el mapeo SÍ pasa su banco (medida inventada, sello bien hecho). */
let copia = null;
function cerebroConBancoAprobado() {
  if (copia) return copia;
  const dir = temporal('yaqu-1930-');
  for (const f of ['cerebro.js', 'prompts.js', 'ollamaLocal.js']) fs.copyFileSync(path.join(DIST, f), path.join(dir, f));
  const m = { ...real.REGISTRO_TAREAS[MAPEO].ultimaMedida, acierto: 1, aciertos: 176, de: 176 };
  const medidas = { [MAPEO]: { ...m, sello: real.selloDeMedida(m) } };
  fs.writeFileSync(path.join(dir, 'medidas.generado.js'), `exports.MEDIDAS = ${JSON.stringify(medidas)};\n`);
  copia = require_(path.join(dir, 'cerebro.js'));
  return copia;
}
const crear = (cambios = {}, env = {}, modulo = cerebroConBancoAprobado()) => conEntorno(env, () => modulo.crearCerebro({
  adaptador: 'ollama-local', direccion: 'http://127.0.0.1:11434', modelo: MODELO, tareas: [MAPEO], ...cambios,
}));

// ── ① falla cerrado ────────────────────────────────────────────────────────────────────────────
test('SCRUM-1930 · ① una dirección que no es http://127.0.0.1:<puerto> no arranca, y no sale ni una petición', async (t) => {
  const { visto, puerto, direccion } = await ollamaFalso(t);
  const malas = [
    undefined, null, '', 42, {}, [direccion],
    // Loopback que NO vale: la decisión dice «solo 127.0.0.1».
    `http://localhost:${puerto}`, `http://[::1]:${puerto}`, `http://127.0.0.2:${puerto}`,
    // Las que `new URL()` convierte en 127.0.0.1.
    `http://127.1:${puerto}`, `http://0x7f.0.0.1:${puerto}`, `http://2130706433:${puerto}`, `http://0.0.0.0:${puerto}`,
    // Nombres que EMPIEZAN por 127.0.0.1, y credenciales que lo llevan delante.
    `http://127.0.0.1.ejemplo.test:${puerto}`, `http://127.0.0.1@ejemplo.test:${puerto}`, `http://127.0.0.1:${puerto}@ejemplo.test`,
    `http://ejemplo.test/http://127.0.0.1:${puerto}`,
    `http://yo:clave@127.0.0.1:${puerto}`, `http://yo@127.0.0.1:${puerto}`,
    `${direccion}/`, `${direccion}/api`, `${direccion}?a=1`, `${direccion}#a`, ` ${direccion}`, `${direccion}\n`,
    `https://127.0.0.1:${puerto}`, `HTTP://127.0.0.1:${puerto}`, 'http://127.0.0.1', 'http://127.0.0.1:0', 'http://127.0.0.1:65536', 'http://127.0.0.1:99999',
  ];
  for (const mala of malas) {
    const c = crear({ direccion: mala });
    assert.equal(c.adaptador, 'ninguno', `🔴 arrancó con ${JSON.stringify(mala)}`);
    assert.deepEqual(await c.completar(peticion()), NINGUNO);
    assert.deepEqual(c.disponibles(), []);
  }
  assert.deepEqual(visto.rutas, [], 'ninguna salió a la red');
  // Control positivo: la buena arranca Y llega al servidor.
  const bueno = crear({ direccion });
  assert.equal(bueno.adaptador, 'ollama-local');
  assert.equal((await bueno.completar(peticion())).ok, true);
  assert.equal(visto.rutas.length, 2);
});

test('SCRUM-1930 · ① en producción, en Railway o por un proxy no arranca', () => {
  for (const env of [
    { NODE_ENV: 'production' }, { NODE_ENV: ' Production ' },
    { RAILWAY_PROJECT_ID: 'x' }, { RAILWAY_ENVIRONMENT_NAME: 'staging' }, { NODE_ENV: 'development', RAILWAY_REPLICA_ID: 'x' },
    { NODE_USE_ENV_PROXY: '1' }, { NODE_OPTIONS: '--use-env-proxy' },
  ]) assert.equal(crear({}, env).adaptador, 'ninguno', JSON.stringify(env));
  const { entornoDeDesarrollo } = require_(path.join(DIST, 'ollamaLocal.js'));
  assert.equal(entornoDeDesarrollo({}, ['--use-env-proxy']), false, 'también como argumento de node');
  // Control positivo.
  for (const env of [{}, { NODE_ENV: 'development' }, { NODE_ENV: 'test' }]) assert.equal(crear({}, env).adaptador, 'ollama-local', JSON.stringify(env));
});

test('SCRUM-1930 · ① un modelo de la nube de Ollama no recibe ni un dato, tampoco con un nombre local', async (t) => {
  for (const modelo of ['gpt-oss:120b-cloud', 'glm:cloud', 'GLM:Cloud', 'glm:cloud\n', '', ' ', null, undefined, 7]) {
    assert.equal(crear({ modelo }).adaptador, 'ninguno', String(modelo));
  }
  // Un alias con nombre local: lo delata /api/show, y el chat (que lleva los datos) no llega a salir.
  for (const ficha of [{ remote_host: 'https://ollama.com:443' }, { remote_model: 'gpt-oss:120b' }]) {
    const { visto, direccion } = await ollamaFalso(t, { ficha });
    const r = await crear({ direccion }).completar(peticion());
    assert.equal(r.motivo, 'no_disponible');
    assert.deepEqual(visto.rutas, ['POST /api/show']);
    assert.deepEqual(visto.cuerpos, [{ model: MODELO }], 'la pregunta de la ficha no lleva datos');
  }
});

// ── ② la puerta de siempre ─────────────────────────────────────────────────────────────────────
test('SCRUM-1930 · ② obedece la válvula del banco: hoy no sirve ninguna tarea ni llama a nadie', async (t) => {
  const { visto, direccion } = await ollamaFalso(t);
  const todas = Object.keys(real.REGISTRO_TAREAS);
  const c = crear({ direccion, tareas: todas }, {}, real);
  assert.equal(c.adaptador, 'ollama-local', '🔴 CIEGO: no arrancó, así que esto no mide la válvula');
  for (const tarea of todas) assert.deepEqual(await c.completar(peticion({ tarea })), NINGUNO, tarea);
  assert.deepEqual(c.disponibles(), []);
  assert.deepEqual(visto.rutas, []);
});

test('SCRUM-1930 · ② una tarea que no está en `tareas` no llega al modelo ni se anuncia', async (t) => {
  const { visto, direccion } = await ollamaFalso(t);
  for (const tareas of [[], undefined, MAPEO, ['otra'], ['gasto.leer_ticket']]) {
    // `undefined` con spread pisa el valor por defecto: es «sin lista».
    const c = crear({ direccion, tareas });
    assert.equal(c.adaptador, 'ollama-local');
    assert.equal((await c.completar(peticion())).motivo, 'no_disponible', JSON.stringify(tareas));
    assert.deepEqual(c.disponibles(), []);
  }
  assert.deepEqual(visto.rutas, []);
  // Control positivo: en la lista, se anuncia con la versión del registro.
  assert.deepEqual(crear({ direccion }).disponibles(), [{ tarea: MAPEO, tareaVersion: real.REGISTRO_TAREAS[MAPEO].version }]);
});

test('SCRUM-1930 · ② el plazo msMax corta la petición: tiempo_agotado y el servidor ve el corte', async (t) => {
  const { visto, direccion } = await ollamaFalso(t, { tarda: true });
  const t0 = performance.now();
  const r = await crear({ direccion }).completar(peticion({ presupuesto: { msMax: 400, tokensSalidaMax: 600 } }));
  assert.equal(r.motivo, 'tiempo_agotado');
  assert.equal(r.modelo, 'ollama-local');
  assert.ok(performance.now() - t0 < 4_000);
  assert.deepEqual(visto.rutas, ['POST /api/show', 'POST /api/chat'], '🔴 CIEGO: el plazo venció antes de llegar al chat');
  for (let i = 0; i < 100 && visto.cortadas === 0; i++) await new Promise((ok) => setTimeout(ok, 20));
  assert.equal(visto.cortadas, 1, 'la petición siguió viva: el modelo seguiría pensando para nadie');
});

test('SCRUM-1930 · ② un tope de tokens que no es un entero positivo no llama (para Ollama, -1 es «sin límite»)', async (t) => {
  const { visto, direccion } = await ollamaFalso(t);
  for (const tokensSalidaMax of [undefined, null, 0, -1, 1.5, '600', NaN, Infinity]) {
    const r = await crear({ direccion }).completar(peticion({ presupuesto: { msMax: 5_000, tokensSalidaMax } }));
    assert.equal(r.motivo, 'presupuesto_agotado', String(tokensSalidaMax));
  }
  assert.deepEqual(visto.rutas, []);
});

// ── ③ la petición y las respuestas ─────────────────────────────────────────────────────────────
test('SCRUM-1930 · ③ la petición es la de la API de Ollama, con el prompt del repo y los datos tal cual', async (t) => {
  const { visto, direccion } = await ollamaFalso(t);
  const r = await crear({ direccion }).completar(peticion());
  assert.deepEqual(visto.rutas, ['POST /api/show', 'POST /api/chat']);
  assert.deepEqual(visto.cuerpos[1], {
    model: MODELO, stream: false, format: ESQUEMA, keep_alive: '10m',
    options: { temperature: 0, seed: 42, num_ctx: 4096, num_predict: 600 },
    messages: [
      { role: 'system', content: PROMPTS[MAPEO].sistema },
      // La celda lleva `{ncol}` y `$&` a propósito: es un dato, no un hueco.
      { role: 'user', content: 'El fichero tiene 2 columnas (de c0 a c1). Filas:\nfila 0: ["Nombre","Cosa"]\nfila 1: ["Ana {ncol} $& Pérez","x"]' },
    ],
  });
  assert.ok(r.coste.msPared >= 0);
  assert.deepEqual({ ...r, coste: { ...r.coste, msPared: 0 } }, {
    ok: true, salida: SALIDA, modelo: MODELO, tareaVersion: real.REGISTRO_TAREAS[MAPEO].version,
    coste: { msPared: 0, tokensEntrada: 40, tokensSalida: 9, euros: 0 },
  });
  // Nunca más filas que las del prompt, aunque lleguen más.
  await crear({ direccion }).completar(peticion({ entrada: { ncol: 1, filas: Array.from({ length: 40 }, (_, i) => [`v${i}`]) } }));
  assert.equal(visto.cuerpos[3].messages[1].content.match(/^fila \d+: /gm).length, PROMPTS[MAPEO].filasMax);
  // Una entrada o un esquema que no valen no salen a la red.
  for (const mal of [{ entrada: null }, { entrada: { ncol: 0, filas: [] } }, { entrada: { ncol: 2, filas: 'x' } }, { esquemaSalida: undefined }]) {
    assert.equal((await crear({ direccion }).completar(peticion(mal))).motivo, 'error', JSON.stringify(mal));
  }
  assert.equal(visto.rutas.length, 4);
});

test('SCRUM-1930 · ③ una redirección NO se sigue: el otro servidor no recibe nada', async (t) => {
  const otro = await ollamaFalso(t);
  for (const estado of [301, 302, 307, 308]) {
    const { visto, direccion } = await ollamaFalso(t, { estado, cabeceras: { location: `${otro.direccion}/api/chat` } });
    const r = await crear({ direccion }).completar(peticion());
    assert.equal(r.ok, false, `🔴 siguió un ${estado}`);
    assert.equal(visto.rutas.length, 2, '🔴 CIEGO: no llegó a recibir la redirección');
  }
  assert.deepEqual(otro.visto.rutas, []);
});

test('SCRUM-1930 · ③ cada respuesta mala de Ollama es un fallo con su motivo, nunca una salida', async (t) => {
  const mensaje = (content) => ({ message: { role: 'assistant', content } });
  for (const [motivo, opciones] of [
    ['no_disponible', { estado: 404, chat: '{"error":"model not found"}' }],
    ['error', { estado: 500, chat: '{"error":"x"}' }],
    ['error', { chat: '{"error":"x"}' }],
    ['error', { chat: 'null' }],
    ['error', { chat: 'esto no es json' }],
    ['error', { chat: { done: false } }],
    ['presupuesto_agotado', { chat: { done_reason: 'length' } }],
    ['esquema_invalido', { chat: mensaje('{"columnas":') }],
    ['esquema_invalido', { chat: mensaje('') }],
    ['no_disponible', { ficha: null }],
  ]) {
    const { direccion } = await ollamaFalso(t, opciones);
    const r = await crear({ direccion }).completar(peticion());
    assert.equal(r.ok, false, JSON.stringify(opciones));
    assert.equal(r.motivo, motivo, JSON.stringify(opciones));
  }
  // Ollama apagado: un puerto que se acaba de cerrar.
  const s = http.createServer().listen(0, '127.0.0.1');
  await new Promise((ok) => s.once('listening', ok));
  const { port } = s.address();
  await new Promise((ok) => s.close(ok));
  assert.equal((await crear({ direccion: `http://127.0.0.1:${port}` }).completar(peticion())).motivo, 'no_disponible');
});

// ── ④ las variables de la decisión D3 ──────────────────────────────────────────────────────────
test('SCRUM-1930 · ④ CEREBRO_ADAPTADOR y CEREBRO_TAREAS: sin ellas «ninguno»; en producción, tampoco', async () => {
  const { cerebroDelComercio } = require_(path.join(DIST, 'delComercio.js'));
  const con = (env) => conEntorno(env, () => cerebroDelComercio(1));
  for (const env of [{}, { CEREBRO_ADAPTADOR: '' }, { CEREBRO_ADAPTADOR: 'ninguno' }, { CEREBRO_ADAPTADOR: 'OLLAMA-LOCAL' }, { CEREBRO_ADAPTADOR: 'falso' },
    { CEREBRO_TAREAS: MAPEO },
    { CEREBRO_ADAPTADOR: 'ollama-local', CEREBRO_TAREAS: MAPEO, NODE_ENV: 'production' },
    { CEREBRO_ADAPTADOR: 'ollama-local', CEREBRO_TAREAS: MAPEO, RAILWAY_ENVIRONMENT_NAME: 'production' },
  ]) {
    const c = con(env);
    assert.equal(c.adaptador, 'ninguno', JSON.stringify(env));
    assert.deepEqual(await c.completar(peticion()), NINGUNO);
  }
  // Control positivo: con la variable arranca; la válvula sigue mandando.
  const c = con({ CEREBRO_ADAPTADOR: 'ollama-local', CEREBRO_TAREAS: ` ${MAPEO} , parte.ordenar_dictado` });
  assert.equal(c.adaptador, 'ollama-local');
  assert.deepEqual(await c.completar(peticion()), NINGUNO);
});

test('SCRUM-1930 · ④ sin configurar, el código que habla por red ni se carga', () => {
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !MIRADAS.test(k)));
  const guion = `const c = require('./dist/core/cerebro/delComercio.js').cerebroDelComercio(1);
    process.stdout.write(c.adaptador + ' ' + Object.keys(require.cache).some((k) => k.endsWith('ollamaLocal.js')));`;
  const correr = (extra) => spawnSync(process.execPath, ['-e', guion], { cwd: RAIZ, env: { ...env, ...extra }, encoding: 'utf8' }).stdout;
  assert.equal(correr({}), 'ninguno false');
  assert.equal(correr({ CEREBRO_ADAPTADOR: 'ollama-local' }), 'ollama-local true', 'control positivo');
});
