// SCRUM-1762az · SI EL ENVÍO FALLA DESPUÉS DE SALIR Y VOLVER, SE LEE. Y LA PREGUNTA DE BIZUM, ENTERA. El botón ya se soltaba (SCRUM-1762ao), pero el
// aviso se pintaba en la pantalla de antes, que ya no está. Sale una vez, con el texto de siempre; sin salir, donde siempre y nada más.
//
// El banco no pinta píxeles: lo que miden el botón y el aviso en un navegador está en docs/master/SCRUM-1762.md.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';
import { parsearReglas } from './_censo-anillo-foco.mjs';

const RAIZ = fileURLToPath(new URL('..', import.meta.url));

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/confirmarEnvio.js', de: "  if (caja.isConnected === false && caja.textContent) showToast(caja.textContent, 'error');\n", a: '', cae: 'SCRUM-1762az ① · se sale, se vuelve y falla: el aviso sale una vez, con su texto' },
  { fichero: 'public/dashboard/js/confirmarEnvio.js', de: 'caja.isConnected === false && caja.textContent', a: 'caja.textContent', cae: 'SCRUM-1762az ② · sin salir, el aviso sale donde siempre y solo ahí' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: '        if (claveDelCta) avisarSiNoSeVe(statusBox); // SCRUM-1762az · cobrar y emitir\n', a: '', cae: 'SCRUM-1762az ① · se sale, se vuelve y falla: el aviso sale una vez, con su texto' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: '              avisarSiNoSeVe(statusBox); // SCRUM-1762az\n', a: '', cae: 'SCRUM-1762az ① · se sale, se vuelve y falla: el aviso sale una vez, con su texto' },
  { fichero: 'public/dashboard/js/invoiceDetailView.js', de: '          avisarSiNoSeVe(statusBox); // SCRUM-1762az\n', a: '', cae: 'SCRUM-1762az ① · se sale, se vuelve y falla: el aviso sale una vez, con su texto' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: "// SCRUM-1215q · con un error del servidor\n          avisarSiNoSeVe(statusBox); // SCRUM-1762az\n", a: '// SCRUM-1215q · con un error del servidor\n', cae: 'SCRUM-1762az ① · se sale, se vuelve y falla: el aviso sale una vez, con su texto' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: "// SCRUM-1215q · sin red\n        avisarSiNoSeVe(statusBox); // SCRUM-1762az\n", a: '// SCRUM-1215q · sin red\n', cae: 'SCRUM-1762az ① · se sale, se vuelve y falla: el aviso sale una vez, con su texto' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: '      avisarSiNoSeVe(err); // SCRUM-1762az · la hoja se cerró\n', a: '', cae: 'SCRUM-1762az ③ · «Facturar lo entregado»: cerrada la hoja, el fallo se lee; abierta, dentro' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: '    ventanaDeConsolidar.set(job.id, avisoEnVentana);\n', a: '', cae: 'SCRUM-1762az ④ · «Consolidar»: el fallo se lee en la ventana abierta, y si no la hay, flotando' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: "avisarSiNoSeVe(setStatus('error', mensajeParaPersona(e, 'No se pudo consolidar.')));", a: "setStatus('error', mensajeParaPersona(e, 'No se pudo consolidar.'));", cae: 'SCRUM-1762az ④ · «Consolidar»: el fallo se lee en la ventana abierta, y si no la hay, flotando' },
  { fichero: 'public/dashboard/css/styles.css', de: 'padding-bottom: 8px; white-space: normal; overflow-wrap: anywhere;', a: 'padding-bottom: 8px; overflow-wrap: anywhere;', cae: 'SCRUM-1762az ⑤ · la pregunta de Bizum parte en líneas en su caja, en el móvil y en el ordenador' },
  { fichero: 'public/dashboard/css/styles.css', de: '.detail-page--factura .detail-next .btn-primary:not(.btn-sm),\n', a: '', cae: 'SCRUM-1762az ⑤ · la pregunta de Bizum parte en líneas en su caja, en el móvil y en el ordenador' },
  { fichero: 'public/dashboard/css/styles.css', de: '.detail-page--factura .detail-next .btn-primary:not(.btn-sm),\n.jobdet-inv-actions > .btn-primary {', a: '.detail-page--factura .detail-next .btn-primary:not(.btn-sm) {', cae: 'SCRUM-1762az ⑤ · la pregunta de Bizum parte en líneas en su caja, en el móvil y en el ordenador' },
  { fichero: 'public/dashboard/css/styles.css', de: '.detail-page--factura .detail-next .btn-primary:not(.btn-sm),\n.jobdet-inv-actions > .btn-primary { max-width: 100%; padding-top: 8px; padding-bottom: 8px; white-space: normal; overflow-wrap: anywhere; line-height: 1.2; }', a: '@media (max-width: 1000px) {\n.detail-page--factura .detail-next .btn-primary:not(.btn-sm),\n.jobdet-inv-actions > .btn-primary { max-width: 100%; padding-top: 8px; padding-bottom: 8px; white-space: normal; overflow-wrap: anywhere; line-height: 1.2; }\n}', cae: 'SCRUM-1762az ⑤ · la pregunta de Bizum parte en líneas en su caja, en el móvil y en el ordenador' },
  { fichero: 'public/dashboard/js/albaranDetailView.js', de: "    if (enviando && tipo === 'error') avisarSiNoSeVe(box);\n", a: '', cae: 'SCRUM-1762az ⑥ · los seis envíos de la ficha del albarán: se sale, falla y el aviso sale una vez; sin salir, donde siempre' },
  { fichero: 'public/dashboard/js/albaranDetailView.js', de: '    enviando = true;\n', a: '', cae: 'SCRUM-1762az ⑥ · los seis envíos de la ficha del albarán: se sale, falla y el aviso sale una vez; sin salir, donde siempre' },
  { fichero: 'public/dashboard/js/albaranDetailView.js', de: "if (enviando && tipo === 'error') avisarSiNoSeVe", a: "if (tipo === 'error') avisarSiNoSeVe", cae: 'SCRUM-1762az ⑦ · salir mientras la ficha del albarán carga no dice nada en la pantalla de después' },
];

const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));
const resp = (status, j) => ({ ok: status < 400, status, headers: { get: () => 'application/json' }, json: async () => j, text: async () => JSON.stringify(j) });
const mal = () => resp(500, { ok: false, error: 'x' });
const sinRed = () => { throw new TypeError('Failed to fetch'); };
const texto = (n) => String((n && n.textContent) || '').trim();

const CLIENTE = { id: 3, name: 'Ana', phone: '34000000001', mobile: '34000000001', taxId: '00000000T' };
const FACTURA = { id: 84, number: 'F-2026-0084', status: 'pending', type: 'F1', total: 100, currency: 'EUR', createdAt: '2026-12-26T10:00:00.000Z', paidAt: null,
  chargeId: 5, estadoDelCobro: 'pending', payToken: 'tok', customer: CLIENTE, lines: [{ concept: 'ZZ', qty: 1, price: 100, tax: 0 }], rectifiedBy: [] };
const ALBARAN = { id: 5, numero: 'AB260005', estado: 'firmado', modoValoracion: 'VALORADO', facturado: false, estadoFacturacion: 'sin_facturar', fecha: '2026-11-20T09:00:00Z', totales: { total: 50 },
  lineas: [{ concepto: 'Tubo', cantidad: 1 }], pendientes: [{ index: 0, concepto: 'Tubo', servida: 4, facturada: 0, pendiente: 4 }] };
const TRABAJO = { id: 9, status: 'en_curso', createdAt: '2026-11-20T09:00:00Z', titulo: 'ZZ baño', title: 'ZZ baño', customer: CLIENTE, asignados: [], tecnicos: [], operario: null, gastos: [], notes: '',
  albaranes: [], partes: [], quote: null, direccion: null, totalAceptado: 100, totalCobrado: 0, estadoCobro: 'Pendiente', tipoOperacion: 'OPERACIONES_SUELTAS', invoices: [],
  total: { amount: 100, currency: 'EUR' }, remaining: { amount: 0, currency: 'EUR' } };
const PRESUPUESTO = { id: 1, number: 12, quoteNumber: 12, revision: 0, numeroConRevision: '12', revisiones: [], vigenteId: 1, status: 'accepted', total: '100', currency: 'EUR', payToken: 't',
  lines: [{ concept: 'ZZ', qty: 1, price: 100, tax: 0 }], createdAt: '2026-09-20T10:00:00.000Z', updatedAt: '2026-09-20T10:00:00.000Z', customer: CLIENTE, merchant: { id: 7, name: 'QA', defaultCurrency: 'EUR' },
  charge: null, invoices: [], decision: { paymentTerms: 'FULL_UPFRONT' }, billingPlan: [], nextStage: null, hasCustomPlan: false, asignados: [], albaranOrigen: { elegible: false } };

const FICHA_ALBARAN = { id: 1, numero: 'AB260001', estado: 'firmado', modoValoracion: 'SIN_VALORAR', estadoFacturacion: 'sin_facturar', quote: { id: 7, number: 12 }, invoiceId: null, job: { id: 9, titulo: 'Baño' },
  customer: { id: 3, name: 'Ana', puedeRecibirWhatsApp: true }, pendientes: [], lineas: [{ concepto: 'Tubo', cantidad: 1 }], cabenMasFotos: true, enviadoParaFirma: false, entregaParaFirmar: { estado: 'nunca_enviado' } };

/** El banco. Lo mandado se queda parado hasta `llega()`; `avisos` es lo que sale flotando. */
function preparar({ trabajo = {}, albaran = {}, leerAlbaran = null, contesta = mal } = {}) {
  const p = { mandado: [], avisos: [] };
  const parados = [];
  const leer = (u) => (/jobs\/9$/.test(u) ? { ...TRABAJO, ...trabajo } : /invoices\/84$/.test(u) ? FACTURA : /albaranes\/1$/.test(u) ? { ...FICHA_ALBARAN, ...albaran } : /customers\/3$/.test(u) ? CLIENTE : /quotes\/1$/.test(u) ? PRESUPUESTO : []);
  const fetch = async (url, o = {}) => {
    const u = String(url).replace(/^.*\/admin/, '/admin');
    if (leerAlbaran && /albaranes\/1$/.test(u)) return leerAlbaran();
    if (!o.method || o.method === 'GET') return resp(200, structuredClone(leer(u)));
    p.mandado.push(`${o.method} ${u}`);
    await new Promise((ok) => parados.push(ok));
    return contesta();
  };
  p.llega = async () => { parados.splice(0).forEach((f) => f()); await espera(30); };
  const banco = cargarDashboard(RAIZ, { red: { fetch } });
  const { ctx } = banco;
  // El banco no trae `isConnected`: es estar, o no, colgado de `body`.
  const crear = ctx.document.createElement;
  ctx.document.createElement = (...a) => {
    const n = crear(...a);
    Object.defineProperty(n, 'isConnected', { configurable: true, get() { for (let x = n; x; x = x._padre) if (x === ctx.document.body) return true; return false; } });
    return n;
  };
  Object.assign(ctx, { appModoEmision: 'fiscal', appUserRole: 'admin', appBizumManualEnabled: true, renderAppView: () => {}, showToast: (msg, tipo) => p.avisos.push([msg, tipo]),
    confirmarEnvio: async () => true, confirmarEmision: async () => true, fotoParaGuardar: async () => 'data:image/png;base64,AA', preguntarAntesDeFacturar: async () => true });
  p.ctx = ctx;
  p.boton = (re) => { const n = todos(ctx.document.body).filter((x) => x.tagName === 'BUTTON' && re.test(texto(x))).pop(); assert.ok(n, `🔴 CIEGO: no encuentro ${re}`); return n; };
  p.clic = async (re) => { const n = p.boton(re); (n._oyentes.click || []).slice().forEach((f) => f.call(n, { type: 'click', detail: 1, target: n, currentTarget: n, preventDefault() {}, stopPropagation() {} })); await espera(15); };
  p.pintar = async (vista, id) => {
    const r = await pintarVista(banco, vista, id);
    assert.equal(r.error, null, `🔴 CIEGO: ${vista} no monta (${r.error && r.error.message})`);
    await espera(20);
  };
  /** Los avisos de error puestos en la pantalla que se está viendo. */
  p.enPantalla = (tono = 'error') => todos(ctx.document.body).filter((n) => new RegExp(`(^| )alert ${tono}( |$)`).test(String(n.className)) && n.style.display === 'block').map(texto);
  return p;
}

const TRABAJO_Y = (mas, re) => ({ vista: 'renderJobDetailView', id: 9, trabajo: mas, pulsar: async (p) => { await p.clic(re); } });
const BIZUM = async (p) => { await p.clic(/^Cobrar por Bizum$|^📲 Confirmar Bizum recibido$/); await espera(700); await p.clic(/^¿Has recibido/); };
const FACTURAR = 'No se ha podido generar la factura. Antes de repetir, mira en Facturas si ha salido.';
const CASOS = {
  // SCRUM-2202k · sin respuesta clara, la duda y en ámbar. Fundador, 29-dic-2026 16:15:32.387Z, uuid 4245b0e7-9eee-4b0b-a95a-c72b94e31c76: «sí, que al cobrar un trabajo
  // diga que no sabe si ha salido cuando se corta la conexión, cambia las pruebas que esperan la frase de antes y súbelo».
  'cobrar el resto': { ...TRABAJO_Y({ status: 'terminado', remaining: { amount: 100, currency: 'EUR' } }, /Cobrar el resto/), manda: 'POST /admin/jobs/9/collect-rest', dice: /^No sabemos si el cobro ha salido\. Míralo en Cobros antes de volver a intentarlo\.$/, tono: 'warning' },
  'emitir el albarán': { ...TRABAJO_Y({ albaranes: [{ ...ALBARAN, estado: 'borrador' }] }, /^Emitir albarán$/), manda: 'POST /admin/albaranes/5/emitir', dice: /^No se pudo completar la acción/ },
  'Bizum en el trabajo': { vista: 'renderJobDetailView', id: 9, trabajo: { invoices: [FACTURA] }, pulsar: BIZUM, manda: 'POST /admin/charges/5/confirm-bizum', dice: /^No se pudo confirmar el Bizum\.$/ },
  'Bizum en la factura': { vista: 'renderInvoiceDetailView', id: 84, pulsar: BIZUM, manda: 'POST /admin/charges/5/confirm-bizum', dice: /^No se pudo confirmar/ },
  'factura del presupuesto': { vista: 'renderQuoteDetailView', id: 1, pulsar: (p) => p.clic(/^Generar factura \(100%\)$/), manda: 'POST /admin/quotes/1/invoice', dice: { test: (t) => t === FACTURAR } },
};

test('SCRUM-1762az ① · se sale, se vuelve y falla: el aviso sale una vez, con su texto', async () => {
  for (const contesta of [mal, sinRed]) for (const [cual, c] of Object.entries(CASOS)) {
    const p = preparar({ trabajo: c.trabajo, contesta });
    await p.pintar(c.vista, c.id);
    await c.pulsar(p);
    assert.deepEqual(p.mandado, [c.manda], `🔴 CIEGO: ${cual} no manda`);
    await p.pintar('renderQuotesListView');
    await p.pintar(c.vista, c.id);
    assert.deepEqual(p.avisos, []);
    await p.llega();
    assert.equal(p.avisos.length, 1, `🔴 ${cual}: ha fallado y salen ${p.avisos.length} avisos`);
    assert.ok(c.dice.test(p.avisos[0][0]), `🔴 ${cual}: dice «${p.avisos[0][0]}»`);
    assert.equal(p.avisos[0][1], c.tono ? 'warn' : 'error'); // SCRUM-2202k · la duda de cobrar (cita arriba)
    assert.deepEqual([...p.enPantalla(), ...p.enPantalla('warning')], [], `🔴 ${cual}: el aviso sale dos veces`);
    assert.deepEqual(p.mandado, [c.manda], `🔴 ${cual}: se ha vuelto a mandar solo`);
  }
});

test('SCRUM-1762az ② · sin salir, el aviso sale donde siempre y solo ahí', async () => {
  for (const contesta of [mal, sinRed]) for (const [cual, c] of Object.entries(CASOS)) {
    const p = preparar({ trabajo: c.trabajo, contesta });
    await p.pintar(c.vista, c.id);
    await c.pulsar(p);
    await p.llega();
    const puestos = p.enPantalla(c.tono); // SCRUM-2202k · la duda de cobrar, en ámbar (cita arriba)
    assert.equal(puestos.length, 1, `🔴 ${cual}: en la ficha hay ${puestos.length} avisos`);
    assert.ok(c.dice.test(puestos[0]), `🔴 ${cual}: dice «${puestos[0]}»`);
    assert.deepEqual(p.avisos, [], `🔴 ${cual}: sin salir de la ficha, el aviso sale dos veces`);
  }
});

test('SCRUM-1762az ③ · «Facturar lo entregado»: cerrada la hoja, el fallo se lee; abierta, dentro', async () => {
  const abrir = (p) => p.ctx.openFacturarParcialSheet(structuredClone(ALBARAN), { refresh() {}, setStatus() {}, customer: CLIENTE });
  for (const como of ['abierta', 'cerrada', 'vuelta a abrir']) {
    const p = preparar();
    abrir(p);
    await p.clic(/^Emitir factura$/);
    if (como !== 'abierta') await p.clic(/^Cancelar$/);
    if (como === 'vuelta a abrir') abrir(p);
    await p.llega();
    assert.deepEqual(p.mandado, ['POST /admin/albaranes/5/facturar-parcial']);
    const dice = 'No se pudo emitir la factura.';
    assert.deepEqual([p.enPantalla(), p.avisos], como === 'abierta' ? [[dice], []] : [[], [[dice, 'error']]], `🔴 hoja ${como}`);
  }
});

test('SCRUM-1762az ④ · «Consolidar»: el fallo se lee en la ventana abierta, y si no la hay, flotando', async () => {
  const abrir = async (p) => {
    await p.clic(/Consolidar en factura/);
    const casilla = todos(p.ctx.document.body).find((n) => n.tagName === 'INPUT' && n.type === 'checkbox' && n._oyentes.change);
    casilla.checked = true;
    casilla.disparar('change');
    await p.clic(/^Consolidar seleccionados$/);
  };
  for (const vuelve of ['a la ventana', 'a la ficha']) {
    const p = preparar({ trabajo: { albaranes: [ALBARAN] } });
    await p.pintar('renderJobDetailView', 9);
    await abrir(p);
    await p.clic(/^Crear 1 factura$/);
    await p.clic(/^Cancelar$/);
    await p.pintar('renderJobDetailView', 9);
    if (vuelve === 'a la ventana') await abrir(p);
    await p.llega();
    assert.deepEqual(p.mandado, ['POST /admin/jobs/9/consolidar-albaranes']);
    const dice = 'No se pudo consolidar.';
    assert.deepEqual([p.enPantalla(), p.avisos], vuelve === 'a la ventana' ? [[dice], []] : [[], [[dice, 'error']]], `🔴 al volver ${vuelve}`);
  }
});

test('SCRUM-1762az ⑤ · la pregunta de Bizum parte en líneas en su caja, en el móvil y en el ordenador', async () => {
  const reglas = parsearReglas(fs.readFileSync(`${RAIZ}public/dashboard/css/styles.css`, 'utf8'));
  const clases = (n) => String((n && n.className) || '').split(/\s+/);
  const dentroDe = (n, c) => { for (let x = n._padre; x; x = x._padre) if (clases(x).includes(c)) return true; return false; };
  for (const [cual, selector, casa] of [
    ['Bizum en la factura', '.detail-page--factura .detail-next .btn-primary:not(.btn-sm)', (b) => dentroDe(b, 'detail-page--factura') && dentroDe(b, 'detail-next') && !clases(b).includes('btn-sm')],
    ['Bizum en el trabajo', '.jobdet-inv-actions > .btn-primary', (b) => clases(b._padre).includes('jobdet-inv-actions')],
  ]) {
    const c = CASOS[cual];
    const p = preparar({ trabajo: c.trabajo });
    await p.pintar(c.vista, c.id);
    await p.clic(/^Cobrar por Bizum$|^📲 Confirmar Bizum recibido$/);
    const b = p.boton(/^¿Has recibido 100,00\s€ de Ana en tu Bizum\? Sí, confirmar$/);
    assert.ok(clases(b).includes('btn-primary') && casa(b), `🔴 ${cual}: la regla ya no alcanza al botón`);
    const suyas = reglas.filter((r) => r.selectores.includes(selector));
    assert.deepEqual(suyas.map((r) => r.medias), [[]], `🔴 ${cual}: tiene que valer a todos los anchos`);
    const d = Object.fromEntries(suyas[0].decls);
    assert.deepEqual([d['white-space'], d['overflow-wrap'], d['max-width']], ['normal', 'anywhere', '100%'], `🔴 ${cual}: la pregunta se vuelve a salir`);
  }
});

const ENVIOS_DEL_ALBARAN = [
  ['btnEmitir', { estado: 'borrador' }, 'emitir'],
  ['btnEnviarFirmar', { estado: 'emitido' }, 'enviar-para-firmar'],
  ['btnConvertirFactura', {}, 'convertir-en-factura'],
  ['btnWhatsApp', {}, 'enviar-whatsapp'],
  ['btnFoto', { estado: 'borrador' }, 'fotos'],
  ['btnDuplicar', {}, 'duplicar'],
];
test('SCRUM-1762az ⑥ · los seis envíos de la ficha del albarán: se sale, falla y el aviso sale una vez; sin salir, donde siempre', async () => {
  for (const [accion, albaran, ruta] of ENVIOS_DEL_ALBARAN) for (const vuelve of ['al trabajo', 'al albarán', 'sin salir']) {
    const p = preparar({ albaran });
    await p.pintar('renderAlbaranDetailView', 1);
    const pulsar = (n) => (n._oyentes.click || []).slice().forEach((f) => f.call(n, { type: 'click', detail: 1, target: n, currentTarget: n, preventDefault() {}, stopPropagation() {} }));
    const busca = () => todos(p.ctx.document.body).find((x) => x.dataset && x.dataset.accion === accion);
    if (!busca()) pulsar(todos(p.ctx.document.body).find((x) => /overflow-trigger/.test(String(x.className)))); // vive en el «⋯»
    assert.ok(busca(), `🔴 CIEGO: no está ${accion}`);
    pulsar(busca());
    await espera(15);
    if (accion === 'btnFoto') {
      const campo = todos(p.ctx.document.body).find((x) => x.tagName === 'INPUT' && x.type === 'file');
      campo.files = [{ type: 'image/png', size: 10 }];
      campo.disparar('change');
      await espera(15);
    }
    assert.deepEqual(p.mandado, [`POST /admin/albaranes/1/${ruta}`], `🔴 CIEGO: ${accion} no manda`);
    if (vuelve === 'al trabajo') await p.pintar('renderJobDetailView', 9);
    if (vuelve === 'al albarán') { await p.pintar('renderQuotesListView'); await p.pintar('renderAlbaranDetailView', 1); }
    await p.llega();
    // Un envío que cae con un 5xx sin motivo pudo salir, y va en ámbar. Lo decidió el fundador, 28-dic-2026 (SCRUM-2202g): «sí, que la ficha del albarán también diga que no sabe si el envío ha salido cuando el servidor falla sin explicarlo, cambia esas dos pruebas y súbelo».
    const envio = /^enviar-/.test(ruta);
    const salen = [...p.avisos.map(([que]) => que), ...p.enPantalla(), ...(envio ? p.enPantalla('warning') : [])];
    assert.equal(salen.length, 1, `🔴 ${accion}, ${vuelve}: salen ${salen.length} avisos`);
    assert.match(salen[0], envio ? /^Este envío todavía no está confirmado\. Espera unos minutos y vuelve a mirar\./ : /^No se (ha podido completar la acción|pudo subir la foto)/);
    if (vuelve === 'al trabajo') assert.equal(p.avisos[0]?.[1], envio ? 'warn' : 'error', `🔴 ${accion}: fuera del albarán tiene que salir flotando`);
    if (vuelve === 'sin salir') assert.deepEqual(p.avisos, [], `🔴 ${accion}: sin salir, sale flotando`);
    assert.equal(p.mandado.length, 1, `🔴 ${accion}: se ha vuelto a mandar solo`);
  }
});

test('SCRUM-1762az ⑦ · salir mientras la ficha del albarán carga no dice nada en la pantalla de después', async () => {
  let llega;
  const p = preparar({ leerAlbaran: () => new Promise((ok) => { llega = () => ok(mal()); }) });
  const cargando = p.ctx.renderAlbaranDetailView(p.ctx.document.createElement('div'), 1);
  await espera(15);
  assert.ok(llega, '🔴 CIEGO: la ficha no ha pedido el albarán');
  await p.pintar('renderJobDetailView', 9);
  llega();
  await cargando;
  assert.deepEqual([p.avisos, p.mandado], [[], []]);
});
