// tests/scrum1794c-correo-con-lineas.test.mjs — SCRUM-1794c
//
// EL CORREO DE LA FACTURA LLEVA SUS LÍNEAS Y SU DESGLOSE, como la página de pago.
//
// Decisión en SCRUM-1794 c.22461: la tabla debajo del párrafo que ya hay, sin frase de introducción y
// sin ningún texto nuevo; sólo en facturas, nunca en un justificante (J-…). La tabla la da
// `detalleDeLaFactura` (J2, SCRUM-1794b), que devuelve CLASES; el correo no lee clases, así que
// `detalleParaCorreo` (emailLayout.ts) pone los estilos en línea.
//
// ── EL BANCO ─────────────────────────────────────────────────────────────────────────────────
// El de scrum1252g: se dobla la BASE, el PDF (`dist/lib/invoicing.js`) y la RED (`axios.post`). NO se
// dobla `sendInvoiceEmail`, ni `renderEmailLayout`, ni `detalleDeLaFactura`: se lee el HTML que
// llegaría a Resend. ⛔ Ni una clave real, ni un byte de red, ninguna base.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { dobleDeLaBase } from './_envio-doblado.mjs';
import { temporal } from './_temporal.mjs';

// ANTES de cargar `dist/`: `config` se congela al importarse.
process.env.RESEND_API_KEY = 're_test_1794c_no_sale';

const RAIZ = path.resolve(import.meta.dirname, '..');
const requiere = createRequire(import.meta.url);
const rutaDe = (r) => requiere.resolve(path.join(RAIZ, r));
const axios = requiere('axios'); // la instancia CJS: la MISMA que carga dist

// Mutaciones que este fichero tiene que tumbar (catálogo del meta-guard, SCRUM-1731). Cada campo, LITERAL.
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // El correo vuelve a salir sin la tabla.
    fichero: 'src/modules/messaging/domain/email.service.ts',
    de: 'en PDF.</p>${detalle}`,',
    a: 'en PDF.</p>`,',
    cae: 'SCRUM-1794c · ① el correo de una factura con 3 líneas lleva la tabla y el desglose, bajo el párrafo de siempre',
  },
  {
    // El justificante también lleva tabla (prohibido: c.22461).
    fichero: 'src/modules/messaging/domain/email.service.ts',
    de: "const detalle = isJust ? '' : lineasDelCorreo(inv);",
    a: 'const detalle = lineasDelCorreo(inv);',
    cae: 'SCRUM-1794c · ③ un justificante J-… sale exactamente como antes, aunque sus líneas cuadren',
  },
  {
    // J2 renombra una clase de su tabla: el correo la perdería en silencio.
    fichero: 'src/modules/billing/app/routes/detalleDeLaFactura.ts',
    de: '<div class="totals-row"><span>${esc(rotuloEnLaPagina(f.etiqueta))}',
    a: '<div class="fila-total"><span>${esc(rotuloEnLaPagina(f.etiqueta))}',
    cae: 'SCRUM-1794c · ④ cada etiqueta de `detalleDeLaFactura` tiene su estilo de correo (si J2 cambia una clase, esto cae)',
  },
  {
    // Un fallo al montar la tabla deja al cliente sin su factura.
    fichero: 'src/modules/messaging/domain/email.service.ts',
    de: "    return '';\n  }\n}",
    a: '    throw e;\n  }\n}',
    cae: 'SCRUM-1794c · ⑥ si la tabla no se puede montar, la factura sale igual, sin tabla',
  },
];

const DIR = temporal('yaqu-1794c-');
const PDF = path.join(DIR, 'f.pdf');
fs.writeFileSync(PDF, '%PDF-1.4\n%laboratorio 1794c\n');

const TRES = [
  { concept: 'Mano de obra fontanería', qty: 2, price: 45, tax: 0.21 },
  { concept: 'Grifo monomando', qty: 1, price: 60, tax: 0.21 },
  { concept: 'Desplazamiento', qty: 1, price: 15, tax: 0.21 },
];
const CUADRA = { total: 199.65, lines: TRES };

/** Manda el correo por el camino real y devuelve lo que llegaría a Resend. */
async function correoDe(numero, datos, toName) {
  const factura = { id: 7200, merchantId: 4243, customerId: 56, number: numero, status: 'issued', pdfUrl: '/x.pdf', ...datos };
  const doble = dobleDeLaBase({
    'invoice.findUnique': () => ({ ...factura }),
    // SCRUM-1915: sin el merchant, la puerta de envíos falla CERRADA y el correo no sale.
    'merchant.findUnique': () => ({ country: 'ES', flags: null }),
    'emailMessage.create': (a) => ({ id: 1, createdAt: new Date(), ...a.data }),
  });
  const fPrisma = rutaDe('dist/core/db/prisma.js');
  requiere.cache[fPrisma] = { id: fPrisma, filename: fPrisma, loaded: true, exports: { prisma: doble } };
  const fInv = rutaDe('dist/lib/invoicing.js');
  requiere.cache[fInv] = {
    id: fInv, filename: fInv, loaded: true,
    exports: { ensureInvoicePdf: async () => ({ diskPath: PDF, pdfUrl: '/x.pdf' }) },
  };
  const enviados = [];
  axios.post = async (url, cuerpo) => {
    if (!String(url).includes('api.resend.com')) throw new Error(`🔴 el banco no esperaba un POST a ${url}`);
    enviados.push(cuerpo);
    return { data: { id: `re_${enviados.length}` } };
  };
  for (const m of [
    'dist/core/config/env.js',
    'dist/modules/messaging/domain/registroDeEnvios.js',
    'dist/integrations/enviarCorreo.js',
    'dist/modules/messaging/domain/email.service.js',
  ]) { try { delete requiere.cache[rutaDe(m)]; } catch { /* aún no existe */ } }
  const { sendInvoiceEmail } = requiere(rutaDe('dist/modules/messaging/domain/email.service.js'));
  const r = await sendInvoiceEmail({ invoiceId: factura.id, toEmail: 'cliente@ejemplo.invalid', toName, prisma: doble });
  assert.ok(r?.ok, 'el envío tenía que salir por el doble de Resend');
  assert.equal(enviados.length, 1, '🔴 CIEGO: el doble de Resend no ha recibido el correo');
  return enviados[0];
}

/** El correo ENTERO de antes de este ticket: su cuerpo, LITERAL, en el layout de la casa. */
function correoDeSiempre(numero, docLabel, heading) {
  const { renderEmailLayout } = requiere(rutaDe('dist/modules/messaging/domain/emailLayout.js'));
  return renderEmailLayout({
    heading,
    bodyHtml: `<p style="margin:0 0 8px">Hola <strong>Ana Gil</strong>,</p>
<p style="margin:0">Te adjuntamos tu ${docLabel} <strong>${numero}</strong> en PDF.</p>`,
    footnote: 'Guárdalo para tus registros. Si tienes cualquier duda, responde a este correo.',
  });
}
const DE_FACTURA = (n) => correoDeSiempre(n, 'factura', 'Tu factura está lista');

/** El texto que se lee, sin etiquetas: lista de trozos no vacíos. */
const textos = (html) => html.split('<').map((t) => t.slice(t.indexOf('>') + 1).trim()).filter(Boolean);

/** Lo que el correo lleva DE MÁS respecto al de siempre. Exige que lo demás sea idéntico. */
function loAnadido(html, numero) {
  const base = DE_FACTURA(numero);
  const parrafo = `<strong>${numero}</strong> en PDF.</p>`;
  const corte = base.indexOf(parrafo) + parrafo.length;
  assert.ok(corte > parrafo.length, '🔴 CIEGO: no encuentro el párrafo de siempre');
  const cola = base.slice(corte);
  assert.ok(html.startsWith(base.slice(0, corte)), '🔴 ha cambiado algo ANTES de la tabla');
  assert.ok(html.endsWith(cola), '🔴 ha cambiado algo DESPUÉS de la tabla');
  return html.slice(corte, html.length - cola.length);
}

test('SCRUM-1794c · ① el correo de una factura con 3 líneas lleva la tabla y el desglose, bajo el párrafo de siempre', async () => {
  const c = await correoDe('F260001', CUADRA, 'Ana Gil');
  // La lista ENTERA: así también se ve que no entra ni una palabra que no diga ya la página de pago.
  assert.deepEqual(textos(loAnadido(c.html, 'F260001')), [
    'Concepto', 'Cant.', 'Importe',
    'Mano de obra fontanería', '2', '90,00\u00a0€',
    'Grifo monomando', '1', '60,00\u00a0€',
    'Desplazamiento', '1', '15,00\u00a0€',
    'Base imponible', '165,00\u00a0€',
    'IVA (21%)', '34,65\u00a0€',
    'Total', '199,65\u00a0€', // SCRUM-1794d: la única que la página de pago no lleva
  ]);
  assert.equal(c.subject, 'Tu factura F260001');
  assert.equal(c.attachments.length, 1, 'el PDF sigue viajando adjunto');
  assert.equal('text' in c, false, 'este correo no lleva parte de texto plano, ni antes ni ahora');
});

test('SCRUM-1794c · ② si no cuadra, o no tiene líneas, el correo sale exactamente como antes', async () => {
  const casos = {
    'no cuadra (199,65 contra 250)': { total: 250, lines: TRES },
    'lista vacía': { total: 199.65, lines: [] },
    'lines null': { total: 199.65, lines: null },
    'sin el campo': { total: 199.65 },
  };
  for (const [caso, datos] of Object.entries(casos)) {
    const c = await correoDe('F260002', datos, 'Ana Gil');
    assert.equal(c.html, DE_FACTURA('F260002'), `🔴 ${caso}: el correo ha cambiado`);
  }
});

test('SCRUM-1794c · ③ un justificante J-… sale exactamente como antes, aunque sus líneas cuadren', async () => {
  const c = await correoDe('J-2026-0001', CUADRA, 'Ana Gil');
  assert.equal(c.html, correoDeSiempre('J-2026-0001', 'justificante de cobro', 'Tu justificante de cobro está listo'));
});

test('SCRUM-1794c · ④ cada etiqueta de `detalleDeLaFactura` tiene su estilo de correo (si J2 cambia una clase, esto cae)', () => {
  const { detalleDeLaFactura } = requiere(rutaDe('dist/modules/billing/app/routes/detalleDeLaFactura.js'));
  const { detalleParaCorreo } = requiere(rutaDe('dist/modules/messaging/domain/emailLayout.js'));
  const deJ2 = detalleDeLaFactura(CUADRA, null, 'EUR');
  assert.ok(deJ2.includes('Grifo monomando'), '🔴 CIEGO: `detalleDeLaFactura` no ha dado tabla');
  const correo = detalleParaCorreo(deJ2);
  assert.notEqual(correo, '', '🔴 `detalleDeLaFactura` ha cambiado una etiqueta o una clase que '
    + '`detalleParaCorreo` no conoce: el correo saldría SIN tabla. Dale su estilo en emailLayout.ts.');
  assert.deepEqual(textos(correo), textos(deJ2), 'mismas palabras y en el mismo orden: sólo cambia el envoltorio');
  assert.equal(correo.includes('class='), false, 'en el correo no queda ninguna clase');
  const celdas = correo.split('<').filter((t) => t.startsWith('td') || t.startsWith('th '));
  assert.equal(celdas.length, 3 + 9 + 4, '3 de cabecera, 9 de líneas y 4 del desglose');
  for (const t of celdas) assert.ok(t.includes(' style="'), `🔴 celda sin estilo: <${t}`);

  // Y el fallo es CERRADO: lo que no conoce no sale a medio vestir.
  for (const raro of [
    deJ2.replace('lines-table', 'tabla-nueva'),
    deJ2.replaceAll('totals-row', 'fila-nueva'),
    deJ2.replace('<td', '<td class="num"'),
    deJ2.replace('</tr></thead>', '<th>IVA</th></tr></thead>'),
  ]) {
    assert.notEqual(raro, deJ2, '🔴 CIEGO: la variante no ha cambiado nada');
    assert.equal(detalleParaCorreo(raro), '', '🔴 una etiqueta desconocida ha salido sin estilo');
  }
});

test('SCRUM-1794c · ⑤ el concepto sale ESCAPADO: ni `<b>` ni comillas llegan crudos', async () => {
  const c = await correoDe('F260003', {
    total: 121,
    lines: [{ concept: `<b>Grifo</b> "1/2" d'aigua </td><div class="totals-row"> & más`, qty: 1, price: 100, tax: 0.21 }],
  }, 'Ana Gil');
  const tabla = loAnadido(c.html, 'F260003');
  assert.ok(tabla.includes('&lt;b&gt;Grifo&lt;/b&gt; &quot;1/2&quot; d&#39;aigua &lt;/td&gt;&lt;div class=&quot;totals-row&quot;&gt; &amp; más</td>'),
    `🔴 el concepto no ha salido escapado: ${tabla}`);
  assert.equal(tabla.includes('<b'), false);
});

test('SCRUM-1794c · ⑥ si la tabla no se puede montar, la factura sale igual, sin tabla', async () => {
  const lines = [null, ...TRES];
  const { detalleDeLaFactura } = requiere(rutaDe('dist/modules/billing/app/routes/detalleDeLaFactura.js'));
  assert.throws(() => detalleDeLaFactura({ total: 199.65, lines }, null, 'EUR'), '🔴 CIEGO: este dato ya no hace fallar a la función');
  const errorDeVerdad = console.error;
  const avisos = [];
  console.error = (...a) => avisos.push(a.join(' '));
  try {
    const c = await correoDe('F260004', { total: 199.65, lines }, 'Ana Gil');
    assert.equal(c.html, DE_FACTURA('F260004'));
  } finally { console.error = errorDeVerdad; }
  assert.equal(avisos.filter((a) => a.includes('7200')).length, 1, 'y queda dicho en el log, con el id de la factura');
});
