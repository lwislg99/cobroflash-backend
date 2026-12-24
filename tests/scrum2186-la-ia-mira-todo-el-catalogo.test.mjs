// SCRUM-2186 · LA IA DE PRESUPUESTOS MIRA TODO EL CATÁLOGO, no los 40 primeros por orden alfabético.
//
// El defecto: `take: 40, orderBy: { name: 'asc' }`. Con 500 productos, lo que no empieza por las
// primeras letras no llegaba nunca a la IA, y su precio tampoco.
//
// POR EFECTO: corre el `suggestQuoteLines` REAL de dist/ y se lee lo que sale por `fetch`, que es lo que
// recibiría la IA. No sale nada a ninguna IA de verdad: `fetch` está sustituido. La base también es un
// doble, y APLICA `where`, `orderBy`, `take` y `select`: si la consulta pierde el `merchantId`, el doble
// devuelve los productos del otro comercio, igual que haría la base.
import test from 'node:test';
import assert from 'node:assert/strict';

const { config } = await import('../dist/core/config/env.js');
const { PUERTA_GEMINI } = await import('../dist/integrations/gemini.js');
const { prisma } = await import('../dist/core/db/prisma.js');
const { suggestQuoteLines, suggestAlbaranLines } = await import('../dist/modules/ai/domain/ai.service.js');

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // Los catálogos pequeños se recortan: la IA deja de ver lo que antes veía.
    fichero: 'src/modules/ai/domain/catalogoParecido.ts',
    de: 'if (productos.length <= limite) return productos;',
    a: '',
    cae: 'un catálogo de 40 o menos viaja entero',
  },
  {
    // Vuelve el defecto: la base solo entrega los 40 primeros.
    fichero: 'src/modules/ai/domain/ai.service.ts',
    de: "    orderBy: { name: 'asc' }, // todo el catálogo activo",
    a: "    orderBy: { name: 'asc' }, take: 40,",
    cae: 'con 500 productos, el que empieza por Z',
  },
  {
    // Se pierde el comercio en la consulta: entran los productos de otro.
    fichero: 'src/modules/ai/domain/ai.service.ts',
    de: 'where: { merchantId: params.merchantId, isActive: true }, // SCRUM-2186\n',
    a: 'where: { isActive: true },\n',
    cae: 'solo viajan productos activos del comercio que pregunta',
  },
  {
    // Sin tope.
    fichero: 'src/modules/ai/domain/catalogoParecido.ts',
    de: 'if (elegidos.size >= limite) break;',
    a: '',
    cae: 'nunca viajan más de 40',
  },
  {
    // Si nada se parece, no se manda nada: peor que hoy.
    fichero: 'src/modules/ai/domain/catalogoParecido.ts',
    de: 'if (listas.length === 0) return productos.slice(0, limite);',
    a: 'if (listas.length === 0) return [];',
    cae: 'si nada se parece, viajan los mismos 40 de hoy',
  },
  {
    // Las palabras vacías vuelven a contar como parecido.
    fichero: 'src/modules/ai/domain/catalogoParecido.ts',
    de: '!PALABRAS_VACIAS.has(d)',
    a: 'true',
    cae: 'si nada se parece, viajan los mismos 40 de hoy',
  },
  {
    // Sin quitar el plural.
    fichero: 'src/modules/ai/domain/catalogoParecido.ts',
    de: "if (r.endsWith('s')) r = r.slice(0, -1);",
    a: '',
    cae: 'tildes, mayúsculas y plurales sencillos',
  },
  {
    // Sin normalizar tildes ni mayúsculas.
    fichero: 'src/modules/ai/domain/catalogoParecido.ts',
    de: 'normalizeSearch(texto)',
    a: 'texto',
    cae: 'tildes, mayúsculas y plurales sencillos',
  },
  {
    // La palabra con más productos se come el cupo y lo demás que se pidió se queda fuera.
    fichero: 'src/modules/ai/domain/catalogoParecido.ts',
    de: 'listas.sort((a, b) => a.length - b.length);',
    a: 'listas.splice(1);',
    cae: 'una palabra con muchos productos no deja fuera',
  },
  {
    // Sin los sinónimos que la instrucción de la IA ya promete.
    fichero: 'src/modules/ai/domain/catalogoParecido.ts',
    de: 'for (const s of SINONIMOS.get(p) ?? []) buscadas.add(raiz(s));',
    a: '',
    cae: 'los sinónimos que la instrucción de la IA ya promete',
  },
  {
    // SCRUM-2186b · el albarán valorado vuelve a ver solo los 40 primeros.
    fichero: 'src/modules/ai/domain/ai.service.ts',
    de: "          orderBy: { name: 'asc' }, // SCRUM-2186b: entero",
    a: "          orderBy: { name: 'asc' }, take: 40,",
    cae: 'ALBARÁN valorado · el producto de la posición 41 o posterior',
  },
  {
    fichero: 'src/modules/ai/domain/ai.service.ts',
    de: 'where: { merchantId: params.merchantId, isActive: true }, // SCRUM-2186b',
    a: 'where: { isActive: true },',
    cae: 'ALBARÁN valorado · solo productos activos del comercio, y nunca más de 40',
  },
];

const YO = 4242;
const OTRO = 777;

const producto = (name, price, extra = {}) => ({ name, price, merchantId: YO, isActive: true, ...extra });
/** 499 artículos que no se parecen a nada de lo que se dicta aquí, repartidos de la A a la Y. */
const relleno = (n = 499) => Array.from({ length: n }, (_, i) =>
  producto(`${String.fromCharCode(65 + (i % 25))}rticulo${String(i).padStart(3, '0')}`, 10 + i));

/** La base, en memoria: hace lo que se le pide y nada más. */
function doble(filas) {
  return async ({ where = {}, orderBy, take, select } = {}) => {
    let r = filas.filter((f) => Object.entries(where).every(([k, v]) => f[k] === v));
    if (orderBy?.name === 'asc') r = [...r].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    if (take !== undefined) r = r.slice(0, take);
    return select ? r.map((f) => Object.fromEntries(Object.keys(select).map((k) => [k, f[k]]))) : r;
  };
}

/** Corre la sugerencia y devuelve las líneas de catálogo que habría recibido la IA. */
async function loQueRecibeLaIA(filas, description, sugerir = suggestQuoteLines, extra = {}) {
  const antes = { find: prisma.product.findMany, fetch: globalThis.fetch, clave: config.GEMINI_API_KEY, puerta: PUERTA_GEMINI.abierta };
  const cuerpos = [];
  prisma.product.findMany = doble(filas);
  config.GEMINI_API_KEY = 'clave-de-mentira';
  PUERTA_GEMINI.abierta = true;
  globalThis.fetch = async (_url, init) => {
    cuerpos.push(JSON.parse(init.body));
    return new Response(
      JSON.stringify({ candidates: [{ content: { parts: [{ text: '[{"concept":"x","qty":1,"price":1,"tax":0.21}]' }] } }] }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  };
  try {
    await sugerir({ description, merchantId: YO, country: 'ES', currency: 'EUR', ...extra });
  } finally {
    prisma.product.findMany = antes.find;
    globalThis.fetch = antes.fetch;
    config.GEMINI_API_KEY = antes.clave;
    PUERTA_GEMINI.abierta = antes.puerta;
  }
  assert.equal(cuerpos.length, 1, 'CIEGO: la sonda no vio exactamente una petición');
  const texto = cuerpos[0].contents.flatMap((c) => c.parts.map((p) => p.text)).join('\n');
  assert.ok(texto.includes(description), 'CIEGO: lo leído no es el mensaje que recibe la IA');
  return texto.split('\n').filter((l) => l.startsWith('- '));
}

const los40DeHoy = (filas) => filas
  .filter((f) => f.merchantId === YO && f.isActive)
  .sort((a, b) => (a.name < b.name ? -1 : 1)).slice(0, 40)
  .map((f) => `- ${f.name}: ${f.price.toFixed(2)} EUR`);

test('SCRUM-2186 · con 500 productos, el que empieza por Z y se nombra llega a la IA con su precio, y solo él', async () => {
  const filas = [...relleno(), producto('Zócalo de aluminio', 37.5)];
  assert.equal(filas.length, 500);
  assert.deepEqual(await loQueRecibeLaIA(filas, 'poner zócalo en el pasillo'), ['- Zócalo de aluminio: 37.50 EUR']);
});

test('SCRUM-2186 · nunca viajan más de 40, aunque se parezcan 200', async () => {
  const filas = [...relleno(300), ...Array.from({ length: 200 }, (_, i) => producto(`Tubo modelo${i}`, 5))];
  const lineas = await loQueRecibeLaIA(filas, 'cambiar un tubo');
  assert.equal(lineas.length, 40);
  assert.ok(lineas.every((l) => l.startsWith('- Tubo ')));
});

test('SCRUM-2186 · si nada se parece, viajan los mismos 40 de hoy (tampoco cuentan «para», «con», «de»)', async () => {
  const filas = [...relleno(), producto('Zapata de freno para bici con muelle', 9)];
  assert.deepEqual(await loQueRecibeLaIA(filas, 'algo para el salón de casa, con 2 manos'), los40DeHoy(filas));
});

test('SCRUM-2186 · solo viajan productos activos del comercio que pregunta', async () => {
  const filas = [
    ...relleno(),
    producto('Zócalo mío', 10),
    producto('Zócalo retirado', 11, { isActive: false }),
    producto('Zócalo ajeno', 12, { merchantId: OTRO }),
  ];
  assert.deepEqual(await loQueRecibeLaIA(filas, 'zócalo'), ['- Zócalo mío: 10.00 EUR']);
});

test('SCRUM-2186 · tildes, mayúsculas y plurales sencillos no impiden encontrarlo, en los dos sentidos', async () => {
  const casos = [
    ['ZOCALOS', 'Zócalo'], ['zócalo', 'ZOCALOS'],
    ['dos radiadores', 'Radiador'], ['un radiador', 'Radiadores'],
    ['tres llaves', 'Llave'], ['una llave', 'Llaves'],
    ['unas luces', 'Luz'], ['una luz', 'Luces'],
  ];
  for (const [dicho, nombre] of casos) {
    const lineas = await loQueRecibeLaIA([...relleno(), producto(nombre, 20)], dicho);
    assert.deepEqual(lineas, [`- ${nombre}: 20.00 EUR`], `«${dicho}» no encontró «${nombre}»`);
  }
});

test('SCRUM-2186 · una palabra con muchos productos no deja fuera lo demás que se ha pedido', async () => {
  const filas = [
    ...Array.from({ length: 60 }, (_, i) => producto(`Grifo modelo${i}`, 5)),
    ...Array.from({ length: 70 }, (_, i) => producto(`Tubo modelo${i}`, 5)),
    producto('Zócalo', 8),
  ];
  const lineas = await loQueRecibeLaIA(filas, 'un grifo, un tubo y un zócalo');
  assert.equal(lineas.length, 40);
  for (const que of ['Grifo', 'Tubo', 'Zócalo']) {
    assert.ok(lineas.some((l) => l.startsWith(`- ${que}`)), `${que} se pidió y no ha llegado a la IA`);
  }
});

test('SCRUM-2186 · entre muchos parecidos entra el que más coincide, también por su medida', async () => {
  const filas = [
    ...Array.from({ length: 100 }, (_, i) => producto(`Tubo acero ${200 + i}`, 5)),
    producto('Tubo zincado 80', 33),
  ];
  assert.ok((await loQueRecibeLaIA(filas, 'tubo de 80')).includes('- Tubo zincado 80: 33.00 EUR'));
});

test('SCRUM-2186 · los sinónimos que la instrucción de la IA ya promete también encuentran su producto', async () => {
  const casos = [
    ['cambiar el váter', 'Cisterna completa'], ['un inodoro', 'Cisterna completa'],
    ['el calentador', 'Termo eléctrico 80 L'], ['un boiler', 'Termo eléctrico 80 L'],
    ['desagüe embozado', 'Desatasco'], ['una gotera', 'Reparación de fuga'],
    ['un mezclador', 'Grifo monomando'],
  ];
  for (const [dicho, nombre] of casos) {
    const lineas = await loQueRecibeLaIA([...relleno(), producto(nombre, 20)], dicho);
    assert.deepEqual(lineas, [`- ${nombre}: 20.00 EUR`], `«${dicho}» no encontró «${nombre}»`);
  }
});

test('SCRUM-2186 · un catálogo de 40 o menos viaja entero, aunque solo se parezca uno', async () => {
  const filas = [...relleno(38), producto('Toma de corriente', 12), producto('Zócalo', 8)];
  assert.deepEqual(await loQueRecibeLaIA(filas, 'un enchufe y un zócalo'), los40DeHoy(filas));
});

test('SCRUM-2186 · sin productos no se manda catálogo, como hoy', async () => {
  assert.deepEqual(await loQueRecibeLaIA([], 'un grifo'), []);
});

// ═══ SCRUM-2186b · EL ALBARÁN VALORADO, con la misma elección ═══
const enElAlbaran = (filas, dictado, modoValoracion = 'VALORADO') =>
  loQueRecibeLaIA(filas, dictado, suggestAlbaranLines, { modoValoracion });

test('SCRUM-2186b · ALBARÁN valorado · el producto de la posición 41 o posterior llega a la IA con su precio', async () => {
  for (const cuantos of [40, 499]) {
    const filas = [...relleno(cuantos), producto('Zócalo de aluminio', 37.5)];
    const nombres = filas.map((f) => f.name).sort();
    assert.equal(nombres.indexOf('Zócalo de aluminio'), cuantos, 'CIEGO: el zócalo no va el último');
    assert.deepEqual(await enElAlbaran(filas, 'puesto el zócalo del pasillo'), ['- Zócalo de aluminio: 37.50 EUR']);
  }
});

test('SCRUM-2186b · ALBARÁN valorado · solo productos activos del comercio, y nunca más de 40', async () => {
  const filas = [
    ...relleno(),
    producto('Zócalo mío', 10),
    producto('Zócalo retirado', 11, { isActive: false }),
    producto('Zócalo ajeno', 12, { merchantId: OTRO }),
  ];
  assert.deepEqual(await enElAlbaran(filas, 'zócalo'), ['- Zócalo mío: 10.00 EUR']);
  const tubos = [...relleno(300), ...Array.from({ length: 200 }, (_, i) => producto(`Tubo modelo${i}`, 5))];
  assert.equal((await enElAlbaran(tubos, 'cambiado un tubo')).length, 40);
});

test('SCRUM-2186b · ALBARÁN valorado · si nada se parece, los mismos 40 de hoy; sin valorar, ningún producto', async () => {
  const filas = relleno();
  assert.deepEqual(await enElAlbaran(filas, 'algo para el salón'), los40DeHoy(filas));
  assert.deepEqual(await enElAlbaran(filas, 'algo para el salón', 'SIN_VALORAR'), []);
});
