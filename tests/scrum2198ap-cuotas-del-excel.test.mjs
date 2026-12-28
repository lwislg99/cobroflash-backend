// tests/scrum2198ap-cuotas-del-excel.test.mjs — SCRUM-2198ap
//
// Las cuotas que trae el Excel de instalaciones, por la ruta REAL y con tablas de mentira que guardan. Lo que promete: un Excel sin
// cuotas sigue igual que antes, nada se adivina en silencio, una cuota puesta no se pisa nunca, y la factura vuelve a sumar el importe
// del Excel. Lo que decide la base (dos a la vez, el tiempo) va en `scrum2198ap-postgres.test.mjs`. Datos inventados.
import test from 'node:test';
import assert from 'node:assert/strict';
import { A, banco, cerrar, empezar, pedirCrudo, poner } from './_banco-cuotas-del-excel.mjs';
import { moduloDeDist } from './_envio-doblado.mjs';
import { xlsxDe } from './_xlsx-de-prueba.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/maintenance/domain/cuotasDelExcel.ts', de: 'if (!leidas.some((l) => l !== null)) return null;', a: '', cae: 'SCRUM-2198ap C1' },
  { fichero: 'src/modules/maintenance/domain/leerCuotaDelExcel.ts', de: "'cuotacentralreceptora'],", a: '],', cae: 'SCRUM-2198ap C2' },
  { fichero: 'src/modules/maintenance/domain/importarInstalaciones.ts', de: 'if (faltaContestar.length > 0) return { faltaContestar };', a: '', cae: 'SCRUM-2198ap C3' },
  { fichero: 'src/modules/maintenance/domain/cuotasDelExcel.ts', de: 'conIva: conIva === null,', a: 'conIva: false,', cae: 'SCRUM-2198ap C3' },
  { fichero: 'src/modules/maintenance/domain/cuotasDelExcel.ts', de: 'cuando: cuando === null,', a: 'cuando: false,', cae: 'SCRUM-2198ap C3' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: 'cuando: cuotaSchema.shape.billWhen.nullable().default(null)', a: "cuando: cuotaSchema.shape.billWhen.nullable().default('al_empezar')", cae: 'SCRUM-2198ap C3' },
  { fichero: 'src/modules/maintenance/domain/cuotasDelExcel.ts', de: 'if (total(precios) === pedido) return hecho(precios, true);\n  const cerca', a: 'return hecho(precios, true);\n  const cerca', cae: 'SCRUM-2198ap C5' },
  { fichero: 'src/modules/maintenance/domain/cuotasDelExcel.ts', de: 'paso <= 100', a: 'paso <= 0', cae: 'SCRUM-2198ap C5' },
  { fichero: 'src/modules/maintenance/domain/cuotasDelExcel.ts', de: "if (respuestas.hasta === 'cubierto') return alDiaSiguiente(hasta.dia);", a: "if (respuestas.hasta === 'cubierto') return hasta.dia;", cae: 'SCRUM-2198ap C6' },
  { fichero: 'src/modules/maintenance/domain/cuotasDelExcel.ts', de: 'if (!finDeMes) fechasSueltas.push(hasta.dia);', a: '', cae: 'SCRUM-2198ap C6' },
  { fichero: 'src/modules/maintenance/domain/leerCuotaDelExcel.ts', de: 'delMismoDiaAlMismoDia(dias[0], dias[1]) ? dias[1] : ', a: '', cae: 'SCRUM-2198ap C6' },
  { fichero: 'src/modules/maintenance/domain/cuotasDelExcel.ts', de: 'suya.yaTiene || !leida', a: '!leida', cae: 'SCRUM-2198ap C7' },
  { fichero: 'src/modules/maintenance/domain/cuotasDelExcel.ts', de: 'db.maintenanceFee.findMany({ where: { merchantId }, select: { equipmentId: true } })', a: 'db.maintenanceFee.findMany({ where: { merchantId: -1 }, select: { equipmentId: true } })', cae: 'SCRUM-2198ap C7' },
  { fichero: 'src/modules/maintenance/domain/importarInstalaciones.ts', de: "? 'dudosa' : 'la_suya'", a: "? 'la_suya' : 'la_suya'", cae: 'SCRUM-2198ap C7' },
  { fichero: 'src/modules/maintenance/domain/importarInstalaciones.ts', de: "(e.parentId !== null || cual === 'dudosa')", a: "cual === 'dudosa'", cae: 'SCRUM-2198ap C7' },
  { fichero: 'src/modules/maintenance/domain/cuotasDelExcel.ts', de: 'if (leida.dudas.length > 0) { dudas.push(...leida.dudas); return null; }', a: '', cae: 'SCRUM-2198ap C8' },
  { fichero: 'src/modules/maintenance/domain/cuotasDelExcel.ts', de: 'if (leida.mesesDelTitulo.some((m) => m !== meses))', a: 'if (false as boolean)', cae: 'SCRUM-2198ap C8' },
  { fichero: 'src/modules/maintenance/domain/cuotasDelExcel.ts', de: 'if (!i.leida && !i.yaTiene) i.dudas', a: 'if (false as boolean) i.dudas', cae: 'SCRUM-2198ap C4' },
  { fichero: 'src/modules/maintenance/domain/cuotasDelExcel.ts', de: 'if (contradice(suya.leida, leida))', a: 'if (false as boolean)', cae: 'SCRUM-2198ap C9' },
  { fichero: 'src/modules/maintenance/domain/cuotasDelExcel.ts', de: "cobradas.has(cuota.id) ? 'cuota_facturada' : ", a: '', cae: 'SCRUM-2198ap C10' },
  { fichero: 'src/modules/maintenance/domain/cuotasDelExcel.ts', de: "cuota.updatedAt.getTime() !== cuota.createdAt.getTime() ? 'cuota_cambiada' : null", a: 'null', cae: 'SCRUM-2198ap C10' },
  { fichero: 'src/modules/maintenance/domain/importarInstalaciones.ts', de: '.filter((id) => !suCuota.has(id))', a: '', cae: 'SCRUM-2198ap C10' },
  { fichero: 'src/modules/maintenance/domain/cuotasDelExcel.ts', de: 'where: { merchantId, importLote: lote }, orderBy', a: 'where: { importLote: lote }, orderBy', cae: 'SCRUM-2198ap C10' },
];

test.beforeEach(empezar);
test.after(cerrar);
const IMPORT = '/admin/maintenance/import';
const pedir = (m, ruta, cuerpo, empresa) => pedirCrudo(m, IMPORT + ruta, cuerpo && JSON.stringify(cuerpo), empresa);
const b64 = (filas) => Buffer.from(filas.join('\n'), 'utf8').toString('base64');
/** Contestado lo que casi siempre se contesta. */
const TODO = { conIva: true, iva: 0.21, meses: 12, cuando: 'al_empezar', hasta: 'cubierto' };
async function mirar(fichero, cuota = TODO, mas = {}) {
  const cuerpo = { fichero, cuota, ...mas };
  const { mapeo } = (await pedir('POST', '/analizar', cuerpo)).cuerpo;
  const r = await pedir('POST', '/analizar', { ...cuerpo, mapeo });
  assert.equal(r.status, 200, JSON.stringify(r.cuerpo));
  return { v: r.cuerpo, crear: () => pedir('POST', '/ejecutar', { ...cuerpo, mapeo, huella: r.cuerpo.huella }) };
}
const deFila = (v, n) => v.filas.find((f) => f.fila === n);
const deCuota = (f) => f.dudas.map((d) => d.motivo).filter((m) => m.includes('cuota'));
const instalacion = (name, mas = {}) => poner('equipment', { merchantId: A, customerId: 1, type: 'alarma', name, createdAt: new Date(0), updatedAt: new Date(0), ...mas });
const cuotaDe = (equipmentId) => poner('maintenanceFee', { merchantId: A, equipmentId, lines: [{ concept: 'Mía', qty: 1, price: 9, tax: 0.21 }], createdAt: new Date(0), updatedAt: new Date(0) });
const dia = (d) => d && d.toISOString().slice(0, 10);

test('SCRUM-2198ap C1 · 🔴 un Excel sin cuotas se comporta como antes: ni preguntas, ni avisos, ni una clave de más', async () => {
  for (const filas of [
    ['Cliente;Alarma;Última revisión;Meses', 'Bar Sol;Barra;15/03/2026;12'],
    ['Cliente;Alarma;Cuota de mantenimiento;IVA;Facturado hasta', 'Bar Sol;Barra;;;', 'Hotel Luna;Hall;-;;'], // las columnas, vacías
  ]) {
    empezar();
    const { v, crear } = await mirar(b64(filas), {});
    assert.deepEqual(Object.keys(v).sort(), ['clientesNoEncontrados', 'codificacion', 'columnas', 'crear', 'faltanListas', 'filas', 'hoja', 'huella', 'mapeo', 'origen', 'recuento']);
    assert.deepEqual([Object.keys(v.crear).sort(), Object.keys(v.recuento).sort()], [['detectores', 'instalaciones', 'planes'], ['entrada', 'ignoradas', 'importar', 'rechazadas']]);
    assert.doesNotMatch(JSON.stringify(v.filas), /cuota/i);
    const { status, cuerpo } = await crear();
    assert.deepEqual([status, banco.T.maintenanceFee.length, /cuota/i.test(JSON.stringify(cuerpo))], [200, 0, false]);
    assert.doesNotMatch(JSON.stringify([(await pedir('GET', '/lotes')).cuerpo, (await pedir('GET', `/lote/${cuerpo.lote}/previa`)).cuerpo]), /cuota/i);
  }
});

test('SCRUM-2198ap C2 · las columnas se reconocen por los nombres con que se suelen escribir', async () => {
  const nombres = {
    cuota: ['Cuota', 'CUOTA DE MANTENIMIENTO', 'Importe mantenimiento', 'Precio del mantenimiento', 'Cuota anual', 'Cuota sin IVA'],
    cuota_conexion: ['Conexión central', 'Cuota de conexión con la central', 'Cuota CRA', 'Cuota central receptora'],
    iva: ['IVA', '% IVA', 'Tipo de IVA'],
    cada_factura: ['Cada cuánto se factura', 'Facturación', 'Periodicidad de facturación', 'Frecuencia de cobro'],
    facturado_hasta: ['Facturado hasta', 'Cobrado hasta el', 'Periodo facturado'],
    bateria: ['Batería incluida', '¿Incluye batería?'],
  };
  const rolDe = async (titulo) => (await pedir('POST', '/analizar', { fichero: b64([`Cliente;${titulo}`, 'Bar Sol;1']) })).cuerpo.columnas[1].rol;
  for (const [rol, titulos] of Object.entries(nombres)) for (const t of titulos) assert.equal(await rolDe(t), rol, `🔴 no reconoce «${t}»`);
  // El importe o la batería a secas pueden ser cualquier cosa: los dice la persona.
  for (const t of ['Importe', 'Batería', 'Precio']) assert.equal(await rolDe(t), 'ignorar', `🔴 «${t}» se da por sabido`);
});

test('SCRUM-2198ap C3 · 🔴 sin contestar no se importa nada, y nada viene contestado de antemano', async () => {
  const fichero = b64(['Cliente;Alarma;Cuota;Facturado hasta', 'Bar Sol;Barra;1.250;15/06/2026']);
  const { v, crear } = await mirar(fichero, {});
  const faltan = ['conIva', 'iva', 'meses', 'cuando', 'decimal'];
  assert.deepEqual(v.preguntasDeCuota.faltaContestar, faltan);
  const r = await crear();
  assert.deepEqual([r.status, r.cuerpo.error, r.cuerpo.details?.cuales, banco.escrito], [409, 'falta_contestar', faltan, []]);
  assert.deepEqual((await mirar(fichero, { ...TODO, hasta: null })).v.preguntasDeCuota, { hasta: null, decimal: { filas: 1, ejemplo: '1.250' }, faltaContestar: ['decimal'] });
  const conDecimal = await mirar(fichero, { ...TODO, hasta: null }, { decimal: ',' });
  assert.deepEqual([conDecimal.v.preguntasDeCuota.faltaContestar, conDecimal.v.preguntasDeCuota.hasta], [['hasta'], { filas: 1, ejemplo: '2026-06-15' }]);
  assert.equal((await conDecimal.crear()).status, 409);
  // El punto se queda preguntado aunque ya se haya contestado: se puede cambiar de idea.
  const listo = await mirar(fichero, TODO, { decimal: ',' });
  assert.deepEqual([listo.v.preguntasDeCuota.decimal.filas, listo.v.preguntasDeCuota.faltaContestar, deFila(listo.v, 2).cuota.total], [1, [], 1250]);
  assert.equal(deFila((await mirar(fichero, TODO, { decimal: '.' })).v, 2).cuota.total, 1.25);
  // Con su columna, ni el IVA ni cada cuánto se preguntan.
  const conColumnas = await mirar(b64(['Cliente;Cuota;IVA;Facturación', 'Bar Sol;121;21;trimestral']), { conIva: true, cuando: 'al_acabar' });
  assert.deepEqual([conColumnas.v.preguntasDeCuota.faltaContestar, deFila(conColumnas.v, 2).cuota.intervalMonths], [[], 3]);
  for (const mala of [{ iva: 0.16 }, { iva: 21 }, { meses: 0 }, { cuando: 'nunca' }, { conIva: 'si' }, { otra: 1 }]) {
    assert.equal((await pedir('POST', '/analizar', { fichero, cuota: { ...TODO, ...mala } })).status, 400, JSON.stringify(mala));
  }
});

test('SCRUM-2198ap C4 · 🔴 un .xlsx de verdad: lo que se ve es lo que se guarda, con su lote y sin facturar nada', async () => {
  const fichero = (await xlsxDe([
    [1, ['Cliente', 'Alarma', 'Cuota de mantenimiento', 'Conexión central', 'IVA', 'Cada cuánto se factura', 'Facturado hasta', 'Batería incluida']],
    [2, ['Bar Sol', 'Barra', 121, null, 0.21, 'anual', '30/06/2026', 'Sí']],
    [3, ['Bar Sol', 'Almacén', '1.210,50 €', '36,30', '21 %', '3', '30/06/2026', 'no']],
    [4, ['Hotel Luna', 'Hall', 90, 10, 10, 'mensual', null, null]],
    [5, ['Hotel Luna', 'Azotea', null, null, null, null, null, null]],
  ])).toString('base64');
  const { v, crear } = await mirar(fichero, { conIva: true, cuando: 'tras_revision' });
  assert.deepEqual([v.preguntasDeCuota, v.crear], [{ hasta: null, decimal: null, faltaContestar: [] }, { instalaciones: 4, detectores: 0, planes: 0, cuotas: 3, cuotasEnLasQueYaEstan: 0 }]);
  assert.deepEqual(v.filas.slice(1).map((f) => [f.cuota?.total ?? null, f.cuota?.firstPeriodStart ?? null, deCuota(f)]), [
    [121, '2026-07-01', []],
    [1246.8, '2026-07-01', []],
    [100, null, ['cuota_sin_facturado_hasta']],
    [null, null, ['cuota_sin_importe']],
  ]);
  const { status, cuerpo } = await crear();
  assert.deepEqual([status, cuerpo.creado], [200, v.crear]);
  const nombreDe = (id) => banco.T.equipment.find((e) => e.id === id).name;
  assert.deepEqual(banco.T.maintenanceFee.map((c) => [nombreDe(c.equipmentId), c.lines.map((l) => [l.concept, l.qty, l.price, l.tax]), c.intervalMonths, dia(c.firstPeriodStart), c.billWhen, c.batteryIncluded, c.endsOn]), [
    ['Barra', [['Mantenimiento', 1, 100, 0.21]], 12, '2026-07-01', 'tras_revision', true, null],
    ['Almacén', [['Mantenimiento', 1, 1000.41, 0.21], ['Conexión con la central', 1, 30, 0.21]], 3, '2026-07-01', 'tras_revision', false, null],
    ['Hall', [['Mantenimiento', 1, 81.82, 0.1], ['Conexión con la central', 1, 9.09, 0.1]], 1, null, 'tras_revision', null, null],
  ]);
  assert.deepEqual(banco.T.maintenanceFee.map((c) => c.lines), v.filas.filter((f) => f.cuota).map((f) => f.cuota.lines), '🔴 no se guarda lo que se vio');
  assert.ok(banco.T.maintenanceFee.every((c) => c.importLote === cuerpo.lote && c.merchantId === A && +c.createdAt === +c.updatedAt));
  for (const t of ['maintenanceFeePeriod', 'invoice', 'quote', 'job', 'whatsAppMessage']) assert.equal(banco.T[t].length, 0, `🔴 ha escrito en ${t}`);
  // El mismo Excel otra vez: no se duplica nada.
  const otra = await (await mirar(fichero, { conIva: true, cuando: 'tras_revision' })).crear();
  assert.deepEqual([otra.cuerpo.lote, otra.cuerpo.creado.cuotas, banco.T.maintenanceFee.length, banco.T.equipment.length], [null, 0, 3, 4]);
});

test('SCRUM-2198ap C5 · 🔴 la factura vuelve a sumar justo el importe con IVA del Excel, o se dice', async () => {
  const { cuotasDelArchivo } = moduloDeDist('../dist/modules/maintenance/domain/cuotasDelExcel.js');
  /** Muchas a la vez, por la misma puerta que la importación: importes ya leídos → precios, lo que sumará la factura y si sale justo. */
  const conPrecio = async (parejas, iva, conIva = true) => {
    const leidas = parejas.map(([mantenimiento, conexion = null]) => ({ mantenimiento, conexion, iva: null, meses: null, hasta: { siguiente: '2027-01-01' }, bateria: null, mesesDelTitulo: [], dudoso: null, dudas: [] }));
    const cuotas = await cuotasDelArchivo({ maintenanceFee: { findMany: async () => [] } }, A, leidas, { iva: false, meses: false }, { ...TODO, conIva, iva, decimal: null }, '2026-12-28');
    return leidas.map((leida, i) => { const dudas = []; const { lines, total } = cuotas.deLaFila(`n${i}`, leida, dudas); return { lines, total, justo: dudas.length === 0 }; });
  };
  const { calcVatBreakdown } = moduloDeDist('../dist/modules/invoicing/domain/vat.service.js');
  const deLaFactura = (lines) => { const { base, cuota } = calcVatBreakdown(lines); return Math.round((base + cuota) * 100); };
  const noSalen = [];
  for (const tax of [0.21, 0.1, 0.05, 0.04, 0]) {
    const todas = await conPrecio(Array.from({ length: 30_000 }, (_, i) => [(i + 1) / 100]), tax);
    for (const [i, { lines, total, justo }] of todas.entries()) {
      const centimos = i + 1;
      const suma = deLaFactura(lines);
      if (justo !== (suma === centimos) || Math.round(total * 100) !== suma) assert.fail(`🔴 ${centimos} céntimos al ${tax}: dice ${justo} y la factura suma ${suma}`);
      if (!justo) { noSalen.push([tax, centimos]); assert.ok(Math.abs(suma - centimos) <= 1, `🔴 ${centimos} → ${suma}: se va más de un céntimo`); }
    }
  }
  // Al 4 % hay totales que no da ningún precio de cuatro decimales. Solo ésos pueden no salir.
  assert.ok(noSalen.length > 0 && noSalen.every(([tax]) => tax === 0.04), '🔴 al 21, al 10 y al 5 salen todos');
  for (const [tax, centimos] of noSalen) {
    const cerca = Array.from({ length: 401 }, (_, i) => Math.round((centimos * 100) / (1 + tax)) - 200 + i).filter((p) => p >= 0);
    const sale = cerca.some((p) => deLaFactura([{ qty: 1, price: p / 10_000, tax }]) === centimos);
    assert.equal(sale, false, `🔴 ${centimos} céntimos al ${tax} sí tenía precio`);
  }
  let conRetoque = 0;
  const parejas = Array.from({ length: 4000 }, (_, i) => [((i + 1) * 37) % 9001 + 1, ((i + 1) * 53) % 4001 + 1]);
  const deDos = await conPrecio(parejas.map(([a, b]) => [a / 100, b / 100]), 0.21);
  for (const [i, [a, b]] of parejas.entries()) {
    const { lines, justo } = deDos[i];
    assert.equal(deLaFactura(lines) === a + b, justo, `🔴 ${a} + ${b}`);
    assert.ok(lines.every((l) => l.price >= 0 && Number(l.price.toFixed(4)) === l.price));
    if (justo && lines[1].price !== Number((b / 121).toFixed(2)) && lines[1].price !== Number((b / 121).toFixed(4))) conRetoque += 1;
  }
  assert.ok(conRetoque > 0, '🔴 CIEGO: ninguna pareja ha necesitado mover el último precio');
  // Sin IVA, el precio es el del Excel y no se toca.
  assert.equal((await conPrecio([[33.33]], 0.21, false))[0].lines[0].price, 33.33);
  // Y en la vista previa, el que no sale se dice con lo que sumará la factura.
  const [, centimos] = noSalen[0];
  const { v } = await mirar(b64(['Cliente;Cuota;Facturado hasta', `Bar Sol;${(centimos / 100).toFixed(2).replace('.', ',')};30/06/2026`]), { ...TODO, iva: 0.04 });
  assert.deepEqual([deCuota(deFila(v, 2)), deFila(v, 2).dudas.find((d) => d.motivo === 'cuota_no_cuadra').valor], [['cuota_no_cuadra'], deFila(v, 2).cuota.total.toFixed(2)]);
});

test('SCRUM-2198ap C6 · 🔴 desde qué día se factura: el periodo entero, el fin de mes y la fecha suelta', async () => {
  const con = async (hasta, respuesta) => {
    const { v } = await mirar(b64(['Cliente;Cuota;Facturado hasta', `Bar Sol;121;${hasta}`]), { ...TODO, hasta: respuesta });
    return [deFila(v, 2).cuota?.firstPeriodStart ?? null, v.preguntasDeCuota.hasta !== null, deCuota(deFila(v, 2))];
  };
  // Del mismo día al mismo día: el siguiente empieza ESE día. Hasta el día de antes: el siguiente. No hace falta preguntar.
  for (const [celda, desde] of [
    ['01/07/2025 al 01/07/2026', '2026-07-01'],
    ['01/07/2025 - 30/06/2026', '2026-07-01'],
    ['del 1 de julio de 2025 al 1 de julio de 2026', '2026-07-01'],
    ['01/07/2025-30/06/2026', '2026-07-01'],
    ['15/03/2026 a 15/06/2026', '2026-06-15'],
    ['15/03/2026 a 14/06/2026', '2026-06-15'],
    ['30/06/2026', '2026-07-01'],
    ['31/12/2026', '2027-01-01'],
    ['28/02/2026', '2026-03-01'],
  ]) assert.deepEqual(await con(celda, null), [desde, false, []], `🔴 «${celda}»`);
  // Suelta y sin ser fin de mes: se pregunta, y mientras no se dice desde cuándo.
  assert.deepEqual(await con('01/07/2026', null), [null, true, []]);
  assert.deepEqual(await con('01/07/2026', 'cubierto'), ['2026-07-02', true, []]);
  assert.deepEqual(await con('01/07/2026', 'empieza'), ['2026-07-01', true, []]);
  assert.deepEqual(await con('30/06/2026', 'empieza'), ['2026-06-30', false, ['cuota_desde_fin_de_mes']]);
  for (const [celda, motivo] of [['30/06/2019', 'cuota_fecha_lejos'], ['30/06/2062', 'cuota_fecha_lejos'], ['', 'cuota_sin_facturado_hasta']]) assert.deepEqual((await con(celda, 'cubierto'))[2], [motivo], celda);
});

test('SCRUM-2198ap C7 · 🔴 la que ya está: sin cuota se completa, con cuota no se toca nunca', async () => {
  const vacia = instalacion('Barra'), puesta = instalacion('Almacén');
  const mia = structuredClone(cuotaDe(puesta.id));
  for (const mas of [{ contractRef: 'C-1' }, { contractRef: 'C-2' }, { serialNumber: 'S-9' }]) instalacion('Doble', mas); // el nombre encaja con las tres
  instalacion('Sensor de la puerta', { parentId: vacia.id, externalRef: 'R-1' });
  const { v, crear } = await mirar(b64([
    'Cliente;Alarma;Número de serie;Cuota;Facturado hasta;Referencia',
    'Bar Sol;Barra;;121;30/06/2026',
    'Bar Sol;Almacén;;242;30/06/2026',
    'Bar Sol;Doble;;60,50;30/06/2026',
    'Bar Sol;Doble;S-9;36,30;30/06/2026',
    'Bar Sol;Sensor de la puerta;;12,10;30/06/2026;R-1',
    'Bar Sol;Nueva;;24,20;30/06/2026',
  ]));
  assert.deepEqual(v.filas.slice(1).map((f) => [f.estado, f.motivo, deCuota(f), f.instalacion?.name ?? null]), [
    ['completar', null, [], 'Barra'],
    ['ignorada', 'ya_existe', ['ya_tiene_cuota'], null],
    ['ignorada', 'ya_existe', ['cuota_instalacion_dudosa'], null],
    ['completar', null, [], 'Doble'],
    ['ignorada', 'ya_existe', ['cuota_en_un_aparato'], null],
    ['importar', null, [], null],
  ]);
  assert.deepEqual([v.crear.cuotas, v.crear.cuotasEnLasQueYaEstan, v.crear.instalaciones, v.recuento.completar], [3, 2, 1, 2]);
  const antes = structuredClone(banco.T.equipment);
  const { cuerpo } = await crear();
  assert.deepEqual([cuerpo.creado, cuerpo.recuento.completadas, cuerpo.filas[1].estado], [v.crear, 2, 'completada']);
  assert.deepEqual(banco.T.maintenanceFee.find((c) => c.id === mia.id), mia, '🔴 ha pisado una cuota');
  assert.deepEqual(banco.T.equipment.slice(0, antes.length), antes, '🔴 ha tocado una instalación que ya estaba');
  assert.equal(banco.T.maintenanceFee.length, 4);
  assert.equal((await pedir('GET', '/lotes', undefined, 8)).cuerpo.lotes.length, 0, '🔴 otra empresa ve las cuotas');
});

test('SCRUM-2198ap C8 · 🔴 lo que no se entiende se dice con su columna y no se guarda a medias', async () => {
  const BUENA = { cuota: '121', iva: '21', cada: '12', hasta: '30/06/2026', bateria: 'si' };
  const casos = [
    [{ cuota: 'a convenir' }, 'cuota_importe_no_se_entiende', 2],
    [{ cuota: '-20' }, 'cuota_importe_no_se_entiende', 2],
    [{ cuota: '10,1255' }, 'cuota_con_mas_de_dos_decimales', 2],
    [{ cuota: '0' }, 'cuota_a_cero', 2],
    [{ cuota: '99999999999' }, 'cuota_demasiado_alta', 2],
    [{ iva: '18' }, 'cuota_iva_no_admitido', 3],
    [{ iva: 'exento' }, 'cuota_iva_no_admitido', 3],
    [{ iva: '' }, 'cuota_sin_iva', null],
    [{ cada: 'a veces' }, 'cuota_cada_no_se_entiende', 4],
    [{ cada: '' }, 'cuota_sin_cada', null],
    [{ hasta: '31/02/2026' }, 'cuota_fecha_no_se_entiende', 5],
    [{ hasta: '30/06/2026 al 01/01/2026' }, 'cuota_fecha_no_se_entiende', 5],
    [{ bateria: 'quizá' }, 'cuota_bateria_no_se_entiende', 6],
  ];
  const filas = casos.map(([mal], i) => ['Bar Sol', `Alarma ${i}`, ...Object.values({ ...BUENA, ...mal })].join(';'));
  const { v, crear } = await mirar(b64(['Cliente;Alarma;Cuota;IVA;Cada cuánto se factura;Facturado hasta;Batería incluida', 'Hotel Luna;Hall;1.121,50;21;12;30/06/2026;', ...filas]), { conIva: true, cuando: 'al_empezar' });
  casos.forEach(([mal, motivo, columna], i) => {
    const f = deFila(v, i + 3);
    assert.deepEqual([deCuota(f), f.estado, f.cuota], [[motivo], 'importar', undefined], `🔴 ${JSON.stringify(mal)}`);
    if (columna !== null) assert.ok(f.dudas.find((d) => d.motivo === motivo).columnas.includes(columna), `🔴 ${motivo} no dice su columna`);
  });
  await crear();
  assert.deepEqual([banco.T.maintenanceFee.length, banco.T.equipment.length], [1, casos.length + 1], 'la instalación entra; su cuota, no');
  // «Cuota mensual» y se factura cada tres meses.
  const mensual = async (meses) => deCuota(deFila((await mirar(b64(['Cliente;Cuota mensual;Facturado hasta', 'Hotel Luna;12,10;30/11/2026']), { ...TODO, meses })).v, 2));
  assert.deepEqual([await mensual(1), await mensual(3)], [[], ['cuota_de_otro_periodo']]);
});

test('SCRUM-2198ap C9 · una fila por detector: la cuota se pone una vez, y si otra fila dice otra cosa se avisa', async () => {
  const { v, crear } = await mirar(b64([
    'Cliente;Alarma;Contrato;Detectores;Cuota;Facturado hasta',
    'Bar Sol;Barra;C-1;PIR 1;;',
    'Bar Sol;Barra;C-1;PIR 2;121;30/06/2026',
    'Bar Sol;Barra;C-1;PIR 3;121;30/06/2026',
    'Bar Sol;Barra;C-1;PIR 4;242;30/06/2026',
  ]));
  assert.deepEqual(v.filas.slice(1).map((f) => [Boolean(f.cuota), deCuota(f)]), [[false, []], [true, []], [false, []], [false, ['cuota_distinta_en_otra_fila']]]);
  await crear();
  assert.deepEqual(banco.T.maintenanceFee.map((c) => c.lines[0].price), [100]);
});

test('SCRUM-2198ap C10 · 🔴 deshacer quita las cuotas que trajo y solo esas; la facturada, la cerrada y la cambiada se quedan y se dicen', async () => {
  const YA = ['Barra', 'Almacén', 'Terraza', 'Sótano'];
  const viejas = YA.map((n) => instalacion(n));
  const aMano = cuotaDe(instalacion('Oficina').id);
  const { crear } = await mirar(b64(['Cliente;Alarma;Cuota;Facturado hasta', ...[...YA, 'Oficina', 'Nueva', 'Nueva facturada', 'Nueva con otra'].map((n) => `Bar Sol;${n};121;30/06/2026`)]));
  const { lote } = (await crear()).cuerpo;
  const idDe = (n) => banco.T.equipment.find((e) => e.name === n).id;
  const suya = (n) => banco.T.maintenanceFee.find((c) => c.importLote === lote && c.equipmentId === idDe(n));
  const periodo = (n, mas) => poner('maintenanceFeePeriod', { merchantId: A, feeId: suya(n).id, ...mas });
  periodo('Barra', { invoiceId: 5 });
  periodo('Almacén', { closedAs: 'no_se_cobra' });
  periodo('Sótano', {});
  periodo('Nueva facturada', { invoiceId: 6 });
  suya('Terraza').updatedAt = new Date(Date.now() + 5000);
  const quitada = suya('Nueva con otra'); // alguien la quita y pone otra, suya
  banco.T.maintenanceFee = banco.T.maintenanceFee.filter((c) => c !== quitada);
  cuotaDe(idDe('Nueva con otra'));
  assert.deepEqual((await pedir('GET', '/lotes')).cuerpo.lotes.map((l) => [l.lote, l.instalaciones, l.cuotas]), [[lote, 3, 6]]);
  const previa = (await pedir('GET', `/lote/${lote}/previa`)).cuerpo;
  const conMotivos = (l) => l.map((x) => [x.name, x.motivos]);
  assert.deepEqual([previa.seQuitan.map((x) => x.name), conMotivos(previa.seQuedan)], [['Nueva'], [['Nueva facturada', ['cuota_facturada']], ['Nueva con otra', ['editada']]]]);
  assert.deepEqual(previa.cuotas.seQuitan.map((x) => x.name).sort(), ['Nueva', 'Sótano']);
  assert.deepEqual(conMotivos(previa.cuotas.seQuedan).sort(), [['Almacén', ['cuota_facturada']], ['Barra', ['cuota_facturada']], ['Nueva facturada', ['cuota_facturada']], ['Terraza', ['cuota_cambiada']]]);
  assert.equal((await pedir('GET', `/lote/${lote}/previa`, undefined, 8)).status, 404, '🔴 otra empresa ve el lote');
  const r = await pedir('POST', `/lote/${lote}/deshacer`);
  assert.deepEqual([r.status, r.cuerpo.cuotas], [200, previa.cuotas]);
  assert.deepEqual([suya('Sótano'), banco.T.equipment.some((e) => e.name === 'Nueva'), banco.T.maintenanceFeePeriod.length], [undefined, false, 3]);
  assert.ok(viejas.every((e) => banco.T.equipment.includes(e)) && banco.T.maintenanceFee.includes(aMano), '🔴 se ha llevado algo que no era suyo');
  assert.deepEqual((await pedir('POST', `/lote/${lote}/deshacer`)).cuerpo.cuotas.seQuitan, []);
});
