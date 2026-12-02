// tests/scrum1797b-vista-previa-y-duplicar.test.mjs — SCRUM-1797 (mitad de pantalla, S2)
//
// Tres defectos de «Así lo verá el cliente» y de «Duplicar», medidos en SCRUM-1785 por J1:
//
//   ① la vista previa IGNORABA «Datos del cliente en el documento»: desmarcar «Nombre» o «Teléfono»
//     no cambiaba lo que se veía, aunque el PDF no los imprime (`docs/master/evidencias/scrum1785/
//     vista-previa.mjs`: 2 fugas);
//   ② «Duplicar» perdía esa elección: el detalle no la mandaba (1797a, S1) y el editor no la aplicaba;
//   ③ el rótulo del WhatsApp del negocio decía «WhatsApp <número>» en la vista previa y «WhatsApp de
//     <nombre>: <número>» en el PDF (1785b/1785c, firmado en SCRUM-1785 c.22281 y c.22328).
//
// Se EJECUTA el editor REAL en el banco de vistas. ② mide el VIAJE entero —detalle → «Duplicar» →
// editor → «Generar» → cuerpo del POST → `CreateQuoteSchema` real del servidor—, como `scrum1180`:
// un test que sólo mirara las casillas pasaría con el payload sin la clave.
// ⛔ Ningún número real: rango imposible `340…` (SCRUM-262).
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const { CreateQuoteSchema } = require(path.join(RAIZ, 'dist/core/validation/schemas.js'));

const CLIENTE = { id: 5, name: 'QA1797NOMBRE', phone: '34000179701', mobile: '34000179701', email: 'qa1797@correo.es', taxId: 'X1797000Z' };
const WA = '34000179799';
const respirar = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const texto = (n) => String(n.textContent || '');

function banco({ merchant = {}, detalle = null } = {}) {
  const posts = [];
  const red = {
    navigator: { userAgent: 'banco', language: 'es-ES', onLine: true, serviceWorker: { register: async () => ({}) } },
    fetch: async (url, opts) => {
      const u = String(url);
      const metodo = (opts && opts.method) || 'GET';
      let cuerpo = {};
      if (/\/admin\/customers/.test(u)) cuerpo = [CLIENTE];
      else if (/\/admin\/merchant$/.test(u)) cuerpo = { id: 1, defaultCurrency: 'EUR', clausulasPresupuesto: [], ...merchant };
      else if (/\/quote\/create/.test(u) && metodo === 'POST') { posts.push(JSON.parse(String(opts.body))); cuerpo = { id: 99, number: 'P-2026-0001', status: 'draft' }; }
      else if (detalle && /\/admin\/quotes\/\d+$/.test(u)) cuerpo = detalle;
      else if (/\/admin\/quotes\/\d+$/.test(u)) cuerpo = { id: 99, pdfUrl: '/pdf/99.pdf' };
      return { ok: true, status: 200, headers: { get: () => 'application/json' }, json: async () => cuerpo, text: async () => '' };
    },
  };
  const b = cargarDashboard(RAIZ, { red });
  b.ctx.appMerchantId = 1;
  const navegaciones = [];
  b.ctx.renderAppView = (vista, opciones) => { navegaciones.push({ vista, opciones }); };
  return { b, posts, navegaciones };
}

async function montar(opciones = {}, plantilla = { name: 'x', currency: 'EUR', lines: [{ concept: 'Bajante1797', qty: 1, price: 80 }] }) {
  const k = banco(opciones);
  const r = await pintarVista(k.b, 'renderQuotesView', plantilla);
  assert.equal(r.error, null, `SUELO: la vista no monta: ${r.error && r.error.message}`);
  await respirar();
  const sel = todos(r.contenedor).find((x) => x.tagName === 'SELECT' && x.name === 'customer_id');
  assert.ok(sel, 'SUELO: no hay selector de cliente');
  sel.value = String(CLIENTE.id);
  sel.disparar('change');
  await respirar();
  return { ...k, c: r.contenedor };
}

const bloque = (c, clase) => {
  const bl = todos(c).find((x) => String(x.className || '').split(/\s+/).includes(clase));
  return bl ? todos(bl).map(texto).join(' | ') : null;
};
function casilla(c, rotulo) {
  const lbl = todos(c).find((x) => x.tagName === 'LABEL' && todos(x).some((h) => texto(h).trim() === rotulo)
    && todos(x).some((h) => h.tagName === 'INPUT' && h.type === 'checkbox'));
  return lbl ? todos(lbl).find((h) => h.tagName === 'INPUT' && h.type === 'checkbox') : null;
}
const radio = (c, valor) => todos(c).find((x) => x.tagName === 'INPUT' && x.type === 'radio' && x.name === 'df-nombre' && x.value === valor);

// ═════════════════════════════════════════════════════════════════════════════════════════════

test('SCRUM-1797 · ① la vista previa obedece a «Nombre» y «Teléfono» (CONTROL: marcadas, los enseña)', async () => {
  const base = await montar();
  const t0 = bloque(base.c, 'preview-client-block');
  assert.ok(t0 && t0.includes(CLIENTE.name) && t0.includes(CLIENTE.phone), `SUELO: con todo marcado el bloque Cliente no lleva nombre y teléfono: ${t0}`);
  for (const [rotulo, valor, otro] of [['Nombre', CLIENTE.name, CLIENTE.phone], ['Teléfono', CLIENTE.phone, CLIENTE.name]]) {
    const m = await montar();
    const chk = casilla(m.c, rotulo);
    assert.ok(chk, `SUELO: no encuentro la casilla «${rotulo}»`);
    chk.checked = false;
    chk.disparar('change');
    await respirar();
    const t = bloque(m.c, 'preview-client-block');
    assert.equal(t.includes(valor), false, `🔴 «${rotulo}» desmarcado y la vista previa lo sigue enseñando: ${t}`);
    assert.ok(t.includes(otro), `🔴 desmarcar «${rotulo}» se ha llevado también lo demás: ${t}`);
  }
});

test('SCRUM-1797 · ② «Duplicar» conserva las casillas y el nombre, hasta el cuerpo que acepta el servidor', async () => {
  const docFields = { name: true, phone: false, taxId: false, email: true, usarRazonSocial: false };
  const detalle = {
    id: 12, number: 12, currency: 'EUR', paymentTerms: 'FULL_UPFRONT', discountGlobalAmount: null,
    lines: [{ concept: 'Cambio de grifo', qty: 1, price: 80, tax: 0.21 }],
    docHeaderText: null, docFooterText: null, clausulasExcluidas: [], docFields,
  };
  const dup = banco({ detalle });
  await dup.b.ctx.duplicateQuote(12);
  assert.equal(dup.navegaciones.length, 1, 'SUELO: «Duplicar» no ha abierto el editor');
  const plantilla = JSON.parse(JSON.stringify(dup.navegaciones[0].opciones.template));
  assert.deepEqual(plantilla.docFields, docFields, '🔴 «Duplicar» no copia la elección de datos del cliente');

  const m = await montar({}, plantilla);
  assert.deepEqual(['Nombre', 'Teléfono', 'NIF', 'Email'].map((r) => casilla(m.c, r).checked), [true, false, false, true],
    '🔴 la copia no sale con las casillas del original');
  assert.equal(radio(m.c, 'comercial').checked, true, '🔴 la copia no conserva «Nombre comercial»');
  assert.equal(bloque(m.c, 'preview-client-block').includes(CLIENTE.phone), false, '🔴 la vista previa de la copia enseña el teléfono quitado');

  const generar = todos(m.c).find((x) => x.tagName === 'BUTTON' && /^Generar/.test(texto(x)));
  assert.ok(generar, 'SUELO: la pantalla no tiene «Generar»');
  generar.disparar('click');
  await respirar(20);
  assert.equal(m.posts.length, 1, 'SUELO: «Generar» no ha llegado al POST /quote/create');
  assert.deepEqual(m.posts[0].docFields, docFields, '🔴 el presupuesto copiado se crea con otra elección');
  const leido = CreateQuoteSchema.safeParse(m.posts[0]);
  assert.ok(leido.success, `🔴 el servidor rechaza el cuerpo: ${leido.error && leido.error.message}`);
  assert.deepEqual(leido.data.docFields, docFields, '🔴 el esquema del servidor pierde la elección');
});

test('SCRUM-1797 · ② CONTROL: una copia de un presupuesto SIN elección (`null`) sale como siempre y no manda la clave', async () => {
  const m = await montar({}, { name: 'x', currency: 'EUR', lines: [{ concept: 'Cambio de grifo', qty: 1, price: 80 }], docFields: null });
  assert.deepEqual(['Nombre', 'Teléfono', 'NIF', 'Email'].map((r) => casilla(m.c, r).checked), [true, true, true, true]);
  assert.equal(radio(m.c, 'legal').checked, true);
  const generar = todos(m.c).find((x) => x.tagName === 'BUTTON' && /^Generar/.test(texto(x)));
  generar.disparar('click');
  await respirar(20);
  assert.equal(m.posts.length, 1, 'SUELO: no hubo POST');
  assert.equal(m.posts[0].docFields, undefined, '🔴 sin elección se escribe un objeto donde siempre se guardó NULL');
});

test('SCRUM-1797 · ③ el WhatsApp del negocio lleva el rótulo FIRMADO del PDF, en sus tres casos', async () => {
  const casos = [
    { merchant: { name: 'Fontanería Pepe', legalName: 'Pepe Servicios SL', whatsappPhone: WA }, espera: `WhatsApp de Fontanería Pepe: ${WA}` },
    { merchant: { name: '', legalName: 'Pepe Servicios SL', whatsappPhone: WA }, espera: `WhatsApp de Pepe Servicios SL: ${WA}` },
    { merchant: { name: '', legalName: '', whatsappPhone: WA }, espera: `WhatsApp ${WA}` },
  ];
  for (const k of casos) {
    const m = await montar({ merchant: k.merchant });
    const lineas = todos(m.c).filter((x) => String(x.className || '').split(/\s+/).includes('preview-merchant-line')).map(texto);
    const wa = lineas.filter((t) => t.includes(WA));
    assert.equal(wa.length, 1, `SUELO: esperaba UNA línea con el WhatsApp del negocio y hay ${wa.length}: ${JSON.stringify(lineas)}`);
    assert.equal(wa[0], k.espera, `🔴 nombre «${k.merchant.name}» / razón social «${k.merchant.legalName}»`);
  }
});
