// SCRUM-2093 (S1) · QUÉ REGLA DEL MOTOR TIRA CADA SUGERENCIA DEL MODELO, Y SI HACE BIEN.
//
// El motor NO se toca: se compilan EN MEMORIA copias de `dist/…/motor.js` con reglas quitadas, y se comparan.
// Cada recorte tiene que encajar exactamente una vez; si el motor cambia, esto sale CIEGO en vez de medir otra cosa.
// Solo salen sumas por regla: ni filas, ni títulos, ni qué columna.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname } from 'node:path';
import { mejorMapeo } from './techo.mjs';

export const REGLAS = [
  ['no se le pregunta (el código ya lo decidió todo)', /if \(!columnas\.some\(\(c\) => \(c\.origen === 'ninguno' \|\| c\.origen === 'abreviatura'\) && c\.muestras\.length > 0\)\)/],
  ['el contenido desmiente el rol', /if \(COMPROBADORES\[rol\] && proporcion\(datos, rol\) < 0\.5\)/],
  ['rol de texto sobre celdas que son teléfono, correo, NIF o CP', /if \(ROLES_DE_TEXTO\.includes\(rol\) && validaComoDato\(datos\)\)/],
  ['la columna ya la decidió el contenido', /if \(col\.origen === 'contenido' \|\| decididasEnIgnorar\.has\(j\)\)/],
  ['«ignorar» sobre un título reconocido', /if \(col\.origen === 'diccionario' && rol === 'ignorar'\)/],
  ['«ignorar» sobre una abreviatura', /if \(col\.origen === 'abreviatura' && rol === 'ignorar'\)/],
  ['el campo ya lo llena otra columna de título reconocido', /return camposQueLlena\(rol, datos, false\)\.some\(\(campo\) => ocupados\.has\(campo\)\);/],
];
const NADA = REGLAS.length - 1; // la última es un `return`, no un `if`

/** El motor compilado, en memoria, sin las reglas `quitadas`. */
export function motorSin(ruta, quitadas) {
  let src = readFileSync(ruta, 'utf8');
  for (const k of quitadas) {
    const re = REGLAS[k][1];
    if (src.split(re).length !== 2) throw new Error(`la regla ${k} no encaja una vez`);
    src = src.replace(re, k === NADA ? 'return false;' : 'if (false)');
  }
  const Module = createRequire(ruta)('node:module');
  const m = new Module(ruta); m.filename = ruta; m.paths = Module._nodeModulePaths(dirname(ruta));
  m._compile(src, ruta);
  return m.exports;
}

const TODAS = REGLAS.map((_, k) => k);
const puntos = (n) => n.ok - 8 * n.sobrantes;

/** Por cada (columna, rol) que el modelo podría proponer, el conjunto de reglas que lo tiran. */
async function quienLoTira(juego, motores, TAREA, C, ROLES) {
  const { tabla, plan } = juego, n = plan.mapeo.columnas.length;
  const tiran = plan.mapeo.columnas.map(() => Object.fromEntries(ROLES.map((r) => [r, []])));
  for (const rol of ROLES) {
    const columnas = Object.fromEntries(Array.from({ length: n }, (_, j) => [`c${j}`, rol]));
    for (const k of TODAS) {
      const p = await motores.solo[k].analizar(tabla, { cerebro: C.crearCerebro({ adaptador: 'falso', guion: { [TAREA]: { salida: { filaCabecera: null, columnas } } } }) });
      p.columnas.forEach((c, j) => { if (c.rol !== rol && !c.sugerencia) tiran[j][rol].push(k); });
    }
  }
  return tiran;
}

export async function reglas({ datos, M, C, TAREA, rutaMotor, nota, aceptando, grupos, respuestas, control }) {
  const motores = {
    ninguna: motorSin(rutaMotor, TODAS),
    solo: TODAS.map((k) => motorSin(rutaMotor, TODAS.filter((x) => x !== k))),
  };
  const todos = [...datos.repo, ...datos.h6];
  for (const j of todos) j.tiran = await quienLoTira(j, motores, TAREA, C, M.ROLES);

  // Control: con mi lista de «quién lo tira» salen EXACTAMENTE las sugerencias que enseña el motor de verdad.
  let iguales = 0, de = 0;
  for (const j of todos) for (const rol of M.ROLES) {
    const columnas = Object.fromEntries(j.plan.mapeo.columnas.map((_, i) => [`c${i}`, rol]));
    const p = await M.analizar(j.tabla, { cerebro: C.crearCerebro({ adaptador: 'falso', guion: { [TAREA]: { salida: { filaCabecera: null, columnas } } } }) });
    p.columnas.forEach((c, i) => { de++; if (!!c.sugerencia === (c.rol !== rol && j.tiran[i][rol].length === 0)) iguales++; });
  }
  control('mis reglas sueltas, juntas, son el motor de verdad', iguales === de && de > 0, `${iguales}/${de} pares columna-rol`);

  // ① Un modelo PERFECTO: cuánto llega hoy, y cuánto más llegaría quitando cada regla.
  const techo = (j, quitadas) => {
    const roles = j.plan.mapeo.columnas;
    const ev = (m) => {
      const malas = m.columnas.filter((r, i) => r !== roles[i] && j.tiran[i][r].some((k) => !quitadas.includes(k))).length;
      return malas ? { ok: -1e6 * malas, sobrantes: 0 } : nota(j, j.tabla, m);
    };
    return mejorMapeo(ev, j.plan.mapeo, M.ROLES, [j.plan.mapeo.filaCabecera]).nota;
  };
  console.log('\n## modelo perfecto · puntos (clientes inventados)');
  console.log(`motor | ${grupos.map(([n]) => n).join(' | ')}`);
  const fila = (nombre, quitadas) => {
    const xs = grupos.map(([, g, f]) => { const ns = datos[g].filter((j) => f(j.id)).map((j) => techo(j, quitadas)); return `${ns.reduce((s, n) => s + n.ok, 0)} (${ns.reduce((s, n) => s + n.sobrantes, 0)})`; });
    console.log(`${nombre} | ${xs.join(' | ')}`);
  };
  fila('como está hoy', []);
  for (const k of TODAS) fila(`sin la regla ${k}: ${REGLAS[k][0]}`, [k]);
  for (const k of TODAS) fila(`dejando SOLO la regla ${k}`, TODAS.filter((x) => x !== k));
  fila('sin la 4 ni la 6', [4, 6]);
  fila('sin ninguna', TODAS);

  // ③ De punta a punta: lo que vería el cliente aceptando todo, con el motor de hoy y con reglas quitadas.
  const sinReglas = [['hoy', M], ['sin la 4', motorSin(rutaMotor, [4])], ['sin la 6', motorSin(rutaMotor, [6])], ['sin la 4 ni la 6', motorSin(rutaMotor, [4, 6])], ['sin ninguna', motores.ninguna]];
  console.log('\n## modelos de verdad, aceptando todo, primer intento · puntos (clientes inventados)');
  console.log(`modelo | variante | examen | ${sinReglas.map(([n]) => n).join(' | ')}`);
  for (const [m, R] of Object.entries(respuestas)) for (const v of Object.keys(R.h6)) for (const [n, g, f] of grupos) {
    const xs = [];
    for (const [, motor] of sinReglas) {
      let ok = 0, sob = 0;
      for (const j of datos[g].filter((x) => f(x.id))) { const a = await aceptando(j, j.tabla, R[g][v][j.id][0].columnas, motor); ok += a.ok; sob += a.sobrantes; }
      xs.push(`${ok} (${sob})`);
    }
    console.log(`${m} | ${v} | ${n} | ${xs.join(' | ')}`);
  }

  // ② Los modelos de VERDAD: cada sugerencia tirada, puesta ella sola encima de lo que hoy se acepta.
  for (const [m, R] of Object.entries(respuestas)) for (const [n, g, f] of grupos) {
    const cuenta = {};
    for (const v of Object.keys(R[g])) for (const j of datos[g].filter((x) => f(x.id))) {
      const r = R[g][v][j.id][0], hoy = await aceptando(j, j.tabla, r.columnas);
      r.columnas.forEach((rol, i) => {
        if (!rol || rol === j.plan.mapeo.columnas[i] || j.tiran[i][rol].length === 0) return;
        const clave = j.tiran[i][rol].length > 1 ? 'varias a la vez' : j.tiran[i][rol][0];
        const d = puntos(nota(j, j.tabla, { ...j.plan.mapeo, columnas: hoy.columnas.map((c, x) => (x === i ? rol : c)) })) - puntos(hoy);
        const c = (cuenta[v] ??= {})[clave] ??= { tiradas: 0, buenas: 0, ganaba: 0, malas: 0, evita: 0, igual: 0 };
        c.tiradas++; if (d > 0) { c.buenas++; c.ganaba += d; } else if (d < 0) { c.malas++; c.evita -= d; } else c.igual++;
      });
    }
    console.log(`\n## ${m} · ${n} · sugerencias tiradas, primer intento`);
    console.log('variante | regla | tiradas | aciertos que descarta (puntos) | errores que evita (puntos) | daban igual');
    for (const [v, cs] of Object.entries(cuenta)) for (const [k, c] of Object.entries(cs)) {
      console.log(`${v} | ${k} | ${c.tiradas} | ${c.buenas} (${c.ganaba}) | ${c.malas} (${c.evita}) | ${c.igual}`);
    }
  }
}
