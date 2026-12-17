// SCRUM-2088 · Planta un fallo, corre el pre-push ENTERO, dice qué cayó y devuelve el fichero como estaba.
//   node docs/master/evidencias/SCRUM-2088/plantar.mjs [846c|1325b|411|curas]...      (desde la raíz del árbol)
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const R = process.cwd();
const anade = (s) => (t) => (t ?? '') + s;
const quita = (...pares) => (t) => pares.reduce((x, [de, por]) => {
  if (x.split(de).length !== 2) throw new Error('no encuentro ' + de);
  return x.replace(de, () => por);
}, t);

const PLANTES = {
  '846c': [['tests/_censo-plantado-2088.mjs',
    anade("import fs from 'node:fs';\nexport function censarPlantado(raiz) { return fs.readdirSync(raiz).length; }\n")]],
  '1325b': [['src/core/utils/plantado2088.ts',
    anade('export const pideFactura2088 = (texto: string) => /\\b(factura|presupuesto)\\b/i.test(texto);\n')]],
  // El export vive en retencionIrpf.ts, que NO se toca: se borra su única llamada, en app.ts.
  411: [['src/app.ts', quita(
    ["import { tiposDeRetencionOrdenados } from './modules/invoicing/domain/retencionIrpf';",
      "import './modules/invoicing/domain/retencionIrpf';"],
    ['tiposDeRetencionOrdenados()', '[]'],
  )]],
  // Los tres guards que se han acelerado, a la vez: cada uno tiene que seguir cayendo por lo suyo.
  curas: [
    ['public/dashboard/js/plantado2088.js', anade('window.plantado2088 = 1;\n')],
    ['tests/plantado2088.test.mjs', anade("import { execFileSync } from 'node:child_process';\n"
      + "execFileSync('git', ['diff', '--name-only', 'origin/main']);\nexecFileSync(process.execPath, ['--test', 'x.test.mjs']);\n")],
  ],
};

for (const k of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(PLANTES)) {
  const en = (f) => path.join(R, f);
  const antes = PLANTES[k].map(([f]) => [f, fs.existsSync(en(f)) ? fs.readFileSync(en(f)) : null]);
  let r;
  try {
    for (const [f, hace] of PLANTES[k]) {
      fs.writeFileSync(en(f), hace(fs.existsSync(en(f)) ? fs.readFileSync(en(f), 'utf8') : null));
      spawnSync('git', ['add', '-N', f], { cwd: R });
    }
    r = spawnSync(process.execPath, ['scripts/pre-push.mjs'], { cwd: R, encoding: 'utf8', maxBuffer: 1 << 28 });
  } finally {
    for (const [f, contenido] of antes) {
      if (contenido) { fs.writeFileSync(en(f), contenido); continue; }
      fs.rmSync(en(f), { force: true });
      spawnSync('git', ['rm', '--cached', '-q', '--ignore-unmatch', f], { cwd: R });
    }
  }
  const caidos = [...new Set([...r.stdout.matchAll(/test at (tests[\\/][\w.\-]+)/g)]
    .map((m) => path.basename(m[1].replace(/\\/g, '/'))))];
  console.log(`\n== ${k} · pre-push salida ${r.status}\n  ${r.stdout.trim().split('\n').at(-1)}`);
  for (const c of caidos) console.log('  cae ' + c);
  const nombran = r.stdout.split('\n').filter((x) => /plantado|tiposDeRetencionOrdenados/i.test(x));
  for (const l of [...new Set(nombran)].slice(0, 8)) console.log('    | ' + l.trim().slice(0, 170));
}
