// tests/scrum2050-importar-tarifa.test.mjs — SCRUM-2050 (parte A)
//
// Importar una TARIFA como las de verdad: membrete encima, «Código · Descripción · Precio», precios a la
// española, familias y totales por medio. El importador de antes pedía las cabeceras en inglés y leía
// «12,50» como «no es un número».
//
// Por HTTP contra `dist/app.js` entero, con sesión de verdad y la base doblada por una que guarda y que
// tiene el índice único de `products`.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { montarAppReal, bancoDePrisma, sesionesDe } from './_banco-camino-real.mjs';
import { xlsxDe } from './_xlsx-de-prueba.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { // lee mal la tarifa española
    fichero: 'src/modules/system/domain/importadorCatalogo/productos.ts',
    de: 'decimal ?? decimalDeLaColumna([',
    a: "(decimal === null ? '.' : decimal) ?? decimalDeLaColumna([",
    cae: 'una tarifa de proveedor entra con sus precios, y lo que no entra sale con su motivo',
  },
  { // «PVP» entraría como precio sin IVA
    fichero: 'src/modules/system/domain/importadorCatalogo/productos.ts',
    de: "precio: ['precio', 'preciosiniva',",
    a: "precio: ['pvp', 'precio', 'preciosiniva',",
    cae: '«PVP» no se decide solo: pregunta si lleva el IVA, y sin respuesta no se importa nada',
  },
  { // dos productos con el mismo nombre en el catálogo del profesional
    fichero: 'src/modules/system/domain/importadorCatalogo/productos.ts',
    de: "if ((e as { code?: string })?.code === 'P2002') return 'ya_existe';",
    a: '',
    cae: 'dos importaciones a la vez: lo que se coló por medio sale como «ya existe», no como error',
  },
  { // SCRUM-2050e · la pantalla no sabría por qué valor preguntar
    fichero: 'src/modules/system/domain/importadorCatalogo/productos.ts',
    de: "dudas.push({ motivo: 'precio_dudoso', valor: precio });",
    a: '{ /* nada */ }',
    cae: 'SCRUM-2050e · un precio dudoso dice en `dudas` la celda tal cual; los demás motivos, no',
  },
  { // SCRUM-2050e · la duda saldría también en los otros motivos
    fichero: 'src/modules/system/domain/importadorCatalogo/productos.ts',
    de: "if (!leido.ok && leido.motivo === 'dudoso')",
    a: 'if (!leido.ok)',
    cae: 'SCRUM-2050e · un precio dudoso dice en `dudas` la celda tal cual; los demás motivos, no',
  },
  { // ejecutar un fichero que nadie ha visto
    fichero: 'src/modules/system/domain/importadorCatalogo/peticion.ts',
    de: "if (para === 'ejecutar' && b.huella !== huella) return no(409, 'fichero_distinto');",
    a: '',
    cae: 'ejecutar exige el fichero que se vio y unas columnas que sirvan; si no, no escribe nada',
  },
  { // reescribir el tarifario sin ser admin
    fichero: 'src/modules/products/app/routes/products.routes.ts',
    de: "router.post('/import/ejecutar', requireRole('admin'),",
    a: "router.post('/import/ejecutar',",
    cae: 'un técnico no puede ni analizar ni importar una tarifa',
  },
  { // SCRUM-2185e · «Entraron 8 filas» con 7 productos en el archivo
    fichero: 'src/modules/system/domain/importadorCatalogo/motor.ts',
    de: "export const seCuenta = (f: { motivo: string | null }): boolean => f.motivo !== 'cabecera';",
    a: 'export const seCuenta = (_f: { motivo: string | null }): boolean => true;',
    cae: 'SCRUM-2185e · la fila de títulos no se cuenta: ni al ver ni al importar, ni aunque la persona la excluya',
  },
  { // SCRUM-2185e · excluida a mano, la fila de títulos volvería a contarse
    fichero: 'src/modules/system/domain/importadorCatalogo/motor.ts',
    de: "if (fuera.has(fila) && previos[i] !== 'cabecera')",
    a: 'if (fuera.has(fila))',
    cae: 'SCRUM-2185e · la fila de títulos no se cuenta: ni al ver ni al importar, ni aunque la persona la excluya',
  },
];

const app = await montarAppReal();
after(() => app.cerrar());

const MERCHANT = 4242;
const TECNICO = { id: 9, merchantId: MERCHANT, name: 'Eva', role: 'technician', isActive: true, status: 'active' };
const b64 = (s) => Buffer.from(s, 'utf8').toString('base64');
const sinTildes = (s) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');

/** La base: guarda productos y tiene el índice único (comercio, nombre normalizado). */
function base({ previos = [], tropieza = () => null } = {}) {
  const ses = sesionesDe(MERCHANT, TECNICO);
  const productos = previos.map((p, i) => ({ id: i + 1, merchantId: MERCHANT, nameSearch: sinTildes(p.name), ...p }));
  const apuntes = [];
  bancoDePrisma().programar({
    authSession: ses.tabla,
    merchant: { findUnique: async () => ses.merchant },
    teamMember: { findUnique: async () => TECNICO, findFirst: async () => TECNICO },
    product: {
      findFirst: async ({ where }) => productos.find((p) => p.merchantId === where.merchantId && p.nameSearch === where.nameSearch) ?? null,
      create: async ({ data }) => {
        const e = tropieza(data); if (e) throw e;
        if (productos.some((p) => p.merchantId === data.merchantId && p.nameSearch === data.nameSearch)) throw Object.assign(new Error('unique'), { code: 'P2002' });
        productos.push({ id: productos.length + 1, ...data }); return productos.at(-1);
      },
    },
    auditLog: { create: async ({ data }) => { apuntes.push(data); return { id: apuntes.length }; } },
  });
  return { productos, apuntes, jefe: ses.PROPIETARIO, tecnico: ses.TECNICO };
}
const analizar = (token, cuerpo) => app.pedir('/admin/products/import/analizar', { token, metodo: 'POST', cuerpo });
const ejecutar = (token, cuerpo) => app.pedir('/admin/products/import/ejecutar', { token, metodo: 'POST', cuerpo });
const motivos = (filas) => Object.fromEntries(filas.filter((f) => f.motivo).map((f) => [f.fila, f.motivo]));

const TARIFA = [
  'Suministros Ejemplo, S.L.;;;;',                       // 1
  ';;;;',                                                // 2
  'Código;Descripción;Ud.;Precio (€);Coste',             // 3
  'FONTANERÍA;;;;',                                      // 4
  'G-01;Grifo monomando;ud;1.234,50 €;800,00',           // 5
  'T-10;Tubo multicapa 16 mm;m;2,35;1,10',               // 6
  'T-10;TUBO  MULTICAPA 16 MM;m;2,40;1,10',              // 7
  'M-99;Mano de obra;h;consultar;',                      // 8
  'X-00;Tornillo;ud;0,0125;',                            // 9
  'R-02;Termo 80 l;ud;1.150;900',                        // 10 · «1.150» lo aclaran las demás: es 1150
  'Z-01;Regalo;ud;0;',                                   // 11
  'Total;;;;',                                           // 12
].join('\n');

test('una tarifa de proveedor entra con sus precios, y lo que no entra sale con su motivo', async () => {
  const b = base();
  const plan = await analizar(b.jefe, { fichero: b64(TARIFA) });
  assert.equal(plan.status, 200, plan.texto);
  assert.deepEqual(plan.json.mapeo, { filaCabecera: 3, columnas: ['referencia', 'nombre', 'unidad', 'precio', 'coste'] });
  assert.deepEqual(plan.json.recuento, { entrada: 11, importar: 3, rechazadas: 4, ignoradas: 4 });
  assert.equal(b.productos.length, 0, 'la vista previa no escribe');

  const r = await ejecutar(b.jefe, { fichero: b64(TARIFA), huella: plan.json.huella, mapeo: plan.json.mapeo });
  assert.equal(r.status, 200, r.texto);
  assert.deepEqual(r.json.recuento, { entrada: 11, creadas: 3, rechazadas: 4, ignoradas: 4 });
  assert.deepEqual(motivos(r.json.filas), {
    1: 'antes_de_la_cabecera', 2: 'fila_vacia', 3: 'cabecera', 4: 'sin_nombre', 7: 'duplicada_en_el_fichero',
    8: 'precio_no_es_importe', 9: 'precio_mas_de_dos_decimales', 11: 'precio_cero_o_negativo', 12: 'fila_de_totales',
  });
  assert.deepEqual(b.productos.map((p) => [p.merchantId, p.name, p.price, p.cost, p.sku, p.unit]), [
    [MERCHANT, 'Grifo monomando', 1234.5, 800, 'G-01', 'ud'],
    [MERCHANT, 'Tubo multicapa 16 mm', 2.35, 1.1, 'T-10', 'm'],
    [MERCHANT, 'Termo 80 l', 1150, 900, 'R-02', 'ud'],
  ]);
  assert.ok(b.productos.every((p) => p.vat === null), 'ningún producto nace con un IVA que nadie ha elegido (SCRUM-646)');
  assert.deepEqual(b.apuntes.map((a) => [a.action, a.entityType, a.meta]), [
    ['importacion_ejecutada', 'product', { huella: plan.json.huella, entrada: 11, creadas: 3, rechazadas: 4, ignoradas: 4, lote: null }],
  ]);
});

test('SCRUM-2185e · la fila de títulos no se cuenta: ni al ver ni al importar, ni aunque la persona la excluya', async () => {
  const b = base();
  const recuentos = async (texto, mas = {}) => {
    const plan = (await analizar(b.jefe, { fichero: b64(texto), ...mas })).json;
    const r = await ejecutar(b.jefe, { fichero: b64(texto), huella: plan.huella, mapeo: plan.mapeo, ...mas });
    assert.equal(r.status, 200, r.texto);
    assert.equal(plan.filas.length, r.json.filas.length, 'las filas se devuelven todas, con su número');
    return [plan.recuento, r.json.recuento, plan.filas.length];
  };
  // Dos productos y su fila de títulos: entraron 2, no 3.
  assert.deepEqual(await recuentos('Nombre;Precio\nCodo;3,00\nBrida;1,20'), [
    { entrada: 2, importar: 2, rechazadas: 0, ignoradas: 0 }, { entrada: 2, creadas: 2, rechazadas: 0, ignoradas: 0 }, 3,
  ]);
  // Excluida por la persona, la fila de títulos sigue sin ser un producto; la 3 sí se cuenta como ignorada.
  assert.deepEqual(await recuentos('Nombre;Precio\nSifón;3,00\nLlave;1,20', { excluidas: [1, 3], mapeo: { filaCabecera: 1, columnas: ['nombre', 'precio'] } }), [
    { entrada: 2, importar: 1, rechazadas: 0, ignoradas: 1 }, { entrada: 2, creadas: 1, rechazadas: 0, ignoradas: 1 }, 3,
  ]);
});

test('lo que ya está en el catálogo se salta y se dice; repetir la importación no duplica', async () => {
  const b = base({ previos: [{ name: 'grifo monomando', price: 99 }] });
  const { huella, mapeo } = (await analizar(b.jefe, { fichero: b64(TARIFA) })).json;
  const r = await ejecutar(b.jefe, { fichero: b64(TARIFA), huella, mapeo });
  assert.equal(r.json.recuento.creadas, 2);
  assert.equal(r.json.porMotivo.ya_existe, 1);
  assert.equal(b.productos[0].price, 99, 'el precio que tenía el profesional no se pisa');
  const otra = await ejecutar(b.jefe, { fichero: b64(TARIFA), huella, mapeo });
  assert.equal(otra.json.recuento.creadas, 0);
  assert.equal(b.productos.length, 3);
});

test('dos importaciones a la vez: lo que se coló por medio sale como «ya existe», no como error', async () => {
  const b = base({ tropieza: (d) => (d.name === 'Termo 80 l' ? Object.assign(new Error('unique'), { code: 'P2002' }) : null) });
  const { huella, mapeo } = (await analizar(b.jefe, { fichero: b64(TARIFA) })).json;
  const r = await ejecutar(b.jefe, { fichero: b64(TARIFA), huella, mapeo });
  assert.equal(r.status, 200, r.texto);
  assert.equal(r.json.porMotivo.ya_existe, 1);
  assert.equal(r.json.porMotivo.error_al_guardar, undefined);
});

test('un producto que no se puede guardar no tumba a los demás, y el recuento lo dice', async () => {
  const b = base({ tropieza: (d) => (d.sku === 'G-01' ? new Error('2050: la base no responde') : null) });
  const { huella, mapeo } = (await analizar(b.jefe, { fichero: b64(TARIFA) })).json;
  const error = console.error; console.error = () => {};
  try {
    const r = await ejecutar(b.jefe, { fichero: b64(TARIFA), huella, mapeo });
    assert.equal(r.status, 200, r.texto);
    assert.deepEqual(r.json.recuento, { entrada: 11, creadas: 2, rechazadas: 5, ignoradas: 4 });
    assert.equal(r.json.porMotivo.error_al_guardar, 1);
  } finally { console.error = error; }
});

const CON_PVP = 'Artículo;PVP\nGrifo;121,00\nTubo;9,99';
test('«PVP» no se decide solo: pregunta si lleva el IVA, y sin respuesta no se importa nada', async () => {
  const b = base();
  const { json: plan } = await analizar(b.jefe, { fichero: b64(CON_PVP) });
  assert.deepEqual(plan.mapeo.columnas, ['nombre', 'ignorar']);
  assert.equal(plan.columnas[1].pregunta, 'precio_con_o_sin_iva');
  assert.equal(plan.recuento.importar, 0);
  const r = await ejecutar(b.jefe, { fichero: b64(CON_PVP), huella: plan.huella, mapeo: plan.mapeo });
  assert.deepEqual([r.status, r.json.error, b.productos.length], [400, 'mapeo_no_valido', 0]);
});

test('con el IVA dentro hace falta el tipo, y se guarda el precio sin él', async () => {
  const b = base();
  const { huella } = (await analizar(b.jefe, { fichero: b64(CON_PVP) })).json;
  const mapeo = { filaCabecera: 1, columnas: ['nombre', 'precio_con_iva'] };
  const sinTipo = await ejecutar(b.jefe, { fichero: b64(CON_PVP), huella, mapeo });
  assert.equal(sinTipo.json.porMotivo.falta_el_iva, 2);
  assert.equal(b.productos.length, 0);
  for (const iva of [21, 0, -0.1, '0.21']) {
    const mal = await ejecutar(b.jefe, { fichero: b64(CON_PVP), huella, mapeo, iva });
    assert.deepEqual([mal.status, mal.json.error], [400, 'iva_no_valido'], String(iva));
  }
  const bien = await ejecutar(b.jefe, { fichero: b64(CON_PVP), huella, mapeo, iva: 0.21 });
  assert.equal(bien.json.recuento.creadas, 2);
  assert.deepEqual(b.productos.map((p) => p.price), [100, 8.26]);
  assert.ok(b.productos.every((p) => p.vat === null));
});

test('«1.234» sin nada que lo aclare no entra hasta que la persona dice qué signo es el decimal', async () => {
  const b = base();
  const f = b64('Producto;Precio\nCaldera;1.234');
  const { json: plan } = await analizar(b.jefe, { fichero: f });
  assert.equal(plan.filas[1].motivo, 'precio_dudoso');
  const r = await ejecutar(b.jefe, { fichero: f, huella: plan.huella, mapeo: plan.mapeo, decimal: ',' });
  assert.equal(r.json.recuento.creadas, 1);
  assert.equal(b.productos[0].price, 1234);
});

test('SCRUM-2050e · un precio dudoso dice en `dudas` la celda tal cual; los demás motivos, no', async () => {
  const b = base();
  const filas = async (cuerpo) => (await analizar(b.jefe, cuerpo)).json.filas.slice(1).map((f) => [f.estado, f.motivo, f.dudas]);
  assert.deepEqual(await filas({ fichero: b64('Producto;Precio\nCaldera;1.234 €\nGrifo;pedir\nTubo;') }), [
    ['rechazada', 'precio_dudoso', [{ motivo: 'precio_dudoso', valor: '1.234 €' }]],
    ['rechazada', 'precio_no_es_importe', []],
    ['rechazada', 'sin_precio', []],
  ]);
  // Con una columna de precio con IVA, la celda es la suya.
  assert.deepEqual(await filas({ fichero: b64('Producto;PVP\nCaldera;1.234'), mapeo: { filaCabecera: 1, columnas: ['nombre', 'precio_con_iva'] }, iva: 0.21 }), [
    ['rechazada', 'precio_dudoso', [{ motivo: 'precio_dudoso', valor: '1.234' }]],
  ]);
});

test('un coste que no se entiende no tumba el producto, pero se avisa; y «no» lo deja sin activar', async () => {
  const b = base();
  const f = b64('Nombre;Precio;Coste;Activo\nGrifo;20,00;pedir;sí\nTubo;5,00;7,50;no');
  const { json: plan } = await analizar(b.jefe, { fichero: f });
  assert.deepEqual(plan.filas.slice(1).map((x) => x.dudas.map((d) => d.motivo)), [['coste_no_se_entiende'], ['coste_mayor_que_el_precio']]);
  await ejecutar(b.jefe, { fichero: f, huella: plan.huella, mapeo: plan.mapeo });
  assert.deepEqual(b.productos.map((p) => [p.cost, p.isActive]), [[null, true], [7.5, false]]);
});

test('lo que YaQu exporta se puede volver a importar', async () => {
  const b = base();
  const f = b64('\uFEFFname;description;price;cost;isActive\nGrifo;Con «aireador»;12.5;8;true\nTubo;;1234.56;;false');
  const { json: plan } = await analizar(b.jefe, { fichero: f });
  const r = await ejecutar(b.jefe, { fichero: f, huella: plan.huella, mapeo: plan.mapeo });
  assert.equal(r.json.recuento.creadas, 2, r.texto);
  assert.deepEqual(b.productos.map((p) => [p.name, p.description, p.price, p.cost, p.isActive]), [['Grifo', 'Con «aireador»', 12.5, 8, true], ['Tubo', null, 1234.56, null, false]]);
});

test('ejecutar exige el fichero que se vio y unas columnas que sirvan; si no, no escribe nada', async () => {
  const b = base();
  const { huella, mapeo } = (await analizar(b.jefe, { fichero: b64(TARIFA) })).json;
  const casos = [
    [{ huella: 'otra', mapeo }, 409, 'fichero_distinto'],
    [{ huella }, 400, 'mapeo_no_valido'],
    [{ huella, mapeo: { filaCabecera: 3, columnas: ['referencia', 'ignorar', 'unidad', 'precio', 'coste'] } }, 400, 'mapeo_no_valido'],
    [{ huella, mapeo: { filaCabecera: 3, columnas: ['nombre', 'ignorar', 'unidad', 'ignorar', 'coste'] } }, 400, 'mapeo_no_valido'],
    [{ huella, mapeo: { filaCabecera: 3, columnas: ['nombre', 'nombre', 'unidad', 'precio', 'coste'] } }, 400, 'mapeo_no_valido'],
    [{ huella, mapeo: { filaCabecera: 3, columnas: ['nombre', 'constructor', 'unidad', 'precio', 'coste'] } }, 400, 'mapeo_no_valido'],
    [{ huella, mapeo: { filaCabecera: 99, columnas: mapeo.columnas } }, 400, 'mapeo_no_valido'],
    [{ huella, mapeo, excluidas: ['1'] }, 400, 'excluidas_no_validas'],
    [{ huella, mapeo, decimal: ';' }, 400, 'decimal_no_valido'],
  ];
  for (const [cuerpo, status, error] of casos) {
    const r = await ejecutar(b.jefe, { fichero: b64(TARIFA), ...cuerpo });
    assert.deepEqual([r.status, r.json.error], [status, error], JSON.stringify(cuerpo));
  }
  assert.equal(b.productos.length, 0);
  assert.equal(b.apuntes.length, 0);
});

test('un fichero que no es una tabla se dice, en vez de leer basura', async () => {
  const b = base();
  const xls = Buffer.concat([Buffer.from([0xd0, 0xcf, 0x11, 0xe0]), Buffer.alloc(64)]).toString('base64');
  for (const [fichero, error] of [['', 'sin_fichero'], [xls, 'formato_no_admitido'], [b64('%PDF-1.7 …'), 'formato_no_admitido'], [Buffer.from('PK\u0003\u0004roto', 'latin1').toString('base64'), 'fichero_ilegible']]) {
    const r = await analizar(b.jefe, { fichero });
    assert.deepEqual([r.status, r.json.error], [400, error]);
  }
  const largo = await analizar(b.jefe, { fichero: b64(`Nombre;Precio\n${'Grifo;1,00\n'.repeat(5001)}`) });
  assert.deepEqual([largo.status, largo.json.error, largo.json.max], [400, 'demasiadas_filas', 5000]);
});

test('el mismo listado en Excel, con sus celdas numéricas', async () => {
  const b = base();
  const f = (await xlsxDe([
    [1, ['Suministros Ejemplo, S.L.']],
    [2, ['Código', 'Descripción', 'Precio', 'Precio de compra']],
    [3, ['G-01', 'Grifo monomando', 1234.5, 800]],
    [4, ['T-10', 'Tubo multicapa', 12.100000000000001, null]],
    [5, ['C-03', 'Caldera', 1.234, null]], // 1,234 € de verdad: tres decimales, no mil doscientos
  ])).toString('base64');
  const { json: plan } = await analizar(b.jefe, { fichero: f });
  assert.equal(plan.origen, 'xlsx');
  assert.equal(plan.filas[4].motivo, 'precio_mas_de_dos_decimales');
  const r = await ejecutar(b.jefe, { fichero: f, huella: plan.huella, mapeo: plan.mapeo });
  assert.equal(r.status, 200, r.texto);
  assert.deepEqual(b.productos.map((p) => [p.name, p.price, p.cost, p.sku]), [['Grifo monomando', 1234.5, 800, 'G-01'], ['Tubo multicapa', 12.1, null, 'T-10']]);
});

test('quitar una fila en la vista previa la deja fuera', async () => {
  const b = base();
  const { huella, mapeo } = (await analizar(b.jefe, { fichero: b64(TARIFA) })).json;
  const r = await ejecutar(b.jefe, { fichero: b64(TARIFA), huella, mapeo, excluidas: [5] });
  assert.equal(r.json.recuento.creadas, 2);
  assert.equal(r.json.porMotivo.excluida_por_la_persona, 1);
  assert.ok(!b.productos.some((p) => p.name === 'Grifo monomando'));
});

test('un técnico no puede ni analizar ni importar una tarifa', async () => {
  const b = base();
  const { huella, mapeo } = (await analizar(b.jefe, { fichero: b64(TARIFA) })).json;
  assert.ok(huella, 'CIEGO: el propietario tampoco puede');
  assert.equal((await analizar(b.tecnico, { fichero: b64(TARIFA) })).status, 403);
  assert.equal((await ejecutar(b.tecnico, { fichero: b64(TARIFA), huella, mapeo })).status, 403);
  assert.equal(b.productos.length, 0);
});
