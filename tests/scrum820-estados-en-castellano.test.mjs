// tests/scrum820-estados-en-castellano.test.mjs — SCRUM-820
//
// ═════════════════════════════════════════════════════════════════════════════════════════════
// LA VÍCTIMA: el fontanero que abre Presupuestos y lee DRAFT, SENT, ACCEPTED y REJECTED.
//
// Doce de doce filas en inglés, y la app contradiciéndose a sí misma: el MISMO presupuesto salía
// «Aceptado» en Inicio y ACCEPTED en la lista. Medido con las dos pantallas pintadas y el mismo
// dato: **discrepaban los SEIS estados**, no cuatro.
//
// ── EL DEFECTO DE FONDO NO ERA LA TRADUCCIÓN QUE FALTABA ─────────────────────────────────────
// `buildStatusPill` traducía DOS estados y dejaba caer los otros cuatro a `st.toUpperCase()`.
// Pero el diccionario español YA EXISTÍA CUATRO VECES en el mismo directorio —`customerDetailView`,
// `globalSearch`, `homeView` y el medio-mapa de `quotesListView`— y cada copia traducía un
// subconjunto distinto. La contradicción no era un olvido: **era que nadie leía del mismo sitio.**
//
// Así que esto no vigila «que haya traducción»: vigila que haya UNA SOLA, y que las pantallas
// lean de ella. Un guard que sólo comprobara los seis rótulos pasaría en verde el día que alguien
// escriba la quinta copia — que es exactamente cómo llegamos aquí.
//
// ── LO QUE ESTE GUARD NO CUBRE, dicho aquí y no en una nota al pie ───────────────────────────
// Los rótulos de la FACTURA: son de `invoiceStatusMeta` y los mide `scrum2125`. Los mapas de
// `customerDetailView.js` y `globalSearch.js`, que mezclaban los dos documentos y estuvieron censados aquí,
// se retiraron en SCRUM-2125: hoy no queda ninguna copia y no se permite ninguna.
// ═════════════════════════════════════════════════════════════════════════════════════════════
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';
import { soloCodigo } from './_solo-codigo.mjs';
import { barrerCopias, copiasEnTexto } from './_copias-del-diccionario.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { // El barrido se queda ciego: deja de reconocer el diccionario. Con cero copias en el árbol, sólo lo ve la siembra.
    fichero: 'tests/_copias-del-diccionario.mjs',
    de: '(Aceptad[oa])',
    a: '(Acceptad[oa])',
    cae: 'SCRUM-820 · CONTROL POSITIVO: el barrido ve una copia sembrada, no la ve en un comentario, y ha mirado el panel',
  },
  { // El barrido no mira ningún fichero.
    fichero: 'tests/_copias-del-diccionario.mjs',
    de: "n.endsWith('.js')",
    a: "n.endsWith('.jsx')",
    cae: 'SCRUM-820 · CONTROL POSITIVO: el barrido ve una copia sembrada, no la ve en un comentario, y ha mirado el panel',
  },
];

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR_JS = path.join(RAIZ, 'public', 'dashboard', 'js');

/** La pieza, EJECUTADA. Más fuerte que buscar su forma en el fuente con un regex. */
function pieza() {
  const ctx = cargarDashboard(RAIZ).ctx;
  return ctx.quoteStatusMeta || (ctx.window && ctx.window.quoteStatusMeta);
}

/** Los seis estados del presupuesto, con el rótulo que el fundador tiene firmado o en producción. */
const ESPERADO = {
  draft: 'Borrador',
  sent: 'Enviado',
  accepted: 'Aceptado',
  rejected: 'Rechazado',
  expired: 'Caducado',
  // El literal que la PROPIA lista usa en su filtro: se filtra y se lee lo mismo.
  pending_approval: 'Pendiente de aprobación',
};

test('SCRUM-820 · SUELO: la pieza existe y se puede ejecutar', () => {
  const f = pieza();
  assert.equal(typeof f, 'function',
    '🔴 CIEGO: no encuentro `quoteStatusMeta` en el dashboard cargado. Sin la pieza, todo lo de '
    + 'abajo pasaría en verde sin haber comprobado nada.');
});

test('SCRUM-820 · los SEIS estados salen en castellano, no en inglés crudo', () => {
  const f = pieza();
  const malos = [];
  for (const [st, label] of Object.entries(ESPERADO)) {
    const meta = f(st);
    if (!meta || meta.label !== label) malos.push(`${st} → ${JSON.stringify(meta && meta.label)} (esperado «${label}»)`);
    // Y el que decide de verdad: que no salga el identificador, en ninguna forma.
    if (meta && String(meta.label).toLowerCase() === st) malos.push(`${st} → devuelve el IDENTIFICADOR`);
  }
  assert.deepEqual(malos, [],
    '🔴 un estado de presupuesto no sale con su rótulo aprobado:\n     ' + malos.join('\n     '));
});

test('SCRUM-820 · cada estado trae su clase de píldora, y son las de la casa', () => {
  const f = pieza();
  const CLASES = new Set(['status-pill-draft', 'status-pill-pending', 'status-pill-accepted',
    'status-pill-rejected', 'status-pill-approval']);
  for (const st of Object.keys(ESPERADO)) {
    const c = f(st).pillClass;
    assert.ok(CLASES.has(c),
      `🔴 «${st}» pinta la clase «${c}», que no es ninguna de las cinco de la hoja. El color es el `
      + 'segundo canal de DESIGN.md: una clase inventada no existe en el CSS y la píldora sale desnuda.');
  }
});

// ═════════════════════════════════════════════════════════════════════════════════════════════
// 🔴 EL CONTROL NEGATIVO: lo desconocido no se vuelca crudo
// ═════════════════════════════════════════════════════════════════════════════════════════════

test('SCRUM-820 · 🔴 un estado SIN mapear no le escupe el identificador al usuario', () => {
  const f = pieza();
  // Tres formas del mismo caso: el estado que alguien añada mañana, uno vacío y uno nulo.
  for (const st of ['pending_signature_v2', '', null, undefined]) {
    const meta = f(st);
    assert.ok(meta && typeof meta.label === 'string' && meta.label.length > 0,
      `🔴 «${st}» no devuelve rótulo: la píldora saldría vacía.`);
    assert.equal(String(meta.label).toLowerCase().includes('pending_signature_v2'), false,
      '🔴 SE PINTA EL IDENTIFICADOR INTERNO. Nunca se le vuelca a la cara del usuario un código '
      + 'de la base de datos: no le dice nada y le enseña las tripas del producto.');
    assert.equal(/^[a-z_]+$/.test(String(meta.label)), false,
      '🔴 el rótulo tiene forma de identificador (minúsculas y guiones bajos).');
  }
  // Y lo que la lección de SCRUM-153 exige: que NO se disfrace del más inocente.
  assert.notEqual(f('pending_signature_v2').label, ESPERADO.accepted,
    '🔴 un estado desconocido se está pintando como «Aceptado». Un estado que no se reconoce '
    + 'disfrazado del más favorable es peor que uno crudo: el pro toma decisiones con eso.');
});

// ═════════════════════════════════════════════════════════════════════════════════════════════
// 🔴 LA COHERENCIA POR CONSTRUCCIÓN: una sola copia, y censo de las que quedan
// ═════════════════════════════════════════════════════════════════════════════════════════════

// El barrido vive en `_copias-del-diccionario.mjs`: busca el par que define un diccionario de estados
// —una clave `accepted` con un valor en castellano— sobre el código SIN COMENTARIOS.
const copiasDelDiccionario = () => barrerCopias(DIR_JS).copias;

// EL CENSO LLEGÓ A CERO el 21-dic-2026 (SCRUM-2125). Nació el 7-sep-2026 con las copias que había, y cada
// entrada se BORRABA cuando su fichero dejaba de traducir por su cuenta: `teamView.js` el 8-sep,
// `customerDetailView.js` y `globalSearch.js` ahora. Una copia nueva no se censa: se quita.
const CENSO_DE_COPIAS = Object.freeze({});

// Ficheros que el barrido tiene que haber mirado, como poco. El 21-dic-2026 eran 108.
const MINIMO_DE_FICHEROS = 90;

test('SCRUM-820 · CONTROL POSITIVO: el barrido ve una copia sembrada, no la ve en un comentario, y ha mirado el panel', () => {
  // Suelo sustituido por control positivo, aprobado por el orquestador el 21-dic (regla 41: el trinquete
  // llegó a 0). El suelo de antes exigía que el censo declarase al menos una copia, para que un barrido
  // roto no diera un cero que parece limpio. Sin copias que declarar, eso lo prueba la siembra.
  const COPIA = "const L = { draft: 'Borrador', accepted: 'Aceptado' };";
  assert.equal(copiasEnTexto(COPIA), 1,
    '🔴 CIEGO: el barrido no ve una copia sembrada. Su cero sobre el panel no significa nada.');
  assert.equal(copiasEnTexto(COPIA + '\n' + COPIA.replace('Aceptado', 'Aceptada')), 2,
    '🔴 CIEGO: con dos copias sembradas (masculino y femenino) no cuenta dos.');
  assert.equal(copiasEnTexto('// ' + COPIA + '\n/* ' + COPIA + ' */\nconst x = 1;'), 0,
    '🔴 el barrido cuenta una copia que está en un comentario: se cazaría a sí mismo.');
  const { mirados } = barrerCopias(DIR_JS);
  assert.ok(mirados >= MINIMO_DE_FICHEROS,
    `🔴 CIEGO: el barrido ha mirado ${mirados} ficheros de ${DIR_JS} y se esperaban al menos ${MINIMO_DE_FICHEROS}. `
    + 'Cero copias sobre una población que no está no es «limpio»: es no haber mirado.');
});

test('SCRUM-820 · 🔴 nadie estrena una copia NUEVA del diccionario de estados', () => {
  const copias = copiasDelDiccionario();
  const problemas = [];
  for (const [f, n] of copias) {
    const techo = CENSO_DE_COPIAS[f];
    if (techo === undefined) {
      problemas.push(`${f} traduce estados por su cuenta y NO estaba en el censo (${n}).\n`
        + '       Lee de `window.quoteStatusMeta` (api.js) en vez de escribir la quinta copia:\n'
        + '       es el defecto que este ticket cierra, no una variante de él.');
    } else if (n > techo) {
      problemas.push(`${f} pasa de ${techo} a ${n} copias. El censo sólo baja.`);
    }
  }
  for (const f of Object.keys(CENSO_DE_COPIAS)) {
    if (!copias.some(([g]) => g === f)) {
      problemas.push(`ENTRADA CADUCA: ${f} ya no traduce por su cuenta. BÓRRALA del censo — no la `
        + 'pongas a 0: mientras esté, ese fichero puede volver a crecer sin caer.');
    }
  }
  assert.deepEqual(problemas, [],
    '🔴 el diccionario de estados vuelve a estar repartido:\n     ' + problemas.join('\n     '));
});

test('SCRUM-820 · 🔴 las pantallas del ticket LEEN de la pieza, no traducen', () => {
  // Éste es el que ata el arreglo: si mañana alguien vuelve a escribir el ternario en la lista,
  // los tests de arriba seguirían verdes (la pieza estaría bien) y la pantalla volvería a mentir.
  for (const f of ['quotesListView.js', 'homeView.js']) {
    const codigo = soloCodigo(fs.readFileSync(path.join(DIR_JS, f), 'utf8'));
    assert.match(codigo, /quoteStatusMeta\s*\(/,
      `🔴 «${f}» ya no lee de \`quoteStatusMeta\`. Si vuelve a decidir el rótulo por su cuenta, `
      + 'vuelve la contradicción entre pantallas — que es el defecto, no la traducción que falta.');
    assert.equal(/toUpperCase\(\)\s*;?\s*\/\/\s*A16\.2/.test(codigo), false,
      `🔴 ha vuelto el volcado en mayúsculas a «${f}».`);
  }
});

// ═════════════════════════════════════════════════════════════════════════════════════════════
// AÑADIDO ENCIMA DE d03b1950 — lo que el barrido por AST encontró y esta rama no cubría
//
// Todo lo de arriba es de `d03b1950` y no se ha tocado. Lo de aquí abajo cierra tres huecos que
// se midieron DESPUÉS, sobre esta misma rama ya mergeada con `main`:
//
//   ① `quotesDetailView.js` seguía con el `st.toUpperCase()` COPIADO. La lista decía «Aceptado» y
//      la ficha a la que se llega pinchándola, `ACCEPTED`. El defecto no estaba cerrado: estaba
//      movido un clic, y justo al sitio donde el jefe mira para decidir.
//   ② `teamView.js` seguía con la quinta copia viva. Era además **la que tenía los literales
//      buenos** —«Caducado» masculino, «Pendiente de aprobación» entero—, así que mientras
//      estuviera ahí, la pieza y la referencia eran dos cosas distintas.
//   ③ La pieza no cubría `paid` ni `pending`, que **el servidor sí manda**: `listQuotesAdmin`
//      (`quoteAdmin.ts:79-91`) los deriva del cobro, y esa es la ruta de la LISTA
//      (`quotesAdmin.routes.ts:65`). Un presupuesto cobrado se pintaba «—».
// ═════════════════════════════════════════════════════════════════════════════════════════════

/** Los DOS estados que el servidor DERIVA del cobro. No son del schema: los calcula la ruta. */
const DERIVADOS = { paid: 'Pagado', pending: 'Pendiente' };

/** Monta una vista de verdad y devuelve el texto de sus píldoras de estado. */
async function pildorasDe(nombreVista, datos, ...args) {
  const banco = cargarDashboard(RAIZ, { datos });
  const r = await pintarVista(banco, nombreVista, ...args);
  const textos = todos(r.contenedor)
    .filter((n) => String(n.className || '').includes('status-pill'))
    .map((n) => String(n.textContent || '').trim())
    .filter(Boolean);
  return { r, textos, todoElTexto: todos(r.contenedor).map((n) => String(n.textContent || '')).join(' | ') };
}

test('SCRUM-820 · 🔴 los DOS estados DERIVADOS del cobro no caen al respaldo', () => {
  const f = pieza();
  for (const [st, label] of Object.entries(DERIVADOS)) {
    assert.equal(f(st).label, label,
      `🔴 «${st}» cae al respaldo y se pinta «${f(st).label}». El servidor SÍ manda este estado: `
      + '`listQuotesAdmin` lo deriva del cobro para la lista y para la ficha de un miembro. '
      + 'Pintar «—» ahí no es prudencia: es perder el dato — «pagado» y «no lo reconozco» acaban '
      + 'diciendo lo mismo en pantalla.');
  }
  // Y en masculino, por el MISMO criterio que decidió «Caducado» y no «Caducada»: un presupuesto
  // es masculino; la que es «Pagada» es la factura.
  assert.equal(f('paid').label, 'Pagado', '🔴 «Pagada» es la forma de la FACTURA.');
});

test('SCRUM-820 · 🔴 SUELO: las TRES pantallas montan y pintan su píldora', async () => {
  const uno = [{ id: 1, number: 1, status: 'accepted', customerName: 'Ana Ruiz', total: '100.00',
    totalAmount: '100.00', currency: 'EUR', quoteNumber: 1, customer: 'Ana Ruiz',
    createdAt: '2026-09-01T10:00:00.000Z', updatedAt: '2026-09-01T10:00:00.000Z' }];

  const lista = await pildorasDe('renderQuotesListView', uno);
  assert.equal(lista.r.error, null, `🔴 la lista revienta: ${lista.r.error && lista.r.error.message}`);
  assert.ok(lista.textos.length >= 1,
    '🔴 CIEGO: no veo ni una píldora en la lista. Sin verlas, «ninguna en inglés» no dice nada.');

  const detalle = await pildorasDe('renderQuoteDetailView', { ...uno[0], lines: [], items: [] }, 1);
  assert.equal(detalle.r.error, null, `🔴 la ficha revienta: ${detalle.r.error && detalle.r.error.message}`);
  assert.ok(detalle.textos.length >= 1,
    '🔴 CIEGO: no veo ninguna píldora en la ficha del presupuesto — que es donde estaba el hueco ①.');
});

test('SCRUM-820 · ✅ COHERENCIA: lista, DETALLE e Inicio dicen lo MISMO en los seis estados', async () => {
  const f = pieza();
  const tabla = [];

  for (const st of Object.keys(ESPERADO)) {
    const uno = { id: 1, number: 1, status: st, customerName: 'Ana Ruiz', total: '100.00',
      totalAmount: '100.00', currency: 'EUR', quoteNumber: 1, customer: 'Ana Ruiz', lines: [], items: [],
      createdAt: '2026-09-01T10:00:00.000Z', updatedAt: '2026-09-01T10:00:00.000Z' };

    const lista = await pildorasDe('renderQuotesListView', [uno]);
    const detalle = await pildorasDe('renderQuoteDetailView', uno, 1);
    tabla.push({ st, lista: lista.textos[0] || '(nada)', detalle: detalle.textos[0] || '(nada)', pieza: f(st).label });
  }

  // 🔴 LA TABLA QUE DECIDE. Antes: Inicio decía «Aceptado» y la lista `ACCEPTED` — y en `expired` y
  // `pending_approval` era Inicio quien volcaba el crudo. `d03b1950` cerró esas dos; el DETALLE
  // seguía diciendo `ACCEPTED` mientras la lista ya decía «Aceptado».
  const malas = tabla.filter((f2) => !(f2.lista === f2.detalle && f2.detalle === f2.pieza));
  assert.deepEqual(malas, [],
    '🔴 dos pantallas dicen cosas distintas del MISMO presupuesto:\n     '
    + tabla.map((r) => `${r.st}: lista=«${r.lista}» detalle=«${r.detalle}» pieza=«${r.pieza}»`).join('\n     '));

  // Inicio lee de la misma pieza — comprobado sobre el código, porque su feed no pinta `.status-pill`.
  const home = soloCodigo(fs.readFileSync(path.join(DIR_JS, 'homeView.js'), 'utf8'));
  assert.match(home, /quoteStatusMeta\s*\(/, '🔴 Inicio ha dejado de leer de la pieza.');
});

test('SCRUM-820 · ✅ NEGATIVO: un estado desconocido no se pinta crudo en NINGUNA de las tres', async () => {
  const raro = 'ESTADO_FUTURO_V2';
  const uno = { id: 1, number: 1, status: raro, customerName: 'Ana Ruiz', total: '100.00',
    totalAmount: '100.00', currency: 'EUR', quoteNumber: 1, customer: 'Ana Ruiz', lines: [], items: [],
    createdAt: '2026-09-01T10:00:00.000Z', updatedAt: '2026-09-01T10:00:00.000Z' };

  const lista = await pildorasDe('renderQuotesListView', [uno]);
  assert.equal(lista.todoElTexto.includes(raro), false,
    '🔴 la LISTA vuelca el identificador interno de un estado desconocido.');

  const detalle = await pildorasDe('renderQuoteDetailView', uno, 1);
  assert.equal(detalle.todoElTexto.includes(raro), false,
    '🔴 la FICHA vuelca el identificador interno de un estado desconocido.');

  // Y la pieza, que es de donde salen las tres.
  assert.equal(String(pieza()(raro).label).includes(raro), false,
    '🔴 la pieza devuelve el identificador.');
});

test('SCRUM-820 · 🔴 el DETALLE y EQUIPO también LEEN de la pieza, no traducen', () => {
  // El guard de arriba ata `quotesListView` y `homeView`. Estas dos son las que faltaban: el
  // detalle tenía el ternario copiado y `teamView` su propio diccionario.
  for (const f of ['quotesDetailView.js', 'teamView.js']) {
    const codigo = soloCodigo(fs.readFileSync(path.join(DIR_JS, f), 'utf8'));
    assert.match(codigo, /quoteStatusMeta\s*\(/,
      `🔴 «${f}» no lee de \`quoteStatusMeta\`. Mientras decida el rótulo por su cuenta, vuelve la `
      + 'contradicción entre pantallas — que es el defecto, no la traducción que falta.');
    assert.equal(/\bst\.toUpperCase\(\)/.test(codigo), false,
      `🔴 ha vuelto el volcado en mayúsculas a «${f}».`);
  }
});
