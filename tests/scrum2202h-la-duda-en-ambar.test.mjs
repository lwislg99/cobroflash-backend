// SCRUM-2202h · LA DUDA VA EN ÁMBAR Y SE VA CUANDO SE RESUELVE. Ficha del trabajo, parte firmado y presupuesto rápido, en el banco
// de vistas con la red doblada. Las frases son las de siempre: aquí se mira el tono, y que el aviso viejo no se quede.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = fileURLToPath(new URL('..', import.meta.url));
export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/jobDetailView.js', de: "else { setStatus('', ''); showToast('✓ Enviado al cliente para firmar.'); }", a: "else showToast('✓ Enviado al cliente para firmar.');", cae: 'SCRUM-2202h · ficha del trabajo: si el envío sale, el aviso de duda se quita' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'if (enDuda(d)) window.avisoDeNoSeSabe(aviso);', a: '', cae: 'SCRUM-2202h · parte firmado: la duda en ámbar, el rechazo claro en rojo' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'if (enDuda(e && e.data)) window.avisoDeNoSeSabe(aviso);', a: '', cae: 'SCRUM-2202h · parte firmado: la duda en ámbar, el rechazo claro en rojo' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "return !!data && data.error === 'envio_sin_confirmar' ||", a: 'return', cae: 'SCRUM-2202h · parte firmado: la duda en ámbar, el rechazo claro en rojo' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "|| !window.mensajeParaPersona({ data: data }, '');", a: ';', cae: 'SCRUM-2202h · parte firmado: la duda en ámbar, el rechazo claro en rojo' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "aviso.className = 'alert error'; ", a: '', cae: 'SCRUM-2202h · parte firmado: la duda en ámbar, el rechazo claro en rojo' },
  { fichero: 'public/dashboard/js/homeView.js', de: 'if (enDuda) avisoDeNoSeSabe(el);', a: '', cae: 'SCRUM-2202h · presupuesto rápido: la duda en ámbar, lo demás en rojo' },
  { fichero: 'public/dashboard/js/homeView.js', de: 'if (enDuda) avisoDeNoSeSabe(el);', a: 'avisoDeNoSeSabe(el);', cae: 'SCRUM-2202h · presupuesto rápido: la duda en ámbar, lo demás en rojo' },
];

const ALBARAN = 'Este envío todavía no está confirmado. Espera unos minutos y vuelve a mirar.';
const RAPIDO = /^Hemos guardado tu presupuesto, pero no sabemos si el WhatsApp ha salido\./;
const resp = (status, j) => ({ ok: status < 400, status, statusText: String(status), headers: { get: () => 'application/json' }, json: async () => j, text: async () => JSON.stringify(j) });
const SIN_RED = () => { throw new TypeError('Failed to fetch'); };
const QUINIENTOS = () => resp(500, { error: 'internal_error' });
const texto = (n) => String((n && n.textContent) || '').trim();
const espera = (ms = 20) => new Promise((ok) => setTimeout(ok, ms));
const tono = (n) => ['error', 'warning'].filter((c) => String(n.className).split(/\s+/).includes(c)).join('+');

const FECHA = '2026-12-20T10:00:00.000Z';
const CLIENTE = { id: 3, name: 'Ana', phone: '34000000001', mobile: '34000000001', tieneNumeroDeContacto: true, puedeRecibirWhatsApp: true };
const ALB = { id: 5, numero: 'AB260005', estado: 'emitido', fecha: FECHA, modoValoracion: 'SIN_VALORAR', estadoFacturacion: 'sin_facturar', lineas: [{ concepto: 'Tubo', cantidad: 1 }], pendientes: [] };
const TRABAJO = { id: 9, titulo: 'Baño', status: 'terminado', direccion: null, currency: 'EUR', customer: CLIENTE, notes: null, partes: [], albaranes: [ALB], invoices: [], expenses: [], fotos: [], attachments: [], quotes: [], asignados: [] };
const PARTE = {
  id: 13, jobId: 7, customerId: 3, numero: 'PT-2026-013', clienteNombre: 'Ana', fecha: FECHA, obra: '', referencia: '', entrada: '09:00', salida: '11:00', tecnicos: [], tipo: 'averia', notas: '',
  lineas: [{ bloque: 'mano_obra', unds: 2, descripcion: 'Grifo' }], estado: 'firmado', firmoElCliente: true, firmoElTecnico: true,
  puedeEditarContenido: { ok: false, motivo: 'firmado' }, puedeEditarPrecios: { ok: true, motivo: null }, firmas: null, envioWhatsApp: { nombre: 'Ana', telefono: '34000000001', enviado: null },
};

/** El panel, con lo que contesta el envío en `p.envio`. */
function panel() {
  const p = { envio: null, enviados: 0, toasts: [] };
  const fetch = async (url, o = {}) => {
    const u = String(url);
    if (String(o.method || 'GET').toUpperCase() !== 'GET') {
      if (/\/quote\/create$/.test(u)) return resp(201, { id: 2, status: 'draft' });
      if (/enviar-|send-/.test(u)) { p.enviados += 1; return p.envio(); }
      return resp(200, {});
    }
    return resp(200, /\/jobs\/9$/.test(u) ? TRABAJO : /\/partes\/13$/.test(u) ? PARTE : []);
  };
  p.b = cargarDashboard(RAIZ, { red: { fetch, navigator: { userAgent: 'banco', language: 'es-ES', onLine: true, serviceWorker: { register: async () => ({}) } } } });
  p.ctx = p.b.ctx;
  Object.assign(p.ctx, { appModoEmision: 'fiscal', appUserRole: 'admin', renderAppView: () => {}, confirmarEnvio: async () => true, showToast: (t, k = 'ok') => p.toasts.push([t, k]) });
  p.pulsa = async (boton, envio) => { p.envio = envio; const n = p.enviados; boton.click(); await espera(40); assert.equal(p.enviados, n + 1, '🔴 CIEGO: no se ha enviado, o más de una vez'); };
  return p;
}

test('SCRUM-2202h · ficha del trabajo: si el envío sale, el aviso de duda se quita', async () => {
  const p = panel();
  const r = await pintarVista(p.b, 'renderJobDetailView', 9);
  assert.equal(r.error, null);
  await espera();
  const cta = todos(r.contenedor).find((n) => n.dataset && n.dataset.accion === 'cta');
  const caja = () => todos(r.contenedor).filter((n) => /(^| )alert( |$)/.test(String(n.className)) && n.style.display === 'block' && texto(n));
  await p.pulsa(cta, SIN_RED);
  assert.deepEqual(caja().map((n) => [texto(n), tono(n)]), [[ALBARAN, 'warning']], '🔴 SUELO: la duda no se dice');
  await p.pulsa(cta, () => resp(200, { ok: true, sent: true }));
  assert.deepEqual(p.toasts, [['✓ Enviado al cliente para firmar.', 'ok']]);
  assert.deepEqual(caja().map(texto), [], '🔴 dice que se ha enviado y que no se sabe, a la vez');
  await p.pulsa(cta, () => resp(200, { ok: true, sent: false, error: 'daily_cap', message: 'Tope de hoy.' }));
  assert.deepEqual(caja().map((n) => [texto(n), tono(n)]), [['Tope de hoy.', 'error']], '🔴 CONTROL: un rechazo claro va en rojo y se queda');
});

test('SCRUM-2202h · parte firmado: la duda en ámbar, el rechazo claro en rojo', async () => {
  const p = panel();
  const caja = p.b.mk('div');
  p.ctx.document.body.appendChild(caja);
  assert.equal(await p.ctx.window.renderParteDetailView(caja, 13), true, '🔴 CIEGO: la ficha no se pintó');
  for (const [envio, dice, va] of [
    [() => resp(409, { ok: false, error: 'envio_sin_confirmar', message: ALBARAN }), ALBARAN, 'warning'],
    [() => resp(409, { ok: false, error: 'customer_missing_phone', message: 'Sin WhatsApp.' }), 'Sin WhatsApp.', 'error'], // después de la duda, vuelve al rojo
    [SIN_RED, ALBARAN, 'warning'],
    [QUINIENTOS, ALBARAN, 'warning'],
    [() => resp(200, { ok: true, sent: false, error: 'daily_cap', message: 'Tope de hoy.' }), 'Tope de hoy.', 'error'],
    [() => resp(200, { ok: true, sent: false, error: 'whatsapp_send_failed' }), ALBARAN, 'warning'],
  ]) {
    await p.pulsa(caja.querySelector('[data-parte-whatsapp]'), envio);
    const aviso = caja.querySelector('[data-parte-whatsapp-aviso]');
    assert.deepEqual([texto(aviso), tono(aviso), aviso.hidden, caja.querySelector('[data-parte-whatsapp]').disabled], [dice, va, false, false]);
  }
});

test('SCRUM-2202h · presupuesto rápido: la duda en ámbar, lo demás en rojo', async () => {
  const p = panel();
  p.ctx.openQuickQuoteModal();
  const aviso = () => p.ctx.document.getElementById('qq-alert');
  const enviar = async (envio) => { p.envio = envio; await p.ctx.submitQuickQuote(); await espera(); };
  await enviar(SIN_RED); // sin cliente todavía: ni se envía
  assert.deepEqual([texto(aviso()), tono(aviso()), p.enviados], ['Indica el nombre del cliente.', 'error', 0]);
  vm.runInContext("Object.assign(qqState, { customerId: 3, customerName: 'Ana', customerPhone: '34000000001', products: [{ concept: 'Tubo', qty: 1, price: 100 }] })", p.ctx);
  for (const envio of [SIN_RED, QUINIENTOS]) {
    await enviar(envio);
    assert.match(texto(aviso()), RAPIDO);
    assert.equal(tono(aviso()), 'warning', '🔴 la duda se pinta como un fallo');
    assert.equal(p.ctx.document.getElementById('qq-send').disabled, false);
  }
  await enviar(() => resp(409, { error: 'x', message: 'El WhatsApp no ha salido.' }));
  assert.deepEqual([texto(aviso()), tono(aviso())], ['El WhatsApp no ha salido.', 'error'], '🔴 un rechazo claro sigue en rojo');
  assert.equal(p.enviados, 3, '🔴 CIEGO: algún envío no ha salido');
});
