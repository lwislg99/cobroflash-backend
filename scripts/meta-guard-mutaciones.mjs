#!/usr/bin/env node
// scripts/meta-guard-mutaciones.mjs — SCRUM-745
//
// ═════════════════════════════════════════════════════════════════════════════════════════════
// ¿PUEDE CADA GUARD DECLARAR LA MUTACIÓN QUE LO HACE CAER, Y ALGUIEN EJECUTARLAS?
//
// La pregunta nació de tres trinquetes escritos el mismo día que nacieron MUDOS: comparaban por
// TEXTO (`src.includes('nombreDeFuncion')`) en vez de por identidad, así que seguían VERDES sobre
// el defecto que venían a vigilar — el `import` y el comentario que explica la regla mantienen la
// palabra viva en el fichero aunque la llamada haya desaparecido.
//
// 🔴 Y LO IMPORTANTE: a los tres los encontró lo mismo, y no fue una revisión. Se leen
// perfectamente bien. Los encontró INYECTAR EL DEFECTO Y EXIGIR VER EL ROJO. Eso hoy depende de
// que a alguien se le ocurra hacerlo. Esto lo mecaniza.
//
// ── EN QUÉ SE DIFERENCIA DE SCRUM-719 (`censo:mudez`), que ya existe ─────────────────────────
// (Existe, pero es MANUAL: no lo lanza ningún workflow ni ningún test — SCRUM-1179. No es una red.)
// Aquél aplica UNA mutación uniforme —vaciar `soloEjecutable`— a los guards que llaman a ese
// filtro, y mide ceguera ante un fuente VACÍO. Medido: los guards de SCRUM-740 y SCRUM-741 no
// llaman al filtro, así que para su censo son «NO APLICA»: invisibles.
//
// Y el defecto es otro: el de aquí sobrevive con el fichero LLENO. Vaciar el fuente pondría
// rojos a estos guards (dirían «no encuentro»), o sea que saldrían VIVOS y sanos. Por eso hace
// falta una mutación POR GUARD: la única que caza a un guard es la que imita exactamente el
// defecto que ese guard promete cazar.
//
// ── EL CONTRATO ─────────────────────────────────────────────────────────────────────────────
// Un guard declara, en su propio fichero:
//
//     export const MUTACIONES_QUE_ME_TUMBAN = [
//       { fichero: 'tests/x.test.mjs', de: '<texto exacto>', a: '<texto exacto>',
//         cae: '<nombre del test que TIENE que ponerse rojo>' },
//     ];
//
// Vive junto al guard a propósito: un registro central se queda atrás en cuanto alguien mueve un
// guard, y lo que no vive al lado no se actualiza.
//
// 🔴 SE LEE POR AST, SIN IMPORTAR EL FICHERO. Importarlo ejecutaría sus tests, y un meta-guard
// que ejecuta lo que va a mutar se mete en su propia carrera.
//
// ⛔ LA MUTACIÓN NUNCA SE COMMITEA: se restaura en un `finally` y se VERIFICA byte a byte contra
// los bytes originales de disco. Si no cuadra, se sale con código 3 gritándolo. Es la disciplina
// de `censo-mudez.mjs` (SCRUM-719) y la de SCRUM-570: el árbitro son los bytes de disco, no el
// blob de git — un fichero normalizado tiene el blob limpio con CR en la copia de trabajo.
//
// SALIDAS: 0 todo vivo · 1 algún guard NO cayó (es mudo) · 2 no supe medir (ciego) · 3 no pude
// restaurar un fichero (grave: hay que mirar el árbol a mano).
// ═════════════════════════════════════════════════════════════════════════════════════════════
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url'; // SCRUM-730: `pathname` no decodifica
import { run } from 'node:test'; // SCRUM-745 (adopción): eventos, no reporter
import { spawn } from 'node:child_process'; // SCRUM-1798c: un guard de navegador no es de node:test
import ts from 'typescript';
import { ejecutadoDirectamente } from './_puerta-de-entrada.mjs'; // SCRUM-765
import { SEGUNDOS_DEL_GUARD, SEGUNDOS_POR_PASADA } from './_pesos-del-meta-guard.mjs'; // SCRUM-2069g
// 🔴 SCRUM-808 · LA RED VIVE EN UNA PIEZA APARTE, y no por estética: `censo-mudez` tiene el mismo
// defecto sobre un fichero VERSIONADO, y darle una red PARECIDA sería la regla 2 — dentro de seis
// meses una de las dos estaría rota sin que nadie lo supiera. Se le da ÉSTA. Aquí se re-exporta lo
// que ya se importaba de este módulo, para no romper a quien lo lea desde fuera.
import {
  SALIDA_NO_RESTAURADO, marcaDe, marcarEnVuelo, borrarMarca, restaurarDesdeMarca,
  restaurarYVerificar, redDeSeguridad, instalarRedDeSeguridad, marcasHuerfanas, apuntarMutacion,
} from './_marca-de-arbol.mjs';

export {
  SALIDA_NO_RESTAURADO, marcarEnVuelo, borrarMarca, restaurarDesdeMarca,
  restaurarYVerificar, redDeSeguridad, instalarRedDeSeguridad, marcasHuerfanas,
};

import { correspondencia, destinoEnDist, emitirDesdeFuente } from './frontera-dist.mjs'; // SCRUM-763
// 🔴 SCRUM-754 · quién vigila que el árbol no se mueva mientras se mide. Vive aparte por lo mismo
// que la marca: es una pieza que otros censos van a necesitar, y copiarla sería la regla 2.
import {
  abrirObservacion, controlPositivoDeVigilancia, GRACIA_MS, FAMILIAS_VIGILADAS,
  instanteDeReferencia,
} from './_arbol-quieto.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR_TESTS = path.join(RAIZ, 'tests');
const TUBERIA_BLOQUEANTE = pathToFileURL(path.join(RAIZ, 'scripts', 'tuberia-bloqueante.mjs')).href; // SCRUM-1339s

export const SALIDA_MUDO = 1;
export const SALIDA_CIEGO = 2;

/** La carpeta de la marca DE ESTA herramienta. Cada una tiene la suya: dos se pisarían. */
export const DIR_MARCA = marcaDe('meta-guard-mutaciones');

/** Las piezas escritas y todavía sin restaurar. La lee el manejador de señal. */
const EN_VUELO = [];

/**
 * ═══════════════════════════════════════════════════════════════════════════════════════════
 * 🔴 SCRUM-765 · LOS DOS SUELOS, Y POR QUÉ HACEN FALTA LOS DOS.
 *
 * Este instrumento le exige a todos los censos de la casa que un CERO se distinga de un «no supe
 * mirar», y no se lo exigía a sí mismo. Se cerró por los dos sitios por los que se puede llegar
 * a cero sin enterarse:
 *
 * ① `SUELO_DECLARACIONES` / `SUELO_GUARDS` — un `MUTACIONES_QUE_ME_TUMBAN` **borrado entero**
 *    saca al guard del censo, y el censo no sabía cuántos debería haber: el recuento bajaba de
 *    N a N-1 y el job seguía verde. La declaración COJA ya se denunciaba desde SCRUM-745; la
 *    BORRADA no. Es el hueco hermano, y sin suelo no hay forma de verlo.
 *
 * ② El suelo de EJECUCIÓN, abajo en el bloque principal: si al final no se ha ejecutado ni una
 *    mutación, se sale CIEGO. Sin él, la puerta rota de SCRUM-765 daba exit 0 en 0,28 s.
 *
 * SON NÚMEROS QUE SÓLO SUBEN. Se suben al adoptar el mecanismo en un guard nuevo; bajarlos es
 * retirar cobertura, y entonces el diff lo tiene que decir en voz alta. Medido en el árbol del
 * 6-sep-2026 (rama scrum-765-763, tras mezclar main por tercera vez): el reparto de entonces está
 * en el registro de SCRUM-765; aquí no se copia, porque una cifra en prosa envejece (SCRUM-737 ②).
 *
 * ═══════════════════════════════════════════════════════════════════════════════════════════
 * 🔴 SCRUM-812c · ESTOS DOS NÚMEROS YA NO SON EL SUELO. NO LOS SUBAS.
 *
 * Como SUELO están muertos, y se puede medir: el 17-sep-2026 declaraban 20 y 54 sobre un árbol de
 * 86 declarantes y 273 declaraciones. Menos de un cuarto. Un suelo tan por debajo **no se puede
 * disparar nunca**, y leerlos como vigilancia es leerlos mal.
 *
 * **Pero no son un resto olvidado, y por eso siguen aquí:** SCRUM-810 los SUSTITUYÓ por un suelo
 * que se deriva de `origin/main` (`scripts/_suelo-contra-main.mjs`), y ése sí habla **a la
 * primera pérdida**, no a la 64ª. Crecer no le dispara; retirar A PROPÓSITO cuesta una línea en
 * `RETIRADAS_A_PROPOSITO`, en el mismo commit. La vigilancia de verdad está allí.
 *
 * Lo que estos dos hacen HOY es sostener el CONTROL NEGATIVO de aquel ticket
 * (`tests/scrum810-el-suelo-a-la-primera.test.mjs`), que mide los dos suelos pegados:
 *
 *     · suelo CABLEADO (20 / 54)  → calla hasta la 63ª pérdida. Habla en la 64ª.
 *     · suelo CONTRA MAIN         → habla en la 1ª.
 *
 * 🔴 **SUBIRLOS ROMPE ESE CONTROL Y NO GANA NADA.** Medido el 17-sep-2026: subidos a 86/273, el
 * test «perder UNA declaración ya habla, y nombra el guard» se pone ROJO —su primer aserto exige
 * que el cableado siga callado con 63 pérdidas—, y a cambio no se cubre ni un caso nuevo, porque
 * la retirada de una declaración ya la caza el suelo derivado. Se probó, se midió y se revirtió.
 *
 * Si algún día se quieren retirar de verdad, el sitio donde mirar primero es el control de
 * SCRUM-810: son su patrón de comparación, no un número del árbol.
 * ═══════════════════════════════════════════════════════════════════════════════════════════
 */
export const SUELO_GUARDS = 20;
export const SUELO_DECLARACIONES = 54;

/**
 * SUELO ① · ¿ha encogido el censo? Devuelve el motivo, o `null` si el suelo aguanta.
 *
 * Vive FUERA del bloque principal a propósito: un suelo que sólo existe dentro del `if` de
 * arranque no se le puede exigir el rojo sin pagar los minutos del trabajo entero, y un guard al
 * que no se le ha visto caer es una decoración.
 */
export function sueloDelCenso({ guards, declaraciones }) {
  if (guards >= SUELO_GUARDS && declaraciones >= SUELO_DECLARACIONES) return null;
  return `EL CENSO HA ENCOGIDO: ${guards} guards y ${declaraciones} declaraciones, y el suelo es `
    + `${SUELO_GUARDS} y ${SUELO_DECLARACIONES}.\n`
    + '  Un `MUTACIONES_QUE_ME_TUMBAN` borrado entero saca a su guard del censo sin que nada lo '
    + 'diga: el recuento baja y el verde de al lado se lee igual.\n'
    + '  Si la cobertura se ha retirado A PROPÓSITO, baja el suelo EN EL MISMO COMMIT y que el '
    + 'diff lo diga en voz alta.';
}

/**
 * SUELO ② · ¿se ha ejecutado algo? Devuelve el motivo, o `null` si sí.
 *
 * EJECUTADAS = VIVAS + MUDAS. Las CIEGAS se descartaron ANTES de tocar el árbol, así que no
 * cuentan como trabajo hecho: contarlas convertiría «no supe medir» en «he medido».
 */
export function sueloDeEjecucion({ vivas, mudas }) {
  if (vivas + mudas > 0) return null;
  return 'NO SE HA EJECUTADO NI UNA MUTACIÓN. Este exit no dice que los guards estén vivos: '
    + 'dice que no he medido nada. Mira las ciegas de arriba.';
}

/**
 * ═══════════════════════════════════════════════════════════════════════════════════════════
 * 🔴 SCRUM-935d · UN CORTE QUE NO DICE QUÉ DEJÓ FUERA NO DICE «NO HAY FALLOS»: NO DICE NADA.
 *
 * MEDIDO en los logs de CI del 15 al 21-oct-2026 (`docs/master/SCRUM-935.md`, tramo 935d; 313 jobs
 * leídos, 0 ciegos): 135 jobs de este instrumento murieron en el `timeout-minutes` del job. GitHub
 * los da como `cancelled`, y este proceso NO escribe nada al morir: el último veredicto y, 0,7 s
 * después, «The operation was canceled.». En esos 135 se quedaron ~3.034 veredictos sin emitir
 * —siempre la COLA del censo: `utils` y `vigia-atascados` en los 135—, y lo que sí se juzgó y salió
 * mal (39 CIEGAS y 1 FICHERO MUERTO en un push a `main`) quedó enterrado sin código de salida.
 *
 * Por eso el corte lo hace ESTE instrumento, antes de la pared, y lo dice: deja de empezar trabajo
 * cuando se le acaba el presupuesto, nombra lo que no ha juzgado y sale CIEGO. Un `cancelled` se lee
 * como un gris; un CIEGO con la lista delante, no.
 *
 * El presupuesto NO se teclea aquí: se LEE del `timeout-minutes` del job del meta-guard en
 * `ci.yml` (un número escrito dos veces son dos números que divergen), menos `MARGEN_DEL_JOB_S`.
 * `META_PRESUPUESTO_S` lo sustituye (para provocar el corte a mano). Fuera de CI y sin esa
 * variable no hay presupuesto: en local nadie corta.
 * ═══════════════════════════════════════════════════════════════════════════════════════════
 */
// SCRUM-935e · el margen es una cifra DERIVADA, y se deriva (antes era 150: 45 s no salían de ninguna medida).
//   73 s · lo que el job gasta FUERA del paso (checkout, `npm ci`, build, post): máximo en los 313 jobs
//          del 15 al 21-oct (p50 37, p99 50); en los 14 del 23-oct, 22-38 s.
//   31 s · la pasada que queda EN VUELO: el corte se mira antes de cada limpia y de cada mutación, así que
//          sólo queda una. Medido el 23-oct en los logs con hora de tres runs (1.977 veredictos): pasada
//          suelta, 21,9 s como mucho; la limpia más cara, ≤ 30,4 s (el hueco de `scrum976` al cambiar de guard).
//    1 s · el propio corte: imprimir lo que deja y salir.
// La ventana del CIEGO falso no se cierra con ningún margen: un run con arranque rápido sale CIEGO pudiendo
// acabar. Lo que la cerraría es contar desde el inicio del JOB, no desde el paso (SCRUM-935.md, tramo 935e).
export const MARGEN_DEL_JOB_S = 105;

/**
 * El `timeout-minutes` (en segundos) del job de `ci.yml` que CORRE este instrumento, o `null` si no
 * lo encuentro. El job se reconoce por su paso `npm run meta:mutaciones`, no por su clave ni por su
 * nombre: los dos se pueden renombrar y el paso es lo que de verdad me lanza. Si DOS jobs lo
 * corren, `null`: no sé de cuál soy.
 */
export function techoDelJob(ciYml) {
  const lineas = String(ciYml || '').split(/\r?\n/);
  const jobs = [];
  let dentro = false;
  for (const l of lineas) {
    if (/^jobs:\s*$/.test(l)) { dentro = true; continue; }
    if (!dentro) continue;
    if (/^\S/.test(l)) { dentro = false; continue; }
    if (/^ {2}[\w-]+:\s*$/.test(l)) jobs.push([]);
    else if (jobs.length) jobs.at(-1).push(l);
  }
  // `- run:` (paso de una línea) o `run:` (bajo un `- name:`): las dos formas de YAML del mismo paso.
  const mios = jobs.filter((j) => j.some((l) => /^\s+(?:-\s+)?run:\s*npm run meta:mutaciones\s*$/.test(l)));
  if (mios.length !== 1) return null;
  const techo = mios[0].map((l) => /^ {4}timeout-minutes:\s*(\d+)\s*$/.exec(l)).find(Boolean);
  return techo ? Number(techo[1]) * 60 : null;
}

/**
 * ¿Cuántos segundos puede trabajar el paso? `{ limiteS, origen }`, o `{ limiteS: null, origen }`
 * si no hay presupuesto. Pura: recibe el entorno y el texto de `ci.yml`.
 */
export function presupuestoDelPaso({ env = {}, ciYml = '' } = {}) {
  const forzado = env.META_PRESUPUESTO_S;
  if (forzado !== undefined && forzado !== '') {
    const n = Number(forzado);
    if (!Number.isFinite(n) || n < 0) return { limiteS: null, origen: `META_PRESUPUESTO_S ilegible («${forzado}»): SIN presupuesto` };
    return { limiteS: n, origen: `META_PRESUPUESTO_S=${n}` };
  }
  if (env.GITHUB_ACTIONS !== 'true') return { limiteS: null, origen: 'fuera de CI y sin META_PRESUPUESTO_S: sin presupuesto' };
  const techo = techoDelJob(ciYml);
  if (techo === null) {
    return { limiteS: null, origen: 'en CI y SIN PODER LEER el `timeout-minutes` del job que corre `npm run meta:mutaciones` en ci.yml: si el job me corta, NO podré decir qué quedó sin juzgar' };
  }
  return { limiteS: Math.max(0, techo - MARGEN_DEL_JOB_S), origen: `ci.yml, job de \`npm run meta:mutaciones\`: ${techo} s − ${MARGEN_DEL_JOB_S} s de margen` };
}

/** ¿Hay que dejar de empezar trabajo? */
export function debeCortar(transcurridoS, presupuesto) {
  return Number.isFinite(presupuesto?.limiteS) && transcurridoS >= presupuesto.limiteS;
}

/** Lo que queda sin juzgar desde la mutación `desde` del guard nº `guardIdx` del censo. */
/**
 * ═══════════════════════════════════════════════════════════════════════════════════════════
 * 🔴 SCRUM-1885 · UNA PASADA QUE NO VUELVE TAMBIÉN SE CORTA, Y LO CORTA EL PADRE.
 *
 * MEDIDO (`docs/master/SCRUM-1885.md`): del 24 al 28-nov, seis partes murieron en la pared del job
 * igual: el 3.er «✔» de `scrum757` y 14-20 min sin una línea. Ni «CORTO YO» ni resumen. Las dos
 * razones del silencio estaban aquí:
 *   · `correr()` sólo le pasaba a `run()` un `timeout`, y ese plazo lo cumple el HIJO con sus propios
 *     temporizadores: un hijo con el bucle bloqueado no lo cumple nunca (sonda: vivo a los 25 s con
 *     `timeout: 3000`). Con `signal` y un `abort()` del padre, vuelve a los 3 s y el hijo muere.
 *   · `debeCortar` se mira ENTRE pasadas: si una no vuelve, el corte no llega a escribirse.
 * Así que cada pasada lleva un plazo del padre: el suyo, o lo que quede de presupuesto si es menos.
 * 360 s y no 300: el `timeout` del hijo, cuando puede cumplirse, dice más (nombra el test), y va primero.
 * ═══════════════════════════════════════════════════════════════════════════════════════════
 */
export const PLAZO_DE_PASADA_MS = 360000;

/** Fin del presupuesto del paso, en segundos de `process.uptime()`; `null` sin presupuesto. Lo fija el main. */
let finDelPresupuestoS = null;

/** El plazo del padre para una pasada que empieza en `ahoraS`. PURA. */
export function plazoDeLaPasada({ ahoraS, finS = null, plazoMs = PLAZO_DE_PASADA_MS }) {
  if (!Number.isFinite(finS)) return { ms: plazoMs, porPresupuesto: false };
  const restanteMs = Math.max(0, Math.round((finS - ahoraS) * 1000));
  return restanteMs < plazoMs ? { ms: restanteMs, porPresupuesto: true } : { ms: plazoMs, porPresupuesto: false };
}

/** La CIEGA de una pasada que el padre tuvo que cortar. `que` dice cuál («la pasada LIMPIA»…). */
export function mensajeDePasadaColgada({ guard, que, cortada }) {
  const s = Math.round((cortada?.llevabaMs ?? 0) / 1000);
  const porque = cortada?.porPresupuesto
    ? 'se acababa el presupuesto del paso'
    : `pasó del plazo de ${Math.round((cortada?.plazoMs ?? 0) / 1000)} s por pasada`;
  return `${que} de \`${guard}\` NO TERMINÓ: llevaba ${s} s y la corté yo, con su hijo (${porque}). `
    + 'Sin este corte, el hijo colgado esperaba callado a la pared del job y la parte salía `cancelled` '
    + 'sin una línea (SCRUM-1885). No sé si el guard habría caído: CIEGO, no verde.';
}

export function pendientesDesde(censo, guardIdx, desde = 0) {
  const pendientes = [];
  for (let g = guardIdx; g < censo.length; g++) {
    const muts = censo[g].mutaciones || [];
    const resto = g === guardIdx ? muts.slice(desde) : muts;
    if (resto.length) pendientes.push({ guard: censo[g].guard, mutaciones: resto.length });
  }
  return pendientes;
}

export const GUARD_CARO_S = 60;

/**
 * Las líneas que nombran a los guards que pasan de `GUARD_CARO_S` (limpia + todas sus mutaciones),
 * de más caro a más barato, con la población declarada. `costes` va en orden de ejecución con el
 * segundo en que empezó cada uno; el último termina en `finS`.
 */
export function guardsCaros(costes, finS) {
  const medidos = costes.map((c, i) => ({ ...c, s: (i + 1 < costes.length ? costes[i + 1].inicioS : finS) - c.inicioS }));
  const caros = medidos.filter((c) => c.s > GUARD_CARO_S).sort((a, b) => b.s - a.s);
  const total = medidos.reduce((n, c) => n + c.s, 0);
  // SCRUM-2069h · con el filtro, un guard hace más pasadas que «mutaciones + la limpia»: se dicen las que hizo.
  const pasadasDe = (c) => c.pasadas ?? c.mutaciones + 1;
  return [
    `\ncoste por guard: ${medidos.length} guards medidos, ${Math.round(total)} s en total · `
      + `${caros.length} pasan de ${GUARD_CARO_S} s${caros.length ? ':' : ''}`,
    ...caros.map((c) => `   ⏱ ${c.guard} · ${Math.round(c.s)} s (${c.mutaciones} mutaciones `
      + `${pasadasDe(c) === c.mutaciones + 1 ? '+ la limpia' : `en ${pasadasDe(c)} pasadas`}, `
      + `~${(c.s / pasadasDe(c)).toFixed(1)} s por pasada)`),
  ];
}

export function mensajeDeCorte({ juzgadas, pendientes, transcurridoS, presupuesto, enVuelo = null }) {
  const sinJuzgar = pendientes.reduce((n, p) => n + p.mutaciones, 0);
  return `🔴 CORTO YO, ANTES DEL TECHO: llevo ${Math.round(transcurridoS)} s y el presupuesto es `
    + `${presupuesto.limiteS} s (${presupuesto.origen}).\n`
    + (enVuelo ? `   La pasada EN VUELO (${enVuelo}) no terminó: la corté yo, con su hijo, para no llegar callado a la pared del job (SCRUM-1885).\n` : '')
    + `   Juzgadas ${juzgadas} de ${juzgadas + sinJuzgar} mutaciones. SIN JUZGAR ${sinJuzgar}, en `
    + `${pendientes.length} guard(s):\n`
    + pendientes.map((p) => `      · ${p.guard} (${p.mutaciones})`).join('\n')
    + '\n   Eso NO es «no hay fallos» en esos guards: es que no los he mirado. Antes esto salía '
    + '`cancelled` y sin una línea (SCRUM-935d).';
}

/**
 * ═══════════════════════════════════════════════════════════════════════════════════════════
 * 🔴 SCRUM-1620 · EL CENSO EN PARTES: CADA JOB JUZGA UNA, Y ENTRE TODAS, EL CENSO ENTERO.
 *
 * Medido el 27-oct-2026 (`docs/master/SCRUM-1620.md`): el rojo de `77ce98573` se cortó con 177 de
 * 884 mutaciones sin juzgar, y el único verde del día gastó 1667 s de los 1695 del presupuesto. El
 * coste es una cola larga (135 guards de menos de 5 s suman 362 s) y el runner lento tarda un 60 %
 * más con la misma población: abaratar el guard más caro no da margen. Repartir, sí. Ni se sube el
 * techo ni sale una mutación del censo.
 *
 * `META_PARTE=i/K` (lo pone la matriz de `ci.yml`) juzga los guards que `partePorPeso` da a la
 * parte i: el mismo número de guards en todas, y los caros repartidos por lo que tardan. Sin
 * `META_PARTE`, el censo entero: así corre en local, y así corría el CI antes de la matriz.
 * Los SUELOS del censo se aplican ANTES de repartir y sobre el censo ENTERO: una parte, que sólo ve
 * un trozo, no puede decir «ha encogido» del censo, ni callarse si encoge.
 *
 * ⚠️ Una `META_PARTE` que no se entiende NO es «el censo entero»: es CIEGO. Si la matriz la escribe
 * mal y yo corriera todo, cada parte juzgaría lo mismo y volvería a cortarse, en silencio.
 * ═══════════════════════════════════════════════════════════════════════════════════════════
 */
export function parteDelEntorno(env = {}) {
  const v = env.META_PARTE;
  if (v === undefined || v === '') return { parte: null };
  const m = /^(\d+)\/(\d+)$/.exec(String(v).trim());
  const i = m ? Number(m[1]) : NaN;
  const k = m ? Number(m[2]) : NaN;
  if (!m || !(k >= 1) || !(i >= 1) || i > k) {
    return { error: `META_PARTE ilegible («${v}»): se espera «i/K», con 1 ≤ i ≤ K. No sé qué parte me `
      + 'toca, y juzgar el censo entero en cada parte es el corte otra vez.' };
  }
  return { parte: { i, k } };
}

/**
 * SCRUM-2069g · A qué parte (0..k-1) va cada guard del censo. Por turno, los caros coincidían: el 24-dic una
 * parte acababa en 1.150 s y otra se cortaba a los 1.695. De k en k, del más caro al más barato, el más caro de
 * cada tanda va a la parte que menos lleva: todas acaban con los mismos guards, uno arriba o abajo.
 */
export function partePorPeso(censo, k, segundos = SEGUNDOS_DEL_GUARD) {
  const peso = censo.map((c) => segundos[c.guard] ?? SEGUNDOS_POR_PASADA * ((c.mutaciones || []).length + 1));
  const orden = censo.map((_, n) => n).sort((a, b) => peso[b] - peso[a] || a - b);
  const lleva = Array(k).fill(0);
  const parteDe = Array(censo.length);
  for (let i = 0; i < orden.length; i += k) {
    const libres = lleva.map((_, p) => p).sort((a, b) => lleva[a] - lleva[b] || a - b);
    orden.slice(i, i + k).forEach((n, j) => { parteDe[n] = libres[j]; lleva[libres[j]] += peso[n]; });
  }
  return parteDe;
}

/** Los guards del censo que juzga la parte `{ i, k }`, en su orden. Sin parte, el censo entero. */
export function parteDelCenso(censo, parte) {
  if (!parte) return censo;
  const parteDe = partePorPeso(censo, parte.k);
  return censo.filter((_, n) => parteDe[n] === parte.i - 1);
}

/** Qué parte es ésta y qué deja a las otras. Se dice SIEMPRE, también con el censo entero. */
export function rotuloDeLaParte({ parte, guards, declaraciones, guardsDelCenso, declaracionesDelCenso }) {
  if (!parte) return `parte ÚNICA: el censo entero, ${guardsDelCenso} guards y ${declaracionesDelCenso} declaraciones`;
  const otras = parte.k - 1;
  return `parte ${parte.i} de ${parte.k}: ${guards} de los ${guardsDelCenso} guards y ${declaraciones} de las `
    + `${declaracionesDelCenso} declaraciones del censo · el resto lo juzga${otras === 1 ? ' la otra parte' : `n las otras ${otras} partes`}, `
    + 'cada una en su job';
}

/**
 * 🔴 SCRUM-1620 · el corte, dicho como lo que es. Hasta hoy salía como una CIEGA más, con el mismo
 * rojo que un guard que no supo medir, y la aceptación del ticket lo pide distinguible: una anotación
 * con su título en el resumen del PR. Sólo en CI (fuera no hay a quién anotarle) y sólo si quedó algo.
 * ⚠️ No dice «Process completed with exit code»: de esa frase lee el vigía de main (J6) el código 2.
 */
export function avisoDeNoCabe({ juzgadas, sinJuzgar, parte, presupuesto }, env = {}) {
  if (env.GITHUB_ACTIONS !== 'true' || !sinJuzgar) return null;
  const donde = parte ? `la parte ${parte.i} de ${parte.k}` : 'el censo entero';
  return `::warning title=meta-guard · NO CABE en su presupuesto::${donde}: juzgadas ${juzgadas}, SIN `
    + `JUZGAR ${sinJuzgar}, en ${presupuesto.limiteS} s. No se sube el techo ni se saca una mutación: se `
    + 'reparte en más partes (la matriz de ci.yml, SCRUM-1620).';
}

/** El orden de gravedad de las salidas: la primera que aparezca en alguna parte es la del conjunto. */
export const GRAVEDAD_DE_LA_SALIDA = [SALIDA_NO_RESTAURADO, SALIDA_MUDO, SALIDA_CIEGO];

/**
 * 🔴 SCRUM-1620 · las K partes, juntadas en UN veredicto (`--juntar`, el job que conserva el nombre que
 * lee el vigía de main). `resumenes[i - 1]` es lo que la parte i dejó al salir (`META_SALIDA_EN`), o
 * `null` si no dejó nada. PURA. Una parte sin resumen —cancelada, cortada por el job, sin arrancar— NO
 * es una parte verde: es CIEGO. Y si las partes no suman las declaraciones del censo, también.
 */
export function veredictoDeLasPartes(resumenes, k) {
  const lineas = [];
  const codigos = [];
  let juzgadas = 0;
  let declaraciones = 0;
  const censos = new Set();
  let lenta = null;
  // SCRUM-1620b · los guards con alguna mutación juzgada, sumados; `null` si una parte no lo dijo.
  let guardsJuzgados = 0;
  const guardsDelCenso = new Set();
  for (let i = 1; i <= k; i++) {
    const r = resumenes[i - 1];
    if (!r || !Number.isInteger(r.codigo)) {
      codigos.push(SALIDA_CIEGO);
      guardsJuzgados = null;
      // 🔴 SCRUM-1885 · si la parte dejó dicho qué tenía en vuelo (con `codigo: null`), se dice dónde murió.
      lineas.push(`parte ${i} de ${k}: NO DEJÓ RESUMEN (cancelada, cortada por el job o sin arrancar): no sé qué juzgó`
        + (r?.enVuelo ? ` · murió con EN VUELO: ${r.enVuelo} (desde el s ${Math.round(r.desdeS ?? 0)} del paso)` : ''));
      continue;
    }
    codigos.push(r.codigo === 0 || GRAVEDAD_DE_LA_SALIDA.includes(r.codigo) ? r.codigo : SALIDA_CIEGO);
    juzgadas += r.juzgadas;
    declaraciones += r.declaraciones;
    censos.add(r.declaracionesDelCenso);
    guardsJuzgados = Number.isInteger(r.guardsJuzgados) && guardsJuzgados !== null ? guardsJuzgados + r.guardsJuzgados : null;
    guardsDelCenso.add(r.guardsDelCenso);
    if (!lenta || r.segundos > lenta.segundos) lenta = { i, segundos: r.segundos, presupuestoS: r.presupuestoS };
    lineas.push(`parte ${i} de ${k}: salió con ${r.codigo} · juzgadas ${r.juzgadas} de ${r.declaraciones} `
      + `· ${Math.round(r.segundos)} s`);
  }
  const delCenso = censos.size === 1 ? [...censos][0] : null;
  lineas.push(`censo por partes: juzgadas ${juzgadas} de ${delCenso ?? '?'} declaraciones, en ${k} partes`);
  // SCRUM-1620b · y sobre cuántos GUARDS: los «ficheros DECLARANTES» del rótulo son el censo, no lo juzgado.
  const guardsCenso = guardsDelCenso.size === 1 && Number.isInteger([...guardsDelCenso][0]) ? [...guardsDelCenso][0] : null;
  lineas.push(`guards con alguna mutación juzgada: ${guardsJuzgados ?? '?'} de ${guardsCenso ?? '?'} del censo`);
  if (lenta && Number.isFinite(lenta.presupuestoS)) {
    lineas.push(`margen de la parte más lenta: ${Math.round(lenta.presupuestoS - lenta.segundos)} s `
      + `(parte ${lenta.i}, ${Math.round(lenta.segundos)} s de ${lenta.presupuestoS})`);
  }
  const todas = censos.size > 0 && resumenes.slice(0, k).filter((r) => r && Number.isInteger(r.codigo)).length === k;
  if (!(k >= 1)) {
    lineas.push('🔴 CIEGO · ninguna parte que juntar');
    codigos.push(SALIDA_CIEGO);
  } else if (censos.size > 1) {
    lineas.push(`🔴 CIEGO · las partes midieron censos distintos (${[...censos].join(', ')} declaraciones)`);
    codigos.push(SALIDA_CIEGO);
  } else if (todas && declaraciones !== delCenso) {
    lineas.push(`🔴 CIEGO · las partes suman ${declaraciones} declaraciones y el censo tiene ${delCenso}: `
      + 'el reparto perdió o repitió guards');
    codigos.push(SALIDA_CIEGO);
  }
  const codigo = GRAVEDAD_DE_LA_SALIDA.find((g) => codigos.includes(g)) ?? 0;
  return { codigo, lineas };
}

/**
 * Lee las mutaciones declaradas en un fichero, POR AST y sin ejecutarlo.
 *
 * Devuelve `[]` si no declara ninguna — no es un error: la mayoría de los guards todavía no lo
 * hacen, y este mecanismo se adopta guard a guard.
 */
export const CAMPOS_DE_LA_DECLARACION = ['fichero', 'de', 'a', 'cae'];

export function lecturaDeDeclaraciones(codigo, nombre = 'x.mjs') {
  const sf = ts.createSourceFile(nombre, codigo, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
  const buenas = [];
  const incompletas = [];
  const textoDe = (nodo) => (ts.isStringLiteralLike(nodo) ? nodo.text : null);
  const lineaDe = (nodo) => sf.getLineAndCharacterOfPosition(nodo.getStart(sf)).line + 1;

  const v = (n) => {
    if (ts.isVariableDeclaration(n) && n.name && ts.isIdentifier(n.name)
        && n.name.text === 'MUTACIONES_QUE_ME_TUMBAN' && n.initializer
        && ts.isArrayLiteralExpression(n.initializer)) {
      for (const el of n.initializer.elements) {
        if (!ts.isObjectLiteralExpression(el)) continue;
        const m = {};
        // 🔴 SCRUM-757 · LO QUE EL LECTOR NO SABE EVALUAR SE APUNTA, NO SE TIRA.
        const noEvaluables = [];
        for (const p of el.properties) {
          if (!ts.isPropertyAssignment(p) || !p.name) continue;
          const clave = p.name.getText(sf).replace(/['"]/g, '');
          const valor = textoDe(p.initializer);
          if (valor !== null) { m[clave] = valor; continue; }
          if (CAMPOS_DE_LA_DECLARACION.includes(clave)) {
            noEvaluables.push({
              clave,
              linea: lineaDe(p),
              forma: ts.SyntaxKind[p.initializer.kind],
              texto: p.initializer.getText(sf).replace(/\s+/g, ' ').slice(0, 70),
            });
          }
        }
        if (!noEvaluables.length && m.fichero && m.de && typeof m.a === 'string' && m.cae) {
          buenas.push(m);
          continue;
        }
        // ═══════════════════════════════════════════════════════════════════════════════════
        // 🔴 LA QUE SE CAE POR EL AGUJERO — y desde SCRUM-757 son DOS agujeros distintos, y
        // se distinguen, porque decirlos igual manda a quien lo lea a buscar lo que no es.
        //
        //   · FALTAN     → el campo no está escrito. Media declaración.
        //   · NO EVALUABLES → el campo ESTÁ, pero no en una forma que este lector sepa leer:
        //     una concatenación `'…' + '…'`, una plantilla, una variable. Antes se contaba
        //     como «le faltan: a» —una MENTIRA: el campo está delante— y la declaración
        //     desaparecía del recuento.
        //
        // Ha mordido a TRES sesiones en un día, y las tres se enteraron sólo porque
        // reescribieron la declaración por otro motivo. Si no la tocan, invisible.
        // ═══════════════════════════════════════════════════════════════════════════════════
        incompletas.push({
          fichero: nombre,
          linea: lineaDe(el),
          faltan: CAMPOS_DE_LA_DECLARACION.filter(
            (k) => typeof m[k] !== 'string' && !noEvaluables.some((x) => x.clave === k)),
          noEvaluables,
          tiene: m,
        });
      }
    }
    ts.forEachChild(n, v);
  };
  v(sf);
  return { buenas, incompletas };
}

/**
 * 🔴 SCRUM-757 · EL SUELO · Todo lo que PRETENDE ser una declaración y no se puede evaluar,
 * con su fichero y su línea. Vacío = no hay nada que denunciar.
 *
 * Vive FUERA del bloque de arranque para que se le pueda exigir el rojo sin pagar los minutos
 * del trabajo entero, y para que lo vean los DOS caminos: el completo y `--solo-censo`.
 *
 * ⚠️ SÓLO mira dentro de `MUTACIONES_QUE_ME_TUMBAN`. Un objeto cualquiera del fichero, por raro
 * que sea, NO es una declaración y no se denuncia: marcar todo lo que no se entiende convertiría
 * el suelo en ruido, y el ruido se aprende a ignorar.
 */
export function declaracionesIlegibles(dir = DIR_TESTS) {
  return ilegiblesDelCenso(censoDeDeclaraciones(dir));
}

/** SCRUM-1798c · las ilegibles de un censo ya leído (el de `tests/` o el de los guards de navegador). */
export function ilegiblesDelCenso(censo) {
  const out = [];
  for (const { guard, incompletas } of censo) {
    for (const inc of incompletas || []) {
      out.push({
        guard,
        linea: inc.linea,
        faltan: inc.faltan,
        noEvaluables: inc.noEvaluables || [],
      });
    }
  }
  return out;
}

/** El motivo, ya escrito, de una entrada de `declaracionesIlegibles`. */
export function motivoDeIlegible(x) {
  const partes = [];
  for (const ne of x.noEvaluables) {
    partes.push(`el campo \`${ne.clave}\` (línea ${ne.linea}) ESTÁ, pero no es un literal: es `
      + `${ne.forma} — \`${ne.texto}\``);
  }
  if (x.faltan.length) partes.push(`faltan los campos: ${x.faltan.join(', ')}`);
  return `${x.guard}:${x.linea} · ${partes.join(' · ')}`;
}

/**
 * Las declaraciones COMPLETAS de un fichero. Se deriva de `lecturaDeDeclaraciones` en vez de
 * repetir el recorrido: dos recorridos del mismo AST son dos cosas que se quedan atrás por
 * separado.
 */
export function mutacionesDeclaradas(codigo, nombre = 'x.mjs') {
  return lecturaDeDeclaraciones(codigo, nombre).buenas;
}

/**
 * ═══════════════════════════════════════════════════════════════════════════════════════════
 * 🔴 SCRUM-812 · EL CENSO DECLARA SU POBLACIÓN, NO SÓLO SU RESULTADO.
 *
 * Este instrumento le exige a todos los censos de la casa que digan sobre cuántos midieron (A3),
 * y él publicaba su propio recuento llamándolo «guards», a secas. (La cifra no se copia aquí:
 * SCRUM-737 ② — una frase sin número no se desincroniza.) Dos cosas estaban mal en esa línea, y
 * ninguna era el recuento:
 *
 *   ① **la palabra.** Contaba a los que DECLARAN y los llamaba «guards», así que su «mudas 0» se
 *      leía como «todos los guards están cubiertos». Un guard que no declara no entra en el
 *      denominador ni para bien ni para mal — lo filtra el `if` de abajo.
 *   ② **el denominador.** Estaba aquí delante y no se publicaba: el `readdirSync` lista `tests/`
 *      ENTERO y el filtro descarta después. Decir «81 de 885» no cuesta una lectura más.
 *
 * Y por eso las dos cifras salen de ESTA función y de una sola pasada: la población y el censo
 * derivan del MISMO `readdirSync`, así que no pueden divergir. Publicarlas desde dos recorridos
 * sería dejar preparada la próxima contradicción.
 *
 * Lo mismo vale para el subconjunto AUTODECLARADO (`titulados`): se calcula del texto que esta
 * función YA lee para el AST. Ni un barrido nuevo.
 *
 * ⛔ LO QUE AQUÍ NO SE DECIDE: qué es un guard. El árbol no tiene esa definición —no hay una
 * línea en `docs/` ni en el máster que la dé— y publicar «X de Y guards» sin ella sería cometer
 * DENTRO del instrumento el defecto que SCRUM-812 vino a denunciar. Se publican los dos
 * denominadores que SÍ se derivan (ficheros de test, y ficheros auto-titulados GUARD) y no se
 * inventa el tercero.
 * ═══════════════════════════════════════════════════════════════════════════════════════════
 */

/**
 * ¿Este fichero se llama GUARD a sí mismo, en el título de alguno de sus tests?
 *
 * Es la ÚNICA señal auto-declarada que hay en el árbol, y es DÉBIL EN LAS DOS DIRECCIONES —
 * medido el 17-sep-2026: de los 81 que declaran, sólo 18 se titulan guard; y de los 206 que se
 * titulan guard, sólo 18 declaran. No es un censo de guards y el rótulo lo dice en voz alta.
 *
 * 🔴 SCRUM-812d · se cuenta la PALABRA «guard»/«guards», no la subcadena. Hasta el 14-oct-2026 casaba
 * con «guarda», «guardado», «guardada» (de guardar): medido sobre `origin/main` = `4f487bb17`, 303
 * ficheros «se titulaban GUARD» por subcadena y 154 por palabra; en el subconjunto que además
 * declara, 34 y 30. Los cuatro que salen, en el trinquete de
 * `tests/scrum812-el-rotulo-declara-su-poblacion.test.mjs`, con su línea.
 * ⚠️ El final de palabra es una lista de letras y no `\b`: sin la bandera `u`, `\b` toma la «é» de
 * «guardé» por un final de palabra.
 */
export function seTitulaGuard(codigo) {
  return /test\(\s*[`'"][^`'"]*GUARDS?(?![a-záéíóúüñ])/i.test(codigo);
}

/**
 * El censo Y su población, de UNA sola pasada por `tests/`.
 *
 * `poblacion` son los ficheros `.test.mjs` que existen; `censo` los que declaran. Las dos salen
 * del mismo listado a propósito (ver el bloque de arriba).
 */
export function censoConPoblacion(dir = DIR_TESTS) {
  const ficheros = fs.readdirSync(dir).filter((x) => x.endsWith('.test.mjs'));
  const out = [];
  let titulados = 0;
  let tituladosQueDeclaran = 0;
  for (const f of ficheros) {
    const codigo = fs.readFileSync(path.join(dir, f), 'utf8');
    const { buenas, incompletas } = lecturaDeDeclaraciones(codigo, f);
    if (buenas.length || incompletas.length) out.push({ guard: f, mutaciones: buenas, incompletas });
    // El subconjunto auto-declarado, del MISMO texto que ya está leído para el AST.
    //
    // ⚠️ «Declara» aquí es `buenas.length`, el MISMO criterio con el que el rótulo cuenta a los
    // declarantes — y no `buenas || incompletas`, que es el criterio de pertenecer al censo. Los
    // dos coinciden hoy (un fichero con sólo incompletas sale CIEGO antes de imprimir nada), y
    // precisamente por eso había que elegir uno: dos criterios que hoy dan el mismo número son
    // la próxima contradicción con fecha puesta.
    if (seTitulaGuard(codigo)) {
      titulados += 1;
      if (buenas.length) tituladosQueDeclaran += 1;
    }
  }
  return {
    poblacion: ficheros.length,
    declarantes: out.filter((c) => c.mutaciones.length).length,
    titulados,
    tituladosQueDeclaran,
    censo: out,
  };
}

/**
 * Todos los guards que declaran mutaciones, con las suyas.
 *
 * Se DERIVA de `censoConPoblacion` en vez de repetir el recorrido: dos recorridos del mismo
 * directorio son dos cosas que se quedan atrás por separado. La firma no cambia, para no mover a
 * quien ya la llamaba.
 */
export function censoDeDeclaraciones(dir = DIR_TESTS) {
  return censoConPoblacion(dir).censo;
}

/**
 * ═══════════════════════════════════════════════════════════════════════════════════════════
 * 🔴 SCRUM-1798c · LA SEGUNDA POBLACIÓN: LOS GUARDS DE NAVEGADOR (`scripts/guard-*.mjs`).
 *
 * Medido por J6 (SCRUM-1789c): `censoConPoblacion` sólo lee `tests/*.test.mjs`, así que sobre
 * `scripts/` daba POBLACIÓN 0 y ningún guard de navegador podía declarar una mutación que alguien
 * juzgara. Y si los hubiera visto, `correr()` los habría juzgado mal (ver `resultadoDeNavegador`).
 *
 * Va APARTE y no mezclada con la de `tests/` (A12): `SUELO_GUARDS`, `SUELO_DECLARACIONES` y los
 * que leen `censoConPoblacion` (scrum745, 753, 757, 765, 812, 836…) no se mueven. Tiene su propia
 * población, su propio suelo y su propia línea en el rótulo.
 * ═══════════════════════════════════════════════════════════════════════════════════════════
 */
const DIR_SCRIPTS = path.join(RAIZ, 'scripts');

/** ¿Este guard es un script de navegador y no un fichero de node:test? Decide la RUTA. */
export const esGuardDeNavegador = (g) => /(^|[\\/])scripts[\\/]guard-[^\\/]+\.mjs$/.test(String(g));

export function censoDeGuardsDeNavegador(dir = DIR_SCRIPTS) {
  const ficheros = fs.readdirSync(dir).filter((f) => /^guard-.*\.mjs$/.test(f));
  const propio = path.resolve(dir) === path.resolve(DIR_SCRIPTS);
  const censo = [];
  for (const f of ficheros) {
    const { buenas, incompletas } = lecturaDeDeclaraciones(fs.readFileSync(path.join(dir, f), 'utf8'), f);
    // `scripts/<f>` relativo a la raíz en el árbol; absoluto fuera de él (lo sembrado por un test).
    if (buenas.length || incompletas.length) {
      censo.push({ guard: propio ? `scripts/${f}` : path.join(dir, f), mutaciones: buenas, incompletas });
    }
  }
  return { poblacion: ficheros.length, declarantes: censo.filter((c) => c.mutaciones.length).length, censo };
}

/** El suelo de esa población: cero ficheros leídos es «no he mirado», no «no hay». */
export function sueloDePoblacionDeNavegador({ poblacion }) {
  if (poblacion >= 1) return null; // (no `> 0`: esa línea es ancla de scrum812 en `sueloDePoblacion`)
  return 'he leído CERO guards de navegador (`scripts/guard-*.mjs`). No es que no declaren: es que no '
    + 'he mirado nada. Comprueba el directorio y el checkout antes de leer ningún número.';
}

/** Su línea del rótulo, pegada a la del censo de `tests/`. */
export function rotuloDeNavegador({ poblacion, declarantes, declaraciones }) {
  return `censo de navegador · ${declarantes} guards DECLARANTES de ${poblacion} \`scripts/guard-*.mjs\` · `
    + `${declaraciones} declaraciones (veredicto por código de salida: 0 base · 1 hallazgo · ≥ 2 CIEGO)`;
}

/** SCRUM-2069d · el motivo que escribió el guard ciego: desde su ÚLTIMO «🔴 NO …», recortado. */
function motivoDelGuard(lineas) {
  const desde = lineas.findLastIndex((l) => l.startsWith('🔴 NO '));
  const motivo = (desde >= 0 ? lineas.slice(desde, desde + 6) : lineas.slice(-3)).join(' · ');
  return motivo ? ` · dijo: ${motivo.slice(0, 600)}` : '';
}

/**
 * 🔴 SCRUM-1798c · UN GUARD DE NAVEGADOR NO ES UN FICHERO DE node:test: SU VEREDICTO ES SU CÓDIGO.
 *
 * Con `run()`, un script plano da UN caso con el nombre del fichero, y medido (J6, y otra vez aquí
 * con un guard sembrado): sale 1 (hallazgo) y sale 2 (NO SUPO MEDIR) dan EXACTAMENTE lo mismo, un
 * «caído» `ERR_TEST_FAILURE`. Una declaración con `cae: '<fichero>'` contaba un CIEGO como VIVA.
 *
 *   · 0 → base verde (un «pasado» sintético: el que `aplicarUna` exige no es un nombre, es el 0);
 *   · 1 → hallazgo: cada línea de la salida es un «caído», y `cae` es el TEXTO del hallazgo;
 *   · ≥ 2, o sin código (plazo, señal) → CIEGO, nunca caído (`_navegador.mjs`: 2 no lo hay · 3 no arranca).
 */
export function resultadoDeNavegador({ status, signal = null, stdout = '', stderr = '' }) {
  const lineas = `${stdout}\n${stderr}`.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const vacio = { pasados: [], caidos: [], saltados: [], errores: {} };
  if (status === 0) return { ...vacio, codigo: 0, pasados: ['(salida 0)'] };
  if (status === 1) return { ...vacio, codigo: 1, caidos: lineas };
  return {
    ...vacio,
    codigo: status ?? null,
    ciegoDelGuard: `salió ${status ?? `sin código (${signal || 'plazo o señal'})`}: NO SUPO MEDIR${motivoDelGuard(lineas)}`,
  };
}

/**
 * 🔴 SCRUM-1798c · el veredicto de UNA mutación sobre un guard de navegador, con la base ya en 0.
 * PURA: `aplicarUna` la llama con la pasada mutada, y su test la ejercita sin mutar nada.
 *   · salió ≥ 2 o sin código → CIEGA (no llegó a mirar; con `run()` esto salía «caído» = VIVA);
 *   · salió 1 y una línea nombra `cae` → VIVA;
 *   · salió 1 sin nombrarlo, o salió 0 → MUDA (el guard no vio ESE defecto).
 */
export function juicioDeNavegador(tras, cae, guard = 'el guard') {
  if (tras.ciegoDelGuard) {
    return {
      ok: false,
      ciego: `con la mutación puesta, el guard de navegador \`${guard}\` ${tras.ciegoDelGuard}. `
        + 'No es que no la vea: es que no llegó a mirar.',
    };
  }
  if (cayo(tras, cae)) { // sólo hay «caídos» con salida 1 (`resultadoDeNavegador`)
    const colateralesNombres = tras.caidos.filter((n) => !n.includes(cae));
    return { ok: true, colaterales: colateralesNombres.length, colateralesNombres, tras };
  }
  return {
    ok: false,
    mudo: `el guard de navegador \`${guard}\` NO cayó: ${tras.codigo === 0
      ? 'salió 0 con la mutación puesta'
      : `salió ${tras.codigo}, pero ninguna línea de su salida nombra «${cae}»`}.`,
  };
}

/**
 * ═══════════════════════════════════════════════════════════════════════════════════════════
 * 🔴 SCRUM-812c · EL ANCLA QUE SE CITA A SÍ MISMA.
 *
 * Un guard que pone un TOPE o un SUELO declara su mutación copiando la línea de la constante:
 *
 *     export const TOPE = N;                       ← la constante, en su línea
 *     …
 *     { de: 'export const TOPE = N;', a: '…' }     ← la declaración, que la CITA
 *
 * El ancla aparece entonces DOS veces en el mismo fichero, y `aplicarUna` hace
 * `texto.replace(de, a)`, que toma la PRIMERA. Hoy acierta **por el orden del fichero, no por
 * contrato**: la constante va antes del array. Si alguien mueve el array arriba, la mutación
 * reescribe el TEXTO de la declaración, la constante se queda como estaba, el guard no cae y el
 * veredicto sale **MUDO acusando a un guard sano** — el defecto de SCRUM-839e, mutar un sitio por
 * el que el test no pasa.
 *
 * Censadas el 17-sep-2026: cuatro declaraciones del árbol tienen el ancla ambigua.
 *
 * ⚠️ **EL LÍMITE DE ESTA COMPROBACIÓN, y hay que leerlo antes de fiarse:** `primeraEnLineaPropia`
 * sólo separa «la línea de verdad» de «la cita indentada dentro del array». **No sirve** cuando
 * las dos ocurrencias son código real en líneas propias —p. ej. dos `where:` idénticos en un
 * `.ts`—: ahí dice que sí sin probar nada. Para ese caso hace falta otra comprobación, y este
 * módulo no la tiene.
 *
 * Vive AQUÍ, en el módulo dueño del contrato, y no copiada en cada guard: dos copias de la misma
 * comprobación son la próxima contradicción con fecha puesta.
 * ═══════════════════════════════════════════════════════════════════════════════════════════
 */
export function ocurrenciasDelAncla(fuente, ancla) {
  const veces = fuente.split(ancla).length - 1;
  const i = fuente.indexOf(ancla);
  return { veces, primeraEnLineaPropia: veces > 0 && (i === 0 || fuente[i - 1] === '\n') };
}

/**
 * ═══════════════════════════════════════════════════════════════════════════════════════════
 * 🔴 SCRUM-1321 · EL ANCLA QUE DEJA DE SER ÚNICA — el límite que SCRUM-812c dejó escrito, cobrado.
 *
 * `aplicarUna` hace `texto.replace(de, a)`, que muta la PRIMERA ocurrencia. Mientras el ancla
 * aparece una vez, da igual. El día que alguien escribe MÁS ARRIBA una línea que la contiene, la
 * mutación pasa a caer en otro sitio, el test declarado no se entera, y el veredicto sale **MUDO
 * acusando a un guard sano**. Nadie ha tocado ni el guard ni su declaración.
 *
 * Medido: `dc8ea603` (SCRUM-1263, PR #1951, mergeado el 29-sep-2026 a las 09:44Z) añadió a
 * `.github/workflows/claude.yml` dos pasos nuevos. Uno lleva un `if:` que EMPIEZA igual que el de
 * la acción y va antes; el otro repite la línea `CUERPO="$CUERPO" node …` del paso de después.
 * Dos anclas de `scrum853` pasaron de 1 ocurrencia a 2, las dos mutaciones se fueron al paso
 * nuevo, y el meta-guard dictó `scrum853 · MUDO` dos veces en cada PR desde entonces. Reancladas
 * al paso que querían, las dos caen (registro: `docs/master/SCRUM-1321.md`).
 *
 * Devuelve `null` si el ancla es inequívoca, o `{ veces, lineas }` si no se puede saber cuál de
 * las ocurrencias quería la declaración.
 *
 * ── LA ÚNICA REPETICIÓN QUE SE ADMITE, y se DERIVA, no se lista ─────────────────────────────
 * El guard que se muta a sí mismo CITA su ancla dentro de su propia declaración (el caso de
 * SCRUM-812c, arriba): dos ocurrencias, y sólo una es código. Se admite si y sólo si
 * `seCitaASiMismo` y hay exactamente DOS, exactamente UNA empieza línea, y ésa es la PRIMERA —
 * que es la que `replace` va a tocar. Con el array movido arriba la primera es la cita, y sale
 * ambigua: es justo el caso que aquel bloque describe.
 *
 * ⚠️ LO QUE NO MIRA: que la ocurrencia única sea la que el test ejercita. Eso sólo lo dice
 * aplicar la mutación (SCRUM-839e). Esto es la criba de «¿sé siquiera a cuál me refiero?».
 * ═══════════════════════════════════════════════════════════════════════════════════════════
 */
export function ambiguedadDelAncla(fuente, ancla, { seCitaASiMismo = false } = {}) {
  const posiciones = [];
  for (let i = fuente.indexOf(ancla); i !== -1; i = fuente.indexOf(ancla, i + ancla.length)) {
    posiciones.push(i);
  }
  if (posiciones.length <= 1) return null;
  const empiezanLinea = posiciones.filter((i) => i === 0 || fuente[i - 1] === '\n');
  if (seCitaASiMismo && posiciones.length === 2 && empiezanLinea.length === 1
      && empiezanLinea[0] === posiciones[0]) return null;
  return {
    veces: posiciones.length,
    lineas: posiciones.map((i) => fuente.slice(0, i).split('\n').length),
  };
}

/**
 * Las mutaciones cuyo ancla `de` YA NO ESTÁ en el fichero que dicen mutar.
 *
 * Se compara contra los BYTES DE DISCO y no contra el blob de git (SCRUM-570): un fichero
 * normalizado puede tener el blob limpio y el disco distinto, y lo que el meta-guard leerá
 * cuando vaya a mutar es el disco.
 *
 * La usan `scrum836` (todas, en el CI) y el paso 4 de `pre-push` (sólo las de fuente, SCRUM-2142).
 */
export function anclasCaducadas(raiz = RAIZ, censo = null) {
  const fuera = [];
  for (const { guard, mutaciones } of (censo || censoDeDeclaraciones())) {
    for (const mut of mutaciones) {
      const abs = path.join(raiz, mut.fichero);
      if (!fs.existsSync(abs)) {
        fuera.push({ guard, fichero: mut.fichero, cae: mut.cae, motivo: 'el fichero NO EXISTE' });
        continue;
      }
      if (!fs.readFileSync(abs, 'utf8').includes(mut.de)) {
        fuera.push({ guard, fichero: mut.fichero, cae: mut.cae, motivo: 'el ancla `de` no está en el fichero' });
      }
    }
  }
  return fuera;
}

/** ¿Este ancla apunta a lo COMPILADO? Sin compilar no se puede juzgar, y con un `dist` viejo tampoco. */
export const apuntaADist = (fichero) => /^(\.\/)?dist\//.test(String(fichero).replace(/\\/g, '/'));

/** El motivo, ya escrito, de un ancla ambigua. Lo dicen igual el meta-guard y la criba de `npm test`. */
export function motivoDeAnclaAmbigua(fichero, { veces, lineas }) {
  return `el ancla \`de\` aparece ${veces} veces en \`${fichero}\` (líneas ${lineas.join(', ')}) y `
    + `\`replace\` mutaría la primera, la de la línea ${lineas[0]}, sin saber si es la que la `
    + 'declaración quería. Alárgala con el contexto que la hace única (la línea de antes o la de '
    + 'después, dentro del mismo literal con `\\n`): anclar a media línea es anclar a que nadie '
    + 'escriba otra que empiece igual';
}

/**
 * SUELO ⓿ (SCRUM-812) · ¿he mirado algún fichero? Devuelve el motivo, o `null` si aguanta.
 *
 * Vive FUERA del bloque principal por lo mismo que `sueloDelCenso`: un suelo que sólo existe
 * dentro del `if` de arranque no se le puede exigir el rojo sin pagar los minutos del trabajo
 * entero, y un guard al que no se le ha visto caer es una decoración.
 */
export function sueloDePoblacion({ poblacion }) {
  if (poblacion > 0) return null;
  return 'he leído CERO ficheros `.test.mjs` en `tests/`. No es que no haya declaraciones: es que '
    + 'no he mirado nada, y un censo sobre una población vacía no dice nada del árbol. Comprueba '
    + 'el directorio y el checkout antes de leer ningún número.';
}

/**
 * ═══════════════════════════════════════════════════════════════════════════════════════════
 * 🔴 SCRUM-812 · EL RÓTULO, COMO FUNCIÓN PURA — y por qué no se escribe en el `console.log`.
 *
 * El defecto que este ticket arregla ES un rótulo. Si el texto vive suelto dentro del bloque
 * principal, la única forma de comprobarlo es arrancar el script entero, y un guard que cuesta
 * minutos se acaba quitando. Aquí devuelve LÍNEAS y el bloque de abajo sólo las imprime, así que
 * su guard (`scrum812`) puede exigirle las palabras en milisegundos — y se las exige a ESTA
 * función, la misma que el script usa, no a una copia del texto.
 * ═══════════════════════════════════════════════════════════════════════════════════════════
 */
export function rotuloDelCenso({ poblacion, declarantes, declaraciones, titulados, tituladosQueDeclaran }) {
  const pct = (a, b) => (b > 0 ? Math.round((a / b) * 100) : 0);
  return [
    // La palabra es la mitad del arreglo: el instrumento contaba bien y nombraba mal, y quien
    // leía «N guards · mudas 0» entendía «todos los guards están cubiertos». Nadie confunde
    // «declarantes» con «todos». El porcentaje va al entero: decimales sobre una población que
    // se mueve cada día serían precisión inventada.
    `censo · ${declarantes} ficheros DECLARANTES de ${poblacion} ficheros de test `
      + `(${pct(declarantes, poblacion)} %) · ${declaraciones} declaraciones `
      + `(suelos ${SUELO_GUARDS} / ${SUELO_DECLARACIONES})`,
    // El subconjunto AUTO-DECLARADO va aparte, porque mide otra cosa.
    `  subconjunto AUTODECLARADO · ${titulados} ficheros se titulan GUARD en algún test · `
      + `${tituladosQueDeclaran} de ésos declaran (${pct(tituladosQueDeclaran, titulados)} %)`,
    // Y su límite PEGADO. Un subconjunto sin su límite al lado se lee como un censo, que es el
    // defecto de la primera línea otra vez y dos líneas más abajo.
    `  ⚠️ la señal es DÉBIL EN LAS DOS DIRECCIONES: de los ${declarantes} declarantes sólo `
      + `${tituladosQueDeclaran} se titulan guard, o sea que ${declarantes - tituladosQueDeclaran} `
      + 'declaran SIN llamarse guard. Y «guard» no está definido en el árbol: esto NO es un censo '
      + 'de guards.',
  ];
}

/**
 * ═══════════════════════════════════════════════════════════════════════════════════════════
 * 🔴 SCRUM-1387d · EL RECUENTO FINAL LLEVA SU POBLACIÓN PEGADA, EN LA MISMA LÍNEA.
 *
 * El rótulo de arriba sólo salía con `--solo-censo`. La pasada que corre el CI acababa en
 * «vivas 707 · mudas 0 · ciegas 1» y nada más: medido el 27-oct-2026 en `main` (`77ce98573`, job
 * 122241583529), esa «ciegas 1» era un corte por tiempo que dejó 177 de 884 mutaciones SIN JUZGAR,
 * y la línea que todo el mundo lee no lo decía. Un recuento sin población no distingue «no hay
 * más» de «no miré ahí».
 *
 * Va en la MISMA línea y no debajo por lo mismo que el límite del subconjunto va pegado arriba:
 * una línea que se puede copiar sola se copia sola. Y sale SIEMPRE, también con el 100 %: una
 * población que sólo se dice cuando es mala se lee, por su ausencia, como buena.
 *
 * ⛔ No decide nada: imprime. Los veredictos y los códigos de salida siguen saliendo de abajo.
 * ═══════════════════════════════════════════════════════════════════════════════════════════
 */
export function rotuloDelResultado({
  vivas, mudas, ciegas, muertos, juzgadas, declaraciones, declarantes, poblacion,
  parte = null, declaracionesDelCenso = declaraciones, ficherosJuzgados = null,
}) {
  const pct = (a) => (poblacion > 0 ? Math.round((a / poblacion) * 100) : 0);
  // 🔴 SCRUM-1620 · en una parte, «295 de 295» es de la PARTE: sin el censo detrás no dice que hay
  // otras 591 juzgándose en otros jobs. Sin parte, la línea es la de 1387d, byte a byte.
  // 🔴 SCRUM-1387f · y los ficheros con ALGUNA juzgada. El corte va por guard: medido el 29-oct (1387e,
  // job 123442782267), 46 de los 238 declarantes se quedaron sin ninguna, y «238 (15 %)» se leía como
  // lo que el CI repite, que eran 192 (12 %). Sin el dato, la línea es la de antes.
  return `vivas ${vivas} · mudas ${mudas} · ciegas ${ciegas} · ficheros muertos ${muertos} `
    + `· sobre ${juzgadas} juzgadas de ${declaraciones} declaraciones, en ${declarantes} ficheros `
    + `DECLARANTES de ${poblacion} ficheros de test (${pct(declarantes)} %)`
    + (ficherosJuzgados === null ? '' : ` · ${ficherosJuzgados} juzgados de ${declarantes} declarantes `
      + `(${pct(ficherosJuzgados)} % de los ${poblacion} ficheros de test)`)
    + (parte ? ` · PARTE ${parte.i} de ${parte.k} (el censo entero: ${declaracionesDelCenso} declaraciones)` : '');
}

/**
 * ═══════════════════════════════════════════════════════════════════════════════════════════
 * 🔴 SCRUM-745 (adopción) · POR QUÉ AQUÍ YA NO SE LEE NINGÚN REPORTER.
 *
 * Hasta hoy los dos lectores parseaban la salida del reporter `spec` —buscaban `✔` y `✖` al
 * principio de la línea—, y eso los dejaba COLGANDO DEL MISMO CLAVO: el día que alguien cambiara
 * `--test-reporter` en `correr()`, **el vigilante y su control se quedaban ciegos a la vez**. Un
 * detector y su control compartiendo punto de fallo es el defecto de SCRUM-742 metido dentro de
 * la propia herramienta que lo persigue.
 *
 * ⛔ NO SE ARREGLA VIGILANDO LA CONSTANTE DEL REPORTER. Eso es duplicar el dato y ponerle un
 * guard encima —el escalón 3—, y el escalón manda: primero, hacerlo IMPOSIBLE. Aquí se podía, y
 * está medido: `run()` de `node:test` entrega eventos `test:pass` / `test:fail` con el nombre del
 * test dentro. Sin reporter no hay reporter que cambiar, y no hay glifo que se pueda mover.
 *
 * ── LO QUE SE MIDIÓ ANTES DE ESCRIBIRLO, PROVOCANDO EL CASO EN VEZ DE PREDECIRLO (regla 13) ──
 * Un fichero que MUERE AL CARGAR emite **exactamente un** `test:fail`, y su `name` es la RUTA DEL
 * FICHERO, jamás el nombre de un test. O sea que sobre un fichero muerto los dos lectores dicen
 * NO — que es justo la conjunción de la que SCRUM-748 hizo nacer el veredicto CIEGO. La
 * discriminación de los tres estados no sólo sobrevive al cambio: pasa de casar TEXTO a casar
 * DATO.
 *
 * El `nombre` sigue siendo un FRAGMENTO del nombre del test —así están escritas las declaraciones
 * del árbol—, no el nombre entero.
 * ═══════════════════════════════════════════════════════════════════════════════════════════
 */

/** ¿El test `nombre` aparece como FALLIDO en este resultado? */
export function cayo(resultado, nombre) {
  return (resultado?.caidos || []).some((n) => n.includes(nombre));
}

/** ¿El test `nombre` aparece como PASADO en este resultado? */
export function paso(resultado, nombre) {
  return (resultado?.pasados || []).some((n) => n.includes(nombre));
}

/**
 * ═══════════════════════════════════════════════════════════════════════════════════════════
 * 🔴 SCRUM-908 · POR QUÉ no cayó. «No cayó» tapa CUATRO cosas que no son la misma.
 *
 * El veredicto MUDO se calcula con `cayo()`, que sólo sabe decir sí o no. Y detrás de ese «no»
 * caben cuatro situaciones con arreglos opuestos:
 *
 *   · el test CORRIÓ y PASÓ ....... el aserto no ve el defecto. Es la mudez de verdad.
 *   · el test salió SALTADO ....... no llegó a correr: eso es CEGUERA disfrazada de mudez, que
 *     es exactamente lo que SCRUM-754c vino a separar.
 *   · el test NO APARECE .......... ni pasó ni cayó ni se saltó: se perdió el evento, o el
 *     fichero murió a medias. Acusar al guard aquí es acusar a un inocente.
 *   · cayó con OTRO nombre ........ `cayo()` casa por FRAGMENTO; si el título cambió, el
 *     instrumento mira donde ya no hay nada.
 *
 * 🔴 ESTO NO CAMBIA NINGÚN VEREDICTO: es texto para el mensaje que ya existía. Se añade porque
 * SCRUM-908 midió una muda INTERMITENTE en CI —3 de 38 runs— que no reproduce en local (50
 * pasadas, cero), y en CI **el log no se puede leer sin credenciales**. Lo que no diga este
 * mensaje no lo sabrá nadie, y la siguiente sesión vuelve a empezar de cero.
 *
 * PURA a propósito: se ejercita en `npm test` en milisegundos, sin mutar nada.
 * ═══════════════════════════════════════════════════════════════════════════════════════════
 */
export function porQueNoCayo(tras, nombre) {
  if ((tras?.pasados || []).some((n) => n.includes(nombre))) return 'PASÓ (corrió y no falló)';
  if ((tras?.saltados || []).some((x) => String(x?.nombre || '').includes(nombre))) {
    return 'SALTADO (no llegó a correr: esto es ceguera, no mudez)';
  }
  return 'NO APARECE en la pasada mutada (evento perdido, fichero muerto a medias, o el título cambió)';
}

/**
 * ═══════════════════════════════════════════════════════════════════════════════════════════
 * 🔴 SCRUM-1100 (propuesta de SCRUM-908c §⑦) · SALTADO y NO APARECE son CEGUERA, no MUDEZ —
 * y hasta hoy el VEREDICTO no lo distinguía, sólo el TEXTO del mensaje.
 *
 * `porQueNoCayo` ya sabía escribir las tres causas por separado (SCRUM-908), pero quien llama
 * seguía metiéndolas las tres por la misma puerta: `resultado.mudo`. Medido en CI (SCRUM-908c):
 * la mutación nº 2 de `scrum859` pierde la cola de sus eventos bajo una ráfaga de stdout que
 * supera la marca de agua de la tubería — el hijo llama a `process.exit()` (`forceExit: true`)
 * antes de que esa cola se vacíe. El test NO APARECE, y el meta-guard lo contaba en «GUARDS
 * MUDOS — pasan en verde sobre el defecto que dicen vigilar»: acusa a un guard SANO de estar
 * inerte cuando lo que pasó es que el instrumento no llegó a mirar.
 *
 * Sólo «el test CORRIÓ y PASÓ» es mudez de verdad: el aserto vio la mutación y no la cazó. Las
 * otras dos son ceguera del instrumento, y CUENTAN como tal (exit CIEGO, no exit MUDO) — así el
 * SUELO de ejecución (SCRUM-765) las trata como lo que son y `GUARDS MUDOS` deja de nombrar
 * guards que nunca llegaron a juzgarse.
 *
 * ⚠️ ESTO NO ARREGLA LA PÉRDIDA DE EVENTOS (esa es la propuesta separada de más abajo, en
 * `correr()`): sólo deja de acusar al guard de algo que el instrumento no pudo ver.
 * ═══════════════════════════════════════════════════════════════════════════════════════════
 */
export function esCegueraNoMudez(donde) {
  return /^(SALTADO|NO APARECE)/.test(String(donde));
}

/**
 * ═══════════════════════════════════════════════════════════════════════════════════════════
 * 🔴 SCRUM-1100 · EL DIAGNÓSTICO QUE `porQueNoCayo` NO PUEDE DAR: ¿LLEGÓ EL RESUMEN?
 *
 * Tres sesiones de J6 (SCRUM-908/908b/908c) persiguieron con acceso a Linux CI la hipótesis de
 * que el hijo pierde la COLA de su stdout al llamar a `process.exit()` (`forceExit: true`) antes
 * de que la tubería se vacíe. La reprodujeron UNA vez, de forma intermitente incluso dentro del
 * mismo proceso padre, y no pudieron cerrarla: no hay Linux ni WSL en esta máquina para seguir
 * por esa vía sin repetir el mismo callejón.
 *
 * Lo que SÍ se puede hacer desde aquí es dejar de adivinar la próxima vez. `test:summary` es el
 * ÚLTIMO evento que `node:test` emite por fichero (SCRUM-908c §⑦ trabajó siempre a ciegas de él).
 * Si la hipótesis es cierta, el resumen es justo lo último en la cola y lo primero que se pierde:
 * su AUSENCIA es una prueba directa del corte, no una lectura de nombres que aparecen o no.
 *
 *   · SIN resumen → la salida se cortó ANTES de terminar. Confirma pérdida de eventos.
 *   · CON resumen pero `counts.tests` no cuadra con lo que este script contó → el resumen llegó,
 *     pero antes de él se perdió algo (a medio camino, no al final): mismo mecanismo, otro punto.
 *   · CON resumen Y cuadra → el fichero terminó su ejecución con normalidad; si el nombre buscado
 *     sigue sin aparecer, la pregunta ya NO es «¿se cortó la salida?» — es «¿cambió el título?».
 *
 * FAIL-CLOSED, a propósito: si `tras` no trae lo que esta función necesita (una sesión vieja que
 * llamó a `correr()` antes de SCRUM-1100, o un `tras` fabricado a mano en un test), lo DICE en vez
 * de inventar un veredicto — el mismo principio que el resto de esta casa (A3).
 *
 * ═══════════════════════════════════════════════════════════════════════════════════════════
 * 🔴 SCRUM-1321 · LA TERCERA RAMA DE ARRIBA ERA FALSA, Y MANDÓ A DOS SESIONES A BUSCAR UN RENOMBRADO.
 *
 * «CON resumen Y cuadra → el fichero terminó con normalidad; … ¿cambió el título?» parte de que
 * `test:summary` lo emite el HIJO y viaja por su tubería. No es así, y está medido (Node 24, el
 * del CI; la sonda y su salida, en `docs/master/SCRUM-1321.md`): una cobaya con CINCO tests que
 * muere en el tercero —el testigo dice 3 ejecutados— entrega al padre un resumen con
 * `tests: 1`, y este script había acumulado 1. **Cuadra.** El resumen lo escribe el proceso
 * PADRE contando lo que LE LLEGÓ: llega siempre y cuadra siempre, también cuando se ha perdido
 * la mitad del fichero. Como prueba de «terminó con normalidad» no vale nada.
 *
 * Y el coste, medido el 1-oct-2026: el meta-guard dijo de `scrum859` «CUADRAN … el título
 * cambió» en los PR #2037 y #2034, y con eso se abrió SCRUM-1321 pidiendo arreglar un renombrado.
 * Nadie había renombrado nada: el título lleva sin tocarse desde `b676ec8d` (15-sep). La pasada
 * limpia traía 20 tests y la mutada 16 — faltaban cuatro, y el mensaje no los contaba.
 *
 * LO QUE SÍ SE SABE, y es lo que ahora dice: cuando llega aquí, PUERTA 1 ya ha visto ese test EN
 * VERDE Y CON ESE NOMBRE en la pasada limpia, sobre el mismo fichero y un momento antes. Así que
 * lo que distingue «se cortó» de cualquier otra cosa es la DIFERENCIA con la limpia: qué tests
 * que entonces aparecieron ya no aparecen. Por eso recibe `limpia`.
 *
 * ⚠️ ESTO NO ARREGLA LA PÉRDIDA (sigue siendo la de SCRUM-908): sólo deja de atribuirla a quien
 * no la causó, y nombra lo que falta para que la próxima vez haya con qué acotarla.
 * ═══════════════════════════════════════════════════════════════════════════════════════════
 */
const NOMBRES_DE = (r) => [
  ...(r?.pasados || []), ...(r?.caidos || []), ...(r?.saltados || []).map((x) => String(x?.nombre || '')),
];

/** Los tests que aparecieron en la pasada limpia y NO aparecen en la mutada, por nombre exacto. */
export function ausentesRespectoALaLimpia(tras, limpia) {
  const vistos = new Set(NOMBRES_DE(tras));
  return NOMBRES_DE(limpia).filter((n) => !vistos.has(n));
}

export function diagnosticoDeCorte(tras, limpia = null) {
  if (!tras || typeof tras !== 'object' || (tras.resumen === undefined && tras.duracionMs === undefined)) {
    return 'NO EVALUABLE: este `tras` no trae `resumen`/`duracionMs` (¿corrió con una versión de '
      + '`correr()` anterior a SCRUM-1100?). No se afirma nada sobre si la salida se cortó.';
  }
  const duracion = Number.isFinite(tras.duracionMs) ? `${tras.duracionMs} ms` : '(sin medir)';
  const tope = Number.isFinite(tras.timeoutMs) ? tras.timeoutMs : null;
  const cercaDelTimeout = tope !== null && Number.isFinite(tras.duracionMs) && (tope - tras.duracionMs) < 5000;
  if (!tras.resumen) {
    return `🔴 SIN RESUMEN: node:test NO llegó a emitir \`test:summary\` para este fichero (duró ${duracion}`
      + (cercaDelTimeout ? `, PEGADO al timeout de ${tope} ms — puede ser el timeout, no el corte de stdout` : '')
      + '). Confirma que la salida se cortó ANTES de terminar: pérdida de eventos, no cambio de título.';
  }
  const c = tras.resumen.counts || {};
  const contadosAqui = (tras.pasados?.length || 0) + (tras.caidos?.length || 0) + (tras.saltados?.length || 0);
  const cuadra = Number.isFinite(c.tests) && c.tests === contadosAqui;
  const delResumen = `resumen SÍ llegó en ${duracion}: node:test contó ${c.tests ?? '?'} tests (${c.passed ?? '?'} pasados, `
    + `${c.skipped ?? '?'} saltados) frente a los ${contadosAqui} que este script acumuló. `
    + (cuadra
      // SCRUM-1321: que cuadre NO dice que el fichero terminara. El resumen lo escribe el padre.
      ? 'Cuadran, y eso NO prueba que el fichero terminara: el resumen lo emite el proceso padre con lo que le llegó.'
      : '🔴 NO CUADRAN: se perdió algo ANTES del resumen, no al final — mismo mecanismo de pérdida, otro punto de corte.');
  if (!limpia) {
    return `${delResumen} Sin la pasada limpia delante no se puede decir qué falta: no se afirma `
      + 'ni que la salida se cortara ni que el título cambiara.';
  }
  const ausentes = ausentesRespectoALaLimpia(tras, limpia);
  const enLimpia = NOMBRES_DE(limpia).length;
  if (!ausentes.length) {
    return `${delResumen} Y no falta NINGUNO de los ${enLimpia} tests de la pasada limpia: el test `
      + 'buscado no estaba tampoco allí con ese nombre. Mira la declaración, no la tubería.';
  }
  return `🔴 FALTAN ${ausentes.length} de los ${enLimpia} tests que SÍ aparecieron en la pasada limpia `
    + `(la mutada trae ${contadosAqui}): ${ausentes.slice(0, 8).map((n) => `«${n}»`).join(', ')}`
    + `${ausentes.length > 8 ? `, y ${ausentes.length - 8} más` : ''}. `
    + 'La salida de la pasada mutada se CORTÓ, o el fichero murió a medias. NO es un título '
    + 'renombrado: esos tests corrieron con ese nombre un momento antes y sobre el mismo fichero, '
    + `así que sólo la propia mutación podría haberlos renombrado. ${delResumen}`;
}

/**
 * ═══════════════════════════════════════════════════════════════════════════════════════════
 * 🔴 SCRUM-784 · EL CUARTO VEREDICTO: «EL FICHERO MURIÓ AL MUTAR».
 *
 * `cayo()` busca el nombre declarado entre los caídos. Cuando el RADIO de una mutación mata el
 * fichero entero, `node:test` emite **un solo** `test:fail` y su `name` es **LA RUTA del
 * fichero**, no el nombre de un test. `cayo()` no lo encuentra y el meta-guard dictaba **MUDO**
 * —«pasa en verde sobre el defecto que dice vigilar»— sobre un guard que SÍ se puso rojo.
 *
 * Medido el 6-sep-2026 mutando la puerta de `_puerta-de-entrada.mjs` a `return true` (con eso, el
 * `import` que ese guard hace del meta-guard ejecuta su bloque principal dentro del proceso del
 * test). Las TRES formas, con el mismo guard y la misma línea:
 *
 *     A · sin mutar .................... pasados 7 · caídos 0
 *     B · un test cae, el fichero VIVE . pasados 4 · caídos 3   ← los tres son NOMBRES de test
 *     C · el fichero MUERE ............. pasados 0 · caídos 1   ← el caído es LA RUTA del fichero
 *
 * ⛔ NO ES RELAJAR `cayo()`. `cayo()` sigue exigiendo el nombre declarado, ni uno más. Esto es una
 * pregunta DISTINTA que se contesta con un dato DISTINTO: ¿hay entre los caídos uno que resuelve
 * al fichero del propio guard?
 *
 * ── POR QUÉ SCRUM-748 NO LO TAPABA ──────────────────────────────────────────────────────────
 * Aquella cerró el fichero que muere en la PASADA LIMPIA: PUERTA 1 exige el test en verde antes de
 * mutar, y si no está, es CIEGO. Aquí la línea base está VERDE —7 pasados— y el fichero muere
 * DESPUÉS de mutar. PUERTA 1 ya ha dicho que sí.
 *
 * ── SE COMPARA CON `realpathSync.native`, Y ESO TAMBIÉN SE MIDIÓ ────────────────────────────
 * La primera versión de este detector comparaba con `path.resolve` sobre una raíz escrita a mano y
 * dio **false** sobre el caso C. La raíz llevaba la unidad en minúscula (`c:`) y `node:test` emite
 * `C:`. Aquel `false` era un defecto de la MEDICIÓN, no del instrumento —calculada la ruta como la
 * calcula este fichero, casaban—, pero destapó una fragilidad real, así que se midió a fondo sobre
 * la misma ruta escrita de las dos formas:
 *
 *     realpathSync(C:\…) vs realpathSync(c:\…) .............. NO son iguales (conserva la unidad)
 *     realpathSync.native(C:\…) vs …native(c:\…) ............ SÍ son iguales (la normaliza)
 *
 * Por eso `native`: además de enlaces y nombres cortos 8.3 —lo que ya hizo falta en la puerta de
 * SCRUM-765— normaliza la mayúscula de la unidad, que es exactamente lo que se coló aquí.
 *
 * CONTROL NEGATIVO, medido: un NOMBRE de test no resuelve a ningún fichero (`realpath` → excepción),
 * así que el caso B no puede disparar esto.
 * ═══════════════════════════════════════════════════════════════════════════════════════════
 */
const rutaRealDe = (p) => { try { return fs.realpathSync.native(p); } catch { return null; } };

export function murioElFichero(resultado, guard, dir = DIR_TESTS) {
  const objetivo = rutaRealDe(path.join(dir, guard));
  if (!objetivo) return false; // sin fichero al que apuntar no se puede afirmar nada
  return (resultado?.caidos || []).some((n) => rutaRealDe(n) === objetivo);
}

/**
 * 🔴 SCRUM-1100 (J4, `docs/master/SCRUM-1100.md`) · EL ERROR YA ESTABA GUARDADO Y NUNCA SE ENSEÑABA.
 *
 * `correr()` captura `tras.errores[nombre]` para CADA `test:fail`, incluida la muerte del propio
 * fichero (SCRUM-788) — con su `name`/`code`/`message`. Pero el mensaje de `muerto` decía siempre
 * «no se sabe si HABRÍA caído», como si ese dato no existiera. J4 lo midió en las caídas reales de
 * PR #1730 y hermanos: **3-5 incidentes con 3 firmas distintas, sin poder compararse entre sí**,
 * porque el `code` que habría distinguido un `ENOSPC` (agotamiento de `inotify`, candidato nombrado
 * por J4 para `abrirObservacion`/`fs.watch`) de un `SIGKILL`/OOM externo estaba capturado y mudo.
 *
 * Esto NO decide la causa (eso exige un runner Linux real, fuera del alcance de esta sesión
 * también). Sólo hace que la PRÓXIMA vez el mensaje diga lo que el proceso ya sabía.
 */
export function errorDelFicheroMuerto(resultado, guard, dir = DIR_TESTS) {
  const objetivo = rutaRealDe(path.join(dir, guard));
  if (!objetivo) return null;
  const nombreCaido = (resultado?.caidos || []).find((n) => rutaRealDe(n) === objetivo);
  if (!nombreCaido) return null;
  return resultado?.errores?.[nombreCaido] || null;
}

/**
 * 🔴 DECISIÓN DEL ASESOR, PENDIENTE — y por eso vive en UNA constante y no repartida por el código.
 *
 * ¿Un fichero que muere al mutar cuenta como que el guard CAYÓ (el defecto se detectó, aunque de
 * forma tosca) o como CEGUERA (no se pudo medir lo que se quería medir)? Cambia el código de
 * salida del instrumento, así que no lo elige la sesión que lo implementa.
 *
 * Puesto PROVISIONALMENTE en `'ciega'` mientras se decide, por el lado conservador: contarlo como
 * caída convierte «el fichero explotó» en «el guard vigila», y un guard puede morir por algo que
 * no tiene NADA que ver con lo que promete vigilar — eso sería el sello de goma. Medido: hoy
 * ninguna de las declaraciones del árbol dispara este veredicto, así que la elección no mueve
 * ningún número de hoy; sólo decide qué pasará la próxima vez.
 *
 * ⚠️ 6-oct-2026 (SCRUM-1100d): «ninguna lo dispara» dejó de ser verdad. En CI este veredicto sale
 * a diario, y casi nunca porque el fichero muera: sale cuando el caso rojo no llega con nombre y
 * el proceso sí sale con rojo. La serie, en `docs/master/SCRUM-1100.md`. La constante NO cambia.
 */
export const MUERTE_CUENTA_COMO = 'ciega'; // 'ciega' | 'caida'

/**
 * ═══════════════════════════════════════════════════════════════════════════════════════════
 * 🔴 SCRUM-1100d · EL ROJO DICE LO QUE SABE, Y LO QUE NO.
 *
 * Dos mensajes de este instrumento nombraban una causa que no habían comprobado, y mandaban a
 * arreglar lo que no estaba roto. Medido sobre los logs del job en CI (`docs/master/SCRUM-1100.md`,
 * sección 1100d):
 *
 *   · «EL FICHERO MURIÓ AL MUTAR … nunca llegó a ejecutarse … Acota la mutación». Lo único que
 *     el código miraba era si la RUTA del fichero estaba entre los caídos. No miraba si habían
 *     llegado otros tests de esa misma pasada, y casi siempre habían llegado: el fichero corrió.
 *   · «O el fichero no llegó a ejecutarse, o ese test ya fallaba, o el nombre caducó». Tres causas
 *     por la misma puerta, con el MISMO texto para un test que CAYÓ en la pasada limpia (un rojo
 *     de verdad del árbol) y para uno que NO LLEGÓ (un informe perdido).
 *
 * ⛔ ESTO NO CAMBIA NINGÚN VEREDICTO. Las dos funciones sólo redactan: quien las llama sigue
 * devolviendo `ciego` o `muerto` exactamente en los mismos casos, y el job sale con el mismo
 * código. Lo que cambia es que el texto separa lo que el instrumento VIO de lo que no puede saber.
 *
 * PURAS a propósito: se ejercitan en `npm test` sin mutar nada.
 * ═══════════════════════════════════════════════════════════════════════════════════════════
 */
const RECUENTO_DE = (r) => `${(r?.pasados || []).length} pasados · ${(r?.caidos || []).length} caídos · `
  + `${(r?.saltados || []).length} saltados`;

/**
 * PUERTA 1: el test declarado no está en verde en la pasada LIMPIA. Antes de decir por qué, se
 * mira lo que sí se sabe: ¿cayó, o no llegó? ¿murió el fichero? ¿sigue escrito su nombre?
 *
 * @param {{ limpia: object, cae: string, ficheroMuerto?: boolean, vecesEscrito?: number|null }} d
 *   `vecesEscrito`: cuántas veces aparece `cae` en el fuente del guard, o `null` si no se miró.
 */
export function mensajeDeLimpiaSinVerde({ limpia, cae, ficheroMuerto = false, vecesEscrito = null }) {
  const cabecera = `el test «${cae}» NO aparece EN VERDE en la pasada limpia, así que no se ha mutado nada.`;
  const recuento = `Recuento de la LIMPIA: ${RECUENTO_DE(limpia)}.`;
  if (cayo(limpia, cae)) {
    return `${cabecera} Ese test CAYÓ en la pasada limpia: ya falla SIN mutar nada. Eso no lo ha `
      + 'producido este instrumento. Mira `build + tests` de este mismo run: si allí también cae, '
      + 'es un rojo del árbol; si allí pasa, falla sólo en el entorno de este job. Mientras caiga '
      + `no hay línea base sobre la que juzgar la mutación. ${recuento}`;
  }
  const escrito = vecesEscrito === null ? ''
    : vecesEscrito >= 2
      ? ` Su nombre está escrito ${vecesEscrito} veces en el fuente del guard (además de en la declaración): NO ha caducado.`
      : ' En el fuente del guard no lo encuentro escrito más que una vez o ninguna: o el nombre se '
        + 'construye al ejecutar, o lleva escapes, o la declaración caducó. No afirmo cuál.';
  if (ficheroMuerto) {
    return `${cabecera} Ese test NO LLEGÓ: ni pasó, ni cayó, ni se saltó. El fichero entero está `
      + 'entre los caídos, así que murió antes de registrarlo (una dependencia que falta: `dist/` '
      + `sin compilar, por ejemplo).${escrito} ${recuento} NO es que el guard esté mudo: es que no `
      + 'se ha podido medir.';
  }
  return `${cabecera} Ese test NO LLEGÓ: ni pasó, ni cayó, ni se saltó. NO SÉ si corrió y su informe `
    + `no llegó, o si no corrió. Lo que sí sé: el fichero NO está entre los caídos.${escrito} ${recuento} `
    + 'Una pasada limpia que trae menos tests de los que el fichero tiene es la pérdida de informe '
    + 'medida en SCRUM-1405 (el hijo sale con `--test-force-exit` y la cola de su salida no llega). '
    + 'Para separarlo de un rojo de verdad, mira `build + tests` de ESTE MISMO run: si está verde, '
    + 'el test pasa y lo que ha fallado es este instrumento. NO es que el guard esté mudo: es que '
    + 'no se ha podido medir.';
}

/**
 * EL CUARTO VEREDICTO: el fichero está entre los caídos y el test declarado no. Lo que distingue
 * «murió al cargar» de «corrió y su rojo no llegó con nombre» es si llegó ALGÚN otro test.
 *
 * @param {{ cae: string, pasados: number, caidosConNombre: number, saltados: number,
 *           ausentes: string[], enLimpia: number, causa: object|null }} d
 */
export function mensajeDeMuerto({ cae, pasados, caidosConNombre, saltados, ausentes, enLimpia, causa }) {
  const llegaron = pasados + caidosConNombre + saltados;
  const loQueDejo = causa
    ? `${causa.nombre || '(sin nombre)'}${causa.code ? ` · ${causa.code}` : ''}${causa.mensaje ? ` · ${causa.mensaje}` : ''}`
    : 'sin error capturado (apunta a un SIGKILL/OOM externo, no a una excepción de JS)';
  const cabecera = 'EL FICHERO SALIÓ ROJO POR SU RUTA y el test declarado '
    + `—«${cae}»— no llegó con nombre. NO SÉ si ese test cayó o si no llegó a correr.\n`
    + `    → lo que el proceso dejó dicho: ${loQueDejo}.\n`;
  if (llegaron === 0) {
    return `${cabecera}    → de la pasada MUTADA no ha llegado NI UN test con nombre (la limpia trajo `
      + `${enLimpia}): el fichero murió antes de registrar nada. Aquí SÍ encaja una mutación de `
      + 'RADIO más ancho que el defecto que quiere imitar (rompe la carga del fichero, o hace que '
      + 'un `import` ejecute algo). Acota la mutación, o declara otra que produzca el mismo '
      + 'defecto sin tumbar el proceso.';
  }
  return `${cabecera}    → de la pasada MUTADA SÍ llegaron ${llegaron} tests con nombre (${pasados} pasados · `
    + `${caidosConNombre} caídos · ${saltados} saltados) y faltan ${ausentes.length} de los ${enLimpia} de la limpia`
    + `${ausentes.length ? `: ${ausentes.slice(0, 8).map((n) => `«${n}»`).join(', ')}${ausentes.length > 8 ? `, y ${ausentes.length - 8} más` : ''}` : ''}. `
    + 'El fichero NO murió al cargar: corrió, al menos hasta ahí. Su proceso salió con rojo y el '
    + 'caso que cayó no llegó con nombre: es la pérdida de informe medida en SCRUM-1405 (se pierde '
    + 'QUÉ caso cayó, no QUE el fichero cayó). Esto NO acusa a la mutación: no la acotes por este '
    + 'mensaje.';
}

/**
 * 🔴 SCRUM-748 · LA LÍNEA BASE, Y POR QUÉ NO SE RECONOCE EL MENSAJE DE ERROR.
 *
 * Este meta-guard llamaba MUDO a todo lo que no caía, y eso metía por la misma puerta dos cosas
 * distintas: **«el guard no cayó»** y **«el guard no llegó a ejecutarse»**.
 *
 * Pasó en CI con `scrum748`. Su fichero llama a `cargarDashboard` en el top level, y el job no
 * compilaba, así que `_banco-vistas.mjs` no encontraba `dist/` y **el fichero entero moría antes
 * de registrar un solo test**. La línea `✖ <nombre>` nunca se imprimía, este script no la
 * encontraba, y dictaba MUDO sobre un guard que **con `dist/` presente cae con las dos
 * mutaciones**. El guard nunca estuvo mudo: mintió el rótulo.
 *
 * ⛔ Y NO SE ARREGLA RECONOCIENDO `Cannot find module` ni ninguna otra cadena de fallo. Un
 * detector que reconoce mensajes sólo sabe decir que no a lo que le enseñaron — es la lista negra
 * de siempre, y caduca con el primer fallo que nadie previó.
 *
 * SE ARREGLA POR LÍNEA BASE: antes de mutar nada se corre el fichero LIMPIO. Si el test que la
 * declaración nombra no aparece **en verde** ahí, no hay nada que juzgar y **ni siquiera se muta**:
 * es CIEGO. Los tres estados quedan separados por construcción y no porque alguien acierte un
 * texto.
 *
 * Y de propina cierra un caso que antes no se veía: una declaración que nombra un test
 * **renombrado o borrado** salía MUDA —acusaba al guard— y ahora sale CIEGA, que es lo que es.
 */
export async function correr(guard, propias = null, opciones = {}) {
  pasadasHechas += 1;
  const tiempos = []; // SCRUM-2069h · lo que tardó cada test de primer nivel, para estimar qué ahorra correr uno solo
  const pasados = [];
  const caidos = [];
  // SCRUM-754c · los que node:test dio por «pasados» pero NO CORRIERON. Van aparte a propósito:
  // mezclarlos con `pasados` es exactamente el defecto que este cubo viene a cerrar.
  const saltados = [];
  // 🔴 SCRUM-754 · LA VIGILANCIA SE ABRE ANTES DE LA PRIMERA LÍNEA DE LA PASADA.
  //
  // `propias` son las piezas que ESTE proceso acaba de escribir para esta medición, con sus
  // bytes. Sin ellas el instrumento se autodenuncia, y está MEDIDO: la primera pasada completa
  // con las puertas puestas sacó `vivas 144 · mudas 0 · ciegas 4`, y las cuatro ciegas eran
  // `scrum765` acusando a `scripts/meta-guard-mutaciones.mjs` de haberse escrito «mientras
  // medía». Lo había escrito yo, un milisegundo antes; sus subprocesos lo IMPORTAN, y en Windows
  // leer emite `change`, así que entraba como candidato y el corte del `mtime` lo daba por movido.
  const desde = instanteDeReferencia();
  // SCRUM-754b · las DOS capas. La huella antes/despues es la que contesta la pregunta en
  // cualquier plataforma; `fs.watch` solo ANADE el nombre del transitorio donde entrega.
  const vigia = abrirObservacion(RAIZ);
  const TIMEOUT_MS = 300000;
  const inicio = Date.now();
  // 🔴 SCRUM-1885 · el reloj del PADRE (ver `plazoDeLaPasada`). `opciones` sólo lo usa el test sembrado.
  const limite = plazoDeLaPasada({
    ahoraS: process.uptime(),
    finS: opciones.finS !== undefined ? opciones.finS : finDelPresupuestoS,
    plazoMs: opciones.plazoMs ?? PLAZO_DE_PASADA_MS,
  });
  const corta = new AbortController();
  let cortada = null;
  const reloj = setTimeout(() => {
    cortada = { porPresupuesto: limite.porPresupuesto, plazoMs: limite.ms, llevabaMs: Date.now() - inicio };
    corta.abort();
  }, limite.ms);
  // 🔴 SCRUM-1798c · un guard de navegador se ejecuta como lo que es, un proceso, y se juzga por su
  // código (`resultadoDeNavegador`). `spawn` y no `spawnSync`: la vigilancia de arriba necesita el
  // bucle de eventos vivo mientras el guard corre. La gracia, el cierre y `movidos`, como abajo.
  if (esGuardDeNavegador(guard)) {
    const salida = await new Promise((resolver) => {
      let stdout = '';
      let stderr = '';
      const h = spawn(process.execPath, [path.isAbsolute(guard) ? guard : path.join(RAIZ, guard)], {
        cwd: RAIZ, stdio: ['ignore', 'pipe', 'pipe'],
      });
      h.stdout.setEncoding('utf8').on('data', (d) => { stdout += d; });
      h.stderr.setEncoding('utf8').on('data', (d) => { stderr += d; });
      const plazo = setTimeout(() => h.kill('SIGKILL'), TIMEOUT_MS);
      corta.signal.addEventListener('abort', () => h.kill('SIGKILL'), { once: true }); // SCRUM-1885
      h.on('error', (e) => { clearTimeout(plazo); resolver({ status: null, signal: e.code || 'error', stdout, stderr }); });
      h.on('close', (status, signal) => { clearTimeout(plazo); resolver({ status, signal, stdout, stderr }); });
    });
    clearTimeout(reloj);
    const duracionMs = Date.now() - inicio;
    await new Promise((s) => setTimeout(s, GRACIA_MS));
    vigia.cerrar();
    return {
      ...resultadoDeNavegador(salida),
      movidos: vigia.movimientos(desde, propias), sinVigilar: vigia.sinVigilar, vigilada: true,
      resumen: null, duracionMs, timeoutMs: TIMEOUT_MS, cortada,
    };
  }
  const flujo = run({
    // SCRUM-754c · se admite una ruta ABSOLUTA para poder ejercitar esto con un fichero de
    // fuera del árbol. No es una concesión al test: crear el fichero de prueba DENTRO de
    // `tests/` movería el árbol, y este mismo instrumento lo denunciaría (y con razón).
    files: [path.isAbsolute(guard) ? guard : path.join(DIR_TESTS, guard)],
    cwd: RAIZ,
    forceExit: true,
    // 🔴 SCRUM-1339s · la salida C de SCRUM-1405 (c.19584), extendida aquí por SCRUM-1339 c.20219.
    // Con `forceExit` el hijo sale con la cola de su informe sin escribir, y en Linux se pierde: los
    // NO APARECE de `porQueNoCayo`. El módulo pone bloqueante su tubería, como la tanda desde #2429.
    // Por URL y no por ruta: en Windows `--import=D:\…` no es un especificador válido.
    execArgv: [`--import=${TUBERIA_BLOQUEANTE}`],
    timeout: TIMEOUT_MS,
    // 🔴 SCRUM-1885 · el `timeout` de arriba lo cumple el HIJO; éste, el padre. Abortar mata al hijo.
    signal: corta.signal,
    // SCRUM-2069h · sólo el caso que se juzga (ver `planDeFiltros`). Sin `soloEste`, el fichero entero.
    ...(opciones.soloEste ? { testNamePatterns: [patronDelCaso(opciones.soloEste)] } : {}),
  });
  // ⚠️ EL FLUJO HAY QUE CONSUMIRLO. Con sólo suscribirse a `test:pass` no arranca: salen CERO
  // eventos y estado 0, que es un «no hay» indistinguible de un «no supe mirar». Cazado al
  // medir esto, y por eso la sonda llevaba control positivo.
  // 📌 SCRUM-788 (medición, no veredicto): se guarda TAMBIÉN de qué murió cada caído. Un
  // `AssertionError` dice que el test llegó a comprobar algo; un `SyntaxError`, un
  // `ERR_MODULE_NOT_FOUND` o un `TypeError` dicen que se rompió el andamio y el test no llegó a
  // opinar. Es el dato que separa cobertura de arrastre, y hasta hoy se tiraba.
  const errores = {};
  // 🔴 SCRUM-1100 · QUE LA PRÓXIMA MUDA SE EXPLIQUE SOLA (en vez de esperar a la siguiente sesión
  // con acceso a Linux CI). `test:summary` es el ÚLTIMO evento que emite `node:test` por fichero,
  // con el recuento que el propio runner hizo de sí mismo. Si la hipótesis de SCRUM-908c es
  // cierta —el hijo llama a `process.exit()` (`forceExit: true`) con la tubería de stdout todavía
  // llena—, el resumen es justo lo último en la cola y es lo primero que se pierde. Su AUSENCIA
  // es una prueba directa de corte, no una inferencia sobre nombres que aparecen o no aparecen.
  let resumen = null;
  // SCRUM-1885 · el `try` es por si el abort cierra el flujo con un error: cortada, no excepción.
  try { for await (const ev of flujo) {
    // ═══════════════════════════════════════════════════════════════════════════════════════
    // 🔴 SCRUM-754c · UN TEST SALTADO NO ES UN TEST APROBADO.
    //
    // MEDIDO con una sonda propia sobre `node:test` (Node 24, 8-sep-2026): un test declarado
    // `test('…', { skip: '…' }, …)` emite **`test:pass`** con `ev.data.skip` puesto. Mirando
    // sólo `ev.type` —que es lo que se hacía— un test que NO SE EJECUTÓ entraba en `pasados`.
    //
    // LA CONSECUENCIA, y es la avería entera: los tests gateados por `QA_DB_TEST` no corren en
    // el job del meta-guard, que corre SIN BASE POR DISEÑO. Así que PUERTA 1 veía su test «en
    // verde», abría, se mutaba, el test seguía sin correr, seguía «pasando», y el veredicto
    // salía **MUDO** — acusando al guard de no vigilar— donde tenía que salir **CIEGO**.
    // «No pude mirar» y «miré y no cayó» son OPUESTOS y salían por la misma puerta.
    //
    // ⚠️ EL OTRO CASO, medido en la misma sonda y por eso NO se toca: `t.skip()` DENTRO del
    // cuerpo no detiene la ejecución, así que si lo que sigue lanza sale `test:fail` (con
    // `skip` puesto también). Un fallo es un fallo y sigue contando como caída: tratar ahí el
    // `skip` como ceguera se tragaría rojos de verdad. Sólo se corrige el `test:pass`.
    // ═══════════════════════════════════════════════════════════════════════════════════════
    if ((ev.type === 'test:pass' || ev.type === 'test:fail') && ev.data.nesting === 0) {
      tiempos.push({ nombre: ev.data.name, ms: ev.data.details?.duration_ms ?? 0 });
    }
    if (ev.type === 'test:pass') {
      if (ev.data.skip) saltados.push({ nombre: ev.data.name, motivo: String(ev.data.skip) });
      else pasados.push(ev.data.name);
    }
    else if (ev.type === 'test:fail') {
      caidos.push(ev.data.name);
      const e = ev.data?.details?.error;
      const causa = e?.cause;
      errores[ev.data.name] = {
        nombre: causa?.name || e?.name || null,
        code: causa?.code || e?.code || null,
        mensaje: String(causa?.message || e?.message || '').slice(0, 160),
      };
    }
    // SCRUM-1100 · el resumen final, si llega. `counts.tests` es el propio recuento de node:test,
    // independiente de lo que este script haya conseguido acumular arriba.
    else if (ev.type === 'test:summary') resumen = ev.data;
  } } catch (e) {
    if (!cortada) throw e;
  } finally { clearTimeout(reloj); }
  const duracionMs = Date.now() - inicio;
  // 🔴 SCRUM-754 · Y AHORA, ¿SOBRE QUÉ ÁRBOL SE HA MEDIDO ESTO? Los eventos llegan con retardo:
  // cerrar sin esperarlos devolvería «quieto» sin haber mirado, que es el defecto que se persigue.
  await new Promise((s) => setTimeout(s, GRACIA_MS));
  vigia.cerrar();
  const movidos = vigia.movimientos(desde, propias);
  return {
    pasados, caidos, saltados, errores, movidos, sinVigilar: vigia.sinVigilar, vigilada: true,
    // SCRUM-1100: ver el comentario junto a `resumen` más arriba y `diagnosticoDeCorte`.
    // SCRUM-1885: `cortada` no nulo = lo de arriba NO es una pasada; nadie la juzga como tal.
    resumen, duracionMs, timeoutMs: TIMEOUT_MS, cortada, tiempos,
  };
}

/**
 * ═══════════════════════════════════════════════════════════════════════════════════════════
 * 🔴 SCRUM-2069h · CADA MUTACIÓN CORRE SÓLO EL CASO QUE TIENE QUE CAER.
 *
 * Medido el 25-dic-2026: 68 guards de 20 s o más se llevan 3.584 s, y en casi todos se corría el
 * fichero ENTERO por cada mutación cuando el veredicto sólo mira un caso (`mut.cae`).
 *
 * El filtro no puede inventarse un veredicto, y por eso va entre dos redes:
 *   · ANTES: la limpia entera, como siempre, y después una limpia de ESE caso solo. Vale si sale verde y
 *     ha corrido exactamente ese caso. Cero casos no es verde: node:test da entonces el FICHERO por
 *     pasado. Si no vale (el caso necesita a otro, por ejemplo), ese caso va con el fichero entero.
 *   · DESPUÉS: si con el filtro no cae, se repite con el fichero entero, y juzga ésa. Un MUDO, un CIEGO
 *     o un MUERTO salen siempre de una pasada entera (salvo la que se cortó o en la que se movió el árbol).
 *
 * ⚠️ Lo que ninguna de las dos ve: un caso que SOLO cae por correr solo y con la mutación puesta. Eso se
 * midió comparando las dos formas, mutación por mutación (`docs/master/SCRUM-2069.md`, tramo 2069h).
 *
 * `META_ENTERO=1` lo apaga: el fichero entero por mutación, como antes.
 * ═══════════════════════════════════════════════════════════════════════════════════════════
 */
/** Por debajo de esto, contando la limpia y todas sus mutaciones, un guard corre entero: no merece otra pasada. */
export const GUARD_LARGO_S = 20;

/** Pasadas que ha hecho `correr()` en este proceso. */
let pasadasHechas = 0;

/** El patrón que casa con ESE nombre y con ningún otro. */
export function patronDelCaso(nombre) {
  return new RegExp(`^${String(nombre).replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}$`);
}

/** El nombre completo del único test que casa con `cae` en la limpia entera, o `null` si no hay uno y sólo uno. */
export function casoNombrado(limpia, cae) {
  const casan = NOMBRES_DE(limpia).filter((n) => n.includes(cae));
  return casan.length === 1 && (limpia?.pasados || []).includes(casan[0]) ? casan[0] : null;
}

/** ¿Sale a cuenta? La limpia del caso y sus `veces` mutaciones, contra esas mutaciones con el fichero entero. */
export function saleACuenta({ enteraMs, soloMs, veces }) {
  return (veces + 1) * (soloMs + GRACIA_MS) < veces * (enteraMs + GRACIA_MS);
}

/** `META_ENTERO` puesta a lo que sea menos vacío o «0» pide el modo entero: ante la duda, el de siempre. */
export function modoEntero(env = {}) {
  return !['', '0'].includes(String(env.META_ENTERO ?? '').trim());
}

/**
 * Qué casos de este guard se intentan con filtro: `Map` de `cae` → `{ nombre, veces, vale }`. Dos `cae` que
 * nombran el mismo caso comparten ficha. `vale` es `null` hasta que corra su limpia: aquí sólo se estima.
 */
export function planDeFiltros({ guard, limpia, mutaciones, env = {} }) {
  const plan = new Map();
  const enteraMs = limpia?.duracionMs;
  if (modoEntero(env) || esGuardDeNavegador(guard) || !Number.isFinite(enteraMs)) return plan;
  if (limpia.cortada || limpia.movidos?.length) return plan;
  if ((mutaciones.length + 1) * (enteraMs + GRACIA_MS) < GUARD_LARGO_S * 1000) return plan;
  const fichas = new Map();
  for (const { cae } of mutaciones) {
    const nombre = casoNombrado(limpia, cae);
    if (!nombre) continue;
    if (!fichas.has(nombre)) fichas.set(nombre, { nombre, veces: 0, vale: null });
    fichas.get(nombre).veces += 1;
    plan.set(cae, fichas.get(nombre));
  }
  for (const [cae, ficha] of plan) {
    const losDemasMs = (limpia.tiempos || []).reduce((n, t) => n + (t.nombre === ficha.nombre ? 0 : t.ms), 0);
    if (!saleACuenta({ enteraMs, soloMs: Math.max(0, enteraMs - losDemasMs), veces: ficha.veces })) plan.delete(cae);
  }
  return plan;
}

/** ¿Vale de base la limpia de un caso solo? Verde, en quieto, y con ESE caso y ninguno más. */
export function limpiaDelCasoVale(solo, nombre) {
  return !solo?.cortada && !solo?.movidos?.length && !solo?.caidos?.length && !solo?.saltados?.length
    && solo?.pasados?.length === 1 && solo.pasados[0] === nombre;
}

/**
 * Corre, una sola vez, la limpia del caso que nombra `cae` y apunta en su ficha si el filtro vale: si no es
 * base, o si medido no ahorra, ese caso va entero. Devuelve la pasada, o `null` si no había nada que correr.
 */
export async function probarFiltro(guard, limpia, cae, corre = correr) {
  const ficha = limpia?.filtros?.get(cae);
  if (!ficha || ficha.vale !== null) return null;
  const solo = await corre(guard, null, { soloEste: ficha.nombre });
  ficha.vale = limpiaDelCasoVale(solo, ficha.nombre) && solo.duracionMs < limpia.duracionMs * 0.9;
  return solo;
}

/**
 * La pasada que juzga una mutación ya puesta. Con filtro, primero el caso solo; si no cae, el fichero entero,
 * y es ésa la que se devuelve. `soloSuCaso` dice que del resto del fichero no se sabe nada.
 */
export async function correrMutada(guard, propias, limpia, cae, corre = correr) {
  const ficha = limpia?.filtros?.get(cae);
  if (ficha?.vale) {
    const solo = await corre(guard, propias, { soloEste: ficha.nombre });
    if (solo.cortada || solo.movidos?.length || cayo(solo, cae)) return { ...solo, soloSuCaso: true };
  }
  return corre(guard, propias);
}

/** Qué otros tests cayeron con la mutación. Si sólo corrió su caso, de los demás no se sabe nada: `null`, nunca un cero. */
export function losQueCayeronAdemas(tras, cae) {
  if (tras?.soloSuCaso) return { colaterales: null, colateralesNombres: null };
  const colateralesNombres = (tras?.caidos || []).filter((n) => !n.includes(cae));
  return { colaterales: colateralesNombres.length, colateralesNombres };
}

/** Las líneas del recuento de esos otros. El número va con las vivas en las que se pudo mirar, y las demás se dicen. */
export function avisoDeColaterales({ colaterales, vivas, sinMirarElResto = 0 }) {
  return [
    ...(colaterales ? [`ℹ ${colaterales} test(s) cayeron ADEMÁS del nombrado`
      + `${sinMirarElResto ? ` en las ${vivas - sinMirarElResto} vivas que corrieron el fichero entero` : ''}. `
      + 'Ninguno cambia un veredicto: se cuentan porque hasta hoy eran invisibles.'] : []),
    ...(sinMirarElResto ? [`ℹ En ${sinMirarElResto} de las ${vivas} vivas sólo corrió el caso nombrado: si caía algún otro, `
      + 'NO SE MIDIÓ. Con META_ENTERO=1 se mide.'] : []),
  ];
}

/**
 * ═══════════════════════════════════════════════════════════════════════════════════════════
 * EL ALCANCE DEL AGUJERO: ¿cuántas declaraciones tienen un test que EJECUTA `dist/`?
 *
 * No es la misma pregunta que «¿cuántas mutan un `.ts`?» (eso lo contesta
 * `censoDeExposicionATypeScript`). Una declaración puede mutar un `.ts` y que su test lea el
 * FUENTE —buscar una forma en el `.ts` por AST o por texto—, y entonces la frontera `src/`↔`dist/`
 * no la toca. La expuesta de verdad es aquella cuyo test **importa de `dist/`**: sin emitir el
 * `.js`, esa mutación no llega al código que se ejecuta y el guard sale MUDO sin serlo.
 *
 * 🔴 SE MIRA SOBRE EL CÓDIGO, NO SOBRE EL FICHERO ENTERO. `dist/` aparece en comentarios por todo
 * el árbol —este mismo párrafo lo escribe cuatro veces—, y el AST no ve comentarios.
 * Y se sigue la cadena de helpers: `scrum641` no nombra `dist/`, pero importa `_banco-vistas.mjs`,
 * que sí. Un censo que no siguiera esa flecha diría «no lee dist» de un fichero que muere sin él.
 * ═══════════════════════════════════════════════════════════════════════════════════════════
 */
const arbolDe = (codigo, nombre) =>
  ts.createSourceFile(nombre, codigo, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);

/**
 * ¿Este código nombra `dist/` en alguna CADENA suya?
 *
 * 🔴 POR AST Y SOBRE LITERALES, no por `grep`. Los comentarios del árbol escriben `dist/` a
 * puñados —este fichero el primero— y el AST no los ve. Cubre las dos formas reales:
 * `'../dist/x.js'` (el import) y `path.join(RAIZ, 'dist', …)` (la ruta montada a trozos).
 */
export function leeDistEnTexto(codigo, nombre = 'x.mjs') {
  const sf = arbolDe(codigo, nombre);
  let visto = false;

  /** ¿Es este literal un TROZO DE RUTA, o sólo una palabra? Lo dice quién lo usa. */
  const esTrozoDeRuta = (n) => {
    const padre = n.parent;
    if (!padre || !ts.isCallExpression(padre)) return false;
    const f = padre.expression;
    const nombreLlamada = ts.isPropertyAccessExpression(f) ? f.name.text
      : (ts.isIdentifier(f) ? f.text : '');
    return nombreLlamada === 'join' || nombreLlamada === 'resolve';
  };

  const v = (n) => {
    if (ts.isStringLiteralLike(n)) {
      // ① `'../dist/x.js'` — el import, que no admite otra lectura.
      if (/(^|[^\w.])(\.\.\/)?dist\//.test(n.text)) visto = true;
      // ② `path.join(RAIZ, 'dist', …)` — la ruta montada a trozos.
      //
      // 🔴 UN `'dist'` A SECAS NO BASTA, Y ESTO ESTÁ MEDIDO. En `tests/` hay 43 literales `'dist'`
      // y tienen DOS significados opuestos: la mayoría EXCLUYE el directorio de un barrido
      // (`SKIP_DIRS`, `if (e.name === 'dist') continue`) y el resto CONSTRUYE la ruta para
      // importarlo (`pathToFileURL(path.join(RAIZ, 'dist'))`). Contar los dos igual metió a
      // `scrum751` entre los lectores de `dist/` cuando su helper hace justo lo contrario:
      // saltárselo. Los distingue QUIÉN LOS USA, no el literal.
      else if (n.text === 'dist' && esTrozoDeRuta(n)) visto = true;
    }
    ts.forEachChild(n, v);
  };
  v(sf);
  return visto;
}

/**
 * Especificadores `./x.mjs` que este código IMPORTA de verdad — estático o dinámico.
 *
 * 🔴 TIENE QUE SER AST. La primera versión casaba cualquier literal `'./algo.mjs'` y se comió un
 * DATO: `scrum740-carrera-por-el-arbol.test.mjs` lleva `'./x.mjs'` como nombre de fichero de
 * mentira para su banco de pruebas, el censo intentó abrirlo y se declaró CIEGO con un ENOENT.
 * Se declaró ciego —que es lo correcto— pero por un defecto suyo, no del árbol.
 */
export function importsHermanos(codigo, nombre = 'x.mjs') {
  const sf = arbolDe(codigo, nombre);
  const out = [];
  const v = (n) => {
    if (ts.isImportDeclaration(n) && ts.isStringLiteralLike(n.moduleSpecifier)) {
      out.push(n.moduleSpecifier.text);
    } else if (ts.isCallExpression(n) && n.expression.kind === ts.SyntaxKind.ImportKeyword
        && n.arguments[0] && ts.isStringLiteralLike(n.arguments[0])) {
      out.push(n.arguments[0].text);
    }
    ts.forEachChild(n, v);
  };
  v(sf);
  return out.filter((s) => s.startsWith('./') && s.endsWith('.mjs'));
}

/**
 * ¿Este guard llega a `dist/`, por sí mismo o por un helper suyo? Devuelve el CAMINO, para que el
 * censo diga POR DÓNDE y no sólo que sí.
 */
export function rastroDeDist(nombre, dir = DIR_TESTS, vistos = new Set()) {
  if (vistos.has(nombre)) return { lee: false, por: null };
  vistos.add(nombre);
  const codigo = fs.readFileSync(path.join(dir, nombre), 'utf8'); // si no se puede leer, revienta
  if (leeDistEnTexto(codigo)) return { lee: true, por: nombre };
  for (const esp of importsHermanos(codigo)) {
    const r = rastroDeDist(path.basename(esp), dir, vistos);
    if (r.lee) return { lee: true, por: `${nombre} → ${r.por}` };
  }
  return { lee: false, por: null };
}

/** El censo, con su población delante y sus ilegibles aparte: un cero suyo tiene que ser legible. */
export function censoDeLectoresDeDist(dir = DIR_TESTS) {
  const leen = [];
  const noLeen = [];
  const noLegibles = [];
  for (const { guard, mutaciones } of censoDeDeclaraciones(dir)) {
    if (!mutaciones.length) continue;
    let r;
    try {
      r = rastroDeDist(guard, dir);
    } catch (e) {
      // 🔴 NO se cuenta como «no lee dist»: eso convertiría un fallo de lectura en un dato.
      noLegibles.push({ guard, porque: e.message });
      continue;
    }
    for (const m of mutaciones) (r.lee ? leen : noLeen).push({ guard, fichero: m.fichero, cae: m.cae, por: r.por });
  }
  return { poblacion: leen.length + noLeen.length, leen, noLeen, noLegibles };
}

/**
 * ═══════════════════════════════════════════════════════════════════════════════════════════
 * 🔴 QUÉ HAY QUE DEVOLVER AL ÁRBOL DESPUÉS DE UNA MUTACIÓN — y por qué son DOS piezas.
 *
 * Restaurar el fuente NO es restaurar el árbol (SCRUM-763). Si el fichero mutado se compila, el
 * código que ejecutan los tests es su `.js` de `dist/`, y ése no lo devuelve ninguna restauración
 * del fuente: `Buffer.compare` sobre el fuente da 0 sobre un árbol que sigue mutado.
 *
 * Vive FUERA de `aplicarUna` para que se le pueda exigir el rojo sin fabricar un `src/` de
 * mentira: la pieza de `dist` se puede pedir, contar y provocar desde un test. Estaba EJERCITADA
 * por las declaraciones sobre TypeScript, y ejercitada no es vigilada.
 * ═══════════════════════════════════════════════════════════════════════════════════════════
 */
export function piezasARestaurar({ fichero, abs, ORIGINAL, destino, absDist, ORIGINAL_DIST }) {
  const piezas = [{ ruta: fichero, abs, ORIGINAL }];
  // Sólo hay segunda pieza si el fichero se COMPILA. Para un `.mjs` no hay árbol ejecutable
  // detrás, y pedir uno encarecería todas las mutaciones de la casa por un caso que no aplica.
  if (absDist && ORIGINAL_DIST) piezas.push({ ruta: destino, abs: absDist, ORIGINAL: ORIGINAL_DIST });
  return piezas;
}


export async function aplicarUna(mut, guard, limpia) {
  const abs = path.join(RAIZ, mut.fichero);
  if (!fs.existsSync(abs)) return { ok: false, ciego: `el fichero \`${mut.fichero}\` no existe` };

  // 🔴 SCRUM-1885 · una LIMPIA que el padre tuvo que cortar no es línea base de nada: no se muta.
  if (limpia?.cortada) {
    return {
      ok: false,
      cortada: limpia.cortada,
      ciego: `${mensajeDePasadaColgada({ guard, que: 'la pasada LIMPIA', cortada: limpia.cortada })} No se ha mutado nada.`,
    };
  }

  // ═══════════════════════════════════════════════════════════════════════════════════════════
  // 🔴 PUERTA 0 (SCRUM-754) · ¿ESTABA EL ÁRBOL QUIETO CUANDO SE TOMÓ LA LÍNEA BASE?
  //
  // Va ANTES que PUERTA 1 porque PUERTA 1 LEE la línea base, y una línea base tomada sobre un
  // árbol que se movía no dice lo que parece decir. Medido el 7-sep-2026: con un fichero naciendo
  // y muriendo dentro de `tests/`, el test que estas declaraciones nombran se pone rojo por un
  // ENOENT que no tiene nada que ver con ellas, y PUERTA 1 dictaba CIEGO **acusando a tres
  // inocentes** — «el fichero no llegó a ejecutarse, o ese test ya fallaba, o el nombre caducó».
  // Ninguno de los tres era. Ésa es la oscilación de SCRUM-754 vista desde dentro.
  // ═══════════════════════════════════════════════════════════════════════════════════════════
  if (limpia?.movidos?.length) {
    return {
      ok: false,
      ciego: `EL ÁRBOL SE MOVIÓ BAJO MIS PIES MIENTRAS TOMABA LA LÍNEA BASE, así que no se ha `
        + 'mutado nada. Lo que la pasada limpia diga NO describe el árbol que está escrito:\n'
        + limpia.movidos.map((m) => `      · ${m}`).join('\n')
        + '\n    Casi siempre es otra cosa corriendo a la vez sobre este mismo worktree (una '
        + 'suite, un `npm run build`, un editor guardando). Deja el árbol quieto y vuelve a '
        + 'correrme. NO reintentes hasta que salga el número que esperabas: eso es dejar de medir.',
    };
  }

  // 🔴 PUERTA 1 · ¿EXISTE EN VERDE LO QUE VAMOS A JUZGAR? Si el test que la declaración nombra no
  // pasó en la pasada limpia —porque el fichero no cargó, porque está renombrado, porque ya
  // fallaba— no hay nada que juzgar sobre él, y NI SIQUIERA SE MUTA.
  // ═══════════════════════════════════════════════════════════════════════════════════════════
  // 🔴 PUERTA 1a (SCRUM-754c) · ¿ES QUE EL TEST NI SIQUIERA CORRIÓ?
  //
  // Va ANTES del mensaje genérico de PUERTA 1 porque aquel acusa de TRES cosas —«el fichero no
  // llegó a ejecutarse, o ese test ya fallaba, o el nombre caducó»— y con un test SALTADO
  // ninguna de las tres es cierta. Mandar a alguien a buscar un fichero que no cargó cuando lo
  // que pasa es que su test está gateado es la misma falsa acusación de SCRUM-748/754, otra vez.
  //
  // Y el caso NO es raro: los tests gateados por `QA_DB_TEST` no corren en el job del meta-guard,
  // que corre SIN BASE POR DISEÑO. Antes entraban en `pasados`, la puerta abría, se mutaba, el
  // test seguía sin correr y el veredicto salía MUDO. Un guard cuyos tests no corren es CIEGO.
  // ═══════════════════════════════════════════════════════════════════════════════════════════
  const saltado = (limpia?.saltados || []).find((s) => s.nombre.includes(mut.cae));
  if (saltado) {
    return {
      ok: false,
      ciego: `el test «${mut.cae}» está SALTADO en la pasada limpia (${saltado.motivo}), así que `
        + 'no se ha mutado nada. NO ES QUE EL GUARD ESTÉ MUDO: es que su test no ha corrido, y '
        + 'sobre un test que no corre no se puede emitir ningún veredicto. `node:test` lo emite '
        + 'como `test:pass` con `skip` puesto, así que hasta SCRUM-754c contaba como aprobado y '
        + 'esto salía MUDO — acusando al guard de no vigilar cuando nadie había mirado.',
    };
  }

  // 🔴 SCRUM-1798c · PUERTA 1 de un guard de navegador: su base es «salió 0», no un nombre de test
  // en verde (con `paso()` saldría SIEMPRE ciego: «(salida 0)» no contiene ningún `cae`).
  // El `else` va SOLO en su línea a propósito: la de abajo, `if (!paso(…)) {`, es el ancla que declara
  // scrum745 y se queda letra por letra; un guard de node:test sigue pasando por ella como antes.
  const nav = esGuardDeNavegador(guard);
  if (nav) {
    if (limpia?.codigo !== 0) {
      return {
        ok: false,
        ciego: `el guard de navegador \`${guard}\` no sale 0 en la pasada limpia `
          + `(${limpia?.ciegoDelGuard || `salió ${limpia?.codigo ?? 'sin código'}: ya tiene hallazgos`}), `
          + 'así que no se ha mutado nada: sin una base verde, su rojo no diría nada de la mutación.',
      };
    }
  } else
  if (!paso(limpia, mut.cae)) {
    // SCRUM-1100d · el veredicto es el de siempre (CIEGO, sin mutar). El texto ya no reparte tres
    // causas a ciegas: dice si el test CAYÓ o NO LLEGÓ, que es lo que separa un rojo del árbol de
    // un informe perdido. Lo del nombre se cuenta en el fuente y, si no se puede leer, no se afirma.
    let vecesEscrito = null;
    try {
      const fuenteDelGuard = fs.readFileSync(path.isAbsolute(guard) ? guard : path.join(DIR_TESTS, guard), 'utf8');
      vecesEscrito = fuenteDelGuard.split(mut.cae).length - 1;
    } catch { /* sin fuente no se afirma nada del nombre */ }
    return {
      ok: false,
      ciego: mensajeDeLimpiaSinVerde({
        limpia, cae: mut.cae, ficheroMuerto: murioElFichero(limpia, guard), vecesEscrito,
      }),
    };
  }

  const ORIGINAL = fs.readFileSync(abs); // los BYTES de disco (SCRUM-570), no el blob
  const texto = ORIGINAL.toString('utf8');
  if (!texto.includes(mut.de)) {
    return { ok: false, ciego: `el ancla no está en \`${mut.fichero}\`: la declaración caducó` };
  }

  // ═══════════════════════════════════════════════════════════════════════════════════════════
  // 🔴 PUERTA 1b (SCRUM-1321) · ¿SÉ A CUÁL DE LAS OCURRENCIAS ME REFIERO?
  //
  // El `replace` de abajo muta la PRIMERA. Si el ancla casa dos veces y la primera no es la que
  // el test ejercita, el test pasa y esto dictaba MUDO —«pasa en verde sobre el defecto que dice
  // vigilar»— sobre un guard que cae en cuanto se muta el sitio correcto. Medido con `scrum853`
  // y `claude.yml`: MUDO ×2 sobre `main`, VIVO ×2 con la misma mutación en el paso que quería.
  //
  // No se muta y se dice: no saber a cuál me refiero es CEGUERA, no mudez. La criba barata vive
  // en `npm test` (`scrum836`, con el MISMO `ambiguedadDelAncla`) y debería pararlo antes; ésta
  // es la segunda línea, para el día que aquélla no esté o no llegue.
  // ═══════════════════════════════════════════════════════════════════════════════════════════
  const absGuard = path.isAbsolute(guard) ? guard : path.join(nav ? RAIZ : DIR_TESTS, guard);
  const ambigua = ambiguedadDelAncla(texto, mut.de, { seCitaASiMismo: path.resolve(abs) === path.resolve(absGuard) });
  if (ambigua) {
    return {
      ok: false,
      ciego: `${motivoDeAnclaAmbigua(mut.fichero, ambigua)}. NO se ha mutado nada. NO es que el `
        + 'guard esté mudo: es que la declaración no dice qué quiere mutar.',
    };
  }

  // ═══════════════════════════════════════════════════════════════════════════════════════════
  // 🔴 PUERTA 2 (SCRUM-763) · ¿HAY UN ÁRBOL EJECUTABLE DETRÁS DE ESTE FUENTE?
  //
  // Si el fichero se compila, el código que corren los tests NO es éste: es su `.js` de `dist/`.
  // Mutar sólo el fuente dejaría al guard midiendo el árbol de antes, y este instrumento
  // dictaría MUDO sobre un guard sano — la misma falsa acusación de SCRUM-748, por la otra cara.
  // Y restaurar sólo el fuente dejaría `dist/` mutado para todo lo que venga detrás, que es
  // exactamente lo que casi hizo publicar a S1 la conclusión contraria a la real.
  //
  // Antes de tocar nada se exige que `dist/` YA corresponda al fuente. Si no corresponde, no se
  // muta: no hay nada que juzgar sobre un árbol que no es el que está escrito. Es CIEGO, y con
  // el motivo delante en vez de un rojo que acusaría al guard equivocado.
  //
  // ✅ CONTRASTE: para un `.mjs`, `destinoEnDist` devuelve `null` y todo esto no cuesta nada.
  // ═══════════════════════════════════════════════════════════════════════════════════════════
  const destino = destinoEnDist(mut.fichero, RAIZ);
  const absDist = destino ? path.join(RAIZ, destino) : null;
  let ORIGINAL_DIST = null;
  if (absDist) {
    const corr = correspondencia(mut.fichero, RAIZ, texto);
    if (corr.estado !== 'corresponde') {
      return {
        ok: false,
        ciego: `\`${mut.fichero}\` se compila a \`${destino}\`, y el árbol ejecutable NO `
          + `corresponde al fuente (${corr.estado}). Los tests de este guard medirían un código `
          + 'que no es el que hay escrito, así que NO se ha mutado nada. Compila '
          + '(`npm run build`) y vuelve a correrme; `npm run frontera:dist` lo enseña entero.',
      };
    }
    ORIGINAL_DIST = fs.readFileSync(absDist);
  }

  let resultado;
  // 🔴 SCRUM-808 · LA MARCA VA ANTES DE LA PRIMERA ESCRITURA, y las piezas quedan «en vuelo» para
  // que el manejador de señal sepa qué devolver si el proceso no llega a su `finally`.
  const piezas = piezasARestaurar({ fichero: mut.fichero, abs, ORIGINAL, destino, absDist, ORIGINAL_DIST });
  marcarEnVuelo(piezas, DIR_MARCA);
  EN_VUELO.length = 0;
  EN_VUELO.push(...piezas);
  try {
    const mutado = texto.replace(mut.de, mut.a);
    // 🔴 SCRUM-1178 · cada mutación se APUNTA en la marca antes de escribirla: si muero aquí, la
    // siguiente pasada sólo devuelve lo que reconoce como mío, nunca trabajo que vino después.
    apuntarMutacion(DIR_MARCA, abs, mutado);
    fs.writeFileSync(abs, mutado);
    const BYTES_MUTADOS = fs.readFileSync(abs);
    if (Buffer.compare(BYTES_MUTADOS, ORIGINAL) === 0) {
      return { ok: false, ciego: 'la mutación no cambió el fichero: no probaría nada' };
    }
    // El árbol ejecutable tiene que llevar la mutación TAMBIÉN, o el guard mide el de antes.
    if (absDist) {
      const mutadoDist = emitirDesdeFuente(abs, mutado, RAIZ);
      apuntarMutacion(DIR_MARCA, absDist, mutadoDist);
      fs.writeFileSync(absDist, mutadoDist);
    }
    // 🔴 SCRUM-754 · las piezas que acabo de escribir viajan CON SUS BYTES, para que la vigilancia
    // no me denuncie a mí mismo — y para que sí denuncie si OTRO las toca mientras las uso.
    const propias = new Map([[abs, BYTES_MUTADOS]]);
    if (absDist) propias.set(absDist, fs.readFileSync(absDist));
    const tras = await correrMutada(guard, propias, limpia, mut.cae);
    // 🔴 SCRUM-1885 · ANTES que `cayo()`: un hijo abortado deja sus tests como `test:fail`
    // (testAborted), y mirados como caídos la mutación saldría VIVA sin que nadie la viera caer.
    if (tras.cortada) {
      return {
        ok: false,
        cortada: tras.cortada,
        ciego: mensajeDePasadaColgada({ guard, que: `la pasada MUTADA («${mut.cae}»)`, cortada: tras.cortada }),
      };
    }
    // ═════════════════════════════════════════════════════════════════════════════════════════
    // 🔴 PUERTA 3 (SCRUM-754) · ¿ESTABA QUIETO EL ÁRBOL MIENTRAS SE JUZGABA LA MUTACIÓN?
    //
    // Va ANTES de `cayo()` a propósito, y ES EL ORDEN LO QUE ARREGLA EL TICKET. `cayo()` no se
    // toca: sigue preguntando lo suyo —«¿está el test declarado entre los caídos?»—. Lo que se
    // arregla es que esa pregunta se estaba contestando sobre un árbol que no era el medido.
    //
    // 🔴🔴 MEDIDO, Y ES LA AVERÍA GRAVE (7-sep-2026): con la línea base tomada EN QUIETO y la
    // agitación entrando SÓLO aquí, una mutación que NO introduce el defecto —o sea, un guard que
    // TIENE que salir MUDO— salió **VIVA 3 veces de 4**. El test declarado caía, sí, pero por un
    // ENOENT del barrido, no por la mutación; `cayo()` lo veía caído y firmaba «vivo». Y con
    // `colaterales 0`, así que ni la instrumentación de SCRUM-784 lo insinuaba.
    //
    // Un verde falso es peor que cualquier CIEGO: el CIEGO manda a alguien a mirar; el verde
    // falso cierra el asunto.
    // ═════════════════════════════════════════════════════════════════════════════════════════
    if (tras.movidos?.length) {
      resultado = {
        ok: false,
        ciego: 'EL ÁRBOL SE MOVIÓ BAJO MIS PIES MIENTRAS JUZGABA LA MUTACIÓN, así que NO puedo '
          + 'decir si el rojo (o su ausencia) lo ha producido la mutación o el movimiento:\n'
          + tras.movidos.map((m) => `      · ${m}`).join('\n')
          + '\n    Sin esta puerta esto habría salido '
          + (cayo(tras, mut.cae)
            ? 'VIVA, y nadie podría distinguir esa VIVA de un VERDE FALSO'
            : 'MUDA, acusando al guard de algo que quizá no es suyo')
          + '. Deja el árbol quieto y vuelve a correrme.',
      };
    } else if (nav) {
      // 🔴 SCRUM-1798c · un guard de navegador se juzga por su código, no por nombres de test que
      // aparecen o no: ver `juicioDeNavegador`. `porQueNoCayo` de abajo no aplica («NO APARECE» es
      // lo normal en un guard que salió 0, y lo pintaría CIEGO en vez de MUDO).
      resultado = juicioDeNavegador(tras, mut.cae, guard);
    } else if (cayo(tras, mut.cae)) {
      // 📌 SCRUM-784 (medición, no veredicto): qué OTROS tests se han caído además del que la
      // declaración nombra. Hoy no cambia nada; se cuenta porque hasta entonces era invisible.
      //
      // SCRUM-788: se devuelven también los NOMBRES. Un recuento dice CUÁNTOS y no deja
      // clasificarlos, y clasificarlos era la mitad del ticket: sin los nombres no se puede
      // distinguir la cobertura legítima del radio demasiado ancho.
      // `tras` viaja entero para que quien mida pueda mirar de QUÉ murió cada caído sin repetir
      // la pasada. No lo usa ningún veredicto.
      resultado = { ok: true, ...losQueCayeronAdemas(tras, mut.cae), tras };
    } else if (murioElFichero(tras, guard)) {
      // 🔴 EL CUARTO VEREDICTO. No es MUDO: el guard se puso rojo. Pero tampoco se ha medido lo
      // que se quería medir, porque el test declarado no llegó a reportarse.
      //
      // 🔴 SCRUM-1100 (J4): el error YA estaba capturado (`correr()` guarda `code`/`name`/`message`
      // de cada `test:fail`, incluida la muerte del fichero) y este mensaje nunca lo enseñaba —
      // «no se sabe si HABRÍA caído» sobre un dato que el proceso, un momento antes, sí tenía.
      const causa = errorDelFicheroMuerto(tras, guard);
      // SCRUM-1100d · el veredicto es el de siempre (`muerto`). Lo que cambia es que el texto ya
      // no afirma «no ha reportado ni un nombre de test … nunca llegó a ejecutarse» sin mirarlo:
      // cuenta los tests que SÍ llegaron de esta pasada y los que faltan respecto a la limpia.
      const esElFichero = (n) => murioElFichero({ caidos: [n] }, guard);
      resultado = {
        ok: false,
        muerto: mensajeDeMuerto({
          cae: mut.cae,
          pasados: (tras?.pasados || []).length,
          caidosConNombre: (tras?.caidos || []).filter((n) => !esElFichero(n)).length,
          saltados: (tras?.saltados || []).length,
          ausentes: ausentesRespectoALaLimpia(tras, limpia),
          enLimpia: (limpia?.pasados || []).length + (limpia?.caidos || []).length + (limpia?.saltados || []).length,
          causa,
        }),
      };
    } else {
      // 🔴 SCRUM-908 · LA MUDA SE EXPLICA SOLA, o el siguiente que la vea vuelve a empezar de cero.
      //
      // «No cayó» tiene CUATRO causas que se leen igual y no lo son: el test corrió y pasó (el
      // aserto no ve el defecto), salió SALTADO (no corrió: eso es ceguera, no mudez), NO APARECE
      // en la pasada (evento perdido o fichero muerto a medias), o cayó con otro nombre. En CI el
      // log no se puede leer sin credenciales, así que lo que no diga este mensaje no lo sabrá
      // nadie. Esto AÑADE información y no cambia el veredicto.
      const donde = porQueNoCayo(tras, mut.cae);
      // SCRUM-1100 · sólo para «NO APARECE»: es la única de las tres causas donde `test:summary`
      // puede dar evidencia directa de corte. SALTADO ya tiene su causa conocida (QA_DB_TEST) y
      // añadir esto ahí sería ruido, no diagnóstico.
      // SCRUM-1321 · con la LIMPIA delante: lo que distingue un corte es qué falta respecto a ella.
      const corte = donde.startsWith('NO APARECE') ? `\n    → ${diagnosticoDeCorte(tras, limpia)}` : '';
      const recuento = `\n    → en la pasada MUTADA ese test: ${donde}.`
        + ` Recuento: ${(tras?.pasados || []).length} pasados · ${(tras?.caidos || []).length} caídos`
        + ` · ${(tras?.saltados || []).length} saltados.`
        + ` Y en la LIMPIA: ${(limpia?.pasados || []).length} pasados · ${(limpia?.caidos || []).length} caídos.`
        + corte;
      // 🔴 SCRUM-1100: SALTADO y NO APARECE son CEGUERA, no MUDEZ (ver `esCegueraNoMudez` arriba).
      // Sólo «corrió y pasó» acusa a un guard que de verdad no ve la mutación.
      if (esCegueraNoMudez(donde)) {
        resultado = {
          ok: false,
          // SCRUM-1100d: «NO APARECE» no dice si cayó o si no corrió, y el mensaje lo dice así.
          ciego: `no se pudo juzgar si el guard cae. Test que debía ponerse rojo: «${mut.cae}»`
            + `${donde.startsWith('NO APARECE') ? ' — NO SÉ si cayó o si no llegó a correr; lo que sí sé va debajo.' : ''}${recuento}`,
        };
      } else {
        resultado = { ok: false, mudo: `el guard NO cayó. Test que debía ponerse rojo: «${mut.cae}»${recuento}` };
      }
    }
  } finally {
    const sinRestaurar = restaurarYVerificar(piezas);
    EN_VUELO.length = 0;
    if (sinRestaurar.length) {
      // 🔴 La marca NO se borra: es la evidencia de qué quedó puesto, y la siguiente pasada la
      // encontrará y volverá a denunciar. Un árbol sucio en silencio es peor que una pasada
      // fallida.
      console.error(`🔴🔴 NO PUDE RESTAURAR \`${sinRestaurar.join('` y `')}\`. `
        + 'MÍRALO A MANO ANTES DE SEGUIR.');
      console.error(`   La marca se queda en \`${path.relative(RAIZ, DIR_MARCA)}\` con los bytes `
        + 'originales: la siguiente pasada intentará repararlo y, si no puede, lo volverá a decir.');
      process.exit(SALIDA_NO_RESTAURADO);
    }
    borrarMarca(DIR_MARCA);
  }
  return resultado;
}

/**
 * ¿Qué declaraciones del árbol tocan código COMPILADO, y por tanto viven sobre la frontera de
 * SCRUM-763? Lleva su población delante: sin ella, un «0 expuestas» no se distingue de un censo
 * que no encontró nada que mirar.
 */
export function censoDeExposicionATypeScript(dir = DIR_TESTS, raiz = RAIZ) {
  const expuestas = [];
  const noExpuestas = [];
  for (const { guard, mutaciones } of censoDeDeclaraciones(dir)) {
    for (const m of mutaciones) {
      const destino = destinoEnDist(m.fichero, raiz);
      (destino ? expuestas : noExpuestas).push({ guard, fichero: m.fichero, destino });
    }
  }
  return { poblacion: expuestas.length + noExpuestas.length, expuestas, noExpuestas };
}

const USO = `uso: node scripts/meta-guard-mutaciones.mjs [opción]
  (sin opción)          corre TODAS las mutaciones declaradas: escribe en el árbol y lo devuelve; es lo que corre el CI
  --solo-censo          cuenta las declaraciones y aplica los suelos; no muta nada
  --juntar <dir> <K>    junta los resúmenes de las K partes en un veredicto; no muta nada
  --help                esto
entorno:
  META_ENTERO=1         corre el fichero entero en cada mutación; sin ella, en los guards largos sólo el caso que debe caer (SCRUM-2069h)
  META_PARTE=i/K        juzga sólo esa parte del censo
  META_PRESUPUESTO_S=N  deja de empezar trabajo a los N segundos`;

/** SCRUM-2073c · El primer argumento que nadie va a leer, o `null`. Un `--help` arrancaba la pasada entera. */
export function argumentoDesconocido(args) {
  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === '--juntar') { i += 2; continue; }
    if (args[i] !== '--solo-censo') return args[i];
  }
  return null;
}

// 🔴 SCRUM-765 · LA PUERTA. Antes comparaba `import.meta.url` con `'file://' + argv[1]`, que en
// Windows NUNCA casa, y arrancaba SÓLO por el respaldo `endsWith('meta-guard-mutaciones.mjs')`.
// El respaldo comparaba por NOMBRE DE FICHERO: una copia renombrada salía exit 0 en 0,28 s sin
// ejecutar una sola mutación. El respaldo se ha ido con la avería — era lo que la tapaba.
if (ejecutadoDirectamente(import.meta.url)) {
  if (process.argv.includes('--help')) { console.log(USO); process.exit(0); }
  const desconocido = argumentoDesconocido(process.argv.slice(2));
  if (desconocido !== null) {
    console.error(`🔴 no conozco «${desconocido}», y no arranco: no se ha mutado nada.\n${USO}`);
    process.exit(2);
  }

  // `--solo-censo` abre esta misma puerta y aplica los suelos del censo SIN mutar nada. Existe
  // para que se pueda comprobar en un segundo que la puerta abre, en vez de tener que esperar
  // los ~76 s del trabajo entero. NO es el modo del CI: `npm run meta:mutaciones` no lo pasa.
  const soloCenso = process.argv.includes('--solo-censo');

  // 🔴 SCRUM-1620 · `--juntar <dir> <K>`: el job que conserva el nombre que lee el vigía de main junta
  // aquí los resúmenes de las K partes y sale con el código peor. No toca el árbol ni el censo.
  if (process.argv.includes('--juntar')) {
    const [dir, kTexto] = process.argv.slice(process.argv.indexOf('--juntar') + 1);
    const k = Number(kTexto);
    const resumenes = Array.from({ length: Number.isInteger(k) && k > 0 ? k : 0 }, (_, n) => {
      try { return JSON.parse(fs.readFileSync(path.join(String(dir), `parte-${n + 1}.json`), 'utf8')); } catch { return null; }
    });
    const v = veredictoDeLasPartes(resumenes, Number.isInteger(k) ? k : 0);
    for (const l of v.lineas) console.log(l);
    process.exit(v.codigo);
  }

  // 🔴 SCRUM-1620 · lo que esta pasada deja para `--juntar`, escrito AL SALIR por cualquier puerta
  // (también por las del CIEGO de arriba del todo): una parte que sale sin resumen se juzga CIEGA.
  const resumenDeLaParte = {
    parte: null, juzgadas: 0, declaraciones: null, declaracionesDelCenso: null, presupuestoS: null,
    guardsJuzgados: 0, guardsDelCenso: null,
  };
  if (process.env.META_SALIDA_EN) {
    const destino = process.env.META_SALIDA_EN;
    process.on('exit', (codigo) => {
      try {
        fs.mkdirSync(path.dirname(destino), { recursive: true });
        fs.writeFileSync(destino, JSON.stringify({ ...resumenDeLaParte, codigo, segundos: process.uptime() }));
      } catch (e) { console.error(`⚠️ no pude dejar el resumen de la parte en ${destino}: ${e.message}`); }
    });
  }
  // 🔴 SCRUM-1885 · y ANTES de cada pasada, lo que tengo en vuelo, con `codigo: null` (= sin terminar).
  // Si muero donde nadie puede cortar (la pared del job, un OOM), `--juntar` dice DÓNDE. El `exit` de
  // arriba lo sobrescribe al salir. `meta-partes/` no está entre las familias vigiladas.
  const dejarEnVuelo = (enVuelo) => {
    if (!process.env.META_SALIDA_EN) return;
    try {
      fs.mkdirSync(path.dirname(process.env.META_SALIDA_EN), { recursive: true });
      fs.writeFileSync(process.env.META_SALIDA_EN,
        JSON.stringify({ ...resumenDeLaParte, codigo: null, enVuelo, desdeS: process.uptime() }));
    } catch (e) { console.error(`⚠️ no pude dejar escrito qué tengo en vuelo: ${e.message}`); }
  };

  // ═══════════════════════════════════════════════════════════════════════════════════════════
  // 🔴 SCRUM-808 · SUELO 0 · ¿QUEDÓ UNA MUTACIÓN PUESTA DE UNA PASADA MUERTA?
  //
  // Va ANTES que todo lo demás —incluidos los suelos del censo— porque medir sobre un árbol
  // mutado es medir otra cosa, y porque el modo `--solo-censo` sirve así de comprobación rápida:
  // en un segundo dice si el árbol está limpio, sin esperar los minutos del trabajo entero.
  //
  // Los tres desenlaces, y ninguno es el silencio:
  //   · no había marca      → no se dice nada y se sigue (una pasada sana NO puede gritar);
  //   · había y se reparó   → se dice EN VOZ ALTA qué se ha devuelto, y se sigue;
  //   · había y NO se pudo  → se sale con código ≠ 0 NOMBRANDO el fichero que queda sucio.
  // ═══════════════════════════════════════════════════════════════════════════════════════════
  const pendiente = restaurarDesdeMarca(DIR_MARCA);
  // ═══════════════════════════════════════════════════════════════════════════════════════════
  // 🔴 SCRUM-754 · HAY OTRA PASADA VIVA CON UNA MUTACIÓN PUESTA. NO SE MIDE Y NO SE TOCA NADA.
  //
  // Dos pasadas a la vez sobre el mismo árbol se sabotean: la de dentro «repara» la mutación de
  // la de fuera y la de fuera emite su veredicto sobre un árbol ya restaurado. Reproducido: la
  // mutación de `scrum765` que abre la puerta hace que su sonda ejecute ESTE bloque dentro del
  // test, y hasta hoy lo primero que hacía era devolverle la mutación a quien lo estaba midiendo.
  //
  // Salir CIEGO aquí es lo correcto por los dos lados: no se mide sobre un árbol mutado por otro,
  // y —sobre todo— NO SE LE TOCA EL ÁRBOL A QUIEN ESTÁ MIDIENDO.
  // ═══════════════════════════════════════════════════════════════════════════════════════════
  if (pendiente.enVuelo) {
    console.error(`🔴 CIEGO · HAY OTRA PASADA VIVA (pid ${pendiente.pid}, ${pendiente.cuando}) con `
      + `una mutación puesta en \`${(pendiente.piezas || []).join('` y `')}\`.`);
    console.error('   No mido: dos pasadas a la vez se sabotean, y reparar su marca sería quitarle '
      + 'la mutación mientras la está midiendo. Espera a que termine y vuelve a correrme.');
    process.exit(SALIDA_CIEGO);
  }
  if (pendiente.sucios.length) {
    console.error('🔴🔴 EL ÁRBOL SE QUEDÓ SUCIO Y NO HE PODIDO REPARARLO.');
    for (const s of pendiente.sucios) console.error(`   · ${s}`);
    console.error(`   Lo dejó una pasada anterior (pid ${pendiente.pid}, ${pendiente.cuando}) que `
      + 'murió con la mutación puesta.');
    console.error(`   Los bytes originales siguen en \`${path.relative(RAIZ, DIR_MARCA)}\`. `
      + 'MÍRALO A MANO: no se mide nada sobre un árbol mutado.');
    if (pendiente.ajenos?.length) {
      console.error('   ⚠️ Lo marcado «NO lo piso» NO es una mutación de esa pasada (SCRUM-1178): no he '
        + 'escrito nada encima. Si es trabajo bueno, sólo sobra la marca.');
    }
    process.exit(SALIDA_NO_RESTAURADO);
  }
  if (pendiente.reparadas.length) {
    console.error(`⚠️ UNA PASADA ANTERIOR MURIÓ CON LA MUTACIÓN PUESTA (pid ${pendiente.pid}, `
      + `${pendiente.cuando}). Devuelto a sus bytes: \`${pendiente.reparadas.join('` y `')}\`.`);
  }
  instalarRedDeSeguridad(undefined, EN_VUELO, DIR_MARCA);

  // ═══════════════════════════════════════════════════════════════════════════════════════════
  // 🔴 SCRUM-757 · SUELO · UNA DECLARACIÓN QUE NO SE PUEDE EVALUAR SE DENUNCIA, NO SE DESCARTA.
  //
  // MEDIDO antes de escribir esto, sobre el árbol y corriendo:
  //   · `--solo-censo` con una `a` concatenada → **127 → 126 declaraciones, salida 0, y ni una
  //     palabra**. El guard que esa declaración vigilaba se queda sin vigilar y nadie se entera.
  //   · la pasada completa SÍ decía algo —`CIEGO (declaración incompleta)`, salida 2— pero con
  //     un diagnóstico FALSO: «le faltan: a», cuando el campo está delante; y sin la línea.
  //
  // Por eso el suelo va AQUÍ ARRIBA, antes de que ningún camino se bifurque: lo ven los dos, y
  // dice fichero, línea, campo y QUÉ FORMA tiene lo que no supo leer.
  //
  // 🔴 Y el suelo NO es «aceptar concatenaciones»: aceptar una forma más deja el mismo agujero
  // para la siguiente. Que el lector entienda o no una concatenación es secundario; que se calle
  // cuando no entiende es el defecto.
  // ═══════════════════════════════════════════════════════════════════════════════════════════
  // SCRUM-1798c · la segunda población se lee AQUÍ, para que sus ilegibles caigan en el mismo suelo.
  const navegador = censoDeGuardsDeNavegador();
  const ilegibles = [...declaracionesIlegibles(), ...ilegiblesDelCenso(navegador.censo)];
  if (ilegibles.length) {
    console.error(`🔴 ${ilegibles.length} DECLARACIÓN(ES) QUE NO PUEDO EVALUAR. No se descartan en `
      + 'silencio: cada una es un guard que se queda SIN VIGILAR y un recuento que baja sin que '
      + 'nada lo diga.');
    for (const x of ilegibles) console.error(`   · ${motivoDeIlegible(x)}`);
    console.error('\n   Los cuatro campos van como UN literal de cadena. Ni concatenaciones, ni '
      + 'plantillas, ni variables:\n     a: \'primera línea\\nsegunda línea\'   ← así\n'
      + '     a: \'primera \' + \'línea\'          ← así NO');
    process.exit(SALIDA_CIEGO);
  }

  // SCRUM-812 · el censo llega CON su población: las dos de la misma pasada.
  const { poblacion, titulados, tituladosQueDeclaran, censo } = censoConPoblacion();

  // ── SUELO ⓿ · ¿HE MIRADO ALGÚN FICHERO? (SCRUM-812) ───────────────────────────────────────
  // Va ANTES que el suelo del censo porque aquél mide el RESULTADO y éste la POBLACIÓN, y sobre
  // una población de cero cualquier resultado es un «no he mirado» con forma de dato. Si `tests/`
  // se queda vacío —un `readdirSync` sobre el directorio equivocado, un checkout a medias—, el
  // censo saldría 0 y el suelo de abajo diría «ha encogido», acusando al árbol de algo que le
  // pasa al instrumento.
  const sinPoblacion = sueloDePoblacion({ poblacion });
  if (sinPoblacion) {
    console.error(`🔴 CIEGO · ${sinPoblacion}`);
    process.exit(SALIDA_CIEGO);
  }
  const sinNavegador = sueloDePoblacionDeNavegador(navegador);
  if (sinNavegador) {
    console.error(`🔴 CIEGO · ${sinNavegador}`);
    process.exit(SALIDA_CIEGO);
  }

  // ── SUELO ① · EL TAMAÑO DEL CENSO ─────────────────────────────────────────────────────────
  // `let` y no `const` (SCRUM-1798c): antes de repartir se les suma la población de navegador.
  let declaraciones = censo.reduce((n, c) => n + c.mutaciones.length, 0);
  let guardsConDeclaracion = censo.filter((c) => c.mutaciones.length).length;
  const encogido = sueloDelCenso({ guards: guardsConDeclaracion, declaraciones });
  if (encogido) {
    console.error(`🔴 CIEGO · ${encogido}`);
    process.exit(SALIDA_CIEGO);
  }
  // 🔴 SCRUM-812 · el rótulo lo escribe `rotuloDelCenso`, no este `console.log`: así su guard
  // se lo puede exigir sin arrancar el trabajo entero. `declarantes` sale del MISMO sitio que
  // `guardsConDeclaracion` —el filtro por `mutaciones.length`— y por eso se pasa ése.
  // 🔴 SCRUM-1387d · va FUERA del `if (soloCenso)`: hasta hoy la pasada del CI no lo imprimía nunca.
  // Y va ANTES del bucle, para que lo diga también un job que muera en la pared sin llegar al final.
  for (const linea of rotuloDelCenso({
    poblacion, declarantes: guardsConDeclaracion, declaraciones, titulados, tituladosQueDeclaran,
  })) console.log(linea);
  const declaracionesDeNavegador = navegador.censo.reduce((n, c) => n + c.mutaciones.length, 0);
  console.log(rotuloDeNavegador({ ...navegador, declaraciones: declaracionesDeNavegador }));
  if (soloCenso) {
    const expo = censoDeExposicionATypeScript(); // `expo`, no `ts`: `ts` es el compilador de arriba
    console.log(`  sobre la frontera src/ ↔ dist/ (SCRUM-763): ${expo.expuestas.length} de ${expo.poblacion}`);
    for (const e of expo.expuestas) console.log(`    · ${e.guard} → ${e.fichero}`);
    // 🔴 SCRUM-1610d · la centinela se escribe y se sale EN SU CALLBACK, no con un exit a secas detrás
    // de un console.log. Con stdout a una tubería en Linux, el exit inmediato tira lo que quede en la
    // cola, y la cola es justo la centinela: el lector (scrum765) recibía código 0 sin ella, o sea, un
    // verde que no ha medido nada (SCRUM-1610 c.20951). La promesa no se resuelve nunca, a propósito:
    // así no corre nada de lo de abajo mientras stdout se vacía. Es el `fin` de `_censo-frontera.mjs`.
    await new Promise(() => process.stdout.write('\n⚠️ MODO CENSO: NO se ha ejecutado ninguna mutación.\n',
      () => process.exit(0)));
  }

  // 🔴 SCRUM-1620 · la parte del censo que juzga ESTA pasada. Después de los suelos (que miran el censo
  // entero) y antes de tocar el árbol: una parte ilegible sale CIEGA sin haber mutado nada.
  const leida = parteDelEntorno(process.env);
  if (leida.error) {
    console.error(`🔴 CIEGO · ${leida.error}`);
    process.exit(SALIDA_CIEGO);
  }
  const { parte } = leida;
  // 🔴 SCRUM-1798c · lo que se reparte y se juzga son las DOS poblaciones. Los suelos y el rótulo de
  // arriba ya han mirado SÓLO la de `tests/` (A12: sus números no se mueven); desde aquí, `censo` y sus
  // totales llevan también la de navegador, para que la parte y `--juntar` comparen lo juzgado con el
  // censo que de verdad se ha repartido.
  censo.push(...navegador.censo);
  declaraciones += declaracionesDeNavegador;
  guardsConDeclaracion += navegador.declarantes;
  const enJuego = parteDelCenso(censo, parte);
  const declaracionesEnJuego = enJuego.reduce((n, c) => n + c.mutaciones.length, 0);
  const guardsEnJuego = enJuego.filter((c) => c.mutaciones.length).length;
  console.log(rotuloDeLaParte({
    parte, guards: guardsEnJuego, declaraciones: declaracionesEnJuego,
    guardsDelCenso: guardsConDeclaracion, declaracionesDelCenso: declaraciones,
  }));
  Object.assign(resumenDeLaParte, {
    parte: parte && `${parte.i}/${parte.k}`, declaraciones: declaracionesEnJuego, declaracionesDelCenso: declaraciones,
    guardsDelCenso: guardsConDeclaracion,
  });

  // ═══════════════════════════════════════════════════════════════════════════════════════════
  // 🔴 SCRUM-754 · SUELO ③ · ¿PUEDO SIQUIERA SABER SI EL ÁRBOL SE MUEVE?
  //
  // PUERTA 0 y PUERTA 3 sólo valen lo que valga el vigilante. Un `fs.watch` que se instala sin
  // reventar y luego no entrega nada es un vigilante MUDO, y un vigilante mudo dentro del arreglo
  // de un juez mudo dejaría el ticket donde estaba con una línea verde encima. Así que antes de
  // fiarse se le enseña un movimiento fabricado —un fichero que nace y muere dentro de `tests/`—
  // y se le exige verlo; y la otra mitad, que NO cuente una simple lectura como movimiento.
  //
  // Va DESPUÉS de `--solo-censo` a propósito: aquel modo no emite ningún veredicto sobre el árbol,
  // así que no necesita el vigilante y sigue costando lo que costaba.
  //
  // ⚠️ Si esto sale CIEGO en una plataforma, NO se resuelve quitando la puerta: se resuelve
  // sabiendo por qué esa plataforma no puede vigilar. Un veredicto emitido sin saber sobre qué
  // árbol se emite es lo que este ticket vino a cerrar.
  // ═══════════════════════════════════════════════════════════════════════════════════════════
  const vigilancia = await controlPositivoDeVigilancia(RAIZ);
  if (!vigilancia.ok) {
    console.error(`🔴 CIEGO · NO PUEDO VIGILAR EL ÁRBOL: ${vigilancia.motivo}`);
    console.error('   Sin vigilancia, un veredicto de este instrumento no dice sobre qué árbol se '
      + 'emitió: medido el 7-sep-2026, con el árbol moviéndose el MISMO guard salió VIVA, MUDA y '
      + 'CIEGA sobre la MISMA declaración, y tres de cada cuatro veces el verde era FALSO.');
    process.exit(SALIDA_CIEGO);
  }
  if (vigilancia.sinVigilar?.length) {
    console.error(`⚠️ FAMILIAS SIN VIGILAR: ${vigilancia.sinVigilar.join(', ')}. Un movimiento ahí `
      + 'no lo voy a ver, y los veredictos de abajo no lo saben.');
  }

  const mudos = [];
  const ciegos = [];
  const muertos = [];
  let vivas = 0;
  let colaterales = 0;
  let sinMirarElResto = 0; // SCRUM-2069h · vivas en las que sólo corrió su caso
  // 🔴 SCRUM-935d · el presupuesto se lee UNA vez, y se dice siempre: sin él en CI, el corte del job
  // vuelve a ser mudo, y eso se tiene que ver en el log aunque nadie corte.
  let ciYml = '';
  try { ciYml = fs.readFileSync(path.join(RAIZ, '.github', 'workflows', 'ci.yml'), 'utf8'); } catch { /* lo dice `origen` */ }
  const presupuesto = presupuestoDelPaso({ env: process.env, ciYml });
  console.log(`presupuesto del paso: ${presupuesto.limiteS === null ? 'NINGUNO' : `${presupuesto.limiteS} s`} · ${presupuesto.origen}`);
  let corte = null; // { guardIdx, desde, transcurridoS }
  let juzgadas = 0;
  const guardsJuzgados = new Set(); // 🔴 SCRUM-1387f · los ficheros con alguna juzgada, para el rótulo
  const costes = []; // { guard, mutaciones, inicioS } — la duración sale del inicio del siguiente
  resumenDeLaParte.presupuestoS = presupuesto.limiteS;
  finDelPresupuestoS = Number.isFinite(presupuesto.limiteS) ? presupuesto.limiteS : null; // SCRUM-1885
  // 🔴 SCRUM-1620 · recorre SU parte (`enJuego`); sin `META_PARTE` es el censo entero, como antes.
  bucle: for (const [guardIdx, { guard, mutaciones, incompletas }] of enJuego.entries()) {
    // 🔴 UNA DECLARACIÓN A LA QUE LE FALTA UN CAMPO NO ES UNA DECLARACIÓN MENOS: ES UN HUECO.
    // Se descartaba en silencio y el recuento bajaba sin que nadie lo dijera — «parece cobertura»,
    // que es el defecto que este mecanismo entero vino a cerrar. Provocado el 5-sep-2026 al perder
    // yo mismo la línea `fichero:` de una declaración en una edición: el job siguió verde.
    // 🔴 SCRUM-757 · ESTE BUCLE YA NO DEBERÍA ALCANZARSE, y se deja A PROPÓSITO. El suelo de
    // arriba sale antes con `SALIDA_CIEGO` sobre las MISMAS incompletas —las dos derivan de
    // `censoDeDeclaraciones()`—, así que llegar aquí significa que alguien ha movido o aflojado
    // ese suelo. Entonces esto sigue siendo la segunda línea, y no un verde.
    for (const inc of incompletas || []) {
      ciegos.push(`${guard}:${inc.linea ?? '?'} · declaración que NO SE PUEDE EVALUAR `
        + `${(inc.noEvaluables || []).map((n) => `(campo \`${n.clave}\`, línea ${n.linea}, es `
          + `${n.forma})`).join(' ')}${inc.faltan.length ? ` (faltan: ${inc.faltan.join(', ')})` : ''}`
        + ' y por eso no se ha ejecutado. Media declaración es peor que ninguna: parece cobertura.');
      console.log(`  ? ${guard} · CIEGO (declaración que no se puede evaluar)`);
    }
    if (!mutaciones.length) continue;
    if (debeCortar(process.uptime(), presupuesto)) {
      corte = { guardIdx, desde: 0, transcurridoS: process.uptime() };
      break;
    }
    // La línea base se corre UNA VEZ por guard, no por mutación: es la misma pasada limpia para
    // todas las suyas y duplicarla sólo costaría reloj.
    const inicioGuard = process.uptime();
    const pasadasAntes = pasadasHechas;
    dejarEnVuelo(`${guard} · la pasada LIMPIA`);
    const limpia = await correr(guard);
    if (limpia.cortada?.porPresupuesto) { // SCRUM-1885 · se nombra en el CORTO YO; no se muta nada
      corte = { guardIdx, desde: 0, transcurridoS: process.uptime(), enVuelo: `${guard} · la pasada LIMPIA` };
      break;
    }
    const coste = { guard, mutaciones: mutaciones.length, inicioS: inicioGuard, pasadas: 1 };
    costes.push(coste);
    limpia.filtros = planDeFiltros({ guard, limpia, mutaciones, env: process.env }); // SCRUM-2069h
    for (const [desde, mut] of mutaciones.entries()) {
      if (debeCortar(process.uptime(), presupuesto)) {
        corte = { guardIdx, desde, transcurridoS: process.uptime() };
        break bucle;
      }
      // SCRUM-2069h · antes de la primera mutación de cada caso filtrable, la limpia de ese caso solo.
      if (limpia.filtros.get(mut.cae)?.vale === null) {
        dejarEnVuelo(`${guard} · la LIMPIA de «${mut.cae}»`);
        const solo = await probarFiltro(guard, limpia, mut.cae);
        if (solo?.cortada?.porPresupuesto) {
          corte = { guardIdx, desde, transcurridoS: process.uptime(), enVuelo: `${guard} · la LIMPIA de «${mut.cae}»` };
          break bucle;
        }
      }
      juzgadas += 1;
      guardsJuzgados.add(guard);
      resumenDeLaParte.juzgadas = juzgadas;
      // SCRUM-1620b · un guard cuenta como juzgado con su PRIMERA mutación juzgada: el corte dejaba
      // guards enteros sin ninguna, y el rótulo del censo los seguía contando (lo medido, en su registro).
      if (desde === 0) resumenDeLaParte.guardsJuzgados += 1;
      dejarEnVuelo(`${guard} · ${mut.cae}`);
      const r = await aplicarUna(mut, guard, limpia);
      coste.pasadas = pasadasHechas - pasadasAntes;
      // 🔴 SCRUM-1885 · la pasada en vuelo se cortó porque se acababa el presupuesto: entra como CIEGA
      // con su motivo, y lo que queda detrás sale en el CORTO YO, nombrándola.
      if (r.cortada?.porPresupuesto) {
        ciegos.push(`${guard} · ${r.ciego}`);
        console.log(`  ? ${guard} · CIEGO (pasada colgada: la corté yo)`);
        corte = { guardIdx, desde: desde + 1, transcurridoS: process.uptime(), enVuelo: `${guard} · ${mut.cae}` };
        break bucle;
      }
      if (r.ok) {
        vivas += 1;
        colaterales += r.colaterales || 0;
        if (r.colaterales === null) sinMirarElResto += 1;
        console.log(`  ✔ ${guard} · ${mut.cae}`
          + (r.colaterales ? `   (+${r.colaterales} test(s) más caídos)` : '')
          + (r.colaterales === null ? '   (sólo su caso)' : ''));
      } else if (r.muerto) { muertos.push(`${guard} · ${r.muerto}`); console.log(`  ☠ ${guard} · FICHERO MUERTO`); }
      else if (r.mudo) { mudos.push(`${guard} · ${r.mudo}`); console.log(`  ✖ ${guard} · MUDO`); }
      else { ciegos.push(`${guard} · ${r.ciego}`); console.log(`  ? ${guard} · CIEGO`); }
    }
  }
  // 🔴 SCRUM-935d · el corte entra como una CIEGA más, con la lista: así sale por la misma puerta
  // (código 2) y no puede leerse como un verde. Va antes del suelo de ejecución a propósito: si el
  // corte llega antes de la primera mutación, «no he medido nada» es verdad, pero el MOTIVO es éste.
  // 📌 SCRUM-935c (propuesta D) · el coste de cada guard, NOMBRADO. El 16-oct un solo commit subió
  // `scrum813` de ~45 s a ~285 s y nadie lo vio hasta que el job empezó a morir en el techo.
  for (const linea of guardsCaros(costes, process.uptime())) console.log(linea);
  // 🔴 SCRUM-1387d · el corte ya NO se imprime aquí: sale una vez, con las demás ciegas, en el
  // `console.error` de abajo. Medido el 27-oct-2026 (job 122241583529): salía DOS veces en el log.
  if (corte) {
    const pendientes = pendientesDesde(enJuego, corte.guardIdx, corte.desde);
    const msg = mensajeDeCorte({ juzgadas, pendientes, transcurridoS: corte.transcurridoS, presupuesto, enVuelo: corte.enVuelo });
    ciegos.push(msg);
    // 🔴 SCRUM-1620 · y el aviso que lo distingue de cualquier otro rojo: NO CABE.
    const aviso = avisoDeNoCabe({
      juzgadas, sinJuzgar: pendientes.reduce((n, p) => n + p.mutaciones, 0), parte, presupuesto,
    }, process.env);
    if (aviso) console.log(aviso);
  }
  // 🔴 SCRUM-754 · el recuento va CON la condición en la que se tomó. «vivas N · mudas 0» sin
  // decir sobre qué árbol es exactamente lo que se pudo creer una vez y no era verdad.
  console.log(`\nárbol VIGILADO durante las ${vivas + mudos.length + muertos.length} mediciones `
    + `(${FAMILIAS_VIGILADAS.join(', ')})`);
  // 🔴 SCRUM-1387d · y CON su población: sobre cuántas, de cuántas, en cuántos ficheros.
  console.log(`\n${rotuloDelResultado({
    vivas, mudas: mudos.length, ciegas: ciegos.length, muertos: muertos.length, juzgadas,
    declaraciones: declaracionesEnJuego, declarantes: guardsEnJuego, poblacion,
    parte, declaracionesDelCenso: declaraciones, ficherosJuzgados: guardsJuzgados.size,
  })}`);

  // 📌 SCRUM-784, EL OTRO LADO DEL MISMO AGUJERO — MEDICIÓN, NO VEREDICTO. El meta-guard sólo
  // mira el test que la mutación NOMBRA; lo que le pase al resto del fichero no lo ve nadie. Esta
  // línea lo hace visible y NO cambia ningún veredicto: decidir qué hacer con los colaterales es
  // otro ticket, porque un colateral puede ser legítimo (dos tests que miran el mismo defecto).
  // SCRUM-2069h · y donde sólo corrió el caso nombrado, eso no se midió, y se dice.
  for (const linea of avisoDeColaterales({ colaterales, vivas, sinMirarElResto })) console.log(linea);

  if (muertos.length) {
    console.error('☠ FICHEROS MUERTOS AL MUTAR — el guard se puso rojo, pero el test declarado '
      + `nunca llegó a reportarse (cuenta como ${MUERTE_CUENTA_COMO.toUpperCase()}):\n  · `
      + muertos.join('\n  · '));
  }

  // ── SUELO ② · LA EJECUCIÓN (SCRUM-765) ────────────────────────────────────────────────────
  // 🔴 EJECUTADAS = las que llegaron a mutar el árbol: las VIVAS y las MUDAS. Las CIEGAS se
  // descartaron ANTES de tocar nada, así que no cuentan como trabajo hecho.
  //
  // Sin este suelo, cualquier camino que llegue al final sin haber mutado nada sale con 0, y un
  // exit 0 de este script es lo que sostiene el requisito de entrega de toda la casa. Es la
  // misma medicina que este instrumento le exige a los demás censos, y no se la aplicaba.
  // Un fichero MUERTO sí llegó a mutar el árbol y a correr el guard, así que cuenta como trabajo
  // ejecutado con independencia de cómo se clasifique: no contarlo diría «no he medido nada»
  // sobre una pasada que mutó y corrió.
  // 🔴 SCRUM-1387d · las ciegas se imprimen ANTES del suelo de ejecución: un corte que llega antes
  // de la primera mutación sale por ese suelo, y sin esto su lista de lo pendiente no salía nunca.
  if (ciegos.length) console.error('🔴 CIEGO:\n  · ' + ciegos.join('\n  · '));
  const sinMedir = sueloDeEjecucion({ vivas: vivas + muertos.length, mudas: mudos.length });
  if (sinMedir) {
    console.error(`🔴 CIEGO: ${sinMedir}`);
    process.exit(SALIDA_CIEGO);
  }

  if (mudos.length) {
    console.error('🔴 GUARDS MUDOS — pasan en verde sobre el defecto que dicen vigilar:\n  · '
      + mudos.join('\n  · '));
    process.exit(SALIDA_MUDO);
  }
  // 🔴 SCRUM-784 · aquí es donde la decisión del asesor cambia el código de salida, y por eso la
  // constante está arriba, sola y nombrada: con `'ciega'` un fichero muerto tumba el job (nadie
  // firma una cobertura que no se ha podido medir); con `'caida'` no lo tumba y sólo se avisa.
  if (ciegos.length || (muertos.length && MUERTE_CUENTA_COMO === 'ciega')) process.exit(SALIDA_CIEGO);
}
