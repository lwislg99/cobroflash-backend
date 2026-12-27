// SCRUM-1444l · EL PIE DEL PDF DEL ALBARÁN dice «Presupuesto nº 12.1» si el trabajo sale de esa revisión: es el número
// del papel que aceptó el cliente. Sin revisión, igual que siempre. Y el PDF se REGENERA cuando falta en disco (cada
// despliegue): un albarán firmado antes sale como se firmó, y el firmado desde hoy lleva la marca en su sobre.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { inyectarBase, moduloDeDist, MERCHANT, CLIENTE } from './_envio-doblado.mjs';
import { textoDePdf, contiene } from './_pdf-texto.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/jobs/domain/albaran.service.ts', de: 'select: { id: true, quoteNumber: true, revision: true },', a: 'select: { id: true, quoteNumber: true },', cae: 'SCRUM-1444l · sin firmar, el pie dice la revisión del presupuesto' },
  { fichero: 'src/modules/jobs/domain/albaran.service.ts', de: 'papelConRevision(albaran) ? numeroQueImprimeElPapel(quoteOrigen) : null', a: 'numeroQueImprimeElPapel(quoteOrigen)', cae: 'SCRUM-1444l · un albarán firmado antes se regenera como se firmó' },
  { fichero: 'src/modules/jobs/domain/albaran.service.ts', de: '    papelConRevision: true, // SCRUM-1444l', a: '    // SCRUM-1444l', cae: 'SCRUM-1444l · lo firmado desde hoy conserva la revisión, y el hash no mira la marca' },
  { fichero: 'src/modules/jobs/domain/albaranPrecios.ts', de: '?.papelConRevision === true', a: '?.papelConRevision !== false', cae: 'SCRUM-1444l · un albarán firmado antes se regenera como se firmó' },
  { fichero: 'src/modules/jobs/domain/albaranPrecios.ts', de: 'quote.numeroDelPapel ?? n', a: 'n', cae: 'SCRUM-1444l · sin firmar, el pie dice la revisión del presupuesto' },
];

const SERVICIO = '../dist/modules/jobs/domain/albaran.service.js';
const FIRMA = new Date('2026-11-02T10:00:00Z');
const BASE = {
  id: 401, numero: 'AL-1444L-1', merchantId: MERCHANT, jobId: 77, version: 1, estado: 'emitido', modoValoracion: 'SIN_VALORAR',
  ocultarPreciosEnDocumento: false, signatureUrl: null, firmadoAt: null, evidenciaFirma: null, firmadoPorNombre: null, firmadoPorCalidad: null,
  notas: null, docHeaderText: null, fechaEntrega: null, lugarEntrega: null, pdfUrl: null, invoiceId: null, customerName: 'Ana',
  customerLegalName: null, customerTaxId: null, customerEmail: null, customerPhone: null, lineas: [{ concepto: 'Mano de obra', cantidad: 1, unidad: 'h' }],
  fecha: new Date('2026-11-01T10:00:00Z'), createdAt: new Date('2026-11-01T10:00:00Z'), updatedAt: new Date('2026-11-01T10:00:00Z'),
};
const SOBRE = { v: 1, canal: 'remoto', firmadoAt: FIRMA.toISOString(), firmante: 'Ana', hashAlg: 'sha256', contentHash: 'ab'.repeat(32) };
const elegir = (fila, select) => (select ? Object.fromEntries(Object.keys(select).filter((k) => select[k]).map((k) => [k, fila[k]])) : { ...fila });

let fila; let quote;
inyectarBase({
  'albaran.findUnique': () => ({ ...fila }),
  'albaran.update': ({ data }) => { fila = { ...fila, ...data }; return { ...fila }; },
  'job.findUnique': ({ select } = {}) => elegir({ id: 77, merchantId: MERCHANT, customerId: CLIENTE, titulo: 'Baño', direccion: null, quoteId: quote ? quote.id : null }, select),
  'quote.findFirst': ({ select }) => (quote ? elegir(quote, select) : null),
  'customer.findUnique': () => ({ id: CLIENTE, name: 'Ana', legalName: null, taxId: null }),
  'merchant.findUnique': () => ({ id: MERCHANT, name: 'Fontanería', legalName: null, taxId: null, address: null, logoUrl: null, whatsappPhone: null, timezone: 'Europe/Madrid' }),
}, [SERVICIO]);
const servicio = moduloDeDist(SERVICIO);

/** El texto del papel de ese albarán, tal cual sale después de un despliegue: `pdfUrl` guardado y el fichero que no está. */
async function papel(albaran, delPresupuesto) {
  fila = { ...BASE, ...albaran, pdfUrl: '/admin/albaranes/401/pdf' };
  quote = delPresupuesto && { id: 900, merchantId: MERCHANT, quoteNumber: 12, revision: 0, ...delPresupuesto };
  const { diskPath } = await servicio.ensureAlbaranPdf(401);
  try {
    const t = textoDePdf(diskPath);
    assert.ok(contiene(t, 'Mano de obra'), '🔴 CIEGO: no se lee el PDF');
    return t;
  } finally { fs.rmSync(diskPath, { force: true }); }
}
const pie = (t) => /Presupuesto\s*nº\s*([\d.]+)/.exec(t)?.[1] ?? null;

test('SCRUM-1444l · control: sin revisión, el pie es el de siempre', async () => {
  assert.equal(pie(await papel({}, {})), '12');
  assert.equal(pie(await papel({}, { quoteNumber: null })), '900');
  assert.equal(pie(await papel({}, null)), null);
});

test('SCRUM-1444l · sin firmar, el pie dice la revisión del presupuesto', async () => {
  assert.equal(pie(await papel({}, { revision: 1 })), '12.1');
});

test('SCRUM-1444l · un albarán firmado antes se regenera como se firmó', async () => {
  const firmado = { estado: 'firmado', firmadoAt: FIRMA };
  assert.equal(pie(await papel({ ...firmado, evidenciaFirma: SOBRE }, { revision: 1 })), '12');
  assert.equal(pie(await papel(firmado, { revision: 1 })), '12'); // anterior al sobre
});

test('SCRUM-1444l · lo firmado desde hoy conserva la revisión, y el hash no mira la marca', async () => {
  quote = null;
  const sobre = await servicio.buildFirmaEvidencia({
    albaran: BASE, canal: 'remoto', ip: null, ua: null, tokenId: null, firmadoAt: FIRMA, firmadoPorNombre: 'Ana', firmadoPorCalidad: null,
  });
  assert.equal(pie(await papel({ estado: 'firmado', firmadoAt: FIRMA, evidenciaFirma: sobre }, { revision: 1 })), '12.1');
  const c = sobre.contenidoCongelado;
  const hash = servicio.computeAlbaranContentHash({ ...BASE, ...c, contenidoCongelado: c, firmadoPorNombre: 'Ana' }, sobre.v);
  assert.equal(sobre.contentHash, hash, '🔴 la marca ha entrado en el contenido sellado');
});
