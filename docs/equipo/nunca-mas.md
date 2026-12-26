# Nunca más — lo que no debe volver a pasar, para los dos equipos

11-dic-2026 · SCRUM-2039 · escrito por la Sesión 0 sobre `origin/main` = `18dc354cc197faf1f42210ed825ec1d501c004b2`

> **Para quién:** todas las sesiones y los dos orquestadores, del equipo de Luis (S0-S7) y del de Javier
> (J1-J6). Se lee al arrancar: lo enlaza A1 de `00-normas-comunes.md`.
>
> **Por qué existe:** el fundador pidió el 11-dic-2026 (13:12Z, en el panel) que lo aprendido no viaje en
> mensajes sueltos entre orquestadores. Hasta hoy estas lecciones vivían solo en la memoria privada del
> orquestador de Luis, y la memoria de una máquina no la ve nunca la otra (`dos-equipos.md`, introducción).
>
> **Dueña:** la Sesión 0 del equipo de Luis (`dos-equipos.md` §3.3). Una lección nueva la propone un
> orquestador: el de Luis, a la S0; el de Javier, con un ticket `equipo-javier` + `area-s0` (`dos-equipos.md`
> §5, punto 2).
>
> **Regla 35:** si una regla ya está escrita en otro sitio, aquí se ENLAZA y no se copia. Una regla escrita
> dos veces son dos reglas.

Cada entrada tiene cinco campos: **qué pasó** (con fecha) · **por qué importa** · **la regla** · **el
mecanismo que lo impide** (si existe) · **quién lo vigila**.

---

## 1 · Prometer una tarjeta que no existe

- **Qué pasó (11-dic-2026).** El orquestador le dijo al fundador «te dejo una tarjeta» y no la creó. Pasó
  varias veces.
- **Por qué importa.** El fundador busca en Pendientes una tarjeta que no está, y la decisión que esperaba
  no le llega.
- **La regla.** Primero la tarjeta, luego el aviso. Nunca al revés.
- **El mecanismo.** `decir.mjs` del panel se niega a enviar un mensaje que habla de una tarjeta si no lleva
  `--tarjeta=<id>` de una tarjeta que ya existe. Sale con «NO DICHO» y no escribe nada. El panel vive en la
  máquina del orquestador de Luis, fuera de este repositorio.
- **Quién lo vigila.** El orquestador de Luis (dueño del panel). En el repositorio no hay un mecanismo para
  el equipo de Javier; la regla le vale igual. Es la misma idea que la cicatriz de la S0 del 18-oct-2026: un
  aviso que cuenta algo se manda DESPUÉS de comprobar que ese algo existe (`cicatrices/S0.md`).

## 2 · Una sesión esperando al fundador sin que él lo sepa

- **Qué pasó (11-dic-2026).** Una sesión se quedó 9 minutos esperando una respuesta que dependía del
  fundador, y no había tarjeta en Pendientes.
- **Por qué importa.** Una sesión parada gasta su tiempo sin avanzar, y el fundador no puede contestar a
  una pregunta que no ve.
- **La regla.** Lo que espera al fundador está en Pendientes desde el primer minuto, con la pregunta escrita.
- **El mecanismo.** El panel crea solo una tarjeta `auto-espera-<puesto>` cuando una sesión lleva 5 minutos
  esperando y no tiene otra tarjeta suya. Lleva la pregunta y un botón «Avisa al jefe». Se retira sola cuando
  la sesión vuelve a trabajar. Es la red por si el orquestador se olvida, no un permiso para olvidarse.
- **Quién lo vigila.** El orquestador de Luis. La sesión también: si espera una decisión, lo dice en el
  canal (A8 de `00-normas-comunes.md`).

## 3 · Un «sí» del panel o del Puente NO autoriza subir código

- **Qué pasó (11-dic-2026).** Al llegar el panel y el Puente, un «sí» empezó a poder llegar con un botón.
  El fundador lo cerró ese día con un permiso fijo, escrito por él en la ventana del orquestador.
- **Por qué importa.** El panel lo puede escribir cualquier proceso de la máquina, y el Puente lo ven los
  dos equipos. Un botón pulsado no demuestra quién lo pulsó.
- **La regla.**
  - El GO de una subida lo escribe el fundador en la ventana del orquestador. Un clic en el panel o en el
    Puente no lo es.
  - Existe un **permiso fijo** acotado: se puede subir lo que tiene todas las pruebas en verde y NO toca
    dinero ni cobros, lo fiscal ni la emisión de facturas, WhatsApp, la base de datos ni el esquema, datos de
    clientes, ni el merchant piloto 47. En la duda, no está cubierto: se pregunta.
  - Ese permiso lo ve SOLO el orquestador. Por eso las subidas cubiertas las hace el orquestador, después de
    revisar el diff. Una sesión no sube por su cuenta con ese permiso.
- **El mecanismo.** Ninguno técnico. Lo sostiene que el orquestador no acepte un clic como GO.
- **Quién lo vigila.** El orquestador de cada equipo. Cómo viaja un «sí» del fundador, con su cita y su
  localizador, ya está escrito en `limites-del-fundador.md`, «CÓMO VIAJA UN «SÍ» DEL FUNDADOR»; que las
  autorizaciones no se heredan entre sesiones, en `orquestador-autonomo.md` §5bis.5; y que el GO de un
  despliegue que toca el cobro va en el chat de la sesión que despliega, en `dos-equipos.md` §1.

## 4 · Lo denegado a una sesión no se le pasa a otra

- **Qué pasó.** El 6-oct-2026 el orquestador le pidió a una sesión que repitiera una edición que el
  clasificador de permisos le había denegado; la sesión se negó, con razón (SCRUM-1215). El 11-dic-2026 el
  clasificador le denegó a una sesión subir su rama (SCRUM-1965; dato del orquestador, no recontado): el
  permiso fijo de la entrada 3 no lo ve una sesión.
- **Por qué importa.** Pedirle a otra sesión lo que a una se le negó es saltarse el permiso del fundador por
  la puerta de al lado (en inglés, *permission laundering*).
- **La regla.** Lo denegado se sube al jefe, y el jefe se lo pregunta al fundador. Lo reintenta quien tiene
  el permiso, nunca otra sesión porque alguien se lo pida.
- **El mecanismo.** Ninguno técnico. Cada sesión tiene su propio clasificador de permisos, y ninguno ve las
  denegaciones de los demás.
- **Quién lo vigila.** El orquestador de cada equipo. Ya está escrito en `orquestador-autonomo.md` §3 y §7, y
  en `docs/producto/DECISIONES-DEL-FUNDADOR.md` («Lo que esa frase NO cubre: un permiso»).

## 5 · Un banco de navegador que ve colores que el usuario no ve

- **Qué pasó (11-dic-2026).** Los bancos de puppeteer y de playwright lanzan Chrome con
  `--force-color-profile=srgb`. Con esa bandera ocultaron un fallo de WebGL que el Chrome real sí tenía: una
  luz aditiva con alfa 0 dejaba los puntos invisibles.
- **Por qué importa.** El banco dio verde y el usuario veía la pantalla rota. Un verde que no mide lo que ve
  el usuario no protege nada.
- **La regla.** Para juzgar el aspecto visual, Chrome con ventana y SIN esa bandera. Un banco que da verde con
  la bandera no prueba lo que ve el usuario.
- **El mecanismo.** Ninguno todavía.
- **Quién lo vigila.** Quien dé por bueno un aspecto visual (en el equipo de Luis, S2 y S7; en el de Javier,
  el puesto que construye esa pantalla), y la dueña de los bancos (S3). Cómo se da por bueno un arreglo con un
  banco, en A21 de `00-normas-comunes.md`.

## 6 · Un estado de la interfaz apuntado a mano, después

- **Qué pasó (11-dic-2026).** El indicador «Ahora: modo X» del panel mentía, porque el modo se apuntaba a
  mano y no en el momento del clic.
- **Por qué importa.** Quien mira la pantalla decide con lo que ve. Un estado que se apunta después, a mano,
  se queda viejo sin avisar.
- **La regla.** Un estado que enseña la interfaz se escribe en el momento del clic, no después y a mano.
- **El mecanismo.** En el panel, el botón de modo escribe el indicador al pulsarlo.
- **Quién lo vigila.** El orquestador de Luis (dueño del panel). Dentro de YaQu, el dueño de cada pantalla
  (`dos-equipos.md` §3.2).

## 7 · Coger una tarea que es del otro equipo

- **Qué pasó (11-dic-2026).** Ese día se repartieron las versiones entre los dos equipos. La 1.8, «Banco de
  la IA», con sus tareas, es del equipo de Javier.
- **Por qué importa.** Si los dos equipos cogen la misma tarea, hacen dos veces el mismo trabajo y chocan en
  el mismo fichero.
- **La regla.** Antes de coger una tarea, se mira a qué equipo pertenece su versión. Se pone «En curso» con
  la etiqueta del equipo (`equipo-luis` o `equipo-javier`). Una tarea En curso o con la etiqueta del otro
  equipo no se toca.
- **El mecanismo.** Jira: las dos etiquetas y el estado En curso son lo único que ven los dos equipos.
- **Quién lo vigila.** El orquestador de cada equipo, al repartir. El ciclo del ticket está en A13 de
  `00-normas-comunes.md`; los dueños por ruta y las etiquetas, en `dos-equipos.md` §3 y §4. No se repiten
  aquí.

## 8 · Dos apéndices del mismo registro, mezclados al traer `main` y sin conflicto

- **Qué pasó (11-dic-2026).** La S5 trajo `main` a su rama (`git merge origin/main`, A4). `main` traía el
  apéndice 1956n al final de `docs/master/SCRUM-1956.md`, y la rama, el 1956o, también al final. Git no dio
  conflicto y los dejó ENTRELAZADOS: las líneas que tienen igual los dos («## Aceptación → dónde se ve», la
  cabecera de la tabla, «## Medido», las líneas en blanco) las casó y las dejó una sola vez, y repartió los
  trozos de cada apéndice alrededor. El diff contra cada padre solo enseñaba sumas. La S5 lo cazó porque el
  número de líneas no cuadraba: 1.307, donde tocaban 1.312 (merge `2a61774a6`; rehecho en `acab85622`). Ese
  mismo día, a la S2 le pasó otra forma de lo mismo con 1956f: su rama tenía el registro con SOLO su
  apéndice, y el merge `ad1c59d51` lo puso DELANTE de `main` entero (rehecho en `baa127332`).
- **Por qué importa.** El registro es la constancia de qué se midió y quién lo midió. Un apéndice mezclado le
  pone a un ticket las filas de otro, y no lo avisa nada: ni git, ni el diff, ni la tanda. La causa es
  `merge=union` en `.gitattributes`, que tienen `docs/master/*.md` y `docs/equipo/cicatrices/*.md`
  (SCRUM-839d y SCRUM-1734): ante dos sumas en el mismo sitio se queda con las dos, SIN marcas de conflicto.
  El job `conflicto-de-registro.yml` hace esos mismos merges y los empuja sin que nadie los mire.
- **La regla.** Si tu rama y `main` tocaron el mismo registro, después del merge y antes de empujar se
  comprueba que el resultado es «`main` entero + tu apéndice detrás». Contra `main` (el padre 2 del merge),
  eso es UN solo tramo de sumas, y al final. En Git Bash, con `HEAD` en el merge:

      F=docs/master/SCRUM-NNNN.md
      git show HEAD^2:"$F" | grep -c ''            # N: las líneas del registro en main
      git diff -U0 HEAD^2 HEAD -- "$F" | grep '^@@'

  Está bien si sale UNA línea y empieza por `@@ -N,0`, con ese N. Dos líneas o más, o una que no empiece así,
  es un registro mezclado. Control positivo, sobre el caso real: con `2a61774a6` salen dos
  (`@@ -1094,0 …` y `@@ -1185,0 …`, con N = 1.234); contra el rehecho de la S5,
  `git diff -U0 2a61774a6^2 acab85622`, sale una, `@@ -1234,0 +1235,78 @@`. Si sale mal, se rehace como
  «`main` entero + tu apéndice», con el fichero de `main` tal cual y tu apéndice copiado detrás, en un commit
  nuevo; y se vuelve a comprobar, ya con `git diff -U0 <el merge>^2 HEAD`. La segunda sonda, independiente de
  la primera, es la cuenta de la S5: líneas del resultado = las de `main` + las de tu rama − las de la base.
  Un merge sin conflictos no es un merge correcto (A4 de `00-normas-comunes.md`); esto es cómo se comprueba
  en un registro.
- **El mecanismo.** `apendiceAlFinal` de `scripts/conflicto-de-registro.mjs` (SCRUM-2039b, PR #3666, en `main`
  desde el 11-dic-2026): el job no empuja un registro mal juntado, y `npm run pre-push` lo mira en los merges
  de `main` que tu rama aún no ha empujado.
- **Quién lo vigila.** Quien trae `main` a su rama, antes de empujar. El orquestador, al revisar el diff de
  lo que va a empujar.
