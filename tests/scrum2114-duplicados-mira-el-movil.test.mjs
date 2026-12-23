// tests/scrum2114-duplicados-mira-el-movil.test.mjs — SCRUM-2114 · el aviso de duplicados del alta y el móvil
//
// EL DEFECTO (hallazgo del ayudante de SCRUM-2112, medido aquí corriendo, no leyendo):
// `GET /admin/customers/duplicados` solo busca el número en la columna `phone`. Con el número
// guardado en `phone` avisa; con el MISMO número guardado solo en `mobile` devuelve
// `coincidencias: []`, y se puede dar de alta un duplicado sin aviso.
//
// LO QUE SE MIDE, cada camino por su código real de `dist/` y con la base doblada:
//   ① la ruta: un cliente con el número SOLO en `mobile`, buscado por `?phone=` en la matriz
//      «cómo está guardado (3) × cómo se teclea (6)» de SCRUM-2112;
//   ② la ruta: el móvil del formulario (`?mobile=`) contra un número guardado en `phone` o en `mobile`;
//   ③ la pantalla: el modal de verdad manda el móvil al salir de su campo o al cambiar su prefijo.
//
// Los importadores no están aquí: el del motor ya busca en las dos columnas y lo fija SCRUM-2112;
// el viejo (`importarClientes`) queda fuera, como hueco declarado en `docs/master/SCRUM-2114.md`.
//
// ⚠️ EL BANCO es el de SCRUM-2112: `prisma.customer` se sustituye MUTANDO el objeto exportado, el
// doble evalúa `where` con igualdad EXACTA (como Postgres sin `mode`) y LANZA si le piden algo que
// no sabe evaluar. Ningún test escribe en una base real. Números en el rango imposible de SCRUM-262.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { reqDeSesion } from './_arnes-de-router.mjs';
import { telefonoDePrueba, tramoNacionalDePrueba } from '../scripts/_telefonos-prueba.mjs';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

/**
 * Las mutaciones que tienen que tumbar a este fichero (SCRUM-745; las ejecuta `npm run meta:mutaciones`).
 * Cada una quita UNA pieza del arreglo de SCRUM-2114. La que tumba además el caso de la decisión de
 * `scrum590b` está en el guion `docs/master/evidencias/SCRUM-2114/mutar.mjs`.
 */
export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/system/app/routes/customersAdmin.routes.ts', de: "or.push({ phone: forma }, { mobile: forma });", a: "or.push({ phone: forma });",
    cae: "SCRUM-2114 · 🔴 el ALTA avisa con el número guardado SOLO en `mobile`, en toda la matriz" },
  { fichero: 'src/modules/system/app/routes/customersAdmin.routes.ts', de: "or.push({ phone: forma }, { mobile: forma });", a: "or.push({ phone: forma });",
    cae: "SCRUM-2114 · 🔴 el MÓVIL del formulario (`?mobile=`) avisa contra `phone` y contra `mobile`" },
  { fichero: 'src/modules/system/domain/identificadoresDuplicados.ts', de: "  { campo: 'mobile', canon: canonParaComparar }, // SCRUM-2114 · decisión SCRUM-1656 c.23797\n", a: "",
    cae: "SCRUM-2114 · 🔴 el ALTA avisa con el número guardado SOLO en `mobile`, en toda la matriz" },
  { fichero: 'src/modules/system/domain/identificadoresDuplicados.ts', de: "  { campo: 'mobile', canon: canonParaComparar }, // SCRUM-2114 · decisión SCRUM-1656 c.23797\n", a: "",
    cae: "SCRUM-2114 · 🔴 el MÓVIL del formulario (`?mobile=`) avisa contra `phone` y contra `mobile`" },
  { fichero: 'src/modules/system/app/routes/customersAdmin.routes.ts', de: "const mobile = typeof req.query.mobile === 'string' ? req.query.mobile : null;", a: "const mobile = null;",
    cae: "SCRUM-2114 · 🔴 el MÓVIL del formulario (`?mobile=`) avisa contra `phone` y contra `mobile`" },
  { fichero: 'public/dashboard/js/customersView.js', de: "    if (mobile) params.set(\"mobile\", mobile);\n", a: "",
    cae: "SCRUM-2114 · 🔴 salir del MÓVIL pregunta por el móvil, con su prefijo, y enciende el aviso" },
  { fichero: 'public/dashboard/js/customersView.js', de: "    if (mobile) params.set(\"mobile\", mobile);\n", a: "",
    cae: "SCRUM-2114 · 🔴 cambiar el PREFIJO del móvil vuelve a preguntar, con el prefijo nuevo" },
  { fichero: 'public/dashboard/js/customersView.js', de: "    fieldMovil.input.addEventListener(\"blur\", comprobarDuplicados); // SCRUM-2114\n", a: "",
    cae: "SCRUM-2114 · 🔴 salir del MÓVIL pregunta por el móvil, con su prefijo, y enciende el aviso" },
  { fichero: 'public/dashboard/js/customersView.js', de: "    if (fieldPrefijoMovil) fieldPrefijoMovil.addEventListener(\"change\", comprobarDuplicados);\n", a: "",
    cae: "SCRUM-2114 · 🔴 cambiar el PREFIJO del móvil vuelve a preguntar, con el prefijo nuevo" },
];

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = pathToFileURL(path.join(RAIZ, 'dist')).href + '/';
const { prisma } = await import(DIST + 'core/db/prisma.js');

const MERCHANT = 7;
const OTRO_MERCHANT = 8;

// ── El MISMO número, en todas sus grafías (índice propio, estable: SCRUM-629) ─────────────────────
const COMPLETO = telefonoDePrueba(10000021); //         34010000021
const NACIONAL = tramoNacionalDePrueba(10000021); //      010000021
const CON_MAS = `+${COMPLETO}`; //                      +34010000021
const espaciado = (s) => `${s.slice(0, 3)} ${s.slice(3, 6)} ${s.slice(6)}`;
const OTRO_NUMERO = tramoNacionalDePrueba(10000022); //   010000022

/** Cómo puede estar GUARDADO hoy (lo que deja `normalizePhone`, con o sin prefijo, y lo que llega con «+»). */
const GUARDADAS = { nacional: NACIONAL, completo: COMPLETO, 'con «+»': CON_MAS };
/** Cómo lo puede TECLEAR alguien en el alta. */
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

function tablaDeClientes(filas) {
  const clientes = filas.map((f) => ({ phone: null, mobile: null, email: null, taxId: null, ...f }));
  const creados = [];
  const consultas = [];
  const proyectar = (f, select) => (select ? Object.fromEntries(Object.keys(select).filter((k) => select[k]).map((k) => [k, f[k] ?? null])) : { ...f });
  const customer = {
    findMany: async ({ where, select } = {}) => { consultas.push(where); return clientes.filter((f) => casa(f, where ?? {})).map((f) => proyectar(f, select)); },
    findFirst: async ({ where, select } = {}) => { consultas.push(where); const f = clientes.find((c) => casa(c, where ?? {})); return f ? proyectar(f, select) : null; },
    create: async ({ data }) => { const f = { id: 1000 + creados.length, ...data }; clientes.push(f); creados.push(f); return { id: f.id }; },
  };
  return { clientes, creados, consultas, customer };
}

async function conBase(tabla, fn) {
  const original = { customer: prisma.customer, $transaction: prisma.$transaction };
  prisma.customer = tabla.customer;
  prisma.$transaction = async () => { throw new Error('🔴 BANCO: se intentó escribir'); };
  try {
    return await fn();
  } finally {
    prisma.customer = original.customer;
    prisma.$transaction = original.$transaction;
  }
}

// ═════════════════════════════════════════════════════════════════════════════════════════════════
// ①② LA RUTA · `GET /admin/customers/duplicados`, por el router de verdad
// ═════════════════════════════════════════════════════════════════════════════════════════════════

const routerAlta = await (async () => {
  const mod = await import(DIST + 'modules/system/app/routes/customersAdmin.routes.js');
  return mod.default?.default ?? mod.default;
})();

function duplicados(query) {
  return new Promise((resolve) => {
    const url = `/duplicados?${new URLSearchParams(query).toString()}`;
    const req = reqDeSesion({ rol: 'admin', method: 'GET', url, headers: {}, query, params: {}, merchantId: MERCHANT });
    const res = {
      status(c) { this._c = c; return this; },
      json(b) { resolve({ code: this._c ?? 200, body: b }); return this; },
      send(b) { resolve({ code: this._c ?? 200, body: b }); return this; },
    };
    routerAlta.handle(req, res, (err) => resolve({ notMatched: true, err: err && err.message }));
  });
}

/** Ids de los clientes con los que choca el alta. El mismo número en OTRO comercio no puede avisar nunca (regla 2). */
async function avisa(columna, guardado, query) {
  const tabla = tablaDeClientes([
    { id: 1, merchantId: MERCHANT, name: 'Ana', [columna]: guardado },
    { id: 2, merchantId: OTRO_MERCHANT, name: 'De otro', [columna]: guardado },
  ]);
  const r = await conBase(tabla, () => duplicados(query));
  assert.ok(!r.notMatched, 'CIEGO: /duplicados no respondió');
  assert.equal(r.code, 200, `CIEGO: /duplicados dio ${r.code} (${JSON.stringify(r.body)})`);
  assert.ok(tabla.consultas.length > 0, 'CIEGO: la ruta no preguntó a la base');
  return [...new Set(r.body.coincidencias.map((c) => c.customerId))];
}

test('SCRUM-2114 · CONTROL del banco: el número guardado en `phone` avisa en toda la matriz', async () => {
  // Es lo que ya funcionaba (SCRUM-2112). Sin este suelo, un «no avisa» del móvil podría ser del banco.
  const fallos = [];
  let celdas = 0;
  for (const [comoGuardada, guardada] of Object.entries(GUARDADAS)) {
    for (const [comoTecleada, tecleada] of Object.entries(TECLEADAS)) {
      celdas++;
      const ids = await avisa('phone', guardada, { phone: tecleada });
      if (ids.join() !== '1') fallos.push(`phone ${comoGuardada} «${guardada}» ← ${comoTecleada} «${tecleada}»: ${JSON.stringify(ids)}`);
    }
  }
  assert.equal(celdas, 18, 'SUELO: la matriz no tiene las 3 × 6 celdas');
  assert.deepEqual(fallos, [], `SUELO: ni el teléfono fijo avisa; el banco no mide nada:\n  ${fallos.join('\n  ')}`);
});

test('SCRUM-2114 · 🔴 el ALTA avisa con el número guardado SOLO en `mobile`, en toda la matriz', async () => {
  const fallos = [];
  let celdas = 0;
  for (const [comoGuardada, guardada] of Object.entries(GUARDADAS)) {
    for (const [comoTecleada, tecleada] of Object.entries(TECLEADAS)) {
      celdas++;
      const ids = await avisa('mobile', guardada, { phone: tecleada });
      if (ids.join() !== '1') fallos.push(`mobile ${comoGuardada} «${guardada}» ← ${comoTecleada} «${tecleada}»: ${JSON.stringify(ids)}`);
    }
  }
  assert.equal(celdas, 18, 'SUELO: la matriz no tiene las 3 × 6 celdas');
  assert.deepEqual(fallos, [],
    `🔴 ${fallos.length} de ${celdas} celdas no avisan con el número guardado solo en el móvil:\n  ${fallos.join('\n  ')}`);
});

test('SCRUM-2114 · 🔴 el MÓVIL del formulario (`?mobile=`) avisa contra `phone` y contra `mobile`', async () => {
  const fallos = [];
  for (const columna of ['phone', 'mobile']) {
    for (const [comoGuardada, guardada] of Object.entries(GUARDADAS)) {
      for (const [comoTecleada, tecleada] of Object.entries(TECLEADAS)) {
        const ids = await avisa(columna, guardada, { mobile: tecleada });
        if (ids.join() !== '1') fallos.push(`${columna} ${comoGuardada} «${guardada}» ← móvil ${comoTecleada} «${tecleada}»: ${JSON.stringify(ids)}`);
      }
    }
  }
  assert.deepEqual(fallos, [], `🔴 ${fallos.length} de 36 celdas no avisan por el móvil tecleado:\n  ${fallos.join('\n  ')}`);
});

test('SCRUM-2114 · el arreglo no ensancha: otro número, el vacío y el propio cliente no avisan', async () => {
  for (const columna of ['phone', 'mobile']) {
    assert.deepEqual(await avisa(columna, CON_MAS, { phone: OTRO_NUMERO }), [], `🔴 (${columna}) otro número avisa`);
    assert.deepEqual(await avisa(columna, CON_MAS, { mobile: OTRO_NUMERO }), [], `🔴 (${columna}) otro móvil avisa`);
  }
  // Sin identificadores no se pregunta a la base (devolver «todos» sería el peor default).
  const vacia = tablaDeClientes([{ id: 1, merchantId: MERCHANT, name: 'Ana', mobile: CON_MAS }]);
  const r = await conBase(vacia, () => duplicados({ phone: '', mobile: '' }));
  assert.deepEqual(r.body, { coincidencias: [] });
  assert.equal(vacia.consultas.length, 0, '🔴 con todo vacío se ha preguntado a la base');
  // Editando a un cliente, su propio móvil no avisa.
  const propio = tablaDeClientes([{ id: 1, merchantId: MERCHANT, name: 'Ana', mobile: CON_MAS }]);
  const r2 = await conBase(propio, () => duplicados({ mobile: NACIONAL, excluirId: '1' }));
  assert.deepEqual(r2.body, { coincidencias: [] }, '🔴 editar a un cliente avisa de que choca consigo mismo');
});

// ═════════════════════════════════════════════════════════════════════════════════════════════════
// ③ LA PANTALLA · el modal de alta de VERDAD (banco de vistas), no su texto
// ═════════════════════════════════════════════════════════════════════════════════════════════════
//
// Se monta `renderCustomersView` con sus scripts reales (patrón de `scrum590b`), se escribe en los
// campos, se SALE del campo y se mira la petición que sale a `/admin/customers/duplicados` y si el
// aviso se enciende. El servidor está doblado: contesta una coincidencia a cualquier pregunta.

/** Monta el modal, escribe y dispara `evento` en el control `disparo`. Devuelve lo que salió por la red. */
async function comprobarDesdeLaPantalla({ fijo = '', movil = '', prefijoMovil = null, disparo, evento }) {
  const peticiones = [];
  const banco = cargarDashboard(RAIZ, {
    datos: (url, opciones) => {
      peticiones.push({ url: String(url || ''), opciones });
      return /\/admin\/customers\/duplicados\?/.test(String(url || ''))
        ? { coincidencias: [{ campo: 'mobile', campoExistente: 'phone', customerId: 9, customerName: 'Ana' }] }
        : [];
    },
  });
  assert.deepEqual(banco.fallos, [], 'CIEGO: un script del panel no cargó');
  const r = await pintarVista(banco, 'renderCustomersView');
  assert.equal(r.error, null, `CIEGO: la vista de Clientes no montó: ${r.error && r.error.message}`);
  banco.ctx.altaClienteModal.abrirNuevo({});

  const nodos = todos(banco.ctx.document.body);
  const control = (nombre) => {
    const encontrados = nodos.filter((n) => n.name === nombre);
    assert.equal(encontrados.length, 1, `CIEGO: esperaba UN control \`${nombre}\` en el modal y hay ${encontrados.length}`);
    return encontrados[0];
  };
  const avisos = nodos.filter((n) => String(n.className || '').split(/\s+/).includes('aviso-duplicado'));
  assert.equal(avisos.length, 1, `CIEGO: esperaba UN aviso de duplicado en el modal y hay ${avisos.length}`);
  assert.equal(avisos[0].hidden, true, 'SUELO: el aviso nace encendido; no se podría ver que lo enciende la comprobación');

  control('phone').value = fijo;
  control('mobile').value = movil;
  if (prefijoMovil) control('prefijoPaisMovil').value = prefijoMovil;
  const oyentes = control(disparo).disparar(evento);
  for (let i = 0; i < 20; i++) await new Promise((res) => setImmediate(res)); // la comprobación es async

  const consultas = peticiones.filter((p) => /\/admin\/customers\/duplicados\?/.test(p.url));
  const params = consultas.length ? Object.fromEntries(new URLSearchParams(consultas.at(-1).url.split('?')[1])) : null;
  return { oyentes, consultas: consultas.length, params, avisoVisible: avisos[0].hidden === false };
}

test('SCRUM-2114 · CONTROL del banco de vistas: salir del FIJO pregunta por el fijo y enciende el aviso', async () => {
  const r = await comprobarDesdeLaPantalla({ fijo: NACIONAL, disparo: 'phone', evento: 'blur' });
  assert.ok(r.oyentes > 0, 'SUELO: el fijo no tiene oyente de salida');
  assert.equal(r.consultas, 1, 'SUELO: salir del fijo no preguntó por duplicados; el banco no mide nada');
  assert.equal(r.params.phone, COMPLETO, 'SUELO: el fijo no sale con su prefijo');
  assert.equal('mobile' in r.params, false, 'con el móvil vacío no se manda `mobile`');
  assert.equal(r.avisoVisible, true, 'SUELO: con coincidencias el aviso no se enciende');
});

test('SCRUM-2114 · 🔴 salir del MÓVIL pregunta por el móvil, con su prefijo, y enciende el aviso', async () => {
  const r = await comprobarDesdeLaPantalla({ movil: NACIONAL, disparo: 'mobile', evento: 'blur' });
  assert.ok(r.oyentes > 0, '🔴 salir del campo del móvil no comprueba duplicados (no tiene oyente)');
  assert.equal(r.consultas, 1, '🔴 salir del móvil no preguntó por duplicados');
  assert.equal(r.params.mobile, COMPLETO, `🔴 el móvil no viaja como prefijo + número: ${JSON.stringify(r.params)}`);
  assert.equal(r.avisoVisible, true, '🔴 un móvil que ya tiene otro cliente no enciende el aviso');
});

test('SCRUM-2114 · 🔴 cambiar el PREFIJO del móvil vuelve a preguntar, con el prefijo nuevo', async () => {
  const r = await comprobarDesdeLaPantalla({ movil: NACIONAL, prefijoMovil: '351', disparo: 'prefijoPaisMovil', evento: 'change' });
  assert.ok(r.oyentes > 0, '🔴 cambiar el prefijo del móvil no comprueba duplicados (no tiene oyente)');
  assert.equal(r.consultas, 1, '🔴 cambiar el prefijo del móvil no preguntó por duplicados');
  assert.equal(r.params.mobile, `351${NACIONAL}`, `🔴 el móvil no lleva el prefijo elegido: ${JSON.stringify(r.params)}`);
});

test('SCRUM-2114 · sin ningún número, salir del móvil no pregunta (el vacío no busca nada)', async () => {
  const r = await comprobarDesdeLaPantalla({ disparo: 'mobile', evento: 'blur' });
  assert.ok(r.oyentes > 0, 'SUELO: el móvil no tiene oyente; «no preguntó» no mediría nada');
  assert.equal(r.consultas, 0, '🔴 con todo vacío se preguntó por duplicados');
  assert.equal(r.avisoVisible, false);
});
