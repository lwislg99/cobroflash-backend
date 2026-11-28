// SCRUM-1871 · las mutaciones de `tests/scrum1871-caminos-11-en-banco.test.mjs`, CON BASE. La lista NO vive
// aquí: el test la declara en `MUTACIONES_CON_BASE`, al lado de donde iría `MUTACIONES_QUE_ME_TUMBAN` (la del
// meta-guard), como `scrum178` y SCRUM-1390e. No va a la del meta-guard porque su job corre SIN banco: el caso
// saldría SALTADO en la pasada limpia, y eso es CIEGO (PUERTA 1a de `scripts/meta-guard-mutaciones.mjs`).
//
// La lista se lee por AST (importar el test lo ejecutaría). GRUPO = fichero mutado: antes de cada grupo, una
// pasada LIMPIA con el banco (la BASE). Por mutación: su texto tiene que salir UNA vez en el src y su caso
// tiene que haber pasado en la base del grupo; se transpila el src mutado a su sitio en dist/, se corre el
// test con el banco, y dist/ se restaura comprobando que vuelve byte a byte. MUERE si su caso `cae` cae; VIVE
// si no; CIEGA si el texto no sale una vez, si su caso no pasó en la base o si la pasada no devolvió casos.
//
// Uso (LIBRO_PG_URL puesta, loopback + base `*_test`; la exige el propio test):
//   node docs/master/evidencias/SCRUM-1871/mutar.mjs <raíz del árbol, con dist/> <dir de salida FUERA del árbol>
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';

const TEST = 'tests/scrum1871-caminos-11-en-banco.test.mjs';
const [raiz, salidaDir] = process.argv.slice(2);
if (!raiz || !salidaDir) { console.log('CIEGO: faltan argumentos · EXIT=2'); process.exit(2); }
if (!process.env.LIBRO_PG_URL) { console.log('CIEGO: sin LIBRO_PG_URL el test se salta entero · EXIT=2'); process.exit(2); }
fs.mkdirSync(salidaDir, { recursive: true });

const ts = createRequire(path.join(raiz, 'package.json'))('typescript');
const opciones = { ...ts.convertCompilerOptionsFromJson(JSON.parse(fs.readFileSync(path.join(raiz, 'tsconfig.json'), 'utf8')).compilerOptions, raiz).options, sourceMap: false };

function declaradas() {
  const sf = ts.createSourceFile(TEST, fs.readFileSync(path.join(raiz, TEST), 'utf8'), ts.ScriptTarget.Latest, true);
  for (const st of sf.statements) {
    const decls = ts.isVariableStatement(st) ? st.declarationList.declarations : [];
    for (const d of decls) {
      if (d.name.getText(sf) !== 'MUTACIONES_CON_BASE' || !d.initializer || !ts.isArrayLiteralExpression(d.initializer)) continue;
      return d.initializer.elements.map((o) => Object.fromEntries(o.properties.map((p) => {
        if (!ts.isStringLiteralLike(p.initializer)) throw new Error(`${TEST}: un campo no es literal`);
        return [p.name.getText(sf), p.initializer.text];
      })));
    }
  }
  return [];
}

/** Corre el test con el banco; devuelve { nombre → 'ok' | 'not ok' } leído del TAP (a fichero, nunca por tubería). */
function pasar(etiqueta) {
  const tap = path.join(salidaDir, `tap-${etiqueta}.tap`);
  fs.rmSync(tap, { force: true });
  spawnSync(process.execPath, ['--test', '--test-force-exit', '--test-reporter=tap', `--test-reporter-destination=${tap}`, TEST], { cwd: raiz, encoding: 'utf8', env: process.env });
  const casos = {};
  if (!fs.existsSync(tap)) return casos;
  for (const l of fs.readFileSync(tap, 'utf8').split(/\r?\n/)) {
    const m = /^(not ok|ok) \d+ - (.*?)(?: # (?:TODO|SKIP).*)?$/.exec(l); // solo el nivel de arriba (sin sangría)
    if (m) casos[m[2].replace(/\\#/g, '#')] = /# TODO/.test(l) ? 'todo' : (/# SKIP/.test(l) ? 'skip' : m[1]);
  }
  return casos;
}
const suCaso = (casos, cae) => Object.keys(casos).filter((n) => n.startsWith(cae));

const lista = declaradas();
if (!lista.length) { console.log(`CIEGO · ${TEST} no declara MUTACIONES_CON_BASE · EXIT=2`); process.exit(2); }
const grupos = [...new Set(lista.map((m) => m.fichero))];
let vivas = 0; let ciegas = 0; let n = 0;
for (const [g, fichero] of grupos.entries()) {
  const base = pasar(`base-${g}`);
  const ok = Object.entries(base).filter(([, v]) => v === 'ok').length;
  console.log(`== GRUPO ${g + 1} · ${fichero} · BASE: ${ok} ok de ${Object.keys(base).length} (${Object.values(base).filter((v) => v === 'todo').length} todo)`);
  for (const m of lista.filter((x) => x.fichero === fichero)) {
    n += 1;
    const etiqueta = `M${n} · «${m.de.trim().slice(0, 70).replace(/\n/g, '⏎')}» → «${m.a.trim().slice(0, 40).replace(/\n/g, '⏎')}»`;
    const src = fs.readFileSync(path.join(raiz, m.fichero), 'utf8');
    const veces = src.split(m.de).length - 1;
    if (veces !== 1) { console.log(`CIEGA · ${etiqueta} · el texto sale ${veces} veces`); ciegas++; continue; }
    const suyos = suCaso(base, m.cae);
    if (suyos.length !== 1 || base[suyos[0]] !== 'ok') { console.log(`CIEGA · ${etiqueta} · su caso «${m.cae}» no pasó en la base (${suyos.length} casan)`); ciegas++; continue; }
    const js = path.join(raiz, 'dist', m.fichero.replace(/^src\//, '').replace(/\.ts$/, '.js'));
    const original = fs.readFileSync(js);
    fs.writeFileSync(js, ts.transpileModule(src.replace(m.de, m.a), { compilerOptions: opciones, fileName: m.fichero }).outputText);
    let tras;
    try { tras = pasar(`m${n}`); } finally { fs.writeFileSync(js, original); }
    if (!fs.readFileSync(js).equals(original)) { console.log('🔴 dist/ NO quedó restaurado · EXIT=2'); process.exit(2); }
    if (!Object.keys(tras).length) { console.log(`CIEGA · ${etiqueta} · la pasada no devolvió casos`); ciegas++; continue; }
    const caen = Object.entries(tras).filter(([, v]) => v === 'not ok').map(([k]) => k);
    const muere = tras[suyos[0]] === 'not ok';
    if (!muere) vivas++;
    console.log(`${muere ? 'MUERE' : '🔴 VIVE'} · ${etiqueta} · su caso ${muere ? 'cae' : 'NO cae'} · ${caen.length} de ${Object.keys(tras).length} caen`);
    for (const c of caen) console.log(`    · ${c.slice(0, 120)}`);
  }
}
console.log(`POBLACION=${lista.length} mutaciones en ${grupos.length} grupos · vivas=${vivas} · ciegas=${ciegas} · dist restaurado byte a byte · EXIT=${ciegas || vivas ? 2 : 0}`);
process.exit(ciegas || vivas ? 2 : 0);
