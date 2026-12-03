// docs/master/evidencias/SCRUM-1780/mutaciones-boton-nueva-factura.mjs — uso: node <este fichero> [raíz]
// Mutaciones de una vez sobre `puedeFacturarse` (SCRUM-1780): cada condición quitada tiene que tumbar el test.
//
// La lista NO vive aquí (SCRUM-1387): el test la declara en `MUTACIONES_QUE_ME_TUMBAN`, que es el catálogo
// del meta-guard, y este guion la LEE por AST (importar el test lo ejecutaría). Por mutación: su texto sale
// una vez, se aplica, se corre el test con TAP y MUERE si cae el caso que nombra `cae`; el fichero se
// restaura comprobando que vuelve byte a byte.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';

const TEST = 'tests/scrum1780-boton-nueva-factura.test.mjs';
const RAIZ = process.argv[2] || path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '../../../..');
const ts = createRequire(path.join(RAIZ, 'package.json'))('typescript');

function declaradas() {
  const sf = ts.createSourceFile(TEST, fs.readFileSync(path.join(RAIZ, TEST), 'utf8'), ts.ScriptTarget.Latest, true);
  for (const st of sf.statements) {
    const decls = ts.isVariableStatement(st) ? st.declarationList.declarations : [];
    for (const d of decls) {
      if (d.name.getText(sf) !== 'MUTACIONES_QUE_ME_TUMBAN' || !d.initializer || !ts.isArrayLiteralExpression(d.initializer)) continue;
      return d.initializer.elements.map((o) => Object.fromEntries(o.properties.map((p) => {
        if (!ts.isStringLiteralLike(p.initializer)) throw new Error(`${TEST}: un campo no es literal`);
        return [p.name.getText(sf), p.initializer.text];
      })));
    }
  }
  return [];
}

const correr = () => spawnSync(process.execPath, ['--test', '--test-reporter=tap', TEST], { cwd: RAIZ, encoding: 'utf8' });
const caidos = (r) => (r.stdout.match(/^\s*not ok \d+ - .*$/gm) || []).map((l) => l.replace(/^\s*not ok \d+ - /, ''));

const MUT = declaradas();
if (!MUT.length) { console.log(`CIEGO: ${TEST} no declara MUTACIONES_QUE_ME_TUMBAN`); process.exit(2); }
const limpia = correr();
if (limpia.status !== 0) { console.log(`CIEGO: la pasada limpia ya cae (${caidos(limpia).join(' | ')})`); process.exit(2); }

const originales = new Map();
let vivos = 0;
try {
  for (const m of MUT) {
    const F = path.join(RAIZ, m.fichero);
    if (!originales.has(F)) originales.set(F, fs.readFileSync(F));
    const t = originales.get(F).toString('utf8');
    if (t.split(m.de).length !== 2) { console.log(`CIEGO · el texto no está una sola vez en ${m.fichero}: ${m.de}`); process.exitCode = 2; continue; }
    fs.writeFileSync(F, t.replace(m.de, m.a));
    const fallos = caidos(correr());
    fs.writeFileSync(F, originales.get(F));
    const muere = fallos.some((f) => f.includes(m.cae));
    if (!muere) vivos++;
    console.log(`${muere ? 'MUERE' : 'VIVE '} · ${m.de} · cae: ${fallos.join(' | ') || '(nada)'}`);
  }
} finally {
  for (const [F, b] of originales) fs.writeFileSync(F, b);
  console.log('restaurado:', [...originales].every(([F, b]) => Buffer.compare(fs.readFileSync(F), b) === 0));
}
console.log(`vivos: ${vivos}`);
