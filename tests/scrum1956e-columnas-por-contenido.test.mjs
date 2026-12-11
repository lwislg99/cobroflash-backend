// SCRUM-1956e (S1) · UNA COLUMNA CON DATOS Y CABECERA FUERA DEL DICCIONARIO YA NO SE QUEDA EN «IGNORAR»
// SI SU CONTENIDO SE PUEDE COMPROBAR.
//
// El banco de SCRUM-1949, desglosado por causa (S3), dice que con NIF válido y 0 ediciones se pierden
// puntos en columnas cuya cabecera no está en el diccionario cerrado y que traen teléfonos, correos o
// CP. La cura NO lee la cabecera (ni listas de abreviaturas, ni «se parece a»): decide el CONTENIDO, con
// los comprobadores que el motor ya tenía. La columna toma teléfono, correo, NIF o CP SOLO si la
// MAYORÍA estricta de sus celdas no vacías valida, y SOLO si no compite por el mismo campo del cliente
// con otra columna: si compite, gana la de cabecera RECONOCIDA y, si no la hay, ninguna.
// Nombre, dirección y población abreviados quedan FUERA (no se pueden comprobar).
//
// Motor real de `dist/`, sin red ni base; datos 100 % sintéticos.

import test from 'node:test';
import assert from 'node:assert/strict';
import { leerFichero, analizar } from '../dist/modules/system/domain/importadorClientes/motor.js';
import { crearCerebro } from '../dist/core/cerebro/cerebro.js';
import { medirBanco } from './_banco-ia-importador.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { // sin la MAYORÍA: con que UNA celda valide, la columna se lo queda.
    fichero: 'dist/modules/system/domain/importadorClientes/motor.js',
    de: 'proporcion(datos, rol) > 0.5',
    a: 'proporcion(datos, rol) > 0',
    cae: 'SCRUM-1956e · ② control: una columna de notas con algún teléfono dentro NO pasa a teléfono',
  },
  { // sin el CONTROL de competencia: toda candidata se asigna, compita o no.
    fichero: 'dist/modules/system/domain/importadorClientes/motor.js',
    de: 'if (k.campos.every((campo) => cuantas.get(campo) === 1))',
    a: 'if (true)',
    cae: 'SCRUM-1956e · ④ si dos columnas compiten por el mismo campo, gana la cabecera reconocida o ninguna',
  },
];

async function planDe(lineas) {
  const tabla = await leerFichero(Buffer.from(lineas.join('\n'), 'utf8'));
  return analizar(tabla, { cerebro: crearCerebro() });
}
const roles = (plan) => plan.columnas.map((c) => `${c.rol}/${c.origen}`);

test('SCRUM-1956e · ① cabeceras fuera del diccionario con contenido comprobable: teléfono, correo, NIF y CP por contenido', async () => {
  // «Personal», «Casa», «Buzón», «Documento», «Zona postal»: ninguna está en el diccionario.
  const plan = await planDe([
    'Nombre;Apellidos;Personal;Casa;Buzón;Documento;Zona postal',
    'Ana;Gómez Ruiz;612345678;000550101;ana@example.com;12345678Z;28001',
    'Eva;Martín Gil;633445566;;eva@example.com;;46001',
    'Luis;Pardo Sanz;655000111;934440202;;87654321X;08001',
  ]);
  assert.equal(plan.mapeo.filaCabecera, 1, 'CONTROL: la fila 1 es la cabecera');
  assert.deepEqual(roles(plan), ['nombre/diccionario', 'apellidos/diccionario', 'telefono/contenido', 'telefono/contenido', 'correo/contenido', 'nif/contenido', 'cp/contenido']);
  const ana = plan.filas.find((f) => f.fila === 2);
  assert.equal(ana.estado, 'importar', `${ana.estado}/${ana.motivo}`);
  // SCRUM-262: el fijo va en el rango imposible (`34 0…`, cuenta como fijo). El MÓVIL no puede: lo
  // que este caso prueba es que la columna de móviles llega a `mobile` por su contenido, y el motor
  // solo llama móvil a un 6/7. Se comprueba como cadena de formato (como scrum1136), no como un
  // `mobile:` escrito en un dato.
  const { mobile, ...resto } = ana.cliente;
  assert.equal(mobile, '34612345678','la columna de móviles llega a mobile');
  assert.deepEqual(resto, {
    name: 'Ana Gómez Ruiz', phone: '34000550101', email: 'ana@example.com', taxId: '12345678Z',
    billingAddress: null, billingPostalCode: '28001', billingCity: null, billingProvince: null, notes: null,
  });
  assert.deepEqual(ana.dudas, []);
  assert.equal(plan.columnas[2].correccion, undefined, 'no es una corrección: la cabecera no decía nada');
});

test('SCRUM-1956e · ① una fila que solo tenía llave en esas columnas deja de ser «solo_nombre»', async () => {
  const lineas = ['Nombre;Apellidos;NIF;Buzón', 'Rosa;Delgado Peña;;rosa@example.com', 'Juan;Ríos Mena;;juan@example.com'];
  const plan = await planDe(lineas);
  assert.deepEqual(plan.filas.filter((f) => f.fila > 1).map((f) => `${f.estado}/${f.motivo}`), ['importar/null', 'importar/null']);
  assert.ok(plan.filas.find((f) => f.fila === 2).claves.includes('correo:rosa@example.com'));
});

test('SCRUM-1956e · ② control: una columna de notas con algún teléfono dentro NO pasa a teléfono', async () => {
  // «Observ.» no está en el diccionario; trae UN número suelto entre textos (como la de H3b). «Notas»
  // SÍ está, y aunque la mayoría de sus celdas sean teléfonos sigue siendo notas: la cabecera reconocida
  // no se toca. Sin otra columna de teléfono, para que nada le dispute el campo a «Observ.»: si no pasa
  // a teléfono es por la MAYORÍA, no por la competencia.
  const plan = await planDe([
    'Nombre;Email;Observ.;Notas',
    'Ana Gómez;ana@example.com;cliente antiguo;699000111',
    'Eva Martín;eva@example.com;paga tarde;699000222',
    'Luis Pardo;luis@example.com;700000308;sin datos',
    'Sara Vidal;sara@example.com;;699000333',
  ]);
  assert.deepEqual(roles(plan), ['nombre/diccionario', 'correo/diccionario', 'ignorar/ninguno', 'notas/diccionario']);
  const luis = plan.filas.find((f) => f.fila === 4);
  assert.equal(luis.cliente.mobile, null, 'el número de la nota no entra como móvil');
  assert.deepEqual(luis.dudas, []);
});

test('SCRUM-1956e · ③ control: una columna MIXTA (sin mayoría de un solo tipo) se queda en «ignorar»', async () => {
  const plan = await planDe([
    'Nombre;Apellidos;Datos;Otro;Correo',
    'Ana;Gómez;612345678;612345678;ana@example.com',
    'Eva;Martín;eva2@example.com;texto;eva@example.com',
    'Luis;Pardo;28001;655000111;luis@example.com',
    'Sara;Vidal;611222333;nada;sara@example.com',
  ]);
  // «Datos»: 2 teléfonos de 4 (la mitad justa NO es mayoría), 1 correo, 1 CP. «Otro»: 2 de 4.
  assert.deepEqual(roles(plan), ['nombre/diccionario', 'apellidos/diccionario', 'ignorar/ninguno', 'ignorar/ninguno', 'correo/diccionario']);
  // Control positivo del mismo caso: con UNA celda más de teléfono, «Datos» ya es mayoría.
  const conMayoria = await planDe([
    'Nombre;Apellidos;Datos;Correo',
    'Ana;Gómez;612345678;ana@example.com',
    'Eva;Martín;eva2@example.com;eva@example.com',
    'Luis;Pardo;622000111;luis@example.com',
    'Sara;Vidal;611222333;sara@example.com',
  ]);
  assert.equal(conMayoria.columnas[2].rol, 'telefono', 'CONTROL: 3 de 4 sí es mayoría');
});

test('SCRUM-1956e · ④ si dos columnas compiten por el mismo campo, gana la cabecera reconocida o ninguna', async () => {
  // a) Reconocida contra candidata: «CP» (diccionario) y «Expediente» (números que parecen CP).
  const a = await planDe([
    'Nombre;Teléfono;CP;Expediente;Tel. portería',
    'Ana Gómez;612345678;28001;10021;934000111',
    'Eva Martín;633445566;46001;10022;934000222',
  ]);
  assert.deepEqual(roles(a), ['nombre/diccionario', 'telefono/diccionario', 'cp/diccionario', 'ignorar/ninguno', 'ignorar/ninguno']);
  // a2) La DIRECCIÓN reconocida también llena el CP cuando lo trae dentro: «Expediente» no se lo quita
  //     (lo cazó scrum1905 · H3a: 48211 pisaba el 48001 de la dirección).
  const a2 = await planDe([
    'Nombre;Teléfono;Dirección;Expediente',
    'Ana Gómez;612345678;C/ Industria 5, 48001 Bilbao;48211',
    'Eva Martín;633445566;C/ Mayor 3, 28013 Madrid;48212',
  ]);
  assert.deepEqual(roles(a2), ['nombre/diccionario', 'telefono/diccionario', 'direccion/diccionario', 'ignorar/ninguno']);
  assert.equal(a2.filas.find((f) => f.fila === 2).cliente.billingPostalCode, '48001');
  // b) Dos candidatas por el mismo campo y ninguna reconocida: ninguna.
  const b = await planDe([
    'Nombre;Apellidos;Buzón A;Buzón B',
    'Ana;Gómez;ana@example.com;ana.casa@example.com',
    'Eva;Martín;eva@example.com;eva.casa@example.com',
  ]);
  assert.deepEqual(roles(b), ['nombre/diccionario', 'apellidos/diccionario', 'ignorar/ninguno', 'ignorar/ninguno']);
  // c) Control: móviles y fijos son DOS campos del cliente; dos columnas, una de cada, no compiten.
  const c = await planDe([
    'Nombre;Apellidos;Personal;Casa',
    'Ana;Gómez;612345678;915550101',
    'Eva;Martín;633445566;934440202',
  ]);
  assert.deepEqual(roles(c), ['nombre/diccionario', 'apellidos/diccionario', 'telefono/contenido', 'telefono/contenido']);
  // d) Control: dos de móviles sí compiten.
  const d = await planDe([
    'Nombre;Apellidos;Personal;Trabajo',
    'Ana;Gómez;612345678;699111222',
    'Eva;Martín;633445566;699111333',
  ]);
  assert.deepEqual(roles(d), ['nombre/diccionario', 'apellidos/diccionario', 'ignorar/ninguno', 'ignorar/ninguno']);
});

test('SCRUM-1956e · ⑤ banco: H2 y H3b suben y las columnas validables dejan de perder puntos en «ignorar»', async () => {
  // ANTES: las cifras del ancla tras SCRUM-1956d (11-dic-2026), las de 0 ediciones.
  const ANTES = { talCual: { H2: 64, H3b: 3 }, nifValido: { H2: 69, H3b: 29 } };
  const { res } = await medirBanco();
  for (const [v, porJuego] of Object.entries(ANTES)) for (const [id, antes] of Object.entries(porJuego)) {
    const c = res[v][id].cifras;
    assert.ok(c.puntos0 > antes, `${v}/${id}.puntos0: ${c.puntos0} no sube de ${antes}`);
    assert.equal(c.sobrantes0, 0, `${v}/${id}: la cura no puede traer clientes de más`);
    assert.equal(c.perdidasEnSilencio0, 0, `${v}/${id}: ni filas perdidas en silencio`);
  }
  // Las columnas que la cura decide: «Tfnos» (H2); «Mov», «Tlfno.» y «C.Post» (H3b). «E-mial» NO: compite
  // por el correo con «Teléfono», cabecera reconocida que el contenido ya corregía a correo, y gana esa.
  const n = (v, id, rol) => res[v][id].detalle.mapeo.columnas.filter((r) => r === rol).length;
  for (const v of Object.keys(ANTES)) {
    assert.equal(n(v, 'H2', 'telefono'), 1, `${v}/H2: «Tfnos» no es teléfono`);
    assert.equal(n(v, 'H3b', 'telefono'), 2, `${v}/H3b: «Mov» y «Tlfno.» no son teléfono`);
    assert.equal(n(v, 'H3b', 'cp'), 1, `${v}/H3b: «C.Post» no es CP`);
    assert.equal(n(v, 'H3b', 'correo'), 1, `${v}/H3b: «E-mial» no puede ganarle el correo a una cabecera reconocida`);
  }
  // Con los NIF bien calculados, ninguna fila de H3b se queda sin llave: era la llave que estaba en esas columnas.
  assert.equal(res.nifValido.H3b.detalle.causas0.causas['fila:rechazada:solo_nombre'], undefined, 'nifValido/H3b: aún hay filas «solo_nombre»');
});
