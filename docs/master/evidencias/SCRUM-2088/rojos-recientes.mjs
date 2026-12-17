// Cuantos runs rojos tumbo cada fichero: lineas `test at tests/x.test.mjs` del log de los jobs caidos.
//   node rojos-recientes.mjs [cuantos=60]
import { execFile } from 'node:child_process';
const GH = process.env.GH_EXE || 'gh'; const N = process.argv[2] || '60';
const gh = (a) => new Promise((ok) => execFile(GH, a, { maxBuffer: 1 << 29, encoding: 'utf8', cwd: process.cwd() }, (e, out) => ok(e ? null : out)));
const runs = JSON.parse(await gh(['run', 'list', '--workflow', 'ci.yml', '--status', 'failure', '--limit', N, '--json', 'databaseId,createdAt,headBranch']));
const cae = new Map(); let sinLog = 0, conFichero = 0; const cola = [...runs];
await Promise.all(Array.from({ length: 6 }, async () => { while (cola.length) { const r = cola.shift();
  const log = await gh(['run', 'view', String(r.databaseId), '--log-failed']);
  if (log == null) { sinLog += 1; continue; }
  const fs = new Set([...log.matchAll(/test at (?:\S*\/)?(tests\/[\w.\-]+\.test\.mjs)/g)].map((m) => m[1]));
  if (fs.size) conFichero += 1;
  for (const f of fs) { if (!cae.has(f)) cae.set(f, []); cae.get(f).push(`${r.databaseId}@${r.createdAt.slice(0, 10)}`); } } }));
console.log(`runs rojos ${runs.length} (${runs.at(-1).createdAt} a ${runs[0].createdAt}) con fichero ${conFichero} sin log ${sinLog}`);
for (const [f, l] of [...cae].sort((a, b) => b[1].length - a[1].length)) console.log(l.length, f, l.slice(0, 3).join(' '));
