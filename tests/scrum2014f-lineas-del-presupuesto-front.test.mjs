// tests/scrum2014f-lineas-del-presupuesto-front.test.mjs — SCRUM-2014f, la PANTALLA (S1)
//
// «Factura del trabajo» de un trabajo que viene de un presupuesto ACEPTADO: sus líneas entran SOLAS en la
// factura. Hasta hoy la selección decía «Base 0,00 €» y el editor se abría sin ellas (S6, SCRUM-2014 c.23394 ②).
// El servidor dice si el presupuesto entra (`facturable.presupuesto.seleccionable`, scrum2014f); la pantalla
// solo lo pinta, con 0 textos nuevos.
//
// Se mide en el banco de vistas: la ficha REAL de `public/` con los scripts de `index.html`, doblando solo la
// red. Ninguna factura sale de aquí: el POST lo contesta el doble.
//
//   ① Con presupuesto: el pie lo cuenta sin marcar nada, «Abrir factura» vale, su gasto va «en el presupuesto»
//      sin casilla, y el editor se abre con SUS líneas delante de lo elegido.
//   ② «Emitir factura» manda `presupuestoId` con lo editado, `parteIds` y `gastoIds` (sin el gasto del presupuesto).
//   ③ CONTROL NEGATIVO: sin presupuesto, o no seleccionable, la pantalla y el cuerpo son los de antes.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Lo que este test tiene que tumbar (SCRUM-1387). */
export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/presupuestoDelTrabajo.js',
    de: 'const cuerpo = pres ? { ...delEditor, presupuestoId: Number(pres.id) } : delEditor;',
    a: 'const cuerpo = delEditor;',
    cae: 'SCRUM-2014f · ② «Emitir factura» manda presupuestoId con lo editado, y el gasto del presupuesto no va en gastoIds' },
  { fichero: 'public/dashboard/js/presupuestoDelTrabajo.js',
    de: 'const lineas = pres ? pres.lineas.map((l) => ({ ...l })) : [];',
    a: 'const lineas = [];',
    cae: 'SCRUM-2014f · ① con presupuesto: el pie lo cuenta, «Abrir factura» vale sin marcar nada y el editor trae SUS líneas delante' },
  { fichero: 'public/dashboard/js/presupuestoDelTrabajo.js',
    de: "const pres = fac && datos.presupuesto && datos.presupuesto.seleccionable === true && Array.isArray(datos.presupuesto.lineas)",
    a: "const pres = fac && datos.presupuesto && Array.isArray(datos.presupuesto.lineas)",
    cae: 'SCRUM-2014f · ③ CONTROL NEGATIVO: un presupuesto NO seleccionable no entra; la pantalla y el cuerpo, los de antes' },
];

const texto = (n) => String((n && n.textContent) || '').trim();
const esperar = async (veces = 20) => { for (let i = 0; i < veces; i++) await new Promise((r) => setTimeout(r, 0)); };
const respirar = () => new Promise((r) => setTimeout(r, 60));
const attr = (n, a) => (n && typeof n.getAttribute === 'function' ? n.getAttribute(a) : null);
const porDataset = (raiz, k, v) => todos(raiz).filter((n) => n.dataset && n.dataset[k] !== undefined && (v === undefined || n.dataset[k] === v));
const botones = (raiz, t) => todos(raiz).filter((n) => n.tagName && /^button$/i.test(n.tagName) && texto(n) === t);
const casillaDe = (fila) => todos(fila).find((n) => n.tagName && /^input$/i.test(n.tagName) && n.type === 'checkbox');
const clase = (n) => String((n && n.className) || '').split(/\s+/);

const L = (concept, qty, price, tax) => ({ concept, qty, price, tax });
const PRESUPUESTO = (extra = {}) => ({
  id: 600, numero: '#18', seleccionable: true, gastoIds: [41],
  lineas: [L('Cambio de bañera por plato de ducha', 1, 900, 0.21), L('Mampara', 1, 200, 0.21), L('Tubería cobre 22 mm', 1, 60, 0.21)],
  base: 1160, total: 1403.6, ivaPorTipo: [{ tipo: 21, base: 1160, cuota: 243.6 }], ...extra,
});
const FACTURABLE = (presupuesto) => ({
  partes: [
    { id: 1, numero: 'PT-2026-012', fecha: '2026-12-03T08:00:00Z', nLineas: 1, seleccionable: true,
      lineas: [L('Extra: sellado', 1, 40, 0.21)], base: 40, total: 48.4, ivaPorTipo: [{ tipo: 21, base: 40, cuota: 8.4 }] },
  ],
  gastos: [
    { id: 41, concept: 'Tubería cobre 22 mm', fecha: '2026-12-03', coste: 46, deTicket: false,
      valoradoEn: { quoteId: 600, numeroVisible: '#18', importe: 60 }, facturadoEn: null },
    { id: 42, concept: 'Desplazamiento', fecha: '2026-12-03', coste: 15, deTicket: true, valoradoEn: null, facturadoEn: null },
  ],
  yaFacturadoDelTrabajo: { importe: 0, n: 0 },
  ...(presupuesto ? { presupuesto } : {}),
});

async function montar(presupuesto) {
  const red = {
    navigator: { userAgent: 'banco', language: 'es-ES', onLine: true, serviceWorker: { register: async () => ({}) } },
    fetch: async (url) => {
      const u = String(url);
      let cuerpo = {};
      if (/\/admin\/customers/.test(u)) cuerpo = [{ id: 3, name: 'Sr. Ruiz' }];
      else if (/\/admin\/merchant/.test(u)) cuerpo = { id: 1, name: 'Taller', defaultCurrency: 'EUR' };
      return { ok: true, status: 200, headers: { get: () => 'application/json' }, json: async () => cuerpo, text: async () => '' };
    },
  };
  const banco = cargarDashboard(RAIZ, { red });
  const job = {
    id: 7, status: 'en_curso', createdAt: '2026-12-01T09:00:00Z', titulo: 'Reforma baño',
    customer: { id: 3, name: 'Sr. Ruiz' }, asignados: [], operario: null, quoteId: 600, quote: null,
    albaranes: [], partes: [], notes: '', direccion: null, invoices: [],
  };
  const llamadas = [];
  banco.ctx.apiRequest = async (u, opts = {}) => {
    llamadas.push({ u, metodo: opts.method || 'GET', cuerpo: opts.body ? JSON.parse(opts.body) : null });
    if (/\/admin\/jobs\/7\/facturable$/.test(u)) return structuredClone(FACTURABLE(presupuesto));
    if (/\/admin\/jobs\/7\/facturar$/.test(u)) return { ok: true, factura: { id: 900, number: 'F-2026-0900', total: '1452.00', currency: 'EUR' } };
    if (/\/admin\/customers/.test(u)) return [{ id: 3, name: 'Sr. Ruiz' }];
    if (/\/admin\/team/.test(u)) return [];
    if (/\/admin\/merchant/.test(u)) return { id: 1, name: 'Taller', timezone: 'UTC', defaultCurrency: 'EUR' };
    if (/\/admin\/partes/.test(u)) return { partes: [] };
    if (/\/admin\/providers/.test(u)) return [];
    if (/\/admin\/jobs\/7\/gastos$/.test(u)) return { gastos: [] };
    if (/^\/admin\/jobs\/7$/.test(u)) return job;
    return {};
  };
  banco.ctx.appUserRole = 'admin';
  banco.ctx.appDocumentoSuelto = 'factura';
  banco.ctx.appMerchantId = 1;
  banco.ctx.appState = banco.ctx.appState || {};
  banco.ctx.showToast = () => {};
  const r = await pintarVista(banco, 'renderJobDetailView', 7);
  assert.equal(r.error, null, `🔴 SUELO: la ficha no monta (${r.error && r.error.message})`);
  await esperar();
  banco.ctx.renderAppView = () => {};
  const boton = todos(r.contenedor).find((n) => attr(n, 'data-emision-de-todo-el-trabajo') === '1');
  assert.ok(boton, 'SUELO: el admin en modo factura tiene «Factura del trabajo»');
  boton.click();
  await esperar();
  const seleccion = porDataset(r.contenedor, 'facturaDelTrabajo', '7')[0];
  assert.ok(seleccion, 'SUELO: la selección se pinta');
  return { banco, r, llamadas, seleccion };
}

const filaGasto = (p, id) => porDataset(p, 'gastoElegible', String(id))[0];
const pieDe = (p) => texto(todos(p).find((n) => clase(n).includes('presupuesto-trabajo__total')));
const abrirDe = (p) => botones(p, 'Abrir factura')[0];
const filasDelEditor = (ed) => todos(ed).filter((n) => clase(n).includes('quote-line'));
const conceptoDe = (fila) => todos(fila).find((n) => n.tagName === 'INPUT' && n.placeholder === 'Concepto / servicio');
const emitirDelEditor = (ed) => todos(ed).find((n) => n.tagName === 'BUTTON' && /^Emitir/.test(texto(n)));
const postsAFacturar = (ll) => ll.filter((l) => l.metodo === 'POST' && /\/facturar$/.test(l.u));

async function abrirYEmitir(m, { marcarParte = false } = {}) {
  if (marcarParte) { const c = casillaDe(porDataset(m.seleccion, 'parteElegible', '1')[0]); c.checked = true; c.disparar('change'); }
  abrirDe(m.seleccion).click();
  await esperar();
  await respirar();
  const ed = porDataset(m.r.contenedor, 'editorFacturaDelTrabajo', '7')[0];
  assert.ok(ed, '🔴 «Abrir factura» no monta el editor');
  return ed;
}

test('SCRUM-2014f · ① con presupuesto: el pie lo cuenta, «Abrir factura» vale sin marcar nada y el editor trae SUS líneas delante', async () => {
  const m = await montar(PRESUPUESTO());
  assert.match(pieDe(m.seleccion), /Base 1\.160,00/, `🔴 el pie no cuenta el presupuesto: «${pieDe(m.seleccion)}»`);
  assert.equal(abrirDe(m.seleccion).disabled, false, '«Abrir factura» vale sin marcar nada: el presupuesto ya entra');
  const g41 = filaGasto(m.seleccion, 41);
  assert.equal(casillaDe(g41), undefined, 'el gasto que el presupuesto valora no se elige aparte');
  // El banco NO agrega `textContent` (su nota 4): el rótulo se lee en SU nodo, no en la fila.
  const rotulo = todos(g41).find((n) => clase(n).includes('gastos-editor__valorado'));
  assert.match(texto(rotulo), /en el presupuesto #18/, 'y lo dice con el rótulo que ya existe');
  assert.ok(casillaDe(filaGasto(m.seleccion, 42)), 'el otro gasto sí se elige');
  const ed = await abrirYEmitir(m, { marcarParte: true });
  const conceptos = filasDelEditor(ed).map((f) => conceptoDe(f).value);
  assert.deepEqual(conceptos, ['Cambio de bañera por plato de ducha', 'Mampara', 'Tubería cobre 22 mm', 'Extra: sellado'],
    'las del presupuesto, PRIMERO; luego el parte elegido');
});

test('SCRUM-2014f · ② «Emitir factura» manda presupuestoId con lo editado, y el gasto del presupuesto no va en gastoIds', async () => {
  const m = await montar(PRESUPUESTO());
  const ed = await abrirYEmitir(m, { marcarParte: true });
  emitirDelEditor(ed).disparar('click');
  await esperar();
  await respirar();
  const [post] = postsAFacturar(m.llamadas);
  assert.ok(post, '🔴 «Emitir factura» no llamó a /facturar');
  assert.equal(post.cuerpo.presupuestoId, 600, 'el presupuesto viaja');
  assert.deepEqual(post.cuerpo.parteIds, [1]);
  assert.deepEqual(post.cuerpo.gastoIds, [], 'el gasto 41 va dentro del presupuesto, no elegido aparte');
  assert.deepEqual(post.cuerpo.lines.map((l) => l.concept), ['Cambio de bañera por plato de ducha', 'Mampara', 'Tubería cobre 22 mm', 'Extra: sellado']);
  assert.equal(postsAFacturar(m.llamadas).length, 1);
});

test('SCRUM-2014f · ③ CONTROL NEGATIVO: un presupuesto NO seleccionable no entra; la pantalla y el cuerpo, los de antes', async () => {
  for (const presupuesto of [null, PRESUPUESTO({ seleccionable: false, motivo: 'facturado', documento: { tipo: 'factura', id: 5, numero: 'F-5' } })]) {
    const m = await montar(presupuesto);
    assert.match(pieDe(m.seleccion), /Base 0,00/, 'sin nada marcado, base 0 como antes');
    assert.equal(abrirDe(m.seleccion).disabled, true, 'sin marcar nada no se abre');
    assert.ok(casillaDe(filaGasto(m.seleccion, 41)), 'el gasto se elige como antes (un presupuesto no cobra)');
    const ed = await abrirYEmitir(m, { marcarParte: true });
    assert.deepEqual(filasDelEditor(ed).map((f) => conceptoDe(f).value), ['Extra: sellado']);
    emitirDelEditor(ed).disparar('click');
    await esperar();
    await respirar();
    const [post] = postsAFacturar(m.llamadas);
    assert.ok(post);
    assert.equal('presupuestoId' in post.cuerpo, false, JSON.stringify(post.cuerpo));
  }
});
