// SCRUM-2124b · los 8 tests del importador con el servidor LENTO: con la espera fija de 30 ms y con la red en calma.
// Uso, desde la raíz y con `dist` compilado:  node docs/master/evidencias/SCRUM-2124/red-en-calma-contra-espera-fija.mjs
// «vieja» es el test tal como estaba en un commit FIJO; «nueva», el del árbol. Escribe copias en `tests/` y las borra.
import { readFileSync, readdirSync, writeFileSync, rmSync } from 'node:fs';
import { spawn, execFileSync } from 'node:child_process';

const ANTES = '00f54f227e9f2c15e0d37d4e2a9f6a5c091e9460';
const A_LA_VEZ = 4;
// [ticket, casos del fichero, rojos vieja+300 ms, rojos nueva sin respuesta a tiempo al recálculo]
const FICHEROS = [
  ['1136', 5, 1, 2], ['1905b', 16, 5, 11], ['1927', 12, 0, 0], ['1955', 1, 1, 0],
  ['1956c', 2, 0, 0], ['1956k', 5, 1, 3], ['1975', 5, 0, 0], ['2050d', 15, 12, 5],
];
const cambia = (s, de, a) => {
  if (s.split(de).length !== 2) throw new Error(`CIEGO: «${de}» no sale exactamente una vez`);
  return s.replace(de, () => a);
};
const FETCH = 'const fetch = async (url, opts) => {';
const lento = (s) => cambia(s, FETCH, `${FETCH} await new Promise((k) => setTimeout(k, 300));`);
// El recálculo (el /analizar que lleva mapeo) tarda 4 s con el techo en 500 ms; la primera vista previa va normal.
const mudo = (s) => cambia(cambia(s, FETCH, `${FETCH} if (/analizar/.test(url) && /"mapeo"/.test(opts?.body)) await new Promise((k) => setTimeout(k, 4000));`),
  'vuelo.enCalma()', 'vuelo.enCalma({ techoMs: 500 })');

const casos = FICHEROS.flatMap(([n, tests, rojosVieja, rojosMudo]) => {
  const [f, ...mas] = readdirSync('tests').filter((x) => x.startsWith(`scrum${n}-`) && x.endsWith('.test.mjs'));
  if (!f || mas.length) throw new Error(`CIEGO: scrum${n} no casa con un solo fichero`);
  const nueva = readFileSync(`tests/${f}`, 'utf8').replace(/\r\n/g, '\n');
  const vieja = execFileSync('git', ['show', `${ANTES}:tests/${f}`], { encoding: 'utf8' });
  return [
    [`${n}-vieja-300ms`, lento(vieja), tests, rojosVieja],
    [`${n}-nueva-300ms`, lento(nueva), tests, 0],
    [`${n}-nueva-mudo`, mudo(nueva), tests, rojosMudo],
  ];
});

const correr = ([nombre, texto, tests, rojos]) => new Promise((fin) => {
  const f = `tests/zz-scrum2124b-${nombre}.test.mjs`;
  writeFileSync(f, texto);
  const env = { ...process.env }; delete env.FORCE_COLOR; delete env.NODE_TEST_CONTEXT;
  const h = spawn(process.execPath, ['--test', '--test-force-exit', '--test-reporter=tap', f], { env });
  let out = '';
  h.stdout.on('data', (d) => { out += d; });
  h.on('close', () => {
    rmSync(f);
    const n = (k) => Number((new RegExp(`^# ${k} (\\d+)`, 'm').exec(out) ?? [])[1] ?? NaN);
    const ok = n('tests') === tests && n('fail') === rojos;
    console.log(`${ok ? 'COMO-SE-ESPERABA' : 'DISTINTO'} · ${nombre} · tests ${n('tests')} · fail ${n('fail')} (se esperaban ${rojos}) · NO MEDIDO: ${/NO MEDIDO/.test(out) ? 'sí' : 'no'}`);
    fin(ok);
  });
});
const cola = [...casos]; const r = [];
await Promise.all(Array.from({ length: A_LA_VEZ }, async () => { while (cola.length) r.push(await correr(cola.shift())); }));
process.exitCode = r.length === casos.length && r.every(Boolean) ? 0 : 1;
