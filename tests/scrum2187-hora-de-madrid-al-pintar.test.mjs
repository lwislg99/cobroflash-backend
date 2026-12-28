// SCRUM-2187 · UN NEGOCIO DE ESPAÑA SIN ZONA GUARDADA VE EN SUS PAPELES LA HORA DE MADRID, no la UTC.
//
// El caso: el parte 73 de +qa, firmado a las 23:27 de Madrid; su PDF decía «a las 22:27». Lo guardado está
// bien (un instante): se corrige al PINTAR. Decisión del orquestador en el ticket (c.24450): el parte (firmas,
// envío y PDF) y el PDF del albarán, con el criterio de `zonaDeLaFranja`.
//
// Se corren las RUTAS y `ensureAlbaranPdf` de verdad (de `dist`) y se lee el texto del PDF. El doble de la base
// APLICA el `select` del negocio: si la consulta no pide `country`, aquí tampoco llega.
//
// 🔴 LO QUE NO CAMBIA, y se fija: los TRAMOS del parte (al guardar y al pintar van con la misma zona de siempre:
// un «09:00» escrito a mano sale «09:00»). El año del número del parte lo fija `scrum1093g`.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { inyectarBase, moduloDeDist, MERCHANT, CLIENTE } from './_envio-doblado.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';
import { textoDePdf } from './_pdf-texto.mjs';

const RUTAS = '../dist/modules/jobs/app/routes/partes.routes.js';
const ALBARAN = '../dist/modules/jobs/domain/albaran.service.js';

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'src/modules/jobs/app/routes/partes.routes.ts',
    de: '.then((zona) => firmasParaVer(found.parte, papelCongelado(found.parte)?.zonas.pintar ?? zona))',
    a: ".then(() => firmasParaVer(found.parte, 'UTC'))",
    cae: 'FICHA · España sin zona: firmas y envío a la hora de Madrid',
  },
  {
    fichero: 'src/modules/jobs/app/routes/partes.routes.ts',
    de: '  const zona = papel?.zonas.pintar ?? zonaAlPintar(merchant);',
    a: '  const zona = papel?.zonas.pintar ?? zonaDelMerchant(merchant);',
    cae: 'PDF DEL PARTE · España sin zona: fecha y firmas a la hora de Madrid',
  },
  {
    // Los tramos del PDF, con la zona de pintar: se guardaron con la otra y saldrían corridos.
    fichero: 'src/modules/jobs/app/routes/partes.routes.ts',
    de: 'papel?.zonas ?? { aMano: zonaDelMerchant(merchant) });',
    a: 'papel?.zonas ?? { aMano: zona });',
    cae: 'TRAMOS · un «09:00» escrito a mano sale «09:00» en la ficha y en el PDF',
  },
  {
    fichero: 'src/modules/jobs/infra/albaranPdf.service.ts',
    de: 'const zonaDelNegocio = zonaAlPintar(params.merchant);',
    a: "const zonaDelNegocio = zonaAlPintar({ ...params.merchant, country: null });",
    cae: 'PDF DEL ALBARÁN · España sin zona: el día de Madrid',
  },
  { // SCRUM-2187c · el sello vuelve a la zona guardada, sin suponer Madrid
    fichero: 'src/modules/jobs/infra/albaranPdf.service.ts',
    de: "['Sello temporal', selloTemporal(ev.firmadoAt, zonaDelNegocio)],",
    a: "['Sello temporal', selloTemporal(ev.firmadoAt, params.merchant.timezone)],",
    cae: 'SCRUM-2187c · 🔴 SELLO DEL ALBARÁN · España sin zona: la hora de Madrid, y lo dice; la huella, igual',
  },
];

const TRAZO = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const TELEFONO = '34000002187'; // rango imposible (SCRUM-262)

/** El instante es el mismo; lo que cambia es la pared de cada zona. Todos cruzan la medianoche de Madrid. */
const INVIERNO = {
  at: '2026-12-23T23:30:00.000Z',
  madrid: ['24 de diciembre de 2026', '00:30', '24/12/2026'],
  utc: ['23 de diciembre de 2026', '23:30', '23/12/2026'],
};
const VERANO = {
  at: '2026-07-14T22:27:00.000Z',
  madrid: ['15 de julio de 2026', '00:27', '15/07/2026'],
  utc: ['14 de julio de 2026', '22:27', '14/07/2026'],
};
const ES_SIN_ZONA = { country: 'ES', timezone: null };
/** Los que no cambian: la zona guardada manda, y fuera de España sigue lo de siempre (UTC). */
const NO_CAMBIAN = [
  ['Canarias guardada', { country: 'ES', timezone: 'Atlantic/Canary' }, INVIERNO, INVIERNO.utc],
  ['Canarias guardada', { country: 'ES', timezone: 'Atlantic/Canary' }, VERANO, ['14 de julio de 2026', '23:27', '14/07/2026']],
  ['Portugal sin zona', { country: 'PT', timezone: null }, INVIERNO, INVIERNO.utc],
  ['Portugal sin zona', { country: 'PT', timezone: null }, VERANO, VERANO.utc],
  ['sin país ni zona', { country: null, timezone: null }, VERANO, VERANO.utc],
];

const banco = {};
function poner(negocio, at, estado = 'firmado') {
  const firmado = estado === 'firmado';
  Object.assign(banco, {
    negocio: { id: MERCHANT, name: 'Fontanería 2187', legalName: null, taxId: null, address: null, whatsappPhone: null, logoUrl: null, flags: null, ...negocio },
    parte: {
      id: 2187, merchantId: MERCHANT, jobId: 9, customerId: CLIENTE, numero: 'PT-2026-2187', fecha: new Date(at), obra: null, referencia: null,
      entrada: null, salida: null, desplazamientos: null, kilometros: null, tecnicos: [], tipo: null,
      lineas: [{ id: 'l1', bloque: 'mano_obra', unds: 1, descripcion: 'Hora' }], notas: null, estado, invoiceId: null,
      firmadoAt: firmado ? new Date(at) : null, firmadoPorNombre: firmado ? 'Ana Prueba' : null, firmadoPorCalidad: null, signatureUrl: firmado ? TRAZO : null,
      firmadoTecnicoAt: firmado ? new Date(at) : null, firmadoTecnicoNombre: firmado ? 'Teo' : null, signatureTecnicoUrl: firmado ? TRAZO : null,
      contenidoHash: null, contenidoVersion: null,
    },
    tramos: [],
    enviado: { id: 1, merchantId: MERCHANT, status: 'sent', createdAt: new Date(at) },
    albaran: {
      id: 77, merchantId: MERCHANT, jobId: 9, numero: 'ALB-T2187', fecha: new Date(at), createdAt: new Date(at), version: 1, estado: 'firmado',
      modoValoracion: 'SIN_VALORAR', lineas: [{ concepto: 'Mano de obra', cantidad: 1, unidad: 'h' }], pdfUrl: null, notas: null,
      fechaEntrega: null, lugarEntrega: null, customerName: null, evidenciaFirma: null, signatureUrl: TRAZO,
      firmadoAt: new Date(at), firmadoPorNombre: 'Ana Prueba', firmadoPorCalidad: null, ocultarPreciosEnDocumento: false,
    },
  });
}
/** Como la base: sólo las columnas pedidas. */
const conSelect = (fila, select) => (select ? Object.fromEntries(Object.keys(select).map((k) => [k, fila[k]])) : { ...fila });
inyectarBase({
  'merchant.findUnique': ({ where, select }) => (where.id === MERCHANT ? conSelect(banco.negocio, select) : null),
  'parteTrabajo.findFirst': ({ where }) => (where.id === banco.parte.id && where.merchantId === MERCHANT ? { ...banco.parte } : null),
  // SCRUM-1762aw: las rutas del tiempo y las fotos cogen el parte antes de escribir.
  'parteTrabajo.updateMany': ({ where }) => ({ count: ['id', 'merchantId', 'estado'].every((k) => where[k] === banco.parte[k]) ? 1 : 0 }),
  'job.findFirst': () => ({ id: 9, merchantId: MERCHANT, customerId: CLIENTE, titulo: 'Caldera', operarioId: null, assignees: [] }),
  'job.findUnique': () => ({ id: 9, merchantId: MERCHANT, customerId: CLIENTE, titulo: 'Caldera', direccion: null, quoteId: null }),
  'customer.findFirst': () => ({ id: CLIENTE, merchantId: MERCHANT, name: 'Ana Prueba', phone: TELEFONO, mobile: null, taxId: null, waOptOut: false }),
  'customer.findUnique': () => ({ name: 'Ana Prueba', legalName: null, taxId: null }),
  'whatsAppMessage.findFirst': () => ({ ...banco.enviado }),
  'parteTramo.findMany': () => banco.tramos,
  'parteTramo.create': ({ data }) => { const t = { id: banco.tramos.length + 1, inicio: null, fin: null, minutos: null, createdAt: new Date(), ...data }; banco.tramos.push(t); return t; },
  'albaran.findUnique': () => ({ ...banco.albaran }),
}, [RUTAS, ALBARAN]);

const router = moduloDeDist(RUTAS).default;
async function pedir(metodo, ruta, body = {}) {
  const capa = router.stack.find((l) => l.route && l.route.path === ruta && l.route.methods[metodo]);
  assert.ok(capa, `🔴 CIEGO: no encuentro ${metodo} ${ruta}`);
  const r = { status: 200, data: undefined };
  const res = { status(x) { r.status = x; return res; }, json(j) { r.data = j; return res; }, send(b) { r.data = b; return res; }, setHeader() {} };
  await capa.route.stack.at(-1).handle(reqDeSesion({ rol: 'admin', merchantId: MERCHANT, params: { id: '2187' }, body, headers: {} }), res);
  assert.ok(r.status < 400, `🔴 CIEGO: ${metodo} ${ruta} → ${r.status} ${JSON.stringify(r.data)}`);
  return r.data;
}
const junto = (t) => t.replace(/\s+/g, '');
const cuantas = (texto, aguja) => junto(texto).split(junto(aguja)).length - 1;

async function laFichaDice(negocio, { at }, [fecha, hora], quien) {
  poner(negocio, at);
  const { firmas, envioWhatsApp } = await pedir('get', '/:id');
  assert.deepEqual([firmas.cliente.fecha, firmas.cliente.hora], [fecha, hora], `🔴 ${quien}: la firma del cliente`);
  assert.deepEqual([firmas.tecnico.fecha, firmas.tecnico.hora], [fecha, hora], `🔴 ${quien}: la firma del técnico`);
  assert.deepEqual(envioWhatsApp.enviado, { fecha, hora }, `🔴 ${quien}: «Enviado por WhatsApp el…»`);
}
async function elPdfDelParteDice(negocio, { at }, [fecha, hora, corta], quien) {
  poner(negocio, at);
  const papel = textoDePdf(await pedir('get', '/:id/pdf'));
  assert.equal(cuantas(papel, `Firmado el ${fecha} a las ${hora}`), 2, `🔴 ${quien}: las dos firmas del PDF · ${papel.slice(0, 600)}`);
  assert.equal(cuantas(papel, corta), 1, `🔴 ${quien}: la fecha del parte en el PDF · ${papel.slice(0, 300)}`);
}
async function elPdfDelAlbaranDice(negocio, { at }, [fecha, , corta], quien) {
  poner(negocio, at);
  const { diskPath } = await moduloDeDist(ALBARAN).ensureAlbaranPdf(77, true);
  const papel = textoDePdf(diskPath);
  fs.rmSync(diskPath, { force: true });
  assert.equal(cuantas(papel, `Emitido: ${corta} · Entrega/ejecución: ${corta}`), 1, `🔴 ${quien}: las fechas del albarán · ${papel.slice(0, 400)}`);
  assert.equal(cuantas(papel, `Firmado el ${fecha}`), 1, `🔴 ${quien}: «Firmado el…» del albarán`);
}

test('SCRUM-2187 · 🔴 FICHA · España sin zona: firmas y envío a la hora de Madrid, en invierno y en verano', async () => {
  await laFichaDice(ES_SIN_ZONA, INVIERNO, INVIERNO.madrid, 'invierno');
  await laFichaDice(ES_SIN_ZONA, VERANO, VERANO.madrid, 'verano');
});

test('SCRUM-2187 · 🔴 PDF DEL PARTE · España sin zona: fecha y firmas a la hora de Madrid, en invierno y en verano', async () => {
  await elPdfDelParteDice(ES_SIN_ZONA, INVIERNO, INVIERNO.madrid, 'invierno');
  await elPdfDelParteDice(ES_SIN_ZONA, VERANO, VERANO.madrid, 'verano');
});

test('SCRUM-2187 · 🔴 PDF DEL ALBARÁN · España sin zona: el día de Madrid, en invierno y en verano', async () => {
  await elPdfDelAlbaranDice(ES_SIN_ZONA, INVIERNO, INVIERNO.madrid, 'invierno');
  await elPdfDelAlbaranDice(ES_SIN_ZONA, VERANO, VERANO.madrid, 'verano');
});

test('SCRUM-2187 · CONTROL · con Canarias guardada, o fuera de España, los tres sitios dicen lo de siempre', async () => {
  for (const [quien, negocio, cuando, esperado] of NO_CAMBIAN) {
    await laFichaDice(negocio, cuando, esperado, quien);
    await elPdfDelParteDice(negocio, cuando, esperado, quien);
    await elPdfDelAlbaranDice(negocio, cuando, esperado, quien);
  }
});

test('SCRUM-2187 · 🔴 TRAMOS · un «09:00» escrito a mano sale «09:00» en la ficha y en el PDF', async () => {
  for (const negocio of [ES_SIN_ZONA, { country: 'ES', timezone: 'Atlantic/Canary' }, { country: 'PT', timezone: null }]) {
    poner(negocio, INVIERNO.at, 'borrador');
    const alGuardar = (await pedir('post', '/:id/tramos', { de: '09:00', a: '10:15' })).tiempo.tramos;
    assert.deepEqual(alGuardar.map((t) => [t.inicioHora, t.finHora]), [['09:00', '10:15']], `🔴 al guardar · ${JSON.stringify(negocio)}`);
    const { tramos } = banco;
    poner(negocio, INVIERNO.at);
    banco.tramos = tramos;
    const enLaFicha = (await pedir('get', '/:id')).tiempo.tramos;
    assert.deepEqual(enLaFicha.map((t) => [t.inicioHora, t.finHora]), [['09:00', '10:15']], `🔴 en la ficha · ${JSON.stringify(negocio)}`);
    // El guion largo sale en la codificación del PDF: entre las dos horas se admite un solo carácter.
    assert.match(junto(textoDePdf(await pedir('get', '/:id/pdf'))), /09:00.10:15/, `🔴 en el PDF · ${JSON.stringify(negocio)}`);
  }
});

// SCRUM-2187c · «Sello temporal» del certificado de evidencias. El texto y la regla son los del presupuesto (SCRUM-1726).
const HUELLA = 'a1b2c3d4'.repeat(8);
async function elSelloDice(negocio, at, esperado, quien) {
  poner(negocio, at);
  const evidencia = { firmante: 'Ana Prueba', firmadoAt: at, canal: 'presencial', contentHash: HUELLA };
  banco.albaran.evidenciaFirma = evidencia;
  const { diskPath } = await moduloDeDist(ALBARAN).ensureAlbaranPdf(77, true);
  const papel = textoDePdf(diskPath);
  fs.rmSync(diskPath, { force: true });
  assert.equal(cuantas(papel, HUELLA), 1, `🔴 CIEGO o huella cambiada, ${quien}: ${papel.slice(-600)}`);
  assert.equal(cuantas(papel, esperado), 1, `🔴 ${quien}: el sello no dice «${esperado}» · ${papel.slice(-600)}`);
  assert.deepEqual(evidencia, { firmante: 'Ana Prueba', firmadoAt: at, canal: 'presencial', contentHash: HUELLA }, '🔴 pintar ha cambiado lo guardado');
}

test('SCRUM-2187c · 🔴 SELLO DEL ALBARÁN · España sin zona: la hora de Madrid, y lo dice; la huella, igual', async () => {
  await elSelloDice(ES_SIN_ZONA, INVIERNO.at, '24/12/2026, 00:30:00 (hora peninsular)', 'invierno');
  await elSelloDice(ES_SIN_ZONA, VERANO.at, '15/07/2026, 00:27:00 (hora peninsular)', 'verano');
});

test('SCRUM-2187c · CONTROL · con Canarias guardada o fuera de España, el sello sigue en la hora del servidor', async () => {
  const servidor = (at) => new Date(at).toLocaleString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' });
  for (const [quien, negocio, { at }] of NO_CAMBIAN) await elSelloDice(negocio, at, `${servidor(at)} (hora del servidor)`, quien);
});
