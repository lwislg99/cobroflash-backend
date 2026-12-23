// tests/scrum1682-cantidades-dichas-con-palabras.test.mjs — SCRUM-1682
//
// Dos decisiones de Javier (16-nov-2026):
//   · c.21894 — «Sí: "un/una" + cosa = 1», y «dos horas y media» = 2,5.
//   · c.21938 — «Las horas van a "Tiempo en la obra", sin línea».
//
// Sin red y sin base. Lo que «contesta el modelo» está FABRICADO con la forma de la captura del ticket
// (`docs/master/evidencias/SCRUM-1658/capturas/09-parte-ordenado-390.png`): la respuesta real no se midió.
import test from 'node:test';
import assert from 'node:assert/strict';

const { sanearDictadoDelParte } = await import('../dist/modules/jobs/domain/parteDictado.js');

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'dist/modules/jobs/domain/parteDictado.js',
    de: 'if (!cabezas.includes(cosa))',
    a: 'if (false)',
    cae: 'SCRUM-1682 · 🔴 «un/una» sólo cuenta para SU cosa: no reabre el 1 inventado',
  },
  {
    fichero: 'dist/modules/jobs/domain/parteDictado.js',
    de: 'if (minutos !== undefined && esLineaDeHoras(descripcion, propuestaCruda, minutos))',
    a: 'if (false)',
    cae: 'SCRUM-1682 · el dictado del ticket: cantidad en lo dicho con palabras y ninguna línea de horas',
  },
  {
    fichero: 'dist/modules/jobs/domain/parteDictado.js',
    de: 'return dichos.length === 1 ? dichos[0] : undefined;',
    a: 'return dichos[0];',
    cae: 'SCRUM-1682 · 🔴 con dos tiempos dichos no se elige ni se suma: la línea se queda',
  },
];

const DICTADO = 'He cambiado los dos latiguillos del lavabo y la llave de escuadra, y he revisado el sifón que ' +
  'goteaba. Dos horas y media de trabajo yo solo. He puesto dos latiguillos de 40 centímetros, una llave de ' +
  'escuadra de media pulgada y un rollo de teflón.';

const lineasDelModelo = (uno, horas) => [
  { bloque: 'mano_obra', descripcion: 'Cambio de latiguillos del lavabo y llave de escuadra', unds: uno },
  { bloque: 'mano_obra', descripcion: 'Revisión de sifón', unds: uno },
  { bloque: 'mano_obra', descripcion: 'Horas de trabajo', unds: horas },
  { bloque: 'materiales', descripcion: 'Latiguillos de 40 centímetros', unds: 2 },
  { bloque: 'materiales', descripcion: 'Llave de escuadra de media pulgada', unds: uno },
  { bloque: 'materiales', descripcion: 'Rollo de teflón', unds: uno },
];

const una = (descripcion, unds, dictado, bloque = 'materiales') =>
  sanearDictadoDelParte([{ bloque, descripcion, unds }], dictado)[bloque][0]?.unds;

test('SCRUM-1682 · el dictado del ticket: cantidad en lo dicho con palabras y ninguna línea de horas', () => {
  // El modelo no es determinista (c.21949): con el número puesto o callado, el resultado es el mismo.
  for (const [uno, horas] of [[1, 2.5], [null, null]]) {
    const p = sanearDictadoDelParte(lineasDelModelo(uno, horas), DICTADO);
    assert.deepEqual(p.materiales, [
      { descripcion: 'Latiguillos de 40 centímetros', unds: 2 },
      { descripcion: 'Llave de escuadra de media pulgada', unds: 1 },
      { descripcion: 'Rollo de teflón', unds: 1 },
    ]);
    // Estas dos NO dicen número («la llave», «el sifón»): siguen sin él. La firma es «un/una».
    assert.deepEqual(p.mano_obra, [
      { descripcion: 'Cambio de latiguillos del lavabo y llave de escuadra' },
      { descripcion: 'Revisión de sifón' },
    ]);
    assert.equal(p.minutosDichos, 150, '🔴 las horas dichas se han perdido: ni línea ni tiempo');
    assert.ok(!p.cantidadesRetiradas.some((c) => c.descripcion === 'Horas de trabajo'));
  }
});

test('SCRUM-1682 · 🔴 «un/una» sólo cuenta para SU cosa: no reabre el 1 inventado', () => {
  assert.equal(una('Disco duro', 1, 'cambié una cámara y el disco duro'), undefined);
  assert.equal(una('Cámara', 1, 'cambié una cámara y el disco duro'), 1);
  assert.equal(una('Revisión de cámaras', 1, 'una vez revisadas las cámaras', 'mano_obra'), undefined);
  assert.equal(una('Revisión de una de las cámaras', 1, 'revisión de una de las cámaras', 'mano_obra'), undefined);
  assert.equal(una('Par de cables', null, 'puse un par de cables'), undefined, 'un par son dos');
  assert.equal(una('Cámaras', null, 'puse treinta y una cámaras'), undefined, '«treinta y una» no es una');
  // Lo que acompaña a la cosa no le presta su cantidad.
  assert.equal(una('Canaleta de cable', null, 'puse canaleta de cable y un cable'), undefined);
  // Y una cantidad distinta que sí se dijo manda.
  assert.equal(una('Cámara', 3, 'puse una cámara en la entrada y 3 en el patio'), 3);
});

test('SCRUM-1682 · «y media» suma medio, en la cantidad también', () => {
  assert.equal(una('Metros de cable', 2.5, 'puse dos metros y medio de cable'), 2.5);
  assert.equal(una('Desplazamiento', 1.5, 'una hora y media de desplazamiento', 'mano_obra'), 1.5);
  assert.equal(una('Metros de cable', 3.5, 'puse dos metros y medio de cable'), undefined);
});

test('SCRUM-1682 · las formas de decir el tiempo', () => {
  const min = (d) => sanearDictadoDelParte([{ bloque: 'mano_obra', descripcion: 'Ajuste' }], d).minutosDichos;
  assert.equal(min('ajuste, tres horas'), 180);
  assert.equal(min('ajuste, media hora'), 30);
  assert.equal(min('ajuste, hora y media'), 90);
  assert.equal(min('ajuste, una hora y cuarto'), 75);
  assert.equal(min('ajuste, 2 horas y 20 minutos'), 140);
  assert.equal(min('ajuste, 1,5 horas.'), 90);
  assert.equal(min('ajuste, 2 h'), 120);
  // No es tiempo de trabajo, o no se sabe leer entero: no se dice nada.
  assert.equal(min('ajuste'), undefined);
  assert.equal(min('ajuste, media hora de desplazamiento'), undefined);
  assert.equal(min('llegué a las dos horas'), undefined);
  assert.equal(min('ajuste, treinta y cinco horas'), undefined, '🔴 ha leído «cinco»');
  assert.equal(min('central de 24 horas'), undefined);
});

test('SCRUM-1682 · 🔴 con dos tiempos dichos no se elige ni se suma: la línea se queda', () => {
  const p = sanearDictadoDelParte(
    [{ bloque: 'mano_obra', descripcion: 'Horas de trabajo', unds: 2 }],
    'dos horas en el baño y tres horas en la cocina',
  );
  assert.equal(p.minutosDichos, undefined);
  assert.deepEqual(p.mano_obra, [{ descripcion: 'Horas de trabajo', unds: 2 }]);
});

test('SCRUM-1682 · sólo horas: la propuesta no está vacía; y sin respuesta del modelo, sí', () => {
  const p = sanearDictadoDelParte([{ bloque: 'mano_obra', descripcion: 'Horas de trabajo', unds: 2 }], 'dos horas de trabajo');
  assert.equal(p.vacia, false);
  assert.equal(p.minutosDichos, 120);
  const caido = sanearDictadoDelParte(null, 'dos horas de trabajo');
  assert.equal(caido.vacia, true);
  assert.equal(caido.minutosDichos, undefined);
});

test('SCRUM-1682 · una línea con trabajo dentro no se quita aunque nombre las horas', () => {
  const p = sanearDictadoDelParte(
    [{ bloque: 'mano_obra', descripcion: 'Dos horas de limpieza del cuadro', unds: 2 }], 'dos horas de limpieza del cuadro');
  assert.equal(p.mano_obra.length, 1);
});
