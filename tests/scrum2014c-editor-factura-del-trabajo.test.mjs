// tests/scrum2014c-editor-factura-del-trabajo.test.mjs — SCRUM-2014 Pieza 2, la PANTALLA (S4)
//
// «Factura del trabajo» ya no emite desde una revisión de solo lectura: «Abrir factura» (T1) abre EL EDITOR
// DE FACTURA DE SIEMPRE (`renderQuotesView(…, true)`) dentro de la ficha, con lo elegido puesto, y su
// «Emitir factura» manda LO EDITADO a `POST /admin/jobs/:id/facturar` (el contrato de S1, «Pieza 2 ·
// SERVIDOR» en docs/master/SCRUM-2014.md), nunca a `/admin/invoices`. Encima, la tira T2 con T3.
// Decisión: `decision-2014-facturar` = opcion-1 (eventos.log, 2026-12-11T07:02:39.280Z), que firma T1-T3.
//
// Se mide en el banco de vistas: la ficha REAL de `public/` con los scripts de `index.html`, doblando solo
// la red (`apiRequest` y `fetch`). Ninguna factura sale de aquí: el POST lo contesta el doble.
//
// Lo que fija:
//   ① «Abrir factura» NO emite: esconde la selección y monta el editor de factura en la ficha (sin navegar),
//      con el cliente del trabajo, las líneas de lo elegido (IVA del gasto incluido) y la tira T2 + T3. Sin
//      el panel «+ Gastos de este trabajo»: lo elegido se cambia con T3, no por la puerta de atrás.
//   ② «Emitir factura» del editor manda lo EDITADO + `parteIds` + `gastoIds` a /facturar, y lleva a la factura.
//   ③ La tira cuenta lo ELEGIDO (`parteIds`/`gastoIds`), no las líneas: singular y tramo de gastos omitido.
//   ④ El cruce (409 `trabajo_algo_ya_facturado`): R21 en la tira, «Emitir» apagado, sin error genérico, y T3
//      vuelve a CARGAR la lista.
//   ⑤ Cualquier otro código del contrato: el aviso de siempre del editor (0 textos nuevos) y se puede reintentar.
//   ⑥ T3 sin cruce: vuelve a la selección con lo marcado, sin emitir.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Lo que este test tiene que tumbar (SCRUM-1387). */
export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/presupuestoDelTrabajo.js',
    de: 'try { return await opc.emitir({ ...cuerpo, parteIds, gastoIds }); }',
    a: 'try { return await opc.emitir({ ...cuerpo, parteIds }); }',
    cae: 'SCRUM-2014c · ② «Emitir factura» del editor manda lo EDITADO con parteIds y gastoIds a /facturar y lleva a la factura' },
  { fichero: 'public/dashboard/js/quotesView.js',
    de: 'const emitida = emitirDelTrabajo',
    a: 'const emitida = false',
    cae: 'SCRUM-2014c · ② «Emitir factura» del editor manda lo EDITADO con parteIds y gastoIds a /facturar y lleva a la factura' },
  { fichero: 'public/dashboard/js/presupuestoDelTrabajo.js',
    de: 'tira.textContent = TF.delTrabajo(trabajo.titulo, parteIds.length, gastoIds.length);',
    a: 'tira.textContent = TF.delTrabajo(trabajo.titulo, lineas.length, gastoIds.length);',
    cae: 'SCRUM-2014c · ③ la tira cuenta lo ELEGIDO, no las líneas: singular, plural y sin tramo de gastos' },
  { fichero: 'public/dashboard/js/presupuestoDelTrabajo.js',
    de: 'if (seCruzo) { renderPresupuestoDelTrabajo(container, trabajo, opc); return; }',
    a: 'if (false) { renderPresupuestoDelTrabajo(container, trabajo, opc); return; }',
    cae: 'SCRUM-2014c · ④ el cruce: R21 en la tira, «Emitir» apagado y «Cambiar lo elegido» vuelve a CARGAR' },
  { fichero: 'public/dashboard/js/quotesView.js',
    de: "if (trabajoDeOrigen && !emitirDelTrabajo && typeof window.montarGastosDelTrabajoEnEditor === 'function'",
    a: "if (trabajoDeOrigen && typeof window.montarGastosDelTrabajoEnEditor === 'function'",
    cae: 'SCRUM-2014c · ① «Abrir factura» no emite: monta el editor en la ficha con lo elegido, el cliente y la tira' },
  { fichero: 'public/dashboard/js/presupuestoDelTrabajo.js',
    de: "...(n > 0 ? [`${n} ${n === 1 ? 'parte' : 'partes'}`] : []),",
    a: "`${n} ${n === 1 ? 'parte' : 'partes'}`,",
    cae: 'SCRUM-2040 · ⑧ b) con 0 partes se omite el tramo de partes: «Del trabajo X · 1 gasto»' },
  { fichero: 'public/dashboard/js/quotesView.js',
    de: 'setAlert("error", (e && e.avisoDelTrabajo) || window.documentoSuelto.mensajeDelServidor(e)',
    a: 'setAlert("error", window.documentoSuelto.mensajeDelServidor(e)',
    cae: 'SCRUM-2040 · ⑦ a) 409 cliente_distinto_del_trabajo: su frase firmada en el aviso del editor, y se puede reintentar' },
];

const texto = (n) => String((n && n.textContent) || '').trim();
const textoDe = (n) => todos(n).map(texto).filter(Boolean).join(' ');
const esperar = async (veces = 20) => { for (let i = 0; i < veces; i++) await new Promise((r) => setTimeout(r, 0)); };
const respirar = () => new Promise((r) => setTimeout(r, 60));
const attr = (n, a) => (n && typeof n.getAttribute === 'function' ? n.getAttribute(a) : null);
const porDataset = (raiz, k, v) => todos(raiz).filter((n) => n.dataset && n.dataset[k] !== undefined && (v === undefined || n.dataset[k] === v));
const botones = (raiz, t) => todos(raiz).filter((n) => n.tagName && /^button$/i.test(n.tagName) && texto(n) === t);
const casillaDe = (fila) => todos(fila).find((n) => n.tagName && /^input$/i.test(n.tagName) && n.type === 'checkbox');
const visible = (n) => { for (let x = n; x; x = x.parentNode) if (x.hidden) return false; return true; };
const clase = (n) => String((n && n.className) || '').split(/\s+/);

const L = (concept, qty, price, tax) => ({ concept, qty, price, tax });
const FACTURABLE = () => ({
  partes: [
    { id: 1, numero: 'PT-2026-012', fecha: '2026-12-03T08:00:00Z', nLineas: 1, seleccionable: true,
      lineas: [L('Montaje', 2, 40, 0.21)], base: 80, total: 96.8, ivaPorTipo: [{ tipo: 21, base: 80, cuota: 16.8 }] },
    { id: 2, numero: 'PT-2026-013', fecha: '2026-12-04T08:00:00Z', nLineas: 1, seleccionable: true,
      lineas: [L('Revisión', 1, 30, 0.21)], base: 30, total: 36.3, ivaPorTipo: [{ tipo: 21, base: 30, cuota: 6.3 }] },
  ],
  gastos: [
    { id: 41, concept: 'Tubería cobre 22 mm', fecha: '2026-12-03', coste: 46, deTicket: false, valoradoEn: null, facturadoEn: null },
    { id: 42, concept: 'Codos', fecha: '2026-12-03', coste: 8, deTicket: false, valoradoEn: null, facturadoEn: null },
  ],
  yaFacturadoDelTrabajo: { importe: 0, n: 0 },
});

async function montar({ alEmitir = null, titulo = 'Reforma baño' } = {}) {
  const red = {
    navigator: { userAgent: 'banco', language: 'es-ES', onLine: true, serviceWorker: { register: async () => ({}) } },
    fetch: async (url) => {
      const u = String(url);
      let cuerpo = {};
      if (/\/admin\/customers/.test(u)) cuerpo = [{ id: 3, name: 'Sr. Ruiz' }, { id: 5, name: 'Otra' }];
      else if (/\/admin\/merchant/.test(u)) cuerpo = { id: 1, name: 'Taller', defaultCurrency: 'EUR' };
      return { ok: true, status: 200, headers: { get: () => 'application/json' }, json: async () => cuerpo, text: async () => '' };
    },
  };
  const banco = cargarDashboard(RAIZ, { red });
  const job = {
    id: 7, status: 'en_curso', createdAt: '2026-12-01T09:00:00Z', titulo,
    customer: { id: 3, name: 'Sr. Ruiz' }, asignados: [], operario: null, quoteId: null, quote: null,
    albaranes: [], partes: [], notes: '', direccion: null, invoices: [],
  };
  const llamadas = [];
  const navs = [];
  banco.ctx.apiRequest = async (u, opts = {}) => {
    llamadas.push({ u, metodo: opts.method || 'GET', cuerpo: opts.body ? JSON.parse(opts.body) : null });
    if (/\/admin\/jobs\/7\/facturable$/.test(u)) return structuredClone(FACTURABLE());
    if (/\/admin\/jobs\/7\/facturar$/.test(u)) {
      if (alEmitir) return alEmitir();
      return { ok: true, factura: { id: 900, number: 'F-2026-0900', total: '132.40', currency: 'EUR' } };
    }
    if (/\/admin\/customers/.test(u)) return [{ id: 3, name: 'Sr. Ruiz' }, { id: 5, name: 'Otra' }];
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
  banco.ctx.renderAppView = (vista, params) => navs.push({ vista, params });
  const boton = todos(r.contenedor).find((n) => attr(n, 'data-emision-de-todo-el-trabajo') === '1');
  assert.ok(boton, 'SUELO: el admin en modo factura tiene «Factura del trabajo»');
  boton.click();
  await esperar();
  const seleccion = porDataset(r.contenedor, 'facturaDelTrabajo', '7')[0];
  assert.ok(seleccion, 'SUELO: la selección se pinta');
  return { banco, r, llamadas, navs, seleccion };
}

const marcarParte = (p, id) => { const c = casillaDe(porDataset(p, 'parteElegible', String(id))[0]); c.checked = true; c.disparar('change'); };
const precioGasto = (p, id, v) => { const i = porDataset(p, 'precio', String(id))[0]; i.value = v; i.disparar('input'); };
const ivaGasto = (p, id, v) => { const s = porDataset(p, 'ivaDelGasto', String(id))[0]; s.value = String(v); s.disparar('change'); };
const posts = (ll) => ll.filter((l) => l.metodo === 'POST');
const editorDe = (m) => porDataset(m.r.contenedor, 'editorFacturaDelTrabajo', '7')[0];
// Las líneas del editor son tarjetas `.quote-line` (SCRUM-139 F1), no `<tr>`.
const filasDelEditor = (ed) => todos(ed).filter((n) => clase(n).includes('quote-line'));
const conceptoDe = (fila) => todos(fila).find((n) => n.tagName === 'INPUT' && n.placeholder === 'Concepto / servicio');
const numerosDe = (fila) => todos(fila).filter((n) => n.tagName === 'INPUT' && n.type === 'number');
const emitirDelEditor = (ed) => todos(ed).find((n) => n.tagName === 'BUTTON' && /^Emitir/.test(texto(n)));

async function abrirEditor(m, { partes = [1], gastos = [[41, '60', 10]] } = {}) {
  for (const id of partes) marcarParte(m.seleccion, id);
  for (const [id, precio, iva] of gastos) { precioGasto(m.seleccion, id, precio); ivaGasto(m.seleccion, id, iva); }
  const abrir = botones(m.seleccion, 'Abrir factura');
  assert.equal(abrir.length, 1, '🔴 T1 «Abrir factura» es la primaria de la selección');
  abrir[0].click();
  await esperar();
  await respirar();
  const ed = editorDe(m);
  assert.ok(ed, '🔴 «Abrir factura» no monta el editor en la ficha');
  return ed;
}

test('SCRUM-2014c · ① «Abrir factura» no emite: monta el editor en la ficha con lo elegido, el cliente y la tira', async () => {
  const m = await montar();
  assert.equal(botones(m.seleccion, 'Revisar y emitir').length, 0, 'R18 sale de esta pantalla (se retira con la revisión vieja)');
  const ed = await abrirEditor(m);
  assert.equal(posts(m.llamadas).length, 0, 'abrir el editor NO emite');
  assert.equal(m.navs.length, 0, 'el editor se pinta DENTRO de la ficha: no se navega (F5 vuelve a la ficha)');
  assert.equal(visible(m.seleccion), false, 'la selección queda escondida mientras se edita');
  assert.equal(porDataset(m.r.contenedor, 'revisionFactura').length, 0, 'ni rastro de la revisión de solo lectura');
  const filas = filasDelEditor(ed);
  assert.equal(filas.length, 2, 'una línea del parte y una del gasto');
  assert.equal(conceptoDe(filas[0]).value, 'Montaje');
  assert.deepEqual(numerosDe(filas[0]).slice(0, 2).map((n) => Number(n.value)), [2, 40]);
  assert.equal(conceptoDe(filas[1]).value, 'Tubería cobre 22 mm');
  assert.equal(Number(numerosDe(filas[1])[1].value), 60, 'el precio puesto al gasto');
  // El IVA del gasto (10 %) no se busca aquí en el DOM (la tarjeta no lleva el `<select>` dentro, medido):
  // lo fija ②, que exige `tax: 0.1` en lo que el editor manda.
  const sel = todos(ed).find((n) => n.tagName === 'SELECT' && n.name === 'customer_id');
  assert.equal(sel && sel.value, '3', 'el cliente del trabajo, ya elegido');
  const tira = porDataset(ed, 'tiraDelTrabajo', '7')[0];
  assert.ok(tira && visible(tira), '🔴 la tira T2 está DENTRO del editor');
  assert.equal(texto(porDataset(tira, 'tiraTexto')[0]), 'Del trabajo Reforma baño · 1 parte · 1 gasto', 'T2');
  assert.equal(botones(tira, 'Cambiar lo elegido').length, 1, 'T3');
  assert.equal(todos(ed).filter((n) => n.dataset && n.dataset.panel === 'gastos-del-trabajo').length, 0,
    'sin «+ Gastos de este trabajo»: un gasto metido por ahí no se marcaría (el contrato marca lo ELEGIDO)');
  // CONTROL POSITIVO del instrumento: el MISMO editor, desde el mismo trabajo pero SIN `emitir` (el presupuesto
  // del trabajo), sí monta el panel. Sin esto, el «0» de arriba podría ser un marcador que no existe.
  const zona = m.banco.ctx.document.createElement('div');
  m.banco.ctx.renderQuotesView(zona, { deTrabajo: { jobId: 7, customerId: 3 }, lines: [{ concept: 'x', qty: 1, price: 1, tax: 0.21 }] }, true);
  assert.equal(todos(zona).filter((n) => n.dataset && n.dataset.panel === 'gastos-del-trabajo').length, 1,
    'CIEGO: sin `emitir` el panel tendría que montarse');
});

test('SCRUM-2014c · ② «Emitir factura» del editor manda lo EDITADO con parteIds y gastoIds a /facturar y lleva a la factura', async () => {
  const m = await montar();
  const ed = await abrirEditor(m);
  const [fParte, fGasto] = filasDelEditor(ed);
  const precioParte = numerosDe(fParte)[1];
  precioParte.value = '45';
  precioParte.disparar('input');
  conceptoDe(fGasto).value = 'Tubería de cobre';
  conceptoDe(fGasto).disparar('input');
  emitirDelEditor(ed).disparar('click');
  await esperar();
  await respirar();
  const p = posts(m.llamadas);
  assert.equal(p.length, 1, 'un solo POST');
  assert.equal(p[0].u, '/admin/jobs/7/facturar', '🔴 por el camino del trabajo, NUNCA por /admin/invoices');
  const c = p[0].cuerpo;
  assert.deepEqual(c.parteIds, [1]);
  assert.deepEqual(c.gastoIds, [41]);
  assert.equal(c.customerId, 3);
  assert.equal(c.gastos, undefined, 'nunca los dos modos mezclados (400 invalid_body)');
  assert.deepEqual(c.lines.map((l) => [l.concept, l.qty, l.price, l.tax]),
    [['Montaje', 2, 45, 0.21], ['Tubería de cobre', 1, 60, 0.1]], 'lo EDITADO, con el IVA en fracción');
  assert.deepEqual(JSON.parse(JSON.stringify(m.navs.at(-1))), { vista: 'invoice-detail', params: { invoiceId: 900 } }, 'a la factura emitida');
});

test('SCRUM-2014c · ③ la tira cuenta lo ELEGIDO, no las líneas: singular, plural y sin tramo de gastos', async () => {
  const dos = await montar();
  const ed2 = await abrirEditor(dos, { partes: [1, 2], gastos: [[41, '60', 21], [42, '10', 21]] });
  assert.equal(filasDelEditor(ed2).length, 4);
  assert.equal(texto(porDataset(ed2, 'tiraTexto')[0]), 'Del trabajo Reforma baño · 2 partes · 2 gastos');
  const sinGastos = await montar();
  const ed0 = await abrirEditor(sinGastos, { partes: [1], gastos: [] });
  assert.equal(texto(porDataset(ed0, 'tiraTexto')[0]), 'Del trabajo Reforma baño · 1 parte', 'sin gastos, se omite su tramo');
  emitirDelEditor(ed0).disparar('click');
  await esperar();
  await respirar();
  assert.deepEqual(posts(sinGastos.llamadas)[0].cuerpo.gastoIds, [], 'gastoIds vacío, no ausente');
});

test('SCRUM-2014c · ④ el cruce: R21 en la tira, «Emitir» apagado y «Cambiar lo elegido» vuelve a CARGAR', async () => {
  const m = await montar({ alEmitir: () => { const e = new Error('API 409'); e.status = 409; e.code = 'trabajo_algo_ya_facturado'; throw e; } });
  const ed = await abrirEditor(m);
  emitirDelEditor(ed).disparar('click');
  await esperar();
  await respirar();
  const cruce = porDataset(ed, 'seCruzo')[0];
  assert.ok(cruce && visible(cruce), 'R21 a la vista');
  assert.equal(texto(cruce), 'Algo de lo elegido se ha facturado mientras tanto. Vuelve a cargar la lista.');
  assert.equal(emitirDelEditor(ed).disabled, true, 'lo elegido ya no vale: no se reintenta');
  assert.equal(textoDe(ed).includes(m.banco.ctx.rotulosDelDocumento.errorAlEmitir()), false, 'no es el error genérico');
  const cargas = () => m.llamadas.filter((l) => /facturable$/.test(l.u)).length;
  const antes = cargas();
  botones(porDataset(ed, 'tiraDelTrabajo', '7')[0], 'Cambiar lo elegido')[0].click();
  await esperar();
  assert.equal(cargas(), antes + 1, 'T3 vuelve a CARGAR la lista');
  assert.equal(editorDe(m), undefined, 'el editor se va');
  assert.ok(porDataset(m.r.contenedor, 'facturaDelTrabajo', '7')[0], 'y queda la selección, recargada');
});

test('SCRUM-2014c · ⑤ otro código del contrato: el aviso de siempre del editor y se puede reintentar', async () => {
  // SCRUM-2040 · hasta el 16-dic este caso usaba `cliente_distinto_del_trabajo`, que ahora tiene frase propia
  // (⑦). «Otro código» pasa a ser `lineas_invalidas`, del mismo contrato (`facturaDelTrabajo.ts`).
  const m = await montar({ alEmitir: () => { const e = new Error('API 400'); e.status = 400; e.code = 'lineas_invalidas'; e.data = { error: 'lineas_invalidas' }; throw e; } });
  const ed = await abrirEditor(m);
  emitirDelEditor(ed).disparar('click');
  await esperar();
  await respirar();
  assert.ok(textoDe(ed).includes(m.banco.ctx.rotulosDelDocumento.errorAlEmitir()), 'el rótulo aprobado de siempre, sin texto nuevo');
  assert.equal(textoDe(ed).includes(CLIENTE_DISTINTO), false, 'la frase del cliente distinto es SOLO para su código');
  assert.equal(emitirDelEditor(ed).disabled, false, 'se puede reintentar');
  assert.equal(visible(porDataset(ed, 'seCruzo')[0]), false, 'R21 solo es para el cruce');
});

// SCRUM-2040 · los tres literales de c.23636 (orquestador, 15-dic, por delegación de la regla 39).
const CLIENTE_DISTINTO = 'Esta factura tiene que ir al mismo cliente que el trabajo. Cambia el cliente o factura desde el trabajo correcto.';

test('SCRUM-2040 · ⑦ a) 409 cliente_distinto_del_trabajo: su frase firmada en el aviso del editor, y se puede reintentar', async () => {
  const m = await montar({ alEmitir: () => { const e = new Error('API 409'); e.status = 409; e.code = 'cliente_distinto_del_trabajo'; e.data = { error: 'cliente_distinto_del_trabajo' }; throw e; } });
  assert.equal(m.banco.ctx.TEXTOS_FACTURA_DEL_TRABAJO.clienteDistinto, CLIENTE_DISTINTO, '🔴 el literal no es el firmado en c.23636');
  const ed = await abrirEditor(m);
  emitirDelEditor(ed).disparar('click');
  await esperar();
  await respirar();
  assert.ok(textoDe(ed).includes(CLIENTE_DISTINTO), '🔴 el 409 cliente_distinto_del_trabajo no dice su frase firmada');
  assert.equal(textoDe(ed).includes(m.banco.ctx.rotulosDelDocumento.errorAlEmitir()), false, 'ni el rótulo genérico a la vez');
  assert.equal(emitirDelEditor(ed).disabled, false, 'cambiando el cliente se puede reintentar');
  assert.equal(visible(porDataset(ed, 'seCruzo')[0]), false, 'no es el cruce');
});

test('SCRUM-2040 · ⑧ b) con 0 partes se omite el tramo de partes: «Del trabajo X · 1 gasto»', async () => {
  const m = await montar();
  const ed = await abrirEditor(m, { partes: [], gastos: [[41, '60', 21]] });
  assert.equal(texto(porDataset(ed, 'tiraTexto')[0]), 'Del trabajo Reforma baño · 1 gasto', '🔴 con 0 partes la tira dice «0 partes»');
  // Y la función, sin pantalla: los dos tramos se omiten por la misma regla.
  const TF = m.banco.ctx.TEXTOS_FACTURA_DEL_TRABAJO;
  assert.equal(TF.delTrabajo('Reforma baño', 0, 2), 'Del trabajo Reforma baño · 2 gastos');
  assert.equal(TF.delTrabajo('Reforma baño', 3, 0), 'Del trabajo Reforma baño · 3 partes');
});

test('SCRUM-2040 · ⑨ c) sin título se queda como está: «Del trabajo · 1 parte»', async () => {
  const m = await montar({ titulo: '' });
  const ed = await abrirEditor(m, { partes: [1], gastos: [] });
  assert.equal(texto(porDataset(ed, 'tiraTexto')[0]), 'Del trabajo · 1 parte');
});

test('SCRUM-2014c · ⑥ «Cambiar lo elegido» sin cruce: vuelve a la selección con lo marcado, sin emitir', async () => {
  const m = await montar();
  const ed = await abrirEditor(m);
  const cargas = m.llamadas.filter((l) => /facturable$/.test(l.u)).length;
  botones(porDataset(ed, 'tiraDelTrabajo', '7')[0], 'Cambiar lo elegido')[0].click();
  await esperar();
  assert.equal(editorDe(m), undefined, 'el editor se va (lo tecleado en él se pierde: no hay borrador, D4)');
  assert.equal(visible(m.seleccion), true, 'vuelve la selección');
  assert.equal(casillaDe(porDataset(m.seleccion, 'parteElegible', '1')[0]).checked, true, 'con lo marcado');
  assert.equal(m.llamadas.filter((l) => /facturable$/.test(l.u)).length, cargas, 'sin recargar');
  assert.equal(posts(m.llamadas).length, 0);
});
