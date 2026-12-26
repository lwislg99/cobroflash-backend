// SCRUM-2098 (S1) · LA REGLA 6 DEL FILTRO ENSEÑA COMO DUDA LO QUE ANTES TIRABA: ¿QUÉ CAMBIA EN LOS EXÁMENES?
//
// La regla 6 de `laPistaSeTira` (motor.ts): «el campo ya lo llena otra columna de título reconocido». Antes tiraba la
// sugerencia del modelo; desde SCRUM-2098 la enseña con `discrepa: true` y decide la persona. Solo toca CLIENTES: el
// importador de productos y proveedores no pregunta a ningún modelo.
//
// Dos pasos, desde la raíz del árbol y con `dist/` compilado:
//   node docs/master/evidencias/SCRUM-2098/medida.mjs capturar   pregunta a Qwen LOCAL (solo 127.0.0.1) por los casos
//                                                                  de clientes del examen ampliado y de H7
//   node docs/master/evidencias/SCRUM-2098/medida.mjs medir      sin red: puntúa el motor de ESTE árbol
// Se corre `medir` en el árbol de antes y en el de después, y se comparan las dos salidas.
//
// 🔴 H6 y H7 viven FUERA del repo: aquí solo salen sumas y el NOMBRE de un caso (nunca una fila, un valor ni un título).
//    Sus respuestas (solo roles) se guardan fuera del repo (--fuera).
// Salida: 0 = medido y controles bien · 2 = CIEGO (no pudo mirar: NO es un 0).
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const RAIZ = new URL('../../../../', import.meta.url);
const B = await import(new URL('tests/_banco-ia-importador.mjs', RAIZ).href);
const V = await import(new URL('tests/_banco-importador-ampliado.mjs', RAIZ).href);
const M = await import(new URL('dist/modules/system/domain/importadorClientes/motor.js', RAIZ).href);
const C = await import(new URL('dist/core/cerebro/cerebro.js', RAIZ).href);
const { PROMPTS } = await import(new URL('dist/core/cerebro/prompts.js', RAIZ).href);
const { mejorMapeo } = await import(new URL('docs/master/evidencias/SCRUM-2093/techo.mjs', RAIZ).href);

const TAREA = 'importador.mapeo_columnas';
const P = PROMPTS[TAREA];
const MODELO = 'qwen2.5:7b-instruct';
const ROLES_DE_LA_PREGUNTA = [...P.sistema.matchAll(/^- (\w+):/gm)].map((m) => m[1]);
const arg = (n, d) => { const i = process.argv.indexOf(n); return i >= 0 ? process.argv[i + 1] : d; };
const FUERA = arg('--fuera', 'D:/yaqu-wt/_pruebas-fuera-del-repo/2098-ia');
const FUERA_2093 = arg('--fuera2093', 'D:/yaqu-wt/_pruebas-fuera-del-repo/2093-ia');
const DIR_H6 = arg('--h6', 'D:/MILLONARIO/cobroFlash/banco-ciego-h6');
const DIR_H7 = arg('--h7', 'D:/MILLONARIO/cobroFlash/banco-ciego-h7');
const AQUI = fileURLToPath(new URL('.', import.meta.url));
const DIR_2093 = fileURLToPath(new URL('docs/master/evidencias/SCRUM-2093/', RAIZ));
const sha = (b) => createHash('sha256').update(b).digest('hex');
const ciego = (m) => { console.log(`CIEGO · ${m} · EXIT=2`); process.exit(2); };
const pct = (a, b) => `${((100 * a) / b).toFixed(1)} %`;
const suma = (xs, f) => xs.reduce((s, x) => s + f(x), 0);

// ── Los exámenes de clientes ──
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
async function delAmpliado() {
  const ids = V.CASOS_VISIBLES.filter((id) => id.startsWith('clientes-'));
  return Promise.all(ids.map(async (id) => { const c = await V.traeCaso(V.DIR_AMPLIADO, id); return { id, bytes: c.bytes, esperado: c.esperado }; }));
}
async function delH6() {
  // La huella congelada se LEE del ejecutor oficial (importarlo lo ejecutaría).
  const congelada = /HUELLA_H6 = '([0-9a-f]{64})'/.exec(readFileSync(new URL('scripts/banco-ciego-h6.mjs', RAIZ), 'utf8'))?.[1];
  if (!existsSync(DIR_H6)) ciego('no encuentro H6');
  const presentes = readdirSync(DIR_H6).filter((f) => /^holdout6[a-z]\.(mjs|xlsx)$/.test(f)).sort();
  if (!congelada || sha(presentes.map((f) => `${f} ${sha(readFileSync(join(DIR_H6, f)))}\n`).join('')) !== congelada) ciego('la huella de H6 no es la congelada');
  const out = [];
  for (const f of presentes.filter((x) => x.endsWith('.mjs'))) {
    const mod = await import(pathToFileURL(join(DIR_H6, f)).href);
    const x = f.replace('.mjs', '.xlsx');
    out.push({ id: f.replace('holdout6', 'H6').replace('.mjs', ''), bytes: presentes.includes(x) ? readFileSync(join(DIR_H6, x)) : Buffer.from(mod.H_CSV, 'utf8'), esperado: mod.H_ESPERADO });
  }
  return out;
}
async function delH7() {
  const fuente = readFileSync(new URL('scripts/banco-ciego-h7.mjs', RAIZ), 'utf8');
  const congelada = /HUELLA_H7 = '([0-9a-f]{64})'/.exec(fuente)?.[1];
  const ficheros = JSON.parse((/FICHEROS_H7 = (\[[^\]]+\])/.exec(fuente)?.[1] ?? '[]').replace(/'/g, '"'));
  if (!existsSync(DIR_H7)) ciego('no encuentro H7');
  if (!congelada || !ficheros.length || sha(ficheros.map((f) => `${f} ${sha(readFileSync(join(DIR_H7, f)))}\n`).join('')) !== congelada) ciego('la huella de H7 no es la congelada');
  const out = [];
  for (const f of ficheros.filter((x) => /^clientes-.*\.mjs$/.test(x))) {
    const c = await V.traeCaso(pathToFileURL(`${DIR_H7}/`), f.replace('.mjs', ''));
    if (c.tipo !== 'clientes') ciego('un caso de clientes de H7 no es de clientes');
    out.push({ id: `H7-${c.id}`, bytes: c.bytes, esperado: c.esperado });
  }
  return out;
}

// ── La pregunta (la del repo, variante «a» de SCRUM-2093: formato fijo, sin ejemplos; la que hay en producción) ──
const pregunta = (filas, ncol) => P.plantillaUsuario
  .replace('{ncol}', () => ncol).replace('{ultima}', () => ncol - 1)
  .replace('{filas}', () => filas.slice(0, P.filasMax).map((f, i) => `fila ${i}: ${JSON.stringify(f)}`).join('\n'));
const esquema = (ncol) => {
  const cols = Array.from({ length: ncol }, (_, i) => `c${i}`);
  return { type: 'object', required: ['filaCabecera', 'columnas'], properties: {
    filaCabecera: { type: 'integer' },
    columnas: { type: 'object', required: cols, properties: Object.fromEntries(cols.map((c) => [c, { type: 'string', enum: ROLES_DE_LA_PREGUNTA }])) } } };
};
function jsonDe(texto) {
  const a = String(texto).indexOf('{'), z = String(texto).lastIndexOf('}');
  if (a < 0 || z < a) return null;
  try { return JSON.parse(String(texto).slice(a, z + 1)); } catch { return null; }
}
async function pregunta1(filas, ncol) {
  const r = await fetch('http://127.0.0.1:11434/api/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({
    model: MODELO, stream: false, keep_alive: '15m', format: esquema(ncol),
    options: { temperature: 0, seed: 42, num_ctx: 8192, num_predict: 600 },
    messages: [{ role: 'system', content: P.sistema }, { role: 'user', content: pregunta(filas, ncol) }] }) });
  const j = await r.json();
  if (!r.ok || j.error) throw new Error('el modelo no contestó');
  const cols = jsonDe(j.message?.content)?.columnas;
  // Solo roles de la lista: nunca un texto libre del modelo (podría repetir una celda).
  return { leida: !!cols, columnas: Array.from({ length: ncol }, (_, i) => (ROLES_DE_LA_PREGUNTA.includes(cols?.[`c${i}`]) ? cols[`c${i}`] : null)) };
}

async function capturar() {
  const instalados = (await (await fetch('http://127.0.0.1:11434/api/tags')).json()).models.map((m) => m.name);
  if (!instalados.includes(MODELO)) ciego(`${MODELO} no está instalado (y no se descarga nada)`);
  for (const [g, juegos, dir] of [['ampliado', await delAmpliado(), AQUI], ['h7', await delH7(), FUERA]]) {
    const salida = {};
    for (const j of juegos) {
      const tabla = await M.leerFichero(j.bytes);
      const ncol = (await M.analizar(tabla, { cerebro: C.crearCerebro() })).ncol;
      try { salida[j.id] = await pregunta1(tabla.filas, ncol); } catch (e) { ciego(`${j.id}: ${e?.name ?? 'Error'}`); }
      console.log(`${g} · ${j.id} · ${salida[j.id].leida ? 'leída' : 'ILEGIBLE'}`);
    }
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, `respuestas-${g}-${MODELO.replace(/[^\w.]+/g, '_')}.json`), `${JSON.stringify(salida, null, 1)}\n`);
  }
  console.log('EXIT=0');
}

// ── La nota ──
const clientesDe = (plan) => plan.filas.filter((f) => f.estado === 'importar').map((f) => f.cliente);
const nota = (juego, tabla, mapeo) => {
  if (!M.mapeoValido(tabla, mapeo)) return { ok: 0, total: juego.esperado.length * B.CAMPOS.length, sobrantes: 0 };
  return B.corrige(juego.esperado, clientesDe(M.planConMapeo(tabla, mapeo)));
};
/** El motor de ESTE árbol con esta respuesta del modelo: aceptando todas las sugerencias, o solo las que no discrepan. */
async function aceptando(juego, tabla, columnas) {
  const guion = { [TAREA]: { salida: { filaCabecera: null, columnas: Object.fromEntries(columnas.map((r, j) => [`c${j}`, r ?? '']).filter(([, r]) => r)) } } };
  const plan = await M.analizar(tabla, { cerebro: C.crearCerebro({ adaptador: 'falso', guion }) });
  const sug = plan.columnas.filter((c) => c.sugerencia);
  const todas = plan.columnas.map((c) => c.sugerencia?.rol ?? c.rol);
  const sinDuda = plan.columnas.map((c) => (c.sugerencia && !c.sugerencia.discrepa ? c.sugerencia.rol : c.rol));
  return { todas: nota(juego, tabla, { ...plan.mapeo, columnas: todas }), sinDuda: nota(juego, tabla, { ...plan.mapeo, columnas: sinDuda }),
    sugeridas: sug.length, dudas: sug.filter((c) => c.sugerencia.discrepa).length };
}

const fallos = [];
const control = (n, ok, d) => { console.log(`control · ${ok ? '✔' : '✖'} ${n} · ${d}`); if (!ok) fallos.push(n); };
const leer = (f) => (existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : ciego(`faltan las respuestas ${f}`));

async function medir() {
  const qwen = MODELO.replace(/[^\w.]+/g, '_');
  const R = {
    repo: Object.fromEntries(Object.entries(leer(join(DIR_2093, `respuestas-repo-${qwen}.json`)).a).map(([k, v]) => [k, v[0]])),
    h6: Object.fromEntries(Object.entries(leer(join(FUERA_2093, `respuestas-h6-${qwen}.json`)).a).map(([k, v]) => [k, v[0]])),
    ampliado: leer(join(AQUI, `respuestas-ampliado-${qwen}.json`)),
    h7: leer(join(FUERA, `respuestas-h7-${qwen}.json`)),
  };
  const grupos = [['repo (17)', 'repo', await delRepo(), true], ['ampliado, clientes (5)', 'ampliado', await delAmpliado(), true],
    ['H6 ciego', 'h6', await delH6(), false], ['H7 ciego, clientes', 'h7', await delH7(), false]];
  const filas = [];
  for (const [nombre, g, juegos, visible] of grupos) {
    for (const j of juegos) {
      const tabla = await M.leerFichero(j.bytes);
      const plan = await M.analizar(tabla, { cerebro: C.crearCerebro() });
      const n0 = nota(j, tabla, plan.mapeo);
      const r = R[g][j.id];
      if (!r) ciego(`no hay respuesta de Qwen para ${j.id}`);
      const q = await aceptando(j, tabla, r.columnas);
      const corrida = await aceptando(j, tabla, [...r.columnas.slice(1), r.columnas[0]]);
      const perfecta = mejorMapeo((m) => nota(j, tabla, m), plan.mapeo, M.ROLES, [plan.mapeo.filaCabecera]).mapeo.columnas;
      const p = await aceptando(j, tabla, perfecta);
      filas.push({ grupo: nombre, g, visible, id: j.id, total: n0.total, n0, q, p, corrida, perfecto: B.corrige(j.esperado, j.esperado).ok, vacio: B.corrige(j.esperado, []).ok });
    }
  }
  // ── Controles: si uno falla, las cifras no valen ──
  control('respuesta perfecta = total y vacía = 0', filas.every((f) => f.perfecto === f.total && f.vacio === 0), `${filas.length} casos`);
  const de = (g, k) => suma(filas.filter((f) => f.g === g), k);
  control('sin modelo, los 17 del repo = SCRUM-2096', de('repo', (f) => f.n0.ok) === 735, `${de('repo', (f) => f.n0.ok)}/${de('repo', (f) => f.total)}`);
  control('sin modelo, H6 = el ejecutor oficial', de('h6', (f) => f.n0.ok) === 168, `${de('h6', (f) => f.n0.ok)}/${de('h6', (f) => f.total)}`);
  const ancla = JSON.parse(readFileSync(new URL('ancla.json', V.DIR_AMPLIADO), 'utf8')).casos;
  const amp = filas.filter((f) => f.g === 'ampliado');
  control('sin modelo, los 5 de clientes del ampliado = su ancla', amp.length === 5 && amp.every((f) => ancla[f.id]?.ok === f.n0.ok), amp.map((f) => `${f.id} ${f.n0.ok}`).join(' · '));
  const conModelo = de('h6', (f) => f.q.todas.ok), hundida = de('h6', (f) => f.corrida.todas.ok);
  control('las respuestas de Qwen miden al modelo: corridas una columna, H6 aceptando baja', hundida < conModelo, `H6 ${conModelo} → ${hundida}`);

  // ── Cifras ──
  console.log('\ncaso | total | sin tocar nada | Qwen aceptando todo | Qwen aceptando sin duda | sugerencias (dudas) | perfecto aceptando todo | perfecto sin duda | sugerencias (dudas)');
  for (const f of filas.filter((x) => x.visible)) {
    console.log(`${f.id} | ${f.total} | ${f.n0.ok} | ${f.q.todas.ok} | ${f.q.sinDuda.ok} | ${f.q.sugeridas} (${f.q.dudas}) | ${f.p.todas.ok} | ${f.p.sinDuda.ok} | ${f.p.sugeridas} (${f.p.dudas})`);
  }
  console.log('\ngrupo | sin tocar nada | Qwen aceptando todo | Qwen sin duda | sugerencias (dudas) | sobrantes Qwen | perfecto aceptando todo | perfecto sin duda | sugerencias (dudas)');
  for (const [nombre] of grupos) {
    const xs = filas.filter((f) => f.grupo === nombre), t = suma(xs, (f) => f.total), c = (k) => `${suma(xs, k)}/${t} (${pct(suma(xs, k), t)})`;
    console.log(`${nombre} | ${c((f) => f.n0.ok)} | ${c((f) => f.q.todas.ok)} | ${c((f) => f.q.sinDuda.ok)} | ${suma(xs, (f) => f.q.sugeridas)} (${suma(xs, (f) => f.q.dudas)}) | ${suma(xs, (f) => f.q.todas.sobrantes)} | ${c((f) => f.p.todas.ok)} | ${c((f) => f.p.sinDuda.ok)} | ${suma(xs, (f) => f.p.sugeridas)} (${suma(xs, (f) => f.p.dudas)})`);
  }
  // Para comparar antes y después caso a caso, sin enseñar nada de H6 ni H7 más que su nombre y sus puntos.
  console.log('\nPOR CASO (para el diff antes/después) · caso | Qwen todo | Qwen sin duda | perfecto todo | perfecto sin duda | entero sin tocar nada');
  for (const f of filas) console.log(`· ${f.id} | ${f.q.todas.ok} | ${f.q.sinDuda.ok} | ${f.p.todas.ok} | ${f.p.sinDuda.ok} | ${f.n0.ok === f.total && f.n0.sobrantes === 0 ? 'sí' : 'no'}`);
}

const orden = { capturar, medir }[process.argv[2]];
if (!orden) ciego('di qué: capturar o medir');
// Solo `capturar` sale, y solo a 127.0.0.1; `medir`, a ningún sitio.
const deVerdad = globalThis.fetch;
globalThis.fetch = (u, o) => { if (process.argv[2] !== 'capturar' || !String(u).startsWith('http://127.0.0.1:11434/')) ciego('intento de red'); return deVerdad(u, o); };
// Sin el mensaje del error: podría llevar una celda de H6 o H7.
try { await orden(); } catch (e) { ciego(`fallo inesperado (${e?.name ?? 'Error'}, línea ${/medida\.mjs:(\d+)/.exec(e?.stack ?? '')?.[1] ?? '?'})`); }
if (fallos.length) ciego(`fallan ${fallos.length} controles`);
if (orden !== capturar) console.log('EXIT=0');
