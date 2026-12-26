// tests/scrum713c-trinquete-de-estilos-en-js.test.mjs — SCRUM-713c
//
// ═════════════════════════════════════════════════════════════════════════════════════════════
// LA REGLA 4 DICE «NI UN ESTILO EN LÍNEA», Y `style.cssText` CUENTA.
//
// Escribirlo en el HTML o escribirlo desde JavaScript acaba siendo **el mismo atributo en el mismo
// nodo**: la regla no distingue por dónde entra. Y por esa puerta lateral entraron cientos.
//
// ── POR QUÉ ES UN TRINQUETE DE CUENTA Y NO UNA LIMPIEZA ─────────────────────────────────────
// Son cientos, repartidos por casi todo el panel — el número exacto lo DERIVA este mismo guard
// (`TECHO`, abajo, con su fecha y su sha), y por eso no se repite aquí: una cifra escrita en un
// comentario deja de ser cierta el día que alguien limpia uno, y entonces el comentario miente
// mientras el guard acierta. Es lo que caza SCRUM-737, y me cazó a mí escribiendo esta línea.
//
// Un guard que los prohibiera nacería con todas ellas como excepción —o sea, congelándolas para
// siempre— o bloquearía todo el trabajo del dashboard.
// Y una limpieza de todos ellos —repartidos por decenas de ficheros— es un conflicto garantizado
// contra las sesiones que están tocando esos mismos ficheros ahora mismo.
//
// Un trinquete de CUENTA no permite ninguna nueva y no bloquea a nadie: baja cuando alguien limpia
// —y entonces hay que apretar el número, que es lo que impide que la holgura se acumule— y sube
// sólo si alguien añade uno, y entonces cae nombrando fichero y línea.
//
// ═════════════════════════════════════════════════════════════════════════════════════════════
// 🔒 LO QUE ESTE GUARD **NO** CUBRE — dicho aquí y REPETIDO EN SU ROJO
//
// Un guard que promete más de lo que hace es peor que uno que promete poco: quien lo lea dejará de
// mirar donde el guard no llega.
//
//   · NO mira `el.style.setProperty(...)` ni `el.style.width = ...` — sólo `cssText`. Son otra
//     forma de lo mismo y no están vigiladas aquí.
//   · NO mira los atributos `style=` escritos a mano en HTML estático. Eso es otro eje y ya tiene
//     quien lo mire.
//   · NO mira fuera de `public/dashboard/`. La landing, los correos y los PDF no entran.
//   · NO dice nada sobre si el estilo es correcto: cuenta, no juzga.
// ═════════════════════════════════════════════════════════════════════════════════════════════
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { soloCodigo } from './_solo-codigo.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR = path.join(RAIZ, 'public', 'dashboard', 'js');

/** Lo que este guard vigila, en una constante para que SALGA EN EL ROJO y no sólo aquí arriba. */
const COBERTURA = [
  'SÍ cubre  · `X.style.cssText = …` en public/dashboard/js/**.js',
  'NO cubre  · `style.setProperty(…)` ni `style.width = …` (otra forma de lo mismo, sin vigilar)',
  'NO cubre  · atributos `style=` en HTML estático (otro eje, ya vigilado aparte)',
  'NO cubre  · nada fuera de public/dashboard/ (landing, correos, PDF)',
].join('\n    ');

/**
 * Cuenta `cssText` **sobre el código**, no sobre el fichero.
 *
 * 🔴 Sin esto el guard se caza a sí mismo: los comentarios que explican la prohibición contienen
 * la palabra prohibida, y un `grep` a pelo los cuenta. Ya pasó al medir esto la primera vez — la
 * cuenta subió de 19 a 20 al añadir el comentario que decía por qué había 19.
 */
export function contarEnFuente(fuente) {
  return (soloCodigo(fuente).match(/\.style\.cssText\s*=/g) || []).length;
}

/** Todos los ficheros del panel, con su cuenta y las líneas donde está. */
function censo() {
  const filas = [];
  for (const f of fs.readdirSync(DIR).filter((n) => n.endsWith('.js')).sort()) {
    const fuente = fs.readFileSync(path.join(DIR, f), 'utf8');
    const n = contarEnFuente(fuente);
    if (!n) continue;
    // Las líneas, para que el rojo diga DÓNDE y no sólo cuántos.
    const lineas = [];
    soloCodigo(fuente).split('\n').forEach((l, i) => {
      if (/\.style\.cssText\s*=/.test(l)) lineas.push(i + 1);
    });
    filas.push({ fichero: f, n, lineas });
  }
  return filas;
}

// ── EL NÚMERO. Medido el 8-sep-2026 sobre `origin/main` = 0e8c589a, con ESTE mismo contador ──
//
// Baja siempre que alguien limpie: entonces se aprieta AQUÍ, y el guard lo exige. No se pone un
// número «con holgura» a propósito — la holgura es sitio para que vuelva a subir sin que caiga.
//
// 351 → 348 · 9-sep-2026, al fusionar `origin/main` (ee13c63f) dentro de
// `scrum-831-albaranes-sin-acciones`. SCRUM-831 sacó tres `style.cssText` de `albaranesView.js`
// (de 9 a 6) a las clases `.alb-numero` / `.alb-enlace` / `.alb-chip-cobro` de `styles.css`, que
// es exactamente lo que el rojo de aquí abajo pide hacer. Este guard lo dijo él solo en el merge:
// «HAN BAJADO (enhorabuena) … aprieta el número aquí».
//
// 🔒 UN NÚMERO DERIVADO NO SE ELIGE: SE RECUENTA SOBRE EL ÁRBOL YA FUSIONADO. No se ha cogido el
// 351 de main ni el 348 de la rama por ser «el mío»: se ha vuelto a contar después de mezclar, con
// ESTE contador —el de `contarEnFuente`, no un `grep`—, y las dos cuentas independientes dieron
// 348. Main no toca ninguna asignación en su lado (su único cambio en `dashboard/js` es un literal
// de microcopy en `buscadorDeClientes.js`), así que la bajada es entera de SCRUM-831.
// 348 → 340 · 16-sep-2026 (SCRUM-867). Y aquí NADIE ha mudado un estilo a la hoja: se retiró un
// FICHERO ENTERO. `nuevaFacturaModal.js` estaba muerto —nadie lo abría, pero el índice lo cargaba y
// el SHELL lo precacheaba— y sus OCHO asignaciones de estilo desde JS se fueron con él. El trinquete
// lo pidió él solo al bajar: «HAN BAJADO (enhorabuena) … aprieta el número aquí». Recontado con
// ESTE contador sobre el árbol ya sin el fichero, no deducido restando.
// 340 → 336 · 21-sep-2026 (SCRUM-917g). Cuatro asignaciones de `jobDetailView.js` (60 → 56) se fueron
// con lo que las pintaba, no a una clase de `styles.css`: la fila «Tipo de trabajo» con su «Cambiar»
// (`tipoCollapsed`, `tipoCollapsedLabel`), la casilla «Incluir precios en el parte» de la barra de
// Documentos (`valoradoLabel`) y la cabecera de la sección suelta de Gastos (`header`); las cinco
// líneas viven ahora en `jobTrabajoPlegable.js` con clases `.detail-plega*` y ese fichero NO escribe
// ninguna (0). Contado con ESTE contador sobre el árbol ya fusionado con `origin/main` (2631bb9a):
// main daba 340 —el techo anterior, así que el contador no estaba descarriado— y la rama 336, con
// la diferencia entera en ese único fichero. Recontado, no deducido restando.
// 336 → 335 · 7-oct-2026 (SCRUM-1421). El envoltorio de la caja de firma de la ficha del albarán
// (`cajaDeFirma`; ese fichero, de 5 a 4) pasa su `margin:0 0 16px` a la clase `.albaran-caja-firma` de `styles.css`.
// ⚠️ El fichero NO se nombra aquí a propósito (está en `docs/master/SCRUM-1421.md`): `tests/scrum1363`
// usa este trinquete como su caso real de «test que recorre el panel SIN nombrar esa vista», y
// escribir su nombre en este comentario le quita el caso. Pasó al escribir esta misma entrada.
// Contado con ESTE contador sobre `origin/main` (f9b4074d): main daba 336 —el techo anterior— y la
// rama 335; lo dijo el propio guard («HAN BAJADO … 335 frente al techo 336»).
// 335 → 334 · 22-oct-2026 (SCRUM-1536g). El país de Configuración › Empresa deja de ser un selector
// y se quita su nota, que se pintaba con un `style.cssText`; no se sustituye por nada. El fichero no
// se nombra aquí por el mismo motivo de arriba (está en `docs/master/SCRUM-1536.md`, tramo 1536g).
// Contado con ESTE contador sobre `origin/main` (0077bd1d) + la rama de 1536d + este cambio: 334;
// lo dijo el propio guard («HAN BAJADO … 334 frente al techo 335»). 335 sin el cambio NO recontado.
// 334 → 328 · 10-nov-2026 (SCRUM-1659, PILOTO-1). La lista global de albaranes pasa sus seis
// `style.cssText` (título, subtítulo, buscador, filtro de facturación, aviso de error y su detalle) a
// clases `.alb-*` de `styles.css`, tal cual. El fichero no se nombra aquí (está en
// `docs/master/SCRUM-1659.md`). Contado con ESTE contador sobre `origin/main` (d7fb55ea) + este
// cambio: 328; lo dijo el propio guard («HAN BAJADO … 328 frente al techo 334»).
// 328 → 326 · 11-nov-2026 (SCRUM-1696, PILOTO-1). Se van los dos `style.cssText` de los dos <p> que
// llevaban «El parte sigue sin ser una factura.»: N8 (firmado SCRUM-1686 c.21471) QUITA la frase y, con
// ella, el párrafo entero. Contado con ESTE contador sobre `origin/main` (573579309) + este cambio: 326;
// lo dijo el propio guard («HAN BAJADO … 326 frente al techo 328»).
// 326 → 322 · 11-nov-2026 (SCRUM-1699, PILOTO-1). El detalle de «Partes por valorar» pasa a clases
// `.po-*` de `styles.css` las cuatro asignaciones de su línea (rótulo del bloque, fila, casilla de
// precio e importe): cabecera y línea tienen que compartir la MISMA clase de columna para alinearse.
// El fichero no se nombra aquí (está en `docs/master/SCRUM-1699.md`). Contado con ESTE contador
// sobre el árbol YA FUSIONADO con `origin/main` (65f4361b4, que trae el 326 de SCRUM-1696): 322; lo
// dijo el propio guard («HAN BAJADO … 322 frente al techo 326»). No restado de memoria.
// 322 → 320 · 3-dic-2026 (SCRUM-1898b, Hotfix del piloto). Las dos `style.cssText` de la fila del
// gasto en la ficha (`importe` y `cuando`) pasan a clases `.gasto-fila__*` al mudarse la fila a
// `gastosDelTrabajo.js`. Lo dijo el propio guard («HAN BAJADO … 320 frente al techo 322») sobre el
// árbol con la rama de S1 (51c66b94d) fusionada. No restado de memoria.
// 320 → 319 · 9-dic-2026 (SCRUM-1983). El rail de la ficha del albarán deja su rejilla en línea
// (`rail.style.cssText` y los `gridColumn` de sus filas de texto) y pasa a `.albaran-rail` en
// styles.css. Lo dijo el propio guard en el CI del PR #3601 («HAN BAJADO … 319 frente al techo 320»),
// sobre el árbol fusionado con `origin/main`. No restado de memoria.
// 319 → 318 · 17-dic-2026 (SCRUM-2050d). La fila de botones de la cabecera de Productos pasa de
// `style.cssText` a la clase `.acciones-cabecera` de styles.css. Contado con ESTE contador sobre
// `origin/main` (a9e266a98) + este cambio: 318; lo dijo el propio guard («HAN BAJADO … 318 frente al
// techo 319»). No restado de memoria.
// 318 → 317 · 23-dic-2026 (SCRUM-2155 ②). La fila de botones de la cabecera del presupuesto pasa de
// `style.cssText` a la clase `.detail-head-acciones`. Lo dijo el propio guard («HAN BAJADO … 317»).
// 317 → 316 · 23-dic-2026 (SCRUM-2154 ⑤). La fila de distintivos de la ficha de factura pasa de
// `style.cssText` a la clase `.factura-distintivos`. Lo dijo el propio guard («HAN BAJADO … 316»).
//
// 316 → 305 · 24-dic-2026 (SCRUM-1762p). La lista de Presupuestos pasa sus once `style.cssText` a clases.
// 305 → 303 · 24-dic-2026 (SCRUM-1762t). El aviso de «Hay una versión nueva» pasa sus dos `style.cssText` a clases.
// 303 → 299 · 24-dic-2026 (SCRUM-1762w). La lista de Solicitudes pasa sus cuatro `style.cssText` a clases.
// 299 → 292 · 24-dic-2026 (SCRUM-1762w). La lista de Productos pasa sus siete `style.cssText` a clases.
const TECHO = 292;

test('SCRUM-713c · SUELO: el contador VE lo que tiene que ver, y NO se caza a sí mismo', () => {
  // 🔴 El suelo que no caduca: se prueba contra cadenas fabricadas aquí, así que sigue probando
  // algo el día que el árbol esté limpio. Un suelo que depende de que el defecto exista deja de
  // probar nada justo cuando se arregla — y entonces el guard se vuelve decorativo sin ponerse rojo.
  assert.equal(contarEnFuente('el.style.cssText = "a:b";'), 1,
    '🔴 el contador NO ve un `style.cssText` escrito delante de sus narices. Entonces «no hay '
    + 'ninguno» significa «no sé mirar», y el número de abajo es un verde vacío.');
  assert.equal(contarEnFuente('// aquí iba un el.style.cssText = "a:b";'), 0,
    '🔴 el contador cuenta COMENTARIOS. Se cazaría a sí mismo y a los párrafos que explican la '
    + 'prohibición: la trampa de auto-referencia de SCRUM-203, que en esta casa ya mordió cuatro '
    + 'veces. Ya pasó midiendo ESTO: la cuenta subió de 19 a 20 al escribir el comentario que '
    + 'explicaba por qué había 19.');
  assert.ok(censo().length >= 10,
    '🔴 CIEGO: el censo encuentra menos de diez ficheros con estilos en JS, y están repartidos por '
    + 'decenas. El barrido no está leyendo el panel — y entonces el techo de abajo no mide nada.');
});

test('SCRUM-713c · 🔴 EL TRINQUETE: los estilos escritos desde JS no SUBEN', () => {
  const filas = censo();
  const total = filas.reduce((a, f) => a + f.n, 0);

  if (total > TECHO) {
    // El rojo nombra fichero Y línea: un guard que sólo da un número obliga a buscar a mano.
    const detalle = filas.map((f) => `${f.fichero}: ${f.n}  (líneas ${f.lineas.join(', ')})`).join('\n     ');
    assert.fail(
      `🔴 HAN SUBIDO LOS ESTILOS EN LÍNEA ESCRITOS DESDE JS: ${total} y el techo es ${TECHO}.\n\n`
      + '  La regla 4 dice «ni un estilo en línea», y `style.cssText` cuenta: escribirlo desde\n'
      + '  JavaScript acaba siendo el mismo atributo en el mismo nodo.\n\n'
      + '  Lo que hay que hacer NO es subir este número: es sacar ese estilo a `styles.css` con su\n'
      + '  clase. Si de verdad no se puede, dilo aquí con su motivo y quién lo retira.\n\n'
      + `  QUÉ VIGILA ESTE GUARD:\n    ${COBERTURA}\n\n`
      + `  El censo completo:\n     ${detalle}`,
    );
  }

  assert.ok(total <= TECHO);
  assert.equal(total, TECHO,
    `🔴 HAN BAJADO (enhorabuena): ${total} frente al techo ${TECHO}. Aprieta el número aquí — un\n`
    + '  techo por encima de la realidad es holgura para que vuelva a subir sin que esto caiga, y\n'
    + '  entonces el trinquete deja de serlo.');
});

test('SCRUM-713c · 🔴 el guard DECLARA lo que no cubre, y lo dice en su rojo', () => {
  // Que la cobertura viva en una constante no basta: tiene que llegar al mensaje. Si alguien la
  // saca del rojo, quien lea el fallo volverá a creer que esto cubre todos los estilos en línea.
  for (const trozo of ['setProperty', 'HTML estático', 'public/dashboard/']) {
    assert.ok(COBERTURA.includes(trozo),
      `🔴 la declaración de cobertura ya no menciona «${trozo}». Un guard que promete más de lo que `
      + 'hace es peor que uno que promete poco: quien lo lea dejará de mirar donde no llega.');
  }
});
