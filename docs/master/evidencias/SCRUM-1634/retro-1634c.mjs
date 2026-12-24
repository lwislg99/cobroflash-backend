// SCRUM-1634c · el guard, pasado sobre los últimos N PR mezclados. Solo lee.
// Uso, desde la raíz del árbol: node docs/master/evidencias/SCRUM-1634/retro-1634c.mjs [N]
// Las firmas se leen tal como estaban EN cada PR: una firma posterior no cuenta.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const RAIZ = process.cwd();
const N = Number(process.argv[2] || 20);
const im = (r) => import(pathToFileURL(path.join(RAIZ, r)).href);
const M = await im('tests/_textos-sin-firma.mjs');
const { aprobacionesDeMicrocopy } = await im('tests/_microcopy-aprobada.mjs');
const git = (...a) => execFileSync('git', a, { cwd: RAIZ, maxBuffer: 512 << 20 });

const merges = git('log', 'origin/main', '--first-parent', '--merges', `-${N}`, '--format=%H%x09%P%x09%s')
  .toString().trim().split('\n').map((l) => l.split('\t'));
const cache = new Map();
const textos = (s) => {
  const k = git('rev-parse', `${s}:public`).toString().trim();
  if (!cache.has(k)) cache.set(k, M.textosDe(M.ficherosDe(RAIZ, s)));
  return cache.get(k);
};
let caen = 0;
let conTexto = 0;
for (const [sha, padres, asunto] of merges) {
  const ahora = textos(sha);
  const antes = textos(padres.split(' ')[0]);
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'retro1634-'));
  try {
    fs.mkdirSync(path.join(d, 'm'));
    const lista = git('ls-tree', '--name-only', sha, 'docs/microcopy/').toString().trim().split('\n').filter((f) => f.endsWith('.md'));
    const distintos = git('diff', '--name-only', sha, 'HEAD', '--', 'docs/microcopy').toString();
    for (const f of lista) {
      const disco = path.join(RAIZ, f);
      const c = distintos.includes(f) || !fs.existsSync(disco) ? git('show', `${sha}:${f}`) : fs.readFileSync(disco);
      fs.writeFileSync(path.join(d, 'm', path.basename(f)), c);
    }
    fs.writeFileSync(path.join(d, 'c.md'), git('show', `${sha}:docs/MICROCOPY_APROBADA_SIN_APLICAR.md`));
    const firmado = M.firmadorDe(aprobacionesDeMicrocopy({ dir: path.join(d, 'm'), congelado: path.join(d, 'c.md') }));
    const h = M.quitaLosDelServidor(RAIZ, padres.split(' ')[0], M.nuevosSinFirma(ahora, antes, firmado));
    const viejos = new Set(antes.filas.map((q) => q.t));
    const nuevos = new Map(ahora.filas.filter((q) => !viejos.has(q.t)).map((q) => [q.t, q]));
    if (nuevos.size) conTexto++;
    if (h.length) caen++;
    const v = [...nuevos.values()];
    console.log(`${h.length ? '🔴 CAE ' : 'pasa   '} ${sha.slice(0, 9)} ${asunto.replace('Merge pull request ', '').slice(0, 90)} · nuevos ${v.length} (marca ${v.filter((q) => q.marca).length}, firma ${v.filter((q) => !q.marca && firmado(q.t)).length}) · sin nada ${h.length}`);
    for (const q of h) console.log(`        ${q.via} · ${q.f}:${q.l} · ${q.t.slice(0, 160)}`);
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
}
console.log(`${merges.length} PR mirados · ${conTexto} con algún texto nuevo · caen ${caen}`);
