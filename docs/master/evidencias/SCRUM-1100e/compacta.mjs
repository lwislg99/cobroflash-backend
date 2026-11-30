// SCRUM-1100e · compacta.mjs <runs-full.json> <runs.json> — la misma estructura sin horas ni nombres, para que quepa en git.
import fs from 'node:fs';
const [a, b] = process.argv.slice(2);
const d = JSON.parse(fs.readFileSync(a, 'utf8'));
const c = (j) => ({ id: j.id, intento: j.intento, fin: j.fin, ...(j.fin ? {} : { estado: j.estado }), ...(j.pasoMalo.length ? { pasoMalo: j.pasoMalo } : {}), ...(j.fin === "cancelled" ? { ini: j.ini, acaba: j.acaba, pasos: j.pasos } : {}) });
const filas = d.filas.map((f) => ({ run: f.run, evento: f.evento, rama: f.rama, sha: f.sha.slice(0, 9), creado: f.creado, fin: f.fin, estado: f.estado, intentos: f.intentos, nJobs: f.nJobs, inventado: f.inventado,
  partes: { 1: f.partes[1].map(c), 2: f.partes[2].map(c), 3: f.partes[3].map(c) }, veredicto: f.veredicto.map(c), obligatorio: f.obligatorio.map(c) }));
fs.writeFileSync(b, `{"desde":"${d.desde}","hasta":"${d.hasta}","totalDeclarado":${d.totalDeclarado},"nombres":${JSON.stringify(d.nombres)},"filas":[\n${filas.map((f) => JSON.stringify(f)).join(',\n')}\n]}\n`);
