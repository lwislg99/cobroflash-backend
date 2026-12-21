// SCRUM-2124 · ¿la espera a la CONDICIÓN aguanta un servidor lento, y la fija de 30 ms no?
// Uso, desde la raíz y con `dist` compilado:  node docs/master/evidencias/SCRUM-2124/espera-fija-contra-condicion.mjs
// Escribe copias del test en `tests/`, las corre a la vez y las borra. No toca el test ni el producto.
import { readFileSync, writeFileSync, rmSync } from 'node:fs';
import { spawn } from 'node:child_process';

const T = 'tests/scrum2099-importador-avisos-vista-previa.test.mjs';
const base = readFileSync(T, 'utf8').replace(/\r\n/g, '\n');
const cambia = (s, de, a) => {
  if (s.split(de).length !== 2) throw new Error(`CIEGO: «${de}» no sale exactamente una vez`);
  return s.replace(de, () => a);
};
const lento = (s, ms) => cambia(s, 'const r = await responder(url, opts);', `await new Promise((k) => setTimeout(k, ${ms})); const r = await responder(url, opts);`);
const fija = (s) => cambia(s, 'await vistaPintada(body);', 'await new Promise((k) => setTimeout(k, 30));');
const CASOS = [
  ['condicion', base, 0],
  ['fija-30', fija(base), 0],
  ['condicion-servidor-300ms', lento(base, 300), 0],
  ['fija-30-servidor-300ms', lento(fija(base), 300), 4],
  // La vista previa no llega nunca: tiene que caer diciendo NO MEDIDO, no pasar.
  ['condicion-sin-vista', cambia(lento(base, 60000), 'techoMs: 10000', 'techoMs: 500'), 4],
];

const correr = ([nombre, texto, rojos]) => new Promise((fin) => {
  const f = `tests/zz-scrum2124-${nombre}.test.mjs`;
  writeFileSync(f, texto);
  const env = { ...process.env }; delete env.FORCE_COLOR; delete env.NODE_TEST_CONTEXT;
  const h = spawn(process.execPath, ['--test', '--test-force-exit', '--test-reporter=tap', f], { env });
  let out = '';
  h.stdout.on('data', (d) => { out += d; });
  h.on('close', () => {
    rmSync(f);
    const n = (k) => Number((new RegExp(`^# ${k} (\\d+)`, 'm').exec(out) ?? [])[1] ?? NaN);
    const ok = n('tests') === 9 && n('fail') === rojos;
    console.log(`${ok ? 'COMO-SE-ESPERABA' : 'DISTINTO'} · ${nombre} · tests ${n('tests')} · fail ${n('fail')} (se esperaban ${rojos}) · NO MEDIDO: ${/NO MEDIDO/.test(out) ? 'sí' : 'no'}`);
    fin(ok);
  });
});
const r = await Promise.all(CASOS.map(correr));
process.exitCode = r.every(Boolean) ? 0 : 1;