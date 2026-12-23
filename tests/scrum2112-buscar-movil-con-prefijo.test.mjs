// tests/scrum2112-buscar-movil-con-prefijo.test.mjs — SCRUM-2112 · buscar un móvil con y sin «+34»
//
// EL DEFECTO (hallazgo de S4 en SCRUM-2063 paso ④, medido aquí corriendo, no leyendo):
// `formasBuscables('010000001')` daba `010000001`, `+010000001` y `34010000001`, pero NO
// `+34010000001`, que es como está guardado un número que se escribió con su «+» (el bot lo busca
// así desde siempre: `whatsappIncoming.routes.ts`, «las DOS GRAFÍAS»). Como la búsqueda por índice
// es por IGUALDAD EXACTA, un cliente guardado como «+34 0…» no salía al buscarlo sin prefijo:
//
//   · el aviso de duplicados del alta (`GET /admin/customers/duplicados`) no avisaba;
//   · el importador viejo (`importarClientes`) lo volvía a dar de alta;
//   · la lista de espera (`clienteParaEspera`) lo encontraba solo por un parche propio.
//
// LO QUE SE MIDE: la matriz entera «cómo está guardado × cómo se teclea» del MISMO número, y cada
// consumidor de `formasBuscables` por su camino real (`dist/`), con la base doblada.
//
// ⚠️ EL BANCO. `prisma.customer` y `prisma.$transaction` se sustituyen MUTANDO el objeto exportado
// (patrón de `scrum1057-duplicados-antes-de-id.test.mjs`): los módulos ya cargados apuntan al mismo
// objeto. El doble evalúa `where` con igualdad EXACTA, como Postgres sin `mode`, y LANZA si le piden
// algo que no sabe evaluar: nunca contesta sin saber. Ningún test escribe en una base real.
//
// Los números van en el rango imposible de SCRUM-262 (`34 0…`), con el índice estable de SCRUM-629.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { reqDeSesion } from './_arnes-de-router.mjs';
import { telefonoDePrueba, tramoNacionalDePrueba } from '../scripts/_telefonos-prueba.mjs';

/**
 * Las mutaciones que tienen que tumbar a este fichero (SCRUM-745; las ejecuta `npm run meta:mutaciones`).
 * La del arreglo: volver a dar el «+» SOLO a la forma tecleada, como antes de SCRUM-2112.
 */
export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/system/domain/identificadoresDuplicados.ts', de: 'for (const f of numericas) { formas.add(f); formas.add(`+${f}`); }', a: 'for (const f of numericas) formas.add(f); formas.add(`+${n}`);',
    cae: 'SCRUM-2112 · 🔴 la matriz: cada forma guardada se encuentra desde cada forma tecleada' },
  { fichero: 'src/modules/system/domain/identificadoresDuplicados.ts', de: 'for (const f of numericas) { formas.add(f); formas.add(`+${f}`); }', a: 'for (const f of numericas) formas.add(f); formas.add(`+${n}`);',
    cae: 'SCRUM-2112 · 🔴 el ALTA avisa: guardado con «+34», buscado sin prefijo' },
  { fichero: 'src/modules/system/domain/identificadoresDuplicados.ts', de: 'for (const f of numericas) { formas.add(f); formas.add(`+${f}`); }', a: 'for (const f of numericas) formas.add(f); formas.add(`+${n}`);',
    cae: 'SCRUM-2112 · 🔴 el importador VIEJO no duplica: guardado con «+34», en el CSV sin prefijo' },
  { fichero: 'src/modules/system/domain/identificadoresDuplicados.ts', de: 'for (const f of numericas) { formas.add(f); formas.add(`+${f}`); }', a: 'for (const f of numericas) formas.add(f); formas.add(`+${n}`);',
    cae: 'SCRUM-2112 · 🔴 la LISTA DE ESPERA reutiliza al cliente guardado con «+34» sin parche propio' },
];

const DIST = pathToFileURL(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist')).href + '/';
const { formasBuscables, buscarCoincidencias } = await import(DIST + 'modules/system/domain/identificadoresDuplicados.js');
const { prisma } = await import(DIST + 'core/db/prisma.js');

const MERCHANT = 7;
const OTRO_MERCHANT = 8;

// ── El MISMO número, en todas sus grafías ─────────────────────────────────────────────────────────
const COMPLETO = telefonoDePrueba(10000001); //          34010000001
const NACIONAL = tramoNacionalDePrueba(10000001); //       010000001
const CON_MAS = `+${COMPLETO}`; //                       +34010000001
const espaciado = (s) => `${s.slice(0, 3)} ${s.slice(3, 6)} ${s.slice(6)}`;
const OTRO_NUMERO = tramoNacionalDePrueba(10000002); //   010000002

/** Cómo puede estar GUARDADO hoy: lo que deja `normalizePhone` (con o sin prefijo) y lo que llega con «+». */
const GUARDADAS = { nacional: NACIONAL, completo: COMPLETO, 'con «+»': CON_MAS };
/** Cómo lo puede TECLEAR alguien (formulario, CSV, lista de espera). */
const TECLEADAS = {
  nacional: NACIONAL,
  'nacional con espacios': espaciado(NACIONAL),
  completo: COMPLETO,
  'con «+»': CON_MAS,
  'con «+» y espacios': `+34 ${espaciado(NACIONAL)}`,
  'con «00»': `00${COMPLETO}`,
};

// ── El banco ─────────────────────────────────────────────────────────────────────────────────────
function casa(fila, where) {
  return Object.entries(where).every(([k, v]) => {
    if (k === 'OR') return v.some((w) => casa(fila, w));
    const actual = fila[k] ?? null;
    if (v && typeof v === 'object') {
      if ('in' in v) return v.in.includes(actual);
      if ('equals' in v && v.mode === 'insensitive') return String(actual ?? '').toLowerCase() === String(v.equals).toLowerCase();
      throw new Error(`🔴 BANCO: no sé evaluar ${k}: ${JSON.stringify(v)}`);
    }
    return actual === v;
  });
}

/** Una tabla de clientes en memoria con lo que piden estos caminos: `findMany`, `findFirst` y `create`. */
function tablaDeClientes(filas) {
  const clientes = filas.map((f) => ({ phone: null, mobile: null, email: null, taxId: null, ...f }));
  const creados = [];
  const proyectar = (f, select) => (select ? Object.fromEntries(Object.keys(select).filter((k) => select[k]).map((k) => [k, f[k] ?? null])) : { ...f });
  const customer = {
    findMany: async ({ where, select } = {}) => clientes.filter((f) => casa(f, where ?? {})).map((f) => proyectar(f, select)),
    findFirst: async ({ where, select } = {}) => { const f = clientes.find((c) => casa(c, where ?? {})); return f ? proyectar(f, select) : null; },
    create: async ({ data }) => { const f = { id: 1000 + creados.length, ...data }; clientes.push(f); creados.push(f); return { id: f.id }; },
  };
  return { clientes, creados, customer };
}

/** Sustituye `prisma.customer` y `prisma.$transaction` mientras dura `fn`, y los devuelve siempre. */
async function conBase(tabla, fn) {
  const original = { customer: prisma.customer, $transaction: prisma.$transaction };
  prisma.customer = tabla.customer;
  prisma.$transaction = async () => { throw new Error('🔴 BANCO: se intentó CREAR un cliente: no encontró al que ya existía'); };
  try {
    return await fn();
  } finally {
    prisma.customer = original.customer;
    prisma.$transaction = original.$transaction;
  }
}

// ═════════════════════════════════════════════════════════════════════════════════════════════════
// ① EL HELPER · la matriz entera, en los DOS sentidos
// ═════════════════════════════════════════════════════════════════════════════════════════════════

test('SCRUM-2112 · 🔴 la matriz: cada forma guardada se encuentra desde cada forma tecleada', () => {
  const fallos = [];
  let celdas = 0;
  for (const [comoGuardada, guardada] of Object.entries(GUARDADAS)) {
    for (const [comoTecleada, tecleada] of Object.entries(TECLEADAS)) {
      celdas++;
      // Control de cada celda: las dos grafías son de VERDAD el mismo número para la comparación
      // canónica. Sin esto, una celda «no encontrada» podría ser de dos números distintos.
      assert.equal(buscarCoincidencias({ id: 0, phone: tecleada }, [{ id: 1, phone: guardada }]).length, 1,
        `SUELO: «${tecleada}» y «${guardada}» no son el mismo número para buscarCoincidencias; la celda no mide nada`);
      if (!formasBuscables(tecleada).includes(guardada)) fallos.push(`guardado ${comoGuardada} «${guardada}» ← tecleado ${comoTecleada} «${tecleada}»`);
    }
  }
  assert.equal(celdas, 18, 'SUELO: la matriz no tiene las 3 × 6 celdas que dice');
  assert.deepEqual(fallos, [],
    `🔴 ${fallos.length} de ${celdas} celdas no encuentran al cliente (búsqueda por igualdad exacta, como el índice):\n  ${fallos.join('\n  ')}`);
});

test('SCRUM-2112 · el arreglo no ensancha: otro número no aparece y el vacío no busca nada', () => {
  assert.equal(formasBuscables(OTRO_NUMERO).some((f) => Object.values(GUARDADAS).includes(f)), false,
    '🔴 las formas de OTRO número incluyen una del primero');
  assert.deepEqual(formasBuscables(''), []);
  assert.deepEqual(formasBuscables(null), []);
  // Un texto que no es teléfono se sigue buscando tal cual, y sólo así (SCRUM-884).
  assert.deepEqual(formasBuscables('ext. 12'), ['ext. 12']);
});

// ═════════════════════════════════════════════════════════════════════════════════════════════════
// ② EL ALTA · `GET /admin/customers/duplicados`, por el router de verdad
// ═════════════════════════════════════════════════════════════════════════════════════════════════

const routerAlta = await (async () => {
  const mod = await import(DIST + 'modules/system/app/routes/customersAdmin.routes.js');
  return mod.default?.default ?? mod.default;
})();

function duplicados(phone) {
  return new Promise((resolve) => {
    const url = `/duplicados?phone=${encodeURIComponent(phone)}`;
    const req = reqDeSesion({ rol: 'admin', method: 'GET', url, headers: {}, query: { phone }, params: {}, merchantId: MERCHANT });
    const res = {
      status(c) { this._c = c; return this; },
      json(b) { resolve({ code: this._c ?? 200, body: b }); return this; },
      send(b) { resolve({ code: this._c ?? 200, body: b }); return this; },
    };
    routerAlta.handle(req, res, (err) => resolve({ notMatched: true, err: err && err.message }));
  });
}

async function avisaElAlta(guardado, tecleado) {
  const tabla = tablaDeClientes([
    { id: 1, merchantId: MERCHANT, name: 'Ana', phone: guardado },
    // El mismo número en OTRO comercio: no puede avisar nunca (regla 2).
    { id: 2, merchantId: OTRO_MERCHANT, name: 'De otro', phone: guardado },
  ]);
  const r = await conBase(tabla, () => duplicados(tecleado));
  assert.ok(!r.notMatched, 'CIEGO: /duplicados no respondió');
  assert.equal(r.code, 200, `CIEGO: /duplicados dio ${r.code} (${JSON.stringify(r.body)})`);
  return r.body.coincidencias.map((c) => c.customerId);
}

test('SCRUM-2112 · CONTROL del banco del alta: la MISMA grafía avisa, y el otro comercio nunca', async () => {
  assert.deepEqual(await avisaElAlta(CON_MAS, CON_MAS), [1], 'SUELO: ni la grafía idéntica avisa; el banco no mide nada');
});

test('SCRUM-2112 · 🔴 el ALTA avisa: guardado con «+34», buscado sin prefijo', async () => {
  assert.deepEqual(await avisaElAlta(CON_MAS, NACIONAL), [1], `🔴 «${NACIONAL}» no encuentra al cliente guardado como «${CON_MAS}»`);
  assert.deepEqual(await avisaElAlta(CON_MAS, espaciado(NACIONAL)), [1]);
});

test('SCRUM-2112 · el ALTA avisa al revés: guardado sin prefijo, buscado con «+34»', async () => {
  assert.deepEqual(await avisaElAlta(NACIONAL, CON_MAS), [1], `🔴 «${CON_MAS}» no encuentra al cliente guardado como «${NACIONAL}»`);
  assert.deepEqual(await avisaElAlta(NACIONAL, `+34 ${espaciado(NACIONAL)}`), [1]);
});

// ═════════════════════════════════════════════════════════════════════════════════════════════════
// ③ LOS IMPORTADORES · el viejo (`importarClientes`) y el del motor (`ejecutarImportacion`)
// ═════════════════════════════════════════════════════════════════════════════════════════════════

const { importarClientes } = await import(DIST + 'modules/system/domain/importarClientes.service.js');
const { leerFichero, analizar } = await import(DIST + 'modules/system/domain/importadorClientes/motor.js');
const { ejecutarImportacion } = await import(DIST + 'modules/system/domain/importadorClientes/ejecutar.js');

/** El `db` que reciben los importadores: transacción con cerrojo y número por empresa (SCRUM-1905). */
function dbDeImportador(tabla) {
  let siguiente = 1;
  const tx = { $executeRaw: async () => 1, merchant: { update: async () => ({ nextCustomerNumber: ++siguiente }) }, customer: tabla.customer };
  return { customer: tabla.customer, $transaction: async (fn) => fn(tx) };
}

async function importarViejo(columna, guardado, tecleado) {
  const tabla = tablaDeClientes([{ id: 1, merchantId: MERCHANT, name: 'Ana', [columna]: guardado }]);
  const mapeo = columna === 'phone' ? { name: 0, phone: 1 } : { name: 0, mobile: 1 };
  const r = await importarClientes(MERCHANT, `nombre;numero\r\nAna;${tecleado}\r\nOtra;${OTRO_NUMERO}`, mapeo, dbDeImportador(tabla));
  assert.deepEqual(r.rechazos, [], 'CIEGO: el CSV de prueba tuvo rechazos');
  // SUELO: la fila de OTRO número sí entra; si no, «0 creados» no distinguiría «encontrado» de «no importa nada».
  assert.ok(tabla.creados.some((c) => c.name === 'Otra'), 'SUELO: la fila de control no entró; el importador no está importando');
  return tabla.creados.filter((c) => c.name === 'Ana').length;
}

test('SCRUM-2112 · 🔴 el importador VIEJO no duplica: guardado con «+34», en el CSV sin prefijo', async () => {
  for (const columna of ['phone', 'mobile']) {
    assert.equal(await importarViejo(columna, CON_MAS, NACIONAL), 0, `🔴 (${columna}) «${NACIONAL}» volvió a dar de alta al cliente guardado como «${CON_MAS}»`);
    assert.equal(await importarViejo(columna, CON_MAS, espaciado(NACIONAL)), 0, `🔴 (${columna}) con espacios, igual`);
  }
});

test('SCRUM-2112 · el importador VIEJO no duplica al revés: guardado sin prefijo, en el CSV con «+34»', async () => {
  for (const columna of ['phone', 'mobile']) {
    assert.equal(await importarViejo(columna, NACIONAL, CON_MAS), 0, `🔴 (${columna}) «${CON_MAS}» volvió a dar de alta a «${NACIONAL}»`);
    assert.equal(await importarViejo(columna, NACIONAL, `+34 ${espaciado(NACIONAL)}`), 0);
  }
});

async function importarMotor(columna, guardado, tecleado) {
  const tabla = tablaDeClientes([{ id: 1, merchantId: MERCHANT, name: 'Ana', [columna]: guardado }]);
  const plan = await analizar(await leerFichero(Buffer.from(`Nombre;Teléfono\nAna Pérez;${tecleado}\nOtra Gil;${OTRO_NUMERO}\n`, 'utf8')));
  const r = await ejecutarImportacion(MERCHANT, plan, dbDeImportador(tabla));
  assert.equal(r.recuento.entrada >= 2, true, 'CIEGO: el plan no leyó las filas');
  assert.ok(tabla.creados.some((c) => c.name === 'Otra Gil'), 'SUELO: la fila de control no entró; el importador no está importando');
  return tabla.creados.filter((c) => c.name === 'Ana Pérez').length;
}

test('SCRUM-2112 · el importador del MOTOR no duplica, guardado con «+34» o sin prefijo', async () => {
  // Medido el 21-dic: el motor ya guarda y busca el número COMPLETO (`telefonosDe` le pone el 34),
  // así que aquí no reproducía el defecto. Se fija para que siga así en los dos sentidos.
  for (const columna of ['phone', 'mobile']) {
    assert.equal(await importarMotor(columna, CON_MAS, NACIONAL), 0, `🔴 (${columna}) «${NACIONAL}» duplicó a «${CON_MAS}»`);
    assert.equal(await importarMotor(columna, NACIONAL, CON_MAS), 0, `🔴 (${columna}) «${CON_MAS}» duplicó a «${NACIONAL}»`);
  }
});

// ═════════════════════════════════════════════════════════════════════════════════════════════════
// ④ LA LISTA DE ESPERA · `clienteParaEspera`, ya sin su parche
// ═════════════════════════════════════════════════════════════════════════════════════════════════

const { clienteParaEspera } = await import(DIST + 'modules/quoteRequests/domain/clienteParaEspera.js');

async function esperaReutiliza(columna, guardado, tecleado) {
  const tabla = tablaDeClientes([
    { id: 1, merchantId: MERCHANT, name: 'Ana', [columna]: guardado },
    { id: 2, merchantId: OTRO_MERCHANT, name: 'De otro', [columna]: guardado },
  ]);
  return conBase(tabla, () => clienteParaEspera(MERCHANT, { nombre: 'Ana', movil: tecleado, waOptOut: false }));
}

test('SCRUM-2112 · 🔴 la LISTA DE ESPERA reutiliza al cliente guardado con «+34» sin parche propio', async () => {
  for (const columna of ['phone', 'mobile']) {
    assert.deepEqual(await esperaReutiliza(columna, CON_MAS, NACIONAL), { customerId: 1, reutilizado: true }, `🔴 (${columna}) «${NACIONAL}» no encontró a «${CON_MAS}»`);
    assert.deepEqual(await esperaReutiliza(columna, CON_MAS, espaciado(NACIONAL)), { customerId: 1, reutilizado: true });
  }
});

test('SCRUM-2112 · la LISTA DE ESPERA reutiliza al revés: guardado sin prefijo, tecleado con «+34»', async () => {
  for (const columna of ['phone', 'mobile']) {
    assert.deepEqual(await esperaReutiliza(columna, NACIONAL, CON_MAS), { customerId: 1, reutilizado: true }, `🔴 (${columna}) «${CON_MAS}» no encontró a «${NACIONAL}»`);
  }
});
