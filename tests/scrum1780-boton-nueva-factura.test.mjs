// tests/scrum1780-boton-nueva-factura.test.mjs — SCRUM-1780 (pieza de pantalla, S2)
//
// «+ Nueva factura» junto a «+ Nuevo presupuesto» en el parte FIRMADO: dentro del parte
// (`renderParteDetailView`) y en su fila de la lista de Partes de la ficha del trabajo
// (`renderJobDetailView`). A diferencia de su gemelo, el clic NO abre un editor: la ruta
// (`POST /admin/partes/:id/facturar`, #3454) EMITE, y una factura emitida no se toca (regla 29).
//
// Lo firmado (SCRUM-1656, delegación c.21978):
//   nº15 · el rótulo «+ Nueva factura», sin estado deshabilitado con texto propio;
//   nº18 B · visibilidad FAIL-CLOSED: admin + `appDocumentoSuelto === 'factura'` estricto + firmado y
//            sin facturar + `invoiceId === null` + `sinValorar === false` (1780i los manda al admin);
//   nº18 C · confirmación EN LA PÁGINA con la pregunta literal y [Emitir factura]/[Cancelar]; al emitir,
//            «Factura emitida» y la factura abierta; si falla, `errorAlEmitir`.
//
// Se EJECUTA en el banco del panel entero, con los botones PULSADOS, y se cuenta lo que llega a la
// red: «no emite antes de confirmar» sólo se puede afirmar contando los POST.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';
import { casosEscritos } from './_casos-escritos.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const respirar = async () => { for (let i = 0; i < 30; i++) await new Promise((r) => setImmediate(r)); };
const texto = (n) => String(n.textContent || '').trim();

const ROTULO = '+ Nueva factura';
const PREGUNTA = '¿Emitir la factura de este parte? Una factura emitida no se puede cambiar.';

// Lo que sirve `GET /admin/partes/:id` al ADMIN desde 1780i: la vista del técnico + `invoiceId` y `sinValorar`.
const BUENO = Object.freeze({
  id: 13, jobId: 79, customerId: 5, numero: 'PT-2026-013', clienteNombre: 'Cliente de prueba',
  fecha: '2026-11-10T08:00:00.000Z', obra: '', referencia: '', entrada: '09:00', salida: '11:00',
  desplazamientos: 0, kilometros: 0, tecnicos: [], tipo: 'averia',
  lineas: [{ bloque: 'mano_obra', unds: 2, descripcion: 'Cambio de grifo' }],
  notas: '', estado: 'firmado', firmoElCliente: true, firmoElTecnico: true, firmadoPorNombre: 'Ana', firmadoTecnicoNombre: 'Israel',
  puedeEditarContenido: { ok: false, motivo: 'firmado' }, puedeEditarPrecios: { ok: true, motivo: null },
  invoiceId: null, sinValorar: false,
});
const CERRADO_POR_FACTURA = { ok: false, motivo: 'el parte ya está facturado' };

const responder = (status, cuerpo) => ({
  ok: status < 400, status, headers: { get: () => 'application/json' },
  json: async () => cuerpo, blob: async () => ({}), text: async () => JSON.stringify(cuerpo),
});
const NAVEGADOR = { userAgent: 'banco', language: 'es-ES', onLine: true, serviceWorker: { register: async () => ({}) } };

/** La ficha REAL del parte. `facturar` = respuesta de la ruta. Cuenta los POST a `/facturar`. */
async function pintarParte(parte, { rol = 'admin', modo = 'factura', facturar = () => responder(201, { ok: true, factura: { id: 301, number: 'F-2026-0007', total: 121, currency: 'EUR' } }) } = {}) {
  const posts = [];
  const fetch = async (url, opts = {}) => {
    const u = String(url);
    if (/\/admin\/partes\/13\/facturar$/.test(u) && String(opts.method).toUpperCase() === 'POST') { posts.push(u); return facturar(); }
    return /\/admin\/partes\/13$/.test(u) ? responder(200, parte) : responder(200, {});
  };
  const banco = cargarDashboard(RAIZ, { red: { fetch, navigator: NAVEGADOR } });
  const w = banco.ctx.window;
  w.appUserRole = rol;
  // 'SIN' = el campo no está (un `undefined` pasado aquí lo convertiría el valor por defecto en 'factura').
  w.appDocumentoSuelto = modo === 'SIN' ? undefined : modo;
  const navegaciones = [];
  const avisos = [];
  w.renderAppView = (vista, datos) => { navegaciones.push({ vista, datos, invoiceId: w.appState && w.appState.invoiceId }); };
  w.showToast = (t, tipo) => { avisos.push({ t: String(t), tipo: tipo || null }); };
  w.appState = w.appState || {};
  const contenedor = banco.mk('div');
  banco.ctx.document.body.appendChild(contenedor);
  assert.equal(await w.renderParteDetailView(contenedor, 13), true, '🔴 CIEGO: la ficha del parte no se pintó');
  assert.ok(contenedor.querySelector('[data-parte-firmas]'), '🔴 CIEGO: se pintó otra cosa que la ficha del parte');
  const q = (sel) => contenedor.querySelector(sel);
  return {
    contenedor, posts, navegaciones, avisos,
    boton: q('[data-parte-emision]'), confirmar: q('[data-parte-emision-confirmar]'),
    emitir: q('[data-parte-emision-emitir]'), cancelar: q('[data-parte-emision-cancelar]'),
    presupuesto: q('[data-parte-presupuesto]'),
  };
}

// ═════════════════════════════════════════════════════════════════════════════════════════════

test('SCRUM-1780 · ① el parte bueno lleva «+ Nueva factura» junto a «+ Nuevo presupuesto», y NO emite al pulsarlo', async () => {
  const r = await pintarParte(BUENO);
  assert.ok(r.presupuesto, 'SUELO: el parte firmado ni siquiera lleva «+ Nuevo presupuesto»');
  assert.ok(r.boton, '🔴 el parte firmado, valorado y sin facturar no ofrece «+ Nueva factura»');
  assert.equal(texto(r.boton), ROTULO, '🔴 el rótulo no es el firmado (nº15)');
  assert.equal(r.boton.disabled, false, '🔴 no hay estado deshabilitado (nº15)');
  const lateral = r.contenedor.querySelector('[data-parte-lateral]');
  const hijos = todos(lateral);
  assert.ok(hijos.indexOf(r.presupuesto) < hijos.indexOf(r.boton), '🔴 la factura no va DETRÁS de su gemelo, en la lateral');
  assert.equal(r.confirmar.hidden, true, '🔴 la confirmación asoma antes de pulsar');

  r.boton.click();
  await respirar();
  assert.equal(r.posts.length, 0, '🔴 pulsar «+ Nueva factura» EMITE sin confirmar');
  assert.equal(r.confirmar.hidden, false, '🔴 pulsar no abre la confirmación');
  assert.equal(r.boton.hidden, true);
  assert.equal(texto(todos(r.confirmar).find((n) => n.tagName === 'P')), PREGUNTA, '🔴 la pregunta no es la firmada (nº18 C)');
  assert.equal(texto(r.emitir), 'Emitir factura');
  assert.equal(texto(r.cancelar), 'Cancelar');

  r.cancelar.click();
  await respirar();
  assert.equal(r.posts.length, 0, '🔴 «Cancelar» emite');
  assert.equal(r.confirmar.hidden, true, '🔴 «Cancelar» no cierra la confirmación');
  assert.equal(r.boton.hidden, false, '🔴 tras «Cancelar» el botón no vuelve');
});

test('SCRUM-1780 · ② «Emitir factura»: UN POST, «Factura emitida» y se abre ESA factura', async () => {
  const r = await pintarParte(BUENO);
  r.boton.click();
  r.emitir.click();
  r.emitir.click(); // el segundo clic, mientras el primero vuela, no puede salir
  await respirar();
  // El banco NO respeta `disabled` en `click()` (un navegador sí): por eso esto mide la bandera del código.
  assert.equal(r.posts.length, 1, `🔴 se emitieron ${r.posts.length} facturas de un parte`);
  assert.ok(r.posts[0].endsWith('/admin/partes/13/facturar'), `🔴 se pidió otra ruta: ${r.posts[0]}`);
  assert.deepEqual(r.avisos, [{ t: 'Factura emitida', tipo: null }], '🔴 el aviso no es el firmado');
  assert.deepEqual(r.navegaciones.map((n) => [n.vista, n.invoiceId]), [['invoice-detail', 301]], '🔴 no se abre la factura emitida');
});

test('SCRUM-1780 · ③ si la ruta lo rechaza: `errorAlEmitir`, sin navegar, y se puede reintentar', async () => {
  const rechazo = responder(409, { error: 'parte_ya_facturado' });
  // Hermano del token (SCRUM-237): lo que la ruta doblada devuelve SÍ trae el código interno; la
  // negación de abajo dice que no llega al aviso, no que nunca existió.
  assert.match(`${rechazo.status} ${await rechazo.text()}`, /parte_ya_facturado|409/, 'SUELO: la respuesta doblada no trae el código');
  const r = await pintarParte(BUENO, { facturar: () => rechazo });
  r.boton.click();
  r.emitir.click();
  await respirar();
  assert.equal(r.posts.length, 1, 'SUELO: no llegó a pedir');
  assert.deepEqual(r.avisos, [{ t: 'No hemos podido emitir la factura. Inténtalo otra vez.', tipo: 'error' }]);
  assert.equal(r.navegaciones.length, 0, '🔴 navega a una factura que no existe');
  assert.equal(r.emitir.disabled, false, '🔴 tras el fallo «Emitir factura» se queda apagado');
  assert.ok(!/parte_ya_facturado|409/.test(JSON.stringify(r.avisos)), '🔴 se lee un código interno');
});

// ── ④ FAIL-CLOSED (nº18 B): en cada caso falta UNA condición y el botón NO se pinta ───────────────
const NEGATIVOS = [
  ['ya facturado (invoiceId, precios cerrados como los manda 1780i)', { ...BUENO, invoiceId: 77, puedeEditarPrecios: CERRADO_POR_FACTURA }, {}],
  ['invoiceId puesto aunque los precios vinieran abiertos', { ...BUENO, invoiceId: 77 }, {}],
  ['sin valorar', { ...BUENO, sinValorar: true }, {}],
  ['sin `sinValorar` (servidor sin 1780i)', (() => { const p = { ...BUENO }; delete p.sinValorar; return p; })(), {}],
  ['sin `invoiceId` (servidor sin 1780i)', (() => { const p = { ...BUENO }; delete p.invoiceId; return p; })(), {}],
  ['borrador', { ...BUENO, estado: 'borrador', puedeEditarContenido: { ok: true, motivo: null } }, {}],
  ['modo no factura (receipt → «no»)', BUENO, { modo: 'no' }],
  ['modo DESCONOCIDO (`/admin/me` sin el campo)', BUENO, { modo: 'SIN' }],
  ['técnico', BUENO, { rol: 'tecnico' }],
];
// Un caso por fila con el nombre ESCRITO (SCRUM-1415): la señal por nombres los busca en el TAP.
const negativo = casosEscritos(NEGATIVOS, ([nombre]) => `SCRUM-1780 · ④ fail-closed: ${nombre} → no hay «+ Nueva factura»`, async ([nombre, parte, opciones]) => {
  const r = await pintarParte(parte, opciones);
  assert.equal(r.boton, null, `🔴 ${nombre}: se ofrece emitir una factura`);
  assert.equal(r.posts.length, 0);
});
test('SCRUM-1780 · ④ fail-closed: ya facturado (invoiceId, precios cerrados como los manda 1780i) → no hay «+ Nueva factura»', negativo(0));
test('SCRUM-1780 · ④ fail-closed: invoiceId puesto aunque los precios vinieran abiertos → no hay «+ Nueva factura»', negativo(1));
test('SCRUM-1780 · ④ fail-closed: sin valorar → no hay «+ Nueva factura»', negativo(2));
test('SCRUM-1780 · ④ fail-closed: sin `sinValorar` (servidor sin 1780i) → no hay «+ Nueva factura»', negativo(3));
test('SCRUM-1780 · ④ fail-closed: sin `invoiceId` (servidor sin 1780i) → no hay «+ Nueva factura»', negativo(4));
test('SCRUM-1780 · ④ fail-closed: borrador → no hay «+ Nueva factura»', negativo(5));
test('SCRUM-1780 · ④ fail-closed: modo no factura (receipt → «no») → no hay «+ Nueva factura»', negativo(6));
test('SCRUM-1780 · ④ fail-closed: modo DESCONOCIDO (`/admin/me` sin el campo) → no hay «+ Nueva factura»', negativo(7));
test('SCRUM-1780 · ④ fail-closed: técnico → no hay «+ Nueva factura»', negativo(8));
negativo.todos();

// ── ⑤ la FILA de la lista de Partes, con la misma pieza ───────────────────────────────────────────
async function filaDeLaLista(partes) {
  const banco = cargarDashboard(RAIZ);
  const posts = [];
  const j = {
    id: 79, status: 'en_curso', createdAt: '2026-09-01T09:00:00Z', titulo: 'Revisión anual',
    customer: { id: 5, name: 'Cliente de prueba' }, asignados: [], operario: null,
    albaranes: [], gastos: [], notes: '', quote: { currency: 'EUR' }, direccion: null, partes,
  };
  banco.ctx.apiRequest = async (u, opts) => {
    if (opts && String(opts.method).toUpperCase() === 'POST') { posts.push(u); return { ok: true, factura: { id: 302 } }; }
    if (/\/admin\/team/.test(u)) return [];
    if (/\/admin\/merchant/.test(u)) return { name: 'Epipe', timezone: 'UTC' };
    if (/\/admin\/partes\/\d+$/.test(u)) return BUENO;
    if (/\/admin\/partes/.test(u)) return { partes: partes.map((p) => ({ ...p, jobId: 79 })) };
    if (/gastos/.test(u)) return [];
    return j;
  };
  banco.ctx.appUserRole = 'admin';
  banco.ctx.appDocumentoSuelto = 'factura';
  const r = await pintarVista(banco, 'renderJobDetailView');
  assert.equal(r.error, null, `🔴 SUELO: la ficha del trabajo no monta (${r.error && r.error.message})`);
  const enLaFila = (id) => todos(r.contenedor).find((n) => n.getAttribute && n.getAttribute('data-parte-emision') === String(id));
  return { r, posts, enLaFila };
}

test('SCRUM-1780 · ⑤ la fila del parte bueno lleva «+ Nueva factura» (44 px) y confirma antes de emitir; la del facturado, no', async () => {
  const fila = (id, extra) => ({ ...BUENO, id, numero: `PT-2026-0${id}`, ...extra });
  const { r, posts, enLaFila } = await filaDeLaLista([fila(21), fila(22, { invoiceId: 77, puedeEditarPrecios: CERRADO_POR_FACTURA }), fila(23, { sinValorar: true })]);
  const b = enLaFila(21);
  assert.ok(b, '🔴 la fila del parte firmado y valorado no ofrece «+ Nueva factura»');
  assert.equal(texto(b), ROTULO);
  assert.ok(/\bjob-toolbar-btn-44\b/.test(b.className) && /\bbtn-secondary\b/.test(b.className), '🔴 la puerta de la fila no es la secundaria de 44 px de su gemelo');
  const sec = todos(r.contenedor).find((n) => n.getAttribute && n.getAttribute('data-seccion') === 'partes');
  assert.ok(sec && todos(sec).includes(b), '🔴 el botón no vive en la sección «Partes»');
  assert.equal(enLaFila(22), undefined, '🔴 la fila de un parte YA facturado ofrece otra factura');
  assert.equal(enLaFila(23), undefined, '🔴 la fila de un parte sin valorar ofrece facturar');
  b.click();
  await respirar();
  assert.equal(posts.length, 0, '🔴 en la fila, pulsar emite sin confirmar');
  const emitir = todos(r.contenedor).find((n) => n.getAttribute && n.getAttribute('data-parte-emision-emitir') === '21');
  assert.ok(emitir, '🔴 la fila no abre la confirmación');
  emitir.click();
  await respirar();
  assert.deepEqual(posts, ['/admin/partes/21/facturar'], '🔴 «Emitir factura» de la fila no factura ESE parte');
});

// ── Catálogo del meta-guard (SCRUM-1387): cada condición de `puedeFacturarse` y la bandera del doble clic,
// quitada, tumba el caso que nombra `cae`. Vivían en el guion de una vez de
// `docs/master/evidencias/SCRUM-1780/`, que ahora las lee de aquí. Medidas el 2-dic-2026: mueren las 7.
// Re-anclas (3-dic-2026, SCRUM-1899 P1): `faltanPreciosParaFacturar` repite las tres primeras guardas de
// `puedeFacturarse`, y SCRUM-1321 (scrum836) cayó por ancla ambigua. Se alargan con contexto, como pide ese
// guard: las dos primeras hasta la cabecera `function puedeFacturarse`, la tercera hasta su `return … === false`.
// Mutan la MISMA línea que antes, ahora sin ambigüedad.
export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "function puedeFacturarse(parte) {\n    if (typeof window === 'undefined') return false;\n    if (window.appUserRole !== 'admin') return false;", a: "function puedeFacturarse(parte) {\n    if (typeof window === 'undefined') return false;", cae: 'SCRUM-1780 · ④ fail-closed: técnico → no hay «+ Nueva factura»' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "function puedeFacturarse(parte) {\n    if (typeof window === 'undefined') return false;\n    if (window.appUserRole !== 'admin') return false;\n    if (window.appDocumentoSuelto !== 'factura') return false;", a: "function puedeFacturarse(parte) {\n    if (typeof window === 'undefined') return false;\n    if (window.appUserRole !== 'admin') return false;", cae: 'SCRUM-1780 · ④ fail-closed: modo no factura (receipt → «no») → no hay «+ Nueva factura»' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "function puedeFacturarse(parte) {\n    if (typeof window === 'undefined') return false;\n    if (window.appUserRole !== 'admin') return false;\n    if (window.appDocumentoSuelto !== 'factura') return false;\n    if (!firmadoYSinFacturar(parte)) return false;", a: "function puedeFacturarse(parte) {\n    if (typeof window === 'undefined') return false;\n    if (window.appUserRole !== 'admin') return false;\n    if (window.appDocumentoSuelto !== 'factura') return false;", cae: 'SCRUM-1780 · ④ fail-closed: borrador → no hay «+ Nueva factura»' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'return parte.invoiceId === null && parte.sinValorar === false;', a: 'return parte.sinValorar === false;', cae: 'SCRUM-1780 · ④ fail-closed: sin `invoiceId` (servidor sin 1780i) → no hay «+ Nueva factura»' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'return parte.invoiceId === null && parte.sinValorar === false;', a: 'return parte.invoiceId === null;', cae: 'SCRUM-1780 · ④ fail-closed: sin valorar → no hay «+ Nueva factura»' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'parte.sinValorar === false;', a: '!parte.sinValorar;', cae: 'SCRUM-1780 · ④ fail-closed: sin `sinValorar` (servidor sin 1780i) → no hay «+ Nueva factura»' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'if (enVuelo) return;', a: '', cae: 'SCRUM-1780 · ② «Emitir factura»: UN POST, «Factura emitida» y se abre ESA factura' },
];
