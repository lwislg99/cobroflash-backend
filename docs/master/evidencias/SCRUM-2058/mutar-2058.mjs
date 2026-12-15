// SCRUM-2058 · cada mecanismo del vigía del vigía, visto EN ROJO dentro de su propio test.
// Uso: node docs/master/evidencias/SCRUM-2058/mutar-2058.mjs <raíz del worktree>
// Primero la BASE sin mutar (tiene que salir verde). Luego cada mutación, una a una: se aplica (y se comprueba
// que el patrón estaba UNA vez y que el fichero cambió), se corre el test y se exige que caiga el caso que
// la nombra. El fichero se restaura siempre, byte a byte, y se comprueba al final contra su huella.
// Las mutaciones viven AQUÍ y no en el catálogo del meta-guard, que va justo de tiempo (SCRUM-2058 c.23539).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';

const RAIZ = path.resolve(process.argv[2] || '.');
const TEST = 'tests/scrum2058-vigia-del-vigia.test.mjs';
const MOD = 'scripts/vigia-despliegue-aviso.mjs';
const VV = '.github/workflows/vigia-del-vigia.yml';
const VD = '.github/workflows/vigia-despliegue.yml';

const MUTACIONES = [
  { fichero: MOD, de: 'for (let i = 1; i <= n; i++) {', a: 'for (let i = 1; i <= 1; i++) {',
    cae: 'la API que falla 2 veces contesta al 3.º intento', que: 'sin reintentos' },
  { fichero: MOD, de: "if (!r.ok) { console.error(`gh api · NO CONTESTÓ", a: "if (false) { console.error(`gh api · NO CONTESTÓ",
    cae: 'CLI `api` con un gh que falla 3 veces', que: 'el CLI agotado no da salida 1' },
  { fichero: MOD, de: 'if (ahora - tUltima <= margenH * 3.6e6) {', a: 'if (ahora - tUltima <= 1e15) {',
    cae: 'ejecución vieja (el 14-dic, 13,6 h)', que: 'sin margen: lo viejo pasa por al día' },
  { fichero: MOD, de: 'if (relanzada) {', a: 'if (false) {',
    cae: 'si YA SE RELANZÓ en este hueco', que: 'relanza otra vez en el mismo hueco' },
  { fichero: MOD, de: 'if (base.aviso !== null) {', a: 'if (false) {',
    cae: 'con el aviso YA ABIERTO no se relanza otra vez', que: 'con el aviso abierto, relanza' },
  { fichero: MOD, de: 'if (!lista) return ciego(', a: "if (!lista) return { veredicto: 'al-dia', motivo: '', ...base } || ciego(",
    cae: 'si la API falla, ROJO', que: 'API sin ejecuciones → al día' },
  { fichero: MOD, de: "if (relanzamiento === 'confirmado') {", a: 'if (true) {',
    cae: 'si el relanzamiento falla, Issue y ROJO', que: 'relanzamiento fallido → verde' },
  { fichero: VV, de: 'gh workflow run vigia-despliegue.yml --repo', a: 'gh workflow run "$WORKFLOW" --repo',
    cae: 'un solo `gh workflow run`, con vigia-despliegue.yml LITERAL', que: 'nombre por variable' },
  { fichero: VV, de: 'permissions: {}', a: 'permissions:\n  actions: write',
    cae: '`actions: write` SÓLO en el job `relanzar`', que: 'escritura a nivel de workflow' },
  { fichero: VD, de: 'if ! ISSUES="$(node scripts/vigia-despliegue-aviso.mjs api "repos/$REPO/issues?state=open&per_page=100" --paginate)"; then',
    a: 'if ! ISSUES="$(gh api "repos/$REPO/issues?state=open&per_page=100" --paginate 2>/dev/null)"; then',
    cae: '«Cerrar el aviso» pide los Issues CON reintentos', que: 'vuelve el gh api sin reintento' },
];

const huella = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const correr = () => {
  const env = { ...process.env };
  delete env.FORCE_COLOR;
  const r = spawnSync(process.execPath, ['--test', '--test-reporter=tap', TEST], { cwd: RAIZ, encoding: 'utf8', env });
  const n = (k) => Number(((r.stdout || '').match(new RegExp(`^# ${k} (\\d+)`, 'm')) || [])[1]);
  const caidos = [...(r.stdout || '').matchAll(/^not ok \d+ - (.*)$/gm)].map((x) => x[1]);
  return { pass: n('pass'), fail: n('fail'), caidos };
};

const ficheros = [...new Set(MUTACIONES.map((m) => m.fichero))];
const antes = Object.fromEntries(ficheros.map((f) => [f, huella(path.join(RAIZ, f))]));
console.log(`POBLACIÓN: ${MUTACIONES.length} mutaciones sobre ${ficheros.length} ficheros · test ${TEST}`);
const base = correr();
console.log(`BASE pass=${base.pass} fail=${base.fail}`);
if (!(base.pass > 0) || base.fail !== 0) { console.log('CIEGO: la base no está en verde'); process.exit(2); }

let vivos = 0;
for (const m of MUTACIONES) {
  const f = path.join(RAIZ, m.fichero);
  const orig = fs.readFileSync(f, 'utf8');
  const k = orig.split(m.de).length - 1;
  if (k !== 1) { console.log(`CIEGO «${m.que}»: el patrón aparece ${k} veces en ${m.fichero}`); vivos++; continue; }
  try {
    fs.writeFileSync(f, orig.replace(m.de, m.a));
    if (fs.readFileSync(f, 'utf8') === orig) { console.log(`CIEGO «${m.que}»: la mutación no cambió el fichero`); vivos++; continue; }
    const r = correr();
    const cae = r.caidos.some((t) => t.includes(m.cae));
    if (!cae) vivos++;
    console.log(`${cae ? 'MUERE' : 'VIVE '} «${m.que}» (${m.fichero}): pass=${r.pass} fail=${r.fail} · cae «${m.cae}»: ${cae ? 'sí' : 'NO'}`);
  } finally {
    fs.writeFileSync(f, orig);
  }
}
const restaurados = ficheros.every((f) => huella(path.join(RAIZ, f)) === antes[f]);
console.log(`restaurados byte a byte: ${restaurados ? 'sí' : 'NO'}`);
console.log(`mutaciones=${MUTACIONES.length} vivos=${vivos}`);
const salida = !restaurados ? 2 : vivos ? 1 : 0;
console.log(`EXIT=${salida}`);
process.exit(salida);
