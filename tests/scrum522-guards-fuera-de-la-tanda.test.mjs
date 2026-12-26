// tests/scrum522-guards-fuera-de-la-tanda.test.mjs — SCRUM-522
//
// NUEVE GUARDS FIGURABAN COMO COBERTURA Y NO CORRÍAN EN NINGÚN SITIO.
//
// Levantan un navegador, quedaban fuera de `npm test` por lentos, y **ninguno corría en CI**: un
// PR podía romper lo que vigilan y mergear en verde. La ficha decía «al menos tres» — medido
// derivando de `package.json`, son ~~3~~ **9**.
//
// ── LO QUE ESTE FICHERO NO PUEDE DECIR ─────────────────────────────────────────────────────
// 🔴 NO puede decir que los guards estén verdes: eso lo dice `npm run guards:visuales`, que abre
//    navegador y por eso NO está en la tanda. Aquí se vigila que la puerta siga existiendo, que
//    el workflow la invoque, y que la lista salga DERIVADA en vez de escrita a mano.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fueraDeLaTanda } from '../scripts/guards-visuales.mjs';
import { resolverNavegador, CANDIDATOS } from '../scripts/_navegador.mjs';
import { esDeNavegador } from '../scripts/_solape-de-guards.mjs';
// SCRUM-970 · la cifra de guards fuera de la tanda ya no se escribe aquí: se deriva de esta lista.
import { DECLARADOS, diferencias } from './_guards-de-navegador-declarados.mjs';
import { casosEscritos } from './_casos-escritos.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PKG = JSON.parse(fs.readFileSync(path.join(RAIZ, 'package.json'), 'utf8'));
const SCRIPTS = PKG.scripts || {};
const CI = fs.readFileSync(path.join(RAIZ, '.github', 'workflows', 'ci.yml'), 'utf8');

const GUARDS = ['contraste', 'caja-avisos', 'caja-semaforo', 'cls-barra-anuncio', 'primera-pantalla',
  'vias-de-cobro', 'aviso-bizum', 'a11y-comparativa', 'a11y-landing', 'objetivo-tactil'];

// ═════════════════════════════════════════════════════════════════════════════════════════
// ① SUELO · «todos corren» y «no supe mirar» son el mismo resultado
// ═════════════════════════════════════════════════════════════════════════════════════════

test('SCRUM-522 · 🔴 SUELO: la lista de guards fuera de la tanda no está vacía', () => {
  const fuera = fueraDeLaTanda(SCRIPTS);
  assert.ok(fuera.length > 0,
    '🔴 CIEGO: cero guards de navegador fuera de `npm test`.\n'
    + '  O se han metido todos en la tanda —y entonces la puerta sobra y hay que retirarla a\n'
    + '  mano— o el detector dejó de reconocerlos por su //comentario. «Todos los guards corren»\n'
    + '  y «no supe mirar los scripts» son el mismo resultado con significados opuestos.');

  // El número, con la corrección del ticket A LA VISTA: la ficha decía «al menos tres».
  //
  // SCRUM-648 (fase B) · 9 → 10: entra `guard:caja-semaforo`, que mide la caja del MOTIVO del
  // ámbar en la bandeja de pendientes. Sube A CONCIENCIA y por la misma razón que los otros
  // nueve: la suite no arranca un navegador, y la caja de una microcopy no se puede medir con
  // aritmética — es el hueco que SCRUM-460 declaró y que SCRUM-469 cerró con el motor de
  // maquetado de árbitro.
  // SCRUM-776 · 10 → 11: entra `guard:caja-documento-suelto`, que mide los siete rótulos del
  // flujo de la factura suelta EN LOS DOS MODOS y a 929 y 390 px. Sube por la misma razón que
  // los diez anteriores: el texto lo firma el asesor y la caja se adapta al texto, y eso no se
  // comprueba con aritmética — los rótulos del modo justificante son más largos que los de
  // factura y hay que ver si caben.
  // SCRUM-589 · 11 → 12: entra guard:caja-datos-del-cliente, que mide el bloque «Datos del
  // cliente en el documento» en los DOS estados del control nuevo. Sube por lo mismo que los
  // once anteriores: el texto lo firma el asesor, la caja se adapta al texto y eso no se
  // comprueba con aritmética. Cuesta 5,3 s — el más barato de los cinco guards de caja.
  // SCRUM-795 · 12 → 13: entra `guard:portal-en-la-ficha`, que mide en navegador que la LISTA y
  // la FICHA 360 digan lo mismo sobre el botón del portal. Sube por un motivo distinto al de los
  // cinco guards de caja: aquí no se mide si un texto CABE, sino si un elemento EXISTE. Y no vale
  // mirarlo en el fuente — un `${cond ? botón : ''}` bien puesto y uno mal puesto se leen igual,
  // que es la lección de SCRUM-515. El árbitro tiene que ser el DOM renderizado.
  // SCRUM-722 · 13 → 14: entra `guard:marcadores-en-pantalla`, que mide en navegador que ningún
  // `[PENDIENTE microcopy oficial]` llegue al DOM RENDERIZADO de las 26 vistas del panel, en sus
  // tres estados. Sube por el motivo de SCRUM-795 y no por el de los cinco guards de caja: aquí
  // el árbitro tiene que ser el DOM. Había CUATRO guards de marcadores mirando el FUENTE y
  // ninguno vio uno que estuvo tres días en pantalla — estaba contado y permitido en sus censos.
  // SCRUM-819 · 13 → 14: entra `guard:rastro-del-menu`, que pulsa los 17 destinos del menú y
  // pregunta por `location.hash`, `window.appState.view` e `history`. Sube por un motivo que
  // ninguno de los trece anteriores tenía: **no mide cómo se ve nada**, mide si navegar DEJA
  // RASTRO. Y no puede vivir en la tanda porque el banco de vistas navega poniendo el hash él
  // mismo — en su mundo hash y vista coinciden por construcción, así que esa pregunta no se le
  // puede hacer. Un `history.back()` de banco es la implementación que el banco haya hecho de la
  // semántica que se quiere medir. Cuesta unos 10 s.
  // ⚠️ SCRUM-722 y SCRUM-819 entraron a la vez y LOS DOS escribieron «13 → 14», cada uno por su
  // guard. Es la colisión de contador de SCRUM-662 otra vez: dos ramas que añaden cosas distintas
  // no pueden escribir el mismo número. Aquí la resolución correcta es SUMAR —los dos añaden—, y
  // por eso son 15. Ninguno de los dos comentarios se tira: cada uno dice por qué sube el suyo.
  //
  // ⚠️⚠️ Y HA PASADO TRES VECES: SCRUM-662, luego SCRUM-722 + SCRUM-819, y ahora SCRUM-816, que
  // llegaba con «14 → 15» escrito cuando `main` ya estaba en 15. No es mala suerte: es lo que
  // hace un contador escrito a mano en un fichero que varias ramas tocan a la vez, y por eso la
  // marca de conflicto sólo sale en los COMENTARIOS — el `assert.equal` de abajo no la lleva, así
  // que git lo auto-mezcla y el fichero queda mintiendo sin que nadie lo vea.
  // 🔴 LA RESOLUCIÓN CORRECTA ES SIEMPRE LA MISMA, Y NUNCA ES ELEGIR UN LADO NI CALCULAR: se
  // SUMAN los comentarios —cada rama añade el suyo, ninguno se tira— y después se vuelve a MEDIR
  // corriendo este test, que imprime lo que `fueraDeLaTanda` devuelve de verdad. Poner el número
  // por aritmética es exactamente el fallo que este fichero existe para denunciar: quien lo hace
  // ajusta el número a lo que esperaba en vez de a lo que hay.
  // SCRUM-816 · 15 → 16: entra `guard:lista-trabajos`, y sube por un motivo NUEVO en esta lista:
  // los quince anteriores OBSERVAN una pantalla (miden una caja, leen un árbol, buscan un
  // marcador); éste la PULSA. Tiene que probar que el clic en el desplegable de técnicos asigna
  // sin navegar y que el clic en la fila navega sin asignar — dos afirmaciones sobre lo que pasa
  // DESPUÉS de un gesto, y eso no existe en un DOM servido muerto. Por lo mismo no podía usar
  // `_pagina-panel.mjs`, que serializa el mini-DOM: carga los scripts de verdad en el navegador.
  // Comprobado en rojo quitando `[data-fila-no-navega]`: caen las dos afirmaciones de ①.
  // SCRUM-823 · 16 → 17: entra `guard:escalera-por-estado`. Sube por el motivo de SCRUM-816 —
  // PULSA, no observa— y por uno propio: es el único que monta LAS DOS pantallas del Trabajo a la
  // vez y compara lo que dicen. La escalera es una sola función, pero «llamar a la misma función»
  // no garantiza «decir y poder hacer lo mismo»: medido, el detalle pintaba el rótulo nuevo y se
  // quedaba en «Enviando…» para siempre. Eso sólo se ve pulsando en las dos.
  // Comprobado en rojo quitando la rama de `agendar` del detalle: cae ② nombrando el botón colgado.
  // SCRUM-831 · 17 → 18: entra `guard:albaranes-con-acciones`. Sube por el motivo de SCRUM-816
  // —PULSA— y por uno propio: es el único que juzga si una lista OFRECE el siguiente paso de cada
  // fila, que no es una caja ni un rótulo sino una decisión de producto. Y lleva una comprobación
  // que ninguno de los diecisiete tenía: que el rótulo no sea un IDENTIFICADOR. Su primera pasada
  // salió verde con «btnConvertirFactura» en pantalla porque contaba acciones sin mirar qué dicen.
  // SCRUM-892 · 18 → 19: entra `guard:firma-con-tramos`. Un lienzo oculto solo mide 0 con layout
  // real, así que la firma vacía de «3 opciones» no se ve sin navegador. Dibuja con el ratón y juzga
  // lo enviado con el criterio del servidor; el modo normal hace de control. Comprobado en rojo
  // quitando solo el cambio del lienzo: «3 opciones» 0×0 y 6 caracteres sin trazo.
  // SCRUM-894 · 19 → 20: entra `guard:falta-en-otra-pestana`. PULSA, como 816: «Guardar cambios» de
  // Configuración con un obligatorio vacío en otra pestaña. Solo un navegador valida formularios, y
  // el fallo era justo eso: el navegador frenaba el envío y no podía señalar un campo oculto.
  // Comprobado en rojo contra `018d1807` (17-sep-2026): 6 de 12 casos.
  // SCRUM-888 (punto 2) · entra `guard:descuento-redibuja`. TECLEA en el editor de
  // presupuestos con el panel real: un dto de línea y un descuento global tienen que mover el total
  // y la vista previa a la vez. No cabe en el banco de Node, que repinta con `innerHTML` acumulando.
  // Comprobado en rojo contra `7c1f259e` (17-sep-2026): los dos anchos, dto y global.
  // SCRUM-904 · entra `guard:completar-lleva-al-campo`. PULSA las 4 filas del checklist de
  // Configuración desde las 9 pestañas. Sube por el motivo de SCRUM-894 —sólo un navegador sabe si
  // algo SE VE: en el fuente, un `focus()` sobre un campo visible y uno sobre un campo oculto se
  // leen igual— y por uno propio que ninguno de los anteriores tenía: **exige que la superficie que
  // mide esté MONTADA antes de dar veredicto**. Su primera pasada dejó 9 casos sin medir porque el
  // banco devolvía `{enabled:false}` y la tarjeta de Connect ni se pintaba; ahora eso es una
  // ceguera declarada, no un verde. Comprobado en rojo contra el `settingsView.js` de `76c786f6`
  // (17-sep-2026): exit 1 con 33 fallos de 36 casos.
  //
  // ⚠️⚠️⚠️ Y HA PASADO UNA CUARTA VEZ, HOY: SCRUM-888 y SCRUM-904 escribieron LOS DOS «20 → 21»,
  // cada uno por su guard, y chocaron en el merge. Se aplicó lo que dice el párrafo de arriba y que
  // ya había costado tres veces: **se SUMAN los dos comentarios —ninguno se tira— y el número se
  // vuelve a MEDIR corriendo este test**, que imprime lo que `fueraDeLaTanda` devuelve de verdad.
  // No se calculó 21+1: se corrió y se leyó. Los números de los dos comentarios se han quitado
  // justo por eso — el que vale es el del `assert`, y cada comentario dice QUÉ entra, no cuánto.
  // SCRUM-888c · entra `guard:descuentos-en-el-detalle`. OBSERVA la ficha de un presupuesto
  // servida por el panel real: líneas, base e IVA pintados con los descuentos, y sin descuentos
  // idénticos a la cuenta de siempre. La tabla de la ficha se arma con `innerHTML`, que el banco de
  // Node no reproduce. Comprobado en rojo contra `e437a51f` (17-sep-2026): 3 de 4 casos.
  // SCRUM-918 · entra `guard:arranque-sin-red`. RECARGA sin red con el service worker de
  // verdad: el corte lo hace el servidor destruyendo cada conexión, porque `setOffline` no corta el
  // SW. Nada de esto existe fuera de un navegador. Comprobado en rojo contra `2be8fe16`
  // (17-sep-2026): recargar sin red acababa en la pantalla de error de Chrome.
  // SCRUM-909 · entra `guard:rotulos-de-la-linea`. Mide el ANCHO REAL de la columna del concepto
  // en el editor y si el rótulo CABE en su caja, en 10 anchuras. Sube aquí porque el defecto es un
  // número que sólo existe cuando el navegador resuelve la rejilla: en el fuente, un
  // `minmax(0, 3fr)` que funciona y uno que deja la columna en 0 px se leen igual. Y trae su propio
  // motivo, que no tenía ninguno de los anteriores: **el guard evidente para este defecto sale
  // VERDE contra la pantalla rota** —las cajas de los dos rótulos no se cruzan, se cruza el TEXTO
  // que se desborda de una caja de 0 px—, así que la aserción NO es por intersección. Comprobado en
  // rojo contra `8b3f26d2` (17-sep-2026): 7 de 10 anchuras.
  // SCRUM-915d · entra `guard:pasos-del-editor`. RECORRE el editor con clics de verdad y juzga qué se
  // VE después de pulsar (un paso abierto, «Continuar» sólo cuando se puede, resúmenes, «Cambiar»,
  // Ajustes en la página) e incluye el inventario de hoy como control positivo. Sube aquí porque lo
  // que se juzga sólo existe con el CSS resuelto. Comprobado en rojo contra `c60008bd` (18-sep-2026):
  // todos los casos con todos los pasos a la vez. El número de abajo se midió corriendo este test.
  // SCRUM-947 · entra `guard:foto-del-gasto`. Mete una foto de móvil de 3–5 MB en el modal REAL
  // del gasto y lo guarda contra un servidor con el MISMO `express.json({ limit: '2mb' })` que
  // producción. Decodificar y reducir una imagen sólo existe en un navegador (canvas). Comprobado en
  // rojo contra `e76580b1` (18-sep-2026): 4 de 5 casos con «API 413: Payload Too Large».
  // ⚠️ SCRUM-915d y SCRUM-947 escribieron LOS DOS «25 → 26» a la vez, cada uno por su guard: es la
  // quinta colisión de este contador. Resuelta como manda el párrafo de arriba: se SUMAN los dos
  // comentarios y el número se vuelve a MEDIR corriendo este test tras el merge (18-sep-2026).
  // SCRUM-937b · entra `guard:nif-del-gasto`. Teclea en el NIF del modal del gasto con y sin
  // proveedor y guarda contra un servidor cuyo veredicto sale de `queFueDelNif` compilado. Sube aquí
  // porque el banco no frena el teclado en un campo de solo lectura ni pinta el aviso flotante.
  // Comprobado en rojo contra `34d06bb4` (18-sep-2026): 3 de 4 casos, con el positivo en verde.
  // ⚠️ SCRUM-937b y SCRUM-947 escribieron LOS DOS «26 → 27» a la vez: sexta colisión. Entró 947
  // primero; 937b, al mergear main, sumó los dos comentarios y MIDIÓ el número corriendo este test.
  // SCRUM-917c · entra `guard:lista-trabajos-917`. PULSA, como 816: mide la lista de Trabajos
  // rediseñada contra su inventario «antes → después» fila a fila, y cada acción de la fila se
  // pulsa con el ratón y se juzga por el ESTADO después (la petición, el modal, la navegación):
  // la lección del «⋯» del prototipo, cuyas capturas eran perfectas con los botones muertos.
  // Comprobado en rojo contra `e76580b1` (18-sep-2026): 24 de 47 comprobaciones.
  // ⚠️ SÉPTIMA colisión, y la SEGUNDA que se lleva 917c: el 18-sep chocó con 915d en el «26», y hoy
  // 20-sep, al mergear main, se ha encontrado con que 947 y 937b habían movido el contador a 28
  // mientras esta rama estaba sin empujar. Resuelto las dos veces igual, como manda el párrafo de
  // arriba: NINGÚN comentario se tira, los tres se quedan, y el número NO se suma —se vuelve a
  // MEDIR corriendo este test sobre el árbol ya fusionado.
  // SCRUM-917e · entra `guard:detalle-trabajo-917`. Cuenta cuántas VECES se lee un importe en el
  // DETALLE pintado, que es el ticket entero: el mismo «590,00 €» salía siete veces en la misma
  // pantalla. Sube aquí porque eso no se puede contar en el fuente — el importe sale de una
  // plantilla, de `progressBar()` en otro fichero y del rail en un tercero, y sólo el DOM resuelto
  // sabe cuántas veces lo lee una persona. Trae dos controles que ninguno de los anteriores tenía:
  // uno de DISCRIMINACIÓN (cuatro Trabajos distintos tienen que pintar cuatro pantallas distintas,
  // comprobado ANTES de leer ningún resultado) y uno de NO PÉRDIDA (el aviso firmado de SCRUM-887
  // no puede desaparecer al retirar el bloque DINERO del rail). Comprobado en rojo contra el árbol
  // sin tocar (20-sep-2026): 32 de 92. El número de abajo se midió corriendo este test.
  // SCRUM-926 · entra `guard:duplicar-conserva`. PULSA «Duplicar» de verdad y lee el editor que
  // sale: mide que la copia no pierde el descuento global ni las condiciones de pago. Sube aquí
  // porque el campo del descuento se juzga por `hidden` con el CSS resuelto y el duplicado pasa
  // por `renderAppView`. Cada campo lleva SU control positivo, porque un campo vacío y un lector
  // que no sabe mirarlo se leen igual. Comprobado en rojo contra `17a1ec57` (20-sep-2026): 3 de 9
  // casillas, con los dos positivos en verde; y por mutación, cada mitad del arreglo tumba SOLO
  // sus casillas. El número de abajo se midió corriendo este test, no sumando uno.
  // ⚠️ OCTAVA colisión (20-sep-2026, SCRUM-917e): 917e y 926 escribieron los dos su comentario
  // sobre el mismo «29 → 30», y el merge dejó los COMENTARIOS en conflicto pero la CIFRA no —
  // la línea de abajo bajó limpia diciendo 30 cuando ya hay 31 guards. Es el caso que más
  // engaña de este contador: el conflicto que sí ves te tapa el que no. Los dos comentarios se
  // quedan, y el número se vuelve a MEDIR corriendo este test sobre el árbol ya fusionado.
  // SCRUM-965 · entra `guard:un-solo-presupuesto`. PULSA «Generar presupuesto» DOS veces y cuenta
  // las peticiones que llegan al SERVIDOR, que es donde se ve el defecto: en pantalla los dos clics
  // se leen igual. Sube aquí porque necesita navegador —el estado que decide (la huella del payload
  // y la hoja abierta) sólo existe en tiempo de render— y porque lleva su control NEGATIVO dentro:
  // si entre los dos clics cambia el precio, tienen que salir DOS documentos, no uno. Sin ese caso,
  // un arreglo que bloqueara SIEMPRE el segundo clic habría pasado por bueno.
  // SCRUM-915e1 · entra `guard:documento-vivo`. Mira el DOCUMENTO de la derecha del editor, que es
  // el papel que recibe el cliente, y sube aquí porque las tres cosas que vigila se leen IGUAL en
  // el fuente y sólo existen en el árbol renderizado: que el pie lleve la fecha que el profesional
  // puso y no una coletilla fija, que el papel se rehaga mientras se escribe, y que sus filas
  // cuelguen de un `tbody` de verdad —`createElement('linesBody')` no lo es, y por eso la cebra
  // del CSS no había pintado nunca—. Comprobado en rojo contra `e73e1630` (20-sep-2026): 7
  // hallazgos en 5 de 5 casos; y por mutación, quitar SÓLO la delegación tumba exactamente las dos
  // casillas de la fecha y ninguna más.
  // SCRUM-915h · entra `guard:conceptos-limpios`. Mira el paso Conceptos DESPUÉS DE PULSAR: el menú
  // ⋯ de la línea, la hoja de ajustes, qué ficha se ve y qué no, y la tecla N; nada de eso existe
  // fuera del render. Comprobado en rojo con el `public/` de main, con el control de la N (en #home
  // SÍ abre) medido primero y en página limpia (21-sep-2026): 8 hallazgos en 5 de 5 casos.
  // SCRUM-915i · entra `guard:cabecera-del-editor`. Mira el menú «⋯» de arriba, la hoja de
  // confirmación de «Limpiar formulario» y el borrador tras recargar: el menú y la hoja sólo existen
  // al pulsar, y el borrador en el `localStorage` de un navegador. Comprobado en rojo con el
  // `public/` de 915h (21-sep-2026): 6 hallazgos en 4 de 4 casos.
  // SCRUM-915g · entra `guard:ajustes-del-justificante`. Mide la fila «Ajustes del documento» del
  // documento suelto DESPUÉS DE PULSAR «Cambiar» y «Listo» —qué queda a la vista, qué dice su resumen,
  // cuánto mide su botón a 390 px—, y nada de eso existe fuera del render. Comprobado en rojo con el
  // `public/` de main 092ccb5a (21-sep-2026): 6 hallazgos en 6 de 6 casos; y por mutación, siete
  // mutantes, los siete caen.
  // El número de abajo se MIDIÓ corriendo este test sobre el árbol ya fusionado, no sumando uno.
  // ⚠️ NOVENA colisión (20-sep-2026, al mergear main en la rama del #1541): otra vez los DOS
  // comentarios en conflicto y la CIFRA no —917e decía 31 y main ya decía 31 por otro camino—,
  // así que el merge la habría dejado pasar sin mirar. Re-medida corriendo este test.
  // ⚠️ DÉCIMA colisión (21-sep-2026, otra vez al mergear main en la rama del #1541): main trajo
  // 965 y 915e1, cada uno con SU comentario en su propio bloque, y el conflicto cayó sólo en el
  // comentario de la novena. Se quedan todos, y la cifra NO se toma de ninguno de los dos lados:
  // se volvió a MEDIR corriendo este test sobre el árbol ya fusionado. Y otra vez la cifra
  // mentía sin marca de conflicto: bajó limpia de main diciendo 32, y medida da 33 (cada lado
  // contaba sus guards y no los del otro).
  //
  // ⚠️ NOVENA COLISIÓN, Y ÉSTA SE RESOLVIÓ EN VIVO MIENTRAS SE ARREGLABA LA OCTAVA: SCRUM-965
  // entró en `main` con «30 → 31» mientras esta rama tenía 30. Resuelta como manda el párrafo de
  // arriba y como manda el arreglo de abajo: **el comentario de 965 se queda entero**, su guard se
  // apunta en su propia línea de la lista declarada, y el número **NO se suma: se vuelve a MEDIR**
  // corriendo este test sobre el árbol ya fusionado. Que la colisión número nueve ocurriera dentro
  // del ticket que la arregla no es casualidad: es la frecuencia del defecto.
  //
  // ══════════════════════════════════════════════════════════════════════════════════════════
  // 🔴 SCRUM-970 · Y AQUÍ YA NO HAY NINGÚN NÚMERO ESCRITO A MANO. Ésta era la OCTAVA colisión.
  //
  // Todo lo de arriba se queda: cada comentario dice por qué entró SU guard y ninguno se tira.
  // Lo que se va es el `assert.equal(fuera.length, 30)` que había justo aquí, porque la forma que
  // esos párrafos llevan cuatro días denunciando **no se arregla avisando**:
  //
  //   · dos ramas añaden un guard cada una y las dos escriben el MISMO número nuevo;
  //   · git marca conflicto en los COMENTARIOS, que son distintos → alguien lo ve y los suma;
  //   · pero la línea del número es IDÉNTICA en las dos, git la auto-mezcla SIN conflicto, y el
  //     fichero queda mintiendo por uno.
  //
  //       🔒 El conflicto que sí ves te tapa el que no.
  //
  // MEDIDO con un merge de tres vías de verdad sobre este mismo fichero (evidencia
  // `docs/master/evidencias/scrum970/colision-del-contador.mjs`): partiendo de 30, dos ramas que
  // añaden un guard cada una dejan **31 donde la verdad son 32**, con marca de conflicto al lado
  // que tapa que entró mal.
  //
  // Ahora la cifra se DERIVA de `tests/_guards-de-navegador-declarados.mjs`, donde los guards van
  // **uno por línea** — así dos ramas que añaden el suyo escriben líneas DISTINTAS en el MISMO
  // sitio y chocan de verdad, que es el conflicto que se buscaba.
  //
  // ⚠️ El trinquete no se relaja: se endurece. Antes decía «han cambiado de 30 a 31»; ahora dice
  //    QUÉ guard sobra o falta, por su nombre. Ganar comodidad no podía perder detección.
  // ══════════════════════════════════════════════════════════════════════════════════════════
  // SCRUM-2063 · entra `guard:lista-de-espera`: mide en Chromium la página `/espera/:token` (la foto que
  // el navegador reduce con un lienzo y lo que llega de verdad al servidor, las miniaturas, la urgencia,
  // 44 px) y el panel de Solicitudes. No cabe en la tanda por lo mismo que los demás: necesita un
  // navegador y un lienzo de verdad, y la tanda no arranca ninguno.
  const { sinDeclarar, declaradosQueYaNoEstan } = diferencias(fuera);
  assert.deepEqual({ sinDeclarar, declaradosQueYaNoEstan }, { sinDeclarar: [], declaradosQueYaNoEstan: [] },
    '🔴 LA LISTA DE GUARDS FUERA DE LA TANDA NO CUADRA CON LO DECLARADO.\n'
    + `  Sin declarar (están en package.json y no en la lista): ${JSON.stringify(sinDeclarar)}\n`
    + `  Declarados que ya no están:                            ${JSON.stringify(declaradosQueYaNoEstan)}\n`
    + '  Si has añadido un guard: apúntalo EN SU PROPIA LÍNEA al final de\n'
    + '  `tests/_guards-de-navegador-declarados.mjs`, y deja aquí arriba tu comentario diciendo\n'
    + '  POR QUÉ no cabe en la tanda. Los dos sitios, no uno.\n'
    + '  Si ha desaparecido uno: di CUÁL y por qué antes de quitarlo de la lista.\n'
    + `  Ahora mismo hay ${fuera.length} guards fuera de la tanda y ${DECLARADOS.length} declarados.`);

  // ✅ CONTROL DEL PROPIO TRINQUETE: la lista declarada no puede estar vacía ni llevar repetidos.
  // Vacía, «no sobra ni falta ninguno» sería cierto sobre la nada; con un nombre repetido, los
  // conjuntos cuadrarían y la cifra derivada dejaría de ser la cuenta.
  assert.ok(DECLARADOS.length > 0, '🔴 la lista declarada está vacía: no estaría comparando nada.');
  assert.equal(new Set(DECLARADOS).size, DECLARADOS.length,
    '🔴 hay un guard declarado dos veces. Con repetidos, la cifra derivada deja de ser la cuenta.');
  // ⚠️ ONCEAVA colisión (21-sep-2026, al mergear main en la rama del #1552 —SCRUM-970—): 970 quitaba
  // de aquí el número escrito a mano y main, a la vez, lo subía a 33 con 915e1. Se quedan TODOS los
  // comentarios de los dos lados, se tira la línea `assert.equal(fuera.length, 33, …)` —era justo lo
  // que 970 arregla— y `guard:documento-vivo` se apunta en su propia línea de la lista declarada.
  // ⚠️ DUODÉCIMA colisión (21-sep-2026, al mergear main en `scrum-915h-conceptos-limpios`): la rama
  // traía el número escrito a mano (34, con `guard:conceptos-limpios`) y main ya lo había quitado
  // con SCRUM-970. Se queda TODO lo de main, se tira el `assert.equal(fuera.length, 34, …)` —es lo
  // que 970 arregla— y `guard:conceptos-limpios` se apunta en su propia línea de la lista declarada.
});

test('SCRUM-522 · la lista sale DERIVADA de package.json, no escrita aquí', () => {
  // Se comprueba contra un `scripts` de mentira: si la función devolviera siempre lo mismo,
  // el trinquete de arriba estaría midiendo una constante.
  const falso = {
    test: 'npm run build && node --test tests/*.test.mjs',
    pretest: 'node scripts/_algo.mjs',
    '//guard:uno': 'levanta un navegador con puppeteer',
    'guard:uno': 'node scripts/guard-uno.mjs',
    // ⚠️ El caso negativo NO puede llevar la palabra «navegador» dentro, ni siquiera para negarla:
    //    `esDeNavegador` busca esa palabra en el //comentario, así que «esto NO abre navegador»
    //    daba positivo. Un corpus de control que dice lo contrario de lo que cree decir.
    '//guard:dos': 'esto mira ficheros en disco, sin abrir nada',
    'guard:dos': 'node scripts/guard-dos.mjs',
  };
  assert.deepEqual(fueraDeLaTanda(falso), ['guard:uno'],
    '🔴 o no distingue los de navegador por su //comentario, o no deriva de lo que se le pasa.');

  // Y que sepa EXCLUIR lo que la tanda ya corre: si no, la puerta repetiría trabajo y, peor,
  // diría que vigila algo que ya estaba vigilado.
  const conTanda = { ...falso, test: 'node --test tests/*.test.mjs && npm run guard:uno' };
  assert.deepEqual(fueraDeLaTanda(conTanda), [],
    '🔴 no excluye un guard que la tanda YA corre.');
});

// ═════════════════════════════════════════════════════════════════════════════════════════
// ② EL NAVEGADOR · lo que hace que puedan correr en CI, y su suelo
// ═════════════════════════════════════════════════════════════════════════════════════════

test('SCRUM-522 · el resolutor encuentra el navegador donde lo haya', () => {
  // `existe` se inyecta: sin eso este resolutor sólo se probaría en un sistema operativo y las
  // demás ramas —las que de verdad corren en CI— no las miraría nadie.
  const soloLinux = (p) => p === '/usr/bin/microsoft-edge';
  const r = resolverNavegador({}, soloLinux);
  assert.equal(r.ok, true, '🔴 no encuentra Edge en la ruta de Linux, que es la del runner de CI.');
  assert.equal(r.ruta, '/usr/bin/microsoft-edge');

  const soloChrome = (p) => p === '/usr/bin/google-chrome';
  assert.equal(resolverNavegador({}, soloChrome).ruta, '/usr/bin/google-chrome',
    '🔴 no cae a Chrome cuando no hay Edge.');
});

test('SCRUM-522 · 🔴 SUELO: sin navegador NO devuelve una ruta plausible', () => {
  const r = resolverNavegador({}, () => false);
  assert.equal(r.ok, false,
    '🔴 ha devuelto una ruta con cero navegadores instalados. Una ruta plausible haría que el\n'
    + '  guard fallara al abrirla y el rojo diría «no se pudo abrir» en vez de «aquí no hay».');
  for (const c of CANDIDATOS) {
    assert.ok(r.motivo.includes(c.ruta),
      `🔴 el motivo no nombra ${c.ruta}. Un «no lo encuentro» sin decir dónde ha mirado obliga a\n`
      + '  abrir el código para arreglarlo.');
  }
});

test('SCRUM-522 · 🔴 EDGE_PATH puesta y rota NO cae hacia atrás a otro navegador', () => {
  // Alguien la puso a propósito. Taparlo con otro navegador es medir en un sitio distinto del
  // que se pidió, y el informe diría lo que no es.
  const hayDeTodo = () => true;
  const r = resolverNavegador({ EDGE_PATH: '/no/existe/edge' }, (p) => p !== '/no/existe/edge' && hayDeTodo());
  assert.equal(r.ok, false, '🔴 ha ignorado una EDGE_PATH rota y ha usado otro navegador.');
  assert.match(r.motivo, /EDGE_PATH/);

  // Y si está puesta y es buena, manda sobre los candidatos.
  const r2 = resolverNavegador({ EDGE_PATH: '/mi/edge' }, () => true);
  assert.equal(r2.ruta, '/mi/edge', '🔴 EDGE_PATH ha dejado de mandar.');
});

// ═════════════════════════════════════════════════════════════════════════════════════════
// ③ LOS NUEVE, PORTADOS · y sin perder su propio suelo
// ═════════════════════════════════════════════════════════════════════════════════════════

const caso2 = casosEscritos(GUARDS, (g) => `SCRUM-522 · guard-${g} no lleva una ruta de Windows escrita a mano`, (g) => {
  const src = fs.readFileSync(path.join(RAIZ, 'scripts', `guard-${g}.mjs`), 'utf8');
  assert.ok(!src.includes("EDGE_PATH || 'C:/"),
    '🔴 ha vuelto la ruta de Windows por defecto. Con eso este guard no puede correr en el\n'
    + '  runner de CI, y volvería a figurar como cobertura sin serlo.');
  // SCRUM-522 (2ª vuelta): son DOS puertas de entrada al módulo común y vale cualquiera, pero
  // exactamente UNA. `rutaDelNavegador()` sólo resuelve; `lanzarNavegador()` resuelve Y arranca
  // —y es la que además distingue «no arranca» (3) de «no lo encuentro» (2)—. El suelo no se
  // relaja: las dos PARAN, así que ningún guard puede decir «no hay defectos» cuando lo que
  // pasa es que no supo mirar. Lo que se prohíbe sigue siendo resolver por fuera del módulo.
  const porRuta = src.split('rutaDelNavegador()').length - 1;
  const porLanzar = src.split('lanzarNavegador(').length - 1;
  assert.equal(porRuta + porLanzar, 1,
    `🔴 ${g} entra al módulo común ${porRuta + porLanzar} veces (rutaDelNavegador: ${porRuta}, `
    + `lanzarNavegador: ${porLanzar}); tiene que ser exactamente 1.\n`
    + '  Ahí está su suelo: las dos PARAN si no hay navegador, así que ningún guard puede\n'
    + '  llegar a decir «no hay defectos» cuando lo que pasa es que no supo mirar.');
});
test('SCRUM-522 · guard-contraste no lleva una ruta de Windows escrita a mano', caso2(0));
test('SCRUM-522 · guard-caja-avisos no lleva una ruta de Windows escrita a mano', caso2(1));
test('SCRUM-522 · guard-caja-semaforo no lleva una ruta de Windows escrita a mano', caso2(2));
test('SCRUM-522 · guard-cls-barra-anuncio no lleva una ruta de Windows escrita a mano', caso2(3));
test('SCRUM-522 · guard-primera-pantalla no lleva una ruta de Windows escrita a mano', caso2(4));
test('SCRUM-522 · guard-vias-de-cobro no lleva una ruta de Windows escrita a mano', caso2(5));
test('SCRUM-522 · guard-aviso-bizum no lleva una ruta de Windows escrita a mano', caso2(6));
test('SCRUM-522 · guard-a11y-comparativa no lleva una ruta de Windows escrita a mano', caso2(7));
test('SCRUM-522 · guard-a11y-landing no lleva una ruta de Windows escrita a mano', caso2(8));
test('SCRUM-522 · guard-objetivo-tactil no lleva una ruta de Windows escrita a mano', caso2(9));
caso2.todos();

// ═════════════════════════════════════════════════════════════════════════════════════════
// ⑤ SCRUM-522, 2ª VUELTA · LO QUE EL CI ENSEÑÓ Y ESTE FICHERO NO VIGILABA
//
// El primer arreglo resolvió LA RUTA y el runner siguió en rojo, por DOS cosas distintas:
//   · el navegador se encontraba y NO ARRANCABA (sandbox SUID del runner);
//   · **importar la puerta la EJECUTABA**, así que este mismo fichero de test lanzaba los nueve
//     guards y moría en su `process.exit` — 68 s y `'test failed'` sin nombrar un assert.
// Las dos se vigilan aquí, porque las dos se colaron por debajo de lo que ya había escrito.
// ═════════════════════════════════════════════════════════════════════════════════════════

test('SCRUM-522 · 🔴 IMPORTAR la puerta NO la ejecuta', async () => {
  // El fallo que trajo el ticket de vuelta. Se ejercita EJECUTANDO —no leyendo el fuente—: un
  // `esInvocacionDirecta` mal escrito se lee igual de bien y no hace nada (la trampa de la ruta
  // con espacios, SCRUM-429). `EDGE_PATH` rota para que, SI se ejecutara, se note enseguida y
  // sin abrir un solo navegador.
  const { spawnSync } = await import('node:child_process');
  const r = spawnSync(process.execPath,
    ['-e', "import('./scripts/guards-visuales.mjs').then(m => console.log('IMPORT LIMPIO ' + typeof m.fueraDeLaTanda))"],
    { cwd: RAIZ, encoding: 'utf8', env: { ...process.env, EDGE_PATH: '/no/existe/navegador' } });

  assert.equal(r.status, 0,
    `🔴 importar la puerta salió con ${r.status}. Se está EJECUTANDO al importarla, así que\n`
    + '  cualquier test que la importe arrastra los nueve guards dentro de `npm test` y muere en\n'
    + `  su process.exit. Lo que dijo: ${(r.stderr || '').trim().slice(0, 300)}`);
  assert.match(r.stdout || '', /IMPORT LIMPIO function/,
    '🔴 el import no completó, o dejó de exportar `fueraDeLaTanda`.');
});

test('SCRUM-522 · ✅ POSITIVO: lanzada COMO SCRIPT la puerta sí actúa', async () => {
  // Sin esto, «no se ejecuta al importar» y «no se ejecuta nunca» dan el mismo verde — y el
  // segundo deja el job de CI pasando sin correr un solo guard, que es este ticket al revés.
  const { spawnSync } = await import('node:child_process');
  const r = spawnSync(process.execPath, ['scripts/guards-visuales.mjs'],
    { cwd: RAIZ, encoding: 'utf8', env: { ...process.env, EDGE_PATH: '/no/existe/navegador' } });

  assert.equal(r.status, 2,
    `🔴 lanzada como script salió con ${r.status} y no con 2. Con EDGE_PATH rota tiene que\n`
    + '  declararse CIEGA, no pasar en silencio ni caerse por otra cosa.');
  assert.match(r.stderr || '', /NO SUPE MIRAR/, '🔴 para, pero sin decir por qué.');
});

test('SCRUM-522 · 🔴 «no lo encuentro» y «no arranca» son DOS códigos, no uno', async () => {
  const { SALIDA_NO_ENCONTRADO, SALIDA_NO_ARRANCA, lanzarNavegador } =
    await import('../scripts/_navegador.mjs');
  assert.notEqual(SALIDA_NO_ENCONTRADO, SALIDA_NO_ARRANCA,
    '🔴 los dos diagnósticos han vuelto a compartir código de salida. Eran indistinguibles, y\n'
    + '  por eso un guard que no midió NADA se leía como un hallazgo real.');
  assert.notEqual(SALIDA_NO_ARRANCA, 1,
    '🔴 «no arranca» vale 1, que es el código de «he encontrado defectos». Es exactamente la\n'
    + '  confusión que este arreglo quita: la puerta lo pintaría `rojo(1)`.');
  assert.equal(typeof lanzarNavegador, 'function', '🔴 no existe el arranque común.');
});

test('SCRUM-617 · 🔴 el tope de arranque POR DEFECTO no se toca', async () => {
  // El runner mató a `guard-contraste` en el tope de arranque de puppeteer (30 000 ms). La
  // tentación es subir el número «a ver si cuela»: eso compra el verde sin saber por qué, y el
  // día que el arranque tarde de verdad nadie se entera. El tope se sube por ENTORNO y sólo para
  // medir; el valor por defecto se queda donde estaba y este test es lo que lo sostiene.
  const { TOPE_ARRANQUE_POR_DEFECTO, topeDeArranque } = await import('../scripts/_navegador.mjs');

  assert.equal(TOPE_ARRANQUE_POR_DEFECTO, 30_000,
    '🔴 ha cambiado el tope de arranque POR DEFECTO. Si es para que el CI pase, no es un arreglo:\n'
    + '  es comprar el verde con un número más grande. Si hay motivo, va escrito al lado y este\n'
    + '  número se cambia a propósito, no de paso.');
  // AUSENTE — el caso NORMAL desde que se retiró la temporal, y por eso va primero y nombrado:
  // la clave NO EXISTE en el entorno, que no es lo mismo que existir vacía.
  assert.equal(topeDeArranque({}), 30_000,
    '🔴 sin la variable en el entorno tiene que valer el de siempre. Éste es el caso de todos los\n'
    + '  días desde que se retiró la pasada de medición de SCRUM-617.');
  assert.ok(!('NAVEGADOR_TIMEOUT_MS' in {}), 'control del propio caso: la clave no está.');

  assert.equal(topeDeArranque({ NAVEGADOR_TIMEOUT_MS: '120000' }), 120_000,
    '🔴 la variable de medición ha dejado de mandar.');

  // Y que una variable basura NO deje el tope en algo raro: un tope de 0 o NaN sería «sin tope»
  // o «arranque imposible», y las dos se leerían como otra cosa.
  for (const malo of ['', 'ochenta', '0', '-5', undefined, '  ']) {
    assert.equal(topeDeArranque({ NAVEGADOR_TIMEOUT_MS: malo }), 30_000,
      `🔴 con NAVEGADOR_TIMEOUT_MS=${JSON.stringify(malo)} el tope no cae al de siempre.`);
  }
});

test('SCRUM-617 · 🔴 el workflow NO lleva el tope de medición puesto', () => {
  // ── POR QUÉ ESTO ES UN TEST Y NO UNA NOTA ─────────────────────────────────────────────────
  // El 24-ago-2026 esa línea entró a `main` dentro del merge del ticket, marcada «TEMPORAL» y con
  // su caducidad escrita. La marca no la retiró: la retiró alguien que fue a mirar. Una medida
  // temporal con el tope cuatro veces más alto NO ROMPE NADA VISIBLE — por eso es justo la clase
  // de línea que se queda para siempre, y por eso necesita mecanismo y no una promesa.
  //
  // ⚠️ SI ESTÁS HACIENDO OTRA PASADA DE MEDICIÓN y este test te molesta: eso es lo que tiene que
  // pasar. Ponla, mide, quítala y este test vuelve a verde solo. Si de verdad hay que dejarla, se
  // cambia ESTE test a propósito y con el motivo — que es exactamente la decisión consciente que
  // la vez pasada no llegó a tomarse.
  // 🔴 SE MIRA EL YAML SIN COMENTARIOS, y no es un detalle: la primera versión de este test
  // buscaba el nombre en el fichero entero y SE CAZÓ A SÍ MISMA — el comentario que explica por
  // qué la línea no puede estar la nombra, así que el guard salía rojo con la línea ya retirada.
  // Es la trampa de autorreferencia que la casa tiene escrita; aquí mordió en el estreno.
  const ciSinComentarios = CI.split('\n').filter((l) => !/^\s*#/.test(l)).join('\n');

  // ✅ CONTROL POSITIVO del filtro: si quitar comentarios se llevara medio fichero, el
  // `doesNotMatch` de abajo pasaría sobre la nada. Tiene que seguir viéndose la invocación real.
  assert.match(ciSinComentarios, /run: npm run guards:visuales/,
    '🔴 al quitar comentarios se ha perdido el job: lo de abajo estaría midiendo sobre un vacío.');

  assert.doesNotMatch(ciSinComentarios, /NAVEGADOR_TIMEOUT_MS/,
    '🔴 `.github/workflows/ci.yml` vuelve a fijar NAVEGADOR_TIMEOUT_MS.\n'
    + '  Con el tope subido, un arranque que se cuelgue DE VERDAD tarda cuatro veces más en\n'
    + '  denunciarse, y el verde del CI deja de significar lo que parece.\n'
    + '  El valor por defecto (TOPE_ARRANQUE_POR_DEFECTO) no lo elegimos nosotros: es el de\n'
    + '  puppeteer, y tiene procedencia. Un valor intermedio inventado no la tiene.');
});

test('SCRUM-617 · el ARRANQUE se mide aparte del total, y la puerta lo lee', async () => {
  // El total de un guard mezcla arrancar y comprobar. Con un solo número no se puede saber cuál
  // de las dos se disparó — que es exactamente la pregunta que dejó abierta el rojo del runner.
  const { MARCA_ARRANQUE } = await import('../scripts/_navegador.mjs');
  assert.ok(MARCA_ARRANQUE && MARCA_ARRANQUE.length > 3, '🔴 no hay marca de arranque.');

  const puerta = fs.readFileSync(path.join(RAIZ, 'scripts', 'guards-visuales.mjs'), 'utf8');
  assert.match(puerta, /MARCA_ARRANQUE/,
    '🔴 la puerta ya no lee la marca: volvería a enseñar sólo el total, y el arranque de los ocho\n'
    + '  que NO fallan no se vería (la puerta sólo vuelca la salida del que cae).');
  assert.match(puerta, /arranque/,
    '🔴 la tabla de la puerta ha dejado de enseñar el arranque.');
});

test('SCRUM-522 · 🔴 el aislamiento del navegador se relaja SÓLO en CI', async () => {
  // `--no-sandbox` puesto por defecto es un cambio que nadie pidió y que no se nota. Se
  // comprueba en las dos direcciones con un entorno inyectado, para no depender de dónde corra.
  const { argsDeAislamiento } = await import('../scripts/_navegador.mjs');

  assert.deepEqual(argsDeAislamiento({}), [],
    '🔴 fuera de CI se están pasando argumentos de aislamiento. Ahí NO se relaja nada.');
  assert.deepEqual(argsDeAislamiento({ CI: '' }), [],
    '🔴 una `CI` vacía cuenta como CI. Sólo cuando de verdad lo es.');

  const enCi = argsDeAislamiento({ CI: 'true' });
  assert.ok(enCi.includes('--no-sandbox') && enCi.includes('--disable-setuid-sandbox'),
    '🔴 en CI no se pasan los argumentos que hacen falta: el helper SUID del runner aborta el\n'
    + '  arranque y los guards vuelven a no medir nada.');
});

test('SCRUM-522 · 🔴 y ese suelo común PARA de verdad, no devuelve una ruta', async () => {
  // 🔴 Se ejercita EJECUTANDO, no leyendo. Cuatro de los nueve guards no tenían comprobación
  //    propia —envuelven el `launch` en un `try`—, así que el suelo de los nueve es hoy éste y
  //    sólo éste: si `rutaDelNavegador` devolviera en vez de parar, esos cuatro seguirían
  //    adelante con una ruta rota y su rojo diría «no se pudo abrir» en lugar de «aquí no hay».
  const { spawnSync } = await import('node:child_process');
  const correr = (edgePath) => spawnSync(process.execPath,
    ['-e', "import('./scripts/_navegador.mjs').then(m => { m.rutaDelNavegador(); console.log('HA SEGUIDO'); })"],
    { cwd: RAIZ, encoding: 'utf8', env: { ...process.env, EDGE_PATH: edgePath } });

  // ✅ EL HERMANO POSITIVO, y no es adorno. Sin él, «no aparece HA SEGUIDO» sería verde también
  //    si el proceso muriera por cualquier otro motivo, o si el token no pudiera imprimirse
  //    nunca. Se prueba primero que SÍ aparece cuando la ruta existe — se apunta al propio
  //    binario de node, que existe siempre y es lo único que `rutaDelNavegador` comprueba.
  const bien = correr(process.execPath);
  assert.equal(bien.status, 0, `🔴 con una ruta que EXISTE salió con ${bien.status}: ${bien.stderr}`);
  assert.match(bien.stdout || '', /HA SEGUIDO/,
    '🔴 el token no aparece ni cuando debe. Entonces su ausencia de abajo no significaría nada.');

  // 🔴 Y ahora la negación, que ya sí dice algo.
  const r = correr('/no/existe/navegador');
  assert.equal(r.status, 2,
    `🔴 con EDGE_PATH rota salió con ${r.status} y no con 2. El 2 es lo que distingue «no supe\n`
    + '  mirar» de «no hay defectos» en toda la casa.');
  assert.ok(!(r.stdout || '').includes('HA SEGUIDO'),
    '🔴 ha devuelto una ruta y el programa ha continuado. Tiene que parar.');
  assert.match((r.stderr || ''), /NO SUPE MIRAR/, '🔴 para, pero sin decir por qué.');
});

// ═════════════════════════════════════════════════════════════════════════════════════════
// ④ LA PUERTA, Y QUE CI LA INVOQUE — que es lo único que hace que esto proteja
// ═════════════════════════════════════════════════════════════════════════════════════════

test('SCRUM-522 · la puerta está declarada con su //comentario', () => {
  assert.equal(SCRIPTS['guards:visuales'], 'node scripts/guards-visuales.mjs',
    '🔴 falta el comando `guards:visuales` o apunta a otro sitio.');
  assert.ok(String(SCRIPTS['//guards:visuales'] || '').length > 200,
    '🔴 falta su //comentario. Un comando sin explicación se borra el día que estorba.');
});

test('SCRUM-522 · 🔴 el workflow de CI invoca la puerta', () => {
  assert.match(CI, /^\s{2}guards-visuales:\s*$/m,
    '🔴 no hay job `guards-visuales` en .github/workflows/ci.yml. Sin él, los nueve guards\n'
    + '  vuelven a no correr en ningún sitio y este ticket no ha arreglado nada.');
  assert.match(CI, /run: npm run guards:visuales/,
    '🔴 el job existe y NO invoca `npm run guards:visuales`. Un job que no llama a la puerta es\n'
    + '  un job verde que no vigila nada.');
  // El job de tests sigue donde estaba: aquí no se ha movido nada de lo que ya protegía.
  assert.match(CI, /^\s{2}test:\s*$/m, '🔴 ha desaparecido el job de tests.');
});

test('SCRUM-522 · la puerta JUZGA, no sólo mide', () => {
  // Es la diferencia con `censo:guards-navegador`, que imprime «no verdes: 2» y sale con 0.
  // Enganchar aquel al workflow habría dado un job verde con guards rojos dentro.
  const src = fs.readFileSync(path.join(RAIZ, 'scripts', 'guards-visuales.mjs'), 'utf8');
  assert.match(src, /process\.exit\(1\)/,
    '🔴 la puerta no sale con error cuando algo falla: sería un job verde con guards rojos.');
  assert.match(src, /if \(estado !== 'verde'\) fallos \+= 1;/,
    '🔴 ha dejado de contar como fallo lo que no está verde. Un guard CIEGO no ha vigilado nada.');
  assert.match(src, /process\.exit\(2\)/,
    '🔴 ha perdido el suelo: sin guards que correr tiene que declararse ciega, no pasar.');
});
