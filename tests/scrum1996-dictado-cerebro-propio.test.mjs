// tests/scrum1996-dictado-cerebro-propio.test.mjs — SCRUM-1996 ① · EL DICTADO DEL PARTE, CON NUESTRO CEREBRO
//
// Idea del fundador (9-dic): el parte se dicta «malamente» y NUESTRA IA lo ordena en líneas. La pieza ①:
//   · `parte.ordenar_dictado` entra en `REGISTRO_TAREAS` con el id EXACTO que la pantalla ya pide
//     (`TAREAS_IA_DE_PANTALLA.ordenarDictadoParte`; el ticket decía `parte.ordenar_lineas`, c.23317);
//   · sin banco aprobado NO se sirve ni se anuncia (el umbral manda, SCRUM-1950);
//   · `POST /admin/partes/:id/dictado` la pide por la ÚNICA puerta del comercio, no al modelo externo;
//   · lo que conteste el cerebro pasa ENTERO por `sanearDictadoDelParte` (una cantidad que el dictado no
//     dice no aparece, SCRUM-683), y un `tiempo_agotado` se devuelve para que la ruta diga noContesto.
//
// Cero textos nuevos (ni un byte de public/), cero Gemini, cero camino de emisión. Sin red y sin base.
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { soloCodigo } from './_solo-codigo.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');
const require_ = createRequire(path.join(RAIZ, 'package.json'));

// El catálogo (SCRUM-1387): cada mutación y la prueba que la tumba (`npm run meta:mutaciones`).
export const MUTACIONES_QUE_ME_TUMBAN = [
  { // La tarea con otro id: la pantalla nunca encontraría la suya y el botón no saldría jamás.
    fichero: 'dist/core/cerebro/cerebro.js', de: "'parte.ordenar_dictado': {", a: "'parte.ordenar_lineas': {",
    cae: 'SCRUM-1996 · ① parte.ordenar_dictado está REGISTRADA con el id que la pantalla espera, sin banco y sin servir' },
  { // El cerebro contesta y su salida se entrega sin sanear: el 1 inventado llega al parte.
    fichero: 'dist/modules/jobs/domain/dictadoConElCerebro.js', de: 'propuesta: (0, parteDictado_1.sanearDictadoDelParte)(r.salida, dictado), fallo: null',
    a: 'propuesta: r.salida, fallo: null',
    cae: 'SCRUM-1996 · ③ lo que contesta el cerebro pasa por el saneador: la cantidad que el dictado no dice NO llega' },
  { // El fallo del cerebro se pierde: la ruta ya no podría decir que no contestó a tiempo.
    fichero: 'dist/modules/jobs/domain/dictadoConElCerebro.js', de: 'fallo: r.motivo', a: 'fallo: null',
    cae: 'SCRUM-1996 · ④ fuera de plazo: propuesta vacía y el fallo tiempo_agotado, para que la ruta diga noContesto' },
  { // La ruta vuelve a elegir cerebro por su cuenta: una segunda puerta que D3 no encendería.
    fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: 'ordenarDictadoConElCerebro(cerebroDelComercio(req.merchantId), dictado)',
    a: 'ordenarDictadoConElCerebro(require("../../../../core/cerebro/cerebro").crearCerebro(), dictado)',
    cae: 'SCRUM-1996 · ⑤ la ruta pide el dictado por la puerta del comercio, y ya no al modelo externo' },
];

const TAREA = 'parte.ordenar_dictado';
const cerebro = require_('./dist/core/cerebro/cerebro.js');
const { crearCerebro, definicionDeTarea, veredictoDelBanco, huellaDelPrompt } = cerebro;
const { cerebroDelComercio } = require_('./dist/core/cerebro/delComercio.js');
const { ordenarDictadoConElCerebro } = require_('./dist/modules/jobs/domain/dictadoConElCerebro.js');

const DICTADO = 'eh mira he cambiado dos detectores y luego la canalizacion con canaleta';
// Lo que «diría» un modelo: la canaleta con un 3 que el dictado NO dice.
const SALIDA = [
  { bloque: 'materiales', descripcion: 'Detector', unds: 2 },
  { bloque: 'mano_obra', descripcion: 'Canalización con canaleta', unds: 3 },
];

test('SCRUM-1996 · ① parte.ordenar_dictado está REGISTRADA con el id que la pantalla espera, sin banco y sin servir', () => {
  const d = definicionDeTarea(TAREA);
  assert.ok(d, '🔴 la tarea no está en el registro');
  assert.equal(d.version, '1');
  assert.equal(d.metrica, 'dictados_ordenados_sin_editar');
  assert.equal(d.umbral, 0.98, 'el listón de la casa (D4 de SCRUM-1950), nunca «sin umbral»');
  assert.equal(d.msMax, 10_000);
  assert.equal(d.ultimaMedida, null, 'sin banco no hay medida');
  assert.equal(huellaDelPrompt(TAREA), null, 'su prompt nace con su banco (pieza ②), no antes');
  // El id es EXACTAMENTE el de «Ordenar en líneas» (api.js, SCRUM-1925 P5): leído, no copiado.
  const api = fs.readFileSync(path.join(RAIZ, 'public/dashboard/js/api.js'), 'utf8');
  const delBoton = /ordenarDictadoParte:\s*'([^']+)'/.exec(api)?.[1];
  assert.ok(delBoton, '🔴 CIEGO: no encuentro `ordenarDictadoParte` en TAREAS_IA_DE_PANTALLA');
  assert.equal(TAREA, delBoton);
  assert.deepEqual(veredictoDelBanco(TAREA, d, huellaDelPrompt(TAREA)), { sirve: false, motivo: 'sin_medida' });
});

test('SCRUM-1996 · ② sin banco aprobado: ni un modelo de verdad ni la puerta del comercio la sirven', async () => {
  const modelo = crearCerebro({ adaptador: 'falso', guion: { [TAREA]: { salida: SALIDA } }, comoModelo: true });
  assert.deepEqual(modelo.disponibles(), []);
  const r = await ordenarDictadoConElCerebro(modelo, DICTADO);
  assert.equal(r.fallo, 'no_disponible', 'ni llega al adaptador');
  assert.equal(r.propuesta.vacia, true);
  assert.equal(r.propuesta.motivo, 'sin_lineas_reconocidas', 'el motivo de siempre: el técnico escribe a mano');

  const delComercio = cerebroDelComercio(87);
  assert.equal(delComercio.adaptador, 'ninguno');
  assert.deepEqual(delComercio.disponibles(), []);
  assert.equal((await ordenarDictadoConElCerebro(delComercio, DICTADO)).fallo, 'no_disponible');

  // Un dictado vacío no gasta llamada y se dice como siempre.
  const vacio = await ordenarDictadoConElCerebro(delComercio, '   ');
  assert.deepEqual([vacio.fallo, vacio.propuesta.motivo], [null, 'dictado_vacio']);
});

test('SCRUM-1996 · ③ lo que contesta el cerebro pasa por el saneador: la cantidad que el dictado no dice NO llega', async () => {
  // El doble EXENTO (no llama a ningún modelo): prueba el cable, no el banco.
  const doble = crearCerebro({ adaptador: 'falso', guion: { [TAREA]: { salida: SALIDA } } });
  assert.deepEqual(doble.disponibles(), [{ tarea: TAREA, tareaVersion: '1' }], 'CONTROL: el doble sí la sirve');
  const { propuesta, fallo } = await ordenarDictadoConElCerebro(doble, DICTADO);
  assert.equal(fallo, null);
  assert.equal(propuesta.vacia, false);
  assert.deepEqual(propuesta.materiales, [{ descripcion: 'Detector', unds: 2 }], 'el «dos» SÍ está en el dictado');
  assert.deepEqual(propuesta.mano_obra, [{ descripcion: 'Canalización con canaleta' }], '🔴 el 3 inventado ha cruzado el cable');
  assert.deepEqual(propuesta.cantidadesRetiradas, [{ descripcion: 'Canalización con canaleta', propuesta: 3 }], 'lo retirado se cuenta');
});

test('SCRUM-1996 · ④ fuera de plazo: propuesta vacía y el fallo tiempo_agotado, para que la ruta diga noContesto', async () => {
  const lento = crearCerebro({ adaptador: 'falso', guion: { [TAREA]: { salida: SALIDA, ms: 600_000 } } });
  mock.timers.enable({ apis: ['setTimeout'] });
  let r = null;
  try {
    const p = ordenarDictadoConElCerebro(lento, DICTADO).then((x) => { r = x; });
    for (let s = 0; s < 30 && r === null; s++) { await new Promise((ok) => setImmediate(ok)); mock.timers.tick(1_000); }
    await new Promise((ok) => setImmediate(ok));
    assert.ok(r, '🔴 el plazo de 10 s del registro no se cumplió');
    await p;
  } finally {
    mock.timers.reset();
  }
  assert.equal(r.fallo, 'tiempo_agotado');
  assert.equal(r.propuesta.vacia, true);
  assert.equal(r.propuesta.motivo, 'sin_lineas_reconocidas', 'el motivo NO cambia (SCRUM-1856a): la señal va aparte');
});

test('SCRUM-1996 · ⑤ la ruta pide el dictado por la puerta del comercio, y ya no al modelo externo', () => {
  const src = fs.readFileSync(path.join(RAIZ, 'src/modules/jobs/app/routes/partes.routes.ts'), 'utf8');
  const ini = src.indexOf("router.post('/:id/dictado'");
  assert.ok(ini > 0, '🔴 CIEGO: no encuentro la ruta del dictado');
  const fin = src.indexOf('\nrouter.', ini + 10);
  const handler = src.slice(ini, fin);
  assert.ok(handler.includes('ordenarDictadoConElCerebro(cerebroDelComercio(req.merchantId), dictado)'),
    '🔴 el dictado no pasa por la única puerta (cerebroDelComercio)');
  // Sin comentarios (`soloCodigo`): el comentario que cuenta de dónde viene el reapuntado no es una llamada.
  const codigo = soloCodigo(src, 'partes.routes.ts');
  assert.ok(codigo.includes('ordenarDictadoConElCerebro'), '🔴 CIEGO: el despojador se ha llevado el código');
  for (const externo of ['suggestLineasDeParte', 'isAiConfigured', 'esCaidaTransitoria', 'crearCerebro']) {
    assert.equal(codigo.includes(externo), false, `🔴 la ruta del parte sigue usando ${externo}`);
  }
});
