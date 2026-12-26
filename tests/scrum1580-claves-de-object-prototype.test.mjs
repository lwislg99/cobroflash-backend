// SCRUM-1580 · UNA CLAVE QUE ESCRIBE OTRO NO PUEDE ACERTAR CON LO HEREDADO DE `Object.prototype`.
//
// `MAPA[clave] || defecto` con clave `constructor` o `__proto__` no da `undefined`: da lo heredado, y el
// defecto no se aplica. Las tres del ticket: el motivo del rechazo (página pública), el recuento de motivos
// (informes) y la unidad que devuelve la IA.
//
// 🔴 DE PASO, en el mismo fichero de métricas, dos mapas por CONCEPTO de línea (`/home` y `/services`) que
// además ESCRIBÍAN en lo heredado: un presupuesto con una línea llamada «__proto__» dejaba `count`, `revenue`
// o `quoted` puestos en `Object.prototype`, o sea en todos los objetos del proceso y de todos los negocios.
//
// Por la app REAL (`_banco-camino-real.mjs`), con los datos doblados y `node-fetch` haciendo de API de decisión.
import test, { after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createRequire } from 'node:module';
import { montarAppReal, sesionesDe } from './_banco-camino-real.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'src/modules/system/app/routes/quoteDecisionLanding.routes.ts',
    de: 'Object.hasOwn(REASON_LABELS, String(reason)) ? REASON_LABELS[String(reason)] : String(reason)',
    a: 'REASON_LABELS[String(reason)] || String(reason)',
    cae: 'el motivo del rechazo viaja como texto',
  },
  {
    fichero: 'src/modules/metrics/domain/metrics.service.ts',
    de: '  const reasonCount: Record<string, number> = Object.create(null);',
    a: '  const reasonCount: Record<string, number> = {};',
    cae: 'el recuento de motivos cuenta',
  },
  {
    fichero: 'src/modules/ai/domain/ai.service.ts',
    de: "  return Object.hasOwn(SINONIMOS_UNIDAD, clave) ? SINONIMOS_UNIDAD[clave] : 'ud';",
    a: "  return SINONIMOS_UNIDAD[clave] ?? 'ud';",
    cae: 'una unidad desconocida cae a ud',
  },
  {
    fichero: 'src/modules/metrics/domain/metrics.service.ts',
    de: '  const conceptCount: Record<string, { count: number; revenue: number }> = Object.create(null);',
    a: '  const conceptCount: Record<string, { count: number; revenue: number }> = {};',
    cae: 'los servicios de Inicio cuentan',
  },
  {
    fichero: 'src/modules/metrics/domain/metrics.service.ts',
    de: '  const stats: Record<string, Stat> = Object.create(null);',
    a: '  const stats: Record<string, Stat> = {};',
    cae: 'la rentabilidad por servicio cuenta',
  },
];

const HEREDADOS = [
  'constructor', '__proto__', 'toString', 'hasOwnProperty', 'valueOf', 'isPrototypeOf',
  'propertyIsEnumerable', 'toLocaleString', '__defineGetter__', '__defineSetter__',
  '__lookupGetter__', '__lookupSetter__',
];

const requiere = createRequire(import.meta.url);
const M = 2; // no el demo (SCRUM-409)
const s = sesionesDe(M, { id: 11, merchantId: M, name: 'Ana', role: 'tecnico', status: 'active' });

// La API de decisión, doblada ANTES de montar la app: apunta el cuerpo que le mandaría la landing.
const enviados = [];
const fFetch = requiere.resolve('node-fetch');
requiere.cache[fFetch] = {
  id: fFetch, filename: fFetch, loaded: true,
  exports: async (_url, init) => { enviados.push(JSON.parse(init.body)); return { ok: true, status: 200, json: async () => ({ ok: true }) }; },
};

const app = await montarAppReal();
const { normalizarUnidad } = requiere('../dist/modules/ai/domain/ai.service.js');
after(() => app.cerrar());

// Lo que un rojo deje puesto en los prototipos se quita, o el caso siguiente mediría el anterior.
const propias = (o) => Object.getOwnPropertyNames(o).sort();
const DE_FABRICA = { proto: propias(Object.prototype), objeto: propias(Object) };
function ensuciado() {
  const sobran = [
    ...propias(Object.prototype).filter((k) => !DE_FABRICA.proto.includes(k)).map((k) => `Object.prototype.${k}`),
    ...propias(Object).filter((k) => !DE_FABRICA.objeto.includes(k)).map((k) => `Object.${k}`),
  ];
  return sobran;
}
afterEach(() => {
  for (const k of propias(Object.prototype)) if (!DE_FABRICA.proto.includes(k)) delete Object.prototype[k];
  for (const k of propias(Object)) if (!DE_FABRICA.objeto.includes(k)) delete Object[k];
});

/** Los presupuestos que cada consulta de métricas ve: dos rechazados por `motivo`, dos aceptados de `concepto`. */
function programar({ motivo = null, concepto = 'Pintura' } = {}) {
  const suma = async () => ({ _sum: { total: 0, amount: 0 }, _count: { id: 0 } });
  const linea = { status: 'accepted', lines: [{ concept: concepto, qty: 2, price: 10 }] };
  app.doble.programar({
    authSession: s.tabla,
    invoice: { aggregate: suma },
    expense: { aggregate: suma },
    quote: {
      aggregate: suma,
      findUnique: async () => ({ id: 9, quoteNumber: 1, revision: 0, merchant: { country: 'ES' } }),
      findMany: async ({ select }) => {
        if (select?.rejectionReason) return [{ rejectionReason: motivo }, { rejectionReason: motivo }];
        if (select?.lines) return [linea, linea];
        return [];
      },
    },
  });
}
const metricas = async (ruta) => {
  const r = await app.pedir(`/admin/metrics/${ruta}`, { token: s.PROPIETARIO });
  assert.equal(r.status, 200, `CIEGO: /admin/metrics/${ruta} contesta ${r.status}: ${r.texto.slice(0, 200)}`);
  return r.json;
};

/** El formulario de rechazo, como lo manda el navegador. Devuelve lo que la landing le pasa a la API. */
function rechazar(reason) {
  const carga = new URLSearchParams({ reason, comment: '' }).toString();
  enviados.length = 0;
  return new Promise((ok, mal) => {
    const req = http.request(`${app.base}/pay/quote/${'a'.repeat(32)}/reject`, {
      method: 'POST', agent: false,
      headers: { 'content-type': 'application/x-www-form-urlencoded', 'content-length': Buffer.byteLength(carga) },
    }, (r) => { r.resume(); r.on('end', () => ok(enviados[0])); });
    req.on('error', mal);
    req.end(carga);
  });
}

test('SCRUM-1580 · SUELO: la lista de nombres es la de Object.prototype en este node', () => {
  assert.deepEqual([...HEREDADOS].sort(), DE_FABRICA.proto);
});

test('SCRUM-1580 · 🔴 el motivo del rechazo viaja como texto, también con un nombre heredado', async () => {
  programar();
  // Controles: el código conocido da su etiqueta y el desconocido viaja tal cual, como siempre.
  assert.equal((await rechazar('price'))?.reason, 'El precio es demasiado alto');
  assert.equal((await rechazar('otro_codigo'))?.reason, 'otro_codigo');
  const mal = [];
  for (const k of HEREDADOS) {
    const cuerpo = await rechazar(k);
    if (cuerpo?.reason !== k) mal.push(`${k} → ${JSON.stringify(cuerpo?.reason)}`);
  }
  assert.deepEqual(mal, [], '🔴 el motivo del cliente se pierde o llega cambiado');
});

test('SCRUM-1580 · 🔴 el recuento de motivos cuenta, también con un nombre heredado', async () => {
  const mal = [];
  for (const k of ['Muy caro', ...HEREDADOS]) {
    programar({ motivo: k });
    const { rejectionReasons } = await metricas('funnel');
    if (JSON.stringify(rejectionReasons) !== JSON.stringify([{ reason: k, count: 2 }])) mal.push(`${k} → ${JSON.stringify(rejectionReasons)}`);
  }
  assert.deepEqual(mal, [], '🔴 el recuento de un motivo no es un número, o el motivo desaparece');
});

test('SCRUM-1580 · 🔴 una unidad desconocida cae a ud, también con un nombre heredado', () => {
  assert.equal(normalizarUnidad('horas'), 'h');
  assert.equal(normalizarUnidad('chorrocientos'), 'ud');
  const mal = HEREDADOS.filter((k) => normalizarUnidad(k) !== 'ud');
  assert.deepEqual(mal, [], '🔴 la unidad de la línea sale con algo heredado');
});

test('SCRUM-1580 · 🔴 los servicios de Inicio cuentan, y no escriben en los objetos de todos', async () => {
  const mal = [];
  for (const k of ['Pintura', ...HEREDADOS]) {
    programar({ concepto: k });
    const { topServices } = await metricas('home');
    if (JSON.stringify(topServices) !== JSON.stringify([{ name: k, count: 2, revenue: 40 }])) mal.push(`${k} → ${JSON.stringify(topServices)}`);
  }
  assert.deepEqual(ensuciado(), [], '🔴 el concepto de una línea ha escrito en los objetos de todo el proceso');
  assert.deepEqual(mal, [], '🔴 el servicio desaparece de Inicio o no se cuenta');
});

test('SCRUM-1580 · 🔴 la rentabilidad por servicio cuenta, y no escribe en los objetos de todos', async () => {
  const mal = [];
  for (const k of ['Pintura', ...HEREDADOS]) {
    programar({ concepto: k });
    const { services } = await metricas('services');
    const espero = [{ name: k, quoted: 2, accepted: 2, acceptanceRate: 100, revenue: 40, avgPrice: 10 }];
    if (JSON.stringify(services) !== JSON.stringify(espero)) mal.push(`${k} → ${JSON.stringify(services)}`);
  }
  assert.deepEqual(ensuciado(), [], '🔴 el concepto de una línea ha escrito en los objetos de todo el proceso');
  assert.deepEqual(mal, [], '🔴 el servicio desaparece del informe o no se cuenta');
});
