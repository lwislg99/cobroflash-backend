// SCRUM-1668b · «IVA (21 %)» entre Base y Total, en la página de firma y en el PDF del albarán.
// Decisión del fundador: SCRUM-1656 c.24117, punto 3. Y un albarán YA firmado sale como se firmó.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { inyectarBase, moduloDeDist, MERCHANT, CLIENTE } from './_envio-doblado.mjs';
import { textoDePdf, contiene } from './_pdf-texto.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'src/modules/jobs/domain/albaranIva.ts',
    de: "?.papelConIva === true",
    a: "?.papelConIva !== false",
    cae: 'SCRUM-1668b · un albarán firmado antes sale en el PDF como se firmó',
  },
  {
    fichero: 'src/modules/jobs/app/routes/albaranPublicVista.ts',
    de: "ivaPorTipoAlbaran(filas as AlbaranLinea[])",
    a: "[]",
    cae: 'SCRUM-1668b · la página pinta un renglón de IVA por tipo, entre Base y Total',
  },
];

const SERVICIO = '../dist/modules/jobs/domain/albaran.service.js';
const L = (precioUnitario, tipoIva, cantidad = 1) => ({ concepto: 'Mano de obra', cantidad, unidad: 'h', precioUnitario, tipoIva });
const UN_TIPO = [L(100.15, 21, 2)];
const VARIOS = [L(100, 10), L(200, 21), L(0.35, 21), L(50, 5.2)];

const base = {
  merchantId: MERCHANT, jobId: 77, version: 1, modoValoracion: 'VALORADO', ocultarPreciosEnDocumento: false,
  signatureUrl: null, firmadoAt: null, evidenciaFirma: null, firmadoPorNombre: null, firmadoPorCalidad: null, notas: null,
  docHeaderText: null, fechaEntrega: null, lugarEntrega: null, pdfUrl: null, invoiceId: null, customerName: 'Ana',
  customerLegalName: null, customerTaxId: null, customerEmail: null, customerPhone: null,
  fecha: new Date('2026-11-01T10:00:00Z'), createdAt: new Date('2026-11-01T10:00:00Z'), updatedAt: new Date('2026-11-01T10:00:00Z'),
};
const FIRMA = new Date('2026-11-02T10:00:00Z');
const sobre = (extra) => ({ v: 1, canal: 'remoto', firmadoAt: FIRMA.toISOString(), firmante: 'Ana', hashAlg: 'sha256', contentHash: 'ab'.repeat(32), ...extra });
const FILAS = new Map([
  { ...base, id: 301, numero: 'AL-1668B-1', estado: 'emitido', lineas: UN_TIPO },
  { ...base, id: 302, numero: 'AL-1668B-2', estado: 'emitido', lineas: VARIOS },
  { ...base, id: 303, numero: 'AL-1668B-3', estado: 'firmado', firmadoAt: FIRMA, evidenciaFirma: sobre(), lineas: UN_TIPO },
  { ...base, id: 304, numero: 'AL-1668B-4', estado: 'firmado', firmadoAt: FIRMA, evidenciaFirma: sobre({ papelConIva: true }), lineas: UN_TIPO },
  { ...base, id: 305, numero: 'AL-1668B-5', estado: 'firmado', firmadoAt: FIRMA, lineas: UN_TIPO }, // anterior al sobre
  { ...base, id: 306, numero: 'AL-1668B-6', estado: 'emitido', ocultarPreciosEnDocumento: true, lineas: UN_TIPO },
].map((a) => [a.id, a]));

inyectarBase({
  'albaran.findUnique': ({ where }) => ({ ...FILAS.get(where.id) }),
  'albaran.update': ({ where, data }) => ({ ...FILAS.get(where.id), ...data }),
  'job.findUnique': () => ({ id: 77, merchantId: MERCHANT, customerId: CLIENTE, titulo: 'Baño', direccion: null, quoteId: null }),
  'customer.findUnique': () => ({ id: CLIENTE, name: 'Ana', legalName: null, taxId: null }),
  'merchant.findUnique': () => ({ id: MERCHANT, name: 'Fontanería', legalName: null, taxId: null, address: null, logoUrl: null, whatsappPhone: null, timezone: 'Europe/Madrid' }),
}, [SERVICIO]);
const servicio = moduloDeDist(SERVICIO);
const { renderLineasAlbaran } = moduloDeDist('../dist/modules/jobs/app/routes/albaranPublicVista.js');

async function papel(id) {
  const { diskPath } = await servicio.ensureAlbaranPdf(id, true);
  try {
    const t = textoDePdf(diskPath);
    assert.ok(t.length > 200, `🔴 CIEGO: sólo ${t.length} caracteres del PDF`);
    return t;
  } finally { fs.rmSync(diskPath, { force: true }); }
}
// El lector de PDF no saca el signo «€» (la fuente lo codifica aparte): se compara el rótulo y la cifra.
const dice = (pdf, renglon) => contiene(pdf, renglon.replace(' €', ''));
const renglones = (html) => [...html.matchAll(/<p class="(?:base|iva|total)"[^>]*>([^<]*)<\/p>/g)].map((m) => m[1]);

test('SCRUM-1668b · la página pinta un renglón de IVA por tipo, entre Base y Total', () => {
  assert.deepEqual(renglones(renderLineasAlbaran(UN_TIPO, 'VALORADO')),
    ['Base: 200,30 €', 'IVA (21 %): 42,06 €', 'Total: 242,36 €']);
  assert.deepEqual(renglones(renderLineasAlbaran(VARIOS, 'VALORADO')),
    ['Base: 350,35 €', 'IVA (21 %): 42,07 €', 'IVA (10 %): 10,00 €', 'IVA (5,2 %): 2,60 €', 'Total: 405,02 €']);
});

test('SCRUM-1668b · los renglones suman EXACTAMENTE la cuota del total, céntimo a céntimo', () => {
  const muchos = Array.from({ length: 60 }, (_, i) => L(0.05 + i * 0.37, [21, 10, 4, 0][i % 4], 1 + (i % 3) / 2));
  const suma = servicio.ivaPorTipoAlbaran(muchos).reduce((s, x) => s + Math.round(x.cuota * 100), 0);
  assert.equal(suma, servicio.calcAlbaranTotales(muchos).cuotaCents);
  assert.ok(suma > 0, '🔴 CIEGO: fixture sin cuota');
});

test('SCRUM-1668b · el PDF sin firmar dice lo mismo que la página', async () => {
  const uno = await papel(301);
  assert.ok(dice(uno, 'IVA (21 %): 42,06 €'), '🔴 el PDF no lleva la línea de IVA');
  const varios = await papel(302);
  for (const r of renglones(renderLineasAlbaran(VARIOS, 'VALORADO'))) assert.ok(dice(varios, r), `🔴 el PDF no dice «${r}» y la página sí`);
});

test('SCRUM-1668b · un albarán firmado antes sale en el PDF como se firmó', async () => {
  for (const id of [303, 305]) {
    const t = await papel(id);
    assert.ok(dice(t, 'Base: 200,30 €') && dice(t, 'Total: 242,36 €'), '🔴 CIEGO: no salen los totales');
    assert.ok(!dice(t, 'IVA (21 %)'), `🔴 el albarán ${id} se firmó sin la línea de IVA y ahora la lleva`);
  }
  assert.ok(dice(await papel(304), 'IVA (21 %): 42,06 €'), '🔴 firmado CON la línea, la ha perdido');
});

test('SCRUM-1668b · tras un despliegue (fichero borrado del disco) el firmado se regenera SIN la línea', async () => {
  // El caso real: `pdfUrl` ya guardado, sin `force`, y el fichero que no está.
  const fila = FILAS.get(303);
  FILAS.set(303, { ...fila, pdfUrl: '/admin/albaranes/303/pdf' });
  const { diskPath } = await servicio.ensureAlbaranPdf(303, true);
  const antes = textoDePdf(diskPath);
  fs.rmSync(diskPath);
  const otra = await servicio.ensureAlbaranPdf(303);
  const despues = textoDePdf(otra.diskPath);
  fs.rmSync(otra.diskPath);
  assert.ok(dice(despues, 'Total: 242,36 €'), '🔴 CIEGO: no salen los totales');
  assert.ok(!dice(despues, 'IVA (21 %)'), '🔴 el regenerado enseña una línea que no estaba al firmar');
  assert.equal(despues, antes);
});

test('SCRUM-1668b · lo que se firma desde hoy lleva la marca, y el hash no la mira', async () => {
  const fila = FILAS.get(301);
  const firma = { canal: 'remoto', ip: null, ua: null, tokenId: null, firmadoAt: FIRMA, firmadoPorNombre: 'Ana', firmadoPorCalidad: null };
  const s = await servicio.buildFirmaEvidencia({ albaran: fila, ...firma });
  assert.equal(s.papelConIva, true);
  const hash = servicio.computeAlbaranContentHash({
    numero: fila.numero, fecha: fila.fecha, modoValoracion: fila.modoValoracion, lineas: fila.lineas, notas: null,
    ...s.contenidoCongelado, contenidoCongelado: s.contenidoCongelado, fechaEntrega: null, firmadoPorNombre: 'Ana', firmadoPorCalidad: null,
  }, s.v);
  assert.equal(s.contentHash, hash, '🔴 la marca ha entrado en el contenido sellado');
});

test('SCRUM-1668b · con los precios ocultos no asoma el IVA, ni en la página ni en el PDF', async () => {
  assert.ok(!/IVA \(/.test(renderLineasAlbaran(UN_TIPO, 'VALORADO', true)));
  assert.ok(!contiene(await papel(306), 'IVA (21'));
});
