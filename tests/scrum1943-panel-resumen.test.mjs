// tests/scrum1943-panel-resumen.test.mjs — SCRUM-1943 · el RESUMEN EJECUTIVO del panel se CALCULA de las filas
//
// Orden del fundador (4-dic): «modo product owner pro… ahora está lioso y feo». Lo que se promete
// arriba del panel son cuatro cifras: qué ENTRÓ HOY, qué está en el ROBOT, qué está en OBRA y qué
// ESPERA DECISIÓN. Las cuatro salen de las filas al generar; ninguna se escribe en los datos.
//
//   · Robot / Obra = piezas en ese estado, de TODAS las versiones.
//   · Espera decisión = versiones en estado «propuesta» (nadie ha dicho todavía que se hacen).
//   · Entró hoy = piezas «dentro» cuyo «dentroEl» cae en el día (Madrid) de la última medida. «Hoy»
//     es ese día, no el reloj de la máquina: los mismos datos dan los mismos bytes.
//     🔴 «medidoA» NO sirve para esto: es cuándo se MIDIÓ la fila, y una pieza mergeada hace un mes
//     se mide hoy igual. Por eso «dentroEl» (opcional, aditivo: el panel.data.json de siempre sigue
//     valiendo). Si NINGUNA pieza «dentro» lo trae, la cifra NO es 0: el panel dice que no lo sabe
//     (LA FAMILIA: «no pude mirar» ≠ «no hay nada»).
//
// Cada cifra se cuenta AQUÍ, fuera del generador, y se compara con lo que pinta. Nació en ROJO
// contra el generador de SCRUM-1870, que no tenía resumen (salida en docs/master/SCRUM-1943.md).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import { validarPanel, generarPanel, TOKENS_POR_DEFECTO } from '../scripts/equipo/panel/generar-panel.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const GENERADOR = path.join(RAIZ, 'scripts', 'equipo', 'panel', 'generar-panel.mjs');
const EJEMPLO = path.join(RAIZ, 'scripts', 'equipo', 'panel', 'ejemplo.data.json');
const TOKENS = fs.readFileSync(TOKENS_POR_DEFECTO, 'utf8');
const ejemplo = () => JSON.parse(fs.readFileSync(EJEMPLO, 'utf8'));

// La casilla del resumen: <article class="res …" data-resumen="robot" data-n="1"> … <p class="rn">1</p> … </article>
function casilla(html, clave) {
  const m = html.match(new RegExp(`<article class="res[^"]*" data-resumen="${clave}" data-n="([^"]+)"[^>]*>([\\s\\S]*?)</article>`));
  assert.ok(m, `el panel no trae la casilla «${clave}» del resumen ejecutivo`);
  const visible = m[2].match(/<p class="rn"[^>]*>([^<]+)<\/p>/);
  assert.ok(visible, `la casilla «${clave}» no pinta su cifra`);
  return { n: m[1], visible: visible[1], cuerpo: m[2] };
}

// Lo que el resumen tiene que decir, contado a mano sobre los datos.
function esperado(datos) {
  const piezas = datos.versiones.flatMap((v) => v.piezas.map((p) => ({ ...p, version: v.id })));
  const dia = (iso) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));
  const ultima = piezas.map((p) => p.medidoA).sort((a, b) => Date.parse(a) - Date.parse(b)).at(-1);
  const conFecha = piezas.filter((p) => p.estado === 'dentro' && p.dentroEl);
  return {
    robot: piezas.filter((p) => p.estado === 'robot'),
    obra: piezas.filter((p) => p.estado === 'obra'),
    decision: datos.versiones.filter((v) => v.estado === 'propuesta'),
    hoy: conFecha.length ? piezas.filter((p) => p.estado === 'dentro' && p.dentroEl && dia(p.dentroEl) === dia(ultima)) : null,
  };
}

function cuadra(html, datos) {
  const e = esperado(datos);
  for (const clave of ['robot', 'obra', 'decision']) {
    const c = casilla(html, clave);
    assert.equal(c.n, String(e[clave].length), `«${clave}»: el panel dice ${c.n} y las filas dan ${e[clave].length}`);
    assert.equal(c.visible, String(e[clave].length), `«${clave}»: la cifra visible no es la calculada`);
  }
  // Los NOMBRES, dentro de SU casilla: una cuenta puede cuadrar por casualidad (en el ejemplo hay
  // una en el robot y una en cola), pero las piezas nombradas no. Se mira la casilla, no la página:
  // la página entera trae todos los títulos en las tablas. (Lo enseñó la mutación ①, que salió MUDA.)
  const todas = datos.versiones.flatMap((v) => v.piezas);
  for (const clave of ['robot', 'obra']) {
    const { cuerpo } = casilla(html, clave);
    // Extractores con hueco para atributos (SCRUM-553): `<b class="x">` no puede volver muda la cuenta.
    const nombradas = [...cuerpo.matchAll(/<li[^>]*><a [^>]*><b[^>]*>([^<]+)<\/b>/g)].map((m) => m[1]);
    assert.deepEqual(nombradas, e[clave].slice(0, 3).map((p) => p.titulo), `«${clave}» nombra otras piezas que las suyas`);
    for (const p of todas.filter((x) => x.estado !== clave)) {
      const literal = p.titulo.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      assert.ok(!new RegExp(`<b[^>]*>${literal}</b>`).test(cuerpo), `«${p.titulo}» (${p.estado}) sale en la casilla «${clave}»`);
    }
  }
  const hoy = casilla(html, 'hoy');
  if (e.hoy === null) {
    assert.equal(hoy.n, 'sin-dato', 'ninguna pieza trae «dentroEl»: el panel NO puede decir 0, tiene que decir que no lo sabe');
    assert.notEqual(hoy.visible, '0', 'un «no lo sé» pintado como 0 es la familia «no pude mirar = no hay nada»');
    assert.match(hoy.cuerpo, /dentroEl/, 'y dice qué le falta para saberlo');
  } else {
    assert.equal(hoy.n, String(e.hoy.length), `«entró hoy»: el panel dice ${hoy.n} y las filas dan ${e.hoy.length}`);
    for (const p of e.hoy) assert.ok(hoy.cuerpo.includes(p.titulo), `«${p.titulo}» entró hoy y no sale en la casilla`);
  }
  return e;
}

test('SCRUM-1943 · el resumen ejecutivo del ejemplo sale de las filas (y «entró hoy» sin fechas NO es 0)', () => {
  const datos = ejemplo();
  const html = generarPanel(datos, TOKENS);
  const e = cuadra(html, datos);
  assert.equal(e.robot.length, 1, 'premisa del ejemplo: una pieza en el robot');
  assert.equal(e.decision.length, 1, 'premisa del ejemplo: una versión propuesta');
  assert.equal(e.hoy, null, 'premisa del ejemplo: ninguna pieza trae «dentroEl»');
});

test('SCRUM-1943 · el resumen SIGUE a los datos: se mueven las filas y se mueven las cifras', () => {
  const datos = ejemplo();
  datos.versiones[0].piezas[3].estado = 'obra';                     // Demo D: cola → obra
  datos.versiones[0].piezas[2].estado = 'obra';                     // Demo C: robot → obra
  datos.versiones[0].piezas[0].dentroEl = '2026-11-26T09:00:00Z';   // Demo A entró el día de la medida
  datos.versiones[0].piezas[1].dentroEl = '2026-11-25T09:00:00Z';   // Demo B entró la víspera
  datos.versiones[1].piezas[0].dentroEl = '2026-11-24T17:00:00Z';   // Demo E, de la versión terminada
  datos.versiones[2].estado = 'arrancada';                          // la 9.2 ya no espera decisión
  assert.deepEqual(validarPanel(datos), [], 'datos válidos');
  const html = generarPanel(datos, TOKENS);
  const e = cuadra(html, datos);
  assert.deepEqual([e.robot.length, e.obra.length, e.decision.length, e.hoy.length], [0, 2, 0, 1], 'premisas de la mutación');
  assert.ok(!casilla(html, 'hoy').cuerpo.includes('Pieza Demo B'), 'Demo B entró la víspera: no es de hoy');
});

test('SCRUM-1943 · «hoy» es el día de la ÚLTIMA MEDIDA en Madrid, no el reloj ni UTC', () => {
  const datos = ejemplo();
  // 23:30Z del 26 = 00:30 del 27 en Madrid; la última medida pasa a ser del 27.
  datos.versiones[0].piezas[3].medidoA = '2026-11-26T23:30:00Z';
  datos.versiones[0].piezas[0].dentroEl = '2026-11-26T23:10:00Z'; // 00:10 del 27 en Madrid: de hoy
  datos.versiones[0].piezas[1].dentroEl = '2026-11-26T20:00:00Z'; // 21:00 del 26: de ayer
  const html = generarPanel(datos, TOKENS);
  const e = cuadra(html, datos);
  assert.equal(e.hoy.length, 1);
  assert.ok(casilla(html, 'hoy').cuerpo.includes('Pieza Demo A'));
});

test('SCRUM-1943 · 🔴 «dentroEl» en una pieza que no está dentro, o mal escrito: el generador PARA', () => {
  const casos = [
    [(d) => { d.versiones[0].piezas[2].dentroEl = '2026-11-26T09:00:00Z'; }, '«dentroEl» sólo en una pieza «dentro»'],
    [(d) => { d.versiones[0].piezas[0].dentroEl = '26-11-2026'; }, '«dentroEl» no es un instante ISO con zona'],
  ];
  for (const [mutar, dice] of casos) {
    const d = ejemplo(); mutar(d);
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'scrum1943-'));
    try {
      const entrada = path.join(dir, 'panel.data.json');
      const salida = path.join(dir, 'pagina.html');
      fs.writeFileSync(entrada, JSON.stringify(d), 'utf8');
      const r = spawnSync(process.execPath, [GENERADOR, entrada, '--salida', salida], { encoding: 'utf8', timeout: 30_000 });
      assert.equal(r.status, 1, `tenía que PARAR con salida 1:\n${r.stderr}`);
      assert.equal(fs.existsSync(salida), false, 'paró pero escribió');
      assert.ok(r.stderr.includes(dice), `el mensaje no dice «${dice}»:\n${r.stderr}`);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
});

test('SCRUM-1943 · 🔴 lo que el resumen cuenta como «dentro» o «en el robot» sin #PR: el generador PARA', () => {
  // El resumen pone esas piezas en lo alto de la página: que se puedan comprobar es más importante
  // que antes. Guard de SCRUM-1870, ejercido aquí por la línea de órdenes para los DOS estados.
  for (const [j, estado] of [[0, 'dentro'], [2, 'robot']]) {
    const d = ejemplo();
    d.versiones[0].piezas[j].ref = 'c.0';
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'scrum1943-'));
    try {
      const entrada = path.join(dir, 'panel.data.json');
      const salida = path.join(dir, 'pagina.html');
      fs.writeFileSync(entrada, JSON.stringify(d), 'utf8');
      const r = spawnSync(process.execPath, [GENERADOR, entrada, '--salida', salida], { encoding: 'utf8', timeout: 30_000 });
      assert.equal(r.status, 1, `«${estado}» sin #PR tenía que PARAR:\n${r.stderr}`);
      assert.equal(fs.existsSync(salida), false, 'paró pero escribió');
      assert.ok(r.stderr.includes(`«${estado}» sin #PR`), r.stderr);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
});

test('SCRUM-1943 · CONTROL · el panel.data.json de SIEMPRE (sin «dentroEl») sigue valiendo tal cual', () => {
  // El contrato no se rompe: el orquestador regenera cada tanda con los datos que ya escribe.
  assert.deepEqual(validarPanel(ejemplo()), []);
  assert.ok(!JSON.stringify(ejemplo()).includes('dentroEl'), 'el ejemplo es el formato de antes');
});

// 🔴 MUTACIONES_QUE_ME_TUMBAN · SCRUM-745. `npm run meta:mutaciones` las aplica y exige el ROJO.
export const MUTACIONES_QUE_ME_TUMBAN = [
  // ① EL ROBOT SE CUENTA COMO OTRA COSA: la cifra deja de salir de su estado.
  {
    fichero: 'scripts/equipo/panel/generar-panel.mjs',
    de: "  const robot = vivas.filter((p) => p.estado === 'robot');",
    a: "  const robot = vivas.filter((p) => p.estado === 'cola');",
    cae: 'SCRUM-1943 · el resumen ejecutivo del ejemplo sale de las filas',
  },
  // ② «ENTRÓ HOY» SIN FECHAS SE PINTA COMO 0: la familia «no pude mirar = no hay nada».
  {
    fichero: 'scripts/equipo/panel/generar-panel.mjs',
    de: '  const hoy = conFecha.length === 0 ? null',
    a: '  const hoy = false ? null',
    cae: 'SCRUM-1943 · el resumen ejecutivo del ejemplo sale de las filas',
  },
  // ③ «HOY» SE MIDE EN UTC Y NO EN MADRID.
  {
    fichero: 'scripts/equipo/panel/generar-panel.mjs',
    de: '    : conFecha.filter((p) => claveDia(p.dentroEl) === diaDelPanel);',
    a: '    : conFecha.filter((p) => p.dentroEl.slice(0, 10) === diaDelPanel);',
    cae: 'SCRUM-1943 · «hoy» es el día de la ÚLTIMA MEDIDA en Madrid',
  },
  // ④ «dentroEl» EN UNA PIEZA QUE NO ESTÁ DENTRO PASA.
  {
    fichero: 'scripts/equipo/panel/generar-panel.mjs',
    de: "      if ('dentroEl' in p && p.estado !== 'dentro')",
    a: "      if (false)",
    cae: 'SCRUM-1943 · 🔴 «dentroEl» en una pieza que no está dentro',
  },
  // ⑤ «dentro» Y «robot» DEJAN DE EXIGIR #PR (el guard de SCRUM-1870 que nombra el ticket).
  {
    fichero: 'scripts/equipo/panel/generar-panel.mjs',
    de: "          if ((p.estado === 'dentro' || p.estado === 'robot') && !rs.some((r) => r.startsWith('#'))) {",
    a: '          if (false) {',
    cae: 'SCRUM-1943 · 🔴 lo que el resumen cuenta como «dentro» o «en el robot» sin #PR',
  },
];
