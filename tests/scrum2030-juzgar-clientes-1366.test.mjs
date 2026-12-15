// tests/scrum2030-juzgar-clientes-1366.test.mjs — SCRUM-2030 (J2) / SCRUM-711
//
// El juicio de `scripts/guard-clientes-1366.mjs`, sin navegador. El guard mide la lista de clientes
// en Edge y todavía NO se registra en `guards:visuales` (sale rojo hasta que S2 cure el CSS), así que
// hoy no corre en ningún sitio: SCRUM-711 lo daría por huérfano. Su juicio sí corre aquí, en la tanda:
// `juzgar()` y `juzgarSiembra()` sobre medidas SINTÉTICAS con la misma forma que devuelve su `MEDIR`.
// Ésta es la prueba que cita su entrada en `DECLARADOS` de `tests/scrum711-guards-sin-sitio.test.mjs`.
import test from 'node:test';
import assert from 'node:assert/strict';
import { juzgar, juzgarSiembra, clientesDeEjemplo, NOTA_LARGA } from '../scripts/guard-clientes-1366.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // ① ciego: la nota puede estirar la fila y el guard no lo dice.
    fichero: 'scripts/guard-clientes-1366.mjs',
    de: '  if (f5.alto !== s5.alto) h.push(`${ancho} → ① la fila del cliente con nota mide ${f5.alto} px y sin la nota ${s5.alto} px: la nota cambia la tabla`);\n',
    a: '  if (false) h.push(`${ancho} → ① la fila del cliente con nota mide ${f5.alto} px y sin la nota ${s5.alto} px: la nota cambia la tabla`);\n',
    cae: 'SCRUM-2030 · juzgar ①: la fila #5 que mide más con la nota que sin ella sale como hallazgo',
  },
  {
    // ② ciego: la tabla puede desbordar su caja y el guard no lo dice.
    fichero: 'scripts/guard-clientes-1366.mjs',
    de: '  if (m.caja.scrollWidth > m.caja.clientWidth) h.push(`${ancho} → ② la tabla desborda su caja: scrollWidth ${m.caja.scrollWidth} > clientWidth ${m.caja.clientWidth}`);\n',
    a: '  if (false) h.push(`${ancho} → ② la tabla desborda su caja: scrollWidth ${m.caja.scrollWidth} > clientWidth ${m.caja.clientWidth}`);\n',
    cae: 'SCRUM-2030 · juzgar ②: la tabla que desborda su caja sale como hallazgo',
  },
];

/**
 * Una medida sintética con la forma de `MEDIR`: ventana, página, caja, tabla, columnas y filas.
 * Por defecto, LIMPIA: nada desborda y los botones acaban dentro de la caja y de la ventana.
 */
function medida({ altoF5 = 41, caja = {}, ventana = 1366, pagina = {}, botonesF5 } = {}) {
  const c = { clientWidth: 1068, scrollWidth: 1068, derecha: 1341, ...caja };
  const botones = botonesF5 || [
    { texto: 'Portal', izquierda: 1200, derecha: 1260 },
    { texto: 'Historial', izquierda: 1266, derecha: 1330 },
  ];
  return {
    ventana,
    pagina: { scrollWidth: ventana, clientWidth: ventana, ...pagina },
    caja: c,
    tabla: c.scrollWidth,
    columnas: ['Nombre 200', 'Notas 220', '· 257'],
    filas: [
      { numero: '5', alto: altoF5, botones },
      { numero: '4', alto: 41, botones: [{ texto: 'Portal', izquierda: 1200, derecha: 1260 }] },
    ],
  };
}
const vacia = () => ({ hallazgos: [], ciegos: [] });

test('SCRUM-2030 · juzgar ①: la fila #5 que mide más con la nota que sin ella sale como hallazgo', () => {
  const r = juzgar('escritorio', medida({ altoF5: 171 }), medida({ altoF5: 41 }), vacia());
  assert.equal(r.hallazgos.length, 1, 'esperaba un solo hallazgo, el ①: ' + JSON.stringify(r.hallazgos));
  assert.ok(r.hallazgos[0].includes('①') && r.hallazgos[0].includes('171') && r.hallazgos[0].includes('41'),
    '🔴 la fila del cliente mide 171 px con nota y 41 sin ella, y el juicio no lo dice como ①: ' + JSON.stringify(r.hallazgos));
});

test('SCRUM-2030 · juzgar ②: la tabla que desborda su caja sale como hallazgo', () => {
  const m = medida({ caja: { scrollWidth: 1250, clientWidth: 1068 } });
  const r = juzgar('escritorio', m, medida(), vacia());
  assert.equal(r.hallazgos.length, 1, 'esperaba un solo hallazgo, el ②: ' + JSON.stringify(r.hallazgos));
  assert.ok(r.hallazgos[0].includes('②') && r.hallazgos[0].includes('1250') && r.hallazgos[0].includes('1068'),
    '🔴 la tabla mide 1250 en una caja de 1068 y el juicio no lo dice como ②: ' + JSON.stringify(r.hallazgos));
});

test('SCRUM-2030 · juzgar ③: un botón que acaba fuera de la caja o de la ventana sale como hallazgo', () => {
  // Fuera de la CAJA (1341) aunque dentro de la ventana (1366): el tope es el menor de los dos.
  const fueraDeCaja = medida({ botonesF5: [{ texto: 'Portal', izquierda: 1347, derecha: 1360 }] });
  const r1 = juzgar('escritorio', fueraDeCaja, medida(), vacia());
  assert.equal(r1.hallazgos.length, 1, JSON.stringify(r1.hallazgos));
  assert.ok(r1.hallazgos[0].includes('③') && r1.hallazgos[0].includes('«Portal»') && r1.hallazgos[0].includes('1341'),
    '🔴 «Portal» acaba en x=1360 con la caja en x=1341 y el juicio no lo dice como ③: ' + JSON.stringify(r1.hallazgos));

  // Fuera de la VENTANA (1366) aunque la caja llegue más lejos (1400).
  const fueraDeVentana = medida({ caja: { derecha: 1400 }, botonesF5: [{ texto: 'Historial', izquierda: 1370, derecha: 1390 }] });
  const r2 = juzgar('escritorio', fueraDeVentana, medida(), vacia());
  assert.equal(r2.hallazgos.length, 1, JSON.stringify(r2.hallazgos));
  assert.ok(r2.hallazgos[0].includes('③') && r2.hallazgos[0].includes('«Historial»') && r2.hallazgos[0].includes('1366'),
    '🔴 «Historial» acaba en x=1390 con la ventana en 1366 y el juicio no lo dice como ③: ' + JSON.stringify(r2.hallazgos));
});

test('SCRUM-2030 · juzgar: una medida LIMPIA no deja ningún hallazgo', () => {
  const r = juzgar('escritorio', medida(), medida(), vacia());
  assert.deepEqual(r.hallazgos, [], '🔴 un juicio que acusa a una lista sana no distingue nada');
  assert.deepEqual(r.ciegos, []);
});

test('SCRUM-2030 · juzgar apunta en la MISMA lista que recibe y devuelve el mismo objeto (SCRUM-1392 ④)', () => {
  const previo = 'movil → un hallazgo de antes';
  const suyas = { hallazgos: [previo], ciegos: [] };
  const lista = suyas.hallazgos;
  const fuera = medida({ botonesF5: [{ texto: 'Portal', izquierda: 1347, derecha: 1409 }] });
  const r = juzgar('escritorio', fuera, medida(), suyas);
  assert.equal(r, suyas, '🔴 juzgar no devuelve el `suyas` que recibió');
  assert.equal(r.hallazgos, lista, '🔴 juzgar ha cambiado la lista por otra: lo apuntado se perdería si el caso lanza después');
  assert.equal(lista.length, 2, 'la lista recibida tiene que conservar lo previo y sumar el ③: ' + JSON.stringify(lista));
  assert.equal(lista[0], previo);
  assert.ok(lista[1].includes('③'), JSON.stringify(lista));
});

test('SCRUM-2030 · clientesDeEjemplo: la nota larga va en el #5, sin notas todas vacías, y los teléfonos son de prueba', () => {
  const con = clientesDeEjemplo(true);
  const sin = clientesDeEjemplo(false);
  assert.ok(con.length > 0 && con.length === sin.length, 'población: ' + con.length + ' con nota, ' + sin.length + ' sin nota');
  assert.ok(NOTA_LARGA.length > 200, 'la nota de ejemplo tiene que ser larga: ' + NOTA_LARGA.length);
  const c5 = con.find((c) => c.numero === 5);
  assert.ok(c5, 'no hay cliente #5 en los datos de ejemplo');
  assert.equal(c5.notes, NOTA_LARGA);
  assert.deepEqual(con.filter((c) => c.numero !== 5).map((c) => c.notes), con.filter((c) => c.numero !== 5).map(() => ''));
  assert.deepEqual(sin.map((c) => c.notes), sin.map(() => ''), '🔴 con `false` queda alguna nota');

  const telefonos = [...con, ...sin].flatMap((c) => [c.phone, c.mobile]).filter((t) => t != null);
  assert.ok(telefonos.length > 0, '🔴 CIEGO: ningún teléfono que mirar');
  const reales = telefonos.filter((t) => !String(t).startsWith('340'));
  assert.deepEqual(reales, [], '🔴 un dato de ejemplo lleva un teléfono que no es del rango imposible (SCRUM-262)');
});

test('SCRUM-2030 · juzgarSiembra: sin lo sembrado sale un ciego; con lo sembrado, nada', () => {
  const sinVer = juzgarSiembra('alto', []);
  assert.equal(sinVer.length, 1, JSON.stringify(sinVer));
  assert.ok(sinVer[0].includes('CONTROL «alto»'), JSON.stringify(sinVer));
  assert.deepEqual(juzgarSiembra('alto', ['siembra → ① la fila del cliente con nota mide 341 px y sin la nota 41 px']), []);

  // «ancho» pide los DOS: el desborde de la caja (②) y el botón fuera (③).
  assert.equal(juzgarSiembra('ancho', ['siembra → ② la tabla desborda su caja']).length, 1);
  assert.deepEqual(juzgarSiembra('ancho', ['siembra → ② la tabla desborda su caja', 'siembra → ③ «Portal» fuera']), []);
});
