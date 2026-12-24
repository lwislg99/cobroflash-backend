// tests/scrum1233q-fallo-de-la-decision-a-la-vista.test.mjs — SCRUM-1233q
//
// Si falla «Confirmar aceptación» o «Confirmar rechazo», el aviso se pinta arriba de la ficha y los botones están abajo:
// S3 lo midió 312 y 365 px por encima de lo visible en el móvil (SCRUM-1233 c.24752). La pantalla tiene que ir al aviso.
// El banco de vistas no tiene geometría: aquí se comprueba que se PIDE llevar ese aviso a la vista, y cuándo.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: "statusBox.scrollIntoView({ block: 'nearest' }); // SCRUM-1233q", a: '; // SCRUM-1233q',
    cae: 'SCRUM-1233q · 🔴 al fallar la decisión, la pantalla va al aviso' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: 'buildDecisionPanel(quote, d, container, avisarALaVista, st)', a: 'buildDecisionPanel(quote, d, container, setStatus, st)',
    cae: 'SCRUM-1233q · 🔴 al fallar la decisión, la pantalla va al aviso' },
];

const respirar = () => new Promise((r) => setTimeout(r, 5));
const respuesta = (cuerpo, status = 200) => ({ ok: status < 400, status, headers: { get: () => 'application/json' }, json: async () => cuerpo, text: async () => JSON.stringify(cuerpo) });

/** Abre la ficha, pulsa `abrir` y luego «Confirmar…». Devuelve los textos que se han llevado a la vista. */
async function decidir(abrir, escritura, motivo) {
  const pedidas = [];
  const fetch = async (url, opts = {}) => {
    const u = String(url);
    if (String(opts.method || 'GET').toUpperCase() !== 'GET') { pedidas.push(u); return escritura(); }
    return respuesta(/\/admin\/quotes\/1$/.test(u) ? {
      id: 1, number: 1, quoteNumber: 1, revision: 0, numeroConRevision: 'P1', revisiones: [], vigenteId: 1, status: 'sent', archivedAt: null,
      total: '100.00', currency: 'EUR', payToken: 'tok', createdAt: '2026-12-20T10:00:00.000Z', updatedAt: '2026-12-20T10:00:00.000Z',
      lines: [{ concept: 'Obra', qty: 1, price: 100, tax: 0 }], tiers: null, invoices: [], clausulasExcluidas: [],
      customer: { id: 3, name: 'Cliente de Prueba', phone: '34000000002', email: 'cliente@ejemplo.invalid', notes: null, tieneNumeroDeContacto: true },
    } : []);
  };
  const b = cargarDashboard(RAIZ, { red: { fetch } });
  b.ctx.renderAppView = () => {};
  const r = await pintarVista(b, 'renderQuoteDetailView', 1);
  assert.equal(r.error, null, `🔴 SUELO: la ficha revienta: ${r.error && r.error.message}`);
  const traidos = [];
  const cajas = todos(r.contenedor).filter((x) => String(x.className || '').split(' ').includes('alert'));
  assert.ok(cajas.length > 0, '🔴 CIEGO: la ficha no tiene caja de avisos');
  for (const caja of cajas) caja.scrollIntoView = () => traidos.push(String(caja.textContent));
  const pulsar = async (texto) => {
    const n = todos(r.contenedor).find((x) => x.tagName === 'BUTTON' && String(x.textContent).includes(texto));
    assert.ok(n, `🔴 CIEGO: no encuentro «${texto}»`);
    n.click();
    await respirar();
  };
  await pulsar(abrir);
  if (motivo) todos(r.contenedor).find((x) => x.tagName === 'TEXTAREA' && /Motivo de rechazo/.test(x.placeholder || '')).value = motivo;
  await pulsar('Confirmar');
  return { traidos, pedidas };
}

const falla500 = () => respuesta({ error: 'codigo_interno_de_prueba' }, 500);
const sinRed = () => { throw new TypeError('Failed to fetch'); };

test('SCRUM-1233q · 🔴 al fallar la decisión, la pantalla va al aviso', async () => {
  for (const [abrir, motivo, escritura, texto] of [
    ['Aceptar presupuesto', null, falla500, 'No se pudo aceptar: inténtalo de nuevo'],
    ['Rechazar presupuesto', 'Muy caro', falla500, 'No se pudo rechazar: inténtalo de nuevo'],
    ['Aceptar presupuesto', null, sinRed, 'Error al guardar la decisión: inténtalo de nuevo'],
  ]) {
    const { traidos, pedidas } = await decidir(abrir, escritura, motivo);
    assert.equal(pedidas.length, 1, `🔴 CIEGO: «${abrir}» no ha llamado al servidor una vez`);
    assert.deepEqual(traidos, [texto], `🔴 «${abrir}»: el aviso se queda fuera de la pantalla`);
  }
});

test('SCRUM-1233q · rechazar sin motivo también lleva al aviso, y no llama al servidor', async () => {
  const { traidos, pedidas } = await decidir('Rechazar presupuesto', falla500, null);
  assert.deepEqual(traidos, ['El motivo de rechazo es obligatorio.']);
  assert.equal(pedidas.length, 0);
});

test('SCRUM-1233q · CONTROL: si la decisión sale bien, la pantalla no se mueve', async () => {
  const { traidos, pedidas } = await decidir('Aceptar presupuesto', () => respuesta({ ok: true }), null);
  assert.equal(pedidas.length, 1);
  assert.deepEqual(traidos, []);
});
