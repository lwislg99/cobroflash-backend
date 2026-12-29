// tests/scrum1814-aviso-solo-de-los-nuevos.test.mjs
//
// SCRUM-1814 · el aviso diario de acreditación se pone en rojo solo por un comercio que NO ESTABA.
// Cada caso se corre por los DOS caminos: el guard a mano (`ejecutar`) y la pasada programada de
// Railway (`ejecutarPasada`). Sin base ni correo reales: ids y fechas inventados.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ejecutar, esConocido, medirAcreditacion, CORTE_CONOCIDOS, CLAVE_CONFIRMACION, CLAVE_DIR_REGISTRO,
} from '../scripts/guard-acreditacion-invoicing-es.mjs';
import { ejecutarPasada } from '../scripts/aviso-programado-acreditacion-invoicing-es.mjs';

const RUTA_GUARD = fileURLToPath(new URL('../scripts/guard-acreditacion-invoicing-es.mjs', import.meta.url));
const enMs = (delta) => new Date(Date.parse(CORTE_CONOCIDOS) + delta);
const DIA = 24 * 60 * 60 * 1000;
const fila = (id, primera, over = {}) => ({
  id, flags: null, llevaLibrosPorSii: false, Invoice: primera ? [{ id: id * 10, createdAt: primera }] : [], ...over,
});

const CONOCIDOS = [fila(901, enMs(-30 * DIA)), fila(902, enMs(-DIA)), fila(903, enMs(-1))];
const SIN_ACREDITAR = fila(950, null);

/** Corre los dos caminos sobre las mismas filas (o un error de consulta) y devuelve lo que dijo cada uno. */
async function losDos(t, filas, extra = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'scrum1814-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const findMany = async () => { if (filas instanceof Error) throw filas; return filas; };
  const crearPrisma = () => ({ merchant: { findMany }, $disconnect: async () => {} });

  const exitGuard = await ejecutar({
    argv: ['--prod-ro'],
    env: {
      DATABASE_URL_PROD_RO: 'postgresql://u:p@127.0.0.1:1/banco_1814_test',
      [CLAVE_CONFIRMACION]: '127.0.0.1',
      [CLAVE_DIR_REGISTRO]: dir,
    },
    crearPrisma,
    hosts: { staging: '127.0.0.1', prod: '127.0.0.1' },
    ...extra,
  });
  const rastro = fs.readFileSync(path.join(dir, fs.readdirSync(dir)[0]), 'utf8').trim().split('\n').map((l) => JSON.parse(l)).at(-1);

  let correo = null;
  const pasada = await ejecutarPasada({
    prisma: crearPrisma(),
    transportador: { sendMail: async (c) => { correo = c; } },
    remitente: 'a@a', destinatario: 'b@b', rutaGuard: RUTA_GUARD, host: 'h/b', ...extra,
  });
  return { exitGuard, rastro, exitAviso: pasada.exitCode, correo, linea: pasada.rastro };
}

test('SCRUM-1814 · ROJO: aparece un cuarto comercio que no estaba, y se dice cuál', async (t) => {
  const r = await losDos(t, [...CONOCIDOS, fila(904, enMs(DIA)), SIN_ACREDITAR]);
  assert.deepEqual([r.exitGuard, r.exitAviso], [1, 1]);
  assert.equal(r.rastro.veredicto, 'HALLAZGO');
  assert.deepEqual(r.rastro.nuevos, [904]);
  assert.equal(r.rastro.recuento, 4);
  assert.match(r.correo.subject, /HALLAZGO — 1 merchant\(es\) NUEVO/);
  assert.match(r.correo.text, /^nuevos .*: 904$/m);
  assert.match(r.correo.text, /^merchant id\(s\): 901, 902, 903, 904$/m);
});

test('SCRUM-1814 · VERDE: solo los conocidos — y el recuento y los números se siguen diciendo', async (t) => {
  const r = await losDos(t, [...CONOCIDOS, SIN_ACREDITAR]);
  assert.deepEqual([r.exitGuard, r.exitAviso], [0, 0]);
  assert.equal(r.rastro.veredicto, 'SIN NUEVOS');
  assert.deepEqual(r.rastro.nuevos, []);
  assert.equal(r.rastro.recuento, 3);
  assert.deepEqual(r.rastro.acreditados, [901, 902, 903]);
  assert.match(r.correo.subject, /sin nuevos — 3 merchant/);
  assert.match(r.correo.text, /^recuento: 3$/m);
  assert.match(r.correo.text, /^merchant id\(s\): 901, 902, 903$/m);
});

test('SCRUM-1814 · ROJO: sin corte válido no hay ningún conocido (la «lista vacía»)', async (t) => {
  for (const corte of [null, '', 'no-es-una-fecha']) {
    const r = await losDos(t, CONOCIDOS, { corte });
    assert.deepEqual([r.exitGuard, r.exitAviso], [1, 1], `corte: ${corte}`);
    assert.deepEqual(r.rastro.nuevos, [901, 902, 903], `corte: ${corte}`);
  }
});

test('SCRUM-1814 · CIEGO (2): si no puede mirar no hay verde, ni con todos conocidos hasta ayer', async (t) => {
  for (const nada of [new Error('conexión rota'), []]) {
    const r = await losDos(t, nada);
    assert.deepEqual([r.exitGuard, r.exitAviso], [2, 2]);
    assert.equal(r.rastro.veredicto, 'CIEGO');
    assert.equal(r.rastro.recuento, null);
  }
});

test('SCRUM-1814 · CIEGO (2): «sin nuevos» cuyo correo no llegó tampoco es verde', async () => {
  const r = await ejecutarPasada({
    prisma: { merchant: { findMany: async () => CONOCIDOS } },
    transportador: { sendMail: async () => { throw new Error('rechazado'); } },
    remitente: 'a@a', destinatario: 'b@b', rutaGuard: RUTA_GUARD, host: 'h/b',
  });
  assert.equal(r.exitCode, 2);
});

test('SCRUM-1814 · la frontera y la duda caen del lado del rojo', () => {
  assert.equal(esConocido(fila(1, enMs(-1))), true, 'control positivo: un milisegundo antes, estaba');
  assert.equal(esConocido(fila(1, enMs(0))), false, 'en el instante del corte, no');
  assert.equal(esConocido(fila(1, null, { flags: { INVOICING_ES_ENABLED: true } })), false, 'solo el flag: nada prueba desde cuándo');
  assert.equal(esConocido({ id: 1, Invoice: [{ id: 1 }] }), false, 'factura sin fecha');
  assert.equal(esConocido({ id: 1, Invoice: [{ id: 1, createdAt: null }] }), false, 'fecha nula: null no es el año 1970');
});

test('SCRUM-1814 · la consulta pide la PRIMERA factura fiscal, con su fecha', async () => {
  // Con otra cualquiera, un conocido que sigue facturando saldría como nuevo.
  let pedido;
  await medirAcreditacion({ merchant: { findMany: async (a) => { pedido = a.select.Invoice; return CONOCIDOS; } } });
  assert.deepEqual(pedido.orderBy, { createdAt: 'asc' });
  assert.equal(pedido.take, 1);
  assert.equal(pedido.select.createdAt, true);
});

test('SCRUM-1814 · un conocido que declara el SII no se calla en verde: su línea sigue en el correo', async (t) => {
  const r = await losDos(t, [fila(901, enMs(-DIA), { llevaLibrosPorSii: true })]);
  assert.equal(r.exitAviso, 0);
  assert.match(r.correo.text, /SII declarado .*id 901/);
  assert.deepEqual(r.rastro.siiDeclarado, [901]);
});

test('SCRUM-1814b · la línea del registro nombra a los nuevos, y solo a ellos', async (t) => {
  const conNuevos = await losDos(t, [...CONOCIDOS, fila(904, enMs(DIA)), fila(905, null, { flags: { INVOICING_ES_ENABLED: true } })]);
  assert.match(conNuevos.linea, / · nuevos: 904, 905 · aviso ENTREGADO$/);
  const sinNuevos = await losDos(t, CONOCIDOS);
  assert.doesNotMatch(sinNuevos.linea, /nuevos: /);
  assert.match(sinNuevos.linea, / · aviso ENTREGADO$/);
});
