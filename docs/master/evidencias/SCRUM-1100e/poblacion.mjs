// SCRUM-1100e · poblacion.mjs <runs.json> — la tabla por parte y por evento, ANTES de abrir un solo log.
// Cuenta por JOB (conclusión del job por su nombre exacto), no por la conclusión del run (cicatriz J3 del 7-oct).
import fs from 'node:fs';
const { desde, hasta, filas } = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const estado = (j) => (j.fin || `(${j.estado})`);
console.log(`ventana ${desde} → ${hasta} · runs ${filas.length}`);
const porEv = {};
for (const f of filas) { const e = `${f.evento} · run ${f.fin || f.estado}`; porEv[e] = (porEv[e] || 0) + 1; }
console.log(porEv);
console.log('runs con 0 jobs:', filas.filter((f) => f.nJobs === 0).length, '· de ellos cancelled', filas.filter((f) => f.nJobs === 0 && f.fin === 'cancelled').length,
  '· con más de un intento:', filas.filter((f) => f.intentos > 1).length);
for (const [tit, sel] of [['parte 1', (f) => f.partes[1]], ['parte 2', (f) => f.partes[2]], ['parte 3', (f) => f.partes[3]], ['veredicto', (f) => f.veredicto], ['obligatorio', (f) => f.obligatorio]]) {
  for (const ev of ['push', 'pull_request', 'todos']) {
    const ff = ev === 'todos' ? filas : filas.filter((f) => f.evento === ev);
    const c = {};
    for (const f of ff) { const js = sel(f); if (!js.length) { c['sin ese job'] = (c['sin ese job'] || 0) + 1; continue; } for (const j of js) c[estado(j)] = (c[estado(j)] || 0) + 1; }
    console.log(tit.padEnd(12), ev.padEnd(13), JSON.stringify(c));
  }
}
// En qué PASO cae cada parte roja.
const pasos = {};
for (const f of filas) for (const n of [1, 2, 3]) for (const j of f.partes[n]) if (j.fin === 'failure') { const k = j.pasoMalo.join(' + ') || '(ninguno)'; pasos[k] = (pasos[k] || 0) + 1; }
console.log('paso que cae en las partes rojas:', pasos);
