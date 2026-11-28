// docs/master/evidencias/SCRUM-1780/mutaciones-boton-nueva-factura.mjs — uso: node <este fichero> [raíz]
// Mutaciones de una vez sobre `puedeFacturarse` (SCRUM-1780): cada condición quitada tiene que tumbar el test.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
const RAIZ = process.argv[2] || path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '../../../..');
const F = path.join(RAIZ, 'public/dashboard/js/parteDetailView.js');
const orig = fs.readFileSync(F);
const MUT = [
  ['sin rol', "if (window.appUserRole !== 'admin') return false;", ''],
  ['sin modo', "if (window.appDocumentoSuelto !== 'factura') return false;", ''],
  ['sin candados', 'if (!firmadoYSinFacturar(parte)) return false;', ''],
  ['sin invoiceId', 'return parte.invoiceId === null && parte.sinValorar === false;', 'return parte.sinValorar === false;'],
  ['sin sinValorar', 'return parte.invoiceId === null && parte.sinValorar === false;', 'return parte.invoiceId === null;'],
  ['sinValorar laxo', 'parte.sinValorar === false;', '!parte.sinValorar;'],
  ['sin bandera', 'if (enVuelo) return;', ''],
];
let vivos = 0;
try {
  for (const [nombre, de, a] of MUT) {
    const t = orig.toString('utf8');
    if (t.split(de).length !== 2) { console.log(`CIEGO ${nombre}: el texto no está una sola vez`); process.exitCode = 2; continue; }
    fs.writeFileSync(F, t.replace(de, a));
    const r = spawnSync(process.execPath, ['--test', 'tests/scrum1780-boton-nueva-factura.test.mjs'], { cwd: RAIZ, encoding: 'utf8' });
    const cae = r.status !== 0;
    if (!cae) vivos++;
    const fallos = (r.stdout.match(/^not ok .*$/gm) || []).map((l) => l.replace(/^not ok \d+ - /, '')).slice(0, 2);
    console.log(`${cae ? 'MUERE' : 'VIVE '} · ${nombre} · ${fallos.join(' | ')}`);
  }
} finally {
  fs.writeFileSync(F, orig);
  console.log('restaurado:', Buffer.compare(fs.readFileSync(F), orig) === 0);
}
console.log(`vivos: ${vivos}`);
