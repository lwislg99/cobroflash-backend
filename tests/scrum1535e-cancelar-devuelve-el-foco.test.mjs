// SCRUM-1535e · «Cancelar» en «¿Emitir la factura de este parte?» devuelve el foco a «+ Nueva factura».
//
// El botón pulsado se esconde con su pregunta y el foco caía en la página: con teclado había que volver a empezar desde arriba.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/parteDetailView.js', de: '      boton.focus({ preventScroll: true }); //', a: '      //', cae: 'SCRUM-1535e · «Cancelar»' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: '      boton.hidden = false;\n      boton.focus({ preventScroll: true });', a: '      boton.focus({ preventScroll: true });\n      boton.hidden = false;', cae: 'SCRUM-1535e · «Cancelar»' },
];

/** Monta la pantalla, pulsa «+ Nueva factura» y «Cancelar», y dice quién pidió el foco y si se veía en ese momento. */
async function cancelarEn(vista, id) {
  const parte = {
    id: 21, jobId: 77, customerId: 5, numero: 'PT-2026-021', clienteNombre: 'Los Olivos', fecha: '2026-12-03T08:00:00.000Z', obra: 'Garaje', estado: 'firmado',
    tecnicos: [], lineas: [{ id: 'l1', bloque: 'mano_obra', unds: 1, descripcion: 'Revisión', precioUnitario: 10, tipoIva: 21, importe: 10 }],
    firmoElCliente: true, firmoElTecnico: true, puedeEditarContenido: { ok: false, motivo: 'firmado' }, puedeEditarPrecios: { ok: true, motivo: null }, invoiceId: null, sinValorar: false,
  };
  const job = {
    id: 77, status: 'en_curso', createdAt: '2026-12-01T09:00:00Z', titulo: 'Revisión', customer: { id: 5, name: 'Los Olivos' }, asignados: [], operario: null,
    albaranes: [], gastos: [], notes: '', quote: null, direccion: null, partes: [parte],
  };
  const escrituras = [];
  const di = (c) => ({ ok: true, status: 200, headers: { get: () => 'application/json' }, json: async () => c, text: async () => JSON.stringify(c) });
  const fetch = async (url, o = {}) => {
    if (String(o.method || 'GET').toUpperCase() !== 'GET') escrituras.push(String(url));
    if (/\/admin\/partes\/21$/.test(String(url))) return di(parte);
    if (/\/admin\/jobs\/77$/.test(String(url))) return di(job);
    return di(/team|gastos/.test(String(url)) ? [] : {});
  };
  const b = cargarDashboard(RAIZ, { red: { fetch, navigator: { userAgent: 'banco', language: 'es-ES', onLine: true, serviceWorker: { register: async () => ({}) } } } });
  b.ctx.window.appUserRole = 'admin';
  b.ctx.window.appDocumentoSuelto = 'factura';
  const focos = [];
  const crear = b.ctx.document.createElement;
  b.ctx.document.createElement = function (...a) {
    const n = crear.apply(this, a);
    n.focus = () => { focos.push([n.getAttribute('data-parte-emision'), n.hidden === true]); };
    return n;
  };
  const v = await pintarVista(b, vista, id);
  assert.equal(v.error, null, `🔴 la pantalla revienta: ${v.error && v.error.message}`);
  for (let i = 0; i < 40; i++) await new Promise((r) => setImmediate(r));
  const con = (attr) => todos(v.contenedor).find((n) => n.getAttribute && n.getAttribute(attr) === '21');
  assert.ok(con('data-parte-emision') && con('data-parte-emision-cancelar'), '🔴 CIEGO: no se ofrece «+ Nueva factura»');
  con('data-parte-emision').click();
  focos.length = 0;
  con('data-parte-emision-cancelar').click();
  return { focos, escrituras, cerrada: con('data-parte-emision-confirmar').hidden };
}

test('SCRUM-1535e · «Cancelar» devuelve el foco a «+ Nueva factura», ya visible, en la fila del trabajo y en la ficha del parte', async () => {
  const esperado = { focos: [['21', false]], escrituras: [], cerrada: true };
  assert.deepEqual(await cancelarEn('renderJobDetailView', 77), esperado, '🔴 en la fila del trabajo el foco se pierde');
  assert.deepEqual(await cancelarEn('renderParteDetailView', 21), esperado, '🔴 en la ficha del parte el foco se pierde');
});
