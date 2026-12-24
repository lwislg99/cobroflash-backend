// tests/scrum1956u-nif-a-mano.test.mjs — SCRUM-1956u · EL NIF QUE NO VALE SE ESCRIBE A MANO O SE ACEPTA LA SUGERENCIA
//
// Hasta aquí la vista previa solo avisaba. Lo que se fija: el servidor vuelve a validar lo que llega, la sugerencia no
// se aplica sola, una fila corregida no cambia NINGUNA otra, y una corrección vieja no cae en otra fila ni en otro fichero.
// Motor REAL de `dist/`, rutas por HTTP contra la app entera (base doblada) y la pantalla REAL en el banco de vistas.
//
// 🔴 FIXTURES 100 % SINTÉTICOS: nombres y NIF inventados; teléfonos del rango reservado.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { montarAppReal, bancoDePrisma, sesionesDe } from './_banco-camino-real.mjs';
import { cargarDashboard } from './_banco-vistas.mjs';
import { vigilarRed } from './_red-en-calma.mjs';
import { aprobacionesDeMicrocopy } from './_microcopy-aprobada.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const VISTA = 'public/dashboard/js/importadorVistaPrevia.js';
const FICHA = 'docs/microcopy/2026-12-24-SCRUM-1956-nif-a-mano.md';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/system/domain/importadorClientes/motor.ts', de: '(escrito === undefined ? null : nifDe(escrito))', a: '(escrito ?? null)',
    cae: 'SCRUM-1956u · motor: lo escrito se valida otra vez, y si no vale la fila sigue sin NIF' },
  { fichero: 'src/modules/system/domain/importadorClientes/motor.ts', de: "if (claves.some((k) => (dueno.get(k) ?? fila) !== fila)) {", a: 'if (false) {',
    cae: 'SCRUM-1956u · motor: con el NIF de otra fila cede la corregida, y la otra no cambia' },
  { fichero: 'src/modules/system/domain/importadorClientes/motor.ts', de: 'porFila.delete(n.fila); // la fila va donde su ÚLTIMA corrección', a: '',
    cae: 'SCRUM-1956u · motor: entre dos corregidas cede la última que se corrigió' },
  { fichero: 'src/modules/system/domain/importadorClientes/motor.ts', de: "if (celda === '' || celda !== de || vistas.has(`${fila}:${columna}`)) continue;", a: "if (celda === '' || vistas.has(`${fila}:${columna}`)) continue;",
    cae: 'SCRUM-1956u · motor: una corrección de otra celda, de otra columna o de otro fichero no se aplica' },
  { fichero: 'src/modules/system/domain/importadorClientes/motor.ts', de: ' || vistas.has(`${fila}:${columna}`)) continue;', a: ') continue;',
    cae: 'SCRUM-1956u · motor: filas que no existen, repetidas o sin forma se ignoran sin romper' },
  { fichero: 'src/modules/system/domain/importadorClientes/motor.ts', de: 'nifs.length > MAX_NIFS_A_MANO)) return false;', a: 'false)) return false;',
    cae: 'SCRUM-1956u · rutas: tope de cantidad y de largo' },
  { fichero: 'src/modules/system/domain/importadorClientes/motor.ts', de: "nif: nif.length > MAX_LARGO_NIF ? '' : nif", a: 'nif',
    cae: 'SCRUM-1956u · rutas: tope de cantidad y de largo' },
  { fichero: 'src/core/validation/nifEspanol.ts', de: 'if (buenos.length !== 1) return null;', a: 'if (buenos.length < 1) return null;',
    cae: 'SCRUM-1956u · la sugerencia sale solo si el número manda una única respuesta' },
  { fichero: 'src/core/validation/nifEspanol.ts', de: 'if (/^(\\d)\\1*$/.test(cifras)) return null;', a: '',
    cae: 'SCRUM-1956u · la sugerencia sale solo si el número manda una única respuesta' },
  { fichero: 'src/modules/system/app/routes/customersAdmin.routes.ts', de: "      const plan = planConMapeo(tabla, { filaCabecera: mapeo.filaCabecera ?? null, columnas: mapeo.columnas, nifs: mapeo.nifs }, excluidas);\n      return",
    a: "      const plan = planConMapeo(tabla, { filaCabecera: mapeo.filaCabecera ?? null, columnas: mapeo.columnas }, excluidas);\n      return",
    cae: 'SCRUM-1956u · rutas: analizar lo enseña, ejecutar lo guarda en el negocio de la sesión' },
  { fichero: 'src/modules/system/app/routes/customersAdmin.routes.ts', de: "    const plan = planConMapeo(tabla, { filaCabecera: mapeo.filaCabecera ?? null, columnas: mapeo.columnas, nifs: mapeo.nifs }, excluidas);\n    const r",
    a: "    const plan = planConMapeo(tabla, { filaCabecera: mapeo.filaCabecera ?? null, columnas: mapeo.columnas }, excluidas);\n    const r",
    cae: 'SCRUM-1956u · rutas: analizar lo enseña, ejecutar lo guarda en el negocio de la sesión' },
  { fichero: 'public/dashboard/js/importadorVistaPrevia.js', de: 'else { est.nifs = []; est.borradores = {}; }', a: '',
    cae: 'SCRUM-1956u · pantalla: cambiar de columna o de fichero no arrastra la corrección' },
  { fichero: 'public/dashboard/js/importadorVistaPrevia.js', de: 'const valor = est.borradores[k] !== undefined ? est.borradores[k] : guardado;', a: 'const valor = guardado;',
    cae: 'SCRUM-1956u · pantalla: guardar una fila no borra lo que se está escribiendo en otra' },
  { fichero: 'public/dashboard/js/importadorVistaPrevia.js', de: "rotulo + ' imp-num-' + caja.getAttribute('data-fila')", a: 'rotulo',
    cae: 'SCRUM-1956u · pantalla: el campo y los botones dicen de qué fila son' },
];

const requerir = createRequire(import.meta.url);
const app = await montarAppReal();
after(() => app.cerrar());
const M = requerir('../dist/modules/system/domain/importadorClientes/motor.js');
const { sugerirNif } = requerir('../dist/core/validation/nifEspanol.js');
const vuelo = vigilarRed();

// 12345678 → Z · 23456789 → D · 34567890 → V.
const CSV = [
  'Nombre;Móvil;NIF',
  'Ana Reservada;34000550101;12345678A', // 2 · letra mala
  'Luis Reservado;34000550102;23456789D', // 3 · bien
  'Eva Reservada;34000550103;34567890A', // 4 · letra mala
  'Solo Nif;;12345678B', // 5 · sin otra llave: rechazada
  'Pepe Reservado;34000550104;no tiene', // 6 · sin forma de NIF
].join('\n');
const COLS = ['nombre', 'telefono', 'nif'];
const tablaDe = (csv = CSV) => M.leerFichero(Buffer.from(csv, 'utf8'), 'utf-8');
const plan = async (nifs, { csv = CSV, columnas = COLS } = {}) =>
  M.planConMapeo(await tablaDe(csv), { filaCabecera: 1, columnas, ...(nifs === undefined ? {} : { nifs }) });
const nif = (fila, de, bueno, columna = 2) => ({ fila, columna, de, nif: bueno });
const fila = (p, n) => p.filas[n - 1];
const sin = (p, ...fuera) => p.filas.filter((f) => !fuera.includes(f.fila));

test('SCRUM-1956u · la sugerencia sale solo si el número manda una única respuesta', () => {
  assert.deepEqual(sugerirNif('12345678A'), { nif: '12345678Z', cambia: 'letra' });
  assert.deepEqual(sugerirNif('x-1234567-A'), { nif: 'X1234567L', cambia: 'letra' });
  assert.deepEqual(sugerirNif('A58818502'), { nif: 'A58818501', cambia: 'digito' });
  assert.deepEqual(sugerirNif('Q0000010A'), { nif: 'Q0000010I', cambia: 'letra' }, 'la I existe en un CIF aunque no en un DNI');
  assert.equal(sugerirNif('J58818502'), null, 'esa entidad admite cifra o letra: dos respuestas, no se elige');
  for (const v of ['', null, '12345678Z', '1234567A', 'no tiene', '00000000A', '11111111A', 'X0000000A']) assert.equal(sugerirNif(v), null, String(v));
});

test('SCRUM-1956u · motor: sin correcciones el plan solo gana la sugerencia, y nada se aplica solo', async () => {
  const p = await plan();
  assert.deepEqual(fila(p, 2).nifs, [{ columna: 2, de: '12345678A', sugerencia: { nif: '12345678Z', cambia: 'letra' } }]);
  assert.equal(fila(p, 2).cliente.taxId, null, '🔴 la sugerencia se aplicó sola');
  assert.deepEqual(fila(p, 6).nifs, [{ columna: 2, de: 'no tiene', sugerencia: null }], 'sin forma de NIF: a mano, sin sugerencia');
  assert.equal('nifs' in fila(p, 3), false, 'un NIF que vale no se toca');
  assert.deepEqual([fila(p, 5).estado, fila(p, 5).motivo], ['rechazada', 'solo_nombre']);
});

test('SCRUM-1956u · motor: el NIF escrito entra en SU fila y en ninguna otra', async () => {
  const antes = await plan();
  const p = await plan([nif(2, '12345678A', ' 12.345.678-z ')]);
  assert.equal(fila(p, 2).cliente.taxId, '12345678Z', 'se guarda limpio');
  assert.deepEqual(fila(p, 2).dudas, [], 'ya no hay nada que revisar');
  assert.equal(fila(p, 2).nifs[0].corregido, '12345678Z');
  assert.deepEqual(sin(p, 2), sin(antes, 2), '🔴 corregir una fila cambió otra');
  // Con el NIF, la que solo tenía nombre ya tiene llave.
  const q = await plan([nif(5, '12345678B', '12345678Z')]);
  assert.deepEqual([fila(q, 5).estado, fila(q, 5).cliente.taxId], ['importar', '12345678Z']);
  assert.deepEqual([q.recuento.importar, q.recuento.rechazadas], [antes.recuento.importar + 1, antes.recuento.rechazadas - 1]);
});

test('SCRUM-1956u · motor: lo escrito se valida otra vez, y si no vale la fila sigue sin NIF', async () => {
  const antes = await plan();
  for (const malo of ['12345678B', 'hola', '', '   ']) {
    const p = await plan([nif(2, '12345678A', malo)]);
    assert.equal(fila(p, 2).cliente.taxId, null, `🔴 se fió de «${malo}»`);
    assert.equal(fila(p, 2).nifs[0].escrito, malo);
    assert.deepEqual(fila(p, 2).dudas, fila(antes, 2).dudas, 'la duda sigue');
  }
  // Un NIF del fichero que YA vale no se cambia desde fuera.
  assert.equal(fila(await plan([nif(3, '23456789D', '12345678Z')]), 3).cliente.taxId, '23456789D');
});

test('SCRUM-1956u · motor: con el NIF de otra fila cede la corregida, y la otra no cambia', async () => {
  const antes = await plan();
  const p = await plan([nif(2, '12345678A', '23456789D')]); // el de la fila 3, que va DETRÁS
  assert.deepEqual([fila(p, 2).estado, fila(p, 2).motivo, fila(p, 2).cliente], ['ignorada', 'duplicada_en_el_fichero', null]);
  assert.deepEqual(sin(p, 2), sin(antes, 2), '🔴 la fila que ya estaba bien dejó de entrar');
  assert.equal(p.recuento.importar, antes.recuento.importar - 1);
  assert.equal(fila(p, 2).nifs[0].corregido, '23456789D', 'la pantalla puede ofrecer cambiarlo');
});

test('SCRUM-1956u · motor: entre dos corregidas cede la última que se corrigió', async () => {
  const a = nif(2, '12345678A', '12345678Z');
  const b = nif(4, '34567890A', '12345678Z');
  const estados = async (nifs, o) => { const p = await plan(nifs, o); return [fila(p, 2).estado, fila(p, 4).estado]; };
  assert.deepEqual(await estados([a, b]), ['importar', 'ignorada']);
  assert.deepEqual(await estados([b, a]), ['ignorada', 'importar'], '🔴 corregir la 2 sacó a la 4, que ya estaba corregida');
  // Una fila con dos columnas de NIF cuenta desde su ÚLTIMA corrección.
  const csv = ['Nombre;Móvil;NIF;CIF', 'Ana Reservada;34000550101;hola;12345678A', 'x;;;', 'Eva Reservada;34000550103;34567890A;'].join('\n');
  const columnas = ['nombre', 'telefono', 'nif', 'nif'];
  assert.deepEqual(await estados([nif(2, 'hola', 'tampoco'), b, nif(2, '12345678A', '12345678Z', 3)], { csv, columnas }), ['ignorada', 'importar']);
});

test('SCRUM-1956u · motor: una corrección de otra celda, de otra columna o de otro fichero no se aplica', async () => {
  const antes = await plan();
  assert.deepEqual(await plan([nif(4, '12345678A', '12345678Z')]), antes, '🔴 la corrección de la fila 2 cayó en la 4');
  assert.deepEqual(await plan([nif(2, '34000550101', '12345678Z', 1)]), antes, 'la columna 1 es el móvil');
  // La persona dice que esa columna no es el NIF: la corrección no lleva el dato a ningún sitio.
  const columnas = ['nombre', 'telefono', 'notas'];
  assert.deepEqual(await plan([nif(2, '12345678A', '12345678Z')], { columnas }), await plan(undefined, { columnas }));
  // El mismo hueco en otro fichero, con otro NIF malo.
  const csv = 'Nombre;Móvil;NIF\nOtra Persona;34000550109;34567890A';
  assert.deepEqual(await plan([nif(2, '12345678A', '12345678Z')], { csv }), await plan(undefined, { csv }));
});

test('SCRUM-1956u · motor: filas que no existen, repetidas o sin forma se ignoran sin romper', async () => {
  const antes = await plan();
  const basura = [null, 7, 'x', [], {}, { fila: 2 }, nif(0, '', 'x'), nif(-1, '', 'x'), nif(99, '12345678A', '12345678Z'), nif(2.5, '12345678A', '12345678Z'),
    nif('2', '12345678A', '12345678Z'), nif(2, '12345678A', 12345678), nif(2, '12345678A', '12345678Z', 99), nif(2, '12345678A', '12345678Z', -1), nif(1, 'NIF', '12345678Z')];
  assert.deepEqual(await plan(basura), antes);
  const p = await plan([nif(2, '12345678A', '12345678Z'), nif(2, '12345678A', '34567890V')]);
  assert.equal(fila(p, 2).cliente.taxId, '12345678Z', 'repetida: vale la primera');
});

const MERCHANT = 4242;
async function conRutas(fn) {
  const ses = sesionesDe(MERCHANT, { id: 9, merchantId: MERCHANT, name: 'Eva', role: 'admin', isActive: true, status: 'active' });
  const creados = [];
  bancoDePrisma().programar({
    authSession: ses.tabla,
    merchant: { findUnique: async () => ses.merchant, update: async () => ({ nextCustomerNumber: creados.length + 2 }) },
    customer: { findFirst: async () => null, create: async ({ data }) => { creados.push(data); return { id: creados.length }; } },
    auditLog: { create: async () => ({ id: 1 }) },
  });
  const pedir = (ruta, cuerpo) => app.pedir(`/admin/customers/import/${ruta}`, { token: ses.PROPIETARIO, metodo: 'POST', cuerpo });
  return fn({ pedir, creados });
}
const FICHERO = Buffer.from(CSV, 'utf8').toString('base64');

test('SCRUM-1956u · rutas: analizar lo enseña, ejecutar lo guarda en el negocio de la sesión', async () => {
  await conRutas(async ({ pedir, creados }) => {
    const mapeo = { filaCabecera: 1, columnas: COLS, nifs: [nif(2, '12345678A', '12345678Z'), nif(4, '34567890A', '34567890B')] };
    const a = await pedir('analizar', { fichero: FICHERO, mapeo, excluidas: [], merchantId: 47 });
    assert.equal(a.status, 200, a.texto);
    assert.equal(a.json.filas[1].cliente.taxId, '12345678Z');
    assert.equal(creados.length, 0, 'mirar no escribe');
    const e = await pedir('ejecutar', { fichero: FICHERO, huella: a.json.huella, mapeo, excluidas: [], merchantId: 47 });
    assert.equal(e.status, 200, e.texto);
    assert.deepEqual(creados.map((c) => [c.name, c.taxId, c.merchantId]), [
      ['Ana Reservada', '12345678Z', MERCHANT], ['Luis Reservado', '23456789D', MERCHANT],
      ['Eva Reservada', null, MERCHANT], ['Pepe Reservado', null, MERCHANT],
    ], '🔴 lo que se guarda no es lo que el servidor validó');
  });
});

test('SCRUM-1956u · rutas: tope de cantidad y de largo', async () => {
  await conRutas(async ({ pedir }) => {
    const con = (nifs) => pedir('analizar', { fichero: FICHERO, mapeo: { filaCabecera: 1, columnas: COLS, nifs } });
    const muchas = Array.from({ length: 1001 }, () => nif(99, 'x', 'x'));
    assert.deepEqual([(await con(muchas)).status, (await con(muchas.slice(1))).status], [400, 200]);
    for (const raro of ['x', {}, 3, null]) assert.deepEqual([(await con(raro)).status, (await con(raro)).json.error], [400, 'mapeo_no_valido'], JSON.stringify(raro));
    const largo = await con([nif(2, '12345678A', `12345678Z${' '.repeat(20)}`)]);
    assert.equal(largo.json.filas[1].cliente.taxId, null, '🔴 se leyó un NIF más largo que el tope');
    assert.equal(largo.json.filas[1].nifs[0].escrito, '', 'la pantalla dirá que no vale');
  });
});

// ── La pantalla ────────────────────────────────────────────────────────────────────────────────
async function abrir(csv = CSV) {
  const pedidos = [];
  const fetch = async (url, opts) => {
    const c = opts && opts.body ? JSON.parse(opts.body) : {};
    let body = [];
    if (String(url).endsWith('/import/analizar')) {
      pedidos.push(c);
      const t = await M.leerFichero(Buffer.from(c.fichero, 'base64'), c.codificacion);
      if (c.mapeo) assert.ok(M.mapeoValido(t, c.mapeo), 'la pantalla mandó un mapeo que el servidor rechaza');
      body = { ok: true, huella: 'h', codificacion: t.codificacion, ...(c.mapeo ? M.planConMapeo(t, c.mapeo, []) : await M.analizar(t, {})) };
    }
    return { ok: true, status: 200, statusText: '200', headers: { get: () => 'application/json' }, json: async () => body, text: async () => JSON.stringify(body), blob: async () => ({}) };
  };
  const banco = cargarDashboard(RAIZ, { red: { fetch: vuelo.vigilar(fetch) }, rol: 'admin' });
  assert.deepEqual(banco.fallos, [], 'un script del panel no cargó');
  banco.ctx.abrirImportadorVistaPrevia();
  const body = banco.ctx.document.body;
  const pegar = async (texto) => { body.querySelector('#imp-pegar').value = texto; await body.querySelector('#imp-seguir').onclick(); await vuelo.enCalma(); };
  await pegar(csv);
  const q = (s) => body.querySelector(s);
  return { q, body, pegar, pedidos, T: banco.ctx.abrirImportadorVistaPrevia.textos.NIF,
    escribir: async (k, v) => { const i = q(`#imp-nif-campo-${k}`); i.value = v; await i.disparar('input'); },
    pulsar: async (que, k) => { await q(`#imp-nif-${que}-${k}`).onclick(); await vuelo.enCalma(); },
    texto: (s) => (q(s) ? String(q(s).textContent) : null) };
}

test('SCRUM-1956u · pantalla: se acepta la sugerencia, o se escribe a mano, y se dice', async () => {
  const p = await abrir();
  assert.equal(p.body.querySelectorAll('.imp-nif').length, 4, 'las filas 2, 4, 5 y 6; la 3 vale');
  assert.equal(p.q('#imp-nif-usar-6-2'), null, 'sin forma de NIF no hay sugerencia');
  assert.equal(p.texto('#imp-nif-usar-2-2'), 'Usar 12345678Z');
  assert.equal(p.texto('#imp-nif-nota-2-2'), p.T.porLaLetra);
  assert.equal(p.pedidos.length, 1, '🔴 algo se aplicó sin que nadie pulsara');
  await p.pulsar('usar', '2-2');
  assert.deepEqual(p.pedidos[1].mapeo.nifs, [nif(2, '12345678A', '12345678Z')]);
  assert.equal(p.texto('.imp-nif[data-nif="2-2"] .imp-nif-ok'), p.T.corregido);
  assert.equal(p.q('#imp-nif-usar-2-2'), null);

  await p.escribir('4-2', '34567890B');
  await p.pulsar('guardar', '4-2');
  assert.equal(p.texto('#imp-nif-mal-4-2'), p.T.tampoco);
  assert.equal(p.q('#imp-nif-campo-4-2').getAttribute('aria-invalid'), 'true');
  await p.escribir('4-2', '34567890V');
  await p.pulsar('guardar', '4-2');
  assert.equal(p.q('#imp-nif-mal-4-2'), null);
  assert.equal(p.texto('.imp-nif[data-nif="4-2"] .imp-nif-ok'), p.T.corregido);
  // Vaciar una guardada la deja como venía.
  await p.escribir('2-2', '');
  await p.pulsar('guardar', '2-2');
  assert.deepEqual(p.pedidos.at(-1).mapeo.nifs.map((n) => n.fila), [4]);
  assert.ok(p.q('#imp-nif-usar-2-2'), 'vuelve a ofrecer la sugerencia');
});

test('SCRUM-1956u · pantalla: guardar una fila no borra lo que se está escribiendo en otra', async () => {
  const p = await abrir();
  await p.escribir('4-2', '3456789');
  await p.pulsar('usar', '2-2');
  assert.equal(p.q('#imp-nif-campo-4-2').getAttribute('value'), '3456789');
  assert.deepEqual(p.pedidos[1].mapeo.nifs.map((n) => n.fila), [2], 'lo que no se ha guardado no viaja');
});

test('SCRUM-1956u · pantalla: cambiar de columna o de fichero no arrastra la corrección', async () => {
  const p = await abrir();
  await p.pulsar('usar', '2-2');
  const sel = p.q('.imp-rol[data-col="2"]');
  sel.value = 'notas'; await sel.disparar('change'); await vuelo.enCalma();
  assert.equal(p.body.querySelectorAll('.imp-nif').length, 0, 'sin columna de NIF no hay nada que corregir');
  sel.value = 'nif'; await sel.disparar('change'); await vuelo.enCalma();
  assert.equal(p.texto('.imp-nif[data-nif="2-2"] .imp-nif-ok'), p.T.corregido, 'es la misma celda: sigue corregida');

  // Otro fichero es una propuesta nueva: sin correcciones.
  p.q('#imp-otro').onclick();
  await p.pegar(CSV.replace('Ana Reservada', 'Otra Persona'));
  assert.equal(p.pedidos.at(-1).mapeo, undefined);
  await p.pulsar('usar', '4-2');
  assert.deepEqual(p.pedidos.at(-1).mapeo.nifs.map((n) => n.fila), [4], '🔴 la corrección del fichero anterior sigue viajando');
});

test('SCRUM-1956u · pantalla: el campo y los botones dicen de qué fila son', async () => {
  const p = await abrir();
  const nombre = (s) => p.q(s).getAttribute('aria-labelledby').split(' ').map((id) => p.texto(`#${id}`)).join(' ');
  assert.equal(nombre('#imp-nif-campo-2-2'), `${p.T.campo} Fila 2`);
  assert.equal(nombre('#imp-nif-guardar-4-2'), `${p.T.guardar} Fila 4`);
  assert.equal(nombre('#imp-nif-usar-5-2'), 'Usar 12345678Z Fila 5');
});

test('SCRUM-1956u · pantalla: lo que trae el fichero sale escapado', async () => {
  const p = await abrir('Nombre;Móvil;NIF\nAna Reservada;34000550101;"><img src=x>');
  const sel = p.q('.imp-rol[data-col="2"]');
  sel.value = 'nif'; await sel.disparar('change'); await vuelo.enCalma();
  assert.ok(p.q('.imp-nif'), 'CIEGO: la fila no ofrece el campo');
  assert.equal(p.body.querySelectorAll('.imp-nif img').length, 0);
});

test('SCRUM-1956u · los textos son los firmados (SCRUM-1656 c.24963)', () => {
  const T = cargarDashboard(RAIZ, { rol: 'admin' }).ctx.abrirImportadorVistaPrevia.textos.NIF;
  const ficha = aprobacionesDeMicrocopy().find((a) => a.ruta.replace(/\\/g, '/').endsWith(FICHA));
  assert.ok(ficha, `🔴 no encuentro ${FICHA}`);
  const enPantalla = Object.keys(T).map((k) => (typeof T[k] === 'function' ? T[k]('{nif}') : T[k]));
  assert.deepEqual([...enPantalla].sort(), [...ficha.literales].sort());
  const lineas = fs.readFileSync(path.join(RAIZ, VISTA), 'utf8').split('const TEXTOS_NIF = {')[1].split('};')[0].trim().split('\n');
  for (const l of lineas) assert.match(l, /APROBADO por delegación del fundador · SCRUM-1656 comentario 24963/);
});
