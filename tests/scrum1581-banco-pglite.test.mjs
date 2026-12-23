// tests/scrum1581-banco-pglite.test.mjs — SCRUM-1581
//
// El banco PGlite de la casa (`_banco-pglite.mjs`), contra servidores FABRICADOS: PGlite no es
// dependencia del repo (regla 36) y aquí no se instala ni se salta nada. Lo que se mide es el banco, y
// el defecto que cierra es de protocolo: un servidor que acepta la conexión y se calla, como hace
// `pglite-socket` 0.0.22 con el SSLRequest. Qué está medido contra PGlite de verdad y qué no, en
// `docs/master/SCRUM-1581.md`.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { montarBancoPglite, sondearPostgres, urlDelBanco } from './_banco-pglite.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BANCO = 'tests/_banco-pglite.mjs';
const TOPE_CORTO = 300; // para los que se callan: hay que esperar el tope entero

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // La URL sin el parámetro: el defecto del ticket, tal cual.
    fichero: 'tests/_banco-pglite.mjs',
    de: '?sslmode=disable&connection_limit=1',
    a: '?connection_limit=1',
    cae: 'SCRUM-1581 · ① la URL del banco lleva siempre sslmode=disable, y con ella arranca un servidor que se calla al SSLRequest',
  },
  {
    // El banco da la URL sin mirar si alguien contesta.
    fichero: 'tests/_banco-pglite.mjs',
    de: '    if (!sonda.ok) {',
    a: '    if (false) {',
    cae: 'SCRUM-1581 · ③ el banco no da la URL si el servidor se calla en el arranque: lo dice y para lo que levantó',
  },
  {
    // La sonda se salta el SSLRequest: ya no abre la conexión como Prisma y no ve el fallo.
    fichero: 'tests/_banco-pglite.mjs',
    de: "      if (sslmode === 'disable') { arrancar(); return; }",
    a: '      if (true) { arrancar(); return; }',
    cae: 'SCRUM-1581 · ② sin sslmode=disable, la sonda corta al tope y dice que se quedó en el SSLRequest y qué hacer',
  },
  {
    // Falla el montaje y se deja el servidor y PGlite vivos.
    fichero: 'tests/_banco-pglite.mjs',
    de: '    await parar().catch((alParar) => { error.alParar = alParar; });',
    a: '',
    cae: 'SCRUM-1581 · ③ el banco no da la URL si el servidor se calla en el arranque: lo dice y para lo que levantó',
  },
];

// ── LOS DOBLES ──────────────────────────────────────────────────────────────────────────

const mensaje = (tipo, cuerpo) => {
  const cab = Buffer.alloc(5);
  cab.write(tipo, 0, 'latin1');
  cab.writeInt32BE(4 + cuerpo.length, 1);
  return Buffer.concat([cab, cuerpo]);
};
const AUTENTICADO = mensaje('R', Buffer.alloc(4));
const LISTO = mensaje('Z', Buffer.from('I'));
const RECHAZO = mensaje('E', Buffer.from('SFATAL\0C53300\0Mdemasiadas conexiones\0\0'));

class PGliteFabricado {
  constructor() { PGliteFabricado.ultimo = this; this.ddl = []; this.cerrado = false; }

  async exec(sql) { this.ddl.push(sql); }

  async close() { this.cerrado = true; }
}

/** Un servidor con la forma del de la librería. `alSsl` y `alArrancar` devuelven qué contestar (null = se calla). */
function servidorFabricado({ alSsl, alArrancar }) {
  class ServidorFabricado {
    constructor(opciones) {
      ServidorFabricado.ultimo = this;
      this.opciones = opciones;
      this.recibido = [];
      this.sockets = new Set();
    }

    start() {
      this.servidor = net.createServer((s) => {
        this.sockets.add(s);
        s.on('close', () => this.sockets.delete(s));
        s.on('error', () => {});
        s.on('data', (d) => {
          const esSsl = d.length === 8 && d.readInt32BE(4) === 80877103;
          const esAdios = d[0] === 0x58;
          this.recibido.push(esSsl ? 'ssl' : esAdios ? 'adios' : 'arranque');
          if (esAdios) return;
          const r = esSsl ? alSsl : alArrancar;
          if (r) for (const trozo of r) s.write(trozo);
        });
      });
      return new Promise((ok) => { this.servidor.listen(this.opciones.port, this.opciones.host, ok); });
    }

    stop() {
      for (const s of this.sockets) s.destroy();
      return new Promise((ok) => { this.servidor.close(() => { this.parado = true; ok(); }); });
    }
  }
  return ServidorFabricado;
}
const COMO_LA_0_0_22 = () => servidorFabricado({ alSsl: null, alArrancar: [AUTENTICADO, LISTO] });
const MUDO = () => servidorFabricado({ alSsl: null, alArrancar: null });

/** Monta algo que TIENE que fallar. Si no falla, lo para: un servidor vivo deja la tanda sin acabar. */
const montarYSoltar = async (opciones) => { await (await montarBancoPglite(opciones)).parar(); };

const sinSslmode = (url) => { const u = new URL(url); u.searchParams.delete('sslmode'); return u.href; };

// ── EL BANCO ────────────────────────────────────────────────────────────────────────────

test('SCRUM-1581 · ① la URL del banco lleva siempre sslmode=disable, y con ella arranca un servidor que se calla al SSLRequest', async () => {
  assert.equal(new URL(urlDelBanco(5555)).searchParams.get('sslmode'), 'disable');

  const Servidor = COMO_LA_0_0_22();
  const banco = await montarBancoPglite({ PGlite: PGliteFabricado, PGLiteSocketServer: Servidor, ddl: 'CREATE TABLE t (id int)' });
  const db = PGliteFabricado.ultimo;
  try {
    const u = new URL(banco.url);
    assert.equal(u.searchParams.get('sslmode'), 'disable');
    assert.equal(u.hostname, '127.0.0.1', 'el banco sólo escucha en loopback');
    assert.ok(u.pathname.endsWith('_test'), 'los guards de LIBRO_PG_URL exigen una base acabada en _test');
    assert.equal(Number(u.port), banco.puerto);
    assert.deepEqual(db.ddl, ['CREATE TABLE t (id int)']);
    assert.deepEqual(Servidor.ultimo.recibido, ['arranque', 'adios'],
      'antes de dar la URL se abre UNA conexión de verdad, sin SSLRequest, y se suelta');
  } finally { await banco.parar(); }
  assert.equal(Servidor.ultimo.parado, true);
  assert.equal(db.cerrado, true);
});

test('SCRUM-1581 · ② sin sslmode=disable, la sonda corta al tope y dice que se quedó en el SSLRequest y qué hacer', async () => {
  const banco = await montarBancoPglite({ PGlite: PGliteFabricado, PGLiteSocketServer: COMO_LA_0_0_22() });
  try {
    const url = sinSslmode(banco.url);
    const r = await sondearPostgres(url, { topeMs: TOPE_CORTO });
    assert.equal(r.ok, false);
    assert.equal(r.paso, 'ssl');
    assert.match(r.motivo, /no contesta al SSLRequest en 300 ms/);
    assert.match(r.motivo, /Pon `sslmode=disable` en la URL/);
    assert.ok(!r.motivo.includes(String(banco.puerto)) && !r.motivo.includes('postgresql:'), 'el motivo no lleva la URL');
    // El mismo servidor, con el parámetro: el que cambia el veredicto es el SSL y nada más.
    assert.equal((await sondearPostgres(banco.url)).ok, true);
  } finally { await banco.parar(); }
});

test('SCRUM-1581 · ③ el banco no da la URL si el servidor se calla en el arranque: lo dice y para lo que levantó', async () => {
  const Servidor = MUDO();
  await assert.rejects(
    montarYSoltar({ PGlite: PGliteFabricado, PGLiteSocketServer: Servidor, topeMs: TOPE_CORTO }),
    (e) => {
      assert.equal(e.paso, 'arranque');
      assert.match(e.message, /no termina el arranque en 300 ms/);
      assert.match(e.message, /No es el SSL/);
      return true;
    },
  );
  const parado = Servidor.ultimo.parado;
  if (!parado) await Servidor.ultimo.stop();
  assert.equal(parado, true, 'el servidor se queda escuchando');
  assert.equal(PGliteFabricado.ultimo.cerrado, true, 'PGlite se queda vivo');
});

test('SCRUM-1581 · ④ la sonda distingue los demás finales: contesta N, rechaza, cierra y no hay nadie', async () => {
  const con = (respuestas) => ({ PGlite: PGliteFabricado, PGLiteSocketServer: servidorFabricado(respuestas) });
  // Como la 0.2.14 y la 0.3.4: contesta «N» y sigue sin cifrar. Y el mensaje partido en trozos se junta.
  const actual = await montarBancoPglite(con({
    alSsl: [Buffer.from('N')],
    alArrancar: [AUTENTICADO.subarray(0, 3), AUTENTICADO.subarray(3), LISTO],
  }));
  try {
    assert.equal((await sondearPostgres(sinSslmode(actual.url))).ok, true);
  } finally { await actual.parar(); }

  const nadie = await sondearPostgres(actual.url);
  assert.equal(nadie.ok, false);
  assert.equal(nadie.paso, 'conexion');
  assert.match(nadie.motivo, /ECONNREFUSED/);

  await assert.rejects(montarYSoltar(con({ alSsl: null, alArrancar: [RECHAZO] })), /paso «arranque».*demasiadas conexiones/);
});

test('SCRUM-1581 · ⑤ sin las clases, o con una base que no es desechable, el banco no levanta nada', async () => {
  await assert.rejects(montarBancoPglite(), /necesita las clases/);
  PGliteFabricado.ultimo = null;
  await assert.rejects(
    montarBancoPglite({ PGlite: PGliteFabricado, PGLiteSocketServer: MUDO(), base: 'yaqu' }), /acabar en «_test»/);
  assert.equal(PGliteFabricado.ultimo, null);
});

// ── EL CENSO ────────────────────────────────────────────────────────────────────────────

const CLASE = 'PGLiteSocketServer';
// El paquete o su ejecutable, nombrados en una cadena: un import, un require o un proceso hijo.
const TRAE_EL_SERVIDOR = /^\S*pglite-(socket|server)\S*$/;

/**
 * Por AST (un comentario o un texto que la nombre no cuenta), qué hace UN fichero con el servidor:
 *   · `levanta`: `new PGLiteSocketServer`, también con alias o como miembro;
 *   · `trae`: importa el paquete o nombra su ejecutable;
 *   · `usaElBanco`: llama a `montarBancoPglite`, que es para lo único que hace falta traerlo.
 * No ve: una clase que llega por parámetro con otro nombre, ni un nombre de paquete armado a trozos.
 */
function analizar(rel, fuente) {
  const sf = ts.createSourceFile(rel, fuente, ts.ScriptTarget.Latest, true,
    /\.tsx?$|\.[mc]ts$/.test(rel) ? ts.ScriptKind.TS : ts.ScriptKind.JS);
  const alias = new Set([CLASE]);
  const nuevas = [];
  const r = { levanta: false, trae: false, usaElBanco: false };
  const visitar = (n) => {
    if ((ts.isImportSpecifier(n) || ts.isBindingElement(n)) && n.propertyName?.text === CLASE && ts.isIdentifier(n.name)) {
      alias.add(n.name.text);
    }
    if (ts.isNewExpression(n)) nuevas.push(n.expression);
    if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && n.expression.text === 'montarBancoPglite') r.usaElBanco = true;
    if ((ts.isStringLiteralLike(n) || ts.isTemplateHead(n) || ts.isTemplateMiddle(n) || ts.isTemplateTail(n))
      && TRAE_EL_SERVIDOR.test(n.text)) r.trae = true;
    ts.forEachChild(n, visitar);
  };
  visitar(sf);
  r.levanta = nuevas.some((e) => (ts.isIdentifier(e) && alias.has(e.text))
    || (ts.isPropertyAccessExpression(e) && e.name.text === CLASE));
  return r;
}
const infringe = (a) => a.levanta || (a.trae && !a.usaElBanco);

function poblacion() {
  const salida = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard', '--', 'tests', 'scripts', 'src'],
    { cwd: RAIZ, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  return [...new Set(salida.split('\0'))]
    .filter((f) => /\.([mc]?[jt]s|[jt]sx)$/.test(f) && fs.existsSync(path.join(RAIZ, f)));
}

test('SCRUM-1581 · ⑥ el censo ve cada forma sembrada de levantar el servidor sin el banco, y deja pasar las buenas', () => {
  const PAQUETE = '@electric-sql/pglite' + '-socket';
  const malas = {
    directa: `import { ${CLASE} } from '${PAQUETE}';\nconst s = new ${CLASE}({ db });`,
    alias: `import { ${CLASE} as S } from '${PAQUETE}';\nnew S({ db });`,
    miembro: `const p = await import(ruta);\nnew p.${CLASE}({ db });`,
    desestructurada: `const { ${CLASE}: S } = require(ruta);\nnew S({ db });`,
    'importa sin usar el banco': `const p = await import(\`\${dir}/node_modules/${PAQUETE}/dist/index.js\`);`,
    'ejecutable en un proceso hijo': `spawn('node_modules/.bin/${'pglite' + '-server'}', ['--port', '5433']);`,
    'usa el banco y además levanta otro': `montarBancoPglite({ PGlite, ${CLASE} });\nnew ${CLASE}({ db });`,
  };
  for (const [caso, fuente] of Object.entries(malas)) {
    assert.equal(infringe(analizar('tests/x.mjs', fuente)), true, `el censo no ve: ${caso}`);
  }
  const buenas = {
    'pasa por el banco': `import { ${CLASE} } from '${PAQUETE}';\nawait montarBancoPglite({ PGlite, ${CLASE} });`,
    'sólo lo nombra': `// new ${CLASE}({ db })\nconst aviso = 'no uses ${CLASE} de ${PAQUETE} a mano';`,
  };
  for (const [caso, fuente] of Object.entries(buenas)) {
    assert.equal(infringe(analizar('tests/x.mjs', fuente)), false, `el censo acusa sin motivo: ${caso}`);
  }
});

test('SCRUM-1581 · ⑦ nadie en tests/, scripts/ ni src/ levanta un PGLiteSocketServer sin pasar por el banco', () => {
  const ficheros = poblacion();
  const SUELOS = [
    ['tests/', 500],
    ['scripts/', 100],
    ['src/', 100],
  ];
  for (const [carpeta, suelo] of SUELOS) {
    const n = ficheros.filter((f) => f.startsWith(carpeta)).length;
    assert.ok(n >= suelo, `CIEGO: sólo ${n} ficheros en ${carpeta} (suelo ${suelo})`);
  }
  const acusados = [];
  for (const f of ficheros) {
    const fuente = fs.readFileSync(path.join(RAIZ, f), 'utf8');
    // Sin el nombre no puede haber nada que ver: ahorra el AST de miles de ficheros.
    if (/pglite-?(socket|server)/i.test(fuente) && infringe(analizar(f, fuente))) acusados.push(f);
  }
  // El banco es el ÚNICO que lo levanta, y tiene que salir: es el positivo vivo del censo.
  assert.deepEqual(acusados, [BANCO],
    `Sobre ${ficheros.length} ficheros. Pasa las clases a montarBancoPglite (${BANCO}) en vez de levantar el servidor a mano.`);
});
