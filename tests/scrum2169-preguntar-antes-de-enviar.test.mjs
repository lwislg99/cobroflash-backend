// SCRUM-2169 · LOS CUATRO ENVÍOS QUE SALÍAN AL PRIMER TOQUE PREGUNTAN ANTES.
//
// Los dos envíos de la ficha del albarán, «Cobrar el resto» en la lista de Trabajos (que además CREA la factura:
// no se edita ni se borra) y «Enviar de nuevo» en Cobros. En cada uno: pulsar no manda nada y enseña a quién va;
// «Cancelar» tampoco; solo «Enviar» hace UN envío. La red es falsa: aquí no sale ningún mensaje.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos, verTodosLosTrabajos } from './_banco-vistas.mjs';
import { telefonoDePrueba } from '../scripts/_telefonos-prueba.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const FIJO = telefonoDePrueba(1);
const MOVIL = telefonoDePrueba(2);
const RESTO = 'Esto genera la factura de lo que queda por cobrar. Una factura generada no se puede editar ni borrar.';
const SIGUIENTE = 'Esto genera la factura del siguiente cobro. Una factura generada no se puede editar ni borrar.';

/** Las mutaciones que tumban este test (contrato de `scripts/meta-guard-mutaciones.mjs`). */
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'public/dashboard/js/jobsView.js',
    de: "      if (!confirmado) return;\n      const rotulo = b.textContent;\n",
    a: "      const rotulo = b.textContent;\n",
    cae: 'SCRUM-2169 · 🔴 LISTA DE TRABAJOS · «Cobrar el resto»: avisa de la factura y a quién va; Cancelar = 0; Enviar = 1',
  },
  {
    // Decir que es TODO lo pendiente cuando la ruta factura solo el siguiente tramo.
    fichero: 'public/dashboard/js/confirmarEnvio.js',
    de: '  return esTodoLoPendiente ? COBRO_TEXTOS.resto : COBRO_TEXTOS.siguiente;',
    a: '  return COBRO_TEXTOS.resto;',
    cae: 'SCRUM-2169 · 🔴 «lo que queda por cobrar» solo se dice si el siguiente tramo ES todo lo pendiente',
  },
  {
    fichero: 'public/dashboard/js/cobrosView.js',
    de: "que: fallo.clase === 'justificante' ? 'justificante' : 'factura',",
    a: "que: 'factura',",
    cae: 'SCRUM-2169 · 🔴 COBROS · un justificante se pregunta como justificante, nunca como factura',
  },
  {
    fichero: 'public/dashboard/js/albaranDetailView.js',
    de: "if (!await confirmarA('albaranAFirmar', ev.currentTarget)) return;",
    a: '',
    cae: 'SCRUM-2169 · 🔴 ALBARÁN · «enviar para firmar»: enseña a quién va; Cancelar = 0; Enviar = 1',
  },
  {
    fichero: 'public/dashboard/js/albaranDetailView.js',
    de: "if (!await confirmarA('albaran', ev.currentTarget)) return;",
    a: '',
    cae: 'SCRUM-2169 · 🔴 ALBARÁN · «enviar por WhatsApp»: enseña a quién va; Cancelar = 0; Enviar = 1',
  },
];

const respirar = async (n = 40) => { for (let i = 0; i < n; i++) await new Promise((r) => setImmediate(r)); };
const attr = (n, a) => (n && n.getAttribute ? n.getAttribute(a) : null);
const cajaDe = (doc) => todos(doc.body).find((x) => attr(x, 'data-confirmar-envio') !== null) || null;
const lineas = (caja) => todos(caja).filter((n) => n.tagName === 'P').map((n) => String(n.textContent));
const boton = (caja, marca) => todos(caja).find((x) => attr(x, marca) !== null);
/** Pulsa como el navegador: con `currentTarget`, y sin esperar a que el oyente termine (se queda preguntando). */
const pulsar = async (n) => {
  for (const f of (n._oyentes && n._oyentes.click) || []) f.call(n, { type: 'click', target: n, currentTarget: n, preventDefault() {}, stopPropagation() {} });
  await respirar();
};

/** El dashboard con la red contada: `lee(url)` contesta los GET y `envios` apunta cada POST. */
function banco(lee) {
  const envios = [];
  const b = cargarDashboard(RAIZ);
  b.ctx.apiRequest = async (u, o = {}) => {
    if (String(o.method || 'GET').toUpperCase() !== 'GET') { envios.push(String(u)); return { ok: true, sent: true, amount: 100, currency: 'EUR', whatsapp: { sent: true } }; }
    return lee(String(u));
  };
  b.ctx.appUserRole = 'admin';
  b.ctx.appModoEmision = 'fiscal';
  b.ctx.showToast = () => {};
  return { b, envios };
}

/** El viaje entero de un botón: pulsar, cancelar, pulsar otra vez y enviar. `buscar` lo vuelve a encontrar. */
async function viaje({ b, envios }, buscar, frases, ruta) {
  const origen = buscar();
  assert.ok(origen, 'SUELO: el botón no está en la pantalla');
  await pulsar(origen);
  assert.deepEqual(envios, [], '🔴 ha salido al primer toque');
  assert.deepEqual(lineas(cajaDe(b.ctx.document)), frases);
  await pulsar(boton(cajaDe(b.ctx.document), 'data-confirmar-envio-cancelar'));
  assert.deepEqual(envios, [], '🔴 «Cancelar» ha enviado');
  assert.equal(cajaDe(b.ctx.document), null, 'la pregunta se cierra');
  assert.ok(!origen.disabled, '🔴 tras cancelar, el botón se queda muerto');
  await pulsar(buscar());
  await pulsar(boton(cajaDe(b.ctx.document), 'data-confirmar-envio-enviar'));
  assert.deepEqual(envios, [ruta], '🔴 «Enviar» no ha hecho UN envío por la ruta de siempre');
}

// ── «Cobrar el resto» ────────────────────────────────────────────────────────────────────────
const TRABAJO = {
  id: 42, status: 'terminado', createdAt: '2026-09-01T09:00:00Z', titulo: 'Reparación caldera', scheduledAt: '2026-09-02T09:00:00Z',
  customer: { id: 5, name: 'Ana Ruiz', phone: FIJO, mobile: MOVIL }, asignados: [], tecnicos: [], operario: null, albaranes: [], partes: [],
  gastos: [], notes: null, quote: { currency: 'EUR', total: 500 }, direccion: null, invoices: [], totalAceptado: 500, totalCobrado: 0,
  remaining: { amount: 100, currency: 'EUR' }, pendingStagesCount: 1, nextStage: { label: 'Final', amount: 100, currency: 'EUR' }, hasCustomPlan: false,
};
const A_ANA = `Vas a enviar la petición de cobro por WhatsApp a Ana Ruiz · ${MOVIL}.`;

async function lista() {
  const t = banco((u) => (/\/admin\/jobs$/.test(u) ? [structuredClone(TRABAJO)] : /\/admin\/team/.test(u) ? [] : {}));
  const r = await pintarVista(t.b, 'renderJobsView');
  assert.equal(r.error, null, `SUELO: la lista no monta (${r.error && r.error.message})`);
  await respirar();
  verTodosLosTrabajos(r.contenedor);
  return { t, buscar: () => todos(r.contenedor).find((n) => n.tagName === 'BUTTON' && /Cobrar el resto/.test(String(n.textContent))) };
}

test('SCRUM-2169 · 🔴 LISTA DE TRABAJOS · «Cobrar el resto»: avisa de la factura y a quién va; Cancelar = 0; Enviar = 1', async () => {
  const { t, buscar } = await lista();
  await viaje(t, buscar, [RESTO, A_ANA], '/admin/jobs/42/collect-rest');
});

test('SCRUM-2169 · 🔴 LISTA DE TRABAJOS · tocar la pregunta no abre el trabajo', async () => {
  const { t, buscar } = await lista();
  await pulsar(buscar());
  const caja = cajaDe(t.b.ctx.document);
  assert.ok(caja, 'SUELO: no hay pregunta');
  assert.notEqual(attr(caja, 'data-fila-no-navega'), null,
    '🔴 la fila navega con cualquier toque que no lleve `data-fila-no-navega`: leer la pregunta sacaría de la pantalla');
});

test('SCRUM-2169 · 🔴 FICHA DEL TRABAJO · «Cobrar el resto» avisa también de la factura', async () => {
  const t = banco((u) => (/\/admin\/team|gastos/.test(u) ? [] : /\/admin\/partes/.test(u) ? { partes: [] } : /\/admin\/merchant/.test(u) ? { name: 'Taller' } : structuredClone(TRABAJO)));
  const r = await pintarVista(t.b, 'renderJobDetailView');
  assert.equal(r.error, null, `SUELO: la ficha no monta (${r.error && r.error.message})`);
  const buscar = () => todos(r.contenedor).find((n) => n.dataset && n.dataset.accion === 'cta');
  await viaje(t, buscar, [RESTO, A_ANA], '/admin/jobs/42/collect-rest');
});

test('SCRUM-2169 · 🔴 «lo que queda por cobrar» solo se dice si el siguiente tramo ES todo lo pendiente', () => {
  const { antesDeCobrar } = cargarDashboard(RAIZ).ctx;
  assert.equal(typeof antesDeCobrar, 'function', 'SUELO: confirmarEnvio.js no publica antesDeCobrar');
  const eur = (amount, currency = 'EUR') => ({ amount, currency });
  assert.equal(antesDeCobrar({ remaining: eur(100), nextStage: eur(100) }), RESTO);
  assert.equal(antesDeCobrar({ remaining: eur(100.1), nextStage: eur(100.10000000001) }), RESTO, 'se compara en céntimos');
  for (const [caso, job] of [
    ['dos tramos pendientes', { remaining: eur(300), nextStage: eur(100) }],
    ['un presupuesto adicional también pendiente', { remaining: eur(150), nextStage: eur(100) }],
    ['sin siguiente tramo', { remaining: eur(100), nextStage: null }],
    ['sin pendiente', { remaining: null, nextStage: eur(100) }],
    ['otra moneda', { remaining: eur(100), nextStage: eur(100, 'USD') }],
    ['importe que no es un número', { remaining: eur(undefined), nextStage: eur(undefined) }],
    ['sin trabajo', undefined],
  ]) assert.equal(antesDeCobrar(job), SIGUIENTE, `🔴 ${caso}`);
});

// ── La ficha del albarán ─────────────────────────────────────────────────────────────────────
async function ficha(alb) {
  const t = banco((u) => (/\/admin\/albaranes\/77$/.test(u) ? structuredClone(alb) : /\/admin\/customers\/1$/.test(u) ? { ...CLIENTE } : []));
  const r = await pintarVista(t.b, 'renderAlbaranDetailView', 77);
  assert.equal(r.error, null, `SUELO: el albarán no monta (${r.error && r.error.message})`);
  await respirar();
  const cuerpo = () => todos(t.b.ctx.document.body);
  const buscarAccion = (accion) => () => {
    const ver = () => cuerpo().find((n) => n.tagName === 'BUTTON' && n.dataset && n.dataset.accion === accion);
    if (!ver()) { const mas = cuerpo().find((n) => String(n.className || '').includes('overflow-trigger')); if (mas) mas.click(); }
    return ver();
  };
  return { t, buscarAccion };
}
const ALBARAN = {
  id: 77, numero: 'AB-77', estado: 'emitido', fecha: '2026-09-30T08:00:00.000Z', lineas: [{ concepto: 'Tubo', cantidad: 2 }],
  modoValoracion: 'SIN_VALORAR', invoiceId: null, job: { id: 5 }, customer: { id: 1, name: 'Ana Ruiz', puedeRecibirWhatsApp: true }, // sin número, como la ruta (SCRUM-2169c)
};
const CLIENTE = { id: 1, name: 'Ana Ruiz', phone: FIJO, mobile: MOVIL }; // `GET /admin/customers/1`

test('SCRUM-2169 · 🔴 ALBARÁN · «enviar para firmar»: enseña a quién va; Cancelar = 0; Enviar = 1', async () => {
  const { t, buscarAccion } = await ficha(ALBARAN);
  await viaje(t, buscarAccion('btnEnviarFirmar'), [`Vas a enviar el albarán para que lo firme por WhatsApp a Ana Ruiz · ${MOVIL}.`], '/admin/albaranes/77/enviar-para-firmar');
});

test('SCRUM-2169 · 🔴 ALBARÁN · «enviar por WhatsApp»: enseña a quién va; Cancelar = 0; Enviar = 1', async () => {
  const { t, buscarAccion } = await ficha({ ...ALBARAN, estado: 'firmado', firmadoAt: '2026-09-30T10:00:00.000Z' });
  await viaje(t, buscarAccion('btnWhatsApp'), [`Vas a enviar el albarán por WhatsApp a Ana Ruiz · ${MOVIL}.`], '/admin/albaranes/77/enviar-whatsapp');
});

// ── Cobros ───────────────────────────────────────────────────────────────────────────────────
const cobro = (correoNoSalio) => ({
  origen: 'charge', id: 900, fecha: '2026-09-28T10:00:00.000Z', cliente: 'El de la fila', concepto: 'Reparación', importe: '121.00', moneda: 'EUR',
  metodo: 'card', metodoCubo: 'card', estado: 'paid', referencia: null, numero: null, tipo: null, invoiceId: null, chargeId: 900, correoNoSalio,
});
async function cobros(fallo) {
  const t = banco(() => [cobro(fallo)]);
  const r = await pintarVista(t.b, 'renderCobrosView');
  assert.equal(r.error, null, `SUELO: Cobros no monta (${r.error && r.error.message})`);
  await respirar();
  return { t, buscar: () => todos(r.contenedor).find((n) => n.tagName === 'BUTTON' && n.textContent === 'Enviar de nuevo') };
}

test('SCRUM-2169 · 🔴 COBROS · «Enviar de nuevo»: enseña el nombre y el correo a los que sale; Cancelar = 0; Enviar = 1', async () => {
  const { t, buscar } = await cobros({ invoiceId: 7000, clase: 'invoice', nombre: 'Ana Ruiz', correo: 'ana@ejemplo.invalid' });
  await viaje(t, buscar, ['Vas a enviar la factura por correo a Ana Ruiz · ana@ejemplo.invalid.'], '/admin/invoices/7000/send-email');
});

test('SCRUM-2169 · 🔴 COBROS · un justificante se pregunta como justificante, nunca como factura', async () => {
  const { t, buscar } = await cobros({ invoiceId: 7010, clase: 'justificante', nombre: 'Ana Ruiz', correo: 'ana@ejemplo.invalid' });
  await viaje(t, buscar, ['Vas a enviar el justificante por correo a Ana Ruiz · ana@ejemplo.invalid.'], '/admin/invoices/7010/send-email');
});

test('SCRUM-2169 · ✅ COBROS · sin nombre pero con correo se puede enviar', async () => {
  const { t, buscar } = await cobros({ invoiceId: 7000, clase: 'invoice', nombre: null, correo: 'ana@ejemplo.invalid' });
  await viaje(t, buscar, ['Vas a enviar la factura por correo a este cliente · ana@ejemplo.invalid.'], '/admin/invoices/7000/send-email');
});
