// SCRUM-2092 (S5) · CENSO del examen de la IA de YaQu: qué casos hay EN EL REPO, qué forma tienen y qué sacan hoy.
//
// Solo LEE: exámenes sintéticos de tests/fixtures/banco-ia-importador/, el instrumento de
// tests/_banco-ia-importador.mjs y el registro del cerebro compilado. No escribe ficheros ni sale a la red.
// H6 NO se toca aquí: vive fuera del repo y sus cifras salen solo de scripts/banco-ciego-h6.mjs.
//
// Uso (desde la raíz del árbol, con dist/ compilado):  node docs/master/evidencias/SCRUM-2092/censo.mjs
// Salida: 0 = medido y controles bien · 2 = CIEGO (algún control falla: las cifras no valen).
import { readFileSync, readdirSync } from 'node:fs';

const RAIZ = new URL('../../../../', import.meta.url);
const B = await import(new URL('tests/_banco-ia-importador.mjs', RAIZ).href);
const { leerFichero } = await import(new URL('dist/modules/system/domain/importadorClientes/motor.js', RAIZ).href);
const { REGISTRO_TAREAS } = await import(new URL('dist/core/cerebro/cerebro.js', RAIZ).href);

const fallos = [];
const control = (nombre, ok, dato) => { console.log(`control · ${ok ? '✔' : '✖'} ${nombre} · ${dato}`); if (!ok) fallos.push(nombre); };
const pct = (a, b) => `${((100 * a) / b).toFixed(1)} %`;

// ── 1 · La población sale del DIRECTORIO, no de una lista mía ──
const DIR = new URL('tests/fixtures/banco-ia-importador/', RAIZ);
const ficheros = [
  ...readdirSync(DIR).filter((f) => /^holdout.*\.mjs$/.test(f)),
  ...readdirSync(new URL('j/', DIR)).filter((f) => /^holdout.*\.mjs$/.test(f)).map((f) => `j/${f}`),
].sort();
const cintas = B.cargarCintas().juegos;
const idDe = (f) => f.replace(/^j\/holdout-/, '').replace(/\.mjs$/, '').replace(/^holdout/, 'H').replace(/^j(\d)$/, 'J$1');

const casos = [];
for (const f of ficheros) {
  const mod = await import(new URL(f, DIR).href);
  const xlsx = typeof mod.H_CSV !== 'string';
  const bytes = xlsx ? readFileSync(new URL(f.replace(/\.mjs$/, '.xlsx'), DIR)) : Buffer.from(mod.H_CSV, 'utf8');
  const texto = xlsx ? '' : mod.H_CSV;
  const sep = xlsx ? 'xlsx' : Object.entries({ ';': texto.split(';').length, tab: texto.split('\t').length, ',': texto.split(',').length, '|': texto.split('|').length }).sort((a, b) => b[1] - a[1])[0][0];
  const id = idDe(f);
  const juego = { id, bytes, esperado: mod.H_ESPERADO };
  const cinta = cintas[id] ?? { columnas: [] };
  const tal = await B.medirJuego(juego, 'talCual', cinta);
  const nif = await B.medirJuego(juego, 'nifValido', cinta);
  const tabla = await leerFichero(bytes);
  const nifs = mod.H_ESPERADO.map((e) => e.taxId).filter((t) => t != null);
  casos.push({ id, sep, conCinta: !!cintas[id], filas: tabla.filas.length, ncol: tal.detalle.ncol, clientes: mod.H_ESPERADO.length,
    total: tal.cifras.total, p0: tal.cifras.puntos0, p0nif: nif.cifras.puntos0, p1: tal.cifras.puntos1,
    cinta: cintas[id] ? tal.cifras.puntosCinta : null, sugerencias: tal.cifras.edicionesCinta, sob: tal.cifras.sobrantes0,
    nifs: nifs.length, nifsMal: nifs.filter((t) => !B.nifEsValido(t)).length, causas: tal.detalle.causas0.causas, esperado: mod.H_ESPERADO });
}

// ── 2 · Controles positivos, antes de enseñar nada ──
const suma = (xs, k) => xs.reduce((s, x) => s + x[k], 0);
const sembrado = [...ficheros, 'holdout-sembrado.mjs'].filter((f) => /holdout.*\.mjs$/.test(f)).length;
control('el filtro de ficheros ve uno sembrado', sembrado === ficheros.length + 1, `${ficheros.length} reales, ${sembrado} con el sembrado`);
const perfecta = casos.reduce((s, c) => s + B.corrige(c.esperado, c.esperado).ok, 0);
const vacia = casos.reduce((s, c) => s + B.corrige(c.esperado, []).ok, 0);
control('respuesta perfecta = total y vacía = 0', perfecta === suma(casos, 'total') && vacia === 0, `${perfecta}/${suma(casos, 'total')} y ${vacia}`);
const j0 = casos.find((c) => c.id === 'J0');
control('J0 (fichero limpio) sale entero', !!j0 && j0.p0 === j0.total, j0 ? `${j0.p0}/${j0.total}` : 'no está');
const reg = REGISTRO_TAREAS['importador.mapeo_columnas'];
const h4 = casos.filter((c) => B.JUEGOS_DEL_REGISTRO.includes(c.id));
control('mi cifra de H4 con la cinta = la sellada en el registro', suma(h4, 'cinta') === reg.ultimaMedida.aciertos && suma(h4, 'total') === reg.ultimaMedida.de,
  `${suma(h4, 'cinta')}/${suma(h4, 'total')} y ${reg.ultimaMedida.aciertos}/${reg.ultimaMedida.de}`);

// ── 3 · Caso a caso ──
console.log('\ncaso | separador | filas | columnas | clientes | puntos0 | puntos0 con NIF bien | puntos1 | con la cinta | sugerencias aceptadas | sobrantes | NIF mal/NIF');
for (const c of casos) console.log(`${c.id} | ${c.sep} | ${c.filas} | ${c.ncol} | ${c.clientes} | ${c.p0}/${c.total} | ${c.p0nif}/${c.total} | ${c.p1}/${c.total} | ${c.conCinta ? `${c.cinta}/${c.total}` : '—'} | ${c.conCinta ? c.sugerencias : '—'} | ${c.sob} | ${c.nifsMal}/${c.nifs}`);
const grupo = (nombre, xs) => console.log(`${nombre} | casos ${xs.length} | clientes ${suma(xs, 'clientes')} | puntos0 ${suma(xs, 'p0')}/${suma(xs, 'total')} (${pct(suma(xs, 'p0'), suma(xs, 'total'))}) | con NIF bien ${suma(xs, 'p0nif')}/${suma(xs, 'total')} (${pct(suma(xs, 'p0nif'), suma(xs, 'total'))})`);
console.log('');
grupo('H a H4b (anclados, con cinta)', casos.filter((c) => c.conCinta));
grupo('H5a a H5d (sin ancla)', casos.filter((c) => /^H5/.test(c.id)));
grupo('J0 a J6 (ancla propia)', casos.filter((c) => /^J/.test(c.id)));
grupo('TODO el repo', casos);

// ── 4 · El 88,1 %, por dentro ──
console.log(`\nregistro (H4a+H4b, lo que mira el umbral): sin modelo ${suma(h4, 'p0')}/${suma(h4, 'total')} · aceptando la cinta ${suma(h4, 'cinta')}/${suma(h4, 'total')} · con los NIF bien ${suma(h4, 'p0nif')}/${suma(h4, 'total')} (${pct(suma(h4, 'p0nif'), suma(h4, 'total'))})`);
for (const c of h4) console.log(`   ${c.id} · causas de lo perdido ${JSON.stringify(c.causas)}`);
const conCinta = casos.filter((c) => c.conCinta);
console.log(`lo que aporta el modelo en los ${conCinta.length} juegos con cinta: ${suma(conCinta, 'p0')} → ${suma(conCinta, 'cinta')} de ${suma(conCinta, 'total')} · sugerencias aceptadas ${suma(conCinta, 'sugerencias')}`);

// ── 5 · Campos que se preguntan ──
console.log('\ncampo | clientes que lo traen | clientes que lo traen vacío');
for (const k of B.CAMPOS) { const con = casos.reduce((s, c) => s + c.esperado.filter((e) => e[k] != null).length, 0); console.log(`${k} | ${con} | ${suma(casos, 'clientes') - con}`); }

// ── 6 · Las tareas de IA registradas, y las frases del examen de voz (sin ejecutarlo: llama a una IA de fuera) ──
console.log('\ntarea registrada | métrica | umbral | medida');
for (const [t, d] of Object.entries(REGISTRO_TAREAS)) console.log(`${t} | ${d.metrica} | ${d.umbral} | ${d.ultimaMedida ? `${d.ultimaMedida.aciertos}/${d.ultimaMedida.de} (${d.ultimaMedida.fecha})` : 'ninguna'}`);
const voz = readFileSync(new URL('scripts/voice-eval.mjs', RAIZ), 'utf8');
const frases = (voz.match(/^\s+say: '/gm) ?? []).length;
control('voice-eval: frases = identificadores de caso', frases > 0 && frases === (voz.match(/^\s+id: \d+,/gm) ?? []).length, `${frases} frases`);

if (fallos.length) { console.log(`\nCIEGO · fallan ${fallos.length} controles: estas cifras no valen. EXIT=2`); process.exit(2); }
console.log('\nEXIT=0');
