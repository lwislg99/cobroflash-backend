// Genera UN papel con UNA imagen y dice cómo ha quedado (SCRUM-2196). Lo lanza `scrum2196-*` en otro proceso.
// Uso: node tests/_pdf-en-proceso-aparte.mjs <presupuesto|factura|albarán|parte> <logo|firma|foto> <imagen>
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { imagenes } from './_imagenes-de-prueba.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const imp = (p) => import(pathToFileURL(path.join(RAIZ, 'dist', p)).href);
const [, , papel, sitio, cual] = process.argv;
const bytes = imagenes.sanas[cual] ?? imagenes.ilegibles[cual];
if (!bytes) throw new Error(`no conozco la imagen «${cual}»`);
const uri = `data:image/png;base64,${bytes.toString('base64')}`;
const logoUrl = sitio === 'logo' ? uri : null;
const firma = sitio === 'firma' ? uri : null;
const AT = new Date('2026-12-01T10:00:00.000Z');

async function delDisco(r) { const b = fs.readFileSync(r.outPath); fs.rmSync(r.outPath, { force: true }); return b; }

const papeles = {
  presupuesto: async () => delDisco(await (await imp('modules/invoicing/infra/pdf/pdf.service.js')).generateQuotePdf({
    quoteId: 921960000 + (process.pid % 10000), quoteNumber: 1, revision: 0, merchant: { name: 'Taller', logoUrl }, customer: { name: 'Ana' },
    currency: 'EUR', total: '121', lines: [{ concept: 'Grifo', qty: 1, price: 100, tax: 0.21 }], country: 'ES', signatureData: firma, signedAt: firma ? AT : null,
  })),
  factura: async () => delDisco(await (await imp('modules/invoicing/infra/pdf/pdf.service.js')).generateInvoicePdf({
    merchantId: 9901, number: `F-2196-${process.pid}`, type: 'F1', merchant: { name: 'Taller', logoUrl }, customer: { name: 'Ana' }, currency: 'EUR', total: '121',
    qrData: '', // sin QR: la única imagen que puede llevar es el logo
    createdAt: AT, zona: 'Europe/Madrid', lines: [{ concept: 'Grifo', qty: 1, price: 100, tax: 0.21 }], docFooterText: null, dueDate: null, payMethods: null,
  })),
  'albarán': async () => delDisco(await (await imp('modules/jobs/infra/albaranPdf.service.js')).generateAlbaranPdf({
    signatureData: firma, firmadoAt: firma ? AT : null, merchantId: 9901, numero: `ALB-2196-${process.pid}`, fecha: AT, emisionAt: AT, version: 1, modoValoracion: 'SIN_VALORAR',
    merchant: { address: 'C/ Test 1', logoUrl, whatsappPhone: null }, customer: { taxId: 'B00000000' },
    merchantName: 'Taller', merchantLegalName: 'Taller SL', merchantTaxId: 'B11111111', customerName: 'Ana',
    lineas: [{ concepto: 'Revisión', cantidad: 1, unidad: 'ud' }], firmadoPorNombre: 'Ana', firmadoPorCalidad: null,
  })),
  parte: async () => (await imp('modules/jobs/infra/partePdf.service.js')).generatePartePdf({
    numero: 'P-1', titulo: null, fecha: AT, estado: 'firmado', zona: 'Europe/Madrid', emisor: { nombre: 'Taller', nif: null, direccion: null, telefono: null, logoUrl },
    cliente: { nombre: 'Ana', nif: null }, obra: null, referencia: null, tipo: null, tecnicos: [], entrada: null, salida: null,
    desplazamientos: null, kilometros: null, lineas: [], notas: null, tiempo: null,
    fotos: sitio === 'foto' ? [{ data: bytes, texto: null, createdAt: AT }] : [],
    firmas: { cliente: firma ? { trazo: firma, nombre: 'Ana', calidad: null, fecha: '1 de diciembre de 2026', hora: '11:00', at: AT.toISOString() } : null, tecnico: null },
    contenidoHash: null,
  }),
};
const b = await papeles[papel]();
await new Promise((r) => setTimeout(r, 200)); // lo que fuese a fallar después, que falle aquí
console.log('RESULTADO ' + JSON.stringify({ pdf: b.subarray(0, 5).toString() === '%PDF-' && b.includes('%%EOF'), imagenes: (b.toString('latin1').match(/\/Subtype \/Image\b/g) || []).length }));
