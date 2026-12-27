// SCRUM-1762ao · FACTURAR, EMITIR Y COBRAR, UN ENVÍO CADA VEZ. El botón queda bloqueado desde el primer clic hasta la respuesta, también si la
// pantalla se vuelve a pintar entre medias, y se suelta en cada fallo. Bizum no se confirma con un doble clic. Un clic normal manda lo de siempre.
//
// El banco, como en SCRUM-1762an: un clic es un SITIO y pasa antes por los oyentes de captura. Medido en navegador: docs/master/SCRUM-1762.md.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos, verTodosLosTrabajos } from './_banco-vistas.mjs';

const RAIZ = fileURLToPath(new URL('..', import.meta.url));

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/jobDetailView.js', de: "            tragarClicRepetido(ev)(); // SCRUM-1762ao · un doble clic no contesta a la pregunta\n", a: '', cae: 'SCRUM-1762ao ① · Bizum: un doble clic no lo confirma; dos clics separados, sí' },
  { fichero: 'public/dashboard/js/invoiceDetailView.js', de: "        tragarClicRepetido(ev)(); // SCRUM-1762ao · un doble clic no contesta a la pregunta\n", a: '', cae: 'SCRUM-1762ao ① · Bizum: un doble clic no lo confirma; dos clics separados, sí' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: "          seguirEnMarcha('bizum:' + inv.chargeId, bz, 'Confirmando…');\n", a: '', cae: 'SCRUM-1762ao ② · Bizum repintado con la confirmación en marcha: bloqueado, y suelto si falla' },
  { fichero: 'public/dashboard/js/invoiceDetailView.js', de: "      seguirEnMarcha('bizum:' + invoice.chargeId, btnBizum, 'Confirmando…');\n", a: '', cae: 'SCRUM-1762ao ② · Bizum repintado con la confirmación en marcha: bloqueado, y suelto si falla' },
  { fichero: 'public/dashboard/js/invoiceDetailView.js', de: "          fin(false);\n          setStatus('error', mensajeParaPersona(e, 'No se pudo confirmar el Bizum.'));", a: "          setStatus('error', mensajeParaPersona(e, 'No se pudo confirmar el Bizum.'));", cae: 'SCRUM-1762ao ② · Bizum repintado con la confirmación en marcha: bloqueado, y suelto si falla' },
  { fichero: 'public/dashboard/js/jobsView.js', de: "else seguirEnMarcha('cobrar:' + j.id, cobrarBtn, 'Enviando…');", a: '', cae: 'SCRUM-1762ao ③ · «Cobrar el resto»: un cobro, bloqueado en la lista y en la ficha aunque se repinten, y suelto si falla' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: "    if (claveDelCta && !cta.disabled) seguirEnMarcha(claveDelCta, cta, 'Enviando…');\n", a: '', cae: 'SCRUM-1762ao ③ · «Cobrar el resto»: un cobro, bloqueado en la lista y en la ficha aunque se repinten, y suelto si falla' },
  { fichero: 'public/dashboard/js/jobsView.js', de: '        fin(false);\n', a: '', cae: 'SCRUM-1762ao ③ · «Cobrar el resto»: un cobro, bloqueado en la lista y en la ficha aunque se repinten, y suelto si falla' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: '        fin(false);\n        falloDelCta(err);', a: '        falloDelCta(err);', cae: 'SCRUM-1762ao ③ · «Cobrar el resto»: un cobro, bloqueado en la lista y en la ficha aunque se repinten, y suelto si falla' },
  { fichero: 'public/dashboard/js/confirmarEnvio.js', de: '    enviosEnMarcha.delete(clave);\n', a: '', cae: 'SCRUM-1762ao ③ · «Cobrar el resto»: un cobro, bloqueado en la lista y en la ficha aunque se repinten, y suelto si falla' },
  { fichero: 'public/dashboard/js/jobsView.js', de: '      tragarElRepetidoDelEnvio(); // SCRUM-1762ao · y al contestar, abajo\n', a: '', cae: 'SCRUM-1762ao ④ · el segundo clic no contesta a la pregunta de cobrar ni a la de emitir' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: '        tragarElRepetidoDelEnvio(); // SCRUM-1762ao · y al contestar, abajo\n', a: '', cae: 'SCRUM-1762ao ④ · el segundo clic no contesta a la pregunta de cobrar ni a la de emitir' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: "        tragarElRepetidoDelEnvio();\n        const emitir = typeof", a: '        const emitir = typeof', cae: 'SCRUM-1762ao ④ · el segundo clic no contesta a la pregunta de cobrar ni a la de emitir' },
  { fichero: 'public/dashboard/js/albaranDetailView.js', de: 'await unEnvioCadaVez(boton, ev, async () => { hecha = await convertirEnFactura(); });', a: 'hecha = await convertirEnFactura();', cae: 'SCRUM-1762ao ⑤ · «Facturar con el presupuesto»: una factura, bloqueado hasta la respuesta, y suelto si falla' },
  { fichero: 'public/dashboard/js/albaranDetailView.js', de: "      seguirEnMarcha('convertir:' + alb.id, boton, boton.textContent);\n", a: '', cae: 'SCRUM-1762ao ⑤ · «Facturar con el presupuesto»: una factura, bloqueado hasta la respuesta, y suelto si falla' },
  { fichero: 'public/dashboard/js/albaranDetailView.js', de: '        if (hecha) boton.disabled = true;', a: '        if (false) boton.disabled = true;', cae: 'SCRUM-1762ao ⑤ · «Facturar con el presupuesto»: una factura, bloqueado hasta la respuesta, y suelto si falla' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: '      emitir.disabled = true;\n      try {\n', a: '      try {\n', cae: 'SCRUM-1762ao ⑥ · «Facturar lo entregado»: el NIF y la factura, una vez, y suelto en cada salida' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: "Inténtalo otra vez.'; // procedencia: SCRUM-292\n        err.style.display = 'block';\n        soltarEmitir();\n", a: "Inténtalo otra vez.'; // procedencia: SCRUM-292\n        err.style.display = 'block';\n", cae: 'SCRUM-1762ao ⑥ · «Facturar lo entregado»: el NIF y la factura, una vez, y suelto en cada salida' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: "de al menos una línea.';\n      err.style.display = 'block';\n      soltarEmitir();\n", a: "de al menos una línea.';\n      err.style.display = 'block';\n", cae: 'SCRUM-1762ao ⑥ · «Facturar lo entregado»: el NIF y la factura, una vez, y suelto en cada salida' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: '      avisadoDeLineasSinCantidad = true;\n      soltarEmitir();\n', a: '      avisadoDeLineasSinCantidad = true;\n', cae: 'SCRUM-1762ao ⑥ · «Facturar lo entregado»: el NIF y la factura, una vez, y suelto en cada salida' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: '      if (!overlay.parentNode) return; // la han cerrado', a: '      // la han cerrado', cae: 'SCRUM-1762ao ⑥ · «Facturar lo entregado»: el NIF y la factura, una vez, y suelto en cada salida' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: "    if (emitir.disabled) return;\n    tragarElRepetidoDelEnvio();\n", a: "    if (emitir.disabled) return;\n", cae: 'SCRUM-1762ao ⑦ · «Facturar lo entregado»: un doble clic no confirma el aviso de las líneas sin cantidad' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: "  seguirEnMarcha(clave, emitir, 'Emitiendo…', cerrar);", a: '  ', cae: 'SCRUM-1762ao ⑧ · una ventana cerrada y vuelta a abrir con la factura en marcha: bloqueada, y suelta o cerrada al contestar' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: "    seguirEnMarcha('consolidar:' + job.id, goM, goM.textContent, () => overlay.remove());", a: '    ', cae: 'SCRUM-1762ao ⑧ · una ventana cerrada y vuelta a abrir con la factura en marcha: bloqueada, y suelta o cerrada al contestar' },
  { fichero: 'public/dashboard/js/confirmarEnvio.js', de: 'if (alAcabarBien) alAcabarBien(); return;', a: 'return;', cae: 'SCRUM-1762ao ⑧ · una ventana cerrada y vuelta a abrir con la factura en marcha: bloqueada, y suelta o cerrada al contestar' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: "    seguirEnMarcha('factura-presupuesto:' + quote.id, btnInvoice, 'Generando…');", a: '    ', cae: 'SCRUM-1762ao ⑨ · «Generar factura»: una, bloqueado aunque la ficha se repinte, y suelto si falla' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: 'fin(res.ok);', a: 'fin(true);', cae: 'SCRUM-1762ao ⑨ · «Generar factura»: una, bloqueado aunque la ficha se repinte, y suelto si falla' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: '      tragarElRepetidoDelEnvio();\n      preguntandoFactura = false;', a: '      preguntandoFactura = false;', cae: 'SCRUM-1762ao ⑨ · «Generar factura»: una, bloqueado aunque la ficha se repinte, y suelto si falla' },
  { fichero: 'public/dashboard/js/quotesView.js', de: '      tragarElRepetidoDelEnvio(); // SCRUM-1762ao', a: '      // SCRUM-1762ao', cae: 'SCRUM-1762ao ⑩ · la factura suelta: una, y el segundo clic no pulsa la pantalla que viene' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: ", emitir: 'emitir:' + nextAct.albaranId }[nextAct.kind]", a: ' }[nextAct.kind]', cae: 'SCRUM-1762ao ⑪ · «Emitir» el albarán: una vez, bloqueado en su ficha y en la del trabajo aunque se repinten, y suelto si falla' },
  { fichero: 'public/dashboard/js/albaranDetailView.js', de: "    if (accion.id === 'btnEmitir') seguirEnMarcha('emitir:' + alb.id, b, b.textContent);", a: '    ', cae: 'SCRUM-1762ao ⑪ · «Emitir» el albarán: una vez, bloqueado en su ficha y en la del trabajo aunque se repinten, y suelto si falla' },
  { fichero: 'public/dashboard/js/albaranDetailView.js', de: "      fin(true);\n    } catch (e) {\n      fin(false);\n      // SCRUM-1983", a: "      fin(true);\n    } catch (e) {\n      // SCRUM-1983", cae: 'SCRUM-1762ao ⑪ · «Emitir» el albarán: una vez, bloqueado en su ficha y en la del trabajo aunque se repinten, y suelto si falla' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: "        fin(false);\n        setStatus('error', mensajeParaPersona(err, 'No se ha podido generar", a: "        setStatus('error', mensajeParaPersona(err, 'No se ha podido generar", cae: 'SCRUM-1762ao ⑨ · «Generar factura»: una, bloqueado aunque la ficha se repinte, y suelto si falla' },
];

const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));
const resp = (status, j) => ({ ok: status < 400, status, headers: { get: () => 'application/json' }, json: async () => j, text: async () => JSON.stringify(j) });
const mal = () => resp(500, { ok: false, error: 'x' });
const sinRed = () => { throw new TypeError('Failed to fetch'); };
const bien = (mas) => () => resp(200, { ok: true, ...mas });
const texto = (n) => String((n && n.textContent) || '').trim();
const copia = (x) => JSON.parse(JSON.stringify(x));

const CLIENTE = { id: 3, name: 'Ana', phone: '34000000001', mobile: '34000000001', taxId: '00000000T' };
const FACTURA = { id: 84, number: 'F-2026-0084', status: 'pending', type: 'F1', total: 100, currency: 'EUR', createdAt: '2026-12-26T10:00:00.000Z', paidAt: null,
  chargeId: 5, estadoDelCobro: 'pending', payToken: 'tok', customer: CLIENTE, lines: [{ concept: 'ZZ', qty: 1, price: 100, tax: 0 }], rectifiedBy: [] };
const ALBARAN = { id: 5, numero: 'AB260005', estado: 'firmado', modoValoracion: 'VALORADO', facturado: false, estadoFacturacion: 'sin_facturar', fecha: '2026-11-20T09:00:00Z', totales: { total: 50 },
  lineas: [{ concepto: 'Tubo', cantidad: 1 }], pendientes: [{ index: 0, concepto: 'Tubo', servida: 4, facturada: 0, pendiente: 4 }, { index: 1, concepto: 'Codo', servida: 2, facturada: 0, pendiente: 2 }] };
const TRABAJO = { id: 9, status: 'terminado', createdAt: '2026-11-20T09:00:00Z', titulo: 'ZZ baño', title: 'ZZ baño', customer: CLIENTE, asignados: [], tecnicos: [], operario: null, gastos: [], notes: '',
  albaranes: [], partes: [], quote: null, direccion: null, totalAceptado: 100, totalCobrado: 0, estadoCobro: 'Pendiente', tipoOperacion: 'OPERACIONES_SUELTAS', invoices: [],
  total: { amount: 100, currency: 'EUR' }, remaining: { amount: 100, currency: 'EUR' } };
const PRESUPUESTO = { id: 1, number: 12, quoteNumber: 12, revision: 0, numeroConRevision: '12', revisiones: [], vigenteId: 1, status: 'accepted', total: '100', currency: 'EUR', payToken: 't',
  lines: [{ concept: 'ZZ', qty: 1, price: 100, tax: 0 }], createdAt: '2026-09-20T10:00:00.000Z', updatedAt: '2026-09-20T10:00:00.000Z', customer: CLIENTE, merchant: { id: 7, name: 'QA', defaultCurrency: 'EUR' },
  charge: null, invoices: [], decision: { paymentTerms: 'MANUAL' }, billingPlan: [], nextStage: null, hasCustomPlan: false, asignados: [], albaranOrigen: { elegible: false } };
const ALB_FICHA = { id: 1, numero: 'AB260001', estado: 'firmado', modoValoracion: 'SIN_VALORAR', estadoFacturacion: 'sin_facturar', quote: { id: 7, number: 12 }, invoiceId: null, job: { id: 9, titulo: 'Baño' },
  customer: { id: 3, name: 'Ana', puedeRecibirWhatsApp: true }, pendientes: [], lineas: [{ concepto: 'Tubo', cantidad: 1 }], cabenMasFotos: true, enviadoParaFirma: false, entregaParaFirmar: { estado: 'nunca_enviado' } };

/** El banco. `p.mandado` es lo que sale; se contesta con `p.contesta(url)` y, con `p.parado`, solo al llamar a `p.llega()`. */
function preparar({ trabajo = {}, contesta = mal } = {}) {
  const p = { mandado: [], contesta, trabajo: { ...copia(TRABAJO), ...trabajo }, albaran: copia(ALB_FICHA), idas: [], parado: true, sinLeer: false };
  const esperando = [];
  const leer = (u) => (/jobs\/9$/.test(u) ? p.trabajo : /admin\/jobs$/.test(u) ? [p.trabajo] : /customers\/3$/.test(u) ? CLIENTE : /customers/.test(u) ? [CLIENTE]
    : /invoices\/84$/.test(u) ? FACTURA : /quotes\/1$/.test(u) ? PRESUPUESTO : /albaranes\/1$/.test(u) ? p.albaran : /merchant/.test(u) ? { id: 1, name: 'T', defaultCurrency: 'EUR' } : []);
  const fetch = async (url, o = {}) => {
    const u = String(url).replace(/^.*\/admin/, '/admin');
    if (!o.method || o.method === 'GET') return p.sinLeer ? mal() : resp(200, copia(leer(u)));
    p.mandado.push([o.method, u, o.body ? JSON.parse(o.body) : null]);
    if (p.parado) await new Promise((ok) => esperando.push(ok));
    return p.contesta(u);
  };
  p.llega = async () => { esperando.splice(0).forEach((f) => f()); await espera(30); };
  const banco = cargarDashboard(RAIZ, { red: { fetch, navigator: { userAgent: 'banco', language: 'es-ES', onLine: true, serviceWorker: { register: async () => ({}) } } } });
  const { ctx } = banco;
  const doc = ctx.document;
  const captura = new Set();
  doc.addEventListener = (tipo, f, c) => { if (tipo === 'click' && c === true) captura.add(f); };
  doc.removeEventListener = (tipo, f) => { captura.delete(f); };
  // Su oyente se pone al cargar: se carga otra vez, entero, sobre el `document` que sí los guarda (SCRUM-1762an).
  const pieza = vm.createContext({ document: doc, console, setTimeout, clearTimeout });
  pieza.window = pieza;
  for (const f of ['productsView.js', 'confirmarEnvio.js']) vm.runInContext(fs.readFileSync(`${RAIZ}public/dashboard/js/${f}`, 'utf8'), pieza, { filename: f });
  for (const k of ['confirmarEnvio', 'confirmarEmision', 'tragarElRepetidoDelEnvio']) ctx[k] = pieza[k];
  Object.assign(ctx, { appModoEmision: 'fiscal', appUserRole: 'admin', appBizumManualEnabled: true, appMerchantId: 1, renderAppView: (v) => p.idas.push(v), showToast: () => {}, confirm: () => true });
  p.ctx = ctx;
  p.mk = banco.mk;
  p.botones = (re) => todos(doc.body).filter((x) => x.tagName === 'BUTTON' && re.test(texto(x)) && !x.hidden);
  p.boton = (re) => { const n = p.botones(re).pop(); assert.ok(n, `🔴 CIEGO: no encuentro ${re}`); return n; };
  p.dato = (d) => { const n = todos(doc.body).find((x) => x.getAttribute && x.getAttribute(d) != null); assert.ok(n, `🔴 CIEGO: no está ${d}`); return n; };
  p.hojas = () => todos(doc.body).filter((n) => /(^| )modal-overlay( |$)/.test(String(n.className)));
  p.clic = async (n, x = 500, y = 400, mas = {}) => {
    if (n.disabled) return;
    let parado = false;
    const e = { type: 'click', detail: 1, isTrusted: true, target: n, currentTarget: null, clientX: x, clientY: y, preventDefault() {}, stopPropagation() {}, stopImmediatePropagation() { parado = true; }, ...mas };
    for (const f of [...captura]) if (!parado) f(e);
    const ficha = todos(doc.body).find((k) => /detail-page--albaran/.test(String(k.className)));
    if (!parado && ficha && todos(ficha).includes(n)) for (const f of ficha._oyentes.click || []) f(e);
    e.currentTarget = n;
    if (!parado) (n._oyentes.click || []).slice().forEach((f) => f.call(n, e));
    e.currentTarget = null;
    await espera(15);
  };
  p.pintar = async (vista, ...args) => {
    const r = await pintarVista(banco, vista, ...args);
    assert.equal(r.error, null, `🔴 CIEGO: ${vista} no monta (${r.error && r.error.message})`);
    await espera(20);
    return r.contenedor;
  };
  return p;
}

const MENU_DE_FACTURA = async (p) => {
  const mas = todos(p.ctx.document.body).find((n) => /overflow-trigger/.test(String(n.className)) && /jobdet-inv/.test(String(n.parentNode?.parentNode?.className) + String(n.parentNode?.className)));
  if (mas) await p.clic(mas, 10, 10);
};
const BIZUM = [
  ['en el trabajo', (p) => p.pintar('renderJobDetailView', 9).then(() => MENU_DE_FACTURA(p)), /^📲 Confirmar Bizum recibido$/],
  ['en la factura', (p) => p.pintar('renderInvoiceDetailView', 84), /^Cobrar por Bizum$|^📲 Confirmar Bizum recibido$/],
];
const conBizum = () => preparar({ trabajo: { status: 'en_curso', remaining: { amount: 0, currency: 'EUR' }, invoices: [FACTURA] } });
const PETICION_BIZUM = ['POST', '/admin/charges/5/confirm-bizum', null];

test('SCRUM-1762ao ① · Bizum: un doble clic no lo confirma; dos clics separados, sí', async () => {
  for (const [donde, abrir, rotulo] of BIZUM) {
    const p = conBizum();
    await abrir(p);
    const b = p.boton(rotulo);
    await p.clic(b, 100, 100);
    assert.match(texto(b), /100/, `🔴 CIEGO: ${donde} no pregunta con el importe`);
    await p.clic(b, 102, 99);
    assert.deepEqual(p.mandado, [], `🔴 ${donde}: el doble clic ha confirmado el Bizum`);
    await espera(700);
    await p.clic(b, 102, 99);
    assert.deepEqual(p.mandado, [PETICION_BIZUM], `🔴 ${donde}: el segundo clic, a propósito, tiene que confirmarlo`);
    assert.equal(b.disabled, true, `🔴 ${donde}: el botón no se bloquea al enviar`);
    await p.llega();
  }
});

test('SCRUM-1762ao ② · Bizum repintado con la confirmación en marcha: bloqueado, y suelto si falla', async () => {
  for (const contesta of [mal, sinRed]) for (const [donde, abrir, rotulo] of BIZUM) {
    const p = conBizum();
    p.contesta = contesta;
    await abrir(p);
    await p.clic(p.boton(rotulo), 100, 100);
    await espera(700);
    await p.clic(p.boton(/^¿Has recibido|^Sí|100/), 100, 100);
    assert.equal(p.mandado.length, 1, `🔴 CIEGO: ${donde} no confirma`);
    await abrir(p);
    const otra = p.boton(/^Confirmando…$/);
    assert.equal(otra.disabled, true, `🔴 ${donde}: repintado, no nace bloqueado`);
    await p.llega();
    assert.match(texto(otra), rotulo);
    assert.equal(otra.disabled, false, `🔴 ${donde}: tras el fallo se queda bloqueado`);
  }
});

const LISTA = async (p) => { verTodosLosTrabajos(await p.pintar('renderJobsView')); };
const FICHA = (p) => p.pintar('renderJobDetailView', 9);

test('SCRUM-1762ao ③ · «Cobrar el resto»: un cobro, bloqueado en la lista y en la ficha aunque se repinten, y suelto si falla', async () => {
  // El 409 es el del trabajo que otra persona ha cambiado: puede recargar la pantalla en vez de soltar el botón.
  for (const contesta of [mal, () => resp(409, { ok: false, error: 'trabajo_cambiado', message: 'x' })]) {
    for (const [donde, abrir, despues] of [['la lista', LISTA, FICHA], ['la lista', LISTA, LISTA], ['la ficha', FICHA, LISTA], ['la ficha', FICHA, FICHA]]) {
      const p = preparar({ contesta });
      await abrir(p);
      const b = p.boton(/Cobrar el resto/);
      const rotulo = texto(b);
      await p.clic(b, 100, 100);
      await p.clic(p.dato('data-confirmar-envio-enviar'), 500, 400);
      assert.deepEqual(p.mandado, [['POST', '/admin/jobs/9/collect-rest', null]]);
      assert.equal(b.disabled, true, `🔴 ${donde}: el botón no se bloquea al enviar`);
      await despues(p);
      assert.equal(p.botones(/Cobrar el resto/).length, 0, `🔴 desde ${donde}: repintado, no nace bloqueado`);
      const otra = p.boton(/^Enviando…$/);
      assert.equal(otra.disabled, true);
      await p.llega();
      const ahora = p.boton(/Cobrar el resto/);
      assert.deepEqual([texto(ahora), ahora.disabled], [rotulo, false], `🔴 desde ${donde}: tras el fallo se queda bloqueado`);
      await despues(p);
      assert.equal(p.boton(/Cobrar el resto/).disabled, false, `🔴 desde ${donde}: al volver a entrar sigue bloqueado`);
      assert.equal(p.mandado.length, 1);
    }
  }
});

test('SCRUM-1762ao ④ · el segundo clic no contesta a la pregunta de cobrar ni a la de emitir', async () => {
  const borrador = { ...ALBARAN, estado: 'borrador' };
  for (const [abrir, trabajo, rotulo, si, peticion] of [
    [LISTA, {}, /Cobrar el resto/, 'data-confirmar-envio-enviar', '/admin/jobs/9/collect-rest'],
    [FICHA, {}, /Cobrar el resto/, 'data-confirmar-envio-enviar', '/admin/jobs/9/collect-rest'],
    [FICHA, { status: 'en_curso', remaining: { amount: 0, currency: 'EUR' }, albaranes: [borrador] }, /^Emitir albarán$/, 'data-confirmar-emision-seguir', '/admin/albaranes/5/emitir'],
  ]) {
    const p = preparar({ trabajo });
    await abrir(p);
    const b = p.botones(rotulo)[0];
    assert.ok(b, `🔴 CIEGO: no está ${rotulo}`);
    await p.clic(b, 500, 400);
    await p.clic(p.dato(si), 503, 398);
    assert.deepEqual(p.mandado, [], `🔴 ${rotulo}: el doble clic ha contestado que sí`);
    await espera(700);
    await p.clic(p.dato(si), 503, 398);
    assert.deepEqual(p.mandado.map((m) => m[1]), [peticion], '🔴 un clic a propósito tiene que valer');
    await p.llega();
  }
});

test('SCRUM-1762ao ⑤ · «Facturar con el presupuesto»: una factura, bloqueado hasta la respuesta, y suelto si falla', async () => {
  const accion = (p) => { const n = todos(p.ctx.document.body).find((x) => x.dataset && x.dataset.accion === 'btnConvertirFactura'); assert.ok(n, '🔴 CIEGO: no está el botón'); return n; };
  const p = preparar();
  await p.pintar('renderAlbaranDetailView', 1);
  const b = accion(p);
  await p.clic(b);
  assert.equal(b.disabled, true, '🔴 el botón no se bloquea al enviar');
  await p.pintar('renderAlbaranDetailView', 1);
  const otra = accion(p);
  assert.equal(otra.disabled, true, '🔴 repintada la ficha, no nace bloqueado');
  await p.llega();
  assert.deepEqual([b.disabled, otra.disabled], [false, false], '🔴 tras el fallo se queda bloqueado');
  assert.deepEqual(p.mandado, [['POST', '/admin/albaranes/1/convertir-en-factura', null]]);

  // Hecha, pero la ficha no se ha podido volver a leer: el botón viejo no se ofrece.
  const q = preparar({ contesta: bien() });
  await q.pintar('renderAlbaranDetailView', 1);
  const viejo = accion(q);
  await q.clic(viejo);
  q.sinLeer = true;
  await q.llega();
  assert.equal(viejo.disabled, true, '🔴 con la factura hecha, el botón no puede soltarse');
});

/** La hoja de «Facturar lo entregado», suelta. */
function hoja({ taxId = null, contesta = mal } = {}) {
  const p = preparar({ contesta });
  p.cliente = { ...CLIENTE, taxId };
  p.refrescos = 0;
  p.abrir = () => {
    p.ctx.openFacturarParcialSheet(copia(ALBARAN), { refresh: () => { p.refrescos += 1; }, setStatus: () => {}, customer: p.cliente });
    const dentro = todos(p.hojas().pop());
    return { b: dentro.find((n) => n.tagName === 'BUTTON' && texto(n) === 'Emitir factura' || texto(n) === 'Emitiendo…'), nif: dentro.find((n) => n.id === 'preemision-nif'),
      cantidades: dentro.filter((n) => n.tagName === 'INPUT' && n.type === 'number'), cancelar: dentro.find((n) => n.tagName === 'BUTTON' && texto(n) === 'Cancelar') };
  };
  return p;
}
const NIF = ['PATCH', '/admin/customers/3', { taxId: '00000000T' }];
const PARCIAL = ['POST', '/admin/albaranes/5/facturar-parcial', { lineas: [{ index: 0, cantidad: 4 }, { index: 1, cantidad: 2 }] }];

test('SCRUM-1762ao ⑥ · «Facturar lo entregado»: el NIF y la factura, una vez, y suelto en cada salida', async () => {
  const p = hoja();
  const h = p.abrir();
  await p.clic(h.b); // sin NIF: se dice y se puede volver a pulsar
  assert.deepEqual([p.mandado, h.b.disabled], [[], false]);
  await espera(650);
  h.nif.value = '00000000T';
  await p.clic(h.b);
  assert.equal(h.b.disabled, true, '🔴 el botón no se bloquea al guardar el NIF');
  await p.clic(h.b, 10, 10);
  await p.llega();
  assert.deepEqual([p.mandado, h.b.disabled], [[NIF], false], '🔴 si no se guarda el NIF, el botón tiene que soltarse');
  await espera(650);
  p.contesta = (u) => (/customers/.test(u) ? bien()() : mal());
  await p.clic(h.b);
  await p.llega();
  assert.deepEqual([p.mandado, h.b.disabled, texto(h.b)], [[NIF, NIF, PARCIAL], true, 'Emitiendo…']);
  await p.llega();
  assert.deepEqual([h.b.disabled, texto(h.b)], [false, 'Emitir factura'], '🔴 tras el fallo se queda bloqueado');

  // Con el NIF recién guardado, las dos preguntas de las cantidades también sueltan el botón.
  for (const [cantidades, sale] of [[['0', '0'], 0], [['4', '0'], 1]]) {
    const q = hoja({ contesta: (u) => (/customers/.test(u) ? bien()() : mal()) });
    const o = q.abrir();
    o.nif.value = '00000000T';
    o.cantidades.forEach((n, i) => { n.value = cantidades[i]; });
    await q.clic(o.b);
    await q.llega();
    assert.deepEqual([q.mandado, o.b.disabled], [[NIF], false], '🔴 el aviso de las cantidades deja el botón bloqueado');
    await espera(650);
    await q.clic(o.b);
    assert.equal(q.mandado.length, 1 + sale);
    await q.llega();
  }

  // Cancelada mientras se guarda el NIF: no se emite, y al volver a abrirla se puede facturar.
  const r = hoja({ contesta: bien() });
  const v = r.abrir();
  v.nif.value = '00000000T';
  await r.clic(v.b);
  await r.clic(v.cancelar, 10, 10);
  await r.llega();
  assert.deepEqual(r.mandado, [NIF], '🔴 cancelada, y aun así ha emitido');
  assert.equal(r.abrir().b.disabled, false, '🔴 tras cancelar no se puede volver a intentar');
});

test('SCRUM-1762ao ⑦ · «Facturar lo entregado»: un doble clic no confirma el aviso de las líneas sin cantidad', async () => {
  const p = hoja({ taxId: '00000000T' });
  const h = p.abrir();
  h.cantidades[1].value = '0';
  await p.clic(h.b);
  await p.clic(h.b, 503, 398);
  assert.deepEqual(p.mandado, [], '🔴 el doble clic ha confirmado un aviso sin leer');
  await espera(700);
  await p.clic(h.b, 503, 398);
  assert.deepEqual(p.mandado, [['POST', '/admin/albaranes/5/facturar-parcial', { lineas: [{ index: 0, cantidad: 4 }] }]]);
  await p.llega();
});

test('SCRUM-1762ao ⑧ · una ventana cerrada y vuelta a abrir con la factura en marcha: bloqueada, y suelta o cerrada al contestar', async () => {
  for (const contesta of [mal, bien({ facturas: [{}] })]) {
    const fallo = contesta === mal;
    const p = hoja({ taxId: '00000000T', contesta });
    const h = p.abrir();
    await p.clic(h.b);
    await p.clic(h.cancelar, 10, 10);
    const o = p.abrir();
    assert.equal(o.b.disabled, true, '🔴 vuelta a abrir, no nace bloqueada');
    await p.llega();
    assert.deepEqual([o.b.disabled, p.hojas().length, p.refrescos], fallo ? [false, 1, 0] : [true, 0, 1]);
    assert.deepEqual(p.mandado, [PARCIAL]);

    const q = preparar({ contesta, trabajo: { status: 'en_curso', remaining: { amount: 0, currency: 'EUR' }, albaranes: [ALBARAN], invoices: [] } });
    await FICHA(q);
    await q.clic(q.boton(/Consolidar en factura/), 10, 10);
    const casilla = todos(q.ctx.document.body).find((n) => n.tagName === 'INPUT' && n.type === 'checkbox' && n._oyentes.change);
    casilla.checked = true;
    casilla.disparar('change');
    await q.clic(q.boton(/^Consolidar seleccionados$/));
    await q.clic(q.boton(/^Crear 1 factura$/), 503, 398);
    assert.deepEqual(q.mandado, [], '🔴 el doble clic contesta a la ventana que acaba de abrirse');
    await espera(700);
    await q.clic(q.boton(/^Crear 1 factura$/), 503, 398);
    await q.clic(q.boton(/^Cancelar$/), 10, 10); // el último: el de la ventana
    await q.clic(q.boton(/^Consolidar seleccionados$/), 10, 10);
    const crear = q.boton(/^Crear 1 factura$/);
    assert.equal(crear.disabled, true, '🔴 vuelta a abrir, no nace bloqueada');
    await q.llega();
    assert.deepEqual([crear.disabled, q.botones(/^Crear 1 factura$/).length], fallo ? [false, 1] : [true, 0]);
    assert.deepEqual(q.mandado, [['POST', '/admin/jobs/9/consolidar-albaranes', { albaranIds: [5] }]]);
  }
});

test('SCRUM-1762ao ⑨ · «Generar factura»: una, bloqueado aunque la ficha se repinte, y suelto si falla', async () => {
  for (const contesta of [mal, sinRed, () => resp(409, { ok: false, error: 'version_superada', message: 'x' })]) await unaFactura(preparar({ contesta }));
});
async function unaFactura(p) {
  const boton = (c) => { const n = todos(c).find((x) => x.id === 'btn-generate-invoice'); assert.ok(n, '🔴 CIEGO: no está el botón'); return n; };
  const b = boton(await p.pintar('renderQuoteDetailView', 1));
  const rotulo = texto(b);
  await p.clic(b);
  const si = () => todos(p.hojas().pop()).find((n) => n.tagName === 'BUTTON' && texto(n) === 'Generar factura');
  await p.clic(si(), 503, 398);
  assert.deepEqual(p.mandado, [], '🔴 el doble clic ha contestado que sí');
  await espera(700);
  await p.clic(si(), 503, 398);
  let debajo = 0;
  const vecino = p.mk('button');
  p.ctx.document.body.appendChild(vecino);
  vecino.addEventListener('click', () => { debajo += 1; });
  await p.clic(vecino, 503, 398);
  assert.equal(debajo, 0, '🔴 el segundo clic pulsa lo que había detrás de la ventana');
  assert.equal(b.disabled, true);
  const otra = boton(await p.pintar('renderQuoteDetailView', 1));
  assert.deepEqual([otra.disabled, texto(otra)], [true, 'Generando…'], '🔴 repintada la ficha, no nace bloqueado');
  await p.llega();
  assert.deepEqual([otra.disabled, texto(otra)], [false, rotulo], '🔴 tras el fallo se queda bloqueado');
  assert.deepEqual(p.mandado, [['POST', '/admin/quotes/1/invoice-manual', null]]);
}

test('SCRUM-1762ao ⑩ · la factura suelta: una, y el segundo clic no pulsa la pantalla que viene', async () => {
  const p = preparar({ contesta: bien({ factura: { id: 84, number: 'F-1', total: '100', currency: 'EUR' } }) });
  p.ctx.appDocumentoSuelto = 'factura';
  const n = todos(await p.pintar('renderQuotesView', null, true));
  const cliente = n.find((x) => x.tagName === 'SELECT' && x.name === 'customer_id');
  cliente.value = '3';
  cliente.disparar('change');
  n.find((x) => x.tagName === 'INPUT' && x.placeholder === 'Concepto / servicio').value = 'ZZ';
  const [cantidad, precio] = n.filter((x) => x.tagName === 'INPUT' && x.type === 'number');
  cantidad.value = '1';
  precio.value = '100';
  const b = n.find((x) => x.tagName === 'BUTTON' && /^Emitir/.test(texto(x)));
  await p.clic(b);
  assert.equal(b.disabled, true, '🔴 el botón no se bloquea al enviar');
  await p.llega();
  assert.deepEqual(p.idas, ['invoice-detail'], '🔴 CIEGO: no ha emitido');
  let debajo = 0;
  const vecino = p.mk('button');
  p.ctx.document.body.appendChild(vecino);
  vecino.addEventListener('click', () => { debajo += 1; });
  await p.clic(vecino, 503, 398);
  assert.equal(debajo, 0, '🔴 el doble clic pulsa la pantalla que acaba de llegar');
  await espera(700);
  await p.clic(vecino, 503, 398);
  assert.equal(debajo, 1);
  assert.deepEqual(p.mandado.map((m) => m.slice(0, 2)), [['POST', '/admin/invoices']]);
});

test('SCRUM-1762ao ⑪ · «Emitir» el albarán: una vez, bloqueado en su ficha y en la del trabajo aunque se repinten, y suelto si falla', async () => {
  const trabajo = { status: 'en_curso', remaining: { amount: 0, currency: 'EUR' }, albaranes: [{ ...ALBARAN, id: 1, estado: 'borrador' }] };
  const ALB = (p) => p.pintar('renderAlbaranDetailView', 1);
  const boton = (p) => { const n = todos(p.ctx.document.body).find((x) => x.dataset && (x.dataset.accion === 'btnEmitir' || x.dataset.accion === 'cta')); assert.ok(n, '🔴 CIEGO: no está el botón'); return n; };
  for (const [abrir, despues] of [[ALB, ALB], [ALB, FICHA], [FICHA, ALB], [FICHA, FICHA]]) {
    const p = preparar({ trabajo });
    p.albaran.estado = 'borrador';
    await abrir(p);
    const b = boton(p);
    const rotulo = texto(b);
    await p.clic(b, 100, 100);
    await p.clic(p.dato('data-confirmar-emision-seguir'), 500, 400);
    assert.equal(b.disabled, true, '🔴 el botón no se bloquea al enviar');
    await despues(p);
    const otra = boton(p);
    assert.equal(otra.disabled, true, '🔴 repintado, no nace bloqueado');
    await p.llega();
    assert.deepEqual([b.disabled, texto(b), otra.disabled], [false, rotulo, false], '🔴 tras el fallo se queda bloqueado');
    assert.deepEqual(p.mandado, [['POST', '/admin/albaranes/1/emitir', null]]);
  }
});
