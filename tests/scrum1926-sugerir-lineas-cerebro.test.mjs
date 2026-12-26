// tests/scrum1926-sugerir-lineas-cerebro.test.mjs — SCRUM-1926 · «SUGERIR CON IA», CON NUESTRO CEREBRO
//
// `POST /admin/ai/suggest-quote` pide `presupuesto.sugerir_lineas` al cerebro del comercio. Se mide la
// RUTA real de dist/ por HTTP: con «ninguno» (producción) la respuesta es, byte a byte, la que daba con
// Gemini apagado (SCRUM-1919); con el «falso», salen las líneas ya saneadas. Sin red y sin base.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { bancoDeIa, CUERPO_SIN_IA, YO, OTRO } from './_banco-rutas-ia.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');
const require_ = createRequire(path.join(RAIZ, 'package.json'));
const { crearCerebro, definicionDeTarea, veredictoDelBanco, huellaDelPrompt } = require_('./dist/core/cerebro/cerebro.js');

const TAREA = 'presupuesto.sugerir_lineas';
const RUTA = '/suggest-quote';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { // La tarea con otro id: el botón de la pantalla no saldría jamás.
    fichero: 'src/core/cerebro/cerebro.ts', de: "MEDIDAS['presupuesto.sugerir_lineas'] ?? null", a: "MEDIDAS['importador.mapeo_columnas'] ?? null",
    cae: 'SCRUM-1926 · presupuesto ① registrada' },
  { // La ruta deja de preguntar si se sirve: con «ninguno» ya no contesta lo de siempre.
    fichero: 'src/modules/ai/app/routes/ai.routes.ts', de: "if (!cerebroSirve(cerebro, 'presupuesto.sugerir_lineas')) return aiUnavailable(res);", a: '',
    cae: 'SCRUM-1926 · presupuesto ② con «ninguno»' },
  { // Lo del modelo se entrega sin sanear.
    fichero: 'src/modules/ai/domain/ai.service.ts', de: "    if (!Array.isArray(parsed)) throw new Error('ai_invalid_format');\n    return mapearLineasSugeridas(parsed);",
    a: '    return { lineas: parsed as any, descartadas: [] };',
    cae: 'SCRUM-1926 · presupuesto ③ con el «falso»' },
  { // El catálogo no llega al cerebro: precios inventados.
    fichero: 'src/modules/ai/domain/ai.service.ts', de: 'moneda: params.currency,\n        catalogo: products.map((p) => ({ nombre: p.name, precio: Number(p.price) })),',
    a: 'moneda: params.currency, catalogo: [],',
    cae: 'SCRUM-1926 · presupuesto ④ al cerebro le llega' },
  { // Un plazo vencido se lee como «no configurado».
    fichero: 'src/modules/ai/domain/pedirAlCerebro.ts', de: "tiempo_agotado: 'ai_provider_error',", a: "tiempo_agotado: 'ai_not_configured',",
    cae: 'SCRUM-1926 · presupuesto ⑤ cada fallo' },
];

const banco = await bancoDeIa(require_);
const PRODUCTOS = [
  { name: 'Grifo monomando', price: 85.5, merchantId: YO, isActive: true },
  { name: 'Grifo ajeno', price: 1, merchantId: OTRO, isActive: true },
];

test('SCRUM-1926 · presupuesto ① registrada con el id que la pantalla espera, sin banco y sin servir', () => {
  const d = definicionDeTarea(TAREA);
  assert.ok(d, '🔴 la tarea no está en el registro');
  assert.deepEqual([d.version, d.metrica, d.umbral, d.msMax, d.ultimaMedida], ['1', 'presupuestos_sugeridos_sin_editar', 0.98, 10_000, null]);
  const api = fs.readFileSync(path.join(RAIZ, 'public/dashboard/js/api.js'), 'utf8');
  assert.equal(/sugerirLineasPresupuesto:\s*'([^']+)'/.exec(api)?.[1], TAREA);
  assert.deepEqual(veredictoDelBanco(TAREA, d, huellaDelPrompt(TAREA)), { sirve: false, motivo: 'sin_medida' });
  const modelo = crearCerebro({ adaptador: 'falso', guion: { [TAREA]: { salida: [] } }, comoModelo: true });
  assert.deepEqual(modelo.disponibles(), [], '🔴 un modelo de verdad la serviría sin banco');
});

test('SCRUM-1926 · presupuesto ② con «ninguno», la respuesta es byte a byte la de siempre, y nada sale a la red', async () => {
  // Buena, vacía, larguísima y sin cuerpo: hoy todas reciben lo mismo, antes de validar ni contar.
  for (const cuerpo of [{ description: 'cambiar grifo' }, {}, { description: 'x'.repeat(2001) }, null]) {
    // Y también con la clave puesta y la puerta de Gemini abierta: la ruta ya no pasa por ahí.
    for (const geminiAbierto of [false, true]) {
      const r = await banco.pedir(RUTA, cuerpo, { productos: PRODUCTOS, geminiAbierto });
      assert.equal(r.status, 503);
      assert.equal(r.tipo, 'application/json; charset=utf-8');
      assert.equal(r.texto, CUERPO_SIN_IA);
      assert.deepEqual(r.salidas, [], '🔴 ha salido una petición a la red');
    }
  }
  // El tope de 40/hora no se gasta: a la 50ª sigue contestando lo mismo.
  for (let i = 0; i < 50; i++) assert.equal((await banco.pedir(RUTA, { description: 'g' })).status, 503);
});

test('SCRUM-1926 · presupuesto ③ con el «falso», salen las líneas SANEADAS y las descartadas', async () => {
  const salida = [
    { concept: ' Cambio de grifo ', qty: 2, price: 85.5, tax: 0.21 },
    { concept: 'Desplazamiento', qty: -4, price: 'ni idea', tax: 0.21 },
    { concept: 'Sellado', qty: 1, price: 10, tax: 21 },
  ];
  const cerebro = crearCerebro({ adaptador: 'falso', guion: { [TAREA]: { salida } } });
  const r = await banco.pedir(RUTA, { description: 'cambiar grifo' }, { cerebro, productos: PRODUCTOS });
  assert.equal(r.status, 200);
  assert.deepEqual(JSON.parse(r.texto), {
    lines: [
      { concept: 'Cambio de grifo', qty: 2, price: 85.5, tax: 0.21, supuestos: [] },
      { concept: 'Desplazamiento', qty: 1, price: 0, tax: 0.21, supuestos: ['qty', 'price'] },
    ],
    descartadas: [{ concept: 'Sellado', motivo: 'iva_ilegible' }],
  });
  assert.deepEqual(r.salidas, []);
  assert.deepEqual(r.comercios, [YO], '🔴 el cerebro no se pide para el comercio de la sesión');
  // Con cerebro, las validaciones de siempre siguen en su sitio.
  assert.equal((await banco.pedir(RUTA, {}, { cerebro })).texto, '{"error":"description_required"}');
});

test('SCRUM-1926 · presupuesto ④ al cerebro le llega lo dictado y SOLO el catálogo del comercio', async () => {
  const vistas = [];
  const base = crearCerebro({ adaptador: 'falso', guion: { [TAREA]: { salida: [] } } });
  const cerebro = { ...base, completar: (p) => { vistas.push(p); return base.completar(p); } };
  await banco.pedir(RUTA, { description: 'cambiar grifo' }, { cerebro, productos: PRODUCTOS });
  assert.equal(vistas.length, 1);
  assert.equal(vistas[0].tarea, TAREA);
  assert.deepEqual(vistas[0].entrada, {
    descripcion: 'cambiar grifo', pais: 'ES', moneda: 'EUR', catalogo: [{ nombre: 'Grifo monomando', precio: 85.5 }],
  });
  const numero = { type: 'number' };
  assert.deepEqual(vistas[0].esquemaSalida, {
    type: 'array',
    items: { type: 'object', properties: { concept: { type: 'string' }, qty: numero, price: numero, tax: numero }, required: ['concept', 'qty', 'price', 'tax'] },
  });
});

test('SCRUM-1926 · presupuesto ⑤ cada fallo del cerebro sale con una respuesta que ya existía', async () => {
  const casos = [
    [{ fallo: 'no_disponible' }, 503, 'ai_not_configured'],
    [{ fallo: 'tiempo_agotado' }, 502, 'ai_provider_error'],
    [{ fallo: 'presupuesto_agotado' }, 502, 'ai_provider_error'],
    [{ fallo: 'error' }, 502, 'ai_provider_error'],
    [{ fallo: 'esquema_invalido' }, 422, 'ai_could_not_parse'],
    [{ salida: { lineas: [] } }, 422, 'ai_could_not_parse'],
  ];
  for (const [linea, status, error] of casos) {
    const cerebro = crearCerebro({ adaptador: 'falso', guion: { [TAREA]: linea } });
    const r = await banco.pedir(RUTA, { description: 'cambiar grifo' }, { cerebro });
    assert.deepEqual([r.status, JSON.parse(r.texto).error], [status, error], JSON.stringify(linea));
  }
});
