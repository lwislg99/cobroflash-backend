// tests/scrum1899-parte-sin-valorar-a-factura.test.mjs — SCRUM-1899 P1 (S4)
// Versión: Hotfix del piloto (SCRUM-1893).
//
// EL PARTE FIRMADO SIN VALORAR ENSEÑA EL CAMINO A LA FACTURA.
//
// Medido en la espec de 1899 (matriz, celda 1.2): el técnico cierra el parte SIN precios por diseño, así
// que el caso NORMAL es «firmado y sin valorar», y ahí «+ Nueva factura» (SCRUM-1780) no sale — y nada
// dice adónde ir. Los precios se ponen en «Partes por valorar», a la que sólo se llegaba por el menú, y
// al guardarlos allí tampoco aparecía la factura. Tres pantallas sin un enlace entre ellas.
//
// Lo que fija este fichero, EJECUTADO en el banco del panel y PULSANDO:
//   ① en el detalle del parte, en el hueco de «+ Nueva factura», sale la salida a valorar; al pulsarla se
//      abre «Partes por valorar» con ESE parte, y no se emite nada;
//   ② fail-closed: la misma regla que «+ Nueva factura» (admin, modo factura estricto, firmado y sin
//      facturar, `invoiceId === null`) salvo `sinValorar === true` ESTRICTO;
//   ③ la fila del parte en la ficha del trabajo lleva la misma salida (una sola pieza, canon 831);
//   ④ «Partes por valorar» abre directamente el parte que le llega en `parteId`;
//   ⑤ en «Partes por valorar», un parte ya valorado ofrece «+ Nueva factura» (la pieza de 1780, con su
//      confirmación), y nunca la salida a valorar (sería mandarle a la pantalla en la que ya está);
//   ⑥ al GUARDAR los precios, aparece «+ Nueva factura» sin salir de la pantalla.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';
import { casosEscritos } from './_casos-escritos.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const respirar = async () => { for (let i = 0; i < 30; i++) await new Promise((r) => setImmediate(r)); };
const texto = (n) => String(n.textContent || '').trim();

// El rótulo FIRMADO por el orquestador por delegación del fundador: SCRUM-1656 uso nº41 (3-dic-2026, opción A).
const ROTULO_VALORAR = 'Poner precios';
const ROTULO_FACTURA = '+ Nueva factura';

// Lo que sirve `GET /admin/partes/:id` al ADMIN (1780i): la vista del técnico + `invoiceId` y `sinValorar`.
const SIN_VALORAR = Object.freeze({
  id: 13, jobId: 79, customerId: 5, numero: 'PT-2026-013', clienteNombre: 'Cliente de prueba',
  fecha: '2026-11-10T08:00:00.000Z', obra: '', referencia: '', entrada: '09:00', salida: '11:00',
  desplazamientos: 0, kilometros: 0, tecnicos: [], tipo: 'averia',
  lineas: [{ bloque: 'mano_obra', unds: 2, descripcion: 'Cambio de grifo' }],
  notas: '', estado: 'firmado', firmoElCliente: true, firmoElTecnico: true, firmadoPorNombre: 'Ana', firmadoTecnicoNombre: 'Israel',
  puedeEditarContenido: { ok: false, motivo: 'firmado' }, puedeEditarPrecios: { ok: true, motivo: null },
  invoiceId: null, sinValorar: true,
});
const CERRADO_POR_FACTURA = { ok: false, motivo: 'el parte ya está facturado' };

const responder = (status, cuerpo) => ({
  ok: status < 400, status, headers: { get: () => 'application/json' },
  json: async () => cuerpo, blob: async () => ({}), text: async () => JSON.stringify(cuerpo),
});
const NAVEGADOR = { userAgent: 'banco', language: 'es-ES', onLine: true, serviceWorker: { register: async () => ({}) } };

/** La ficha REAL del parte, con el rol y el modo que se pidan. Cuenta las escrituras. */
async function pintarParte(parte, { rol = 'admin', modo = 'factura' } = {}) {
  const escrituras = [];
  const fetch = async (url, opts = {}) => {
    const u = String(url);
    if (String(opts.method || 'GET').toUpperCase() !== 'GET') { escrituras.push(u); return responder(201, { ok: true, factura: { id: 301 } }); }
    return /\/admin\/partes\/13$/.test(u) ? responder(200, parte) : responder(200, {});
  };
  const banco = cargarDashboard(RAIZ, { red: { fetch, navigator: NAVEGADOR } });
  const w = banco.ctx.window;
  w.appUserRole = rol;
  w.appDocumentoSuelto = modo === 'SIN' ? undefined : modo;
  const navegaciones = [];
  w.renderAppView = (vista, datos) => { navegaciones.push({ vista, datos }); };
  w.showToast = () => {};
  w.appState = w.appState || {};
  const contenedor = banco.mk('div');
  banco.ctx.document.body.appendChild(contenedor);
  assert.equal(await w.renderParteDetailView(contenedor, 13), true, '🔴 CIEGO: la ficha del parte no se pintó');
  assert.ok(contenedor.querySelector('[data-parte-firmas]'), '🔴 CIEGO: se pintó otra cosa que la ficha del parte');
  return {
    contenedor, escrituras, navegaciones,
    valorar: contenedor.querySelector('[data-parte-valorar]'),
    factura: contenedor.querySelector('[data-parte-emision]'),
    presupuesto: contenedor.querySelector('[data-parte-presupuesto]'),
  };
}

// ═════════════════════════════════════════════════════════════════════════════════════════════

test('SCRUM-1899 · ① el parte firmado SIN VALORAR enseña «Poner precios» en el hueco de la factura, y pulsarlo abre «Partes por valorar» con ESE parte', async () => {
  const r = await pintarParte(SIN_VALORAR);
  assert.ok(r.presupuesto, 'SUELO: el parte firmado ni siquiera lleva «+ Nuevo presupuesto»');
  assert.equal(r.factura, null, '🔴 un parte sin valorar ofrece emitir la factura');
  assert.ok(r.valorar, '🔴 el parte firmado y sin valorar no enseña ningún camino a la factura');
  assert.equal(texto(r.valorar), ROTULO_VALORAR, '🔴 el rótulo no es el propuesto');
  assert.equal(r.valorar.tagName, 'BUTTON');
  assert.equal(r.valorar.disabled, false);
  assert.ok(/\bbtn-secondary\b/.test(r.valorar.className), '🔴 no es secundario: la primaria del parte es otra (sesion-4, canon 823)');
  const lateral = r.contenedor.querySelector('[data-parte-lateral]');
  const hijos = todos(lateral);
  assert.ok(hijos.includes(r.valorar), '🔴 la salida no vive en la lateral, donde iría «+ Nueva factura»');
  assert.ok(hijos.indexOf(r.presupuesto) < hijos.indexOf(r.valorar), '🔴 la salida no va DETRÁS de «+ Nuevo presupuesto»');

  r.valorar.click();
  await respirar();
  assert.equal(r.escrituras.length, 0, '🔴 pulsar «Poner precios» escribe algo');
  assert.deepEqual(r.navegaciones.map((n) => [n.vista, n.datos && n.datos.parteId]), [['partes-oficina', 13]],
    '🔴 no lleva a «Partes por valorar» con ESTE parte');
});

test('SCRUM-1899 · ① CONTROL POSITIVO: el parte YA valorado sigue llevando «+ Nueva factura» y no la salida a valorar', async () => {
  const r = await pintarParte({ ...SIN_VALORAR, sinValorar: false });
  assert.ok(r.factura, '🔴 SCRUM-1780 se ha roto: el parte valorado no ofrece «+ Nueva factura»');
  assert.equal(texto(r.factura), ROTULO_FACTURA);
  assert.equal(r.valorar, null, '🔴 un parte YA valorado manda a ponerle precios');
});

// ── ② FAIL-CLOSED: falta UNA condición y la salida a valorar NO se pinta ─────────────────────────────
const NEGATIVOS = [
  ['ya facturado (invoiceId, precios cerrados)', { ...SIN_VALORAR, invoiceId: 77, puedeEditarPrecios: CERRADO_POR_FACTURA }, {}],
  ['invoiceId puesto aunque los precios vinieran abiertos', { ...SIN_VALORAR, invoiceId: 77 }, {}],
  ['sin `sinValorar` (servidor sin 1780i)', (() => { const p = { ...SIN_VALORAR }; delete p.sinValorar; return p; })(), {}],
  ['sin `invoiceId` (servidor sin 1780i)', (() => { const p = { ...SIN_VALORAR }; delete p.invoiceId; return p; })(), {}],
  ['borrador', { ...SIN_VALORAR, estado: 'borrador', puedeEditarContenido: { ok: true, motivo: null } }, {}],
  ['modo no factura (receipt → «no»)', SIN_VALORAR, { modo: 'no' }],
  ['modo DESCONOCIDO (`/admin/me` sin el campo)', SIN_VALORAR, { modo: 'SIN' }],
  ['técnico', SIN_VALORAR, { rol: 'tecnico' }],
];
const negativo = casosEscritos(NEGATIVOS, ([nombre]) => `SCRUM-1899 · ② fail-closed: ${nombre} → no hay «Poner precios»`, async ([nombre, parte, opciones]) => {
  const r = await pintarParte(parte, opciones);
  assert.equal(r.valorar, null, `🔴 ${nombre}: se ofrece ir a ponerle precios`);
  assert.equal(r.factura, null, `🔴 ${nombre}: se ofrece emitir`);
});
test('SCRUM-1899 · ② fail-closed: ya facturado (invoiceId, precios cerrados) → no hay «Poner precios»', negativo(0));
test('SCRUM-1899 · ② fail-closed: invoiceId puesto aunque los precios vinieran abiertos → no hay «Poner precios»', negativo(1));
test('SCRUM-1899 · ② fail-closed: sin `sinValorar` (servidor sin 1780i) → no hay «Poner precios»', negativo(2));
test('SCRUM-1899 · ② fail-closed: sin `invoiceId` (servidor sin 1780i) → no hay «Poner precios»', negativo(3));
test('SCRUM-1899 · ② fail-closed: borrador → no hay «Poner precios»', negativo(4));
test('SCRUM-1899 · ② fail-closed: modo no factura (receipt → «no») → no hay «Poner precios»', negativo(5));
test('SCRUM-1899 · ② fail-closed: modo DESCONOCIDO (`/admin/me` sin el campo) → no hay «Poner precios»', negativo(6));
test('SCRUM-1899 · ② fail-closed: técnico → no hay «Poner precios»', negativo(7));
negativo.todos();

// ── ③ la FILA de la lista de Partes del trabajo, con la misma pieza ──────────────────────────────────
test('SCRUM-1899 · ③ la fila del parte sin valorar lleva «Poner precios» (44 px) y lleva a ESE parte; la del valorado, «+ Nueva factura»', async () => {
  const banco = cargarDashboard(RAIZ);
  const escrituras = [];
  const fila = (id, extra) => ({ ...SIN_VALORAR, id, numero: `PT-2026-0${id}`, ...extra });
  const partes = [fila(21, { sinValorar: false }), fila(23)];
  const j = {
    id: 79, status: 'en_curso', createdAt: '2026-09-01T09:00:00Z', titulo: 'Revisión anual',
    customer: { id: 5, name: 'Cliente de prueba' }, asignados: [], operario: null,
    albaranes: [], gastos: [], notes: '', quote: { currency: 'EUR' }, direccion: null, partes,
  };
  banco.ctx.apiRequest = async (u, opts) => {
    if (opts && String(opts.method).toUpperCase() === 'POST') { escrituras.push(u); return { ok: true }; }
    if (/\/admin\/team/.test(u)) return [];
    if (/\/admin\/merchant/.test(u)) return { name: 'Epipe', timezone: 'UTC' };
    if (/\/admin\/partes/.test(u)) return { partes: partes.map((p) => ({ ...p, jobId: 79 })) };
    if (/gastos/.test(u)) return [];
    return j;
  };
  banco.ctx.appUserRole = 'admin';
  banco.ctx.appDocumentoSuelto = 'factura';
  const navegaciones = [];
  const r = await pintarVista(banco, 'renderJobDetailView');
  assert.equal(r.error, null, `🔴 SUELO: la ficha del trabajo no monta (${r.error && r.error.message})`);
  banco.ctx.window.renderAppView = (vista, datos) => { navegaciones.push([vista, datos && datos.parteId]); };
  const con = (attr, id) => todos(r.contenedor).find((n) => n.getAttribute && n.getAttribute(attr) === String(id));
  assert.ok(con('data-parte-emision', 21), 'SUELO: la fila del parte valorado no lleva «+ Nueva factura» (SCRUM-1780/1908)');
  assert.equal(con('data-parte-valorar', 21), undefined, '🔴 la fila del parte valorado manda a ponerle precios');
  const b = con('data-parte-valorar', 23);
  assert.ok(b, '🔴 la fila del parte sin valorar no enseña el camino');
  assert.equal(con('data-parte-emision', 23), undefined, '🔴 la fila del parte sin valorar ofrece emitir');
  assert.equal(texto(b), ROTULO_VALORAR);
  assert.ok(/\bjob-toolbar-btn-44\b/.test(b.className) && /\bbtn-secondary\b/.test(b.className), '🔴 no es la secundaria de 44 px de su gemela');
  const sec = todos(r.contenedor).find((n) => n.getAttribute && n.getAttribute('data-seccion') === 'partes');
  assert.ok(sec && todos(sec).includes(b), '🔴 la salida no vive en la sección «Partes»');
  b.click();
  await respirar();
  assert.equal(escrituras.length, 0, '🔴 pulsar en la fila escribe algo');
  assert.deepEqual(navegaciones, [['partes-oficina', 23]], '🔴 la fila no lleva a «Partes por valorar» con ESE parte');
});

// ── ④-⑥ «PARTES POR VALORAR» ─────────────────────────────────────────────────────────────────────────
/** La vista de oficina del parte 13 (`serializeParteParaLaOficina`), con o sin precio en su línea. */
const deOficina = (precio, extra = {}) => ({
  id: 13, jobId: 79, customerId: 5, clienteNombre: 'Cliente de prueba', numero: 'PT-2026-013',
  fecha: '2026-11-10T08:00:00.000Z', obra: 'Baño', referencia: null, tipo: 'averia', tecnicos: [],
  lineas: [{ id: 'l1', bloque: 'mano_obra', unds: 2, descripcion: 'Cambio de grifo', precioUnitario: precio, tipoIva: precio === null ? null : 21, importe: precio === null ? null : precio * 2 }],
  notas: null, estado: 'firmado', firmadoAt: '2026-11-10T11:00:00.000Z', firmadoPorNombre: 'Ana',
  sinValorar: precio === null, totalBase: precio === null ? 0 : precio * 2,
  puedeEditarContenido: { ok: false, motivo: 'firmado' }, puedeEditarPrecios: { ok: true, motivo: null },
  invoiceId: null, ...extra,
});

/** Monta «Partes por valorar» con la red dada. `patch` = lo que contesta el PATCH de precios. */
async function montarOficina({ opts, pendientes = [{ id: 13, numero: 'PT-2026-013', lineas: [{}] }, { id: 14, numero: 'PT-2026-014', lineas: [{}] }], parte = deOficina(null), patch = deOficina(30) } = {}) {
  const pedidas = [];
  const escrituras = [];
  const fetch = async (url, o = {}) => {
    const u = String(url);
    const metodo = String(o.method || 'GET').toUpperCase();
    if (metodo !== 'GET') { escrituras.push([metodo, u]); return responder(200, metodo === 'PATCH' ? patch : { ok: true, factura: { id: 301 } }); }
    pedidas.push(u);
    if (/\/oficina\/pendientes$/.test(u)) return responder(200, { pendientes, firmadosLeidos: pendientes.length });
    if (/\/admin\/partes\/13\/oficina$/.test(u)) return responder(200, parte);
    if (/\/admin\/partes\/14\/oficina$/.test(u)) return responder(200, { ...parte, id: 14, numero: 'PT-2026-014' });
    return responder(200, {});
  };
  const banco = cargarDashboard(RAIZ, { red: { fetch, navigator: NAVEGADOR } });
  banco.ctx.appUserRole = 'admin';
  banco.ctx.appDocumentoSuelto = 'factura';
  banco.ctx.congelarMientrasGuarda = (_zona, guardar) => Promise.resolve(guardar());
  const v = await pintarVista(banco, 'renderPartesOficinaView', ...(opts ? [opts] : []));
  assert.equal(v.error, null, `🔴 la pantalla revienta: ${v.error && v.error.message}`);
  await respirar();
  const q = (sel) => v.contenedor.querySelector(sel);
  return { v, pedidas, escrituras, q, banco };
}

test('SCRUM-1899 · ④ «Partes por valorar» con `parteId` abre ESE parte sin pulsar nada, y marca su fila', async () => {
  const o = await montarOficina({ opts: { parteId: 13 } });
  assert.ok(o.pedidas.some((u) => /\/admin\/partes\/13\/oficina$/.test(u)), '🔴 no abre el parte que le llega');
  assert.ok(!o.pedidas.some((u) => /\/admin\/partes\/14\/oficina$/.test(u)), '🔴 abre otro parte');
  const actual = todos(o.v.contenedor).filter((n) => n.getAttribute && n.getAttribute('aria-current') === 'true');
  assert.equal(actual.length, 1, '🔴 la fila abierta no se marca (SCRUM-1692)');
  // La fila se rellena por `innerHTML`, que el banco no convierte en texto: se identifica por su atributo.
  assert.equal(actual[0].getAttribute('data-po-parte'), '13', '🔴 la fila marcada no es la del parte pedido');
  assert.ok(todos(o.v.contenedor).find((n) => n.tagName === 'BUTTON' && texto(n) === 'Guardar precios'), '🔴 el parte abierto no pinta su casilla de precio');
});

test('SCRUM-1899 · ④ CONTROL POSITIVO: sin `parteId` la pantalla sigue esperando a que se elija (no abre ninguno)', async () => {
  const o = await montarOficina();
  assert.ok(o.pedidas.some((u) => /\/oficina\/pendientes$/.test(u)), 'SUELO: no carga la lista');
  assert.ok(!o.pedidas.some((u) => /\/admin\/partes\/\d+\/oficina$/.test(u)), '🔴 abre un parte sin que nadie lo pida');
});

test('SCRUM-1899 · ⑤ en «Partes por valorar», el parte sin valorar NO lleva salida a valorar (ya está ahí) ni factura', async () => {
  const o = await montarOficina({ opts: { parteId: 13 } });
  assert.equal(o.q('[data-parte-valorar]'), null, '🔴 la oficina manda a la oficina');
  assert.equal(o.q('[data-parte-emision]'), null, '🔴 ofrece emitir un parte sin precios');
});

test('SCRUM-1899 · ⑤ en «Partes por valorar», un parte ya valorado ofrece «+ Nueva factura», que confirma antes de emitir', async () => {
  const o = await montarOficina({ opts: { parteId: 13 }, parte: deOficina(30) });
  const b = o.q('[data-parte-emision]');
  assert.ok(b, '🔴 el parte valorado no ofrece la factura en la oficina');
  assert.equal(texto(b), ROTULO_FACTURA);
  b.click();
  await respirar();
  assert.equal(o.escrituras.length, 0, '🔴 pulsar emite sin confirmar');
  assert.equal(o.q('[data-parte-emision-confirmar]').hidden, false, '🔴 no abre la confirmación');
});

test('SCRUM-1899 · ⑤ fail-closed en la oficina: técnico, modo no factura o ya facturado → sin «+ Nueva factura»', async () => {
  for (const [nombre, ajustar, parte] of [
    ['técnico', (b) => { b.ctx.appUserRole = 'tecnico'; }, deOficina(30)],
    ['modo no', (b) => { b.ctx.appDocumentoSuelto = 'no'; }, deOficina(30)],
    ['facturado', () => {}, deOficina(30, { invoiceId: 77, puedeEditarPrecios: CERRADO_POR_FACTURA })],
  ]) {
    // El rol y el modo se ajustan ANTES de pintar: se monta a mano.
    const fetch = async (url) => {
      const u = String(url);
      if (/\/oficina\/pendientes$/.test(u)) return responder(200, { pendientes: [{ id: 13, numero: 'PT-2026-013', lineas: [{}] }], firmadosLeidos: 1 });
      if (/\/admin\/partes\/13\/oficina$/.test(u)) return responder(200, parte);
      return responder(200, {});
    };
    const banco = cargarDashboard(RAIZ, { red: { fetch, navigator: NAVEGADOR } });
    banco.ctx.appUserRole = 'admin';
    banco.ctx.appDocumentoSuelto = 'factura';
    ajustar(banco);
    const v = await pintarVista(banco, 'renderPartesOficinaView', { parteId: 13 });
    assert.equal(v.error, null);
    await respirar();
    assert.ok(todos(v.contenedor).some((n) => /PT-2026-013/.test(texto(n))), `SUELO (${nombre}): el parte no se abrió`);
    assert.equal(v.contenedor.querySelector('[data-parte-emision]'), null, `🔴 ${nombre}: la oficina ofrece emitir`);
  }
});

test('SCRUM-1899 · ⑥ al GUARDAR los precios en la oficina, aparece «+ Nueva factura» sin salir de la pantalla', async () => {
  const o = await montarOficina({ opts: { parteId: 13 } });
  assert.equal(o.q('[data-parte-emision]'), null, 'SUELO: antes de guardar ya había factura');
  const precio = todos(o.v.contenedor).find((n) => n.tagName === 'INPUT');
  const guardar = todos(o.v.contenedor).find((n) => n.tagName === 'BUTTON' && texto(n) === 'Guardar precios');
  assert.ok(precio && guardar, '🔴 CIEGO: el parte no pintó su casilla y su botón');
  precio.value = '30';
  precio.disparar('input');
  guardar.onclick.call(guardar, { type: 'click', target: guardar, preventDefault() {}, stopPropagation() {} });
  await respirar();
  assert.deepEqual(o.escrituras, [['PATCH', '/admin/partes/13']], 'SUELO: guardar no mandó el PATCH');
  assert.ok(o.q('[data-parte-emision]'), '🔴 tras guardar los precios no aparece «+ Nueva factura»');
});

// ── Catálogo del meta-guard (SCRUM-1387): cada condición quitada tumba el caso que nombra `cae`. ────
export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'return parte.invoiceId === null && parte.sinValorar === true;', a: 'return parte.sinValorar === true;', cae: 'SCRUM-1899 · ② fail-closed: sin `invoiceId` (servidor sin 1780i) → no hay «Poner precios»' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'parte.sinValorar === true;', a: 'parte.sinValorar !== false;', cae: 'SCRUM-1899 · ② fail-closed: sin `sinValorar` (servidor sin 1780i) → no hay «Poner precios»' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'if (o.soloEmitir) return null;', a: '', cae: 'SCRUM-1899 · ⑤ en «Partes por valorar», el parte sin valorar NO lleva salida a valorar (ya está ahí) ni factura' },
  { fichero: 'public/dashboard/js/parteOficinaView.js', de: 'if (abrirAlEntrar) abrirFila(abrirAlEntrar);', a: '', cae: 'SCRUM-1899 · ④ «Partes por valorar» con `parteId` abre ESE parte sin pulsar nada, y marca su fila' },
];
