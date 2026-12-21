// SCRUM-2098 (S1) · LA COMPETENCIA POR EL CAMPO YA NO TIRA LA SUGERENCIA DEL MODELO: LA ENSEÑA COMO DUDA.
//
// La sexta comprobación del filtro `laPistaSeTira` (motor.ts, SCRUM-1956g), hoy `pisaUnCampoReconocido`: «el campo
// ya lo llena otra columna de título reconocido».
// Medido en SCRUM-2093: le quitaba 23 puntos a Qwen en el examen ciego H6. Decisión del orquestador (SCRUM-2093
// c.23774, por la delegación de SCRUM-1656): la regla SE QUEDA, pero lo que tumba se enseña con la marca `discrepa`
// que ya existía, y decide la persona. Las otras cinco reglas siguen tirando la sugerencia.
//
// Lo que este fichero exige:
//   ① lo que tumba la regla 6 sale como sugerencia con `discrepa: true`, también en una columna SIN decidir;
//   ② la sugerencia no cambia el plan: el mapeo y las filas son los mismos con modelo y sin él (ley ①);
//   ③ las reglas 1 a 5 siguen tirando (controles negativos);
//   ④ una sugerencia que no choca con nada, en una columna sin decidir, sigue SIN `discrepa`.
//
// Motor real de `dist/`, sin red ni base; datos 100 % sintéticos.

import test from 'node:test';
import assert from 'node:assert/strict';
import { leerFichero, analizar } from '../dist/modules/system/domain/importadorClientes/motor.js';
import { crearCerebro } from '../dist/core/cerebro/cerebro.js';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { // la regla 6 vuelve a tirar la sugerencia en silencio, como antes de SCRUM-2098.
    fichero: 'dist/modules/system/domain/importadorClientes/motor.js',
    de: 'const duda = pisaUnCampoReconocido(j, rol, columnas, datosDe);',
    a: 'const duda = pisaUnCampoReconocido(j, rol, columnas, datosDe); if (duda) return;',
    cae: 'SCRUM-2098 · ① lo que tumba la regla 6 sale como duda (discrepa), en una columna sin decidir y en una reconocida',
  },
  { // la sugerencia sale, pero sin la marca: en una columna sin decidir se leería como una pista limpia.
    fichero: 'dist/modules/system/domain/importadorClientes/motor.js',
    de: "discrepa: duda || col.origen !== 'ninguno'",
    a: "discrepa: col.origen !== 'ninguno'",
    cae: 'SCRUM-2098 · ① lo que tumba la regla 6 sale como duda (discrepa), en una columna sin decidir y en una reconocida',
  },
];

const tablaDe = (lineas) => leerFichero(Buffer.from(lineas.join('\n'), 'utf8'));
/** El cerebro contesta `sugerido` (un rol por columna), como el adaptador «falso» del banco. */
const cerebro = (sugerido) => crearCerebro({ adaptador: 'falso', guion: { 'importador.mapeo_columnas': {
  salida: { filaCabecera: 1, columnas: Object.fromEntries(sugerido.map((r, j) => [`c${j}`, r])) } } } });
const sug = (plan, j) => (plan.columnas[j].sugerencia ? `${plan.columnas[j].sugerencia.rol}${plan.columnas[j].sugerencia.discrepa ? '!' : ''}` : null);
const roles = (plan) => plan.columnas.map((c) => `${c.rol}/${c.origen}`);
/** Lo que se importaría si la persona no toca nada: el mapeo y cada fila con su estado. */
const plano = (plan) => JSON.stringify({ mapeo: plan.mapeo, filas: plan.filas });

// «Avisos» (fuera del diccionario): 2 teléfonos de 4. El contenido no la decide (la mitad justa no es mayoría) y el
// comprobador de teléfono no desmiente la pista. Solo la regla 6 la tumba: «Teléfono», reconocida, ya llena el campo.
const AVISOS = (cab) => [
  `Nombre;${cab};Avisos;Señas;CP`,
  'Ana Gómez;612345678;934000111;C/ Mayor 1;28001',
  'Eva Martín;633445566;llamar tarde;Avda. de la Paz 22;46001',
  'Luis Pardo;655000111;965000022;Plaza Real 3;08001',
  'Sara Vidal;699111222;no molestar;C/ Luna 4;41001',
];
const NOMBRE_APELLIDOS = [
  'Nombre;Apellidos;Teléfono;Señas',
  'Antonio;Molina Vidal;612345678;C/ Mayor 1',
  'Rosa;Serra Puig;633445566;Avda. de la Paz 22',
];

test('SCRUM-2098 · ① lo que tumba la regla 6 sale como duda (discrepa), en una columna sin decidir y en una reconocida', async () => {
  const p = await analizar(await tablaDe(AVISOS('Teléfono')), { cerebro: cerebro(['nombre', 'telefono', 'telefono', 'direccion', 'cp']) });
  assert.equal(p.cerebro.ok, true, 'CONTROL: el modelo contestó');
  assert.deepEqual(roles(p), ['nombre/diccionario', 'telefono/diccionario', 'ignorar/ninguno', 'ignorar/ninguno', 'cp/diccionario']);
  assert.equal(sug(p, 2), 'telefono!', '«teléfono» sobre «Avisos» choca con «Teléfono»: se enseña, marcado como duda');
  assert.deepEqual(p.columnas[2].sugerencia, { rol: 'telefono', origen: 'modelo', modelo: p.columnas[2].sugerencia?.modelo, discrepa: true });
  assert.equal(sug(p, 3), 'direccion', 'CONTROL ④: la pista que no choca con nada, en una columna sin decidir, sale sin discrepa');

  // En una columna RECONOCIDA: «Apellidos» → nombre, con «Nombre» reconocida. Antes se tiraba; ahora es una duda.
  const h = await analizar(await tablaDe(NOMBRE_APELLIDOS), { cerebro: cerebro(['nombre', 'nombre', 'telefono', 'direccion']) });
  assert.deepEqual(roles(h), ['nombre/diccionario', 'apellidos/diccionario', 'telefono/diccionario', 'ignorar/ninguno']);
  assert.equal(sug(h, 1), 'nombre!', '«nombre» sobre «Apellidos»: el campo ya lo llena «Nombre»; se enseña como duda');

  // CONTROL NEGATIVO: sin título reconocido de teléfono («Otro»), la regla 6 no dispara y la MISMA pista sobre la
  // MISMA columna sale limpia. La marca la pone la regla, no la columna.
  const q = await analizar(await tablaDe(AVISOS('Otro')), { cerebro: cerebro(['nombre', 'telefono', 'telefono', 'direccion', 'cp']) });
  assert.notEqual(q.columnas[1].origen, 'diccionario', 'CONTROL: «Otro» no es un título reconocido');
  assert.equal(sug(q, 2), 'telefono', 'sin reconocida que llene el campo, la pista sale sin discrepa');
});

test('SCRUM-2098 · ② la duda no cambia el plan: mapeo y filas iguales con modelo y sin él', async () => {
  for (const [lineas, sugerido] of [
    [AVISOS('Teléfono'), ['nombre', 'telefono', 'telefono', 'direccion', 'cp']],
    [NOMBRE_APELLIDOS, ['nombre', 'nombre', 'telefono', 'direccion']],
  ]) {
    const sin = await analizar(await tablaDe(lineas), { cerebro: crearCerebro() });
    const con = await analizar(await tablaDe(lineas), { cerebro: cerebro(sugerido) });
    assert.ok(con.columnas.some((c) => c.sugerencia?.discrepa), 'CONTROL: hay una duda en el plan con modelo');
    assert.equal(plano(con), plano(sin), `${lineas[0]}: la duda no cambia lo que se importaría`);
  }
});

test('SCRUM-2098 · ③ las reglas 1 a 5 siguen tirando la sugerencia', async () => {
  // Regla 4: «ignorar» sobre un título reconocido. (No reclama ningún campo: la regla 6 no entra.)
  const h = await analizar(await tablaDe(NOMBRE_APELLIDOS), { cerebro: cerebro(['ignorar', 'apellidos', 'telefono', 'direccion']) });
  assert.equal(sug(h, 0), null, '«ignorar» sobre «Nombre» se tira');
  assert.equal(sug(h, 3), 'direccion', 'CONTROL: el modelo llegó a este fichero');

  // Regla 3: la columna la decidió el CONTENIDO, «ignorar» incluido (H4b, «TELEFONO PORTERO»): «teléfono» también
  // chocaría con «Teléfono», pero lo tira antes la regla 3.
  const b = await analizar(await tablaDe([
    'Nombre;Teléfono;Tel. portería;Señas',
    'Ana Gómez;612345678;934000111;C/ Mayor 1',
    'Eva Martín;633445566;965000022;Avda. de la Paz 22',
  ]), { cerebro: cerebro(['nombre', 'telefono', 'telefono', 'direccion']) });
  assert.equal(sug(b, 2), null, 'sobre una columna decidida por contenido no sale ni como duda');

  // Regla 1: un rol comprobable que el contenido desmiente. Regla 2: un rol de texto sobre teléfonos y NIF.
  const c = await analizar(await tablaDe([
    'Email;Provincia;NOM.;Señas',
    'ana@example.com;Madrid;612345678;C/ Mayor 1',
    'eva@example.com;Almería;11111111H;Avda. de la Paz 22',
    'luis@example.com;Madrid;655000111;Plaza Real 3',
    'sara@example.com;Badajoz;44444444A;C/ Luna 4',
  ]), { cerebro: cerebro(['correo', 'provincia', 'nombre', 'correo']) });
  assert.equal(sug(c, 2), null, 'regla 2: «nombre» sobre teléfonos y NIF se tira');
  assert.equal(sug(c, 3), null, 'regla 1: «correo» sobre direcciones se tira (el contenido lo desmiente)');
});
