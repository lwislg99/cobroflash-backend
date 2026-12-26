// tests/scrum2004-vigilantes-de-consultoria.test.mjs — SCRUM-2004 · la red que SÍ corre siempre
//
// Los cuatro guards de /consultoria (`scripts/guard-consultoria-*.mjs`) necesitan navegador y corren
// fuera de la tanda, en `.github/workflows/consultoria.yml`. Aquí, sin navegador, se sujeta lo que los hace
// valer: que ese workflow los llame a ellos y a todas sus mutaciones, que el JUEZ del texto (puro) diga rojo y verde donde debe —con sus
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
import { MUTACIONES_DE_CONSULTORIA } from '../scripts/_mutaciones-consultoria.mjs';
import { censoDeGuardsDeNavegador } from '../scripts/meta-guard-mutaciones.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const PKG = JSON.parse(fs.readFileSync(path.join(RAIZ, 'package.json'), 'utf8'));
/** Los cuatro, y cuántas mutaciones tiene cada uno. Quitar una es bajar este número a la vista de quien revisa. */
const CUANTAS = { texto: 8, pantalla: 3, 'sin-movimiento': 4, peso: 3 };
const GUARDS = Object.keys(CUANTAS);
/** El workflow sin comentarios: una orden comentada no corre. */
const WORKFLOW = fs.readFileSync(path.join(RAIZ, '.github', 'workflows', 'consultoria.yml'), 'utf8')
  .split('\n').map((l) => l.replace(/(^|\s)#.*$/, '')).join('\n');

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: '.github/workflows/consultoria.yml',
    de: 'run: npm run consultoria:mutaciones -- ${{ matrix.guard }}',
    a: 'run: echo sin mutaciones',
    cae: 'el workflow corre los cuatro guards y todas sus mutaciones',
  },
  {
    fichero: 'scripts/_mutaciones-consultoria.mjs',
    de: '  \'peso\': [',
    a: '  \'contraste\': [],\n  \'peso\': [',
    cae: 'la lista es CERRADA',
  },
  {
    fichero: 'scripts/_mutaciones-consultoria.mjs',
    de: '  \'texto\': [',
    a: '  \'texto\': [], \'texto-fuera\': [',
    cae: 'no falta ninguna mutación',
  },
];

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

test('SCRUM-2004 · el workflow corre los cuatro guards y todas sus mutaciones', () => {
  const ordenes = WORKFLOW.split('\n').map((l) => l.trim());
  assert.ok(WORKFLOW.includes(`guard: [${GUARDS.join(', ')}]`), 'la matriz de consultoria.yml no lleva a los cuatro');
  for (const g of GUARDS) {
    const orden = `consultoria:${g}`;
    assert.equal(PKG.scripts[orden], `node scripts/guard-consultoria-${g}.mjs`);
    assert.ok(fs.existsSync(path.join(RAIZ, 'scripts', `guard-consultoria-${g}.mjs`)), `falta el guard de ${g}`);
    assert.ok(ordenes.includes(`run: npm run ${orden}`), `consultoria.yml ya no llama a ${orden}`);
  }
  assert.equal(PKG.scripts['consultoria:mutaciones'], 'node scripts/mutar-consultoria.mjs');
  assert.ok(ordenes.includes('run: npm run consultoria:mutaciones -- ${{ matrix.guard }}'), 'consultoria.yml ya no corre las mutaciones, o corre sólo algunas');
});

test('SCRUM-2004 · no falta ninguna mutación, y cada una encuentra su sitio en la web', () => {
  const hay = Object.fromEntries(GUARDS.map((g) => [g, (MUTACIONES_DE_CONSULTORIA[g] || []).length]));
  assert.deepEqual(hay, CUANTAS);
  for (const g of GUARDS) for (const m of MUTACIONES_DE_CONSULTORIA[g]) {
    assert.ok(m.cae && m.a !== m.de, `${g}: una mutación que no muta o no dice qué cae`);
    const veces = fs.readFileSync(path.join(RAIZ, m.fichero), 'utf8').split(m.de).length - 1;
    assert.equal(veces, 1, `${g}: «${m.de.slice(0, 50)}» sale ${veces} veces en ${m.fichero}`);
  }
});

test('SCRUM-2004 · la lista es CERRADA: ningún otro guard sale del catálogo común por aquí', () => {
  assert.deepEqual(Object.keys(MUTACIONES_DE_CONSULTORIA).sort(), [...GUARDS].sort());
  assert.deepEqual(fs.readdirSync(path.join(RAIZ, 'scripts')).filter((f) => /^_mutaciones-/.test(f)), ['_mutaciones-consultoria.mjs']);
  // Los que HOY están en el catálogo común siguen en él.
  const comunes = censoDeGuardsDeNavegador().censo.map((c) => path.basename(c.guard));
  for (const g of [
    'guard-lista-de-espera.mjs',
    'guard-lista-trabajos-917.mjs',
    'guard-trabajo-movil-primera-pantalla.mjs',
  ]) assert.ok(comunes.includes(g), `${g} ha salido del catálogo del meta-guard`);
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
