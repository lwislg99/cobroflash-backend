// Coste por guard desde los logs de las K partes de UN run, y reparto simulado «por turno» para
// otros K. Basado en docs/master/evidencias/SCRUM-1620/{costes-por-guard,simular-reparto}.mjs.
// Uso: node simular.mjs <dir con parte-N.log> <Kmedido>
import fs from 'node:fs';
import path from 'node:path';
const [dir, kTxt] = process.argv.slice(2);
const KMED = Number(kTxt);
const re = /(\d{4}-\d\d-\d\dT[\d:.]+Z)\s+\S+\s+([\w.-]+\.test\.mjs) · /u;
const guards = new Map(); // g -> { s, muts, parte }
const porParte = [];
for (let p = 1; p <= KMED; p++) {
  const lineas = fs.readFileSync(path.join(dir, `parte-${p}.log`), 'utf8').split(/\r?\n/);
  let prev = null; let inicio = null; let ultimo = null; let fin = null;
  for (const l of lineas) {
    const ts = /(\d{4}-\d\d-\d\dT[\d:.]+Z) presupuesto del paso/.exec(l);
    if (ts) { prev = Date.parse(ts[1]); inicio = prev; continue; }
    const r = /(\d{4}-\d\d-\d\dT[\d:.]+Z) vivas \d+/.exec(l);
    if (r) { fin = Date.parse(r[1]); continue; }
    const m = re.exec(l);
    if (!m || prev === null) continue;
    const t = Date.parse(m[1]);
    const e = guards.get(m[2]) || { s: 0, muts: 0, parte: p };
    if (e.parte !== p) console.log(`⚠️ ${m[2]} sale en las partes ${e.parte} y ${p}`);
    e.s += (t - prev) / 1000; e.muts += 1; guards.set(m[2], e);
    prev = t; ultimo = t;
  }
  porParte.push({ p, veredictos: (ultimo - inicio) / 1000, cola: fin && ultimo ? (fin - ultimo) / 1000 : null, total: fin ? (fin - inicio) / 1000 : null });
}
console.log('── MEDIDO (run real) ──');
for (const x of porParte) console.log(`parte ${x.p}/${KMED}: veredictos ${x.veredictos.toFixed(0)} s · cola tras el último veredicto ${x.cola?.toFixed(0)} s · paso hasta el resumen ${x.total?.toFixed(0)} s`);

const orden = [...guards.keys()].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
// CONTROL POSITIVO: con el K medido, «i % K» tiene que reproducir la parte en que salió cada guard.
let casan = 0;
orden.forEach((g, i) => { if (i % KMED === guards.get(g).parte - 1) casan++; });
console.log(`\ncontrol: ${casan} de ${orden.length} guards caen en la parte que predice «i % ${KMED}» (orden strcmp)`);
if (casan !== orden.length) console.log('🔴 el orden simulado NO es el del censo: la simulación de otros K no vale tal cual');

const total = orden.reduce((n, g) => n + guards.get(g).s, 0);
const top = [...guards.entries()].sort((a, b) => b[1].s - a[1].s).slice(0, 12);
console.log(`\ncenso juzgado: ${orden.length} guards · ${orden.reduce((n, g) => n + guards.get(g).muts, 0)} veredictos · ${total.toFixed(0)} s en veredictos`);
console.log('los más caros:');
for (const [g, e] of top) console.log(`  ${e.s.toFixed(0).padStart(5)} s · ${String(e.muts).padStart(3)} mut · parte ${e.parte}/${KMED} · ${g}`);

const colaMax = Math.max(...porParte.map((x) => x.cola ?? 0));
const PRESUPUESTO = 1695;
for (const lento of [1, 1.25]) {
  console.log(`\n── SIMULADO, por turno (factor de runner ${lento}; + la cola mayor medida, ${colaMax.toFixed(0)} s) ──`);
  for (const K of [4, 5, 6]) {
    const partes = Array.from({ length: K }, () => 0);
    orden.forEach((g, i) => { partes[i % K] += guards.get(g).s * lento; });
    const peor = Math.max(...partes) + colaMax;
    console.log(`K=${K}: ${partes.map((s, i) => `p${i + 1} ${(s + colaMax).toFixed(0)}`).join(' · ')} · peor ${peor.toFixed(0)} s · margen a ${PRESUPUESTO}: ${(PRESUPUESTO - peor).toFixed(0)} s`);
  }
}
