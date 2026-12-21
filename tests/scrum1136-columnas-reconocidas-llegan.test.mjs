// SCRUM-1136 · UNA COLUMNA QUE EL SERVIDOR RECONOCE NO SE PIERDE POR EL CAMINO.
//
// El defecto no era «el desplegable es corto»: era PÉRDIDA SILENCIOSA DE DATOS. El servidor
// reconocía NIF, MOVIL, ETIQUETAS… y la pantalla sólo tenía opción para cuatro campos, así que el
// `<select>` de esas columnas se quedaba en «— dejar fuera —», el aviso de columna desconocida no
// salía —porque sí se había reconocido— y el cliente se creaba SIN esos datos. Nada decía nada.
//
// Por eso el juez mide el VIAJE entero y su EFECTO, no las opciones:
//   CSV → el motor REAL de `dist` (lo que contesta /import/analizar) → la pantalla REAL
//   (`importadorVistaPrevia.js` en el banco de vistas) → el cuerpo que manda a /import/ejecutar →
//   `ejecutarImportacion` de `dist` → ¿qué cliente se crea?
//
// SCRUM-1962 (10-dic-2026, S3) · CAMBIÓ LA PANTALLA, NO LA PREGUNTA (regla 41). Hasta hoy este viaje
// pasaba por el modal viejo (`csvImport.js`), /import/preparar, /import y `importarClientes`. SCRUM-1955
// retiró las dos rutas y el modal se queda sin quien lo abra (`openImportCsvModal` no tiene llamador):
// el test medía un camino que ya no usa nadie, y caía en cuanto el banco dejaba de cargar el modal
// (medido el 10-dic-2026: 3 de 5 casos rojos al quitar la carga). Ahora mide el camino que usa el profesional, con la
// misma vara: cada campo que el motor reconoce LLEGA al cliente creado. La población deja de ser
// `CAMPOS_CLIENTE` (el servicio viejo) y pasa a ser `ROLES` del motor. El registro del 28-sep no se
// borra: docs/master/SCRUM-1136.md, y el cambio en docs/master/SCRUM-1962.md.
//
// Lo que el banco NO ve, declarado: el mini-DOM guarda `select.value` aunque esa opción no esté pintada
// (el navegador lo dejaría en ''). Por eso el tercer caso exige que CADA desplegable pintado ofrezca
// cada rol: es lo que hace que el `value` que lee `leerMapeo` exista de verdad en un navegador.
//
// 🔴 Datos 100 % sintéticos: nombres y correos inventados, NIF calculado, teléfonos de los fixtures de
// SCRUM-1905b.

import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { cargarDashboard } from './_banco-vistas.mjs';
import { vigilarRed } from './_red-en-calma.mjs';
import { constaAprobado } from './_microcopy-aprobada.mjs';
import * as M from '../dist/modules/system/domain/importadorClientes/motor.js';
import { ejecutarImportacion } from '../dist/modules/system/domain/importadorClientes/ejecutar.js';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// SCRUM-2124b · hasta que la red esté en calma, no 30 ms fijos (`_red-en-calma.mjs`).
const vuelo = vigilarRed();
const espera = () => vuelo.enCalma();
const huellaDe = (b64) => createHash('sha256').update(Buffer.from(b64, 'base64')).digest('hex');
const digitos = (t) => String(t ?? '').replace(/\D/g, '');

/** Cada una imita el defecto de 1136 en la pantalla nueva, y tumba el caso que nombra. */
export const MUTACIONES_QUE_ME_TUMBAN = [
  { // La pantalla guarda la propuesta del motor dejando FUERA el NIF: se pierde sin avisar.
    fichero: 'public/dashboard/js/importadorVistaPrevia.js',
    de: 'est.mapeo = { filaCabecera: d.mapeo.filaCabecera, columnas: d.mapeo.columnas.slice() };',
    a: "est.mapeo = { filaCabecera: d.mapeo.filaCabecera, columnas: d.mapeo.columnas.map(function (r) { return r === 'nif' ? 'ignorar' : r; }) };",
    cae: 'SCRUM-1136 · 🔴 el NIF y el móvil de un CSV LLEGAN al cliente creado (antes se perdían en silencio)' },
  { // Al releer los desplegables, una columna reconocida se queda fuera (el 1136 original, en la pantalla nueva).
    fichero: 'public/dashboard/js/importadorVistaPrevia.js',
    de: "columnas[Number(sel.getAttribute('data-col'))] = sel.value;",
    a: "columnas[Number(sel.getAttribute('data-col'))] = sel.value === 'notas' ? 'ignorar' : sel.value;",
    cae: 'SCRUM-1136 · cada rol que el motor reconoce llega a su sitio, también tras releer los desplegables' },
  { // El desplegable no ofrece un rol del motor: en un navegador esa columna se leería como ''.
    fichero: 'public/dashboard/js/importadorVistaPrevia.js',
    de: "'direccion', 'cp', 'ciudad', 'provincia', 'notas'];",
    a: "'direccion', 'cp', 'ciudad', 'notas'];",
    cae: 'SCRUM-1136 · cada desplegable ofrece EXACTAMENTE los roles del motor, con los rótulos firmados' },
];

/** El servidor de las dos rutas, emulado con las MISMAS funciones del motor que llama la ruta. */
function servidor() {
  const peticiones = [];
  const creados = [];
  const tx = {
    $executeRaw: async () => 1,
    merchant: { update: async () => ({ nextCustomerNumber: creados.length + 2 }) },
    customer: {
      findFirst: async () => null,
      create: async ({ data }) => { creados.push(data); return { id: creados.length }; },
    },
  };
  const db = { $transaction: async (fn) => fn(tx) };
  async function responder(url, opts) {
    const cuerpo = opts && opts.body ? JSON.parse(opts.body) : {};
    const ruta = String(url).replace(/^.*\/admin\/customers/, '');
    peticiones.push({ ruta, cuerpo });
    if (ruta === '/import/analizar') {
      const tabla = await M.leerFichero(Buffer.from(cuerpo.fichero, 'base64'), cuerpo.codificacion);
      const plan = cuerpo.mapeo ? M.planConMapeo(tabla, cuerpo.mapeo, cuerpo.excluidas ?? []) : await M.analizar(tabla, {});
      return { status: 200, body: { ok: true, huella: huellaDe(cuerpo.fichero), codificacion: tabla.codificacion, ...plan } };
    }
    if (ruta === '/import/ejecutar') {
      if (cuerpo.huella !== huellaDe(cuerpo.fichero)) return { status: 409, body: { error: 'fichero_distinto' } };
      const tabla = await M.leerFichero(Buffer.from(cuerpo.fichero, 'base64'), cuerpo.codificacion);
      if (!M.mapeoValido(tabla, cuerpo.mapeo)) return { status: 400, body: { error: 'mapeo_no_valido' } };
      const plan = M.planConMapeo(tabla, cuerpo.mapeo, cuerpo.excluidas ?? []);
      return { status: 200, body: { ok: true, ...(await ejecutarImportacion(7, plan, db)) } };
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
  return { peticiones, creados, red: { fetch: vuelo.vigilar(fetch) } };
}

/**
 * Pasa `csv` por la pantalla real y devuelve lo que el SERVIDOR creó con lo que la pantalla mandó.
 * `releer`: antes de importar se dispara `change` en el primer desplegable SIN cambiarlo, como quien
 * toca una columna y la deja; la pantalla vuelve a leer TODOS los desplegables (`leerMapeo`).
 */
async function importarPorLaPantalla(csv, { releer = false } = {}) {
  const srv = servidor();
  const banco = cargarDashboard(RAIZ, { red: srv.red, rol: 'admin' });
  assert.deepEqual(banco.fallos, [], 'un script del panel no cargó: nada de lo de abajo mediría');
  const { ctx } = banco;
  assert.equal(typeof ctx.abrirImportadorVistaPrevia, 'function', '🔴 CIEGO: no existe window.abrirImportadorVistaPrevia');
  ctx.abrirImportadorVistaPrevia();
  const body = ctx.document.body;
  body.querySelector('#imp-pegar').value = csv;
  await body.querySelector('#imp-seguir').onclick();
  await espera();

  const selects = body.querySelectorAll('.imp-rol');
  const columnas = csv.split('\n')[0].split(';').length;
  assert.equal(selects.length, columnas, `🔴 CIEGO: ${selects.length} desplegables pintados y el CSV tiene ${columnas} columnas`);
  if (releer) {
    await selects[0].disparar('change');
    await espera();
    assert.ok(srv.peticiones.some((p) => p.ruta === '/import/analizar' && p.cuerpo.mapeo),
      '🔴 CIEGO: el `change` no hizo releer los desplegables (no hubo /analizar con mapeo)');
  }

  const boton = body.querySelector('#imp-importar');
  assert.ok(boton, '🔴 CIEGO: no hay botón de importar');
  assert.equal(boton.disabled, false, `🔴 CIEGO: el botón de importar está desactivado («${boton.textContent}»)`);
  await boton.onclick();
  await espera();
  const envio = srv.peticiones.find((p) => p.ruta === '/import/ejecutar');
  assert.ok(envio && envio.cuerpo, '🔴 CIEGO: la pantalla no mandó /import/ejecutar');
  return {
    creados: srv.creados, mapeo: envio.cuerpo.mapeo,
    opciones: selects.map((s) => s.hijos.filter((h) => h.tagName === 'OPTION')
      .map((o) => ({ value: o.getAttribute('value'), texto: o._texto }))),
  };
}

const NIF = '12345678Z'; // 12345678 mod 23 = 14 → Z
const CSV_CARTERA = 'NOMBRE;TELEFONO;NIF;MOVIL;EMAIL\n'
  + `Ana Prueba 1136;911 22 33 44;${NIF};622 33 44 55;ana1136@example.test\n`;

test('SCRUM-1136 · 🔴 el NIF y el móvil de un CSV LLEGAN al cliente creado (antes se perdían en silencio)', async () => {
  const { creados, mapeo } = await importarPorLaPantalla(CSV_CARTERA);
  assert.equal(creados.length, 1, `🔴 CIEGO: no se creó el cliente · mapeo mandado: ${JSON.stringify(mapeo)}`);
  const c = creados[0];
  // Suelo: lo que ya llegaba antes sigue llegando. Si esto cae, el banco no está midiendo.
  assert.equal(c.name, 'Ana Prueba 1136');
  assert.equal(c.email, 'ana1136@example.test');
  // Lo que se perdía.
  assert.equal(c.taxId, NIF, `🔴 el NIF se perdió por el camino · mapeo mandado: ${JSON.stringify(mapeo)}`);
  assert.ok(digitos(c.mobile).endsWith('622334455'), `🔴 el móvil se perdió por el camino · mapeo mandado: ${JSON.stringify(mapeo)}`);
  assert.ok(digitos(c.phone).endsWith('911223344'), `🔴 el teléfono fijo se perdió por el camino · mapeo mandado: ${JSON.stringify(mapeo)}`);
});

// Una columna por rol, con la cabecera que escribiría un fontanero, y el campo del cliente donde
// tiene que acabar. La población es `ROLES` del motor entero (lo comprueba el primer assert).
const POR_ROL = {
  nombre: { cabecera: 'NOMBRE', valor: 'Bea', campo: 'name' },
  apellidos: { cabecera: 'APELLIDOS', valor: 'Prueba Mil', campo: 'name' },
  telefono: { cabecera: 'TELEFONO', valor: '911 22 33 44', campo: 'phone' },
  correo: { cabecera: 'EMAIL', valor: 'bea1136@example.test', campo: 'email' },
  contacto: { cabecera: 'CONTACTO', valor: '622 33 44 55', campo: 'mobile' },
  nif: { cabecera: 'NIF', valor: NIF, campo: 'taxId' },
  direccion: { cabecera: 'DIRECCION', valor: 'Calle Mayor 3', campo: 'billingAddress' },
  cp: { cabecera: 'CP', valor: '28801', campo: 'billingPostalCode' },
  ciudad: { cabecera: 'POBLACION', valor: 'Alcalá', campo: 'billingCity' },
  provincia: { cabecera: 'PROVINCIA', valor: 'Madrid', campo: 'billingProvince' },
  notas: { cabecera: 'NOTAS', valor: 'nota 1136', campo: 'notes' },
};
const ROLES_CON_DATO = Object.keys(POR_ROL);
const CSV_TODOS = ROLES_CON_DATO.map((r) => POR_ROL[r].cabecera).join(';') + '\n'
  + ROLES_CON_DATO.map((r) => POR_ROL[r].valor).join(';') + '\n';

function comprobarQueLlegaron(creados, mapeo) {
  assert.deepEqual(mapeo.columnas, ROLES_CON_DATO,
    `🔴 la pantalla no mandó cada columna con el rol que el motor reconoció: ${JSON.stringify(mapeo)}`);
  assert.equal(creados.length, 1, `🔴 no se creó el cliente · mapeo mandado: ${JSON.stringify(mapeo)}`);
  const c = creados[0];
  assert.equal(c.name, 'Bea Prueba Mil', '🔴 nombre y apellidos no llegaron juntos al nombre');
  for (const rol of ['correo', 'nif', 'direccion', 'cp', 'ciudad', 'provincia', 'notas']) {
    const { campo, valor } = POR_ROL[rol];
    assert.equal(c[campo], valor, `🔴 la columna «${rol}» no llegó a ${campo} como venía en el CSV`);
  }
  for (const rol of ['telefono', 'contacto']) {
    const { campo, valor } = POR_ROL[rol];
    assert.ok(digitos(c[campo]).endsWith(digitos(valor)), `🔴 la columna «${rol}» no llegó a ${campo}: ${JSON.stringify(c[campo])}`);
  }
}

test('SCRUM-1136 · cada rol que el motor reconoce llega a su sitio en el cliente creado', async () => {
  assert.deepEqual([...ROLES_CON_DATO].sort(), M.ROLES.filter((r) => r !== 'ignorar').sort(),
    '🔴 el motor reconoce otros roles que los de este caso: actualízalo, no lo recortes');
  const { creados, mapeo } = await importarPorLaPantalla(CSV_TODOS);
  comprobarQueLlegaron(creados, mapeo);
});

test('SCRUM-1136 · cada rol que el motor reconoce llega a su sitio, también tras releer los desplegables', async () => {
  const { creados, mapeo } = await importarPorLaPantalla(CSV_TODOS, { releer: true });
  comprobarQueLlegaron(creados, mapeo);
});

test('SCRUM-1136 · cada desplegable ofrece EXACTAMENTE los roles del motor, con los rótulos firmados', async () => {
  const { opciones } = await importarPorLaPantalla(CSV_CARTERA);
  assert.ok(opciones.length >= 5, `🔴 CIEGO: sólo ${opciones.length} desplegables`);
  for (const ops of opciones) {
    assert.equal(ops[0].value, 'ignorar', 'la primera opción sigue siendo «dejar fuera»');
    assert.deepEqual(ops.map((o) => o.value).sort(), [...M.ROLES].sort(),
      '🔴 un desplegable no ofrece todos los roles del motor: en un navegador esa columna se leería vacía');
  }
  for (const { texto } of opciones[0]) {
    assert.notDeepEqual(constaAprobado(texto), [], `🔴 el rótulo «${texto}» no consta aprobado en docs/microcopy/ (regla 30/39)`);
  }
});

test('SCRUM-1136 · CONTROL NEGATIVO: un rótulo parecido al firmado NO consta aprobado', () => {
  assert.deepEqual(constaAprobado('País (código ej. ES)'), []);
  assert.deepEqual(constaAprobado('NIF o CIF'), []);
  assert.deepEqual(constaAprobado('Codigo postal'), []);
});
