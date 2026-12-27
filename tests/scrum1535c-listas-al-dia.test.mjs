// SCRUM-1535c · en «Partes por valorar», guardar precios pone al día las dos listas, la suma y los dos contadores.
//
// Medido por QA: el parte decía 50,00 € y su fila y la suma, 33,33 €; y con el último precio puesto, el parte seguía en «Por valorar» y el
// número de «Sin facturar» no subía hasta pulsar la pestaña. El servidor doblado decide qué va en cada lista por el estado del parte.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/parteOficinaView.js', de: "nuevo.focus({ preventScroll: true });\n      haCambiado();", a: 'nuevo.focus({ preventScroll: true });', cae: 'SCRUM-1535c ⑥' },
  { fichero: 'public/dashboard/js/parteOficinaView.js', de: '      if (alDiaSinFacturar) alDiaSinFacturar();\n', a: '', cae: 'SCRUM-1535c ⑥' },
  { fichero: 'public/dashboard/js/parteOficinaView.js', de: '      alDiaPorValorar();\n      if', a: '      if', cae: 'SCRUM-1535c ⑥' },
  { fichero: 'public/dashboard/js/parteOficinaView.js', de: 'contarPartesPorValorar(document, async function () { return datos; }, window.appUserRole);', a: '', cae: 'SCRUM-1535c ⑥' },
  { fichero: 'public/dashboard/js/parteOficinaView.js', de: "if (nuevo && (!activo || activo === document.body)) nuevo.focus({ preventScroll: true });", a: '', cae: 'SCRUM-1535c ⑥' },
  { fichero: 'public/dashboard/js/parteOficinaView.js', de: '  parteOficinaMarcarFila(lista, parteOficinaAbierto(detalle));\n', a: '', cae: 'SCRUM-1535c ⑦' },
  { fichero: 'public/dashboard/js/parteOficinaView.js', de: "=== enfocada) fila.focus({ preventScroll: true });", a: '=== enfocada) void 0;', cae: 'SCRUM-1535c ⑦' },
  { fichero: 'public/dashboard/js/parteOficinaView.js', de: "(!activo || activo === document.body)", a: 'true', cae: 'SCRUM-1535c ⑦' },
  { fichero: 'public/dashboard/js/parteOficinaView.js', de: 'if (!alDia) uiSkeletonCards(lista, 3);', a: 'uiSkeletonCards(lista, 3);', cae: 'SCRUM-1535c ⑦' },
  { fichero: 'public/dashboard/js/parteOficinaView.js', de: 'opts, facturado, true); haCambiado(); return; }', a: 'opts, facturado, true); return; }', cae: 'SCRUM-1535c ⑧' },
  { fichero: 'public/dashboard/js/parteOficinaView.js', de: "container, opts);\n        haCambiado();\n", a: 'container, opts);\n', cae: 'SCRUM-1535c ⑧' },
  { fichero: 'public/dashboard/js/parteOficinaView.js', de: "    if (!datos) { uiErrorState(lista, 'No se han podido cargar los partes', alDiaPorValorar); return; }\n", a: '    if (!datos) return;\n', cae: 'SCRUM-1535c ⑨' },
];

const respirar = async () => { for (let i = 0; i < 40; i++) await new Promise((r) => setImmediate(r)); };
const plano = (n) => todos(n).map((x) => x.textContent || '').join(' ').replace(/\s+/g, ' ').trim();

/** La pantalla con dos partes: el 21, con `precio`, y el 22, sin precio. `roto` = las listas no contestan; `retener` = se quedan en el aire. */
async function oficina(precio) {
  const p = { precios: { 21: precio, 22: null }, facturado: null, guarda: null, emite: null, roto: false, retener: null, focos: [] };
  const doc = (id) => {
    const u = p.precios[id];
    const cerrado = p.facturado === id;
    return {
      id, jobId: 77, customerId: 5, clienteNombre: 'Los Olivos', numero: `PT-2026-0${id}`, obra: 'Garaje', estado: 'firmado',
      lineas: [{ id: 'l1', bloque: 'mano_obra', unds: 1, descripcion: 'Revisión', precioUnitario: u, tipoIva: 21, importe: u }],
      sinValorar: u === null, invoiceId: cerrado ? 9 : null, firmadoDia: '2026-12-03', total: u,
      puedeEditarContenido: { ok: false, motivo: 'firmado' }, puedeEditarPrecios: { ok: !cerrado, motivo: cerrado ? 'el parte ya está facturado' : null },
    };
  };
  const di = (status, c) => ({ ok: status < 400, status, headers: { get: () => 'application/json' }, json: async () => c, text: async () => JSON.stringify(c) });
  const lista = (r) => {
    if (p.roto) return di(500, { error: 'internal_error' });
    const libres = [21, 22].filter((id) => p.facturado !== id).map(doc);
    return di(200, /sin-facturar/.test(r) ? { partes: libres.filter((d) => !d.sinValorar), conPresupuesto: 0 } : { pendientes: libres.filter((d) => d.sinValorar), firmadosLeidos: 2 });
  };
  const fetch = async (url, o = {}) => {
    const r = String(url);
    if (/pendientes/.test(r)) {
      const c = lista(r);
      if (p.retener) await new Promise((ya) => p.retener.push(ya));
      return c;
    }
    const id = Number((/partes\/(\d+)/.exec(r) || [])[1]);
    if (o.method === 'PATCH') {
      if (p.guarda) { p.guarda(); return di(409, { error: 'parte_locked', message: 'x' }); }
      p.precios[id] = JSON.parse(o.body).precios[0].precioUnitario;
      return di(200, doc(id));
    }
    if (o.method === 'POST') { p.emite(); return di(409, { error: 'parte_cambiado' }); }
    return di(200, id ? doc(id) : {});
  };
  const b = cargarDashboard(RAIZ, { red: { fetch, navigator: { userAgent: 'banco', language: 'es-ES', onLine: true, serviceWorker: { register: async () => ({}) } } } });
  b.ctx.appUserRole = 'admin';
  b.ctx.appDocumentoSuelto = 'factura';
  const { document } = b.ctx;
  const menu = b.mk('span');
  menu.id = 'nav-partes-oficina-label';
  document.body.appendChild(menu);
  const crear = document.createElement;
  document.createElement = (t) => { const n = crear.call(document, t); n.focus = () => { p.focos.push(n); document.activeElement = n; }; return n; };
  const v = await pintarVista(b, 'renderPartesOficinaView');
  assert.equal(v.error, null, `🔴 la pantalla revienta: ${v.error && v.error.message}`);
  await respirar();
  const nodos = () => todos(v.contenedor);
  p.id = (id) => nodos().find((n) => n.id === id);
  const con = (raiz, attr) => todos(raiz).filter((n) => n.getAttribute && n.getAttribute(attr) != null);
  p.filas = (cual) => con(p.id(cual), 'data-po-parte');
  p.casilla = () => todos(p.id('po-detalle')).find((n) => n.className === 'po-col-precio' && n.tagName === 'INPUT');
  p.boton = (attr) => con(p.id('po-detalle'), attr)[0];
  p.pestana = (c) => con(p.id('po-pestanas'), 'data-po-pestana').find((n) => n.getAttribute('data-po-pestana') === c);
  p.pulsar = async (n) => { n.click(); await respirar(); };
  p.guardar = async (precio2) => { p.casilla().value = precio2; document.activeElement = document.body; p.boton('data-po-guardar').onclick(); await respirar(); };
  p.document = document;
  p.ve = () => ({
    porValorar: p.filas('po-lista').map((n) => n.getAttribute('data-po-parte')),
    sinFacturar: p.filas('po-por-emitir').map((n) => [n.getAttribute('data-po-parte'), plano(n).replace(/^.*2026 /, ''), n.getAttribute('aria-current')]),
    suma: (/\d+ partes? · [\d.,]+ €/.exec(plano(p.id('po-por-emitir'))) || [null])[0],
    pestana: plano(p.pestana('facturar')).replace(/\D/g, ''),
    menu: menu.textContent,
    abierto: p.casilla() ? p.casilla().value : null,
  });
  return p;
}

test('SCRUM-1535c ⑥ · con el último precio, el parte sale de «Por valorar», suben los contadores y sigue abierto con su siguiente paso', async () => {
  const p = await oficina(null);
  assert.deepEqual([p.ve().porValorar, p.ve().pestana], [['21', '22'], '']);
  await p.pulsar(p.filas('po-lista')[0]);
  await p.guardar('50');
  assert.deepEqual(p.ve(), {
    porValorar: ['22'], sinFacturar: [['21', '50,00 €', 'true']], suma: '1 parte · 50,00 €', pestana: '1', menu: 'Partes por valorar · 1', abierto: '50',
  });
  assert.ok(p.boton('data-parte-emision'), '🔴 el parte abierto ha perdido «+ Nueva factura»');
  assert.equal(p.document.activeElement, p.boton('data-po-guardar'), '🔴 el foco se queda en un botón que ya no está');
});

test('SCRUM-1535c ⑦ · en «Sin facturar», la fila y la suma dicen el precio nuevo, sin perder la fila marcada ni el foco', async () => {
  const p = await oficina(33.33);
  await p.pulsar(p.pestana('facturar'));
  await p.pulsar(p.filas('po-por-emitir')[0]);
  p.casilla().value = '50';
  p.retener = [];
  p.boton('data-po-guardar').onclick();
  p.document.activeElement = p.filas('po-por-emitir')[0]; // mientras guarda, se vuelve a la lista con el teclado
  await respirar();
  assert.equal(p.filas('po-por-emitir').length, 1, '🔴 la lista desaparece mientras se relee');
  p.retener.splice(0).forEach((ya) => ya());
  await respirar();
  assert.deepEqual([p.ve().sinFacturar, p.ve().suma, p.ve().abierto], [[['21', '50,00 €', 'true']], '1 parte · 50,00 €', '50']);
  assert.equal(p.document.activeElement, p.filas('po-por-emitir')[0], '🔴 el foco no sigue en su fila');
});

test('SCRUM-1535c ⑧ · si el parte se facturó mientras tanto, deja de estar en las listas: al guardar y al emitir', async () => {
  const p = await oficina(null);
  await p.pulsar(p.filas('po-lista')[0]);
  p.guarda = () => { p.facturado = 21; };
  await p.guardar('50');
  assert.deepEqual([p.ve().porValorar, p.ve().menu], [['22'], 'Partes por valorar · 1'], '🔴 un parte facturado sigue por valorar');
  assert.equal(p.document.activeElement, p.boton('data-precios-cerrados'), '🔴 el aviso no recibe el foco');

  const q = await oficina(30);
  await q.pulsar(q.pestana('facturar'));
  await q.pulsar(q.filas('po-por-emitir')[0]);
  q.emite = () => { q.facturado = 21; };
  await q.pulsar(q.boton('data-parte-emision'));
  await q.pulsar(q.boton('data-parte-emision-emitir'));
  assert.deepEqual([q.ve().sinFacturar, q.ve().pestana], [[], ''], '🔴 un parte facturado sigue sin facturar');
});

test('SCRUM-1535c ⑨ · si las listas no se pueden releer, se dice en ellas y lo guardado sigue a la vista', async () => {
  const p = await oficina(null);
  await p.pulsar(p.filas('po-lista')[0]);
  p.roto = true;
  await p.guardar('50');
  const error = (cual) => todos(p.id(cual)).some((n) => `${n._html || ''}${n.textContent || ''}`.includes('No se han podido cargar los partes'));
  assert.deepEqual([error('po-lista'), error('po-por-emitir'), p.ve().porValorar], [true, true, []], '🔴 se quedan los datos de antes sin decirlo');
  assert.deepEqual([p.ve().abierto, p.ve().menu, error('po-detalle')], ['50', 'Partes por valorar', false], '🔴 se tapa un guardado que sí se hizo');
});
