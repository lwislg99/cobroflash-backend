// SCRUM-2069g · Saca de los logs de las partes del meta-guard cuánto cuesta cada guard, y escribe la tabla con la
// que `parteDelCenso` reparte (`scripts/_pesos-del-meta-guard.mjs`). Uso, desde la raíz:
//   node docs/master/evidencias/SCRUM-2069/pesos-de-los-guards.mjs <carpeta con un .txt por log de parte> [--escribir]
// Los logs, uno por job: gh api repos/<repo>/actions/jobs/<id>/logs --allow-escape-sequences > <carpeta>/<run>-<parte>.txt
// El coste de un guard es lo que va de la última línea del anterior a la última suya (la limpia y sus mutaciones).
import fs from 'node:fs';
import path from 'node:path';

/** Por debajo de esto, el número de mutaciones reparte igual de bien y la tabla crece. */
const DESDE_S = 20;
const carpeta = process.argv[2];
const mediana = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];
const costes = new Map();
const porPasada = [];
let logs = 0;
for (const f of fs.readdirSync(carpeta).filter((x) => x.endsWith('.txt'))) {
  let previo = null;
  const deEste = new Map();
  for (const linea of fs.readFileSync(path.join(carpeta, f), 'utf8').split(/\r?\n/)) {
    const m = /^\uFEFF?(\S+Z) (.*)$/.exec(linea);
    if (!m) continue;
    const t = Date.parse(m[1]);
    if (m[2].startsWith('presupuesto del paso:')) { previo = t; continue; }
    const g = /^ {2}[✔✖?☠] (\S+\.mjs) · (.*)$/.exec(m[2]);
    if (!g || previo === null) continue;
    const c = deEste.get(g[1]) ?? { s: 0, n: 0, cortada: false };
    c.s += (t - previo) / 1000; c.n += 1; c.cortada ||= g[2].includes('la corté yo');
    deEste.set(g[1], c); previo = t;
  }
  if (previo === null) { console.log(`⚠️ ${f}: sin la línea «presupuesto del paso», no cuenta`); continue; }
  logs += 1;
  for (const [guard, c] of deEste) {
    if (c.cortada) continue; // a medias: su coste no es el suyo
    costes.set(guard, [...(costes.get(guard) ?? []), c.s]);
    porPasada.push(c.s / (c.n + 1));
  }
}
if (!logs) { console.error('🔴 CIEGO: ningún log legible'); process.exit(2); }
const caros = [...costes].map(([g, s]) => [g, Math.round(mediana(s))]).filter(([, s]) => s >= DESDE_S).sort((a, b) => (a[0] < b[0] ? -1 : 1));
const pasada = Math.round(mediana(porPasada) * 100) / 100;
console.log(`${logs} logs · ${costes.size} guards medidos · ${caros.length} de ${DESDE_S} s o más · ${pasada} s por pasada (mediana)`);
if (process.argv.includes('--escribir')) {
  fs.writeFileSync('scripts/_pesos-del-meta-guard.mjs', `// SCRUM-2069g · Cuánto cuesta cada guard caro del meta-guard, en segundos de CI. GENERADO, no se edita a mano:
//   docs/master/evidencias/SCRUM-2069/pesos-de-los-guards.mjs <carpeta de logs> --escribir
// Solo decide EN QUÉ PARTE cae cada guard. Una cifra vieja, o un guard que falta, reparte peor; no quita ninguno.
// Medido sobre ${logs} logs de partes; entran los de ${DESDE_S} s o más. Los demás pesan por su número de pasadas.
export const SEGUNDOS_POR_PASADA = ${pasada};
export const SEGUNDOS_DEL_GUARD = {
${caros.map(([g, s]) => `  '${g}': ${s},`).join('\n')}
};
`);
}
