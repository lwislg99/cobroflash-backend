// tests/scrum1545d-plantilla-con-opciones.test.mjs — SCRUM-1545d
//
// Un presupuesto de 3 opciones se guarda como plantilla desde su ficha y se usa en el presupuesto rápido. Lo que se
// vigila es que NINGÚN camino pierda opciones, cobro o descuento sin decirlo: lo que no cabe en el rápido no se ofrece.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const respirar = () => new Promise((r) => setTimeout(r, 80));

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/homeView.js', de: 'elegirCobro(t.paymentTerms); }', a: '}',
    cae: 'SCRUM-1545d · en Plantillas, «Usar» abre el rápido relleno; la que no cabe no lo ofrece' },
  { fichero: 'public/dashboard/js/plantillaConOpciones.js', de: "const LO_QUE_CABE_EN_UNA_LINEA = ['concept', 'qty', 'price', 'tax'];", a: "const LO_QUE_CABE_EN_UNA_LINEA = ['concept', 'qty', 'price', 'tax', 'dto'];",
    cae: 'SCRUM-1545d · lo que el rápido no sabe representar no cabe: ni descuento, ni cobro, ni moneda, ni varias líneas' },
  { fichero: 'public/dashboard/js/plantillaConOpciones.js', de: 'doc.decision ? doc.decision.paymentTerms : doc.paymentTerms', a: 'doc.paymentTerms',
    cae: 'SCRUM-1545d · desde la ficha se guardan las tres opciones y el cobro, que el detalle manda en `decision`' },
  { fichero: 'public/dashboard/js/templatesView.js', de: 'if (window.plantillaConOpciones.seOfrece(tpl)) actDiv.appendChild(btnUse);', a: 'actDiv.appendChild(btnUse);',
    cae: 'SCRUM-1545d · en Plantillas, «Usar» abre el rápido relleno; la que no cabe no lo ofrece' },
  { fichero: 'public/dashboard/js/quotesView.js', de: '${escTpl(tpl.name)}</strong>', a: '${tpl.name}</strong>',
    cae: 'SCRUM-1545d · «Usar plantilla» escribe el nombre como texto, no como HTML' },
  { fichero: 'public/dashboard/js/quotesView.js', de: 'if (templates.length > visibles.length) useTemplateBtn.innerHTML', a: 'if (templates.length > 3) useTemplateBtn.innerHTML',
    cae: 'SCRUM-1545d · el editor: la de opciones solo en «Usar plantilla», y el botón no se esconde si ella falta en las fichas' },
  { fichero: 'public/dashboard/js/quotesView.js', de: 'laQueYaTiene.tiers ? { tiers: null } : {}', a: '{}',
    cae: 'SCRUM-1545d · sustituir desde el editor una plantilla con opciones las vacía' },
];

const linea = (price, mas) => ({ concept: 'Cocina', qty: 1, price, tax: 0.1, ...mas });
const nivel = (id, label, price, description, mas) => ({ id, label, description, recommended: id === 'better', total: price * 1.1, lines: [linea(price, mas)] });
const opciones = (mas) => [nivel('good', 'Básico', 850, 'Material estándar', mas), nivel('better', 'Estándar', 1240.5, 'Marcas', mas), nivel('best', 'Premium', 8264.46, undefined, mas)];
const conOpciones = (o) => ({ id: 9, name: 'Cocina 3', currency: 'EUR', lines: [linea(1240.5)], tiers: opciones(), paymentTerms: 'FIFTY_FIFTY', updatedAt: '2026-12-24T04:00:00Z', ...o });
const normal = (id, name) => ({ id, name, currency: 'EUR', lines: [linea(60)], tiers: null, paymentTerms: null, updatedAt: '2026-12-20T04:00:00Z' });
/** La que no cabe: trae un descuento, que el presupuesto rápido no tiene dónde poner. */
const noCabe = (o) => conOpciones({ id: 10, name: 'Con descuento', tiers: opciones({ dto: 10 }), ...o });
/** El detalle como lo manda `quoteAdmin.ts`: el cobro va en `decision`, no arriba. */
const detalle = (o) => ({ id: 1, number: 12, currency: 'EUR', lines: [linea(1240.5)], tiers: opciones(), decision: { paymentTerms: 'FIFTY_FIFTY' }, hasCustomPlan: false, ...o });

const texto = (n) => String((n && n.textContent) || '').trim() || ((n && n._html && !/</.test(n._html)) ? String(n._html).trim() : '');
const botones = (raiz, re) => todos(raiz).filter((x) => x.tagName === 'BUTTON' && re.test(texto(x)));
async function pulsar(n) {
  n.disparar('click');
  if (typeof n.onclick === 'function') await n.onclick.call(n, { type: 'click', target: n, preventDefault() {} });
  await respirar();
}

function banco(plantillas, { rol = 'admin', suelto = 'no' } = {}) {
  const escrito = [];
  const r = (status, c) => ({ ok: status < 400, status, headers: { get: () => 'application/json' }, json: async () => c, text: async () => JSON.stringify(c) });
  const fetch = async (url, o) => {
    const u = String(url); const metodo = (o && o.method) || 'GET';
    if (metodo !== 'GET') { escrito.push({ metodo, url: u, cuerpo: JSON.parse(o.body) }); return r(200, {}); }
    if (/\/admin\/templates$/.test(u)) return r(200, structuredClone(plantillas));
    if (/\/admin\/customers/.test(u)) return r(200, []);
    if (/\/admin\/merchant/.test(u)) return r(200, { id: 1, name: 'Taller', defaultCurrency: 'EUR', country: 'ES' });
    return r(200, {});
  };
  const b = cargarDashboard(RAIZ, { red: { navigator: { userAgent: 'banco', language: 'es-ES', onLine: true, serviceWorker: { register: async () => ({}) } }, fetch } });
  const navegado = [];
  Object.assign(b.ctx, { appDocumentoSuelto: suelto, appMerchantId: 1, appUserRole: rol, confirm: () => true, showToast() {}, renderAppView: (...a) => navegado.push(a) });
  return { b, ctx: b.ctx, P: b.ctx.plantillaConOpciones, escrito, navegado };
}
const estadoRapido = (ctx) => JSON.parse(vm.runInContext('JSON.stringify({ mode: qqState.mode, tiers: qqState.tiers, cobro: qqState.paymentTerms })', ctx));

test('SCRUM-1545d · lo que el rápido no sabe representar no cabe: ni descuento, ni cobro, ni moneda, ni varias líneas', () => {
  const { P } = banco([]);
  assert.ok(P.paraElRapido(conOpciones()), '🔴 CIEGO: la buena tampoco cabe');
  assert.ok(P.paraElRapido(conOpciones({ paymentTerms: null })), 'sin cobro guardado vale: el rápido parte de «100% al aceptar», como el servidor');
  const cambia = (f) => { const t = opciones(); f(t); return conOpciones({ tiers: t }); };
  const malas = {
    'descuento de línea': noCabe(),
    'descripción de línea': conOpciones({ tiers: opciones({ description: 'x' }) }),
    suplido: conOpciones({ tiers: opciones({ suplido: true }) }),
    'coste guardado': conOpciones({ tiers: opciones({ costeUnitario: 3 }) }),
    'cobro a mano': conOpciones({ paymentTerms: 'MANUAL' }),
    'plan propio': conOpciones({ hasCustomPlan: true, paymentTerms: null }),
    'otra moneda': conOpciones({ currency: 'MXN' }),
    'descuento global': conOpciones({ discountGlobalAmount: '50' }),
    'dos líneas en una opción': cambia((t) => t[2].lines.push(linea(5))),
    'conceptos distintos': cambia((t) => { t[0].lines[0].concept = 'Otro'; }),
    'IVA distinto': cambia((t) => { t[0].lines[0].tax = 0.21; }),
    'cantidad 2': cambia((t) => { t[1].lines[0].qty = 2; }),
    'otro nombre de opción': cambia((t) => { t[1].label = 'Oro'; }),
    'otra recomendada': cambia((t) => { t[1].recommended = false; t[2].recommended = true; }),
    'dos opciones': cambia((t) => t.pop()),
  };
  for (const [que, tpl] of Object.entries(malas)) {
    assert.equal(P.paraElRapido(tpl), null, `🔴 ${que}: se abriría en el rápido perdiéndolo`);
    assert.equal(P.seOfrece(tpl), false, `🔴 ${que}: se ofrece «Usar» y no cabe`);
  }
  assert.equal(P.seOfrece(normal(1, 'N')), true, 'una plantilla sin opciones se ofrece como siempre');
});

test('SCRUM-1545d · en Plantillas, «Usar» abre el rápido relleno; la que no cabe no lo ofrece', async () => {
  const m = banco([conOpciones(), noCabe(), normal(1, 'Caldera')]);
  const r = await pintarVista(m.b, 'renderTemplatesView', null, false);
  assert.equal(r.error, null);
  await respirar();
  const filas = todos(r.contenedor).filter((x) => x.tagName === 'TR' && todos(x).some((y) => y.tagName === 'BUTTON'));
  assert.equal(filas.length, 3, '🔴 CIEGO: no veo las tres filas');
  assert.deepEqual(filas.map((f) => botones(f, /Usar/).length), [1, 0, 1], '🔴 se ofrece «Usar» en la que no cabe, o falta en una que sí');
  assert.deepEqual(filas.map((f) => botones(f, /^Borrar$/).length), [1, 1, 1], 'la que no cabe se sigue pudiendo renombrar y borrar');

  await pulsar(botones(filas[0], /Usar/)[0]);
  assert.deepEqual(m.navegado, [], '🔴 la de opciones se va al editor, que solo carga una');
  const e = estadoRapido(m.ctx);
  assert.equal(e.mode, 'tiers');
  assert.equal(e.cobro, 'FIFTY_FIFTY');
  assert.equal(e.tiers.concept, 'Cocina');
  assert.deepEqual(e.tiers.levels, [
    { id: 'good', label: 'Básico', price: '850', includes: 'Material estándar' },
    { id: 'better', label: 'Estándar', price: '1240.5', includes: 'Marcas' },
    { id: 'best', label: 'Premium', price: '8264.46', includes: '' },
  ]);
  assert.equal(Number(m.ctx.document.getElementById('qq-iva').value), 10, '🔴 el IVA guardado no llega: saldría al 21');
  assert.ok(m.ctx.document.getElementById('qq-iva')._avisoIvaAlDiez.aviso, '🔴 al 10 % no sale su aviso');
  m.ctx.closeQuickQuote();

  await pulsar(botones(filas[2], /Usar/)[0]);
  assert.equal(m.navegado.length, 1, '🔴 la plantilla normal ya no va al editor');
  assert.equal(m.navegado[0][0], 'quotes-new');
});

test('SCRUM-1545d · desde la ficha se guardan las tres opciones y el cobro, que el detalle manda en `decision`', async () => {
  const m = banco([]);
  const avisos = [];
  const boton = m.P.boton(detalle(), (t) => avisos.push(t));
  assert.ok(boton, '🔴 no sale el botón en un presupuesto que cabe');
  await pulsar(boton);
  m.ctx.document.getElementById('tpl-op-nombre').value = ' Cocina 3 ';
  await pulsar(m.ctx.document.getElementById('tpl-op-guardar'));
  assert.equal(m.escrito.length, 1);
  assert.equal(m.escrito[0].metodo, 'POST');
  assert.equal(m.escrito[0].cuerpo.name, 'Cocina 3');
  assert.equal(m.escrito[0].cuerpo.tiers.length, 3);
  assert.equal(m.escrito[0].cuerpo.paymentTerms, 'FIFTY_FIFTY', '🔴 la plantilla pierde el 50/50 del presupuesto');
  assert.equal(avisos.length, 1);
});

test('SCRUM-1545d · con el nombre de una que ya tiene, la ficha la sustituye con sus opciones y no crea otra', async () => {
  const m = banco([normal(4, 'Cocina 3')]);
  await pulsar(m.P.boton(detalle(), () => {}));
  m.ctx.document.getElementById('tpl-op-nombre').value = 'cocina 3';
  await pulsar(m.ctx.document.getElementById('tpl-op-guardar'));
  assert.deepEqual(m.escrito.map((e) => [e.metodo, e.url.replace(/^.*\/admin/, '/admin'), e.cuerpo.tiers.length]), [['PUT', '/admin/templates/4', 3]]);
});

test('SCRUM-1545d · el botón de la ficha solo sale a quien puede guardar y si el presupuesto cabe', () => {
  assert.equal(banco([], { rol: 'tecnico' }).P.boton(detalle(), () => {}), null, '🔴 el operario ve un botón que el servidor le niega');
  const { P } = banco([]);
  assert.equal(P.boton(detalle({ decision: { paymentTerms: 'MANUAL' } }), () => {}), null);
  assert.equal(P.boton(detalle({ hasCustomPlan: true, decision: { paymentTerms: null } }), () => {}), null);
  assert.equal(P.boton(detalle({ tiers: opciones({ dto: 10 }) }), () => {}), null);
});

async function editor(plantillas, o) {
  const m = banco(plantillas, o);
  const r = o && o.suelto ? await pintarVista(m.b, 'renderDocumentoSueltoView') : await pintarVista(m.b, 'renderQuotesView', null, false);
  assert.equal(r.error, null, `🔴 SUELO: el editor no monta: ${r.error && r.error.message}`);
  await respirar();
  m.contenedor = r.contenedor;
  // Las fichas de validez usan la misma clase: la de plantilla se reconoce por su «N línea(s)».
  m.fichas = () => todos(r.contenedor).filter((x) => x.tagName === 'BUTTON' && todos(x).some((y) => /^\d+ líneas?$/.test(texto(y))))
    .map((x) => texto(todos(x).find((y) => /quote-plantilla-chip__nombre/.test(String(y.className)))));
  m.usar = todos(r.contenedor).find((x) => x.tagName === 'BUTTON' && /📋 (Usar plantilla|Ver las)/.test(String(x._html || '') + texto(x)));
  assert.ok(m.usar, '🔴 SUELO: no veo el botón «Usar plantilla»');
  m.rotulo = () => (String(m.usar._html || '') || texto(m.usar)).trim();
  m.lista = () => { const l = m.ctx.document.getElementById('tpl-list'); return l ? todos(l).filter((x) => x.tagName === 'BUTTON') : null; };
  return m;
}
const nombres = (lista) => lista.map((x) => texto(todos(x).find((y) => y.tagName === 'STRONG')));

test('SCRUM-1545d · el editor: la de opciones solo en «Usar plantilla», y el botón no se esconde si ella falta en las fichas', async () => {
  const m = await editor([conOpciones(), noCabe(), normal(1, 'Caldera')]);
  assert.deepEqual(m.fichas(), ['Caldera'], '🔴 una ficha rápida AÑADE líneas: con opciones perdería dos');
  assert.ok(!m.usar.hidden, '🔴 con el botón escondido, la plantilla con opciones no se alcanza desde el editor');
  assert.match(m.rotulo(), /Ver las 2$/, '🔴 el número no es el de las que salen');
  await pulsar(m.usar);
  assert.deepEqual(nombres(m.lista()).sort(), ['Caldera', 'Cocina 3'], '🔴 se ofrece la que no cabe, o falta la que sí');
  const antes = todos(m.contenedor).filter((x) => x.placeholder === 'Concepto / servicio').length;
  const abierto = []; m.ctx.openQuickQuoteModal = (p) => abierto.push(p); // relleno de verdad, en el caso de Plantillas
  await pulsar(m.lista().find((x) => /Cocina 3/.test(nombres([x])[0])));
  assert.equal(abierto.length, 1, '🔴 no abre el presupuesto rápido');
  assert.equal(abierto[0].tiers.levels.length, 3);
  assert.equal(todos(m.contenedor).filter((x) => x.placeholder === 'Concepto / servicio').length, antes, '🔴 además ha metido líneas en el editor');
});

test('SCRUM-1545d · CONTROL: sin plantillas con opciones, fichas y botón se comportan como antes', async () => {
  const tres = await editor([1, 2, 3].map((i) => normal(i, `N${i}`)));
  assert.equal(tres.fichas().length, 3);
  assert.equal(tres.usar.hidden, true);
  const cuatro = await editor([1, 2, 3, 4].map((i) => normal(i, `N${i}`)));
  assert.equal(cuatro.fichas().length, 3);
  assert.match(cuatro.rotulo(), /Ver las 4$/);
  assert.ok(!(await editor([])).usar.hidden, 'sin ninguna, el botón se queda: es quien explica cómo crear una');
});

test('SCRUM-1545d · en la factura suelta no salen, y si no queda ninguna que ofrecer el botón no abre una lista vacía', async () => {
  const m = await editor([conOpciones(), normal(1, 'Caldera')], { suelto: 'factura' });
  if (!m.usar.hidden) { await pulsar(m.usar); assert.deepEqual(nombres(m.lista()), ['Caldera'], '🔴 una factura suelta no admite opciones'); }
  assert.deepEqual(m.fichas(), ['Caldera']);
  const sola = await editor([noCabe()]);
  assert.equal(sola.usar.hidden, true, '🔴 el botón abre una lista sin nada dentro');
});

test('SCRUM-1545d · «Usar plantilla» escribe el nombre como texto, no como HTML', async () => {
  const m = await editor([1, 2, 3, 4].map((i) => normal(i, `<b id="colado${i}">N</b>`)));
  await pulsar(m.usar);
  assert.equal(m.lista().length, 4, '🔴 CIEGO: no veo la lista');
  for (const x of m.lista()) assert.match(String(x._html || x.innerHTML), /&lt;b id=/, '🔴 el nombre de la plantilla entra como HTML');
});

test('SCRUM-1545d · sustituir desde el editor una plantilla con opciones las vacía', async () => {
  for (const [previa, esperado] of [[conOpciones({ name: 'Cocina' }), true], [normal(9, 'Cocina'), false]]) {
    const m = await editor([previa]);
    const c = todos(m.contenedor).filter((x) => x.tagName === 'INPUT' && x.placeholder === 'Concepto / servicio');
    const n = todos(m.contenedor).filter((x) => x.tagName === 'INPUT' && x.type === 'number');
    c[0].value = 'Fregadero'; n[0].value = '1'; n[1].value = '90';
    await pulsar(todos(m.contenedor).find((x) => x.tagName === 'BUTTON' && x._attrs && x._attrs['aria-label'] === 'Más acciones'));
    await pulsar(botones(m.ctx.document.body, /^💾 Guardar como plantilla$/)[0]);
    m.ctx.document.getElementById('tpl-name-input').value = 'Cocina';
    await pulsar(m.ctx.document.getElementById('save-tpl-btn'));
    assert.equal(m.escrito.length, 1);
    assert.equal(m.escrito[0].metodo, 'PUT');
    assert.equal('tiers' in m.escrito[0].cuerpo, esperado, esperado ? '🔴 quedan las opciones viejas, y al usarla mandan ellas' : 'sin opciones previas, el cuerpo es el de siempre');
    if (esperado) assert.equal(m.escrito[0].cuerpo.tiers, null);
  }
});
