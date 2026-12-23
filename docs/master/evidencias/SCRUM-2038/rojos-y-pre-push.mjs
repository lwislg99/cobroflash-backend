// SCRUM-2038 · Qué ficheros de test tumbaron la tanda en los runs de CI de PR de un rango de días, y cuáles lleva ya
// el pre-push. Se cuentan los JOBS caídos, no el estado del run: un run cancelado también puede traer el rojo.
//   node docs/master/evidencias/SCRUM-2038/rojos-y-pre-push.mjs 2026-12-09 2026-12-23
import { execFile } from 'node:child_process';
import { LOS_QUE_TUMBAN } from '../../../../scripts/pre-push.mjs';
import { GUARDS } from '../../../../scripts/guards-entrada.mjs';

const GH = process.env.GH_EXE || 'gh';
const REPO = 'repos/lwislg99/cobroflash-backend/actions';
const [desde, hasta] = process.argv.slice(2);
const gh = (u) => new Promise((ok, ko) => execFile(GH, ['api', '--allow-escape-sequences', u], { maxBuffer: 1 << 29, encoding: 'utf8' },
  (e, o, s) => (e ? ko(new Error(String(s).slice(0, 160))) : ok(o))));
const enLotes = async (xs, n, f) => {
  const r = []; let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < xs.length) { const k = i; i += 1; r[k] = await f(xs[k]); } }));
  return r;
};
const dias = [];
for (let d = new Date(`${desde}T00:00:00Z`); d <= new Date(`${hasta}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + 1)) dias.push(d.toISOString().slice(0, 10));
const runs = (await enLotes(dias, 8, async (d) => {
  const de = [];
  for (let p = 1; p < 11; p += 1) {
    const j = JSON.parse(await gh(`${REPO}/workflows/ci.yml/runs?event=pull_request&created=${d}&per_page=100&page=${p}`));
    de.push(...j.workflow_runs);
    if (j.workflow_runs.length < 100) break;
  }
  return de;
})).flat();
let ciegos = 0;
const rojos = (await enLotes(runs.filter((r) => r.conclusion !== 'success'), 10, async (r) => {
  const j = JSON.parse(await gh(`${REPO}/runs/${r.id}/jobs?per_page=100`));
  return j.jobs.filter((x) => x.conclusion === 'failure' && /^tanda/.test(x.name)).map((x) => ({ run: r.id, job: x.id, rama: r.head_branch }));
})).flat();
const cae = new Map();
await enLotes(rojos, 8, async (j) => {
  let log;
  try { log = (await gh(`${REPO}/jobs/${j.job}/logs`)).replace(/\x1b\[[0-9;]*m/g, ''); } catch { ciegos += 1; return; }
  const f = new Set([...log.matchAll(/test at (tests\/[\w.\-]+?\.test\.mjs)/g)].map((m) => m[1]));
  if (!f.size) ciegos += 1;
  for (const x of f) { if (!cae.has(x)) cae.set(x, new Map()); cae.get(x).set(j.run, j.rama); }
});
const lleva = new Set([...LOS_QUE_TUMBAN, ...GUARDS].map((g) => g.fichero));
console.log(`${desde} a ${hasta} · runs de PR ${runs.length} · jobs de tanda en rojo ${rojos.length} en ${new Set(rojos.map((r) => r.run)).size} runs · sin fichero legible ${ciegos}`);
for (const [f, m] of [...cae].sort((a, b) => b[1].size - a[1].size)) {
  console.log(`${String(m.size).padStart(3)} runs · ${new Set(m.values()).size} ramas · ${lleva.has(f) ? 'YA' : 'NO'} · ${f} · ${[...m.keys()].slice(-2).join(' ')}`);
}
