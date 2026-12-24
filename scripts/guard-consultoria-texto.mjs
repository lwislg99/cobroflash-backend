// scripts/guard-consultoria-texto.mjs — SCRUM-2004 ① · ni una palabra fuera de la copia firmada
//
//   node scripts/guard-consultoria-texto.mjs
//   CONSULTORIA_PUBLIC=<otro árbol>/public node scripts/guard-consultoria-texto.mjs   (la rama de otra sesión)
//
// QUÉ MIDE. El texto que ve —o que oye— el visitante de /consultoria, extraído por el NAVEGADOR (el
// parser de verdad, no una expresión regular sobre el fichero) y con el JS de la página ya corrido:
// lo que pinta al cargar, lo que pinta al pulsar cada botón (las zonas Dirección/Oficina/Compras/
// Calle de la maqueta) y lo que pinta al enviar el formulario. Cada bloque de texto se compara con
// la COPIA FIRMADA: la página entera que el fundador mandó publicar
// (`FIRMADA` en `_banco-consultoria.mjs`), extraída con el MISMO extractor y leída del objeto de
// git, no de una copia que el mismo PR pudiera editar.
//
// UN TEXTO NUEVO SE FIRMA ASÍ (y sin tocar este fichero): una ficha en `docs/microcopy/` con la
// ranura `consultoria…` y la firma que el oráculo `tests/_microcopy-aprobada.mjs` cuenta como
// aprobada. Ver `RANURA_DE_CONSULTORIA`. Sin ficha firmada, rojo, y el rojo dice qué palabras son
// las nuevas y dónde salen.
//
// LO QUE NO JUZGA, y por qué. El espaciado entre nodos (la clave de comparación va sin espacios:
// re-maquetar no es reescribir) y el ORDEN de los bloques (mover una sección no cambia lo firmado).
// Partir un bloque en dos vale si cada trozo ya era un nodo firmado; borrar una palabra dentro de
// un nodo NO vale: el nodo deja de ser el firmado.
//
// SUELO Y CONTROL. Si la copia firmada no se puede leer de git, o su extracción no trae sus dos anclas (el
// titular y una lectura de la maqueta, que sólo existe tras pulsar), NO SUPE MEDIR. Y antes de
// juzgar se siembra un párrafo sin firma en la página actual: si el extractor no lo ve o el juez no
// lo denuncia, NO SUPE MEDIR. Salidas: 0 · 1 hallazgo · 2 no supe medir · 3 no arranca · 4 sin servidor.
import path from 'node:path';
import { createRequire } from 'node:module';
import { lanzarNavegador } from './_navegador.mjs';
import { veredictoDe } from './_hallazgos-y-ciegos.mjs';
import {
  RAIZ, FIRMADA, ARGS_WEBGL, publicoDe, leerFirmada, servir, abrir, extraerTodo, extraerEnPagina,
  firmadasDe, fichasDeConsultoria, juzgarTexto, vocabularioDe, claveDe,
} from './_banco-consultoria.mjs';
import { aprobacionesDeMicrocopy } from '../tests/_microcopy-aprobada.mjs';

// El catálogo del meta-guard (SCRUM-1798c): cada mutación tiene que hacer salir 1 a este guard con una
// línea que diga `cae`. Las corre también, sobre una COPIA, docs/master/evidencias/SCRUM-2004/mutar.mjs.
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // una palabra cambiada en un titular
    fichero: 'public/consultoria/index.html',
    de: '<h2>Cinco pasos, de mirar',
    a: '<h2>Seis pasos, de mirar',
    cae: 'sin firma: «Seis pasos, de mirar',
  },
  {
    // un «No» borrado dentro de un nodo
    fichero: 'public/consultoria/index.html',
    de: '<p class="p">No empezamos por la tecnología:',
    a: '<p class="p">Empezamos por la tecnología:',
    cae: 'sin firma: «Empezamos por la tecnología',
  },
  {
    // lo que pinta el JS al elegir «Compras»
    fichero: 'public/consultoria/consultoria.js',
    de: 'antes: \'tickets perdidos ·',
    a: 'antes: \'tickets extraviados ·',
    cae: 'sin firma: «tickets extraviados',
  },
  {
    // el botón de una demo después de pulsarlo
    fichero: 'public/consultoria/casos.js',
    de: 'b.textContent = \'Leer otra vez\'',
    a: 'b.textContent = \'Releer ahora\'',
    cae: 'sin firma: «Releer ahora»',
  },
  {
    // un aria-label
    fichero: 'public/consultoria/index.html',
    de: '<nav aria-label="Secciones">',
    a: '<nav aria-label="Apartados">',
    cae: 'sin firma: «Apartados»',
  },
  {
    // aviso del formulario: datos no válidos
    fichero: 'public/consultoria/consultoria.js',
    de: 'Revisa el formulario: falta algún dato',
    a: 'Repasa el formulario: falta algún dato',
    cae: 'sin firma: «Repasa el formulario',
  },
  {
    // aviso del formulario: recibido
    fichero: 'public/consultoria/consultoria.js',
    de: '\'Recibido. Te escribimos o te llamamos',
    a: '\'Recibido. Te contestamos hoy mismo o te llamamos',
    cae: 'sin firma: «Recibido. Te contestamos hoy',
  },
  {
    // aviso del formulario: no entregado (500)
    fichero: 'public/consultoria/consultoria.js',
    de: '\'No hemos podido recibir tu caso ahora mismo.',
    a: '\'No hemos sabido recibir tu caso ahora mismo.',
    cae: 'sin firma: «No hemos sabido recibir',
  },
];

const puppeteer = createRequire(path.join(RAIZ, 'package.json'))('puppeteer-core');

/** La copia firmada da 607 bloques y 30 atributos (24-dic-2026). Con los botones de las demos sin pulsar daba 415: el suelo queda por encima. */
const SUELO_UNIDADES = 500;
/** Dos anclas de la copia firmada: el titular, y una lectura que la maqueta SÓLO pinta al pulsar su zona. */
const ANCLAS = Object.freeze(['Consultoría de automatización con IA', 'presupuesto escrito 2 veces · firmas perseguidas por teléfono · ']);
const CENTINELA = 'Centinela del guard de texto sin firma registrada';

const hallazgos = [];
const ciegos = [];
const publico = publicoDe();

function cerrar(nav) {
  const v = veredictoDe({ hallazgos, ciegos });
  console.log(v.linea);
  return (nav ? nav.close().catch(() => {}) : Promise.resolve()).then(() => process.exit(v.codigo));
}

console.log('SCRUM-2004 ① · texto de /consultoria contra la copia firmada');
console.log(`  página medida: ${publico}${path.sep}consultoria`);
console.log(`  copia firmada: ${FIRMADA.commit} (${FIRMADA.firma})`);

const firmada = leerFirmada();
if (!firmada.ok) {
  console.log('  ⬜ NO SUPE MEDIR: sin la copia firmada no hay contra qué comparar — ' + firmada.motivo);
  ciegos.push('copia firmada ilegible');
  await cerrar(null);
}

let fichas;
try {
  fichas = fichasDeConsultoria(aprobacionesDeMicrocopy());
} catch (e) {
  console.log('  ⬜ NO SUPE MEDIR: el registro de firmas no se pudo leer — ' + e.message);
  ciegos.push('registro de firmas');
  await cerrar(null);
}
console.log(`  fichas de docs/microcopy con ranura consultoria…: ${fichas.fichas.length}`
  + (fichas.fichas.length ? ' → ' + fichas.fichas.map((f) => `${f.ruta} (${f.aprobada ? 'cuenta' : 'NO cuenta: firma de ' + f.firmante})`).join(' · ') : ''));

const nav = await lanzarNavegador(puppeteer, { args: [...ARGS_WEBGL] });

async function extraer(etiqueta, opciones, comoLeer) {
  const s = await servir(opciones);
  try {
    const { page, red } = await abrir(nav, s.base, { ancho: 390, reduce: true });
    const r = await extraerTodo(page, comoLeer);
    await page.close();
    console.log(`  ${etiqueta}: ${r.unidades.size} bloques · ${r.atributos.size} atributos · ${r.pulsados} botones pulsados · ${r.enviados} formularios enviados`
      + (s.envios.length ? ` · ${s.envios.length} envío(s) al servidor (${s.envios.map((e) => e.metodo + ' ' + e.ruta).join(', ')})` : '')
      + (red.cortados.length ? ` · ${red.cortados.length} petición(es) de terceros cortada(s)` : ''));
    if (r.sinAcabar) { console.log('    ⬜ se llegó al tope de pulsaciones con botones por pulsar: lo que pinten no se ha leído'); ciegos.push('botones sin pulsar · ' + etiqueta); }
    if (r.navego) { console.log(`    ⬜ el envío del formulario NAVEGÓ a ${r.navego}: lo que pinte allí no se ha leído`); ciegos.push('envío que navega · ' + etiqueta); }
    if (r.formularios > 0 && !r.navego && s.envios.length === 0) { console.log('    ⬜ hay formulario y NINGÚN envío llegó al servidor: los avisos de después de enviar no se han leído'); ciegos.push('envío que no llega · ' + etiqueta); }
    return r;
  } finally { await s.cerrar(); }
}

const FALLO = { status: 500, cuerpo: '{"error":"fallo de prueba"}' };
const deFirmada = await extraer('copia firmada (200)', { arbol: firmada.arbol });
const firmadaMal = await extraer('copia firmada (500)', { arbol: firmada.arbol, noGet: FALLO }, { soloFormularios: true });
for (const k of ['unidades', 'atributos']) for (const [c, v] of firmadaMal[k]) if (!deFirmada[k].has(c)) deFirmada[k].set(c, v);
// Las anclas se buscan como bloque O como nodo: «Dirección //» es un nodo dentro del bloque del lector.
const faltan = ANCLAS.filter((a) => !firmadasDe(deFirmada).has(claveDe(a)));
if (deFirmada.unidades.size < SUELO_UNIDADES || faltan.length) {
  console.log(`  ⬜ NO SUPE MEDIR: la extracción de la copia firmada trae ${deFirmada.unidades.size} bloques (suelo ${SUELO_UNIDADES})`
    + (faltan.length ? ` y le faltan sus anclas: ${faltan.map((a) => '«' + a + '»').join(', ')}` : ''));
  ciegos.push('suelo de la copia firmada');
  await cerrar(nav);
}

const firmadas = firmadasDe(deFirmada);
for (const k of fichas.porClave.keys()) firmadas.add(k);
const vocabulario = vocabularioDe(deFirmada);

// La página actual, dos veces: con el servidor del formulario contestando bien y contestando mal.
const bien = await extraer('actual (el servidor contesta 200)', {});
const mal = await extraer('actual (el servidor contesta 500)', { noGet: FALLO }, { soloFormularios: true });
const unidades = new Map([...bien.unidades, ...mal.unidades]);
const atributos = new Map([...bien.atributos, ...mal.atributos]);

// CONTROL: un párrafo sin firma sembrado en la página actual TIENE que verse y denunciarse.
{
  const s = await servir({});
  try {
    const { page } = await abrir(nav, s.base, { ancho: 390, reduce: true });
    await page.evaluate((t) => { const p = document.createElement('p'); p.textContent = t; document.body.appendChild(p); }, CENTINELA);
    const r = await page.evaluate(extraerEnPagina);
    await page.close();
    const visto = r.unidades.some((u) => claveDe(u.texto) === claveDe(CENTINELA));
    const denunciado = juzgarTexto({ firmadas, unidades: r.unidades, atributos: [] }).some((h) => claveDe(h.texto) === claveDe(CENTINELA));
    if (!visto || !denunciado) {
      console.log(`  ⬜ NO SUPE MEDIR: el control sembrado ${!visto ? 'no lo ve el extractor' : 'no lo denuncia el juez'}`);
      ciegos.push('control sembrado');
    } else console.log('  control: un párrafo sin firma sembrado en la página SE VE y SE DENUNCIA ✔');
  } finally { await s.cerrar(); }
}

const lista = juzgarTexto({ firmadas, vocabulario, unidades: [...unidades.values()], atributos: [...atributos.values()] });
console.log(`  población juzgada: ${unidades.size} bloques y ${atributos.size} atributos de la página actual, contra ${firmadas.size} claves firmadas (${firmadas.size - fichas.porClave.size} de la copia firmada + ${fichas.porClave.size} de fichas)`);
if (lista.length === 0) console.log('  ✔ ni una palabra fuera de la copia firmada');
for (const h of lista) {
  console.log(`  🔴 ${h.tipo === 'atributo' ? 'ATRIBUTO ' + h.donde : 'TEXTO' + (h.cuando ? ' (' + h.cuando + ')' : '')} sin firma: «${h.texto.slice(0, 160)}»`);
  if (h.sinFirma.length && h.sinFirma[0] !== h.texto) console.log(`      trozos sin firma: ${h.sinFirma.map((t) => '«' + t.slice(0, 80) + '»').join(' · ')}`);
  if (h.palabrasNuevas.length) console.log(`      palabras que la copia firmada no tenía: ${h.palabrasNuevas.slice(0, 20).join(', ')}`);
  hallazgos.push(h.texto);
}
if (lista.length) console.log('  → se firma con una ficha docs/microcopy/AAAA-MM-DD-SCRUM-<n>-consultoria-<ranura>.md (ver RANURA_DE_CONSULTORIA)');
await cerrar(nav);
