// SCRUM-1987c (S5) · El examen de `gasto.leer_ticket` se pasa a UN modelo, con `think` elegido, y no se cae por un ticket.
//
// El fundador autorizó un solo modelo nuevo (qwen3-vl:4b, 21-dic) y el orquestador pidió dos pasadas: `think=false` y
// el modo por defecto. Sin esto, `--maquina` pregunta a TODOS los modelos de Ollama (la sonda carga llama3.1 y
// qwen2.5 en una máquina de 16 GB que va justa) y no hay forma de apagar el «thinking».
//
// Sostiene, contra un Ollama FALSO en 127.0.0.1 (sin modelo de verdad):
//   · `think` va en el cuerpo SOLO si se pide, con su valor; sin pedirlo, el servidor decide (el «por defecto»);
//   · con `modelo`, ningún otro modelo recibe nada: ni /api/show ni /api/generate;
//   · un ticket que da error o no contesta a tiempo es un FALLO contado, y el examen sigue con los demás;
//   · cada caso deja su tiempo y los campos que falla; al acabar, el modelo se descarga (keep_alive 0);
//   · un modelo que no está, o un servidor que no es 127.0.0.1, es CIEGO: nunca una nota.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import { leerBanco, medirMaquina, cuerpoDePregunta } from '../scripts/examen-ticket/examen.mjs';

// Lo que este test tiene que tumbar (A3, SCRUM-1731): cada una estropea examen.mjs en UN sitio.
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'scripts/examen-ticket/examen.mjs',
    de: "if (typeof think === 'boolean') cuerpo.think = think;",
    a: 'cuerpo.think = think ?? true;',
    cae: '`think` va en el cuerpo solo si se pide',
  },
  {
    fichero: 'scripts/examen-ticket/examen.mjs',
    de: "if (typeof think === 'boolean') cuerpo.think = think;",
    a: '',
    cae: '`think` va en el cuerpo solo si se pide',
  },
  {
    fichero: 'scripts/examen-ticket/examen.mjs',
    de: 'const lista = modelo ? todos.filter((m) => m.name === modelo) : todos;',
    a: 'const lista = todos;',
    cae: 'con modelo y think=false',
  },
  {
    fichero: 'scripts/examen-ticket/examen.mjs',
    de: "const error = e?.name === 'TimeoutError'",
    a: "throw e; const error = e?.name === 'TimeoutError'",
    cae: 'con modelo y think=false',
  },
  {
    fichero: 'scripts/examen-ticket/examen.mjs',
    de: "try { fila.descargado = (await ollama(servidor, '/api/generate', { model: m.name, keep_alive: 0 }, 30_000)).estado === 200; } catch { fila.descargado = false; }",
    a: '',
    cae: 'con modelo y think=false',
  },
  {
    fichero: 'scripts/examen-ticket/examen.mjs',
    de: 'const esLocal = (s) => /^http:\\/\\/127\\.0\\.0\\.1:\\d{1,5}$/.test(String(s));',
    a: 'const esLocal = () => true;',
    cae: 'un modelo que no está, o un servidor fuera de 127.0.0.1',
  },
  {
    fichero: 'scripts/examen-ticket/examen.mjs',
    de: '  if (modelo && lista.length === 0) return { ...out, ciego:',
    a: '  if (false) return { ...out, ciego:',
    cae: 'un modelo que no está, o un servidor fuera de 127.0.0.1',
  },
  {
    fichero: 'scripts/examen-ticket/examen.mjs',
    de: "fila.think = typeof think === 'boolean' ? think : 'por defecto';",
    a: '',
    cae: 'sin think, el cuerpo no lo lleva',
  },
  {
    fichero: 'scripts/examen-ticket/examen.mjs',
    de: 'id: f.id, clase: f.clase, estado: f.estado, ms: pasos[i].ms,',
    a: 'id: f.id, clase: f.clase, estado: f.estado,',
    cae: 'con modelo y think=false',
  },
];

test('SCRUM-1987c · `think` va en el cuerpo solo si se pide, con su valor', () => {
  const sin = cuerpoDePregunta('m:1', 'QUJD');
  assert.equal(Object.hasOwn(sin, 'think'), false, 'sin pedirlo, el cuerpo no lleva think');
  assert.equal(cuerpoDePregunta('m:1', 'QUJD', { think: false }).think, false);
  assert.equal(cuerpoDePregunta('m:1', 'QUJD', { think: true }).think, true);
  assert.deepEqual(sin.images, ['QUJD']);
  assert.equal(sin.model, 'm:1');
});

/** Ollama falso: dos modelos (uno ve, otro no). Contesta la respuesta buena salvo a dos casos: uno da 500, otro tarda. */
async function ollamaFalso(banco, { roto, lento, retrasoMs }) {
  const porImagen = new Map(banco.casos.map((c) => [fs.readFileSync(c.imagen).toString('base64'), c]));
  const llamadas = [];
  const srv = http.createServer((req, res) => {
    let cuerpo = '';
    req.on('data', (d) => { cuerpo += d; });
    req.on('end', () => {
      const b = cuerpo ? JSON.parse(cuerpo) : null;
      llamadas.push({ ruta: req.url, cuerpo: b });
      const json = (code, o) => { if (!res.writableEnded) { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); } };
      if (req.url === '/api/version') return json(200, { version: '0.0.0-falso' });
      if (req.url === '/api/tags') return json(200, { models: [{ name: 'texto:1', size: 4e9 }, { name: 'vista:1', size: 3e9 }] });
      if (req.url === '/api/show') return json(200, { capabilities: b.model === 'vista:1' ? ['completion', 'vision', 'thinking'] : ['completion'], details: { family: 'falsa' } });
      if (req.url === '/api/generate') {
        if (!b.images) return json(200, { response: '', done: true }); // la descarga (keep_alive 0)
        const c = porImagen.get(b.images[0]);
        if (c.id === roto) return json(500, { error: 'falso: se rompe' });
        const contestar = () => json(200, { response: JSON.stringify(c.buena), thinking: b.think === false ? '' : 'pienso', done: true });
        if (c.id === lento) { setTimeout(contestar, retrasoMs); return undefined; }
        return contestar();
      }
      return json(404, { error: 'no' });
    });
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  return { servidor: `http://127.0.0.1:${srv.address().port}`, llamadas, cerrar: () => { srv.closeAllConnections(); srv.close(); } };
}

test('SCRUM-1987c · con modelo y think=false: solo ese modelo, think en cada ticket, fallos contados, tiempos y descarga', async () => {
  const banco = leerBanco();
  assert.equal(banco.ok, true, banco.motivo);
  const roto = banco.casos[1].id;
  const lento = banco.casos[2].id;
  const f = await ollamaFalso(banco, { roto, lento, retrasoMs: 1500 });
  try {
    const m = await medirMaquina(banco, { servidor: f.servidor, modelo: 'vista:1', think: false, plazoMs: 300 });
    assert.equal(m.ciego, undefined, m.ciego);
    assert.deepEqual(m.modelos.map((x) => x.modelo), ['vista:1'], 'solo el modelo pedido');
    const ajenas = f.llamadas.filter((l) => l.cuerpo?.model === 'texto:1');
    assert.deepEqual(ajenas, [], 'el otro modelo no recibe nada');
    const tickets = f.llamadas.filter((l) => l.ruta === '/api/generate' && l.cuerpo.images);
    assert.equal(tickets.length, banco.casos.length, 'un ticket por caso, ni más ni menos');
    assert.ok(tickets.every((l) => l.cuerpo.think === false), 'think=false en todos');
    const fila = m.modelos[0];
    assert.equal(fila.think, false);
    assert.equal(fila.juego.enteros, banco.casos.length - 2);
    assert.equal(fila.juego.sinRespuesta, 2, 'el roto y el lento cuentan como fallo, no se saltan');
    assert.equal(fila.casos.length, banco.casos.length);
    assert.ok(fila.casos.every((c) => Number.isInteger(c.ms) && c.ms >= 0), 'cada caso con su tiempo');
    const cr = fila.casos.find((c) => c.id === roto);
    assert.equal(cr.entero, false);
    assert.match(String(cr.error), /falso: se rompe/);
    assert.deepEqual(cr.fallan, ['proveedor', 'nif', 'fecha', 'base', 'iva', 'total']);
    const cl = fila.casos.find((c) => c.id === lento);
    assert.equal(cl.entero, false);
    assert.match(String(cl.error), /300 ms/);
    const descarga = f.llamadas.filter((l) => l.ruta === '/api/generate' && !l.cuerpo.images);
    assert.deepEqual(descarga.map((l) => [l.cuerpo.model, l.cuerpo.keep_alive]), [['vista:1', 0]], 'se descarga al acabar');
    assert.equal(fila.descargado, true);
  } finally {
    f.cerrar();
  }
});

test('SCRUM-1987c · sin think, el cuerpo no lo lleva (lo decide el modelo) y la fila lo dice', async () => {
  const banco = leerBanco();
  const f = await ollamaFalso(banco, { roto: null, lento: null, retrasoMs: 0 });
  try {
    const m = await medirMaquina(banco, { servidor: f.servidor, modelo: 'vista:1' });
    const tickets = f.llamadas.filter((l) => l.ruta === '/api/generate' && l.cuerpo.images);
    assert.equal(tickets.length, banco.casos.length);
    assert.ok(tickets.every((l) => !Object.hasOwn(l.cuerpo, 'think')), 'sin think en el cuerpo');
    assert.equal(m.modelos[0].think, 'por defecto');
    assert.equal(m.modelos[0].juego.enteros, banco.casos.length);
  } finally {
    f.cerrar();
  }
});

test('SCRUM-1987c · un modelo que no está, o un servidor fuera de 127.0.0.1, es CIEGO', async () => {
  const banco = leerBanco();
  const f = await ollamaFalso(banco, { roto: null, lento: null, retrasoMs: 0 });
  try {
    const no = await medirMaquina(banco, { servidor: f.servidor, modelo: 'no-existe:1' });
    assert.match(String(no.ciego), /no-existe:1/);
    assert.equal(f.llamadas.filter((l) => l.ruta === '/api/generate').length, 0, 'ciego antes de preguntar nada');
  } finally {
    f.cerrar();
  }
  const fuera = await medirMaquina(banco, { servidor: 'http://localhost:1', modelo: 'vista:1' });
  assert.match(String(fuera.ciego), /127\.0\.0\.1/);
});
