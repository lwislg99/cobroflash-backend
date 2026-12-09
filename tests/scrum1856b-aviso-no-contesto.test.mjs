// tests/scrum1856b-aviso-no-contesto.test.mjs — SCRUM-1856 tramo (b): la pantalla del dictado DICE
// que la IA no contestó, en vez de «No se ha podido sacar ninguna línea — escríbelas tú».
//
// El tramo (a) (`scrum1856a-salto-con-503`) hizo que un 503 salte de modelo. Cuando los TRES dan
// 5xx, la ruta sigue contestando 200 con la propuesta vacía y `motivo: 'sin_lineas_reconocidas'`
// (eso NO cambia: lo fija 1856a), y el técnico leía «escríbelas tú» por una caída de Google.
//
// Lo que se fija aquí, en tres capas:
//   ① SERVIDOR · `esCaidaTransitoria(err)` (gemini.ts) dice SÍ a lo que deja un 5xx transitorio al
//      agotar la lista de modelos, y NO a lo demás (400, cuota, red, un Error cualquiera);
//   ② RUTA · el `catch` del dictado añade `noContesto: true` SÓLO con ese error (lectura del fuente
//      del handler, declarada como tal: no hay banco de rutas para el dictado);
//   ③ PANTALLA · con `noContesto` sale el literal firmado, letra a letra, como aviso SUAVE
//      (`alert warning`, `role="status"`), bajo «Ordenar en líneas»; NO se pinta el «escríbelas tú»
//      y la propuesta que ya hubiera NO se toca. Sin `noContesto`, todo como antes (control).
//
// Firma del literal: ver `docs/microcopy/2026-11-28-SCRUM-1856-dictado-no-contesto.md`.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, todos } from './_banco-vistas.mjs';

/** Lo que, aplicado al fuente, tiene que tumbar el test que nombra (`cae`). La de gemini.ts pide
 *  recompilar `dist/` antes de correr. */
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // La pantalla ignora la señal del servidor.
    fichero: 'public/dashboard/js/parteDetailView.js',
    de: 'if (vacia && respuesta.noContesto === true) {',
    a: 'if (false) {',
    cae: 'SCRUM-1856b ③ · sin propuesta en pantalla: con noContesto sale el literal firmado, suave, y NO el «escríbelas tú»',
  },
  {
    // El aviso deja de ser suave: vuelve al rojo de error.
    fichero: 'public/dashboard/js/parteDetailView.js',
    de: "aviso.className = suave ? 'alert warning' : 'alert error';",
    a: "aviso.className = 'alert error';",
    cae: 'SCRUM-1856b ③ · sin propuesta en pantalla: con noContesto sale el literal firmado, suave, y NO el «escríbelas tú»',
  },
  {
    // La ruta deja de mirar qué fallo fue. SCRUM-1996: reapuntada de `esCaidaTransitoria(err)` (Gemini)
    // al `tiempo_agotado` del cerebro propio, con GO del orquestador (regla 41; SCRUM-1656).
    fichero: 'src/modules/jobs/app/routes/partes.routes.ts',
    de: "const noContesto = fallo === 'tiempo_agotado';",
    a: 'const noContesto = false;',
    cae: 'SCRUM-1856b ② · la ruta del dictado marca noContesto SOLO cuando el cerebro no contestó a tiempo',
  },
  {
    // Cualquier GeminiError cuenta como caída transitoria (un 400 diría «inténtalo en unos segundos»).
    fichero: 'src/integrations/gemini.ts',
    de: 'return err instanceof GeminiError && esTransitorio(err);',
    a: 'return err instanceof GeminiError;',
    cae: 'SCRUM-1856b ① · esCaidaTransitoria existe y distingue la caída transitoria de lo demás',
  },
];

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FIRMADO = 'No se ha podido transcribir ahora. Inténtalo de nuevo en unos segundos.';
const NINGUNA_LINEA = 'No se ha podido sacar ninguna línea — escríbelas tú';
const DICTADO = 'He cambiado dos detectores y he purgado el circuito';
const CORREGIDA = 'Detector volumétrico de techo';

// ─── ① SERVIDOR ────────────────────────────────────────────────────────────────────────────────
const gemini = await import('../dist/integrations/gemini.js');
const { config } = await import('../dist/core/config/env.js');

test('SCRUM-1856b ① · esCaidaTransitoria existe y distingue la caída transitoria de lo demás', () => {
  assert.equal(typeof gemini.esCaidaTransitoria, 'function', '🔴 gemini.ts no exporta esCaidaTransitoria');
  const { GeminiError, esCaidaTransitoria } = gemini;
  for (const s of [500, 502, 503, 504]) {
    assert.equal(esCaidaTransitoria(new GeminiError('gemini_http_error', 'x', s)), true, `${s} es transitorio`);
  }
  // Controles: lo que NO es «inténtalo en unos segundos».
  assert.equal(esCaidaTransitoria(new GeminiError('gemini_http_error', 'x', 400)), false, '400 no');
  assert.equal(esCaidaTransitoria(new GeminiError('gemini_rate_limited', 'x', 429)), false, 'cuota no');
  assert.equal(esCaidaTransitoria(new GeminiError('gemini_unreachable')), false, 'red no');
  assert.equal(esCaidaTransitoria(new GeminiError('gemini_not_configured')), false, 'sin clave no');
  assert.equal(esCaidaTransitoria(Object.assign(new Error('gemini_http_error'), { code: 'gemini_http_error', httpStatus: 503 })), false,
    'un Error que se hace pasar por el de Gemini no cuenta: sólo el GeminiError de verdad');
  assert.equal(esCaidaTransitoria(null), false);
  assert.equal(esCaidaTransitoria(undefined), false);
});

test('SCRUM-1856b ① · con los TRES modelos en 503, lo que lanza geminiCompleteConModelo es una caída transitoria', async () => {
  const real = globalThis.fetch;
  const clave = config.GEMINI_API_KEY;
  const errOrig = console.error;
  config.GEMINI_API_KEY = 'clave-de-prueba';
  // SCRUM-1919: la puerta de Gemini nace cerrada; este caso prueba el MECANISMO y la abre aquí.
  const puertaAntes = gemini.PUERTA_GEMINI.abierta;
  gemini.PUERTA_GEMINI.abierta = true;
  console.error = () => {};
  globalThis.fetch = async () => new Response(JSON.stringify({ error: { code: 503, message: 'high demand', status: 'UNAVAILABLE' } }),
    { status: 503, headers: { 'Content-Type': 'application/json' } });
  let lanzado = null;
  try {
    await gemini.geminiCompleteConModelo({ system: 's', user: 'u', models: ['m1', 'm2', 'm3'] });
  } catch (e) { lanzado = e; } finally {
    globalThis.fetch = real; config.GEMINI_API_KEY = clave; console.error = errOrig;
    gemini.PUERTA_GEMINI.abierta = puertaAntes;
  }
  assert.ok(lanzado, '🔴 SUELO: con todo en 503 no lanzó');
  assert.equal(gemini.esCaidaTransitoria(lanzado), true, `🔴 lo que queda al agotar la lista (${lanzado && lanzado.code} ${lanzado && lanzado.httpStatus}) no se reconoce`);
});

// ─── ② RUTA (lectura del fuente del handler) ───────────────────────────────────────────────────
// SCRUM-1996 · REAPUNTADO, NO RELAJADO (GO del orquestador, regla 41; SCRUM-1656): la ruta ya no llama
// a Gemini sino al cerebro propio, que nunca lanza y devuelve su fallo como VALOR. El equivalente de la
// «caída transitoria» es `tiempo_agotado`; los demás fallos (no servida, esquema, error, presupuesto) NO
// se curan reintentando y NO marcan noContesto. Mismo rigor: una sola condición, dentro del handler.
test('SCRUM-1856b ② · la ruta del dictado marca noContesto SOLO cuando el cerebro no contestó a tiempo', () => {
  const src = fs.readFileSync(path.join(RAIZ, 'src/modules/jobs/app/routes/partes.routes.ts'), 'utf8');
  const ini = src.indexOf("router.post('/:id/dictado'");
  assert.ok(ini > 0, '🔴 SUELO: no encuentro el handler del dictado');
  const fin = src.indexOf('\nrouter.', ini + 10);
  const handler = src.slice(ini, fin > 0 ? fin : undefined);
  assert.match(handler, /const noContesto = fallo === 'tiempo_agotado';/, '🔴 noContesto no sale SOLO de tiempo_agotado del cerebro');
  assert.equal(handler.split('noContesto =').length - 1, 1, 'noContesto se asigna en UN sitio');
  for (const otro of ['no_disponible', 'esquema_invalido', 'presupuesto_agotado', "'error'"]) {
    assert.equal(handler.includes(otro), false, `🔴 ${otro} no se cura reintentando: no puede marcar noContesto`);
  }
  assert.match(handler, /noContesto/, '🔴 la respuesta del dictado no lleva noContesto');
  // El motivo NO cambia (lo fija 1856a): la señal es aparte.
  assert.doesNotMatch(handler, /motivo\s*:\s*'ia_/, 'no se inventa un motivo nuevo');
  assert.equal(src.split('noContesto').length - 1 >= 1, true);
  assert.equal(src.slice(0, ini).includes('noContesto'), false, 'noContesto no aparece fuera del handler del dictado');
});

// ─── ③ PANTALLA ────────────────────────────────────────────────────────────────────────────────
const BASE = Object.freeze({
  id: 7, numero: 'PT-2026-007', clienteNombre: 'Comunidad Los Olivos',
  fecha: '2026-09-02T08:00:00.000Z', obra: 'C/ Mayor 3', referencia: 'R-9',
  entrada: '08:00', salida: '11:30', desplazamientos: 1, kilometros: 12,
  tecnicos: ['Israel'], tipo: 'mantenimiento',
  lineas: [{ bloque: 'mano_obra', unds: 2, descripcion: 'Revisión' }],
  notas: 'Llave en portería', estado: 'borrador',
  puedeEditarContenido: { ok: true, motivo: null }, puedeEditarPrecios: { ok: true, motivo: null },
});
const AVISOS = Object.freeze({
  cantidadesRetiradas: 'Falta la cantidad — ponla tú',
  datosRetirados: 'Esto no lo has dicho — bórralo o confírmalo.',
  sin_lineas_reconocidas: NINGUNA_LINEA,
  dictado_vacio: 'No se ha entendido el dictado — vuelve a dictar o escríbelo a mano',
});
const PROPUESTA = Object.freeze({
  propuesta: {
    vacia: false, motivo: null,
    mano_obra: [{ unds: 1, descripcion: 'Purga del circuito' }],
    materiales: [{ unds: 2, descripcion: 'Detector' }, { unds: 1, descripcion: 'Sirena interior' }],
    sinBloque: [], datosRetirados: [], cantidadesRetiradas: [],
  },
  avisos: AVISOS,
});
const VACIA = Object.freeze({
  propuesta: { vacia: true, motivo: 'sin_lineas_reconocidas', mano_obra: [], materiales: [], sinBloque: [], datosRetirados: [], cantidadesRetiradas: [] },
  avisos: AVISOS,
});
const NO_CONTESTO = Object.freeze({ ...VACIA, noContesto: true });

const attr = (n, a) => (n.getAttribute ? n.getAttribute(a) : null);
const con = (c, a) => todos(c).filter((x) => attr(x, a) != null);
const pausa = () => new Promise((r) => setTimeout(r, 8));
const copia = (x) => JSON.parse(JSON.stringify(x));
const textos = (c) => todos(c).map((n) => n.textContent || '');

function servidor() {
  const parte = copia(BASE);
  const estado = { dictado: PROPUESTA, pedidas: [] };
  const responder = (status, data) => ({
    ok: status < 400, status, statusText: 'x',
    headers: { get: () => 'application/json' },
    json: async () => copia(data), blob: async () => ({}), text: async () => '',
  });
  const fetch = async (url, opts = {}) => {
    const metodo = String(opts.method || 'GET').toUpperCase();
    estado.pedidas.push({ metodo, url: String(url) });
    if (metodo === 'POST' && /\/dictado$/.test(String(url))) return responder(200, estado.dictado);
    if (metodo !== 'GET') return responder(200, {});
    return responder(200, parte);
  };
  return { fetch, estado };
}

async function montar(srv) {
  const b = cargarDashboard(RAIZ, { red: { fetch: srv.fetch } });
  const c = b.mk('div');
  b.ctx.document.body.appendChild(c);
  const crear = b.ctx.document.createElement;
  b.ctx.document.createElement = function (etiqueta) {
    const n = crear.call(this, etiqueta);
    n.scrollIntoView = function () {};
    return n;
  };
  const ok = await b.ctx.renderParteDetailView(c, 7);
  assert.notEqual(ok, false, '🔴 SUELO: la vista del parte no se ha montado');
  assert.equal(con(c, 'data-dictado-ordenar').length, 1, '🔴 SUELO: no hay botón de ordenar');
  return c;
}

async function ordenar(c, srv, respuesta) {
  srv.estado.dictado = respuesta;
  const antes = srv.estado.pedidas.filter((p) => p.metodo === 'POST').length;
  con(c, 'data-dictado-texto')[0].value = DICTADO;
  assert.ok(con(c, 'data-dictado-ordenar')[0].disparar('click') > 0, '🔴 SUELO: nadie escucha «Ordenar en líneas»');
  await pausa();
  assert.equal(srv.estado.pedidas.filter((p) => p.metodo === 'POST').length, antes + 1, '🔴 SUELO: el dictado no se mandó');
}

test('SCRUM-1856b ③ · sin propuesta en pantalla: con noContesto sale el literal firmado, suave, y NO el «escríbelas tú»', async () => {
  const srv = servidor();
  const c = await montar(srv);
  await ordenar(c, srv, NO_CONTESTO);
  const avisos = con(c, 'data-dictado-no-contesto');
  assert.equal(avisos.length, 1, '🔴 la IA no contestó y la pantalla no lo dice');
  assert.equal(avisos[0].textContent, FIRMADO, 'el texto no es el firmado, letra a letra');
  // El mini-DOM del banco no refleja `className` en `getAttribute('class')`: se lee la propiedad.
  const clase = String(avisos[0].className || attr(avisos[0], 'class') || '');
  assert.match(clase, /\balert\b/);
  assert.match(clase, /\bwarning\b/, 'aviso SUAVE: `alert warning` (DESIGN «Aviso»), no `error`');
  assert.doesNotMatch(clase, /\berror\b/);
  assert.equal(attr(avisos[0], 'role'), 'status', 'aviso suave: role="status", no "alert"');
  assert.equal(textos(c).some((t) => t.includes(NINGUNA_LINEA)), false, '🔴 sigue diciendo «escríbelas tú» por una caída de la IA');
  const orden = todos(c);
  const boton = con(c, 'data-dictado-ordenar')[0];
  const hueco = con(c, 'data-dictado-propuesta')[0];
  assert.ok(orden.indexOf(boton) < orden.indexOf(avisos[0]) && orden.indexOf(avisos[0]) < orden.indexOf(hueco),
    'el aviso va en su sitio: bajo el botón y sobre el hueco de la propuesta');
  assert.equal(con(c, 'data-dictado-texto')[0].value, DICTADO, '🔴 el dictado escrito se ha perdido: «inténtalo de nuevo» sería mentira');
});

test('SCRUM-1856b ③ · con una propuesta corregida en pantalla: noContesto avisa y NO toca la propuesta', async () => {
  const srv = servidor();
  const c = await montar(srv);
  await ordenar(c, srv, PROPUESTA);
  assert.equal(con(c, 'data-propuesta').length, 3, '🔴 SUELO: la propuesta de tres líneas no se ha pintado');
  const campo = con(c, 'data-propuesta-desc').find((x) => x.value === 'Detector');
  assert.ok(campo, '🔴 SUELO: no encuentro la descripción que se corrige');
  campo.value = CORREGIDA;
  campo.disparar('input');
  await ordenar(c, srv, NO_CONTESTO);
  assert.equal(con(c, 'data-dictado-no-contesto').length, 1, '🔴 no avisa');
  assert.equal(con(c, 'data-dictado-no-contesto')[0].textContent, FIRMADO);
  assert.equal(con(c, 'data-dictado-sin-lineas').length, 0, 'no sale además el «escríbelas tú»');
  assert.equal(con(c, 'data-propuesta').length, 3, '🔴 la propuesta se ha tocado');
  assert.ok(con(c, 'data-propuesta-desc').some((x) => x.value === CORREGIDA), '🔴 se ha perdido lo corregido a mano');
});

test('SCRUM-1856b ③ · CONTROL: vacía SIN noContesto se dice como siempre, y un intento que contesta quita el aviso', async () => {
  const srv = servidor();
  const c = await montar(srv);
  await ordenar(c, srv, VACIA);
  assert.equal(con(c, 'data-dictado-no-contesto').length, 0, 'sin noContesto no sale el aviso de caída');
  assert.ok(textos(c).some((t) => t.includes(NINGUNA_LINEA)), 'la vacía de siempre sigue diciendo su motivo');
  await ordenar(c, srv, NO_CONTESTO);
  assert.equal(con(c, 'data-dictado-no-contesto').length, 1);
  await ordenar(c, srv, PROPUESTA);
  assert.equal(con(c, 'data-dictado-no-contesto').length, 0, '🔴 contestó y el aviso de «no contestó» sigue ahí');
  assert.equal(con(c, 'data-propuesta').length, 3);
});
