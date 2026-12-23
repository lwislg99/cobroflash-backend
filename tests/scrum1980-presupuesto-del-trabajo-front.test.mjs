// tests/scrum1980-presupuesto-del-trabajo-front.test.mjs — SCRUM-1980 Fase 1, tramo FRONT
//
// «Presupuesto del trabajo» (DISEÑO-1980.md §2): botón en la ficha del trabajo → «¿Qué entra en el
// presupuesto?» (partes y gastos con casillas, motivos, «Todos», pie que suma) → «Abrir presupuesto»
// abre el editor de siempre (`quotes-new`) con `{deTrabajo, lines}`. NADA se escribe en el servidor.
//
// Se mide en el banco de vistas (la ficha REAL de `public/`, con los scripts de `index.html` en su
// orden) con la API doblada en la frontera (`apiRequest`) y la navegación (`renderAppView`) anotada.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Lo que este test tiene que tumbar (SCRUM-1387). */
export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/presupuestoDelTrabajo.js',
    de: "precio.value = ''; // 🔴 NACE VACÍO", a: 'precio.value = String(g.coste); // 🔴 NACE VACÍO',
    cae: 'SCRUM-1980 · 🔴 el precio al cliente del gasto NACE VACÍO (valorar ≠ copiar el coste) y un gasto marcado sin precio no abre nada' },
  { fichero: 'public/dashboard/js/jobDetailView.js',
    de: "if (window.appUserRole === 'admin' && typeof window.renderPresupuestoDelTrabajo === 'function') {",
    a: "if (typeof window.renderPresupuestoDelTrabajo === 'function') {",
    cae: 'SCRUM-1980 · el botón «Presupuesto del trabajo» está en el «⋯» de la ficha SOLO para el admin' },
  { fichero: 'public/dashboard/js/presupuestoDelTrabajo.js',
    de: 'const lista = window.tiposDeIva && window.tiposDeIva.TIPOS_ES;',
    a: 'const lista = [Number(window.appLocale && window.appLocale.defaultVat) * 100];',
    cae: 'SCRUM-1980 · 🔴 el IVA del gasto es el que le pondrá el EDITOR (no el del país), y sin el selector no se ofrecen gastos' },
  { fichero: 'public/dashboard/js/presupuestoDelTrabajo.js',
    de: 'if (ya && Number(ya.n) > 0 && !(r2(Number(ya.importe)) <= 0)) {',
    a: 'if (ya && Number(ya.n) > 0) {',
    cae: 'SCRUM-2134b · 🔴 rectificado entero (queda en 0,00 €) no sale el aviso, y con un céntimo facturado sí' },
  { fichero: 'public/dashboard/js/presupuestoDelTrabajo.js',
    de: '!(r2(Number(ya.importe)) <= 0)',
    a: '!(Math.round(Number(ya.importe)) <= 0)',
    cae: 'SCRUM-2134b · 🔴 rectificado entero (queda en 0,00 €) no sale el aviso, y con un céntimo facturado sí' },
];

const texto = (n) => String((n && n.textContent) || '').trim();
const textoDe = (n) => todos(n).map(texto).filter(Boolean).join(' ');
const esperar = async (veces = 10) => { for (let i = 0; i < veces; i++) await new Promise((r) => setTimeout(r, 0)); };
const attr = (n, a) => (n && typeof n.getAttribute === 'function' ? n.getAttribute(a) : null);
const porDataset = (raiz, k, v) => todos(raiz).filter((n) => n.dataset && n.dataset[k] !== undefined && (v === undefined || n.dataset[k] === v));
const botones = (raiz, t) => todos(raiz).filter((n) => n.tagName && /^button$/i.test(n.tagName) && texto(n) === t);
const casillaDe = (fila) => todos(fila).find((n) => n.tagName && /^input$/i.test(n.tagName) && n.type === 'checkbox');

const L = (concept, qty, price, tax) => ({ concept, qty, price, tax });
const FACTURABLE = () => ({
  partes: [
    { id: 1, numero: 'PT-2026-012', fecha: '2026-12-03T08:00:00Z', nLineas: 2, seleccionable: true,
      lineas: [L('Montaje', 2, 40, 0.21), L('Codo cobre', 4, 2.5, 0.1)], base: 90, total: 107.8,
      ivaPorTipo: [{ tipo: 21, base: 80, cuota: 16.8 }, { tipo: 10, base: 10, cuota: 1 }] },
    { id: 2, numero: 'PT-2026-015', fecha: '2026-12-05T08:00:00Z', nLineas: 1, seleccionable: true,
      lineas: [L('Revisión', 1, 100, 0.21)], base: 100, total: 121, ivaPorTipo: [{ tipo: 21, base: 100, cuota: 21 }] },
    { id: 3, numero: 'PT-2026-016', fecha: '2026-12-07T08:00:00Z', nLineas: 1, seleccionable: false, motivo: 'sin_precio',
      lineas: null, base: null, total: null, ivaPorTipo: null },
    { id: 4, numero: 'PT-2026-009', fecha: '2026-11-28T08:00:00Z', nLineas: 1, seleccionable: false, motivo: 'facturado',
      documento: { tipo: 'factura', id: 31, numero: 'F-2026-031' }, lineas: [L('x', 1, 1, 0.21)], base: 1, total: 1.21, ivaPorTipo: [] },
    { id: 5, numero: 'PT-2026-010', fecha: '2026-11-30T08:00:00Z', nLineas: 1, seleccionable: false, motivo: 'en_albaran',
      documento: { tipo: 'albaran', id: 7, numero: 'ALB-2026-007' }, lineas: [L('y', 1, 1, 0.21)], base: 1, total: 1.21, ivaPorTipo: [] },
    { id: 6, numero: 'PT-2026-017', fecha: '2026-12-08T08:00:00Z', nLineas: 1, seleccionable: false, motivo: 'sin_firmar',
      lineas: null, base: null, total: null, ivaPorTipo: null },
  ],
  gastos: [
    { id: 41, concept: 'Tubería cobre 22 mm', fecha: '2026-12-03', coste: 46, deTicket: false, valoradoEn: null },
    { id: 42, concept: 'Desplazamiento', fecha: '2026-12-04', coste: 15, deTicket: true, valoradoEn: null },
    { id: 43, concept: 'Grifo monomando', fecha: '2026-12-05', coste: 49.59, deTicket: false,
      valoradoEn: { quoteId: 61, numeroVisible: '#44', importe: 80 } },
  ],
  yaFacturadoDelTrabajo: { importe: 1200, n: 2 },
});

async function montar({ rol = 'admin', facturable = FACTURABLE(), rompe = false, locale = null, sinTiposDeIva = false } = {}) {
  const banco = cargarDashboard(RAIZ);
  if (locale) banco.ctx.appLocale = locale;
  // Sin el selector de tipos (`tiposDeIva.js`), el pie no sabe con qué IVA contará el editor un gasto.
  if (sinTiposDeIva) banco.ctx.tiposDeIva = undefined; // `= undefined`, no `delete` desde fuera del vm
  const job = {
    id: 7, status: 'en_curso', createdAt: '2026-12-01T09:00:00Z', titulo: 'Reforma baño',
    customer: { id: 3, name: 'Sr. Ruiz' }, asignados: [], operario: null, quoteId: null, quote: null,
    albaranes: [], partes: [], notes: '', direccion: null, invoices: [],
  };
  const llamadas = [];
  const navs = [];
  banco.ctx.apiRequest = async (u, opts = {}) => {
    llamadas.push({ u, metodo: opts.method || 'GET' });
    if (/\/admin\/jobs\/7\/facturable$/.test(u)) { if (rompe) throw new Error('500'); return structuredClone(facturable); }
    if (/\/admin\/team/.test(u)) return [];
    if (/\/admin\/merchant/.test(u)) return { name: 'Taller', timezone: 'UTC' };
    if (/\/admin\/partes/.test(u)) return { partes: [] };
    if (/\/admin\/providers/.test(u)) return [];
    if (/\/admin\/jobs\/7\/gastos$/.test(u)) return { gastos: [] };
    if (/^\/admin\/jobs\/7$/.test(u)) return job;
    return {};
  };
  banco.ctx.appUserRole = rol;
  // El «⋯» no mete sus opciones en el DOM hasta que se abre: se recogen al construirlo (patrón de 1680).
  const enOverflow = [];
  const overflowOriginal = banco.ctx.overflowMenu;
  banco.ctx.overflowMenu = (els, o) => { enOverflow.push(...els); return overflowOriginal(els, o); };
  const r = await pintarVista(banco, 'renderJobDetailView', 7);
  assert.equal(r.error, null, `🔴 SUELO: la ficha no monta (${r.error && r.error.message})`);
  await esperar();
  banco.ctx.renderAppView = (vista, params) => navs.push({ vista, params });
  const fuera = todos(r.contenedor).filter((n) => attr(n, 'data-presupuesto-de-todo-el-trabajo') === '1');
  assert.equal(fuera.filter((n) => !enOverflow.includes(n)).length, 0, 'el botón no se pinta suelto fuera del «⋯»');
  const boton = enOverflow.filter((n) => attr(n, 'data-presupuesto-de-todo-el-trabajo') === '1');
  return { banco, r, llamadas, navs, enOverflow, boton: boton[0] || null };
}

async function abrirSeleccion(opts) {
  const m = await montar(opts);
  assert.ok(m.boton, 'SUELO: el admin tiene el botón');
  m.boton.click();
  await esperar(14);
  const pantalla = porDataset(m.r.contenedor, 'presupuestoDelTrabajo', '7')[0];
  assert.ok(pantalla, '🔴 pulsar el botón no pinta la selección');
  return { ...m, pantalla };
}

test('SCRUM-1980 · el botón «Presupuesto del trabajo» está en el «⋯» de la ficha SOLO para el admin', async () => {
  const admin = await montar({ rol: 'admin' });
  assert.ok(admin.boton, '🔴 el admin no tiene «Presupuesto del trabajo»');
  assert.equal(texto(admin.boton), 'Presupuesto del trabajo', 'R2, firmado (SCRUM-1656 c.23278)');
  const { JOB_ACTION_REGISTRY } = admin.banco.ctx;
  assert.equal(JOB_ACTION_REGISTRY.find((a) => a.id === 'btnPresupuestoDelTrabajo')?.destino, 'overflow',
    'al «⋯»: las dos secundarias de la ley ya están ocupadas');
  for (const rol of ['tecnico', 'algo_nuevo']) {
    const otro = await montar({ rol });
    assert.equal(otro.boton, null, `🔴 el rol «${rol}» ve un botón de dinero`);
  }
});

test('SCRUM-1980 · la selección pinta el veredicto del SERVIDOR: casilla solo en lo elegible, motivo y salida en lo demás', async () => {
  const { pantalla, llamadas } = await abrirSeleccion();
  assert.ok(llamadas.some((l) => l.u === '/admin/jobs/7/facturable' && l.metodo === 'GET'), 'lee la regla del servidor');
  assert.ok(textoDe(pantalla).includes('¿Qué entra en el presupuesto?'), 'R4');
  const filas = Object.fromEntries(porDataset(pantalla, 'parteElegible').map((f) => [f.dataset.parteElegible, f]));
  assert.deepEqual(Object.keys(filas).sort(), ['1', '2', '3', '4', '5', '6']);
  for (const id of ['1', '2']) assert.ok(casillaDe(filas[id]), `el parte ${id} se elige`);
  for (const id of ['3', '4', '5', '6']) assert.equal(casillaDe(filas[id]), undefined, `🔴 el parte ${id} lleva casilla`);
  assert.ok(textoDe(filas['3']).includes('Sin precios'), 'R10');
  assert.equal(botones(filas['3'], 'Poner precios').length, 1, '«Poner precios» (1899) en el parte sin precios');
  assert.ok(textoDe(filas['4']).includes('Facturado en F-2026-031'), 'R8');
  assert.ok(textoDe(filas['5']).includes('En el albarán ALB-2026-007'), 'R9');
  assert.ok(textoDe(filas['6']).includes('Sin firmar'), 'R7');
  const g = Object.fromEntries(porDataset(pantalla, 'gastoElegible').map((f) => [f.dataset.gastoElegible, f]));
  assert.ok(casillaDe(g['41']) && casillaDe(g['42']), 'los dos gastos sin valorar se eligen');
  assert.ok(textoDe(g['41']).includes('coste 46,00'), 'R14');
  assert.ok(textoDe(g['42']).includes('(ticket)'), 'sin base: «(ticket)» (1898b)');
  assert.equal(casillaDe(g['43']), undefined, '🔴 el gasto ya valorado se vuelve a ofrecer (anti-repetición)');
  assert.ok(textoDe(g['43']).includes('✓ en el presupuesto #44'), 'R12 (1898b)');
  const aviso = porDataset(pantalla, 'avisoFacturado', '1')[0];
  assert.ok(aviso && texto(aviso).startsWith('Este trabajo ya tiene 1.200,00'), `R16: ${texto(aviso)}`);
});

test('SCRUM-1980 · las salidas de los motivos llevan a su sitio (Poner precios, la factura, el albarán)', async () => {
  const { pantalla, navs } = await abrirSeleccion();
  botones(pantalla, 'Poner precios')[0].click();
  todos(pantalla).find((n) => attr(n, 'data-abre-factura') === '31').click();
  todos(pantalla).find((n) => attr(n, 'data-abre-albaran') === '7').click();
  assert.deepEqual(JSON.parse(JSON.stringify(navs)), [
    { vista: 'partes-oficina', params: { parteId: 3 } },
    { vista: 'invoice-detail', params: { invoiceId: 31 } },
    { vista: 'albaran-detail', params: { albaranId: 7 } },
  ]);
});

test('SCRUM-1980 · «Todos» marca SOLO lo elegible y el pie suma base, IVA por tipo y total', async () => {
  const { pantalla } = await abrirSeleccion();
  const lista = porDataset(pantalla, 'lista', 'partes')[0];
  const abrir = porDataset(pantalla, 'abrirPresupuesto', '1')[0];
  assert.equal(abrir.disabled, true, 'sin nada marcado no se abre nada');
  botones(lista, 'Todos')[0].click();
  const marcadas = porDataset(pantalla, 'parteElegible').filter((f) => casillaDe(f)?.checked).map((f) => f.dataset.parteElegible);
  assert.deepEqual(marcadas, ['1', '2']);
  const pie = todos(pantalla).find((n) => String(n.className || '').includes('presupuesto-trabajo__total'));
  // 80 + 10 + 100 = 190 · IVA 21 % de 180 = 37,80 · IVA 10 % de 10 = 1,00 · total 228,80
  assert.equal(texto(pie).replace(/ /g, ' '), 'Base 190,00 € · IVA 21 % 37,80 € · IVA 10 % 1,00 € · Total 228,80 €', 'R15');
  assert.equal(abrir.disabled, false);
});

test('SCRUM-1980 · 🔴 el precio al cliente del gasto NACE VACÍO (valorar ≠ copiar el coste) y un gasto marcado sin precio no abre nada', async () => {
  const { pantalla, navs } = await abrirSeleccion();
  const fila = porDataset(pantalla, 'gastoElegible', '41')[0];
  const precio = todos(fila).find((n) => n.dataset && n.dataset.precio === '41');
  assert.equal(precio.value, '', '🔴 el precio al cliente viene relleno con el coste');
  casillaDe(fila).checked = true;
  casillaDe(fila).disparar('change');
  porDataset(pantalla, 'abrirPresupuesto', '1')[0].click();
  assert.equal(navs.length, 0, '🔴 abre el presupuesto con un gasto sin precio');
  const aviso = todos(fila).find((n) => String(n.className || '').includes('gastos-editor__aviso'));
  assert.equal(aviso.hidden, false, 'dice «pon un precio» en la fila');
  assert.equal(texto(aviso), 'pon un precio');
});

test('SCRUM-1980 · 🔴 «Abrir presupuesto» abre el editor de SIEMPRE con el trabajo y las líneas elegidas, sin escribir nada', async () => {
  const { pantalla, navs, llamadas } = await abrirSeleccion();
  casillaDe(porDataset(pantalla, 'parteElegible', '1')[0]).checked = true;
  const fila = porDataset(pantalla, 'gastoElegible', '42')[0];
  const precio = todos(fila).find((n) => n.dataset && n.dataset.precio === '42');
  precio.value = '20';
  precio.disparar('input'); // teclear el precio marca la casilla (como en el editor, 1898b)
  assert.equal(casillaDe(fila).checked, true);
  porDataset(pantalla, 'abrirPresupuesto', '1')[0].click();
  assert.equal(navs.length, 1, 'navega una vez');
  assert.equal(navs[0].vista, 'quotes-new', '🔴 no abre el editor de presupuesto de siempre');
  assert.deepEqual(JSON.parse(JSON.stringify(navs[0].params.template)), {
    deTrabajo: { jobId: 7, customerId: 3 },
    lines: [
      { concept: 'Montaje', qty: 2, price: 40, tax: 0.21 },
      { concept: 'Codo cobre', qty: 4, price: 2.5, tax: 0.1 },
      // El gasto, en la forma de 1898b y SIN `tax`: el editor le pone el IVA por defecto del documento.
      { concept: 'Desplazamiento', qty: 1, price: 20, costeUnitario: 15, gastoId: 42 },
    ],
  });
  assert.equal(llamadas.filter((l) => l.metodo !== 'GET').length, 0, '🔴 la selección escribe en el servidor');
});

test('SCRUM-1980 · 🔴 el IVA del gasto es el que le pondrá el EDITOR (no el del país), y sin el selector no se ofrecen gastos', async () => {
  // Un locale que dijera otro tipo (MX, 16 %) NO manda: `defaultVat` va por país y a un canario le daría
  // el 21 (SCRUM-611/646). La línea viaja sin `tax` y el pie la cuenta con el primero del selector.
  const mx = await abrirSeleccion({ locale: { currency: 'EUR', vatName: 'IVA', defaultVat: 0.16 } });
  const fila = porDataset(mx.pantalla, 'gastoElegible', '42')[0];
  const precio = todos(fila).find((n) => n.dataset && n.dataset.precio === '42');
  precio.value = '100';
  precio.disparar('input');
  const pie = todos(mx.pantalla).find((n) => String(n.className || '').includes('presupuesto-trabajo__total'));
  assert.equal(texto(pie).replace(/[  ]/g, ' '), 'Base 100,00 € · IVA 21 % 21,00 € · Total 121,00 €',
    '🔴 el pie cuenta el gasto con un IVA que no es el que le pondrá el editor');
  porDataset(mx.pantalla, 'abrirPresupuesto', '1')[0].click();
  const lineaGasto = mx.navs[0].params.template.lines.find((l) => l.gastoId === 42);
  assert.equal('tax' in lineaGasto, false, '🔴 la línea de gasto fija un IVA: el editor ya no le pone el del documento');
  // Sin el selector no se adivina: los gastos sin valorar no se pueden elegir.
  const sin = await abrirSeleccion({ sinTiposDeIva: true });
  // (El gasto YA valorado se sigue enseñando, sin casilla, con «✓ en el presupuesto»: no es elegible.)
  const filasGasto = porDataset(sin.pantalla, 'gastoElegible');
  assert.deepEqual(filasGasto.filter((f) => casillaDe(f)).map((f) => f.dataset.gastoElegible), [],
    '🔴 ofrece gastos sin saber su IVA');
  assert.ok(!filasGasto.some((f) => ['41', '42'].includes(f.dataset.gastoElegible)), '🔴 pinta los gastos sin valorar sin saber su IVA');
  assert.ok(porDataset(sin.pantalla, 'parteElegible', '1').length === 1, 'los partes se siguen ofreciendo');
});

test('SCRUM-1980 · sin nada que elegir: R23 y sin primaria · sin aviso si no hay nada facturado', async () => {
  const f = FACTURABLE();
  f.partes = f.partes.filter((p) => !p.seleccionable);
  f.gastos = f.gastos.filter((g) => g.valoradoEn);
  f.yaFacturadoDelTrabajo = { importe: 0, n: 0 };
  const { pantalla } = await abrirSeleccion({ facturable: f });
  assert.ok(textoDe(pantalla).includes('Este trabajo no tiene partes firmados ni gastos para el presupuesto.'), 'R23 (c.23278)');
  assert.equal(porDataset(pantalla, 'abrirPresupuesto').length, 0);
  assert.equal(porDataset(pantalla, 'avisoFacturado').length, 0);
});

test('SCRUM-2134b · 🔴 rectificado entero (queda en 0,00 €) no sale el aviso, y con un céntimo facturado sí', async () => {
  const avisoCon = async (yaFacturadoDelTrabajo) => {
    const { pantalla } = await abrirSeleccion({ facturable: { ...FACTURABLE(), yaFacturadoDelTrabajo } });
    assert.ok(porDataset(pantalla, 'gastoElegible').length > 0, '🔴 SUELO: la pantalla no ha llegado a pintarse');
    return porDataset(pantalla, 'avisoFacturado', '1').map(texto);
  };
  assert.deepEqual(await avisoCon({ importe: 0, n: 2 }), [], '🔴 dice que ya hay «0,00 €» facturados');
  assert.deepEqual(await avisoCon({ importe: 0.0000001, n: 2 }), [], '🔴 un resto de coma flotante pinta «0,00 €»');
  for (const medio of [0.004, -0.005, -0.01]) assert.deepEqual(await avisoCon({ importe: medio, n: 2 }), [], `🔴 con ${medio} € avisa de un importe que se lee «0,00 €»`);
  assert.equal((await avisoCon({ importe: 0.005, n: 2 })).length, 1, '🔴 medio céntimo por arriba redondea a 0,01 € y no avisa');
  const centimo = await avisoCon({ importe: 0.01, n: 2 });
  assert.equal(centimo.length, 1, '🔴 queda algo facturado y el aviso ha desaparecido');
  assert.ok(centimo[0].includes('0,01'), centimo[0]);
  assert.equal((await avisoCon({ n: 1 })).length, 1, '🔴 sin importe no se sabe si es 0: el aviso no se calla');
});

test('SCRUM-1980 · si la regla no carga, lo dice y no ofrece nada · la × vuelve al trabajo', async () => {
  const { pantalla, navs } = await abrirSeleccion({ rompe: true });
  assert.ok(textoDe(pantalla).includes('No pudimos cargar el trabajo.'));
  assert.equal(porDataset(pantalla, 'parteElegible').length, 0);
  const x = todos(pantalla).find((n) => attr(n, 'aria-label') === 'Cerrar');
  x.click();
  assert.deepEqual(JSON.parse(JSON.stringify(navs)), [{ vista: 'jobs-detail', params: { jobId: 7 } }]);
});
