// Baja los logs de las partes del meta-guard de un run. Uso: node bajar.mjs <runId> <dirSalida>
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
const [runId, dir] = process.argv.slice(2);
const gh = (args) => execFileSync('gh', args, { encoding: 'utf8', maxBuffer: 256e6 });
const jobs = JSON.parse(gh(['api', `repos/lwislg99/cobroflash-backend/actions/runs/${runId}/jobs?per_page=100`])).jobs
  .filter((j) => /^meta-guard · parte/.test(j.name));
console.log(`partes encontradas: ${jobs.length}`);
for (const j of jobs) {
  const p = /parte (\d+)/.exec(j.name)[1];
  const texto = gh(['api', '--allow-escape-sequences', `repos/lwislg99/cobroflash-backend/actions/jobs/${j.id}/logs`]);
  const f = path.join(dir, `parte-${p}.log`);
  fs.writeFileSync(f, texto);
  console.log(`${j.name} (${j.conclusion}) -> ${texto.length} chars, ${texto.split('\n').length} líneas`);
}
