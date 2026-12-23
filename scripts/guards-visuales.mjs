#!/usr/bin/env node
// scripts/guards-visuales.mjs — SCRUM-522
//
// LA PUERTA. Corre los guards de navegador y FALLA si alguno cae.
//
// ── EL PROBLEMA QUE CIERRA ───────────────────────────────────────────────────────────────────
// Nueve guards de navegador quedaban fuera de `npm test` por lentos. Figuraban como cobertura y
// sólo protegían si alguien se acordaba de lanzarlos a mano. Medido: **ninguno de los nueve
// corría en CI**, así que un PR podía romper lo que vigilan y mergear en verde.
//
// ── POR QUÉ NO VALÍA `censo:guards-navegador`, QUE YA LOS EJECUTA ────────────────────────────
// 🔴 Porque MIDE, no juzga. Imprime «verdes: 7 · no verdes: 2» y sale con 0. Engancharlo al
//    workflow habría dado un job VERDE con dos guards rojos dentro — el mismo problema con una
//    capa más de pintura. Aquí el código de salida es el producto.
//
// ── EL REPARTO QUE ELIGIÓ ESTA SALIDA, MEDIDO ───────────────────────────────────────────────
// La duda era si los ~50 s son comprobación o son nueve arranques de navegador (cinco de ellos
// para cargar el MISMO `/index.html`). Medido con procesos reales, mediana de 5:
//
//     levantar el navegador y cerrarlo ....... 0,96 s   → ×9 = 8,7 s = 16 % del total
//     comprobación real ...................... 45,3 s          = 84 %
//     cargar /index.html con el navegador ya abierto ... 0,29 s
//     compartir una sesión para los cinco ahorraría ..... 3,84 s (7 %)
//
// **El coste es la comprobación, no el arranque.** Por eso la salida no es hacerlos más rápidos
// —no hay de dónde—, sino ponerlos donde protejan. Compartir sesión ahorra un 7 % y a cambio
// acopla nueve guards independientes: no compensa hoy.
//
// ── Y POR QUÉ AQUÍ Y NO DENTRO DE `npm test` ────────────────────────────────────────────────
// Meterlos en la tanda con un salto por variable deja el bucle local el doble de largo, o un
// salto que puede llevar meses apagado sin que nadie lo vea. Como job propio del workflow: corren
// en CADA PR, el bucle local sigue rápido, y su rojo llega con nombre propio en vez de
// confundirse con un test.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { resolverNavegador, SALIDA_NO_ENCONTRADO, SALIDA_NO_ARRANCA, MARCA_ARRANQUE, topeDeArranque,
  calentarNavegador, lineaDeCalentamiento, avisoDeCalentamientoFallido, topeDeCalentamiento } from './_navegador.mjs';
// Se REUSA en vez de escribir una tercera copia: ya vive exportada en los guards de Prisma, y
// su import es inocuo por construccion (su propio cuerpo esta detras de esta misma guarda).
import { esInvocacionDirecta } from './_prisma-client-guard.mjs';
import { esDeNavegador, ficheroDe } from './_solape-de-guards.mjs';
// SCRUM-639 · el 4 de SCRUM-620 NO estaba importado aquí, así que un guard que no pudo
// levantar su servidor se pintaba `rojo(4)` — con la palabra «rojo» delante, que es
// justamente la que significa «he encontrado defectos».
import { SALIDA_SIN_SERVIDOR } from './_servidor.mjs';
import { leerVeredicto, veredictoDe, SALIDA_HALLAZGO, SALIDA_VERDE } from './_hallazgos-y-ciegos.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const TOPE_MS = Number(process.env.GUARDS_VISUALES_TOPE_MS || 240000);

const pkg = JSON.parse(fs.readFileSync(path.join(RAIZ, 'package.json'), 'utf8'));
const scripts = pkg.scripts || {};

/**
 * Los que quedan FUERA de la tanda. Derivado, no a mano: se mira si `test` o `pretest` los
 * mencionan. Lo que corre la tanda ya está vigilado y no hace falta repetirlo aquí.
 */
export function fueraDeLaTanda(s = scripts) {
  const tanda = String(s.test || '') + ' ' + String(s.pretest || '');
  return Object.keys(s)
    .filter((k) => k.startsWith('guard:') && esDeNavegador(s, k))
    .filter((k) => !tanda.includes(k) && !tanda.includes(ficheroDe(s, k) || '\x00'));
}

// ═════════════════════════════════════════════════════════════════════════════════════════════
// 🔴 SCRUM-639 · EL VOCABULARIO SALE DE LA PUERTA.
//
// LO QUE PASABA, literal del runner:
//
//     ✖ guard:contraste   30.1 s   arranque 30.0 s   NO ARRANCA
//     🔴 NO PUDE ARRANCARLO: el navegador ESTÁ y no levanta.
//     Error: Process completed with exit code 1.
//
// La puerta SABÍA que no se había medido nada, lo IMPRIMÍA con esas palabras, y luego salía
// con el mismo 1 que usa para «he encontrado defectos». Desde fuera —que es desde donde se
// mira— las dos cosas eran idénticas. Costó dos días tratando tres PR como sospechosas.
//
// ⚠️ Y NO ERA UNA POLÍTICA DE SALIDA DELIBERADA. Lo que sí está decidido y documentado, en
// este fichero y en `//guards:visuales` de package.json, es que **un guard no verde hace
// fallar el job** («no supo mirar» no es «ha vigilado»). Eso NO se toca: sigue fallando.
// Lo que no estaba escrito en ninguna parte es que todos los fallos compartieran el 1 — y el
// propio fichero ya lo contradecía, porque para SU PROPIA ceguera (lista vacía, sin
// navegador) ya salía con 2. El vocabulario estaba aquí; simplemente no se propagaba desde
// los hijos. Esto lo propaga.
// ═════════════════════════════════════════════════════════════════════════════════════════════

/** Qué significa cada código, y —lo que importa— si el guard LLEGÓ a medir con él. */
export const VOCABULARIO = new Map([
  [0, { etiqueta: 'verde', midio: true }],
  [1, { etiqueta: 'rojo', midio: true }],
  [SALIDA_NO_ENCONTRADO, { etiqueta: 'CIEGO', midio: false }],
  [SALIDA_NO_ARRANCA, { etiqueta: 'NO ARRANCA', midio: false }],
  [SALIDA_SIN_SERVIDOR, { etiqueta: 'SIN SERVIDOR', midio: false }],
]);

/**
 * ¿Ese código significa que el guard llegó a medir? `null` es el tope de la puerta: no llegó.
 *
 * 🔴 UN CÓDIGO DESCONOCIDO CUENTA COMO DEFECTO, no como ceguera, y es deliberado. Las dos
 * equivocaciones no cuestan lo mismo: leer una ceguera como defecto hace perder tiempo
 * —lo que pasó—, pero leer un defecto como ceguera lo convierte en «cosa de infraestructura»,
 * se relanza el job, y el defecto acaba mergeando. Fail-closed en la dirección que importa.
 */
export function llegoAMedir(codigo) {
  if (codigo === null || codigo === undefined) return false;
  const v = VOCABULARIO.get(codigo);
  return v ? v.midio : true;
}

// ═════════════════════════════════════════════════════════════════════════════════════════════
// 🔴 SCRUM-1343 · UN HIJO QUE NO ARRANCA NO HA ENCONTRADO NADA.
//
// LO QUE PASÓ, literal de la puerta, el 1-oct-2026 (docs/evidencias/scrum1317/guards-visuales-cortado-por-memoria.txt):
//
//     ✖ guard:escalera-por-estado    0.0 s   (arranque: ?)   rojo(3221225794)        ← y seis más
//     37 guards · 443.8 s en serie   ·   30 verdes · 0 CIEGOS · 7 rojos
//     DEFECTOS (salida 1) · 7 guard(s) midieron y encontraron algo
//
// 3221225794 es 0xC0000142: el sistema se quedó sin memoria y esos siete procesos NO LLEGARON A
// INICIARSE. Ni una letra de salida. Y la puerta afirmó siete hallazgos, porque para ella «un código
// que no conozco» es un defecto (`llegoAMedir`, arriba). Esa regla está bien para lo que un GUARD
// decide decir; lo que no sabía es que hay códigos que no los dice el guard: los pone el SISTEMA.
//
// LA REGLA, y cada mitad con su motivo:
//   · el desenlace es DEL SISTEMA si el proceso no dio código (no se pudo crear, o lo mató una
//     señal) o si el código es un NTSTATUS de error (0xC0000000 en adelante): ningún guard sale
//     con eso, lo pone Windows cuando el proceso no se inicia o muere por fuera;
//   · si el sistema lo acabó y aun así el guard DIJO sus cuentas con hallazgos (`⟦veredicto⟧`),
//     es un rojo: midió y encontró, y que lo mataran después no borra lo encontrado;
//   · si el sistema lo acabó y no dejó NI UN BYTE, no arrancó: CIEGO, con su nombre;
//   · si el sistema lo acabó a medias (dejó salida, sin hallazgos dichos), no hay veredicto: CIEGO.
//
// ⚠️ EL LÍMITE, que es del ticket: «sin salida» SOLO no decide nada. Un guard que sale con 1 sin
// imprimir, o que revienta en su primera línea (node deja la traza y sale con 1), HA arrancado y
// sigue siendo rojo: ese 1 es suyo. Y lo que esta regla NO distingue —un proceso que no se creó de
// uno que el sistema mató nada más empezar, los dos sin una letra— cae del lado del CIEGO, que
// sigue tumbando la tanda: lo que cambia es que ya no afirma un defecto que nadie ha visto.
//
// ⚠️ LO QUE ESTO NO ARREGLA, y ya estaba medido (SCRUM-554, `_salida-de-guard.mjs`): en Windows un
// kill de fuera puede llegar como un estado corriente (1, 143), sin señal. Ese número no se
// distingue de uno elegido por el guard, y aquí sigue contando como rojo: es el lado cerrado de
// esta puerta, a propósito. El censo de SCRUM-554 hace lo contrario porque no bloquea nada; por
// eso su `estadoDeLaSalida` no se reusa aquí: es la regla opuesta, no la misma.
// ═════════════════════════════════════════════════════════════════════════════════════════════

// ═════════════════════════════════════════════════════════════════════════════════════════════
// 🔴 SCRUM-1343d · UN GUARD QUE REVIENTA ANTES DE MEDIR NO HA ENCONTRADO NADA — Y AQUÍ SE CAMBIÓ
// UNA DECISIÓN DE SCRUM-1343, A SABIENDAS.
//
// LO QUE PASÓ: `guard:firma-con-tramos` llevaba desde el 7-oct muriendo en 0,2 s, antes de abrir el
// navegador (su doble no traía `seriesYear`; SCRUM-1490c), y esta puerta lo pintaba `rojo(1)`. El
// 14-oct-2026 remataba «36 verdes · 0 CIEGOS · 2 rojos · Han medido y hay hallazgos». No había medido
// nada en una semana, y el instrumento decía de sí mismo lo contrario.
//
// SCRUM-1343 había decidido lo opuesto («reventar en la primera línea es rojo: ese 1 es suyo») por un
// miedo correcto: defecto → leído como ceguera → se relanza → mergea. ESO SIGUE IMPOSIBLE: una caída
// es un no-verde y la tanda cae igual (por la puerta del ciego); lo ata su propio test. Lo que cambia
// es sólo lo que la puerta AFIRMA: ya no dice «midió y encontró» de quien no midió.
//
// LA SEÑAL, medida y no razonada: Node escribe una línea final `Node.js vX.Y.Z` SÓLO cuando el
// proceso muere por una excepción no capturada (throw, `await` de primer nivel rechazado, promesa
// rechazada suelta). Un `process.exit(1)` decidido, un `exitCode = 1` o un guard que captura, imprime
// la traza y sale con 1, NO la escriben. Medido con Node v24.8.0 (local, Windows) y visto en el log de
// CI con v24.21.0. «Sin `⟦veredicto⟧`» a secas NO sirve: `guard:primera-pantalla` y
// `guard:completar-lleva-al-campo` salen con 1 por defectos REALES sin imprimirlo.
//
// ⚠️ EL TRUEQUE, declarado: una excepción que lanza el CÓDIGO DE PRODUCCIÓN con datos válidos (un
// defecto de verdad) sale también como «CAÍDO ANTES DE MEDIR» y no como rojo. No mergea —la tanda no
// sale verde— y la fila lleva la primera línea de la excepción para que se identifique antes de
// relanzar nada. Pero ya no cuenta entre los «rojos»: quien lea sólo esa cifra lo pierde.
// ⚠️ HACIA DÓNDE FALLA SI NODE CAMBIA: si una versión dejara de escribir la línea, la caída volvería a
// salir `rojo(1)` —lo de antes—: el lado cerrado, no un verde.
// ═════════════════════════════════════════════════════════════════════════════════════════════

/** La línea que Node escribe al final cuando el proceso muere por una excepción no capturada. */
export const FIRMA_DE_EXCEPCION = /^Node\.js v\d+\.\d+\.\d+\s*$/m;

/** La primera línea que nombra la excepción (`Error: …`, `TypeError: …`), para la fila. */
export function primeraLineaDeLaExcepcion(salida) {
  const m = String(salida).match(/^\s*((?:[A-Z]\w*)?Error\b.*)$/m);
  return m ? m[1].trim().slice(0, 140) : 'sin mensaje legible';
}

/** Desde aquí los códigos son NTSTATUS de error: los pone Windows, no el guard. */
export const SUELO_DEL_CODIGO_DEL_SISTEMA = 0xC0000000;

/** ¿Ese código lo ha puesto el sistema operativo y no el guard? */
export function esCodigoDelSistema(codigo) {
  return Number.isInteger(codigo) && codigo >= SUELO_DEL_CODIGO_DEL_SISTEMA;
}

/**
 * Qué le pasó a un hijo, a partir de lo que devuelve `spawnSync` y de lo que imprimió.
 *
 * PURA. Devuelve `{ estado, codigo, arranco }`: `codigo` es lo que leen `veredicto` y `recuento`
 * (`null` = no llegó a medir, la misma convención que ya usa el TOPE), y `arranco: false` sólo
 * cuando no consta que el proceso llegara a existir.
 */
export function desenlaceDelHijo(r, salida = '') {
  const error = r.error ? String(r.error.code || r.error.message || 'error') : null;
  if (error === 'ETIMEDOUT') return { estado: 'TOPE', codigo: null, arranco: true };

  // Lo que el guard llegó a DECIR manda sobre cómo acabó: se decide UNA vez, con la regla de la casa
  // (`veredictoDe`) y no con una tercera escrita aquí. Lo leen las dos ramas de abajo.
  const dicho = leerVeredicto(salida);
  let dijoHallazgos = false;
  if (dicho && veredictoDe(dicho).codigo === SALIDA_HALLAZGO) {
    dijoHallazgos = true;
  }

  const sinCodigo = r.status === null || r.status === undefined;
  if (!sinCodigo && !esCodigoDelSistema(r.status)) {
    // SCRUM-522 · TRES desenlaces malos y no dos. El 3 —«lo hay y no arranca»— tiene nombre propio
    // porque antes salía como `rojo(1)`, indistinguible de «he encontrado defectos».
    // SCRUM-639 · y el 4 entra en la escalera.
    const codigo = r.status;
    // SCRUM-1343d · reventó antes de decir hallazgos: no midió (cabecera de arriba).
    if (codigo === 1 && FIRMA_DE_EXCEPCION.test(String(salida))) {
      if (!dijoHallazgos) {
        return { estado: 'CAÍDO ANTES DE MEDIR (' + primeraLineaDeLaExcepcion(salida) + ')', codigo: null, arranco: true };
      }
    }
    const estado = codigo === SALIDA_VERDE ? 'verde'
      : (codigo === SALIDA_NO_ENCONTRADO ? 'CIEGO'
        : (codigo === SALIDA_NO_ARRANCA ? 'NO ARRANCA'
          : (codigo === SALIDA_SIN_SERVIDOR ? 'SIN SERVIDOR' : 'rojo(' + codigo + ')')));
    return { estado, codigo, arranco: true };
  }

  // De aquí abajo el final lo puso el sistema, no el guard.
  const como = error ? 'spawn ' + error
    : (sinCodigo ? 'señal ' + String(r.signal) : '0x' + r.status.toString(16).toUpperCase());
  // Lo dicho (arriba) manda sobre cómo acabó.
  if (dijoHallazgos) {
    return { estado: 'rojo(' + como + ')', codigo: SALIDA_HALLAZGO, arranco: true };
  }
  if (String(salida).trim() === '') return { estado: 'PROCESO NO ARRANCÓ (' + como + ')', codigo: null, arranco: false };
  // No dice «matado»: un 0xC0000005 es un proceso que se cayó, no uno que alguien mató. Dice lo que consta.
  return { estado: 'CORTADO POR EL SISTEMA (' + como + ')', codigo: null, arranco: true };
}

/**
 * El veredicto de la tanda entera: qué código saca el PROCESO y con qué palabras.
 *
 * PURA y sin `process`, para que el control de las dos direcciones corra en `npm test` en
 * milisegundos en vez de necesitar nueve navegadores — que es lo que hoy hace que nadie lo
 * ejercite. La reproducción de punta a punta está en `docs/master/SCRUM-639.md`.
 *
 * LA REGLA, y su motivo:
 *   · nadie no-verde ......................... 0
 *   · alguien MIDIÓ y encontró algo .......... 1, aunque otros se quedaran ciegos. Un defecto
 *     no se puede relanzar hasta que desaparezca; y que la cobertura fue parcial se DICE.
 *   · nadie midió ............................ el código de la ceguera (2, 3 o 4), para que
 *     «no llegué a medir» tenga puerta propia. Si los ciegos no coinciden entre ellos, o si
 *     no dieron código (tope), sale 2 — que es el «no supe mirar» que esta puerta YA usaba
 *     para su propia ceguera, no un número nuevo.
 */
export function veredicto(filas) {
  const noVerdes = filas.filter((f) => f.estado !== 'verde');
  if (noVerdes.length === 0) {
    return { codigo: 0, midio: true, titulo: 'VERDE', detalle: 'los ' + filas.length + ' guards de navegador están verdes.', ciegos: 0, defectos: 0 };
  }
  const conDefecto = noVerdes.filter((f) => llegoAMedir(f.codigo));
  const ciegos = noVerdes.filter((f) => !llegoAMedir(f.codigo));

  // SCRUM-1343 · qué manda entre «alguien encontró» y «alguien no midió» lo dice la regla de la
  // casa (`veredictoDe`), la misma que usan los guards: aquí no se vuelve a escribir el orden.
  if (veredictoDe({ hallazgos: conDefecto, ciegos }).codigo === SALIDA_HALLAZGO) {
    const quienes = conDefecto.map((f) => f.g).join(', ');
    return {
      codigo: 1, midio: true, defectos: conDefecto.length, ciegos: ciegos.length,
      titulo: 'DEFECTOS (salida 1) · ' + conDefecto.length + ' guard(s) midieron y encontraron algo',
      detalle: 'Han medido y hay hallazgos: ' + quienes + '.'
        + (ciegos.length ? ' ⚠️ Y ADEMÁS ' + ciegos.length + ' guard(s) NO llegaron a medir (' + ciegos.map((f) => f.g + ': ' + f.estado).join(', ') + '), así que esta tanda NO es la lista completa de defectos.' : ''),
    };
  }

  const codigos = [...new Set(ciegos.map((f) => f.codigo).filter((c) => c !== null && c !== undefined))];
  const codigo = codigos.length === 1 ? codigos[0] : SALIDA_NO_ENCONTRADO;
  const etiqueta = VOCABULARIO.get(codigo) ? VOCABULARIO.get(codigo).etiqueta : 'CIEGO';
  return {
    codigo, midio: false, defectos: 0, ciegos: ciegos.length,
    titulo: 'NO MEDIDO (salida ' + codigo + ') · ' + etiqueta + ' en ' + ciegos.length + ' guard(s)',
    // SCRUM-1343 · con verdes en la fila, «NINGUN guard llegó a medir» era otra frase falsa: el
    // 1-oct habría salido con 30 verdes delante.
    detalle: (filas.length > noVerdes.length
      ? 'De los ' + noVerdes.length + ' que no están verdes, NINGUNO llegó a medir: '
      : 'NINGUN guard llegó a medir: ') + ciegos.map((f) => f.g + ': ' + f.estado).join(', ')
      + '. Esto NO es un hallazgo de contraste ni de accesibilidad: '
      + (filas.length > noVerdes.length ? 'en ésos ' : '') + 'no se ha comprobado nada.'
      + (codigos.length > 1 ? ' (Los ciegos no coinciden entre ellos, así que sale el 2 genérico.)' : ''),
  };
}

// ═════════════════════════════════════════════════════════════════════════════════════════════
// 🔴 SCRUM-1313 · EL RECUENTO DECÍA DOS COSAS Y PASABAN TRES.
//
// LO QUE PASABA, literal de la puerta, en local y en CI, desde el 29-sep-2026:
//
//     37 guards · 612.7 s en serie   ·   verdes: 33 · no verdes: 4
//
// Esos 4 no habían encontrado nada: no habían podido MIRAR (el editor del documento suelto no se
// pintaba en su arnés). Ese «no verdes» se leyó de las dos maneras equivocadas —«cuatro fallan» y
// «33 de 37, casi todo bien»— y el job de CI estuvo dos días en rojo tratado como «un rojo que ya
// se conoce». El vocabulario para distinguirlo vivía aquí desde SCRUM-639 (`llegoAMedir`) y la
// línea del total no lo usaba: es la TERCERA vez que esta puerta sabe algo y no lo dice.
//
// Son tres cosas y se cuentan las tres, SIEMPRE, también cuando alguna es cero: un «0 rojos»
// escrito es una medición; un rojo que no se nombra es un hueco.
// ═════════════════════════════════════════════════════════════════════════════════════════════

/**
 * Cuántos guards están verdes, cuántos NO LLEGARON A MEDIR y cuántos midieron y encontraron algo.
 *
 * PURA, como `veredicto`, y con la MISMA regla (`llegoAMedir`): si la línea del total y el código
 * de salida clasificaran cada uno por su cuenta, acabarían discrepando.
 *
 * «CIEGOS» junta todo lo que no midió —CIEGO, NO ARRANCA, SIN SERVIDOR, TOPE—; si no son todos
 * del mismo tipo, el desglose va entre paréntesis.
 *
 * 🔴 SCRUM-1320 · LO QUE ESTE RECUENTO NO SABÍA, y estaba declarado aquí mismo: un guard que juzga
 * VARIOS casos y se queda ciego en UNO salía por la puerta del ciego aunque en los demás hubiera
 * encontrado defectos, porque su cola miraba `ciegos` antes que `hallazgos`. Contaba como CIEGO
 * con cinco defectos dentro. Ahora ese guard sale con el código del hallazgo y DICE sus dos
 * cuentas (`_hallazgos-y-ciegos.mjs`); aquí cuenta como rojo, y si además dejó casos sin medir el
 * recuento lo pone al lado, para que «1 rojo» no se lea como la lista completa de sus defectos.
 */
export function recuento(filas) {
  const noVerdes = filas.filter((f) => f.estado !== 'verde');
  const rojos = noVerdes.filter((f) => llegoAMedir(f.codigo));
  const ciegos = noVerdes.filter((f) => !llegoAMedir(f.codigo));
  const verdes = filas.length - noVerdes.length;
  const rojosConCiegos = rojos.filter((f) => f.cuentas && f.cuentas.ciegos > 0);

  const porTipo = new Map();
  for (const f of ciegos) porTipo.set(f.estado, (porTipo.get(f.estado) || 0) + 1);
  const desglose = porTipo.size > 1 || (porTipo.size === 1 && !porTipo.has('CIEGO'))
    ? ' (' + [...porTipo].map(([tipo, n]) => n + ' ' + tipo).join(' · ') + ')'
    : '';

  // SCRUM-1343 · la cuenta que faltaba: cuántos MIDIERON y cuántos ni arrancaron. Las tres partes
  // suman el total, y la línea sale SIEMPRE, también con ceros: si sólo saliera cuando alguno no
  // arranca, que no esté no distinguiría «todos arrancaron» de «alguien quitó la cuenta».
  const midieron = verdes + rojos.length;
  const noArrancaron = ciegos.filter((f) => f.arranco === false).length;
  const sinMedir = ciegos.length - noArrancaron;

  return {
    total: filas.length, verdes, ciegos: ciegos.length, rojos: rojos.length, rojosConCiegos: rojosConCiegos.length,
    midieron, noArrancaron, sinMedir,
    lineaDeArranque: midieron + (midieron === 1 ? ' guard midió' : ' guards midieron')
      + ' · ' + noArrancaron + (noArrancaron === 1 ? ' no arrancó' : ' no arrancaron')
      + ' · ' + sinMedir + (sinMedir === 1 ? ' arrancó y no llegó a medir' : ' arrancaron y no llegaron a medir'),
    linea: verdes + (verdes === 1 ? ' verde' : ' verdes')
      + ' · ' + ciegos.length + (ciegos.length === 1 ? ' CIEGO' : ' CIEGOS') + desglose
      + ' · ' + rojos.length + (rojos.length === 1 ? ' rojo' : ' rojos')
      + (rojosConCiegos.length ? ' (' + rojosConCiegos.length + ' con casos sin medir)' : ''),
  };
}

/**
 * Lo que la tabla pinta detrás del estado de un guard no verde: sus dos cuentas, si las dijo.
 * Vacío para los verdes y para el guard que no emite la marca — eso no es tirar nada: no la había.
 */
export function cuentasDeLaFila(estado, cuentas) {
  if (estado === 'verde' || !cuentas) return '';
  return ' · ' + cuentas.hallazgos + (cuentas.hallazgos === 1 ? ' hallazgo' : ' hallazgos')
    + ' · ' + cuentas.ciegos + (cuentas.ciegos === 1 ? ' ciego' : ' ciegos');
}

/**
 * La fila de un guard DECLARADO cuyo fichero no está en el disco (SCRUM-1313).
 *
 * Antes ese caso sumaba un fallo y NO dejaba fila: el recuento se calculaba sobre una población
 * más corta que la lista, y `veredicto` —que sólo ve filas— podía contestar «VERDE» con un guard
 * sin correr. Es un ciego como cualquier otro: no supo mirar.
 */
export function filaDeFicheroAusente(g) {
  // SCRUM-1343 · sin fichero no hubo proceso: cuenta entre los que no arrancaron.
  return { g, ms: 0, estado: 'CIEGO', codigo: SALIDA_NO_ENCONTRADO, arranco: false, arranque: null, marca: null,
    salida: '   🔴 CIEGO · ' + g + ': está declarado y su fichero no está en el disco.' };
}

/**
 * Que la distinción se vea SIN abrir el log.
 *
 * Una ANOTACIÓN de GitHub Actions sale en la pestaña de checks del PR, y el RESUMEN se
 * renderiza en la página del run: los dos se leen sin entrar en la salida del job. Es el
 * mismo mecanismo que ya usa `.github/workflows/zona-roja.yml` (y que vigila
 * `tests/scrum168-zona-roja.test.mjs`), reusado en vez de inventar un segundo.
 *
 * Se emite desde AQUÍ y no desde el workflow a propósito: el workflow sólo ve un código de
 * salida y no sabe distinguir los desenlaces; este fichero sí. Y en local no se emite nada,
 * para no ensuciar una salida que alguien pueda estar leyendo.
 */
export function anuncio(v, cuenta = null) {
  // SCRUM-1313 · el recuento va DELANTE del detalle, en la anotación y en el resumen: es lo que se
  // lee desde la pestaña de checks, que es donde «un rojo que ya se conoce» se dio por sabido.
  const detalle = (cuenta ? cuenta.linea + '. ' : '') + String(v.detalle);
  const cuerpo = detalle.replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
  return { anotacion: '::error title=' + v.titulo + '::' + cuerpo,
    resumen: '### 🔴 guards de navegador — ' + v.titulo + '\n\n' + detalle + '\n' };
}

// ═════════════════════════════════════════════════════════════════════════════════════════════
// 🔴 SCRUM-645 · LA PUERTA TIRABA LOS TRAMOS, Y ES LA SEGUNDA VEZ QUE TIRA INFORMACIÓN
//
// SCRUM-642 partió `⟦arranque⟧` en tramos —`proceso+ws` y `primera-página`, cada uno con su
// propio presupuesto de tope— para poder saber DÓNDE se va el tiempo del arranque en frío. Y
// aquí no se veía ni uno: esta puerta reproduce la salida cruda del guard **sólo cuando NO sale
// verde**, y para los verdes pinta su propia columna con el total reformateado. Medido en una
// tanda real con el tope a 180 s: **0 apariciones de `proceso+ws`, 9 de la columna de la puerta.**
//
// O sea que el guard SÍ emitía el desglose y la puerta lo tiraba. Y no es la primera: en
// SCRUM-639 el vocabulario de códigos existía dentro y no salía fuera. Dos veces es un patrón,
// y por eso esto no se arregla sólo pintando: se pone un TRINQUETE.
//
// ── EL TRINQUETE, Y POR QUÉ LA LISTA SE ESCRIBE A MANO ───────────────────────────────────────
// 🔴 `TRAMOS_QUE_LA_TABLA_PINTA` **NO se importa de `_navegador.mjs` a propósito.** Si la puerta
// heredara la lista de quien emite, un tramo nuevo entraría aquí solo: o se pintaría sin que
// nadie hubiera decidido enseñarlo, o —peor— caería en un hueco y se tragaría en silencio, que
// es exactamente el defecto que este ticket cierra. Escrita a mano, un tramo que esta tabla no
// conoce **PARA LA TANDA** y obliga a decidir. Duplicar la lista es el precio del trinquete, y
// se paga a sabiendas.
// ═════════════════════════════════════════════════════════════════════════════════════════════

/** Los tramos que esta tabla sabe pintar. Ver arriba: se escribe a mano, no se importa. */
export const TRAMOS_QUE_LA_TABLA_PINTA = ['proceso+ws', 'primera-página'];

/**
 * Lee la línea de `⟦arranque⟧` ENTERA, no sólo el total.
 *
 * Devuelve `null` si el guard no emitió marca — eso no es tirar nada, es que no había. Si la
 * emitió pero trae algo que esta tabla no sabe nombrar, sale en `desconocidos` y el trinquete
 * de abajo se encarga.
 */
export function leerArranque(salida, marca = MARCA_ARRANQUE) {
  // 🔴 SCRUM-673 · LA ULTIMA, NO LA PRIMERA. Esto era `.find()`, o sea la PRIMERA marca, y las
  // siguientes se tiraban EN SILENCIO. Con eso el informe se contradecia a si mismo: un guard
  // que arranco bien (0,3 s) y despues murio esperando emitia DOS marcas, y la tabla pintaba
  // «COMPLETA · proceso+ws 0.3 s» debajo de una fila que decia NO ARRANCA. Quien leia solo el
  // desglose concluia que habia arrancado bien.
  //
  // El desenlace de un arranque es el ULTIMO emitido. Y desde que hay REINTENTOS (parte A)
  // esto deja de ser raro: un arranque con dos intentos emite dos marcas SIEMPRE, y con
  // `.find()` la tabla se quedaria congelada en el primer intento fallido.
  const todas = String(salida || '').split(String.fromCharCode(10)).filter((l) => l.includes(marca));
  const linea = todas.length ? todas[todas.length - 1] : undefined;
  // Los intentos anteriores NO se tiran: se cuentan, para que la tabla diga «costo dos».
  const intentos = todas.length;
  if (!linea) return null;
  const cabecera = linea.match(new RegExp(marca + ' ([0-9.]+) s (COMPLETA|CORTADA EN «([^»]+)»)'));
  if (!cabecera) {
    // Hay marca y no se entiende. NO se cae al total a secas: eso es justo tragarse lo que no
    // se sabe leer, y volveríamos a la columna de un solo número sin que nadie se entere.
    const soloTotal = linea.match(new RegExp(marca + ' ([0-9.]+)'));
    return {
      total: soloTotal ? Number(soloTotal[1]) : null,
      desenlace: null, cortadoEn: null, tramos: [], desconocidos: [linea.trim()], intentos,
    };
  }
  const desconocidos = [];
  const cortadoEn = cabecera[3] || null;
  if (cortadoEn && !TRAMOS_QUE_LA_TABLA_PINTA.includes(cortadoEn)) desconocidos.push(cortadoEn);

  const tramos = [];
  for (const trozo of linea.slice(cabecera.index + cabecera[0].length).split(' · ')
    .map((t) => t.trim()).filter(Boolean)) {
    const nombre = TRAMOS_QUE_LA_TABLA_PINTA.find((t) => trozo.startsWith(t + ' '));
    if (nombre) tramos.push({ nombre, valor: trozo.slice(nombre.length).trim() });
    else desconocidos.push(trozo);
  }
  return {
    total: Number(cabecera[1]),
    desenlace: cabecera[2].startsWith('CORTADA') ? 'CORTADA' : 'COMPLETA',
    cortadoEn, tramos, desconocidos, intentos,
  };
}

/**
 * La segunda línea de la tabla: el desglose, TAMBIÉN para los guards verdes — que es el ticket.
 * `null` cuando no hay marca, para no ensuciar la tabla con una línea vacía.
 */
export function lineaDeTramos(a) {
  if (!a || !a.desenlace) return null;
  return '       └ arranque ' + a.desenlace + (a.cortadoEn ? ' EN «' + a.cortadoEn + '»' : '')
    + a.tramos.map((t) => ' · ' + t.nombre + ' ' + t.valor).join('')
    // SCRUM-673 · si costo mas de un intento, se DICE: un arranque que necesito reintentar es
    // un runner cargado, y esa senal es la que hay que ver acumularse ANTES de que vuelva a
    // tumbar el CI. Callarla seria volver a tirar informacion que el guard si emite.
    + (a.intentos > 1 ? ' · ' + a.intentos + ' intentos' : '');
}

/**
 * SCRUM-1603e · LAS CIFRAS que un guard mide para compararlas entre máquinas (`⟦caja⟧`, que escribe
 * `lineasDeCampos` en `_censo-distintos.mjs`). Un guard verde no vuelca su salida, y sin esto su cifra
 * no sale en el log del CI. Sólo las líneas marcadas: volcar entera la de todos llenaría el log.
 */
const MARCA_CIFRA = '⟦caja⟧';
function lineasDeCifra(salida) {
  return salida.split(/\r?\n/).filter((l) => l.includes(MARCA_CIFRA)).map((l) => '       └ ' + l.trim());
}

/**
 * EL TRINQUETE. Qué guards emitieron algo que esta tabla no sabe pintar.
 *
 * PURA, como `veredicto`, para que el control corra en `npm test` en milisegundos en vez de
 * necesitar nueve navegadores — que es lo que hace que un guard así no lo ejercite nadie.
 */
export function loQueLaTablaNoSabePintar(filas) {
  return filas
    .filter((f) => f.marca && f.marca.desconocidos && f.marca.desconocidos.length > 0)
    .map((f) => ({ g: f.g, desconocidos: f.marca.desconocidos }));
}

// ═════════════════════════════════════════════════════════════════════════════════════════════
// 🔴 SCRUM-522 (24-ago-2026) · DE AQUÍ ABAJO SÓLO SE EJECUTA SI ESTO SE LANZA COMO SCRIPT.
//
// LO QUE PASABA, y es el segundo fallo que trajo este ticket de vuelta: todo esto estaba en el
// nivel superior del módulo, y `tests/scrum522-guards-fuera-de-la-tanda.test.mjs` hace
//
//     import { fueraDeLaTanda } from '../scripts/guards-visuales.mjs';
//
// O sea que **IMPORTAR la puerta la EJECUTABA**: el test lanzaba los nueve guards y luego moría
// en el `process.exit` del final. En el runner tardó 68 s y salió como `'test failed'` a nivel de
// FICHERO, sin nombrar un solo assert — porque no falló ningún assert: se murió el proceso.
//
// Y no era «lo mismo que el fallo del navegador» aunque lo pareciera. Se midió: con `EDGE_PATH`
// rota —un fallo DISTINTO del sandbox de CI— el fichero de test se cae exactamente igual. Son
// dos causas, y ésta sobrevive al arreglo de la otra: sin esta guarda, importar la puerta seguiría
// metiendo los nueve guards DENTRO de `npm test`, que es justo lo que el diseño de este fichero
// dice que evita a propósito («por qué aquí y no dentro de npm test», arriba).
//
// `esInvocacionDirecta` se REUSA en vez de reescribirse: compara rutas resueltas y no texto,
// porque `import.meta.url` viene percent-encodeada y `argv[1]` no — en cualquier ruta con un
// espacio la comparación ingenua da `false` y el fichero se vuelve un no-op silencioso. Esa
// trampa ya costó un `pretest` que pasaba sin comparar nada (SCRUM-429).
// ═════════════════════════════════════════════════════════════════════════════════════════════
if (!esInvocacionDirecta(import.meta.url, process.argv[1])) {
  // Importado: se exporta `fueraDeLaTanda` y NADA MÁS. Ni un spawn, ni un exit.
} else {
  await puerta();
}

/**
 * `puppeteer-core` PEREZOSO, y con suelo. Hasta hoy esta puerta no lo necesitaba: lanza procesos
 * hijo, y cada guard carga el suyo. Un import duro en la cabecera la volvería inarrancable allí
 * donde no esté instalado, y entonces los nueve guards dejarían de correr **por culpa del
 * calentamiento** — que es exactamente lo que un calentamiento no puede poder hacer.
 *
 * Si no está, no se cae: se devuelve `null` y el calentamiento se salta diciéndolo.
 */
export async function puppeteerDelCalentamiento(importar = (n) => import(n)) {
  try {
    const m = await importar('puppeteer-core');
    return m.default || m;
  } catch {
    return null;
  }
}

async function puerta() {
const lista = fueraDeLaTanda();

// ── 🔴 SUELO ────────────────────────────────────────────────────────────────────────────────
// «Todos los guards corren» y «no supe mirar los scripts» son el mismo resultado con
// significados opuestos. Un cero aquí sería el segundo disfrazado del primero.
if (lista.length === 0) {
  console.error('🔴 CIEGO: cero guards de navegador fuera de la tanda.');
  console.error('   O se han metido todos en `npm test` —y entonces esta puerta sobra y hay que');
  console.error('   retirarla a mano—, o el detector dejó de reconocerlos por su //comentario.');
  console.error('   No se anuncia «todo corre» sobre una lista vacía.');
  process.exit(2);
}

// ── Y QUE HAYA NAVEGADOR, dicho antes de empezar ────────────────────────────────────────────
const nav = resolverNavegador();
if (!nav.ok) {
  console.error('🔴 NO SUPE MIRAR: ' + nav.motivo);
  process.exit(2);
}

console.log('guards de navegador FUERA de `npm test`: ' + lista.length);
console.log('navegador: ' + nav.quien + ' → ' + nav.ruta + '\n');

// ── 🔴 SCRUM-626 · SE CALIENTA EL NAVEGADOR ANTES DE LA FILA ─────────────────────────────────
//
// EL SITIO ES ÉSTE y no otro: ya se sabe que HAY navegador (`resolverNavegador`, justo arriba) y
// todavía no ha arrancado ninguno. El primero de la fila —hoy `guard:contraste`— pagaba el
// arranque en frío por los otros ocho: 18,6 · 23,6 · 27,0 · 38,1 s medidos en el runner, y TODO
// en `proceso+ws`. Cuando el primero completa, el segundo baja a 0,4 s.
//
// 🔴 NO ABORTA, Y ES LA DECISIÓN DEL TICKET. Un calentamiento no mide nada y no da veredicto; si
// pudiera tumbar la tanda le estaríamos dando justo el poder que decimos que no tiene. Un fallo
// transitorio abortaría una tanda que los guards —tres intentos cada uno, SCRUM-673— habrían
// sacado adelante: eso es fabricar un «NO MEDIDO» falso. Lo que sí hace es NO CALLARSE.
const pptr = await puppeteerDelCalentamiento();
if (!pptr) {
  console.error('⟦calentamiento⟧ ⚠️ SALTADO: no hay `puppeteer-core` en este árbol.');
  console.error('   No es un hallazgo y no cambia el veredicto: los nueve guards siguen igual,');
  console.error('   simplemente el primero volverá a pagar el arranque en frío.\n');
} else {
  const calentamiento = await calentarNavegador(pptr, {
    // Las MISMAS opciones que el primero de la fila: calentar con otra configuración calentaría
    // otra cosa. El día que diverjan, esto deja de servir y hay que volver a medirlo.
    headless: true,
    args: ['--disable-gpu', '--hide-scrollbars', '--no-first-run'],
  });
  if (calentamiento.ok) console.log(lineaDeCalentamiento(calentamiento) + '  (tope ' + topeDeCalentamiento() + ' ms)\n');
  else console.error(avisoDeCalentamientoFallido(calentamiento) + '\n');
}


let fallos = 0;
let total = 0;
const filas = [];

for (const g of lista) {
  const f = ficheroDe(scripts, g);
  const abs = f && path.join(RAIZ, f);
  if (!f || !fs.existsSync(abs)) {
    const ausente = filaDeFicheroAusente(g);
    console.error(ausente.salida);
    filas.push(ausente);
    fallos += 1; continue;
  }
  const t0 = Date.now();
  const r = spawnSync(process.execPath, [abs], { cwd: RAIZ, timeout: TOPE_MS, encoding: 'utf8' });
  const ms = Date.now() - t0;
  total += ms;

  const salida = (r.stdout || '') + (r.stderr || '');
  // SCRUM-639 · el código del hijo se GUARDA, no sólo se pinta: es lo que la puerta necesita
  // para no volver a colapsarlo todo en su propio 1 al salir.
  // SCRUM-1343 · y quién puso ese código —el guard o el sistema— lo decide `desenlaceDelHijo`.
  const { estado, codigo, arranco } = desenlaceDelHijo(r, salida);
  // SCRUM-617 (2a vuelta) · el ARRANQUE, aparte del total. El total mezcla arrancar y comprobar,
  // y con un solo numero no se sabe cual de las dos se disparo — que es justo la pregunta abierta
  // desde que el runner mato a guard-contraste en el tope de arranque.
  // SCRUM-645 · se lee la línea ENTERA, no sólo el total: el desglose de SCRUM-642 llegaba aquí
  // y se tiraba para todo el que salía verde.
  const marca = leerArranque(salida);
  const arranque = marca && marca.total !== null ? marca.total : null;
  // SCRUM-1320 · las dos cuentas del guard («N hallazgos · M ciegos»), si las dijo. El código sólo
  // lleva una de las dos cosas; la otra viaja en esta línea, y la tabla la enseña sin abrir nada.
  const cuentas = leerVeredicto(salida);
  filas.push({ g, ms, estado, codigo, arranco, arranque, marca, salida, cuentas });
  console.log('   ' + (estado === 'verde' ? '✔' : '✖') + ' ' + g.padEnd(26)
    + String((ms / 1000).toFixed(1)).padStart(6) + ' s'
    + (arranque === null ? '   (arranque: ?)' : '   arranque ' + arranque.toFixed(1).padStart(5) + ' s')
    + '   ' + estado + cuentasDeLaFila(estado, cuentas));
  // La segunda línea es el ticket: los tramos se enseñan TAMBIÉN cuando el guard pasa. Antes
  // sólo se veían si moría, y con el tope subido morir es justo lo que deja de pasar.
  const desglose = lineaDeTramos(marca);
  if (desglose) console.log(desglose);
  // SCRUM-1603e · la cifra medida también se enseña cuando el guard pasa. Sólo en verde: si no lo
  // está, su salida entera se vuelca abajo y saldría dos veces.
  if (estado === 'verde') for (const l of lineasDeCifra(salida)) console.log(l);
  // 🔴 CIEGO cuenta como fallo. Un guard que no supo mirar no ha vigilado nada, y dejarlo pasar
  //    sería exactamente el hueco que este ticket viene a cerrar.
  if (estado !== 'verde') fallos += 1;
}

console.log('\n── TOTAL ' + '─'.repeat(48));
// SCRUM-1313 · tres cuentas, no dos: «no verdes: 4» no decía si eran defectos o cegueras.
const cuenta = recuento(filas);
console.log('   ' + lista.length + ' guards · ' + (total / 1000).toFixed(1) + ' s en serie'
  + '   ·   ' + cuenta.linea);
// SCRUM-1343 · sale SIEMPRE, también con ceros.
console.log('   ' + cuenta.lineaDeArranque);
// La población del recuento ES la lista: cada vuelta del bucle deja exactamente una fila, también
// la del guard sin fichero (`filaDeFicheroAusente`). No lleva un suelo propio aquí porque no podría
// saltar nunca, y un suelo que no dispara es justo lo que `tests/scrum775` no deja entrar.

// ── 🔴 EL TRINQUETE (SCRUM-645) ─────────────────────────────────────────────────────────────
// Va ANTES del volcado de los no verdes a propósito: si la puerta no entiende lo que lee, lo que
// venga después ya no es de fiar. Y para con el 2 —«no supe mirar»—, que es el código que esta
// puerta YA usa para su propia ceguera; no hace falta uno nuevo.
const ciega = loQueLaTablaNoSabePintar(filas);
if (ciega.length) {
  console.error('\n' + '═'.repeat(72));
  console.error('🔴 NO SUPE PINTAR lo que los guards SÍ dijeron. La tanda para aquí.');
  console.error('═'.repeat(72));
  for (const c of ciega) console.error('   ' + c.g + '  →  ' + c.desconocidos.join('  |  '));
  console.error('\n   Un guard ha emitido en su ⟦arranque⟧ algo que esta tabla no conoce, y eso NO se');
  console.error('   ignora. Es la SEGUNDA vez que esta puerta tira información que el guard sí emite');
  console.error('   —la primera fue el vocabulario de códigos (SCRUM-639)—, y un campo tragado en');
  console.error('   silencio es un verde con menos información: la peor forma de romper esto.');
  console.error('\n   Se arregla DECIDIENDO: si el tramo nuevo hay que enseñarlo, se añade a');
  console.error('   `TRAMOS_QUE_LA_TABLA_PINTA`, en este mismo fichero. Esa lista se escribe a mano');
  console.error('   a propósito: importándola de `_navegador.mjs` esto no saltaría jamás.');
  process.exit(SALIDA_NO_ENCONTRADO);
}

if (fallos) {
  console.error('\n' + '═'.repeat(72));
  console.error('🔴 ' + fallos + ' guard(s) de navegador no están verdes (' + cuenta.linea + '). Lo que dijeron:');
  console.error('═'.repeat(72));
  for (const f of filas.filter((x) => x.estado !== 'verde')) {
    console.error('\n── ' + f.g + '  [' + f.estado + '] ' + '─'.repeat(Math.max(0, 50 - f.g.length)));
    // Se reproduce SU salida entera: si hay que abrir el fichero del guard para saber qué pasó,
    // el rojo llega un día tarde.
    console.error(f.salida.trimEnd() || '   (sin salida)');
  }
  // SCRUM-639 · aquí vivía el colapso: `process.exit(1)` para todo, incluida una tanda en la
  // que ningún guard llegó a medir. Ahora el código lo decide `veredicto`, que es puro y está
  // probado en las dos direcciones.
  const v = veredicto(filas);
  console.error('\n' + v.titulo);
  console.error(v.detalle);
  // Y que se vea sin abrir el log.
  if (process.env.GITHUB_ACTIONS) {
    const a = anuncio(v, cuenta);
    console.log(a.anotacion);
    if (process.env.GITHUB_STEP_SUMMARY) {
      try { fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, a.resumen); } catch { /* el resumen es un extra: si no se puede escribir, el código de salida sigue siendo el bueno */ }
    }
  }
  process.exit(v.codigo);
}
console.log('\n✅ los ' + lista.length + ' guards de navegador están verdes (' + cuenta.linea + ').');
}
