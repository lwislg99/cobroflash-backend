// tests/scrum903-marcador-no-se-imprime.test.mjs — SCRUM-903
//
// UN MARCADOR DE MICROCOPY SIN ESCRIBIR NO LLEGA AL PAPEL.
//
// 🔒 Una pantalla mal rotulada se arregla y se recarga. Un PDF mal rotulado ya está en el móvil de
// un cliente, y ahí no llega ningún despliegue. Lo que se cambia aquí NO es el texto —ése es del
// fundador, regla 30— sino QUIÉN se entera de que falta: hoy el cliente que recibe el papel, a
// partir de aquí quien genera el documento.
//
// Los dos caminos que imprimen, medidos en el censo del ticket:
//   ① `generateInvoicePdf` → cabecera del desglose de IVA, sólo con MÁS DE UN tipo impositivo.
//      **Ése ya estaba DECLARADO y vigilado** en `EN_EL_PAPEL` (SCRUM-667), así que aquí NO se
//      toca: se apaga escribiendo el texto, no haciendo fallar el documento.
//   ② `generateAlbaranPdf` → «En calidad de», cuando el id guardado no es uno de los seis válidos.
//      Este segundo venía clasificado en el ticket como respuesta de API. No lo es: se imprime, y
//      **no lo cubría nadie** — el banco de SCRUM-667 genera su albarán con `firmadoPorCalidad:
//      null`, así que esa rama no se ejercita nunca. Ahí es donde este ticket añade algo.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { marcadoresDeclarados } from './_marcadores-declarados.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const MARCADOR = '[PENDIENTE microcopy oficial]';

// ═════════════════════════════════════════════════════════════════════════════════════════
// EL FILTRO, CON SUS DOS MITADES
// ═════════════════════════════════════════════════════════════════════════════════════════

test('SCRUM-903 · 🔴 un marcador NO pasa al documento: lanza', async () => {
  const { textoParaDocumento, llevaMarcadorPendiente } = await import('../dist/core/documentos/sinMarcadorPendiente.js');

  assert.equal(llevaMarcadorPendiente(MARCADOR), true);
  assert.throws(() => textoParaDocumento(MARCADOR, 'sitio de prueba'), /microcopy_sin_firmar/,
    '🔴 el marcador ha pasado de largo y se imprimiría');
  // Y las OTRAS formas del marcador, no sólo la principal: el censo encontró cuatro.
  for (const m of ['[PENDIENTE]', '[PENDIENTE ASESOR]', '[PENDIENTE …]', 'Presupuesto nº [PENDIENTE microcopy oficial]']) {
    assert.throws(() => textoParaDocumento(m, 'x'), /microcopy_sin_firmar/,
      `🔴 la forma «${m}» se cuela: un censo calibrado a una sola grafía no es un censo`);
  }
  // El fallo tiene que decir DÓNDE: lo leerá alguien que no estaba aquí cuando se escribió.
  assert.throws(() => textoParaDocumento(MARCADOR, 'factura · cabecera del desglose'),
    /factura · cabecera del desglose/, '🔴 el error no dice qué sitio iba a imprimirlo');
});

test('SCRUM-903 · ✅ un texto REAL pasa intacto — la otra mitad', async () => {
  const { textoParaDocumento, llevaMarcadorPendiente } = await import('../dist/core/documentos/sinMarcadorPendiente.js');

  // Sin esto, «lanza siempre» pasaría por «lanza cuando toca», y el filtro sería un apagón.
  for (const t of ['Base imponible', 'El propio cliente', 'Encargado o personal de la obra', '', 'IVA 21%']) {
    assert.equal(textoParaDocumento(t, 'x'), t, `🔴 ha bloqueado un texto legítimo: «${t}»`);
    assert.equal(llevaMarcadorPendiente(t), false);
  }
  assert.equal(textoParaDocumento(null, 'x'), null, 'un hueco no es un marcador: quien pinta decide');
  assert.equal(textoParaDocumento(undefined, 'x'), undefined);
  assert.equal(llevaMarcadorPendiente(123), false, 'lo que no es cadena no puede llevar marcador');
});

// ═════════════════════════════════════════════════════════════════════════════════════════
// ① LA FACTURA — el sitio que el ticket señaló
// ═════════════════════════════════════════════════════════════════════════════════════════

const facturaBase = (extra) => ({
  number: 'J-2026-QA' + crypto.randomBytes(3).toString('hex'),
  merchant: { name: 'QA Fontanería', legalName: 'QA SL', address: 'C/ Test 1' },
  customer: { name: 'Cliente QA' },
  currency: 'EUR', total: '100.00', type: 'JUST',
  ...extra,
});

test('SCRUM-903 · ⛔ la factura SIGUE imprimiendo su marcador, y eso está DECLARADO', async () => {
  // 🔴 ESTE CASO DICE QUE NO: aquí NO se pone el filtro, y el motivo hay que dejarlo escrito o
  // alguien lo «arregla» otra vez dentro de un mes.
  //
  // El marcador del desglose está DECLARADO en `EN_EL_PAPEL` (tests/scrum667-marcador-visible),
  // un registro que cuenta los marcadores que llegan al papel del cliente y exige que salgan
  // EXACTAMENTE los declarados. Al hacerlo fallar, 17 casos se pusieron en rojo: se estaba
  // cambiando por la puerta de atrás una política decidida en otro ticket, con su registro y su
  // control negativo. Lo que apaga este marcador es ESCRIBIR EL TEXTO (lo firma el fundador) y
  // retirarlo de `EN_EL_PAPEL` en el mismo commit.
  const { generateInvoicePdf } = await import('../dist/lib/pdf.js');
  const { outPath } = await generateInvoicePdf(facturaBase({
    total: '131.00',
    lines: [
      { description: 'Mano de obra', qty: 1, price: 100, tax: 0.21 },
      { description: 'Material reducido', qty: 1, price: 100, tax: 0.10 },
    ],
  }));
  assert.ok(fs.existsSync(outPath), '🔴 la factura de dos tipos ya no se genera: eso rompe SCRUM-667');
  fs.rmSync(outPath, { force: true });
});

test('SCRUM-903 · ✅ factura con UN solo tipo de IVA: se genera como siempre', async () => {
  // El camino de un solo tipo ni siquiera toca el rótulo del desglose.
  const { generateInvoicePdf } = await import('../dist/lib/pdf.js');
  const { outPath } = await generateInvoicePdf(facturaBase({
    total: '121.00',
    lines: [{ description: 'Mano de obra', qty: 1, price: 100, tax: 0.21 }],
  }));
  assert.ok(fs.existsSync(outPath), '🔴 se ha roto la generación normal de facturas');
  assert.ok(fs.statSync(outPath).size > 1000, '🔴 el PDF sale vacío');
  const crudo = fs.readFileSync(outPath, 'latin1');
  assert.ok(!crudo.includes('PENDIENTE microcopy'), '🔴 hay un marcador en el PDF por otra vía');
  fs.rmSync(outPath, { force: true });
});

// ═════════════════════════════════════════════════════════════════════════════════════════
// ② EL ALBARÁN — el camino que el ticket daba por «respuesta de API» y se imprime
// ═════════════════════════════════════════════════════════════════════════════════════════

// Un PNG de 1×1 de verdad: el bloque de firma sólo se pinta si hay trazo, y con una cadena
// inventada el `catch` de ese bloque se lo comería y el test mediría otra cosa.
const FIRMA_PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJ'
  + 'AAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

const albaranBase = (firmadoPorCalidad) => ({
  signatureData: FIRMA_PNG,
  merchantId: 9901,
  numero: 'ALB-QA-' + crypto.randomBytes(3).toString('hex'),
  fecha: new Date('2026-09-17T08:00:00.000Z'),
  emisionAt: new Date('2026-09-17T08:00:00.000Z'),
  version: 1,
  modoValoracion: 'SIN_VALORAR',
  merchant: { address: 'C/ Test 1', logoUrl: null, whatsappPhone: null },
  customer: { taxId: 'B00000000' },
  merchantName: 'QA Fontanería', merchantLegalName: 'QA SL', merchantTaxId: 'B11111111',
  customerName: 'Cliente QA',
  lineas: [{ concepto: 'Revisión de caldera', cantidad: 1, unidad: 'ud' }],
  firmadoPorNombre: 'Ana Ruiz',
  firmadoPorCalidad,
  firmadoAt: new Date('2026-09-17T09:00:00.000Z'),
});

test('SCRUM-903 · 🔴 albarán con una calidad DESCONOCIDA: el PDF no se genera', async () => {
  // `etiquetaCalidad` devuelve el marcador para cualquier id que no sea uno de los seis. Medido:
  // basta un cambio de mayúsculas. Y el PDF del albarán se GUARDA en disco, así que lo que se
  // imprima una vez se queda impreso y se va con el cliente.
  const { generateAlbaranPdf } = await import('../dist/modules/jobs/infra/albaranPdf.service.js');
  await assert.rejects(
    () => generateAlbaranPdf(albaranBase('administrador')),
    /microcopy_sin_firmar/,
    '🔴 el albarán se ha generado con «[PENDIENTE microcopy oficial]» en la línea «En calidad de»',
  );
});

test('SCRUM-903 · ✅ albarán con una de las SEIS calidades válidas: se genera y la imprime', async () => {
  const { generateAlbaranPdf } = await import('../dist/modules/jobs/infra/albaranPdf.service.js');
  const r = await generateAlbaranPdf(albaranBase('encargado_o_personal_de_obra'));
  const ruta = r && (r.diskPath || r.outPath || r.path);
  assert.ok(ruta && fs.existsSync(ruta), '🔴 se ha roto la generación normal de albaranes');
  const crudo = fs.readFileSync(ruta, 'latin1');
  assert.ok(!crudo.includes('PENDIENTE microcopy'), '🔴 hay un marcador impreso en el albarán');
  fs.rmSync(ruta, { force: true });
});

test('SCRUM-903 · 🔴 el `catch` vacío del bloque de firma NO se traga el marcador', async () => {
  // 🔴 ESTE CASO EXISTE PORQUE EL PRIMER ARREGLO ERA PEOR QUE EL DEFECTO. El bloque de firma
  // termina en `catch {}` —está para que un PNG corrupto no tumbe el documento—, así que con la
  // comprobación DENTRO el resultado no era «no se genera»: era un albarán **sin bloque de firma
  // entero**, sin trazo, sin nombre y sin fecha, en silencio. Por eso la etiqueta se resuelve
  // fuera del `try`. Si alguien la devuelve adentro, este caso cae.
  const { generateAlbaranPdf } = await import('../dist/modules/jobs/infra/albaranPdf.service.js');

  await assert.rejects(
    () => generateAlbaranPdf(albaranBase('calidad_que_nadie_ha_definido')),
    /microcopy_sin_firmar/,
    '🔴 el error se ha perdido: o se imprime el marcador, o sale un albarán firmado SIN su firma',
  );

  // Y el error es el del FILTRO, no uno cualquiera: sin esto, un fallo de otra causa —un PNG que
  // no se puede leer, un campo que falta— daría este caso por bueno sin que el guard exista.
  const soloElFiltro = await generateAlbaranPdf(albaranBase('otro:Jefe de obra'));
  assert.ok(soloElFiltro, '🔴 el mismo albarán con una calidad válida tampoco se genera: el rojo de '
    + 'arriba no prueba nada, porque este camino estaba roto por otro motivo');
  const ruta = soloElFiltro.diskPath || soloElFiltro.outPath || soloElFiltro.path;
  if (ruta) fs.rmSync(ruta, { force: true });
});

test('SCRUM-903 · ✅ las seis etiquetas están escritas: ninguna devuelve marcador', async () => {
  // El comentario de `albaranPdf.service.ts` afirmaba lo contrario («mientras las seis sigan sin
  // aprobar, esto imprime el marcador») y llevaba tiempo siendo falso. Esto ata la afirmación a la
  // medida: si alguna etiqueta se retira, cae aquí y no en el papel de un cliente.
  const m = await import('../dist/modules/jobs/domain/albaranFirmante.js');
  for (const id of m.FIRMANTE_CALIDAD_IDS) {
    const etiqueta = m.etiquetaCalidad(id);
    assert.ok(etiqueta && !String(etiqueta).includes('[PENDIENTE'),
      `🔴 la calidad «${id}» imprimiría un marcador en el albarán: ${JSON.stringify(etiqueta)}`);
  }
  assert.equal(m.etiquetaCalidad('id_que_no_existe'), '[PENDIENTE microcopy oficial]',
    '🔴 si esto deja de devolver el marcador, el guard de arriba ya no vigila nada');
});

// ═════════════════════════════════════════════════════════════════════════════════════════
// ③ EL PARTE DE TRABAJO (SCRUM-1952) — el tercer generador, que este trinquete cazó al nacer
// ═════════════════════════════════════════════════════════════════════════════════════════

const parteBase = (calidad) => ({
  numero: 'PT-QA-903', fecha: new Date('2026-12-04T09:00:00.000Z'), zona: 'Europe/Madrid',
  emisor: { nombre: 'QA Fontanería', nif: null, direccion: null, telefono: null, logoUrl: null },
  cliente: { nombre: 'Cliente QA', nif: null },
  obra: null, referencia: null, tipo: null, tecnicos: [], entrada: null, salida: null,
  desplazamientos: null, kilometros: null, lineas: [], notas: null, tiempo: null, fotos: [],
  firmas: {
    cliente: { trazo: null, nombre: 'Ana Ruiz', calidad, fecha: '4 de diciembre de 2026', hora: '10:32', at: '2026-12-04T09:32:00.000Z' },
    tecnico: null,
  },
  contenidoHash: null,
});

test('SCRUM-903 · 🔴 parte con un «en calidad de» que lleva marcador: el PDF no se genera', async () => {
  // `firmasDelParte.ts` ya calla una calidad desconocida (la deja en `null`); esto es lo que impide
  // que otra vía la traiga cruda hasta el papel.
  const { generatePartePdf } = await import('../dist/modules/jobs/infra/partePdf.service.js');
  await assert.rejects(() => generatePartePdf(parteBase(MARCADOR)), /microcopy_sin_firmar/,
    '🔴 el parte se ha generado con «[PENDIENTE microcopy oficial]» en la línea «En calidad de»');
  // La otra mitad: con una calidad escrita sale, y la imprime sin marcador.
  const buf = await generatePartePdf(parteBase('El propio cliente'));
  assert.ok(Buffer.isBuffer(buf) && buf.subarray(0, 5).toString() === '%PDF-',
    '🔴 el mismo parte con una calidad válida tampoco se genera: el rojo de arriba no prueba nada');
  assert.ok(!buf.toString('latin1').includes('PENDIENTE microcopy'), '🔴 hay un marcador impreso en el parte');
});

// ═════════════════════════════════════════════════════════════════════════════════════════
// EL TRINQUETE: los tres generadores, y que nadie añada un cuarto sin filtro
// ═════════════════════════════════════════════════════════════════════════════════════════

test('SCRUM-903 · ⛔ TODO generador de PDF filtra sus marcadores', () => {
  // Por IDENTIDAD y no por número de línea (SCRUM-636: referenciar por posición caduca).
  const generadores = [
    'src/modules/invoicing/infra/pdf/pdf.service.ts',
    'src/modules/jobs/infra/albaranPdf.service.ts',
    'src/modules/jobs/infra/partePdf.service.ts', // SCRUM-1952 · el parte de trabajo firmado
  ];
  // Si aparece un generador más, esta lista deja de describir el árbol y hay que mirarlo.
  const todos = [];
  const recorrer = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) recorrer(p);
      else if (e.name.endsWith('.ts') && /new PDFDocument/.test(fs.readFileSync(p, 'utf8'))) {
        todos.push(path.relative(RAIZ, p).split(path.sep).join('/'));
      }
    }
  };
  recorrer(path.join(RAIZ, 'src'));
  assert.deepEqual(todos.sort(), [...generadores].sort(),
    '🔴 ha aparecido (o desaparecido) un generador de PDF. Si es nuevo, NADIE comprueba que no '
    + 'imprima un marcador: revísalo y añádelo aquí.');

  // El del ALBARÁN filtra. El de la FACTURA no, y está declarado en `EN_EL_PAPEL`: son las dos
  // políticas que conviven, y cada una tiene que seguir siendo la suya.
  const albaran = fs.readFileSync(path.join(RAIZ, 'src/modules/jobs/infra/albaranPdf.service.ts'), 'utf8');
  assert.ok(/textoParaDocumento/.test(albaran),
    '🔴 el generador del albarán no filtra: «En calidad de» volvería a poder imprimir un marcador');
  assert.ok(!/doc\.text\(\s*textoParaDocumento\(String\(etiquetaCalidad/.test(albaran),
    '🔴 la etiqueta se ha vuelto a resolver DENTRO del `try` del bloque de firma: su `catch` vacío '
    + 'se tragaría el error y saldría un albarán firmado SIN su firma');

  // El del PARTE filtra también (SCRUM-1952), y lo hace al entrar, antes de abrir el documento.
  const parte = fs.readFileSync(path.join(RAIZ, 'src/modules/jobs/infra/partePdf.service.ts'), 'utf8');
  assert.ok(/textoParaDocumento/.test(parte),
    '🔴 el generador del parte no filtra: sus rótulos o «En calidad de» podrían imprimir un marcador');

  // Y el registro de SCRUM-667 sigue siendo quien decide lo que SÍ puede llegar al papel: si
  // alguien lo vacía o lo amplía, que sea mirándolo, no por efecto colateral de otro ticket.
  // 🔴 SCRUM-1293 (1-oct-2026) · antes se buscaba el nombre en el TEXTO del test de SCRUM-667. Desde
  // que `EN_EL_PAPEL` sale del JSON declarado, ese texto solo lo nombra en un comentario de historia:
  // la búsqueda seguía verde aunque la entrada se quitara de la lista. Ahora se mira la LISTA.
  // 🔴 SCRUM-1771c (decisión SCRUM-1771 c.22171, P2) · LA ASERCIÓN SE INVIERTE A UNA MÁS FUERTE. Lo
  // que el mensaje de arriba anunciaba ya pasó: el fundador firmó el texto («Base imponible por tipo»,
  // SCRUM-1771 c.22164) y el marcador salió de `EN_EL_PAPEL`. Ahora se exigen las DOS cosas a la vez:
  // que NO esté declarado y que el generador lleve el literal firmado. Si vuelve el marcador sin
  // volver a declararlo, cae la segunda; si alguien lo vuelve a declarar, cae la primera.
  const factura = fs.readFileSync(path.join(RAIZ, 'src/modules/invoicing/infra/pdf/pdf.service.ts'), 'utf8');
  assert.ok(!Object.hasOwn(marcadoresDeclarados().papel, 'MARCADOR_MICROCOPY_DESGLOSE'),
    '🔴 el rótulo del desglose vuelve a estar DECLARADO como marcador en `EN_EL_PAPEL`, y su texto '
    + 'está firmado desde SCRUM-1771 c.22164: un marcador declarado es un permiso para imprimirlo.');
  assert.ok(factura.includes("'Base imponible por tipo'"),
    '🔴 el generador de la factura ya no lleva el literal firmado «Base imponible por tipo» '
    + '(SCRUM-1771 c.22164) como rótulo de la columna de bases del desglose.');
  assert.ok(!factura.includes(MARCADOR),
    '🔴 el generador de la factura vuelve a llevar el marcador como literal: saldría en el papel.');
});

// ═════════════════════════════════════════════════════════════════════════════════════════
// LAS MUTACIONES QUE ME TUMBAN (SCRUM-745) · las ejecuta `npm run meta:mutaciones`
// ═════════════════════════════════════════════════════════════════════════════════════════
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // SCRUM-1771c · vuelve la entrada al JSON de declarados (y se va la declaración de vacío, para
    // que el fichero siga siendo legible y lo que caiga sea esta aserción, no el cargador).
    fichero: 'scripts/_marcadores-pendientes-declarados.json',
    de: '    "_vacia_desde": "SCRUM-1771 c.22164",\n    "constantes": {}',
    a: '    "constantes": {\n      "MARCADOR_MICROCOPY_DESGLOSE": "factura con MÁS DE UN tipo de IVA — el rótulo de la columna de bases"\n    }',
    cae: 'SCRUM-903 · ⛔ TODO generador de PDF filtra sus marcadores',
  },
  {
    // SCRUM-1952 · el parte deja de pasar por el filtro: la calidad con marcador llegaría al papel.
    fichero: 'src/modules/jobs/infra/partePdf.service.ts',
    de: '  sinMarcadoresEnElPapel(p);\n',
    a: '',
    cae: 'SCRUM-903 · 🔴 parte con un «en calidad de» que lleva marcador: el PDF no se genera',
  },
];
