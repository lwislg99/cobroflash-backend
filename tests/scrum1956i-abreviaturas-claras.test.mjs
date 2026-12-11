// SCRUM-1956i (S1) · LAS ABREVIATURAS MUY CLARAS DE UNA CABECERA SE ADIVINAN, Y LA PERSONA LAS PUEDE CAMBIAR.
//
// Decisión del fundador (panel, tarjeta decision-ia-abreviaturas, 2026-12-11T06:52:44Z), literal: «peus dria que las
// muy clara las adivine pero aun asi te deje modificarlo pro si se equivoca». Hasta hoy el motor solo reconocía la
// cabecera EXACTA: «NOM.», «Domic.» y «Pobl.» se quedaban en `ignorar` y el cliente entraba sin nombre o dirección.
//
// «Muy clara», en el motor (`abreviaturaClara` y el bloque 1956i de `proponerColumnas`), es TODO esto a la vez:
//   ① la cabecera es UNA palabra de 3 letras o más, con punto final o sin él («NOM.», «Domic», «Pobl.»);
//   ② es el principio de una forma del diccionario que es UNA palabra (no «razon social», no «last name»);
//   ③ todas las formas del diccionario que empiezan así son del MISMO rol (si son de dos: ambigua, no se adivina);
//   ④ ese rol es de TEXTO (nombre, apellidos, dirección, ciudad, provincia). Teléfono, correo, NIF y CP ya los
//      decide el CONTENIDO (1956e); notas y contacto se lo tragan todo («Com.», «Cont.»), y no se adivinan;
//   ⑤ el CONTENIDO no la contradice: si la mayoría de sus celdas valida como teléfono, correo, NIF o CP, gana el
//      contenido, como en 1956e;
//   ⑥ ninguna otra columna tiene ya ese rol (ni otra abreviatura lo adivina): si compiten, ninguna.
// Lo adivinado sale con origen `abreviatura`: la columna se puede cambiar en la vista previa como cualquier otra, y
// el modelo, si se le consulta, puede discrepar a la vista (`sugerencia` con `discrepa: true`).
//
// Motor real de `dist/`, sin red ni base; datos 100 % sintéticos (correos @example.com, sin teléfonos).

import test from 'node:test';
import assert from 'node:assert/strict';
import * as motor from '../dist/modules/system/domain/importadorClientes/motor.js';
import { crearCerebro } from '../dist/core/cerebro/cerebro.js';
import { medirBanco, VARIANTES } from './_banco-ia-importador.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { // sin ③: un prefijo de dos roles se adivina igual.
    fichero: 'dist/modules/system/domain/importadorClientes/motor.js',
    de: 'if (roles.size !== 1)',
    a: 'if (roles.size === 0)',
    cae: 'SCRUM-1956i · ③ ambigua: un principio que es de DOS roles no se adivina',
  },
  { // sin ⑤: el contenido que contradice ya no gana.
    fichero: 'dist/modules/system/domain/importadorClientes/motor.js',
    de: 'if (!rol || datos.length === 0 || validaComoDato(datos))',
    a: 'if (!rol || datos.length === 0)',
    cae: 'SCRUM-1956i · ⑤ el CONTENIDO que contradice gana a la abreviatura',
  },
  { // sin ⑥: dos columnas con el mismo rol.
    fichero: 'dist/modules/system/domain/importadorClientes/motor.js',
    de: 'if (!compiten.has(k.rol))',
    a: 'if (true)',
    cae: 'SCRUM-1956i · ⑥ si compiten por el rol, no se adivina ninguna',
  },
  { // sin ④: «Not.», «Cont.», «Pos.» se adivinan.
    fichero: 'dist/modules/system/domain/importadorClientes/motor.js',
    de: 'return ROLES_DE_TEXTO.includes(rol) ? rol : null;',
    a: 'return rol;',
    cae: 'SCRUM-1956i · ①②④ solo una palabra, principio de una forma de una palabra, y solo roles de texto',
  },
  { // sin ②: «Razón» (solo empieza «razon social») y «Last» («last name») se adivinan.
    fichero: 'dist/modules/system/domain/importadorClientes/motor.js',
    de: 'if (!empiezan.some(([, , unaPalabra]) => unaPalabra))',
    a: 'if (false)',
    cae: 'SCRUM-1956i · ①②④ solo una palabra, principio de una forma de una palabra, y solo roles de texto',
  },
  { // «ignorar» del modelo sobre lo adivinado vuelve a pegarse (quitaría el dato si se acepta).
    fichero: 'dist/modules/system/domain/importadorClientes/motor.js',
    de: "if (col.origen === 'abreviatura' && rol === 'ignorar')",
    a: 'if (false)',
    cae: 'SCRUM-1956i · «NOM.», «Domic.», «Pobl.» (con punto o sin él) se adivinan, y la persona lo puede cambiar',
  },
  { // lo adivinado ya no se le enseña al modelo: no podría discrepar.
    fichero: 'dist/modules/system/domain/importadorClientes/motor.js',
    de: "(c.origen === 'ninguno' || c.origen === 'abreviatura') && c.muestras.length > 0",
    a: "c.origen === 'ninguno' && c.muestras.length > 0",
    cae: 'SCRUM-1956i · «NOM.», «Domic.», «Pobl.» (con punto o sin él) se adivinan, y la persona lo puede cambiar',
  },
  { // sin la regla entera: «NOM.», «Domic.», «Pobl.» vuelven a `ignorar`.
    fichero: 'dist/modules/system/domain/importadorClientes/motor.js',
    de: "columnas[k.j] = { ...columnas[k.j], rol: k.rol, origen: 'abreviatura' };",
    a: '{}',
    cae: 'SCRUM-1956i · «NOM.», «Domic.», «Pobl.» (con punto o sin él) se adivinan, y la persona lo puede cambiar',
  },
];

// Por el espacio de nombres, no por nombre: contra un motor sin `abreviaturaClara` (el de antes) cada caso cae en
// SU aserción, en vez de caer el fichero entero al importar.
const { leerFichero, analizar, planConMapeo } = motor;
const abreviaturaClara = (...a) => motor.abreviaturaClara(...a);

const tablaDe = (lineas) => leerFichero(Buffer.from(lineas.join('\n'), 'utf8'));
const sinCerebro = () => ({ cerebro: crearCerebro() });
/** El cerebro contesta `sugerido` (un rol por columna), como el adaptador «falso» del banco. */
function cerebro(sugerido) {
  const columnas = Object.fromEntries(sugerido.map((r, j) => [`c${j}`, r]));
  return { cerebro: crearCerebro({ adaptador: 'falso', guion: { 'importador.mapeo_columnas': { salida: { filaCabecera: 1, columnas } } } }) };
}
const roles = (plan) => plan.columnas.map((c) => `${c.rol}/${c.origen}`);
const importados = (plan) => plan.filas.filter((f) => f.estado === 'importar').map((f) => f.cliente);

const CON_TEXTO = [
  'Email;NOM.;Apell.;Domic.;Pobl.;Prov;Notas',
  'ana@example.com;Ana;Gómez Ruiz;C/ Mayor 1;Alcalá;Madrid;portal 2',
  'eva@example.com;Eva;Martín Sanz;Avda. de la Paz 22;Níjar;Almería;',
  'luis@example.com;Luis;Pardo Gil;Plaza Real 3;Getafe;Madrid;',
];

test('SCRUM-1956i · «NOM.», «Domic.», «Pobl.» (con punto o sin él) se adivinan, y la persona lo puede cambiar', async () => {
  const p = await analizar(await tablaDe(CON_TEXTO), sinCerebro());
  assert.deepEqual(roles(p), ['correo/diccionario', 'nombre/abreviatura', 'apellidos/abreviatura', 'direccion/abreviatura', 'ciudad/abreviatura', 'provincia/abreviatura', 'notas/diccionario']);
  const [ana] = importados(p);
  assert.equal(p.recuento.importar, 3, 'las tres filas entran');
  assert.deepEqual([ana.name, ana.billingAddress, ana.billingCity, ana.billingProvince], ['Ana Gómez Ruiz', 'C/ Mayor 1', 'Alcalá', 'Madrid']);

  // Sin punto, igual: «Nom», «Domic», «Pob».
  const q = await analizar(await tablaDe(['Email;Nom;Domic;Pob;Notas', 'ana@example.com;Ana Gómez;C/ Mayor 1;Alcalá;']), sinCerebro());
  assert.deepEqual(roles(q), ['correo/diccionario', 'nombre/abreviatura', 'direccion/abreviatura', 'ciudad/abreviatura', 'notas/diccionario']);

  // CORREGIBLE: la persona manda en la vista previa (ley ②). «Pobl.» → provincia y «Prov» → fuera.
  const r = planConMapeo(await tablaDe(CON_TEXTO), { filaCabecera: 1, columnas: ['correo', 'nombre', 'apellidos', 'direccion', 'provincia', 'ignorar', 'notas'] });
  assert.deepEqual(r.columnas.map((c) => c.origen), Array(7).fill('persona'), 'lo que corrige la persona se marca como suyo');
  assert.deepEqual([importados(r)[0].billingCity, importados(r)[0].billingProvince], [null, 'Alcalá']);

  // Ley ①: con cerebro o sin él, el mismo plan. Y el modelo SE CONSULTA aunque solo quede lo adivinado sin
  // confirmar (antes de 1956i esas columnas eran `ninguno` y se consultaba igual): si discrepa, sale a la vista.
  const conModelo = await analizar(await tablaDe(CON_TEXTO), cerebro(['correo', 'notas', 'apellidos', 'direccion', 'ignorar', 'provincia', 'notas']));
  assert.equal(conModelo.cerebro.consultado, true, 'lo adivinado se le enseña al modelo');
  assert.deepEqual({ m: conModelo.mapeo, f: conModelo.filas }, { m: p.mapeo, f: p.filas }, 'ley ①: el modelo no cambia el plan');
  assert.deepEqual(conModelo.columnas[1].sugerencia, { rol: 'notas', origen: 'modelo', modelo: conModelo.columnas[1].sugerencia?.modelo, discrepa: true }, 'si discrepa, se ve (✦), sin pisar lo adivinado');
  assert.equal(conModelo.columnas[4].sugerencia, undefined, '«ignorar» sobre lo adivinado se tira, como sobre una cabecera reconocida');
  assert.equal(conModelo.columnas[3].sugerencia, undefined, 'CONTROL: si el modelo dice lo mismo, no hay nada que sugerir');
});

test('SCRUM-1956i · ①②④ solo una palabra, principio de una forma de una palabra, y solo roles de texto', async () => {
  // CONTROL POSITIVO en la misma tabla: «Domic.» sí.
  const p = await analizar(await tablaDe([
    'Email;Nombre;Domic.;Nom. cliente;No.;Razón;Last;Not.;Cont.;Pos.;Com.',
    'ana@example.com;Ana;C/ Mayor 1;Ana Gómez;7;Ana SL;Gómez;llamar tarde;Pepe;bajo;Juan',
    'eva@example.com;Eva;Avda. de la Paz 22;Eva Martín;8;Eva SL;Martín;sin prisa;Rosa;alto;Rosa',
  ]), sinCerebro());
  assert.deepEqual(roles(p), [
    'correo/diccionario', 'nombre/diccionario', 'direccion/abreviatura',
    'ignorar/ninguno', // ① dos palabras
    'ignorar/ninguno', // ① menos de 3 letras
    'ignorar/ninguno', // ② «razon» solo empieza «razon social» (dos palabras)
    'ignorar/ninguno', // ② «last» solo empieza «last name» (dos palabras)
    'ignorar/ninguno', // ④ notas: no se adivina
    'ignorar/ninguno', // ④ contacto: no se adivina
    'ignorar/ninguno', // ④ CP: lo decide el contenido, no la cabecera
    'ignorar/ninguno', // ④ «comentarios» → notas: no se adivina («Com.» puede ser «Comercial»)
  ]);
  // La función, sola, con las mismas cabeceras (sin contenido).
  assert.deepEqual(['NOM.', 'Domic', 'Pobl.', 'Apell.', 'Prov', 'Client'].map((c) => abreviaturaClara(c)), ['nombre', 'direccion', 'ciudad', 'apellidos', 'provincia', 'nombre']);
  assert.deepEqual(['Nom. cliente', 'No.', 'Razón', 'Last', 'Not.', 'Cont.', 'Pos.', 'Tfno.', 'C.Post', 'E-mial', 'NOMBRE COMUNIDAD', 'Zona', 'Comercial', '']
    .map((c) => abreviaturaClara(c)), Array(14).fill(null));
});

test('SCRUM-1956i · ③ ambigua: un principio que es de DOS roles no se adivina', () => {
  // Con el diccionario de hoy NINGÚN principio de 3+ letras es de dos roles (lo enumera el registro, 1956i). La
  // regla se prueba con un diccionario de ensayo, el mismo formato que el real: [forma, rol, una palabra].
  const ensayo = [['nombre', 'nombre', true], ['nomina', 'notas', true], ['poblacion', 'ciudad', true]];
  assert.equal(abreviaturaClara('Nom.', ensayo), null, '«nom» empieza «nombre» (nombre) y «nomina» (notas): ambigua');
  assert.equal(abreviaturaClara('Nomb.', ensayo), 'nombre', 'CONTROL: «nomb» ya solo empieza «nombre»');
  assert.equal(abreviaturaClara('Pobl.', ensayo), 'ciudad', 'CONTROL: un rol solo');
});

test('SCRUM-1956i · ⑤ el CONTENIDO que contradice gana a la abreviatura', async () => {
  // «Pobl.» llena de CP: la decide el contenido (cp), no la cabecera (ciudad).
  const p = await analizar(await tablaDe(['Email;Nombre;Pobl.', 'ana@example.com;Ana;28001', 'eva@example.com;Eva;46001', 'luis@example.com;Luis;08001']), sinCerebro());
  assert.deepEqual(roles(p), ['correo/diccionario', 'nombre/diccionario', 'cp/contenido']);
  // «NOM.» llena de correos junto a un «Email» reconocido: el contenido la deja en `ignorar` (gana la reconocida,
  // 1956e), y la cabecera no la saca de ahí.
  const q = await analizar(await tablaDe(['Email;Apellidos;NOM.', 'ana@example.com;Gómez;ana.casa@example.com', 'eva@example.com;Martín;eva.casa@example.com']), sinCerebro());
  assert.deepEqual(roles(q), ['correo/diccionario', 'apellidos/diccionario', 'ignorar/ninguno']);
  // «Domic.» con correos y NIF a medias: ningún comprobador gana la mayoría solo, pero la MAYORÍA de las celdas valida
  // como algún dato: no es una dirección.
  const r = await analizar(await tablaDe(['Email;Nombre;Domic.', 'ana@example.com;Ana;12345678Z', 'eva@example.com;Eva;x@example.com', 'luis@example.com;Luis;C/ Mayor 1']), sinCerebro());
  assert.equal(r.columnas[2].rol, 'ignorar', '2 de 3 celdas son datos comprobables: no se adivina «dirección»');
  // CONTROL: la misma cabecera con direcciones, sí.
  const s = await analizar(await tablaDe(['Email;Nombre;Domic.', 'ana@example.com;Ana;C/ Mayor 1', 'eva@example.com;Eva;Avda. de la Paz 22']), sinCerebro());
  assert.equal(s.columnas[2].rol, 'direccion');
});

test('SCRUM-1956i · ⑥ si compiten por el rol, no se adivina ninguna', async () => {
  // Ya hay «Nombre» reconocida: «NOM.» no se la disputa.
  const p = await analizar(await tablaDe(['Email;Nombre;NOM.', 'ana@example.com;Ana;Anita', 'eva@example.com;Eva;Evita']), sinCerebro());
  assert.deepEqual(roles(p), ['correo/diccionario', 'nombre/diccionario', 'ignorar/ninguno']);
  // Dos abreviaturas del mismo rol: ninguna.
  const q = await analizar(await tablaDe(['Email;Nombre;Domic.;Direc.', 'ana@example.com;Ana;C/ Mayor 1;C/ Sol 2', 'eva@example.com;Eva;Avda. Paz 2;C/ Luna 4']), sinCerebro());
  assert.deepEqual(roles(q), ['correo/diccionario', 'nombre/diccionario', 'ignorar/ninguno', 'ignorar/ninguno']);
  // CONTROL: roles DISTINTOS no compiten («Nombre» reconocida y «Apell.» adivinada se suman en el nombre).
  const r = await analizar(await tablaDe(['Email;Nombre;Apell.', 'ana@example.com;Ana;Gómez Ruiz']), sinCerebro());
  assert.deepEqual(roles(r), ['correo/diccionario', 'nombre/diccionario', 'apellidos/abreviatura']);
  assert.equal(importados(r)[0].name, 'Ana Gómez Ruiz');
});

test('SCRUM-1956i · banco: «Poblac.» (H2), «Domic.» y «Pob» (H3b) se adivinan en las dos variantes; ley ① intacta', async () => {
  const { res } = await medirBanco();
  for (const v of VARIANTES) {
    const cab = (id, j) => res[v][id].detalle.mapeo.columnas[j];
    assert.equal(cab('H2', 7), 'ciudad', `${v}/H2: «Poblac.»`);
    assert.deepEqual([cab('H3b', 6), cab('H3b', 7)], ['direccion', 'ciudad'], `${v}/H3b: «Domic.», «Pob»`);
    assert.equal(cab('H3b', 4), 'ignorar', `${v}/H3b: CONTROL «E-mial» no es una palabra de letras: no se adivina`);
    for (const id of Object.keys(res[v])) assert.equal(res[v][id].detalle.mismoPlanConCinta, true, `${v}/${id}: ley ①`);
  }
});
