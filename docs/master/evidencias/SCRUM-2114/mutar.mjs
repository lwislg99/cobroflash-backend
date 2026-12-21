// docs/master/evidencias/SCRUM-2114/mutar.mjs — SCRUM-2114 · el rojo de antes y las mutaciones, repetibles.
//
// Uso, desde la raíz de un worktree con el arreglo COMMITEADO y `npm ci` hecho:
//
//     node docs/master/evidencias/SCRUM-2114/mutar.mjs
//
// Cada fila cambia el fuente, compila (`npm run build`: los tests corren contra `dist/`), corre los
// dos tests de abajo y apunta qué casos caen. Después RESTAURA cada fichero y comprueba byte a byte
// que ha quedado como estaba. Al final recompila el árbol limpio. Si no puede restaurar, sale con 3.
//
//   · M0 es el código de `main` antes del arreglo (b661abf29) con los tests nuevos: el ROJO de antes.
//   · M1–M6 quitan UNA pieza del arreglo cada una. La M2 es la que también tumba el caso de la
//     decisión de `scrum590b` (SCRUM-1656 c.23797): sin el móvil en `IDENTIFICADORES`, cae.
//
// No toca ninguna base: los tests usan la base doblada y el banco de vistas.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..');
const BASE = 'b661abf29'; // origin/main antes del arreglo
const R = 'src/modules/system/app/routes/customersAdmin.routes.ts';
const D = 'src/modules/system/domain/identificadoresDuplicados.ts';
const V = 'public/dashboard/js/customersView.js';
const TESTS = ['tests/scrum2114-duplicados-mira-el-movil.test.mjs', 'tests/scrum590b-el-campo-en-la-pantalla.test.mjs'];

const FILAS = [
  { nombre: 'M0 · el código de main (rojo de antes)', deMain: [R, D, V] },
  { nombre: 'M1 · la ruta busca solo en `phone`', fichero: R, de: 'or.push({ phone: forma }, { mobile: forma });', a: 'or.push({ phone: forma });' },
  { nombre: 'M2 · `mobile` fuera de IDENTIFICADORES', fichero: D, de: "  { campo: 'mobile', canon: canonParaComparar }, // SCRUM-2114 · decisión SCRUM-1656 c.23797\n", a: '' },
  { nombre: 'M3 · la ruta no lee `?mobile=`', fichero: R, de: "const mobile = typeof req.query.mobile === 'string' ? req.query.mobile : null;", a: 'const mobile = null;' },
  { nombre: 'M4 · el formulario no manda `mobile`', fichero: V, de: '    if (mobile) params.set("mobile", mobile);\n', a: '' },
  { nombre: 'M5 · salir del móvil no comprueba', fichero: V, de: '    fieldMovil.input.addEventListener("blur", comprobarDuplicados); // SCRUM-2114\n', a: '' },
  { nombre: 'M6 · cambiar el prefijo del móvil no comprueba', fichero: V, de: '    if (fieldPrefijoMovil) fieldPrefijoMovil.addEventListener("change", comprobarDuplicados);\n', a: '' },
];

const abs = (f) => path.join(RAIZ, f);

function compilar() {
  const r = spawnSync('npm', ['run', 'build'], { cwd: RAIZ, shell: true, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`CIEGO: el build salió ${r.status}\n${(r.stdout || '').slice(-2000)}${(r.stderr || '').slice(-2000)}`);
}

function correr() {
  const r = spawnSync(process.execPath, ['--test', '--test-reporter=tap', ...TESTS], { cwd: RAIZ, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  const salida = r.stdout || '';
  const num = (clave) => Number((new RegExp(`^# ${clave} (\\d+)$`, 'm').exec(salida) || [])[1]);
  const caen = [...salida.matchAll(/^not ok \d+ - (.*)$/gm)].map((m) => m[1].trim());
  if (!Number.isFinite(num('tests'))) throw new Error(`CIEGO: la tanda no dio recuento (salida ${r.status})`);
  return { tests: num('tests'), pass: num('pass'), fail: num('fail'), caen };
}

function leerDeMain(f) {
  const r = spawnSync('git', ['show', `${BASE}:${f}`], { cwd: RAIZ, encoding: 'buffer', maxBuffer: 64 * 1024 * 1024 });
  if (r.status !== 0) throw new Error(`CIEGO: no pude leer ${f} de ${BASE}`);
  return r.stdout;
}

let restaurarTodo = () => {};
function aplicar(fila) {
  const cambios = fila.deMain
    ? fila.deMain.map((f) => ({ f, nuevo: leerDeMain(f) }))
    : (() => {
      const texto = fs.readFileSync(abs(fila.fichero), 'utf8');
      const n = texto.split(fila.de).length - 1;
      if (n !== 1) throw new Error(`CIEGO: «${fila.nombre}» encuentra su texto ${n} veces en ${fila.fichero}`);
      return [{ f: fila.fichero, nuevo: Buffer.from(texto.replace(fila.de, fila.a), 'utf8') }];
    })();
  const originales = cambios.map(({ f }) => ({ f, bytes: fs.readFileSync(abs(f)) }));
  restaurarTodo = () => {
    for (const { f, bytes } of originales) {
      fs.writeFileSync(abs(f), bytes);
      if (!fs.readFileSync(abs(f)).equals(bytes)) {
        process.stderr.write(`🔴 NO RESTAURADO: ${f}. Mira el árbol a mano.\n`);
        process.exit(3);
      }
    }
    restaurarTodo = () => {};
  };
  for (const { f, nuevo } of cambios) fs.writeFileSync(abs(f), nuevo);
  return cambios.map(({ f }) => f);
}

process.on('SIGINT', () => { restaurarTodo(); process.exit(130); });

compilar();
const base = correr();
console.log(`BASE (el arreglo, sin mutar) · ${base.tests} tests · ${base.pass} pasan · ${base.fail} fallan`);
if (base.fail !== 0) { console.log(`🔴 la BASE no está verde: ${base.caen.join(' | ')}. Sin base verde las mutaciones no miden nada.`); process.exit(2); }

let vivas = 0;
for (const fila of FILAS) {
  let r;
  try {
    const tocados = aplicar(fila);
    compilar();
    r = correr();
    console.log(`\n${fila.nombre} (${tocados.join(', ')}) · ${r.tests} tests · ${r.pass} pasan · ${r.fail} fallan`);
    for (const c of r.caen) console.log(`   cae: ${c}`);
    if (r.fail === 0) { vivas++; console.log('   🔴 NINGÚN test cae: la mutación sobrevive'); }
  } finally {
    restaurarTodo();
  }
}
compilar();
const fin = correr();
console.log(`\nFINAL (restaurado y recompilado) · ${fin.tests} tests · ${fin.pass} pasan · ${fin.fail} fallan`);
process.exit(vivas === 0 && fin.fail === 0 ? 0 : 1);
