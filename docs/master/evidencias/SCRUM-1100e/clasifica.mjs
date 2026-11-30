// SCRUM-1100e · clasifica.mjs <runs.json> <carpeta de logs> <salida.json> | --control | --uno <log>
// Solo LECTURA. Clasifica CADA veredicto sin juzgar (no cada run) por lo que imprime scripts/meta-guard-mutaciones.mjs:
// las clases de S3 (SCRUM-1100 c.18372) más las de 1498e. El veredicto sale de las líneas de STDOUT ancladas
// («  ? guard · CIEGO», «  ☠ guard · FICHERO MUERTO», «  ✖ guard · MUDO»); el MOTIVO, de «  · guard · …» del stderr, que
// se intercala con el stdout (cicatrices J3 del 8 y del 27-oct): por eso se cuadra uno contra otro y contra el resumen.
import fs from 'node:fs';
import path from 'node:path';

const sinHora = (l) => l.replace(/^\d{4}-\d\d-\d\dT[\d:.]+Z /, '');

// Las formas de 1100 (pérdida de eventos). Todo lo demás es otra cosa y se nombra.
export const DE_1100 = ['NO APARECE (mutada)', 'FICHERO MUERTO', 'LIMPIA: no llegó'];

export function clasifica(texto) {
  const L = texto.split(/\r?\n/).map(sinHora);
  const v = []; // { guard, clase, detalle }
  const r = { lineas: L.length, codigo: null, resumen: null, corte: 0, ilegibles: 0 };
  const st = { ciegos: 0, muertos: 0, mudos: 0 };
  let m;
  for (let i = 0; i < L.length; i++) {
    const l = L[i];
    if ((m = /^##\[error\]Process completed with exit code (\d+)\./.exec(l)) && r.codigo === null) r.codigo = +m[1];
    if (l.startsWith('🔴 CORTO YO, ANTES DEL TECHO')) r.corte++;
    if ((m = /^🔴 (\d+) DECLARACI/.exec(l))) r.ilegibles += +m[1];
    if ((m = /^vivas (\d+) · mudas (\d+) · ciegas (\d+) · ficheros muertos (\d+)/.exec(l))) r.resumen = { vivas: +m[1], mudas: +m[2], ciegas: +m[3], muertos: +m[4] };
    if (/^ {2}\? \S+ · CIEGO/.test(l)) st.ciegos++;
    if (/^ {2}☠ \S+ · FICHERO MUERTO/.test(l)) st.muertos++;
    if (/^ {2}✖ \S+ · MUDO$/.test(l)) st.mudos++;
    if ((m = /^ {2}· (\S+\.mjs) · (.*)$/.exec(l))) {
      const [, guard, msg] = m;
      const sig = L.slice(i + 1, i + 12).join('\n').split(/\n {2}· /)[0];
      let clase = null;
      if (/NO aparece EN VERDE en la pasada limpia/i.test(msg)) clase = /Ese test CAYÓ en la pasada limpia/.test(msg) ? 'LIMPIA: cayó (sin línea base)' : /Ese test NO LLEGÓ/.test(msg) ? 'LIMPIA: no llegó' : 'LIMPIA: no en verde (texto viejo)';
      else if (/está SALTADO en la pasada limpia/.test(msg)) clase = 'LIMPIA: saltado';
      else if (/no se pudo juzgar si el guard cae/.test(msg)) clase = /NO APARECE en la pasada mutada/.test(sig) ? 'NO APARECE (mutada)' : 'mutada: otra';
      else if (/^EL FICHERO (MURIÓ AL MUTAR|SALIÓ ROJO POR SU RUTA)/.test(msg)) clase = 'FICHERO MUERTO';
      else if (/^el guard NO cayó/.test(msg)) clase = 'MUDO';
      else if (/el ancla no está|la declaración caducó/.test(msg)) clase = 'ancla caducada';
      if (clase) { const t = /«(.+?)» (?:NO aparece|está SALTADO)/.exec(msg) || /rojo: «(.+)»/.exec(msg); const rec = /Recuento(?: de la LIMPIA)?: ([^.]+)\./.exec(`${msg}\n${sig}`); v.push({ guard, clase, test: t ? t[1] : null, recuento: rec ? rec[1] : null }); }
    }
  }
  if (r.corte) v.push({ guard: '(presupuesto)', clase: 'CORTO YO', test: null });
  for (let k = 0; k < r.ilegibles; k++) v.push({ guard: '(declaración)', clase: 'declaración que no se evalúa', test: null });
  const n = (c) => v.filter(c).length;
  const enCiegas = n((x) => !['FICHERO MUERTO', 'MUDO', 'CORTO YO', 'declaración que no se evalúa'].includes(x.clase));
  const cuadra = enCiegas === st.ciegos && n((x) => x.clase === 'FICHERO MUERTO') === st.muertos && n((x) => x.clase === 'MUDO') === st.mudos
    && (!r.resumen || (r.resumen.mudas === st.mudos && r.resumen.ciegas === st.ciegos + (r.corte ? 1 : 0)));
  return { ...r, stdout: st, veredictos: v, cuadra };
}

const args = process.argv.slice(2);
if (args[0] === '--control') {
  const t = (...ls) => ls.map((l) => `2026-11-30T00:00:00.0000000Z ${l}`).join('\n');
  const fin = (vi, mu, ci, fm) => [`vivas ${vi} · mudas ${mu} · ciegas ${ci} · ficheros muertos ${fm} · x`, '##[error]Process completed with exit code 2.'];
  const casos = [
    ['NO APARECE (mutada)', t('  ? a.test.mjs · CIEGO', '🔴 CIEGO:', '  · a.test.mjs · no se pudo juzgar si el guard cae. Test que debía ponerse rojo: «t»', 'coste por guard: intercalado', '    → en la pasada MUTADA ese test: NO APARECE en la pasada mutada (evento perdido). Recuento: 9 pasados · 7 caídos · 0 saltados.', ...fin(1, 0, 1, 0))],
    ['FICHERO MUERTO', t('  ☠ b.test.mjs · FICHERO MUERTO', '  · b.test.mjs · EL FICHERO SALIÓ ROJO POR SU RUTA y el test declarado —«t»—', ...fin(1, 0, 0, 1))],
    ['LIMPIA: no llegó', t('  ? c.test.mjs · CIEGO', '  · c.test.mjs · el test «t» NO aparece EN VERDE en la pasada limpia, así que no se ha mutado nada. Ese test NO LLEGÓ: ni pasó', ...fin(1, 0, 1, 0))],
    ['LIMPIA: cayó (sin línea base)', t('  ? d.test.mjs · CIEGO', '  · d.test.mjs · el test «t» NO aparece EN VERDE en la pasada limpia. Ese test CAYÓ en la pasada limpia: ya falla', ...fin(1, 0, 1, 0))],
    ['LIMPIA: saltado', t('  ? e.test.mjs · CIEGO', '  · e.test.mjs · el test «t» está SALTADO en la pasada limpia', ...fin(1, 0, 1, 0))],
    ['MUDO', t('  ✔ z.test.mjs · 🔴 CONTROL: un CIEGO en el nombre', '  ✖ f.test.mjs · MUDO', '  · f.test.mjs · el guard NO cayó. Test que debía ponerse rojo: «t»', ...fin(1, 1, 0, 0))],
    ['CORTO YO', t('🔴 CORTO YO, ANTES DEL TECHO: llevo 1696 s', ...fin(1, 0, 1, 0))],
    ['declaración que no se evalúa', t('🔴 1 DECLARACIÓN(ES) QUE NO PUEDO EVALUAR.', '##[error]Process completed with exit code 2.')],
  ];
  let mal = 0;
  for (const [esp, log] of casos) {
    const a = clasifica(log); const b = clasifica(log.split('\n').map((l) => l.replace(/(✖|\?|☠|🔴|  · \S+\.mjs|vivas).*/u, 'nada')).join('\n'));
    const ok = a.veredictos.length === 1 && a.veredictos[0].clase === esp && a.cuadra && b.veredictos.length === 0;
    if (!ok) mal++;
    console.log(`  control «${esp}»: ${a.veredictos.map((x) => x.clase).join('+') || '(nada)'} · cuadra ${a.cuadra} · sin marcas → ${b.veredictos.length} · ${ok ? 'OK' : 'MAL'}`);
  }
  console.log(`CONTROL SEMBRADO: ${casos.length - mal} de ${casos.length}`);
  process.exit(mal ? 1 : 0);
}
if (args[0] === '--uno') {
  for (const f of args.slice(1)) { const a = clasifica(fs.readFileSync(f, 'utf8')); const c = {}; for (const x of a.veredictos) { const k = `${x.clase} · ${x.guard}`; c[k] = (c[k] || 0) + 1; } console.log(path.basename(f), 'líneas', a.lineas, '· vivas', a.resumen && a.resumen.vivas, '·', Object.keys(c).length ? JSON.stringify(c) : 'ninguna', '· cuadra', a.cuadra); }
  process.exit(0);
}

const [runsJson, dir, salida] = args;
const { filas } = JSON.parse(fs.readFileSync(runsJson, 'utf8'));
const out = [];
for (const f of filas) for (const n of [1, 2, 3]) for (const j of f.partes[n]) {
  if (j.fin !== 'failure') continue;
  const p = path.join(dir, `${j.id}.log`);
  const t = fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : '';
  const ob = f.obligatorio.filter((o) => o.intento === j.intento).map((o) => o.fin).join('/') || '(sin)';
  out.push({ run: f.run, job: j.id, parte: n, intento: j.intento, evento: f.evento, rama: f.rama, sha: f.sha.slice(0, 9), creado: f.creado, obligatorio: ob, bytes: Buffer.byteLength(t), ...clasifica(t) });
}
fs.writeFileSync(salida, JSON.stringify(out, null, 1));
const cu = (arr, k) => { const c = {}; for (const x of arr) { const q = k(x); c[q] = (c[q] || 0) + 1; } return Object.entries(c).sort((a, b) => b[1] - a[1]); };
console.log(`partes rojas ${out.length} (por parte: ${[1, 2, 3].map((n) => out.filter((o) => o.parte === n).length).join('/')}) · logs vacíos ${out.filter((o) => !o.bytes).length} · cuadra ${out.filter((o) => o.cuadra).length} · sin ninguna clase ${out.filter((o) => !o.veredictos.length).length}`);
const vs = out.flatMap((o) => o.veredictos.map((x) => ({ ...x, o })));
console.log(`veredictos sin juzgar: ${vs.length}`);
for (const [k, n] of cu(vs, (x) => x.clase)) { const jobs = new Set(vs.filter((x) => x.clase === k).map((x) => x.o.job)).size; console.log(`  ${String(n).padStart(3)} veredictos · ${String(jobs).padStart(2)} jobs · ${k}${DE_1100.includes(k) ? '   ← forma de 1100' : ''}`); }
console.log('jobs con DOS clases:', out.filter((o) => new Set(o.veredictos.map((x) => x.clase)).size > 1).map((o) => o.job).join(' ') || 'ninguno');
console.log('por fichero · clase · jobs · ramas · obligatorio del mismo intento');
for (const [k] of cu(vs, (x) => `${x.guard} · ${x.clase}`)) { const g = vs.filter((x) => `${x.guard} · ${x.clase}` === k); const jobs = new Set(g.map((x) => x.o.job)); console.log(`  ${k} · ${jobs.size} · ${[...new Set(g.map((x) => x.o.rama))].length} · ${JSON.stringify(Object.fromEntries(cu([...jobs].map((j) => g.find((x) => x.o.job === j)), (x) => x.o.obligatorio)))}`); }
// El job de veredicto: rojo CON parte roja, o rojo sin ella (una parte cancelada no entrega su recuento).
const vf = filas.flatMap((f) => f.veredicto.filter((v) => v.fin === 'failure').map((v) => ({ f, v })));
const partesDe = ({ f, v }) => [1, 2, 3].flatMap((n) => f.partes[n].filter((j) => j.intento === v.intento).map((j) => j.fin)).sort().join('+');
console.log('veredicto en failure:', vf.length, JSON.stringify(Object.fromEntries(cu(vf, partesDe))));
