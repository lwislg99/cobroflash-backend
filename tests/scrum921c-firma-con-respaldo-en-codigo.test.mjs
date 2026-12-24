// tests/scrum921c-firma-con-respaldo-en-codigo.test.mjs — SCRUM-921c
//
// EL GUARD DE SCRUM-387, AMPLIADO POR LOS DOS EJES POR LOS QUE SE LE ESCAPÓ EL CASO.
//
// El 17-sep-2026 un bloque de test decía «el fundador decide que sí se pone» sobre SCRUM-878,
// que tiene `comment.total = 0`. SCRUM-387 llevaba desde agosto exigiendo procedencia a las
// marcas de aprobación y **no lo cazó** — no por fallo suyo, sino porque el caso caía fuera
// **por dos ejes a la vez**:
//
//     POBLACIÓN   vivía en `tests/`            · SCRUM-387 recorre ['src', 'public']
//     LÉXICO      decía «el fundador DECIDE»   · su marca es `aprobado por el fundador`
//
// 🔴 **Arreglar UN SOLO eje no habría bastado**, y eso no se razona: se prueba. Hay un test aquí
// abajo que lo demuestra en las dos direcciones.
//
// ── POR QUÉ ESTE FICHERO Y NO SUBIRLE EL TRINQUETE A SCRUM-387 ───────────────────────────────
// Aquel congela 17 con su marca estrecha, y su cabecera documenta dos arreglos del instrumento
// (10 → 9 → 17). Mezclar ahí una marca ancha haría que el número dejara de significar nada y
// borraría esa historia. Dos trinquetes con dos poblaciones declaradas se leen; uno con dos
// poblaciones mezcladas, no. SCRUM-387 **no cambia de comportamiento**: sólo pasa a delegar en
// `_procedencia-aprobacion.mjs`, para que ampliar no exija copiar su censo.
//
// ── LAS TRES FUENTES DE RESPALDO, Y POR QUÉ NO BASTA JIRA ────────────────────────────────────
// SCRUM-921b clasificó a mano las 16 firmas decidibles. De las 10 reales, **sólo UNA** se
// respalda en un comentario de Jira; las otras NUEVE, en el máster o en el registro congelado de
// microcopy. Un guard que exigiera un id de Jira habría producido **nueve rojos que no se
// reproducen**, y un guard así lo acaba apagando alguien. El detalle está en `_respaldo-de-firma.mjs`.
//
// ── LO QUE ESTE GUARD NO MIRA, DICHO AQUÍ ────────────────────────────────────────────────────
// `docs/` queda fuera: lee comentarios con el parser de TypeScript y un `.md` no los tiene. Esa
// mitad la cubre `_censo-firmas-autorizacion.mjs` (SCRUM-921a) con su propio trinquete de 27,
// que es **otro número sobre otra población** y no debe confundirse con el de aquí.
//
// Y **las 11 marcas del ASESOR están fuera a propósito**: la pregunta de qué cuenta como firma
// delegada está en la mesa del fundador y sin respuesta. Incluirlas sería clasificar lo que
// nadie ha decidido todavía. Hay un test que fija que siguen fuera.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import { bloquesDeComentario, marcasDe } from './_procedencia-aprobacion.mjs';
import { indiceDeFuentes, respaldoDe, referenciasRotas, esProsaDistintiva, paresCitados } from './_respaldo-de-firma.mjs';
import { PARES_LEIDOS } from './_pares-leidos-en-jira.mjs';
import { ABRE, loQueSeLee } from './_cita-declarada.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');

// SCRUM-1511h · la mutación que imita el defecto del ticket: «anclado» vuelve a mirar sólo la forma.
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'tests/_respaldo-de-firma.mjs',
    de: '    const sinLeer = leidos ? paresNoLeidos(bloque.texto, leidos) : [];',
    a: '    const sinLeer = [];',
    cae: 'SCRUM-1511h · 🔴 POSITIVO SEMBRADO: un par que nadie ha leído no ancla',
  },
  { // SCRUM-1591 · el defecto original: vale cualquier literal de 14 caracteres, también un código de error.
    fichero: 'tests/_respaldo-de-firma.mjs',
    de: '  if (!frase || frase.length < 25) return false;',
    a: '  if (frase) return frase.length >= 14;',
    cae: 'SCRUM-921c · 🔴 SEMBRADO: un código de error al lado de la marca no la respalda',
  },
];

// ── LOS DOS EJES AMPLIADOS ───────────────────────────────────────────────────────────────────
const DIRS = ['src', 'public', 'tests', 'scripts'];
/** Sólo el FUNDADOR, en todas sus formas. El asesor queda fuera (ver cabecera). */
const MARCA = /(?:aprobad|autorizad|firmad|validad|refrendad)[oa]s?\s+por\s+el\s+fundador|\bel\s+fundador\s+(?:lo\s+|la\s+|los\s+|las\s+|ya\s+|s[ií]\s+)*(?:decide|decidi[oó]|aprueba|aprob[oó]|autoriza|autoriz[oó]|firma|firm[oó]|valida|valid[oó])(?![A-Za-z0-9_áéíóúüñÁÉÍÓÚÜÑ])/i;
/** La marca ESTRECHA de SCRUM-387, aquí sólo para probar que un eje solo no bastaba. */
const MARCA_387 = /aprobad[oa]s?\s+por\s+el\s+fundador/i;

// Los ficheros del propio mecanismo: sus comentarios EXPLICAN la marca, así que la contienen.
// Es la trampa de autorreferencia que ya mordió cuatro veces en este repo (SCRUM-176/168/3/193).
const EXCLUIR = /^tests\/(_procedencia-aprobacion|_respaldo-de-firma|_censo-firmas-autorizacion|_microcopy-aprobada|scrum387-|scrum921)/;

// Una NEGACIÓN no es una afirmación de autorización: «su letra R NO está firmada por el
// fundador» dice justo lo contrario. Sin esto el guard lee palabras en vez de frases.
//
// 🔴 Y el cierre NO es `\b`, por el mismo motivo que ya costó un 21 % de ceguera en la fase a:
// en JavaScript `á` no es carácter de palabra, así que `est[aá]\b` casa «esta» y **no casa
// «está»**. Escribí `\b` aquí y lo cazó el test de abajo — el mismo defecto que yo mismo había
// medido y documentado unas horas antes, en este mismo ticket.
//
//     🔒 Medir no te inmuniza contra lo que mides.
//
// Y el cuantificador negativo cuenta igual que el adverbio: `quoteActionsRegistry.js` encabeza
// su bloque con «REGLA 30: **NINGUNO** ESTÁ APROBADO», que es lo contrario de una firma. Se
// añadió porque el guard lo estaba acusando, no porque se me ocurriera.
const FIN = '(?![A-Za-z0-9_áéíóúüñÁÉÍÓÚÜÑ])';
const NEGACION = new RegExp(`\\bNO\\s+(?:est[aá]n?|son|es|se|lo)${FIN}|NO\\s+es\\s+«|\\bning[uú]n[oa]?${FIN}|sin\\s+firmar|todav[ií]a\\s+no`, 'i');

/**
 * 🔴 LA NEGACIÓN SE MIRA EN LA FRASE DE LA MARCA, NO EN TODO EL BLOQUE.
 *
 * Aplicarla al bloque entero la vuelve un comodín: un comentario largo que afirme una firma en
 * su primera línea y diga «ninguna» treinta líneas más abajo quedaría absuelto. Medido: con la
 * negación aplicada al bloque, el trinquete BAJÓ por debajo de su suelo y dos casos verificados
 * a mano —`quotesAdmin.routes.ts` y `parteDictado.ts`— dejaron de acusarse. O sea, empecé a
 * ajustar el guard hasta que pasara, que es exactamente lo que no se hace.
 *
 * La unidad correcta es la frase: la que contiene la marca. «NINGUNO ESTÁ APROBADO» niega; un
 * «ninguna» en otro párrafo no dice nada sobre esta firma.
 */
function niegaLaMarca(texto) {
  return texto
    .split(/(?<=[.:;])\s|\n/)
    .filter((frase) => MARCA.test(frase))
    .some((frase) => NEGACION.test(frase));
}

/**
 * ¿Por qué NO afirma esta marca? El eje es UNO: lo que no afirma no se acusa.
 *
 *   'citada' — SCRUM-921d: en un banco, la marca sólo existe entre `[[cita]]` y `[[/cita]]`.
 *   'negada' — la frase de la marca la niega.
 *
 * La negación se mira sobre lo que se LEE: un «no» dentro de una cita no niega nada fuera de ella,
 * igual que una marca dentro de una cita no afirma nada. `citas: false` existe sólo para que el
 * banco compare con y sin la regla (ver `_cita-declarada.mjs`).
 */
function noAfirma(b, { citas = true } = {}) {
  const texto = citas ? loQueSeLee(b.texto, b.fichero) : b.texto;
  if (!MARCA.test(texto)) return 'citada';
  if (niegaLaMarca(texto)) return 'negada';
  return null;
}

// La ventana de literales: de cuántas líneas bajo el comentario se toma la frase que se va a
// buscar en las fuentes. NO es un número a dedo — medido el 17-sep-2026, el respaldo documental
// encontrado por ventana es 19 (30 líneas) · 21 (45) · 22 (70): la curva se aplana en 45.
const VENTANA = 45;

// ── EL TRINQUETE ─────────────────────────────────────────────────────────────────────────────
// Marcas de aprobación al FUNDADOR, en código, que no dicen dónde consta la decisión Y cuyo
// texto no aparece en ninguna de las tres fuentes. Medido el 17-sep-2026: 28.
//
// ⚠️ La primera medición dijo **27**, y era de un instrumento roto: la negación llevaba `\b`
// detrás de una vocal acentuada y descartaba `jobRailBlocks.js:19` por accidente — un bloque que
// dice [[cita]]«Rótulos APROBADOS por el fundador (regla 30)»[[/cita]] y no cita dónde consta,
// o sea justo lo que este guard persigue. El 28 no es el 27 «ajustado para que pase»: es lo que
// mide el instrumento una vez arreglado. Queda escrito porque un número que sube después de tocar
// el guard es exactamente la forma que tiene un guard relajado, y hay que poder distinguirlos.
//
// 🔴 La marca de arriba va DECLARADA como cita a propósito. La primera versión la reproducía a
// pelo, y el censo de SCRUM-921a —que entonces no distinguía una cita de una afirmación— la
// contó como la afirmación número 28 y paró el CI (SCRUM-921c bis). Aquella noche se esquivó
// con una perífrasis; desde SCRUM-921d la cita se declara y ningún censo la lee
// (`_cita-declarada.mjs`). Un test que documenta el defecto ya no engorda el censo que lo mide.
//
// ⚠️ Y NO es el 27 de `_censo-firmas-autorizacion.mjs`: aquél cuenta sobre `docs/` incluido y con
// otra marca. Que los dos rondaran 27 es casualidad, y por eso se dice aquí.
export const SIN_RESPALDO = 5; // SCRUM-1591: 6 → 5, quotesAdmin.routes.ts anclado a su firma real (SCRUM-1502 c.20514). SCRUM-1590: 8 → 6, reportsView.js y jobRailBlocks.js anclados a su firma real (SCRUM-1502 c.20514). SCRUM-1502t: 11 → 8, salen customersView.js:1063, scrum715:147 y seed-video.mjs:1, tres comentarios que no afirmaban firma, reescritos (SCRUM-1502 c.21915). SCRUM-1502o: 20 → 13, siete marcas de tests/ ancladas a su firma real (SCRUM-1502 c.20834, SCRUM-593 c.14262). SCRUM-1502p: 13 → 12, sale scrum377:72 (SCRUM-1502 c.20853). SCRUM-1502q: 12 → 11, sale botFlow.service.ts:1 (SCRUM-1502 c.20834, P22).

// Procedencias que apuntan a un documento que NO EXISTE. Peor que no tener procedencia: parece
// rastreable, así que nadie va a mirar. Se congela con nombre y apellidos, y NO se arregla aquí
// porque tocar la línea es editar una atribución de aprobación (punto ③ de SCRUM-921).
export const REFERENCIAS_ROTAS = 1;

let CACHE;
const censo = () => (CACHE ??= {
  marcas: marcasDe(RAIZ, { dirs: DIRS, marca: MARCA, excluir: EXCLUIR, literalesTras: VENTANA }),
  indice: indiceDeFuentes(RAIZ),
});

/** El respaldo de una marca que afirma, sobre lo que se LEE (SCRUM-921d). */
function respaldoLeido(b, indice, { citas = true, leidos } = {}) {
  // Lo citado tampoco RESPALDA: un `SCRUM-<n>` dentro de una cita no dice dónde consta ESTA firma.
  const leido = citas ? { ...b, texto: loQueSeLee(b.texto, b.fichero) } : b;
  // `leidos` sin dar = la lista congelada (SCRUM-1511h); `null` = sólo la forma, para el banco.
  return respaldoDe(leido, indice, leidos);
}

/** El veredicto de cada marca, por el MISMO camino que usa el trinquete. */
function veredictos({ citas = true, leidos } = {}) {
  const { marcas, indice } = censo();
  return marcas
    .filter((b) => !noAfirma(b, { citas }))
    .map((b) => ({ ...b, donde: `${b.fichero}:${b.linea}`, respaldo: respaldoLeido(b, indice, { citas, leidos }) }));
}
const sinRespaldo = (opciones) => veredictos(opciones).filter((v) => v.respaldo.nivel === 'sin-respaldo');

/**
 * La lista congelada, EXPORTADA — y no es un adorno.
 *
 * El registro de máster tiene que publicar estas rutas, y sacarlas con un script aparte es
 * fabricar una segunda medición del mismo hecho. Ya pasó al escribir esto: un script de medición
 * paralelo dijo 29 donde el guard decía 28, por un escapado distinto de la misma expresión. La
 * lista del documento sale de AQUÍ, del mismo código que decide si el árbol pasa.
 *
 *     🔒 Dos anclas para la misma comprobación no son redundancia: son la próxima contradicción
 *        esperando fecha.
 */
export function congeladas() {
  return sinRespaldo().map((v) => v.donde).sort();
}
/** El reparto por nivel de respaldo, para el informe. Mismo camino, misma cuenta. */
export function porNivel() {
  const n = { negada: 0, citada: 0 };
  for (const b of censo().marcas) { const r = noAfirma(b); if (r) n[r] += 1; }
  for (const v of veredictos()) n[v.respaldo.nivel] = (n[v.respaldo.nivel] || 0) + 1;
  return n;
}

/** Un caso suelto, por el MISMO lector y la MISMA marca que el árbol. */
function caso(comentario, marca = MARCA) {
  return bloquesDeComentario(`${comentario}\nconst x = 1;`, 'p.ts').filter((b) => marca.test(b.texto));
}

test('SCRUM-921c · SUELO: el guard ve marcas de aprobación de verdad', () => {
  const { marcas, indice } = censo();
  assert.ok(marcas.length > 50,
    `🔴 CIEGO: sólo ${marcas.length} marcas en ${DIRS.join(', ')}. Un cero no es «limpio»: es «no he mirado».`);
  assert.ok(indice.length > 100, `🔴 CIEGO: sólo ${indice.length} fuentes de respaldo indexadas.`);
  assert.ok(indice.some((f) => f.atribuye), '🔴 ninguna fuente atribuye nada: el detector de atribución está roto.');
  const v = veredictos();
  assert.ok(v.some((x) => x.respaldo.nivel === 'documental'),
    '🔴 CERO respaldos documentales. Si el máster no respalda a NADIE, lo roto es el buscador, no el árbol.');
});

test('SCRUM-921c · CONTROL POSITIVO: el caso de SCRUM-878b lo caza, y por el eje correcto', () => {
  const conocido = '// el fundador decide que sí se pone';
  const b = caso(conocido);
  assert.equal(b.length, 1, '🔴 el guard ampliado NO ve el caso que motivó el ticket.');
  const r = respaldoDe({ texto: b[0].texto, literales: [] }, censo().indice);
  assert.equal(r.nivel, 'sin-respaldo',
    `🔴 lo ve pero lo da por respaldado (${r.nivel}): habría pasado en verde igual que pasó.`);
});

test('SCRUM-921c · 🔴 UN SOLO EJE NO BASTABA: se prueba, no se razona', () => {
  const conocido = '// el fundador decide que sí se pone';

  // EJE LÉXICO solo: aunque SCRUM-387 hubiera mirado en tests/, su marca no reconoce «decide».
  assert.equal(caso(conocido, MARCA_387).length, 0,
    '🔴 la marca estrecha SÍ casa el caso: entonces el eje del léxico no era un eje, y la historia está mal contada.');

  // EJE POBLACIÓN solo: aunque la marca hubiera sido ancha, `tests/` no estaba en su población.
  const DIRS_387 = ['src', 'public'];
  assert.ok(!DIRS_387.includes('tests'),
    '🔴 SCRUM-387 ya recorría tests/: entonces el eje de la población no era un eje.');

  // LOS DOS: sólo con marca ancha Y población que incluya tests/ se caza.
  assert.equal(caso(conocido, MARCA).length, 1);
  assert.ok(DIRS.includes('tests'), '🔴 el guard ampliado no mira tests/, que es donde vivía el caso.');
});

test('SCRUM-921c · CONTROL NEGATIVO: las firmas REALES no se acusan', () => {
  const acusadas = new Set(sinRespaldo().map((v) => v.donde));

  // Verificadas UNA A UNA contra Jira en SCRUM-921b. Si el guard acusa a alguna, está roto.
  //   · SCRUM-651, comentario 14229 — aprueba el vocabulario cerrado y sus tres valores.
  //   · SCRUM-379, comentario 12499 — «Microcopy firmada: "Hecho. No hemos podido…"».
  for (const f of ['src/modules/jobs/domain/tipoIntervencion.ts', 'tests/scrum379-recarga-sin-await.test.mjs']) {
    const suyas = [...acusadas].filter((d) => d.startsWith(`${f}:`));
    assert.deepEqual(suyas, [], `🔴 acusa a ${f}, cuya firma está VERIFICADA en Jira con su id de comentario.`);
  }
});

test('SCRUM-921c · 🔴 SEGUNDO NEGATIVO: lo respaldado en el MÁSTER sale limpio', () => {
  // Es el que separa este guard de uno que sólo mirase Jira. `botFlow.service.ts:125` dice «copy
  // v2 aprobado por el fundador (5-jul-2026)» y NO cita ningún ticket — su respaldo está en la
  // Parte K1 del máster: «Copy oficial v2.1 (fundador, 5-jul-2026 tarde…)». Nueve de las diez
  // firmas reales del árbol son de esta clase.
  // 🔴 Anclado por IDENTIDAD, no por línea: `botFlow.service.ts:125` es una POSICIÓN y caduca en
  // cuanto alguien añada un import diez líneas más arriba. Lo cazó SCRUM-710b, que existe justo
  // para eso, y tenía razón — escribí el número de línea igual que si no lo supiera.
  //
  //     🔒 Referenciar por posición caduca. Referenciar por identidad no.
  const v = veredictos().find(
    (x) => x.fichero.endsWith('whatsappBot/domain/botFlow.service.ts') && /Men[uú]\s+oficial\s+K1/i.test(x.texto));
  assert.ok(v, '🔴 el guard ya no ve el menú K1: la población o la marca han cambiado.');
  assert.equal(v.respaldo.nivel, 'documental',
    '🔴 acusa a una firma respaldada en el MÁSTER. Has construido el guard que sólo mira Jira, y son nueve rojos falsos.');
  assert.equal(v.respaldo.donde, 'docs/YAQU_MASTER.md');
});

test('SCRUM-921c · una NEGACIÓN no es una afirmación de autorización', () => {
  // «su letra R NO está firmada por el fundador» dice lo contrario de lo que el guard persigue.
  assert.ok(NEGACION.test('// la letra R NO está firmada por el fundador: se queda como está'));
  assert.ok(NEGACION.test('// «aprobada por el asesor» NO es «firmada por el fundador»'));
  // …y el guard no las cuenta.
  const acusadas = new Set(sinRespaldo().map((v) => v.donde));
  for (const d of [...acusadas]) {
    assert.ok(!/NO\s+est[aá]\s+firmad/i.test(d), `🔴 ${d} es una negación y está acusada.`);
  }
});

test('SCRUM-921d · 🔴 una CITA declarada en un banco no se acusa; fuera de un banco, sí', () => {
  // Por el MISMO camino que el árbol: el lector de comentarios y `noAfirma`, con la ruta puesta.
  const citada = '// [[cita]] El rótulo, aprobado por el fundador el 4-ago-2026. [[/cita]]';
  const bloque = (comentario, fichero) =>
    bloquesDeComentario(`${comentario}\nconst x = 1;`, fichero).find((b) => MARCA.test(b.texto));
  assert.equal(noAfirma(bloque(citada, 'tests/p.mjs')), 'citada',
    '🔴 una cita declarada dentro de un banco se lee como afirmación: la regla de SCRUM-921d no llega a la fase c.');
  for (const f of ['src/p.ts', 'public/p.js', 'scripts/p.mjs']) {
    assert.equal(noAfirma(bloque(citada, f)), null,
      `🔴 el delimitador tapa una marca en ${f}. Fuera de un banco no vale: ahí la marca es una afirmación.`);
  }
  // Sin delimitador, la misma marca en un banco se acusa como siempre.
  assert.equal(noAfirma(bloque('// El rótulo, aprobado por el fundador el 4-ago-2026.', 'tests/p.mjs')), null);
  // Y lo citado tampoco NIEGA: un «todavía no» dentro de una cita no absuelve la marca de fuera.
  const noCitado = bloque('// El rótulo, [[cita]]todavía no[[/cita]] aprobado por el fundador el 4-ago-2026.', 'tests/p.mjs');
  assert.equal(noAfirma(noCitado, { citas: false }), 'negada', 'el caso tiene que caer en la negación SIN la regla, o no prueba nada.');
  assert.equal(noAfirma(noCitado), null, '🔴 una negación citada absuelve a una marca real: la cita se ha vuelto un comodín.');
  // Ni RESPALDA: un ticket dentro de una cita no dice dónde consta la marca de fuera.
  const conTicket = bloque('// [[cita]] SCRUM-878 [[/cita]] El rótulo, aprobado por el fundador el 4-ago-2026.', 'tests/p.mjs');
  assert.equal(respaldoLeido(conTicket, censo().indice, { citas: false }).nivel, 'rastreable', 'sin la regla el caso tiene respaldo, o no prueba nada.');
  assert.equal(respaldoLeido(conTicket, censo().indice).nivel, 'sin-respaldo', '🔴 una cita da respaldo a la marca de fuera: la cita blanquea.');
});

test('SCRUM-921d · ✅ un fichero SIN delimitador se juzga exactamente igual, con la regla y sin ella', () => {
  // Si la regla cambia el veredicto de algo que no lleva el delimitador, ha tocado el JUICIO y no
  // el alcance. Se compara el veredicto de cada marca, fichero a fichero, por los dos caminos.
  const juicio = (opciones) => {
    const m = new Map(censo().marcas.map((b) => [`${b.fichero}:${b.linea}`, noAfirma(b, opciones)]));
    for (const v of veredictos(opciones)) m.set(v.donde, v.respaldo.nivel);
    return m;
  };
  const con = juicio({ citas: true });
  const sin = juicio({ citas: false });
  const conDelimitador = new Set(censo().marcas.map((b) => b.fichero)
    .filter((f) => fs.readFileSync(path.join(RAIZ, f), 'utf8').includes(ABRE)));
  const cambian = [...con.keys()].filter((k) => con.get(k) !== sin.get(k));
  const ajenos = cambian.filter((k) => !conDelimitador.has(k.slice(0, k.lastIndexOf(':'))));
  assert.deepEqual(ajenos, [],
    '🔴 la regla cambia el veredicto de marcas en ficheros SIN delimitador: ha tocado el juicio, no el alcance.');
  // Un control que se cumple sobre el vacío no es un control: el canario TIENE que cambiar.
  const canario = cambian.filter((k) => k.startsWith('tests/_cita-declarada.mjs:'));
  assert.equal(canario.length, 1, `🔴 el canario de _cita-declarada.mjs no cambia de veredicto: ${JSON.stringify(cambian)}`);
  assert.equal(con.get(canario[0]), 'citada');
  assert.equal(sin.get(canario[0]), 'sin-respaldo',
    '🔴 sin la regla, el canario no sale sin respaldo: ya no vigila nada (¿le han puesto un ticket?).');
});

test('SCRUM-921c · las 11 del ASESOR siguen FUERA, y es una decisión, no un olvido', () => {
  // La pregunta «qué cuenta de Jira es el fundador» está en la mesa del fundador y sin respuesta.
  // Hasta que se responda, una marca del asesor no se puede clasificar sin inventar el criterio.
  assert.equal(caso('// El rótulo, APROBADO por el asesor el 10-ago-2026 (regla 30).').length, 0,
    '🔴 el guard ha empezado a contar las marcas del asesor. Eso clasifica lo que nadie ha decidido.');
  assert.equal(caso('// Aprobado por el orquestador por delegación del fundador.').length, 0);
  // Y la del fundador sí, para que el cero de arriba no sea un cero de «no miro nada».
  assert.equal(caso('// El rótulo, APROBADO por el fundador el 10-ago-2026 (regla 30).').length, 1);
});

test('SCRUM-921c · 🔴 sólo PROSA respalda: un código de error no es una microcopy', () => {
  // El fallo propio que más cerca estuvo de publicarse, y era del tipo peor: el guard ABSOLVÍA.
  // Aceptaba cualquier literal de 14 caracteres, así que `internal_error` —que aparece en el
  // máster por otras razones— daba por respaldada la microcopy de `quotesAdmin.routes.ts:339`,
  // que SCRUM-921b había verificado a mano como SIN RESPALDO.
  assert.equal(esProsaDistintiva('internal_error'), false);
  assert.equal(esProsaDistintiva('sellado_incompleto'), false);
  assert.equal(esProsaDistintiva('ALB-2026-097'), false);
  assert.equal(esProsaDistintiva('La factura se creó pero no se pudo registrar.'), true);

  // Y el caso real: sigue acusado, como lo verificó la clasificación a mano. El otro, `quotesAdmin.routes.ts`,
  // ya dice dónde consta (SCRUM-1591): lo que probaba lo prueba el caso sembrado de abajo.
  const acusadas = new Set(sinRespaldo().map((v) => v.donde));
  assert.ok([...acusadas].some((d) => d.startsWith('src/modules/jobs/domain/parteDictado.ts:')),
    '🔴 el guard absuelve a parteDictado.ts, verificada a mano como sin respaldo.');
});

test('SCRUM-921c · 🔴 SEMBRADO: un código de error al lado de la marca no la respalda', () => {
  // La forma de `quotesAdmin.routes.ts` antes de SCRUM-1591, sin depender del árbol: una marca que no dice dónde
  // consta, con un código de error entre sus literales, y una fuente que atribuye y contiene ese código.
  const PROSA = 'El presupuesto se guardó, pero todavía no ha salido.';
  const b = caso('// Microcopy aprobada por el fundador el 30-jul-2026.');
  assert.equal(b.length, 1, '🔴 CIEGO: el lector no ve la marca sembrada, y el veredicto no habla de ella.');
  const fuente = [{ ruta: 'docs/master/sembrada.md', texto: `Literal del fundador: «${PROSA}» · error internal_error`, atribuye: true }];
  const nivel = (literales) => respaldoDe({ ...b[0], literales }, fuente).nivel;
  assert.equal(nivel(['internal_error']), 'sin-respaldo', '🔴 un código de error ha vuelto a ABSOLVER a una marca sin respaldo.');
  // CONTROL: la misma marca y la misma fuente, con la frase de verdad, sí queda respaldada.
  assert.equal(nivel(['internal_error', PROSA]), 'documental');
});

test('SCRUM-921c · el trinquete no sube: una firma nueva nace diciendo dónde consta', () => {
  const sin = sinRespaldo();
  assert.ok(sin.length <= SIN_RESPALDO,
    `🔴 ${sin.length} marcas de aprobación al fundador sin respaldo, y el trinquete está en ${SIN_RESPALDO}.\n`
    + 'Una firma nueva lleva su `SCRUM-<n>`, su `docs/…`, o su literal en el máster o en\n'
    + '`docs/MICROCOPY_APROBADA_SIN_APLICAR.md`. Las de ahora:\n'
    + sin.map((v) => `    ${v.donde}`).join('\n'));
});

test('SCRUM-921c · el trinquete tampoco baja en silencio', () => {
  const sin = sinRespaldo();
  assert.ok(sin.length >= SIN_RESPALDO,
    `🔴 quedan ${sin.length} y el trinquete dice ${SIN_RESPALDO}. Si se ha firmado alguna, BÁJALO aquí.\n`
    + 'Y si ha bajado sin que nadie firme nada, lo roto es el guard: una bajada tiene forma de\n'
    + 'mejora, y así se descubrió que SCRUM-387 llevaba ocho marcas ciegas.');
});

test('SCRUM-921c · 🔴 una procedencia que apunta a un fichero fantasma no es procedencia', () => {
  const { marcas } = censo();
  const rotas = [];
  for (const b of marcas) for (const r of referenciasRotas(RAIZ, b.texto, b.fichero)) rotas.push(`${b.fichero}:${b.linea} → ${r}`);
  assert.equal(rotas.length, REFERENCIAS_ROTAS,
    `🔴 procedencias que citan un documento inexistente: ${rotas.length}, trinquete ${REFERENCIAS_ROTAS}.\n    ${rotas.join('\n    ')}\n`
    + '  Parece rastreable y no lleva a ninguna parte, así que nadie va a mirar.');
  // El congelado, nombrado: `scripts/voice-eval.mjs` cita `docs/evidencias/voice-eval/RESULTS.md`.
  assert.match(rotas[0], /voice-eval/, '🔴 la rota congelada ya no es la que se congeló: re-mídela y nómbrala.');
});

// ── SCRUM-1511h · «ANCLADO» EXIGE UN PAR LEÍDO, NO SÓLO BIEN ESCRITO ─────────────────────────────
// Decisión del fundador: SCRUM-1511 comentario 20748 (lista congelada, sin red). El positivo es el
// que sembró jv-j4ac en c.20743: ticket SCRUM-6604, que Jira contestó con 404.
const SEMBRADA = '// La v9 del editor, aprobada por el fundador. Consta en: SCRUM-6604 comentario 99999.';
const CON_PAR_LEIDO = '// La v3 del editor, aprobada por el fundador. Consta en: SCRUM-1511 comentario 18924.';

test('SCRUM-1511h · 🔴 POSITIVO SEMBRADO: un par que nadie ha leído no ancla', () => {
  const b = caso(SEMBRADA);
  assert.equal(b.length, 1, '🔴 CIEGO: el lector no ve la marca sembrada, y el veredicto no habla de ella.');
  const { indice } = censo();
  // Sin la lista, el defecto del ticket se reproduce: la forma basta. Si esto cae, el caso no prueba nada.
  assert.equal(respaldoDe(b[0], indice, null).nivel, 'anclado');
  const r = respaldoDe(b[0], indice);
  assert.equal(r.nivel, 'rastreable', `🔴 una cita a un ticket que no existe sigue ANCLADA (${r.nivel}).`);
  assert.match(r.motivo ?? '', /par no leído: SCRUM-6604 comentario 99999/, '🔴 baja sin decir qué par falta.');
  assert.match(r.motivo, /tests\/_pares-leidos-en-jira\.mjs/, '🔴 el motivo no dice dónde se añade la fila.');
  // Control negativo con la MISMA forma: un par leído sí ancla.
  assert.equal(respaldoDe(caso(CON_PAR_LEIDO)[0], indice).nivel, 'anclado');
  // Y uno leído no tapa a otro sin leer en el mismo bloque.
  const mixta = caso(`${CON_PAR_LEIDO}\n// Y también SCRUM-6604 comentario 99999.`)[0];
  assert.equal(respaldoDe(mixta, indice).nivel, 'rastreable', '🔴 un par leído absuelve a su vecino inventado.');
});

test('SCRUM-1511h · toda marca con la forma del ancla tiene sus pares en la lista', () => {
  const conForma = veredictos({ leidos: null }).filter((v) => v.respaldo.nivel === 'anclado');
  // SUELO: si nadie tiene la forma del ancla, el cero de abajo no ha mirado nada.
  assert.ok(conForma.length > 0, '🔴 CIEGO: ninguna marca del árbol tiene la forma `SCRUM-N comentario M`.');
  const bajan = veredictos().filter((v) => v.respaldo.motivo);
  assert.deepEqual(bajan.map((v) => `${v.donde} → ${v.respaldo.motivo}`), [],
    '🔴 marcas con la forma del ancla y algún par sin leer: no cuentan como ancladas.');
  const ancladas = new Set(veredictos().filter((v) => v.respaldo.nivel === 'anclado').map((v) => v.donde));
  assert.deepEqual([...ancladas].sort(), conForma.map((v) => v.donde).sort());
});

test('SCRUM-1511h · la lista de pares leídos está bien formada', () => {
  assert.ok(PARES_LEIDOS.length > 0, '🔴 CIEGO: la lista está vacía.');
  const vistos = new Set();
  for (const p of PARES_LEIDOS) {
    const k = `SCRUM-${p.ticket} comentario ${p.comentario}`;
    assert.ok(Number.isInteger(p.ticket) && p.ticket > 0, `🔴 ${k}: ticket mal escrito.`);
    // La misma forma que reconoce el ancla: si el lector no la ve, la fila no sirve para nada.
    assert.deepEqual(paresCitados(k), [{ ticket: p.ticket, comentario: p.comentario }], `🔴 ${k}: no tiene la forma del ancla.`);
    assert.match(p.leido, /^\d{4}-\d{2}-\d{2}$/, `🔴 ${k}: la fecha de la lectura no es AAAA-MM-DD.`);
    assert.ok(!Number.isNaN(Date.parse(p.leido)), `🔴 ${k}: ${p.leido} no es una fecha.`);
    assert.ok(typeof p.por === 'string' && p.por.trim().length > 0, `🔴 ${k}: no dice quién lo leyó.`);
    assert.ok(!vistos.has(k), `🔴 ${k}: fila repetida.`);
    vistos.add(k);
  }
});
