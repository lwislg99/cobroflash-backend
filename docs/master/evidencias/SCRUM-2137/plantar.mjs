// SCRUM-2137 · Planta los rojos REALES del 23-dic (los ficheros tal como estaban en el SHA que cayó), corre el
// pre-push entero y devuelve cada fichero como estaba. Varios casos juntos: separados por coma.
//   node docs/master/evidencias/SCRUM-2137/plantar.mjs 262 719 262,719,836      (desde la raíz del árbol)
// Con --suelto corre sólo el guard del caso, no el pre-push.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const R = process.cwd();
const CASOS = {
  // PR #3820, run 51282749542: el teléfono 600000000 en un test nuevo.
  262: { guard: 'tests/scrum262-telefonos-de-prueba.test.mjs', sha: '4f5760166f7db02eb170f130ed3c69c3a27af35c',
    ficheros: ['tests/scrum1695-pantalla-albaran-de-este-parte.test.mjs'] },
  // PR #3822, run 51286533291: scrum428 tocado sin renovar el veredicto de mudez.
  719: { guard: 'tests/scrum719-el-suelo-de-los-doce.test.mjs', sha: '949e0862eab92ea3a79441fa0d055ae8d6c8f1d0',
    ficheros: ['tests/scrum428-terminado-sin-cobrar.test.mjs', 'tests/_veredicto-mudez.json'] },
  // PR #3820, run 51282749542: el ancla ④ de scrum1780 caducada.
  836: { guard: 'tests/scrum836-ancla-de-mutacion-viva.test.mjs', sha: '4f5760166f7db02eb170f130ed3c69c3a27af35c',
    ficheros: ['public/dashboard/js/parteDetailView.js', 'tests/scrum1780-boton-nueva-factura.test.mjs'] },
};

const args = process.argv.slice(2);
const suelto = args.includes('--suelto');
const env = { ...process.env };
delete env.FORCE_COLOR; delete env.NODE_OPTIONS; delete env.NODE_TEST_CONTEXT;

for (const juego of args.filter((a) => a !== '--suelto')) {
  const casos = juego.split(',').map((k) => CASOS[k]);
  const antes = new Map();
  let r;
  try {
    for (const { sha, ficheros } of casos) for (const f of ficheros) {
      const v = spawnSync('git', ['show', `${sha}:${f}`], { cwd: R, maxBuffer: 1 << 28 });
      if (v.status !== 0) throw new Error(`no pude leer ${sha}:${f}`);
      if (!antes.has(f)) antes.set(f, fs.readFileSync(path.join(R, f)));
      fs.writeFileSync(path.join(R, f), v.stdout);
    }
    const orden = suelto ? ['--test', '--test-reporter=spec', ...casos.map((c) => c.guard)] : ['scripts/pre-push.mjs'];
    r = spawnSync(process.execPath, orden, { cwd: R, encoding: 'utf8', maxBuffer: 1 << 28, env });
  } finally {
    for (const [f, contenido] of antes) fs.writeFileSync(path.join(R, f), contenido);
  }
  const caidos = [...new Set([...r.stdout.matchAll(/test at (tests[\\/][\w.\-]+)/g)].map((m) => path.basename(m[1].replace(/\\/g, '/'))))];
  console.log(`\n== ${juego} · dist ${fs.existsSync(path.join(R, 'dist')) ? 'SÍ' : 'NO'} · salida ${r.status}${suelto ? '' : `\n  ${r.stdout.trim().split('\n').at(-1)}`}`);
  for (const c of caidos) console.log('  cae ' + c);
  const nombran = r.stdout.split('\n').filter((x) => /→ 600000000|scrum428-\S+ · el fichero|scrum1780-boton\S+ → /.test(x));
  for (const l of [...new Set(nombran.map((x) => x.trim()))].slice(0, 4)) console.log('    | ' + l.slice(0, 170));
}