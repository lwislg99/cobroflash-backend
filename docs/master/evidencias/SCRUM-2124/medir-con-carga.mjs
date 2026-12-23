// SCRUM-2124b · cuántas pasadas caen de cada test del importador con la CPU cargada.
// Uso, desde la raíz y con `dist` compilado:  node docs/master/evidencias/SCRUM-2124/medir-con-carga.mjs <pasadas> [quemadores=32] [tope en minutos=15] [solo: 1136,1975…]
// Los quemadores viven hasta que acaba la última pasada y mueren con este proceso. Una pasada sin recuento es CIEGA.
import { readdirSync } from 'node:fs';
import { spawn } from 'node:child_process';

const PASADAS = Number(process.argv[2]);
const QUEMADORES = Number(process.argv[3] ?? 32);
const TOPE_MS = Number(process.argv[4] ?? 15) * 60000;
if (!(PASADAS > 0) || !(QUEMADORES >= 0) || !(TOPE_MS > 0)) { console.error('uso: medir-con-carga.mjs <pasadas> [quemadores] [tope en minutos]'); process.exit(2); }
const SOLO = process.argv[5]?.split(',');
const FICHEROS = ['1136', '1905b', '1927', '1955', '1956c', '1956k', '1975', '2050d'].filter((n) => !SOLO || SOLO.includes(n)).map((n) => {
  const f = readdirSync('tests').filter((x) => x.startsWith(`scrum${n}-`) && x.endsWith('.test.mjs'));
  if (f.length !== 1) throw new Error(`CIEGO: scrum${n} casa con ${f.length} ficheros`);
  return `tests/${f[0]}`;
});
const env = { ...process.env }; delete env.FORCE_COLOR; delete env.NODE_TEST_CONTEXT;
const quemadores = Array.from({ length: QUEMADORES }, () => spawn(process.execPath, ['-e', `const p=${process.pid};let n=0;for(;;){if(++n%5e7===0){try{process.kill(p,0)}catch{process.exit()}}}`], { stdio: 'ignore' }));
process.on('exit', () => quemadores.forEach((q) => q.kill()));

const pasada = (f) => new Promise((fin) => {
  const h = spawn(process.execPath, ['--test', '--test-force-exit', '--test-reporter=tap', f], { env });
  let out = '';
  h.stdout.on('data', (d) => { out += d; });
  h.on('close', (codigo) => {
    const n = (k) => Number((new RegExp(`^# ${k} (\\d+)`, 'm').exec(out) ?? [])[1] ?? NaN);
    fin({ codigo, tests: n('tests'), fail: n('fail'), caidos: [...out.matchAll(/^not ok \d+ - (.*)$/gm)].map((m) => m[1].trim()) });
  });
});
const t0 = Date.now();
// Los ocho ficheros a la vez; las pasadas de un mismo fichero, en serie.
const filas = await Promise.all(FICHEROS.map(async (f) => {
  const r = [];
  // Vencido el tope no se empieza otra pasada: el denominador que se imprime es el de las que SI acabaron.
  for (let i = 0; i < PASADAS && Date.now() - t0 < TOPE_MS; i++) {
    const x = await pasada(f); r.push(x);
    console.log(`  [${Math.round((Date.now() - t0) / 1000)} s] ${f.slice(6, 17)} pasada ${i + 1}: ${x.codigo === 0 && x.fail === 0 ? 'verde' : 'CAE'} (${x.tests} tests, ${x.fail} caen)`);
  }
  return { f, r };
}));
const vivos = quemadores.filter((q) => q.exitCode === null).length;
let caidas = 0; let ciegas = 0;
for (const { f, r } of filas) {
  const rojas = r.filter((x) => x.fail > 0 || x.codigo !== 0);
  const ciega = r.filter((x) => !(x.tests > 0)).length;
  caidas += rojas.length; ciegas += ciega + (r.length ? 0 : 1);
  console.log(`${rojas.length}/${r.length} caen · ciegas ${ciega} · tests ${[...new Set(r.map((x) => x.tests))].join(',')} · ${f}`);
  const porCaso = {};
  rojas.flatMap((x) => x.caidos).forEach((c) => { porCaso[c] = (porCaso[c] ?? 0) + 1; });
  Object.entries(porCaso).forEach(([c, n]) => console.log(`      ${n}× ${c}`));
}
console.log(`quemadores vivos al acabar: ${vivos}/${QUEMADORES} · ${Math.round((Date.now() - t0) / 1000)} s`);
process.exit(ciegas || vivos !== QUEMADORES ? 2 : caidas ? 1 : 0);