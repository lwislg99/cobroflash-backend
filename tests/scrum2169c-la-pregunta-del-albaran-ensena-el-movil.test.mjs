// tests/scrum2169c-la-pregunta-del-albaran-ensena-el-movil.test.mjs — SCRUM-2169c
//
// 🔴 La pregunta de «Enviar para firmar» y «Enviar por WhatsApp» prometía «{nombre} · {móvil}» y en yaqu.app
// salía solo el nombre (SCRUM-2169 c.24600): el detalle del albarán no manda el número, y no debe (`scrum1302f`).
// La pantalla lo pide a la ficha del cliente AL PULSAR. Si no llega, la pregunta sale solo con el nombre.
//
// El banco: la pantalla de verdad, con el albarán tal como lo manda la ruta (sin número).
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const { canalDeWhatsApp } = await import('../dist/core/contacto/canalDeWhatsApp.js');
const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'public/dashboard/js/albaranDetailView.js',
    de: 'contacto: window.numeroDeWhatsApp(ficha), junto, donde: acts,',
    a: 'contacto: window.numeroDeWhatsApp(cli), junto, donde: acts,',
    cae: 'SCRUM-2169c · 🔴 con móvil y fijo, la pregunta enseña el número al que sale',
  },
  {
    fichero: 'public/dashboard/js/albaranDetailView.js',
    de: 'try { ficha = await apiRequest(`/admin/customers/${cli.id}`); } catch { ficha = null; }',
    a: 'ficha = await apiRequest(`/admin/customers/${cli.id}`);',
    cae: 'SCRUM-2169c · 🔴 si la ficha no se puede leer, pregunta solo con el nombre y se puede enviar',
  },
];

const MOVIL = '34000002169'; // rango imposible (SCRUM-262)
const FIJO = '34000002170';
const FICHA = '/admin/customers/1';
const ENVIO = '/admin/albaranes/77/enviar-para-firmar';
const ALBARAN = {
  id: 77, numero: 'AB-77', estado: 'emitido', fecha: '2026-09-30T08:00:00.000Z', lineas: [{ concepto: 'Tubo', cantidad: 2 }],
  modoValoracion: 'SIN_VALORAR', invoiceId: null, job: { id: 5 }, customer: { id: 1, name: 'Ana Ruiz', puedeRecibirWhatsApp: true },
};
const conNumero = (n) => `Vas a enviar el albarán para que lo firme por WhatsApp a Ana Ruiz · ${n}.`;
const SOLO_NOMBRE = 'Vas a enviar el albarán para que lo firme por WhatsApp a Ana Ruiz.';

const respirar = async (n = 40) => { for (let i = 0; i < n; i++) await new Promise((r) => setImmediate(r)); };
const con = (doc, marca) => todos(doc.body).find((n) => n.getAttribute && n.getAttribute(marca) != null) || null;

/** La ficha del albarán en pantalla. `cliente()` contesta `GET /admin/customers/1`. */
async function pantalla(cliente) {
  const pedidas = []; const envios = [];
  const b = cargarDashboard(RAIZ);
  b.ctx.apiRequest = async (u, o = {}) => {
    if (String(o.method || 'GET').toUpperCase() !== 'GET') { envios.push(String(u)); return { ok: true, sent: true, whatsapp: { sent: true } }; }
    pedidas.push(String(u));
    if (u === FICHA) return cliente();
    return /\/admin\/albaranes\/77$/.test(u) ? structuredClone(ALBARAN) : [];
  };
  b.ctx.appUserRole = 'tecnico';
  b.ctx.appModoEmision = 'fiscal';
  b.ctx.showToast = () => {};
  const r = await pintarVista(b, 'renderAlbaranDetailView', 77);
  assert.equal(r.error, null, `SUELO: el albarán no monta (${r.error && r.error.message})`);
  await respirar();
  const doc = b.ctx.document;
  const boton = todos(doc.body).find((n) => n.tagName === 'BUTTON' && n.dataset && n.dataset.accion === 'btnEnviarFirmar');
  assert.ok(boton, 'SUELO: «Enviar para firmar» no está en la pantalla');
  const pulsar = async (n) => {
    for (const f of n._oyentes.click) f.call(n, { type: 'click', target: n, currentTarget: n, preventDefault() {}, stopPropagation() {} });
    await respirar();
  };
  const frase = () => { const p = con(doc, 'data-confirmar-envio-frase'); return p && String(p.textContent); };
  return { boton, pulsar, frase, pedidas, envios, enviar: () => pulsar(con(doc, 'data-confirmar-envio-enviar')) };
}

async function ensena(numeros, esperado) {
  const p = await pantalla(async () => ({ id: 1, name: 'Ana Ruiz', ...numeros }));
  await p.pulsar(p.boton);
  assert.equal(p.frase(), esperado);
  assert.deepEqual(p.envios, [], '🔴 ha salido sin preguntar');
}

test('SCRUM-2169c · 🔴 con móvil y fijo, la pregunta enseña el número al que sale', async () => {
  const n = { phone: FIJO, mobile: MOVIL };
  await ensena(n, conNumero(canalDeWhatsApp(n)));
});

test('SCRUM-2169c · 🔴 con solo fijo, la pregunta enseña el fijo, que es al que sale', async () => {
  const n = { phone: FIJO, mobile: null };
  await ensena(n, conNumero(canalDeWhatsApp(n)));
});

test('SCRUM-2169c · sin ningún número, no se inventa ninguno', async () => {
  const n = { phone: null, mobile: null };
  assert.equal(canalDeWhatsApp(n), '');
  await ensena(n, SOLO_NOMBRE);
});

test('SCRUM-2169c · 🔴 la ficha del cliente se pide al pulsar, no al abrir el albarán', async () => {
  const p = await pantalla(async () => ({ id: 1, phone: FIJO, mobile: MOVIL }));
  assert.equal(p.pedidas.includes(FICHA), false, '🔴 abrir el albarán ya pide el número');
  await p.pulsar(p.boton);
  assert.equal(p.pedidas.filter((u) => u === FICHA).length, 1);
});

test('SCRUM-2169c · 🔴 si la ficha no se puede leer, pregunta solo con el nombre y se puede enviar', async () => {
  const p = await pantalla(async () => { throw Object.assign(new Error('not_found'), { status: 404 }); });
  await p.pulsar(p.boton);
  assert.equal(p.frase(), SOLO_NOMBRE);
  assert.deepEqual(p.envios, []);
  await p.enviar();
  assert.deepEqual(p.envios, [ENVIO]);
});

test('SCRUM-2169c · 🔴 mientras la ficha tarda no se envía nada, y al vencer el plazo pregunta con el nombre', async () => {
  let vencer;
  const p = await pantalla(() => new Promise((_, mal) => { vencer = mal; }));
  await p.pulsar(p.boton);
  assert.equal(p.frase(), null);
  assert.equal(p.boton.disabled, true, '🔴 el botón sigue vivo: un segundo toque lanza otra pregunta');
  assert.deepEqual(p.envios, []);
  assert.ok(vencer, '🔴 la pantalla no ha pedido la ficha');
  vencer(new Error('plazo')); // lo que hace `apiRequest` con un GET a los PLAZO_RED_MS
  await respirar();
  assert.equal(p.frase(), SOLO_NOMBRE);
  assert.equal(p.boton.disabled, false);
  assert.deepEqual(p.envios, []);
});
