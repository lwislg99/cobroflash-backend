// tests/scrum2198e-listas-de-alarmas.test.mjs — SCRUM-2198e
//
// Las listas de fábrica de alarmas y su validación. Lo peligroso es una revisión que sale completa sin serlo.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PLANTILLAS_DE_ALARMA, itemsDeFabrica, validarItems, validarContestada, casillasDe, sinContestar, estaCompleta,
  TEXTO_PUNTO_MAX, NOTA_MAX, PUNTOS_MAX,
} from '../dist/modules/jobs/domain/listasDeAlarmas.js';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/jobs/domain/listasDeAlarmas.ts', de: 'maximoMeses: 14,', a: 'maximoMeses: 15,', cae: 'SCRUM-2198e ①' },
  { fichero: 'src/modules/jobs/domain/listasDeAlarmas.ts', de: 'intervaloMeses: 3,', a: 'intervaloMeses: 4,', cae: 'SCRUM-2198e ①' },
  { fichero: 'src/modules/jobs/domain/listasDeAlarmas.ts', de: "    ['test-automaticos', 'Las señales de test automático salen enviadas en el registro'],\n  ]),\n  ...tramo('Al terminar', anexo2('Situación", a: "  ]),\n  ...tramo('Al terminar', anexo2('Situación", cae: 'SCRUM-2198e ③' },
  { fichero: 'src/modules/jobs/domain/listasDeAlarmas.ts', de: 'suyas.length === claves.length && ', a: '', cae: 'SCRUM-2198e ④' },
  { fichero: 'src/modules/jobs/domain/listasDeAlarmas.ts', de: "if (vistos.has(o.id)) return mal('id_repetido', donde);", a: '', cae: 'SCRUM-2198e ④' },
  { fichero: 'src/modules/jobs/domain/listasDeAlarmas.ts', de: "p.ambito === 'elemento' && ids.length > 0", a: "p.ambito === 'elemento'", cae: 'SCRUM-2198e ⑤' },
  { fichero: 'src/modules/jobs/domain/listasDeAlarmas.ts', de: "if (!validas.has(clave)) return mal('casilla_no_valida', donde);", a: '', cae: 'SCRUM-2198e ⑥' },
  { fichero: 'src/modules/jobs/domain/listasDeAlarmas.ts', de: "if (porCasilla.has(clave)) return mal('casilla_repetida', donde);", a: '', cae: 'SCRUM-2198e ⑥' },
  { fichero: 'src/modules/jobs/domain/listasDeAlarmas.ts', de: 'casillas.flatMap((c) => porCasilla.get(claveDe(c)) ?? [])', a: '[...porCasilla.values()]', cae: 'SCRUM-2198e ⑦' },
  { fichero: 'src/modules/jobs/domain/listasDeAlarmas.ts', de: 'RESULTADOS_DE_PUNTO.includes(r.resultado as ResultadoPunto) && (', a: '(', cae: 'SCRUM-2198e ⑧' },
  { fichero: 'src/modules/jobs/domain/listasDeAlarmas.ts', de: " && (r.resultado !== 'mal' || !!r.nota?.trim())", a: '', cae: 'SCRUM-2198e ⑩' },
  { fichero: 'src/modules/jobs/domain/listasDeAlarmas.ts', de: '!!r.nota?.trim()', a: 'r.nota !== null', cae: 'SCRUM-2198e ⑩' },
  { fichero: 'src/modules/jobs/domain/listasDeAlarmas.ts', de: '    const fotos = validarFotos(r.fotos);', a: "    if (resultado === 'mal' && !r.nota) return mal('nota_no_valida', donde);\n    const fotos = validarFotos(r.fotos);", cae: 'SCRUM-2198e ⑩' },
  { fichero: 'src/modules/jobs/domain/listasDeAlarmas.ts', de: 'items.length > 0 && sinContestar', a: 'sinContestar', cae: 'SCRUM-2198e ⑧' },
  { fichero: 'src/modules/jobs/domain/listasDeAlarmas.ts', de: '&& elementos.includes(p.elementoId)', a: '', cae: 'SCRUM-2198e ⑨' },
];

const [anual, trimestral] = PLANTILLAS_DE_ALARMA;
const punto = (id, ambito = 'instalacion') => ({ id, seccion: 'S', texto: 'T', ambito });
const ITEMS = [punto('a'), punto('b', 'elemento')];
const SHA = 'a'.repeat(64);
const resp = (puntoId, elementoId = null, resultado = 'bien', mas = {}) => ({ puntoId, elementoId, resultado, nota: null, fotos: [], ...mas });
const error = (r) => (r.ok ? 'ok' : r.error);
const contestada = (respuestas, elementos = [7, 8], piezas = []) => validarContestada({ respuestas, piezas }, ITEMS, elementos);

test('SCRUM-2198e ① · los plazos son los del art. 43: anual 12 y tope 14, trimestral 3 y tope 4', () => {
  assert.deepEqual(PLANTILLAS_DE_ALARMA.map((p) => [p.clave, p.intervaloMeses, p.maximoMeses, p.citaDelPlazo]), [
    ['alarma_anual', 12, 14, 'RD 2364/1994, art. 43.2'],
    ['alarma_trimestral', 3, 4, 'RD 2364/1994, art. 43.1'],
  ]);
});

test('SCRUM-2198e ② · las dos listas pasan su propia validación y lo que la norma no pide va marcado', () => {
  for (const p of PLANTILLAS_DE_ALARMA) {
    const items = itemsDeFabrica(p);
    assert.ok(items.length > 10, 'sin puntos no se ha mirado nada');
    assert.deepEqual(validarItems(items), { ok: true, valor: items });
    assert.match(p.fechaDelTexto, /^\d{4}-\d\d-\d\d$/);
    assert.equal(items.filter((i) => i.ambito === 'elemento').length, 1);
  }
  const practica = (p) => p.puntos.filter((x) => x.fuente.tipo === 'practica').map((x) => x.id);
  assert.deepEqual(practica(anual), ['fuera-de-pruebas']);
  assert.deepEqual(practica(trimestral), ['central-en-pruebas', 'fuera-de-pruebas']);
  // Ningún texto promete lo que YaQu no puede: ni que se cumple la norma, ni un libro oficial.
  const textos = PLANTILLAS_DE_ALARMA.flatMap((p) => [p.nombre, ...p.puntos.map((x) => x.texto)]).join('\n').toLowerCase();
  const estan = (palabras) => palabras.filter((w) => textos.includes(w));
  assert.deepEqual(estan(['registro', 'revisión']), ['registro', 'revisión'], 'el buscador no ve lo que sí está');
  assert.deepEqual(estan(['cumple', 'homologad', 'oficial', 'libro']), []);
});

test('SCRUM-2198e ③ · la anual ya mira todo lo de la trimestral, menos lo de hacerla a distancia', () => {
  const OTRO_NOMBRE = {
    bateria: ['salidas-sin-red', 'carga-bateria'],
    'aviso-red': ['fallo-red'],
    'aviso-bateria': ['fallo-bateria'],
    'avisos-por-todas-las-vias': ['envio-alarma', 'alarma-via-secundaria'],
    'registro-incidencias': ['registro-inicial', 'registro-final'],
  };
  const enLaAnual = new Set(anual.puntos.map((p) => p.id));
  const faltan = trimestral.puntos
    .filter((p) => !(OTRO_NOMBRE[p.id] ?? [p.id]).every((id) => enLaAnual.has(id)))
    .map((p) => p.id);
  assert.deepEqual(faltan, ['distancia-certificada', 'distancia-cada-mes', 'distancia-colaboracion']);
});

test('SCRUM-2198e ④ · `items` es una forma cerrada', () => {
  const con = (cambio) => error(validarItems([{ ...punto('a'), ...cambio }]));
  assert.equal(con({}), 'ok');
  assert.equal(con({ precio: 3 }), 'forma_no_valida');
  assert.equal(error(validarItems([{ id: 'a', seccion: 'S', texto: 'T' }])), 'forma_no_valida');
  assert.equal(error(validarItems([null])), 'forma_no_valida');
  assert.equal(con({ id: 'Con Espacios' }), 'id_no_valido');
  assert.equal(con({ seccion: '  ' }), 'seccion_no_valida');
  assert.equal(con({ texto: 'x'.repeat(TEXTO_PUNTO_MAX + 1) }), 'texto_no_valido');
  assert.equal(con({ texto: 'x'.repeat(TEXTO_PUNTO_MAX) }), 'ok');
  assert.equal(con({ ambito: 'cliente' }), 'ambito_no_valido');
  assert.equal(error(validarItems([punto('a'), punto('a')])), 'id_repetido');
  for (const b of [[], null, {}, Array.from({ length: PUNTOS_MAX + 1 }, (_, i) => punto(`p${i}`))]) {
    assert.equal(error(validarItems(b)), 'items_no_validos');
  }
});

test('SCRUM-2198e ⑤ · el punto por elemento se repite en cada uno, y sin elementos se contesta una vez', () => {
  assert.deepEqual(casillasDe(ITEMS, [7, 8, 7]), [
    { puntoId: 'a', elementoId: null }, { puntoId: 'b', elementoId: 7 }, { puntoId: 'b', elementoId: 8 },
  ]);
  assert.deepEqual(casillasDe(ITEMS, []), [{ puntoId: 'a', elementoId: null }, { puntoId: 'b', elementoId: null }]);
  assert.equal(estaCompleta(ITEMS, [], [resp('a')]), false, '🔴 completa sin haber probado un detector');
});

test('SCRUM-2198e ⑥ · solo se contesta lo que está en la lista, y una vez', () => {
  assert.equal(error(contestada([resp('a'), resp('b', 7)])), 'ok');
  assert.equal(error(contestada([resp('z')])), 'casilla_no_valida');
  assert.equal(error(contestada([resp('b', 99)])), 'casilla_no_valida', 'un elemento de otra instalación');
  assert.equal(error(contestada([resp('b')])), 'casilla_no_valida', 'habiendo elementos, hay que decir cuál');
  assert.equal(error(contestada([resp('a', 7)])), 'casilla_no_valida');
  assert.equal(error(contestada([resp('a'), resp('a', null, 'mal')])), 'casilla_repetida');
  assert.equal(error(contestada([resp('a', null, 'regular')])), 'resultado_no_valido');
  assert.equal(error(contestada([resp('a', null, 'bien', { firmado: true })])), 'forma_no_valida');
  assert.equal(error(contestada([resp('a', null, 'bien', { nota: 'x'.repeat(NOTA_MAX + 1) })])), 'nota_no_valida');
  for (const fotos of [[{ id: 1, sha256: 'corto' }], [{ id: 0, sha256: SHA }], [{ id: 1, sha256: SHA }, { id: 1, sha256: SHA }], null]) {
    assert.equal(error(contestada([resp('a', null, 'bien', { fotos })])), 'fotos_no_validas');
  }
  assert.equal(error(validarContestada({ respuestas: [] }, ITEMS, [])), 'forma_no_valida');
});

test('SCRUM-2198e ⑦ · lo mismo en otro orden sale igual, con la nota limpia y las fotos', () => {
  const foto = { fotos: [{ id: 3, sha256: SHA }] };
  const x = contestada([resp('b', 8, 'mal', { nota: ' No salta ', ...foto }), resp('a'), resp('b', 7, 'no_aplica', { nota: '  ' })]);
  const y = contestada([resp('a'), resp('b', 7, 'no_aplica'), resp('b', 8, 'mal', { nota: 'No salta', ...foto })]);
  assert.equal(x.ok, true);
  assert.equal(JSON.stringify(x), JSON.stringify(y));
  assert.equal(x.valor.respuestas[2].nota, 'No salta');
});

test('SCRUM-2198e ⑧ · completa = nada sin contestar; un «mal» con nota cuenta y una nota sola no', () => {
  const todas = [resp('a', null, 'mal', { nota: 'No carga' }), resp('b', 7, 'no_aplica'), resp('b', 8)];
  assert.equal(estaCompleta(ITEMS, [7, 8], todas), true);
  assert.deepEqual(sinContestar(ITEMS, [7, 8], todas.slice(0, 2)), [{ puntoId: 'b', elementoId: 8 }]);
  const aMedias = [...todas.slice(0, 2), resp('b', 8, null, { nota: 'Local cerrado' })];
  assert.equal(error(contestada(aMedias)), 'ok');
  assert.deepEqual(sinContestar(ITEMS, [7, 8], aMedias), [{ puntoId: 'b', elementoId: 8 }]);
  assert.equal(estaCompleta(ITEMS, [7, 8], aMedias), false);
  assert.equal(estaCompleta([], [], []), false, '🔴 una lista vacía no es una revisión hecha');
});

test('SCRUM-2198e ⑩ · un «mal» sin nota se guarda, pero sigue pendiente hasta que se escribe', () => {
  const con = (nota) => [resp('a', null, 'mal', { nota }), resp('b', 7)];
  for (const nota of [null, '   ']) {
    assert.equal(error(contestada(con(nota), [7])), 'ok', 'hay que poder guardarlo a medias');
    assert.deepEqual(sinContestar(ITEMS, [7], con(nota)), [{ puntoId: 'a', elementoId: null }]);
    assert.equal(estaCompleta(ITEMS, [7], con(nota)), false, '🔴 completa sin decir qué falla');
  }
  assert.equal(estaCompleta(ITEMS, [7], con('No carga')), true);
  assert.equal(estaCompleta(ITEMS, [7], [resp('a', null, 'no_aplica'), resp('b', 7)]), true, 'solo «mal» la exige');
});

test('SCRUM-2198e ⑨ · las piezas van a un elemento suyo o a la instalación, con cantidad', () => {
  const pieza = (cambio) => error(contestada([], [7], [{ elementoId: 7, descripcion: 'Batería 12 V', cantidad: 1, ...cambio }]));
  assert.equal(pieza({}), 'ok');
  assert.equal(pieza({ elementoId: null }), 'ok');
  assert.equal(pieza({ elementoId: 99 }), 'elemento_no_valido');
  assert.equal(pieza({ descripcion: ' ' }), 'descripcion_no_valida');
  for (const cantidad of [0, -1, NaN, Infinity, '2']) assert.equal(pieza({ cantidad }), 'cantidad_no_valida');
  assert.equal(pieza({ precio: 10 }), 'forma_no_valida');
});
