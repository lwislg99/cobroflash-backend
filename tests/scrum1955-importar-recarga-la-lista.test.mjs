// SCRUM-1955 · Al terminar de importar, la lista de Clientes se RECARGA.
//
// La vista previa del importador (S2, `importadorVistaPrevia.js`) llama a `window.loadCustomers()`
// al acabar `/import/ejecutar`, y el modal viejo (`csvImport.js`, retirado en este ticket) hacía lo
// mismo. Medido el 4-dic-2026: `loadCustomers` vivía DENTRO del cierre de `renderCustomersView`
// (`customersView.js`) y nadie lo colgaba de `window`, así que la condición `typeof … === 'function'`
// salía falsa EN SILENCIO y la lista se quedaba sin los clientes recién importados hasta recargar.
//
// Se mide en el banco de vistas, con el panel ENTERO cargado, la lista pintada por su propia vista y
// el servidor emulado con el motor REAL de `dist` (como `scrum1905b-vista-previa-importador`): lo que
// se cuenta son las peticiones de la LISTA que salen DESPUÉS del ejecutar.

import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { cargarDashboard } from './_banco-vistas.mjs';
import { vigilarRed } from './_red-en-calma.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// SCRUM-2124b · hasta que la red esté en calma, no 30 ms fijos (`_red-en-calma.mjs`).
const vuelo = vigilarRed();
const espera = () => vuelo.enCalma();

/** Cada una imita el defecto y tumba el caso que nombra. */
export const MUTACIONES_QUE_ME_TUMBAN = [
  { // La lista no se cuelga de `window`: la vista previa no tiene a quién llamar.
    fichero: 'public/dashboard/js/customersView.js', de: '  window.loadCustomers = loadCustomers;\n', a: '',
    cae: 'SCRUM-1955 · al terminar de importar con la vista previa, la lista de Clientes se vuelve a pedir' },
];

const M = await import('../dist/modules/system/domain/importadorClientes/motor.js');
const E = await import('../dist/modules/system/domain/importadorClientes/ejecutar.js');

const huellaDe = (b64) => createHash('sha256').update(Buffer.from(b64, 'base64')).digest('hex');

/** Un banco de clientes en memoria con la forma que `ejecutarImportacion` usa (el de scrum1905b). */
function bancoFalso() {
  const clientes = [];
  let n = 1;
  const tx = {
    $executeRaw: async () => 1,
    merchant: { update: async () => ({ nextCustomerNumber: ++n }) },
    customer: {
      findFirst: async () => null,
      create: async ({ data }) => { const c = { id: clientes.length + 1, ...data }; clientes.push(c); return { id: c.id }; },
    },
  };
  return { $transaction: async (fn) => fn(tx), clientes };
}

/** El servidor: las dos rutas del importador con el motor real; todo lo demás, una lista vacía. */
function servidor() {
  const peticiones = [];
  const db = bancoFalso();
  async function responder(url, opts) {
    const metodo = (opts && opts.method) || 'GET';
    const u = String(url);
    const cuerpo = opts && opts.body ? JSON.parse(opts.body) : {};
    const ruta = u.replace(/^.*\/admin\/customers/, '');
    peticiones.push({ metodo, url: u, ruta, lista: metodo === 'GET' && /\/admin\/customers(\?|$)/.test(u) });
    if (ruta === '/import/analizar') {
      const tabla = await M.leerFichero(Buffer.from(cuerpo.fichero, 'base64'), cuerpo.codificacion);
      const plan = cuerpo.mapeo ? M.planConMapeo(tabla, cuerpo.mapeo, cuerpo.excluidas ?? []) : await M.analizar(tabla, {});
      return { status: 200, body: { ok: true, huella: huellaDe(cuerpo.fichero), codificacion: tabla.codificacion, ...plan } };
    }
    if (ruta === '/import/ejecutar') {
      if (cuerpo.huella !== huellaDe(cuerpo.fichero)) return { status: 409, body: { error: 'fichero_distinto' } };
      const tabla = await M.leerFichero(Buffer.from(cuerpo.fichero, 'base64'), cuerpo.codificacion);
      const plan = M.planConMapeo(tabla, cuerpo.mapeo, cuerpo.excluidas ?? []);
      return { status: 200, body: { ok: true, ...(await E.ejecutarImportacion(7, plan, db)) } };
    }
    return { status: 200, body: [] };
  }
  const fetch = async (url, opts) => {
    const r = await responder(url, opts);
    return {
      ok: r.status < 400, status: r.status, statusText: String(r.status),
      headers: { get: () => 'application/json' },
      json: async () => r.body, text: async () => JSON.stringify(r.body), blob: async () => ({}),
    };
  };
  return { peticiones, db, red: { fetch: vuelo.vigilar(fetch) } };
}

const CSV = 'Nombre;Email\nAna Prueba Importada;ana.prueba@example.test';

test('SCRUM-1955 · al terminar de importar con la vista previa, la lista de Clientes se vuelve a pedir', async () => {
  const srv = servidor();
  const banco = cargarDashboard(RAIZ, { red: srv.red, rol: 'admin' });
  assert.deepEqual(banco.fallos, [], 'un script del panel no cargó: nada de lo de abajo mediría');
  const { ctx } = banco;
  assert.equal(typeof ctx.renderCustomersView, 'function', '🔴 CIEGO: no existe renderCustomersView');
  assert.equal(typeof ctx.abrirImportadorVistaPrevia, 'function', '🔴 CIEGO: no existe abrirImportadorVistaPrevia');

  // La lista, pintada por su vista. CONTROL POSITIVO: el instrumento VE la petición de la lista
  // (la carga inicial); sin él, un «0 después» no distinguiría «no recarga» de «no sé contar».
  const contenedor = ctx.document.createElement('div');
  ctx.document.body.appendChild(contenedor);
  ctx.renderCustomersView(contenedor);
  await espera();
  const iniciales = srv.peticiones.filter((p) => p.lista).length;
  assert.ok(iniciales >= 1, `🔴 CIEGO: la carga inicial de la lista no se vio (peticiones: ${srv.peticiones.map((p) => p.url).join(', ')})`);

  // La vista previa: pegar, ver el plan del motor, importar.
  ctx.abrirImportadorVistaPrevia();
  const body = ctx.document.body;
  body.querySelector('#imp-pegar').value = CSV;
  await body.querySelector('#imp-seguir').onclick();
  await espera();
  const btn = body.querySelector('#imp-importar');
  assert.ok(btn, '🔴 CIEGO: la vista previa no pintó el botón de importar');
  assert.equal(btn.disabled, false, `🔴 CIEGO: el fichero de prueba no tiene nada que importar («${btn.textContent}»)`);

  const antes = srv.peticiones.length;
  await btn.onclick();
  await espera();
  const despues = srv.peticiones.slice(antes);
  const ejecutar = despues.findIndex((p) => p.ruta === '/import/ejecutar');
  assert.ok(ejecutar >= 0, '🔴 CIEGO: no se llamó a /import/ejecutar');
  assert.equal(srv.db.clientes.length, 1, '🔴 CIEGO: el motor no creó el cliente del fichero');
  assert.ok(body.querySelector('#imp-recuento-final'), '🔴 CIEGO: no se pintó el resultado de la importación');

  const recargas = despues.slice(ejecutar + 1).filter((p) => p.lista);
  assert.ok(recargas.length >= 1,
    '🔴 la importación terminó y la lista de Clientes NO se volvió a pedir: `window.loadCustomers` no existe ' +
    `(peticiones tras ejecutar: ${despues.slice(ejecutar + 1).map((p) => `${p.metodo} ${p.url}`).join(', ') || 'ninguna'})`);
});
