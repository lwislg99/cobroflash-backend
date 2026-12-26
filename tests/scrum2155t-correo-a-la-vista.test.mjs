// tests/scrum2155t-correo-a-la-vista.test.mjs — SCRUM-2155 y SCRUM-1558 (b), la mitad de pantalla
//
// La ficha del presupuesto recibía si salió por correo y no lo enseñaba: un correo rebotado no se veía
// en ninguna parte. De las filas de `email_messages` a lo que se lee: la función REAL del servidor
// resume los intentos y la vista REAL los pinta.
//
// La etiqueta lleva el día del reloj de quien mira, así que aquí se fija la zona: sin fijarla, los intentos de las 09:00Z
// caen en el día 20 al oeste (Midway) y la prueba medía la máquina. Se fija antes de cargar nada.
process.env.TZ = 'Europe/Madrid';

import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { bancoDePrisma } from './_banco-camino-real.mjs';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: "quote.ultimoCorreo.status === 'rebotado';", a: 'false;',
    cae: 'SCRUM-2155 · rebotado: la etiqueta y la frase firmada, y «Enviada» no se da por hecha' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: 'noLlego && quote.correoEnviado !== true && !porWhatsApp;', a: 'noLlego && !porWhatsApp;',
    cae: 'SCRUM-2155 · entregado y después rebotado: se avisa del último, y «Enviada» sigue hecha' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: '(quote.correoEnviado === true || trasEnviar || porWhatsApp)', a: '(trasEnviar || porWhatsApp)',
    cae: 'SCRUM-2155 · enviado por correo y aceptado desde la oficina: «Enviada» sale hecha' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: "if (reboto && !['accepted', 'rejected'].includes(st))", a: 'if (reboto)',
    cae: 'SCRUM-2155 · rebotado y ya aceptado o rechazado: queda la etiqueta, sin la frase' },
  { fichero: 'public/dashboard/js/api.js', de: "rebotado:                  { cls: 'wa-chip-failed',    glyph: '⚠',  label: 'Correo: No entregado' },", a: "rebotado:                  { cls: 'wa-chip-sent',      glyph: '✓',  label: 'Correo: Enviado' },",
    cae: 'SCRUM-2155 · rebotado: la etiqueta y la frase firmada, y «Enviada» no se da por hecha' },
  { fichero: 'public/dashboard/js/api.js', de: 'const d = ultimoCorreo.at ? new Date(ultimoCorreo.at) : null;', a: 'const d = null;',
    cae: 'SCRUM-2155 · rebotado: la etiqueta y la frase firmada, y «Enviada» no se da por hecha' },
];

// SCRUM-1558 c.22575, literal.
const REBOTE = 'El email no llegó: la dirección de tu cliente lo ha rechazado. Revisa su email o envíale el enlace por WhatsApp.';
const NO_CONSTA = 'No consta que lo hayas enviado desde YaQu.';

const textoDe = (n) => [n.textContent || '', ...(n.hijos || []).map(textoDe)].join(' ').replace(/\s+/g, ' ').trim();
const conClase = (nodos, c) => nodos.filter((n) => String(n.className || '').split(/\s+/).includes(c));

const PRESUPUESTO = Object.freeze({
  id: 1, number: 1, quoteNumber: 1, revision: 0, numeroConRevision: 'P1', revisiones: [], vigenteId: 1,
  status: 'sent', total: '326.70', currency: 'EUR', payToken: 'tok1',
  lines: [{ concept: 'Punto de luz', qty: 1, price: 270, tax: 0.21 }],
  createdAt: '2026-12-20T10:00:00.000Z', updatedAt: '2026-12-20T10:00:00.000Z',
  customer: { id: 3, name: 'Ana Ruiz', phone: '34000000001', email: 'ana@ejemplo.test', notes: null },
  merchant: { id: 7, name: 'QA 2155t', defaultCurrency: 'EUR' }, charge: null, invoices: [],
  decision: { acceptedAt: null, rejectedAt: null, decisionChannel: null, paymentTerms: 'FIFTY_FIFTY' },
  billingPlan: [], nextStage: null, hasCustomPlan: false, asignados: [], waDelivery: null, tags: null,
  internalNotes: null, signatureUrl: null, firmaConTrazo: false, albaranOrigen: { elegible: false, jobId: null },
});
const ACEPTADO_EN_OFICINA = { status: 'accepted', decision: { acceptedAt: '2026-12-23T10:00:00.000Z', rejectedAt: null, decisionChannel: 'backoffice', paymentTerms: 'FIFTY_FIFTY' } };

let correoDelPresupuesto;
before(async () => {
  // Antes del primer import: `dist/core/db/prisma.js` adopta este doble en vez de abrir una base.
  globalThis.prisma = bancoDePrisma();
  ({ correoDelPresupuesto } = await import('../dist/modules/quotes/domain/correoDelPresupuesto.js'));
});

/** Lo que manda el servidor tras estos intentos, en el orden en que ocurrieron (uno al día, desde el 21). */
async function trasIntentos(...estados) {
  const filas = estados.map((status, i) => ({ id: i + 1, status, createdAt: new Date(`2026-12-${21 + i}T09:00:00.000Z`) }));
  bancoDePrisma().programar({ emailMessage: { findMany: async () => [...filas].reverse() } });
  const { correoEnviado, ultimoCorreo } = await correoDelPresupuesto(7, 1);
  return JSON.parse(JSON.stringify({ correoEnviado, ultimoCorreo }));
}

async function ficha(cambios = {}) {
  const q = { ...PRESUPUESTO, ...cambios };
  const banco = cargarDashboard(RAIZ, { datos: (u) => (/\/admin\/quotes\/1$/.test(String(u)) ? q : []) });
  banco.ctx.appModoEmision = 'fiscal';
  banco.ctx.renderAppView = () => {};
  const r = await pintarVista(banco, 'renderQuoteDetailView', 1);
  assert.equal(r.error, null, `🔴 la ficha revienta: ${r.error && r.error.message}`);
  const nodos = todos(r.contenedor);
  const pasos = nodos.filter((n) => n.dataset && n.dataset.paso).map((n) => n.dataset.paso);
  assert.ok(pasos.length >= 3, '🔴 CIEGO: no veo los pasos.');
  // El banco guarda el marcado de las etiquetas en su caja: se lee de ahí.
  const etiquetas = nodos.map((n) => String(n.innerHTML || '')).filter((h) => h.startsWith('<span class="wa-chip '))
    .map((h) => h.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim());
  return {
    enviada: pasos[1], decidida: pasos[2],
    correo: etiquetas.filter((t) => t.includes('Correo:')).map((t) => t.replace(/^\S+\s/, '')),
    whatsapp: etiquetas.filter((t) => t.includes('WhatsApp:')).length,
    frases: conClase(nodos, 'detail-situacion').map(textoDe).join(' '),
  };
}

test('SCRUM-2155 · sin correo: la ficha queda como estaba', async () => {
  const sin = await trasIntentos();
  assert.deepEqual(sin, { correoEnviado: false, ultimoCorreo: null });
  const enviado = await ficha(sin);
  assert.deepEqual([enviado.correo, enviado.frases, enviado.enviada], [[], '', 'done']);
  const borrador = await ficha({ ...sin, status: 'draft' });
  assert.deepEqual([borrador.correo, borrador.frases, borrador.enviada], [[], NO_CONSTA, 'current']);
});

test('SCRUM-2155 · enviado: el correo aceptado dice «Enviado»; entregado o marcado como spam, «Entregado»', async () => {
  for (const [estado, etiqueta] of [
    ['aceptado_sin_confirmacion', 'Correo: Enviado · 21 dic'], ['aceptado_sin_identificador', 'Correo: Enviado · 21 dic'],
    ['entregado', 'Correo: Entregado · 21 dic'], ['reclamado', 'Correo: Entregado · 21 dic'],
  ]) {
    const f = await ficha(await trasIntentos(estado));
    assert.deepEqual([f.correo, f.frases, f.enviada], [[etiqueta], '', 'done'], estado);
  }
});

test('SCRUM-2155 · rebotado: la etiqueta y la frase firmada, y «Enviada» no se da por hecha', async () => {
  const f = await ficha(await trasIntentos('rebotado'));
  assert.deepEqual(f.correo, ['Correo: No entregado · 21 dic']);
  assert.equal(f.frases, REBOTE);
  assert.deepEqual([f.enviada, f.decidida], ['current', 'pending'], '🔴 al cliente no le ha llegado nada');
});

test('SCRUM-2155 · rebotado, pero el WhatsApp salió: «Enviada» sigue hecha', async () => {
  const f = await ficha({ ...(await trasIntentos('rebotado')), waDelivery: { status: 'delivered', at: '2026-12-22T10:00:00.000Z' } });
  assert.deepEqual([f.enviada, f.whatsapp, f.correo.length, f.frases], ['done', 1, 1, REBOTE]);
});

test('SCRUM-2155 · rebotado, pero el cliente contestó desde su enlace: «Enviada» sigue hecha', async () => {
  const f = await ficha({ ...ACEPTADO_EN_OFICINA, decision: { ...ACEPTADO_EN_OFICINA.decision, decisionChannel: 'whatsapp' }, ...(await trasIntentos('rebotado')) });
  assert.equal(f.enviada, 'done');
});

test('SCRUM-2155 · entregado y después rebotado: se avisa del último, y «Enviada» sigue hecha', async () => {
  const f = await ficha(await trasIntentos('entregado', 'rebotado'));
  assert.deepEqual([f.correo, f.frases, f.enviada], [['Correo: No entregado · 22 dic'], REBOTE, 'done']);
});

test('SCRUM-2155 · rebotado y después entregado: manda el último y no hay aviso', async () => {
  const f = await ficha(await trasIntentos('rebotado', 'entregado'));
  assert.deepEqual([f.correo, f.frases, f.enviada], [['Correo: Entregado · 22 dic'], '', 'done']);
});

test('SCRUM-2155 · rebotado y ya aceptado o rechazado: queda la etiqueta, sin la frase', async () => {
  const reb = await trasIntentos('rebotado');
  const aceptado = await ficha({ ...ACEPTADO_EN_OFICINA, ...reb });
  assert.deepEqual([aceptado.correo, aceptado.frases], [['Correo: No entregado · 21 dic'], ''], '🔴 aceptado');
  const rechazado = await ficha({ ...reb, status: 'rejected', decision: { ...PRESUPUESTO.decision, rejectedAt: '2026-12-23T10:00:00.000Z', decisionChannel: 'backoffice' } });
  assert.deepEqual([rechazado.correo, rechazado.frases], [['Correo: No entregado · 21 dic'], ''], '🔴 rechazado');
});
test('SCRUM-2155 · el envío falló: «No enviado», y el borrador sigue diciendo que no consta', async () => {
  const f = await ficha({ ...(await trasIntentos('fallo_envio')), status: 'draft' });
  assert.deepEqual([f.correo, f.frases, f.enviada], [['Correo: No enviado · 21 dic'], NO_CONSTA, 'current']);
});

test('SCRUM-2155 · borrador con un correo que salió o rebotó: no se dice que no consta', async () => {
  const salio = await ficha({ ...(await trasIntentos('entregado')), status: 'draft' });
  assert.deepEqual([salio.frases, salio.enviada], ['', 'done']);
  const reboto = await ficha({ ...(await trasIntentos('rebotado')), status: 'draft' });
  assert.deepEqual([reboto.frases, reboto.enviada], [REBOTE, 'current']);
});

test('SCRUM-2155 · enviado por correo y aceptado desde la oficina: «Enviada» sale hecha', async () => {
  const con = await ficha({ ...ACEPTADO_EN_OFICINA, ...(await trasIntentos('entregado')) });
  assert.equal(con.enviada, 'done');
  const sin = await ficha({ ...ACEPTADO_EN_OFICINA, ...(await trasIntentos()) });
  assert.equal(sin.enviada, 'pending', '🔴 aceptarlo en la oficina no demuestra que saliera');
});

test('SCRUM-2155 · un estado que la pantalla no conoce no se pinta como un envío', async () => {
  for (const status of ['otro_estado', 'toString', '']) {
    const f = await ficha({ correoEnviado: false, ultimoCorreo: { status, at: '2026-12-21T09:00:00.000Z' } });
    assert.deepEqual([f.correo, f.frases, f.enviada], [[], '', 'done'], status);
  }
});
