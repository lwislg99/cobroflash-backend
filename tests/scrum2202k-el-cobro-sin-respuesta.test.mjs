// SCRUM-2202k · SI NO SE SABE SI EL COBRO HA SALIDO, SE DICE. «Cobrar el resto» en la lista de trabajos y en la ficha, en el banco de vistas con
// la red doblada. Lo que trae motivo del servidor sigue diciendo ese motivo, en rojo.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = fileURLToPath(new URL('..', import.meta.url));
export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/jobsView.js', de: "else if (envioSinRespuestaClara(err)) showToast(ENVIO_NO_SE_SABE.cobro, 'warn');", a: '', cae: 'SCRUM-2202k · lista de trabajos: sin respuesta clara, la duda en ámbar; con motivo, el motivo en rojo' },
  { fichero: 'public/dashboard/js/jobsView.js', de: "else if (envioSinRespuestaClara(err)) showToast(ENVIO_NO_SE_SABE.cobro, 'warn');", a: "else if (true) showToast(ENVIO_NO_SE_SABE.cobro, 'warn');", cae: 'SCRUM-2202k · lista de trabajos: sin respuesta clara, la duda en ámbar; con motivo, el motivo en rojo' },
  { fichero: 'public/dashboard/js/jobsView.js', de: "showToast(ENVIO_NO_SE_SABE.cobro, 'warn');", a: "showToast(ENVIO_NO_SE_SABE.cobro, 'error');", cae: 'SCRUM-2202k · lista de trabajos: sin respuesta clara, la duda en ámbar; con motivo, el motivo en rojo' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: "if (nextAct.kind === 'cobrar' && envioSinRespuestaClara(err)) avisoDeNoSeSabe(setStatus('error', ENVIO_NO_SE_SABE.cobro));", a: '', cae: 'SCRUM-2202k · ficha del trabajo: sin respuesta clara, la duda en ámbar; con motivo, el motivo en rojo' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: "if (nextAct.kind === 'cobrar' && envioSinRespuestaClara(err)) avisoDeNoSeSabe", a: "if (nextAct.kind === 'cobrar') avisoDeNoSeSabe", cae: 'SCRUM-2202k · ficha del trabajo: sin respuesta clara, la duda en ámbar; con motivo, el motivo en rojo' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: "avisoDeNoSeSabe(setStatus('error', ENVIO_NO_SE_SABE.cobro));", a: "setStatus('error', ENVIO_NO_SE_SABE.cobro);", cae: 'SCRUM-2202k · ficha del trabajo: sin respuesta clara, la duda en ámbar; con motivo, el motivo en rojo' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: "if (nextAct.kind === 'cobrar' && envioSinRespuestaClara(err)) avisoDeNoSeSabe", a: 'if (envioSinRespuestaClara(err)) avisoDeNoSeSabe', cae: 'SCRUM-2202k · ficha del trabajo: emitir un albarán no habla de cobros' },
  { fichero: 'public/dashboard/js/api.js', de: "if (kind !== 'error' && msg !== ENVIO_NO_SE_SABE.cobro) return TOAST_MS_OK;", a: "if (kind !== 'error') return TOAST_MS_OK;", cae: 'SCRUM-2202k · la duda de un cobro dura lo que un error; los demás avisos ámbar, lo de siempre' },
  { fichero: 'public/dashboard/js/api.js', de: "if (kind !== 'error' && msg !== ENVIO_NO_SE_SABE.cobro) return TOAST_MS_OK;", a: "if (kind !== 'error' && kind !== 'warn') return TOAST_MS_OK;", cae: 'SCRUM-2202k · la duda de un cobro dura lo que un error; los demás avisos ámbar, lo de siempre' },
];

const DUDA = 'No sabemos si el cobro ha salido. Míralo en Cobros antes de volver a intentarlo.';
const resp = (status, j) => ({ ok: status < 400, status, statusText: String(status), headers: { get: () => (j === null ? null : 'application/json') },
  json: async () => { if (j === null) throw new SyntaxError('Unexpected end of JSON input'); return j; }, text: async () => (j === null ? '' : JSON.stringify(j)) });
const SIN_RED = () => { throw new TypeError('Failed to fetch'); };
const PLAZO = 'el plazo se acaba';
const DUDAS = [['corte', SIN_RED], ['plazo', PLAZO], ['502 vacío', () => resp(502, null)], ['500 con solo un código', () => resp(500, { error: 'internal_error' })]];
const MOTIVOS = [
  ['409 con motivo', () => resp(409, { error: 'nothing_pending', message: 'Este trabajo ya está cobrado.' }), ': Este trabajo ya está cobrado.'],
  ['503 con motivo', () => resp(503, { error: 'serie_ocupada', message: 'Hay otra factura saliendo. Espera un momento.' }), ': Hay otra factura saliendo. Espera un momento.'],
  ['409 sin frase', () => resp(409, { error: 'nothing_pending' }), ''],
];
const texto = (n) => String((n && n.textContent) || '').trim();
const espera = (ms = 20) => new Promise((ok) => setTimeout(ok, ms));
const tono = (n) => ['error', 'warning'].filter((c) => String(n.className).split(/\s+/).includes(c)).join('+');

const FECHA = '2026-12-20T10:00:00.000Z';
const CLIENTE = { id: 3, name: 'Ana', phone: '34000000001', mobile: '34000000001' };
const TRABAJO = { id: 9, titulo: 'Baño', title: 'Baño', status: 'terminado', createdAt: FECHA, direccion: null, currency: 'EUR', customer: CLIENTE, notes: '', partes: [], albaranes: [], invoices: [], expenses: [], gastos: [], fotos: [],
  attachments: [], quotes: [], asignados: [], tecnicos: [], operario: null, quote: null, tipoOperacion: 'OPERACIONES_SUELTAS', estadoCobro: 'Pendiente', totalAceptado: 100, totalCobrado: 0,
  total: { amount: 100, currency: 'EUR' }, remaining: { amount: 100, currency: 'EUR' }, siguienteCobro: { quoteId: 1, tramo: 0, importe: 100 } };
const BORRADOR = { id: 5, numero: 'AB260005', estado: 'borrador', fecha: FECHA, modoValoracion: 'SIN_VALORAR', estadoFacturacion: 'sin_facturar', lineas: [{ concepto: 'Tubo', cantidad: 1 }], pendientes: [] };

/** La pantalla ya pintada. `p.pulsa(contesta)` pulsa la acción y espera a que conteste; `p.dicho()` es todo lo que se lee después: [texto, tono]. */
async function abrir(vista, trabajo = TRABAJO) {
  const p = { mandado: [], preguntas: 0, toasts: [] };
  let contesta;
  let vence;
  const fetch = async (url, o = {}) => {
    const u = String(url).replace(/^.*\/admin/, '/admin');
    if (!o.method || o.method === 'GET') return resp(200, structuredClone(/jobs$/.test(u) ? [trabajo] : /jobs\/9$/.test(u) ? trabajo : []));
    p.mandado.push(`${o.method} ${u}`);
    if (contesta !== PLAZO) return contesta();
    return new Promise((_, no) => { o.signal.addEventListener('abort', () => no(Object.assign(new Error('aborted'), { name: 'AbortError' }))); vence(); });
  };
  const b = cargarDashboard(RAIZ, { red: { fetch } });
  const { ctx } = b;
  const relojes = [];
  Object.assign(ctx, { appState: {}, appModoEmision: 'fiscal', appUserRole: 'admin', renderAppView: () => {}, confirmarEmision: async () => true,
    confirmarEnvio: async () => { p.preguntas += 1; return true; }, showToast: (t, k = 'ok') => p.toasts.push([t, k === 'warn' ? 'warning' : k]) });
  // El plazo de una escritura es largo: se le da por vencido en cuanto sale.
  const poner = ctx.setTimeout || setTimeout;
  ctx.setTimeout = (f, ms, ...a) => { if (ms >= 10000) relojes.push(f); return poner(f, ms >= 10000 ? 2 ** 30 : ms, ...a)?.unref?.(); };
  vence = () => setTimeout(() => { assert.ok(relojes.length, '🔴 CIEGO: la escritura no tiene plazo'); relojes.splice(0).forEach((f) => f()); }, 5);
  if (vista === 'renderJobsView') { ctx.location.hash = '#jobs'; vm.runInContext("jobsEstadoFilter = 'all'", ctx); }
  const r = await pintarVista(b, vista, 9);
  assert.equal(r.error, null, `🔴 CIEGO: ${vista} no monta`);
  await espera();
  p.boton = (re) => { const n = todos(r.contenedor).filter((x) => x.tagName === 'BUTTON' && re.test(texto(x))); assert.equal(n.length, 1, `🔴 CIEGO: ${re} sale ${n.length} veces`); return n[0]; };
  p.dicho = () => [...todos(r.contenedor).filter((n) => /(^| )alert( |$)/.test(String(n.className)) && n.style.display === 'block' && texto(n)).map((n) => [texto(n), tono(n)]), ...p.toasts];
  p.pulsa = async (re, c) => { contesta = c; p.toasts.length = 0; const n = p.mandado.length; relojes.length = 0; p.boton(re).click(); await espera(40); assert.equal(p.mandado.length, n + 1, '🔴 CIEGO: no se ha mandado, o más de una vez'); };
  return p;
}

/** Los casos de las dos puertas. `antes` es la frase del fallo de esa pantalla, la de siempre. */
async function lasRespuestas(vista, antes) {
  const p = await abrir(vista);
  const rotulo = texto(p.boton(/Cobrar el resto/));
  let veces = 0;
  const caso = async (cual, contesta, dice) => {
    await p.pulsa(/Cobrar el resto/, contesta);
    veces += 1;
    assert.deepEqual(p.dicho(), [dice], `🔴 ${vista} · ${cual}`);
    const b = p.boton(/Cobrar el resto/);
    assert.deepEqual([texto(b), b.disabled], [rotulo, false], `🔴 ${vista} · ${cual}: el botón no vuelve`);
    assert.deepEqual([p.mandado.length, p.preguntas], [veces, veces], `🔴 ${vista} · ${cual}: se manda sin preguntar, o se repite solo`);
  };
  for (const [cual, contesta] of DUDAS) await caso(cual, contesta, [DUDA, 'warning']);
  for (const [cual, contesta, motivo] of MOTIVOS) await caso(cual, contesta, [antes + motivo, 'error']); // después de la duda, vuelve al rojo
  assert.deepEqual([...new Set(p.mandado)], ['POST /admin/jobs/9/collect-rest']);
}

test('SCRUM-2202k · lista de trabajos: sin respuesta clara, la duda en ámbar; con motivo, el motivo en rojo', async () => {
  await lasRespuestas('renderJobsView', 'No se pudo generar el cobro');
});

test('SCRUM-2202k · ficha del trabajo: sin respuesta clara, la duda en ámbar; con motivo, el motivo en rojo', async () => {
  await lasRespuestas('renderJobDetailView', 'No se pudo completar la acción');
});

test('SCRUM-2202k · ficha del trabajo: emitir un albarán no habla de cobros', async () => {
  const p = await abrir('renderJobDetailView', { ...TRABAJO, status: 'en_curso', remaining: { amount: 0, currency: 'EUR' }, siguienteCobro: null, albaranes: [BORRADOR] });
  await p.pulsa(/^Emitir albarán$/, SIN_RED);
  assert.deepEqual(p.dicho(), [['No se pudo completar la acción', 'error']]);
});

test('SCRUM-2202k · la duda de un cobro dura lo que un error; los demás avisos ámbar, lo de siempre', () => {
  const { ctx } = cargarDashboard(RAIZ);
  const dura = ctx.window.duracionToast;
  const rojo = dura('No se pudo generar el cobro', 'error'); // el aviso que salía antes en este caso
  assert.ok(rojo >= 5000, '🔴 SUELO');
  assert.ok(dura(DUDA, 'warn') >= rojo, `🔴 la duda se va en ${dura(DUDA, 'warn')} ms`);
  assert.equal(dura(DUDA, 'warn'), dura(DUDA, 'error'));
  const { cobro, ...otras } = ctx.window.ENVIO_NO_SE_SABE;
  assert.equal(cobro, DUDA);
  for (const t of [...Object.values(otras), 'Cobro creado — el WhatsApp falló, reenvíalo desde Cobros']) assert.equal(dura(t, 'warn'), 3000, `🔴 «${t}» ya no dura lo de siempre`);
  assert.equal(dura('✓ Hecho', 'ok'), 3000);
});
