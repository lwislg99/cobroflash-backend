// tests/scrum1899p4-albaran-sin-salida-se-dice.test.mjs — SCRUM-1899 P4 (opción C)
//
// ═════════════════════════════════════════════════════════════════════════════════════════════
// 🔴 EL ALBARÁN FIRMADO, SIN PRECIOS Y SIN PRESUPUESTO SE QUEDABA EN SILENCIO
//
// Medido por S4 (SCRUM-1899 c.23170): `sin-valorar-convertible` (albaranAccion.js) es `false` sin
// presupuesto, la otra primaria también por el modo, y firmado ya no admite precios (PATCH → 409
// `albaran_locked`). Resultado: ninguna primaria y ni una palabra. El fundador eligió la C y el
// orquestador firmó el literal (SCRUM-1656 c.23171, uso nº45): franja honesta + «Ver trabajo»,
// donde «Poner precios» ya lleva a la factura.
//
// ── EL BANCO ─────────────────────────────────────────────────────────────────────────────────────
// La pantalla de verdad pidiendo el detalle a la RUTA de verdad (`dist`, base doblada). CONTROLES
// POSITIVOS: con presupuesto la franja no sale (y sí «Facturar con el presupuesto»); en modo
// justificante no sale; sin el dato (precarga sin red, `quote` ausente) no sale — no saber no es
// saber que falta.
// ═════════════════════════════════════════════════════════════════════════════════════════════
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { inyectarBase, moduloDeDist, MERCHANT, CLIENTE } from './_envio-doblado.mjs';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const RUTAS = '../dist/modules/jobs/app/routes/albaranes.routes.js';
const copia = (x) => JSON.parse(JSON.stringify(x));
const JOB_ID = 18994;
const QUOTE_ID = 189940;
const ALB = {
  id: 1899401, merchantId: MERCHANT, jobId: JOB_ID, numero: 'AB261899401', estado: 'firmado',
  fecha: '2026-12-04T08:00:00.000Z', lineas: [{ concepto: 'Tubo', cantidad: 2 }], modoValoracion: 'SIN_VALORAR',
  invoiceId: null, enviadoParaFirmaAt: null, lugarEntrega: null, notas: null,
};

// El literal FIRMADO (SCRUM-1656 c.23171), letra a letra. Si cambia en la pantalla, cambia aquí con su firma.
const FIRMADO = 'Este albarán va sin precios y su trabajo no tiene presupuesto firmado: desde aquí no se puede facturar.';

/** La ruta de detalle de verdad; `quoteId` es el del TRABAJO (null = sin presupuesto). */
function rutaDeDetalle(quoteId) {
  inyectarBase({
    'albaran.findFirst': ({ where }) => (where.id === ALB.id && where.merchantId === MERCHANT ? copia(ALB) : null),
    'job.findFirst': ({ where }) => (where.id === JOB_ID && where.merchantId === MERCHANT
      ? { id: JOB_ID, titulo: 'Baño', direccion: null, customerId: CLIENTE, quoteId, operarioId: null, assignedUserId: null, assignees: [] }
      : null),
    'quote.findFirst': ({ where }) => (where.id === QUOTE_ID && where.merchantId === MERCHANT
      ? { id: QUOTE_ID, quoteNumber: 'P-0042', revision: 0 } : null),
    'customer.findFirst': () => ({ id: CLIENTE, name: 'Ana Ruiz', phone: null, mobile: '34000000001' }),
    'attachment.count': () => 0,
  }, [RUTAS]);
  const router = moduloDeDist(RUTAS).default;
  const capa = router.stack.find((l) => l.route && l.route.path === '/:id' && l.route.methods.get);
  assert.ok(capa, '🔴 CIEGO: no encuentro GET /:id en el router de albaranes');
  const h = capa.route.stack.at(-1).handle;
  return async (id) => {
    const r = { status: 200, data: undefined };
    const res = { status(s) { r.status = s; return res; }, json(j) { r.data = copia(j); return res; } };
    await h(reqDeSesion({ rol: 'admin', merchantId: MERCHANT, params: { id: String(id) } }), res);
    return r;
  };
}

const resp = (status, data) => ({
  ok: status < 300, status, statusText: String(status), headers: { get: () => 'application/json' },
  json: async () => data, blob: async () => ({}), text: async () => JSON.stringify(data),
});

/** Pinta el detalle y devuelve la franja (o null), los botones con `data-accion` y el banco. */
async function pintarDetalle(detalle, modo = 'fiscal') {
  const banco = cargarDashboard(RAIZ, {
    red: {
      fetch: async (url) => {
        const m = String(url).match(/\/admin\/albaranes\/(\d+)$/);
        if (m) { const r = await detalle(Number(m[1])); return resp(r.status, r.data); }
        return resp(200, []);
      },
      navigator: { userAgent: 'banco', language: 'es-ES', onLine: true, serviceWorker: { register: async () => ({}) } },
    },
  });
  banco.ctx.appModoEmision = modo;
  const v = await pintarVista(banco, 'renderAlbaranDetailView', ALB.id);
  assert.ok(!v.error, `🔴 NO PUDE MIRAR: el detalle no se pinta: ${v.error && v.error.message}`);
  const nodos = todos(v.contenedor);
  // SUELO: el detalle pintó su barra (al menos «Descargar PDF», secundaria en firmado).
  assert.ok(nodos.some((n) => n.dataset && n.dataset.accion === 'btnPdf'),
    '🔴 NO PUDE MIRAR: el detalle firmado no pintó su barra (falta «Descargar PDF»)');
  const franja = nodos.find((n) => n.dataset && n.dataset.albaranSinSalidaDeFactura === '1') || null;
  const acciones = nodos.filter((n) => n.tagName === 'BUTTON' && n.dataset && n.dataset.accion).map((b) => b.dataset.accion);
  return { franja, acciones, banco, contenedor: v.contenedor };
}

test('SCRUM-1899 P4 · 🔴 firmado, sin precios y sin presupuesto: la franja dice el literal FIRMADO y lleva «Ver trabajo»', async () => {
  const { franja } = await pintarDetalle(rutaDeDetalle(null));
  assert.ok(franja, '🔴 el callejón vuelve a callar: no hay franja en el albarán firmado sin presupuesto');
  // El mini-DOM del banco no agrega el texto de los hijos: se lee nodo a nodo.
  const textos = todos(franja).map((n) => n.textContent || '').filter(Boolean);
  assert.ok(textos.includes(FIRMADO),
    `🔴 la franja no dice el literal firmado (SCRUM-1656 c.23171). Dice: ${JSON.stringify(textos)}`);
  const dentro = todos(franja).filter((n) => n.tagName === 'BUTTON');
  assert.deepEqual(dentro.map((b) => b.dataset.accion), ['btnVerTrabajo'], '🔴 la franja no lleva su salida, «Ver trabajo»');
  assert.equal(dentro[0].textContent, 'Ver trabajo', '🔴 el botón no reutiliza el rótulo de la casa');
});

test('SCRUM-1899 P4 · «Ver trabajo» sale del «⋮» en el callejón (uno solo en pantalla) y navega a la ficha del trabajo', async () => {
  const { franja, banco, contenedor } = await pintarDetalle(rutaDeDetalle(null));
  // Los ítems del «⋮» no existen hasta abrirlo: se abre, como hace SCRUM-1302g.
  const disparador = todos(contenedor).find((n) => n.className && String(n.className).includes('overflow-trigger'));
  assert.ok(disparador, '🔴 NO PUDE MIRAR: no hay «⋮» en el detalle firmado');
  disparador.click();
  for (let i = 0; i < 10; i++) await new Promise((r) => setTimeout(r, 0));
  const acciones = todos(banco.ctx.document.body).filter((n) => n.tagName === 'BUTTON' && n.dataset && n.dataset.accion)
    .map((b) => b.dataset.accion);
  assert.ok(acciones.includes('btnDuplicar'), `🔴 NO PUDE MIRAR: el «⋮» no se abrió (falta «Duplicar»). ${JSON.stringify(acciones)}`);
  assert.equal(acciones.filter((a) => a === 'btnVerTrabajo').length, 1, `🔴 «Ver trabajo» aparece duplicado: ${JSON.stringify(acciones)}`);
  const llamadas = [];
  banco.ctx.renderAppView = (vista, args) => { llamadas.push([vista, args]); };
  todos(franja).find((n) => n.tagName === 'BUTTON').click();
  assert.deepEqual(copia(llamadas), [['jobs-detail', { jobId: JOB_ID }]], '🔴 «Ver trabajo» no lleva a la ficha de SU trabajo');
});

test('SCRUM-1899 P4 · ✅ CONTROL: con presupuesto NO hay franja, y sí «Facturar con el presupuesto»', async () => {
  const { franja, acciones } = await pintarDetalle(rutaDeDetalle(QUOTE_ID));
  assert.equal(franja, null, '🔴 la franja sale también con presupuesto: dice algo falso');
  assert.ok(acciones.includes('btnConvertirFactura'), `🔴 el control no discrimina: con presupuesto falta la primaria. ${JSON.stringify(acciones)}`);
});

test('SCRUM-1899 P4 · ✅ en modo justificante NO hay franja (mandar a «Poner precios» prometería una salida que no existe)', async () => {
  const { franja } = await pintarDetalle(rutaDeDetalle(null), 'receipt');
  assert.equal(franja, null, '🔴 en modo justificante se ofrece una salida a la factura');
});

test('SCRUM-1899 P4 · ✅ sin el dato (precarga sin red: `quote` y `estadoFacturacion` ausentes) NO hay franja', async () => {
  const sinDato = async () => ({ status: 200, data: { ...copia(ALB), customer: { id: CLIENTE, name: 'Ana Ruiz' }, job: { id: JOB_ID } } });
  const { franja } = await pintarDetalle(sinDato);
  assert.equal(franja, null, '🔴 sin saber si hay presupuesto se afirma que no lo hay (SCRUM-816: no saber no es saber que falta)');
});
