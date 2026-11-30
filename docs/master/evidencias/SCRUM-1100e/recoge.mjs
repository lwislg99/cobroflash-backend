// SCRUM-1100e · recoge.mjs <salida runs.json> <desde ISO> <hasta ISO>
// Solo LECTURA de la API de GitHub. Todos los runs de ci.yml de la ventana (push y PR) y, de cada uno, TODOS sus
// jobs en TODOS sus intentos (`filter=all`: un relanzamiento tapa el rojo del primer intento, y este ticket va de
// rojos intermitentes). Guarda los cuatro jobs del meta-guard y el obligatorio, por NOMBRE EXACTO.
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import fs from 'node:fs';

const ej = promisify(execFile);
const [salida, desde, hasta] = process.argv.slice(2);
const REPO = 'repos/lwislg99/cobroflash-backend';
export const PARTES = [1, 2, 3].map((n) => `meta-guard · parte ${n} de 3`);
export const VEREDICTO = 'meta-guard · los guards caen cuando deben';
export const OBLIGATORIO = 'build + tests (con banco desechable)';
const INVENTADO = 'meta-guard · parte 4 de 3';

async function gh(ruta, intentos = 4) {
  for (let i = 1; ; i++) {
    try {
      const { stdout } = await ej('gh', ['api', `${REPO}/${ruta}`], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
      return JSON.parse(stdout);
    } catch (e) {
      if (i >= intentos) throw e;
      await new Promise((r) => setTimeout(r, 1500 * i));
    }
  }
}

const runs = [];
let totalDeclarado = null;
for (let p = 1; ; p++) {
  const r = await gh(`actions/workflows/ci.yml/runs?created=${desde}..${hasta}&per_page=100&page=${p}`);
  totalDeclarado = r.total_count;
  runs.push(...r.workflow_runs);
  if (r.workflow_runs.length < 100) break;
}
const unicos = [...new Map(runs.map((r) => [r.id, r])).values()];

const filas = [];
let nombres = {};
const cola = [...unicos];
async function obrero() {
  while (cola.length) {
    const r = cola.shift();
    const jobs = [];
    let error = null;
    try {
      for (let p = 1; ; p++) {
        const j = await gh(`actions/runs/${r.id}/jobs?filter=all&per_page=100&page=${p}`);
        jobs.push(...j.jobs);
        if (jobs.length >= j.total_count || j.jobs.length === 0) break;
      }
    } catch (e) { error = String(e.message || e).slice(0, 200); }
    for (const j of jobs) nombres[j.name] = (nombres[j.name] || 0) + 1;
    const corto = (j) => ({ id: j.id, intento: j.run_attempt, fin: j.conclusion, estado: j.status, ini: j.started_at, acaba: j.completed_at,
      pasoMalo: (j.steps || []).filter((s) => s.conclusion === 'failure').map((s) => s.name), pasos: (j.steps || []).length });
    filas.push({ run: r.id, evento: r.event, rama: r.head_branch, sha: r.head_sha, creado: r.created_at, fin: r.conclusion, estado: r.status,
      intentos: r.run_attempt, nJobs: jobs.length, error,
      partes: Object.fromEntries(PARTES.map((n, i) => [i + 1, jobs.filter((j) => j.name === n).map(corto)])),
      veredicto: jobs.filter((j) => j.name === VEREDICTO).map(corto),
      obligatorio: jobs.filter((j) => j.name === OBLIGATORIO).map(corto),
      inventado: jobs.filter((j) => j.name === INVENTADO).length });
  }
}
await Promise.all(Array.from({ length: 8 }, obrero));
filas.sort((a, b) => a.creado.localeCompare(b.creado));
fs.writeFileSync(salida, JSON.stringify({ desde, hasta, totalDeclarado, unicos: unicos.length, nombres, filas }));
console.log(`runs declarados ${totalDeclarado} · únicos ${unicos.length} · filas ${filas.length} · con error ${filas.filter((f) => f.error).length}`);
console.log('nombre inventado:', filas.reduce((a, f) => a + f.inventado, 0), '(tiene que ser 0)');
for (const [n, c] of Object.entries(nombres).sort()) console.log(`  ${String(c).padStart(4)} · ${n}`);
