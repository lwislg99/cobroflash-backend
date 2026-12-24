// tests/scrum2004-vigilantes-de-consultoria.test.mjs — SCRUM-2004 · la red que SÍ corre siempre
//
// Los cuatro guards de /consultoria (`scripts/guard-consultoria-*.mjs`) necesitan navegador y corren
// fuera de la tanda, en el job «guards de navegador». Aquí, sin navegador, se sujeta lo que los hace
// valer: que la puerta los recoja, que el JUEZ del texto (puro) diga rojo y verde donde debe —con sus
// mutaciones escritas como casos—, que una firma de otra pantalla no firme ésta, y que los techos de
// peso no bajen de lo medido.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  claveDe, juzgarTexto, firmadasDe, fichasDeConsultoria, RANURA_DE_CONSULTORIA, FIRMADA, TECHOS,
  PATRON_3D, TERCEROS_DECLARADOS,
} from '../scripts/_banco-consultoria.mjs';
import { fuenteDelMedidor } from '../scripts/_contraste-en-pagina.mjs';
import { fueraDeLaTanda } from '../scripts/guards-visuales.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const PKG = JSON.parse(fs.readFileSync(path.join(RAIZ, 'package.json'), 'utf8'));
const GUARDS = ['guard:consultoria-texto', 'guard:consultoria-pantalla', 'guard:consultoria-sin-movimiento', 'guard:consultoria-peso'];

// Una v1 de juguete con la MISMA forma que da el extractor: bloques con sus nodos, y atributos.
const V1 = {
  unidades: new Map([
    ['a', { texto: 'No empezamos por la tecnología: empezamos mirando.', nodos: ['No empezamos por la tecnología: empezamos mirando.'] }],
    ['b', { texto: 'Base de trabajo completaclientes, presupuestos', nodos: ['Base de trabajo completa', 'clientes, presupuestos'] }],
    ['c', { texto: 'Un día con cada equipo. Te llevas: el mapa.', nodos: ['Un día con cada equipo.', 'Te llevas:', 'el mapa.'] }],
  ]),
  atributos: new Map([['d', { donde: 'canvas[aria-label]', texto: 'Maqueta 3D de una empresa' }]]),
};
const FIRMADAS = firmadasDe(V1);
const juzgar = (unidades, atributos = []) => juzgarTexto({ firmadas: FIRMADAS, unidades, atributos });

test('SCRUM-2004 · los cuatro guards están declarados como de navegador y la puerta los recoge', () => {
  const fuera = fueraDeLaTanda(PKG.scripts);
  for (const g of GUARDS) {
    assert.ok(PKG.scripts[g], `${g} no está en package.json`);
    assert.match(PKG.scripts['//' + g] || '', /navegador|puppeteer/i, `${g} sin su //comentario de navegador`);
    assert.ok(fuera.includes(g), `${g} no lo recoge guards:visuales: no correría en ningún sitio`);
    assert.ok(fs.existsSync(path.join(RAIZ, PKG.scripts[g].replace(/^node\s+/, ''))), `${g} apunta a un fichero que no existe`);
  }
});

test('SCRUM-2004 · ✅ la v1 contra sí misma: cero hallazgos (el juez no inventa rojos)', () => {
  assert.deepEqual(juzgar([...V1.unidades.values()], [...V1.atributos.values()]), []);
});

test('SCRUM-2004 · ✅ re-maquetar no es reescribir: espacios, y un bloque partido en sus nodos firmados', () => {
  assert.deepEqual(juzgar([
    { texto: 'No empezamos  por la tecnología:\n empezamos mirando.', nodos: ['No empezamos por la tecnología:', 'empezamos mirando.'] },
    { texto: 'Base de trabajo completa', nodos: ['Base de trabajo completa'] },
    { texto: 'clientes, presupuestos', nodos: ['clientes, presupuestos'] },
    { texto: 'Un día con cada equipo. Te llevas: el mapa.', nodos: ['Un día con cada equipo. ', 'Te llevas:', ' el mapa.'] },
  ]), []);
});

test('SCRUM-2004 · 🔴 MUTACIÓN: una palabra cambiada se denuncia y se nombra', () => {
  const h = juzgar([{ texto: 'No empezamos por la IA: empezamos mirando.', nodos: ['No empezamos por la IA: empezamos mirando.'] }]);
  assert.equal(h.length, 1);
  assert.equal(h[0].tipo, 'texto');
});

test('SCRUM-2004 · 🔴 MUTACIÓN: borrar una palabra DENTRO de un nodo también (el «No» que da la vuelta a la frase)', () => {
  const h = juzgar([{ texto: 'empezamos por la tecnología: empezamos mirando.', nodos: ['empezamos por la tecnología: empezamos mirando.'] }]);
  assert.equal(h.length, 1);
});

test('SCRUM-2004 · 🔴 MUTACIÓN: un bloque nuevo y un atributo nuevo se denuncian', () => {
  const h = juzgar([{ texto: 'Garantía total de ahorro', nodos: ['Garantía total de ahorro'] }], [{ donde: 'img[alt]', texto: 'Equipo feliz' }]);
  assert.deepEqual(h.map((x) => x.tipo), ['texto', 'atributo']);
});

test('SCRUM-2004 · 🔴 un bloque con un nodo firmado y otro NO, se denuncia por el que no', () => {
  const h = juzgar([{ texto: 'Te llevas: un regalo', nodos: ['Te llevas:', 'un regalo'] }]);
  assert.equal(h.length, 1);
  assert.deepEqual(h[0].sinFirma, ['un regalo']);
});

test('SCRUM-2004 · la clave ignora los espacios y nada más', () => {
  assert.equal(claveDe(' Ya Qu \n Consultoría '), 'YaQuConsultoría');
  assert.notEqual(claveDe('Consultoría'), claveDe('consultoría'));
  assert.equal(claveDe('Consulto\u0301ria'), claveDe('Consultória'), 'NFC: la misma letra escrita de dos formas es la misma');
});

test('SCRUM-2004 · 🔒 una firma de OTRA pantalla no firma ésta; una sin firma válida, tampoco', () => {
  const aprob = [
    { ruta: 'docs/microcopy/x-SCRUM-2003-consultoria-formulario.md', ranura: 'consultoria-formulario', aprobada: true, firmante: 'fundador', literales: ['Te respondemos hoy'] },
    { ruta: 'docs/microcopy/x-SCRUM-1-panel.md', ranura: 'panel', aprobada: true, firmante: 'fundador', literales: ['Enviar ahora'] },
    { ruta: 'docs/microcopy/x-SCRUM-2-consultoria-borrador.md', ranura: 'consultoria-borrador', aprobada: false, firmante: 'asesor', literales: ['Oferta limitada'] },
  ];
  const f = fichasDeConsultoria(aprob);
  assert.deepEqual([...f.porClave.keys()], [claveDe('Te respondemos hoy')]);
  assert.equal(f.fichas.length, 2, 'la ficha sin firma se LISTA (para que se firme) aunque no cuente');
});

test('SCRUM-2004 · la ranura de consultoría es exacta: ni «consultorias» ni «panel-consultoria»', () => {
  for (const si of ['consultoria', 'consultoria-formulario', 'consultoria-v2-heroe']) assert.match(si, RANURA_DE_CONSULTORIA);
  for (const no of ['consultorias', 'panel-consultoria', 'consultoria_formulario']) assert.doesNotMatch(no, RANURA_DE_CONSULTORIA);
});

test('SCRUM-2004 · la copia firmada apunta a un commit completo y a su registro de firma', () => {
  assert.match(FIRMADA.commit, /^[0-9a-f]{40}$/);
  const reg = fs.readFileSync(path.join(RAIZ, FIRMADA.registro), 'utf8');
  assert.match(reg, /## GO del fundador[\s\S]*«publica las webs»/, 'el registro que acredita la firma de la página ya no lo dice');
});

test('SCRUM-2004 · los techos son los firmados en c.23341: 400 KB en total y 250 KB de escena', () => {
  assert.ok(Object.isFrozen(TECHOS));
  assert.deepEqual({ ...TECHOS }, { total: 400 * 1024, escena3d: 250 * 1024 });
});

test('SCRUM-2004 · ningún tercero declarado, y la escena de hoy es la que reconoce el patrón', () => {
  assert.deepEqual([...TERCEROS_DECLARADOS], []);
  const web = fs.readdirSync(path.join(RAIZ, 'public', 'consultoria')).filter((f) => PATRON_3D.test('/consultoria/' + f)).sort();
  assert.deepEqual(web, ['cerebro-1120.webp', 'cerebro-640.webp', 'particulas.js']);
  assert.match('/consultoria/modelos/oficina.glb', PATRON_3D);
});

test('SCRUM-2004 · el medidor de contraste se lee de guard-contraste.mjs, y sin él no se da nada por bueno', () => {
  assert.match(fuenteDelMedidor(), /^function medirEnPagina\(\)/);
  assert.throws(() => fuenteDelMedidor(path.join(RAIZ, 'scripts', '_servidor.mjs')), /CIEGO/);
});
