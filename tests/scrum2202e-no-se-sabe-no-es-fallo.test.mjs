// SCRUM-2202e · CUANDO NO SE SABE SI UN ENVÍO SALIÓ, LA PANTALLA NO DICE QUE HA FALLADO. Se corren las pantallas de verdad en el
// banco de vistas, con la red doblada: se lee la frase ya aprobada del documento, en ámbar, sin «Reintentar WhatsApp» y con el
// botón de siempre usable. Un no claro del servidor sigue como estaba.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = fileURLToPath(new URL('..', import.meta.url));
export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: 'if (noSeSabe) avisoDeNoSeSabe(statusBox);', a: '', cae: 'SCRUM-2202e · ficha del presupuesto: «no se sabe» en ámbar, sin reintentar y con el botón vivo' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: "if (data.error === 'email_send_failed') avisoDeNoSeSabe(statusBox);", a: '', cae: 'SCRUM-2202e · ficha del presupuesto: «no se sabe» en ámbar, sin reintentar y con el botón vivo' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: 'onRetry: noSeSabe ? null : retryFn', a: 'onRetry: retryFn', cae: 'SCRUM-2202e · ficha del presupuesto: «no se sabe» en ámbar, sin reintentar y con el botón vivo' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: "if (d && d.error === 'email_send_failed') throw", a: 'if (false) throw', cae: 'SCRUM-2202e · el correo de la barra: si no se sabe, no dice que falló' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: 'if (envioSinRespuestaClara(e) && !e.noSeSabe) e.noSeSabe', a: 'if (false) e.noSeSabe', cae: 'SCRUM-2202e · el correo de la barra: si no se sabe, no dice que falló' },
  { fichero: 'public/dashboard/js/albaranDetailView.js', de: 'onRetry: noSeSabe ? null : () => {', a: 'onRetry: () => {', cae: 'SCRUM-2202e · ficha del albarán: sin confirmar o sin respuesta a tiempo, su frase en ámbar y sin reintentar' },
  { fichero: 'public/dashboard/js/albaranDetailView.js', de: 'if (noSeSabe) avisoDeNoSeSabe(box);', a: '', cae: 'SCRUM-2202e · ficha del albarán: sin confirmar o sin respuesta a tiempo, su frase en ámbar y sin reintentar' },
  { fichero: 'public/dashboard/js/albaranDetailView.js', de: 'envioSinRespuestaClara(e) && decirQueNoSeSabe', a: 'false && decirQueNoSeSabe', cae: 'SCRUM-2202e · ficha del albarán: sin confirmar o sin respuesta a tiempo, su frase en ámbar y sin reintentar' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: "avisoDeNoSeSabe(setStatus('error', mensajeParaPersona({ data: d }, ENVIO_NO_SE_SABE.albaran)));", a: "setStatus('error', mensajeParaPersona({ data: d }, ENVIO_NO_SE_SABE.albaran));", cae: 'SCRUM-2202e · ficha del trabajo: sin red o sin respuesta, la frase del albarán y no «no se pudo»' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: '.catch((e) => { if (envioSinRespuestaClara(e)) return', a: '.catch((e) => { if (false) return', cae: 'SCRUM-2202e · ficha del trabajo: sin red o sin respuesta, la frase del albarán y no «no se pudo»' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: 'envio = envioSinRespuestaClara(e) ?', a: 'envio = false ?', cae: 'SCRUM-2202e · albarán nuevo: sin red o con un 500, no dice que el envío falló' },
  { fichero: 'public/dashboard/js/quotesView.js', de: 'if (err.noSeSabe || envioSinRespuestaClara(err)) {', a: 'if (false) {', cae: 'SCRUM-2202e · la hoja de revisar y enviar: sin respuesta clara, la frase del presupuesto en ámbar' },
  { fichero: 'public/dashboard/js/quotesView.js', de: 'const noSeSabe = envioSinRespuestaClara(err);', a: 'const noSeSabe = false;', cae: 'SCRUM-2202e · la hoja de revisar y enviar: sin respuesta clara, la frase del presupuesto en ámbar' },
  { fichero: 'public/dashboard/js/quotesView.js', de: "body.error === 'whatsapp_send_failed' ? \"warning\" : \"error\"", a: '"error"', cae: 'SCRUM-2202e · la hoja de revisar y enviar: sin respuesta clara, la frase del presupuesto en ámbar' },
  { fichero: 'public/dashboard/js/api.js', de: 'return !err.status || err.status >= 500;', a: 'return true;', cae: 'SCRUM-2202e · la hoja de revisar y enviar: sin respuesta clara, la frase del presupuesto en ámbar' },
  { fichero: 'public/dashboard/js/confirmarEnvio.js', de: "showToast(caja.textContent, 'warn'); return;", a: '', cae: 'SCRUM-2202e · si ya se ha ido de la ficha, el aviso flotante también va en ámbar' },
  { fichero: 'public/dashboard/js/albaranDetailView.js', de: 'if (d?.sent === true) showToast(TEXTO_ENVIADO_PARA_FIRMAR);', a: '', cae: 'SCRUM-2202e · albarán enviado para firmar desde su ficha: se dice, y solo si el servidor confirma que salió' },
  { fichero: 'public/dashboard/js/albaranDetailView.js', de: 'if (d?.sent === true) showToast(TEXTO_ENVIADO_PARA_FIRMAR);', a: 'showToast(TEXTO_ENVIADO_PARA_FIRMAR);', cae: 'SCRUM-2202e · albarán enviado para firmar desde su ficha: se dice, y solo si el servidor confirma que salió' },
  { fichero: 'public/dashboard/js/albaranDetailView.js', de: "envioSinRespuestaClara(e) && decirQueNoSeSabe", a: "envioSinRespuestaClara(e) && !e.status && decirQueNoSeSabe", cae: 'SCRUM-2202e · ficha del albarán: sin confirmar o sin respuesta a tiempo, su frase en ámbar y sin reintentar' },
  { fichero: 'public/dashboard/js/albaranDetailView.js', de: 'envioSinRespuestaClara(e) && decirQueNoSeSabe', a: '!!e && decirQueNoSeSabe', cae: 'SCRUM-2202g · ficha del albarán: un rechazo claro sigue diciendo que no ha salido' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: "const noSeSabe = envioSinRespuestaClara({ status: res.status, data });", a: "const noSeSabe = false;", cae: 'SCRUM-2202e · ficha del presupuesto: «no se sabe» en ámbar, sin reintentar y con el botón vivo' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: "const noSeSabe = envioSinRespuestaClara({ status: res.status, data });", a: "const noSeSabe = true;", cae: 'SCRUM-2202e · ficha del presupuesto: un no claro sin frase sigue en rojo y no enseña su código' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: "avisarALaVista('error', ENVIO_NO_SE_SABE.presupuestoWhatsApp); avisoDeNoSeSabe(statusBox);", a: "avisarALaVista('error', ENVIO_NO_SE_SABE.presupuestoWhatsApp);", cae: 'SCRUM-2202e · ficha del presupuesto: «no se sabe» en ámbar, sin reintentar y con el botón vivo' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: "() => btnSend.click(), { noSeSabe }); // A20.5 · SCRUM-1444m", a: "() => btnSend.click()); // A20.5 · SCRUM-1444m", cae: 'SCRUM-2202e · ficha del presupuesto: «no se sabe» en ámbar, sin reintentar y con el botón vivo' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: "avisoDeNoSeSabe(statusBox); // SCRUM-2202e · WhatsApp sin red", a: "", cae: 'SCRUM-2202e · ficha del presupuesto: «no se sabe» en ámbar, sin reintentar y con el botón vivo' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: "{ noSeSabe: true }); // A20.5", a: "{}); // A20.5", cae: 'SCRUM-2202e · ficha del presupuesto: «no se sabe» en ámbar, sin reintentar y con el botón vivo' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: "const sinRespuesta = envioSinRespuestaClara({ status: res.status, data });", a: "const sinRespuesta = false;", cae: 'SCRUM-2202e · ficha del presupuesto: «no se sabe» en ámbar, sin reintentar y con el botón vivo' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: "if (sinRespuesta) avisoDeNoSeSabe(statusBox);", a: "", cae: 'SCRUM-2202e · ficha del presupuesto: «no se sabe» en ámbar, sin reintentar y con el botón vivo' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: "avisoDeNoSeSabe(statusBox); // SCRUM-2202e · correo sin red", a: "", cae: 'SCRUM-2202e · ficha del presupuesto: «no se sabe» en ámbar, sin reintentar y con el botón vivo' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: "('No se pudo enviar: ' + mensajeParaPersona({ data }, 'inténtalo de nuevo'))", a: "('No se pudo enviar: ' + (data.error || 'desconocido'))", cae: 'SCRUM-2202e · ficha del presupuesto: un no claro sin frase sigue en rojo y no enseña su código' },
];

const WA = 'No sabemos si el WhatsApp ha salido. Pregúntale a tu cliente antes de volver a enviarlo.';
const CORREO = 'No sabemos si el email ha salido. Pregúntale a tu cliente antes de volver a enviarlo.';
const ALBARAN = 'Este envío todavía no está confirmado. Espera unos minutos y vuelve a mirar.';
const FALLO = /fall[óa]|no se pudo|inténtalo de nuevo|vuelve a intentarlo|error enviando/i;
const REINTENTAR = '↻ Reintentar WhatsApp';

const resp = (status, j) => ({ ok: status < 400, status, statusText: String(status), headers: { get: () => 'application/json' }, json: async () => { if (j === undefined) throw new SyntaxError('sin cuerpo'); return j; }, text: async () => JSON.stringify(j) });
const SIN_RED = () => { throw new TypeError('Failed to fetch'); };
const SIN_CUERPO = () => resp(504, undefined);
const QUINIENTOS = () => resp(500, { ok: false, error: 'internal_error' });
const texto = (n) => String((n && n.textContent) || '').trim();
const visible = (n) => !(n.style && n.style.display === 'none');
const clases = (n) => String((n && n.className) || '').split(/\s+/);
const espera = (ms = 15) => new Promise((ok) => setTimeout(ok, ms));

const FECHA = '2026-12-20T10:00:00.000Z';
const CLIENTE = { id: 3, name: 'Ana', phone: '34000000001', mobile: '34000000001', email: 'a@b.test', tieneNumeroDeContacto: true, puedeRecibirWhatsApp: true };
const PRESUPUESTO = { id: 1, number: 1, quoteNumber: 1, revision: 0, numeroConRevision: '1', revisiones: [], vigenteId: 1, status: 'draft', archivedAt: null, total: '100.00', currency: 'EUR', payToken: 't',
  createdAt: FECHA, updatedAt: FECHA, lines: [{ concept: 'Obra', qty: 1, price: 100, tax: 0 }], tiers: null, invoices: [], clausulasExcluidas: [], customer: CLIENTE };
const ALB = { id: 5, numero: 'AB260005', estado: 'emitido', fecha: FECHA, modoValoracion: 'SIN_VALORAR', estadoFacturacion: 'sin_facturar', quote: null, invoiceId: null, job: { id: 9, titulo: 'Baño', direccion: null },
  customer: CLIENTE, pendientes: [], lineas: [{ concepto: 'Tubo', cantidad: 1, unidad: 'ud' }], enviadoParaFirma: false, entregaParaFirmar: { estado: 'nunca_enviado' }, firmaToken: 'tok' };
const TRABAJO = { id: 9, titulo: 'Baño', status: 'en_curso', direccion: null, currency: 'EUR', customer: CLIENTE, notes: null, partes: [], albaranes: [], invoices: [], expenses: [], fotos: [], attachments: [], quotes: [], asignados: [] };

/** Un panel con la red doblada. `p.envio` contesta a lo que se envía; `p.plazo` acorta el plazo de la casa. */
function panel({ alb = {}, job = {}, plazo } = {}) {
  const p = { envio: null, mandado: [], toasts: [] };
  const fetch = async (url, o = {}) => {
    const u = String(url);
    if (String(o.method || 'GET').toUpperCase() !== 'GET') {
      p.mandado.push(u.replace(/^.*\/admin\//, ''));
      if (/\/quote\/create/.test(u)) return resp(200, { id: 1, number: '1', status: 'draft' });
      if (/\/albaranes$/.test(u)) return resp(201, { ...ALB, estado: 'borrador' });
      if (/\/emitir$/.test(u)) return resp(200, ALB);
      return p.envio(o);
    }
    if (/\/admin\/quotes\/1$/.test(u)) return resp(200, PRESUPUESTO);
    if (/\/admin\/customers/.test(u)) return resp(200, [CLIENTE]);
    if (/\/admin\/merchant$/.test(u)) return resp(200, { id: 7, name: 'QA', defaultCurrency: 'EUR', clausulasPresupuesto: [] });
    if (/\/admin\/albaranes\/5$/.test(u)) return resp(200, { ...ALB, ...alb });
    if (/\/admin\/jobs\/9$/.test(u)) return resp(200, { ...TRABAJO, ...job });
    return resp(200, []);
  };
  const b = cargarDashboard(RAIZ, { red: { fetch, navigator: { userAgent: 'banco', language: 'es-ES', onLine: true, serviceWorker: { register: async () => ({}) } } } });
  Object.assign(b.ctx, { appModoEmision: 'fiscal', appUserRole: 'admin', renderAppView: () => {}, confirmarEnvio: async () => true, showToast: (t, k = 'ok') => p.toasts.push([t, k]) });
  if (plazo) b.ctx.PLAZO_RED_MS = plazo;
  p.ctx = b.ctx;
  p.nodos = () => [...new Set([...(p.c ? todos(p.c) : []), ...todos(b.ctx.document.body)])];
  p.botones = (raiz) => (raiz ? todos(raiz) : p.nodos()).filter((n) => n.tagName === 'BUTTON');
  // `cta`: el botón de la cabecera del trabajo; la fila de su albarán lleva otro con el mismo rótulo, que no envía.
  p.boton = (cual, raiz) => { const n = cual === 'cta' ? p.botones().find((x) => texto(x) === 'Enviar para firmar') : p.botones(raiz).filter((x) => (cual instanceof RegExp ? cual.test(texto(x)) : x.dataset && x.dataset.accion === cual)).pop(); assert.ok(n, `🔴 CIEGO: no encuentro ${cual}`); return n; };
  p.pintar = async (vista, id) => { const r = await pintarVista(b, vista, id); assert.equal(r.error, null, `🔴 CIEGO: ${vista} no pinta (${r.error && r.error.message})`); p.c = r.contenedor; await espera(); };
  p.enviar = async (cual, respuesta, ms) => { p.envio = respuesta; p.mandado.length = 0; const n = p.boton(cual); n.click(); await espera(ms); assert.equal(p.mandado.filter((x) => /send-|enviar-/.test(x)).length, 1, '🔴 CIEGO: no se ha enviado, o más de una vez'); return n; };
  p.caja = () => { const c = p.nodos().filter((n) => clases(n).includes('alert') && visible(n) && texto(n) && (clases(n).includes('error') || clases(n).includes('warning'))); assert.ok(c.length, '🔴 CIEGO: no hay aviso'); return c; };
  return p;
}
/** El aviso dice `frase`, en ámbar, sin decir que falló, y no ofrece reintentar. */
function esNoSeSabe(caja, frase, caso) {
  assert.ok(texto(caja).startsWith(frase), `🔴 ${caso}: se lee «${texto(caja)}»`);
  assert.doesNotMatch(texto(caja), FALLO, `🔴 ${caso}: dice que ha fallado`);
  assert.deepEqual([clases(caja).includes('warning'), clases(caja).includes('error')], [true, false], `🔴 ${caso}: el tono no es el de aviso`);
  assert.ok(!todos(caja).some((n) => texto(n) === REINTENTAR), `🔴 ${caso}: ofrece reintentar`);
}

test('SCRUM-2202e · ficha del presupuesto: «no se sabe» en ámbar, sin reintentar y con el botón vivo', async () => {
  for (const [boton, error, frase, conBarra] of [[/Enviar por WhatsApp$/, 'whatsapp_send_failed', WA, true], [/Enviar por correo$/, 'email_send_failed', CORREO, false]]) for (const f of [() => resp(200, { ok: true, sent: false, error, message: frase }), SIN_RED, SIN_CUERPO, QUINIENTOS]) {
    const p = panel();
    await p.pintar('renderQuoteDetailView', 1);
    const rotulo = texto(p.boton(boton));
    const n = await p.enviar(boton, f);
    const [caja] = p.caja();
    esNoSeSabe(caja, frase, rotulo);
    assert.equal(caja.getAttribute('role'), 'alert', '🔴 ya no se anuncia');
    assert.deepEqual([texto(n), n.disabled], [rotulo, false], '🔴 el botón no queda como estaba');
    if (conBarra) assert.ok(todos(caja).some((x) => /Copiar enlace/.test(texto(x))), '🔴 se ha perdido «Copiar enlace»');
  }
  // Control: el tope del día es un no claro. Rojo y con sus tres salidas, como siempre.
  const p = panel();
  await p.pintar('renderQuoteDetailView', 1);
  await p.enviar(/Enviar por WhatsApp$/, () => resp(200, { ok: true, sent: false, error: 'daily_cap', message: 'El WhatsApp no ha salido: tope.' }));
  assert.ok(clases(p.caja()[0]).includes('error'));
  assert.ok(todos(p.caja()[0]).some((n) => texto(n) === REINTENTAR));
});

test('SCRUM-2202e · ficha del presupuesto: un no claro sin frase sigue en rojo y no enseña su código', async () => {
  for (const [boton, frase] of [[/Enviar por WhatsApp$/, 'No se pudo enviar: inténtalo de nuevo'], [/Enviar por correo$/, 'No se pudo enviar por correo — inténtalo de nuevo.']]) {
    const p = panel();
    await p.pintar('renderQuoteDetailView', 1);
    await p.enviar(boton, () => resp(400, { ok: false, error: 'codigo_interno' }));
    assert.ok(texto(p.caja()[0]).startsWith(frase), `🔴 se lee «${texto(p.caja()[0])}»`);
    assert.ok(clases(p.caja()[0]).includes('error'), '🔴 un no claro sigue en rojo');
    assert.doesNotMatch(texto(p.caja()[0]), /codigo_interno/);
  }
});

test('SCRUM-2202e · el correo de la barra: si no se sabe, no dice que falló', async () => {
  const enviar = async (correo) => {
    const p = panel();
    await p.pintar('renderQuoteDetailView', 1);
    await p.enviar(/Enviar por WhatsApp$/, () => resp(200, { ok: true, sent: false, error: 'whatsapp_send_failed', message: WA }));
    const n = await p.enviar(/Enviar por email$/, correo);
    assert.equal(n.disabled, false, '🔴 el botón se queda muerto');
    return p.toasts;
  };
  assert.deepEqual(await enviar(() => resp(200, { ok: true, sent: false, error: 'email_send_failed', message: CORREO })), [[CORREO, 'warn']]);
  for (const f of [SIN_RED, SIN_CUERPO, QUINIENTOS]) assert.deepEqual(await enviar(f), [[CORREO, 'warn']]);
  assert.deepEqual(await enviar(() => resp(400, { ok: false, message: 'No tiene email.' })), [['Email falló: No tiene email.', 'error']]);
});

test('SCRUM-2202e · ficha del albarán: sin confirmar o sin respuesta a tiempo, su frase en ámbar y sin reintentar', async () => {
  const NO_CONTESTA = (o) => new Promise((_, mal) => o.signal.addEventListener('abort', () => mal(new Error('abort'))));
  for (const [accion, estado] of [['btnEnviarFirmar', 'emitido'], ['btnWhatsApp', 'firmado']]) {
    for (const [caso, contesta] of [['sin confirmar', () => resp(200, { ok: true, sent: false, error: 'envio_sin_confirmar', message: ALBARAN })], ['no contesta', NO_CONTESTA], ['sin red', SIN_RED], ['500 sin motivo', QUINIENTOS], ['504 sin cuerpo', SIN_CUERPO]]) {
      const p = panel({ alb: { estado }, plazo: 60 });
      p.ctx.setTimeout = (f, ms) => setTimeout(f, Math.min(ms, 60)); // el plazo de la casa se fija al cargar: aquí se acorta
      await p.pintar('renderAlbaranDetailView', 5);
      await p.enviar(accion, contesta, 150);
      const caja = p.caja().find((n) => clases(n).includes('alb-status'));
      esNoSeSabe(caja, ALBARAN, `${accion}, ${caso}`);
      assert.equal(p.boton(accion).disabled, false);
      if (accion === 'btnEnviarFirmar') assert.ok(todos(caja).some((n) => /Copiar enlace/.test(texto(n))), '🔴 se ha perdido «Copiar enlace»');
    }
  }
});

test('SCRUM-2202g · ficha del albarán: un rechazo claro sigue diciendo que no ha salido', async () => {
  for (const [accion, estado] of [['btnEnviarFirmar', 'emitido'], ['btnWhatsApp', 'firmado']]) {
    for (const [contesta, frase] of [
      [() => resp(409, { error: 'x', message: 'Este cliente no tiene WhatsApp guardado.' }), /^Este cliente no tiene WhatsApp guardado\./],
      [() => resp(400, { error: 'x' }), /^No se ha podido completar la acción\./],
      [() => resp(500, { error: 'x', message: 'Hoy no ha salido: tope.' }), /^Hoy no ha salido: tope\./],
      [() => resp(200, { ok: true, sent: false, error: 'whatsapp_send_failed', message: 'No se pudo enviar por WhatsApp.' }), /^No se pudo enviar por WhatsApp\./],
    ]) {
      const p = panel({ alb: { estado } });
      await p.pintar('renderAlbaranDetailView', 5);
      await p.enviar(accion, contesta, 40);
      const caja = p.caja().find((n) => clases(n).includes('alb-status'));
      assert.match(texto(caja), frase);
      assert.deepEqual([clases(caja).includes('error'), clases(caja).includes('warning')], [true, false], `🔴 ${accion}: un rechazo claro va en rojo`);
    }
  }
});

test('SCRUM-2202e · ficha del trabajo: sin red o sin respuesta, la frase del albarán y no «no se pudo»', async () => {
  for (const f of [SIN_RED, SIN_CUERPO, QUINIENTOS, () => resp(200, { ok: true, sent: false, error: 'envio_sin_confirmar', message: ALBARAN })]) {
    const p = panel({ job: { status: 'terminado', albaranes: [ALB] } });
    await p.pintar('renderJobDetailView', 9);
    const n = await p.enviar('cta', f);
    esNoSeSabe(p.caja()[0], ALBARAN, 'trabajo');
    assert.deepEqual([texto(n), n.disabled], ['Enviar para firmar', false]);
  }
  const p = panel({ job: { status: 'terminado', albaranes: [ALB] } });
  await p.pintar('renderJobDetailView', 9);
  await p.enviar('cta', () => resp(409, { error: 'customer_missing_phone', message: 'Este cliente no tiene WhatsApp guardado.' }));
  assert.ok(clases(p.caja()[0]).includes('error'), '🔴 CONTROL: un no claro sigue en rojo');
  assert.match(texto(p.caja()[0]), /no tiene WhatsApp guardado/);
});

test('SCRUM-2202e · albarán nuevo: sin red o con un 500, no dice que el envío falló', async () => {
  const alta = async (f) => {
    const p = panel();
    await p.pintar('renderJobDetailView', 9);
    p.boton(/^\+ Nuevo albarán$/).click();
    await espera();
    const hoja = p.nodos().filter((n) => clases(n).includes('modal-overlay')).pop();
    const [concepto, cantidad] = todos(hoja).filter((n) => clases(n).includes('input'));
    concepto.value = 'Tubo'; cantidad.value = '1';
    p.nodos().find((n) => n.id === 'alb-entregar-firmar').click();
    p.envio = f;
    p.nodos().find((n) => n.id === 'alb-confirmar-continuar').click();
    await espera(40);
    assert.deepEqual(p.mandado, ['jobs/9/albaranes', 'albaranes/5/emitir', 'albaranes/5/enviar-para-firmar']);
    return p.toasts;
  };
  for (const f of [SIN_RED, SIN_CUERPO, QUINIENTOS]) assert.deepEqual(await alta(f), [[ALBARAN, 'warn']]);
  assert.deepEqual(await alta(() => resp(409, { error: 'x', message: 'No.' })), [['Albarán emitido — el envío por WhatsApp falló, reenvíalo desde el trabajo.', 'warn']]);
});

test('SCRUM-2202e · la hoja de revisar y enviar: sin respuesta clara, la frase del presupuesto en ámbar', async () => {
  const mandar = async (boton, f) => {
    const p = panel();
    // Se llega por el camino real: elegir cliente y «Generar» (como `scrum1907b`).
    await p.pintar('renderQuotesView', { name: 'x', currency: 'EUR', lines: [{ concept: 'Obra', qty: 1, price: 80 }] });
    const cliente = p.nodos().find((n) => n.tagName === 'SELECT' && n.name === 'customer_id');
    assert.ok(cliente, '🔴 CIEGO: no está el selector de cliente');
    cliente.value = '3';
    cliente.disparar('change');
    p.boton(/^Generar/).disparar('click');
    await espera(80);
    const n = await p.enviar(boton, f);
    return { n, caja: p.nodos().find((x) => clases(x).includes('modal-share-aviso')) };
  };
  for (const [boton, error, frase] of [[/^Enviar por WhatsApp$/, 'whatsapp_send_failed', WA], [/Enviar por email$/, 'email_send_failed', CORREO]]) {
    for (const f of [SIN_RED, SIN_CUERPO, QUINIENTOS, () => resp(200, { ok: true, sent: false, error, message: frase })]) {
      const { n, caja } = await mandar(boton, f);
      esNoSeSabe(caja, frase, String(boton));
      assert.equal(n.disabled, false);
      assert.match(texto(n), boton);
    }
    const { caja } = await mandar(boton, () => resp(409, { ok: false, error: 'pending_approval' }));
    assert.ok(clases(caja).includes('error'), '🔴 CONTROL: un no claro sigue en rojo');
  }
});

test('SCRUM-2202e · si ya se ha ido de la ficha, el aviso flotante también va en ámbar', () => {
  const p = panel();
  for (const [clase, tono] of [['alert warning', 'warn'], ['alert error', 'error']]) {
    const caja = p.ctx.document.createElement('div');
    caja.className = clase; caja.textContent = 'x';
    Object.defineProperty(caja, 'isConnected', { value: false });
    p.toasts.length = 0;
    p.ctx.avisarSiNoSeVe(caja);
    assert.deepEqual(p.toasts, [['x', tono]]);
  }
});

test('SCRUM-2202e · albarán enviado para firmar desde su ficha: se dice, y solo si el servidor confirma que salió', async () => {
  for (const [cuerpo, dicho] of [
    [{ ok: true, sent: true }, [['✓ Enviado al cliente para firmar.', 'ok']]],
    [{ ok: true }, []], // no dice que salió
    [{ ok: true, sent: false, error: 'envio_sin_confirmar', message: ALBARAN }, []],
    [{ ok: true, sent: false, error: 'daily_cap', message: 'Tope.' }, []],
  ]) {
    const p = panel();
    await p.pintar('renderAlbaranDetailView', 5);
    await p.enviar('btnEnviarFirmar', () => resp(200, cuerpo), 40);
    assert.deepEqual(p.toasts, dicho, JSON.stringify(cuerpo));
  }
});
