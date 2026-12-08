// Mutaciones de SCRUM-1894 sobre dist/ (revisión J3, SCRUM-1894b). Fuera del árbol. Restaura siempre.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
const ARBOL = process.argv[2];
const TEST = 'tests/scrum1894-codigo-al-correo.test.mjs';
const { MUTACIONES_QUE_ME_TUMBAN } = await import('file:///' + path.join(ARBOL, TEST).replace(/\\/g, '/'));
const muts = MUTACIONES_QUE_ME_TUMBAN.map((m) => ({ ...m, dist: m.fichero.replace(/^src\//, 'dist/').replace(/\.ts$/, '.js') }));
muts.push({ dist: 'dist/modules/auth/domain/auth.service.js', de: '<strong>${codigoParaLeer(codigoDelEnlace(token))}</strong>', a: '<strong></strong>', cae: '(5ª, fuera del catálogo) correo sin código' });
muts.push({ dist: 'dist/modules/auth/app/routes/auth.routes.js', de: 'if ((0, rateLimit_1.hitRateLimit)(`codigo-por-correo:${email}`, INTENTOS_DE_CODIGO_POR_CORREO, VENTANA_DEL_CODIGO_MS)) {', a: 'if (false) {', cae: 'el tope POR CORREO salta' });
const env = { ...process.env }; delete env.NODE_TEST_CONTEXT; delete env.NODE_OPTIONS; delete env.FORCE_COLOR;
function correr() {
  const r = spawnSync(process.execPath, ['--test', '--test-force-exit', '--test-reporter=tap', TEST], { cwd: ARBOL, env, encoding: 'utf8', timeout: 120000 });
  const t = r.stdout || '';
  const n = (k) => Number((t.match(new RegExp(`^# ${k} (\\d+)`, 'm')) || [])[1] ?? NaN);
  const caidos = [...t.matchAll(/^not ok \d+ - (.*)$/gm)].map((x) => x[1].slice(0, 70));
  return { tests: n('tests'), pass: n('pass'), fail: n('fail'), salida: r.status, bytes: t.length, caidos };
}
const base = correr();
console.log('BASE', JSON.stringify(base));
for (const m of muts) {
  const f = path.join(ARBOL, m.dist);
  const orig = fs.readFileSync(f, 'utf8');
  const veces = orig.split(m.de).length - 1;
  if (veces !== 1) { console.log('NO-APLICA', veces, m.dist, '|', m.de.slice(0, 60)); continue; }
  try {
    fs.writeFileSync(f, orig.replace(m.de, m.a));
    const r = correr();
    const esperado = r.caidos.some((c) => c.includes(m.cae.replace(/^\(5ª, fuera del catálogo\) /, ''))) ;
    console.log('MUT', JSON.stringify({ cae: m.cae, ...r, caeElNombrado: esperado }));
  } finally { fs.writeFileSync(f, orig); }
}
console.log('RESTAURADO', JSON.stringify(correr()));
