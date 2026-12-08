// SCRUM-1940 · LOS «QUÉ HAY QUE HACER» PROPIOS DEL PARTE: EL DATO, EL CANDADO Y EL CABLE DEL SERVIDOR.
//
// Columna aditiva `partes_trabajo.que_hay_que_hacer_propio` (JSONB, default '[]'; ALTER en
// `docs/sql/scrum-1940-parte-que-hay-que-hacer-propio.sql`). Se fija, sin base de datos:
//   ① lo que entra por el PATCH (`leerQueHayQueHacerPropio`): lista de textos, recortados, sin vacíos,
//      con topes; lo demás se rechaza entero;
//   ② lo que sale hacia la pantalla (`puntosDelParte`): SIEMPRE una lista de textos;
//   ③ 🔴 el candado: firmado = solo lectura (`permisoDeCampos`, grupo «contenido»); borrador, abierto;
//   ④ no entra en el sello del parte (`contenidoCanonicoParte` no lo lee);
//   ⑤ la ruta lo lee, lo valida y lo sirve en las DOS vistas (técnico y oficina) — por AST del fuente,
//      sin modificar nada;
//   ⑥ el esquema declara la columna, aditiva, y su ALTER está en docs/sql.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const dominio = () => import('../dist/modules/jobs/domain/parteQueHayQueHacer.js');
const parteTrabajo = () => import('../dist/modules/jobs/domain/parteTrabajo.js');

test('SCRUM-1940 ① lo que entra: lista de textos, recortados y sin vacíos; null vacía la lista', async () => {
  const { leerQueHayQueHacerPropio } = await dominio();
  assert.deepEqual(leerQueHayQueHacerPropio(['  Llevar escalera ', '', '   ', 'Avisar al portero']),
    { ok: true, puntos: ['Llevar escalera', 'Avisar al portero'] });
  assert.deepEqual(leerQueHayQueHacerPropio([]), { ok: true, puntos: [] });
  assert.deepEqual(leerQueHayQueHacerPropio(null), { ok: true, puntos: [] });
});

test('SCRUM-1940 ① lo que no es una lista de textos, o se pasa de los topes, se rechaza ENTERO', async () => {
  const { leerQueHayQueHacerPropio, MAX_PUNTOS_PROPIOS, MAX_LARGO_PUNTO } = await dominio();
  const malos = [
    ['un texto suelto', 'Llevar escalera'], ['un número', 7], ['un objeto', { texto: 'x' }],
    ['un número dentro', ['bien', 7]], ['un objeto dentro', [{ texto: 'x' }]], ['null dentro', ['bien', null]],
    ['un punto demasiado largo', ['x'.repeat(MAX_LARGO_PUNTO + 1)]],
    ['demasiados puntos', Array.from({ length: MAX_PUNTOS_PROPIOS + 1 }, (_, i) => `punto ${i}`)],
  ];
  for (const [nombre, valor] of malos) {
    const r = leerQueHayQueHacerPropio(valor);
    assert.equal(r.ok, false, `🔴 (${nombre}) se aceptó`);
    assert.equal(r.error, 'que_hay_que_hacer_invalido', `(${nombre}) código de error`);
    assert.equal(typeof r.message, 'string');
  }
  // Los topes justos SÍ entran (control: no es un rechazo a todo).
  assert.equal(leerQueHayQueHacerPropio(['x'.repeat(MAX_LARGO_PUNTO)]).ok, true);
  assert.equal(leerQueHayQueHacerPropio(Array.from({ length: MAX_PUNTOS_PROPIOS }, (_, i) => `p${i}`)).ok, true);
});

test('SCRUM-1940 ② lo que sale: siempre una lista de textos no vacíos, venga lo que venga de la fila', async () => {
  const { puntosDelParte } = await dominio();
  assert.deepEqual(puntosDelParte(['a', ' b ']), ['a', 'b']);
  for (const raro of [undefined, null, '', 'texto', 7, {}, true]) assert.deepEqual(puntosDelParte(raro), [], `fila con ${JSON.stringify(raro)}`);
  assert.deepEqual(puntosDelParte(['a', 7, null, '  ', { x: 1 }, 'b']), ['a', 'b']);
});

test('SCRUM-1940 ③ 🔴 el candado: firmado (y facturado) = solo lectura; borrador, abierto', async () => {
  const { permisoDeCampos } = await parteTrabajo();
  for (const estado of ['firmado', 'facturado']) {
    const r = permisoDeCampos(estado, ['queHayQueHacerPropio']);
    assert.equal(r.ok, false, `🔴 un parte ${estado} deja tocar sus puntos`);
    assert.equal(r.campo, 'queHayQueHacerPropio');
    assert.equal(r.grupo, 'contenido');
  }
  assert.deepEqual(permisoDeCampos('borrador', ['queHayQueHacerPropio']), { ok: true });
  // Mixta sobre firmado: se rechaza entera aunque venga con precios (que sí estarían abiertos).
  assert.equal(permisoDeCampos('firmado', ['precios', 'queHayQueHacerPropio']).ok, false);
});

test('SCRUM-1940 ④ no entra en el sello: el canónico del parte no lo lee', () => {
  const fuente = fs.readFileSync(path.join(RAIZ, 'src', 'modules', 'jobs', 'domain', 'parteTrabajo.ts'), 'utf8');
  const i = fuente.indexOf('function contenidoCanonicoParte');
  assert.ok(i > 0, '🔴 SUELO: no encuentro `contenidoCanonicoParte`');
  const cuerpo = fuente.slice(i, fuente.indexOf('\n}\n', i));
  assert.ok(cuerpo.length > 200, `🔴 SUELO: el cuerpo leído es de ${cuerpo.length} caracteres`);
  assert.ok(cuerpo.includes('lineas'), '🔴 CONTROL: el canónico lee las líneas y este lector no lo ve');
  assert.ok(!/queHayQueHacer/.test(cuerpo), '🔴 los puntos propios entraron en lo que se firma');
});

test('SCRUM-1940 ⑤ la ruta: el PATCH lo valida con el dominio y las DOS vistas lo sirven (AST del fuente)', () => {
  const ts = require('typescript');
  const archivo = path.join(RAIZ, 'src', 'modules', 'jobs', 'app', 'routes', 'partes.routes.ts');
  const sf = ts.createSourceFile(archivo, fs.readFileSync(archivo, 'utf8'), ts.ScriptTarget.Latest, true);
  const funciones = new Map();
  const visitar = (n) => {
    if (ts.isFunctionDeclaration(n) && n.name) funciones.set(n.name.text, n);
    ts.forEachChild(n, visitar);
  };
  visitar(sf);
  for (const vista of ['serializeParteParaElTecnico', 'serializeParteParaLaOficina']) {
    const f = funciones.get(vista);
    assert.ok(f, `🔴 SUELO: no encuentro ${vista}`);
    const props = [];
    const buscar = (n) => {
      if (ts.isPropertyAssignment(n) && n.name && n.name.getText(sf) === 'queHayQueHacerPropio') props.push(n.initializer.getText(sf));
      ts.forEachChild(n, buscar);
    };
    buscar(f);
    assert.deepEqual(props, ['puntosDelParte(parte.queHayQueHacerPropio)'], `🔴 ${vista} no sirve los puntos por \`puntosDelParte\``);
  }
  // El PATCH: la llamada al validador del dominio sobre el cuerpo, y el dato a `data`.
  const texto = sf.getFullText();
  const patch = texto.slice(texto.indexOf("router.patch('/:id',"), texto.indexOf('respuestaTrasFirmaAjena'));
  assert.ok(patch.length > 1000, '🔴 SUELO: no encuentro el PATCH del parte');
  assert.ok(patch.includes('leerQueHayQueHacerPropio(req.body.queHayQueHacerPropio)'), '🔴 el PATCH no valida con el dominio');
  assert.ok(patch.includes('data.queHayQueHacerPropio = puntos.puntos'), '🔴 el PATCH no guarda los puntos');
  assert.ok(patch.indexOf('permisoDeCampos(') < patch.indexOf('leerQueHayQueHacerPropio('), '🔴 el candado va ANTES de leer los puntos');
});

test('SCRUM-1940 ⑥ el esquema declara la columna (aditiva, con default) y su ALTER está escrito', () => {
  const esquema = fs.readFileSync(path.join(RAIZ, 'prisma', 'schema.prisma'), 'utf8');
  assert.match(esquema, /queHayQueHacerPropio\s+Json\s+@default\("\[\]"\)\s+@map\("que_hay_que_hacer_propio"\)/);
  const sql = fs.readFileSync(path.join(RAIZ, 'docs', 'sql', 'scrum-1940-parte-que-hay-que-hacer-propio.sql'), 'utf8');
  assert.ok(sql.includes(`ALTER TABLE "partes_trabajo" ADD COLUMN "que_hay_que_hacer_propio" JSONB NOT NULL DEFAULT '[]';`));
  assert.ok(!/\b(DROP|RENAME|TRUNCATE|DELETE)\b/.test(sql.split('\n').filter((l) => !l.startsWith('--')).join('\n')), '🔴 el ALTER no es aditivo');
});
