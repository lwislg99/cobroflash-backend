// tests/scrum1444i-numero-con-revision-en-el-trabajo.test.mjs — SCRUM-1444i (S2)
//
// La ficha del trabajo nombra su presupuesto en dos sitios, bajo el título y en el bloque lateral, y
// a una revisión la llamaba como a su original («#12»). El número lo manda HECHO el servidor
// (`quote.numeroVisible`, con su almohadilla): aquí no se compone. Sin él, como siempre.
//
// QUÉ NO MIDE: la fila de documento del presupuesto, que se construye y no se pinta (SCRUM-318 la dejó en (eso es `tests/scrum1444c-…`), ni las demás pantallas.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/jobDetailView.js', de: "const refPresupuesto = numPresupuesto ? `Presupuesto ${numPresupuesto}` : '';", a: "const refPresupuesto = numPresupuesto ? `Presupuesto #${job.quote.number}` : '';",
    cae: 'SCRUM-1444i · ① 🔴 una revisión se nombra con su revisión, en el subtítulo y en el lateral' },
  { fichero: 'public/dashboard/js/jobRailBlocks.js', de: 'const num = q.numeroVisible || (', a: 'const num = (',
    cae: 'SCRUM-1444i · ① 🔴 una revisión se nombra con su revisión, en el subtítulo y en el lateral' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: "job.quote?.numeroVisible || (job.quote?.number != null ? `#${job.quote.number}` : '')", a: "job.quote?.numeroVisible || ''",
    cae: 'SCRUM-1444i · ② sin `numeroVisible`, el número de siempre' },
  { fichero: 'public/dashboard/js/jobRailBlocks.js', de: 'q.numeroVisible || (q.number != null ? `#${q.number}` : \'\')', a: 'q.numeroVisible || \'\'',
    cae: 'SCRUM-1444i · ② sin `numeroVisible`, el número de siempre' },
];

const clases = (n) => String((n && n.className) || '').split(/\s+/);

/** Cómo nombra la ficha el presupuesto: en el subtítulo y en el bloque lateral. */
async function nombres(quote) {
  const banco = cargarDashboard(RAIZ, { rol: 'admin' });
  const job = {
    id: 1444, status: 'en_curso', createdAt: '2026-11-01T09:00:00Z', titulo: 'Caldera',
    customer: { id: 5, name: 'Cliente Ejemplo', phone: '34000000001', mobile: null },
    asignados: [], operario: null, gastos: [], notes: '', albaranes: [], partes: [], direccion: null,
    totalAceptado: 100, totalCobrado: 0, estadoCobro: 'Pendiente', tipoOperacion: 'TRABAJO_UNICO', invoices: [],
    quote: quote && { id: 900, total: 100, currency: 'EUR', paymentTerms: null, ...quote },
  };
  banco.ctx.apiRequest = async () => job;
  banco.ctx.appUserRole = 'admin';
  banco.ctx.appModoEmision = 'fiscal';
  const r = await pintarVista(banco, 'renderJobDetailView', 1444);
  assert.equal(r.error, null, `🔴 SUELO: la ficha del trabajo no monta (${r.error && r.error.message})`);
  const nodos = todos(r.contenedor);
  const sub = nodos.map((n) => String(n.textContent || '')).filter((t) => /^Cliente Ejemplo · Abierto el [^·]+( · |$)/.test(t));
  assert.ok(sub.length >= 1, '🔴 CIEGO: no encuentro el subtítulo de la ficha');
  const lateral = nodos.filter((n) => clases(n).includes('detail-rail')).flatMap((n) => todos(n))
    .filter((n) => !n.hijos.length).map((n) => String(n.textContent).trim()).filter((t) => t.startsWith('#')).map((t) => t.split(' · ')[0]);
  return { subtitulo: sub[sub.length - 1].split(' · ')[2] ?? null, lateral };
}

test('SCRUM-1444i · ① 🔴 una revisión se nombra con su revisión, en el subtítulo y en el lateral', async () => {
  assert.deepEqual(await nombres({ number: 12, numeroVisible: '#12.1' }), { subtitulo: 'Presupuesto #12.1', lateral: ['#12.1'] });
});

test('SCRUM-1444i · ② sin `numeroVisible`, el número de siempre', async () => {
  for (const numeroVisible of [undefined, null]) {
    assert.deepEqual(await nombres({ number: 12, numeroVisible }), { subtitulo: 'Presupuesto #12', lateral: ['#12'] });
  }
});

test('SCRUM-1444i · ③ un trabajo sin presupuesto no nombra ninguno', async () => {
  assert.deepEqual(await nombres(null), { subtitulo: null, lateral: [] });
});
