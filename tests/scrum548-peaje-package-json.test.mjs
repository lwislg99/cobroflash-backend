// tests/scrum548-peaje-package-json.test.mjs — SCRUM-548
//
// UN CONFLICTO QUE SE RESUELVE SIEMPRE IGUAL NO ES UN CONFLICTO: ES UN PEAJE.
//
// Medido reproduciendo cada merge del repositorio (`npm run censo:conflictos-package`): los tres
// últimos conflictos de `package.json` fueron los DOS lados AÑADIENDO scripts en el mismo punto,
// cero líneas borradas. Se resolvieron siempre igual — se conservan los dos.
//
// ── LO QUE ESTE FICHERO VIGILA, Y POR QUÉ ───────────────────────────────────────────────────
// El coste del peaje no es resolverlo: es que cada merge obligaba a mirar `package.json` a mano, y
// dos de esas veces eso destapó un defecto que nadie buscaba. **Los hallazgos fueron suerte del
// conflicto, no del proceso**, y la suerte se acaba. Aquí se sujeta lo que sustituye a la suerte:
//   · que el censo de guards siga contando TODOS los declarados;
//   · que el detector de solape —la parte derivable de esa revisión manual— siga discriminando;
//   · que nadie vuelva a escribir en un //comentario una cifra que caduca con el commit de otro.
//
// 🔴 NO puede decir que el conflicto haya dejado de pasar: eso lo mide el censo, que tarda ~85 s
//    sobre el historial completo y por eso NO está aquí. Lo que sí se ejercita es su clasificador,
//    que es la parte que puede estar mal; el recorrido es mecánico.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { clasificarConflicto, clavesAnadidas, familiaDe } from '../scripts/censo-conflictos-package.mjs';
import { censarSolape, objetivoDe, esDeNavegador, ficheroDe } from '../scripts/_solape-de-guards.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PKG = JSON.parse(fs.readFileSync(path.join(RAIZ, 'package.json'), 'utf8'));
const SCRIPTS = PKG.scripts || {};

// ═════════════════════════════════════════════════════════════════════════════════════════
// ① EL AVISO LITERAL DE LA FICHA · el censo tiene que seguir contándolos TODOS
// ═════════════════════════════════════════════════════════════════════════════════════════

test('SCRUM-548 · 🔴 el censo de guards sigue viendo TODOS los declarados', () => {
  const declarados = Object.keys(SCRIPTS).filter((k) => k.startsWith('guard:'));
  const deNavegador = declarados.filter((g) => esDeNavegador(SCRIPTS, g));
  const s = censarSolape(RAIZ);

  assert.equal(s.declarados, declarados.length,
    '🔴 el censo ve menos `guard:*` de los que hay declarados en package.json.');
  assert.equal(s.navegador, deNavegador.length,
    '🔴 el censo ve menos guards de navegador de los que se declaran como tales.\n'
    + '  Es el aviso literal de la ficha: si tras un cambio cuenta menos, se ha roto el\n'
    + '  instrumento que mide el coste — y un total más bajo se lee como «cuestan poco».');

  // SUELO con número: sabemos que hay nueve. Si el detector deja de reconocerlos, esto lo dice
  // en vez de celebrar un cero.
  assert.ok(deNavegador.length >= 9,
    `🔴 CIEGO: sólo ${deNavegador.length} guards de navegador. Había nueve el 20-ago-2026. O se han\n`
    + '  retirado —y hay que decirlo— o `esDeNavegador` dejó de reconocerlos por su //comentario.');

  // Y que cada uno tenga su fichero: un declarado sin fichero baja el total en silencio.
  for (const g of deNavegador) {
    const f = ficheroDe(SCRIPTS, g);
    assert.ok(f && fs.existsSync(path.join(RAIZ, f)),
      `🔴 \`${g}\` está declarado y su fichero no está en el disco: el total saldría más bajo.`);
  }
});

// ═════════════════════════════════════════════════════════════════════════════════════════
// ② EL SOLAPE · la parte derivable de la revisión que antes hacía falta un conflicto
// ═════════════════════════════════════════════════════════════════════════════════════════

test('SCRUM-548 · el detector de solape entiende las DOS formas de escribir el destino', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'scrum548-'));
  try {
    fs.mkdirSync(path.join(dir, 'scripts'), { recursive: true });
    const escribir = (n, cuerpo) => fs.writeFileSync(path.join(dir, 'scripts', n), cuerpo);

    // Las dos grafías que conviven en la casa, más la que NO se puede resolver.
    escribir('a.mjs', 'await page.goto(`http://127.0.0.1:${PUERTO}/index.html`, { waitUntil: "load" });\n');
    escribir('b.mjs', "await page.goto('http://127.0.0.1:' + puerto + '/index.html', { waitUntil: 'load' });\n");
    escribir('c.mjs', 'await page.goto(`http://127.0.0.1:${PUERTO}/`, { waitUntil: "load" });\n');
    escribir('d.mjs', 'await page.goto(`http://127.0.0.1:${PUERTO}${ruta}`, { waitUntil: "load" });\n');

    assert.deepEqual(objetivoDe(dir, 'scripts/a.mjs').rutas, ['/index.html'], '🔴 no entiende la plantilla');
    assert.deepEqual(objetivoDe(dir, 'scripts/b.mjs').rutas, ['/index.html'],
      '🔴 no entiende la CONCATENACIÓN. La primera versión de esto cortaba en la primera comilla y\n'
      + '  tres guards distintos salían con el destino inventado «http://127.0.0.1:».');
    assert.deepEqual(objetivoDe(dir, 'scripts/c.mjs').rutas, ['/index.html'],
      '🔴 `/` e `/index.html` son LA MISMA página: sin normalizar, cinco guards sobre la landing\n'
      + '  parecerían dos grupos y uno suelto.');

    // 🔴 EL SUELO DEL DETECTOR, y va en la dirección incómoda.
    const d = objetivoDe(dir, 'scripts/d.mjs');
    assert.equal(d.derivado, true,
      '🔴 ha resuelto un destino que sale de una variable. Una versión anterior lo dejaba en cadena\n'
      + '  vacía —o sea `/index.html`— y entonces decía «no resueltos: ninguno» habiendo uno: un\n'
      + '  destino inventado, y encima hacia el lado cómodo.');
    assert.deepEqual(d.rutas, [], '🔴 además le ha atribuido una ruta literal.');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('SCRUM-548 · los solapes de hoy son los medidos, y lo no resuelto se declara', () => {
  const s = censarSolape(RAIZ);
  const resumen = s.solapes.map((x) => `${x.guards.length}×${x.ruta}`).sort();
  // SCRUM-909 · entra el tercer solape: `guard:descuento-redibuja` y `guard:rotulos-de-la-linea`
  // abren los dos el editor de presupuestos. Se declara, y se declara POR QUÉ no se fusionan:
  // miden cosas que no se parecen —uno teclea descuentos y comprueba que el total y la vista previa
  // dicen lo mismo; el otro no teclea ningún descuento y mide ANCHOS de columna en 10 anchuras— y
  // juntarlos daría un guard que, cuando cae, no dice cuál de las dos cosas se rompió.
  // SCRUM-915d · y entra un tercero sobre el editor: `guard:pasos-del-editor`. Tampoco se fusiona,
  // por el mismo motivo: no teclea descuentos ni mide anchos, RECORRE los pasos y juzga qué se ve
  // tras cada clic. Su segundo destino (`#invoices-new`) no lo comparte con nadie.
  // SCRUM-926 · entra un solape NUEVO, y sobre una página que hasta hoy sólo miraba un guard:
  // la FICHA del presupuesto (`#quotes-detail/1`), donde coinciden `guard:descuentos-en-el-detalle`
  // y `guard:duplicar-conserva`. No se fusionan, y el motivo es el de siempre: uno OBSERVA la ficha
  // —que base e IVA cuadren con el total cuando hay descuentos— y el otro no mira la ficha, la usa
  // de puerta: PULSA «Duplicar» y se va a juzgar el EDITOR que sale. Comparten la URL de partida y
  // nada más, y juntarlos daría un guard que al caer no dice si se rompió la ficha o la copia.
  // SCRUM-915e1 · el editor pasa a CUATRO: entra `guard:documento-vivo`. Éste SÍ se deriva —el
  // puerto va en variable pero la ruta `#quotes-new` está escrita literal—, y por eso cuenta aquí
  // en vez de declararse abajo. No se fusiona con los otros tres, y el motivo es el de siempre:
  // los tres miran el EDITOR de la izquierda (descuentos que redibujan, anchos de columna, los
  // pasos), y éste mira el DOCUMENTO de la derecha —lo que el cliente recibe—: si su pie miente
  // sobre la caducidad, los tres siguen verdes y el papel sale mal igual. Juntarlos daría un guard
  // que al caer no dice si se rompió el editor o el papel.
  // SCRUM-915h · el editor pasa a CINCO: entra `guard:conceptos-limpios`. No se fusiona con
  // `guard:pasos-del-editor` aunque mire el mismo paso: aquél juzga el ANDAMIO (qué paso está
  // abierto, qué se puede pulsar para avanzar) y éste lo que hay DENTRO de Conceptos (cuántas
  // líneas, qué ficha se ve, qué ofrece el menú ⋯, dónde va el desglose del dinero). Juntarlos daría
  // un guard que al caer no dice si se rompió el recorrido o el contenido del paso.
  // SCRUM-915i · el editor pasa a SEIS y `#invoices-new` a DOS: entra `guard:cabecera-del-editor`,
  // que abre las dos páginas del mismo editor (presupuesto y documento suelto). No se fusiona con
  // ninguno: los cinco miran lo que hay DENTRO de los pasos o del documento, y éste mira la CABECERA
  // (título, el «⋯» de arriba) y lo que pasa al vaciar y recargar — el borrador. Con
  // `guard:pasos-del-editor` comparte `#invoices-new` y nada más: aquél recorre los pasos del suelto,
  // éste sólo lee su cabecera y su menú.
  // SCRUM-915g · `#invoices-new` pasa a TRES: entra `guard:ajustes-del-justificante`, que abre sólo el
  // documento suelto (el editor de presupuestos no lo toca). No se fusiona con los otros dos: el de
  // pasos RECORRE los tres pasos del justificante y juzga el andamio (cuál está abierto, qué deja
  // pulsar); el de la cabecera lee su título y su «⋯»; éste mide UNA fila del último paso —la de
  // «Ajustes del documento»— tras pulsarla: qué se ve abierta y cerrada, qué dice su resumen y cuánto
  // mide su botón a 390 px. Juntarlos daría un guard que al caer no dice si se rompió el recorrido,
  // la cabecera o la fila. Su `goto` va con la URL literal (sin `about:blank` previo: cada caso abre
  // su propia página en un contexto nuevo).
  // ⚠️ Y `2×about:blank` NO ES UN SOLAPE: es la página en blanco por la que 915h y 915i pasan ANTES
  // de cada `goto` (trampa medida en 915h: `goto` a otro hash de la misma página no recarga y un
  // modal abierto se queda delante). Ninguno de los dos mide nada en ella; el censo la cuenta
  // porque lee los `goto`. Se declara aquí para que no se lea como dos guards mirando lo mismo.
  assert.deepEqual(resumen, [
    '2×/dashboard/index.html#quotes-detail/1',
    '2×/medicion.html',
    '2×about:blank',
    '3×/dashboard/index.html#invoices-new',
    '5×/index.html',
    '6×/dashboard/index.html#quotes-new',
  ],
    '🔴 HA CAMBIADO QUIÉN MIDE QUÉ PÁGINA.\n'
    + '  No es un defecto por sí solo —dos guards pueden mirar cosas distintas de la misma\n'
    + '  página—, pero es el sitio donde mirar. SCRUM-546 encontró un solape de dos por pura\n'
    + '  suerte de un conflicto de merge; medidos, sobre la landing son cinco.\n'
    + `  Ahora mismo: ${JSON.stringify(s.solapes)}`);

  // SCRUM-648 (fase B) · entra `guard:caja-semaforo`: sirve su página desde una ruta VIRTUAL
  // (`/__caja-semaforo.html`), igual que `guard:caja-avisos`, así que el censo no puede derivar su
  // destino de un fichero del árbol. Se declara para que ese hueco no se lea como «no solapa».
  // Medido: no comparte página con ninguno — es la única que sirve esa ruta.
  // SCRUM-776 · entra `guard:caja-documento-suelto`, por lo mismo: sirve DOS rutas virtuales
  // (`/__caja-justificante.html` y `/__caja-factura.html`), una por modo, así que su destino
  // tampoco sale de un fichero del árbol. Medido: no comparte página con ninguno.
  // 🔴 SCRUM-791 · entra `guard:objetivo-tactil`, y ENTRA A MEDIAS, que es lo interesante: sigue
  // midiendo `/` (la landing) con un `goto` literal —por eso sigue contando en el `5×/index.html`
  // de arriba— pero sus DOS superficies nuevas del panel se sirven desde rutas virtuales elegidas
  // EN UN BUCLE (`${PUERTO}${s.ruta}`), y de una variable no se deriva ningún destino.
  //
  // Este guard me cazó a mí: la entrada de SCRUM-791 decía que no hacía falta mirar el solape
  // «porque no se añade un guard nuevo, se amplía uno». Era falso — ampliarlo cambió su destino.
  //
  // MEDIDO: las dos rutas nuevas (`/__quotes` y `/__jobdetail`) no las sirve ningún otro guard.
  // SCRUM-795 · entra `guard:portal-en-la-ficha`. Su destino tampoco se deriva, y por el mismo
  // motivo que los anteriores: sirve UNA página por caso desde un servidor propio, con la ruta
  // construida a partir del nombre del caso (`${base}/${caso.nombre…}`). De una variable no sale
  // ningún destino, así que su solape es INVISIBLE para este detector y se declara en vez de
  // contarse como «no tiene». Lo que sí se sabe es que su página la fabrica él y no la comparte.
  // SCRUM-722 · entra `guard:marcadores-en-pantalla`, por lo mismo: no visita ninguna página del
  // árbol. Se FABRICA su banco en un temporal —derivando la lista de scripts del `index.html`
  // real— y lo abre por `file://` desde una variable, así que de aquí no sale ningún destino. Su
  // solape es invisible para este detector y se declara en vez de contarse como «no tiene».
  // MEDIDO: la página la fabrica él en un `mkdtemp` y la borra al acabar; no la comparte con nadie.
  // SCRUM-819 · entra `guard:rastro-del-menu`. Su destino tampoco se deriva: levanta un servidor
  // propio en un PUERTO EFÍMERO y navega a `http://127.0.0.1:${puerto}/dashboard/index.html`, así
  // que del fuente no sale ninguna ruta fija. Y una vez dentro no vuelve a hacer `goto`: recorre
  // las 17 vistas PULSANDO el menú, que es justamente lo que mide.
  //
  // MEDIDO: la página la fabrica él —sirve `public/` con `/admin/*` respondido al vuelo— y no la
  // comparte con ningún otro guard. Se declara para que su solape invisible no se lea como «no
  // tiene», que es la trampa que este fichero cierra.
  // ⚠️ Los DOS de arriba entraron a la vez, en ramas distintas, y el conflicto fue de git y no
  // de criterio: los dos AÑADEN. Se conservan los dos —convención de `//guards` en
  // package.json—, nunca se elige uno.
  // SCRUM-892 · `guard:firma-con-tramos`: la página la fabrica él —renderiza la ruta de aceptación
  // compilada y la sirve en un puerto propio— y no la comparte con ningún otro guard.
  // SCRUM-904 · entra `guard:completar-lleva-al-campo`, y por el mismo motivo que los anteriores:
  // sirve su página desde una ruta VIRTUAL (`/__completar-lleva-al-campo.html`, igual que
  // `guard:falta-en-otra-pestana`), así que su destino no sale de ningún fichero del árbol y este
  // detector no puede verlo. Se declara para que ese hueco no se lea como «no solapa».
  // MEDIDO: esa ruta no la sirve ningún otro guard — la fabrica él y no la comparte.
  // SCRUM-918 · `guard:arranque-sin-red`: sirve el panel en un puerto EFÍMERO y navega con la base en
  // una variable, así que su destino no se deriva. Lo sirve él y no lo comparte con ningún guard.
  // SCRUM-917e · `guard:detalle-trabajo-917`: levanta su propio servidor en un puerto EFÍMERO
  // (`_detalle-917.mjs`) y navega con la base en una variable, así que su destino no sale de
  // ningún fichero del árbol y este detector no puede verlo. Mismo motivo que `arranque-sin-red`.
  // MEDIDO: ese puerto lo elige el sistema en cada pasada y no lo comparte con ningún otro guard.
  //
  // La lista pasa a UN ELEMENTO POR LÍNEA (misma razón que `tests/scrum710b`): en una sola línea,
  // dos tickets que añadan su guard a la vez chocan en la misma línea física y el conflicto no
  // dice que son independientes. Aquí ya han entrado seis tickets distintos.
  // SCRUM-965 · entra `guard:un-solo-presupuesto`, y por el mismo motivo que `guard:arranque-sin-red`
  // y `guard:rastro-del-menu`: levanta servidor propio en un puerto EFÍMERO (`GUARD965_PUERTO || 0`)
  // y navega a `http://127.0.0.1:${PUERTO}/dashboard/index.html#${ruta}`, con el puerto Y la ruta en
  // variables, así que del fuente no sale ningún destino fijo y este detector no puede verlo.
  // MEDIDO: abre `#quotes-new` y `#invoices-new`, las dos por esa plantilla. Por `#quotes-new` pasan
  // ya tres guards declarados arriba (`descuento-redibuja`, `rotulos-de-la-linea`, `pasos-del-editor`),
  // pero NINGUNO por este servidor: el suyo responde las peticiones al vuelo para poder CONTARLAS,
  // que es lo que mide. No se fusiona con los tres: ellos observan el editor, éste cuenta peticiones.
  // Se declara para que ese solape invisible no se lea como «no tiene».
  // ⚠️ 917e y 965 entraron a la vez y los DOS AÑADEN: se conservan los dos comentarios y los dos
  // guards. La lista queda en UN ELEMENTO POR LÍNEA —que es justo lo que evita la próxima—, y su
  // contenido y su ORDEN se vuelven a MEDIR corriendo este test sobre el árbol ya fusionado.
  // SCRUM-1132 · entra `guard:notas-en-la-ficha`, por lo mismo que `portal-en-la-ficha`: sirve su
  // página desde un servidor propio en un puerto EFÍMERO y navega a `base + '/'`, con la base en una
  // variable. MEDIDO: esa página la fabrica él (la ficha 360 con las `/notes` del router real) y no
  // la comparte con ningún otro guard. El orden de la lista es el de package.json, y se midió.
  // SCRUM-1745 · entra `guard:hojas-del-trabajo-44`, por lo mismo que `completar-lleva-al-campo`:
  // sirve su página desde una ruta VIRTUAL (`/dashboard/__hojas.html`) en un servidor propio y en un
  // puerto EFÍMERO, y navega con el puerto y la variante de la hoja de estilos en variables.
  // MEDIDO: `__hojas` sólo aparece en `scripts/guard-hojas-del-trabajo-44.mjs`; la página la fabrica él
  // (los scripts del panel menos `app.js`) y no la comparte con ningún otro guard. Su sitio en la lista
  // es el de package.json, y lo dio este mismo test al caer.
  // SCRUM-2063 · entra `guard:lista-de-espera`, por lo mismo que `hojas-del-trabajo-44`: levanta su servidor
  // en un puerto EFÍMERO (`ESPERA_PUERTO || 0`) y navega a `${BASE}/espera/<llave>` y a la ruta VIRTUAL
  // `/__panel.html`, con la base en una variable. MEDIDO: `__panel.html` sólo aparece en
  // `scripts/guard-lista-de-espera.mjs`; las dos páginas las fabrica él y no las comparte con ningún otro
  // guard. Su sitio en la lista es el de package.json, y lo dio este mismo test al caer.
  assert.deepEqual(s.noResueltos, [
    'guard:contraste',
    'guard:caja-semaforo',
    'guard:caja-documento-suelto',
    'guard:portal-en-la-ficha',
    'guard:notas-en-la-ficha',
    'guard:caja-datos-del-cliente',
    'guard:arranque-sin-red',
    'guard:un-solo-presupuesto',
    'guard:firma-con-tramos',
    'guard:lista-de-espera',
    'guard:hojas-del-trabajo-44',
    'guard:completar-lleva-al-campo',
    'guard:objetivo-tactil',
    'guard:detalle-trabajo-917',
    'guard:rastro-del-menu',
    'guard:marcadores-en-pantalla',
  ],
    '🔴 ha cambiado el conjunto de guards cuyo destino NO se puede derivar. Se declaran para que\n'
    + '  su solape invisible no se lea como «no tiene».');
});

// ═════════════════════════════════════════════════════════════════════════════════════════
// ③ EL CLASIFICADOR DE CONFLICTOS · peaje vs conflicto de verdad
// ═════════════════════════════════════════════════════════════════════════════════════════

test('SCRUM-548 · el clasificador separa el peaje del conflicto de verdad', () => {
  // Los dos lados sólo añaden → se conservan los dos, no hay nada que decidir.
  assert.equal(clasificarConflicto({ mas: 2, menos: 0 }, { mas: 2, menos: 0 }), 'DOS SCRIPTS NUEVOS');
  assert.equal(clasificarConflicto({ mas: 2, menos: 0 }, { mas: 8, menos: 0 }), 'DOS SCRIPTS NUEVOS');
  // Alguien cambió lo que ya estaba → ahí el conflicto hace su trabajo.
  assert.equal(clasificarConflicto({ mas: 1, menos: 1 }, { mas: 1, menos: 0 }), 'MODIFICACION REAL');
  assert.equal(clasificarConflicto({ mas: 1, menos: 1 }, { mas: 1, menos: 1 }), 'MODIFICACION REAL');
  // Y si no hay dato, no se inventa una clase.
  assert.equal(clasificarConflicto(null, { mas: 1, menos: 0 }), 'INDETERMINADO');
});

test('SCRUM-548 · sabe decir DÓNDE cae el conflicto', () => {
  const diff = ['+    "//guard:nuevo": "…",', '+    "guard:nuevo": "node scripts/x.mjs",', '-    "viejo": "…",'].join('\n');
  assert.deepEqual(clavesAnadidas(diff), ['//guard:nuevo', 'guard:nuevo'],
    '🔴 no extrae las claves añadidas, o cuenta también las borradas.');
  assert.equal(familiaDe('guard:nuevo'), 'guard');
  assert.equal(familiaDe('//censo:x'), 'censo');
  assert.equal(familiaDe('test'), '(sin familia)');
});

// ═════════════════════════════════════════════════════════════════════════════════════════
// ④ QUE NO VUELVA LA CIFRA QUE CADUCA
// ═════════════════════════════════════════════════════════════════════════════════════════

/**
 * Un recuento de guards escrito a mano, o un total en segundos atribuido al conjunto.
 *
 * ⚠️ La primera versión exigía «N guards DE NAVEGADOR» y se le escapaba «SIETE guards y 45,9 s
 *    en serie», que es literalmente una de las tres frases que este ticket vino a retirar. Lo
 *    cazó el control de abajo. Ahora basta con un número pegado a «guards»: el criterio no es de
 *    qué familia sean, es que **el número lo invalida el commit de otro**.
 */
const N = '(dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|\\d+)';
const CIFRAS_QUE_CADUCAN = [
  // Un RECUENTO DE LA POBLACIÓN: «los siete guards», «hay nueve guards», «cuenta 9 guards».
  new RegExp(`\\b(los|las|hay|son|suman|cuenta)\\s+${N}\\s+guards?\\b`, 'i'),
  new RegExp(`\\b${N}\\s+guards?\\s+de\\s+navegador\\b`, 'i'),
  // Un TOTAL en segundos atribuido al conjunto.
  /de\s+los\s+[\d.,]+\s*s\b/i,
  /[\d.,]+\s*s\s+en\s+serie/i,
];

// ⚠️ Y LO QUE NO CADUCA NO SE PERSIGUE. «dos guards escritos con dos días de diferencia medían la
//    misma página» es un HECHO de 2026 y seguirá siendo verdad en 2027: no lo invalida el commit
//    de nadie. Perseguirlo obligaría a borrar el motivo por el que existe el censo, que es
//    justamente lo que hace que alguien no lo retire. Lo que caduca es el RECUENTO de la
//    población y el TOTAL de su coste.

test('SCRUM-548 · ningún //comentario cita un número de guards ni un total en segundos', () => {
  const malos = [];
  for (const [k, v] of Object.entries(SCRIPTS)) {
    if (!k.startsWith('//')) continue;
    for (const re of CIFRAS_QUE_CADUCAN) if (re.test(String(v))) malos.push(k + '  →  ' + String(v).match(re)[0]);
  }
  assert.deepEqual(malos, [],
    '🔴 HAY UNA CIFRA QUE CADUCA CON EL COMMIT DE OTRO.\n\n'
    + '  Pasó con «siete guards y 45,9 s», que estaba escrito en tres sitios y llevaba días siendo\n'
    + '  falso: son nueve. Un número así no envejece por su culpa — lo invalida el trabajo de otra\n'
    + '  sesión, así que nadie lo revisa.\n\n'
    + '  Y el TOTAL además no es estable ni en la misma máquina: medido, 54 s y 49,6 s en dos\n'
    + '  pasadas seguidas (−8 %), con un guard variando un 29 %. Por eso tampoco hay trinquete\n'
    + '  sobre el coste: sería rojo o verde por suerte, y un rojo permanente es el que el segundo\n'
    + '  que lo ve desactiva.\n\n'
    + '  Remite a `npm run censo:guards-navegador`. El coste de UN guard sí puede escribirse: es\n'
    + `  suyo y no cambia cuando otro añade el suyo.\n  Encontrado: ${JSON.stringify(malos, null, 2)}`);
});

test('SCRUM-548 · ✅ CONTROL: el detector de cifras caducadas sabe encontrarlas', () => {
  // Sin esto, el verde de arriba podría significar «no hay ninguna» o «no sé buscarlas».
  const VIEJOS = [
    'Cuesta 15,9 s de los 45,9 s que suman los siete guards de navegador',
    'Cuesta 6,2 s de los 45,9 s de los siete guards de navegador.',
    'medido hoy, SIETE guards y 45,9 s en serie',
  ];
  for (const v of VIEJOS) {
    assert.ok(CIFRAS_QUE_CADUCAN.some((re) => re.test(v)),
      `🔴 no reconoce como caducada «${v}», que es literalmente lo que había escrito.`);
  }
  // Y que no muerda lo que SÍ puede escribirse: el coste propio de un guard.
  const BUENO = 'Cuesta unos 16 s. Cuantos guards de navegador hay lo dice `npm run censo:guards-navegador`.';
  assert.ok(!CIFRAS_QUE_CADUCAN.some((re) => re.test(BUENO)),
    '🔴 marca como caducado un texto correcto: el coste propio de un guard no depende de nadie más.');
});

// ═════════════════════════════════════════════════════════════════════════════════════════
// ⑤ LA CONVENCIÓN, DONDE LA LEE QUIEN AÑADE UN GUARD
// ═════════════════════════════════════════════════════════════════════════════════════════

test('SCRUM-548 · la convención está escrita en package.json y dice las cinco cosas', () => {
  const c = String(SCRIPTS['//guards'] || '');
  assert.ok(c, '🔴 falta la entrada `//guards`. La convención tiene que estar donde la lee quien\n'
    + '  añade un guard, no en un documento que no va a abrir.');
  for (const [trozo, porque] of [
    ['ESPERADO', 'que el conflicto es esperado — si no, la próxima sesión lo trata como avería'],
    ['SE CONSERVAN LOS DOS', 'cómo se resuelve, que es siempre igual'],
    ['alfabeticamente', 'por qué ordenar no lo arregla'],
    ['AUTORIDAD', 'por qué no se mudan a otro fichero'],
    ['censo:guards-navegador', 'qué correr al añadir uno, que es lo que sustituye a la suerte'],
  ]) {
    assert.ok(c.includes(trozo), `🔴 la convención no dice ${porque} (falta «${trozo}»).`);
  }
});
