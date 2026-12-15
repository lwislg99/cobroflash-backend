// SCRUM-1905 · EL IMPORTADOR DE CLIENTES «DE CUALQUIER EXCEL» — EL MOTOR Y SUS DOS RUTAS.
//
// Las tres leyes que fijó la prueba real del 3-dic (SCRUM-1879 c.23151), y dónde se ata cada una:
//   ① el CÓDIGO determinista manda y el modelo solo SUGIERE, a la vista → bloque «cerebro»;
//   ② la VISTA PREVIA es editable: la persona reasigna CUALQUIER columna y la fila de cabecera
//      → bloques «H3b» y «fila-nota» (sin editar no entra nada útil; con UNA reasignación, todo);
//   ③ GARANTÍA DE RECUENTO: filas de entrada = importar + rechazadas + ignoradas, cada una con su
//      motivo → `comprobarRecuento` en CADA caso y el barrido aleatorio del bloque «recuento».
//
// 🔴 FIXTURES 100 % SINTÉTICOS. Reproducen la FORMA de los juegos del banco (H2: el excel del
// autónomo; H3a: sin cabecera, con una cabecera a mitad; H3b: cabeceras raras; y la fila-nota del
// excel real del PILOTO-1), con nombres, direcciones y NIF inventados. Ningún dato real entra aquí.
//
// Los NIF se CALCULAN (`dni`, `cif`) en vez de escribirse a mano: un NIF inventado con la letra mal
// haría que la fila se rechazara por `nif_no_valido` y el test mediría otra cosa.

import test from 'node:test';
import assert from 'node:assert/strict';
import { ZipArchive } from 'archiver';
import { PassThrough } from 'node:stream';
import { prisma } from '../dist/core/db/prisma.js';
import { reqDeSesion } from './_arnes-de-router.mjs';
import routerModulo from '../dist/modules/system/app/routes/customersAdmin.routes.js';
import {
  leerFichero, analizar, planConMapeo, comprobarRecuento, ROLES, telefonosDe,
} from '../dist/modules/system/domain/importadorClientes/motor.js';
import { ejecutarImportacion } from '../dist/modules/system/domain/importadorClientes/ejecutar.js';
import { crearCerebro } from '../dist/core/cerebro/cerebro.js';
import { validarNifEspanol } from '../dist/core/validation/nifEspanol.js';

const router = routerModulo.default ?? routerModulo;

// ── NIF calculados ───────────────────────────────────────────────────────────
const dni = (n) => `${String(n).padStart(8, '0')}${'TRWAGMYFPDXBNJZSQVHLCKE'[n % 23]}`;
function cif(letra, siete) {
  const d = String(siete).split('').map(Number);
  let suma = 0;
  d.forEach((x, i) => { if (i % 2 === 0) { const y = x * 2; suma += Math.floor(y / 10) + (y % 10); } else suma += x; });
  const control = (10 - (suma % 10)) % 10;
  return `${letra}${siete}${'NPQRSW'.includes(letra) ? 'JABCDEFGHI'[control] : control}`;
}

test('SCRUM-1905 · CONTROL: los NIF que fabrican los fixtures son válidos para el validador del alta', () => {
  for (const n of [dni(12345678), dni(23456789), dni(34567890), cif('B', '1234567'), cif('H', '2800001'), cif('H', '0800002')]) {
    assert.equal(validarNifEspanol(n).valido, true, `${n} debería ser válido`);
  }
});

const csv = (texto) => leerFichero(Buffer.from(texto, 'utf8'));
const porFila = (plan) => new Map(plan.filas.map((f) => [f.fila, f]));
const importables = (plan) => plan.filas.filter((f) => f.estado === 'importar').map((f) => f.cliente);

// ── H2 · el «excel del autónomo» ─────────────────────────────────────────────
const H2 = [
  'LISTADO DE CLIENTES 2026;;;;;',                                                         // 1 título
  'Fontanería Ejemplo;;;;;',                                                               // 2 título
  ';;;;;',                                                                                 // 3 vacía
  'Nombre;Apellidos;Contacto;Dirección;Población;NIF',                                     // 4 cabecera
  `Ana;Pérez Gil;000 00 00 01 / ana.perez@ejemplo.es;C/ Mayor 3, 28013;Madrid;${dni(12345678)}`, // 5
  'Bruno;Sanz;+34 000-000-002;Avda. del Mar 10, 46001;Valencia;',                          // 6
  'Nombre;Apellidos;Contacto;Dirección;Población;NIF',                                     // 7 cabecera repetida
  `Carla;Ruiz Mota;0034 000000003;Plaza Nueva 1;Sevilla;${dni(23456789)}`,                 // 8
  'Dámaso;;;;;',                                                                           // 9 solo nombre
  'TOTAL;;;;;3 clientes',                                                                  // 10 totales
  `Elena;Vidal;elena@ejemplo.es, 000000004;Ronda Sur 4, 08001;Barcelona;${cif('B', '1234567')}`, // 11
].join('\r\n');

test('SCRUM-1905 · H2: cabecera en la fila 4, títulos, cabecera repetida, totales y solo-nombre, cada uno con su motivo', async () => {
  const plan = await analizar(await csv(H2));
  comprobarRecuento(plan);
  assert.equal(plan.mapeo.filaCabecera, 4);
  assert.deepEqual(plan.mapeo.columnas, ['nombre', 'apellidos', 'contacto', 'direccion', 'ciudad', 'nif']);
  const f = porFila(plan);
  assert.deepEqual([1, 2, 3, 4, 7, 9, 10].map((n) => [n, f.get(n).estado, f.get(n).motivo]), [
    [1, 'ignorada', 'titulo'], [2, 'ignorada', 'titulo'], [3, 'ignorada', 'fila_vacia'], [4, 'ignorada', 'cabecera'],
    [7, 'ignorada', 'cabecera_repetida'], [9, 'rechazada', 'solo_nombre'], [10, 'ignorada', 'fila_de_totales'],
  ]);
  assert.deepEqual(plan.recuento, { entrada: 11, importar: 4, rechazadas: 1, ignoradas: 6 });
  const [ana, bruno, carla, elena] = importables(plan);
  assert.deepEqual(ana, {
    name: 'Ana Pérez Gil', mobile: null, phone: '34000000001', email: 'ana.perez@ejemplo.es', taxId: dni(12345678),
    billingAddress: 'C/ Mayor 3', billingPostalCode: '28013', billingCity: 'Madrid', billingProvince: null, notes: null,
  });
  assert.equal(bruno.phone, '34000000002');
  assert.equal(carla.phone, '34000000003');
  assert.equal(carla.billingPostalCode, null);
  assert.equal(elena.billingPostalCode, '08001');
  assert.equal(elena.email, 'elena@ejemplo.es');
  assert.equal(elena.phone, '34000000004');
});

// Los fixtures llevan teléfonos del rango IMPOSIBLE (SCRUM-262: `34 0…`, que cuenta como fijo). El
// reparto móvil/fijo por prefijo se mide aquí, sobre la función pura y sin guardar nada.
test('SCRUM-1905 · móvil y fijo se separan por el prefijo: 6/7 móvil; 8/9 y el rango de prueba, fijo', () => {
  assert.deepEqual(telefonosDe('612 34 56 78 / 7 1 2 3 4 5 6 7 8 y 944 12 34 56; 000 000 001').map((t) => t.movil), [true, true, false, false]);
  assert.deepEqual(telefonosDe('sin número, ni 28013').length, 0);
});

// ── H3a · sin cabecera… y una cabecera a mitad del fichero ───────────────────
// El fallo más grave del banco: las filas de datos que van ENCIMA de esa cabecera se tiraban
// «porque van antes de la cabecera», en silencio. Aquí ninguna fila con datos de contacto se pierde.
const H3A = [
  `${cif('B', '1234567')};48211;Talleres Norte SL;000000011;C/ Industria 5, 48001 Bilbao;T-07`,
  `${dni(12345678)};48212;Ana Pérez Gil;000000012;C/ Mayor 3, 28013 Madrid;T-02`,
  `${dni(23456789)};48213;Carla Ruiz;;Plaza Nueva 1, 41001 Sevilla;T-07`,
  'NIF;EXPEDIENTE;NOMBRE;TELEFONO;DIRECCION;TECNICO',
  `${dni(34567890)};48214;Diego Olmo;000000013;C/ Olmo 2, 50001 Zaragoza;T-01`,
  `${dni(45678901)};48215;Eva Soler;000000014;C/ Sol 9, 03001 Alicante;T-02`,
].join('\n');

test('SCRUM-1905 · H3a: las filas con datos ENCIMA de la cabecera se importan, marcadas como duda (ninguna se pierde)', async () => {
  const plan = await analizar(await csv(H3A));
  comprobarRecuento(plan);
  assert.equal(plan.mapeo.filaCabecera, 4);
  assert.deepEqual(plan.recuento, { entrada: 6, importar: 5, rechazadas: 0, ignoradas: 1 });
  const f = porFila(plan);
  for (const n of [1, 2, 3]) {
    assert.equal(f.get(n).estado, 'importar', `fila ${n}`);
    assert.ok(f.get(n).dudas.some((d) => d.motivo === 'antes_de_la_cabecera'), `fila ${n} sin la duda`);
  }
  assert.equal(f.get(1).cliente.name, 'Talleres Norte SL');
  assert.equal(f.get(1).cliente.phone, '34000000011');
  assert.equal(f.get(1).cliente.billingPostalCode, '48001');
  assert.equal(f.get(1).cliente.billingCity, 'Bilbao');
});

// ── H3b · cabeceras raras ─────────────────────────────────────────────────────
const H3B_CAB = 'Nombre;Tfno;E-mial;Domic.;Pob;C.Post;CIF/NIF;Teléfono;';
const H3B = [
  'CLIENTES;;;;;;;;',
  ';;;;;;;;',
  H3B_CAB,
  `Talleres Norte SL;000 00 00 21;info@tallernorte.es;C/ Industria 5;Bilbao;48001;${cif('B', '1234567')};contacto@tallernorte.es;`,
  `Ana Pérez;000 000 022;ana@ejemplo.es;C/ Mayor 3;Madrid;28013;${dni(12345678)};ana.casa@ejemplo.es;llamar por la tarde`,
  H3B_CAB,
  `Carla Ruiz;000 000 023;carla@ejemplo.es;Plaza Nueva 1;Sevilla;41001;${dni(23456789)};;`,
  'Total;;;;;;;;',
].join('\n');

test('SCRUM-1905 · H3b: la cabecera desconocida NO se adivina: queda sin decidir, con muestras, para la vista previa', async () => {
  const plan = await analizar(await csv(H3B));
  comprobarRecuento(plan);
  assert.equal(plan.mapeo.filaCabecera, 3);
  const col = plan.columnas;
  // E-mial: el diccionario no la conoce y su contenido no decide → «ignorar», origen «ninguno».
  // (E-mial trae correos, pero compite por el correo con «Teléfono», reconocida: gana esa — SCRUM-1956e.)
  for (const j of [2]) {
    assert.equal(col[j].rol, 'ignorar', `columna ${j} (${col[j].cabecera})`);
    assert.equal(col[j].origen, 'ninguno', `columna ${j} (${col[j].cabecera})`);
    assert.ok(col[j].muestras.length > 0, `columna ${j} sin muestras: la vista previa no podría enseñarla`);
  }
  // SCRUM-1956i (decisión del fundador, 11-dic-2026: «que las muy claras las adivine, pero que se pueda modificar»):
  // «Domic.» y «Pob» son abreviaturas MUY CLARAS de un rol de texto → se adivinan, con origen «abreviatura», y la
  // vista previa las deja cambiar como a cualquier columna. Su control negativo, el caso «H3b CONTROL 1956i» de
  // abajo: las MISMAS cabeceras con contenido que valida como dato siguen en «ignorar».
  assert.deepEqual([col[3].cabecera, col[3].rol, col[3].origen], ['Domic.', 'direccion', 'abreviatura']);
  assert.deepEqual([col[4].cabecera, col[4].rol, col[4].origen], ['Pob', 'ciudad', 'abreviatura']);
  // SCRUM-1956e (aprobado por el orquestador, SCRUM-1656 c.23378): «Tfno» y «C.Post» tampoco se LEEN, pero la
  // MAYORÍA de sus celdas valida (teléfonos, CP) → decide el CONTENIDO. Su control negativo, el caso «H3b CONTROL»
  // de abajo: la MISMA cabecera con contenido que no valida sigue en «ignorar».
  assert.deepEqual([col[1].cabecera, col[1].rol, col[1].origen], ['Tfno', 'telefono', 'contenido']);
  assert.deepEqual([col[5].cabecera, col[5].rol, col[5].origen], ['C.Post', 'cp', 'contenido']);
  // «Teléfono» trae correos: la comprobación del código lo corrige a correo y lo DICE.
  assert.equal(col[7].rol, 'correo');
  assert.deepEqual({ de: col[7].correccion?.de, motivo: col[7].correccion?.motivo }, { de: 'telefono', motivo: 'contenido_no_casa' });
  // La columna sin cabecera con una sola nota no se convierte en nada.
  assert.equal(col[8].rol, 'ignorar');
  assert.deepEqual(plan.recuento, { entrada: 8, importar: 3, rechazadas: 0, ignoradas: 5 });
});

// SCRUM-1956e · CONTROL NEGATIVO (condición de SCRUM-1656 c.23378): la MISMA cabecera que H3b, con «Tfno» y
// «C.Post» llenas de texto que no valida como nada. Si sale teléfono o CP, lo ha decidido el NOMBRE, y el nombre
// solo no decide nunca. El resto del fichero es el de H3b, fila por fila.
const H3B_SIN_VALIDAR = [
  'CLIENTES;;;;;;;;',
  ';;;;;;;;',
  H3B_CAB,
  `Talleres Norte SL;ver ficha;info@tallernorte.es;C/ Industria 5;Bilbao;pendiente;${cif('B', '1234567')};contacto@tallernorte.es;`,
  `Ana Pérez;llamar a la oficina;ana@ejemplo.es;C/ Mayor 3;Madrid;s/n;${dni(12345678)};ana.casa@ejemplo.es;llamar por la tarde`,
  H3B_CAB,
  `Carla Ruiz;no tiene;carla@ejemplo.es;Plaza Nueva 1;Sevilla;por confirmar;${dni(23456789)};;`,
  'Total;;;;;;;;',
].join('\n');

test('SCRUM-1905 · H3b CONTROL: «Tfno» y «C.Post» con contenido que NO valida siguen sin decidir (el nombre solo no decide)', async () => {
  const plan = await analizar(await csv(H3B_SIN_VALIDAR));
  comprobarRecuento(plan);
  assert.equal(plan.mapeo.filaCabecera, 3);
  const col = plan.columnas;
  for (const j of [1, 5]) {
    assert.equal(col[j].rol, 'ignorar', `columna ${j} (${col[j].cabecera})`);
    assert.equal(col[j].origen, 'ninguno', `columna ${j} (${col[j].cabecera})`);
    assert.ok(col[j].muestras.length > 0, `columna ${j} sin muestras: no habría nada que validar`);
  }
  assert.deepEqual([col[1].cabecera, col[5].cabecera], ['Tfno', 'C.Post'], 'la misma cabecera que H3b');
  const clientes = importables(plan);
  assert.equal(clientes.length, 3, 'los tres clientes de H3b, para que lo de abajo no sea un «todos» sobre nadie');
  for (const c of clientes) {
    assert.deepEqual([c.mobile, c.phone, c.billingPostalCode], [null, null, null], `${c.name}: ni teléfono ni CP por el nombre`);
  }
});

// SCRUM-1956i · CONTROL NEGATIVO de las dos aserciones que cambia 1956i en el caso H3b («Domic.» y «Pob» se adivinan):
// la MISMA cabecera que H3b, con «Domic.» y «Pob» llenas de NIF. El contenido contradice a la abreviatura (la mayoría
// de sus celdas valida como dato) y gana el contenido: ni dirección ni ciudad. El resto del fichero es el de H3b.
const H3B_DOMIC_CON_DATOS = [
  'CLIENTES;;;;;;;;',
  ';;;;;;;;',
  H3B_CAB,
  `Talleres Norte SL;000 00 00 21;info@tallernorte.es;${dni(34567890)};${dni(45678901)};48001;${cif('B', '1234567')};contacto@tallernorte.es;`,
  `Ana Pérez;000 000 022;ana@ejemplo.es;${dni(56789012)};${dni(67890123)};28013;${dni(12345678)};ana.casa@ejemplo.es;llamar por la tarde`,
  H3B_CAB,
  `Carla Ruiz;000 000 023;carla@ejemplo.es;${dni(78901234)};${dni(89012345)};41001;${dni(23456789)};;`,
  'Total;;;;;;;;',
].join('\n');

test('SCRUM-1905 · H3b CONTROL 1956i: «Domic.» y «Pob» con contenido que valida como dato NO se adivinan (gana el contenido)', async () => {
  const plan = await analizar(await csv(H3B_DOMIC_CON_DATOS));
  comprobarRecuento(plan);
  assert.equal(plan.mapeo.filaCabecera, 3);
  const col = plan.columnas;
  assert.deepEqual([col[3].cabecera, col[4].cabecera], ['Domic.', 'Pob'], 'la misma cabecera que H3b');
  for (const j of [3, 4]) assert.deepEqual([col[j].rol, col[j].origen], ['ignorar', 'ninguno'], `columna ${j} (${col[j].cabecera})`);
  const clientes = importables(plan);
  assert.equal(clientes.length, 3, 'los tres clientes de H3b, para que lo de abajo no sea un «todos» sobre nadie');
  for (const c of clientes) assert.deepEqual([c.billingAddress, c.billingCity], [null, null], `${c.name}: ni dirección ni ciudad por la abreviatura`);
});

// SCRUM-1956e · Los controles negativos tienen que CAER si la cura decidiera por el nombre. Se corren con
// `node docs/master/evidencias/SCRUM-1956/mutar-motor.mjs tests/scrum1905-importador-motor.test.mjs` (y meta:mutaciones).
// (Los textos van en literal, repetidos: el lector del catálogo es por AST y solo lee literales.)
export const MUTACIONES_QUE_ME_TUMBAN = [
  { // SCRUM-1956i: la abreviatura se adivina aunque el contenido la contradiga.
    fichero: 'dist/modules/system/domain/importadorClientes/motor.js',
    de: 'if (!rol || datos.length === 0 || validaComoDato(datos))',
    a: 'if (!rol || datos.length === 0)',
    cae: 'SCRUM-1905 · H3b CONTROL 1956i: «Domic.» y «Pob» con contenido que valida como dato NO se adivinan (gana el contenido)',
  },
  { // la cura ASIGNA por el nombre: «Tfno» → teléfono y «C.Post» → CP, valide o no su contenido.
    fichero: 'dist/modules/system/domain/importadorClientes/motor.js',
    de: 'const roles = COMPROBABLES.filter((r) => validaLaMayoria(datosDe[c.indice], r));',
    a: "const roles = /^tf|post/i.test(c.cabecera) ? [/^tf/i.test(c.cabecera) ? 'telefono' : 'cp'] : COMPROBABLES.filter((r) => validaLaMayoria(datosDe[c.indice], r));",
    cae: 'SCRUM-1905 · H3b CONTROL: «Tfno» y «C.Post» con contenido que NO valida siguen sin decidir (el nombre solo no decide)',
  },
  { // la misma, vista desde el cerebro: el control negativo del caso de la discrepancia también tiene que caer.
    fichero: 'dist/modules/system/domain/importadorClientes/motor.js',
    de: 'const roles = COMPROBABLES.filter((r) => validaLaMayoria(datosDe[c.indice], r));',
    a: "const roles = /^tf|post/i.test(c.cabecera) ? [/^tf/i.test(c.cabecera) ? 'telefono' : 'cp'] : COMPROBABLES.filter((r) => validaLaMayoria(datosDe[c.indice], r));",
    cae: 'SCRUM-1905 · cerebro: si discrepa en una columna que el código YA decidió, se marca para preguntar',
  },
  { // la sugerencia del modelo ya no se COMPRUEBA contra el contenido: «Tfno» llega como teléfono por lo que se llama.
    fichero: 'dist/modules/system/domain/importadorClientes/motor.js',
    de: 'if (COMPROBADORES[rol] && proporcion(datos, rol) < 0.5)',
    a: 'if (false)',
    cae: 'SCRUM-1905 · cerebro: si discrepa en una columna que el código YA decidió, se marca para preguntar',
  },
];

test('SCRUM-1905 · H3b: con las columnas REASIGNADAS en la vista previa, los clientes salen completos', async () => {
  const tabla = await csv(H3B);
  const plan = planConMapeo(tabla, {
    filaCabecera: 3,
    columnas: ['nombre', 'telefono', 'correo', 'direccion', 'ciudad', 'cp', 'nif', 'correo', 'notas'],
  });
  comprobarRecuento(plan);
  assert.ok(plan.columnas.every((c) => c.origen === 'persona'), 'lo que manda la persona se marca como suyo');
  const [talleres, ana] = importables(plan);
  assert.deepEqual(talleres, {
    name: 'Talleres Norte SL', mobile: null, phone: '34000000021', email: 'info@tallernorte.es', taxId: cif('B', '1234567'),
    billingAddress: 'C/ Industria 5', billingPostalCode: '48001', billingCity: 'Bilbao', billingProvince: null, notes: null,
  });
  assert.equal(ana.notes, 'llamar por la tarde');
  assert.equal(ana.email, 'ana@ejemplo.es', 'con dos columnas de correo, gana la primera con un correo válido');
});

// ── La fila-nota: el excel real del PILOTO-1, reproducido con datos inventados (.xlsx de verdad) ──
// Título en la fila 1, dos vacías, cabecera en la 4 con «NOMBRE COMUNIDAD» (desconocida), CP
// NUMÉRICO (Excel se come el 0), y dos columnas SIN cabecera: una con una sola nota interna y otra
// con un correo precedido de texto. La v4 congelada adivinó `nombre` en la columna de la nota (una
// celda de una) y metió 1 cliente basura. Aquí: cero basura, todo rechazado CON motivo, y con UNA
// reasignación, todo dentro.
const NS_SS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const NS_ROFF = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const NS_REL = 'http://schemas.openxmlformats.org/package/2006/relationships';
const letra = (i) => String.fromCharCode(65 + i);
const xml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/** `filas`: [nº de fila de Excel, celdas], con `null` = celda inexistente y número = celda numérica. */
function hojaXml(filas) {
  return `<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="${NS_SS}"><sheetData>` + filas.map(([r, cs]) =>
    `<row r="${r}">` + cs.map((v, i) => (v == null ? '' : typeof v === 'number'
      ? `<c r="${letra(i)}${r}"><v>${v}</v></c>`
      : `<c r="${letra(i)}${r}" t="inlineStr"><is><t>${xml(v)}</t></is></c>`)).join('') + '</row>').join('')
    + '</sheetData></worksheet>';
}
async function xlsxDe(filas) {
  const a = new ZipArchive({ zlib: { level: 9 } });
  const p = new PassThrough();
  const trozos = [];
  p.on('data', (c) => trozos.push(c));
  const fin = new Promise((ok, mal) => { p.on('end', ok); a.on('error', mal); });
  a.pipe(p);
  a.append(`<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`, { name: '[Content_Types].xml' });
  a.append(`<?xml version="1.0"?><Relationships xmlns="${NS_REL}"><Relationship Id="rId1" Type="${NS_ROFF}/officeDocument" Target="xl/workbook.xml"/></Relationships>`, { name: '_rels/.rels' });
  a.append(`<?xml version="1.0"?><workbook xmlns="${NS_SS}" xmlns:r="${NS_ROFF}"><sheets><sheet name="Hoja1" sheetId="1" r:id="rId1"/></sheets></workbook>`, { name: 'xl/workbook.xml' });
  a.append(`<?xml version="1.0"?><Relationships xmlns="${NS_REL}"><Relationship Id="rId1" Type="${NS_ROFF}/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`, { name: 'xl/_rels/workbook.xml.rels' });
  a.append(hojaXml(filas), { name: 'xl/worksheets/sheet1.xml' });
  await a.finalize();
  await fin;
  return Buffer.concat(trozos);
}

const COMUNIDADES = [
  [1, ['RELACIÓN DE COMUNIDADES']],
  [4, ['NOMBRE COMUNIDAD', 'DIRECCION', 'CP', 'POBLACION', 'CIF', 'TELEFONO', null, null, 'CONSERJE']],
  [5, ['CDAD. PROP. CALLE OLMO 12', 'C/ Olmo 12', 28001, 'Madrid', cif('H', '2800001'), '000 00 00 31', null, null, 'Sr. Gómez']],
  [6, ['CDAD. PROP. AVDA. SOL 4', 'Avda. Sol 4', 8001, 'Barcelona', cif('H', '0800002'), null, 'el CIF creo que no es correcto', null, 'Sra. Paz']],
  [7, ['CDAD. PROP. PLAZA MAYOR 1', 'Plaza Mayor 1', 28002, 'Madrid', cif('H', '2800003'), 34000000032, null, 'correo: presidencia@ejemplo.es', null]],
  [8, ['CDAD. PROP. RONDA NORTE 7', 'Ronda Norte 7', 28003, 'Madrid', cif('H', '2800004'), null, null, null, 'Sr. Ruiz']],
  [9, ['CDAD. PROP. CAMINO REAL 9', 'Camino Real 9', 8002, 'Barcelona', '', null, null, null, null]],
];

test('SCRUM-1905 · fila-nota (xlsx): la columna de una sola nota NO se adivina como nombre; cero basura y todo con motivo', async () => {
  const tabla = await leerFichero(await xlsxDe(COMUNIDADES));
  assert.equal(tabla.origen, 'xlsx');
  const plan = await analizar(tabla);
  comprobarRecuento(plan);
  assert.equal(plan.mapeo.filaCabecera, 4);
  assert.equal(plan.columnas[0].rol, 'ignorar', '«NOMBRE COMUNIDAD» no está en el diccionario: se queda sin decidir');
  assert.equal(plan.columnas[0].origen, 'ninguno');
  assert.equal(plan.columnas[6].rol, 'ignorar', 'la columna de la NOTA no puede ser nombre: tiene una celda de seis');
  assert.equal(plan.columnas[7].rol, 'correo', 'un correo es comprobable: una celda basta');
  assert.ok(!plan.mapeo.columnas.includes('nombre'));
  assert.deepEqual(importables(plan), [], 'ni un cliente basura');
  assert.deepEqual(plan.recuento, { entrada: 9, importar: 0, rechazadas: 5, ignoradas: 4 });
  const f = porFila(plan);
  assert.deepEqual([1, 2, 3, 4].map((n) => f.get(n).motivo), ['titulo', 'fila_vacia', 'fila_vacia', 'cabecera']);
  for (const n of [5, 6, 7, 8, 9]) assert.equal(f.get(n).motivo, 'sin_nombre', `fila ${n}`);
});

test('SCRUM-1905 · fila-nota (xlsx): reasignando UNA columna en la vista previa, entran las cinco con CP, CIF y teléfono', async () => {
  const tabla = await leerFichero(await xlsxDe(COMUNIDADES));
  const propuesto = await analizar(tabla);
  const columnas = [...propuesto.mapeo.columnas];
  columnas[0] = 'nombre';
  const plan = planConMapeo(tabla, { filaCabecera: propuesto.mapeo.filaCabecera, columnas });
  comprobarRecuento(plan);
  assert.deepEqual(plan.recuento, { entrada: 9, importar: 5, rechazadas: 0, ignoradas: 4 });
  const [olmo, sol, mayor, , camino] = importables(plan);
  assert.deepEqual(olmo, {
    name: 'CDAD. PROP. CALLE OLMO 12', mobile: null, phone: '34000000031', email: null, taxId: cif('H', '2800001'),
    billingAddress: 'C/ Olmo 12', billingPostalCode: '28001', billingCity: 'Madrid', billingProvince: null, notes: null,
  });
  assert.equal(sol.billingPostalCode, '08001', 'el CP numérico de Excel recupera su cero');
  assert.equal(mayor.phone, '34000000032', 'un teléfono NUMÉRICO de Excel también se lee');
  assert.equal(mayor.email, 'presidencia@ejemplo.es');
  assert.equal(camino.taxId, null, 'sin CIF no es un rechazo');
  assert.equal(columnas[0], 'nombre');
  assert.equal(plan.columnas[0].origen, 'persona');
});

// ── ① el cerebro SUGIERE, a la vista; nunca decide ───────────────────────────
function cerebroFalso(columnas, { lanza = false } = {}) {
  const llamadas = [];
  return {
    llamadas,
    adaptador: 'falso',
    async completar(p) {
      llamadas.push(p);
      if (lanza) throw new Error('el adaptador revienta');
      const c = Object.fromEntries(columnas.map((r, j) => [`c${j}`, r]));
      return { ok: true, salida: { filaCabecera: 3, columnas: c }, modelo: 'falso-1', tareaVersion: '1', coste: { msPared: 1, tokensEntrada: 1, tokensSalida: 1, euros: 0 } };
    },
  };
}

test('SCRUM-1905 · cerebro: su acierto llega como SUGERENCIA visible y el mapeo propuesto no cambia', async () => {
  const tabla = await leerFichero(await xlsxDe(COMUNIDADES));
  const sinIa = await analizar(tabla);
  const ia = cerebroFalso(['nombre', 'direccion', 'cp', 'ciudad', 'nif', 'telefono', 'notas', 'correo', 'ignorar']);
  const conIa = await analizar(tabla, { cerebro: ia });
  assert.equal(ia.llamadas.length, 1, 'UNA llamada por fichero, nunca por fila');
  assert.ok(ia.llamadas[0].entrada.filas.length <= 15, 'al modelo van como mucho 15 filas');
  assert.deepEqual(conIa.mapeo, sinIa.mapeo, 'el modelo NO cambia el mapeo: solo sugiere');
  assert.deepEqual(conIa.recuento, sinIa.recuento);
  assert.deepEqual(conIa.columnas[0].sugerencia, { rol: 'nombre', origen: 'modelo', modelo: 'falso-1', discrepa: false });
  assert.deepEqual(conIa.columnas[6].sugerencia, { rol: 'notas', origen: 'modelo', modelo: 'falso-1', discrepa: false });
  assert.equal(conIa.columnas[1].sugerencia, undefined, 'donde el modelo coincide con el código no hay nada que enseñar');
  assert.deepEqual({ adaptador: conIa.cerebro.adaptador, consultado: conIa.cerebro.consultado, ok: conIa.cerebro.ok },
    { adaptador: 'falso', consultado: true, ok: true });
});

test('SCRUM-1905 · cerebro: una sugerencia que el CONTENIDO desmiente se tira (el código comprueba)', async () => {
  // El modelo llama `nif` a la columna «NOMBRE COMUNIDAD» y `telefono` a la de la nota.
  const tabla = await leerFichero(await xlsxDe(COMUNIDADES));
  const plan = await analizar(tabla, { cerebro: cerebroFalso(['nif', 'direccion', 'cp', 'ciudad', 'nif', 'telefono', 'telefono', 'correo', 'ignorar']) });
  assert.equal(plan.columnas[0].sugerencia, undefined);
  assert.equal(plan.columnas[6].sugerencia, undefined);
});

test('SCRUM-1905 · cerebro: si discrepa en una columna que el código YA decidió, se marca para preguntar', async () => {
  const plan = await analizar(await csv(H2), { cerebro: cerebroFalso(['nombre', 'apellidos', 'contacto', 'direccion', 'provincia', 'nif']) });
  // H2 no necesita ayuda (todas las columnas decididas): el modelo NI SE CONSULTA.
  assert.equal(plan.cerebro.consultado, false);
  const sugerido = ['notas', 'telefono', 'correo', 'direccion', 'ciudad', 'cp', 'nif', 'correo', 'ignorar'];
  const h3b = await analizar(await csv(H3B), { cerebro: cerebroFalso(sugerido) });
  assert.equal(h3b.cerebro.consultado, true);
  assert.deepEqual(h3b.columnas[0].sugerencia, { rol: 'notas', origen: 'modelo', modelo: 'falso-1', discrepa: true });
  assert.equal(h3b.columnas[0].rol, 'nombre', 'la discrepancia no pisa lo que decidió el código');
  // SCRUM-1956e (SCRUM-1656 c.23378): «Tfno» ya la decide el código por CONTENIDO, y el modelo dice lo mismo →
  // no queda nada que sugerir. SCRUM-1956i: «Domic.» también la decide ya el código (abreviatura muy clara,
  // decisión del fundador) y el modelo dice lo mismo; la sugerencia sobre una columna SIN decidir se mira en «E-mial».
  assert.deepEqual([h3b.columnas[1].rol, h3b.columnas[1].origen], ['telefono', 'contenido']);
  assert.equal(h3b.columnas[1].sugerencia, undefined);
  assert.deepEqual([h3b.columnas[3].rol, h3b.columnas[3].origen, h3b.columnas[3].sugerencia], ['direccion', 'abreviatura', undefined]);
  assert.deepEqual(h3b.columnas[2].sugerencia, { rol: 'correo', origen: 'modelo', modelo: 'falso-1', discrepa: false });
  // CONTROL NEGATIVO: misma cabecera, mismo modelo, «Tfno» y «C.Post» sin nada que valide. Ni el código asigna
  // teléfono/CP ni se SUGIEREN: el contenido desmiente al modelo, y el nombre solo no decide nunca.
  const neg = await analizar(await csv(H3B_SIN_VALIDAR), { cerebro: cerebroFalso(sugerido) });
  assert.equal(neg.cerebro.consultado, true);
  assert.deepEqual([neg.columnas[1].rol, neg.columnas[5].rol], ['ignorar', 'ignorar']);
  assert.equal(neg.columnas[1].sugerencia, undefined, 'no se sugiere teléfono por el nombre');
  assert.equal(neg.columnas[5].sugerencia, undefined, 'ni CP');
  assert.equal(neg.columnas[2].sugerencia?.rol, 'correo', 'control positivo: el modelo SÍ llega a este fichero');
});

test('SCRUM-1905 · cerebro: «ninguno», un adaptador que revienta y uno que devuelve basura dan el MISMO plan que sin cerebro', async () => {
  const tabla = await csv(H3B);
  const base = await analizar(tabla);
  const basura = { adaptador: 'basura', async completar() { return { ok: true, salida: { columnas: 'no' }, modelo: 'x', tareaVersion: '1', coste: {} }; } };
  for (const cerebro of [crearCerebro(), cerebroFalso([], { lanza: true }), basura]) {
    const p = await analizar(tabla, { cerebro });
    assert.deepEqual(p.mapeo, base.mapeo, cerebro.adaptador);
    assert.deepEqual(p.filas, base.filas, cerebro.adaptador);
    assert.ok(p.columnas.every((c) => c.sugerencia === undefined), cerebro.adaptador);
    assert.equal(p.cerebro.ok, false, cerebro.adaptador);
  }
});

// ── ② la vista previa es editable: fila de cabecera y filas excluidas ────────
test('SCRUM-1905 · vista previa: la persona puede mover la fila de cabecera y excluir filas, y el recuento lo cuenta', async () => {
  const tabla = await csv(H2);
  const plan = planConMapeo(tabla, { filaCabecera: 4, columnas: ['nombre', 'apellidos', 'contacto', 'direccion', 'ciudad', 'nif'] }, [5, 11]);
  comprobarRecuento(plan);
  const f = porFila(plan);
  assert.equal(f.get(5).motivo, 'excluida_por_la_persona');
  assert.equal(f.get(11).motivo, 'excluida_por_la_persona');
  assert.deepEqual(plan.recuento, { entrada: 11, importar: 2, rechazadas: 1, ignoradas: 8 });
});

// ── ③ GARANTÍA DE RECUENTO ───────────────────────────────────────────────────
test('SCRUM-1905 · recuento: CONTROL — comprobarRecuento caza un plan al que le falta una fila o le sobra una', async () => {
  const plan = await analizar(await csv(H2));
  comprobarRecuento(plan);
  const sinUna = { ...plan, filas: plan.filas.slice(1) };
  assert.throws(() => comprobarRecuento(sinUna), /recuento_descuadrado/);
  const conOtra = { ...plan, filas: [...plan.filas, { ...plan.filas[4] }] };
  assert.throws(() => comprobarRecuento(conOtra), /recuento_descuadrado/);
  const sinMotivo = { ...plan, filas: plan.filas.map((x) => (x.estado === 'ignorada' ? { ...x, motivo: null } : x)) };
  assert.throws(() => comprobarRecuento(sinMotivo), /recuento_descuadrado/);
});

test('SCRUM-1905 · recuento: 300 tablas y mapeos al azar (semilla fija) — ni una fila sin contar', async () => {
  let s = 1905;
  const azar = (n) => { s = (s * 1103515245 + 12345) % 2147483648; return s % n; };
  const POZO = ['', '', 'Ana', 'Pérez', '000000051', '+34 000 000 052', 'ana@ejemplo.es', 'mal@', 'C/ Mayor 1, 28013 Madrid',
    'TOTAL', 'Nombre', 'Teléfono', 'NIF', dni(12345678), '1234', '28001', 'x;y', '"comillas"', 'Madrid', 'nota suelta'];
  let filasVistas = 0;
  for (let t = 0; t < 300; t++) {
    const ncol = 1 + azar(8);
    const nfil = azar(25);
    const lineas = Array.from({ length: nfil }, () => Array.from({ length: 1 + azar(ncol) }, () => {
      const v = POZO[azar(POZO.length)];
      return /[;"\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
    }).join(';'));
    const tabla = await csv(lineas.join(azar(2) ? '\n' : '\r\n'));
    const propuesto = await analizar(tabla);
    comprobarRecuento(propuesto);
    const columnas = Array.from({ length: propuesto.ncol }, () => ROLES[azar(ROLES.length)]);
    const editado = planConMapeo(tabla, { filaCabecera: azar(3) ? null : 1 + azar(Math.max(1, tabla.filas.length)), columnas }, [1 + azar(5)]);
    comprobarRecuento(editado);
    assert.equal(editado.recuento.entrada, tabla.filas.length);
    filasVistas += tabla.filas.length;
  }
  assert.ok(filasVistas > 2000, `CIEGO: el barrido solo vio ${filasVistas} filas`);
});

// ── Ⓒ ejecutar: crea con su número por empresa, es idempotente y no cruza merchants ─────────────
function bancoFalso(clientesPrevios = []) {
  const clientes = [...clientesPrevios];
  const contador = new Map();
  const cerrojos = [];
  const casa = (c, cond) => Object.entries(cond).every(([k, v]) => {
    if (v && typeof v === 'object' && 'equals' in v) return String(c[k] ?? '').toLowerCase() === String(v.equals).toLowerCase();
    return c[k] === v;
  });
  const tx = {
    $executeRaw: async (...args) => { cerrojos.push(args); return 1; },
    merchant: {
      update: async ({ where }) => {
        const n = (contador.get(where.id) ?? 1) + 1;
        contador.set(where.id, n);
        return { nextCustomerNumber: n };
      },
    },
    customer: {
      findFirst: async ({ where }) => clientes.find((c) => c.merchantId === where.merchantId && (where.OR ?? []).some((cond) => casa(c, cond))) ?? null,
      create: async ({ data }) => { const c = { id: clientes.length + 1, ...data }; clientes.push(c); return { id: c.id }; },
    },
  };
  return { db: { $transaction: async (fn) => fn(tx) }, clientes, cerrojos };
}

test('SCRUM-1905 · ejecutar: crea con merchantId y número por empresa; repetir el MISMO plan no duplica', async () => {
  const banco = bancoFalso([{ id: 99, merchantId: 8, name: 'De otro', phone: '34000000001' }]);
  const plan = await analizar(await csv(H2));
  const r1 = await ejecutarImportacion(7, plan, banco.db);
  assert.deepEqual(r1.recuento, { entrada: 11, creadas: 4, rechazadas: 1, ignoradas: 6 });
  const nuevos = banco.clientes.filter((c) => c.merchantId === 7);
  assert.deepEqual(nuevos.map((c) => c.numero), [1, 2, 3, 4], 'SCRUM-1906: numeración por empresa, desde 1');
  assert.equal(nuevos[0].name, 'Ana Pérez Gil', 'el cliente del merchant 8 con el mismo teléfono NO bloquea al 7');
  assert.equal(banco.cerrojos.length, 4, 'un cerrojo por alta (dos ejecutar a la vez no duplican)');
  // SCRUM-767 (hallazgo de S2): un cliente importado es un cliente ENTERO, con su enlace de portal.
  assert.ok(nuevos.every((c) => /^[0-9a-f]{32}$/.test(c.portalToken ?? '')), 'todo alta nace con su portalToken');
  assert.equal(new Set(nuevos.map((c) => c.portalToken)).size, 4, 'un token por cliente');

  const r2 = await ejecutarImportacion(7, plan, banco.db);
  assert.deepEqual(r2.recuento, { entrada: 11, creadas: 0, rechazadas: 1, ignoradas: 10 });
  assert.equal(r2.porMotivo.ya_existe, 4);
  assert.equal(banco.clientes.filter((c) => c.merchantId === 7).length, 4, 'repetir no duplica');
});

test('SCRUM-1905 · ejecutar: dos filas del MISMO cliente en el fichero → la segunda se ignora con su motivo', async () => {
  const banco = bancoFalso();
  const plan = await analizar(await csv('Nombre;Teléfono;Email\nAna;000000041;\nAna Pérez;+34 000 000 041;\nLuis;;luis@ejemplo.es\nLUIS;;LUIS@ejemplo.es'));
  comprobarRecuento(plan);
  const f = porFila(plan);
  assert.equal(f.get(3).motivo, 'duplicada_en_el_fichero');
  assert.equal(f.get(5).motivo, 'duplicada_en_el_fichero');
  const r = await ejecutarImportacion(7, plan, banco.db);
  assert.equal(r.recuento.creadas, 2);
});

test('SCRUM-1905 · ejecutar: un fallo al guardar una fila la RECHAZA con motivo y no tumba las demás', async () => {
  const banco = bancoFalso();
  const crear = banco.db;
  let n = 0;
  const db = { $transaction: async (fn) => { n++; if (n === 2) throw new Error('boom'); return crear.$transaction(fn); } };
  const r = await ejecutarImportacion(7, await analizar(await csv(H2)), db);
  assert.deepEqual(r.recuento, { entrada: 11, creadas: 3, rechazadas: 2, ignoradas: 6 });
  assert.equal(r.porMotivo.error_al_guardar, 1);
});

// ── Ⓒ las rutas, con los handlers REALES del router ──────────────────────────
function handlerDe(ruta, metodo) {
  const capa = router.stack.find((l) => l.route?.path === ruta && l.route.methods[metodo]);
  assert.ok(capa, `no encuentro ${metodo.toUpperCase()} ${ruta}`);
  return capa.route.stack[capa.route.stack.length - 1].handle;
}
async function llamar(ruta, body, merchantId = 7) {
  let status = 200;
  let cuerpo = null;
  const res = { status(c) { status = c; return res; }, json(b) { cuerpo = b; return res; } };
  await handlerDe(ruta, 'post')(reqDeSesion({ rol: 'admin', merchantId, body, headers: {} }), res);
  return { status, cuerpo };
}
const b64 = (s) => Buffer.from(s, 'utf8').toString('base64');

test('SCRUM-1905 · rutas: las dos exigen el rol admin, como el importador de siempre', () => {
  for (const ruta of ['/import/analizar', '/import/ejecutar']) {
    const capa = router.stack.find((l) => l.route?.path === ruta && l.route.methods.post);
    assert.ok(capa, ruta);
    assert.ok(capa.route.stack.length >= 2, `${ruta}: sin middleware de rol delante del handler`);
  }
});

test('SCRUM-1905 · /import/analizar devuelve el plan (CSV y xlsx) sin escribir nada', async () => {
  const { status, cuerpo } = await llamar('/import/analizar', { fichero: b64(H2) });
  assert.equal(status, 200);
  assert.deepEqual(cuerpo.recuento, { entrada: 11, importar: 4, rechazadas: 1, ignoradas: 6 });
  assert.match(cuerpo.huella, /^[0-9a-f]{64}$/);
  assert.equal(cuerpo.cerebro.adaptador, 'ninguno', 'en producción no se consulta ningún modelo');
  const x = await llamar('/import/analizar', { fichero: (await xlsxDe(COMUNIDADES)).toString('base64') });
  assert.equal(x.status, 200);
  assert.equal(x.cuerpo.origen, 'xlsx');
  const vacio = await llamar('/import/analizar', {});
  assert.deepEqual([vacio.status, vacio.cuerpo.error], [400, 'sin_fichero']);
});

// Ampliación de contrato (orquestador, 3-dic, a petición de S2): la vista previa RECALCULA el plan
// tras cada reasignación llamando a /import/analizar con el mapeo editado. Sin mapeo, igual que antes.
test('SCRUM-1905 · /import/analizar con {mapeo, excluidas} recalcula el plan con la MISMA huella; mapeo inválido → 400 sin escribir', async () => {
  const fichero = (await xlsxDe(COMUNIDADES)).toString('base64');
  const propuesto = await llamar('/import/analizar', { fichero });
  assert.deepEqual(propuesto.cuerpo.recuento, { entrada: 9, importar: 0, rechazadas: 5, ignoradas: 4 });
  const columnas = [...propuesto.cuerpo.mapeo.columnas];
  columnas[0] = 'nombre';
  const original = prisma.$transaction;
  let escrituras = 0;
  prisma.$transaction = async () => { escrituras++; throw new Error('analizar no escribe'); };
  try {
    const editado = await llamar('/import/analizar', { fichero, mapeo: { filaCabecera: 4, columnas }, excluidas: [9] });
    assert.equal(editado.status, 200);
    assert.equal(editado.cuerpo.huella, propuesto.cuerpo.huella, 'la huella es del FICHERO, no del mapeo');
    assert.deepEqual(editado.cuerpo.recuento, { entrada: 9, importar: 4, rechazadas: 0, ignoradas: 5 });
    assert.deepEqual(editado.cuerpo.mapeo.columnas, columnas);
    assert.equal(editado.cuerpo.columnas[0].origen, 'persona');
    for (const cuerpo of [
      { fichero, mapeo: { filaCabecera: 4, columnas: ['nombre'] } },
      { fichero, mapeo: { filaCabecera: 4, columnas: columnas.map(() => 'ignorar') } },
      { fichero, mapeo: { filaCabecera: 4, columnas }, excluidas: 'todas' },
    ]) {
      const r = await llamar('/import/analizar', cuerpo);
      assert.equal(r.status, 400, JSON.stringify(cuerpo.mapeo));
      assert.match(r.cuerpo.error, /^(mapeo_no_valido|excluidas_no_validas)$/);
    }
    assert.equal(escrituras, 0, 'analizar no abre ni una transacción');
  } finally {
    prisma.$transaction = original;
  }
});

test('SCRUM-1905 · /import/ejecutar: huella distinta → 409; mapeo inválido → 400; bien → recuento', async () => {
  const { cuerpo: plan } = await llamar('/import/analizar', { fichero: b64(H2) });
  const otro = await llamar('/import/ejecutar', { fichero: b64(H2 + '\nZoe;;;;;'), huella: plan.huella, mapeo: plan.mapeo });
  assert.deepEqual([otro.status, otro.cuerpo.error], [409, 'fichero_distinto']);
  const malos = [
    { filaCabecera: 4, columnas: ['nombre'] },                                        // nº de columnas
    { filaCabecera: 4, columnas: ['nombre', 'apellidos', 'contacto', 'direccion', 'ciudad', 'iban'] }, // rol fuera de la lista
    { filaCabecera: 4, columnas: ['notas', 'apellidos', 'contacto', 'direccion', 'ciudad', 'nif'] },   // sin nombre
    { filaCabecera: 99, columnas: plan.mapeo.columnas },                               // cabecera fuera de rango
  ];
  for (const mapeo of malos) {
    const r = await llamar('/import/ejecutar', { fichero: b64(H2), huella: plan.huella, mapeo });
    assert.deepEqual([r.status, r.cuerpo.error], [400, 'mapeo_no_valido'], JSON.stringify(mapeo));
  }
  const banco = bancoFalso();
  const original = prisma.$transaction;
  prisma.$transaction = banco.db.$transaction;
  const apuntar = prisma.auditLog.create;
  prisma.auditLog.create = async () => ({ id: 1 }); // SCRUM-2050: la importación deja su apunte; aquí, a ninguna base
  try {
    const ok = await llamar('/import/ejecutar', { fichero: b64(H2), huella: plan.huella, mapeo: plan.mapeo, excluidas: [11] });
    assert.equal(ok.status, 200);
    assert.deepEqual(ok.cuerpo.recuento, { entrada: 11, creadas: 3, rechazadas: 1, ignoradas: 7 });
    assert.ok(banco.clientes.every((c) => c.merchantId === 7), 'el merchant sale de la sesión, nunca del cuerpo');
  } finally {
    prisma.$transaction = original;
    prisma.auditLog.create = apuntar;
  }
});
