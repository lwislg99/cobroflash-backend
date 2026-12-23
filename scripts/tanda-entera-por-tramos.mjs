// scripts/tanda-entera-por-tramos.mjs — SCRUM-1244c · LA TANDA ENTERA, EN TRAMOS QUE CABEN, CON UN SOLO VEREDICTO.
//
//     npm run build                                            una vez, antes del tramo 1
//     node scripts/tanda-entera-por-tramos.mjs --plan          cuántos tramos y qué ficheros lleva cada uno
//     node scripts/tanda-entera-por-tramos.mjs --tramo 3/10    corre SÓLO el tramo 3: cada tramo en SU comando, en primer plano
//     node scripts/tanda-entera-por-tramos.mjs --resumen 10    el veredicto de la pasada: VERDE sólo con los 10 vistos
//
// ═════════════════════════════════════════════════════════════════════════════════════════
// EL DEFECTO (SCRUM-1244, reabierto el 23-oct-2026, c.20605): con 7-9 sesiones vivas, la tanda entera
// en esta máquina no cabe en un comando. Medido el 23-oct entre las 19:03Z y las 19:41Z, en 8 trozos
// a concurrencia 4 (docs/master/SCRUM-1244.md, tramo ⑩): 1.482 ficheros, 12.397 tests y 2.020 s.
// El tope de la herramienta Bash en primer plano es de 600 s; pasado ése, el arnés la manda al fondo y
// su reaper la mata por memoria (lo que le pasó a jv-j3at ese día). Y la memoria libre bajó a 312 MB
// con sólo 4 trabajadores: subir la concurrencia para que quepa en el tiempo es lo que la mata.
//
// Lo que hace: parte la lista ORDENADA de `tests/*.test.mjs` en n tramos contiguos (las piezas son
// de S3, `_tanda-por-tramos.mjs`, y se importan sin tocarlas), corre UNO por comando y apunta su
// registro FUERA del árbol, bajo la huella de la pasada (ficheros + n + estado del árbol). El
// resumen lo da `resumenDeTramos`, que nace CIEGO y sólo dice VERDE con los n tramos vistos.
//
// 🔴 Lo que no se negocia: un tramo que no termina NO SUMA COMO VERDE.
//   · si el proceso muere (reaper, ventana cerrada), no deja registro → al resumen le falta → CIEGO;
//   · si node --test sale sin `# tests N`, o sus cuentas no suman N, o hay `cancelled` → CIEGO;
//   · si sale ≠ 0 sin ningún caído a la vista → CIEGO;
//   · si pasa de TOPE_MS, se para su árbol de procesos y se apunta CIEGO: no cupo, no es verde.
// Un tramo ciego se vuelve a correr (mismo comando); el resumen se queda con el último registro.
//
// SALIDAS: 0 verde · 1 rojo (caídos que no son ciegos por entorno declarados) · 2 ciego / no supe medir.
// ⛔ NO sustituye al CI: el juez obligatorio sigue siendo él.
//
// 🔴 SCRUM-1743 · UN TRAMO POR COMANDO, y el runner lo hace cumplir. El 16-nov-2026 las «muertes por memoria»
// eran bucles `for` de tramos en UN comando: pasan de 600 s, el arnés los manda a segundo plano y allí los mata
// su REAPER por presión de memoria, que sólo actúa sobre shells `backgrounded` (leído en el binario de Claude
// Code 2.1.325 por jv-j6ef; la sesión que lo construyó corría 2.1.327). Un tramo solo en primer plano no lo mata.
// Por eso `--tramo` apunta en la pasada la RAÍZ DEL COMANDO que lo lanza —el primer ancestro cuyo padre es
// `claude.exe`, con pid + hora de creación— y, si otro tramo de la misma pasada ya vino de esa raíz, sale con 2.
// No es `process.ppid`: desde Git Bash el padre directo es un bash recién forkeado en cada vuelta (medido el
// 18-nov, c.21996: 11 de 11 distintos dentro del bucle). Sin `claude.exe` en la cadena (CI, una terminal a
// mano) no bloquea y lo DICE con una línea CIEGO. Decisión: SCRUM-1743 c.21998.
// ═════════════════════════════════════════════════════════════════════════════════════════
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  caidosDelTap, sinNombrar, partirCaidos, leerCiegosDeclarados, parsearTramo, tramoDe,
  huellaDeLaPasada, dirDeLaPasada, guardarTramo, leerTramos, resumenDeTramos, lineasDelResumen, lineaDeLote,
} from './_tanda-por-tramos.mjs';
import { estadoDelArbol } from './tests-que-cubren.mjs';
import { tokenDeSesion } from './_identidad-sesion.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/**
 * FICHEROS_POR_TRAMO, DERIVADO del peor tramo medido el 23-oct-2026: 412 s para 149 ficheros (el 7/10 de la
 * segunda pasada, 20:38Z, 8 sesiones vivas), 2,77 s por fichero. 120 dan 332 s, el 61 % de TOPE_MS.
 * (La primera cifra, 150, salía de 2,5 s por fichero; la segunda pasada la dejó en el 76 %.)
 */
export const FICHEROS_POR_TRAMO = 120;
/** 4: la concurrencia con la que se midió. Con ella la memoria libre ya bajó a 312 MB. */
export const CONCURRENCIA = 4;
/** 540 s: los 600 del primer plano de la herramienta Bash, menos 60 para el arranque y el registro. */
export const TOPE_MS = 540_000;

export const tramosDe = (cuantos, porTramo = FICHEROS_POR_TRAMO) => Math.max(1, Math.ceil(cuantos / porTramo));

/** Las cuentas del resumen del TAP. Sin `# tests N` no hay recuento: `null`. */
export function cuentasDelTap(texto) {
  const n = (k) => { const m = new RegExp(`^# ${k} (\\d+)$`, 'm').exec(texto); return m ? Number(m[1]) : null; };
  return { tests: n('tests'), pass: n('pass'), fail: n('fail'), cancelled: n('cancelled'), skipped: n('skipped'), todo: n('todo') };
}

/**
 * El registro de UN tramo, a partir de lo que dejó su proceso. Puro: los tests lo alimentan a mano.
 * `ciegos` no vacío ⇒ el tramo no cuenta como visto en verde (lo decide `resumenDeTramos`).
 */
export function registroDelTramo({ i, n, ficheros, texto, status, signal, ms, agotado, tope = TOPE_MS }, declarados = [], entorno = {}) {
  const c = cuentasDelTap(texto);
  const ciegos = [];
  if (agotado) ciegos.push(`no cupo en ${Math.round(tope / 1000)} s: se paró a los ${Math.round(ms / 1000)} s`);
  if (signal) ciegos.push(`el proceso murió por la señal ${signal}`);
  if (c.tests == null) ciegos.push(`sin recuento: el TAP no trae «# tests N» (salida ${status})`);
  else {
    const suma = (c.pass ?? 0) + (c.fail ?? 0) + (c.cancelled ?? 0) + (c.skipped ?? 0) + (c.todo ?? 0);
    if (suma !== c.tests) ciegos.push(`las cuentas no suman: ${suma} ≠ ${c.tests} tests`);
    if (c.cancelled) ciegos.push(`${c.cancelled} test(s) cancelado(s): no llegaron a terminar`);
    if (c.tests === 0) ciegos.push('cero tests: un tramo que no ejecutó nada no es un verde');
  }
  const caidos = caidosDelTap(texto);
  const { tuyos, porEntorno } = partirCaidos(caidos, declarados, entorno);
  const sinNom = c.fail == null ? 0 : sinNombrar(c.fail, caidos);
  if (status !== 0 && !c.fail && !ciegos.length) ciegos.push(`salida ${status} sin ningún caído a la vista`);
  return { i, n, ficheros, tests: c.tests ?? 0, pass: c.pass ?? 0, fail: c.fail ?? 0, ms, tuyos, porEntorno, sinNombrar: sinNom, ciegos };
}

export function listaDeTests(dir) {
  const lista = [];
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.test.mjs')).sort()) {
    lista.push(path.relative(RAIZ, path.join(dir, f)).replace(/\\/g, '/'));
  }
  return lista;
}

function leerArgumentos(args) {
  const o = {
    dir: path.join(RAIZ, 'tests'), base: process.env.TANDA_TRAMOS_BASE || null, porTramo: FICHEROS_POR_TRAMO,
    plan: false, tramo: null, resumen: null, error: null,
  };
  for (let k = 0; k < args.length; k++) {
    const [clave, enLinea] = args[k].split('=');
    const valor = () => enLinea ?? args[++k];
    if (clave === '--plan') o.plan = true;
    else if (clave === '--tramo') { o.tramo = parsearTramo(valor()); if (!o.tramo) o.error = '--tramo quiere «i/n» con 1 ≤ i ≤ n'; }
    else if (clave === '--resumen') { o.resumen = Number(valor()); if (!(o.resumen >= 1)) o.error = '--resumen quiere el número de tramos'; }
    else if (clave === '--dir') o.dir = path.resolve(valor());
    else if (clave === '--por-tramo') o.porTramo = Number(valor());
    else o.error = `no sé qué es «${args[k]}»`;
  }
  return o;
}

/** SCRUM-1743 · el mensaje literal del ticket. */
export const MENSAJE_ENCADENADO =
  'un tramo por comando: encadenados pasan de 600 s, el arnés los manda a segundo plano y allí los mata por memoria';
export const AVISO_SIN_CLAUDE =
  '🔴 CIEGO · no sé quién me lanza (no hay claude.exe entre mis ancestros): no compruebo si vas encadenado (SCRUM-1743)';

/**
 * SCRUM-1743 · la raíz del comando del arnés: en la cadena de ancestros (del padre hacia arriba), el elemento
 * que va justo antes del primer `claude.exe`. Puro: los tests le pasan la cadena a mano.
 * `null` si no hay `claude.exe` (no sé quién me lanza). Si el padre directo ya es `claude.exe`, la raíz es
 * el propio runner (`yo`): un comando sin shell no puede encadenar.
 */
export function raizDelComando(cadena, yo) {
  const k = cadena.findIndex((p) => /^claude(\.exe)?$/i.test(p.nombre ?? ''));
  if (k < 0) return null;
  const r = k === 0 ? yo : cadena[k - 1];
  return { pid: r.pid, creado: r.creado };
}

/**
 * La cadena de ancestros de este proceso, con UNA consulta a `Win32_Process`. `TANDA_TRAMOS_CADENA` (JSON) la
 * sustituye: sólo la pone su test. Se mira la HERRAMIENTA y no la plataforma (scrum702): sin `powershell.exe`,
 * o si la consulta falla, `null`, y quien llama lo dice como CIEGO.
 */
export function leerCadena() {
  if (process.env.TANDA_TRAMOS_CADENA != null) {
    try { return { cadena: JSON.parse(process.env.TANDA_TRAMOS_CADENA), yo: { pid: process.pid, creado: 'simulado' } }; }
    catch { return null; }
  }
  const r = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command',
    'Get-CimInstance Win32_Process | ForEach-Object { "{0}|{1}|{2}|{3}" -f $_.ProcessId,$_.ParentProcessId,$_.Name,$_.CreationDate.ToUniversalTime().ToString("o") }'],
  { encoding: 'utf8', timeout: 30_000, windowsHide: true, maxBuffer: 16 * 1024 * 1024 });
  if (r.error || r.status !== 0) return null;
  const todos = new Map();
  for (const l of r.stdout.split(/\r?\n/)) {
    const [pid, ppid, nombre, creado] = l.split('|');
    if (pid && creado) todos.set(Number(pid), { pid: Number(pid), ppid: Number(ppid), nombre, creado });
  }
  const yo = todos.get(process.pid);
  if (!yo) return null;
  const cadena = [];
  for (let p = todos.get(yo.ppid); p && cadena.length < 16; p = todos.get(p.ppid)) {
    // Un padre más joven que su hijo es un PID reutilizado: la cadena real se acabó ahí.
    const hijo = cadena.at(-1) ?? yo;
    if (p.creado > hijo.creado) break;
    cadena.push(p);
  }
  return { cadena, yo };
}

/**
 * SCRUM-1743 · apunta la raíz de este `--tramo` en la pasada y dice si otro tramo ya vino de ella.
 * Devuelve `{ encadenado, aviso }`. La marca se escribe ANTES de correr el tramo.
 */
export function comprobarRaiz(dirPasada, i, lectura) {
  const raiz = lectura ? raizDelComando(lectura.cadena, lectura.yo) : null;
  if (!raiz) return { encadenado: null, aviso: AVISO_SIN_CLAUDE };
  fs.mkdirSync(dirPasada, { recursive: true });
  const previas = fs.readdirSync(dirPasada).filter((f) => /^raiz-tramo-\d+\.json$/.test(f))
    .map((f) => { try { return JSON.parse(fs.readFileSync(path.join(dirPasada, f), 'utf8')); } catch { return {}; } });
  const repetida = previas.find((p) => p.pid === raiz.pid && p.creado === raiz.creado);
  if (repetida) {
    return { encadenado: repetida, aviso: `🔴 ${MENSAJE_ENCADENADO} (SCRUM-1743). El tramo ${repetida.tramo} de esta `
      + `pasada ya salió de este mismo comando (raíz pid ${raiz.pid}, creada ${raiz.creado}): lanza cada --tramo en su comando.` };
  }
  fs.writeFileSync(path.join(dirPasada, `raiz-tramo-${i}.json`), JSON.stringify({ ...raiz, tramo: i, hora: new Date().toISOString() }));
  return { encadenado: null, aviso: null };
}

// El árbol entero, no sólo el runner: sus trabajadores, huérfanos, seguirían comiendo memoria. Se mira
// la HERRAMIENTA y no la plataforma (scrum702 pone tope a quien lee la plataforma): si `taskkill` no
// existe, se para el runner y `--test-force-exit` se lleva a los suyos.
function pararArbol(hijo) {
  const r = spawnSync('taskkill', ['/PID', String(hijo.pid), '/T', '/F'], { stdio: 'ignore' });
  if (r.error || r.status !== 0) hijo.kill('SIGKILL');
}

export async function correrTramo({ i, n }, ficheros, dirPasada, parar = pararArbol) {
  const entorno = { ...process.env };
  for (const k of ['FORCE_COLOR', 'NODE_OPTIONS', 'NODE_TEST_CONTEXT']) delete entorno[k];
  const dirTap = fs.mkdtempSync(path.join(os.tmpdir(), 'yaqu-tramo-'));
  let texto = '';
  let fin;
  let ms;
  let agotado = false;
  const tope = Number(process.env.TANDA_TRAMOS_TOPE_MS) || TOPE_MS; // el que se aplica es el que se dice (SCRUM-1710)
  try {
    const tap = path.join(dirTap, `tramo-${i}.tap`);
    const t0 = Date.now();
    const hijo = spawn(process.execPath, ['--test', '--test-force-exit', `--test-concurrency=${CONCURRENCIA}`,
      '--import=./scripts/tuberia-bloqueante.mjs', '--test-reporter=tap', `--test-reporter-destination=${tap}`, ...ficheros],
    { cwd: RAIZ, env: entorno, stdio: ['ignore', 'inherit', 'inherit'], windowsHide: true });
    const leerTap = () => (fs.existsSync(tap) ? fs.readFileSync(tap, 'utf8') : '');
    // SCRUM-1244e: al parar el árbol, el trabajador puede morir antes que el runner, y éste llega a apuntar
    // `not ok` el fichero que le acabamos de matar. Vale lo escrito ANTES de parar: lo de después lo hicimos nosotros.
    let alParar = null;
    const reloj = setTimeout(() => { agotado = true; alParar = leerTap(); parar(hijo); }, tope);
    fin = await new Promise((ok) => hijo.on('exit', (status, signal) => ok({ status, signal })));
    clearTimeout(reloj);
    ms = Date.now() - t0;
    texto = alParar ?? leerTap();
  } finally {
    fs.rmSync(dirTap, { recursive: true, force: true });
  }
  const { status, signal } = fin;
  const declarados = leerCiegosDeclarados(path.join(RAIZ, 'scripts', '_ciegos-por-entorno-declarados.json'));
  const r = registroDelTramo({ i, n, ficheros: ficheros.length, texto, status, signal: agotado ? null : signal, ms, agotado, tope },
    declarados, { raiz: RAIZ, tmp: path.dirname(path.dirname(dirPasada)) });
  guardarTramo(dirPasada, r);
  console.log(lineaDeLote({ i, n, ficheros: r.ficheros, tests: r.tests, fail: r.fail, ms }));
  for (const c of r.ciegos) console.log(`  🔴 CIEGO · ${c}`);
  for (const c of r.tuyos) console.log(`  not ok · ${c}`);
  return r.tuyos.length || r.sinNombrar ? 1 : r.ciegos.length ? 2 : 0;
}

async function main() {
  const o = leerArgumentos(process.argv.slice(2));
  if (o.error || (!o.plan && !o.tramo && !o.resumen)) {
    console.error(`${o.error ?? 'falta --plan, --tramo i/n o --resumen n'}\nuso: node scripts/tanda-entera-por-tramos.mjs --plan | --tramo i/n | --resumen n`);
    process.exit(2);
  }
  const elegidos = listaDeTests(o.dir);
  if (!elegidos.length) { console.error(`🔴 CIEGO: ningún *.test.mjs en ${o.dir}`); process.exit(2); }
  if (o.plan) {
    const n = tramosDe(elegidos.length, o.porTramo);
    console.log(`${elegidos.length} ficheros → ${n} tramos de hasta ${Math.ceil(elegidos.length / n)} (concurrencia ${CONCURRENCIA}, tope ${TOPE_MS / 1000} s por tramo)`);
    for (let i = 1; i <= n; i++) { const t = tramoDe(elegidos, i, n); console.log(`  ${i}/${n}: ${t[0]} … ${t.at(-1)} (${t.length})`); }
    return;
  }
  const n = o.tramo ? o.tramo.n : o.resumen;
  const base = o.base || path.join(os.tmpdir(), `yaqu-tanda-tramos-${tokenDeSesion(RAIZ)}`);
  // `TANDA_TRAMOS_ARBOL` sólo lo pone su test: sus tramos de muestra corren mientras la tanda del CI
  // escribe en el árbol, y la huella del árbol real cambiaría entre su tramo 1 y su resumen.
  const arbol = process.env.TANDA_TRAMOS_ARBOL || estadoDelArbol(RAIZ);
  const dirPasada = dirDeLaPasada(base, huellaDeLaPasada({ elegidos, n, arbol }));
  if (o.tramo) {
    const t0 = Date.now();
    const { encadenado, aviso } = comprobarRaiz(dirPasada, o.tramo.i, leerCadena());
    console.log(aviso ?? `raíz del comando comprobada en ${Date.now() - t0} ms (SCRUM-1743: un tramo por comando)`);
    if (encadenado) process.exit(2);
    process.exit(await correrTramo(o.tramo, tramoDe(elegidos, o.tramo.i, n), dirPasada));
  }
  const r = resumenDeTramos(leerTramos(dirPasada), n);
  console.log(`población: ${elegidos.length} ficheros de ${path.relative(RAIZ, o.dir) || '.'} · pasada ${path.basename(dirPasada)}`);
  for (const l of lineasDelResumen(r)) console.log(l);
  process.exit(r.veredicto === 'VERDE' ? 0 : r.veredicto === 'ROJO' ? 1 : 2);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
