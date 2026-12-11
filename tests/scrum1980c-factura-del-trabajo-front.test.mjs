// tests/scrum1980c-factura-del-trabajo-front.test.mjs — SCRUM-1980 Fase 2, la PANTALLA (S1)
//
// «Factura del trabajo»: la pantalla de la Fase 1 (`presupuestoDelTrabajo.js`) en modo factura, abierta
// desde el «⋯» de la ficha del trabajo. Se mide en el banco de vistas (la ficha REAL de `public/`, con
// los scripts de `index.html`), doblando solo `apiRequest`.
//
// Lo que fija:
//   ① el botón R1: solo admin, solo con el documento suelto en factura, y en el «⋯».
//   ② la selección en factura: lo FACTURADO (parte o gasto) sin casilla y con su enlace; lo valorado en un
//     presupuesto SÍ se elige (un presupuesto no cobra); cada gasto con su IVA, el de la casa preseleccionado.
//   ③ y ④ · SE MUDARON A `tests/scrum2014c-editor-factura-del-trabajo.test.mjs` (SCRUM-2014 Pieza 2, cambio
//     de exigencia DECLARADO en docs/master/SCRUM-2014.md, «Pieza 2 · PANTALLA»). La revisión de solo
//     lectura («Revisar y emitir» R18, la pregunta R19, «Cancelar») ya no existe: la primaria es «Abrir
//     factura» (T1) y abre el editor de factura. Allí se exige lo mismo y más: que no emita al abrir, que
//     «Emitir factura» mande lo EDITADO con lo elegido a /facturar y lleve a la factura, el cruce con R21,
//     «Emitir» apagado y recarga de la lista (ahora por T3), y el error genérico con reintento.
//   ⑤ sin nada que facturar: R23f y sin primaria.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Lo que este test tiene que tumbar (SCRUM-1387). */
export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/jobDetailView.js',
    de: "if (window.appUserRole === 'admin' && window.appDocumentoSuelto === 'factura'",
    a: "if (window.appUserRole === 'admin'",
    cae: 'SCRUM-1980c · ① el botón «Factura del trabajo» está en el «⋯» SOLO para el admin y SOLO en modo factura' },
  // SCRUM-2014 Pieza 2 · las mutaciones de ③ y ④ se mudaron con sus casos a scrum2014c (la de ④, igual;
  // la de ③ apuntaba al cuerpo de la revisión vieja, que ya no existe: allí la sustituye la de `gastoIds`).
  { fichero: 'public/dashboard/js/presupuestoDelTrabajo.js',
    de: 'const bloqueadoPorPresupuesto = (g) => !fac && g.valoradoEn;',
    a: 'const bloqueadoPorPresupuesto = (g) => g.valoradoEn;',
    cae: 'SCRUM-1980c · ② en factura: lo facturado sin casilla y con su enlace; lo valorado en presupuesto SÍ; IVA por gasto' },
];

const texto = (n) => String((n && n.textContent) || '').trim();
const textoDe = (n) => todos(n).map(texto).filter(Boolean).join(' ');
const esperar = async (veces = 14) => { for (let i = 0; i < veces; i++) await new Promise((r) => setTimeout(r, 0)); };
const attr = (n, a) => (n && typeof n.getAttribute === 'function' ? n.getAttribute(a) : null);
const porDataset = (raiz, k, v) => todos(raiz).filter((n) => n.dataset && n.dataset[k] !== undefined && (v === undefined || n.dataset[k] === v));
const botones = (raiz, t) => todos(raiz).filter((n) => n.tagName && /^button$/i.test(n.tagName) && texto(n) === t);
const casillaDe = (fila) => todos(fila).find((n) => n.tagName && /^input$/i.test(n.tagName) && n.type === 'checkbox');

const L = (concept, qty, price, tax) => ({ concept, qty, price, tax });
const FACTURABLE = () => ({
  partes: [
    { id: 1, numero: 'PT-2026-012', fecha: '2026-12-03T08:00:00Z', nLineas: 1, seleccionable: true,
      lineas: [L('Montaje', 2, 40, 0.21)], base: 80, total: 96.8, ivaPorTipo: [{ tipo: 21, base: 80, cuota: 16.8 }] },
    { id: 4, numero: 'PT-2026-009', fecha: '2026-11-28T08:00:00Z', nLineas: 1, seleccionable: false, motivo: 'facturado',
      documento: { tipo: 'factura', id: 31, numero: 'F-2026-031' }, lineas: [L('x', 1, 1, 0.21)], base: 1, total: 1.21, ivaPorTipo: [] },
  ],
  gastos: [
    { id: 41, concept: 'Tubería cobre 22 mm', fecha: '2026-12-03', coste: 46, deTicket: false, valoradoEn: null, facturadoEn: null },
    { id: 43, concept: 'Grifo monomando', fecha: '2026-12-05', coste: 49.59, deTicket: false,
      valoradoEn: { quoteId: 61, numeroVisible: '#44', importe: 80 }, facturadoEn: null },
    { id: 44, concept: 'Ya cobrado', fecha: '2026-12-02', coste: 9, deTicket: false, valoradoEn: null,
      facturadoEn: { tipo: 'factura', id: 57, numero: 'F-2026-057' } },
  ],
  yaFacturadoDelTrabajo: { importe: 10, n: 1 },
});

async function montar({ rol = 'admin', documento = 'factura', facturable = FACTURABLE(), alEmitir = null } = {}) {
  const banco = cargarDashboard(RAIZ);
  const job = {
    id: 7, status: 'en_curso', createdAt: '2026-12-01T09:00:00Z', titulo: 'Reforma baño',
    customer: { id: 3, name: 'Sr. Ruiz' }, asignados: [], operario: null, quoteId: null, quote: null,
    albaranes: [], partes: [], notes: '', direccion: null, invoices: [],
  };
  const llamadas = [];
  const navs = [];
  const avisos = [];
  banco.ctx.apiRequest = async (u, opts = {}) => {
    llamadas.push({ u, metodo: opts.method || 'GET', cuerpo: opts.body ? JSON.parse(opts.body) : null });
    if (/\/admin\/jobs\/7\/facturable$/.test(u)) return structuredClone(facturable);
    if (/\/admin\/jobs\/7\/facturar$/.test(u)) {
      if (alEmitir) return alEmitir();
      return { ok: true, factura: { id: 900, number: 'F-2026-0900', total: '132.40', currency: 'EUR' } };
    }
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
  banco.ctx.showToast = (t, tipo) => avisos.push({ t, tipo });
  const enOverflow = [];
  const overflowOriginal = banco.ctx.overflowMenu;
  banco.ctx.overflowMenu = (els, o) => { enOverflow.push(...els); return overflowOriginal(els, o); };
  const r = await pintarVista(banco, 'renderJobDetailView', 7);
  assert.equal(r.error, null, `🔴 SUELO: la ficha no monta (${r.error && r.error.message})`);
  await esperar();
  banco.ctx.renderAppView = (vista, params) => navs.push({ vista, params });
  // SCRUM-2014 (decision-2014-facturar = opcion-1): el botón salió del «⋯» a la barra de la pestaña
  // «Facturas». Se busca AHÍ, y en ningún otro sitio (ni en el «⋯» ni suelto).
  assert.equal(enOverflow.filter((n) => attr(n, 'data-emision-de-todo-el-trabajo') === '1').length, 0, 'ya no está en el «⋯»');
  const enDom = todos(r.contenedor).filter((n) => attr(n, 'data-emision-de-todo-el-trabajo') === '1');
  const secFacturas = todos(r.contenedor).filter((n) => n.dataset && n.dataset.seccion === 'facturas');
  const boton = enDom.filter((n) => secFacturas.some((s) => todos(s).includes(n)));
  assert.equal(enDom.length, boton.length, 'el botón no se pinta fuera de la pestaña «Facturas»');
  return { banco, r, llamadas, navs, avisos, boton: boton[0] || null };
}

async function abrir(opts) {
  const m = await montar(opts);
  assert.ok(m.boton, 'SUELO: el admin en modo factura tiene el botón');
  m.boton.click();
  await esperar();
  const pantalla = porDataset(m.r.contenedor, 'facturaDelTrabajo', '7')[0];
  assert.ok(pantalla, '🔴 pulsar el botón no pinta la factura del trabajo');
  return { ...m, pantalla };
}

const filaGasto = (p, id) => porDataset(p, 'gastoElegible', String(id))[0];
const ivaDe = (p, id) => porDataset(p, 'ivaDelGasto', String(id))[0];
const precioDe = (p, id) => porDataset(p, 'precio', String(id))[0];
const teclear = (input, v) => { input.value = v; input.disparar('input'); };
const elegir = (select, v) => { select.value = String(v); select.disparar('change'); };

test('SCRUM-1980c · ① el botón «Factura del trabajo» está en el «⋯» SOLO para el admin y SOLO en modo factura', async () => {
  // Nombre conservado (lo citan el catálogo de mutaciones y los registros); desde SCRUM-2014 el sitio es
  // la pestaña «Facturas», no el «⋯» — lo que no cambia es el SOLO admin y SOLO en modo factura.
  const admin = await montar();
  assert.ok(admin.boton, 'el admin con facturación lo tiene');
  assert.equal(texto(admin.boton), 'Factura del trabajo');
  assert.equal(admin.banco.ctx.JOB_ACTION_REGISTRY.some((a) => a.id === 'btnFacturaDelTrabajo'), false, 'ya no es acción de cabecera (SCRUM-2014)');
  assert.equal((await montar({ documento: 'no' })).boton, null, 'sin facturación (regla 24) no se ofrece');
  assert.equal((await montar({ rol: 'tecnico' })).boton, null, 'el técnico no lo ve');
});

test('SCRUM-1980c · ② en factura: lo facturado sin casilla y con su enlace; lo valorado en presupuesto SÍ; IVA por gasto', async () => {
  const { pantalla, navs } = await abrir();
  assert.ok(textoDe(pantalla).includes('¿Qué entra en la factura?'), 'R3');
  const ya = filaGasto(pantalla, 44);
  assert.ok(ya, 'el gasto facturado se ve');
  assert.equal(casillaDe(ya), undefined, 'sin casilla');
  const aLaFactura = todos(ya).find((n) => attr(n, 'data-abre-factura') === '57');
  assert.equal(texto(aLaFactura), 'Facturado en F-2026-057', 'R8 con su número');
  aLaFactura.click();
  assert.deepEqual(JSON.parse(JSON.stringify(navs.at(-1))), { vista: 'invoice-detail', params: { invoiceId: 57 } });
  assert.ok(casillaDe(filaGasto(pantalla, 43)), 'valorado en un presupuesto: en la factura SÍ se elige');
  for (const id of [41, 43]) assert.equal(ivaDe(pantalla, id)?.value, '21', `gasto ${id}: el IVA de la casa, preseleccionado`);
  assert.equal(ivaDe(pantalla, 44), undefined, 'lo facturado no lleva selector');
  // SCRUM-2014 Pieza 2 · la primaria es T1 «Abrir factura», que sustituye a R18 en esta pantalla.
  assert.equal(botones(pantalla, 'Abrir factura').length, 1, 'T1');
  assert.equal(botones(pantalla, 'Revisar y emitir').length, 0, 'R18 se retira de esta pantalla');
  assert.equal(botones(pantalla, 'Abrir presupuesto').length, 0);
});

test('SCRUM-1980c · el IVA elegido para un gasto es el que cuenta el pie', async () => {
  const { pantalla } = await abrir();
  teclear(precioDe(pantalla, 41), '60');
  elegir(ivaDe(pantalla, 41), 10);
  const pie = texto(todos(pantalla).find((n) => String(n.className || '').includes('presupuesto-trabajo__total'))).replace(/[  ]/g, ' ');
  // 60 al 10 %: base 60,00 · IVA 6,00 · total 66,00. Sin el selector contaría al 21.
  assert.equal(pie, 'Base 60,00 € · IVA 10 % 6,00 € · Total 66,00 €');
});

// ③ y ④ (y «Cancelar» y el error genérico) viven en scrum2014c-editor-factura-del-trabajo.test.mjs desde SCRUM-2014 Pieza 2.

test('SCRUM-1980c · ⑤ sin nada que facturar: R23f y sin primaria', async () => {
  const f = FACTURABLE();
  f.partes = f.partes.filter((p) => !p.seleccionable);
  f.gastos = f.gastos.filter((g) => g.facturadoEn);
  const { pantalla } = await abrir({ facturable: f });
  assert.ok(textoDe(pantalla).includes('Este trabajo no tiene partes firmados ni gastos por facturar.'), 'R23f');
  // SCRUM-2014 Pieza 2 · la primaria ahora es T1; contar R18 aquí daría 0 siempre (tautología).
  assert.equal(botones(pantalla, 'Abrir factura').length, 0);
});
