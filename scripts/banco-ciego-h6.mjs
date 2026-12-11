#!/usr/bin/env node
// SCRUM-1956f (S5) · EL EXAMEN CIEGO H6 DEL IMPORTADOR DE CONTACTOS — EL EJECUTOR, NO EL EXAMEN.
//
// Para qué: que una subida del banco (H1–H5, tests/_banco-ia-importador.mjs) no se lea como
// generalización cuando solo es ajuste a exámenes ya vistos. H6 son seis juegos que NO ha visto nadie
// que toque el motor (ni S1, ni S3, ni el orquestador), con formatos que H1–H5 no tienen.
//
// 🔴 H6 VIVE FUERA DEL REPO (el repo es público y el examen dejaría de ser ciego):
//      D:/MILLONARIO/cobroFlash/banco-ciego-h6/   (o --dir <ruta>, o la variable YAQU_BANCO_H6)
//    Aquí solo entra este ejecutor. Imprime SOLO cifras agregadas por juego (ok/total por medida) y la
//    huella SHA-256 del conjunto: ni una fila, ni un valor, ni un nombre de columna, ni la edición que
//    salvaría el juego. Si añades una salida, que siga siendo un agregado.
//
// QUÉ USA DEL ÁRBOL QUE MIDE (--arbol <ruta>; por defecto, el árbol de este script):
//   · el motor COMPILADO: <arbol>/dist/modules/system/domain/importadorClientes/motor.js y
//     <arbol>/dist/core/cerebro/cerebro.js (hay que haber hecho `npm run build` en ese árbol);
//   · el CORRECTOR del banco: <arbol>/tests/_banco-ia-importador.mjs (`corrige`, `perdidasEnSilencio`,
//     `nifEsValido`). Así H6 se puntúa con la misma vara que H1–H5 en ese mismo árbol.
//   Si falta cualquiera de las dos cosas, o un export, sale CIEGO (código 2). Nunca un 0 silencioso.
//
// Las medidas son las del banco (`medirJuego`), menos la cinta de Qwen, que H6 no tiene porque H6 no
// se le enseña a ninguna IA externa:
//   puntos0      el plan del motor tal cual (0 ediciones), corregido campo a campo (8 por cliente)
//   sobrantes0   clientes importados que no casan con ningún esperado
//   silencio0    filas IGNORADAS que llevaban un dato de contacto (pérdidas que nadie enseña). Desde
//                SCRUM-1956o no cuenta la duplicada cuyo contacto entra por una fila importada (la vara
//                es `perdidasEnSilencio` del banco del árbol medido)
//   puntos1      la mejor nota con UNA edición de la vista previa (oráculo exhaustivo, como el banco)
//
// SCRUM-1956o · y el silencio0 POR MOTIVO (`silencioPorMotivo` del banco): por juego, cuántas ignoradas con
// contacto cuentan y por qué motivo del motor, y cuántas no cuentan (duplicadas cubiertas). Solo recuentos
// con las claves de motivo del motor; ni filas ni valores. Si el desglose no suma la cifra, CIEGO. Si el
// banco del árbol es anterior y no lo trae, se DICE en su línea y queda solo el total.
//
// Controles del INSTRUMENTO antes de medir (si uno falla, CIEGO): la respuesta perfecta saca el total
// y la vacía 0; los NIF esperados son válidos para el validador del árbol; y esta réplica da EXACTAMENTE
// las mismas cifras que `medirJuego` del banco sobre los juegos del propio banco (segunda sonda).
//
// Y no sale nada a la red: antes de cargar el motor se cortan fetch, http(s) y los sockets, y se
// quitan del entorno las variables de claves. Un intento de red deja el run CIEGO.
//
// Uso:   node scripts/banco-ciego-h6.mjs [--arbol <ruta>] [--dir <ruta de H6>]
//        node scripts/banco-ciego-h6.mjs --autoprueba [--arbol <ruta>] [--dir <ruta de H6>]
// Salida: 0 = medido · 2 = CIEGO (no pudo mirar: lo dice y por qué).
//         --autoprueba: 0 si la base sale 0 y los seis mutantes salen CIEGO por su motivo; 1 si no.
import { existsSync, readFileSync, readdirSync, statSync, mkdtempSync, mkdirSync, copyFileSync, appendFileSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join, resolve } from 'node:path';
import net from 'node:net';
import http from 'node:http';
import https from 'node:https';

/** El conjunto congelado. Cambiar un byte de H6 cambia esta huella: el run sale CIEGO hasta que
 *  quien lo cambie lo diga en un registro y la actualice aquí, en un PR que se ve. */
export const HUELLA_H6 = 'cf7e56247804a4b8bbebff442b357125daa7df209d627fceef97d4f4acfeba1f';
export const JUEGOS_H6 = [
  { id: 'H6a', mjs: 'holdout6a.mjs' },
  { id: 'H6b', mjs: 'holdout6b.mjs' },
  { id: 'H6c', mjs: 'holdout6c.mjs' },
  { id: 'H6d', mjs: 'holdout6d.mjs' },
  { id: 'H6e', mjs: 'holdout6e.mjs', xlsx: 'holdout6e.xlsx' },
  { id: 'H6f', mjs: 'holdout6f.mjs' },
];
const DIR_POR_DEFECTO = 'D:/MILLONARIO/cobroFlash/banco-ciego-h6';

const sha256 = (b) => createHash('sha256').update(b).digest('hex');

/** La huella del conjunto: sha256 de las líneas «<fichero> <sha256>\n», ordenadas por nombre. */
export function huellaDe(dir, juegos = JUEGOS_H6) {
  const ficheros = juegos.flatMap((j) => (j.xlsx ? [j.mjs, j.xlsx] : [j.mjs])).sort();
  return sha256(ficheros.map((f) => `${f} ${sha256(readFileSync(join(dir, f)))}\n`).join(''));
}

function ciego(motivo) {
  console.log(`H6 · CIEGO — ${motivo}`);
  console.log('H6 · no se ha medido nada: esto NO es un 0. EXIT=2');
  process.exit(2);
}

function arg(nombre) {
  const i = process.argv.indexOf(nombre);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

// ── 1 · Nada sale a la red, y sin claves en el entorno ──
let intentosDeRed = 0;
const corta = () => { intentosDeRed++; throw new Error('H6: red prohibida'); };
globalThis.fetch = async () => corta();
net.Socket.prototype.connect = function () { return corta(); };
http.request = corta; http.get = corta; https.request = corta; https.get = corta;
for (const k of Object.keys(process.env)) {
  if (/API_KEY|TOKEN|SECRET|GEMINI|OPENAI|ANTHROPIC|QWEN|OLLAMA|DATABASE_URL/i.test(k)) delete process.env[k];
}

async function main() {
  // ── 2 · El examen: existe, está completo y es el congelado ──
  const dir = resolve(arg('--dir') ?? process.env.YAQU_BANCO_H6 ?? DIR_POR_DEFECTO);
  if (!existsSync(dir) || !statSync(dir).isDirectory()) ciego(`no encuentro el directorio de H6 (${dir}). Vive fuera del repo; pásalo con --dir.`);
  const esperados = JUEGOS_H6.flatMap((j) => (j.xlsx ? [j.mjs, j.xlsx] : [j.mjs])).sort();
  const presentes = readdirSync(dir).filter((f) => /^holdout6[a-z]\.(mjs|xlsx)$/.test(f)).sort();
  const faltan = esperados.filter((f) => !presentes.includes(f));
  const sobran = presentes.filter((f) => !esperados.includes(f));
  if (faltan.length || sobran.length) ciego(`el conjunto no es el congelado: faltan ${faltan.length} y sobran ${sobran.length} ficheros de juego.`);
  const huella = huellaDe(dir);
  if (huella !== HUELLA_H6) ciego(`la huella de H6 no coincide (medida ${huella}, congelada ${HUELLA_H6}). Alguien ha cambiado el examen.`);

  // ── 3 · El árbol que se mide: su motor compilado y su corrector ──
  const arbol = resolve(arg('--arbol') ?? join(dirname(fileURLToPath(import.meta.url)), '..'));
  const rutas = {
    motor: join(arbol, 'dist/modules/system/domain/importadorClientes/motor.js'),
    cerebro: join(arbol, 'dist/core/cerebro/cerebro.js'),
    banco: join(arbol, 'tests/_banco-ia-importador.mjs'),
  };
  for (const [k, r] of Object.entries(rutas)) if (!existsSync(r)) ciego(`el árbol ${arbol} no tiene ${k} (${r}).${k === 'banco' ? '' : ' ¿Falta `npm run build` en ese árbol?'}`);
  let M, C, B;
  try {
    M = await import(pathToFileURL(rutas.motor).href);
    C = await import(pathToFileURL(rutas.cerebro).href);
    B = await import(pathToFileURL(rutas.banco).href);
  } catch (e) { ciego(`no pude cargar el motor o el banco del árbol (${e?.name ?? 'Error'}).`); }
  const faltaExport = [['motor', M, ['leerFichero', 'analizar', 'planConMapeo', 'mapeoValido', 'ROLES']], ['cerebro', C, ['crearCerebro']], ['banco', B, ['corrige', 'perdidasEnSilencio', 'nifEsValido']]]
    .flatMap(([n, mod, ks]) => ks.filter((k) => mod[k] == null).map((k) => `${n}.${k}`));
  if (faltaExport.length) ciego(`al árbol le faltan exports: ${faltaExport.join(', ')}.`);
  let head = 'sin git';
  try { head = execFileSync('git', ['-C', arbol, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(); } catch { /* lo dice la línea */ }

  // ── 4 · Carga de los juegos ──
  const juegos = [];
  for (const j of JUEGOS_H6) {
    let mod;
    try { mod = await import(pathToFileURL(join(dir, j.mjs)).href); } catch (e) { ciego(`no pude cargar ${j.id} (${e?.name ?? 'Error'}).`); }
    const esperado = mod.H_ESPERADO;
    if (!Array.isArray(esperado) || esperado.length === 0) ciego(`${j.id} no trae H_ESPERADO o viene vacío.`);
    const bytes = j.xlsx ? readFileSync(join(dir, j.xlsx)) : (typeof mod.H_CSV === 'string' ? Buffer.from(mod.H_CSV, 'utf8') : null);
    if (!bytes || bytes.length === 0) ciego(`${j.id} no trae fichero que leer.`);
    juegos.push({ ...j, esperado, bytes });
  }

  // ── 5 · Controles del INSTRUMENTO, antes de medir el motor ──
  const nifs = juegos.flatMap((j) => j.esperado.map((e) => e.taxId).filter((t) => t != null));
  const nifsOk = nifs.filter((t) => B.nifEsValido(t)).length;
  let perfecto = 0, vacio = 0, total = 0;
  for (const j of juegos) {
    const p = B.corrige(j.esperado, j.esperado), v = B.corrige(j.esperado, []);
    perfecto += p.ok; vacio += v.ok; total += p.total;
  }
  if (total === 0 || perfecto !== total || vacio !== 0) ciego(`el corrector no discrimina (respuesta perfecta ${perfecto}/${total}, vacía ${vacio}/${total}).`);
  if (nifs.length === 0 || nifsOk !== nifs.length) ciego(`NIF esperados válidos ${nifsOk}/${nifs.length}: el examen o el validador están mal.`);

  // ── 6 · La medida ──
  const clientesDe = (plan) => plan.filas.filter((f) => f.estado === 'importar').map((f) => f.cliente);
  const objetivo = (n) => n.ok - 8 * n.sobrantes;
  const mejorConUnaEdicion = (tabla, m0, esperado, n0) => {
    let mejor = n0;
    const prueba = (m) => {
      if (!M.mapeoValido(tabla, m)) return;
      const n = B.corrige(esperado, clientesDe(M.planConMapeo(tabla, m)));
      if (objetivo(n) > objetivo(mejor)) mejor = n;
    };
    m0.columnas.forEach((r, j) => { for (const rol of M.ROLES) if (rol !== r) prueba({ ...m0, columnas: m0.columnas.map((x, k) => (k === j ? rol : x)) }); });
    for (const c of [null, ...Array.from({ length: Math.min(tabla.filas.length, 21) }, (_, i) => i + 1)]) if (c !== m0.filaCabecera) prueba({ ...m0, filaCabecera: c });
    return mejor;
  };
  const medir = async (bytes, esperado) => {
    const tabla = await M.leerFichero(bytes);
    const plan = await M.analizar(tabla, { cerebro: C.crearCerebro() });
    const n0 = B.corrige(esperado, clientesDe(plan));
    // El único mutante que vive dentro: lo enciende SOLO `--autoprueba`, en un proceso hijo.
    const n1 = process.env.H6_AUTOPRUEBA_MUTANTE === 'replica' ? n0 : mejorConUnaEdicion(tabla, plan.mapeo, esperado, n0);
    // SCRUM-1956o · el desglose del silencio, si el banco de ese árbol lo trae. El mutante `desglose`
    // (solo `--autoprueba`) le suma una fila que la cifra no tiene.
    const desglose = typeof B.silencioPorMotivo === 'function' ? B.silencioPorMotivo(tabla, plan) : null;
    if (desglose && process.env.H6_AUTOPRUEBA_MUTANTE === 'desglose') desglose.cuentan.mutante = (desglose.cuentan.mutante ?? 0) + 1;
    return { total: n0.total, p0: n0.ok, s0: n0.sobrantes, sil0: B.perdidasEnSilencio(tabla, plan), p1: n1.ok, s1: n1.sobrantes, desglose };
  };

  // Segunda sonda, independiente de H6: esta réplica tiene que dar EXACTAMENTE lo mismo que
  // `medirJuego` del banco de ese árbol sobre sus propios juegos (H…H4b, que están en el repo). Si
  // no, lo que mide aquí no es lo que mide el banco, y una cifra de H6 no se puede comparar con H1–H5.
  const faltaReplica = ['cargarJuegos', 'cargarCintas', 'medirJuego'].filter((k) => B[k] == null);
  if (faltaReplica.length) ciego(`al banco del árbol le faltan exports para el control de réplica: ${faltaReplica.join(', ')}.`);
  let replicaOk = 0, replicaDe = 0;
  try {
    const delBanco = await B.cargarJuegos(); const cintas = B.cargarCintas();
    for (const j of delBanco) {
      const suyo = (await B.medirJuego(j, 'talCual', cintas.juegos[j.id])).cifras;
      const mio = await medir(j.bytes, j.esperado);
      replicaDe++;
      if (suyo.total === mio.total && suyo.puntos0 === mio.p0 && suyo.sobrantes0 === mio.s0 && suyo.perdidasEnSilencio0 === mio.sil0
        && suyo.puntos1 === mio.p1 && suyo.sobrantes1 === mio.s1) replicaOk++;
    }
  } catch (e) { ciego(`el control de réplica contra el banco no pudo correr (${e?.name ?? 'Error'}).`); }
  if (replicaDe === 0 || replicaOk !== replicaDe) ciego(`la réplica no coincide con medirJuego del banco en ${replicaDe - replicaOk} de ${replicaDe} juegos.`);

  const filas = [];
  for (const j of juegos) {
    try {
      filas.push({ id: j.id, clientes: j.esperado.length, ...(await medir(j.bytes, j.esperado)) });
    } catch (e) {
      // Sin el mensaje: podría llevar un valor del examen.
      filas.push({ id: j.id, error: e?.name ?? 'Error' });
    }
  }

  // ── 7 · Solo agregados ──
  const pct = (a, b) => (b ? `${((100 * a) / b).toFixed(1)} %` : '—');
  console.log(`H6 ciego · SCRUM-1956f · árbol ${arbol} @ ${head}`);
  console.log(`H6 · motor.js sha256 ${sha256(readFileSync(rutas.motor))} · banco sha256 ${sha256(readFileSync(rutas.banco))}`);
  console.log(`H6 · huella del conjunto (sha256, ${esperados.length} ficheros) ${huella} ✔ coincide con la congelada`);
  console.log(`H6 · control del instrumento: respuesta perfecta ${perfecto}/${total} · respuesta vacía ${vacio}/${total} · NIF esperados válidos ${nifsOk}/${nifs.length} · réplica = medirJuego del banco en ${replicaOk}/${replicaDe} juegos suyos`);
  console.log('juego | clientes | puntos0 (0 ediciones) | sobrantes0 | silencio0 | puntos1 (1 edición) | sobrantes1');
  const T = { clientes: 0, total: 0, p0: 0, s0: 0, sil0: 0, p1: 0, s1: 0 };
  for (const f of filas) {
    if (f.error) { console.log(`${f.id} | ERROR al medir (${f.error})`); continue; }
    for (const k of Object.keys(T)) T[k] += f[k];
    console.log(`${f.id} | ${f.clientes} | ${f.p0}/${f.total} (${pct(f.p0, f.total)}) | ${f.s0} | ${f.sil0} | ${f.p1}/${f.total} (${pct(f.p1, f.total)}) | ${f.s1}`);
  }
  console.log(`TOTAL | ${T.clientes} | ${T.p0}/${T.total} (${pct(T.p0, T.total)}) | ${T.s0} | ${T.sil0} | ${T.p1}/${T.total} (${pct(T.p1, T.total)}) | ${T.s1}`);

  // ── 7b · SCRUM-1956o · el silencio0 por motivo: solo recuentos por clave de motivo del motor ──
  const medidas = filas.filter((f) => !f.error);
  const sumaDe = (o) => Object.values(o).reduce((s, n) => s + n, 0);
  const lista = (o) => (Object.keys(o).length ? Object.keys(o).sort().map((k) => `${k} ${o[k]}`).join(', ') : '—');
  if (medidas.length && medidas.every((f) => f.desglose)) {
    const descuadre = medidas.filter((f) => sumaDe(f.desglose.cuentan) !== f.sil0).map((f) => f.id);
    if (descuadre.length) ciego(`el desglose del silencio no suma la cifra de silencio0 en ${descuadre.join(', ')}.`);
    console.log('silencio0 por motivo (filas ignoradas con contacto) | cuentan | no cuentan (duplicada cuyo contacto entra por una fila importada)');
    const TC = {}, TN = {};
    for (const f of medidas) {
      for (const [k, n] of Object.entries(f.desglose.cuentan)) TC[k] = (TC[k] ?? 0) + n;
      for (const [k, n] of Object.entries(f.desglose.noCuentan)) TN[k] = (TN[k] ?? 0) + n;
      console.log(`${f.id} | ${lista(f.desglose.cuentan)} | ${lista(f.desglose.noCuentan)}`);
    }
    console.log(`TOTAL | ${lista(TC)} (= ${sumaDe(TC)}) | ${lista(TN)} (= ${sumaDe(TN)})`);
  } else {
    console.log('silencio0 por motivo · el banco de ese árbol no trae `silencioPorMotivo` (anterior a SCRUM-1956o): sin desglose, solo el total de arriba');
  }
  const errores = filas.filter((f) => f.error).length;
  console.log(`H6 · población: ${juegos.length} juegos · ${T.clientes} clientes medidos de ${juegos.reduce((s, j) => s + j.esperado.length, 0)} · ${errores} juegos con error · intentos de red ${intentosDeRed}`);
  if (errores > 0) ciego(`${errores} juego(s) no se pudieron medir.`);
  if (intentosDeRed > 0) ciego(`el motor intentó salir a la red ${intentosDeRed} vez/veces.`);
  console.log('H6 · EXIT=0');
}

/**
 * `--autoprueba`: la BASE sin mutar tiene que salir 0, y cada uno de estos seis mutantes tiene que
 * salir CIEGO (2) y por SU motivo. La copia de H6 va a un temporal del sistema (fuera del árbol) y se
 * borra al acabar. Imprime solo el veredicto de cada caso, nunca la salida de los hijos.
 */
async function autoprueba() {
  const yo = fileURLToPath(import.meta.url);
  const dir = resolve(arg('--dir') ?? process.env.YAQU_BANCO_H6 ?? DIR_POR_DEFECTO);
  const conArbol = arg('--arbol') ? ['--arbol', arg('--arbol')] : [];
  const tmp = mkdtempSync(join(tmpdir(), 'h6-autoprueba-'));
  const corre = (args, env = {}) => {
    const r = spawnSync(process.execPath, [yo, ...args], { encoding: 'utf8', env: { ...process.env, ...env, H6_AUTOPRUEBA_MUTANTE: env.H6_AUTOPRUEBA_MUTANTE ?? '' } });
    return { status: r.status, salida: r.stdout ?? '' };
  };
  const casos = [];
  try {
    const base = corre(['--dir', dir, ...conArbol]);
    casos.push({ caso: 'base sin mutar', ok: base.status === 0 && /EXIT=0/.test(base.salida), status: base.status });
    if (!casos[0].ok) throw new Error('base');
    const vacio = join(tmp, 'arbol-vacio'); mkdirSync(vacio);
    const copia = join(tmp, 'h6-copia'); mkdirSync(copia);
    for (const f of readdirSync(dir).filter((x) => /^holdout6[a-z]\.(mjs|xlsx)$/.test(x))) copyFileSync(join(dir, f), join(copia, f));
    const mutantes = [
      ['--dir que no existe', () => corre(['--dir', join(tmp, 'no-existe'), ...conArbol]), /no encuentro el directorio/],
      ['--arbol sin dist/', () => corre(['--dir', dir, '--arbol', vacio]), /no tiene motor/],
      ['un byte añadido a un juego', () => { appendFileSync(join(copia, JUEGOS_H6[0].mjs), '//x'); return corre(['--dir', copia, ...conArbol]); }, /huella de H6 no coincide/],
      ['un juego quitado', () => { rmSync(join(copia, JUEGOS_H6[0].mjs)); return corre(['--dir', copia, ...conArbol]); }, /faltan 1 y sobran 0/],
      ['réplica mutada (puntos1 = puntos0)', () => corre(['--dir', dir, ...conArbol], { H6_AUTOPRUEBA_MUTANTE: 'replica' }), /la réplica no coincide/],
      ['desglose del silencio que no suma (SCRUM-1956o)', () => corre(['--dir', dir, ...conArbol], { H6_AUTOPRUEBA_MUTANTE: 'desglose' }), /el desglose del silencio no suma/],
    ];
    for (const [caso, lanza, motivo] of mutantes) {
      const r = lanza();
      casos.push({ caso, ok: r.status === 2 && motivo.test(r.salida), status: r.status });
    }
  } catch { /* la base no salió 0: lo dice la tabla */ } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
  for (const c of casos) console.log(`autoprueba · ${c.ok ? '✔' : '✖'} ${c.caso} → EXIT=${c.status}`);
  const bien = casos.filter((c) => c.ok).length;
  console.log(`autoprueba · ${bien}/7 casos como se esperaba (base 0, seis mutantes en CIEGO por su motivo) · EXIT=${bien === 7 ? 0 : 1}`);
  process.exit(bien === 7 ? 0 : 1);
}

if (process.argv.includes('--autoprueba')) autoprueba();
else main().catch((e) => ciego(`fallo inesperado (${e?.name ?? 'Error'}).`));
