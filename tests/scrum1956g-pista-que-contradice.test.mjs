// SCRUM-1956g (S1) · LA PISTA DEL MODELO NO DISCUTE LO QUE EL CÓDIGO YA DECIDIÓ.
//
// Medido por S3 en el banco de SCRUM-1949 con la cinta de Qwen: ACEPTAR la pista restaba puntos. H (NIF
// válido) bajaba de 78 a 28 porque Qwen sugería los roles desplazados una columna sobre «Nombre»/«Apellidos»;
// H3b perdía por sugerencias «ignorar» sobre «Mov» y «C.Post», decididas por contenido; H4b bajaba de 87 a 85
// por «teléfono» sobre «TELEFONO PORTERO», que el contenido dejó en `ignorar` porque «TELEFONO» ya llena el campo.
//
// La regla, en el motor (`laPistaSeTira`), no es una lista de cabeceras. Se tira una sugerencia cuando:
//   (i)  la columna la decidió el CONTENIDO (1956e), «ignorar» incluido;
//   (ii) pone un rol de texto (nombre, apellidos, dirección, ciudad, provincia) sobre una columna cuyas celdas,
//        por mayoría, validan como teléfono, correo, NIF o CP;
//   (dic) sobre una cabecera RECONOCIDA: «ignorar». El resto se queda con `discrepa: true`, para preguntar
//        (SCRUM-1905; decisión del orquestador, B, sobre esta rama).
// SCRUM-2098 · Un rol que reclama un campo que ya llena OTRA columna de cabecera reconocida (la regla 6, simétrica a
// «gana la cabecera reconocida» de 1956e) YA NO SE TIRA: se enseña con `discrepa: true`, también en una columna sin
// decidir (decisión del orquestador en SCRUM-2093 c.23774). Aquí se sigue exigiendo que la regla la DETECTE: lo
// que cambia es lo que hace con ella. El detalle, en `scrum2098-regla6-como-duda.test.mjs`.
//
// Motor real de `dist/`, sin red ni base; datos 100 % sintéticos.

import test from 'node:test';
import assert from 'node:assert/strict';
import { leerFichero, analizar } from '../dist/modules/system/domain/importadorClientes/motor.js';
import { crearCerebro } from '../dist/core/cerebro/cerebro.js';
import { medirBanco, VARIANTES, JUEGOS } from './_banco-ia-importador.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { // sin (i): la pista sobre una columna decidida por contenido vuelve a pegarse.
    fichero: 'dist/modules/system/domain/importadorClientes/motor.js',
    de: "col.origen === 'contenido' || decididasEnIgnorar.has(j)",
    a: 'false',
    cae: 'SCRUM-1956g · (i) la pista no contradice una columna decidida por CONTENIDO, «ignorar» incluido',
  },
  { // sin (ii): un rol de texto sobre teléfonos y NIF vuelve a sugerirse.
    fichero: 'dist/modules/system/domain/importadorClientes/motor.js',
    de: 'ROLES_DE_TEXTO.includes(rol) && validaComoDato(datos)',
    a: 'false',
    cae: 'SCRUM-1956g · (ii) «NOM.», «DOMIC.» y «POBL.» con teléfonos y NIF: nombre, dirección y ciudad se tiran',
  },
  { // sin la regla del diccionario: «ignorar» y el rol desplazado vuelven sobre «Nombre»/«Apellidos».
    fichero: 'dist/modules/system/domain/importadorClientes/motor.js',
    de: "if (col.origen === 'diccionario' && rol === 'ignorar')",
    a: 'if (false)',
    cae: 'SCRUM-1956g · (dic) sobre una cabecera reconocida se tira «ignorar»; el rol que reclama un campo ya lleno sale como duda (SCRUM-2098)',
  },
  { // sin la competencia por el campo, en cualquier columna: el teléfono sugerido sale como pista limpia, sin la duda.
    fichero: 'dist/modules/system/domain/importadorClientes/motor.js',
    de: 'return camposQueLlena(rol, datos, false).some((campo) => ocupados.has(campo));',
    a: 'return false;',
    cae: 'SCRUM-1956g · competencia en CUALQUIER columna: la pista que reclama un campo de una cabecera reconocida sale como duda (SCRUM-2098)',
  },
];

const tablaDe = (lineas) => leerFichero(Buffer.from(lineas.join('\n'), 'utf8'));
/** El cerebro contesta `sugerido` (un rol por columna), como el adaptador «falso» del banco. */
function cerebro(sugerido) {
  const columnas = Object.fromEntries(sugerido.map((r, j) => [`c${j}`, r]));
  return crearCerebro({ adaptador: 'falso', guion: { 'importador.mapeo_columnas': { salida: { filaCabecera: 1, columnas } } } });
}
const roles = (plan) => plan.columnas.map((c) => `${c.rol}/${c.origen}`);
const sug = (plan, j) => (plan.columnas[j].sugerencia ? `${plan.columnas[j].sugerencia.rol}${plan.columnas[j].sugerencia.discrepa ? '!' : ''}` : null);

test('SCRUM-1956g · (i) la pista no contradice una columna decidida por CONTENIDO, «ignorar» incluido', async () => {
  // «Mov» y «C.Post» (fuera del diccionario) los decide el contenido; Qwen dijo «ignorar» (H3b).
  // SCRUM-1956i: la columna SIN decidir de estos casos se llamaba «Domic.», que desde 1956i se adivina (dirección,
  // decisión del fundador). Pasa a «Señas», que no es abreviatura de nada: el caso mide lo mismo que medía.
  const a = await analizar(await tablaDe([
    'Nombre;Email;Mov;C.Post;Señas',
    'Ana Gómez;ana@example.com;612345678;28001;C/ Mayor 1',
    'Eva Martín;eva@example.com;633445566;46001;Avda. de la Paz 22',
    'Luis Pardo;luis@example.com;655000111;08001;Plaza Real 3',
  ]), { cerebro: cerebro(['nombre', 'correo', 'ignorar', 'ignorar', 'direccion']) });
  assert.deepEqual(roles(a), ['nombre/diccionario', 'correo/diccionario', 'telefono/contenido', 'cp/contenido', 'ignorar/ninguno']);
  assert.equal(a.cerebro.ok, true, 'CONTROL: el modelo contestó');
  assert.deepEqual([sug(a, 2), sug(a, 3)], [null, null], '«ignorar» sobre una columna decidida por contenido se tira');
  assert.equal(sug(a, 4), 'direccion', 'CONTROL: la pista sobre una columna SIN decidir se conserva, sin discrepa');

  // «Tel. portería» trae teléfonos, pero «Teléfono» (reconocida) ya llena el campo: el contenido la DECIDIÓ en
  // `ignorar` (H4b, «TELEFONO PORTERO»). La pista «teléfono» contradice esa decisión.
  const b = await analizar(await tablaDe([
    'Nombre;Teléfono;Tel. portería;Señas',
    'Ana Gómez;612345678;934000111;C/ Mayor 1',
    'Eva Martín;633445566;965000022;Avda. de la Paz 22',
  ]), { cerebro: cerebro(['nombre', 'telefono', 'telefono', 'direccion']) });
  assert.deepEqual(roles(b), ['nombre/diccionario', 'telefono/diccionario', 'ignorar/ninguno', 'ignorar/ninguno']);
  assert.equal(sug(b, 2), null, '«teléfono» sobre la columna que perdió contra una cabecera reconocida se tira');
  assert.equal(sug(b, 3), 'direccion', 'CONTROL: el modelo llegó a este fichero');

  // CONTROL NEGATIVO: dos columnas de correo sin cabecera reconocida pierden entre sí («ninguna gana»): eso NO es
  // una decisión, se queda para la persona, y ahí la pista ayuda (el caso de «E-mial» en H3b).
  const c = await analizar(await tablaDe([
    'Nombre;Apellidos;Buzón A;Buzón B',
    'Ana;Gómez;ana@example.com;ana.casa@example.com',
    'Eva;Martín;eva@example.com;eva.casa@example.com',
  ]), { cerebro: cerebro(['nombre', 'apellidos', 'correo', 'ignorar']) });
  assert.deepEqual(roles(c), ['nombre/diccionario', 'apellidos/diccionario', 'ignorar/ninguno', 'ignorar/ninguno']);
  assert.equal(sug(c, 2), 'correo', 'la pista sobre una columna que el código dejó a la persona se conserva');
});

test('SCRUM-1956g · (ii) «NOM.», «DOMIC.» y «POBL.» con teléfonos y NIF: nombre, dirección y ciudad se tiran', async () => {
  // Cada columna: 2 teléfonos y 2 NIF. Ningún comprobador gana la MAYORÍA solo (la mitad justa no basta), así que
  // el contenido no las decide y siguen sin decidir: lo que tira la pista aquí es (ii), no (i). Sin columna
  // «Nombre», ni «Dirección», ni «Ciudad» reconocidas, para que tampoco la tire la competencia por el campo.
  const conDatos = [
    'Email;Provincia;NOM.;DOMIC.;POBL.',
    'ana@example.com;Madrid;612345678;12345678Z;87654321X',
    'eva@example.com;Almería;11111111H;633445566;699111222',
    'luis@example.com;Madrid;655000111;22222222J;33333333P',
    'sara@example.com;Badajoz;44444444A;934440202;915550101',
  ];
  const sugerido = ['correo', 'provincia', 'nombre', 'direccion', 'ciudad'];
  const p = await analizar(await tablaDe(conDatos), { cerebro: cerebro(sugerido) });
  assert.deepEqual(roles(p), ['correo/diccionario', 'provincia/diccionario', 'ignorar/ninguno', 'ignorar/ninguno', 'ignorar/ninguno']);
  assert.equal(p.cerebro.ok, true, 'CONTROL: el modelo contestó');
  assert.deepEqual([sug(p, 2), sug(p, 3), sug(p, 4)], [null, null, null]);

  // CONTROL NEGATIVO: con nombres, direcciones y pueblos dentro, (ii) no tira la pista. Decide el contenido, no la
  // cabecera. SCRUM-1956i: con las MISMAS cabeceras «NOM.», «DOMIC.», «POBL.» y texto, el código ya las adivina
  // (decisión del fundador) y el modelo, que dice lo mismo, no tiene nada que sugerir; así que el control de (ii)
  // se mira con cabeceras que no son abreviatura de nada.
  const filasDeTexto = [
    'ana@example.com;Madrid;Ana Gómez;C/ Mayor 1;Alcalá',
    'eva@example.com;Almería;Eva Martín;Avda. de la Paz 22;Níjar',
    'luis@example.com;Madrid;Luis Pardo;Plaza Real 3;Getafe',
  ];
  const q = await analizar(await tablaDe(['Email;Provincia;Titular;Señas;Lugar', ...filasDeTexto]), { cerebro: cerebro(sugerido) });
  assert.deepEqual(roles(q).slice(2), ['ignorar/ninguno', 'ignorar/ninguno', 'ignorar/ninguno']);
  assert.deepEqual([sug(q, 2), sug(q, 3), sug(q, 4)], ['nombre', 'direccion', 'ciudad']);
  const r = await analizar(await tablaDe(['Email;Provincia;NOM.;DOMIC.;POBL.', ...filasDeTexto]), { cerebro: cerebro(sugerido) });
  assert.deepEqual(roles(r).slice(2), ['nombre/abreviatura', 'direccion/abreviatura', 'ciudad/abreviatura'], 'SCRUM-1956i: con texto, se adivinan');
});

test('SCRUM-1956g · (dic) sobre una cabecera reconocida se tira «ignorar»; el rol que reclama un campo ya lleno sale como duda (SCRUM-2098)', async () => {
  // H: Qwen corrió los roles una columna: «Nombre» → ignorar, «Apellidos» → nombre.
  const lineas = [
    'Nombre;Apellidos;Teléfono;Señas', // SCRUM-1956i: «Domic.» se adivina; la columna sin decidir es «Señas»
    'Antonio;Molina Vidal;612345678;C/ Mayor 1',
    'Rosa;Serra Puig;633445566;Avda. de la Paz 22',
  ];
  const h = await analizar(await tablaDe(lineas), { cerebro: cerebro(['ignorar', 'nombre', 'telefono', 'direccion']) });
  assert.deepEqual(roles(h), ['nombre/diccionario', 'apellidos/diccionario', 'telefono/diccionario', 'ignorar/ninguno']);
  assert.equal(h.cerebro.ok, true, 'CONTROL: el modelo contestó');
  assert.equal(sug(h, 0), null, '«ignorar» sobre una cabecera reconocida se tira');
  // SCRUM-2098: antes se tiraba (null); ahora sale, marcada como duda. Detectarla se sigue exigiendo: sin la regla
  // 6, «nombre» saldría igual con `!` (la columna es reconocida), así que el que la mira de verdad es el caso de abajo.
  assert.equal(sug(h, 1), 'nombre!', '«nombre» sobre «Apellidos»: el campo del nombre ya lo llena «Nombre»; sale como duda');
  assert.equal(sug(h, 3), 'direccion', 'CONTROL: la pista sobre la columna sin decidir se conserva');

  // CONTROL NEGATIVO (orquestador, decisión B): una discrepancia que NO reclama un campo ajeno sigue saliendo con
  // `discrepa: true`, para preguntar. «Nombre» → notas.
  const n = await analizar(await tablaDe(lineas), { cerebro: cerebro(['notas', 'apellidos', 'telefono', 'direccion']) });
  assert.deepEqual(n.columnas[0].sugerencia, { rol: 'notas', origen: 'modelo', modelo: n.columnas[0].sugerencia?.modelo, discrepa: true });
  assert.equal(n.columnas[0].rol, 'nombre', 'la discrepancia no pisa lo que decidió el código');
});

test('SCRUM-1956g · competencia en CUALQUIER columna: la pista que reclama un campo de una cabecera reconocida sale como duda (SCRUM-2098)', async () => {
  // «Avisos» (fuera del diccionario): 2 teléfonos de 4. La mitad justa no es mayoría: el contenido no la decide
  // (ni candidata, ni `decididasEnIgnorar`) y el comprobador de teléfono no desmiente la pista (0,5 no es < 0,5).
  // Solo la competencia la tira: «Teléfono», reconocida, ya llena móvil y fijo.
  const lineas = (cab) => [
    `Nombre;${cab};Avisos;Señas;CP`, // SCRUM-1956i: «Domic.» se adivina; la columna sin decidir es «Señas»
    'Ana Gómez;612345678;934000111;C/ Mayor 1;28001',
    'Eva Martín;633445566;llamar tarde;Avda. de la Paz 22;46001',
    'Luis Pardo;655000111;965000022;Plaza Real 3;08001',
    'Sara Vidal;699111222;no molestar;C/ Luna 4;41001',
  ];
  const sugerido = ['nombre', 'telefono', 'telefono', 'direccion', 'cp'];
  const p = await analizar(await tablaDe(lineas('Teléfono')), { cerebro: cerebro(sugerido) });
  assert.deepEqual(roles(p), ['nombre/diccionario', 'telefono/diccionario', 'ignorar/ninguno', 'ignorar/ninguno', 'cp/diccionario']);
  // SCRUM-2098: antes se tiraba (null); ahora sale con `!`. «Avisos» está SIN decidir: la marca solo la pone la regla.
  assert.equal(sug(p, 2), 'telefono!', '«teléfono» sobre «Avisos» pisaría el campo de «Teléfono»: sale como duda');
  // CONTROL: la dirección SUGERIDA no le disputa el CP a la columna «CP» reconocida (solo reclama la dirección).
  assert.equal(sug(p, 3), 'direccion', '«Señas» = dirección junto a un «CP» reconocido se conserva');
  // CONTROL NEGATIVO: sin cabecera reconocida de teléfono (la columna se llama «Otro»), nadie llena ese campo y
  // la MISMA pista sobre la MISMA columna se conserva.
  const q = await analizar(await tablaDe(lineas('Otro')), { cerebro: cerebro(sugerido) });
  assert.equal(q.columnas[1].origen === 'diccionario', false, 'CONTROL: «Otro» no es una cabecera reconocida');
  assert.equal(sug(q, 2), 'telefono', 'sin reconocida que llene el campo, la pista se queda');
});

test('SCRUM-1956g · banco: aceptar la pista ya no resta (todas y sin discrepa ≥ 0 ediciones, juego a juego)', async () => {
  const { res } = await medirBanco();
  const filas = [];
  for (const v of VARIANTES) for (const { id } of JUEGOS) {
    const { cifras: c, detalle: d } = res[v][id];
    filas.push(`${v}/${id}`);
    assert.ok(c.puntosCinta >= c.puntos0, `${v}/${id}: aceptando todas ${c.puntosCinta} < ${c.puntos0} con 0 ediciones · ${JSON.stringify(d.sugerenciasCinta)}`);
    assert.ok(d.puntosCintaSinDiscrepa >= c.puntos0, `${v}/${id}: aceptando sin discrepa ${d.puntosCintaSinDiscrepa} < ${c.puntos0}`);
    assert.equal(c.sobrantesCinta, 0, `${v}/${id}: la pista no trae clientes de más`);
    assert.equal(d.mismoPlanConCinta, true, `${v}/${id}: ley ①, el modelo no cambia el plan`);
    for (const s of d.sugerenciasCinta) {
      assert.notEqual(s.origen, 'contenido', `${v}/${id}: pista sobre «${s.cabecera}», decidida por contenido`);
      if (s.origen === 'diccionario') assert.notEqual(s.sugerido, 'ignorar', `${v}/${id}: «ignorar» sobre «${s.cabecera}»`);
    }
  }
  assert.equal(filas.length, JUEGOS.length * VARIANTES.length, 'POBLACIÓN: todos los juegos en las dos variantes');
  assert.equal(filas.length, 12, 'POBLACIÓN: 6 juegos × 2 variantes');
  // CONTROL NEGATIVO: las pistas CORRECTAS sobre columnas sin decidir se conservan. SCRUM-1956i: «Poblac.» (H2) y
  // «Domic.» (H3b) ya no están sin decidir: el código las adivina (ciudad y dirección), que era lo que decía la
  // pista. Lo correcto no se pierde: ahora lo pone el código.
  for (const v of VARIANTES) {
    const tiene = (id, cabecera, rol) => res[v][id].detalle.sugerenciasCinta.some((s) => s.cabecera === cabecera && s.sugerido === rol && !s.discrepa);
    assert.equal(res[v].H2.detalle.mapeo.columnas[7], 'ciudad', `${v}/H2: «Poblac.» = ciudad se ha perdido`);
    assert.equal(res[v].H3b.detalle.mapeo.columnas[6], 'direccion', `${v}/H3b: «Domic.» = dirección se ha perdido`);
    assert.ok(tiene('H3b', 'E-mial', 'correo'), `${v}/H3b: «E-mial» = correo se ha perdido`);
  }
});
