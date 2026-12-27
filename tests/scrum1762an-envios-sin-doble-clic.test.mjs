// SCRUM-1762an · LOS ENVÍOS, UNA VEZ Y CON EL AVISO A LA VISTA. Al abrirse y al cerrarse la pregunta «¿Enviar…?» la página se mueve, y el
// segundo clic de un doble clic caía en lo que quedara debajo. Medido en navegador a 390 y 1280: las cifras, en docs/master/SCRUM-1762.md.
//
// El banco no tiene pantalla: aquí un clic es un SITIO, y pasa antes por los oyentes de captura, como en el navegador (SCRUM-1762y2).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = fileURLToPath(new URL('..', import.meta.url));
const ENVIO = 'public/dashboard/js/confirmarEnvio.js';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/confirmarEnvio.js', de: "    donde.insertAdjacentElement('afterend', caja);\n    if (d.alAbrirYCerrar) d.alAbrirYCerrar();\n", a: "    donde.insertAdjacentElement('afterend', caja);\n", cae: 'SCRUM-1762an ① · el segundo clic no contesta a la pregunta que acaba de abrirse' },
  { fichero: 'public/dashboard/js/confirmarEnvio.js', de: '      if (d.alAbrirYCerrar) d.alAbrirYCerrar();\n      resolve', a: '      resolve', cae: 'SCRUM-1762an ② · el segundo clic en «Enviar» no pulsa lo que queda debajo' },
  { fichero: 'public/dashboard/js/confirmarEnvio.js', de: 'if (e.isTrusted !== false) ultimoClicDeEnvio = e;', a: 'ultimoClicDeEnvio = e;', cae: 'SCRUM-1762an ① · el segundo clic no contesta a la pregunta que acaba de abrirse' },
  { fichero: 'public/dashboard/js/confirmarEnvio.js', de: 'ultimoClicDeEnvio = e; }, true);', a: 'void e; }, true);', cae: 'SCRUM-1762an ① · el segundo clic no contesta a la pregunta que acaba de abrirse' },
  { fichero: 'public/dashboard/js/confirmarEnvio.js', de: 'tragarClicRepetido(ultimoClicDeEnvio)();', a: 'tragarClicRepetido(ultimoClicDeEnvio);', cae: 'SCRUM-1762an ① · el segundo clic no contesta a la pregunta que acaba de abrirse' },
  { fichero: 'public/dashboard/js/confirmarEnvio.js', de: 'alAbrirYCerrar: d.antes ? null : tragarElRepetidoDelEnvio,', a: 'alAbrirYCerrar: tragarElRepetidoDelEnvio,', cae: 'SCRUM-1762an ③ · un clic a propósito, el teclado y las otras preguntas siguen igual' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: 'const soltar = ocuparBoton(recordarBtn);', a: 'const soltar = () => {};', cae: 'SCRUM-1762an ④ · «Recordar pago»: un envío, bloqueado mientras sale, y suelto si falla' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: "reinténtalo desde la factura.');\n              soltar();\n", a: "reinténtalo desde la factura.');\n", cae: 'SCRUM-1762an ④ · «Recordar pago»: un envío, bloqueado mientras sale, y suelto si falla' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: "catch { setStatus('error', 'Error al enviar el recordatorio.'); soltar(); }", a: "catch { setStatus('error', 'Error al enviar el recordatorio.'); }", cae: 'SCRUM-1762an ④ · «Recordar pago»: un envío, bloqueado mientras sale, y suelto si falla' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: 'const soltar = ocuparBoton(marcarBtn);', a: 'const soltar = () => {};', cae: 'SCRUM-1762an ⑤ · «Marcar como PAGADA»: una petición, la de siempre, y suelto si falla o si el importe no cuadra' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: '            soltar();\n            return; // JAMÁS', a: '            return; // JAMÁS', cae: 'SCRUM-1762an ⑤ · «Marcar como PAGADA»: una petición, la de siempre, y suelto si falla o si el importe no cuadra' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: "            setStatus('error', mensajeDeFallo('Error actualizando estado', e));\n            soltar();\n", a: "            setStatus('error', mensajeDeFallo('Error actualizando estado', e));\n", cae: 'SCRUM-1762an ⑤ · «Marcar como PAGADA»: una petición, la de siempre, y suelto si falla o si el importe no cuadra' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: "    if (caja.textContent && typeof caja.scrollIntoView === 'function') caja", a: "    if (false) caja", cae: 'SCRUM-1762an ⑥ · el fallo del trabajo se trae a la vista y se anuncia, con su salida' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: "caja.setAttribute('role', type === 'error' ? 'alert' : 'status');", a: "caja.setAttribute('role', 'status');", cae: 'SCRUM-1762an ⑥ · el fallo del trabajo se trae a la vista y se anuncia, con su salida' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: '    irAlAviso(statusBox); // SCRUM-1762an', a: '    // SCRUM-1762an', cae: 'SCRUM-1762an ⑥ · el fallo del trabajo se trae a la vista y se anuncia, con su salida' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: '    avisoEnVentana = { ventana: overlay, caja: avisoAqui };\n', a: '', cae: 'SCRUM-1762an ⑦ · el error de «Consolidar» se lee dentro de su ventana; sin ella, en la página' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: 'avisoEnVentana && avisoEnVentana.ventana.parentNode ?', a: 'avisoEnVentana ?', cae: 'SCRUM-1762an ⑦ · el error de «Consolidar» se lee dentro de su ventana; sin ella, en la página' },
  { fichero: 'public/dashboard/js/quotesView.js', de: 'alertBox.scrollIntoView({ block: "nearest" });', a: 'void 0;', cae: 'SCRUM-1762an ⑧ · en la factura suelta el error se trae a la vista; en el presupuesto, como estaba' },
  { fichero: 'public/dashboard/js/quotesView.js', de: 'if (esDocumentoSuelto) alertBox.llevarALaVista', a: 'alertBox.llevarALaVista', cae: 'SCRUM-1762an ⑧ · en la factura suelta el error se trae a la vista; en el presupuesto, como estaba' },
];

const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));
const resp = (status, j) => ({ ok: status < 400, status, headers: { get: () => 'application/json' }, json: async () => j, text: async () => JSON.stringify(j) });
const texto = (n) => String((n && n.textContent) || '').trim();
const CLIENTE = { id: 3, name: 'Ana', phone: '34000000001', mobile: null };
const FACTURA = { id: 84, number: 'F-2026-0084', status: 'pending', type: 'F1', total: 100, currency: 'EUR', createdAt: '2026-11-21T10:00:00.000Z',
  paidAt: null, chargeId: null, payToken: 'tok', stageLabel: null, rectifiesId: null, envioDocumento: null };
const TRABAJO = { id: 9, status: 'en_curso', createdAt: '2026-11-20T09:00:00Z', titulo: 'ZZ baño', customer: CLIENTE, asignados: [], operario: null, gastos: [],
  notes: '', albaranes: [], partes: [], quote: null, direccion: null, totalAceptado: 100, totalCobrado: 0, estadoCobro: 'Pendiente',
  tipoOperacion: 'OPERACIONES_SUELTAS', invoices: [FACTURA] };

/** El banco, con clics que son sitios. `p.contesta(url)` es la respuesta a lo que se manda; `p.tarda`, lo que tarda en llegar. */
function preparar(leer, contesta) {
  const p = { mandado: [], traidos: [], contesta, tarda: 5 };
  const fetch = async (url, o = {}) => {
    const u = String(url).replace(/^.*\/admin/, '/admin');
    if (!o.method || o.method === 'GET') return resp(200, leer(u));
    p.mandado.push([o.method, u, o.body ? JSON.parse(o.body) : null]);
    await espera(p.tarda);
    return p.contesta(u);
  };
  const banco = cargarDashboard(RAIZ, { red: { fetch } });
  const doc = banco.ctx.document;
  const captura = new Set();
  doc.addEventListener = (tipo, f, c) => { if (tipo === 'click' && c === true) captura.add(f); };
  doc.removeEventListener = (tipo, f) => { captura.delete(f); };
  // El banco carga los ficheros con un `document` que no guarda oyentes, y el de la pregunta se pone al cargar. Se cargan otra vez, de
  // verdad y enteros, sobre el que sí los guarda: así lo que se prueba es su propio oyente y no uno escrito aquí.
  const pieza = vm.createContext({ document: doc, console, setTimeout, clearTimeout });
  pieza.window = pieza;
  for (const f of ['public/dashboard/js/productsView.js', ENVIO]) vm.runInContext(fs.readFileSync(RAIZ + f, 'utf8'), pieza, { filename: f });
  for (const k of ['confirmarEnvio', 'confirmarEmision']) banco.ctx[k] = pieza[k];
  let activo = null;
  Object.defineProperty(doc, 'activeElement', { configurable: true, get: () => activo || doc.body });
  const crear = doc.createElement;
  doc.createElement = (t) => {
    const n = crear.call(doc, t);
    n.scrollIntoView = () => p.traidos.push([n.getAttribute('role') || '', texto(n)]);
    n.focus = () => { activo = n; };
    return n;
  };
  Object.assign(banco.ctx, { appModoEmision: 'fiscal', appUserRole: 'admin', renderAppView: () => {}, showToast: () => {} });
  p.banco = banco;
  p.pieza = pieza;
  p.foco = () => doc.activeElement;
  p.boton = (rotulo) => {
    // El último: «Recordar pago» también está en la cabecera, y ése es otro botón.
    const n = todos(doc.body).filter((x) => x.tagName === 'BUTTON' && texto(x) === rotulo && !x.hidden).pop();
    assert.ok(n, `🔴 CIEGO: no encuentro «${rotulo}»`);
    return n;
  };
  p.dato = (d) => todos(doc.body).find((x) => x.getAttribute && x.getAttribute(d) !== null && x.getAttribute(d) !== undefined);
  /** Un clic en (x, y) que cae en `n`. `mas`: `{ detail: 0 }` es Enter; `{ isTrusted: false }`, pulsado por código. */
  p.clic = async (n, x = 500, y = 400, mas = {}) => {
    if (n.disabled) return;
    let parado = false;
    const e = { type: 'click', detail: 1, isTrusted: true, target: n, currentTarget: null, clientX: x, clientY: y, preventDefault() {}, stopPropagation() {}, stopImmediatePropagation() { parado = true; }, ...mas };
    for (const f of [...captura]) if (!parado) f(e);
    e.currentTarget = n;
    if (!parado) (n._oyentes.click || []).slice().forEach((f) => f.call(n, e));
    e.currentTarget = null;
    await espera(5);
  };
  return p;
}

/** Una pregunta suelta, con un vecino debajo. */
async function pregunta(datos = {}, cual = 'confirmarEnvio') {
  const p = preparar(() => ({}), () => resp(200, {}));
  const { mk, ctx } = p.banco;
  const fila = mk('div'); const junto = mk('button'); const vecino = mk('button');
  fila.append(junto, vecino);
  ctx.document.body.appendChild(fila);
  p.vecino = vecino;
  p.vecinoPulsado = 0;
  vecino.addEventListener('click', () => { p.vecinoPulsado += 1; });
  p.respuesta = undefined;
  junto.addEventListener('click', async () => {
    await espera(0); // como las fichas, que antes leen al cliente
    p.respuesta = await p.pieza[cual]({ que: 'factura', canal: 'whatsapp', nombre: 'Ana', contacto: '34000000001', junto, ...datos });
  });
  p.junto = junto;
  p.enviar = () => p.dato('data-confirmar-envio-enviar') || p.dato('data-confirmar-emision-seguir');
  return p;
}

/** La ficha del trabajo. */
async function ficha({ job = {}, contesta = () => resp(200, { ok: true }), tarda = 5 } = {}) {
  const p = preparar((u) => (/\/admin\/jobs\/9$/.test(u) ? { ...TRABAJO, ...job } : (/customers\/3$/.test(u) ? CLIENTE : [])), contesta);
  p.tarda = tarda;
  p.avisos = [];
  Object.assign(p.banco.ctx, { confirm: (t) => { p.avisos.push(t); return true; }, prompt: (t, v) => { p.avisos.push(t); return p.importe || v; } });
  const r = await pintarVista(p.banco, 'renderJobDetailView', 9);
  assert.equal(r.error, null, `🔴 CIEGO: la ficha no monta (${r.error && r.error.message})`);
  const mas = todos(p.banco.ctx.document.body).find((n) => /overflow-trigger/.test(String(n.className)) && /jobdet-inv/.test(String(n.parentNode && n.parentNode.parentNode && n.parentNode.parentNode.className) + String(n.parentNode && n.parentNode.className)));
  if (mas) await p.clic(mas, 10, 10);
  p.traidos.length = 0;
  p.cajaDeLaPagina = () => todos(p.banco.ctx.document.body).filter((n) => /^alert( |$)/.test(String(n.className)) && texto(n) && n.getAttribute('role'));
  return p;
}
const conPregunta = async (p, rotulo) => {
  await p.clic(p.boton(rotulo), 100, 100);
  const n = p.dato('data-confirmar-envio-enviar');
  assert.ok(n, `🔴 CIEGO: «${rotulo}» no pregunta`);
  await p.clic(n, 500, 400);
};

test('SCRUM-1762an ① · el segundo clic no contesta a la pregunta que acaba de abrirse', async () => {
  for (const porCodigo of [false, true]) { // «Reintentar» pulsa el botón de enviar por código
    const p = await pregunta();
    if (porCodigo) p.vecino.addEventListener('click', () => { p.clic(p.junto, 0, 0, { detail: 0, isTrusted: false }); });
    await p.clic(porCodigo ? p.vecino : p.junto, 500, 400);
    await espera(10);
    assert.ok(p.enviar(), '🔴 CIEGO: no se ha abierto la pregunta');
    await p.clic(p.enviar(), 503, 398);
    assert.equal(p.respuesta, undefined, '🔴 el doble clic ha contestado «Enviar» sin que nadie leyera a quién');
    await espera(700);
    await p.clic(p.enviar(), 503, 398);
    assert.equal(p.respuesta, true, '🔴 un clic a propósito, más tarde, tiene que enviar');
  }
});

test('SCRUM-1762an ② · el segundo clic en «Enviar» no pulsa lo que queda debajo', async () => {
  for (const [boton, sale] of [['data-confirmar-envio-enviar', true], ['data-confirmar-envio-cancelar', false]]) {
    const p = await pregunta();
    await p.clic(p.junto, 100, 100);
    await p.clic(p.dato(boton), 500, 400);
    assert.equal(p.respuesta, sale);
    await p.clic(p.vecino, 503, 398);
    assert.equal(p.vecinoPulsado, 0, '🔴 el doble clic pulsa el botón que ha quedado debajo');
    await espera(700);
    await p.clic(p.vecino, 503, 398);
    assert.equal(p.vecinoPulsado, 1, '🔴 un clic a propósito, más tarde, tiene que funcionar');
  }
});

test('SCRUM-1762an ③ · un clic a propósito, el teclado y las otras preguntas siguen igual', async () => {
  const p = await pregunta();
  await p.clic(p.junto, 100, 100);
  assert.equal(texto(p.foco()), 'Cancelar', '🔴 el foco ya no va a «Cancelar»');
  await p.clic(p.vecino, 100, 200); // otro sitio: no espera
  assert.equal(p.vecinoPulsado, 1, '🔴 se traga un clic en otro sitio');
  await p.clic(p.enviar(), 0, 0, { detail: 0 });
  assert.equal(p.respuesta, true, '🔴 con Enter en «Enviar» no se envía');
  await espera(650);
  await p.clic(p.vecino, 0, 0, { detail: 0 });
  assert.equal(p.vecinoPulsado, 2, '🔴 Enter en otro botón no hace nada');

  const q = await pregunta({ antes: 'Se creará la factura.' });
  await q.clic(q.junto, 500, 400);
  await q.clic(q.enviar(), 503, 398);
  assert.equal(q.respuesta, true, '🔴 ha cambiado la pregunta que hace algo más que enviar');
  const r = await pregunta({}, 'confirmarEmision');
  await r.clic(r.junto, 500, 400);
  await r.clic(r.enviar(), 503, 398);
  assert.equal(r.respuesta, true, '🔴 ha cambiado la pregunta de emitir');
});

test('SCRUM-1762an ④ · «Recordar pago»: un envío, bloqueado mientras sale, y suelto si falla', async () => {
  for (const mala of [resp(200, { ok: true, sent: false }), resp(500, { ok: false, error: 'x' })]) {
    const p = await ficha({ contesta: () => mala, tarda: 40 });
    const b = p.boton('Recordar pago');
    await conPregunta(p, 'Recordar pago');
    assert.equal(b.disabled, true, '🔴 se puede mandar otra vez con el primero en marcha');
    await p.clic(b, 100, 100);
    await espera(80);
    assert.deepEqual(p.mandado, [['POST', '/admin/invoices/84/send-reminder', null]]);
    assert.equal(b.disabled, false, '🔴 tras el fallo se queda bloqueado');
  }
});

test('SCRUM-1762an ⑤ · «Marcar como PAGADA»: una petición, la de siempre, y suelto si falla o si el importe no cuadra', async () => {
  const mal = () => resp(500, { ok: false, error: 'x' });
  for (const [importe, peticion] of [[null, ['PUT', '/admin/invoices/84/status', { status: 'paid' }]], ['60', ['POST', '/admin/invoices/84/payment-anomaly', { amount: 60 }]]]) {
    const p = await ficha({ contesta: mal, tarda: 40 });
    p.importe = importe;
    const b = p.boton('Marcar como PAGADA');
    await p.clic(b, 100, 100);
    assert.equal(b.disabled, true, '🔴 se puede marcar otra vez con la primera en marcha');
    await p.clic(b, 100, 100);
    await espera(80);
    assert.deepEqual(p.mandado, [peticion]);
    assert.equal(p.avisos.length, 2, '🔴 los avisos del navegador no son los de siempre: uno de confirmar y uno del importe');
    assert.equal(b.disabled, false, '🔴 tras contestar se queda bloqueado');
  }
});

test('SCRUM-1762an ⑥ · el fallo del trabajo se trae a la vista y se anuncia, con su salida', async () => {
  const contesta = () => resp(200, { ok: true, sent: false, message: 'No se pudo enviar por WhatsApp.' });
  const p = await ficha({ contesta });
  await conPregunta(p, 'Recordar pago');
  await espera(20);
  assert.deepEqual(p.traidos, [['alert', 'El WhatsApp del recordatorio falló — reinténtalo desde la factura.']]);
  const q = await ficha({ contesta });
  await conPregunta(q, 'Reenviar por WhatsApp');
  await espera(20);
  assert.equal(q.traidos.length, 2, '🔴 la barra con las salidas llega después del aviso y no se trae a la vista');
  assert.equal(q.cajaDeLaPagina().length, 1);
});

test('SCRUM-1762an ⑦ · el error de «Consolidar» se lee dentro de su ventana; sin ella, en la página', async () => {
  const alb = { id: 5, numero: 'AB260005', estado: 'firmado', modoValoracion: 'VALORADO', facturado: false, fecha: '2026-11-20T09:00:00Z', totales: { total: 50 }, lineas: [] };
  const p = await ficha({ job: { albaranes: [alb], invoices: [FACTURA] }, contesta: (u) => (/consolidar/.test(u) ? resp(500, { ok: false, error: 'x' }) : resp(200, { ok: true, sent: false })) });
  await p.clic(p.boton('🧾 Consolidar en factura'));
  const casilla = todos(p.banco.ctx.document.body).find((n) => n.tagName === 'INPUT' && n.type === 'checkbox' && n._oyentes.change);
  assert.ok(casilla, '🔴 CIEGO: no hay casilla que marcar');
  casilla.checked = true;
  casilla.disparar('change');
  await p.clic(p.boton('Consolidar seleccionados'));
  await p.clic(p.boton('Crear 1 factura'));
  await espera(20);
  const [caja, ...mas] = p.cajaDeLaPagina();
  assert.deepEqual([texto(caja), mas.length], ['No se pudo consolidar.', 0]);
  const ventana = p.banco.ctx.document.body.children.find((n) => todos(n).some((x) => /trabf-consolidar-titulo/.test(String(x.className) + String(x.innerHTML))));
  assert.ok(ventana && todos(ventana).includes(caja), '🔴 el error sale detrás de la ventana');
  assert.deepEqual(p.mandado, [['POST', '/admin/jobs/9/consolidar-albaranes', { albaranIds: [5] }]]);
  todos(ventana).find((n) => texto(n) === 'Cancelar' && n.tagName === 'BUTTON').disparar('click');
  await espera(650);
  await conPregunta(p, 'Recordar pago');
  await espera(20);
  assert.ok(p.cajaDeLaPagina().some((n) => /recordatorio/.test(texto(n)) && !todos(ventana).includes(n)), '🔴 cerrada la ventana, el aviso se ha ido con ella');
});

test('SCRUM-1762an ⑧ · en la factura suelta el error se trae a la vista; en el presupuesto, como estaba', async () => {
  for (const [suelta, esperado] of [[true, 1], [undefined, 0]]) {
    const p = preparar((u) => (/customers/.test(u) ? [CLIENTE] : (/merchant/.test(u) ? { id: 1, name: 'Taller', defaultCurrency: 'EUR' } : [])), () => resp(500, {}));
    p.banco.ctx.appDocumentoSuelto = 'factura';
    p.banco.ctx.appMerchantId = 1;
    const r = await pintarVista(p.banco, 'renderQuotesView', null, suelta);
    assert.equal(r.error, null, `🔴 CIEGO: no monta (${r.error && r.error.message})`);
    const b = todos(r.contenedor).find((n) => n.tagName === 'BUTTON' && (suelta ? /^Emitir/ : /^Generar presupuesto$/).test(texto(n)));
    assert.ok(b, '🔴 CIEGO: no está el botón final');
    p.traidos.length = 0;
    await p.clic(b); // sin cliente ni líneas: lo que falta se dice arriba
    await espera(40);
    const error = todos(r.contenedor).find((n) => /alert error/.test(String(n.className)));
    assert.ok(error && texto(error), '🔴 CIEGO: no ha salido ningún error');
    assert.equal(p.traidos.filter(([, t]) => t === texto(error)).length, esperado, suelta ? '🔴 el error sale arriba y no se ve' : '🔴 ha cambiado el presupuesto');
  }
});
