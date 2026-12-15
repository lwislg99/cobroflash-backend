// SCRUM-2053 · analiza la sonda de /version. Uso: node analizar-sonda.mjs <sonda.jsonl> <raíz git> [desfase_s]
// desfase_s: segundos que el reloj local va ADELANTADO respecto a GitHub (se restan a las horas de la sonda).
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

const [, , fichero, raiz, desfaseArg] = process.argv;
const desfase = Number(desfaseArg || 0) * 1000;
const filas = fs.readFileSync(fichero, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l))
  .map((f) => ({ ...f, ms0: Date.parse(f.t) - desfase }));
const iso = (ms) => new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z');
console.log(`POBLACIÓN: ${filas.length} peticiones · ${iso(filas[0].ms0)} → ${iso(filas.at(-1).ms0)} (hora GitHub, desfase ${desfase / 1000}s)`);
const no200 = filas.filter((f) => f.st !== 200);
console.log(`no-200 en total: ${no200.length}`);
const tipos = {};
for (const f of no200) tipos[f.st] = (tipos[f.st] || 0) + 1;
console.log(`por tipo: ${JSON.stringify(tipos)}`);

// cambios de versión
const cambios = [];
let prev = null;
for (let i = 0; i < filas.length; i++) {
  const v = filas[i].v;
  if (!v) continue;
  if (prev && v !== prev.v) cambios.push({ i, antes: prev.v, despues: v, ultimaAntes: prev.ms0, primeraDespues: filas[i].ms0 });
  prev = { v, ms0: filas[i].ms0 };
}
const git = (...a) => execFileSync('git', ['-C', raiz, ...a], { encoding: 'utf8' }).trim();
console.log(`\ncambios de versión vistos: ${cambios.length}`);
console.log('| # | commit antes → después | merge a main (GitHub) | cambio visto en /version | ventana | peticiones | no-200 | segundos sin 200 | latencia máx (ms) |');
console.log('|---|---|---|---|---|---|---|---|---|');
cambios.forEach((c, k) => {
  let merge = NaN;
  let pr = '';
  try {
    merge = Date.parse(git('show', '-s', '--format=%cI', c.despues));
    pr = (git('show', '-s', '--format=%s', c.despues).match(/#(\d+)/) || [])[1] || '';
  } catch { /* commit que este clon no tiene */ }
  const desde = (Number.isFinite(merge) ? Math.min(merge, c.ultimaAntes) : c.ultimaAntes) - 60e3;
  const hasta = c.primeraDespues + 120e3;
  const v = filas.filter((f) => f.ms0 >= desde && f.ms0 <= hasta);
  const malas = v.filter((f) => f.st !== 200);
  // segundos sin 200: desde el inicio de la primera mala de cada racha hasta el inicio de la siguiente buena
  let seg = 0;
  for (let i = 0; i < v.length; i++) {
    if (v[i].st === 200) continue;
    const sig = v.slice(i + 1).find((f) => f.st === 200);
    seg += ((sig ? sig.ms0 : v[i].ms0 + v[i].ms) - v[i].ms0) / 1000;
    while (i + 1 < v.length && v[i + 1].st !== 200) i++;
  }
  const lat = Math.max(...v.map((f) => f.ms));
  console.log(`| ${k + 1} | \`${c.antes.slice(0, 9)}\` → \`${c.despues.slice(0, 9)}\`${pr ? ` (PR #${pr})` : ''} | ${Number.isFinite(merge) ? iso(merge) : '¿?'} | ${iso(c.primeraDespues)} (${Number.isFinite(merge) ? Math.round((c.primeraDespues - merge) / 1000) + ' s tras el merge' : '¿?'}) | ${iso(desde)} → ${iso(hasta)} | ${v.length} | ${malas.length}${malas.length ? ' (' + malas.map((f) => `${iso(f.ms0)} ${f.st} ${f.ms}ms`).join('; ') + ')' : ''} | ${seg.toFixed(1)} | ${lat} |`);
});
// no-200 fuera de las ventanas
console.log('\nno-200 (todas):');
for (const f of no200) console.log(`  ${iso(f.ms0)} ${f.st} ${f.ms}ms v=${f.v ? f.v.slice(0, 9) : '-'}`);
console.log('EXIT=0');
