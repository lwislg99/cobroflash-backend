// tests/scrum1451d-hasta-dos-centimos-es-cobrado.test.mjs — SCRUM-1451d, mitad de pantalla (S2)
//
// Si las facturas de los tramos suman 1 o 2 céntimos menos que lo aceptado, el trabajo decía «Te falta por
// cobrar 0,01 €» con todo pagado y nada que registrar. Decisión (SCRUM-1451 c.24805): si se ha cobrado algo,
// hasta 0,02 € por debajo cuenta como cobrado del todo, el mismo margen que `cobradoDeMas` aplica por arriba.
//
// La lista y la ficha se pintan de verdad y con el `estadoCobro` que manda HOY el servidor («Parcial»), para
// que esta mitad sea correcta sola.
//
// QUÉ NO MIDE: el chip «Parcial» y el filtro de la lista, que salen de `estadoCobroFor` (servidor, S1).
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');
const { faltaPorCobrarDe } = createRequire(import.meta.url)(path.join(RAIZ, 'public/dashboard/js/terminadoSinCobrar.js'));

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/terminadoSinCobrar.js', de: 'const margen = cobradoCts > 0 ? 2 : 0;', a: 'const margen = 0;',
    cae: 'SCRUM-1451d · ① 🔴 hasta 0,02 € por debajo es cobrado; desde 0,03 € falta su importe exacto' },
  { fichero: 'public/dashboard/js/terminadoSinCobrar.js', de: 'const margen = cobradoCts > 0 ? 2 : 0;', a: 'const margen = cobradoCts > 0 ? 3 : 0;',
    cae: 'SCRUM-1451d · ① 🔴 hasta 0,02 € por debajo es cobrado; desde 0,03 € falta su importe exacto' },
  { fichero: 'public/dashboard/js/terminadoSinCobrar.js', de: 'const margen = cobradoCts > 0 ? 2 : 0;', a: 'const margen = 2;',
    cae: 'SCRUM-1451d · ② sin nada cobrado no hay margen: un trabajo de 0,02 € sigue pendiente' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: 'const pendiente = quedaPorCobrar(referencia, cobrado);', a: 'const pendiente = Math.max(0, referencia - cobrado);',
    cae: 'SCRUM-1451d · ③ 🔴 la ficha y la lista dicen lo mismo' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: 'pendiente > 0 ? Math.min(100, Math.round((cobrado / referencia) * 100)) : 100', a: 'Math.min(100, Math.round((cobrado / referencia) * 100))',
    cae: 'SCRUM-1451d · ③ 🔴 la ficha y la lista dicen lo mismo' },
];

const trabajo = (aceptado, cobrado) => ({
  id: 1451, status: 'en_curso', createdAt: '2026-11-01T09:00:00Z', titulo: 'Cambio de fusible',
  customer: { id: 5, name: 'Cliente Ejemplo', phone: '34000000001', mobile: null },
  asignados: [], operario: null, gastos: [], notes: '', albaranes: [], partes: [], quote: null, direccion: null,
  totalAceptado: aceptado, totalFacturado: cobrado, importeReferencia: aceptado, totalCobrado: cobrado,
  estadoCobro: cobrado <= 0 ? 'Pendiente' : (cobrado >= aceptado ? 'Pagado' : 'Parcial'), // el servidor de hoy
  tipoOperacion: 'OPERACIONES_SUELTAS', invoices: [],
});
const clases = (n) => String((n && n.className) || '').split(/\s+/);
const limpio = (n) => (n ? String(n.textContent).replace(/\s+/g, ' ').trim() : null);

async function ficha(job) {
  const banco = cargarDashboard(RAIZ, { rol: 'admin' });
  banco.ctx.apiRequest = async () => job;
  banco.ctx.appUserRole = 'admin';
  banco.ctx.appModoEmision = 'fiscal';
  const r = await pintarVista(banco, 'renderJobDetailView', job.id);
  assert.equal(r.error, null, `🔴 SUELO: la ficha no monta (${r.error && r.error.message})`);
  const de = (c) => todos(r.contenedor).find((n) => clases(n).includes(c));
  const barra = de('detail-dinero__barra');
  assert.ok(barra, '🔴 CIEGO: la ficha no pinta la barra de lo cobrado');
  return [limpio(de('detail-dinero__rotulo')), limpio(de('detail-dinero__grande')), barra.getAttribute('aria-valuenow')];
}

function fila(job) {
  const { ctx } = cargarDashboard(RAIZ, { rol: 'admin' });
  ctx.appUserRole = 'admin';
  assert.equal(typeof ctx.celdaImporte, 'function', '🔴 CIEGO: no encuentro la celda del importe de la lista');
  return todos(ctx.celdaImporte(job)).filter((n) => clases(n).some((c) => /^jobs-importe-(falta|de)$/.test(c))).map(limpio);
}

test('SCRUM-1451d · ① 🔴 hasta 0,02 € por debajo es cobrado; desde 0,03 € falta su importe exacto', () => {
  const falta = (importeReferencia, totalCobrado) => faltaPorCobrarDe({ importeReferencia, totalCobrado });
  assert.equal(falta(3.40, 3.40), 0);
  assert.equal(falta(3.40, 3.39), 0);
  assert.equal(falta(3.40, 3.38), 0);
  assert.equal(falta(3.40, 3.37), 0.03);
  assert.equal(falta(3.40, 1.70), 1.70);
  assert.equal(falta('3.40', '3.38'), 0, '🔴 un importe que llega como texto se mide distinto');
  assert.equal(falta(3.40, 5), 0, '🔴 cobrado de más no puede dar negativo');
  assert.equal(falta(null, 5), null, '🔴 sin referencia no se sabe: null, no 0');
});

test('SCRUM-1451d · ② sin nada cobrado no hay margen: un trabajo de 0,02 € sigue pendiente', () => {
  for (const total of [0.01, 0.02]) {
    for (const nada of [0, null, undefined]) assert.equal(faltaPorCobrarDe({ importeReferencia: total, totalCobrado: nada }), total);
  }
});

test('SCRUM-1451d · ③ 🔴 la ficha y la lista dicen lo mismo', async () => {
  for (const cobrado of [3.40, 3.39, 3.38]) {
    const job = trabajo(3.40, cobrado);
    assert.deepEqual(await ficha(job), ['Cobrado del todo', '3,40 €', '100'], `🔴 ficha con ${cobrado}`);
    assert.deepEqual(fila(job), ['✓ Cobrado', '3,40 €'], `🔴 lista con ${cobrado}`);
  }
  for (const [cobrado, falta, pct] of [[3.37, '0,03 €', '99'], [1.70, '1,70 €', '50'], [0, '3,40 €', '0']]) {
    const job = trabajo(3.40, cobrado);
    assert.deepEqual(await ficha(job), ['Te falta por cobrar', falta, pct], `🔴 ficha con ${cobrado}`);
    assert.deepEqual(fila(job), [falta, 'de 3,40 €'], `🔴 lista con ${cobrado}`);
  }
  const minimo = trabajo(0.02, 0);
  assert.deepEqual(await ficha(minimo), ['Te falta por cobrar', '0,02 €', '0']);
  assert.deepEqual(fila(minimo), ['0,02 €', 'de 0,02 €']);
});
