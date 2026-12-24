// SCRUM-1535 · mutaciones, una vez. Uso, desde la raíz y con `npm run build` hecho:
//   node docs/master/evidencias/scrum1535/mutaciones.mjs
//
// Aplica ANTES `propuesta-sin-aplicar.diff` (el comentario del esquema y cuatro tests que esperan
// permiso): sin ella la base de scrum1500 está en rojo y una mutación no probaría nada. Al salir lo
// deja todo como estaba, `dist/` incluido. Sale 0 si la base está verde y TODAS las mutaciones caen en
// su caso, 1 si alguna sobrevive, 2 si la base no está verde (no se ha medido nada).
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.resolve(AQUI, '..', '..', '..', '..');
const DIFF = path.join(AQUI, 'propuesta-sin-aplicar.diff');
const leer = (f) => fs.readFileSync(path.join(RAIZ, f), 'utf8');
const escribir = (f, t) => fs.writeFileSync(path.join(RAIZ, f), t);
const opciones = ts.parseJsonConfigFileContent(ts.readConfigFile(path.join(RAIZ, 'tsconfig.json'), ts.sys.readFile).config, ts.sys, RAIZ).options;
const distDe = (f) => f.replace(/^src\//, 'dist/').replace(/\.ts$/, '.js');

const DOM = 'src/modules/jobs/domain/parteTrabajo.ts';
const RUT = 'src/modules/jobs/app/routes/partes.routes.ts';
const T652 = 'tests/scrum652-parte-trabajo.test.mjs';
const T1226 = 'tests/scrum1226-firma-no-baja-el-estado.test.mjs';
const T1194 = 'tests/scrum1194d-trinquete-vocabulario-ofrecido.test.mjs';
const T1500 = 'tests/scrum1500-el-cotejo-contra-el-master.test.mjs';
const LISTA = ["['borrador', 'firmado'] as const", "['borrador', 'firmado', 'facturado'] as const"];
const PRECIOS = ['  if (invoiceId !== null && invoiceId !== undefined) {', '  if (false) {'];
const ESTADO = 'estado: estadoTrasFirmar(parte.estado as EstadoParte),';

const MUTACIONES = [
  { que: 'vuelve `facturado` a ESTADOS_PARTE', f: DOM, de: LISTA[0], a: LISTA[1], t: T652, cae: 'SUELO: el dominio se carga' },
  { que: 'vuelve `facturado` a ESTADOS_PARTE', f: DOM, de: LISTA[0], a: LISTA[1], t: T1194, cae: 'TRINQUETE no sube' },
  { que: 'vuelve `facturado` a ESTADOS_PARTE', f: DOM, de: LISTA[0], a: LISTA[1], t: T1500, cae: 'EL PARADO no es un agujero' },
  { que: 'la factura deja de cerrar los precios', f: DOM, de: PRECIOS[0], a: PRECIOS[1], t: T652, cae: 'los precios se cierran al FACTURAR' },
  { que: 'la factura deja de cerrar los precios', f: DOM, de: PRECIOS[0], a: PRECIOS[1], t: T1226, cae: 'firma el CLIENTE sobre un parte facturado' },
  { que: 'la firma baja el estado', f: DOM, de: "return actual === 'borrador' ? 'firmado' : actual;", a: "return 'borrador';", t: T1226, cae: 'firma el TÉCNICO sobre un parte facturado' },
  { que: 'la firma suelta la factura', f: RUT, de: ESTADO, a: `${ESTADO} invoiceId: null,`, t: T1226, cae: 'firma el CLIENTE sobre un parte facturado' },
  { que: 'la firma del cliente no se guarda', f: RUT, de: '        signatureUrl: signatureData,\n', a: '', t: T1226, cae: 'firma el CLIENTE sobre un parte facturado' },
  { que: 'un par declarado que no existe', f: T1194, de: "{ par: 'PATCH /admin/partes/:id · ESTADOS_PARTE", a: "{ par: 'xPATCH /admin/partes/:id · ESTADOS_PARTE", t: T1194, cae: 'TRINQUETE no baja en silencio' },
];

function correr(t) {
  const r = spawnSync(process.execPath, ['--test', '--test-reporter=tap', t], { cwd: RAIZ, encoding: 'utf8' });
  const pasan = Number(/^# pass (\d+)$/m.exec(r.stdout)?.[1] ?? 0);
  return { pasan, caidos: r.stdout.split('\n').filter((l) => /^not ok /.test(l)) };
}
function conMutacion(m) {
  const antes = leer(m.f);
  if (!antes.includes(m.de)) return { error: 'la mutación no se aplica: no encuentro el texto' };
  const enDist = m.f.startsWith('src/') ? distDe(m.f) : null;
  const distAntes = enDist ? leer(enDist) : null;
  try {
    const mutado = antes.split(m.de).join(m.a);
    escribir(m.f, mutado);
    if (enDist) escribir(enDist, ts.transpileModule(mutado, { compilerOptions: opciones, fileName: m.f }).outputText);
    return correr(m.t);
  } finally {
    escribir(m.f, antes);
    if (enDist) escribir(enDist, distAntes);
  }
}

let codigo = 0;
execFileSync('git', ['apply', DIFF], { cwd: RAIZ });
try {
  // Las del catálogo de scrum1500, leídas de su propio fichero: prueban el mecanismo de la excepción.
  const src = ts.createSourceFile('t.mjs', leer(T1500), ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
  let lista = null;
  src.forEachChild(function ver(n) {
    if (ts.isVariableDeclaration(n) && n.name.getText() === 'MUTACIONES_QUE_ME_TUMBAN') lista = n.initializer;
    n.forEachChild(ver);
  });
  for (const o of lista.elements) {
    const c = Object.fromEntries(o.properties.map((p) => [p.name.getText(), p.initializer.text]));
    MUTACIONES.push({ que: `catálogo: ${c.de.slice(0, 48)}…`, f: c.fichero, de: c.de, a: c.a, t: T1500, cae: c.cae });
  }
  for (const t of [T652, T1226, T1194, T1500]) {
    const b = correr(t);
    console.log(`BASE  ${t}: ${b.pasan} pasan, ${b.caidos.length} caen`);
    if (b.caidos.length || !b.pasan) codigo = 2;
  }
  if (codigo === 0) {
    let muertas = 0;
    for (const m of MUTACIONES) {
      const r = conMutacion(m);
      const bien = !r.error && r.caidos.some((l) => l.includes(m.cae));
      if (bien) muertas += 1; else codigo = 1;
      console.log(`${bien ? 'CAE  ' : 'VIVE '} ${m.que} → «${m.cae}»${r.error ? ` · ${r.error}` : ` · ${r.caidos.length} rojos`}`);
    }
    console.log(`${muertas} de ${MUTACIONES.length} mutaciones caen en su caso`);
  }
} finally {
  execFileSync('git', ['apply', '-R', DIFF], { cwd: RAIZ });
}
console.log(`EXIT=${codigo}`);
process.exit(codigo);
