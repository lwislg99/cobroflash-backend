// Análisis de los brazos SIN/CON de ④ en tres censos. Uso: node analiza.mjs <raiz-del-worktree> <censo-dic.tsv>
import fs from 'node:fs';
import path from 'node:path';
const [, , raiz, dic] = process.argv;
const leer = (f, nombre) => {
  const [cab, ...filas] = fs.readFileSync(f, 'utf8').trim().split(/\r?\n/);
  const c = cab.split('\t');
  return filas.map((l) => Object.fromEntries(l.split('\t').map((v, i) => [c[i], v])))
    .filter((r) => r.sin && r.con && r.sin.includes(','))
    .map((r) => ({ censo: nombre, job: r.job, cuando: r.cuando, sin: r.sin.split(',').map(Number), con: r.con.split(',').map(Number) }));
};
const E = path.join(raiz, 'docs/master/evidencias/SCRUM-1405');
const filas = [
  ...leer(path.join(E, 'j3n-1405d/censo.tsv'), '1405d'),
  ...leer(path.join(E, 'j3bw-1405f/censo.tsv'), '1405f'),
  ...leer(dic, 'dic'),
];
// #3545 (job 144114367155) está en el censo de dic.; #3552 (144295762202) no: su run se relanzó y el censo lee el último intento.
const suma = (a) => a.reduce((x, y) => x + y, 0);
const pierden = (a) => a.filter((x) => x > 0).length;
const porCenso = {};
for (const f of filas) (porCenso[f.censo] ??= []).push(f);
console.log('POBLACIÓN', Object.fromEntries(Object.entries(porCenso).map(([k, v]) => [k, v.length])), 'total', filas.length);
for (const [k, v] of Object.entries(porCenso)) {
  const pc = v.flatMap((f) => f.con); const ps = v.flatMap((f) => f.sin);
  const dist = {}; for (const f of v) dist[pierden(f.con)] = (dist[pierden(f.con)] || 0) + 1;
  const ratios = v.map((f) => suma(f.con) / Math.max(1, suma(f.sin))).sort((a, b) => a - b);
  const q = (p) => ratios[Math.min(ratios.length - 1, Math.floor(p * ratios.length))].toFixed(3);
  console.log(`\n== ${k} (${v.length} jobs)`);
  console.log(`  CON: pasadas que pierden ${pc.filter((x) => x > 0).length}/${pc.length} (${(100 * pc.filter((x) => x > 0).length / pc.length).toFixed(1)} %) · máx ${Math.max(...pc)} · por job ${JSON.stringify(dist)}`);
  console.log(`  SIN: pasadas que pierden ${ps.filter((x) => x > 0).length}/${ps.length} · máx ${Math.max(...ps)} · suma mín ${Math.min(...v.map((f) => suma(f.sin)))} · mediana ${v.map((f) => suma(f.sin)).sort((a, b) => a - b)[v.length >> 1]}`);
  console.log(`  sumaCON/sumaSIN: p50 ${q(0.5)} p90 ${q(0.9)} p99 ${q(0.99)} máx ${ratios.at(-1).toFixed(3)} · CON<SIN en ${v.filter((f) => suma(f.con) < suma(f.sin)).length}/${v.length}`);
  const peores = [...v].sort((a, b) => suma(b.con) / Math.max(1, suma(b.sin)) - suma(a.con) / Math.max(1, suma(a.sin))).slice(0, 5);
  for (const f of peores) console.log(`    peor ratio: job ${f.job} ${f.cuando} sin ${f.sin} con ${f.con}`);
}
// jueces
const viejo = (con) => Math.max(...con) > 15 || pierden(con) > 2;
const nuevo = (sin, con, R) => Math.max(...con) > 15 || suma(con) * R > suma(sin);
const sin_ = filas.map((f) => f.sin);
for (const R of [2, 3, 4]) {
  const falsosReales = filas.filter((f) => nuevo(f.sin, f.con, R));
  // módulo roto: el CON es OTRA muestra del SIN. Se empareja cada job con el SIN del job siguiente del mismo censo
  let rotos = 0, cazaNuevo = 0, cazaViejo = 0;
  for (const [, v] of Object.entries(porCenso)) for (let i = 0; i + 1 < v.length; i++) {
    rotos++; if (nuevo(v[i].sin, v[i + 1].sin, R)) cazaNuevo++; if (viejo(v[i + 1].sin)) cazaViejo++;
  }
  console.log(`\nJUEZ R=${R}: tumba reales ${falsosReales.length}/${filas.length} ${falsosReales.slice(0, 5).map((f) => `${f.job}(${f.sin}|${f.con})`).join(' ')} · módulo roto cazado: nuevo ${cazaNuevo}/${rotos} · viejo ${cazaViejo}/${rotos}`);
}
console.log('\nJUEZ VIEJO sobre reales: tumba', filas.filter((f) => viejo(f.con)).length, '/', filas.length, filas.filter((f) => viejo(f.con)).map((f) => `${f.censo}:${f.job}(${f.con})`).join(' '));
console.log('EXIT=0');
