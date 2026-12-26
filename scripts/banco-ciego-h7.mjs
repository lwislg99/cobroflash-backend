#!/usr/bin/env node
// SCRUM-2094 (S5) · EL EXAMEN CIEGO H7 DEL IMPORTADOR (clientes, productos y proveedores) — EL EJECUTOR, NO EL EXAMEN.
//
// Hermano de `banco-ciego-h6.mjs` (SCRUM-1956f), que no se toca para que sus cifras sigan siendo comparables. H6 solo
// pregunta clientes; H7 lleva los casos a ciegas del examen ampliado, de los tres tipos.
//
// 🔴 H7 VIVE FUERA DEL REPO (el repo es público y el examen dejaría de ser ciego):
//      D:/MILLONARIO/cobroFlash/banco-ciego-h7/   (o --dir <ruta>, o la variable YAQU_BANCO_H7)
//    No se le enseña a quien toca el motor ni a ninguna IA de fuera. Aquí solo salen cifras por caso y la huella del
//    conjunto: ni una fila, ni un valor, ni un nombre de columna. Si añades una salida, que siga siendo un agregado.
//
// Mide con `tests/_banco-importador-ampliado.mjs` del árbol que se examina: la misma vara que los casos visibles.
//
// Uso:   node scripts/banco-ciego-h7.mjs [--arbol <ruta>] [--dir <ruta de H7>]      (el árbol, con dist/ compilado)
//        node scripts/banco-ciego-h7.mjs --autoprueba [--arbol <ruta>] [--dir <ruta de H7>]
// Salida: 0 = medido · 2 = CIEGO (no pudo mirar, y dice por qué: eso NO es un 0).
//         --autoprueba: 0 si la base sale 0 y los cuatro mutantes salen CIEGO por su motivo; 1 si no.
import { appendFileSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import net from 'node:net';
import http from 'node:http';
import https from 'node:https';

/** El conjunto congelado: si cambia un byte de H7, esto sale CIEGO hasta que se diga en un registro y se ponga aquí. */
export const HUELLA_H7 = 'f5fd45b9315bf540aa299672812cca8e60ab3ebd45fb0e23069aaae3043ed674';
export const FICHEROS_H7 = ['clientes-a.mjs', 'clientes-b.mjs', 'clientes-b.xlsx', 'productos-a.mjs', 'productos-b.mjs', 'proveedores-a.mjs', 'proveedores-a.xlsx'];
const DIR_POR_DEFECTO = 'D:/MILLONARIO/cobroFlash/banco-ciego-h7';

const sha256 = (b) => createHash('sha256').update(b).digest('hex');
export const huellaDe = (dir) => sha256(FICHEROS_H7.map((f) => `${f} ${sha256(readFileSync(join(dir, f)))}\n`).join(''));
const arg = (nombre) => { const i = process.argv.indexOf(nombre); return i >= 0 ? process.argv[i + 1] : undefined; };
const dirDe = () => resolve(arg('--dir') ?? process.env.YAQU_BANCO_H7 ?? DIR_POR_DEFECTO);
function ciego(motivo) {
  console.log(`H7 · CIEGO — ${motivo}`);
  console.log('H7 · no se ha medido nada: esto NO es un 0. EXIT=2');
  process.exit(2);
}

async function main() {
  // ── 1 · Nada sale a la red, y sin claves en el entorno ──
  let intentosDeRed = 0;
  const corta = () => { intentosDeRed++; throw new Error('H7: red prohibida'); };
  globalThis.fetch = async () => corta();
  net.Socket.prototype.connect = function () { return corta(); };
  http.request = corta; http.get = corta; https.request = corta; https.get = corta;
  for (const k of Object.keys(process.env)) if (/API_KEY|TOKEN|SECRET|GEMINI|OPENAI|ANTHROPIC|QWEN|OLLAMA|DATABASE_URL/i.test(k)) delete process.env[k];

  // ── 2 · El examen: está, está completo y es el congelado ──
  const dir = dirDe();
  if (!existsSync(dir)) ciego(`no encuentro el directorio de H7 (${dir}). Vive fuera del repo; pásalo con --dir.`);
  const presentes = readdirSync(dir).filter((f) => /\.(mjs|xlsx|ods)$/.test(f)).sort();
  if (presentes.join() !== [...FICHEROS_H7].sort().join()) ciego(`el conjunto no es el congelado: hay ${presentes.length} ficheros de caso y tienen que ser ${FICHEROS_H7.length}.`);
  const huella = huellaDe(dir);
  if (huella !== HUELLA_H7) ciego(`la huella de H7 no coincide (medida ${huella}, congelada ${HUELLA_H7}). Alguien ha cambiado el examen.`);

  // ── 3 · El árbol que se mide, y su vara ──
  const arbol = resolve(arg('--arbol') ?? join(dirname(fileURLToPath(import.meta.url)), '..'));
  const vara = join(arbol, 'tests/_banco-importador-ampliado.mjs');
  if (!existsSync(vara) || !existsSync(join(arbol, 'dist'))) ciego(`el árbol ${arbol} no tiene la vara del examen ampliado o le falta dist/ (\`npm run build\`).`);
  let V;
  try { V = await import(pathToFileURL(vara).href); } catch (e) { ciego(`no pude cargar la vara del árbol (${e?.name ?? 'Error'}).`); }
  let head = 'sin git';
  try { head = execFileSync('git', ['-C', arbol, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(); } catch { /* lo dice la línea */ }

  // ── 4 · Control del instrumento: los casos limpios del repo salen enteros ──
  let limpios = 0;
  for (const id of ['productos-0', 'proveedores-0']) if ((await V.pasaCaso(await V.traeCaso(V.DIR_AMPLIADO, id))).cifras.entero) limpios++;
  if (limpios !== 2) ciego(`los casos limpios salen enteros en ${limpios} de 2: la vara o el motor no están midiendo.`);

  // ── 5 · La medida. Sin mensajes de error: podrían llevar un valor del examen ──
  const casos = [];
  for (const f of FICHEROS_H7.filter((x) => x.endsWith('.mjs'))) {
    const id = f.replace('.mjs', '');
    try {
      const c = await V.traeCaso(pathToFileURL(`${dir}/`), id);
      casos.push({ id, tipo: c.tipo, filas: c.esperado.length, ...(await V.pasaCaso(c)).cifras });
    } catch (e) { ciego(`no pude medir ${id} (${e?.name ?? 'Error'}).`); }
  }
  if (intentosDeRed > 0) ciego(`el motor intentó salir a la red ${intentosDeRed} veces.`);

  // ── 6 · Solo cifras ──
  const pct = (x) => `${(100 * x).toFixed(1)} %`;
  console.log(`H7 ciego · SCRUM-2094 · árbol ${arbol} @ ${head}`);
  console.log(`H7 · huella del conjunto ${huella} ✔ la congelada · control: casos limpios enteros ${limpios}/2 · intentos de red ${intentosDeRed}`);
  console.log('caso | respuestas | sin tocar nada | con una corrección | sobrantes | inventados');
  for (const c of casos) console.log(`${c.id} | ${c.filas} | ${c.ok}/${c.total} (${pct(V.notaDe(c))}) | ${c.ok1}/${c.total} | ${c.sobrantes} | ${c.inventados}`);
  const suma = (k) => casos.reduce((s, c) => s + c[k], 0);
  console.log(`TOTAL | ${suma('filas')} | ${suma('ok')}/${suma('total')} | ${suma('ok1')}/${suma('total')} | ${suma('sobrantes')} | ${suma('inventados')}`);
  console.log(`H7 · nota media por caso ${pct(casos.reduce((s, c) => s + V.notaDe(c), 0) / casos.length)} · casos enteros ${casos.filter((c) => c.entero).length} de ${casos.length}`);
  console.log('H7 · EXIT=0');
}

/** La base sale 0 y cada mutante sale CIEGO por SU motivo. La copia de H7 va a un temporal y se borra. */
function autoprueba() {
  const dir = dirDe(), conArbol = arg('--arbol') ? ['--arbol', arg('--arbol')] : [];
  const tmp = mkdtempSync(join(tmpdir(), 'h7-autoprueba-'));
  const corre = (args) => { const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url), ...args], { encoding: 'utf8' }); return { status: r.status, salida: r.stdout ?? '' }; };
  const casos = [];
  try {
    const copia = join(tmp, 'copia'), vacio = join(tmp, 'vacio');
    mkdirSync(copia); mkdirSync(vacio);
    for (const f of FICHEROS_H7) copyFileSync(join(dir, f), join(copia, f));
    const pasos = [
      ['base sin mutar', () => corre(['--dir', dir, ...conArbol]), 0, /EXIT=0/],
      ['directorio que no existe', () => corre(['--dir', join(tmp, 'no'), ...conArbol]), 2, /no encuentro el directorio/],
      ['árbol sin dist/', () => corre(['--dir', dir, '--arbol', vacio]), 2, /no tiene la vara/],
      ['un byte añadido a un caso', () => { appendFileSync(join(copia, FICHEROS_H7[0]), ' '); return corre(['--dir', copia, ...conArbol]); }, 2, /la huella de H7 no coincide/],
      ['un caso quitado', () => { rmSync(join(copia, FICHEROS_H7[0])); return corre(['--dir', copia, ...conArbol]); }, 2, /no es el congelado/],
    ];
    for (const [caso, lanza, codigo, motivo] of pasos) { const r = lanza(); casos.push({ caso, ok: r.status === codigo && motivo.test(r.salida), status: r.status }); }
  } finally { rmSync(tmp, { recursive: true, force: true }); }
  for (const c of casos) console.log(`autoprueba · ${c.ok ? '✔' : '✖'} ${c.caso} → EXIT=${c.status}`);
  const bien = casos.filter((c) => c.ok).length;
  console.log(`autoprueba · ${bien}/5 casos como se esperaba · EXIT=${bien === 5 ? 0 : 1}`);
  process.exit(bien === 5 ? 0 : 1);
}

if (process.argv.includes('--autoprueba')) autoprueba();
else main().catch((e) => ciego(`fallo inesperado (${e?.name ?? 'Error'}).`));
