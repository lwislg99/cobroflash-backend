// scripts/pre-push.mjs — SCRUM-1933 (hija de SCRUM-1932, versión 1.5 «Subidas rápidas»)
//
//   npm run pre-push
//
// ── POR QUÉ EXISTE ─────────────────────────────────────────────────────────────────────────────
// La auditoría de SCRUM-1932 (c.23177, 85 runs / 28 PR del 3-4 dic) midió que el cuello de un merge no
// es el robot: son los ROJOS. El 43 % de los PR pasan por uno, y un día con rojo cuesta ~155 min contra
// ~24 sin él. La mayoría de los rojos (medido el 4-dic-2026: 16 de 22) eran trinquetes y declaraciones de la casa, no bugs: cosas que se ven
// leyendo ficheros, en segundos, y que se vieron DESPUÉS de empujar.
//
// Este comando corre, ANTES de empujar, los que más tumbaron, medidos en los logs del CI (no recordados):
//   1. `guards:entrada` entero (scripts/guards-entrada.mjs), tal cual: su salida y su veredicto;
//   2. la lista `LOS_QUE_TUMBAN` de abajo, en UN runner, con su salida entera.
// Las mediciones —qué cayó en CI, cuánto tarda cada uno aquí, y por qué entra o no— en
// `docs/master/SCRUM-1933.md`.
//
// 🔴 NO TAPA LA SALIDA DEL GUARD. Cada uno de estos dice en su propio mensaje qué declarar o qué
// fichero tocar; eso es lo que hay que leer. Al final sólo se añade QUÉ ficheros cayeron y dónde
// (`test at …`), para no tener que buscarlo entre cientos de líneas en verde.
//
// ⛔ NO ES UN HOOK DE GIT, A PROPÓSITO. Un `pre-push` obligatorio frenaría a quien empuja un WIP para
// no perderlo. Es un comando voluntario y una norma (00-normas-comunes, A4): ningún PR se deja en rojo
// al acabar el turno.
//
// ⚠️ ES UN ATAJO, NO UNA RED MÁS (como `guards:entrada`, SCRUM-1179): todo lo que corre aquí ya lo corre
// el check obligatorio. Adelanta el rojo; no añade protección. Su verde NO dice que el CI pase: la tanda
// completa corre ~1.000 ficheros más, con `dist` y con base.
//
// 3/4 · SCRUM-2039, Y ÉSTE SÍ ES UNA RED MÁS: los registros que la rama juntó al traer main. El CI no
// lo puede ver (mira el merge con main, no cómo quedó tu registro), y `union` los junta sin conflicto
// y a veces ENTRELAZADOS (`docs/equipo/nunca-mas.md`, entrada 8). Sobre los merges de main que la
// rama trae y no están en ningún remoto de origin; cada registro que tocaron los dos lados tiene que
// ser, en la punta, «main entero + lo tuyo detrás». La comprobación es la del job
// (`apendiceAlFinal` de `scripts/conflicto-de-registro.mjs`), la misma función.
//
// SALIDAS (las de `_hallazgos-y-ciegos.mjs`): 0 = todo en verde · 1 = algún guard cayó (HALLAZGO; manda
// aunque otro paso saliera ciego) · 2 = no terminé de medir (CIEGO: no es un verde).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';

import { veredictoDe, SALIDA_VERDE, SALIDA_HALLAZGO, SALIDA_NO_SUPE_MEDIR } from './_hallazgos-y-ciegos.mjs';
import { GUARDS as GUARDS_DE_ENTRADA, cuentasDeLaPasada, recuentoDeTests } from './guards-entrada.mjs';
import { argumentosDelVigilante, leerPasada, lineasDelAvance } from './_runner-con-avance.mjs'; // SCRUM-2129
import { registrosTraidosDeMain, gitReal } from './conflicto-de-registro.mjs';
import { censoDeDeclaraciones, anclasCaducadas, apuntaADist } from './meta-guard-mutaciones.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/**
 * LOS QUE TUMBARON PR EN CI Y NO ESTÁN EN `guards:entrada`. Criterio de entrada, el mismo que se midió:
 *   · cayó en el job «build + tests» de algún run rojo del 2 al 4-dic-2026 (30 runs; SCRUM-1933.md);
 *   · pasa en local SIN `dist` y SIN base, con tests > 0 y skipped = 0, sobre `origin/main` limpio;
 *   · es un trinquete, un censo o una declaración de la casa (no el test de producto de una rama);
 *   · cabe: el comando entero tiene que seguir por debajo de 60 s en una máquina sin carga.
 * `cayo` es cuántos de esos 30 runs tumbó. Para añadir uno: que cumpla las cuatro, con su fila en el
 * registro.
 */
export const LOS_QUE_TUMBAN = [
  { fichero: 'tests/scrum1415-nombres-construidos.test.mjs', cayo: 4,
    porque: 'un test(…) con nombre construido (plantilla/concatenación) sin declarar' },
  { fichero: 'tests/scrum1480f-un-script-nuevo-no-entra-sin-fila.test.mjs', cayo: 3,
    porque: 'un fichero nuevo de scripts/ sin fila en dos-equipos.md ni en _sin-fila-declarados.json' },
  { fichero: 'tests/scrum1572-registro-creado-por-dos-ramas.test.mjs', cayo: 3,
    porque: 'el registro de un ticket creado a la vez por dos ramas (la unión de git lo deja roto)' },
  { fichero: 'tests/scrum726-quien-firma-la-microcopy.test.mjs', cayo: 2,
    porque: 'microcopy sin firma válida en docs/microcopy/' },
  { fichero: 'tests/scrum234-censo-reserva-serie.test.mjs', cayo: 2,
    porque: 'una forma nueva de reservar serie sin censar' },
  { fichero: 'tests/scrum461-censo-no-encoge.test.mjs', cayo: 2,
    porque: 'el censo de deriva del esquema encoge en silencio' },
  { fichero: 'tests/scrum733-el-censo-no-se-encoge-en-silencio.test.mjs', cayo: 2,
    porque: 'una entrada del censo de deriva que no se supo leer' },
  { fichero: 'tests/scrum525d-anclas-que-apuntan.test.mjs', cayo: 2,
    porque: 'un ancla fichero:línea que resuelve pero apunta a otra cosa' },
  { fichero: 'tests/scrum808-el-arbol-que-queda-mutado.test.mjs', cayo: 2,
    porque: 'SCRUM-1179-B: quien captura y devuelve el árbol sin red, u opaco sin declarar' },
  // El más caro de la lista (~22 s solo y sin carga), y entra igual: tumbó 2 runs y cazó la primera
  // versión de ESTE fichero (SCRUM-1933.md, «el pre-push en rojo con un fallo real»).
  { fichero: 'tests/scrum1349-entorno-prestado-solo-baja.test.mjs', cayo: 2,
    porque: 'un node hijo nuevo que hereda FORCE_COLOR/NODE_OPTIONS/NODE_TEST_CONTEXT' },
  { fichero: 'tests/scrum1194d-trinquete-vocabulario-ofrecido.test.mjs', cayo: 1,
    porque: 'el servidor acepta un valor que ninguna pantalla ofrece, sin declarar el par' },
  { fichero: 'tests/scrum1215i-las-marcas-de-s2.test.mjs', cayo: 1,
    porque: 'una hoja de microcopy de S2 que pierde la cita de su firma en su línea' },
  { fichero: 'tests/scrum694-los-guards-migrados.test.mjs', cayo: 1,
    porque: 'los guards migrados a soloCodigo() siguen vivos, y el censo de los que filtran a mano' },
  { fichero: 'tests/scrum812-el-rotulo-declara-su-poblacion.test.mjs', cayo: 1,
    porque: 'la línea de censo de meta:mutaciones nombra bien lo que cuenta' },
  { fichero: 'tests/scrum824-temporales-fuera-del-arbol.test.mjs', cayo: 1,
    porque: 'un temporal escrito DENTRO del árbol (el rojo intermitente)' },
  { fichero: 'tests/scrum864c-el-temporal-no-vuelve.test.mjs', cayo: 1,
    porque: 'una llamada nueva que vuelve a crear el temporal dentro del árbol' },
  { fichero: 'tests/scrum1215g-una-firma-de-grupo-no-cubre-a-quien-llega-despues.test.mjs', cayo: 1,
    porque: 'un texto del panel nuevo bajo una firma de GRUPO que no lo vio' },
  { fichero: 'tests/scrum1157-censo-convenio-microcopy.test.mjs', cayo: 1,
    porque: 'un texto del panel sin firma legible en su fuente' },
  { fichero: 'tests/scrum709-microcopy-por-fichero.test.mjs', cayo: 1,
    porque: 'la microcopy va en un fichero por ticket en docs/microcopy/, no en uno compartido' },
  { fichero: 'tests/scrum1839-letra-con-tramo.test.mjs', cayo: 1,
    porque: 'un commit con letra de tramo (SCRUM-1058c) sin su tramo en el registro del ticket' },
  { fichero: 'tests/scrum289-censo-origen-factura.test.mjs', cayo: 1,
    porque: 'un sitio nuevo que crea factura sin censar' },
  { fichero: 'tests/scrum700-filtros-de-comentario.test.mjs', cayo: 1,
    porque: 'un test que filtra comentarios con su propia regex (y corta dentro de una cadena)' },
  // SCRUM-2088 · Cayeron DESPUÉS de aquellos 30 runs; su `cayo` cuenta los runs que cita SCRUM-2088.md.
  // `scrum1325` a secas no entra: ejecuta el bot de `dist/`, y aquí no hay dist (o hay uno viejo).
  { fichero: 'tests/scrum846c-trinquete-instrumentos-con-caso.test.mjs', cayo: 2,
    porque: 'un instrumento que mide (censar…, contar…, analizar…) sin ningún caso fabricado delante' },
  { fichero: 'tests/scrum1325b-expresiones-sobre-texto-de-persona.test.mjs', cayo: 1,
    porque: 'una expresión nueva sobre texto escrito por una persona, sin clasificar' },
  { fichero: 'tests/scrum411-exports-inalcanzables.test.mjs', cayo: 1,
    porque: 'un módulo de dominio o un export al que no llega nadie desde las entradas' },
  // SCRUM-2137 · Miran TODO el árbol, así que la tanda vecina de una rama no los corre. Su `cayo`, sobre los 7
  // rojos de «build + tests» del 23-dic-2026. `scrum836` (2 de esos 7) NO entra: 124 de sus anclas están en
  // `dist/`, y sin compilar cae. Qué se propone para él, en SCRUM-2137.md.
  { fichero: 'tests/scrum262-telefonos-de-prueba.test.mjs', cayo: 1,
    porque: 'un teléfono de prueba nuevo que podría ser el de una persona' },
  { fichero: 'tests/scrum719-el-suelo-de-los-doce.test.mjs', cayo: 1,
    porque: 'SCRUM-1395b: el veredicto de `censo:mudez` caducado (`npm run censo:mudez -- --escribir`)' },
  // SCRUM-2038 · Los dos del ticket que faltaban y los dos baratos que salieron al medir. Su `cayo`, sobre los 75 runs
  // de PR con la tanda en rojo del 9 al 23-dic-2026. Los que se quedan fuera, con su motivo, en SCRUM-2038.md.
  { fichero: 'tests/scrum195-url-bd-sin-fuga.test.mjs', cayo: 2,
    porque: 'un script que parsea a mano la URL de una base y puede sacarla en su error' },
  { fichero: 'tests/scrum414-url-a-mano.test.mjs', cayo: 2,
    porque: 'un `new URL` en scripts/ cuyo error puede hablar (sin `try`, o con `catch (e)`)' },
  { fichero: 'tests/scrum274-shell-alineado.test.mjs', cayo: 2,
    porque: 'un script del panel que está en index.html y no en el SHELL del service worker, o al revés' },
  { fichero: 'tests/scrum854-todo-merge-deja-entrada.test.mjs', cayo: 2,
    porque: 'una rama que toca código sin su entrada en docs/master/' },
  // SCRUM-2179 · Su `cayo`, sobre los 16 runs de PR del 23-dic-2026 con una prueba obligatoria caída.
  { fichero: 'tests/scrum1295-carriles.test.mjs', cayo: 2,
    porque: '`.claude/carriles.json` sin regenerar (`node scripts/carriles.mjs generar`)' },
  // SCRUM-2073c · Su `cayo` son los tres PR que tumbó en diciembre de 2026: #3719, el de SCRUM-2172 y #3885.
  { fichero: 'tests/scrum702-suelo-misma-poblacion.test.mjs', cayo: 3,
    porque: 'un fichero más de tests/ o scripts/ que lee una señal del entorno (CI, plataforma, NODE_ENV)' },
];

// El presupuesto que se midió (SCRUM-1933.md) es < 60 s en frío. El PLAZO del runner es más ancho, como
// en `guards:entrada`: la carga de la máquina lo mueve de 10 s a más de 90 (SCRUM-1345), y pasarse no es
// un rojo sino un CIEGO. Desde SCRUM-2129 cuenta tiempo SIN QUE ACABE NINGÚN TEST, no el total: corta lo
// colgado, no lo lento. Se puede BAJAR con `PRE_PUSH_TECHO_MS` (así lo prueba su test), nunca subir.
export const TECHO_MS = 90000;

export function techoEfectivo(pedido) {
  const n = Number(pedido);
  return Number.isFinite(n) && n > 0 ? Math.min(n, TECHO_MS) : TECHO_MS;
}

// Sin los de `guards:entrada`: el paso 1 ya los corre.
export function extraSinRepetir(lista = LOS_QUE_TUMBAN, deEntrada = GUARDS_DE_ENTRADA) {
  const ya = new Set(deEntrada.map((g) => g.fichero));
  return lista.filter((g) => !ya.has(g.fichero));
}

const ANSI = /\x1b\[[0-9;]*[A-Za-z]/g;

// SCRUM-1349 · a los hijos NO se les presta FORCE_COLOR / NODE_OPTIONS / NODE_TEST_CONTEXT: con el último,
// un `node --test` hijo de otro runner se cree subproceso y no escribe su resumen (y sin resumen, esto
// leería CIEGO). Lo cazó el propio trinquete sobre la primera versión de este fichero.
function entornoLimpio() {
  const env = { ...process.env };
  delete env.FORCE_COLOR;
  delete env.NODE_OPTIONS;
  delete env.NODE_TEST_CONTEXT;
  return env;
}

/**
 * DÓNDE cayó cada fichero, leído de la salida del runner (reporter `spec`): las líneas `test at
 * tests/x.test.mjs:L:C` del bloque «failing tests», y los ficheros enteros pintados `✖ tests/x…`.
 * Sólo para SEÑALAR: el veredicto lo decide `cuentasDeLaPasada`, no esto.
 */
export function dondeCayo(salida, ficheros) {
  const limpia = String(salida || '').replace(ANSI, '');
  const porFichero = new Map();
  const apunta = (f, sitio) => {
    if (!porFichero.has(f)) porFichero.set(f, new Set());
    if (sitio) porFichero.get(f).add(sitio);
  };
  for (const m of limpia.matchAll(/test at (tests[\\/][\w.\-]+\.test\.mjs)(:\d+:\d+)?/g)) {
    apunta(m[1].replace(/\\/g, '/'), m[1].replace(/\\/g, '/') + (m[2] || ''));
  }
  for (const m of limpia.matchAll(/^✖ (tests[\\/][\w.\-]+\.test\.mjs)\b/gm)) apunta(m[1].replace(/\\/g, '/'), null);
  const conocidos = new Set(ficheros);
  return [...porFichero].map(([fichero, sitios]) => ({ fichero, sitios: [...sitios], conocido: conocidos.has(fichero) }));
}

/**
 * LA POBLACIÓN, DICHA (A3). Los guards de aquí sacan la lista de ficheros de git (`ls-files`): uno SIN
 * TRACKEAR no lo ve ninguno. Medido en SCRUM-1933.md: el mismo fichero desechable dio verde sin `git add`
 * y rojo con él. No cambia el código de salida —empujar un WIP es legítimo—: se dice, con los nombres.
 * Devuelve null si git no contesta (y entonces también se dice: «no pude mirar» no es «no hay»).
 */
export function sinTrackear(porcelana) {
  if (porcelana == null) return null;
  return String(porcelana).split(/\r?\n/).filter((l) => l.startsWith('?? ')).map((l) => l.slice(3).trim());
}

function avisoDePoblacion() {
  const r = spawnSync('git', ['status', '--porcelain', '--untracked-files=all'], { cwd: RAIZ, encoding: 'utf8' });
  const fuera = r.status === 0 ? sinTrackear(r.stdout) : null;
  if (fuera === null) {
    console.log('⬜ No pude preguntar a git qué hay sin trackear: lo que no esté en el índice puede no verse.\n');
  } else if (fuera.length) {
    console.log(`⚠️ ${fuera.length} fichero(s) SIN TRACKEAR: ningún guard de aquí los ve (listan con git). Si van en el push, \`git add\` antes:`);
    for (const f of fuera.slice(0, 10)) console.log(`   · ${f}`);
    if (fuera.length > 10) console.log(`   · … y ${fuera.length - 10} más`);
    console.log('');
  }
}

/** El veredicto de los pasos juntos: un hallazgo manda; si no, un ciego; si no, verde. */
export function veredictoConjunto(codigos) {
  if (codigos.includes(SALIDA_HALLAZGO)) return SALIDA_HALLAZGO;
  if (codigos.some((c) => c !== SALIDA_VERDE)) return SALIDA_NO_SUPE_MEDIR;
  return SALIDA_VERDE;
}

/**
 * 3/4 · SCRUM-2039. `ver` es lo que devuelve `registrosTraidosDeMain`; separado para probarlo sin git.
 * NADA y BIEN → verde · MAL → hallazgo, con fichero, tramos y cómo se rehace · no pude mirar → CIEGO.
 */
export function veredictoDeRegistros(ver) {
  const lineas = [];
  if (!ver || ver.estado === 'NO-PUDE-MIRAR') {
    lineas.push(`⬜ CIEGO — no pude mirar los registros que trajo main: ${ver ? ver.motivo : 'sin respuesta'}`);
    return { codigo: SALIDA_NO_SUPE_MEDIR, lineas };
  }
  lineas.push(`  merges de main sin empujar: ${ver.merges.length} · registros tocados por los dos lados: ${ver.ficheros.length}`);
  for (const f of ver.ficheros) {
    lineas.push(`  ${f.estado === 'BIEN' ? '✓' : '🔴'} ${f.fichero} · ${(f.tramos || []).join(' · ') || 'sin tramos'}${f.porque ? ` — ${f.porque}` : ''}`);
  }
  if (ver.estado === 'MAL') {
    lineas.push('  🔴 Registro mal juntado: rehazlo como «main entero + tu apéndice detrás», en un commit nuevo, y vuelve');
    lineas.push('     a correr esto. Cómo, con el guion: docs/equipo/nunca-mas.md, entrada 8.');
    return { codigo: SALIDA_HALLAZGO, lineas };
  }
  return { codigo: SALIDA_VERDE, lineas };
}

function paso3() {
  console.log('\n══ 3/4 · registros que la rama juntó al traer main (SCRUM-2039) ════════════════════');
  const t0 = Date.now();
  const v = veredictoDeRegistros(registrosTraidosDeMain(gitReal(RAIZ)));
  for (const l of v.lineas) console.log(l);
  return { codigo: v.codigo, ms: Date.now() - t0, caidos: [] };
}

/**
 * 4/4 · SCRUM-2142. El juicio de `scrum836` (`anclasCaducadas`, la misma función) sobre las anclas que NO
 * apuntan a `dist/`: ésas necesitan compilar y se quedan para el CI, contadas en voz alta. Va como paso y no
 * como test de la lista porque un fichero de `tests/` correría también en el CI, que ya corre el entero.
 * Cero anclas a fuente no es «ninguna caducada»: es no haber mirado → CIEGO.
 */
export function veredictoDeAnclas(censo, raiz = RAIZ) {
  const total = censo.reduce((n, g) => n + g.mutaciones.length, 0);
  const deFuente = censo.map((g) => ({ ...g, mutaciones: g.mutaciones.filter((m) => !apuntaADist(m.fichero)) }));
  const miradas = deFuente.reduce((n, g) => n + g.mutaciones.length, 0);
  if (miradas === 0) {
    return { codigo: SALIDA_NO_SUPE_MEDIR, lineas: [`⬜ CIEGO — 0 anclas a fuente entre ${total} declaradas: no he mirado ninguna.`] };
  }
  const lineas = [`  anclas a fuente: ${miradas} de ${total} · sin mirar aquí, por apuntar a dist/: ${total - miradas} (las ve el CI)`];
  const caducadas = anclasCaducadas(raiz, deFuente);
  if (!caducadas.length) return { codigo: SALIDA_VERDE, lineas };
  lineas.push('  🔴 HAY MUTACIONES ANCLADAS A TEXTO QUE YA NO EXISTE:');
  for (const c of caducadas) lineas.push(`   · ${c.guard} → ${c.fichero} (${c.cae}) — ${c.motivo}`);
  lineas.push('     Se REANCLA la declaración al código de hoy; no se devuelve el texto viejo. El porqué, en');
  lineas.push('     tests/scrum836-ancla-de-mutacion-viva.test.mjs.');
  return { codigo: SALIDA_HALLAZGO, lineas };
}

function paso4() {
  console.log('\n══ 4/4 · anclas de mutación a fuente (scrum836 sin dist, SCRUM-2142) ═══════════════');
  const t0 = Date.now();
  const v = veredictoDeAnclas(censoDeDeclaraciones());
  for (const l of v.lineas) console.log(l);
  return { codigo: v.codigo, ms: Date.now() - t0, caidos: [] };
}

function paso1() {
  console.log('══ 1/4 · guards:entrada ═══════════════════════════════════════════════════════════');
  const t0 = Date.now();
  const r = spawnSync(process.execPath, [path.join('scripts', 'guards-entrada.mjs')], { cwd: RAIZ, stdio: 'inherit', env: entornoLimpio() });
  const ms = Date.now() - t0;
  // Sólo 0, 1 y 2 tienen significado. Cualquier otra cosa (matado, no arrancó) es no saber: CIEGO.
  const codigo = [SALIDA_VERDE, SALIDA_HALLAZGO, SALIDA_NO_SUPE_MEDIR].includes(r.status) ? r.status : SALIDA_NO_SUPE_MEDIR;
  return { codigo, ms, caidos: [] };
}

function paso2(techo) {
  const lista = extraSinRepetir();
  const ficheros = lista.map((g) => g.fichero);
  console.log(`\n══ 2/4 · los que tumbaron PR en CI y no están en guards:entrada (${lista.length}) ══════════════`);
  for (const g of lista) console.log(`  · ${path.basename(g.fichero)} — cayó en ${g.cayo} run(s): ${g.porque}`);
  const faltan = ficheros.filter((f) => !fs.existsSync(path.join(RAIZ, f)));
  if (faltan.length) {
    console.error('\n🔴 FALTAN FICHEROS DE LA LISTA — no se ejecuta este paso:');
    for (const f of faltan) console.error(`   · ${f}`);
    console.error('  Se renombró o se borró: se actualiza LOS_QUE_TUMBAN a propósito, con su fila en el registro.');
    return { codigo: SALIDA_HALLAZGO, ms: 0, caidos: [] };
  }
  const t0 = Date.now();
  const r = spawnSync(process.execPath, argumentosDelVigilante(techo, ficheros), {
    cwd: RAIZ, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, env: entornoLimpio(),
  });
  const { agotado, avance, stderr } = leerPasada(r.stderr);
  const ms = Date.now() - t0;
  process.stdout.write(r.stdout || '');
  process.stderr.write(stderr);
  const cuentas = cuentasDeLaPasada({ agotado, status: r.status, salida: r.stdout || '', caidos: avance?.caidos }, { raiz: RAIZ, ficheros });
  // Suelo: que HAYAN CORRIDO. «0 tests, 0 fallos» también sale con estado 0.
  if (cuentas.terminado && r.status === 0 && recuentoDeTests(r.stdout || '') < lista.length) {
    console.error(`\n⬜ CIEGO — sólo ${recuentoDeTests(r.stdout || '')} tests entre ${lista.length} ficheros: no han corrido.`);
    return { codigo: SALIDA_NO_SUPE_MEDIR, ms, caidos: [] };
  }
  if (!cuentas.terminado) {
    console.error(agotado
      ? `\n⬜ CIEGO — corté al runner tras ${techo / 1000} s sin que acabara ningún test.`
      : '\n⬜ CIEGO — el runner acabó sin escribir su resumen (lo mataron o no arrancó). Relánzalo.');
  }
  if (agotado) {
    for (const l of [...cuentas.vistos.map((x) => `  🔴 ya había caído: ${x}`), ...lineasDelAvance(avance)]) console.error(l);
  }
  const v = veredictoDe(cuentas);
  // Por stdout, como el resumen: stderr y stdout a un mismo fichero llegan desordenados.
  console.log(`  ${v.linea}`);
  return { codigo: v.codigo, ms, caidos: dondeCayo(r.stdout || '', ficheros) };
}

function main() {
  const techo = techoEfectivo(process.env.PRE_PUSH_TECHO_MS);
  const t0 = Date.now();
  avisoDePoblacion();
  const p1 = paso1();
  const p2 = paso2(techo);
  const p3 = paso3();
  const p4 = paso4();
  const total = Date.now() - t0;
  const codigo = veredictoConjunto([p1.codigo, p2.codigo, p3.codigo, p4.codigo]);
  const nombre = { [SALIDA_VERDE]: 'verde', [SALIDA_HALLAZGO]: 'ROJO', [SALIDA_NO_SUPE_MEDIR]: 'CIEGO' };

  console.log('\n══ pre-push · resumen ══════════════════════════════════════════════════════════════');
  console.log(`  1 · guards:entrada (${GUARDS_DE_ENTRADA.length} ficheros) … ${nombre[p1.codigo]} · ${(p1.ms / 1000).toFixed(1)} s`);
  console.log(`  2 · los que tumban (${extraSinRepetir().length} ficheros) … ${nombre[p2.codigo]} · ${(p2.ms / 1000).toFixed(1)} s`);
  console.log(`  3 · registros traídos de main … ${nombre[p3.codigo]} · ${(p3.ms / 1000).toFixed(1)} s`);
  console.log(`  4 · anclas de mutación a fuente … ${nombre[p4.codigo]} · ${(p4.ms / 1000).toFixed(1)} s`);
  if (p2.caidos.length) {
    console.log('\n  🔴 Cayeron en el paso 2. Lo que hay que declarar o tocar lo dice SU mensaje, arriba; aquí, dónde:');
    for (const c of p2.caidos) {
      const g = LOS_QUE_TUMBAN.find((x) => x.fichero === c.fichero);
      console.log(`   · ${c.fichero}${g ? ` — vigila: ${g.porque}` : ''}`);
      for (const s of c.sitios) console.log(`       ${s}`);
      console.log(`       repetir sólo éste: node --test ${c.fichero}`);
    }
  }
  if (p1.codigo === SALIDA_HALLAZGO) console.log('\n  🔴 Cayó guards:entrada: su detalle está arriba, en el paso 1.');
  if (p3.codigo === SALIDA_HALLAZGO) console.log('\n  🔴 Un registro quedó mal juntado al traer main: su detalle está arriba, en el paso 3.');
  if (p4.codigo === SALIDA_HALLAZGO) console.log('\n  🔴 Hay anclas de mutación caducadas: su detalle está arriba, en el paso 4.');
  if (codigo === SALIDA_VERDE) {
    console.log('\n  ✓ Verde en lo que este comando mira, y sólo eso: el CI corre la tanda entera, con dist y con base.');
  }
  console.log(`pre-push · ${GUARDS_DE_ENTRADA.length + extraSinRepetir().length} ficheros · ${(total / 1000).toFixed(1)} s · salida ${codigo} (${nombre[codigo]})`);
  process.exit(codigo);
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  main();
}
