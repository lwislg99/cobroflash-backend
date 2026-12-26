// tests/scrum1926b-albaran-lineas-cerebro.test.mjs — SCRUM-1926 · LAS LÍNEAS DICTADAS DEL ALBARÁN, CON NUESTRO CEREBRO
//
// `POST /admin/ai/suggest-albaran-lines` pide `albaran.sugerir_lineas` al cerebro del comercio. Igual que la
// del presupuesto: la RUTA real por HTTP, idéntica con «ninguno» y saneada con el «falso». Lo propio de esta
// ruta es que en un albarán SIN_VALORAR no sale un precio aunque el cerebro lo diga (SCRUM-71).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { bancoDeIa, CUERPO_SIN_IA, YO, OTRO } from './_banco-rutas-ia.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');
const require_ = createRequire(path.join(RAIZ, 'package.json'));
const { crearCerebro, definicionDeTarea, veredictoDelBanco, huellaDelPrompt } = require_('./dist/core/cerebro/cerebro.js');

const TAREA = 'albaran.sugerir_lineas';
const RUTA = '/suggest-albaran-lines';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { // Nace con una medida que no es suya.
    fichero: 'src/core/cerebro/cerebro.ts', de: "MEDIDAS['albaran.sugerir_lineas'] ?? null", a: "MEDIDAS['importador.mapeo_columnas'] ?? null",
    cae: 'SCRUM-1926 · albarán ① registrada' },
  { // La ruta deja de preguntar si se sirve: con «ninguno» ya no contesta lo de siempre.
    fichero: 'src/modules/ai/app/routes/ai.routes.ts', de: "if (!cerebroSirve(cerebro, 'albaran.sugerir_lineas')) return aiUnavailable(res);", a: '',
    cae: 'SCRUM-1926 · albarán ② con «ninguno»' },
  { // Un precio que el profesional no puso, en un papel que firma el cliente.
    fichero: 'src/modules/ai/domain/ai.service.ts', de: 'return sanearLineasAlbaran(salida, params.modoValoracion);', a: "return sanearLineasAlbaran(salida, 'VALORADO');",
    cae: 'SCRUM-1926 · albarán ③ SIN_VALORAR' },
  { // El cerebro no se entera de si el albarán lleva precios.
    fichero: 'src/modules/ai/domain/ai.service.ts', de: '        modoValoracion: params.modoValoracion,\n', a: '',
    cae: 'SCRUM-1926 · albarán ④ VALORADO' },
  { // La ruta se olvida de pasar el cerebro: vuelve el camino de Gemini.
    fichero: 'src/modules/ai/app/routes/ai.routes.ts', de: "'VALORADO' : 'SIN_VALORAR',\n      cerebro,", a: "'VALORADO' : 'SIN_VALORAR',",
    cae: 'SCRUM-1926 · albarán ③ SIN_VALORAR' },
];

const banco = await bancoDeIa(require_);
const flags = { VOICE_ALBARAN_ENABLED: true };
const albaranes = [
  { id: 1, merchantId: YO, modoValoracion: 'SIN_VALORAR', estado: 'borrador' },
  { id: 2, merchantId: YO, modoValoracion: 'VALORADO', estado: 'borrador' },
  { id: 3, merchantId: YO, modoValoracion: 'VALORADO', estado: 'emitido' },
  { id: 4, merchantId: OTRO, modoValoracion: 'VALORADO', estado: 'borrador' },
];
const productos = [
  { name: 'Grifo monomando', price: 85.5, merchantId: YO, isActive: true },
  { name: 'Grifo ajeno', price: 1, merchantId: OTRO, isActive: true },
];
const SALIDA = [{ concepto: 'Sustitución de grifo', cantidad: 2, unidad: 'uds.', precioUnitario: 85.5, tipoIva: 0.21 }];
const doble = () => crearCerebro({ adaptador: 'falso', guion: { [TAREA]: { salida: SALIDA } } });

/** El doble, apuntando lo que se le pide. */
function espia() {
  const vistas = [];
  const base = doble();
  return { vistas, cerebro: { ...base, completar: (p) => { vistas.push(p); return base.completar(p); } } };
}

test('SCRUM-1926 · albarán ① registrada con el id que la pantalla espera, sin banco y sin servir', () => {
  const d = definicionDeTarea(TAREA);
  assert.ok(d, '🔴 la tarea no está en el registro');
  assert.deepEqual([d.version, d.metrica, d.umbral, d.msMax, d.ultimaMedida], ['1', 'albaranes_dictados_sin_editar', 0.98, 10_000, null]);
  const api = fs.readFileSync(path.join(RAIZ, 'public/dashboard/js/api.js'), 'utf8');
  assert.equal(/lineasDictadasAlbaran:\s*'([^']+)'/.exec(api)?.[1], TAREA);
  assert.deepEqual(veredictoDelBanco(TAREA, d, huellaDelPrompt(TAREA)), { sirve: false, motivo: 'sin_medida' });
});

test('SCRUM-1926 · albarán ② con «ninguno», la respuesta es byte a byte la de siempre, y nada sale a la red', async () => {
  for (const geminiAbierto of [false, true]) {
    for (const cuerpo of [{ albaranId: 1, description: 'dos grifos' }, { albaranId: 4, description: 'x' }, {}, null]) {
      const r = await banco.pedir(RUTA, cuerpo, { flags, albaranes, geminiAbierto });
      assert.deepEqual([r.status, r.tipo, r.texto], [503, 'application/json; charset=utf-8', CUERPO_SIN_IA]);
      assert.deepEqual(r.salidas, [], '🔴 ha salido una petición a la red');
    }
  }
  // Con el interruptor apagado (el valor por defecto) la ruta no existe, haya cerebro o no.
  for (const cerebro of [null, doble()]) {
    const r = await banco.pedir(RUTA, { albaranId: 1, description: 'x' }, { albaranes, cerebro });
    assert.deepEqual([r.status, r.texto], [404, '{"error":"not_found"}']);
  }
});

test('SCRUM-1926 · albarán ③ SIN_VALORAR: ni precio ni IVA aunque el cerebro los diga, ni catálogo que mandarle', async () => {
  const { vistas, cerebro } = espia();
  const r = await banco.pedir(RUTA, { albaranId: 1, description: 'dos grifos' }, { cerebro, flags, albaranes, productos });
  assert.equal(r.status, 200);
  assert.deepEqual(JSON.parse(r.texto), { lines: [{ concepto: 'Sustitución de grifo', cantidad: 2, unidad: 'ud' }] });
  assert.deepEqual([r.salidas, r.comercios], [[], [YO]]);
  assert.deepEqual(vistas.map((p) => p.entrada), [
    { dictado: 'dos grifos', pais: 'ES', moneda: 'EUR', modoValoracion: 'SIN_VALORAR', catalogo: [] },
  ]);
  assert.deepEqual(vistas[0].esquemaSalida.items.required, ['concepto', 'cantidad', 'unidad']);
});

test('SCRUM-1926 · albarán ④ VALORADO: con precio, IVA y SOLO el catálogo del comercio; ajeno o emitido, no', async () => {
  const { vistas, cerebro } = espia();
  const con = (albaranId) => banco.pedir(RUTA, { albaranId, description: 'dos grifos' }, { cerebro, flags, albaranes, productos });
  assert.deepEqual(JSON.parse((await con(2)).texto), {
    lines: [{ concepto: 'Sustitución de grifo', cantidad: 2, unidad: 'ud', precioUnitario: 85.5, tipoIva: 0.21 }],
  });
  assert.deepEqual(vistas[0].entrada, {
    dictado: 'dos grifos', pais: 'ES', moneda: 'EUR', modoValoracion: 'VALORADO', catalogo: [{ nombre: 'Grifo monomando', precio: 85.5 }],
  });
  assert.equal((await con(3)).status, 409);
  assert.equal((await con(4)).status, 404);
  assert.equal(vistas.length, 1, '🔴 se ha preguntado al cerebro por un albarán ajeno o ya emitido');
});

test('SCRUM-1926 · albarán ⑤ un fallo del cerebro sale con una respuesta que ya existía', async () => {
  for (const [linea, status, error] of [
    [{ fallo: 'no_disponible' }, 503, 'ai_not_configured'],
    [{ fallo: 'tiempo_agotado' }, 502, 'ai_provider_error'],
    [{ salida: { lineas: [] } }, 422, 'ai_could_not_parse'],
  ]) {
    const cerebro = crearCerebro({ adaptador: 'falso', guion: { [TAREA]: linea } });
    const r = await banco.pedir(RUTA, { albaranId: 2, description: 'x' }, { cerebro, flags, albaranes });
    assert.deepEqual([r.status, JSON.parse(r.texto).error], [status, error], JSON.stringify(linea));
  }
});
