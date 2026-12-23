// tests/scrum1748-confirmar-antes-de-emitir.test.mjs — SCRUM-1748 · emitir un albarán no es un toque suelto
//
// Emitir fija los datos del cliente en el documento y no tiene vuelta atrás. Dos sitios lo hacían con UN
// toque y sin preguntar: «Emitir» en la ficha del albarán y «Emitir albarán» en la ficha del trabajo.
// Decisión c.22021: confirmación EN LÍNEA (patrón de SCRUM-993), sin modal. Textos firmados en SCRUM-1656.
//
// Se mide por el camino real, en el banco de vistas: se pulsa y se cuentan las ESCRITURAS que salen. Lo que
// emite sigue siendo la MISMA llamada (`POST /admin/albaranes/:id/emitir`, sin cuerpo): sólo cambia el antes.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';
import { montarAlmacen } from './_banco-almacen-local.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const AVISO = 'Al emitir el albarán, los datos del cliente quedan fijos en el documento.';
const SEGUIR = 'Emitir albarán';
const VOLVER = 'Cancelar';

// Catálogo del meta-guard (SCRUM-1387): cada pieza de la cura, quitada, tumba el caso que nombra `cae`.
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'public/dashboard/js/albaranDetailView.js',
    de: "      if (!confirmado) return;\n      await post('/emitir');",
    a: "      await post('/emitir');",
    cae: 'SCRUM-1748 · 🔴 ficha del albarán: pulsar NO emite, pregunta; «Cancelar» = 0; «Emitir albarán» = 1',
  },
  {
    fichero: 'public/dashboard/js/jobDetailView.js',
    de: '        if (!emitir) return;\n',
    a: '',
    cae: 'SCRUM-1748 · 🔴 ficha del trabajo: pulsar NO emite, pregunta; «Cancelar» = 0; «Emitir albarán» = 1',
  },
];

const respirar = async (n = 60) => { for (let i = 0; i < n; i++) await new Promise((r) => setImmediate(r)); };
const respuesta = (status, cuerpo) => ({
  ok: status < 400, status, statusText: String(status),
  headers: { get: () => 'application/json' },
  json: async () => cuerpo, text: async () => JSON.stringify(cuerpo), blob: async () => ({}),
});
const conMarca = (raiz, marca) => todos(raiz).find((x) => x.getAttribute && x.getAttribute(marca) !== null) || null;
const cajaDe = (doc) => conMarca(doc.body, 'data-confirmar-emision');
const accion = (raiz, id) => todos(raiz).find((n) => n && n.dataset && n.dataset.accion === id) || null;

/** La ficha del ALBARÁN en borrador, con un servidor que cambia de estado al emitir. */
async function fichaAlbaran() {
  const s = { estado: 'borrador', escrituras: [] };
  s.fetch = async (url, opts = {}) => {
    const u = String(url);
    if (String(opts.method || 'GET').toUpperCase() !== 'GET') {
      s.escrituras.push({ ruta: u.replace(/^.*(?=\/admin\/)/, ''), cuerpo: opts.body });
      if (/\/emitir$/.test(u)) s.estado = 'emitido';
      return respuesta(200, { id: 19, estado: s.estado });
    }
    if (/\/fotos$/.test(u)) return respuesta(200, []);
    if (/\/admin\/albaranes\/\d+$/.test(u)) {
      return respuesta(200, {
        id: 19, numero: 'AB260019', estado: s.estado, fecha: '2026-12-09T08:00:00.000Z', lugarEntrega: 'Obra',
        lineas: [{ concepto: 'Sustituir bajante', cantidad: 1, unidad: 'ud' }], customer: { name: 'Ana Ruiz' },
        job: { id: 3, titulo: 'Baño', direccion: null }, estadoFacturacion: 'sin_facturar',
        modoValoracion: 'SIN_VALORAR', pendientes: [], enviadoParaFirma: false,
      });
    }
    return respuesta(200, {});
  };
  s.navigator = { userAgent: 'banco', language: 'es-ES', onLine: true, serviceWorker: { register: async () => ({}) } };
  const b = montarAlmacen(RAIZ, { dashboard: { red: s } });
  b.ctx.appModoEmision = 'fiscal';
  const v = await pintarVista(b, 'renderAlbaranDetailView', 19);
  await new Promise((r) => setTimeout(r, 40));
  assert.equal(v.error || null, null, `🔴 SUELO: la ficha del albarán no se pinta (${v.error && v.error.message})`);
  const boton = accion(v.contenedor, 'btnEmitir');
  assert.ok(boton, '🔴 CIEGO: el borrador no ofrece «Emitir»');
  return { ctx: b.ctx, doc: b.ctx.document, escrituras: s.escrituras, boton };
}

/** La ficha del TRABAJO con un albarán en borrador: el CTA de la escalera es «Emitir albarán». */
async function fichaTrabajo() {
  const escrituras = [];
  const banco = cargarDashboard(RAIZ);
  const job = {
    id: 42, status: 'en_curso', createdAt: '2026-09-01T09:00:00Z', titulo: 'Reparación caldera',
    customer: { id: 5, name: 'Ana Ruiz' }, asignados: [], operario: null, gastos: [], notes: null,
    albaranes: [{ id: 501, numero: 'AB260501', estado: 'borrador', lineas: [{ concepto: 'Bajante', cantidad: 1 }], modoValoracion: 'SIN_VALORAR' }],
    quote: { currency: 'EUR', total: 500 }, direccion: null, invoices: [], totalAceptado: 500, totalCobrado: 0,
    remaining: null, pendingStagesCount: 0, nextStage: null, hasCustomPlan: false, scheduledAt: '2026-09-02T09:00:00Z',
  };
  banco.ctx.apiRequest = async (u, o = {}) => {
    const url = String(u);
    if (String(o.method || 'GET').toUpperCase() !== 'GET') { escrituras.push({ ruta: url, cuerpo: o.body }); return { ok: true }; }
    if (/\/admin\/team/.test(url)) return [];
    if (/\/admin\/merchant/.test(url)) return { name: 'Taller' };
    if (/\/admin\/partes/.test(url)) return { partes: [] };
    if (/gastos/.test(url)) return [];
    return job;
  };
  banco.ctx.appUserRole = 'admin';
  banco.ctx.appModoEmision = 'fiscal';
  const r = await pintarVista(banco, 'renderJobDetailView');
  assert.equal(r.error, null, `🔴 SUELO: la ficha del trabajo no monta (${r.error && r.error.message})`);
  const boton = accion(r.contenedor, 'cta');
  assert.equal(boton && String(boton.textContent), 'Emitir albarán', '🔴 CIEGO: el CTA no es «Emitir albarán»');
  return { ctx: banco.ctx, doc: banco.ctx.document, escrituras, boton };
}

async function preguntaYSoloEmiteAlSeguir(f, ruta) {
  f.boton.click();
  await respirar();
  assert.deepEqual(f.escrituras, [], '🔴 un solo toque emite: los datos del cliente quedan fijos sin haber preguntado');
  const caja = cajaDe(f.doc);
  assert.ok(caja, '🔴 no se pinta la confirmación en la página');
  assert.deepEqual(todos(caja).filter((x) => x.tagName === 'P').map((x) => String(x.textContent)), [AVISO]);
  assert.deepEqual(todos(caja).filter((x) => x.tagName === 'BUTTON').map((x) => String(x.textContent)), [SEGUIR, VOLVER]);
  assert.equal(f.boton.hidden, true, '🔴 el botón de origen sigue a la vista: hay dos «Emitir» a la vez');

  conMarca(caja, 'data-confirmar-emision-cancelar').click();
  await respirar();
  assert.deepEqual(f.escrituras, [], '🔴 «Cancelar» emite');
  assert.equal(cajaDe(f.doc), null, '🔴 tras cancelar, la pregunta sigue en pantalla');
  assert.ok(!f.boton.hidden && !f.boton.disabled, '🔴 tras cancelar, el botón no vuelve: no se puede emitir');

  f.boton.click();
  await respirar();
  conMarca(cajaDe(f.doc), 'data-confirmar-emision-seguir').click();
  await respirar();
  assert.deepEqual(f.escrituras, [{ ruta, cuerpo: undefined }], '🔴 seguir no hace exactamente la llamada de siempre, una vez');
}

test('SCRUM-1748 · 🔴 ficha del albarán: pulsar NO emite, pregunta; «Cancelar» = 0; «Emitir albarán» = 1', async () => {
  await preguntaYSoloEmiteAlSeguir(await fichaAlbaran(), '/admin/albaranes/19/emitir');
});

test('SCRUM-1748 · 🔴 ficha del trabajo: pulsar NO emite, pregunta; «Cancelar» = 0; «Emitir albarán» = 1', async () => {
  await preguntaYSoloEmiteAlSeguir(await fichaTrabajo(), '/admin/albaranes/501/emitir');
});

test('SCRUM-1748 · 🔴 FAIL-CLOSED: sin la pieza de confirmar cargada, ninguna de las dos fichas emite', async () => {
  for (const montar of [fichaAlbaran, fichaTrabajo]) {
    const f = await montar();
    f.ctx.confirmarEmision = undefined;
    if (f.ctx.window && f.ctx.window !== f.ctx) f.ctx.window.confirmarEmision = undefined;
    f.boton.click();
    await respirar();
    assert.deepEqual(f.escrituras, [], `🔴 ${montar.name}: sin la pieza, emite sin preguntar`);
  }
});
