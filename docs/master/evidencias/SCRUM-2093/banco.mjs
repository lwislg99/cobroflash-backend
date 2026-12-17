// SCRUM-2093 (S1) · ¿SUBE LA NOTA DEL IMPORTADOR CON FORMATO FIJO, CON EJEMPLOS O CON LAS DOS COSAS?
//
// Cinco pasos, desde la raíz del árbol y con `dist/` compilado:
//   node docs/master/evidencias/SCRUM-2093/banco.mjs techo                  sin modelo: qué podría ganar uno PERFECTO
//   node docs/master/evidencias/SCRUM-2093/banco.mjs capturar --modelo <m>  pregunta al modelo LOCAL (solo 127.0.0.1)
//   node docs/master/evidencias/SCRUM-2093/banco.mjs repite                 ¿contesta hoy Qwen como en las cintas selladas?
//   node docs/master/evidencias/SCRUM-2093/banco.mjs medir                  sin red: puntúa lo capturado
//   node docs/master/evidencias/SCRUM-2093/banco.mjs reglas                 sin red: qué regla del motor tira cada sugerencia
//
// El cuadro es 2×2: con o sin FORMATO (el esquema JSON que Ollama obliga a cumplir) × con o sin EJEMPLOS.
//   base  ninguna de las dos · a  formato · b  ejemplos · c  las dos
// La pregunta es la del repo (`PROMPTS`, la misma huella que la medida sellada). Las cintas selladas se
// grabaron CON formato (banco-cerebro/hibrido/v4.mjs): la variante `a` es lo que ya había.
//
// 🔴 H6 vive FUERA del repo y sus filas no se enseñan: aquí solo salen sumas. Sus respuestas (solo roles)
//    se guardan fuera del repo (--fuera). Se comprueba su huella congelada antes de usarlo.
// Salida: 0 = medido y controles bien · 2 = CIEGO.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { EJEMPLOS } from './ejemplos.mjs';

const RAIZ = new URL('../../../../', import.meta.url);
const B = await import(new URL('tests/_banco-ia-importador.mjs', RAIZ).href);
const M = await import(new URL('dist/modules/system/domain/importadorClientes/motor.js', RAIZ).href);
const C = await import(new URL('dist/core/cerebro/cerebro.js', RAIZ).href);
const { PROMPTS } = await import(new URL('dist/core/cerebro/prompts.js', RAIZ).href);
const { mejorMapeo } = await import('./techo.mjs');
const { reglas: medirReglas } = await import('./reglas.mjs');

const TAREA = 'importador.mapeo_columnas';
const P = PROMPTS[TAREA];
const OLLAMA = 'http://127.0.0.1:11434/api/chat';
export const VARIANTES = {
  base: { formato: false, ejemplos: false },
  a: { formato: true, ejemplos: false },
  b: { formato: false, ejemplos: true },
  c: { formato: true, ejemplos: true },
};
// Los roles que la pregunta enseña (el motor tiene además `provincia`, que la pregunta sellada no nombra).
const ROLES_DE_LA_PREGUNTA = [...P.sistema.matchAll(/^- (\w+):/gm)].map((m) => m[1]);

const arg = (n, d) => { const i = process.argv.indexOf(n); return i >= 0 ? process.argv[i + 1] : d; };
// Las cintas selladas se grabaron con 4096; con los ejemplos dentro hace falta más sitio.
const CTX = Number(arg('--contexto', '8192'));
const FUERA = arg('--fuera', 'D:/yaqu-wt/_pruebas-fuera-del-repo/2093-ia');
const DIR_H6 = arg('--h6', 'D:/MILLONARIO/cobroFlash/banco-ciego-h6');
const AQUI = fileURLToPath(new URL('.', import.meta.url));
const sha = (b) => createHash('sha256').update(b).digest('hex');
const ciego = (m) => { console.log(`CIEGO · ${m} · EXIT=2`); process.exit(2); };
const pct = (a, b) => `${((100 * a) / b).toFixed(1)} %`;
const suma = (xs, k) => xs.reduce((s, x) => s + x[k], 0);

// ── Los exámenes ──
async function delRepo() {
  const dir = new URL('tests/fixtures/banco-ia-importador/', RAIZ);
  const ficheros = [
    ...readdirSync(dir).filter((f) => /^holdout.*\.mjs$/.test(f)),
    ...readdirSync(new URL('j/', dir)).filter((f) => /^holdout.*\.mjs$/.test(f)).map((f) => `j/${f}`),
  ].sort();
  const id = (f) => f.replace(/^j\/holdout-/, '').replace(/\.mjs$/, '').replace(/^holdout/, 'H').replace(/^j(\d)$/, 'J$1');
  return Promise.all(ficheros.map(async (f) => {
    const mod = await import(new URL(f, dir).href);
    const bytes = typeof mod.H_CSV === 'string' ? Buffer.from(mod.H_CSV, 'utf8') : readFileSync(new URL(f.replace(/\.mjs$/, '.xlsx'), dir));
    return { id: id(f), bytes, esperado: mod.H_ESPERADO };
  }));
}
async function delCiego() {
  // La huella congelada se LEE del ejecutor oficial (importarlo lo ejecutaría).
  const fuente = readFileSync(new URL('scripts/banco-ciego-h6.mjs', RAIZ), 'utf8');
  const congelada = /HUELLA_H6 = '([0-9a-f]{64})'/.exec(fuente)?.[1];
  const presentes = readdirSync(DIR_H6).filter((f) => /^holdout6[a-z]\.(mjs|xlsx)$/.test(f)).sort();
  const huella = sha(presentes.map((f) => `${f} ${sha(readFileSync(join(DIR_H6, f)))}\n`).join(''));
  if (!congelada || huella !== congelada) ciego('la huella de H6 no es la congelada');
  const out = [];
  for (const f of presentes.filter((x) => x.endsWith('.mjs'))) {
    const mod = await import(pathToFileURL(join(DIR_H6, f)).href);
    const x = f.replace('.mjs', '.xlsx');
    out.push({ id: f.replace('holdout6', 'H6').replace('.mjs', ''), bytes: presentes.includes(x) ? readFileSync(join(DIR_H6, x)) : Buffer.from(mod.H_CSV, 'utf8'), esperado: mod.H_ESPERADO });
  }
  return out;
}

// ── La pregunta ──
const pregunta = (filas, ncol) => P.plantillaUsuario
  .replace('{ncol}', () => ncol).replace('{ultima}', () => ncol - 1)
  .replace('{filas}', () => filas.slice(0, P.filasMax).map((f, i) => `fila ${i}: ${JSON.stringify(f)}`).join('\n'));
const turnosDeEjemplo = EJEMPLOS.flatMap((e) => [
  { role: 'user', content: pregunta(e.filas, e.columnas.length) },
  { role: 'assistant', content: JSON.stringify({ filaCabecera: e.cabecera, columnas: Object.fromEntries(e.columnas.map((r, j) => [`c${j}`, r])) }) },
]);
const esquema = (ncol) => {
  const cols = Array.from({ length: ncol }, (_, i) => `c${i}`);
  return { type: 'object', required: ['filaCabecera', 'columnas'], properties: {
    filaCabecera: { type: 'integer' },
    columnas: { type: 'object', required: cols, properties: Object.fromEntries(cols.map((c) => [c, { type: 'string', enum: ROLES_DE_LA_PREGUNTA }])) } } };
};
/** El JSON que haya en la respuesta, vaya suelto o entre texto; null si no hay ninguno que se lea. */
function jsonDe(texto) {
  const a = String(texto).indexOf('{'), z = String(texto).lastIndexOf('}');
  if (a < 0 || z < a) return null;
  try { return JSON.parse(String(texto).slice(a, z + 1)); } catch { return null; }
}
async function pregunta1(modelo, v, filas, ncol, rep) {
  const t0 = performance.now();
  const r = await fetch(OLLAMA, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({
    model: modelo, stream: false, keep_alive: '15m', ...(v.formato ? { format: esquema(ncol) } : {}),
    options: { temperature: 0, seed: 42 + rep, num_ctx: CTX, num_predict: 600 },
    messages: [{ role: 'system', content: P.sistema }, ...(v.ejemplos ? turnosDeEjemplo : []), { role: 'user', content: pregunta(filas, ncol) }] }) });
  const j = await r.json();
  if (!r.ok || j.error) throw new Error('el modelo no contestó');
  const s = jsonDe(j.message?.content);
  const cols = s?.columnas && typeof s.columnas === 'object' ? s.columnas : null;
  // Solo se guardan roles de la lista: nunca un texto libre del modelo (podría repetir una celda).
  return {
    ms: Math.round(performance.now() - t0), tokensEntrada: j.prompt_eval_count ?? 0, leida: !!cols,
    cabecera: Number.isInteger(s?.filaCabecera) ? s.filaCabecera : null,
    columnas: Array.from({ length: ncol }, (_, i) => (ROLES_DE_LA_PREGUNTA.includes(cols?.[`c${i}`]) ? cols[`c${i}`] : null)),
  };
}

async function capturar() {
  const modelo = arg('--modelo'); const reps = Number(arg('--reps', '3'));
  if (!modelo) ciego('falta --modelo');
  const instalados = (await (await fetch('http://127.0.0.1:11434/api/tags')).json()).models.map((m) => m.name);
  if (!instalados.includes(modelo)) ciego(`${modelo} no está instalado (y no se descarga nada)`);
  const grupos = { repo: await delRepo(), h6: await delCiego() };
  mkdirSync(FUERA, { recursive: true });
  for (const [g, juegos] of Object.entries(grupos)) {
    const salida = {};
    for (const [nombre, v] of Object.entries(VARIANTES)) {
      let ms = 0, n = 0, ilegibles = 0;
      // Una llamada que no cuenta: la primera tras cambiar de pregunta paga cargarla.
      const t0 = await M.leerFichero(juegos[0].bytes);
      await pregunta1(modelo, v, t0.filas, Math.max(...t0.filas.map((f) => f.length)), 0);
      for (const juego of juegos) {
        const tabla = await M.leerFichero(juego.bytes);
        const ncol = (await M.analizar(tabla, { cerebro: C.crearCerebro() })).ncol;
        for (let rep = 0; rep < reps; rep++) {
          let r; try { r = await pregunta1(modelo, v, tabla.filas, ncol, rep); } catch (e) { ciego(`${juego.id} ${nombre}: ${e?.name ?? 'Error'}`); }
          if (r.tokensEntrada >= CTX - 600) ciego(`${juego.id} ${nombre}: la pregunta no cabe (${r.tokensEntrada} tokens)`);
          (salida[nombre] ??= {})[juego.id] ??= [];
          salida[nombre][juego.id].push(r);
          ms += r.ms; n++; if (!r.leida) ilegibles++;
        }
      }
      console.log(`${modelo} · ${g} · ${nombre} · ${n} preguntas · ${Math.round(ms / n)} ms de media · ${ilegibles} ilegibles`);
    }
    const dir = g === 'repo' ? AQUI : FUERA;
    const cuerpo = Object.entries(salida).map(([v, js]) => `  ${JSON.stringify(v)}: {\n${Object.entries(js).map(([j, rs]) => `    ${JSON.stringify(j)}: [\n${rs.map((r) => `      ${JSON.stringify(r)}`).join(',\n')}\n    ]`).join(',\n')}\n  }`).join(',\n');
    writeFileSync(join(dir, `respuestas-${g}-${modelo.replace(/[^\w.]+/g, '_')}.json`), `{\n${cuerpo}\n}\n`);
  }
  console.log('EXIT=0');
}

/** ¿Contesta hoy el modelo lo mismo que el 3-dic? Las seis cintas, con la misma pregunta y el contexto de --contexto. */
async function repite() {
  const cintas = B.cargarCintas(); let ig = 0, n = 0;
  for (const j of (await delRepo()).filter((x) => cintas.juegos[x.id])) {
    const { filas } = await M.leerFichero(j.bytes), suya = cintas.juegos[j.id].columnas;
    const r = await pregunta1(cintas.modelo, VARIANTES.a, filas, suya.length, 0);
    const k = suya.filter((rol, i) => r.columnas[i] === rol).length; ig += k; n += suya.length;
    console.log(`${j.id} · ${k}/${suya.length} columnas como el 3-dic`);
  }
  console.log(`contexto ${CTX} · ${ig}/${n}`);
}

// ── La nota ──
const clientesDe = (plan) => plan.filas.filter((f) => f.estado === 'importar').map((f) => f.cliente);
const nota = (juego, tabla, mapeo) => {
  if (!M.mapeoValido(tabla, mapeo)) return { ok: 0, total: juego.esperado.length * B.CAMPOS.length, sobrantes: 0 };
  return B.corrige(juego.esperado, clientesDe(M.planConMapeo(tabla, mapeo)));
};
/** Lo que vería el cliente: el motor de producción con esta respuesta, aceptando cada sugerencia. */
async function aceptando(juego, tabla, columnas, motor = M) {
  const guion = { [TAREA]: { salida: { filaCabecera: null, columnas: Object.fromEntries(columnas.map((r, j) => [`c${j}`, r ?? '']).filter(([, r]) => r)) } } };
  const plan = await motor.analizar(tabla, { cerebro: C.crearCerebro({ adaptador: 'falso', guion }) });
  const sugeridas = plan.columnas.filter((c) => c.sugerencia).length;
  const finales = plan.columnas.map((c) => c.sugerencia?.rol ?? c.rol);
  return { ...nota(juego, tabla, { ...plan.mapeo, columnas: finales }), sugeridas, columnas: finales };
}
/** El modelo SOLO, sin la red del motor: sus columnas y su fila de títulos, tal cual. */
const solo = (juego, tabla, r) => nota(juego, tabla, {
  filaCabecera: r.cabecera != null && r.cabecera >= 0 && r.cabecera < tabla.filas.length ? r.cabecera + 1 : null,
  columnas: r.columnas.map((x) => x ?? 'ignorar'), excluidas: [],
});

async function preparados() {
  const grupos = { repo: await delRepo(), h6: await delCiego() };
  const out = {};
  for (const [g, juegos] of Object.entries(grupos)) {
    out[g] = [];
    for (const j of juegos) {
      const tabla = await M.leerFichero(j.bytes);
      const plan = await M.analizar(tabla, { cerebro: C.crearCerebro() });
      out[g].push({ ...j, tabla, plan, n0: nota(j, tabla, plan.mapeo) });
    }
  }
  return out;
}
const fallos = [];
const control = (n, ok, d) => { console.log(`control · ${ok ? '✔' : '✖'} ${n} · ${d}`); if (!ok) fallos.push(n); };
/** Las líneas de la tabla: el repo entero, los dos juegos que mira el registro, y H6. */
const GRUPOS = [['repo (17)', 'repo', () => true], ['H4a+H4b (registro)', 'repo', (id) => B.JUEGOS_DEL_REGISTRO.includes(id)], ['H6 ciego', 'h6', () => true]];

async function controles(datos) {
  const todos = [...datos.repo, ...datos.h6];
  const total = todos.reduce((s, j) => s + j.n0.total, 0);
  const bien = todos.reduce((s, j) => s + B.corrige(j.esperado, j.esperado).ok, 0), nada = todos.reduce((s, j) => s + B.corrige(j.esperado, []).ok, 0);
  control('respuesta perfecta = total y vacía = 0', bien === total && nada === 0, `${bien}/${total} y ${nada}`);
  const cintas = B.cargarCintas().juegos; let iguales = 0, de = 0, pc = 0;
  for (const j of datos.repo.filter((x) => cintas[x.id])) {
    const suyo = (await B.medirJuego(j, 'talCual', cintas[j.id])).cifras, mio = await aceptando(j, j.tabla, cintas[j.id].columnas);
    de++; if (suyo.puntos0 === j.n0.ok && suyo.puntosCinta === mio.ok) iguales++;
    if (B.JUEGOS_DEL_REGISTRO.includes(j.id)) pc += mio.ok;
  }
  control('mi nota = la de medirJuego del banco, sin modelo y con la cinta sellada', iguales === de && de === 6 && pc === 155, `${iguales}/${de} juegos; H4 ${pc}/176`);
  const h6 = suma(datos.h6.map((j) => j.n0), 'ok');
  control('mi H6 sin modelo = el del ejecutor oficial (SCRUM-2092)', h6 === 168, `${h6}/328`);
  const celdas = new Set(todos.flatMap((j) => j.tabla.filas.flat()).map((c) => c.trim().toLowerCase()).filter((c) => c.length >= 9));
  const mias = EJEMPLOS.flatMap((e) => e.filas.flat()).map((c) => c.trim().toLowerCase()).filter((c) => c.length >= 9);
  const repetidas = (xs) => xs.filter((c) => celdas.has(c)).length;
  const sembrada = repetidas([...mias, [...celdas][0]]);
  control('ninguna celda de los ejemplos está en un examen', repetidas(mias) === 0 && sembrada === 1, `${repetidas(mias)} de ${mias.length}; con una sembrada, ${sembrada}`);
  control('los ejemplos casan con su respuesta', EJEMPLOS.every((e) => e.filas.every((f) => f.length === e.columnas.length) && e.columnas.every((r) => ROLES_DE_LA_PREGUNTA.includes(r))), `${EJEMPLOS.length} ejemplos`);
}

async function techo() {
  const datos = await preparados(); await controles(datos);
  for (const j of [...datos.repo, ...datos.h6]) {
    const ev = (m) => nota(j, j.tabla, m);
    const fijo = mejorMapeo(ev, j.plan.mapeo, M.ROLES, [j.plan.mapeo.filaCabecera]);
    j.conFiltro = await aceptando(j, j.tabla, fijo.mapeo.columnas);
    j.sinFiltro = fijo.nota;
    j.conTitulos = mejorMapeo(ev, j.plan.mapeo, M.ROLES, [null, ...Array.from({ length: Math.min(j.tabla.filas.length, 21) }, (_, i) => i + 1)]).nota;
  }
  console.log('\nexamen | sin modelo | modelo perfecto, como está hoy | quitando el filtro del motor | dejándole además elegir la fila de títulos · (clientes inventados)');
  for (const [n, g, f] of GRUPOS) {
    const xs = datos[g].filter((j) => f(j.id)), t = xs.reduce((s, j) => s + j.n0.total, 0);
    const c = (k) => { const v = xs.reduce((s, j) => s + j[k].ok, 0); return `${v}/${t} ${pct(v, t)} (${xs.reduce((s, j) => s + j[k].sobrantes, 0)})`; };
    console.log(`${n} | ${c('n0')} | ${c('conFiltro')} | ${c('sinFiltro')} | ${c('conTitulos')}`);
  }
}

/** Lo capturado, por modelo: las respuestas del repo y las de H6 (fuera del repo). */
function respuestas() {
  const modelos = readdirSync(AQUI).map((f) => /^respuestas-repo-(.+)\.json$/.exec(f)?.[1]).filter(Boolean).sort();
  if (!modelos.length) ciego('no hay respuestas capturadas');
  const todas = {};
  for (const m of modelos) {
    const R = (todas[m] = {});
    for (const [g, dir] of [['repo', AQUI], ['h6', FUERA]]) {
      const f = join(dir, `respuestas-${g}-${m}.json`);
      if (!existsSync(f)) ciego(`faltan las respuestas de ${g} de ${m}`);
      R[g] = JSON.parse(readFileSync(f, 'utf8'));
    }
  }
  return todas;
}

async function reglas() {
  const datos = await preparados(); await controles(datos);
  await medirReglas({ datos, M, C, TAREA, nota, aceptando, control, grupos: GRUPOS, respuestas: respuestas(),
    rutaMotor: fileURLToPath(new URL('dist/modules/system/domain/importadorClientes/motor.js', RAIZ)) });
}

async function medir() {
  const datos = await preparados(); await controles(datos);
  for (const [m, R] of Object.entries(respuestas())) {
    // Las mismas respuestas, con cada rol corrido una columna: si la nota no se hunde, no mide al modelo.
    const corridas = (x) => ({ ...x, columnas: [...x.columnas.slice(1), x.columnas[0]] });
    const de = (cambia) => suma(datos.h6.map((j) => solo(j, j.tabla, cambia(R.h6.a[j.id][0]))), 'ok');
    const bien = de((x) => x), mal = de(corridas);
    control(`${m}: corriendo sus respuestas una columna, su nota se hunde`, mal < bien / 2, `H6 ${bien} → ${mal}`);
    console.log(`\n### ${m}`);
    console.log('variante | examen | sin modelo | aceptando al modelo, 1.er intento | [mín–máx] | sugerencias | sobrantes | el modelo SOLO, 1.er intento | [mín–máx] | ilegibles | ms de media');
    for (const v of Object.keys(VARIANTES)) for (const [n, g, f] of GRUPOS) {
      const xs = datos[g].filter((j) => f(j.id)), t = xs.reduce((s, j) => s + j.n0.total, 0);
      const reps = R[g][v][xs[0].id].length, A = [], S = [];
      let ms = 0, k = 0, ileg = 0;
      for (let r = 0; r < reps; r++) {
        const ac = [], so = [];
        for (const j of xs) {
          const x = R[g][v][j.id][r]; ms += x.ms; k++; if (!x.leida) ileg++;
          ac.push(await aceptando(j, j.tabla, x.columnas)); so.push(solo(j, j.tabla, x));
        }
        A.push({ ok: suma(ac, 'ok'), sug: suma(ac, 'sugeridas'), sob: suma(ac, 'sobrantes') }); S.push(suma(so, 'ok'));
      }
      const ok = A.map((x) => x.ok);
      console.log(`${v} | ${n} | ${xs.reduce((s, j) => s + j.n0.ok, 0)}/${t} | ${ok[0]}/${t} (${pct(ok[0], t)}) | [${Math.min(...ok)}–${Math.max(...ok)}] | ${A[0].sug} | ${A[0].sob} | ${S[0]}/${t} (${pct(S[0], t)}) | [${Math.min(...S)}–${Math.max(...S)}] | ${ileg}/${k} | ${Math.round(ms / k)}`);
    }
  }
}

const orden = { techo, capturar, repite, medir, reglas }[process.argv[2]];
if (!orden) ciego('di qué: techo, capturar, medir o reglas');
// Solo `capturar` y `repite` salen, y solo a 127.0.0.1; los demás, a ningún sitio.
const deVerdad = globalThis.fetch;
globalThis.fetch = (u, o) => { if (!['capturar', 'repite'].includes(process.argv[2]) || !String(u).startsWith('http://127.0.0.1:11434/')) ciego('intento de red'); return deVerdad(u, o); };
// Sin el mensaje del error: podría llevar una celda de H6.
try { await orden(); } catch (e) { ciego(`fallo inesperado (${e?.name ?? 'Error'}, línea ${/banco\.mjs:(\d+)/.exec(e?.stack ?? '')?.[1] ?? '?'})`); }
if (fallos.length) ciego(`fallan ${fallos.length} controles`);
if (orden !== capturar) console.log('EXIT=0');
