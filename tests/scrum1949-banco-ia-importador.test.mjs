// SCRUM-1949 · EL BANCO DE LA IA, DENTRO DE LA SUITE Y CONTRA EL `motor.ts` REAL.
//
// Hasta hoy (4-dic-2026) el banco del importador vivía fuera de git y medía una COPIA de
// laboratorio (`hibrido/v4.mjs`): ningún PR que tocara el motor o el cerebro pasaba por él, y el
// `acierto: 0.5` del registro era la medida de un programa que no está en producción
// (AUDITORIA-IA-4DIC §R1, mejora top 1; GO del fundador, botón «Dale a las 3», 15:50Z).
//
// Qué hace este fichero, con el instrumento de `tests/_banco-ia-importador.mjs`:
//   ① pasa los holdouts SINTÉTICOS H, H2, H3a, H3b, H4a y H4b (bytes congelados, sha256 en el
//      módulo) por `leerFichero` + `analizar` + `planConMapeo` de `dist/`, y los puntúa con el
//      corrector del banco (8 campos por cliente);
//   ② reproduce las CINTAS de Qwen (su primer intento, grabado el 3-dic) con el adaptador «falso»:
//      el motor las recibe como sugerencias y se mide qué pasaría si la persona las aceptara;
//   ③ TRINQUETE de dos mitades contra `fixtures/banco-ia-importador/ancla.json`: una cifra que
//      empeora es ROJO; una que mejora también, hasta que se re-ancla con línea fechada (un número
//      que mejora sin que nadie lo haya mejorado es un instrumento roto hasta que se demuestre);
//   ④ el REGISTRO del cerebro (`ultimaMedida.acierto` de `importador.mapeo_columnas`) tiene que ser
//      exactamente lo que este banco mide sobre H4 al primer intento: deja de copiarse a mano.
//
// Las cifras que se anclan, por juego y variante (`talCual` = bytes congelados; `nifValido` = los NIF
// de relleno con su control bien calculado, ver el módulo):
//   puntos0 / sobrantes0 / perdidasEnSilencio0 — lo que propone el motor sin que nadie toque nada;
//   puntos1 / sobrantes1 — lo mejor alcanzable con UNA edición en la vista previa (oráculo);
//   puntosCinta / sobrantesCinta / edicionesCinta — aceptando las sugerencias de la cinta de Qwen.
//
// Peso medido el 4-dic: ~0,5 s en total (12 medidas, 1-ed exhaustiva incluida). Corre en la tanda;
// si un día pasa de 20 s, se separa a un script propio que el CI corra aparte (SCRUM-1949 ③).

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  medirBanco, cargarAncla, aciertoDelRegistro, corrige, nifConControl, nifEsValido, perdidasEnSilencio,
  JUEGOS, JUEGOS_DEL_REGISTRO, VARIANTES,
} from './_banco-ia-importador.mjs';
import { leerFichero, analizar, planConMapeo } from '../dist/modules/system/domain/importadorClientes/motor.js';
import { REGISTRO_TAREAS, crearCerebro } from '../dist/core/cerebro/cerebro.js';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { // Un móvil que empieza por 7 deja de reconocerse: el motor lee peor y la cifra BAJA.
    fichero: 'dist/modules/system/domain/importadorClientes/motor.js',
    de: '/^[06789]/.test(d)',
    a: '/^[0689]/.test(d)',
    cae: 'SCRUM-1949 · ③ trinquete: ninguna cifra del banco se mueve sin re-anclar',
  },
  { // El motor deja de COMPROBAR la sugerencia del modelo contra el contenido: la cinta cambia.
    fichero: 'dist/modules/system/domain/importadorClientes/motor.js',
    de: 'proporcion(datos, rol) < 0.5',
    a: 'proporcion(datos, rol) < -1',
    cae: 'SCRUM-1949 · ③ trinquete: ninguna cifra del banco se mueve sin re-anclar',
  },
];

const MAPEO = 'importador.mapeo_columnas';
const banco = await medirBanco();
const ancla = cargarAncla();

// Sentido de cada cifra: +1 = más es mejor; -1 = menos es mejor; 0 = ni lo uno ni lo otro.
const SENTIDO = { total: 0, puntos0: 1, sobrantes0: -1, perdidasEnSilencio0: -1, puntos1: 1, sobrantes1: -1, puntosCinta: 1, sobrantesCinta: -1, edicionesCinta: 0 };

test('SCRUM-1949 · población: 6 holdouts congelados × 2 variantes, 65 clientes, 520 puntos, y una cinta por juego', () => {
  assert.deepEqual(banco.juegos.map((j) => j.id), ['H', 'H2', 'H3a', 'H3b', 'H4a', 'H4b']);
  for (const j of banco.juegos) {
    assert.equal(j.shaMedido, j.sha256, `${j.id}: el holdout no es el congelado`);
    if (j.xlsx) assert.equal(j.shaMedidoXlsx, j.sha256Xlsx, `${j.id}: el .xlsx no es el congelado`);
  }
  assert.equal(banco.juegos.reduce((a, j) => a + j.esperado.length, 0), 65, 'clientes esperados');
  for (const v of VARIANTES) {
    assert.equal(Object.values(banco.res[v]).reduce((a, r) => a + r.cifras.total, 0), 520, `${v}: puntos posibles`);
  }
  assert.equal(banco.cintas.modelo, 'qwen2.5:7b-instruct');
  assert.deepEqual(Object.keys(banco.cintas.juegos), JUEGOS.map((j) => j.id));
  for (const [id, r] of Object.entries(banco.res.talCual)) {
    assert.equal(r.detalle.ncolCinta, r.detalle.ncol, `${id}: la cinta tiene ${r.detalle.ncolCinta} columnas y el motor lee ${r.detalle.ncol}`);
    assert.equal(r.detalle.cerebroCinta.ok, true, `${id}: el «falso» no sirvió la cinta (${r.detalle.cerebroCinta.motivo})`);
  }
});

test('SCRUM-1949 · control positivo del corrector: el esperado da 100 % y uno estropeado no', () => {
  for (const j of banco.juegos) {
    const bien = corrige(j.esperado, j.esperado);
    assert.equal(bien.ok, bien.total, `${j.id}: esperado contra sí mismo`);
    assert.equal(bien.sobrantes, 0);
    const mal = corrige(j.esperado, j.esperado.slice(1).map((r) => ({ ...r, email: r.email ? `x${r.email}` : 'x@example.com' })).concat([{ name: 'Inventado Total' }]));
    assert.ok(mal.ok < mal.total, `${j.id}: el estropeado tiene que perder puntos`);
    assert.equal(mal.sobrantes, 1, `${j.id}: el estropeado lleva UNA fila sobrante`);
  }
});

test('SCRUM-1949 · control de la variante nifValido: arregla TODOS los NIF de relleno y la tal-cual SÍ los tiene mal', () => {
  const nifs = banco.juegos.flatMap((j) => j.esperado.map((e) => e.taxId).filter(Boolean));
  assert.ok(nifs.length >= 40, `población de NIF: ${nifs.length}`);
  const malTalCual = nifs.filter((n) => !nifEsValido(n));
  assert.ok(malTalCual.length > 0, 'si ningún NIF de relleno estuviera mal, la variante no mediría nada');
  const malArreglados = nifs.map(nifConControl).filter((n) => !nifEsValido(n));
  assert.deepEqual(malArreglados, [], 'tras recalcular el control, el validador del producto los acepta');
  assert.equal(nifConControl('Calle Mayor 10, 28001 Madrid'), 'Calle Mayor 10, 28001 Madrid', 'lo que no es un NIF no se toca');
});

test('SCRUM-1949 · control de perdidasEnSilencio: bajar la cabecera esconde clientes con contacto y el instrumento lo ve', async () => {
  const j = banco.juegos.find((x) => x.id === 'H4a');
  const tabla = await leerFichero(j.bytes);
  const plan = await analizar(tabla, { cerebro: crearCerebro() });
  assert.equal(perdidasEnSilencio(tabla, plan), 0, 'base');
  const bajada = planConMapeo(tabla, { ...plan.mapeo, filaCabecera: plan.mapeo.filaCabecera + 3 });
  assert.ok(perdidasEnSilencio(tabla, bajada) > 0, 'con la cabecera 3 filas más abajo, hay clientes ignorados que llevan contacto');
});

test('SCRUM-1949 · ley ① del motor: con la cinta de Qwen el mapeo y las filas son los MISMOS que sin cerebro', () => {
  for (const v of VARIANTES) for (const [id, r] of Object.entries(banco.res[v])) {
    assert.equal(r.detalle.mismoPlanConCinta, true, `${v}/${id}: la sugerencia del modelo cambió el plan`);
  }
});

test('SCRUM-1949 · ③ trinquete: ninguna cifra del banco se mueve sin re-anclar', () => {
  const cambios = [];
  for (const j of JUEGOS) for (const v of VARIANTES) {
    const ahora = banco.res[v][j.id].cifras, antes = ancla.juegos?.[j.id]?.[v];
    assert.ok(antes, `${j.id}/${v}: falta en ancla.json`);
    assert.deepEqual(Object.keys(ahora).sort(), Object.keys(antes).sort(), `${j.id}/${v}: las cifras del ancla no son las que mide el banco`);
    for (const [k, a] of Object.entries(ahora)) {
      if (a === antes[k]) continue;
      const s = SENTIDO[k] * Math.sign(a - antes[k]);
      cambios.push(`${s < 0 ? 'BAJA' : s > 0 ? 'SUBE' : 'CAMBIA'} ${j.id}/${v}.${k}: ${antes[k]} → ${a}`);
    }
  }
  const detalle = (ids) => ids.flatMap((id) => banco.res.talCual[id].detalle.fallos0.slice(0, 4).map((f) => `   ${id} talCual ✗ ${f}`));
  assert.deepEqual(cambios, [], [
    'El banco del importador se ha movido:',
    ...cambios,
    'BAJA → el motor acierta menos que su ancla: se arregla el MOTOR, no el ancla (regla 41).',
    'SUBE / CAMBIA → si la mejora es real, se re-ancla: las cifras nuevas en tests/fixtures/banco-ia-importador/ancla.json',
    '  + una línea en su «historial»: «AAAA-MM-DD · SCRUM-NNN · motivo». Y si cambia H4/talCual, también',
    '  `ultimaMedida` del registro, que NO se escribe a mano: scripts/cerebro/medir-tarea.mjs (SCRUM-1950; lo exigen el ④ y scrum1950).',
    ...detalle(['H4a', 'H4b']),
  ].join('\n'));
});

test('SCRUM-1949 · ④ el registro del cerebro dice lo que mide ESTE banco sobre H4, al primer intento', () => {
  const d = REGISTRO_TAREAS[MAPEO];
  const medido = aciertoDelRegistro(banco.res);
  assert.equal(d.ultimaMedida.acierto, medido, `el registro dice ${d.ultimaMedida.acierto} y el banco mide ${medido} (${JUEGOS_DEL_REGISTRO.join('+')}, talCual, aceptando la cinta)`);
  assert.match(d.banco, /tests\/scrum1949-banco-ia-importador\.test\.mjs/, 'el registro nombra el banco que lo mide');
  // SCRUM-1950: la medida la escribe scripts/cerebro/medir-tarea.mjs y su fuente es el comentario de la medida.
  assert.match(d.ultimaMedida.fuente, /^SCRUM-\d+ c\.\d+$/);
  assert.ok(d.ultimaMedida.acierto < d.umbral, 'no pasa su umbral: el modelo solo sugiere');
});

test('SCRUM-1949 · el historial del ancla es fechado y con ticket', () => {
  assert.ok(Array.isArray(ancla.historial) && ancla.historial.length >= 1);
  for (const l of ancla.historial) assert.match(l, /^\d{4}-\d{2}-\d{2} · SCRUM-\d+[a-z]? · \S.{10,}$/, `línea del historial: «${l}»`);
});
