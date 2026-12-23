// SCRUM-2151 · Cada empresa usa SU IA: el cifrado de la clave y la capa de proveedor.
//
// Lo que tiene que ser verdad:
//   ① la empresa A nunca usa ni ve la clave de la B, ni aunque la fila de A acabe en el sitio de la B;
//   ② la clave no sale en ninguna respuesta, registro ni error;
//   ③ clave borrada, rechazada o ilegible: la función se apaga y lo dice, sin caer en la de otro;
//   ④ sin clave maestra se apaga la función, no el servidor.
//
// Claves FALSAS y sin red: `fetch` se sustituye en cada caso y el de verdad no se llama nunca.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import util from 'node:util';

const C = await import('../dist/core/conexiones/cifradoDeClaves.js');
const P = await import('../dist/core/conexiones/proveedorIa.js');
const G = await import('../dist/core/conexiones/proveedorGemini.js');
const E = await import('../dist/core/conexiones/iaDeLaEmpresa.js');

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'src/core/conexiones/iaDeLaEmpresa.ts',
    de: 'if (err instanceof ErrorDeIa) throw err;',
    a: '',
    cae: 'los intentos: 600 al mes',
  },
  {
    fichero: 'src/core/http/jsonError.ts',
    de: "if (req.path.toLowerCase().startsWith(CON_CLAVE_EN_EL_CUERPO)) return res.status(400).json({ error: 'invalid_json' });",
    a: '',
    cae: 'un JSON roto con una clave dentro',
  },
  {
    // La clave deja de estar atada a su empresa: una fila copiada de A sirve en B.
    fichero: 'src/core/conexiones/cifradoDeClaves.ts',
    de: 'return Buffer.from(`yaqu:conexion-ia:v1:${dueno.merchantId}:${dueno.proveedor}`, \'utf8\');',
    a: 'return Buffer.from(`yaqu:conexion-ia:v1:${dueno.proveedor}`, \'utf8\');',
    cae: 'la fila de A copiada en la B no descifra',
  },
  {
    // El almacén devuelve la fila de otra empresa y nadie lo mira.
    fichero: 'src/core/conexiones/iaDeLaEmpresa.ts',
    de: 'if (!fila || fila.merchantId !== merchantId) return no(\'sin_conexion\');',
    a: 'if (!fila) return no(\'sin_conexion\');',
    cae: 'si el almacén devuelve la fila de otra empresa',
  },
  {
    // La clave se deja imprimir: un console.error(objeto) la escribe en el registro.
    fichero: 'src/core/conexiones/cifradoDeClaves.ts',
    de: 'toJSON(): string { return OCULTA; }',
    a: 'toJSON(): string { return this.#valor; }',
    cae: 'la clave no se deja imprimir',
  },
  {
    // El texto del proveedor viaja dentro del error, y puede citar la clave.
    fichero: 'src/core/conexiones/proveedorGemini.ts',
    de: 'throw new ErrorDeIa(codigoDelFallo(respuesta.status, cuerpo), respuesta.status);',
    a: 'throw Object.assign(new ErrorDeIa(codigoDelFallo(respuesta.status, cuerpo), respuesta.status), { detalle: cuerpo });',
    cae: 'el proveedor cita la clave en su error',
  },
];

// ── Material falso ──────────────────────────────────────────────────────────────────────────
const maestraNueva = () => crypto.randomBytes(32).toString('base64');
const CLAVE_A = 'clave-falsa-de-la-empresa-A-0000000000';
const CLAVE_B = 'clave-falsa-de-la-empresa-B-1111111111';
const CLAVE_INCLUIDA = 'clave-falsa-incluida-2222222222222222';
const A = 101;
const B = 202;
const PETICION = { system: 's', user: 'u' };

const respuestaOk = (texto = 'hola') => new Response(JSON.stringify({
  candidates: [{ content: { parts: [{ text: texto }] } }],
  usageMetadata: { promptTokenCount: 12, candidatesTokenCount: 3, thoughtsTokenCount: 4 },
}), { status: 200 });
const respuestaMala = (status, message, details = []) => new Response(JSON.stringify({ error: { message, details } }), { status });

/** Sustituye `fetch` y el registro; devuelve lo que salió y lo que se escribió. */
async function enBanco(contestar, fn) {
  const fetchReal = globalThis.fetch;
  const metodos = ['log', 'info', 'warn', 'error', 'debug'];
  const consola = metodos.map((m) => console[m]);
  const salidas = [];
  const registro = [];
  globalThis.fetch = async (url, init = {}) => {
    salidas.push({ url: String(url), headers: { ...init.headers }, body: init.body, redirect: init.redirect });
    return contestar(salidas.length, salidas.at(-1));
  };
  metodos.forEach((m) => { console[m] = (...a) => registro.push(util.format(...a)); });
  try {
    return { valor: await fn(), salidas, registro };
  } finally {
    globalThis.fetch = fetchReal;
    metodos.forEach((m, i) => { console[m] = consola[i]; });
  }
}

/** Almacén y libro en memoria, con el mismo contrato que tendrán sobre la base. */
function banco({ filas = [], maestras, incluida = { clave: null, tope: null } } = {}) {
  const rechazadas = [];
  const usos = [];
  const deps = {
    maestras,
    incluida,
    almacen: {
      leer: async (id) => filas.find((f) => f.merchantId === id) ?? null,
      marcarRechazada: async (id, cifrada) => { rechazadas.push([id, cifrada]); },
    },
    libro: {
      reservar: async (u) => {
        if (u.tope !== null && usos.filter((x) => x.resultado !== 'fallo').length >= u.tope) return null;
        usos.push({ ...u, resultado: 'reservado' });
        return usos.length;
      },
      cerrar: async (merchantId, id, cierre) => { Object.assign(usos[id - 1], cierre, { cerradoPor: merchantId }); },
    },
    proveedores: { gemini: G.proveedorGemini },
  };
  return { ia: E.crearIaDeLaEmpresa(deps), rechazadas, usos };
}
const maestras = () => C.leerMaestras(maestraNueva());
const fila = (m, merchantId, clave, extra = {}) => ({
  merchantId, origen: 'propia', proveedor: 'gemini', estado: 'activa',
  claveCifrada: C.cifrarClave(m, { merchantId, proveedor: 'gemini' }, new C.ClaveSecreta(clave)), ...extra,
});
const claveUsada = (s) => s.headers['x-goog-api-key'];

// ── ① Cada una la suya ──────────────────────────────────────────────────────────────────────
test('SCRUM-2151 · CONTROL POSITIVO: cada empresa sale con SU clave, y sólo con la suya', async () => {
  const m = maestras();
  const { ia } = banco({ maestras: m, filas: [fila(m, A, CLAVE_A), fila(m, B, CLAVE_B)] });
  const { salidas } = await enBanco(() => respuestaOk(), async () => {
    for (const id of [A, B, A]) {
      const c = await ia(id);
      assert.equal(c.disponible, true);
      await c.completar('gasto.leer_ticket', PETICION);
    }
  });
  assert.deepEqual(salidas.map(claveUsada), [CLAVE_A, CLAVE_B, CLAVE_A]);
});

test('SCRUM-2151 · la fila de A copiada en la B no descifra, y no sale ninguna petición', async () => {
  const m = maestras();
  const robada = { ...fila(m, A, CLAVE_A), merchantId: B };
  const { ia } = banco({ maestras: m, filas: [robada] });
  const { valor, salidas } = await enBanco(() => respuestaOk(), () => ia(B));
  assert.deepEqual(valor, { disponible: false, motivo: 'clave_ilegible' });
  assert.equal(salidas.length, 0);
});

test('SCRUM-2151 · si el almacén devuelve la fila de otra empresa, no hay conexión', async () => {
  const m = maestras();
  const ia = E.crearIaDeLaEmpresa({
    maestras: m, incluida: { clave: null, tope: null }, proveedores: { gemini: G.proveedorGemini },
    almacen: { leer: async () => fila(m, A, CLAVE_A), marcarRechazada: async () => {} },
    libro: { reservar: async () => 1, cerrar: async () => {} },
  });
  assert.deepEqual(await ia(B), { disponible: false, motivo: 'sin_conexion' });
  assert.equal((await ia(A)).disponible, true, 'control: la misma fila SÍ vale para su dueña');
});

test('SCRUM-2151 · un número de empresa que no es válido no llega ni al almacén', async () => {
  let leidas = 0;
  const m = maestras();
  const { ia } = banco({ maestras: m });
  const espia = E.crearIaDeLaEmpresa({
    maestras: m, incluida: { clave: null, tope: null }, proveedores: {},
    almacen: { leer: async () => { leidas += 1; return null; }, marcarRechazada: async () => {} },
    libro: { reservar: async () => 1, cerrar: async () => {} },
  });
  for (const malo of [undefined, null, 0, -1, 1.5, NaN, '101']) {
    assert.deepEqual(await espia(malo), { disponible: false, motivo: 'sin_conexion' });
  }
  assert.equal(leidas, 0);
  assert.deepEqual(await ia(A), { disponible: false, motivo: 'sin_conexion' });
});

// ── ② La clave no sale ──────────────────────────────────────────────────────────────────────
test('SCRUM-2151 · la clave no se deja imprimir: ni texto, ni JSON, ni inspección, ni propiedades', () => {
  const s = new C.ClaveSecreta(CLAVE_A);
  const formas = [
    String(s), `${s}`, JSON.stringify({ s }), util.inspect(s, { showHidden: true, depth: 9 }), util.format('%o %s %j', s, s, s),
    JSON.stringify(Object.getOwnPropertyNames(s).map((k) => s[k])),
  ];
  for (const f of formas) assert.ok(!f.includes(CLAVE_A), `la clave se ve en: ${f}`);
  assert.equal(s.paraLaCabecera(), CLAVE_A, 'control: la clave está dentro y se puede usar');
});

test('SCRUM-2151 · la clave va en la cabecera, nunca en la dirección ni en el cuerpo, y no sigue redirecciones', async () => {
  const m = maestras();
  const { ia } = banco({ maestras: m, filas: [fila(m, A, CLAVE_A)] });
  const { salidas } = await enBanco(() => respuestaOk(), async () => (await ia(A)).completar('gasto.leer_ticket', PETICION));
  assert.equal(salidas.length, 1);
  assert.equal(claveUsada(salidas[0]), CLAVE_A);
  assert.ok(!salidas[0].url.includes(CLAVE_A) && !String(salidas[0].body).includes(CLAVE_A));
  assert.equal(new URL(salidas[0].url).host, 'generativelanguage.googleapis.com');
  assert.equal(salidas[0].redirect, 'error');
});

test('SCRUM-2151 · el proveedor cita la clave en su error, y no aparece ni en el error ni en el registro', async () => {
  const m = maestras();
  const fallos = [
    () => respuestaMala(400, `API key not valid: ${CLAVE_A}`),
    () => respuestaMala(403, `denied ${CLAVE_A}`),
    () => respuestaMala(500, `boom ${CLAVE_A}`),
    () => new Response(`texto suelto ${CLAVE_A}`, { status: 418 }),
    () => { throw new Error(`fetch failed x-goog-api-key: ${CLAVE_A}`); },
  ];
  for (const contestar of fallos) {
    const { ia } = banco({ maestras: m, filas: [fila(m, A, CLAVE_A)] });
    const { valor: err, registro } = await enBanco(contestar, async () => {
      try { await (await ia(A)).completar('gasto.leer_ticket', PETICION); return null; } catch (e) { return e; }
    });
    assert.ok(err instanceof P.ErrorDeIa, 'el fallo sale con NUESTRO error');
    const visto = [util.inspect(err, { showHidden: true, depth: 9 }), JSON.stringify(err), err.stack, ...registro].join('\n');
    assert.ok(!visto.includes(CLAVE_A), `la clave se ve en:\n${visto}`);
    assert.ok(registro.length > 0, 'control: el fallo SÍ dejó rastro en el registro');
  }
});

test('SCRUM-2151 · lo que ve la pantalla no lleva la clave, ni cifrada, ni sus últimas letras', () => {
  const m = maestras();
  const f = { ...fila(m, A, CLAVE_A), updatedAt: new Date('2026-12-23T10:00:00Z') };
  const v = E.vistaDeConexion(f);
  assert.deepEqual(v, { conectada: true, origen: 'propia', proveedor: 'gemini', estado: 'activa', desde: '2026-12-23T10:00:00.000Z' });
  const texto = JSON.stringify(v);
  assert.ok(!texto.includes(f.claveCifrada) && !texto.includes(CLAVE_A.slice(-4)));
  assert.deepEqual(E.vistaDeConexion(null), { conectada: false });
});

// ── ③ Se apaga y lo dice ────────────────────────────────────────────────────────────────────
test('SCRUM-2151 · clave rechazada: se apaga la de esa empresa y NO se prueba con la incluida', async () => {
  const m = maestras();
  const mia = fila(m, A, CLAVE_A);
  const { ia, rechazadas, usos } = banco({ maestras: m, filas: [mia], incluida: { clave: new C.ClaveSecreta(CLAVE_INCLUIDA), tope: 100 } });
  const { valor: codigo, salidas } = await enBanco(() => respuestaMala(400, 'API key not valid'), async () => {
    try { await (await ia(A)).completar('gasto.leer_ticket', PETICION); return null; } catch (e) { return e.codigo; }
  });
  assert.equal(codigo, 'clave_rechazada');
  assert.deepEqual(salidas.map(claveUsada), [CLAVE_A], 'un solo intento, y con la suya');
  assert.deepEqual(rechazadas, [[A, mia.claveCifrada]], 'se marca ESA clave, por si ya hubiera pegado otra');
  assert.equal(usos[0].resultado, 'fallo');
  assert.deepEqual(await banco({ maestras: m, filas: [{ ...mia, estado: 'rechazada' }], incluida: { clave: new C.ClaveSecreta(CLAVE_INCLUIDA), tope: 100 } }).ia(A),
    { disponible: false, motivo: 'clave_rechazada' });
});

test('SCRUM-2151 · un error que delata cuota gratuita apaga la clave; una cuota sin esa marca, no', async () => {
  const m = maestras();
  const cuota = (id) => respuestaMala(429, 'quota', [{ violations: [{ quotaId: id }] }]);
  const probar = async (id) => {
    const b = banco({ maestras: m, filas: [fila(m, A, CLAVE_A)] });
    const r = await enBanco(() => cuota(id), async () => {
      try { await (await b.ia(A)).completar('gasto.leer_ticket', PETICION); return null; } catch (e) { return e.codigo; }
    });
    return { codigo: r.valor, intentos: r.salidas.length, rechazadas: b.rechazadas.length };
  };
  assert.deepEqual(await probar('GenerateRequestsPerDayPerProjectPerModel-FreeTier'), { codigo: 'clave_gratuita', intentos: 1, rechazadas: 1 });
  assert.deepEqual(await probar('GenerateRequestsPerMinutePerProjectPerModel'), { codigo: 'sin_cuota', intentos: G.MODELOS_GEMINI.length, rechazadas: 0 });
});

test('SCRUM-2151 · un fallo pasajero prueba el modelo de respaldo con la MISMA clave', async () => {
  const m = maestras();
  const { ia, usos } = banco({ maestras: m, filas: [fila(m, A, CLAVE_A)] });
  const { valor, salidas } = await enBanco((n) => (n === 1 ? respuestaMala(503, 'high demand') : respuestaOk('bien')), async () => (await ia(A)).completar('gasto.leer_ticket', PETICION));
  assert.deepEqual(valor, { texto: 'bien', modelo: G.MODELOS_GEMINI[1], tokensEntrada: 12, tokensSalida: 7 });
  assert.deepEqual(salidas.map(claveUsada), [CLAVE_A, CLAVE_A]);
  assert.equal(usos.length, 1, 'el respaldo no cuenta como otro uso');
});

// ── ④ La clave maestra ──────────────────────────────────────────────────────────────────────
test('SCRUM-2151 · sin clave maestra, o mal escrita, se apaga la función y no lanza nada', async () => {
  const buena = maestras();
  const f = fila(buena, A, CLAVE_A);
  for (const mala of [undefined, '', 'corta', crypto.randomBytes(16).toString('base64'), `${maestraNueva()}!`, 'x'.repeat(44)]) {
    const m = C.leerMaestras(mala);
    assert.equal(m, null, `«${mala}» no puede valer como maestra`);
    assert.deepEqual(await banco({ maestras: m, filas: [f] }).ia(A), { disponible: false, motivo: 'sin_maestra' });
    const { valor, salidas } = await enBanco(() => respuestaOk(), () => E.prepararClave({ maestras: m, proveedor: G.proveedorGemini, merchantId: A, clave: CLAVE_A, esDePago: true }));
    assert.deepEqual(valor, { ok: false, motivo: 'sin_maestra' }, 'nunca se guarda sin cifrar');
    assert.equal(salidas.length, 0);
  }
});

test('SCRUM-2151 · cambiar la maestra: con la anterior a mano se sigue leyendo; sin ella, se apaga', async () => {
  const vieja = maestraNueva();
  const nueva = maestraNueva();
  const f = fila(C.leerMaestras(vieja), A, CLAVE_A);
  const conLasDos = C.leerMaestras(nueva, vieja);
  assert.equal((await banco({ maestras: conLasDos, filas: [f] }).ia(A)).disponible, true);
  assert.equal(C.hayQueRecifrar(conLasDos, f.claveCifrada), true);
  const recifrada = { ...f, claveCifrada: C.cifrarClave(conLasDos, { merchantId: A, proveedor: 'gemini' }, C.descifrarClave(conLasDos, { merchantId: A, proveedor: 'gemini' }, f.claveCifrada)) };
  assert.equal(C.hayQueRecifrar(conLasDos, recifrada.claveCifrada), false);
  const soloNueva = C.leerMaestras(nueva);
  assert.equal((await banco({ maestras: soloNueva, filas: [recifrada] }).ia(A)).disponible, true);
  assert.deepEqual(await banco({ maestras: soloNueva, filas: [f] }).ia(A), { disponible: false, motivo: 'clave_ilegible' });
});

test('SCRUM-2151 · lo cifrado no lleva la clave dentro, cambia cada vez y no admite retoques', () => {
  const m = maestras();
  const dueno = { merchantId: A, proveedor: 'gemini' };
  const c1 = C.cifrarClave(m, dueno, new C.ClaveSecreta(CLAVE_A));
  const c2 = C.cifrarClave(m, dueno, new C.ClaveSecreta(CLAVE_A));
  assert.notEqual(c1, c2);
  assert.ok(!c1.includes(CLAVE_A) && !c1.split('.').some((p) => Buffer.from(p, 'base64url').toString('utf8').includes(CLAVE_A)));
  assert.equal(C.descifrarClave(m, dueno, c1).paraLaCabecera(), CLAVE_A);
  const partes = c1.split('.');
  for (let i = 0; i < partes.length; i += 1) {
    const tocada = partes.map((p, j) => (j === i ? (p[0] === 'A' ? 'B' : 'A') + p.slice(1) : p)).join('.');
    assert.equal(C.descifrarClave(m, dueno, tocada), null, `retocada la parte ${i} y aun así descifra`);
  }
  // El sello recortado: GCM acepta sellos cortos si nadie mira el largo.
  const corto = [...partes]; corto[3] = Buffer.from(partes[3], 'base64url').subarray(0, 4).toString('base64url');
  assert.equal(C.descifrarClave(m, dueno, corto.join('.')), null);
});

// ── Guardar y la incluida ───────────────────────────────────────────────────────────────────
test('SCRUM-2151 · guardar: se prueba antes, y sólo una clave que contesta vuelve cifrada', async () => {
  const m = maestras();
  const guardar = (clave, esDePago = true) => () => E.prepararClave({ maestras: m, proveedor: G.proveedorGemini, merchantId: A, clave, esDePago });
  for (const casilla of [false, null, 'true', 1]) {
    const r = await enBanco(() => respuestaOk(), guardar(CLAVE_A, casilla));
    assert.deepEqual([r.valor, r.salidas.length], [{ ok: false, motivo: 'falta_declarar_pago' }, 0]);
  }
  const bien = await enBanco(() => new Response('{"models":[]}', { status: 200 }), guardar(`  ${CLAVE_A}\n`));
  assert.equal(bien.valor.ok, true);
  assert.equal(C.descifrarClave(m, { merchantId: A, proveedor: 'gemini' }, bien.valor.claveCifrada).paraLaCabecera(), CLAVE_A);
  const mal = await enBanco(() => respuestaMala(400, 'API key not valid'), guardar(CLAVE_A));
  assert.deepEqual(mal.valor, { ok: false, motivo: 'clave_rechazada' });
  for (const rara of ['', 'corta', 'con espacios en medio 000000000000', `${CLAVE_A}\r\nx-otra: 1`, 'á'.repeat(40), 7, null]) {
    const r = await enBanco(() => respuestaOk(), guardar(rara));
    assert.deepEqual(r.valor, { ok: false, motivo: 'formato' });
    assert.equal(r.salidas.length, 0, 'una clave con mala forma no sale a la red');
  }
});

test('SCRUM-2151 · la incluida: sin tope decidido no se sirve; con tope, se corta al llegar y no llama', async () => {
  const m = maestras();
  const f = { merchantId: A, origen: 'incluida', proveedor: 'gemini', estado: 'activa', claveCifrada: null };
  const clave = new C.ClaveSecreta(CLAVE_INCLUIDA);
  for (const incluida of [{ clave: null, tope: 5 }, { clave, tope: null }, { clave, tope: 0 }, { clave, tope: NaN }]) {
    assert.deepEqual(await banco({ maestras: m, filas: [f], incluida }).ia(A), { disponible: false, motivo: 'incluida_sin_configurar' });
  }
  const { ia, usos } = banco({ maestras: m, filas: [f], incluida: { clave, tope: 1 } });
  const { valor: codigo, salidas } = await enBanco(() => respuestaOk(), async () => {
    const c = await ia(A);
    await c.completar('gasto.leer_ticket', PETICION);
    try { await c.completar('gasto.leer_ticket', PETICION); return null; } catch (e) { return e.codigo; }
  });
  assert.equal(codigo, 'tope_alcanzado');
  assert.deepEqual(salidas.map(claveUsada), [CLAVE_INCLUIDA]);
  assert.equal(usos.length, 1);
});

test('SCRUM-2151 · la incluida: 200 al mes, y un uso fallido queda apuntado como fallo', async () => {
  assert.equal(E.TOPE_INCLUIDA_AL_MES, 200);
  const f = { merchantId: A, origen: 'incluida', proveedor: 'gemini', estado: 'activa', claveCifrada: null };
  const { ia, usos, rechazadas } = banco({ filas: [f], incluida: { clave: new C.ClaveSecreta(CLAVE_INCLUIDA), tope: 1 } });
  await enBanco((n) => (n === 1 ? respuestaMala(400, 'API key not valid') : respuestaOk()), async () => {
    const c = await ia(A);
    await assert.rejects(c.completar('gasto.leer_ticket', PETICION), (e) => e.codigo === 'clave_rechazada');
    await c.completar('gasto.leer_ticket', PETICION);
  });
  assert.deepEqual(usos.map((u) => u.resultado), ['fallo', 'ok'], 'el fallido no gastó el único uso del tope');
  assert.deepEqual(rechazadas, [], 'que falle NUESTRA clave no apaga la conexión de la empresa');
});

test('SCRUM-2151 · los intentos: 600 al mes sólo en la incluida, y al agotarse no se llama y se dice con su código', async () => {
  const m = maestras();
  const pedidos = [];
  const deps = (fila_, agotado) => ({
    maestras: m, incluida: { clave: new C.ClaveSecreta(CLAVE_INCLUIDA), tope: 200 }, proveedores: { gemini: G.proveedorGemini },
    almacen: { leer: async () => fila_, marcarRechazada: async () => {} },
    libro: { reservar: async (u) => { pedidos.push(u.topeDeIntentos); if (agotado) throw new P.ErrorDeIa('intentos_agotados'); return 1; }, cerrar: async () => {} },
  });
  const incluida = { merchantId: A, origen: 'incluida', proveedor: 'gemini', estado: 'activa', claveCifrada: null };
  const { salidas } = await enBanco(() => respuestaOk(), async () => {
    await (await E.crearIaDeLaEmpresa(deps(incluida, false))(A)).completar('gasto.leer_ticket', PETICION);
    await (await E.crearIaDeLaEmpresa(deps(fila(m, A, CLAVE_A), false))(A)).completar('gasto.leer_ticket', PETICION);
    await assert.rejects((await E.crearIaDeLaEmpresa(deps(incluida, true))(A)).completar('gasto.leer_ticket', PETICION), (e) => e.codigo === 'intentos_agotados');
  });
  assert.deepEqual(pedidos, [600, null, 600], 'la propia la paga la empresa: sin tope nuestro');
  assert.equal(salidas.length, 2, 'agotados los intentos, no sale ninguna petición');
});

test('SCRUM-2151 · un JSON roto con una clave dentro contesta un error fijo, sin citar nada del cuerpo', async () => {
  const { jsonError } = await import('../dist/core/http/jsonError.js');
  const roto = `{"clave":${CLAVE_A}`;
  let mensaje = null;
  try { JSON.parse(roto); } catch (e) { mensaje = e.message; }
  assert.ok(mensaje.includes(CLAVE_A.slice(0, 5)), `CIEGO: el parser ya no cita el cuerpo: ${mensaje}`);
  const contestar = (path) => {
    let salida = null;
    const res = { status: (s) => ({ json: (j) => { salida = [s, j]; } }) };
    jsonError({ type: 'entity.parse.failed', message: mensaje }, { path }, res, () => { salida = 'next'; });
    return salida;
  };
  for (const path of ['/admin/conexion-ia', '/admin/conexion-ia/', '/ADMIN/Conexion-IA']) {
    assert.deepEqual(contestar(path), [400, { error: 'invalid_json' }], path);
  }
  assert.deepEqual(contestar('/admin/customers'), [400, { error: 'invalid_json', details: mensaje }], 'las demás rutas, como estaban');
});

test('SCRUM-2151 · el uso se apunta sin contenido, y si no se puede apuntar no se llama', async () => {
  const m = maestras();
  const { ia, usos } = banco({ maestras: m, filas: [fila(m, A, CLAVE_A)] });
  await enBanco(() => respuestaOk('RESPUESTA-PRIVADA'), async () => (await ia(A)).completar('gasto.leer_ticket', { system: 'sis', user: 'TEXTO-PRIVADO' }));
  assert.deepEqual(usos, [{ merchantId: A, origen: 'propia', proveedor: 'gemini', tarea: 'gasto.leer_ticket', tope: null, topeDeIntentos: null, resultado: 'ok', modelo: G.MODELOS_GEMINI[0], tokensEntrada: 12, tokensSalida: 7, cerradoPor: A }]);

  const roto = E.crearIaDeLaEmpresa({
    maestras: m, incluida: { clave: null, tope: null }, proveedores: { gemini: G.proveedorGemini },
    almacen: { leer: async () => fila(m, A, CLAVE_A), marcarRechazada: async () => {} },
    libro: { reservar: async () => { throw new Error(`base caída ${CLAVE_A}`); }, cerrar: async () => {} },
  });
  const r = await enBanco(() => respuestaOk(), async () => {
    try { await (await roto(A)).completar('gasto.leer_ticket', PETICION); return null; } catch (e) { return e; }
  });
  assert.equal(r.valor.codigo, 'sin_registro');
  assert.equal(r.salidas.length, 0);
  assert.ok(!r.registro.join('\n').includes(CLAVE_A));
});
