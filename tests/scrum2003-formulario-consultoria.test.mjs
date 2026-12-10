// tests/scrum2003-formulario-consultoria.test.mjs — SCRUM-2003
//
// EL FORMULARIO DE yaqu.app/consultoria/ TIENE A DÓNDE LLEGAR.
//
// Medido el 10-dic-2026 sobre `origin/main` = b0cb7aecb0406dccf0b0b409675b6de5db4ccbf4: el formulario
// no llama a ningún servidor (`public/consultoria/consultoria.js:271` intercepta el envío y enseña un
// aviso) y en `src/` no hay ninguna ruta de consultoría. `POST /public/consultoria` daba 404.
//
// Sin gate, sin base y sin red: la app entera se levanta en un puerto efímero (patrón de SCRUM-100,
// `node:http` con `agent:false`), y la ENTREGA —qué se hace con una solicitud válida— se inyecta
// en los MISMOS manejadores de la ruta para el camino feliz. La entrega real (elegida por el
// fundador el 10-dic: LISTA, tabla `consultoria_solicitudes`) se prueba con un cliente espía; y
// mientras el modelo no está en el esquema (el ALTER va antes, A5), la de la app FALLA CERRADA.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';

let app, server, port, manejadoresConsultoria, entregarSolicitud, express;

test.before(async () => {
  ({ app } = await import('../dist/app.js'));
  ({ manejadoresConsultoria } = await import('../dist/modules/consultoria/app/routes/consultoriaPublic.routes.js'));
  ({ entregarSolicitud } = await import('../dist/modules/consultoria/domain/entrega.js'));
  express = (await import('express')).default;
  server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  port = server.address().port;
});

test.after(() => { server.close(); });

let ipSeq = 0;
/** Una IP distinta por llamada salvo que se fije: el limitador vive en memoria y es por IP. */
function ipNueva() { ipSeq += 1; return `203.0.113.${ipSeq}`; }

function post(puerto, ruta, cuerpo, { ip = ipNueva(), tipo = 'application/json' } = {}) {
  const datos = typeof cuerpo === 'string' ? cuerpo : JSON.stringify(cuerpo);
  return new Promise((resolve, reject) => {
    const req = http.request({
      host: '127.0.0.1', port: puerto, path: ruta, method: 'POST', agent: false,
      headers: { 'Content-Type': tipo, 'Content-Length': Buffer.byteLength(datos), 'X-Forwarded-For': ip },
    }, (res) => {
      let b = '';
      res.on('data', (c) => { b += c; });
      res.on('end', () => {
        let json = null;
        try { json = JSON.parse(b); } catch { /* no JSON */ }
        resolve({ status: res.statusCode, json, crudo: b });
      });
    });
    req.on('error', reject);
    req.end(datos);
  });
}

const VALIDA = Object.freeze({
  nombre: 'Marta Prueba',
  empresa: 'Reformas Prueba SL',
  contacto: 'marta.prueba@example.com',
  personas: '6-20',
  texto: 'Los albaranes en papel se pierden.\nY las facturas tardan.',
});

/** Router aislado con una entrega espía. `ambito` separa sus cubos del limitador de los de la app. */
async function montar({ entregar, ambito, maxPorIp, maxGlobal } = {}) {
  const llamadas = [];
  const espia = entregar || (async (d) => { llamadas.push(d); return { entregada: true }; });
  const a = express();
  a.post('/public/consultoria', ...manejadoresConsultoria({
    entregar: espia, ambito: ambito || `t${Math.random()}`, maxPorIp, maxGlobal,
  }));
  const s = a.listen(0);
  await new Promise((r) => s.once('listening', r));
  return { puerto: s.address().port, llamadas, cerrar: () => s.close() };
}

// ── 1 · la ruta EXISTE en la app, y sin entrega decidida falla CERRADA ─────────────────────

test('SCRUM-2003 · POST /public/consultoria existe en la app (hoy en main da 404)', async () => {
  const r = await post(port, '/public/consultoria', VALIDA);
  assert.notEqual(r.status, 404, '🔴 la ruta no está montada en app.ts: el formulario no tiene a dónde llegar.');
});

test('SCRUM-2003 · 🔴 sin la tabla en el cliente de Prisma, la app NO dice «recibido»: 503 con su código', async () => {
  // Hasta que el modelo entre en el esquema (tras el ALTER), contestar 200 sería decirle al visitante
  // que su caso llegó cuando no se ha guardado en ningún sitio — peor que no tener formulario.
  // ⚠️ Cuando el modelo entre, este caso deja de valer TAL CUAL: la app intentará escribir en la base.
  const r = await post(port, '/public/consultoria', VALIDA);
  assert.equal(r.status, 503, `🔴 esperaba 503 y llegó ${r.status}: ${r.crudo}`);
  assert.equal(r.json?.ok, false);
  assert.equal(r.json?.error, 'no_entregada');
  assert.equal(typeof r.json?.message, 'string', 'superficie pública: el error lleva su texto (SCRUM-275)');
});

// ── 2 · el camino feliz entrega EXACTAMENTE lo validado ────────────────────────────────────

test('SCRUM-2003 · una solicitud válida se entrega UNA vez, recortada y sin campos de más', async () => {
  const m = await montar();
  try {
    const r = await post(m.puerto, '/public/consultoria', { ...VALIDA, nombre: '  Marta Prueba  ', web: '' });
    assert.equal(r.status, 200, r.crudo);
    assert.deepEqual(r.json, { ok: true });
    assert.equal(m.llamadas.length, 1);
    assert.deepEqual(m.llamadas[0], {
      nombre: 'Marta Prueba', empresa: VALIDA.empresa, contacto: VALIDA.contacto,
      personas: VALIDA.personas, texto: VALIDA.texto,
    }, 'la entrega recibe los cinco campos validados, ni uno más (el campo trampa no viaja)');
  } finally { m.cerrar(); }
});

test('SCRUM-2003 · el texto es OPCIONAL: sin él se entrega con texto null', async () => {
  const m = await montar();
  try {
    const { texto, ...sinTexto } = VALIDA;
    const r = await post(m.puerto, '/public/consultoria', sinTexto);
    assert.equal(r.status, 200, r.crudo);
    assert.equal(m.llamadas[0].texto, null);
    const r2 = await post(m.puerto, '/public/consultoria', { ...VALIDA, texto: '   ' });
    assert.equal(r2.status, 200, r2.crudo);
    assert.equal(m.llamadas[1].texto, null, 'un texto de solo espacios es «sin texto», no un texto');
  } finally { m.cerrar(); }
});

test('SCRUM-2003 · el contacto vale como teléfono', async () => {
  const m = await montar();
  try {
    const r = await post(m.puerto, '/public/consultoria', { ...VALIDA, contacto: '+34 600 11 22 33' });
    assert.equal(r.status, 200, r.crudo);
  } finally { m.cerrar(); }
});

test('SCRUM-2003 · si la entrega falla, 503 — nunca un 200', async () => {
  const m = await montar({ entregar: async () => ({ entregada: false, motivo: 'prueba' }) });
  try {
    const r = await post(m.puerto, '/public/consultoria', VALIDA);
    assert.equal(r.status, 503, r.crudo);
    assert.equal(r.json?.error, 'no_entregada');
  } finally { m.cerrar(); }
});

test('SCRUM-2003 · si la entrega LANZA, 503 y la excepción no sale en la respuesta', async () => {
  let lanzada = null;
  const m = await montar({ entregar: async () => { lanzada = new Error('secreto-interno-xyz'); throw lanzada; } });
  const errOrig = console.error;
  console.error = () => {};
  try {
    const r = await post(m.puerto, '/public/consultoria', VALIDA);
    assert.equal(r.status, 503, r.crudo);
    // CONTROL POSITIVO: la excepción con el token SÍ se lanzó; si no, el «no sale» de abajo sería vacío.
    assert.equal(lanzada?.message, 'secreto-interno-xyz');
    assert.ok(!r.crudo.includes('secreto-interno-xyz'));
  } finally { console.error = errOrig; m.cerrar(); }
});

// ── 2b · la entrega elegida: una fila en `consultoria_solicitudes` ─────────────────────────

const DATOS = Object.freeze({
  nombre: 'Marta Prueba', empresa: 'Reformas Prueba SL', contacto: '+34 600 11 22 33', personas: '1-5', texto: null,
});

test('SCRUM-2003 · entregarSolicitud escribe UNA fila con exactamente los cinco campos', async () => {
  const escrituras = [];
  const cliente = { consultoriaSolicitud: { create: async (args) => { escrituras.push(args); return { id: 9 }; } } };
  const r = await entregarSolicitud({ ...DATOS }, cliente);
  assert.deepEqual(r, { entregada: true });
  assert.equal(escrituras.length, 1);
  assert.deepEqual(escrituras[0], { data: { ...DATOS }, select: { id: true } },
    'la fila lleva los cinco campos validados y nada más (createdAt lo pone la base)');
});

test('SCRUM-2003 · 🔴 sin el modelo en el cliente, entregarSolicitud NO finge: entregada false', async () => {
  assert.deepEqual(await entregarSolicitud({ ...DATOS }, {}), { entregada: false, motivo: 'tabla_no_disponible' });
});

test('SCRUM-2003 · 🔴 si la base falla, entregada false y el error (que puede citar los datos) no sale', async () => {
  const cliente = { consultoriaSolicitud: { create: async () => { throw new Error('violates check: Marta Prueba'); } } };
  const r = await entregarSolicitud({ ...DATOS }, cliente);
  assert.deepEqual(r, { entregada: false, motivo: 'error_al_guardar' });
  assert.ok(!JSON.stringify(r).includes('Marta'), 'el resultado no arrastra el mensaje de la base');
});

// ── 3 · validación estricta (cada caso comprueba el CAMPO, no solo el 400) ─────────────────

const MALAS = [
  ['nombre', 'falta', (b) => { delete b.nombre; }],
  ['nombre', 'formato', (b) => { b.nombre = 42; }],
  ['nombre', 'corto', (b) => { b.nombre = ' a '; }],
  ['nombre', 'largo', (b) => { b.nombre = 'x'.repeat(81); }],
  ['nombre', 'formato', (b) => { b.nombre = 'Marta\x00Prueba'; }],
  ['nombre', 'formato', (b) => { b.nombre = 'Marta\nPrueba'; }],
  ['empresa', 'falta', (b) => { delete b.empresa; }],
  ['empresa', 'largo', (b) => { b.empresa = 'x'.repeat(121); }],
  ['contacto', 'falta', (b) => { b.contacto = ''; }],
  ['contacto', 'formato', (b) => { b.contacto = 'llamadme'; }],
  ['contacto', 'formato', (b) => { b.contacto = '12345'; }],
  ['contacto', 'largo', (b) => { b.contacto = `${'a'.repeat(115)}@example.com`; }],
  ['personas', 'falta', (b) => { delete b.personas; }],
  ['personas', 'formato', (b) => { b.personas = '7'; }],
  ['texto', 'largo', (b) => { b.texto = 'x'.repeat(2001); }],
  ['texto', 'formato', (b) => { b.texto = 'hola\x07'; }],
  ['texto', 'formato', (b) => { b.texto = ['a']; }],
  ['colado', 'desconocido', (b) => { b.colado = 'x'; }],
];

test('SCRUM-2003 · 400 por cada campo malo: dice QUÉ campo y POR QUÉ, y no entrega nada', async () => {
  const m = await montar({ maxPorIp: 1000 });
  try {
    for (const [campo, motivo, mutar] of MALAS) {
      const b = { ...VALIDA };
      mutar(b);
      const r = await post(m.puerto, '/public/consultoria', b);
      const caso = `${campo} → ${motivo}`;
      assert.equal(r.status, 400, `${caso}: ${r.crudo}`);
      assert.equal(r.json?.error, 'peticion_invalida', caso);
      assert.equal(r.json?.campo, campo, `${caso}: cayó por otro campo: ${r.crudo}`);
      assert.equal(r.json?.motivo, motivo, `${caso}: ${r.crudo}`);
      assert.equal(typeof r.json?.message, 'string', caso);
    }
    assert.equal(m.llamadas.length, 0, 'una solicitud inválida NO se entrega');
  } finally { m.cerrar(); }
});

test('SCRUM-2003 · 400 si el cuerpo no es un objeto JSON, sin eco del cuerpo', async () => {
  const m = await montar();
  try {
    for (const [cuerpo, tipo] of [['[1,2]', 'application/json'], ['nombre=x', 'application/x-www-form-urlencoded'], ['{malo', 'application/json']]) {
      const r = await post(m.puerto, '/public/consultoria', cuerpo, { tipo });
      assert.equal(r.status, 400, `${cuerpo} → ${r.crudo}`);
      assert.equal(r.json?.error, 'peticion_invalida');
      assert.ok(!r.crudo.includes('malo'), 'el error de parseo no devuelve trozos del cuerpo');
    }
    assert.equal(m.llamadas.length, 0);
  } finally { m.cerrar(); }
});

test('SCRUM-2003 · 413 si el cuerpo pasa del tope (16 KB), sin llegar a la entrega', async () => {
  const m = await montar();
  try {
    const r = await post(m.puerto, '/public/consultoria', { ...VALIDA, texto: 'x'.repeat(20_000) });
    assert.equal(r.status, 413, r.crudo);
    assert.equal(r.json?.error, 'peticion_invalida');
    assert.equal(r.json?.motivo, 'cuerpo_grande');
    assert.equal(m.llamadas.length, 0);
  } finally { m.cerrar(); }
});

// ── 4 · freno anti-abuso ───────────────────────────────────────────────────────────────────

test('SCRUM-2003 · campo trampa relleno: se contesta igual que un éxito y NO se entrega', async () => {
  const m = await montar();
  try {
    const r = await post(m.puerto, '/public/consultoria', { ...VALIDA, web: 'http://spam.example' });
    assert.equal(r.status, 200, r.crudo);
    assert.deepEqual(r.json, { ok: true }, 'el robot no debe poder distinguir que lo hemos cazado');
    assert.equal(m.llamadas.length, 0, '🔴 el campo trampa NO frena: la solicitud se entregó');
  } finally { m.cerrar(); }
});

test('SCRUM-2003 · límite por IP: pasado el tope, 429 con el texto de la casa y sin entregar', async () => {
  const m = await montar({ maxPorIp: 3 });
  try {
    const ip = '198.51.100.7';
    for (let i = 0; i < 3; i++) {
      const r = await post(m.puerto, '/public/consultoria', VALIDA, { ip });
      assert.equal(r.status, 200, `petición ${i + 1}: ${r.crudo}`);
    }
    const r = await post(m.puerto, '/public/consultoria', VALIDA, { ip });
    assert.equal(r.status, 429, r.crudo);
    assert.equal(r.json?.error, 'too_many_requests');
    assert.equal(typeof r.json?.message, 'string');
    assert.equal(m.llamadas.length, 3);
    // Otra IP sigue pasando: el tope es por IP, no un cierre general.
    const otra = await post(m.puerto, '/public/consultoria', VALIDA, { ip: '198.51.100.8' });
    assert.equal(otra.status, 200, otra.crudo);
  } finally { m.cerrar(); }
});

test('SCRUM-2003 · las peticiones inválidas y las trampas también GASTAN el cupo de la IP', async () => {
  const m = await montar({ maxPorIp: 2 });
  try {
    const ip = '198.51.100.20';
    await post(m.puerto, '/public/consultoria', { ...VALIDA, web: 'x' }, { ip });
    await post(m.puerto, '/public/consultoria', { nombre: '' }, { ip });
    const r = await post(m.puerto, '/public/consultoria', VALIDA, { ip });
    assert.equal(r.status, 429, 'probar el validador o la trampa no puede salir gratis');
    assert.equal(m.llamadas.length, 0);
  } finally { m.cerrar(); }
});

test('SCRUM-2003 · tope GLOBAL: rotar la IP (X-Forwarded-For) no permite inundar la entrega', async () => {
  // `requestIpForLimit` toma la PRIMERA IP de X-Forwarded-For, que el cliente puede inventarse. El
  // tope por IP solo no basta: este tope cuenta las ENTREGAS de todas las IP juntas.
  const m = await montar({ maxPorIp: 100, maxGlobal: 4 });
  try {
    for (let i = 0; i < 4; i++) {
      const r = await post(m.puerto, '/public/consultoria', VALIDA);
      assert.equal(r.status, 200, r.crudo);
    }
    const r = await post(m.puerto, '/public/consultoria', VALIDA);
    assert.equal(r.status, 429, r.crudo);
    assert.equal(m.llamadas.length, 4);
  } finally { m.cerrar(); }
});

// ── 5 · 🔴 ningún dato del formulario a los logs ────────────────────────────────────────────

test('SCRUM-2003 · 🔴 ni el éxito, ni el fallo, ni el rechazo escriben datos del formulario en el log', async () => {
  const MARCAS = ['NombreMarcaQ7', 'EmpresaMarcaQ7', 'marca.q7@example.com', 'TextoMarcaQ7'];
  const cuerpo = { nombre: MARCAS[0], empresa: MARCAS[1], contacto: MARCAS[2], personas: '1-5', texto: MARCAS[3] };
  const escrito = [];
  const orig = {};
  for (const k of ['log', 'info', 'warn', 'error', 'debug']) {
    orig[k] = console[k];
    console[k] = (...a) => { escrito.push(a.map((x) => (typeof x === 'string' ? x : JSON.stringify(x) ?? String(x))).join(' ')); };
  }
  const m1 = await montar();
  const m2 = await montar({ entregar: async () => { throw new Error('fallo'); } });
  try {
    await post(m1.puerto, '/public/consultoria', cuerpo);                         // éxito
    await post(m2.puerto, '/public/consultoria', cuerpo);                         // la entrega lanza
    await post(m1.puerto, '/public/consultoria', { ...cuerpo, personas: 'x' });   // inválida
    await post(m1.puerto, '/public/consultoria', '{"nombre":"NombreMarcaQ7"', {}); // JSON roto
    await post(port, '/public/consultoria', cuerpo);                              // la app: sin entrega
  } finally {
    for (const k of Object.keys(orig)) console[k] = orig[k];
    m1.cerrar(); m2.cerrar();
  }
  // CONTROL POSITIVO: el espía SÍ ve lo que se escribe (el fallo de la entrega deja su línea).
  assert.ok(escrito.length >= 1, '🔴 ESPÍA CIEGO: no capturó ninguna línea; su «nada filtrado» no vale');
  const filtrado = escrito.filter((l) => MARCAS.some((mk) => l.includes(mk)));
  assert.deepEqual(filtrado, [], `🔴 datos del formulario en el log:\n${filtrado.join('\n')}`);
});
