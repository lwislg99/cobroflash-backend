# SCRUM-307 · Censo del bloque H sin iPhone — **SUELO DISPARADO: no he podido leer los tres tickets**

**Fecha:** 10-ago-2026 · **Carril:** H (albarán sin red) · **Gate:** sin gate — esta tarea **solo lee**

**Medido contra:** `origin/main` = `8159ee4a200c1623493402ecca0bff57b0ca814c` · 2026-08-10T15:06:10+02:00

> **NO SE HA CONSTRUIDO NADA.** Ni cola, ni almacenamiento, ni hash de navegador. No se ha tocado el
> mecanismo de firma, ni `prisma/schema.prisma`, ni el camino de emisión. **No se ha consultado
> ninguna base de datos.**

---

# 🔴 EL SUELO, PRIMERO: EL ENCARGO NO SE PUEDE CONTESTAR COMO SE PIDIÓ

Se pidió leer **enteros** SCRUM-358 (H3), SCRUM-359 (H4) y SCRUM-361 (H6) y contestar cuatro
preguntas por cada uno **con la cita del ticket que lo sostiene**.

**Los tres tickets no están en este repositorio.** Buscados por **cuatro vías**, todas vacías:

| # | Búsqueda | Resultado |
| --- | --- | --- |
| 1 | `docs/master/SCRUM-{358,359,361}.md` | **no existen** (sí existen 355 y 356) |
| 2 | La cadena `SCRUM-358` / `SCRUM-359` / `SCRUM-361` en **todo el árbol**, sin filtro de extensión | **0 ficheros** |
| 3 | Commits que las citen en **cualquier ref** (`git log --all --grep`) | **0** |
| 4 | Ficheros con esos nombres **añadidos en cualquier commit de la historia** (`--diff-filter=A`) | **0 — nunca existieron** |

Viven **solo en Jira**, y esta sesión no tiene acceso. **Es exactamente el caso que el suelo del
encargo anticipaba:** *«no depende de nada» y «no pude leerlo» dan el mismo veredicto optimista*.

**Por tanto NO se emiten los tres veredictos como respuesta al ticket.** Lo que sigue es lo que sí
se ha podido medir —que no es poco— **etiquetado por su procedencia**, y al final unos veredictos
**PROVISIONALES** que dicen de qué cuelgan.

> **Los dos documentos de máster SÍ se leyeron enteros:** `docs/master/SCRUM-355.md` (H0, 221
> líneas) y `docs/master/SCRUM-356.md` (H2, 212 líneas). El suelo se dispara **solo** por los tres
> tickets.

---

# 1 · LOS DOS PRERREQUISITOS — **verificados contra el main de ahora, los dos SIGUEN VIVOS**

No se ha dado por bueno lo que dijo H0: se ha vuelto a medir sobre `8159ee4a`.

## ① No hay clave de idempotencia en el cliente — **SIGUE SIENDO CIERTO**

| Qué | Dónde, hoy |
| --- | --- |
| `crypto.randomUUID`, `uuid`, `idempotenc*` en **todo `public/`** | **cero**, salvo un comentario |
| La única mención de `uuid` | `public/dashboard/js/semaforoFiscal.js:21` — *«Un uuid aquí obligaría a una migración de datos el día del cableado; un nombre, no»*. **Explica por qué NO se usó uno** |
| El número lo reserva el servidor **dentro de la transacción** | `albaranes.routes.ts:627` y `jobs.routes.ts:733` — `allocateAlbaranNumber(tx, req.merchantId!)` |
| Clave de reconciliación en el **servidor** | **no existe** para el alta de albarán |

⚠️ **Deriva de anclaje que conviene anotar:** H0 citaba `jobs.routes.ts:681`; hoy es **`:733`**. El
fichero se movió (SCRUM-347 y SCRUM-372 lo tocaron). **El hecho aguanta; la línea no.**

⚠️ **Y un falso amigo que hay que descartar por su nombre:** existe
`src/modules/jobs/domain/albaranDuplicado.ts`, pero **no es idempotencia**: es la clasificación de
qué campos viajan al **duplicar** un albarán a mano (SCRUM-302). Su propio comentario `:82` lo
confirma — *«El `numero` NO sale de aquí: lo reserva `allocateAlbaranNumber` DENTRO de la
transacción»*. **Parecerse no es serlo.**

> **Consecuencia, en los términos de H0 (`SCRUM-355.md:88-90`):** *«el albarán **no existe hasta que
> el servidor le da número**, y no hay clave con la que reconciliar un envío repetido. **H3 no es
> ejecutable hasta que se decida de dónde sale esa clave**»*.
>
> **Esto es un PRERREQUISITO, no un detalle.** Y es el dato que más pesa de todo este censo, por el
> motivo del §4.

## ② `computeAlbaranContentHash` no es ejecutable en navegador — **SIGUE SIENDO CIERTO**

* Definición: `src/modules/jobs/domain/albaran.service.ts:459`.
* Implementación: `crypto.createHash('sha256').update(JSON.stringify(contenidoCanonico(…)), 'utf8').digest('hex')`.
* **Imports del fichero, `:6-11`:** `path`, `fs`, `crypto` (Node), `prisma`, `albaranesDir`,
  `generateAlbaranPdf`. Con **frontend vanilla sin bundler (regla 4)** no se importa en el navegador.
* El equivalente de navegador sería `crypto.subtle.digest`: **otra API y además asíncrona** — no es
  copiar y pegar.

> **Consecuencia, en los términos de H0 (`SCRUM-355.md:104-106`):** habría que **duplicar** la
> función, *«y dos implementaciones del mismo hash que deriven en silencio producen conflictos falsos
> o —peor— conflictos **no detectados**, en el mecanismo que existe precisamente para detectarlos»*.
>
> **PRERREQUISITO, y con nombre propio: es la familia de SCRUM-372 (un dato, un nombre) aplicada a
> un algoritmo.** Dos implementaciones del mismo sello divergen igual que dos nombres del mismo dato.

---

# 2 · 🔴 TRES MEDIDAS DE H0/H2 QUE **YA NO SON CIERTAS** — y las tres mueven el bloque H

Esto no se pidió, pero sale de comprobar lo que sí se pidió, y **cambia el mapa**: H0 se midió contra
`572c9414` (7-ago) y en tres días entraron cambios **sobre la zona exacta del bloque H**.

| | H0/H2 decía (7-ago) | Hoy, sobre `8159ee4a` | Quién lo movió |
| --- | --- | --- | --- |
| **A** | 🔴 *«El trazo se pierde»*: `signaturePad.js` hacía `close(); onConfirm(…)` — el modal se cerraba **antes** de enviar, y si fallaba había que pedirle la firma al cliente otra vez (`SCRUM-355.md:146-149`) | **ARREGLADO.** `signaturePad.js:317` **espera** al llamador (`await onConfirm(...)`) y `:327` hace `close(); // ← LO ÚLTIMO, y solo si el envío fue bien` | **SCRUM-404** (`fe05fb30`) |
| **B** | *«`api.js:17` hace `await fetch(...)` **sin try/catch** … el profesional lee "No se pudo firmar: Failed to fetch"»* (`SCRUM-355.md:142-145`) | **OBSOLETO.** `api.js:25-32` envuelve el `fetch` y marca **`e.sinRed = true`**, conservando el `message` para no romper llamadores | **SCRUM-404** |
| **C** | 🔴 H2 reportaba como defecto vivo las **tres descargas de `exportView.js`** que tratan un 200 por éxito sin mirar el cuerpo (portal cautivo) — `SCRUM-356.md:80-92` | **CERRADO.** `api.js:67-105` es ahora la única forma de descargar, con guard (`tests/scrum405-descarga-verificada.test.mjs`) | **SCRUM-405** (`7b322a9f`) |

**La B es la que más importa para este bloque, y conviene decir por qué:** una cola de
sincronización tiene que decidir **«reintentar» frente a «no reintentar»**, y esa decisión es
justamente *fallo de red* contra *rechazo del servidor*. El 7-ago esa distinción **no existía en
código**. Hoy existe, tiene nombre (`sinRed`) y está en el único sitio por el que pasan todas las
peticiones. **Es el primer ladrillo de H3, y se puso sin que H3 lo pidiera.**

Y su comentario (`api.js:89-91`) cierra por adelantado la tentación obvia: **`navigator.onLine` no
se usa a propósito** porque *«miente exactamente en este escenario —el móvil está conectadísimo… al
router del bar»*. Coincide con lo que H2 midió (cero usos en el árbol) y **sigue siendo cero**.

---

# 3 · EL ESTADO DE LOS PRIMITIVOS, hoy — [MEDIDO]

Todo re-derivado sobre `8159ee4a`, no heredado.

| Primitivo | Estado hoy | ¿Cambió desde H0? |
| --- | --- | --- |
| **IndexedDB** | **CERO** en `public/` y `src/` | no |
| **Background Sync / Periodic Sync** | **CERO** usos. Y H2 midió que Safari **no lo soporta en ninguna versión** (`SCRUM-356.md:101-106`) | no |
| **Service worker: precache** | **51 rutas** (48 `.js`, 2 `.css`, 1 sin extensión) · **0 rutas de datos** | **+1 `.js`** (H0 midió 50) |
| **SW y datos autenticados** | `sw.js:93-97`: `/admin/`, `/auth/`, `/quote`, `/webhooks/`, `/version`, `/health` van **a red directa, sin caché** | no |
| **Los dos relojes (H4)** | **Hoy solo hay UNO: el del servidor.** `firmadoAt = new Date()` en `albaranes.routes.ts:673` y `albaranPublic.routes.ts:340`. **Cero `new Date()`** para fechas de documento en `albaranDetailView.js` / `signaturePad.js` | no |

> **Nota de método, porque estuvo a punto de colarse un número falso.** La primera derivación del
> precache partía el array por comas y devolvió **41**. Se detectó porque **no cuadraba con el 50 de
> H0** habiendo un diff de `+1` línea en `sw.js`. Re-derivado extrayendo las cadenas entrecomilladas:
> **51**, que sí cuadra. El derivador lleva suelo (falla si no encuentra el array o si sale vacío);
> lo que no llevaba era **contraste con la medición anterior**, y es lo que lo cazó.

---

# 4 · VEREDICTOS **PROVISIONALES** — y de qué cuelga cada uno

**Ninguno de estos tres es la respuesta al ticket**, porque el ticket no se ha podido leer. Son lo
que se deduce de **H0, H2 y el código**, y cada uno dice de dónde sale.

**Sobre qué es cada bloque, y con qué apoyo:**

* **H3 = la cola de sincronización** — **corroborado en el repo**: H2 la nombra así cuatro veces
  (*«Necesita: la cola (H3) y el almacenamiento (H5)»*, `SCRUM-356.md:118` y `:139`).
* **H5 = el almacenamiento** — corroborado igual, mismas líneas.
* **H4 = «los dos relojes»** y **H6 = «conflictos»** — **solo por el título del encargo.** No hay ni
  una línea en el repo que describa su contenido. Los veredictos de abajo valen para *la capacidad
  que ese título nombra*, no para lo que el ticket pida.

| | Veredicto provisional | Por qué, y con qué cita |
| --- | --- | --- |
| **H3 · la cola** | 🔴 **BLOQUEADO POR OTRA COSA — la clave de idempotencia** | H0 lo dice literal: *«H3 no es ejecutable hasta que se decida de dónde sale esa clave»* (`SCRUM-355.md:90`). **No es iOS.** Además necesita almacén (IndexedDB = cero) |
| **H4 · los dos relojes** | 🔴 **BLOQUEADO POR OTRA COSA — por H3** | Hoy **no hay dos relojes**: `firmadoAt` lo pone el servidor en los dos caminos de firma. El segundo reloj **nace con la cola**; sin H3 no hay nada que reconciliar. **No es iOS** |
| **H6 · conflictos** | 🔴 **BLOQUEADO POR OTRA COSA — el hash de navegador, y H3** | Detectar un conflicto exige comparar contenido, y el hash **no corre en navegador** (§1②). Duplicarlo es el riesgo que H0 marcó como *«crítico»* (`SCRUM-355.md:104-106`). **No es iOS** |

## 🔴 LA RESPUESTA A LA PREGUNTA QUE DE VERDAD SE HACÍA

El encargo preguntaba: **¿qué parte del bloque H no depende de la respuesta de iOS?**

> **Ninguno de los tres está bloqueado por iOS — y eso no significa que sean construibles hoy.**
>
> **Lo que iOS bloquea es H5** (los 7 días de borrado del origen, imposible de probar sin conservar
> un aparato una semana) **y la opción B de H2** (push, que en iOS exige la PWA instalada,
> `SCRUM-356.md:126-128`).
>
> **Lo que bloquea a H3, H4 y H6 son cosas NUESTRAS**: una clave de idempotencia que nadie ha
> decidido, un hash que no corre en el navegador, y un almacén que no existe. **El iPhone que no
> tenemos no es lo que los tiene parados.**

**Y el orden importa: la clave de idempotencia está AGUAS ARRIBA de la pregunta de iOS.** Aunque
mañana apareciera un iPhone y contestara H5 entera, **H3 seguiría sin poder construirse**. Por eso
el prerrequisito se nombra como prerrequisito y no como detalle: **es lo único de esta lista que se
puede desbloquear hoy, sin aparato y sin usuarios.**

---

# 5 · RECOMENDACIÓN DE ORDEN

**Ninguno de los tres va primero. Primero va la decisión que los desbloquea a los tres.**

1. **La clave de idempotencia** — decisión de diseño, cero aparatos, cero usuarios, cero iOS. Es
   prerrequisito **declarado** de H3 (H0/P3) y, por la cadena del §4, de H4 y H6 detrás. **Sin
   ella, empezar por cualquiera de los tres es empezar por el tejado.**
2. **El hash ejecutable en navegador** — segundo, y **no como copia**. Es un problema de *un
   algoritmo, una implementación*, hermano de SCRUM-372. Decidir esto mal una vez es indetectable
   después: un conflicto no detectado no avisa.
3. **Y solo entonces H3**, que es el que H2 señala como el único camino barato: *«A · Solo al abrir
   la app … Cero dependencias nuevas … es el único que hoy es construible»* (`SCRUM-356.md:116-122`).

**Si hubiera que mover algo hoy y no fuera ninguno de los tres**, H2 ya dejó identificado lo que sí
es construible sin aparato ni permiso: **la salida C** (*decir en pantalla que hay algo sin enviar*),
que **no necesita iOS ni push** — solo cola, almacén y **microcopy del fundador** (regla 30). Pero
cuelga de H3 igual que los demás, así que no altera el orden.

---

# 6 · LO QUE HAY QUE HACER ANTES DE FIARSE DE ESTE DOCUMENTO

**Leer los tres tickets.** Este censo dice qué hay en el código y qué dicen H0 y H2; **no dice qué
piden SCRUM-358, SCRUM-359 y SCRUM-361**, y cualquiera de los tres puede exigir algo que cambie su
veredicto. La acción concreta: **pegar los tres enunciados en `docs/master/`** —como se hizo con H0 y
H2— o pasarlos en el encargo. Mientras no estén, los veredictos del §4 son **provisionales por
construcción**, no por prudencia.

# 7 · LO QUE NO SE HA TOCADO

`prisma/schema.prisma` · el mecanismo de firma · el camino de emisión (regla 38) · el service worker
· `public/**` · `src/**` · ninguna base de datos. **Cero construcción.** El único fichero de este
commit es este documento.

# 8 · EL GATE DE CIERRE DEL BLOQUE H — añadido el 12-ago-2026 por SCRUM-362 (residuales)

Este censo no decía **cómo se cierra** el bloque, y hasta hoy no lo decía nadie: `docs/master/SCRUM-362.md`
existía desde el 10-ago y este documento **no lo mencionaba ni a él ni a «H7»**.

**El gate de cierre de SCRUM-307 es la pasada humana en iPhone de H7 (SCRUM-362), no la tanda.**

La tanda cubre lo que se puede automatizar, y desde hoy son **los cinco escenarios** —el censo y qué
los cubre está en `docs/master/SCRUM-362.md`—. Lo que **no** puede cubrir, y por eso el gate es
humano:

* el **desalojo de WebKit a los 7 días** sin abrir la aplicación (H0 lo midió; no hay forma de
  simularlo en la tanda);
* **Background Sync al 0 %** en Safari: la cola sólo se mueve al abrir la app, y cuándo el sistema
  despierta la pestaña no lo decide el producto;
* que el **sistema operativo mate la app** a media escritura. La tanda prueba la mitad de al lado
  —que el almacén sobrevive a una carga nueva sin apagado limpio—, que no es lo mismo;
* **modo avión real**, instalación en pantalla de inicio, y el iPhone en general.

🔸 **El documento de esa pasada NO EXISTE todavía.** Se comprobó el 12-ago-2026: no hay
`docs/PRUEBA-IPHONE-BLOQUE-H.md` en `main` ni en ninguna rama remota, y **no se nombra aquí a
propósito** — el guard de SCRUM-242 rechaza una entrada que cite un documento inexistente, que es
justo la protección que impide convertir una promesa en una referencia. Cuando el fundador lo
commitee, el mapa bloque→escenario va en `docs/master/SCRUM-362.md`.

---

# 9 · SCRUM-307 · PASO 0 «sin conexión» medido en staging, y el banco que lo mide — 17-sep-2026 (Sesión 0)

**Medido contra:** `origin/main` = `262fd05f934e72472a9a6883999cf407e369f9bf` · 2026-09-17T14:34:10Z
**Rama:** `scrum-307-banco-sin-red` · **Carril:** consultoría (Sesión 0) · **Gate:** sin gate, solo lee el producto; escribe datos de PRUEBA en staging

⏱ Horas de GitHub. Staging servía `2be8fe16a3245322e64837f789189875e0c9f560` durante la primera medición (13:52Z); las pasadas del banco en `puppeteer-core` son de 14:05Z a 14:32Z.

## El banco: `docs/master/evidencias/SCRUM-307/sin-red/`

| Fichero | Qué hace |
| --- | --- |
| `_conductor.mjs` | Arranca Edge (`lanzarNavegador`) a 390 px táctil con TODO el tráfico por un proxy local. `red.cortar()` corta página **y service worker** |
| `control-red.mjs` | Comprueba que el corte corta antes de creerse nada. Solo lecturas. Sale 0 si corta y 2 si no |
| `preparar.mjs` | **Escribe** en staging: en un Trabajo de prueba crea y emite un albarán, y crea un parte con una línea |
| `recorrido-sin-red.mjs` | Los pasos A-H de abajo. Solo con `--firmar` firma sin red. Antes de cada paso que podría escribir vuelve a comprobar que la red está cortada |

`E2E_TEST_LOGIN_SECRET` va en el entorno y no se imprime. El conductor se niega a correr si la URL no es de staging. No corre en `npm test` ni en CI.

### 🔴 Por qué el interruptor «sin red» del navegador NO vale (el aviso de H7, medido)

- **Playwright `setOffline(true)`:** las peticiones del service worker siguieron llegando. Con la red «cortada» se creó un albarán de verdad (`201 POST /admin/jobs/3106/albaranes (SW)`).
- **Puppeteer `setOfflineMode(true)` como único corte:** ni siquiera la petición directa falla. Es el ROJO de `control-red.mjs`: con esa mutación sale `✗ NO SUPE MIRAR` y exit 2. Con el proxy sale exit 0.
- **Dos trampas más del instrumento:**
  - Un perfil de navegador guardado en el scratchpad de Claude tenía la Cache API rota, y el service worker parecía no instalarse.
  - Un trazo con ratón no activa el pad en emulación móvil: hace falta un PointerEvent táctil.

## Veredicto por acción (con la app YA abierta al perder la señal)

| Paso | Acción | Veredicto | Lo que se ve |
| --- | --- | --- | --- |
| A | Abrir el albarán precargado (emitido) | **funciona** | «Sin cobertura no puedes crear albaranes, solo firmar los que ya llevas descargados.» |
| — | Abrir un albarán no descargado (borrador) | falla, avisado | «Este albarán no está descargado y ahora no hay cobertura. Podrás abrirlo cuando tengas señal.» La precarga solo baja emitidos |
| B | Foto en el albarán | **falla**, visible | «No se pudo subir la foto.» No hay cola de fotos |
| C | Firmar el albarán | **funciona**: se encola en `firmasPendientes` | El pad sigue abierto con «No se ha podido conectar. La firma sigue en pantalla: inténtalo otra vez cuando tengas señal.» aunque la firma YA está guardada en el móvil |
| D | Crear albarán | **falla** | El Trabajo no carga («No pudimos cargar el trabajo.») y no hay botón |
| E | Abrir un parte | **falla** | «No se ha podido cargar el parte. Vuelve a intentarlo.» Los partes no se precargan |
| F | Parte ya en pantalla: añadir línea | **falla**, visible | «No se han podido guardar las líneas — vuelve a intentarlo». La línea se pierde |
| F | Parte ya en pantalla: firmar | **funciona**: se encola | El pad no se cierra y se queda ENCIMA aunque se navegue a otra pantalla |
| G | Volver la red | **a medias** | 60 s con evento `online` y `visibilitychange`, sin recargar: cola intacta. **Al recargar:** sube todo y el albarán dice «FIRMADO · A SALVO · Guardado en YaQu. Ya no depende de este móvil.» |
| H | Reabrir o recargar el panel sin red | 🔴 **falla entero** | Pantalla de error del navegador sobre `/login.html`. `app.js:6-7` manda a `/login.html` ante CUALQUIER fallo de `/admin/me`, y `/login.html` no está en el SHELL de `sw.js`. Si el sistema cierra la pestaña, ni el albarán precargado se puede abrir |

Reproducido tres veces: dos con el banco de Playwright del scratchpad y una con este banco (`--firmar`). El paso B se repasó sin `--firmar` tras mover la foto de prueba a la carpeta temporal.

## Frente a lo que pedía este ticket

- **H1 «precarga y creación sin red»:** la precarga funciona para albaranes emitidos. La **creación** sin red no existe y el parte no se precarga → **sigue vivo**.
- **H2 tres estados:** ③ se ve. ① no se nombra: el texto dice «sigue en pantalla» → matiz vivo (SCRUM-919).
- **H3 cola con idempotencia:** funciona.
- **§4 «la cola solo se mueve cuando el pro vuelve a abrir la aplicación»:** **sigue vivo**, medido. Tampoco la mueve el evento `online` en Chromium (SCRUM-919).
- **Nuevo, fuera de este ticket:** reabrir sin red → pantalla de error (SCRUM-918).
- **No medido aquí:** H4 (dos relojes), H5 (desalojo y PWA en iOS), H6 (conflictos) y la pasada humana en iPhone del §8, que sigue siendo el gate de cierre. Todo esto es Edge de escritorio emulando 390 px.

## Datos de prueba que quedan en staging (Trabajo 3106, presupuesto 1880)

- **Albaranes:**
  - `1635` y `1636` firmados en la primera medición. El `1636` nació de la pasada con el corte que no cortaba.
  - `1637` emitido y sin firmar.
  - `1638` firmado por el banco.
- **Partes:** `2`, `3` y `4`, firmados.

Ninguno es de otra sesión. Si estorban, se borran con el Trabajo.

---

# 10 · SCRUM-307 · T1 · EL PAD ENSEÑA LO GUARDADO, Y SIN COBERTURA LA FICHA NO SE PIERDE

**Medido contra:** `origin/main` = `c3b199299ed0311f7397d5e8e09cadefba35d928` · 2026-12-24T11:05:43Z
**Rama:** `scrum-307t1-el-pad-ensena-lo-guardado` · **Gate:** sin gate. Sin base de datos, sin dependencias, sin textos nuevos.
**Skill UI:** cargada (`yaqu-premium-ui`), con el código ya escrito y antes de entregar. El cambio no es visual: ni un color, ni una clase, ni un texto nuevos; los avisos son los que ya existían, en su sitio de siempre.
A9: sin fallo que generalice — el pad leía una copia del parte que nadie ponía al día tras guardar un campo; ahora se apunta en el único sitio que guarda campos.

Es el primer trozo del plan para abrir y firmar un parte sin cobertura. Corrige la pantalla; no guarda partes en el móvil.

| Caso | Antes | Ahora |
| --- | --- | --- |
| Cambiar la obra y abrir el pad | enseñaba la de antes | enseña la guardada |
| Escribir una nota y tocar «Firmar» sin salir de la casilla | la nota no salía en el pad | espera a que se guarde y sale |
| Cambiar un campo sin cobertura | la ficha entera pasaba a «No se ha podido cargar el parte» | la ficha sigue, con lo escrito y su aviso |
| Corregir una línea sin cobertura | lo mismo | lo mismo que arriba, con el aviso de las líneas |
| Vuelve la señal y se toca «Firmar» | no había botón | se guarda lo pendiente y el pad lo enseña |
| Una foto que no se sube | nada | «No se pudo subir la foto.» |

Medido con el panel de verdad en Edge a 390 y a 1280 px, con la conexión cortada también para el service worker, y rutas del parte reales sobre una base en memoria.

- **Lo que enseña el pad sale de `parte`**, y tras guardar un campo se apunta ahí lo que devuelve el servidor.
- **«Firmar» espera a los guardados que estén de camino.** Sin nada pendiente, sigue en el mismo clic. Si al esperar sale un aviso nuevo, el pad no lo tapa: se abre al segundo toque.
- **Sin cobertura no se relee**, ni se repinta si lo que falla es la relectura. Con cualquier otro fallo, todo como antes (SCRUM-1302).
- **Lo que se queda sin guardar se reintenta** al salir otra vez de la casilla y al ir a firmar.
- **La foto:** el texto es el del albarán, reutilizado. Si el servidor dice por qué, manda su frase. Vale para el parte, el trabajo y el presupuesto. Subida y sin poder releer la galería, no se dice que no se ha subido.

Lo que NO cubre: una fila nueva escrita sin cobertura sigue sin salir en el pad hasta que se guarda, y se pierde al salir de la pantalla; con el tiempo corriendo sigue sin poderse firmar sin cobertura.

Pruebas: `tests/scrum307t1-el-pad-ensena-lo-guardado.test.mjs`, 15 casos y 16 mutaciones.

---

# 11 · SCRUM-307 · T2 · SE FIRMA LO QUE SE VIO

**Medido contra:** `origin/main` = `c3b199299ed0311f7397d5e8e09cadefba35d928` · 2026-12-24T12:04:18Z
**Rama:** `scrum-307t2-se-firma-lo-que-se-vio`, que sale de la de T1 · **Gate:** sin gate. Sin esquema, sin dependencias, sin textos nuevos.
**Skill UI:** cargada (`yaqu-premium-ui`). El cambio no es visual: ni un color, ni una clase, ni un texto nuevos; el aviso es el de SCRUM-890, en su sitio.
A9: sin fallo que generalice — la firma no decía sobre qué contenido se había puesto; ahora viaja con su huella y la comprueba quien sella.

El servidor manda con el parte la huella de su contenido (la misma función del sello, sin tocarla) y la firma la devuelve. Si ya no coincide, responde `409 parte_cambiado` y no guarda nada.

| Caso | Antes | Ahora |
| --- | --- | --- |
| La oficina cambia el parte con el pad abierto | quedaba firmado y sellado lo nuevo, sin haberse leído | no se firma; la ficha se relee con lo nuevo y avisa |
| Lo mismo, con la firma esperando cobertura | igual | al volver la señal no se firma; sale de la cola y queda el aviso |
| La oficina cambia un campo y el móvil guarda otro | el pad enseñaba lo viejo | se relee antes de abrir el pad |
| Sólo cambian los precios, o firma antes la otra parte | se firma | se firma |
| Firma ya guardada en un móvil, sin huella | se firma | se firma igual |

Medido con el panel de verdad en Edge a 390 y a 1280 px, rutas reales sobre una base en memoria. Los cruces, además, contra un Postgres desechable.

- **Comprobar y firmar son un solo paso.** Se escribe y se comprueba sobre la fila ya cogida; si no es lo que se vio, se deshace entero.
- **Y al revés:** un guardado que llega mientras alguien firma ya no cambia un parte firmado. Vuelve a empezar y contesta lo de siempre para un parte congelado.
- **Los guardados de la ficha van de uno en uno**, campos y líneas en la misma fila. Cada respuesta trae la huella de antes y la de después: si la de antes no es la suya, alguien más lo ha tocado y se relee.
- **El aviso** es el firmado en `docs/microcopy/2026-09-17-SCRUM-890-firma-rechazada.md`.
- **No cambian** el sello, el PDF ni el envío del parte firmado.

Lo que NO cubre: el número del parte se sella y el pad no lo enseña (la ficha y el PDF sí). Una firma sin huella sigue entrando sin esta comprobación, a propósito, para no perder las que ya esperan en un móvil.

Pruebas: `tests/scrum307t2-se-firma-lo-que-se-vio.test.mjs`, 15 casos y 13 mutaciones. Los cruces contra Postgres de verdad **no corren en la tanda**: se lanzan a mano con `docs/master/evidencias/SCRUM-307/cruces-postgres.mjs`, y hay que repetirlos si se toca la firma o el guardado del parte. En la de T1 cambia el ancla de una mutación, porque la cola de guardados se ha movido; ninguna comprobación.

---

# 12 · SCRUM-307 · T1b · UN 5xx NO SE LLEVA LO ESCRITO, Y EL PAD DICE QUE FALTA ALGO

**Medido contra:** `origin/main` = `3a53d0bf0759fa20dd4c31d32a105387f10bcacc` · 2026-12-24T12:26:32Z
**Rama:** `scrum-307t3-reabrir-sin-cobertura`, en commit aparte · **Gate:** sin gate. Sin esquema ni dependencias. Un texto nuevo, firmado.
**Skill UI:** cargada (`yaqu-premium-ui`). El aviso es la caja `.alert.warning` que ya existe; ni un color nuevo.
A9: sin fallo que generalice — T1 solo trataba la falta de cobertura; un fallo de YaQu al guardar es el mismo caso para quien escribe.

Dos huecos de T1 vistos en yaqu.app.

| Caso | Antes | Ahora |
| --- | --- | --- |
| Guardar un campo o una línea y que YaQu responda 5xx | lo escrito se perdía | se queda, con su aviso, y se reintenta como sin cobertura |
| Firmar con algo escrito sin guardar | el pad enseñaba lo guardado, sin decir nada | lo dice encima del recuadro, al cliente y al técnico. No bloquea |

- **Un 4xx sigue igual:** habla de lo escrito, así que se relee y la casilla vuelve a lo guardado. Ahí el pad no dice nada: no queda nada pendiente.
- **El aviso va pegado al resumen, en la parte que no se desplaza.** A 390 px el resumen del cliente queda por debajo del nombre y las calidades, y una línea junto a él no se vería antes de trazar.
- **Texto:** `docs/microcopy/2026-12-24-SCRUM-307-cambio-sin-guardar-en-el-pad.md`.

Pruebas: `tests/scrum307t1b-lo-no-guardado-se-conserva-y-se-dice.test.mjs`, 5 casos y 7 mutaciones. En la de T1 cambia el ancla de una mutación; ninguna comprobación.
Pruebas: `tests/scrum307t2-se-firma-lo-que-se-vio.test.mjs`, 15 casos y 13 mutaciones. Los cruces contra Postgres de verdad **no corren en la tanda**: se lanzan a mano con `docs/master/evidencias/SCRUM-307/cruces-postgres.mjs`, y hay que repetirlos si se toca la firma o el guardado del parte. En la de T1 cambia el ancla de una mutación, porque la cola de guardados se ha movido; ninguna comprobación.

---

# 13 · SCRUM-307 · T3 · UN PARTE YA ABIERTO SE VUELVE A ABRIR SIN COBERTURA

**Medido contra:** `origin/main` = `17a8e859a60cb0d8057cfb2d735310785ebf026c` · 2026-12-24T12:42:40Z
**Rama:** `scrum-307t3-reabrir-sin-cobertura`, que sale de la de T2 · **Gate:** sin gate. Sin esquema ni dependencias. Un texto nuevo, firmado (SCRUM-1656 comentario 24906).
**Skill UI:** cargada (`yaqu-premium-ui`). El aviso es la caja `.alert.info` que ya existe; la lista usa los colores y radios de siempre, con 44 px de toque.
A9: sin fallo que generalice — el parte solo vivía en la pantalla; ahora hay una copia en el móvil, con dueño y con fecha.

| Caso, sin cobertura | Antes | Ahora |
| --- | --- | --- |
| Volver a abrir un parte que ya se abrió | «No se ha podido cargar el parte» | se abre, y dice que es una copia y de cuándo |
| Recargar la app con el parte delante | lo mismo | lo mismo que arriba |
| Entrar en Trabajos | error, sin salida | el error y, debajo, los partes de este móvil |
| Firmar sobre la copia y que la oficina lo haya cambiado | — | al volver la señal no se firma: el rechazo de T2 |
| Un parte que nunca se abrió | no se puede | sigue sin poderse (T5) |

Medido en Edge a 390 y a 1280 px, con la conexión cortada también para el service worker y las rutas del parte reales sobre una base en memoria.

- **Dónde:** en su propia base del navegador, `yaqu-partes`. No se sube la versión de `yaqu`, que dejaría sin cola de firmas a una pestaña abierta (SCRUM-890). Nace ya con el almacén que usará T4.
- **De quién:** cada copia es de un negocio, una persona y un rol. En otra cuenta no se ve, y se borra al entrar. Al cerrar sesión se borran todas, y una respuesta tardía no las vuelve a escribir.
- **Qué se guarda:** una lista cerrada. Del cliente, el nombre. Del parte: número, fecha, obra, referencia, entrada, salida, desplazamientos, kilómetros, técnicos, tipo, notas, estado, qué hay que hacer, visita, los tramos de tiempo, si está firmado y el nombre de quien firmó. De cada línea: bloque, unidades y descripción. Ni importes, ni teléfono, ni correo, ni NIF, ni trazos, ni fotos, ni datos de oficina, aunque el servidor los mande. Lo que alguien escriba a mano en obra, notas o descripciones va dentro.
- **Cuánto:** siete días y los veinte últimos. Lo caducado se borra al abrir YaQu, al volver la red o la pantalla, y al abrir un parte. Con YaQu cerrada no se borra nada: el navegador no nos despierta.
- **Permiso:** el fundador, 24-dic-2026 13:37:02.165Z (uuid 889ce09e-392f-425b-a397-3dd8e50cd357), transmitido por el orquestador y apuntado en SCRUM-1656 comentario 24907: «sí, sube abrir el parte sin cobertura y pon el aviso nuevo en su prueba».
- **Al día:** cada guardado que entra pasa a la copia con su huella nueva, solo si partía de la misma. Si no, la copia conserva la suya.
- **Al volver la cobertura:** primero sube la cola de firmas y luego se relee. No se repinta con el pad abierto, mientras se escribe ni con una línea corregida sin guardar. Se reintenta al volver la red, al volver a la pantalla y cada 30 segundos.
- **Si el servidor dice que ese parte ya no está o ya no es suyo,** la copia no se enseña y se borra.
- **YaQu caído (5xx)** se trata igual que la falta de cobertura.

Lo que NO cubre: lo que se escribe sin cobertura no entra en la copia, así que recargar sin red lo pierde (T6). La ficha del Trabajo sigue sin abrirse sin red.

Pruebas: `tests/scrum307t3-reabrir-sin-cobertura.test.mjs`, 14 casos y 21 mutaciones.

---

# 14 · SCRUM-307 · T3b · LA FIRMA RECIÉN HECHA QUE NO VALE: QUÉ SE DICE Y DÓNDE

**Medido contra:** `origin/main` = `17a8e859a60cb0d8057cfb2d735310785ebf026c` · 2026-12-24T13:17:16Z
**Rama:** `scrum-307t3-reabrir-sin-cobertura`, en commit aparte · **Gate:** sin gate. Un texto nuevo, firmado (SCRUM-1656 comentario 24901).
**Skill UI:** cargada (`yaqu-premium-ui`). La misma caja `.alert.warning` de siempre, en otro sitio.
A9: sin fallo que generalice — un texto escrito para la cola se reutilizó donde no había cola.

Lo vio la QA de T2 en yaqu.app.

| La oficina cambia el parte con el pad abierto | Antes | Ahora |
| --- | --- | --- |
| Qué se dice | «La firma que quedó pendiente…», sin que hubiera ninguna | «El parte ha cambiado mientras se firmaba. Revísalo y vuelve a firmar.» |
| Dónde | junto al botón de firmar; lo nuevo, fuera de la vista | dentro del bloque que ha cambiado, que se trae a la vista |

- **El bloque** es el primero de la ficha que dice algo distinto: horas, mano de obra, materiales o datos. Lo que esté plegado se abre. Si no se sabe qué fue, «Datos del parte».
- **Sin animación** para quien la ha quitado en su sistema.
- **La firma que sí esperaba cobertura** conserva su texto (SCRUM-890) y su sitio.

Medido en Edge a 390 y a 1280 px, con la firma del técnico y la oficina cambiando líneas, y con la del cliente y una nota.

Pruebas: `tests/scrum307t3b-rechazo-recien-firmado.test.mjs`, 4 casos y 6 mutaciones. En la de T2, el caso «rechazada con red» exige ahora el texto nuevo, en su propio commit y con el permiso citado en §13.

---

# 15 · SCRUM-307 · T4 · PARAR EL TIEMPO SIN COBERTURA, Y LUEGO FIRMAR

**Medido contra:** `origin/main` = `2fe073f12177d9b67656b9978e854b3102f465dd` · 2026-12-24T14:46:30Z
**Rama:** `scrum-307t4-parar-sin-cobertura`, que sale de la de T3 · **Gate:** sin gate. Sin esquema ni dependencias. Dos textos nuevos, firmados (SCRUM-1656 comentario 24923).
**Skill UI:** cargada (`yaqu-premium-ui`). La línea nueva usa la clase de «Trabajando desde las…»; ni un estilo nuevo.
A9: sin fallo que generalice — parar el tiempo pedía red y, con el tiempo corriendo, no se firma: en un sótano no se podía hacer ninguna de las dos cosas.

| Caso | Antes | Ahora |
| --- | --- | --- |
| «Parar» sin cobertura, o con YaQu caído | «No se ha podido guardar el cambio» y sigue corriendo | se para, y dice a qué hora y que aún no ha subido |
| Firmar después, sin cobertura | no deja: «Para el tiempo antes de firmar» | se firma, y la firma espera en este móvil |
| Recargar sin cobertura | — | sigue parado, a la misma hora |
| Vuelve la señal | — | sube el paro y, detrás, la firma |

Medido en Edge a 390 y a 1280 px, con la conexión cortada también para el service worker y las rutas del parte reales sobre una base en memoria.

- **La hora que vale es la de cuando se pulsó, y la pone el reloj del servidor.** El móvil no manda su hora, que puede ir mal: manda cuánto hace que se pulsó, y el servidor lo resta de la suya. Comprueba que cae después del inicio y en el mismo día; si no, no lo apunta. Si el reloj del móvil se corrige entre que se pulsa y que sube, la hora se mueve lo mismo.
- **Solo para su tramo.** Va con el número del tramo: uno que llegue tarde no para otro que se empezó después, y repetirlo no hace nada.
- **Se guarda antes de mandarlo,** en `parosPendientes` de la base `yaqu-partes`, que ya nació con T3. Solo números y horas, ningún dato del cliente. No caduca.
- **El paro va siempre antes que la firma de ese parte.** Firmado, el servidor ya no deja parar. Mientras el paro no suba, la firma espera.
- **Si el servidor dice que no,** se dice en la ficha, el tiempo vuelve a verse corriendo y la firma espera a que se pare bien.
- **Otra cuenta en el mismo móvil** ni lo ve ni lo sube, y no lo borra. La firma de ese parte espera a que entre quien lo paró, o a que el tiempo se pare de otra forma y alguien abra el parte.
- **Tramo de otro día:** se pide la hora real, igual que con cobertura, también si la ficha llevaba abierta desde ayer.
- **Cerrar sesión** intenta subirlo; si no puede, pregunta antes de borrarlo.
- **Si el almacén del móvil no contesta** (ni bien ni mal), se espera dos segundos y se sigue (una quinta parte del plazo común, `PLAZO_RED_MS` de `api.js`; al cerrar sesión, entero). «Parar» se manda igual, firmar con cobertura no se cuelga y los albaranes suben como siempre. Las firmas de parte que estén en la cola esperan dos pasadas y a la tercera suben, en torno a un minuto con YaQu abierto: una firma de cliente que no sube nunca es peor que un tiempo que sigue corriendo. Lo que se pierde ahí: si de verdad había un paro guardado, ese tramo se queda corriendo en un parte ya firmado. Antes de poner este plazo, un almacén atascado paraba todas las firmas, albaranes incluidos, y dejaba colgados «Parar» y el botón de firmar (visto en rojo con las pruebas).
- El tramo sigue contando como fichado, no como apuntado a mano.
- **Permiso:** el ampliado del fundador de 24-dic-2026 (uuid 202e5a87-264d-48ec-8226-1a091c8b3010, SCRUM-1656), transmitido por el orquestador.

Lo que NO cubre: empezar o corregir el tiempo sin cobertura.

Pruebas: `tests/scrum307t4-parar-sin-cobertura.test.mjs`, 19 casos y 26 mutaciones. De las demás solo se reancla el texto de una mutación de `scrum307t3`, sin tocar lo que afirma.

## 16 · T5 · La cola de firmas, cuando el almacén del móvil no contesta (24-dic-2026)

T4 puso plazo a la base `yaqu-partes`. La de la cola de firmas, `yaqu`, seguía sin él. Medido en Edge a 390 px con el atasco de verdad: otra pestaña de YaQu con una escritura que no acaba.

| Con la base atascada | Antes | Ahora |
|---|---|---|
| «Firma aquí» en el parte | no se abre nada | el pad se abre a los 2 s |
| Firmar con cobertura | la firma no sale del móvil | llega a YaQu a los 4 s de confirmar, una sola vez |
| Firmar sin cobertura | no se puede | «No se ha podido conectar. La firma sigue en pantalla…» |
| Vuelve la señal con firmas en la cola | no suben hasta que la base contesta | igual, y al contestar suben solas |
| Ficha del albarán | sin ningún botón | completa |
| Inicio | sin aviso | «No hemos podido comprobar si te queda algo por subir.» |
| Cerrar sesión | no hace nada hasta que la base contesta | igual, a propósito |

- **El plazo es el común,** `PLAZO_RED_MS` de `api.js`, una quinta parte (2 s). Sin constante propia.
- **Plazo vencido no es «no guardada».** Lo pedido no se cancela y puede entrar después. No se dice «guardada en este móvil», porque no se sabe. Si entra y el servidor no la tiene, sube como las demás.
- **No se manda otra vez.** Si el servidor ya ha respondido y la firma entra tarde en la cola, se quita en cuanto entra; y solo esa: si entre tanto se ha vuelto a firmar, la nueva se queda. Si YaQu se cierra justo en medio, el servidor rechaza la repetida, como siempre.
- **Cola que no se puede mirar no es cola vacía.** El vaciado no sube nada ni da nada por hecho, y se repite solo cuando la base contesta.
- **Cerrar sesión no tiene plazo.** Vaciaría la cola sin haber preguntado. Espera a que la base conteste, pregunta, y entonces sigue. Mientras espera no se dice nada en pantalla: haría falta un texto nuevo, propuesto y sin construir.
- **El aviso de «El móvil ha borrado firmas sin subir»** no sale por un atasco si el servidor ya ha respondido a todas las que había.
- La ficha del parte lee la cola después de enganchar los botones, no antes.

Límite: si la base se atasca con la ficha de un ALBARÁN abriéndose, no se avisa de que ya hay una firma suya guardada; al volver a abrirla, sí. La del parte se corrige sola.

Pruebas: `tests/scrum307t5-cola-de-firmas-con-plazo.test.mjs`, 10 casos y 15 mutaciones. No cambia ninguna otra prueba. Permiso: el ampliado del fundador de 24-dic-2026 (uuid 202e5a87-264d-48ec-8226-1a091c8b3010, SCRUM-1656), transmitido por el orquestador.

## 17 · T6 · La firma que sube con el recuadro abierto (24-dic-2026)

**Medido contra:** `origin/main` = `41bc6632829afc94cc7da8cddc9b8c45134415d5` · 2026-12-24T19:15:39Z
**Skill UI:** cargada (`yaqu-premium-ui`). Solo lógica: ni marcado, ni estilos, ni textos nuevos.
A9: comprobación → `tests/scrum307t6-firma-cuando-vuelve-la-red.test.mjs`
Mutaciones: catálogo → `tests/scrum307t6-firma-cuando-vuelve-la-red.test.mjs`

Con la cola sin contestar y sin red, el recuadro dice «inténtalo otra vez». Vuelve la red, la cola sube la firma y el recuadro seguía pidiéndola. Medido en Chromium a 390 y 1280, en parte y albarán, con el servidor simulado y la base atascada de verdad (otra pestaña con una escritura que no acaba).

| Con el recuadro pidiendo repetir | Antes | Ahora |
|---|---|---|
| La cola sube la firma | sigue pidiéndola | se cierra solo, con la ficha ya firmada; en el parte, además, foco en «Descargar PDF» |
| «Reintentar» después de que suba | segunda petición; el servidor contesta 409 y se cierra | no hay nada que pulsar |
| «Reintentar» antes de que la cola conteste | sube una vez | igual |
| «Reintentar» mientras sube | dos peticiones, una firma, se cierra | igual |
| … y ese «Reintentar» se corta | «guardada en este móvil y se enviará», con la firma ya en YaQu | se cierra como firmado |
| El servidor falla (500) con la firma en la cola, y luego sube | sigue pidiéndola | se cierra solo |

- **El servidor guarda una sola firma.** A la repetida contesta `albaran_locked` o `parte_locked`, aunque lleguen a la vez, y las rutas de firmar no mandan nada al cliente (leído, y sus pruebas `scrum1302k` y `scrum1302s` en verde).
- **Es el pad quien escucha** el aviso de la cola (`alConfirmarseFirmas`), con `opts.documento` = tipo, id y si el aviso es el de «guardada». `onClose` recibe `confirmada: true` también cuando la firma ha subido desde la cola (amplía el contrato de SCRUM-1420).
- **Con un intento en marcha** no se cierra: se le deja acabar. Si falla y la firma ya había subido, termina bien.
- **Sin haber podido leer la cola no pasa nada:** el recuadro sigue como estaba.
- **Otra firma distinta.** Si se borra el trazo y se vuelve a firmar cuando la primera ya va de camino, vale la que llegue antes, y la otra no se guarda ni se dice. Antes pasaba más: el propio aviso invitaba a repetir una que ya estaba. Ahora el recuadro se cierra en cuanto sube la primera, también a medio trazar. Sin red, la segunda sustituye a la primera y sube solo ella.

Lo que NO cambia: con el aviso «Sin conexión. La firma está guardada en este móvil…» el recuadro sigue abierto cuando la firma sube, y su botón dice «Reintentar». No pide repetir, pero ese aviso ya es viejo. Cerrarlo también obliga a cambiar cuatro pruebas que exigen que siga abierto (SCRUM-1374, 1420, 1460 y 1422): sin tocar, por decidir.

Límite: un «Reintentar» que no recibe respuesta nunca deja el recuadro en «Guardando…», como hasta ahora, aunque la cola ya la haya subido. «Cancelar» lo cierra y la ficha sale firmada.

Pruebas: 12 casos, 9 en rojo con el código de main, y 14 mutaciones. No cambia ninguna otra prueba. Permiso: el ampliado del fundador de 24-dic-2026 (uuid 202e5a87-264d-48ec-8226-1a091c8b3010, SCRUM-1656), el mismo de T5.

## 18 · T7 · El recuadro se cierra solo siempre que sube, y se dice si se descarta una segunda firma (26-dic-2026)

**Medido contra:** `origin/main` = `4b1ce74f6a69bb4c48f676c04f9dbc3e71e8aa1d` · 2026-12-26T18:53:58Z
**Skill UI:** cargada (`yaqu-premium-ui`). Ni marcado ni estilos nuevos: el aviso es el `showToast` de siempre, en ámbar.
A9: comprobación → `tests/scrum307t7-el-recuadro-se-cierra-solo.test.mjs`
Mutaciones: catálogo → `tests/scrum307t7-el-recuadro-se-cierra-solo.test.mjs`

Permiso, escrito por Luis en la ventana del orquestador (2026-12-26T18:00:20Z, uuid 6e5c1593-9ec4-48fb-8f88-fccea47fb7de) y transmitido por el orquestador: «sí, que el recuadro de la firma se cierre solo cuando suba, y cambia esas cuatro pruebas». Alcance: SCRUM-307 c.24994. Texto: `docs/microcopy/2026-12-26-SCRUM-307-segunda-firma-descartada.md`.

Medido en Chromium a 390, en parte y albarán, con el servidor simulado:

| Con «Sin conexión. La firma está guardada en este móvil…» puesto | Antes | Ahora |
|---|---|---|
| Vuelve la red y la cola la sube | sigue abierto, con «Reintentar» | se cierra solo y la ficha sale firmada |
| Sube la primera con una segunda trazada y sin mandar | sigue abierto | se cierra y sale «Ya había subido la firma anterior. Es la que vale.» |
| Las dos de camino y vale la primera | se cierra, sin decir nada | se cierra y sale ese aviso, una vez |
| Se firma dos veces sin red | sube la segunda | igual, sin aviso: vale la segunda |

- **Quién sabe cuál vale:** `colaDeFirmas.js` apunta en memoria qué trazos se han mandado y qué contestó el servidor. Lo dice la cola, así que sale también con el recuadro ya cerrado. El pad solo añade el trazo que no se llegó a mandar.
- **Si no se sabe, no se dice.** Pasa cuando las dos se mandaron y se cortaron, cuando el documento se firmó desde otro sitio, o cuando la primera se mandó antes de recargar YaQu.
- **Un recuadro abierto en el que aún no se ha firmado no se cierra** aunque suba una firma de antes, y debajo no se repinta: al cerrarlo, la ficha se pone al día.
- **No cuenta como segunda firma** el mismo trazo con el nombre corregido.

Pruebas de main que cambian: tres en `tests/scrum1351-viaje-firma-sin-red-albaran.test.mjs` (SCRUM-1374, 1420 y 1460), solo donde pedían que el recuadro siguiera abierto o lo cerraban a mano. La de SCRUM-1422 no choca y no se toca: su recuadro es un doble. Y la de T6 (`tests/scrum307t6-firma-cuando-vuelve-la-red.test.mjs`): el caso que pedía que con «guardada en este móvil» siguiera abierto ahora pide que se cierre, y sus mutaciones apuntan al código de ahora (siguen siendo 14: las cuatro cuya línea ya no existe se cambian por otras cuatro que vigilan lo mismo con el criterio nuevo).

La de T6 la autorizó aparte Luis, en la ventana (2026-12-26T19:27:23Z, uuid 5b66aff7-a6bb-4bf1-a514-e01da387518c), transmitido por el orquestador: «sí, cambia también la prueba de la firma guardada en el móvil para que el recuadro se cierre solo, y súbelo».

En `scrum1354` y `scrum358-drenado` solo sube un dato de entrada, `PLAZO_RED_MS` de 60 a 2000: el almacén recibe la quinta parte, y 12 ms no bastan con la máquina cargada. Medido: abriendo la base hasta 150 ms más tarde, 2000 es el valor más bajo que acierta siempre (6 de 6; con 1000 ya falla). Con la máquina cargada, los dos ficheros caen 3 veces en 32 pasadas con 60 y ninguna en 32 con 2000. Ninguna comprobación cambia.

Límite de T6 que sigue: un «Reintentar» que no recibe respuesta nunca se queda en «Guardando…» hasta que se pulse «Cancelar».

## 20 · T9 · Al girar el móvil, el recuadro de firma del panel cabe entero (27-dic-2026)

**Medido contra:** `origin/main` = `1556d647f500be27b95d90bfee05cecf8df869f2` · 2026-12-27T08:48:10Z
**Skill UI:** cargada (`yaqu-premium-ui`). Solo lógica del lienzo: ni estilos ni textos nuevos.
A9: comprobación → `tests/scrum307t9-pad-del-panel-al-girar.test.mjs`
Mutaciones: catálogo → `tests/scrum307t9-pad-del-panel-al-girar.test.mjs`

El recuadro del parte (cliente y técnico) y del albarán se medía al abrirse y ya no cambiaba. Medido en Chromium, en los tres sitios:

| Se abre y se gira | Antes | Ahora |
|---|---|---|
| 844×390 → 390×844, firmado | 470×150: se ve el 83 % y la tarjeta se desplaza de lado | 310×99, entero |
| 640×360 → 320×568, firmado | 470×150: se ve el 68 % | 240×77, entero |
| Lo mismo, sin firmar | igual de cortado | 310×190 y 240×150: como si se abriera ahí |
| 390×844 → 844×390, firmado | 310×190, cabe | igual |

- **Con la firma hecha, la imagen no se toca:** ni un píxel ni su tamaño. Solo se enseña más pequeña, y lo que se manda es esa imagen.
- **Si se sigue firmando tras girar,** el trazo sale bajo el dedo. Al volver a la posición de antes, el recuadro recupera su tamaño.
- **«Borrar»** lo deja en blanco y a la medida de esa ventana.
- **El teclado y la barra del navegador** solo cambian el alto, y ahí el recuadro no se mueve.

Se parece a T8 (páginas del cliente) en que los píxeles ya dibujados no cambian, y se diferencia en que aquí la imagen tampoco crece: así no pasa nunca de la medida que ya podía tener.

Lo que NO cambia: el servidor, la huella, el formato, la cola sin red ni los textos.

Límites: Chromium emulado, no un móvil físico ni Safari. Con la firma hecha en apaisado, en vertical el recuadro queda bajo (99 px a 390, 77 a 320) hasta que se pulse «Borrar». Lo que se añada ahí sale con el mismo grosor en la imagen, y más fino en la pantalla.

## 19 · T8 · Al girar el móvil, la firma no se recorta en las páginas públicas (27-dic-2026)

**Medido contra:** `origin/main` = `bdc6d68d08b05e9188a266cbe85b579578e7403f` · 2026-12-27T07:11:04Z
**Skill UI:** cargada (`yaqu-premium-ui`). Solo lógica del lienzo: ni marcado, ni estilos, ni textos nuevos.
A9: comprobación → `tests/scrum307t8-firma-al-girar.test.mjs`
Mutaciones: catálogo → `tests/scrum307t8-firma-al-girar.test.mjs`

En la aceptación del presupuesto y en la firma del albarán, si se firmaba en apaisado y se giraba a vertical, se perdía lo que quedaba a la derecha, y así se enviaba. Medido en Chromium con toques, en las dos páginas y en «3 opciones»:

| | Antes | Ahora |
|---|---|---|
| Firma de lado a lado en apaisado y se gira a 390 | queda el 79 % de los píxeles | 100 %, idénticos |
| Lo mismo a 320 | queda el 61 % | 100 % |
| Once giros seguidos | igual de recortada | 100 % |
| Se añade un trazo tras girar y se vuelve a la posición de antes | en vertical se perdía hasta el 18 % | 100 % de los dos trazos |

- **Mismo principio que el recuadro del panel** (`signaturePad.js`): los píxeles ya dibujados no se tocan. Allí, desde T9, se encoge el recuadro entero para que quepa en la ventana; aquí el recuadro lo mide la página, así que, si la tinta no cabe, el lienzo crece por dentro lo justo y la firma se ve más pequeña y entera. Al volver a la posición de antes recupera su tamaño.
- **Si cabe, no cambia nada:** la imagen que se envía mide lo mismo que hasta ahora.
- **Si no cambia el tamaño del recuadro** (barra del navegador, teclado), el lienzo no se rehace: antes se partía el trazo que se estuviera haciendo.
- Si cambia la densidad de pantalla con la firma hecha (zoom), la firma sigue en su sitio.
- «Borrar» devuelve el lienzo a su tamaño normal.

Lo que NO cambia: el servidor, la huella, los textos ni los demás datos que se envían.

Medido: 54 casos (presupuesto, «3 opciones» y albarán; 320, 390, apaisado y 1280; densidad 1, 2 y 3): fallan 45 con el código de main y ninguno con éste. En todos, lo enviado es lo que hay en el lienzo.

Límites: Chromium emulado, no un móvil físico ni Safari. Si se sigue firmando tras girar, la imagen crece: la mayor medida, 1854×685 y 55 KB. Un cambio de tamaño del recuadro con el dedo puesto deja un hueco en ese trazo.

Pruebas: 14 casos, 10 en rojo con el código de main, y 20 mutaciones. No cambia ninguna otra prueba. Permiso, escrito por Luis en la ventana del orquestador (2026-12-27T15:04:41Z, uuid 12d5c0fd-079e-422f-898c-93d5bdc7e24f, SCRUM-1656) y transmitido por el orquestador: «sí, sube el arreglo de la firma al girar el móvil en presupuestos y albaranes, y los porcentajes con decimales en la página del cliente».

## 21 · T9 (cola) · Al volver la red, la cola insiste un poco, y nunca dos a la vez (28-dic-2026)

**Medido contra:** `origin/main` = `db563c082fa17117291b1a8db7403e73e99345e4` · 2026-12-28T14:59:38Z
**Skill UI:** cargada (`yaqu-premium-ui`). Ni marcado, ni estilos, ni textos nuevos.
A9: comprobación → `tests/scrum307t9-la-cola-reintenta.test.mjs`
Mutaciones: catálogo → `tests/scrum307t9-la-cola-reintenta.test.mjs`

El navegador avisa de que hay red antes de que la haya. El vaciado de SCRUM-919 lo intentaba una vez, fallaba en milisegundos y la firma se quedaba en el móvil hasta el siguiente gesto. Medido en Chromium a 390, con el servidor y la base de verdad y la red cortada:

| Firma de un parte guardada sin red, y vuelve | Antes | Ahora |
|---|---|---|
| Sube sola | 25 de 30 | 30 de 30, dos veces |
| El navegador dice «hay red» y tarda 2 s en llegar | 0 de 10 | 10 de 10, a los 3 s |
| No llega nunca | 1 envío | 4 envíos (al momento y a los 3, 13 y 43 s), y para |
| Se abre YaQu con el servidor sin contestar y el navegador creyendo que hay red (no avisa nunca) | no sube: 0 de 2 en 50 s | 5 de 5, entre 0,5 y 4,1 s después de que conteste |
| Dos pestañas abiertas: envíos de la misma firma | 2 (10 de 10) | 1 (20 de 20) |

- **Solo se repite lo que falla por la red.** Si YaQu contesta (409, 400, 401, 404, 5xx), se trata como antes y no se repite. No contestar a tiempo, que la respuesta se corte a medias o que conteste un portal cautivo (una página que no se puede leer como respuesta) sí es la red. Vale también para el «Parar» del tiempo, que va delante de la firma.
- **Vale al volver la red, al sacar el móvil del bolsillo y al abrir YaQu.** Al abrir se mira además en cuanto YaQu contesta a la sesión, también con «Reintentar». Otra señal empieza de nuevo y anula la espera anterior.
- **Si mientras se espera se pierde la red o entra otra cuenta, no se insiste.** Al cerrar sesión, tampoco.
- **Nunca dos vaciados a la vez, ni con dos pestañas.** Es un cerrojo del navegador: si se cierra la pestaña que lo tiene, se suelta. La otra espera y mira lo que quede. Pasado un minuto vacía igual: el móvil puede tener parada a la primera, y la firma no subiría. YaQu guarda una sola firma por hueco y a la repetida le contesta que ya la tiene, también si llegan a la vez, en las tres: albarán, cliente del parte y técnico (`tests/scrum1302k-dos-firmas-en-obra-a-la-vez.test.mjs` y `tests/scrum1302s-dos-firmas-del-parte-a-la-vez.test.mjs`). Como la otra ya no manda la firma, se entera de cómo ha ido por un aviso entre pestañas, y su ficha se pone al día (4 de 4). El aviso lleva cuándo se dio la firma que ha entrado, nunca el trazo: así no se dice que vale la anterior cuando vale la última.
- **Si el navegador tiene cerrojos pero no da el que se le pide, se manda igual.** Lo que ya ha empezado no se repite.
- **`app.js` nuevo con la cola de antes** (con mala cobertura cada fichero puede salir de la copia guardada): vacía como antes, sin insistir, y YaQu abre igual.
- **Una firma que se está mandando desde el recuadro no la manda también el vaciado,** aunque el recuadro esté en otra pestaña. La del recuadro no espera a nadie.

Lo que NO cambia: el servidor, la huella, lo que viaja ni los textos.

**Con la ficha del parte abierta** (dos casos que pidió la revisión de SCRUM-2198ae, con prueba en su fichero):
- Si se abre el recuadro de firma mientras la ficha se está poniendo al día, ya no se repinta debajo: se hace al cerrarlo. Si lo que falla es leer el parte, el rechazo de una firma se dice igual al cerrarlo.
- Si las respuestas suben con otro parte delante, y está vacío, no se le activan las firmas. Ya era así; ahora lo vigila una prueba.

**Límites**
- Con respuestas de la lista sin subir, van delante de la firma en cada intento. Si la red se corta justo entre las dos, llegan hasta cuatro veces en vez de una: son las mismas y no cambian nada.
- Con dos pestañas insisten las dos, por turnos: sin red de verdad son hasta 8 envíos fallidos, no 4.
- Un navegador sin esos cerrojos (Safari anterior a 15.4) no reparte entre pestañas: como antes, el servidor guarda una sola firma. En una misma pestaña sí van de una en una.
- Si se firma en el recuadro justo cuando el vaciado ya está mandando esa firma, sale otra vez, como antes.
- Si no se puede leer si hay un «Parar» guardado, la firma del parte espera dos vaciados y sale al tercero. Con los reintentos eso puede llegar a los 13 s; antes, al minuto. El tiempo de ese parte podría quedarse corriendo. Hacen falta los dos fallos a la vez.
- Con dos pestañas, la otra no se entera de lo que se firma en el recuadro de la primera, ni de si un «Parar» ha subido: lo ve al volver a abrir la ficha. Si intenta firmar lo mismo, YaQu le dice que ya está.
- Pasados los 43 s, espera al siguiente gesto. Chromium emulado, no un móvil físico ni Safari.
