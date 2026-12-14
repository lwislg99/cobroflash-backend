// docs/master/evidencias/SCRUM-2039/tres-variantes.mjs — SCRUM-2039b (S5), 11-dic-2026
//
//   node docs/master/evidencias/SCRUM-2039/tres-variantes.mjs [<repo>] [<ref-main>]
//
// LA POBLACIÓN: los merges que empujó el job `conflicto-de-registro` y están en <ref-main> (su mensaje
// lleva «SCRUM-839d: el conflicto era solo de registro»). Por cada uno, los registros que estaban EN
// CONFLICTO mirados sin atributos (lo que el job comprueba, su cerradura 1).
//
// CONTROL: `merge-tree` con el orden de entonces (PR, main) tiene que reproducir el árbol del merge real.
//
// Se rehace cada merge en los dos órdenes, con los atributos de main, y cada registro se clasifica
// contra main (padre 2) con la comprobación de S0 (`apendiceAlFinal` de scripts/conflicto-de-registro.mjs,
// la MISMA función):
//   BIEN                 un tramo en -N,0
//   BIEN-SIN-SALTO       main sin salto final; misma última línea y el apéndice detrás
//   BLOQUE-DELANTE       un tramo, no al final
//   BLOQUE-EN-0          un tramo en -0,0 (delante de main entero)
//   ENTRELAZADO          dos tramos o más
//   SIN-TRAMOS           el resultado es main tal cual
// Variante A (estricta) = las dos BIEN. Variante B = A + BLOQUE-DELANTE (nunca BLOQUE-EN-0).
// Y fuera de los registros: ¿el árbol invertido difiere del de entonces en algún fichero?
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const repo = path.resolve(process.argv[2] || '.');
const refMain = process.argv[3] || 'origin/main';
const { apendiceAlFinal, gitReal, RUTA_DE_REGISTRO } = await import(pathToFileURL(path.join(repo, 'scripts', 'conflicto-de-registro.mjs')).href);
const git = gitReal(repo);
const ok = (args, input) => {
  const r = git(args, input);
  if (r.status !== 0) throw new Error(`git ${args.join(' ')} → ${r.status}: ${r.stderr}`);
  return r.stdout;
};

function clasifica(main, arbol, fichero) {
  const v = apendiceAlFinal(git, { main, resultado: arbol, fichero });
  if (v.estado === 'NO-PUDE-MIRAR') return 'NO-PUDE-MIRAR';
  if (v.estado === 'BIEN') return v.porque ? 'BIEN-SIN-SALTO' : 'BIEN';
  if (v.tramos.length === 0) return 'SIN-TRAMOS';
  if (v.tramos.length > 1) return 'ENTRELAZADO';
  return /^@@ -0,0 /.test(v.tramos[0]) && v.n > 0 ? 'BLOQUE-EN-0' : 'BLOQUE-DELANTE';
}
const A = (c) => c === 'BIEN' || c === 'BIEN-SIN-SALTO';
const B = (c) => A(c) || c === 'BLOQUE-DELANTE';

const mainSha = ok(['rev-parse', refMain]).trim();
const merges = ok(['log', mainSha, '--merges', '--grep=SCRUM-839d: el conflicto era solo de registro', '--format=%H'])
  .split('\n').filter(Boolean);
const vacio = ok(['hash-object', '-t', 'tree', '--stdin'], '').trim();
const arbolDe = (fuente, a, b) => {
  const r = git(['--attr-source=' + fuente, 'merge-tree', '--write-tree', '--name-only', '--no-messages', a, b]);
  return { status: r.status, arbol: r.stdout.split('\n')[0], ficheros: r.stdout.split('\n').slice(1).filter(Boolean) };
};

const cuenta = { entonces: {}, invertido: {} };
const sube = (o, k) => { o[k] = (o[k] || 0) + 1; };
const porMerge = { entoncesA: 0, entoncesB: 0, invertidoA: 0, invertidoB: 0, invertidoA_sinExcepcion: 0 };
let reproduce = 0;
let registros = 0;
const fueraDistinto = [];
const invertidoConConflicto = [];
const entrelazados = [];
for (const m of merges) {
  const p = ok(['rev-parse', m + '^1']).trim();
  const q = ok(['rev-parse', m + '^2']).trim();
  const entonces = arbolDe(q, p, q);
  const invertido = arbolDe(q, q, p);
  if (invertido.status !== 0) invertidoConConflicto.push(m);
  if (entonces.arbol === ok(['rev-parse', m + '^{tree}']).trim()) reproduce++;
  const distintos = ok(['diff', '--name-only', '--no-renames', entonces.arbol, invertido.arbol]).split('\n').filter(Boolean);
  if (distintos.some((f) => !RUTA_DE_REGISTRO.test(f))) fueraDistinto.push(m);
  const enConflicto = arbolDe(vacio, p, q).ficheros.filter((f) => RUTA_DE_REGISTRO.test(f));
  const vs = enConflicto.map((f) => {
    registros++;
    const e = clasifica(q, entonces.arbol, f);
    const i = clasifica(q, invertido.arbol, f);
    sube(cuenta.entonces, e); sube(cuenta.invertido, i);
    if (e === 'ENTRELAZADO' || i === 'ENTRELAZADO') entrelazados.push(`${m.slice(0, 9)} ${f} · entonces ${e} · invertido ${i}`);
    return [e, i];
  });
  if (vs.every(([e]) => A(e))) porMerge.entoncesA++;
  if (vs.every(([e]) => B(e))) porMerge.entoncesB++;
  if (vs.every(([, i]) => A(i))) porMerge.invertidoA++;
  if (vs.every(([, i]) => B(i))) porMerge.invertidoB++;
  if (vs.every(([, i]) => i === 'BIEN')) porMerge.invertidoA_sinExcepcion++;
}
console.log(`medido sobre ${refMain} = ${mainSha}`);
console.log(`población: ${merges.length} merges del job · ${registros} registros en conflicto`);
console.log(`control: el orden de entonces reproduce el árbol real en ${reproduce}/${merges.length}`);
console.log('por registro, entonces :', JSON.stringify(cuenta.entonces));
console.log('por registro, invertido:', JSON.stringify(cuenta.invertido));
console.log('por merge (todos sus registros pasan):', JSON.stringify(porMerge));
console.log(`invertido con conflicto: ${invertidoConConflicto.length} · árbol invertido distinto FUERA de registros: ${fueraDistinto.length}`);
console.log('entrelazados:\n' + entrelazados.join('\n'));
if (reproduce !== merges.length || merges.length === 0) process.exit(2);
