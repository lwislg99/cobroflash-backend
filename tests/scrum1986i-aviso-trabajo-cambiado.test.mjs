// tests/scrum1986i-aviso-trabajo-cambiado.test.mjs — SCRUM-1986 (i), la PANTALLA
//
// «Factura del trabajo» abre el editor con las líneas de los partes elegidos. Si un parte cambia con el editor
// abierto, esas líneas son viejas: la pantalla manda con qué partes las hizo (`partesVistos`) y, si el servidor
// contesta `trabajo_cambiado`, lo dice y deja «Emitir» apagado hasta volver a la lista cargada de nuevo.
//
// El arnés es el de `scrum2014c`: la ficha REAL en el banco del panel, doblando solo la red.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const AVISO = 'El trabajo acaba de cambiar. Míralo de nuevo antes de continuar.'; // docs/microcopy/2026-12-27-SCRUM-1986-trabajo-cambiado.md

/** Lo que este test tiene que tumbar (SCRUM-1387). */
export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/presupuestoDelTrabajo.js',
    de: 'const delEditor = { ...delDocumento, partesVistos };',
    a: 'const delEditor = { ...delDocumento };',
    cae: 'SCRUM-1986i · pantalla: con la factura van los partes tal como se cargaron, aunque se edite una línea' },
  { fichero: 'public/dashboard/js/presupuestoDelTrabajo.js',
    de: "} else if (e && e.code === 'trabajo_cambiado') {",
    a: '} else if (false) {',
    cae: 'SCRUM-1986i · pantalla: 409 trabajo_cambiado → el aviso con el foco, «Emitir» apagado, y la lista se carga de nuevo' },
  { fichero: 'public/dashboard/js/presupuestoDelTrabajo.js',
    de: 'cruce.focus({ preventScroll: true });',
    a: '',
    cae: 'SCRUM-1986i · pantalla: 409 trabajo_cambiado → el aviso con el foco, «Emitir» apagado, y la lista se carga de nuevo' },
];

const texto = (n) => String((n && n.textContent) || '').trim();
const textoDe = (n) => todos(n).map(texto).filter(Boolean).join(' ');
const esperar = async (veces = 20) => { for (let i = 0; i < veces; i++) await new Promise((r) => setTimeout(r, 0)); };
const respirar = () => new Promise((r) => setTimeout(r, 60));
const attr = (n, a) => (n && typeof n.getAttribute === 'function' ? n.getAttribute(a) : null);
const porDataset = (raiz, k, v) => todos(raiz).filter((n) => n.dataset && n.dataset[k] !== undefined && (v === undefined || n.dataset[k] === v));
const botones = (raiz, t) => todos(raiz).filter((n) => n.tagName && /^button$/i.test(n.tagName) && texto(n) === t);
const casillaDe = (fila) => todos(fila).find((n) => n.tagName && /^input$/i.test(n.tagName) && n.type === 'checkbox');
const visible = (n) => { for (let x = n; x; x = x.parentNode) if (x.hidden) return false; return true; };
const clase = (n) => String((n && n.className) || '').split(/\s+/);

const L = (concept, qty, price, tax) => ({ concept, qty, price, tax });
const FACTURABLE = () => ({
  partes: [
    { id: 1, numero: 'PT-2026-012', fecha: '2026-12-03T08:00:00Z', nLineas: 1, seleccionable: true,
      lineas: [L('Montaje', 2, 40, 0.21)], base: 80, total: 96.8, ivaPorTipo: [{ tipo: 21, base: 80, cuota: 16.8 }] },
    { id: 2, numero: 'PT-2026-013', fecha: '2026-12-04T08:00:00Z', nLineas: 1, seleccionable: true,
      lineas: [L('Revisión', 1, 30, 0.21)], base: 30, total: 36.3, ivaPorTipo: [{ tipo: 21, base: 30, cuota: 6.3 }] },
  ],
  gastos: [
    { id: 41, concept: 'Tubería cobre 22 mm', fecha: '2026-12-03', coste: 46, deTicket: false, valoradoEn: null, facturadoEn: null },
    { id: 42, concept: 'Codos', fecha: '2026-12-03', coste: 8, deTicket: false, valoradoEn: null, facturadoEn: null },
  ],
  yaFacturadoDelTrabajo: { importe: 0, n: 0 },
});

async function montar({ alEmitir, titulo = 'Reforma baño' }) {
  const facturable = FACTURABLE();
  const red = {
    navigator: { userAgent: 'banco', language: 'es-ES', onLine: true, serviceWorker: { register: async () => ({}) } },
    fetch: async (url) => {
      const u = String(url);
      let cuerpo = {};
      if (/\/admin\/customers/.test(u)) cuerpo = [{ id: 3, name: 'Sr. Ruiz' }, { id: 5, name: 'Otra' }];
      else if (/\/admin\/merchant/.test(u)) cuerpo = { id: 1, name: 'Taller', defaultCurrency: 'EUR' };
      return { ok: true, status: 200, headers: { get: () => 'application/json' }, json: async () => cuerpo, text: async () => '' };
    },
  };
  const banco = cargarDashboard(RAIZ, { red });
  const job = {
    id: 7, status: 'en_curso', createdAt: '2026-12-01T09:00:00Z', titulo,
    customer: { id: 3, name: 'Sr. Ruiz' }, asignados: [], operario: null, quoteId: null, quote: null,
    albaranes: [], partes: [], notes: '', direccion: null, invoices: [],
  };
  const llamadas = [];
  const navs = [];
  banco.ctx.apiRequest = async (u, opts = {}) => {
    llamadas.push({ u, metodo: opts.method || 'GET', cuerpo: opts.body ? JSON.parse(opts.body) : null });
    if (/\/admin\/jobs\/7\/facturable$/.test(u)) return structuredClone(facturable);
    if (/\/admin\/jobs\/7\/facturar$/.test(u)) {
      return alEmitir(facturable);
    }
    if (/\/admin\/customers/.test(u)) return [{ id: 3, name: 'Sr. Ruiz' }, { id: 5, name: 'Otra' }];
    if (/\/admin\/team/.test(u)) return [];
    if (/\/admin\/merchant/.test(u)) return { id: 1, name: 'Taller', timezone: 'UTC', defaultCurrency: 'EUR' };
    if (/\/admin\/partes/.test(u)) return { partes: [] };
    if (/\/admin\/providers/.test(u)) return [];
    if (/\/admin\/jobs\/7\/gastos$/.test(u)) return { gastos: [] };
    if (/^\/admin\/jobs\/7$/.test(u)) return job;
    return {};
  };
  banco.ctx.appUserRole = 'admin';
  banco.ctx.appDocumentoSuelto = 'factura';
  banco.ctx.appMerchantId = 1;
  banco.ctx.appState = banco.ctx.appState || {};
  banco.ctx.showToast = () => {};
  // El banco no lleva la cuenta del foco: se apunta quién lo pide.
  const focos = [];
  const crear = banco.ctx.document.createElement;
  banco.ctx.document.createElement = function (...a) { const n = crear.apply(this, a); n.focus = () => { focos.push(n); }; return n; };
  const r = await pintarVista(banco, 'renderJobDetailView', 7);
  assert.equal(r.error, null, `🔴 SUELO: la ficha no monta (${r.error && r.error.message})`);
  await esperar();
  banco.ctx.renderAppView = (vista, params) => navs.push({ vista, params });
  const boton = todos(r.contenedor).find((n) => attr(n, 'data-emision-de-todo-el-trabajo') === '1');
  assert.ok(boton, 'SUELO: el admin en modo factura tiene «Factura del trabajo»');
  boton.click();
  await esperar();
  const seleccion = porDataset(r.contenedor, 'facturaDelTrabajo', '7')[0];
  assert.ok(seleccion, 'SUELO: la selección se pinta');
  return { banco, r, llamadas, navs, seleccion, focos };
}

const marcarParte = (p, id) => { const c = casillaDe(porDataset(p, 'parteElegible', String(id))[0]); c.checked = true; c.disparar('change'); };
const precioGasto = (p, id, v) => { const i = porDataset(p, 'precio', String(id))[0]; i.value = v; i.disparar('input'); };
const ivaGasto = (p, id, v) => { const s = porDataset(p, 'ivaDelGasto', String(id))[0]; s.value = String(v); s.disparar('change'); };
const posts = (ll) => ll.filter((l) => l.metodo === 'POST');
const editorDe = (m) => porDataset(m.r.contenedor, 'editorFacturaDelTrabajo', '7')[0];
// Las líneas del editor son tarjetas `.quote-line` (SCRUM-139 F1), no `<tr>`.
const filasDelEditor = (ed) => todos(ed).filter((n) => clase(n).includes('quote-line'));
const conceptoDe = (fila) => todos(fila).find((n) => n.tagName === 'INPUT' && n.placeholder === 'Concepto / servicio');
const numerosDe = (fila) => todos(fila).filter((n) => n.tagName === 'INPUT' && n.type === 'number');
const emitirDelEditor = (ed) => todos(ed).find((n) => n.tagName === 'BUTTON' && /^Emitir/.test(texto(n)));

async function abrirEditor(m, { partes = [1], gastos = [[41, '60', 10]] } = {}) {
  for (const id of partes) marcarParte(m.seleccion, id);
  for (const [id, precio, iva] of gastos) { precioGasto(m.seleccion, id, precio); ivaGasto(m.seleccion, id, iva); }
  const abrir = botones(m.seleccion, 'Abrir factura');
  assert.equal(abrir.length, 1, '🔴 T1 «Abrir factura» es la primaria de la selección');
  abrir[0].click();
  await esperar();
  await respirar();
  const ed = editorDe(m);
  assert.ok(ed, '🔴 «Abrir factura» no monta el editor en la ficha');
  return ed;
}

const rechazo = (status, code, message) => () => { throw Object.assign(new Error('API ' + status), { status, code, data: { error: code, ...(message ? { message } : {}) } }); };
async function emitir(ed) { emitirDelEditor(ed).disparar('click'); await esperar(); await respirar(); }

test('SCRUM-1986i · pantalla: con la factura van los partes tal como se cargaron, aunque se edite una línea', async () => {
  const m = await montar({ alEmitir: () => ({ ok: true, factura: { id: 900 } }) });
  const ed = await abrirEditor(m, { partes: [1], gastos: [] });
  const precio = numerosDe(filasDelEditor(ed)[0])[1];
  precio.value = '55'; precio.disparar('input');
  await emitir(ed);
  const c = posts(m.llamadas)[0].cuerpo;
  assert.equal(c.lines[0].price, 55, 'SUELO: la línea editada no viajó');
  assert.deepEqual(c.partesVistos, [{ id: 1, lineas: [L('Montaje', 2, 40, 0.21)] }], '🔴 no dice con qué parte se hizo');
});

test('SCRUM-1986i · pantalla: 409 trabajo_cambiado → el aviso con el foco, «Emitir» apagado, y la lista se carga de nuevo', async () => {
  const m = await montar({ alEmitir: (facturable) => { Object.assign(facturable.partes[0], { base: 95, lineas: [L('Montaje', 1, 95, 0.21)] }); return rechazo(409, 'trabajo_cambiado')(); } });
  const ed = await abrirEditor(m, { partes: [1], gastos: [] });
  await emitir(ed);
  const aviso = porDataset(ed, 'seCruzo')[0];
  assert.ok(aviso && visible(aviso), '🔴 el aviso no se ve');
  assert.equal(texto(aviso), AVISO);
  assert.equal(m.focos.at(-1), aviso, '🔴 el foco se queda en un botón apagado');
  assert.equal(attr(aviso, 'tabindex'), '-1');
  assert.equal(emitirDelEditor(ed).disabled, true, '🔴 se puede reintentar con lo viejo a la vista');
  assert.equal(textoDe(ed).includes(m.banco.ctx.rotulosDelDocumento.errorAlEmitir()), false, '🔴 además dice «Inténtalo otra vez»');
  botones(porDataset(ed, 'tiraDelTrabajo', '7')[0], 'Cambiar lo elegido')[0].click();
  await esperar();
  const lista = porDataset(m.r.contenedor, 'facturaDelTrabajo', '7')[0];
  assert.ok(lista && visible(lista), '🔴 no vuelve a la lista');
  assert.match(textoDe(porDataset(lista, 'parteElegible', '1')[0]), /95/, '🔴 la lista enseña el importe de antes');
});

test('SCRUM-1986i · pantalla: 503 serie_ocupada → el texto del servidor en el aviso de siempre, y se puede reintentar', async () => {
  const OCUPADA = 'No hemos podido crear el documento. Inténtalo otra vez en unos segundos.';
  const m = await montar({ alEmitir: rechazo(503, 'serie_ocupada', OCUPADA) });
  const ed = await abrirEditor(m, { partes: [1], gastos: [] });
  await emitir(ed);
  assert.ok(textoDe(ed).includes(OCUPADA), '🔴 no dice lo que manda el servidor');
  assert.equal(emitirDelEditor(ed).disabled, false);
  assert.equal(visible(porDataset(ed, 'seCruzo')[0]), false, '🔴 dice que el trabajo ha cambiado');
});
