// tests/scrum2014-pestana-facturas.test.mjs — SCRUM-2014 Pieza 1 (S4): «Factura del trabajo», A LA VISTA
//
// Literal del fundador (10-dic 20:24Z): «tiene que estar en una de las pestañas más a la vista». Decisión
// `decision-2014-facturar` = opcion-1 (eventos.log, 2026-12-11T07:02:39.280Z). Esta pieza es la parte de
// la opción 1 que NO toca la emisión ni pide textos nuevos:
//   ① la pestaña «Facturas» existe SIEMPRE para el admin con el documento suelto en factura, aunque el
//     trabajo no tenga facturas todavía (antes solo nacía con alguna: justo cuando no hacía falta);
//   ② dentro, arriba, su barra con «Factura del trabajo» (R1) como SECUNDARIA, como «+ Gasto» en Gastos;
//   ③ el botón ya NO está en el «⋯» de la cabecera: un sitio por acción;
//   ④ la misma veta fail-closed de siempre (regla 24): sin facturación o con rol técnico, ni barra ni
//     pestaña vacía;
//   ⑤ con facturas, una sola sección: la barra arriba y la lista debajo;
//   ⑥ pulsarlo abre la MISMA selección de siempre (la emisión no cambia en esta pieza).
// La Pieza 2 (el editor de factura con lo elegido) espera el sí del fundador para cambiar la emisión
// (regla 40): aquí no se construye nada de ella.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Lo que este test tiene que tumbar (SCRUM-1387). */
export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/jobDetailView.js',
    // Re-anclada al reestructurar para SCRUM-319 (la lista solo se monta si queda algo): misma mutación,
    // la sección vuelve a nacer SOLO con facturas.
    de: '  if (lista || facturaTrabajoBtn) {',
    a: '  if (lista) {',
    cae: 'SCRUM-2014 · ① ② la pestaña «Facturas» existe sin facturas, con «Factura del trabajo» dentro como secundaria' },
  { fichero: 'public/dashboard/js/jobDetailView.js',
    de: "facturaTrabajoBtn.className = 'btn-secondary btn-sm job-toolbar-btn-44';",
    a: "facturaTrabajoBtn.className = 'btn-primary btn-sm job-toolbar-btn-44';",
    cae: 'SCRUM-2014 · ① ② la pestaña «Facturas» existe sin facturas, con «Factura del trabajo» dentro como secundaria' },
  { fichero: 'public/dashboard/js/jobDetailView.js',
    de: '    factSec.appendChild(facturasBarra);',
    a: '    factSec.appendChild(facturasBarra); enCabecera(\'btnPresupuestoDelTrabajo\', facturaTrabajoBtn.cloneNode(true));',
    cae: 'SCRUM-2014 · ③ el botón ya no está en el «⋯» ni en la cabecera' },
  { fichero: 'public/dashboard/js/jobDetailView.js',
    // Re-anclada con la de arriba (SCRUM-319): la lista vuelve a ir ENCIMA de la barra.
    de: '    if (lista) factSec.appendChild(lista);',
    a: '    if (lista) factSec.insertBefore(lista, factSec.children[1] || null);',
    cae: 'SCRUM-2014 · ⑤ con facturas: UNA sección, la barra arriba y la lista debajo' },
];

const texto = (n) => String((n && n.textContent) || '').trim();
const esperar = async (veces = 14) => { for (let i = 0; i < veces; i++) await new Promise((r) => setTimeout(r, 0)); };
const attr = (n, a) => (n && typeof n.getAttribute === 'function' ? n.getAttribute(a) : null);
const clases = (n) => String((n && n.className) || '').split(/\s+/);
const tiene = (n, c) => clases(n).includes(c);
const porDataset = (raiz, k, v) => todos(raiz).filter((n) => n.dataset && n.dataset[k] !== undefined && (v === undefined || n.dataset[k] === v));

const FACTURA = { id: 31, number: 'F-2026-031', status: 'issued', total: '121.00', currency: 'EUR', createdAt: '2026-12-02T09:00:00Z' };

async function montar({ rol = 'admin', documento = 'factura', invoices = [] } = {}) {
  const banco = cargarDashboard(RAIZ);
  const job = {
    id: 7, status: 'en_curso', createdAt: '2026-12-01T09:00:00Z', titulo: 'Reforma baño',
    customer: { id: 3, name: 'Sr. Ruiz' }, asignados: [], operario: null, quoteId: null, quote: null,
    albaranes: [], partes: [], notes: '', direccion: null, invoices,
  };
  const llamadas = [];
  banco.ctx.apiRequest = async (u, opts = {}) => {
    llamadas.push({ u, metodo: opts.method || 'GET' });
    if (/\/admin\/jobs\/7\/facturable$/.test(u)) return { partes: [], gastos: [], yaFacturadoDelTrabajo: null };
    if (/\/admin\/team/.test(u)) return [];
    if (/\/admin\/merchant/.test(u)) return { name: 'Taller', timezone: 'UTC' };
    if (/\/admin\/partes/.test(u)) return { partes: [] };
    if (/\/admin\/providers/.test(u)) return [];
    if (/\/admin\/jobs\/7\/gastos$/.test(u)) return { gastos: [] };
    if (/^\/admin\/jobs\/7$/.test(u)) return job;
    return {};
  };
  banco.ctx.appUserRole = rol;
  banco.ctx.appDocumentoSuelto = documento;
  banco.ctx.appState = banco.ctx.appState || {};
  banco.ctx.showToast = () => {};
  const enOverflow = [];
  const overflowOriginal = banco.ctx.overflowMenu;
  banco.ctx.overflowMenu = (els, o) => { enOverflow.push(...els); return overflowOriginal(els, o); };
  const r = await pintarVista(banco, 'renderJobDetailView', 7);
  assert.equal(r.error, null, `🔴 SUELO: la ficha no monta (${r.error && r.error.message})`);
  await esperar();
  const nodos = todos(r.contenedor);
  const secciones = nodos.filter((n) => n.dataset && n.dataset.seccion === 'facturas');
  const botones = nodos.filter((n) => attr(n, 'data-emision-de-todo-el-trabajo') === '1');
  const head = nodos.find((n) => tiene(n, 'detail-head'));
  const enCabecera = head ? todos(head).filter((n) => attr(n, 'data-emision-de-todo-el-trabajo') === '1') : [];
  const tira = nodos.find((n) => attr(n, 'role') === 'tablist');
  const pestanas = tira ? todos(tira).filter((n) => attr(n, 'role') === 'tab').map(texto) : [];
  return { banco, r, llamadas, secciones, botones, enOverflow, enCabecera, pestanas };
}

test('SCRUM-2014 · ① ② la pestaña «Facturas» existe sin facturas, con «Factura del trabajo» dentro como secundaria', async () => {
  const m = await montar();
  assert.equal(m.secciones.length, 1, 'una sección «Facturas» aunque el trabajo no tenga ninguna');
  const sec = m.secciones[0];
  const h3 = [...sec.children].find((n) => n.tagName === 'H3');
  assert.equal(texto(h3), 'Facturas', 'el rótulo es el h3 de siempre (sin texto nuevo)');
  assert.ok(m.pestanas.includes('Facturas'), `es pestaña de la ficha (pestañas: ${m.pestanas.join(' · ')})`);
  assert.equal(m.botones.length, 1, 'un solo «Factura del trabajo» en toda la ficha');
  const boton = m.botones[0];
  assert.ok(todos(sec).includes(boton), 'el botón vive DENTRO de la pestaña «Facturas»');
  assert.equal(texto(boton), 'Factura del trabajo', 'R1, ya firmado (SCRUM-1656 c.23292)');
  assert.ok(tiene(boton, 'btn-secondary') && tiene(boton, 'job-toolbar-btn-44'), 'secundaria y de 44 px, como «+ Gasto»');
  assert.ok(!tiene(boton, 'btn-primary'), 'no compite con la primaria de la ficha');
  assert.equal(sec.children[1] && todos(sec.children[1]).includes(boton), true, 'la barra va justo debajo del h3, arriba');
});

test('SCRUM-2014 · ③ el botón ya no está en el «⋯» ni en la cabecera', async () => {
  const m = await montar();
  assert.equal(m.enOverflow.filter((n) => attr(n, 'data-emision-de-todo-el-trabajo') === '1').length, 0, 'fuera del «⋯»');
  assert.equal(m.enCabecera.length, 0, 'tampoco suelto en la cabecera');
  assert.equal(m.banco.ctx.JOB_ACTION_REGISTRY.some((a) => a.id === 'btnFacturaDelTrabajo'), false,
    'el registro de acciones de cabecera ya no lo declara');
  // Control positivo: su gemela sigue en el «⋯» (D3: no se ha pedido moverla).
  assert.equal(m.enOverflow.filter((n) => attr(n, 'data-presupuesto-de-todo-el-trabajo') === '1').length, 1,
    'CONTROL: «Presupuesto del trabajo» sigue en el «⋯»');
});

test('SCRUM-2014 · ④ sin facturación o con rol técnico: ni barra ni pestaña vacía (regla 24, fail-closed)', async () => {
  // `null` y no `undefined`: `undefined` cae en el valor por defecto de `montar` ('factura').
  for (const caso of [{ documento: 'no' }, { documento: 'justificante' }, { documento: null }, { rol: 'tecnico' }]) {
    const m = await montar(caso);
    assert.equal(m.botones.length, 0, `${JSON.stringify(caso)}: sin botón`);
    assert.equal(m.secciones.length, 0, `${JSON.stringify(caso)}: sin pestaña «Facturas» vacía`);
    assert.ok(!m.pestanas.includes('Facturas'), `${JSON.stringify(caso)}: la tira no la enseña`);
  }
});

test('SCRUM-2014 · ⑤ con facturas: UNA sección, la barra arriba y la lista debajo', async () => {
  const m = await montar({ invoices: [FACTURA] });
  assert.equal(m.secciones.length, 1, 'no se duplica la sección');
  const sec = m.secciones[0];
  const hijos = [...sec.children];
  const iBarra = hijos.findIndex((n) => todos(n).includes(m.botones[0]));
  const iLista = hijos.findIndex((n) => tiene(n, 'job-doc-list'));
  assert.ok(iBarra === 1, `la barra, justo debajo del h3 (posición ${iBarra})`);
  assert.ok(iLista > iBarra, `la lista, debajo de la barra (barra ${iBarra}, lista ${iLista})`);
  // (El mini-DOM del banco no saca texto de un `innerHTML`: se cuenta la fila, no su número.)
  assert.equal(todos(hijos[iLista]).filter((n) => tiene(n, 'job-doc-row')).length, 1, 'la factura del trabajo se lista');
  // Sin facturación, la lista de lo facturado se sigue viendo (es de hoy), pero sin barra.
  const sin = await montar({ invoices: [FACTURA], documento: 'no' });
  assert.equal(sin.secciones.length, 1, 'CONTROL: con facturas y sin facturación, la sección de hoy sigue');
  assert.equal(sin.botones.length, 0, 'pero sin el botón');
});

test('SCRUM-2014 · ⑥ pulsarlo abre la selección de siempre, sin emitir', async () => {
  const m = await montar();
  m.botones[0].click();
  await esperar();
  assert.ok(porDataset(m.r.contenedor, 'facturaDelTrabajo', '7')[0], 'pinta la factura del trabajo (selección R3)');
  assert.equal(m.llamadas.filter((l) => l.metodo !== 'GET').length, 0, 'abrir no escribe nada');
  assert.ok(m.llamadas.some((l) => /\/admin\/jobs\/7\/facturable$/.test(l.u)), 'carga lo facturable del trabajo');
});
