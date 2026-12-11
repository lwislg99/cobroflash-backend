// SCRUM-2017 · EL PANEL «+ Gastos de este trabajo» DEL EDITOR NO OFRECE UN GASTO YA FACTURADO.
//
// El defecto (S4, yaqu.app, +qa/46, trabajo 77, 10-dic): desde «Presupuesto del trabajo» el editor monta
// el panel de 1898b, y ese panel ofrecía CON CASILLA el gasto 16, ya facturado en F260006. Solo miraba
// `valoradoEn`. Riesgo: cobrar dos veces un gasto por la puerta del editor. La pantalla de 1980 sí lo
// bloquea: «Facturado en F260006», sin casilla.
//
// Aquí se mide, en el banco de vistas (los scripts REALES de `index.html`, la red doblada en `fetch`):
//   ① el gasto con `invoiceId` (la marca de F2 que ya trae `GET /admin/jobs/:id/gastos`) NO tiene casilla,
//      NO cuenta en el «(N)» del botón, y su fila dice «Facturado en {número}» con el texto R8 de 1980
//      (`TEXTOS_PRESUPUESTO_DEL_TRABAJO.motivo.facturado`), el número tomado de `/facturable`;
//   ② fail-closed: la fila que no trae `invoiceId` no se ofrece (como ya pasaba sin `valoradoEn`);
//   ③ el editor de FACTURA (documento suelto): MEDIDO, hoy no monta el panel (nace sin trabajo de
//      origen). Y si un día lo monta, la pieza bloquea igual: se monta a mano con `documentoSuelto`.
//   ④ el contrato del servidor (solo LEÍDO, carril S1): la lista de gastos proyecta `invoiceId`.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Lo que este test caza si alguien lo deshace (A3, SCRUM-1731; catálogo del meta-guard). */
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // El contador y la casilla vuelven a ofrecer lo facturado.
    fichero: 'public/dashboard/js/gastosEnElEditor.js',
    de: 'gastos.filter((g) => sinFacturar(g) && ',
    a: 'gastos.filter((g) => ',
    cae: 'presupuesto: el gasto FACTURADO no cuenta en',
  },
  {
    // Fail-open: la fila sin `invoiceId` pasa por «sin facturar».
    fichero: 'public/dashboard/js/gastosEnElEditor.js',
    de: "Object.prototype.hasOwnProperty.call(g, 'invoiceId') && g.invoiceId === null;",
    a: '!g.invoiceId;',
    cae: 'FAIL-CLOSED: la fila que NO trae `invoiceId` no se ofrece',
  },
  {
    // Sin la fila «Facturado en …», el gasto ni se ve ni dice dónde se cobró.
    fichero: 'public/dashboard/js/gastosEnElEditor.js',
    de: '      if (estaFacturado(g)) {',
    a: '      if (false) {',
    cae: 'presupuesto: el gasto FACTURADO sale SIN casilla',
  },
];

const texto = (n) => String((n && n.textContent) || '').trim();
const textoDe = (n) => todos(n).map(texto).filter(Boolean).join(' ');
const esperar = async (veces = 6) => { for (let i = 0; i < veces; i++) await new Promise((r) => setTimeout(r, 0)); };

const G = (extra) => Object.assign({ currency: 'EUR', date: '2026-12-02T10:00:00Z', tieneFoto: false,
  jobId: 7, quoteId: null, teamMemberId: null, invoiceId: null, valoradoEn: null }, extra);

// El caso de S4 en miniatura: el 16 está FACTURADO (y sin valorar en presupuesto), el 17 está libre.
const GASTOS = () => [
  G({ id: 16, concept: 'Tubería cobre 22 mm (QA-1980)', amount: 55.66, baseAmount: 46, invoiceId: 225 }),
  G({ id: 17, concept: 'Racor latón', amount: 24.2, baseAmount: 20 }),
];
// Lo que contesta `GET /admin/jobs/7/facturable` para esos gastos (forma de `facturableDelTrabajo.ts`).
const FACTURABLE = () => ({
  partes: [],
  gastos: [
    { id: 16, concept: 'Tubería cobre 22 mm (QA-1980)', coste: 46, deTicket: false, valoradoEn: null,
      facturadoEn: { tipo: 'factura', id: 225, numero: 'F260006' } },
    { id: 17, concept: 'Racor latón', coste: 20, deTicket: false, valoradoEn: null, facturadoEn: null },
  ],
  yaFacturadoDelTrabajo: { importe: 100, n: 1 },
});

function red(gastos, { facturable = FACTURABLE(), pedidas = [] } = {}) {
  return {
    navigator: { userAgent: 'banco', language: 'es-ES', onLine: true, serviceWorker: { register: async () => ({}) } },
    fetch: async (url) => {
      const u = String(url);
      pedidas.push(u);
      let cuerpo = {};
      let status = 200;
      if (/\/admin\/customers/.test(u)) cuerpo = [{ id: 3, name: 'Sr. Ruiz', email: 'r@x.es', phone: '34000111222', mobile: null }];
      else if (/\/admin\/merchant$/.test(u)) cuerpo = { id: 1, name: 'Taller', defaultCurrency: 'EUR', clausulasPresupuesto: [] };
      else if (/\/admin\/jobs\/7\/gastos$/.test(u)) cuerpo = { gastos };
      else if (/\/admin\/jobs\/7\/facturable$/.test(u)) {
        if (facturable === null) { status = 500; cuerpo = { error: 'internal_error' }; } else cuerpo = facturable;
      }
      return { ok: status < 400, status, headers: { get: () => 'application/json' }, json: async () => cuerpo, text: async () => JSON.stringify(cuerpo) };
    },
  };
}

/** El editor de PRESUPUESTO que nace del trabajo 7 (la puerta de «Presupuesto del trabajo»). */
async function editorDePresupuesto({ gastos = GASTOS(), facturable } = {}) {
  const pedidas = [];
  const b = cargarDashboard(RAIZ, { red: red(gastos, { facturable, pedidas }) });
  b.ctx.appMerchantId = 1;
  b.ctx.appUserRole = 'admin';
  b.ctx.renderAppView = () => {};
  const plantilla = { name: 'x', currency: 'EUR', lines: [{ concept: 'Mano de obra', qty: 2, price: 45 }], deTrabajo: { jobId: 7, customerId: 3 } };
  const r = await pintarVista(b, 'renderQuotesView', plantilla);
  assert.equal(r.error, null, `🔴 SUELO: el editor no monta: ${r.error && r.error.message}`);
  await esperar(16);
  return { b, r, pedidas };
}

const botonPanel = (raiz) => todos(raiz).filter((n) => n.tagName === 'BUTTON' && /^\+ Gastos de este trabajo \(/.test(texto(n)));
const panelDe = (raiz) => todos(raiz).find((n) => n.dataset && n.dataset.panel === 'gastos-del-trabajo');
const filaPanel = (panel, id) => todos(panel).find((n) => n.dataset && n.dataset.gastoPanel === String(id));
const casillas = (n) => todos(n).filter((x) => x.tagName === 'INPUT' && x.type === 'checkbox');

async function abrirPanel(raiz) {
  const bs = botonPanel(raiz);
  assert.equal(bs.length, 1, `SUELO: no hay botón del panel (${bs.map(texto)})`);
  bs[0].click();
  await esperar();
  const panel = panelDe(raiz);
  assert.ok(panel && !panel.hidden, 'SUELO: el panel no se abre');
  return panel;
}

// ═══ ① EDITOR DE PRESUPUESTO ════════════════════════════════════════════════════════════════════

test('SCRUM-2017 ① · 🔴 presupuesto: el gasto FACTURADO no cuenta en «+ Gastos de este trabajo (N)»', async () => {
  const { r } = await editorDePresupuesto();
  const bs = botonPanel(r.contenedor);
  assert.equal(bs.length, 1, 'SUELO: el editor que nace de un trabajo ofrece el panel');
  assert.equal(texto(bs[0]), '+ Gastos de este trabajo (1)', '🔴 el contador incluye el gasto ya facturado');
});

test('SCRUM-2017 ① · 🔴 presupuesto: el gasto FACTURADO sale SIN casilla y dice «Facturado en F260006»', async () => {
  const { r } = await editorDePresupuesto();
  const panel = await abrirPanel(r.contenedor);
  const libre = filaPanel(panel, 17);
  assert.ok(libre && casillas(libre).length === 1, 'SUELO: el gasto libre (17) sí se ofrece con su casilla');
  const fact = filaPanel(panel, 16);
  assert.ok(fact, '🔴 el gasto facturado no se enseña (1980 lo enseña con dónde está facturado)');
  assert.equal(casillas(fact).length, 0, '🔴 el gasto ya FACTURADO se puede elegir: doble cobro por el editor');
  assert.ok(!todos(fact).some((n) => n.tagName === 'INPUT'), '🔴 el gasto facturado tiene campo de precio');
  assert.ok(textoDe(fact).includes('Facturado en F260006'), `🔴 no dice dónde está facturado (${textoDe(fact)})`);
});

test('SCRUM-2017 ① · el texto de la fila es el R8 de 1980, no uno nuevo (regla 39)', async () => {
  const { b, r } = await editorDePresupuesto();
  const R8 = b.ctx.TEXTOS_PRESUPUESTO_DEL_TRABAJO && b.ctx.TEXTOS_PRESUPUESTO_DEL_TRABAJO.motivo
    && b.ctx.TEXTOS_PRESUPUESTO_DEL_TRABAJO.motivo.facturado;
  assert.equal(typeof R8, 'function', 'SUELO: el banco carga el texto R8 de 1980');
  const panel = await abrirPanel(r.contenedor);
  const fact = filaPanel(panel, 16);
  const frases = todos(fact).map(texto).filter(Boolean);
  assert.ok(frases.includes(R8('F260006')), `🔴 la fila no usa el texto de 1980 (${JSON.stringify(frases)})`);
});

test('SCRUM-2017 ① · 🔴 marcar «todo» en el panel no mete el gasto facturado en las líneas', async () => {
  const { r } = await editorDePresupuesto();
  const panel = await abrirPanel(r.contenedor);
  for (const c of casillas(panel)) { c.checked = true; c.disparar('change'); }
  for (const p of todos(panel).filter((n) => n.tagName === 'INPUT' && n.dataset && n.dataset.precio != null)) {
    p.value = '30'; p.disparar('input');
  }
  const anadir = todos(panel).find((n) => n.tagName === 'BUTTON' && /^Añadir \d+ líneas?$/.test(texto(n)));
  assert.ok(anadir, 'SUELO: hay botón «Añadir»');
  assert.equal(texto(anadir), 'Añadir 1 línea', '🔴 se puede marcar el gasto facturado');
  anadir.click(); await esperar();
  const conceptos = todos(r.contenedor).filter((n) => n.tagName === 'INPUT' || n.tagName === 'TEXTAREA').map((n) => String(n.value || ''));
  assert.ok(conceptos.some((v) => v === 'Racor latón'), 'SUELO: el gasto libre sí entra como línea');
  assert.ok(!conceptos.some((v) => /Tubería cobre 22 mm/.test(v)), '🔴 el gasto facturado entró como línea del documento');
});

test('SCRUM-2017 ① · si `/facturable` falla, el facturado SIGUE bloqueado (el número es lo único que falta)', async () => {
  const { r } = await editorDePresupuesto({ facturable: null });
  assert.equal(texto(botonPanel(r.contenedor)[0]), '+ Gastos de este trabajo (1)', '🔴 sin el número, se vuelve a ofrecer');
  const panel = await abrirPanel(r.contenedor);
  const fact = filaPanel(panel, 16);
  assert.ok(fact && casillas(fact).length === 0, '🔴 sin `/facturable` el gasto facturado recupera la casilla');
});

test('SCRUM-2017 ① · sin ningún gasto facturado no se pide `/facturable` (no se paga por lo que no hace falta)', async () => {
  const { pedidas } = await editorDePresupuesto({ gastos: [G({ id: 17, concept: 'Racor latón', amount: 24.2, baseAmount: 20 })] });
  assert.ok(pedidas.some((u) => /\/admin\/jobs\/7\/gastos$/.test(u)), 'SUELO: se pide la lista');
  assert.ok(!pedidas.some((u) => /\/facturable$/.test(u)), 'se pide `/facturable` sin nada facturado');
});

// ═══ ② FAIL-CLOSED ══════════════════════════════════════════════════════════════════════════════

test('SCRUM-2017 ② · 🔴 FAIL-CLOSED: la fila que NO trae `invoiceId` no se ofrece', async () => {
  const sinDato = G({ id: 18, concept: 'Sin marca', amount: 10, baseAmount: 8 });
  delete sinDato.invoiceId;
  const { r } = await editorDePresupuesto({ gastos: [sinDato, G({ id: 17, concept: 'Racor latón', amount: 24.2, baseAmount: 20 })] });
  assert.equal(texto(botonPanel(r.contenedor)[0]), '+ Gastos de este trabajo (1)', '🔴 se cuenta un gasto que no dice si está facturado');
  const panel = await abrirPanel(r.contenedor);
  assert.ok(filaPanel(panel, 17), 'SUELO: el que sí trae el dato se ofrece');
  assert.equal(filaPanel(panel, 18), undefined, '🔴 se ofrece un gasto sin saber si ya está facturado');
});

// ═══ ③ EDITOR DE FACTURA (documento suelto) ═════════════════════════════════════════════════════

test('SCRUM-2017 ③ · MEDIDO: el editor de FACTURA no monta el panel ni pide los gastos (nace sin trabajo)', async () => {
  const pedidas = [];
  const b = cargarDashboard(RAIZ, { red: red(GASTOS(), { pedidas }) });
  b.ctx.appMerchantId = 1;
  b.ctx.appUserRole = 'admin';
  b.ctx.renderAppView = () => {};
  const r = await pintarVista(b, 'renderDocumentoSueltoView');
  assert.equal(r.error, null, `🔴 SUELO: el editor de factura no monta: ${r.error && r.error.message}`);
  await esperar(16);
  assert.ok(pedidas.some((u) => /\/admin\/(customers|merchant)/.test(u)), 'SUELO: el editor de factura sí habla con la red');
  assert.equal(botonPanel(r.contenedor).length, 0, 'el editor de factura monta el panel: cúbrelo en ③ con el editor entero');
  assert.ok(!pedidas.some((u) => /\/gastos$/.test(u)), 'el editor de factura pide los gastos del trabajo');
});

test('SCRUM-2017 ③ · 🔴 la pieza en modo FACTURA (documentoSuelto) bloquea el facturado igual', async () => {
  const b = cargarDashboard(RAIZ, { red: red(GASTOS()) });
  b.ctx.appMerchantId = 1;
  b.ctx.appUserRole = 'admin';
  const caja = b.ctx.document.createElement('div');
  b.ctx.document.body.appendChild(caja);
  const lineas = [];
  const m = b.ctx.montarGastosDelTrabajoEnEditor(caja, {
    jobId: 7, documentoSuelto: true, enElDocumento: () => new Set(), anadirLinea: (l) => lineas.push(l), despues: () => {},
  });
  await m.pedida; await esperar(8);
  assert.equal(texto(botonPanel(caja)[0]), '+ Gastos de este trabajo (1)', '🔴 en factura, el contador incluye el gasto facturado');
  const panel = await abrirPanel(caja);
  const fact = filaPanel(panel, 16);
  assert.ok(fact && casillas(fact).length === 0, '🔴 en factura, el gasto ya FACTURADO se puede elegir');
  assert.ok(textoDe(fact).includes('Facturado en F260006'), '🔴 en factura, no dice dónde está facturado');
});

// ═══ ④ CONTRATO DEL SERVIDOR (leído, no tocado: carril S1) ══════════════════════════════════════

test('SCRUM-2017 ④ · la lista del trabajo trae `invoiceId`: `CAMPOS_DE_LA_LISTA` lo proyecta y la ruta lo pasa', () => {
  const svc = fs.readFileSync(path.join(RAIZ, 'src/modules/expenses/domain/expenses.service.ts'), 'utf8');
  const ini = svc.indexOf('const CAMPOS_DE_LA_LISTA = {');
  assert.ok(ini >= 0, 'CIEGO: no encuentro `CAMPOS_DE_LA_LISTA`');
  const fin = svc.indexOf('} as const;', ini);
  assert.ok(fin > ini, 'CIEGO: no encuentro el cierre de `CAMPOS_DE_LA_LISTA`');
  // Por LÍNEA y anclado al principio: una propiedad comentada (`// invoiceId: true`) no casa.
  const bloque = svc.slice(ini, fin);
  assert.ok(/^\s*concept:\s*true\b/m.test(bloque), 'SUELO: el bloque leído es la proyección (lleva `concept`)');
  assert.ok(/^\s*invoiceId:\s*true\b/m.test(bloque),'🔴 la lista de gastos ya no proyecta `invoiceId`: el panel queda sin marca (y no ofrece nada)');
  const rutas = fs.readFileSync(path.join(RAIZ, 'src/modules/jobs/app/routes/jobs.routes.ts'), 'utf8');
  const r = rutas.indexOf("router.get('/:id/gastos'");
  assert.ok(r >= 0, 'CIEGO: no encuentro `GET /:id/gastos`');
  const cuerpo = rutas.slice(r, rutas.indexOf('router.', r + 10));
  assert.ok(/listExpenses\(/.test(cuerpo) && /\.\.\.g\b/.test(cuerpo), '🔴 la ruta ya no devuelve la fila de `listExpenses` entera');
});
