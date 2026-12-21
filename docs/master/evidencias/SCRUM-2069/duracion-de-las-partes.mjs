// Duración de cada «meta-guard · parte i de K» en los runs de ci.yml sobre main.
// Uso: node partes.mjs [N]   (N runs, por defecto 40)
import { execFileSync } from 'node:child_process';
const N = Number(process.argv[2] || 40);
const gh = (args) => JSON.parse(execFileSync('gh', args, { encoding: 'utf8', maxBuffer: 64e6 }));
const runs = gh(['api', `repos/lwislg99/cobroflash-backend/actions/workflows/ci.yml/runs?branch=main&event=push&per_page=${N}`]).workflow_runs;
console.log(`runs leídos: ${runs.length} (control: debe ser > 0)`);
const filas = [];
for (const r of runs) {
  const jobs = gh(['api', `repos/lwislg99/cobroflash-backend/actions/runs/${r.id}/jobs?per_page=100`]).jobs;
  const partes = jobs.filter((j) => /^meta-guard · parte/.test(j.name));
  const celdas = partes
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((j) => {
      const s = j.started_at && j.completed_at ? Math.round((Date.parse(j.completed_at) - Date.parse(j.started_at)) / 1000) : null;
      // el paso de mutación, que es el que tiene el presupuesto de 1695 s
      const paso = (j.steps || []).find((st) => /Cada guard cae/.test(st.name));
      const sp = paso && paso.started_at && paso.completed_at ? Math.round((Date.parse(paso.completed_at) - Date.parse(paso.started_at)) / 1000) : null;
      return `${j.name.replace('meta-guard · parte ', 'p')}=${sp ?? '?'}s/${j.conclusion ?? j.status}`;
    });
  filas.push(`${r.created_at} ${r.head_sha.slice(0, 9)} ${r.conclusion ?? r.status} | ${celdas.join(' · ') || '(sin partes)'}`);
}
for (const f of filas) console.log(f);
