// SCRUM-2094 (S5) · El examen del importador ANTES y DESPUÉS de ampliarlo, con la misma vara para todos los casos.
// Solo lee y solo mide lo que está en el repo. Lo ciego: scripts/banco-ciego-h6.mjs y scripts/banco-ciego-h7.mjs.
// Uso (con dist/ compilado):  node docs/master/evidencias/SCRUM-2094/medida.mjs      · 0 = medido · 2 = CIEGO
//      --ancla   escribe ampliado/ancla.json con lo medido (solo al crear el lote; después se re-ancla a mano).
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';

const RAIZ = new URL('../../../../', import.meta.url);
const V = await import(new URL('tests/_banco-importador-ampliado.mjs', RAIZ).href);
const VIEJOS = new URL('tests/fixtures/banco-ia-importador/', RAIZ);

// ── Los 17 de antes, sacados del directorio ──
const viejos = [];
for (const f of [...readdirSync(VIEJOS), ...readdirSync(new URL('j/', VIEJOS)).map((x) => `j/${x}`)].filter((x) => /holdout.*\.mjs$/.test(x)).sort()) {
  const m = await import(new URL(f, VIEJOS).href);
  const xlsx = new URL(f.replace('.mjs', '.xlsx'), VIEJOS);
  const bytes = existsSync(xlsx) ? readFileSync(xlsx) : Buffer.from(m.H_CSV, 'utf8');
  viejos.push({ id: f.replace('.mjs', ''), ...(await V.pasaCaso({ tipo: 'clientes', esperado: m.H_ESPERADO, bytes })).cifras, respuestas: m.H_ESPERADO.length, tipo: 'clientes' });
}
// ── Los 13 de ahora ──
const nuevos = [];
for (const id of V.CASOS_VISIBLES) { const c = await V.traeCaso(V.DIR_AMPLIADO, id); nuevos.push({ id, tipo: c.tipo, control: c.control, sha256: c.sha256, shaFichero: c.shaFichero, respuestas: c.esperado.length, ...(await V.pasaCaso(c)).cifras }); }

const suma = (xs, k) => xs.reduce((s, x) => s + x[k], 0);
const pct = (x) => `${(100 * x).toFixed(1)} %`;
console.log('caso | respuestas | sin tocar nada | con una corrección | sobrantes | inventados | entero');
for (const c of nuevos) console.log(`${c.id} | ${c.respuestas} | ${c.ok}/${c.total} | ${c.ok1}/${c.total} | ${c.sobrantes} | ${c.inventados} | ${c.entero ? 'sí' : 'no'}`);
const grupo = (n, xs) => console.log(`${n} | casos ${xs.length} | enteros ${xs.filter((c) => c.entero).length} | nota media por caso ${pct(xs.reduce((s, c) => s + V.notaDe(c), 0) / xs.length)} | con una corrección ${pct(xs.reduce((s, c) => s + V.notaDe({ ...c, ok: c.ok1 }), 0) / xs.length)} | puntos ${suma(xs, 'ok')}/${suma(xs, 'total')} | sobrantes ${suma(xs, 'sobrantes')} | inventados ${suma(xs, 'inventados')}`);
console.log('');
grupo('ANTES (17 del repo)', viejos);
for (const t of ['clientes', 'productos', 'proveedores']) grupo(`nuevos de ${t}`, nuevos.filter((c) => c.tipo === t));
grupo('nuevos, todos', nuevos);
grupo('DESPUÉS (30 del repo)', [...viejos, ...nuevos]);

const fallos = [];
const control = (n, ok, dato) => { console.log(`control · ${ok ? '✔' : '✖'} ${n} · ${dato}`); if (!ok) fallos.push(n); };
console.log('');
control('los 17 de antes dan lo mismo que en SCRUM-2092', suma(viejos, 'ok') === 735 && suma(viejos, 'total') === 840 && viejos.length === 17, `${suma(viejos, 'ok')}/${suma(viejos, 'total')} en ${viejos.length}`);
const limpios = [...nuevos.filter((c) => c.control), viejos.find((c) => c.id === 'j/holdout-j0')];
control('los casos limpios salen enteros', limpios.length === 3 && limpios.every((c) => c?.entero), limpios.map((c) => `${c?.id} ${c?.ok}/${c?.total}`).join(' · '));
if (fallos.length) { console.log('CIEGO · estas cifras no valen. EXIT=2'); process.exit(2); }

if (process.argv.includes('--ancla')) {
  const casos = Object.fromEntries(nuevos.map((c) => [c.id, Object.fromEntries(['sha256', 'shaFichero', 'ok', 'total', 'sobrantes', 'silencio', 'inventados'].map((k) => [k, c[k]]))]));
  const historial = [{ fecha: '2026-12-17', origenMain: '0dc4b99b5c3ba38037e30bfd54133376d00367a0', quien: 'S5 · SCRUM-2094', nota: 'primera ancla: lo medido hoy, sea lo que sea; un caso que no se acierta entra con su cifra, no en rojo' }];
  writeFileSync(new URL('ancla.json', V.DIR_AMPLIADO), `${JSON.stringify({ historial, casos }, null, 2)}\n`);
  console.log('ancla.json escrita');
}
console.log('EXIT=0');
