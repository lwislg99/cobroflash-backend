// SCRUM-1987d (S5) · Afinar la lectura de tickets sin engañarse: cada ajuste se pide por separado, y la nota se toma en
// un banco NUEVO.
//
// Medido el 23-dic con qwen3-vl:4b: `think: false` no apaga el razonamiento (su plantilla en Ollama abre `<think>`
// siempre), y con 4.096 de contexto tres tickets de 24 se quedaban sin sitio para contestar. Sostiene:
//   · sin pedir nada, el cuerpo es el de siempre (la nota de antes se puede repetir);
//   · cada ajuste (`sinRazonar`, `ctx`, `maxSalida`, `pregunta`) cambia SOLO lo suyo;
//   · otra semilla da otros tickets, con otros proveedores, y la semilla de siempre da el banco de siempre;
//   · la fila medida deja escrita su configuración y por qué se cortó cada respuesta.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { leerBanco, medirMaquina, cuerpoDePregunta, interpretar, PREGUNTAS } from '../scripts/examen-ticket/examen.mjs';
import { CASOS, construir, nifValido } from '../scripts/examen-ticket/casos.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'scripts/examen-ticket/examen.mjs',
    de: 'if (hilos) cuerpo.options.num_thread = hilos;',
    a: '',
    cae: 'cada ajuste cambia solo lo suyo',
  },
  {
    fichero: 'scripts/examen-ticket/examen.mjs',
    de: "if (real.getUTCMonth() !== Number(m[2]) - 1) return s;",
    a: '',
    cae: 'lo que se copia lo convierte el código',
  },
  {
    fichero: 'scripts/examen-ticket/examen.mjs',
    de: 'if (bases.length === 0 || bases.some((b) => b === null)) return null;',
    a: '',
    cae: 'lo que se copia lo convierte el código',
  },
  {
    fichero: 'scripts/examen-ticket/examen.mjs',
    de: "respuesta: SE_INTERPRETA.has(lectura.pregunta) ? interpretar(leida) : leida,",
    a: 'respuesta: leida,',
    cae: 'con v5 y v6 se corrige lo interpretado',
  },
  {
    fichero: 'scripts/examen-ticket/examen.mjs',
    de: '<think>\\n\\n</think>\\n\\n`;',
    a: '<think>\\n`;',
    cae: 'cada ajuste cambia solo lo suyo',
  },
  {
    fichero: 'scripts/examen-ticket/examen.mjs',
    de: 'if (ctx) cuerpo.options.num_ctx = ctx;',
    a: '',
    cae: 'cada ajuste cambia solo lo suyo',
  },
  {
    fichero: 'scripts/examen-ticket/examen.mjs',
    de: 'if (maxSalida) cuerpo.options.num_predict = maxSalida;',
    a: '',
    cae: 'cada ajuste cambia solo lo suyo',
  },
  {
    fichero: 'scripts/examen-ticket/examen.mjs',
    de: 'fila.lectura = lectura;',
    a: '',
    cae: 'la fila medida dice su configuración',
  },
  {
    fichero: 'scripts/examen-ticket/examen.mjs',
    de: 'fin: pasos[i].fin,',
    a: '',
    cae: 'la fila medida dice su configuración',
  },
  {
    fichero: 'scripts/examen-ticket/casos.mjs',
    de: 'const rnd = azar(semilla * 100 + k);',
    a: 'const rnd = azar(1987 * 100 + k);',
    cae: 'otra semilla da otros tickets',
  },
  {
    fichero: 'scripts/examen-ticket/casos.mjs',
    de: 'const tiendas = semilla === SEMILLA_BANCO ? def.tiendas : tiendasInventadas(def, azar(semilla * 1000 + ci));',
    a: 'const tiendas = def.tiendas;',
    cae: 'otra semilla da otros tickets',
  },
];

test('SCRUM-1987d · sin pedir nada, el cuerpo es el de siempre; cada ajuste cambia solo lo suyo', () => {
  const base = cuerpoDePregunta('m:1', 'QUJD');
  assert.deepEqual(base, { model: 'm:1', prompt: PREGUNTAS.v1, images: ['QUJD'], stream: false, format: 'json', options: { temperature: 0 } });
  assert.deepEqual(cuerpoDePregunta('m:1', 'QUJD', { ctx: 8192 }), { ...base, options: { temperature: 0, num_ctx: 8192 } });
  assert.deepEqual(cuerpoDePregunta('m:1', 'QUJD', { maxSalida: 900 }), { ...base, options: { temperature: 0, num_predict: 900 } });
  assert.deepEqual(cuerpoDePregunta('m:1', 'QUJD', { hilos: 3 }), { ...base, options: { temperature: 0, num_thread: 3 } });
  assert.notEqual(PREGUNTAS.v2, PREGUNTAS.v1);
  assert.deepEqual(cuerpoDePregunta('m:1', 'QUJD', { pregunta: 'v2' }), { ...base, prompt: PREGUNTAS.v2 });
  const sr = cuerpoDePregunta('m:1', 'QUJD', { sinRazonar: true });
  assert.equal(sr.raw, true);
  assert.ok(sr.prompt.includes('[img-0]' + PREGUNTAS.v1), 'la misma pregunta, con la imagen delante');
  assert.ok(sr.prompt.endsWith('<|im_start|>assistant\n<think>\n\n</think>\n\n'), 'el bloque de razonar va ya cerrado');
  assert.deepEqual({ ...sr, raw: undefined, prompt: undefined }, { ...base, raw: undefined, prompt: undefined });
  assert.throws(() => cuerpoDePregunta('m:1', 'QUJD', { pregunta: 'v99' }), /v99/);
});

test('SCRUM-1987d · lo que se copia lo convierte el código: fecha española a ISO y base = suma del desglose', () => {
  const de = (fecha, iva = [{ tipo: 21, base: 1, cuota: 0.21 }]) => interpretar({ proveedor: 'X', fecha, iva, total: 5 });
  assert.equal(de('25-11-26').fecha, '2026-11-25');
  assert.equal(de('5/3/2026').fecha, '2026-03-05');
  assert.equal(de(' 05.03.26 ').fecha, '2026-03-05');
  assert.equal(de('2026-03-05').fecha, '2026-03-05');
  for (const mala of ['31-02-26', '25-13-26', 'ayer', '', null]) assert.equal(de(mala).fecha, mala, 'lo que no es una fecha no se arregla');
  assert.equal(de('', [{ tipo: 21, base: 0.1 }, { tipo: 10, base: '0,20' }]).base, 0.3, 'en céntimos, sin 0,30000000000000004');
  for (const iva of [[], undefined, [{ tipo: 21, base: 3 }, { tipo: 4 }]]) assert.equal(interpretar({ iva }).base, null, 'sin desglose entero no hay base');
  assert.equal(de('', undefined).total, 5, 'lo demás no se toca');
  assert.equal(interpretar(null), null);
});

test('SCRUM-1987d · con v5 y v6 se corrige lo interpretado, y con las demás lo que dijo el modelo', async () => {
  const todo = leerBanco();
  const caso = todo.casos.find((c) => c.buena.iva.length === 3);
  const [a, m, d] = caso.buena.fecha.split('-');
  const copiado = { ...caso.buena, fecha: `${d}-${m}-${a.slice(2)}`, base: undefined };
  const srv = http.createServer((req, res) => {
    req.resume();
    const dar = {
      '/api/version': { version: '0' }, '/api/tags': { models: [{ name: 'v:1', size: 1e9 }] },
      '/api/show': { capabilities: ['vision'] }, '/api/generate': { response: JSON.stringify(copiado) },
    }[req.url];
    res.end(JSON.stringify(dar));
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  try {
    const pasar = async (pregunta) => (await medirMaquina({ ...todo, casos: [caso] }, { servidor: `http://127.0.0.1:${srv.address().port}`, modelo: 'v:1', lectura: { pregunta } })).modelos[0].juego.enteros;
    assert.equal(await pasar('v5'), 1);
    assert.equal(await pasar('v6'), 1);
    assert.equal(await pasar('v4'), 0);
  } finally {
    srv.closeAllConnections();
    srv.close();
  }
});

test('SCRUM-1987d · otra semilla da otros tickets con otros proveedores; la de siempre, el banco de siempre', () => {
  assert.deepEqual(construir(), CASOS);
  const otros = construir(4242);
  assert.equal(otros.length, CASOS.length);
  assert.deepEqual(construir(4242), otros, 'misma semilla, mismos tickets');
  const nombres = (cs) => new Set(cs.flatMap((c) => [c.proveedor.nombre, c.proveedor.comercial].filter(Boolean)));
  const viejos = nombres(CASOS);
  const nuevos = nombres(otros);
  assert.equal(nuevos.size, viejos.size, 'ningún proveedor repetido dentro del banco nuevo');
  assert.deepEqual([...nuevos].filter((n) => viejos.has(n)), []);
  assert.deepEqual(otros.map((c) => [c.id, c.clase, c.estado]), CASOS.map((c) => [c.id, c.clase, c.estado]), 'el mismo reparto de clases y estados');
  otros.forEach((c, i) => {
    assert.ok(nifValido(c.proveedor.nif), c.proveedor.nif);
    assert.notEqual(c.proveedor.nif, CASOS[i].proveedor.nif);
    assert.notDeepEqual(c.lineas, CASOS[i].lineas, `${c.id}: mismas líneas`);
  });
});

test('SCRUM-1987d · la fila medida dice su configuración y por qué se cortó cada respuesta', async () => {
  const todo = leerBanco();
  const banco = { ...todo, casos: todo.casos.slice(0, 2) };
  const vistos = [];
  const srv = http.createServer((req, res) => {
    let s = '';
    req.on('data', (d) => { s += d; });
    req.on('end', () => {
      const b = s ? JSON.parse(s) : null;
      if (b?.images) vistos.push(b);
      const dar = {
        '/api/version': { version: '0' }, '/api/tags': { models: [{ name: 'v:1', size: 1e9 }] },
        '/api/show': { capabilities: ['vision'] }, '/api/generate': { response: '', done_reason: 'length', eval_count: 7 },
      }[req.url];
      res.end(JSON.stringify(dar));
    });
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  try {
    const lectura = { sinRazonar: true, ctx: 8192, maxSalida: 900, pregunta: 'v2' };
    const m = await medirMaquina(banco, { servidor: `http://127.0.0.1:${srv.address().port}`, modelo: 'v:1', lectura });
    const fila = m.modelos[0];
    assert.deepEqual(fila.lectura, lectura);
    assert.equal(vistos.length, 2);
    assert.ok(vistos.every((b) => b.raw === true && b.options.num_ctx === 8192 && b.options.num_predict === 900), 'la configuración llega a cada ticket');
    assert.ok(fila.casos.every((c) => c.fin === 'length' && c.salida === 7), JSON.stringify(fila.casos));
    assert.equal(fila.juego.sinRespuesta, 2);
  } finally {
    srv.closeAllConnections();
    srv.close();
  }
});
