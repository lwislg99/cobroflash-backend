// tests/scrum1796-prefijo-en-el-presupuesto-rapido.test.mjs — SCRUM-1796
//
// EL PREFIJO APARTE, CON +34 PRESELECCIONADO, EN EL CLIENTE NUEVO DEL PRESUPUESTO RÁPIDO (Inicio)
//
// El campo `#qq-customer-phone` del modal rápido (`homeView.js`) era un `<input>` suelto con el
// placeholder «Teléfono WhatsApp (ej: 521XXXXXXXXXX)»: un ejemplo mexicano, con el prefijo DENTRO. El
// profesional español que tecleaba su 6XX XXX XXX daba de alta un cliente sin país. Ahora lleva el
// mismo selector que «Nuevo cliente» (SCRUM-578/590) y que el alta del comercio (SCRUM-1781b), con la
// pieza `telefonoConPrefijo` de `onboardingView.js`.
//
// Se EJECUTA, no se lee: el banco de vistas carga los scripts reales del panel en orden. Y lo que se
// compara no es una cadena escrita aquí, sino LO QUE GUARDA CLIENTES con el mismo prefijo y lo mismo
// tecleado (el patrón de `scrum1781b`): si cualquiera de las dos pantallas cambia de regla, cae.
//
// ⛔ Ningún número real: rango imposible `340…` (SCRUM-262, `_telefonos-prueba.mjs`).
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { cargarDashboard, pintarVista, todos, aceptarConfirmacionesDeEnvio } from './_banco-vistas.mjs';
import { telefonoDePrueba, tramoNacionalDePrueba } from '../scripts/_telefonos-prueba.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const vueltas = async (n = 60) => { for (let i = 0; i < n; i++) await new Promise((r) => setImmediate(r)); };
const respuesta = (status, cuerpo) => ({
  ok: status < 400, status,
  headers: { get: () => 'application/json' },
  json: async () => cuerpo, text: async () => JSON.stringify(cuerpo), blob: async () => ({}),
});

const NACIONAL = tramoNacionalDePrueba(10001796);
const COMPLETO = telefonoDePrueba(10001796); // '34' + NACIONAL

// España por defecto, el número pegado CON su prefijo (no se duplica) y otro país.
const CASOS = [
  { prefijo: '34', tecleado: NACIONAL },
  { prefijo: '34', tecleado: COMPLETO },
  { prefijo: '52', tecleado: NACIONAL },
];

// ─── Clientes (J2) · la referencia: lo que guarda «Nuevo cliente» en el teléfono ────────────────
async function loQueGuardaClientes({ prefijo, tecleado }) {
  const peticiones = [];
  const banco = cargarDashboard(RAIZ, {
    datos: (url, opciones) => {
      peticiones.push({ url: String(url || ''), opciones });
      return url && /\/admin\/customers$/.test(String(url)) ? { id: 1, name: 'Cliente' } : [];
    },
  });
  const r = await pintarVista(banco, 'renderCustomersView');
  assert.equal(r.error, null, `🔴 CIEGO: Clientes no montó: ${r.error && r.error.message}`);
  banco.ctx.altaClienteModal.abrirNuevo({});
  const nodos = todos(banco.ctx.document.body);
  const uno = (nombre) => {
    const n = nodos.filter((x) => x.name === nombre);
    assert.equal(n.length, 1, `🔴 CIEGO: esperaba UN control \`${nombre}\` en Clientes y hay ${n.length}`);
    return n[0];
  };
  uno('name').value = 'Reformas Ejemplo SL';
  uno('prefijoPais').value = prefijo;
  uno('phone').value = tecleado;
  const form = nodos.filter((n) => n.tagName === 'FORM' && (n._oyentes.submit || []).length);
  assert.equal(form.length, 1, '🔴 CIEGO: no encuentro el formulario de Clientes');
  form[0].disparar('submit');
  await vueltas(20);
  const alta = peticiones.find((p) => /\/admin\/customers$/.test(p.url) && p.opciones?.method === 'POST');
  assert.ok(alta, '🔴 CIEGO: Clientes no mandó el alta');
  return JSON.parse(alta.opciones.body).phone;
}

// ─── El presupuesto rápido ──────────────────────────────────────────────────────────────────────
function montarRapido(prefill) {
  const altas = [];
  const fetch = async (url, opts = {}) => {
    const metodo = String(opts.method || 'GET').toUpperCase();
    const u = String(url);
    if (metodo === 'GET') return respuesta(200, []);
    const cuerpo = opts.body ? JSON.parse(opts.body) : null;
    if (/\/admin\/customers$/.test(u)) { altas.push(cuerpo); return respuesta(201, { id: 901, name: cuerpo.name, phone: cuerpo.phone || null }); }
    if (/\/quote\/create$/.test(u)) return respuesta(201, { id: 501, status: 'draft' });
    if (/\/send-whatsapp$/.test(u)) return respuesta(200, { ok: true, sent: true });
    return respuesta(200, {});
  };
  const { ctx } = cargarDashboard(RAIZ, { red: { fetch } });
  // SCRUM-1907b · el WhatsApp espera a la confirmación con el destinatario; aquí se mide lo de DESPUÉS, así
  // que se da por aceptada con la pieza REAL (pinta, se lee y se pulsa «Enviar»). La confirmación la mide
  // `tests/scrum1907b-confirmaciones-de-envio.test.mjs`.
  aceptarConfirmacionesDeEnvio(ctx);
  ctx.appMerchantId = 46;
  ctx.renderAppView = () => {};
  ctx.showToast = () => {};
  const $ = (id) => ctx.document.getElementById(id);
  ctx.openQuickQuoteModal(prefill);
  assert.ok($('qq-send'), '🔴 CIEGO: el modal del presupuesto rápido no se pintó');
  const input = $('qq-customer-phone');
  assert.ok(input, '🔴 CIEGO: no hay campo de teléfono para el cliente nuevo');
  const fila = input._padre;
  assert.ok(fila && String(fila.className).split(/\s+/).includes('campo-telefono'),
    '🔴 el teléfono del presupuesto rápido no va en una fila .campo-telefono con su prefijo (como en Clientes)');
  const sels = fila.hijos.filter((n) => n.tagName === 'SELECT' && String(n.className).split(/\s+/).includes('prefijo-pais'));
  assert.equal(sels.length, 1, `🔴 esperaba UN selector .prefijo-pais junto al teléfono y hay ${sels.length}`);
  assert.ok(sels[0].hijos.length > 100, `🔴 CIEGO: el selector tiene ${sels[0].hijos.length} opciones; no es el de prefijosPais.js`);
  const guardar = async () => {
    const e = vm.runInContext('qqState', ctx);
    if (!prefill) { e.customerName = 'Cliente nuevo de pruebas'; e.customerId = null; }
    e.products = [{ concept: 'Punto de luz', qty: 1, price: 50 }];
    await ctx.submitQuickQuote();
    await vueltas();
    assert.equal(altas.length, 1, `🔴 CIEGO: el presupuesto rápido dio ${altas.length} altas de cliente`);
    return altas[0];
  };
  return { input, sel: sels[0], guardar };
}

// ═════════════════════════════════════════════════════════════════════════════════════════════

test('SCRUM-1796 · ① el cliente nuevo del rápido abre con el prefijo aparte, en +34, y sin el ejemplo mexicano', () => {
  const r = montarRapido();
  assert.equal(r.sel.value, '34', '🔴 el presupuesto rápido no abre con +34 preseleccionado');
  assert.equal(r.input.value, '');
  // El placeholder ya no enseña el prefijo DENTRO del número, y menos el de otro país. Se lee como
  // ATRIBUTO: el banco guarda los del `innerHTML` en `_attrs`, no en la propiedad.
  const ph = r.input.getAttribute('placeholder');
  assert.ok(ph, '🔴 CIEGO: el campo no tiene placeholder que leer (sin él, «no da ejemplo» no diría nada)');
  assert.doesNotMatch(ph, /\d|X{3}/, `🔴 el placeholder sigue dando un ejemplo con prefijo: «${ph}»`);
  assert.equal(ph, 'Teléfono WhatsApp');
});

test('SCRUM-1796 · ② el alta del cliente guarda EXACTAMENTE lo que guarda Clientes', async () => {
  let medidos = 0;
  for (const c of CASOS) {
    const ref = await loQueGuardaClientes(c);
    assert.ok(ref && /^\d+$/.test(ref), `🔴 CIEGO: Clientes guardó «${ref}»`);
    const r = montarRapido();
    r.sel.value = c.prefijo;
    r.input.value = c.tecleado;
    const alta = await r.guardar();
    assert.equal(alta.phone, ref, `🔴 rápido con +${c.prefijo} y «${c.tecleado}»: guarda «${alta.phone}», Clientes «${ref}»`);
    medidos++;
  }
  assert.equal(medidos, CASOS.length);
});

test('SCRUM-1796 · ③ lo que llega del alta del comercio se reparte y, sin tocar nada, se guarda IGUAL', async () => {
  for (const g of [COMPLETO, '52' + NACIONAL]) {
    const r = montarRapido({ customerName: 'Cliente del alta', customerPhone: g, line: { concept: 'Punto de luz', price: 50 } });
    const esperado = g.startsWith('52') ? '52' : '34';
    assert.equal(r.sel.value, esperado, `🔴 «${g}» se abre con +${r.sel.value}, no con +${esperado}`);
    assert.equal(r.input.value, g.slice(esperado.length), `🔴 «${g}» no se reparte: el campo enseña «${r.input.value}»`);
    const alta = await r.guardar();
    assert.equal(alta.phone, g, `🔴 guardar sin tocar nada ha cambiado «${g}» por «${alta.phone}»`);
  }
});

test('SCRUM-1796 · ④ CONTROL (SCRUM-1198): sin teléfono, `phone` sigue sin viajar aunque haya prefijo', async () => {
  const r = montarRapido();
  r.input.value = '';
  const alta = await r.guardar();
  assert.deepEqual(alta, { name: 'Cliente nuevo de pruebas' }, '🔴 sin número, el alta lleva un `phone` (el prefijo solo no es un teléfono)');
});
