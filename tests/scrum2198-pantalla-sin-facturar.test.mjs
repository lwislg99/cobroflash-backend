// SCRUM-2198 (pieza a) · «SIN FACTURAR» EN LA PANTALLA DE LA OFICINA.
//
// La vista de verdad en el banco, pulsando. Lo que importa: la lista ABRE el parte y no emite nada; y quien no
// puede facturar —operario, facturas apagadas, modo desconocido— ve la pantalla como antes.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const respirar = async () => { for (let i = 0; i < 30; i++) await new Promise((r) => setImmediate(r)); };
// El banco no agrega `textContent`: se junta el de cada nodo.
const plano = (n) => todos(n).map((x) => x.textContent || '').join(' ').replace(/\s+/g, ' ').trim();
const responder = (status, cuerpo) => ({
  ok: status < 400, status, headers: { get: () => 'application/json' },
  json: async () => cuerpo, blob: async () => ({}), text: async () => JSON.stringify(cuerpo),
});
const fila = (id, total, extra = {}) => ({ id, numero: `PT-2026-0${id}`, clienteNombre: 'Los Olivos', obra: 'Garaje', firmadoDia: '2026-12-03', total, ...extra });
const DE_OFICINA = {
  id: 21, jobId: 79, customerId: 5, clienteNombre: 'Los Olivos', numero: 'PT-2026-021', fecha: '2026-12-03T08:00:00.000Z', obra: 'Garaje',
  referencia: null, tipo: null, tecnicos: [], notas: null, estado: 'firmado', firmadoAt: '2026-12-03T11:00:00.000Z', firmadoPorNombre: 'Ana',
  lineas: [{ id: 'l1', bloque: 'mano_obra', unds: 1, descripcion: 'Revisión', precioUnitario: 100, tipoIva: 21, importe: 100 }],
  sinValorar: false, totalBase: 100, invoiceId: null,
  puedeEditarContenido: { ok: false, motivo: 'firmado' }, puedeEditarPrecios: { ok: true, motivo: null },
};

async function montar({ sinFacturar = { partes: [fila(21, 121), fila(22, 0.1)], conPresupuesto: 0 }, status = 200, rol = 'admin', modo = 'factura' } = {}) {
  const pedidas = [];
  const respuesta = { sinFacturar, status };
  const fetch = async (url, o = {}) => {
    const u = String(url);
    pedidas.push(`${String(o.method || 'GET').toUpperCase()} ${u}`);
    if (/\/oficina\/pendientes$/.test(u)) return responder(200, { pendientes: [{ id: 13, numero: 'PT-2026-013', lineas: [{}] }], firmadosLeidos: 3 });
    if (/\/oficina\/pendientes\?vista=sin-facturar$/.test(u)) return responder(respuesta.status, respuesta.sinFacturar);
    if (/\/admin\/partes\/21\/oficina$/.test(u)) return responder(200, DE_OFICINA);
    return responder(200, {});
  };
  const banco = cargarDashboard(RAIZ, { red: { fetch, navigator: { userAgent: 'banco', language: 'es-ES', onLine: true, serviceWorker: { register: async () => ({}) } } } });
  banco.ctx.appUserRole = rol;
  banco.ctx.appDocumentoSuelto = modo;
  const v = await pintarVista(banco, 'renderPartesOficinaView');
  assert.equal(v.error, null, `🔴 la pantalla revienta: ${v.error && v.error.message}`);
  await respirar();
  const nodos = () => todos(v.contenedor);
  const porId = (id) => nodos().find((n) => n.id === id);
  const pestana = (clave) => nodos().find((n) => n.getAttribute && n.getAttribute('data-po-pestana') === clave);
  const filas = () => todos(porId('po-sin-facturar')).filter((n) => n.getAttribute && n.getAttribute('data-po-parte'));
  const pulsar = async (n) => { n.click(); await respirar(); };
  return { pedidas, respuesta, nodos, porId, pestana, filas, pulsar };
}

test('SCRUM-2198 · 🔴 la pestaña «Sin facturar» dice cuántos hay sin abrirla, y al abrirla enseña los partes y lo que suman', async () => {
  const p = await montar();
  assert.equal(plano(p.pestana('facturar')).replace(/ /g, ''), 'Sinfacturar2');
  assert.equal(p.porId('po-sin-facturar').hidden, true, '🔴 la pantalla ya no abre por «Por valorar»');
  await p.pulsar(p.pestana('facturar'));
  assert.deepEqual([p.porId('po-lista').hidden, p.porId('po-sin-facturar').hidden], [true, false]);
  assert.equal(plano(p.porId('po-cabecera').children[0]), 'Partes sin facturar');
  assert.match(plano(p.porId('po-sin-facturar')), /2 partes · 121,10 € sin IVA/);
  const [primera] = p.filas();
  assert.equal(primera.tagName, 'BUTTON', '🔴 la fila no se abre con teclado');
  assert.match(plano(primera), /PT-2026-021.*Los Olivos · Garaje.*Firmado el 03\/12\/2026.*121,00 €/);
  await p.pulsar(p.pestana('valorar'));
  assert.equal(plano(p.porId('po-cabecera').children[0]), 'Partes por valorar');
  assert.deepEqual([p.porId('po-lista').hidden, p.porId('po-sin-facturar').hidden], [false, true]);
});

test('SCRUM-2198 · 🔴 pulsar una fila ABRE ese parte y no escribe nada; la factura, con el botón que el parte ya lleva', async () => {
  const p = await montar();
  await p.pulsar(p.pestana('facturar'));
  const botonesDeLaLista = todos(p.porId('po-sin-facturar')).filter((n) => n.tagName === 'BUTTON');
  assert.equal(botonesDeLaLista.length, p.filas().length, '🔴 la lista lleva algún botón que no es una fila');
  await p.pulsar(p.filas()[0]);
  assert.ok(p.pedidas.includes('GET /admin/partes/21/oficina'), `🔴 no abre el parte: ${p.pedidas.join(' | ')}`);
  assert.deepEqual(p.pedidas.filter((x) => !x.startsWith('GET ')), [], '🔴 abrir la fila escribe');
  assert.deepEqual(p.filas().map((f) => f.getAttribute('aria-current')), ['true', null]);
  const emitir = todos(p.porId('po-detalle')).find((n) => n.getAttribute && n.getAttribute('data-parte-emision'));
  assert.ok(emitir, '🔴 el parte abierto no lleva «+ Nueva factura»');
});

test('SCRUM-2198 · 🔴 operario, facturas apagadas o modo desconocido: ni pestañas ni petición', async () => {
  for (const caso of [{ rol: 'tecnico' }, { modo: 'no' }, { modo: null }]) {
    const p = await montar(caso);
    assert.equal(p.pestana('facturar'), undefined, `🔴 ${JSON.stringify(caso)}: sale la pestaña`);
    assert.equal(p.pedidas.some((x) => x.includes('sin-facturar')), false, `🔴 ${JSON.stringify(caso)}: la pide`);
    assert.match(plano(p.porId('po-lista')), /PT-2026-013/, '🔴 y la lista de siempre se ha perdido');
  }
});

test('SCRUM-2198 · 🔴 los de trabajos con presupuesto se dicen, también con la lista vacía', async () => {
  const uno = await montar({ sinFacturar: { partes: [], conPresupuesto: 1 } });
  await uno.pulsar(uno.pestana('facturar'));
  assert.match(plano(uno.porId('po-sin-facturar')), /No te queda ningún parte por facturar\..*Hay 1 parte más de un trabajo con presupuesto\. Míralo en el trabajo\./);
  const tres = await montar({ sinFacturar: { partes: [fila(21, 121)], conPresupuesto: 3 } });
  await tres.pulsar(tres.pestana('facturar'));
  assert.match(plano(tres.porId('po-sin-facturar')), /Hay 3 partes más de trabajos con presupuesto\. Míralos en cada trabajo\./);
});

test('SCRUM-2198 · 🔴 si no se puede leer se dice, nunca «no te queda ninguno»; y al volver a entrar se pide otra vez', async () => {
  for (const roto of [{ status: 500, sinFacturar: { error: 'internal_error' } }, { sinFacturar: { otra: 'forma' } }]) {
    const p = await montar(roto);
    await p.pulsar(p.pestana('facturar'));
    const t = plano(p.porId('po-sin-facturar'));
    assert.match(t, /No se han podido cargar los partes/);
    assert.doesNotMatch(t, /No te queda/);
    p.respuesta.status = 200;
    p.respuesta.sinFacturar = { partes: [fila(21, 121)], conPresupuesto: 0 };
    await p.pulsar(p.pestana('valorar'));
    await p.pulsar(p.pestana('facturar'));
    assert.equal(p.filas().length, 1, '🔴 la lista no se vuelve a pedir');
  }
});

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/parteOficinaView.js', de: "window.appUserRole === 'admin' && window.appDocumentoSuelto === 'factura'", a: "window.appDocumentoSuelto === 'factura'", cae: 'SCRUM-2198 · 🔴 operario, facturas apagadas o modo desconocido: ni pestañas ni petición' },
  { fichero: 'public/dashboard/js/parteOficinaView.js', de: "&& window.appDocumentoSuelto === 'factura';", a: "&& window.appDocumentoSuelto !== 'no';", cae: 'SCRUM-2198 · 🔴 operario, facturas apagadas o modo desconocido: ni pestañas ni petición' },
  { fichero: 'public/dashboard/js/parteOficinaView.js', de: "contador.textContent = n ? String(n) : '';", a: '', cae: 'SCRUM-2198 · 🔴 la pestaña «Sin facturar» dice cuántos hay sin abrirla, y al abrirla enseña los partes y lo que suman' },
  { fichero: 'public/dashboard/js/parteOficinaView.js', de: "fila.addEventListener('click', function () { alAbrir(p.id); });", a: "fila.addEventListener('click', function () { apiRequest('/admin/partes/' + p.id + '/facturar', { method: 'POST' }); });", cae: 'SCRUM-2198 · 🔴 pulsar una fila ABRE ese parte y no escribe nada; la factura, con el botón que el parte ya lleva' },
  { fichero: 'public/dashboard/js/parteOficinaView.js', de: 'if (datos.conPresupuesto > 0)', a: 'if (partes.length && datos.conPresupuesto > 0)', cae: 'SCRUM-2198 · 🔴 los de trabajos con presupuesto se dicen, también con la lista vacía' },
  { fichero: 'public/dashboard/js/parteOficinaView.js', de: "if (clave === 'facturar') cargar();", a: '', cae: 'SCRUM-2198 · 🔴 si no se puede leer se dice, nunca «no te queda ninguno»; y al volver a entrar se pide otra vez' },
];
