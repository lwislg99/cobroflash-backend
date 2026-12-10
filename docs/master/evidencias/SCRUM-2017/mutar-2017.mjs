// Mutaciones de SCRUM-2017 sobre public/dashboard/js/gastosEnElEditor.js. Restaura siempre el original.
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
const RAIZ = process.argv[2];
const F = `${RAIZ}/public/dashboard/js/gastosEnElEditor.js`;
const TEST = 'tests/scrum2017-gasto-facturado-en-editor.test.mjs';
const orig = fs.readFileSync(F, 'utf8');
const M = [
  ['quitar sinFacturar(g) de ofrecibles', 'gastos.filter((g) => sinFacturar(g) && ', 'gastos.filter((g) => '],
  ['invoiceId ausente = sin facturar (fail-open)', "return !!g && Object.prototype.hasOwnProperty.call(g, 'invoiceId') && g.invoiceId === null;", 'return !!g && !g.invoiceId;'],
  ['no pintar la fila facturada', '      if (estaFacturado(g)) {\n', '      if (false) {\n'],
];
const correr = () => {
  const r = spawnSync(process.execPath, ['--test', '--test-reporter=tap', TEST], { cwd: RAIZ, encoding: 'utf8' });
  const n = (k) => Number(((r.stdout || '').match(new RegExp(`^# ${k} (\\d+)`, 'm')) || [])[1]);
  return { pass: n('pass'), fail: n('fail'), code: r.status };
};
try {
  const base = correr();
  console.log(`BASE pass=${base.pass} fail=${base.fail} code=${base.code}`);
  for (const [nombre, de, a] of M) {
    const k = orig.split(de).length - 1;
    if (k !== 1) { console.log(`CIEGO ${nombre}: el patrón aparece ${k} veces`); continue; }
    fs.writeFileSync(F, orig.replace(de, a));
    const r = correr();
    console.log(`${r.fail > 0 ? 'MUERE' : 'VIVE '} ${nombre}: pass=${r.pass} fail=${r.fail}`);
    fs.writeFileSync(F, orig);
  }
} finally {
  fs.writeFileSync(F, orig);
}
