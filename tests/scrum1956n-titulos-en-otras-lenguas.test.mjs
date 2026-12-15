// SCRUM-1956n (S1) · LOS TÍTULOS DE COLUMNA EN CATALÁN, EUSKERA, GALLEGO, PORTUGUÉS E INGLÉS SE RECONOCEN, COMO FORMA
// EXACTA, SALVO LOS AMBIGUOS.
//
// Decisión: SCRUM-1656 c.23441 (orquestador por delegación del fundador, 11-dic-2026): «los clientes reales en España
// usan títulos en las lenguas cooficiales y en inglés». La lista (`cabecerasOtrosIdiomas.ts`) se escribió antes y en
// su propio commit, desde el vocabulario general de cada lengua, sin abrir el examen ciego H6.
//
// En el motor (`formasDeOtrosIdiomas`), una forma de otra lengua entra como EXACTA solo si:
//   ① su forma normalizada no está ya en el diccionario (con otro rol sería ambigua);
//   ② ninguna otra lengua le da otro rol;
//   ③ hoy no se adivina ya como abreviatura (SCRUM-1956i): «nom», «client», «població», «municipi», «domicili» ya
//      entran con su rol, y como exactas le quitarían la marca de adivinado a «NOM.» o «Client.» en castellano.
// No alimentan a `abreviaturaClara`: lo que se adivina por abreviatura es lo de antes.
//
// Motor real de `dist/`, sin red ni base; datos 100 % sintéticos (correos @example.com, teléfonos 000…).

import test from 'node:test';
import assert from 'node:assert/strict';
import * as motor from '../dist/modules/system/domain/importadorClientes/motor.js';
import { CABECERAS_EN_OTROS_IDIOMAS } from '../dist/modules/system/domain/importadorClientes/cabecerasOtrosIdiomas.js';
import { normalizarCabecera } from '../dist/modules/system/domain/importarClientes.service.js';
import { crearCerebro } from '../dist/core/cerebro/cerebro.js';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { // sin la lista: el motor solo conoce el diccionario de antes.
    fichero: 'dist/modules/system/domain/importadorClientes/motor.js',
    de: 'ROL_POR_CABECERA.get(n) ?? ROL_EN_OTRO_IDIOMA.get(n) ?? null',
    a: 'ROL_POR_CABECERA.get(n) ?? null',
    cae: 'SCRUM-1956n · una ficha en cada lengua entra con sus títulos',
  },
  { // sin ③: «nom», «client»… pasan a exactas y «NOM.»/«Client.» pierden el origen de adivinado.
    fichero: 'dist/modules/system/domain/importadorClientes/motor.js',
    de: ' || yaAdivinadas.has(n)',
    a: '',
    cae: 'SCRUM-1956n · toda la lista: cada título sale con su rol, y los que ya se adivinaban siguen adivinados',
  },
  { // sin ①: una forma que el diccionario ya tiene con OTRO rol entra igual.
    fichero: 'dist/modules/system/domain/importadorClientes/motor.js',
    de: 'propias.has(n) || ',
    a: '',
    cae: 'SCRUM-1956n · ① ② ③ una forma ambigua no entra (lista de ensayo)',
  },
  { // sin ②: dos lenguas con roles distintos, y gana una.
    fichero: 'dist/modules/system/domain/importadorClientes/motor.js',
    de: 'r.size !== 1 || ',
    a: '',
    cae: 'SCRUM-1956n · ① ② ③ una forma ambigua no entra (lista de ensayo)',
  },
  { // sin la regla del nombre: las partes se pegan detrás del nombre entero.
    fichero: 'dist/modules/system/domain/importadorClientes/motor.js',
    de: 'return piezas.filter((_, i) => !sobra(i))',
    a: 'return piezas.filter((_, i) => true)',
    cae: 'SCRUM-1956n · el nombre entero y sus partes en columnas distintas no se repiten',
  },
  { // la pieza que contiene puede ser de apellidos: el apellido se come al nombre.
    fichero: 'dist/modules/system/domain/importadorClientes/motor.js',
    de: '&& k < nombres.length',
    a: '',
    cae: 'SCRUM-1956n · el nombre entero y sus partes en columnas distintas no se repiten',
  },
  { // sin el desempate: dos columnas iguales se tiran la una a la otra y no queda nombre.
    fichero: 'dist/modules/system/domain/importadorClientes/motor.js',
    de: '|| k < i)',
    a: ')',
    cae: 'SCRUM-1956n · el nombre entero y sus partes en columnas distintas no se repiten',
  },
  { // el primer pase vuelve a aceptar una fila con datos como fila de títulos.
    fichero: 'dist/modules/system/domain/importadorClientes/motor.js',
    de: 'return; // SCRUM-1956n',
    a: '; // SCRUM-1956n',
    cae: 'SCRUM-1956n · una fila de DATOS con dos palabras de la lista no es la fila de títulos',
  },
  { // la lista recoge «NAN» (el DNI en euskera), que es la celda vacía de muchas exportaciones.
    fichero: 'dist/modules/system/domain/importadorClientes/cabecerasOtrosIdiomas.js',
    de: "nif: ['IFZ']",
    a: "nif: ['IFZ', 'NAN']",
    cae: 'SCRUM-1956n · CONTROL: lo que la lista deja fuera a propósito no se reconoce',
  },
];

// Por el espacio de nombres: contra un motor sin `formasDeOtrosIdiomas` cada caso cae en SU aserción.
const { leerFichero, analizar } = motor;
const formasDeOtrosIdiomas = (...a) => motor.formasDeOtrosIdiomas(...a);

const tablaDe = (lineas) => leerFichero(Buffer.from(lineas.join('\n'), 'utf8'));
const plan = async (lineas) => analizar(await tablaDe(lineas), { cerebro: crearCerebro() });
const roles = (p) => p.columnas.map((c) => `${c.rol}/${c.origen}`);
const importados = (p) => p.filas.filter((f) => f.estado === 'importar').map((f) => f.cliente);

/** Las formas que ③ deja fuera: ya entraban con su rol, como abreviatura. Es una lista CERRADA: si cambia, se declara. */
const YA_ADIVINADAS = ['client', 'domicili', 'municipi', 'nom', 'poblacio'];

test('SCRUM-1956n · una ficha en cada lengua entra con sus títulos', async () => {
  const ca = await plan([
    'Nom;Cognoms;Telèfon;Correu electrònic;Adreça;Codi postal;Ciutat;Observacions',
    'Anna;Puig Soler;000550101;anna@example.com;C/ Major 1;08001;Barcelona;porta 2',
    'Jordi;Vila;000550102;jordi@example.com;Pl. Nova 3;17001;Girona;',
  ]);
  assert.equal(ca.mapeo.filaCabecera, 1, 'catalán: la fila 1 son los títulos');
  assert.deepEqual(roles(ca), ['nombre/abreviatura', 'apellidos/diccionario', 'telefono/diccionario', 'correo/diccionario',
    'direccion/diccionario', 'cp/diccionario', 'ciudad/diccionario', 'notas/diccionario'], 'catalán');
  assert.equal(ca.recuento.importar, 2);
  const [anna] = importados(ca);
  assert.deepEqual([anna.name, anna.email, anna.billingAddress, anna.billingPostalCode, anna.billingCity, anna.notes],
    ['Anna Puig Soler', 'anna@example.com', 'C/ Major 1', '08001', 'Barcelona', 'porta 2']);
  assert.ok(anna.phone, 'el teléfono entra');

  const eu = await plan([
    'Izena;Abizenak;Telefonoa;Posta elektronikoa;Helbidea;Posta kodea;Herria;Probintzia',
    'Miren;Etxeberria;000550103;miren@example.com;Kale Nagusia 5;20001;Donostia;Gipuzkoa',
    'Ander;Zubiri;000550104;ander@example.com;Plaza Berria 2;48001;Bilbo;Bizkaia',
  ]);
  assert.equal(eu.mapeo.filaCabecera, 1, 'euskera');
  assert.deepEqual(roles(eu), ['nombre', 'apellidos', 'telefono', 'correo', 'direccion', 'cp', 'ciudad', 'provincia'].map((r) => `${r}/diccionario`), 'euskera');
  assert.deepEqual(importados(eu).map((c) => [c.name, c.billingCity, c.billingProvince]),
    [['Miren Etxeberria', 'Donostia', 'Gipuzkoa'], ['Ander Zubiri', 'Bilbo', 'Bizkaia']]);

  const gl = await plan([
    'Nome;Apelidos;Móbil;Correo electrónico;Enderezo;Cidade;Observacións',
    'Uxía;Castro Rial;000550105;uxia@example.com;Rúa do Vilar 4;Santiago;',
    'Brais;Lema;000550106;brais@example.com;Praza Maior 1;Lugo;timbre roto',
  ]);
  assert.equal(gl.mapeo.filaCabecera, 1, 'gallego');
  assert.deepEqual(roles(gl), ['nombre', 'apellidos', 'telefono', 'correo', 'direccion', 'ciudad', 'notas'].map((r) => `${r}/diccionario`), 'gallego');
  assert.deepEqual(importados(gl).map((c) => [c.name, c.billingAddress, c.notes]),
    [['Uxía Castro Rial', 'Rúa do Vilar 4', null], ['Brais Lema', 'Praza Maior 1', 'timbre roto']]);

  const pt = await plan([
    'Nome completo;Telemóvel;Correio eletrónico;Morada;Localidade;Contribuinte',
    'Rita Sousa;000550107;rita@example.com;Rua das Flores 7;Braga;',
    'Tiago Costa;000550108;tiago@example.com;Avenida Central 9;Porto;',
  ]);
  assert.equal(pt.mapeo.filaCabecera, 1, 'portugués');
  assert.deepEqual(roles(pt), ['nombre', 'telefono', 'correo', 'direccion', 'ciudad', 'nif'].map((r) => `${r}/diccionario`), 'portugués');
  assert.deepEqual(importados(pt).map((c) => [c.name, c.billingAddress, c.billingCity]),
    [['Rita Sousa', 'Rua das Flores 7', 'Braga'], ['Tiago Costa', 'Avenida Central 9', 'Porto']]);

  const en = await plan([
    'First Name;Last Name;Phone Number;Email Address;Street Address;Zip Code;Town;Comments',
    'Kate;Moss Field;000550109;kate@example.com;1 High Street;28001;Madrid;',
    'Tom;Reed;000550110;tom@example.com;22 Church Road;46001;Valencia;call first',
  ]);
  assert.equal(en.mapeo.filaCabecera, 1, 'inglés');
  assert.deepEqual(roles(en), ['nombre', 'apellidos', 'telefono', 'correo', 'direccion', 'cp', 'ciudad', 'notas'].map((r) => `${r}/diccionario`), 'inglés');
  assert.deepEqual(importados(en).map((c) => [c.name, c.billingPostalCode, c.notes]),
    [['Kate Moss Field', '28001', null], ['Tom Reed', '46001', 'call first']]);
});

test('SCRUM-1956n · toda la lista: cada título sale con su rol, y los que ya se adivinaban siguen adivinados', async () => {
  const titulos = Object.entries(CABECERAS_EN_OTROS_IDIOMAS).flatMap(([lengua, campos]) =>
    Object.entries(campos).flatMap(([rol, ts]) => ts.map((t) => ({ lengua, rol, t }))));
  // Población declarada: 120 títulos, 108 formas normalizadas distintas; 103 entran como exactas y 5 por ③.
  assert.equal(titulos.length, 120, 'títulos en la lista');
  assert.equal(new Set(titulos.map(({ t }) => normalizarCabecera(t))).size, 108, 'formas normalizadas');
  const salen = formasDeOtrosIdiomas();
  assert.equal(salen.size, 103, 'formas que entran como exactas');
  const fuera = [...new Set(titulos.map(({ t }) => normalizarCabecera(t)))].filter((n) => !salen.has(n)).sort();
  assert.deepEqual(fuera, YA_ADIVINADAS, 'las que no entran son EXACTAMENTE las que ya se adivinaban (③); ① y ② no tiran ninguna');

  // Y cada título, por la API pública: su rol, con origen «diccionario» (o «abreviatura» si es de las de ③).
  let medidos = 0;
  for (const { lengua, rol, t } of titulos) {
    const ancla = rol === 'correo' ? ['Nombre', 'Ana'] : ['Email', 'ana@example.com'];
    const p = await plan([`${ancla[0]};${t}`, `${ancla[1]};x`]);
    const origen = YA_ADIVINADAS.includes(normalizarCabecera(t)) ? 'abreviatura' : 'diccionario';
    assert.equal(p.mapeo.filaCabecera, 1, `${lengua} «${t}»: la fila 1 son los títulos`);
    assert.equal(`${p.columnas[1].rol}/${p.columnas[1].origen}`, `${rol}/${origen}`, `${lengua} «${t}»`);
    medidos += 1;
  }
  assert.equal(medidos, 120, 'medidos los 120');

  // Lo de castellano no cambia: «NOM.» y «Client.» siguen saliendo como adivinadas (y con su marca en pantalla).
  // (Cada una en su fichero: juntas compiten por el nombre y, por la ⑥ de 1956i, no se adivina ninguna.)
  for (const cab of ['NOM.', 'Nom', 'Client.', 'Població', 'Domicili']) {
    const c = await plan([`Email;${cab}`, 'ana@example.com;x']);
    assert.equal(c.columnas[1].origen, 'abreviatura', `«${cab}» sigue saliendo como adivinada`);
  }
});

test('SCRUM-1956n · ① ② ③ una forma ambigua no entra (lista de ensayo)', () => {
  // CONTROL positivo: una forma nueva y sin choques entra.
  assert.equal(formasDeOtrosIdiomas({ xx: { nombre: ['zz forma'] } }).get('zzforma'), 'nombre', 'CONTROL: una forma limpia entra');
  // ① ya está en el diccionario: con OTRO rol (ambigua) y con el mismo (no añade nada).
  assert.equal(formasDeOtrosIdiomas({ xx: { correo: ['Nombre'], notas: ['Teléfono'] } }).size, 0, '① con otro rol, ambigua');
  assert.equal(formasDeOtrosIdiomas({ xx: { nombre: ['Nombre'] } }).size, 0, '① con el mismo rol, ya está');
  // ② dos lenguas, dos roles.
  assert.equal(formasDeOtrosIdiomas({ xx: { nombre: ['zz forma'] }, yy: { notas: ['zz-forma'] } }).size, 0, '② dos roles');
  assert.equal(formasDeOtrosIdiomas({ xx: { nombre: ['zz forma'] }, yy: { nombre: ['zz-forma'] } }).get('zzforma'), 'nombre',
    'CONTROL: dos lenguas con el MISMO rol entran');
  // ③ ya se adivina como abreviatura: con otro rol (ambigua) y con el mismo.
  assert.equal(formasDeOtrosIdiomas({ xx: { notas: ['Domic'] } }).size, 0, '③ con otro rol, ambigua');
  assert.equal(formasDeOtrosIdiomas({ xx: { direccion: ['Domic'] } }).size, 0, '③ con el mismo rol, ya entra');
});

test('SCRUM-1956n · el nombre entero y sus partes en columnas distintas no se repiten', async () => {
  // Una agenda exportada: el nombre entero («Name») y sus partes («Given Name», «Family Name»), que con la lista ya
  // son columnas de nombre y apellidos. Sin la regla: «Ana Gómez Ana Gómez».
  const p = await plan([
    'Name,Given Name,Additional Name,Family Name,E-mail Address',
    'Ana Gómez,Ana,,Gómez,ana@example.com',
    'Eva Ruiz Sanz,Eva,,Ruiz Sanz,eva@example.com',
  ]);
  assert.deepEqual(roles(p).slice(0, 4), ['nombre/diccionario', 'nombre/diccionario', 'ignorar/ninguno', 'apellidos/diccionario']);
  assert.deepEqual(importados(p).map((c) => c.name), ['Ana Gómez', 'Eva Ruiz Sanz'], 'el nombre, una vez');
  const q = await plan(['Nome;Nome completo;Email', 'Ana;Ana Gómez;ana@example.com', 'Eva;eva ruiz;eva@example.com']);
  assert.deepEqual(importados(q).map((c) => c.name), ['Ana Gómez', 'eva ruiz'], 'la parte que ya está en el nombre entero sobra');

  // CONTROL: si ninguna pieza contiene a otra, se pegan como siempre (nombre + apellidos; dos nombres distintos).
  const r = await plan(['Nome;Apelidos;Email', 'Ana;Gómez;ana@example.com']);
  assert.deepEqual(importados(r).map((c) => c.name), ['Ana Gómez']);
  const s = await plan(['Customer;Contact Name;Email', 'Talleres Sur;Ana Gómez;ana@example.com']);
  assert.deepEqual(importados(s).map((c) => c.name), ['Talleres Sur Ana Gómez'], 'como «Cliente;Nombre» en castellano');
  // CONTROL: dos columnas de nombre con lo MISMO dan el nombre una vez, no ninguna.
  const t = await plan(['Nome;Nombre;Email', 'Ana Gómez;Ana Gómez;ana@example.com']);
  assert.deepEqual(importados(t).map((c) => c.name), ['Ana Gómez']);
  // CONTROL: un apellido no se come al nombre aunque lo contenga.
  const u = await plan(['Nome;Apelidos;Email', 'Ruiz;Ruiz Sanz;ana@example.com']);
  assert.deepEqual(importados(u).map((c) => c.name), ['Ruiz Ruiz Sanz']);
});

test('SCRUM-1956n · una fila de DATOS con dos palabras de la lista no es la fila de títulos', async () => {
  // Un fichero sin títulos: «Customer» (tipo) y «Mobile» (etiqueta del teléfono) son formas exactas. Sin la regla, la
  // fila 1 se tomaba por la de títulos y se ignoraba con su teléfono y su correo, y «Supplier» entraba como nombre.
  const p = await plan([
    'Ana Gómez;Customer;Mobile;000550101;ana@example.com',
    'Eva Ruiz;Supplier;Home;000550102;eva@example.com',
  ]);
  assert.equal(p.mapeo.filaCabecera, null, 'no hay fila de títulos');
  assert.ok(p.filas.every((f) => f.estado !== 'ignorada'), 'ninguna fila con datos se ignora');
  assert.ok(!importados(p).some((c) => c.name === 'Supplier'));

  // CONTROL: con su fila de títulos encima, la misma lista entra (y la fila de títulos es la 1).
  const q = await plan([
    'Nom;Tipus;Customer;Mobile Phone;Email Address',
    'Ana Gómez;Customer;Mobile;000550101;ana@example.com',
  ]);
  assert.equal(q.mapeo.filaCabecera, 1);
});

test('SCRUM-1956n · CONTROL: lo que la lista deja fuera a propósito no se reconoce', async () => {
  // Formas ambiguas en España (cabecera de `cabecerasOtrosIdiomas.ts`): siguen sin decidir.
  // («Direcció» no está aquí: no entra por la lista, pero 1956i ya la adivina como abreviatura de «dirección».)
  const p = await plan([
    'Email;Nombre;Estado;Distrito;State;Company;Sobrenome',
    'ana@example.com;Ana;activo;Centro;abierto;Taller Sur;Anita',
    'eva@example.com;Eva;baja;Norte;cerrado;Obras Eva;Evita',
  ]);
  assert.equal(p.mapeo.filaCabecera, 1);
  assert.deepEqual(roles(p).slice(2), Array(5).fill('ignorar/ninguno'), '«Estado», «Distrito», «State», «Company», «Sobrenome»');

  // «NaN» (la celda vacía de muchas exportaciones) no es un título: una fila de datos con dos no es la fila de títulos.
  const q = await plan([
    'Email;Nombre;Teléfono',
    'NaN;NaN;NaN',
    'ana@example.com;Ana;000550111',
  ]);
  assert.equal(q.mapeo.filaCabecera, 1, 'la fila de títulos es la 1');
  // Sin datos de contacto en las filas: lo que decide aquí es la lista, no la regla de «una fila con un dato».
  const r = await plan([
    'Ana Gómez;NaN;NaN;C/ Mayor 1',
    'Eva Ruiz;NaN;NaN;C/ Sol 2',
  ]);
  assert.notEqual(r.mapeo.filaCabecera, 1, 'una fila de datos con dos «NaN» no pasa por la fila de títulos');
  assert.ok(r.columnas.every((c) => c.rol !== 'nif'), 'ninguna columna de «NaN» sale como NIF');
});
