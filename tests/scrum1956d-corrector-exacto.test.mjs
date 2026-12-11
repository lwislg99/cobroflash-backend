// SCRUM-1956d (S3) · EL CORRECTOR DEL BANCO DEL IMPORTADOR EMPAREJA POR PALABRAS, NO POR SUBCADENA.
//
// `corrige` (tests/_banco-ia-importador.mjs, de SCRUM-1949) emparejaba cada cliente esperado con una
// fila importada así: primero el nombre igual y, si no, cualquier fila cuyo nombre CONTUVIERA al otro
// como subcadena, en el orden del esperado. En el juego H, aceptando la cinta, el nombre de Juan Pablo
// Ríos llega como «Ríos» (la cinta mapea solo la columna del apellido), y «Comunidad De Propietarios…»,
// que va antes en el esperado, se lo quedaba: `propietarios` contiene `rios`. Juan Pablo salía AUSENTE
// teniendo su fila importada (8 puntos de `fila:su_fila_la_tomo_otro`, medidos en SCRUM-1956). Era un
// fallo del INSTRUMENTO, no del motor.
//
// La regla nueva (`empareja`), en dos pasadas:
//   ① nombre IGUAL (normalizado), para TODOS los esperados antes que nada: lo exacto no se lo puede
//      quitar una coincidencia aproximada que vaya antes en la lista;
//   ② para los que quedan, las PALABRAS de un nombre son todas palabras del otro («Molina Vidal» ⊂
//      «Antonio Molina Vidal»). Una palabra entera, no un trozo de palabra: `rios` no es `propietarios`.
// Por qué no el exacto a secas: en el banco hay 6 pares legítimos que solo llegan con los apellidos
// («Molina Vidal», «Serra Puig», «Nuñez Campos», H con la cinta, en las dos variantes). El exacto los
// dejaría ciegos y bajaría el ancla por un defecto del instrumento. El caso ③ lo ata.
//
// Datos 100 % sintéticos (los del holdout H y los de aquí). Nada de la base ni de la red.

import test from 'node:test';
import assert from 'node:assert/strict';
import { corrige, cargarJuegos, medirBanco, VARIANTES, JUEGOS } from './_banco-ia-importador.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { // Volver a la SUBCADENA: «propietarios» vuelve a quedarse la fila de «Ríos».
    fichero: 'tests/_banco-ia-importador.mjs',
    de: 'return contenidas(a, b) || contenidas(b, a);',
    a: 'return !!a.join(\'\') && !!b.join(\'\') && (a.join(\'\').includes(b.join(\'\')) || b.join(\'\').includes(a.join(\'\')));',
    cae: 'SCRUM-1956d · ① ese caso: «Comunidad De Propietarios…» no se queda la fila de «Ríos» (juego H)',
  },
  { // Sin la primera pasada: lo aproximado que va antes en la lista le quita la fila a lo exacto.
    fichero: 'tests/_banco-ia-importador.mjs',
    de: 'const exactos = true;',
    a: 'const exactos = false;',
    cae: 'SCRUM-1956d · ④ lo exacto gana: «Ana Ríos» no se queda la fila de «Ríos», que es su nombre exacto',
  },
];

const VACIO = { mobile: null, phone: null, email: null, taxId: null, billingAddress: null, billingPostalCode: null, billingCity: null };
const juegos = await cargarJuegos();
const H = juegos.find((j) => j.id === 'H');
const porNombre = (n) => {
  const e = H.esperado.find((x) => x.name === n);
  assert.ok(e, `CONTROL: el holdout H trae a «${n}»`);
  return e;
};

test('SCRUM-1956d · ① ese caso: «Comunidad De Propietarios…» no se queda la fila de «Ríos» (juego H)', () => {
  const comunidad = porNombre('Comunidad De Propietarios Edificio Las Acacias');
  const juan = porNombre('Juan Pablo Ríos');
  assert.ok(H.esperado.indexOf(comunidad) < H.esperado.indexOf(juan), 'CONTROL: la comunidad va ANTES en el esperado (por eso se la quedaba)');
  // La fila importada, como la deja el motor con la cinta: el nombre es solo el apellido.
  const fila = { ...juan, name: 'Ríos', mobile: juan.mobile.replace(/^\+/, '') };
  const n = corrige([comunidad, juan], [fila]);
  assert.ok(n.fallos.includes('Comunidad De Propietarios Edificio Las Acacias: FILA AUSENTE'), `la comunidad no tiene fila: ${JSON.stringify(n.fallos)}`);
  assert.ok(!n.fallos.includes('Juan Pablo Ríos: FILA AUSENTE'), `Juan Pablo Ríos tiene SU fila: ${JSON.stringify(n.fallos)}`);
  assert.equal(n.ok, 7, `Juan Pablo acierta todo menos el nombre: ${JSON.stringify(n.fallos)}`);
  assert.equal(n.sobrantes, 0);
});

test('SCRUM-1956d · ② sobre el banco entero: ningún desglose atribuye puntos a «su fila la tomó otro»', async (t) => {
  const { res } = await medirBanco();
  const vistos = [];
  for (const v of VARIANTES) for (const j of JUEGOS) {
    for (const medida of ['causas0', 'causasCinta']) {
      const d = res[v][j.id].detalle[medida];
      vistos.push(`${v}/${j.id}/${medida}`);
      assert.equal(d.causas['fila:su_fila_la_tomo_otro'], undefined, `${v}/${j.id}/${medida}: ${JSON.stringify(d.causas)}`);
    }
  }
  assert.equal(vistos.length, 24, 'población: 6 juegos × 2 variantes × 2 medidas');
  // Suelo: el banco SÍ ve las filas de H con la cinta (si no hubiera ninguna, el «undefined» saldría solo).
  const fallosH = res.nifValido.H.detalle.causasCinta;
  assert.ok(fallosH.ok > 0, 'CONTROL: H con la cinta acierta algo');
  t.diagnostic(`24 desgloses · H nifValido cinta ok=${fallosH.ok}/${fallosH.total}`);
});

test('SCRUM-1956d · ③ no deja ciega ninguna fila: los nombres que llegan solo con apellidos siguen emparejando', () => {
  for (const [esperado, importado] of [['Antonio Molina Vidal', 'Molina Vidal'], ['Miguel Ángel Serra Puig', 'Serra Puig'], ['Teresa Nuñez Campos', 'Nuñez Campos']]) {
    const e = porNombre(esperado);
    const n = corrige([e], [{ ...e, name: importado, mobile: e.mobile?.replace(/^\+/, '') ?? null, phone: e.phone?.replace(/^\+/, '') ?? null }]);
    assert.equal(n.ok, 7, `«${esperado}» ↔ «${importado}»: ${JSON.stringify(n.fallos)}`);
  }
});

test('SCRUM-1956d · ④ lo exacto gana: «Ana Ríos» no se queda la fila de «Ríos», que es su nombre exacto', () => {
  const anaRios = { name: 'Ana Ríos', ...VACIO };
  const rios = { name: 'Ríos', ...VACIO, email: 'rios@example.com' };
  const n = corrige([anaRios, rios], [{ ...rios }]);
  assert.ok(n.fallos.includes('Ana Ríos: FILA AUSENTE'), JSON.stringify(n.fallos));
  assert.equal(n.ok, 8, `«Ríos» casa entero con su fila: ${JSON.stringify(n.fallos)}`);
});

test('SCRUM-1956d · ⑤ palabras enteras y seguidas: «Mar» no es «Marta López»; nada empareja que antes no emparejara', () => {
  const mar = { name: 'Mar', ...VACIO };
  assert.ok(corrige([mar], [{ ...mar, name: 'Marta López' }]).fallos.includes('Mar: FILA AUSENTE'), '«mar» es un trozo de «marta», no una palabra');
  // La regla es un SUBCONJUNTO de la subcadena de antes: unas palabras seguidas dentro de otras son
  // también una subcadena. Así no puede subir una cifra por aflojar el corrector por otro lado:
  // mismas palabras en otro orden no casaban antes y no casan ahora.
  const lucia = { name: 'Lucía Prieto Gil', ...VACIO };
  assert.ok(corrige([lucia], [{ ...lucia, name: 'Prieto Gil, Lucía' }]).fallos.includes('Lucía Prieto Gil: FILA AUSENTE'));
  // Control: con las palabras seguidas, sí (si esto cayera, el «ausente» de arriba no diría nada).
  assert.equal(corrige([lucia], [{ ...lucia, name: 'Prieto Gil' }]).ok, 7);
});
