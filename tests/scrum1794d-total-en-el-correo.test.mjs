// tests/scrum1794d-total-en-el-correo.test.mjs — SCRUM-1794d
//
// El desglose del correo de la factura acaba en la fila «Total» (texto firmado: SCRUM-1794 c.24761), con el
// total de la factura. SOLO en el correo: la página de pago ya dice «Importe a pagar» arriba y no cambia.
// Se llama al `sendInvoiceEmail` real de `dist/`; la base, el PDF y Resend son dobles: no sale ningún correo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { dobleDeLaBase } from './_envio-doblado.mjs';
import { temporal } from './_temporal.mjs';

process.env.RESEND_API_KEY = 're_test_1794d_no_sale'; // ANTES de cargar `dist/`: `config` se congela al importarse.

const RAIZ = path.resolve(import.meta.dirname, '..');
const requiere = createRequire(import.meta.url);
const rutaDe = (r) => requiere.resolve(path.join(RAIZ, 'dist', `${r}.js`));
const axios = requiere('axios');

// Mutaciones que lee `scripts/meta-guard-mutaciones.mjs` por AST. Cada campo, LITERAL.
export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/messaging/domain/email.service.ts', de: 'detalleParaCorreo(conTotal(detalle, inv))', a: 'detalleParaCorreo(detalle)', cae: 'SCRUM-1794d · el desglose del correo acaba en «Total», con el total de la factura' },
  { fichero: 'src/modules/messaging/domain/email.service.ts', de: '  if (cierre < 0) return detalle;\n', a: '', cae: 'SCRUM-1794d · sin desglose no hay fila suelta' },
];

const PDF = path.join(temporal('yaqu-1794d-'), 'f.pdf');
fs.writeFileSync(PDF, '%PDF-1.4\n%laboratorio 1794d\n');
const LINEAS = [
  { concept: 'Mano de obra', qty: 2, price: 45, tax: 0.21 },
  { concept: 'Grifo', qty: 1, price: 75, tax: 0.1 },
];

async function correoDe(datos) {
  const factura = { id: 7300, merchantId: 4243, customerId: 56, number: 'F260001', status: 'issued', pdfUrl: '/x.pdf', ...datos };
  const doble = dobleDeLaBase({
    'invoice.findUnique': () => ({ ...factura }),
    'merchant.findUnique': () => ({ country: 'ES', flags: null }),
    'emailMessage.create': (a) => ({ id: 1, createdAt: new Date(), ...a.data }),
  });
  const poner = (r, exports) => { requiere.cache[rutaDe(r)] = { id: rutaDe(r), filename: rutaDe(r), loaded: true, exports }; };
  poner('core/db/prisma', { prisma: doble });
  poner('lib/invoicing', { ensureInvoicePdf: async () => ({ diskPath: PDF, pdfUrl: '/x.pdf' }) });
  const enviados = [];
  axios.post = async (url, cuerpo) => {
    if (!String(url).includes('api.resend.com')) throw new Error(`🔴 el banco no esperaba un POST a ${url}`);
    enviados.push(cuerpo);
    return { data: { id: 're_1' } };
  };
  for (const m of ['core/config/env', 'modules/messaging/domain/registroDeEnvios', 'integrations/enviarCorreo', 'modules/messaging/domain/email.service']) delete requiere.cache[rutaDe(m)];
  await requiere(rutaDe('modules/messaging/domain/email.service')).sendInvoiceEmail({ invoiceId: 7300, toEmail: 'cliente@ejemplo.invalid', toName: 'Ana Gil', prisma: doble });
  assert.equal(enviados.length, 1, '🔴 CIEGO: el doble de Resend no ha recibido el correo');
  return enviados[0].html;
}
const textos = (html) => html.split('<').map((t) => t.slice(t.indexOf('>') + 1).trim()).filter(Boolean);
/** Las filas desde «Base imponible» hasta el pie del correo, de dos en dos. */
function desglose(html) {
  const t = textos(html);
  const i = t.indexOf('Base imponible');
  assert.ok(i > 0, '🔴 CIEGO: el correo no lleva desglose');
  return t.slice(i, t.findIndex((x) => x.startsWith('Guárdalo para tus registros')));
}

test('SCRUM-1794d · el desglose del correo acaba en «Total», con el total de la factura', async () => {
  const html = await correoDe({ total: 191.4, lines: LINEAS });
  assert.deepEqual(desglose(html), [
    'Base imponible', '165,00\u00a0€', 'IVA (21%)', '18,90\u00a0€', 'IVA (10%)', '7,50\u00a0€', 'Total', '191,40\u00a0€',
  ]);
  assert.equal(html.includes('class='), false, 'la fila nueva también lleva su estilo en línea');
});

test('SCRUM-1794d · una rectificativa en negativo enseña su total en negativo', async () => {
  const d = desglose(await correoDe({ total: -121, type: 'R1', lines: [{ concept: 'Obra', qty: -1, price: 100, tax: 0.21 }] }));
  assert.deepEqual(d.slice(-2), ['Total', '-121,00\u00a0€']);
});

test('SCRUM-1794d · con retención de IRPF guardada, «Total» sigue siendo el total de la factura', async () => {
  const d = desglose(await correoDe({ total: 191.4, retencionIrpfImporte: 24.75, lines: LINEAS }));
  assert.deepEqual(d.slice(-2), ['Total', '191,40\u00a0€']);
});

test('SCRUM-1794d · sin desglose no hay fila suelta', async () => {
  for (const datos of [{ total: 250, lines: LINEAS }, { total: 191.4, lines: [] }, { total: 191.4, lines: null }]) {
    const t = textos(await correoDe(datos));
    assert.ok(t.includes('F260001'), '🔴 CIEGO: no es el correo de la factura');
    assert.equal(t.includes('Total'), false);
  }
});

test('SCRUM-1794d · la tabla de la página de pago no gana ninguna fila', () => {
  const { detalleDeLaFactura } = requiere(rutaDe('modules/billing/app/routes/detalleDeLaFactura'));
  const t = textos(detalleDeLaFactura({ total: 191.4, lines: LINEAS }, 191.4, 'EUR'));
  assert.ok(t.includes('Base imponible'), '🔴 CIEGO: sin tabla');
  assert.equal(t.includes('Total'), false);
});
