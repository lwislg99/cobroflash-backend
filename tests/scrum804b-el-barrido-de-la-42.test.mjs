// tests/scrum804b-el-barrido-de-la-42.test.mjs — SCRUM-804b
//
// ═══════════════════════════════════════════════════════════════════════════════════════════
// ⛔ ESTE FICHERO MIDE. NO CIERRA TICKETS, NO TOCA JIRA, NO RENOMBRA NI BORRA NINGUNA RAMA.
//
// El censo de la regla 42 contesta «¿qué tickets abiertos ya están DENTRO de `main`?», y su valor
// depende por completo de una cosa: **que `FUERA` signifique algo**.
//
//   >>> Absence of a marker no es absence of work. <<<
//
// La primera versión mandaba a `FUERA` los 32 tickets sin rama, sin entrada y sin ficheros
// propios — **los 32 con el mismo motivo**, que no es un veredicto sino un «no he encontrado
// marca». Habría mandado a reabrir trabajo ya hecho. Ahora `FUERA` exige **evidencia positiva**:
// una rama viva sin mergear. Lo demás es `NO DECIDIBLE`, del lado malo y con su motivo.
// ═══════════════════════════════════════════════════════════════════════════════════════════
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {
  DENTRO, FUERA, NO_DECIDIBLE, SIN_RED, censarConMotivo, leerRemoto, linea, ramasDelTicket,
  artefactosQueNombra, clasificar,
} from '../scripts/censo-regla-42.mjs';

// 🔴 SCRUM-804j · lo que tiene que tumbar a este fichero (lo ejecuta `npm run meta:mutaciones`).
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // El ensanche A LO LOCO: el corte detrás de `N` con un patrón por ticket. `N` casa como prefijo
    // y vuelven los 6.398 pares falsos medidos el 18-nov-2026 (`scrum1686-…` sería del 168).
    fichero: 'scripts/censo-regla-42.mjs',
    de: '  const propios = ficherosPropios(ficheros, n);',
    a: "  const propios = ficheros.filter((f) => new RegExp(`(^|/)scrum-?${n}([a-z])?\\\\d*[-._]`, 'i').test(f));",
    cae: 'SCRUM-804b · 🔴 el emparejamiento va por IDENTIDAD, no por contener el número',
  },
  {
    // El lector sin el corte tras la fase: `tests/scrum1686h4-…` vuelve a no ser de nadie.
    fichero: 'scripts/censo-regla-42.mjs',
    // SCRUM-1884 (28-nov-2026, «registro nº21»): el tramo admite dos letras; la mutación sigue
    // siendo la misma (quitar el corte).
    de: 'const NOMBRE_EN_RUTA = /(?<![^/])scrum-?0*(\\d+)[a-z]{0,2}\\d*[-._]/gi;',
    a: 'const NOMBRE_EN_RUTA = /(?<![^/])scrum-?0*(\\d+)[a-z]{0,2}[-._]/gi;',
    cae: 'SCRUM-804b · 🔴 el emparejamiento va por IDENTIDAD, no por contener el número',
  },
  {
    // La entrada vuelve a contar como fichero propio: 10 tickets DENTRO sólo por su registro.
    fichero: 'scripts/censo-regla-42.mjs',
    de: '  return ficheros.filter((f) => !ES_ENTRADA.test(f) && numerosDeFichero(f).has(n));',
    a: '  return ficheros.filter((f) => numerosDeFichero(f).has(n));',
    cae: 'SCRUM-804b · los artefactos se sacan del TEXTO de la entrada, no del número del ticket',
  },
  {
    // SCRUM-1759 · la entrada vuelve a valer como artefacto citado de sí misma.
    fichero: 'scripts/censo-regla-42.mjs',
    de: '    const nombrados = artefactosQueNombra(entrada).filter((f) => !(ES_ENTRADA.test(f) && numerosDeFichero(f).has(n)));',
    a: '    const nombrados = artefactosQueNombra(entrada);',
    cae: 'SCRUM-1759 · 🔴 una entrada que sólo se cita A SÍ MISMA no prueba que la obra esté en main',
  },
];

/** SCRUM-804j · un ticket sin ramas, sin entrada y sin commits: sólo cuentan los ficheros que se le pasen. */
const SIN_NADA = { ramas: new Map(), entrada: null, commits: 0, primeraEntrada: 192, main: 'x', somero: false };

/** Cerrados y mergeados: el criterio TIENE que sacarlos DENTRO o no está midiendo, está opinando. */
const POSITIVOS = [866, 881];
// ═══════════════════════════════════════════════════════════════════════════════════════════
// 🔴 EL NEGATIVO SE DERIVA DEL ESTADO VIVO. NO SE ESCRIBE A MANO.
//
// Este número se ha RE-ELEGIDO A MANO CUATRO VECES, y la cadena está en el git log del
// fichero:
//   · 880    (17-sep-2026, el original)
//   · 1099   (23-sep-2026) — caducó al mergearse el PR #1734
//   · 1107   (24-sep-2026) — caducó al mergearse el PR #1758, el 25-sep a las 14:52Z
//   · 1118   (25-sep-2026, 15:19Z) — puesto por una ejecución de `claude[bot]` dentro del
//              PR #1760, y su propio comentario YA ANUNCIA la quinta: «en cuanto
//              scrum-1118-citas-rfact-contiguas se mergee, hay que re-elegir un ticket vivo».
//
// 🔴 Cada vez, el comentario de esta misma línea avisaba de que iba a volver a pasar. Y cada
// vez el aviso llegó TARDE: el test caía primero y alguien iba a leer el comentario después.
// Cuatro re-elecciones en ocho días no es mantenimiento: es un defecto de diseño que se paga
// en cuotas.
//
// Las dos veces el comentario de esta misma línea ya avisaba de que iba a pasar. Y las dos veces
// el aviso llegó TARDE: el test cayó primero, y alguien fue a leer el comentario después.
//
// 🔴 Y la segunda vez bloqueó los TRES PR abiertos del repositorio a la vez, porque
// «build + tests» es un check obligatorio. Un fixture que envejece por diseño y para la línea
// entera no es un suelo: es una bomba de relojería con un comentario al lado.
//
// Ahora se busca, entre las ramas vivas de HOY, un ticket que de verdad tenga obra sin mergear.
//
// ⚠️ POR UNA VÍA INDEPENDIENTE DE LA DEL CENSO, que es lo que hace que esto sea un control:
// aquí se usa `ls-remote` + el número de la rama + `merge-base --is-ancestor`, y nada más. El
// censo además lee entradas de registro, artefactos y commits. Si el censo se equivocara leyendo
// las ramas, esta derivación NO se equivocaría igual — que es justo lo que un control tiene que
// garantizar y lo que un fixture sacado del propio censo no garantizaría.
//
// 🔴 SCRUM-1539 · INDEPENDIENTE EN CÓMO SE LEE, NO EN CUÁNDO. Hasta el 14-oct-2026 este fichero
// preguntaba al remoto para elegir el negativo y el censo volvía a preguntar para clasificarlo. Si
// entre las dos alguien mergeaba ese ticket, su rama se borraba y el caso caía en el obligatorio
// de un PR ajeno (#2370, 13-oct). Ahora hay UNA foto por proceso (`leerRemoto`: las ramas y el sha
// de `origin/main` del mismo instante) y las dos partes la interpretan, cada una con lo suyo.
// ═══════════════════════════════════════════════════════════════════════════════════════════

// ═══════════════════════════════════════════════════════════════════════════════════════════
// 🔴 SCRUM-1331 · LA RED NO SE LLAMA AL CARGAR EL MÓDULO, Y SU FALTA SE DICE CON SU NOMBRE.
//
// Hasta el 1-oct-2026 aquí ponía `const NEGATIVO = negativoVivo()` en el nivel superior. Con el
// runner sin DNS, `ls-remote` lanzaba AL CARGAR y el fichero no llegaba a declarar NI UN test:
// el check obligatorio caía con «1 fail» sin nombre de caso, y quien lo miraba buscaba la causa
// en su propio diff (PR #2046: el único rojo de 9.404 tests).
//
// Ahora el negativo se deriva DENTRO del caso que lo usa (una vez por proceso), y los dos casos
// puros —identidad y artefactos— corren haya red o no.
//
// ⚠️ La red se llama en UN sitio desde SCRUM-1539: `leerRemoto` (`scripts/censo-regla-42.mjs`), una
// vez por proceso y dentro de `fotoDelRemoto`. El negativo y el censo reciben esa misma foto, y su
// ceguera trae el motivo con nombre.
// ═══════════════════════════════════════════════════════════════════════════════════════════

/**
 * El veredicto de un caso que NO HA PODIDO MIRAR. No devuelve: lanza.
 *
 * 🔴 UN CIEGO NO ES UN VERDE, Y AQUÍ TAMPOCO SE SALTA: el caso CAE, igual que caía antes de
 * SCRUM-1331. Lo que cambia es lo que DICE: si la causa es la red, que no es el cambio que se
 * está probando. Que un ciego por red deje pasar el check obligatorio (saltándose con su motivo)
 * es una DECISIÓN que este fichero no toma: está formulada en SCRUM-1331 y, mientras no se firme,
 * se conserva lo que había — sin red, rojo.
 */
function ciego(c) {
  if (c.que === SOMERO) {
    assert.fail('🔴 CIEGO · CLON SOMERO. Este clon tiene la historia de `main` cortada, y con ella cortada '
      + '`merge-base --is-ancestor` no distingue una rama mergeada de una viva (SCRUM-1541: en un clon de '
      + 'profundidad 1, 18 de 18 ramas mergeadas salían «vivas»). El barrido de la regla 42 NO se ha '
      + 'comprobado. Si esto es el job obligatorio, su `actions/checkout` necesita `fetch-depth: 0` '
      + `(\`.github/workflows/ci.yml\`). Lo que dijo git: «${c.detalle}».`);
  }
  if (c.que === SIN_RED) {
    assert.fail('🔴 CIEGO · SIN RED · ESTO NO ES TU CAMBIO. `git ls-remote --heads origin` no ha llegado al '
      + `remoto («${c.detalle}»). El barrido de la regla 42 NO se ha comprobado en esta pasada: no es `
      + 'un rojo del código ni un verde, es que no se pudo mirar. RELANZA la tanda; si con red sigue '
      + 'cayendo, entonces sí es un fallo de verdad.');
  }
  assert.fail('🔴 CIEGO: no se han podido leer las refs remotas o el árbol de `main`. Sin eso no se mide, y '
    + `«no he podido» no es «no hay». Motivo: ${c.que} («${c.detalle}»).`);
}

/**
 * Un ticket con rama viva SIN mergear hoy: `{ n, ciego }`. `n` es `null` si no hay ninguno, y
 * `ciego` trae el motivo si no se pudo ni preguntar.
 *
 * `n === null` NO es «todo bien»: es que este control no se puede ejercitar, y entonces el caso se
 * SALTA declarando el motivo. Un negativo que no se puede montar y pasa en silencio cuenta como
 * verde sin haberse ganado nada.
 */
let fotoYaSacada = null;
/** SCRUM-1539 · la ÚNICA lectura del remoto de este proceso. */
function fotoDelRemoto() {
  fotoYaSacada ??= leerRemoto();
  return fotoYaSacada;
}

let negativoYaDerivado = null;
function negativoVivo() {
  negativoYaDerivado ??= derivarNegativo(fotoDelRemoto());
  return negativoYaDerivado;
}

// ═══════════════════════════════════════════════════════════════════════════════════════════
// 🔴 SCRUM-1541 · EL 128 NO ES UN 1, Y UN CLON SOMERO NO SE MIDE.
//
// `--is-ancestor` sale 0, 1 o 128 (no pudo mirar). Hasta el 14-oct-2026 aquí todo lo que no era 0
// era «viva», y eso sólo era cierto porque el obligatorio trae la historia entera. Ahora:
//   · clon SOMERO → este fichero NO MIDE y lo dice (`ciego` SOMERO). Es el guard de la dependencia
//     de `fetch-depth: 0` en `ci.yml`: el día que alguien lo quite, este caso cae nombrando la causa,
//     en vez de dar por vivas ramas mergeadas. No lo puede comprobar desde el propio job, que es
//     completo: lo comprueba `tests/scrum1541-el-128-no-es-un-1.test.mjs` con un clon somero hecho a
//     propósito.
//   · clon completo: candidato con 1, o con 128 si el sha no está en el almacén (con la historia de
//     main entera, lo que no está aquí no es de main). Cualquier otra salida NO es candidato: un
//     negativo tiene que ser seguro, y hay más ramas donde elegir.
// Se mira con una orden propia, no con la foto del censo: el control sigue siendo independiente.
// ═══════════════════════════════════════════════════════════════════════════════════════════
const SOMERO = 'SOMERO';

function salidaDeGit(args) {
  try {
    execFileSync('git', args, { stdio: 'ignore' });
    return 0;
  } catch (e) {
    return typeof e?.status === 'number' ? e.status : null;
  }
}

function derivarNegativo(foto) {
  if (foto.ciego) return { n: null, ciego: foto.ciego };
  let profundidad;
  try {
    profundidad = execFileSync('git', ['rev-parse', '--is-shallow-repository'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  } catch (e) {
    profundidad = `no contestó: ${String(e?.stderr || e?.message || '').trim().slice(0, 200)}`;
  }
  if (profundidad !== 'false') {
    return { n: null, ciego: { que: SOMERO, detalle: `git rev-parse --is-shallow-repository → ${profundidad}` } };
  }
  const heads = foto.salida.split('\n').filter(Boolean);
  const candidatos = [];
  for (const fila of heads) {
    const [sha, ref] = fila.split(/\s+/);
    const m = /refs\/heads\/scrum-(\d+)(?:[a-z]\d*)?(?:-|$)/.exec(ref || '');
    if (!m) continue;
    // Contra el sha de la FOTO, no contra la ref: un `git fetch` de otro árbol la mueve (SCRUM-1539).
    const codigo = salidaDeGit(['merge-base', '--is-ancestor', sha, foto.main]);
    const viva = codigo === 1 || (codigo === 128 && salidaDeGit(['cat-file', '-e', `${sha}^{commit}`]) !== 0);
    if (viva) candidatos.push(Number(m[1]));
  }
  // El más alto: el más reciente. Desde SCRUM-1539 da igual que se mergee mientras corre la tanda:
  // el censo lo clasifica sobre la misma foto en la que se eligió.
  return { n: candidatos.length ? Math.max(...candidatos) : null, ciego: null };
}

// ═══ 🔴 POR IDENTIDAD: el número no casa dentro de otro ═════════════════════════════════════

test('SCRUM-804b · 🔴 el emparejamiento va por IDENTIDAD, no por contener el número', () => {
  const banco = ['scrum-41-algo', 'scrum-410-otra-cosa', 'scrum-4100-x', 'scrum-904', 'scrum-41b-fase'];

  assert.deepEqual(ramasDelTicket(banco, 41).sort(), ['scrum-41-algo', 'scrum-41b-fase'].sort(),
    '🔴 el 41 ha casado dentro del 410 o del 4100. Es la lección que la propia SCRUM-804 dejó '
    + 'escrita: un número que casa dentro de otro convierte el censo en ruido.');
  assert.deepEqual(ramasDelTicket(banco, 410), ['scrum-410-otra-cosa'],
    '🔴 el 410 no se reconoce, o arrastra al 4100.');

  // 🔴 Y la rama SIN SLUG se reconoce igual: lo que el barrido necesita es el NÚMERO.
  assert.deepEqual(ramasDelTicket(banco, 904), ['scrum-904'],
    '🔴 una rama sin slug (`scrum-904`) no se empareja con su ticket. El slug es para las '
    + 'personas; lo que el barrido lee es el número, y exigir slug para reconocerla es perder una '
    + 'rama por una razón que no tiene que ver con lo que se mide.');

  // 🔴 Y con la regla CANÓNICA (17-nov-2026, bloque de abajo). Va DENTRO de este caso, no en uno
  // nuevo: `tests/scrum1331-sin-red-se-dice.test.mjs` fija que este fichero declara 5 casos y 2 puros.
  comprobarLaReglaCanonica();
  // 🔴 SCRUM-804j · y los FICHEROS propios, con la misma lectura (bloque de abajo).
  comprobarLosFicherosPropios();
});

// ═══════════════════════════════════════════════════════════════════════════════════════════
// 🔴 18-nov-2026 · SCRUM-804j · LOS FICHEROS PROPIOS SE LEEN COMO LAS RAMAS: NÚMERO ENTERO E IGUALDAD.
//
// `propios` llevaba su propio patrón, `(^|/)scrum-?N([a-z])?[-._]`, sin el corte tras la fase:
// `tests/scrum1686h4-inicio-operario.test.mjs` no era de nadie. Ensancharlo a lo loco
// (`[a-z]?\d*` detrás de `N`) lo arregla y rompe otra cosa: `N` pasa a casar como PREFIJO, y
// `scrum284-antes.png` se vuelve del 2 y del 28. Medido sobre main el 18-nov (6881a0d27): 6.398
// pares falsos en 175 tickets, 95 de ellos de NO DECIDIBLE a DENTRO. La lectura buena es la de
// `numeroDeRama`: se saca el número ENTERO y se compara por igualdad.
// ═══════════════════════════════════════════════════════════════════════════════════════════
function comprobarLosFicherosPropios() {
  // ✅ la fase con corte se lee (el caso que lo destapó, tal cual).
  const a = clasificar(1686, { ...SIN_NADA, ficheros: ['tests/scrum1686h4-inicio-operario.test.mjs'] });
  assert.equal(a.cubo, DENTRO,
    `🔴 \`tests/scrum1686h4-inicio-operario.test.mjs\` no es fichero propio del 1686 (${a.motivo}). `
    + 'La fase con corte (`h4`) es una forma legal desde SCRUM-804h, y un fichero que nadie reconoce '
    + 'deja su ticket sin evidencia.');
  assert.equal(a.propios, 1, '🔴 el 1686 no cuenta exactamente su fichero.');

  // 🔴 y el número NO casa como prefijo de otro: ni 168 en 1686, ni 2/28 en 284, ni 1686 en 16860.
  const banco = ['tests/scrum1686-x.test.mjs', 'tests/scrum1686h4-y.test.mjs', 'docs/capturas/scrum-284/scrum284-antes.png', 'tests/scrum16860-z.test.mjs'];
  for (const [k, esperados] of [[168, 0], [2, 0], [28, 0], [284, 1], [1686, 2], [16860, 1]]) {
    const f = clasificar(k, { ...SIN_NADA, ficheros: banco });
    assert.equal(f.propios, esperados,
      `🔴 SCRUM-${k} cuenta ${f.propios} ficheros propios del banco y son ${esperados}. Un número que `
      + 'casa como prefijo de otro le atribuye trabajo ajeno y lo saca DENTRO sin motivo (6.398 pares '
      + 'falsos medidos el 18-nov-2026 con el ensanche a lo loco).');
  }
  // Los ceros delante no hacen otro ticket (como en la regla de ramas).
  assert.equal(clasificar(72, { ...SIN_NADA, ficheros: ['scripts/scrum-0072-x.mjs'] }).propios, 1,
    '🔴 `scrum-0072-…` no es del 72.');

  // ⛔ DECLARADO: un DIRECTORIO con número no hace propios a sus ficheros. Son evidencias y capturas
  // (medido el 18-nov-2026: 3.222 de los 3.555 ficheros bajo `SCRUM-N/` están en
  // `docs/master/evidencias/`), registro y no
  // obra: contarlos empujaría tickets hacia DENTRO.
  assert.equal(clasificar(1756, { ...SIN_NADA, ficheros: ['docs/master/evidencias/SCRUM-1756/j3d-x.txt'] }).propios, 0,
    '🔴 un fichero dentro de `evidencias/SCRUM-1756/` cuenta como obra del 1756.');
}

// ═══════════════════════════════════════════════════════════════════════════════════════════
// 🔴 17-nov-2026 · EL CENSO LEE LAS RAMAS CON LA MISMA REGLA QUE TODOS, NO CON UNA COPIA.
//
// `main` en rojo (runs 44054044211 y 44053524890; y el obligatorio de #3189): el control de abajo
// eligió como negativo SCRUM-1686, con rama viva `scrum-1686h6-apendice-c-tramo-6-2-estados-oficina`,
// y el censo lo sacó DENTRO («entrada en main + 23/23 artefactos suyos presentes»). La rama era
// INVISIBLE para el censo: `ramasDelTicket` llevaba su propio patrón, `^scrum-N([a-z])?(-|$)`, que
// no admite el corte tras la fase (`h6`). La regla canónica —`numeroDeRama`, en
// `scripts/_numero-de-rama.mjs`— lo admite desde SCRUM-804h (20-sep) y lo DECLARA en su bloque
// `FORMAS:`. Era la cuarta copia de la misma regla que ese fichero existe para evitar.
//
// Este caso lee ESE bloque y exige que el censo empareje cada forma con su número y con ningún otro.
// La forma que se añada mañana a la regla se exige aquí sola, sin re-elegir nada a mano.
// ═══════════════════════════════════════════════════════════════════════════════════════════
function formasDeLaRegla() {
  const fuente = fs.readFileSync(path.join(import.meta.dirname, '..', 'scripts', '_numero-de-rama.mjs'), 'utf8');
  const bloque = /^\/\/\s+FORMAS:$([\s\S]*?)^\/\/\s+:FIN$/m.exec(fuente);
  if (!bloque) return null;
  const formas = [];
  for (const l of bloque[1].split('\n')) {
    const m = /^\/\/\s+(\S+)\s+→\s+(\d+|null)\b/.exec(l);
    if (m) formas.push({ nombre: m[1], espera: m[2] === 'null' ? null : Number(m[2]) });
  }
  return formas;
}

function comprobarLaReglaCanonica() {
  const formas = formasDeLaRegla();
  assert.ok(formas, '🔴 NO PUDE MIRAR: no encuentro el bloque `FORMAS:` … `:FIN` en scripts/_numero-de-rama.mjs.');
  // SUELO: sin formas con número, lo de abajo estaría verde sin haber comprobado nada.
  const conNumero = formas.filter((f) => f.espera !== null);
  assert.ok(conNumero.length >= 5 && formas.some((f) => f.espera === null),
    `🔴 NO PUDE MIRAR: el bloque declara ${conNumero.length} formas con número y `
    + `${formas.length - conNumero.length} sin él; así no se ejercita nada.`);

  for (const { nombre, espera } of formas) {
    // Todo número que aparece en el nombre es un candidato a casar mal (`revert-1192-scrum-824b`).
    const candidatos = new Set((nombre.match(/\d+/g) || []).map(Number));
    if (espera !== null) candidatos.add(espera);
    for (const k of candidatos) {
      const casa = ramasDelTicket([nombre], k).length === 1;
      assert.equal(casa, k === espera,
        `🔴 \`${nombre}\` (la regla dice → ${espera}) ${casa ? 'casa' : 'NO casa'} con SCRUM-${k} en el censo. `
        + 'Una rama que el censo no ve deja su ticket sin «rama viva» y lo saca DENTRO con obra fuera '
        + '(SCRUM-1686, 17-nov-2026); una que casa con otro número le atribuye trabajo ajeno.');
    }
  }
  // Y el caso que lo destapó, escrito tal cual: fase con corte Y slug.
  assert.deepEqual(ramasDelTicket(['scrum-1686h6-apendice-c-tramo-6-2-estados-oficina', 'scrum-16860-x'], 1686),
    ['scrum-1686h6-apendice-c-tramo-6-2-estados-oficina'],
    '🔴 la rama del 17-nov sigue invisible para el censo, o el 1686 arrastra al 16860.');
}

test('SCRUM-804b · los artefactos se sacan del TEXTO de la entrada, no del número del ticket', () => {
  const entrada = 'Ver `tests/scrum999-x.test.mjs` y `src/modules/a/b.ts`, y también docs/master/SCRUM-1.md.';
  const rutas = artefactosQueNombra(entrada);
  for (const r of ['tests/scrum999-x.test.mjs', 'src/modules/a/b.ts', 'docs/master/SCRUM-1.md']) {
    assert.ok(rutas.includes(r), `🔴 no ve la ruta \`${r}\` que la entrada nombra.`);
  }
  assert.deepEqual(artefactosQueNombra('Sin ninguna ruta aquí.'), [],
    '🔴 inventa rutas donde no las hay.');

  // 🔴 SCRUM-804j · LA ENTRADA NO ES ARTEFACTO DE SÍ MISMA. `docs/master/SCRUM-N.md` casaba como
  // «fichero propio» (`SCRUM-N.` con la `i`), así que la rama «entrada sin artefactos → NO DECIDIBLE»
  // no se alcanzaba nunca: medido el 18-nov, 10 tickets salían DENTRO sólo por su registro.
  const f = clasificar(777, { ...SIN_NADA, ficheros: ['docs/master/SCRUM-777.md', 'src/otra/cosa.ts'], entrada: 'Un registro sin rutas.' });
  assert.equal(f.cubo, NO_DECIDIBLE,
    `🔴 un ticket cuya única evidencia es su propia entrada sale ${f.cubo} (${f.motivo}). La entrada `
    + 'dice que alguien escribió un registro, no que la obra esté en main.');
  assert.match(f.motivo, /NINGÚN artefacto comprobable/,
    '🔴 sale NO DECIDIBLE pero por otro motivo: la rama de «entrada sin artefactos» sigue sin ejecutarse.');
});

test('SCRUM-1759 · 🔴 una entrada que sólo se cita A SÍ MISMA no prueba que la obra esté en main', () => {
  // El otro camino de SCRUM-804j: allí la entrada contaba como fichero propio, aquí como ruta citada.
  // Los tres casos medidos por S5 al entregar 804j, con la forma en que se citan.
  for (const n of [452, 466, 862]) {
    const propia = `docs/master/SCRUM-${n}.md`;
    const ctx = { ...SIN_NADA, ficheros: [propia, 'docs/master/SCRUM-1.md', 'src/otra/cosa.ts'] };
    const sola = clasificar(n, { ...ctx, entrada: `Registro: \`${propia}\`.` });
    assert.equal(sola.cubo, NO_DECIDIBLE, `🔴 SCRUM-${n} sale ${sola.cubo} (${sola.motivo}) y su única prueba es su propia entrada.`);
    assert.match(sola.motivo, /NINGÚN artefacto comprobable \(0 rutas citadas/, '🔴 la propia entrada se sigue contando entre las rutas citadas.');
    // CONTROL: lo que se descarta es LA PROPIA, no `docs/master/` entero ni las demás rutas.
    for (const otra of ['src/otra/cosa.ts', 'docs/master/SCRUM-1.md']) {
      const con = clasificar(n, { ...ctx, entrada: `Registro: \`${propia}\`, y \`${otra}\`.` });
      assert.equal(con.cubo, DENTRO, `🔴 SCRUM-${n} cita ${otra}, que está en main, y sale ${con.cubo}.`);
      assert.match(con.motivo, /1\/1 artefactos/, '🔴 la cuenta de artefactos incluye la propia entrada.');
    }
  }
});

// ═══ 🔴 EL SUELO Y LOS DOS CONTROLES, sobre el árbol de verdad ══════════════════════════════

test('SCRUM-804b · 🔴 SUELO y CONTROLES: el criterio reconoce lo que SÍ está y lo que NO', (t) => {
  const negativo = negativoVivo();
  if (negativo.ciego) ciego(negativo.ciego);
  const NEGATIVO = negativo.n;
  const { censo: c, ciego: censoCiego } = censarConMotivo([...POSITIVOS, NEGATIVO], { foto: fotoDelRemoto() });
  if (censoCiego) ciego(censoCiego);
  t.diagnostic(linea(c));

  // 🔴 SUELO: cero DENTRO es ceguera, no un tablero limpio.
  assert.ok(c.dentro.length > 0,
    '🔴 CIEGO: el censo no clasifica NINGÚN ticket como DENTRO, y entre los mirados hay dos que '
    + 'están cerrados y mergeados. «0 dentro» y «no sé mirar» se leen igual.');

  // ✅ POSITIVO: los que sé cerrados salen DENTRO.
  for (const n of POSITIVOS) {
    const f = c.filas.find((x) => x.n === n);
    assert.equal(f.cubo, DENTRO,
      `🔴 SCRUM-${n} está cerrado y mergeado y el criterio lo saca ${f.cubo} (${f.motivo}). Si no `
      + 'reconoce un ticket que SÍ está, no está midiendo: está opinando.');
  }

  // 🔴 NEGATIVO: el que tiene rama viva sin mergear sale FUERA.
  if (NEGATIVO === null) {
    // 🔴 No hay ni una rama viva en el remoto, así que este control NO SE PUEDE MONTAR. Se dice
    // con esas palabras: un negativo que no se ejercita y pasa callando es verde sin ganar.
    t.skip('⚠️ SIN NEGATIVO: hoy no hay ninguna rama sin mergear en origin, así que el control '
      + 'de «rama viva → FUERA» no se ha ejercitado. No es un verde: es que no había caso.');
    return;
  }
  const neg = c.filas.find((x) => x.n === NEGATIVO);
  assert.ok(neg, `🔴 el censo no trae fila para SCRUM-${NEGATIVO}, que SÍ tiene rama viva sin `
    + 'mergear. Un ticket con obra abierta que no aparece en el censo es el peor de los casos: '
    + 'no sale mal clasificado, sale invisible.');
  assert.equal(neg.cubo, FUERA,
    `🔴 SCRUM-${NEGATIVO} tiene rama viva SIN mergear y el criterio lo saca ${neg.cubo} `
    + `(${neg.motivo}). Un censo que da por DENTRO lo que no está cierra tickets vivos.`);
  assert.match(neg.motivo, /rama viva SIN mergear/,
    '🔴 sale FUERA pero por otro motivo: el veredicto acierta por casualidad.');
});

// ═══ 🔴 `FUERA` EXIGE EVIDENCIA POSITIVA ════════════════════════════════════════════════════

test('SCRUM-804b · 🔴 «no encuentro marca» NO es FUERA: va a NO DECIDIBLE, del lado malo', () => {
  // Un número que con toda seguridad no tiene rama, ni entrada, ni ficheros, ni commits.
  const inventado = 999999;
  const { censo: c, ciego: censoCiego } = censarConMotivo([inventado], { foto: fotoDelRemoto() });
  if (censoCiego) ciego(censoCiego);
  const f = c.filas.find((x) => x.n === inventado);

  assert.equal(f.cubo, NO_DECIDIBLE,
    `🔴 un ticket del que NO se encuentra NADA sale como ${f.cubo}. Eso es exactamente el defecto `
    + 'que tuvo la primera versión de este censo: confundir «no he encontrado marca» con «el '
    + 'trabajo no está». Un trabajo sin número puede estar entero, y mandarlo a FUERA hace '
    + 'reabrir trabajo ya hecho.');
  assert.notEqual(f.cubo, FUERA,
    '🔴 (imposible: el mismo valor no puede ser los dos)');
});

// ═══ EL REPARTO, que es el entregable ═══════════════════════════════════════════════════════

test('SCRUM-804b · 🔴 el censo DECLARA su reparto, y las clases SUMAN', (t) => {
  const negativo = negativoVivo();
  if (negativo.ciego) ciego(negativo.ciego);
  const { censo: c, ciego: censoCiego } = censarConMotivo([...POSITIVOS, negativo.n, 41, 534, 691], { foto: fotoDelRemoto() });
  if (censoCiego) ciego(censoCiego);
  t.diagnostic(linea(c));
  for (const f of c.filas) t.diagnostic(`  SCRUM-${String(f.n).padEnd(6)} ${f.cubo.padEnd(13)} ${f.motivo.slice(0, 95)}`);

  assert.equal(c.dentro.length + c.fuera.length + c.noDecidibles.length, c.filas.length,
    '🔴 las clases no suman: el reparto pierde tickets.');
  assert.equal(c.filas.length, c.poblacion,
    '🔴 se miran más tickets de los que se clasifican, o al revés.');
});
