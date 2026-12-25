// SCRUM-2069h · ¿dan lo mismo el fichero entero y el caso solo? Mutación por mutación, con el corredor de verdad.
//
//   node docs/master/evidencias/SCRUM-2069/comparar-entera-y-filtrada.mjs <salida.jsonl FUERA del árbol> [segundos mínimos]
//   node docs/master/evidencias/SCRUM-2069/comparar-entera-y-filtrada.mjs --tabla <salida.jsonl>
//
// Escribe en el árbol (muta y restaura): déjalo quieto mientras corre. Un guard detrás de otro, una línea por guard;
// si se corta, se relanza igual y sigue por donde iba. Se filtra TODO caso cuya limpia valga, aunque aquí no salga a
// cuenta: qué sale a cuenta depende de la máquina, y el veredicto no puede depender de eso.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as M from '../../../../scripts/meta-guard-mutaciones.mjs';
import { SEGUNDOS_DEL_GUARD } from '../../../../scripts/_pesos-del-meta-guard.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const leer = (f) => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) : []);
const s = (ms) => (ms / 1000).toFixed(0);

if (process.argv[2] === '--tabla') {
  const filas = leer(process.argv[3]);
  const suma = (l, f) => l.reduce((n, x) => n + f(x), 0);
  console.log('| guard | peso CI | mutaciones | comparadas | iguales | sin filtro | repetidas enteras | entero | con filtro |\n|---|---|---|---|---|---|---|---|---|');
  for (const f of filas) {
    const c = f.muts.filter((m) => m.filtrada);
    console.log(`| ${f.guard.replace('.test.mjs', '')} | ${f.peso} s | ${f.muts.length} | ${c.length} | ${c.filter((m) => m.entera === m.filtrada).length} | `
      + `${f.muts.length - c.length} | ${c.filter((m) => m.repetida).length} | ${s(f.msEntero)} s | ${s(f.msCorredor)} s |`);
  }
  const todas = filas.flatMap((f) => f.muts.map((m) => ({ guard: f.guard, ...m })));
  const comp = todas.filter((m) => m.filtrada);
  console.log(`\n${filas.length} guards · ${todas.length} mutaciones · ${comp.length} comparadas · ${comp.filter((m) => m.entera !== m.filtrada).length} con veredicto distinto`
    + ` · entero ${s(suma(filas, (f) => f.msEntero))} s · corredor nuevo ${s(suma(filas, (f) => f.msCorredor))} s`);
  for (const m of comp.filter((x) => x.entera !== x.filtrada)) console.log(`DISTINTO · ${m.guard} · ${m.cae} · entera ${m.entera} · filtrada ${m.filtrada}`);
  const motivos = {};
  for (const m of todas.filter((x) => !x.filtrada)) motivos[m.porque] = (motivos[m.porque] || 0) + 1;
  console.log('sin comparar:', JSON.stringify(motivos));
  const raras = todas.filter((m) => m.entera !== 'VIVA');
  console.log(`enteras que no salen VIVA: ${raras.length}`);
  for (const m of raras) console.log(`  ${m.entera} · ${m.guard} · ${m.cae} · ${String(m.motivo).replace(/\s+/g, ' ').slice(0, 260)}`);
  process.exit(0);
}

const [salida, minimo = '20'] = process.argv.slice(2);
if (!salida || !path.relative(RAIZ, path.resolve(salida)).match(/^\.\.|^[A-Za-z]:/)) throw new Error('la salida va FUERA del árbol');
const hechos = new Set(leer(salida).map((f) => f.guard));
const cola = M.censoDeDeclaraciones()
  .filter((c) => c.mutaciones.length && (SEGUNDOS_DEL_GUARD[c.guard] ?? 0) >= Number(minimo))
  .sort((a, b) => SEGUNDOS_DEL_GUARD[b.guard] - SEGUNDOS_DEL_GUARD[a.guard]);
console.log(`${cola.length} guards de ${minimo} s o más · ${cola.filter((c) => hechos.has(c.guard)).length} ya hechos`);
const veredicto = (r) => (r.ok ? 'VIVA' : r.muerto ? 'MUERTO' : r.mudo ? 'MUDA' : 'CIEGA');
const cronometrar = async (f) => { const t = Date.now(); const r = await f(); return { r, ms: Date.now() - t }; };

for (const { guard, mutaciones } of cola) {
  if (hechos.has(guard)) continue;
  const base = await cronometrar(() => M.correr(guard));
  const limpia = base.r;
  const plan = M.planDeFiltros({ guard, limpia, mutaciones }); // lo que el corredor haría en esta máquina
  const fichas = new Map(); // nombre → { vale, porque, ms }
  let msEntero = base.ms;
  let msCorredor = base.ms;
  const muts = [];
  for (const mut of mutaciones) {
    const entera = await cronometrar(() => M.aplicarUna(mut, guard, { ...limpia, filtros: undefined }));
    msEntero += entera.ms;
    const fila = { cae: mut.cae, fichero: mut.fichero, entera: veredicto(entera.r), motivo: entera.r.ciego || entera.r.mudo || entera.r.muerto };
    const nombre = M.casoNombrado(limpia, mut.cae);
    let ficha = nombre ? fichas.get(nombre) : { vale: false, porque: 'su `cae` no nombra un caso único en verde' };
    if (!ficha) {
      const c = await cronometrar(() => M.correr(guard, null, { soloEste: nombre }));
      const vale = M.limpiaDelCasoVale(c.r, nombre);
      ficha = { vale, ms: c.ms, porque: vale ? null : 'su limpia sola no vale', caros: c.r.duracionMs >= limpia.duracionMs * 0.9 };
      fichas.set(nombre, ficha);
      if (plan.has(mut.cae)) msCorredor += c.ms;
    }
    if (ficha.vale) {
      const filtros = new Map([[mut.cae, { nombre, veces: 1, vale: true }]]);
      const f = await cronometrar(() => M.aplicarUna(mut, guard, { ...limpia, filtros }));
      fila.filtrada = veredicto(f.r);
      fila.repetida = f.r.ok ? !f.r.tras.soloSuCaso : true;
      fila.usaria = plan.has(mut.cae) && !ficha.caros;
      msCorredor += fila.usaria ? f.ms : entera.ms;
    } else { fila.porque = ficha.porque; msCorredor += entera.ms; }
    muts.push(fila);
  }
  fs.appendFileSync(salida, `${JSON.stringify({ guard, peso: SEGUNDOS_DEL_GUARD[guard], msEntero, msCorredor, muts })}\n`);
  const distintas = muts.filter((m) => m.filtrada && m.filtrada !== m.entera).length;
  console.log(`${new Date().toISOString()} ${guard} · ${muts.length} mut · ${muts.filter((m) => m.filtrada).length} comparadas · ${distintas} distintas · ${s(msEntero)} → ${s(msCorredor)} s`);
}
