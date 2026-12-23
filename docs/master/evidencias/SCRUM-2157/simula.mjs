// SCRUM-2157 · simula la regla de las tandas con las pasadas REALES de 262 corridas de scrum1405c ④ en el CI
// (pasadas.json, una fila por corrida, del 3 al 23-dic-2026). Semilla fija: da siempre lo mismo.
// Uso: node docs/master/evidencias/SCRUM-2157/simula.mjs
import fs from 'node:fs';
const S = (x) => x.reduce((a, b) => a + b, 0);
const T = JSON.parse(fs.readFileSync(new URL('./pasadas.json', import.meta.url), 'utf8')).sort((a, b) => S(a.sin) - S(b.sin));
const ms = T.map((x) => x.ms).filter(Boolean).sort((a, b) => a - b);
console.log('corridas', T.length, '| rojas', T.filter((x) => x.caso === '✖').length, '| SIN < 50:', T.filter((x) => S(x.sin) < 50).length, '| ms de una tanda: mediana', ms[ms.length >> 1], 'máx', ms.at(-1));
for (const x of T.filter((x) => x.caso === '✖')) console.log('  ✖ job', x.job, 'SIN', JSON.stringify(x.sin), 'CON', JSON.stringify(x.con));
let s = 20261223; const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; }; // semilla fija
const una = (xs) => xs[Math.floor(rnd() * xs.length)];
// Una corrida = tandas de 4 pasadas de runners PARECIDOS (vecinos en SIN total): un runner rápido lo sigue siendo.
function corrida(i, regla, roto) {
  const cerca = T.slice(Math.max(0, i - 6), i + 7); let sin = [...T[i].sin], con = [...(roto ? una(cerca).sin : T[i].con)], n = 1;
  while (S(sin) < regla.min && n < regla.tandas) { sin.push(...una(cerca).sin); con.push(...(roto ? una(cerca).sin : una(cerca).con)); n++; }
  return { rojo: 2 * S(con) > S(sin) || (!roto && Math.max(...con) > 15), n };
}
const N = 4000;
console.log('regla | rojo falso (todos) | rojo falso (13 de SIN más bajo) | módulo roto que SE ESCAPA (todos) | (13 bajos) | tandas de media | máx');
for (const g of [{ min: 0, tandas: 1 }, { min: 30, tandas: 4 }, { min: 50, tandas: 4 }, { min: 50, tandas: 6 }, { min: 80, tandas: 6 }]) {
  const p = (is, roto) => { let r = 0, t = 0, mx = 0, c = 0; for (const i of is) for (let q = 0; q < N / 10; q++) { const x = corrida(i, g, roto); r += x.rojo; t += x.n; mx = Math.max(mx, x.n); c++; } return { r: r / c, t: t / c, mx }; };
  const todos = T.map((_, i) => i), bajos = todos.slice(0, 13); const a = p(todos, false), b = p(bajos, false), c = p(todos, true), d = p(bajos, true);
  const z = (x) => (100 * x).toFixed(2) + ' %'; console.log(`SIN≥${g.min} hasta ${g.tandas} tandas | ${z(a.r)} | ${z(b.r)} | ${z(1 - c.r)} | ${z(1 - d.r)} | ${a.t.toFixed(2)} | ${a.mx}`);
}
