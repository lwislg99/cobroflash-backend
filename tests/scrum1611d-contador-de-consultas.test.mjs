// SCRUM-1611d — el contador de consultas de scrum58 no cuenta lo que se hizo ANTES de la petición, aunque su evento llegue
// tarde, y no deja de contar nada de lo que hace la petición. Sin base: un cliente de mentira que entrega los eventos en
// orden, como Prisma, y que puede RETENERLOS para que lleguen con el `await` ya terminado.
import test from 'node:test';
import assert from 'node:assert/strict';
import { contadorDeConsultas } from './_contador-de-consultas.mjs';

const turno = () => new Promise((ok) => setImmediate(ok));

function clienteDeMentira() {
  const cola = [];
  let oyente = () => {};
  let retenido = false;
  const entregar = () => { while (cola.length && !retenido) oyente({ query: cola.shift() }); };
  const consultar = async (query) => { cola.push(query); entregar(); };
  return {
    $on: (_, f) => { oyente = f; },
    $queryRawUnsafe: consultar,
    consultar,
    // Desde aquí los eventos se quedan en la cola, y salen EN ORDEN unas vueltas del bucle después.
    retener: async (vueltas) => { retenido = true; for (let i = 0; i < vueltas; i++) await turno(); retenido = false; entregar(); },
  };
}

const INSERT = 'INSERT INTO "public"."jobs" (…)';

test('SCRUM-1611d · 🔴 el INSERT de la preparación, con su evento tardío, no se le cuenta a la petición', async () => {
  const c = clienteDeMentira();
  const contar = contadorDeConsultas(c);
  const suelta = c.retener(5);
  await c.consultar(INSERT); // su `await` termina aquí, y su evento sigue en la cola
  const { vistas } = await contar(async () => { await suelta; await c.consultar('SELECT a'); await c.consultar('SELECT b'); });
  assert.deepEqual(vistas, ['SELECT a', 'SELECT b']);
});

test('SCRUM-1611d · 🔴 la última consulta de la petición se cuenta aunque su evento llegue con la respuesta ya dada', async () => {
  const c = clienteDeMentira();
  const contar = contadorDeConsultas(c);
  const { vistas } = await contar(async () => { await c.consultar('SELECT a'); void c.retener(5); await c.consultar('SELECT b'); });
  assert.deepEqual(vistas, ['SELECT a', 'SELECT b']);
});

test('SCRUM-1611d · un INSERT que hace la petición SÍ se cuenta, y lo que va entre dos mediciones no', async () => {
  const c = clienteDeMentira();
  const contar = contadorDeConsultas(c);
  const una = await contar(async () => { await c.consultar('SELECT a'); return 'respuesta'; });
  await c.consultar('SELECT de en medio');
  const otra = await contar(async () => { await c.consultar(INSERT); await c.consultar('SELECT a'); });
  assert.deepEqual([una.respuesta, una.vistas, otra.vistas], ['respuesta', ['SELECT a'], [INSERT, 'SELECT a']]);
});

test('SCRUM-1611d · si el contador no oye al cliente, lo dice; no devuelve cero', async () => {
  const sordo = { $on: () => {}, $queryRawUnsafe: async () => {} };
  await assert.rejects(contadorDeConsultas(sordo, { limiteMs: 20 })(async () => {}), /no se concluye nada/);
});

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'tests/_contador-de-consultas.mjs',
    de: '    await esperarAQueSalgaTodo();\n    midiendo = [];',
    a: '    midiendo = [];',
    cae: 'SCRUM-1611d · 🔴 el INSERT de la preparación, con su evento tardío, no se le cuenta a la petición',
  },
  {
    fichero: 'tests/_contador-de-consultas.mjs',
    de: '      await esperarAQueSalgaTodo();\n      return { respuesta',
    a: '      return { respuesta',
    cae: 'SCRUM-1611d · 🔴 la última consulta de la petición se cuenta aunque su evento llegue con la respuesta ya dada',
  },
];
