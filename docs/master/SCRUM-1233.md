# SCRUM-1233 — Un solo sitio para «qué le enseño a una persona cuando falla», y un censo que lo vea

**Medido contra:** `origin/main` = `61a975bb10fee30aad45fdbbc80eb07d6c808908` · 2026-09-29T09:22:34Z

Carril S2 (pantallas) · rama `scrum-1233-mensaje-para-persona` · sesión `s2-29a`.

## Premisas del ticket, contra el árbol

- **«No existe un censo AST»: FALSO.** Existe desde SCRUM-644 (`tests/_censo-mensaje-crudo.mjs`). El
  defecto es que estaba EN VERDE con los dos sitios rotos delante: solo reconoce
  `pintor(… .message …)`. No veía la ASIGNACIÓN (`albaranesView.js:190`, `detalle.textContent = …
  err.message`; `albaranesView` tenía techo 0 y pasaba) ni el paso por una VARIABLE (`jobsView.js:397`).
- **«2 sitios rotos»: son más.** Cerrados los puntos ciegos, el censo nuevo ve 19 sitios más (con los
  arreglos de este ticket ya dentro). Casi todos son de otro carril y solo se declaran.
- **Carriles (§11bis):** `jobsView.js` y `albaranDetailView.js` son de S4. Los adopta S4 cuando el helper
  esté en `main` (decisión del orquestador). `cuerpoDelDocumentoSuelto.js:86` ya ERA el helper, pero
  compone el cuerpo de `POST /admin/invoices` (camino de emisión, reglas 38/40): no se toca.

## Lo construido

- `api.js` · `mensajeParaPersona(err, respaldo)`: `data.message` si es una frase no vacía; si no, el
  respaldo. Nunca `err.message`.
- `albaranesView.js`: ya no pinta `err.message` bajo el aviso. Solo añade la frase del servidor si la hay.
- `jobDetailView.js`: seis sitios pasan por el helper, con su mismo texto aprobado como respaldo
  (dirección de la obra, consolidar, guardar albarán, completar entrega, emitir factura, generar líneas;
  este último pintaba `e.message`).
- `quoteRevisiones.js`: la regla de SCRUM-1215 lote 4 pasa al helper, sin cambiar el comportamiento.
- Censo (`_censo-mensaje-crudo.mjs`): `mensajeParaPersona` entra en TRADUCTORES. `crudosOcultosDe` /
  `censoOculto` ven ① la asignación a `textContent`/`innerText`/`innerHTML`/`outerHTML`, ② la variable
  manchada que llega a un pintor o a una asignación y ③ los pintores locales (lista a mano). Las tres
  formas son disjuntas de SCRUM-644, que así conserva su total de 57. Es FAIL-CLOSED: un fichero con
  error de parseo sale CIEGO.
- Trinquete SCRUM-644: `jobDetailView.js` 11 → 9 (anotado).
- Censo SCRUM-601 (`_censo-copy-vs-flag.mjs`): aprende que `mensajeParaPersona(e, R)` es `e.data.message
  || R`. Sin eso, «No se pudo emitir la factura.» salía del censo (161 → 160) sin dejar de pintarse:
  el instrumento perdía vista, y la cifra NO se tocó.

## Tests

- `tests/scrum1233-mensaje-para-persona.test.mjs`: el helper; el VIAJE (lista de albaranes en el banco con
  el `apiRequest` real: un 500 sin mensaje no enseña «API 500», sin red no enseña «Failed to fetch», y la
  frase del servidor sí se enseña); control positivo con los dos sitios rotos de `origin/main`; negativo;
  ciego; el trinquete por fichero (techo total 19) y lo arreglado a cero.
- Rojo probado: con `albaranesView.js` de `origin/main` caen 3 (los dos del viaje y el trinquete).
- Vecinos por nombre de fichero: 1145/1146, 1 saltado (staging). `scrum1093h` da 3 rojos en local
  también SIN esta rama (sobre `src/albaranPdf.service.ts`, que no se toca): lo juzga el CI.

## Techos declarados (29-sep), por carril

| fichero | sitios | carril |
|---|---|---|
| `invoiceDetailView.js` | 3 (:418, :517, :881) | J |
| `settingsView.js` | 3 (:1516, :1609, :1785) | J |
| `customerDetailView.js` | 1 (:982) | J |
| `facturasRecibidasView.js` | 1 (:228) | J |
| `libroRegistroView.js` | 1 (:197) | J |
| `plansView.js` | 2 (:9, :219) | J (pagos), por confirmar |
| `cobrosView.js` | 1 (:116) | J (pagos), por confirmar |
| `jobsView.js` | 1 (:398) | S4 |
| `expensesView.js` | 1 (:295) | S2 · espera firma |
| `signaturePad.js` | 1 (:413) | S2 |
| `tutorial.js` | 1 (:339) | S2 |

Las de S2 son «el resto» de este ticket, que va después de SCRUM-1267 (orden del orquestador).

## El resto en S2 (rama `scrum-1233b-resto-s2`, apilada sobre la del helper)

- `expensesView.js:1015` (guardar el gasto) y `teamView.js:282` (tope de usuarios) pasan al helper con su
  mismo texto aprobado. Techo total: 19 → 16.
- `productsView.js:891` era un FALSO POSITIVO: `codigo` se lee solo en la condición del ternario. El censo
  ya no cuenta lo que solo DECIDE (la condición de un ternario y los lados de `===`/`!==`). Tiene control
  negativo, y un control de que la poda no se lleva las RAMAS del ternario.
- Se quedan declarados, con su motivo:
  - `signaturePad.js:413` es CONTRATO: `onConfirm` lanza un Error cuyo `message` ya es el texto traducido
    (`mensajeDeFalloAlFirmar`, `mensajeDelAlbaran`). Pasarlo por el helper lo borraría. Ojo:
    `parteDetailView.js:993` (S4) mete `r.error.message` crudo en ese contrato.
  - `tutorial.js:339` pinta `r.message` del CUERPO de un 200, que ya es `data.message`.
- **Espera firma:** `expensesView.js:295`. Pinta `Error: ${err.message}` en un `innerHTML` al fallar la
  carga de la lista, y no hay texto aprobado para ese caso. No se pinta nada nuevo hasta la firma.

## 1233c — la carga de la lista de Gastos (S2, s2-29a)

**Medido contra:** `origin/main` = `b1d8845daf38394c33a22814db323394517c091a` · 2026-09-29T09:59:22Z

- `expensesView.js` (`loadExpenses`, antes `:295`): pintaba `Error: ${err.message}` en un `innerHTML`. Ahora pinta `mensajeParaPersona(err, 'No se han podido cargar los gastos. Vuelve a intentarlo.')` por `textContent`. Texto firmado en SCRUM-1233 c.17504.
- Techo del censo: 16 → 15; `expensesView.js` sale de la tabla (techo cero).
- Viaje (lista de Gastos en el banco con el `apiRequest` real): un 500 y sin red pintan el texto firmado; la frase del servidor sale como TEXTO, no como HTML. Rojo probado: con el fichero de main caen 4.

## 1233d — el helper también entiende el texto aprobado que lanza el PANEL (S2, s2-29c)

**Medido contra:** `origin/main` = `82cb31c81e3fa7357819af7370a4fcf53bff6682` · 2026-09-29T15:58:12Z

**La regresión (la encontró el equipo de Javier):** desde 1233b, en Gastos, una foto que no se puede abrir
enseñaba «Error al guardar.» en vez del texto firmado de SCRUM-947. `expensesView.js:1023` pasó a
`mensajeParaPersona(err, 'Error al guardar.')`, y el helper solo leía `err.data.message`;
`fotoParaGuardar` lanza `AVISO_FOTO_NO_SE_ABRE` como `Error` LOCAL, así que caía al respaldo.

**El arreglo va en el helper, no en el sitio:**
- `errorParaPersona(texto)` (api.js): el `Error` que lanza el panel cuando lo que tiene que leer la persona es un
  texto YA aprobado. `err.message` sigue siendo ese texto (el `===` de `expensesView.js:904` no cambia).
- `mensajeParaPersona` honra esa marca (`textoAprobado`) después de `data.message`. Un `Error` local SIN
  marca («Failed to fetch», un TypeError) sigue cayendo al respaldo: leer `err.message` a secas NO era el arreglo.
- `fotoParaGuardar`: sus 3 `throw` pasan a `errorParaPersona(AVISO_FOTO_NO_SE_ABRE)`. Sin texto nuevo.

**Barrido de los llamadores (AST del `try` de cada `catch`, y lo que llama por dentro):**

| Llamador | Carril | ¿Error local con texto aprobado? |
| --- | --- | --- |
| `expensesView.js:1023` (guardar) | S2 | **SÍ** (`fotoParaGuardar`): arreglado |
| `expensesView.js:302` (carga) | S2 | no (solo `apiRequest`) |
| `albaranesView.js:191` | S2 | no (`pintarError` de la carga) |
| `jobDetailView.js` 1146 · 1675 · 2781 · 3407 | S2 | no (solo `apiRequest`) |
| `jobDetailView.js:3047` / `:3152` (`onGuardar` / `onEntregarYFirmar`) | S2 | no: `crearAlbaran` es `apiRequest`, y los fallos de emitir/enviar se tragan con su aviso |
| `quoteRevisiones.js:206` | S2 | no (solo `api(...)`) |
| `teamView.js:282` | J3 | no (solo `apiRequest`); no tocado |

**Tests:** `tests/scrum1233d-texto-aprobado-local.test.mjs`. ① helper: la marca se honra; `err.message` sin marca,
no; `data.message` sigue ganando. ② VIAJE: modal de alta de Gastos en el banco, foto que no abre por ninguna de
las dos vías de `abrirFoto`, clic en «Añadir gasto», se LEE `#exp-error`, y el gasto no sale hacia el servidor.
Controles: un 500 sin frase → «Error al guardar.»; una frase del servidor → la suya.
**Rojo probado:** con `api.js` y `expensesView.js` de main caen 2 de 4; el del viaje pinta exactamente «Error al guardar.».

## 1233e — los dos sitios de S4: la lista de Trabajos y la firma del parte (S4, s4-15oct)

**Medido contra:** `origin/main` = `73e41ab00f727fae5c6c8f1715d6eb6749133502` · 2026-10-15T16:10:09Z

**Skill UI:** no cargada · no cambia nada visual: solo qué texto, ya aprobado, sale en un aviso que ya existía.

- `jobsView.js` · `avisoDeFallo(prefijo, err)` (antes `:397`), el único punto por el que la lista de
  Trabajos enseña un fallo (guardar el estado, asignar técnicos ×2, generar el cobro). Caía a
  `err.message`: medido con el `apiRequest` real, un 500 sin frase pintaba
  «No se pudo guardar: API 500: internal_error». Ahora `mensajeParaPersona(err, '')`: sin frase del
  servidor, el prefijo solo. Los prefijos son los literales que ya usaba la pantalla; ningún texto nuevo.
- `parteDetailView.js` (antes `:1276`), el aviso que esta misma tabla dejó a S4 (c.17504): el rechazo
  de la firma que no es `parte_vacio` subía `r.error.message` crudo al contrato del pad. Ahora
  `mensajeDelAlbaran(r.error)`, lo mismo que el albarán ante el mismo rechazo (`albaranDetailView.js`,
  `mensajeDeFalloAlFirmar(resultado.error)`): «No hemos podido registrar la firma», con la frase del
  servidor entre paréntesis si la mandó. `parte_vacio` sigue con su texto propio.
- Trinquete: `jobsView.js` 1 → 0 y sale de la tabla; total 14 → 13. El censo, ejecutado con el módulo
  de esta rama: sobre `origin/main` ve `jobsView.js:398` (control positivo) y sobre la rama, 0; 96
  ficheros mirados en los dos.
- No tocado: lo aparcado de `[PENDIENTE…]` (c.17568, permisos). El techo de `jobsView.js` en el trinquete
  de SCRUM-644 dice 2 y el censo de 644 ya veía 0 ANTES de este cambio (medido sobre `origin/main`);
  es techo, no igualdad, y no lo muevo sin saber cuándo bajó.
- **SCRUM-1340 (`scrum811c`), la lista de heredadas encoge 4:** los merges #1952, #1954, #1961 y #1979
  (los de 1233, 1233b, 1233c y 1233d) pasaban a «DECLARA» en cuanto esta entrada 1233e declara la skill,
  porque el motor junta las entradas por FICHERO de registro y los cuatro escribieron en este mismo
  `SCRUM-1233.md`. El guard cae hasta que se quitan («la lista encoge diciéndolo, no en silencio») y se
  quitan, cada uno con su línea comentada y el motivo. No relaja nada: esos cuatro pasaban antes por la
  lista y pasan ahora por «DECLARA». ⚠️ Lo que sí queda dicho: **no la declararon ellos**; cualquier
  registro con una heredada dentro que reciba una entrada nueva de interfaz hará lo mismo.

**Tests:** `tests/scrum1233e-trabajos-y-parte-sin-tripa.test.mjs` (6). Trabajos: un 500 y sin red dan el
prefijo solo, con control de que el error de `api.js` SÍ lleva la tripa (si no la llevara, el test no
probaría nada); la frase del servidor sale detrás del prefijo (control, pasa en los dos lados). Parte, en
el banco del almacén con `firmarParte` real: 400 `firma_invalida` sin frase → el texto del albarán; con
frase → el molde con paréntesis; `parte_vacio` → su texto (control, pasa en los dos lados).
**Rojo probado:** con las dos vistas de `origin/main` (diff 4/5 y 1/5) caen 5 de 19: los cuatro de
1233e que no son control y el trinquete. Vecinos: 65 ficheros que nombran estas vistas o los censos,
600/600, 0 saltados. Suite completa NO corrida: 1.804 MB libres, por debajo del umbral (A6).
A9: comprobación → `tests/scrum1233e-trabajos-y-parte-sin-tripa.test.mjs`

## 1233f — el techo de `jobsView.js` en el trinquete de SCRUM-644, de 2 a 0 (S4, s4-15oct)

**Medido contra:** `origin/main` = `d09323e92bf1302dd052d1d90ef46a2e4db928bc` · 2026-10-15T16:21:52Z

Apilada sobre la rama de 1233e a propósito: las dos escriben al final de este registro y, en ramas
hermanas, chocarían al mergear. Lo pidió el orquestador (el techo decía 2 y el censo de 644 ya veía 0).

- **Quién sale, uno a uno** (contados el 2-sep sobre `19ea5a4052340cbe9598451c9ede91f2c1a07170`, con el
  instrumento de hoy): `jobsView.js:281` `showToast(… invalid_transition … 'No se pudo guardar: ' + … err.message)`
  y `:361` `showToast('No se pudo generar el cobro: ' + (err?.data?.message || err.message))`.
- **Cuándo y por qué dejaron de contar:** recorrida la cadena de primer padre de `main` (9 commits que
  tocan `jobsView.js` desde entonces), el censo pasa de 2 a 0 en el merge del PR #1134 (SCRUM-727,
  `d1b65eb91b6940246d87d0931188c24fc92ee0d9`, 7-sep). Pasaron por `avisoDeFallo`, que pinta a través de
  una VARIABLE: el censo de 644 no la ve; el de 1233 sí (techo 1), y 1233e lo deja a 0. O sea: el techo 2
  llevaba desde el 7-sep sin nadie debajo, y la tripa siguió en pantalla hasta 1233e.
- El tope de la suma (`total <= 57`) baja a 53: la tabla sumaba 55 desde SCRUM-1233 (`jobDetailView`
  11 → 9 sin bajar el tope) y salen estos 2.
- `jobsView.js` entra en «lo arreglado se queda en cero».
- **Rojo probado:** sembrando `showToast('x: ' + err.message, 'error')` en `jobsView.js` (diff 1/0) caen
  2 de 14 (el trinquete y «se queda en cero»); sin la siembra, 14 de 14.
- **De paso, el rojo de esta rama en el CI (run del 15-oct, 16:55Z):** las dos entradas de hoy (1233e y
  1233f) se empujaron sin su línea `A9:`, y `scrum1294` cayó con 1 fallo de 11.588. Era nuestro, no del
  otro equipo. 1233e la recibió en `5bc0aa25ccbbbcddf10100e593aa0c03f0b1a895`, y aquí se mezcla esa
  rama: el merge dejó aquella línea al FINAL del fichero, o sea, dentro de este tramo y no del suyo, así
  que se ha devuelto a su sitio y este tramo lleva la suya.
A9: comprobación → `tests/scrum644-trinquete-mensaje-crudo.test.mjs`

## 1233g — visto en yaqu.app, y un banco que intercepta producción bloquea el service worker (S4, s4-16oct)

**Medido contra:** `origin/main` = `48fc00f6a90089b0f172b58c49413d889288bec0` · 2026-10-16T11:11:49Z

Producción servía ese mismo SHA (leído en `/version`).

**Skill UI:** no cargada · no se toca ninguna pantalla: sólo se miran, en producción.

**Visto en yaqu.app** (SCRUM-1233 c.19857; banco `docs/master/evidencias/SCRUM-1233/ver1233.mjs`, salida
en `ver1233-salida-16oct.txt`). El fallo se simula en el navegador, y cualquier otra petición que no sea GET se aborta:

| caso | lo que sale | control |
|---|---|---|
| Trabajos #77 · Agendar · 500 sin frase | `No se pudo guardar` | el mismo `err.message` vale `API 500: internal_error` |
| ídem · sin red | `No se pudo guardar` | `err.message` = `Failed to fetch` |
| ídem · 400 con `message` | `No se pudo guardar: <frase>` | el camino del detalle funciona |
| parte #9 · firma del cliente · 400 `firma_invalida` | `No hemos podido registrar la firma`, botón `Reintentar`, el pad no se cierra | el parte sigue `borrador`, releído |
| Albaranes (ya lo hacía bien) · 500 con y sin `message` | aviso sin detalle / con la frase debajo | igual que antes de 1233e |

**Error mío, y repetido:** la 1.ª pasada abrió el contexto sin `serviceWorkers: 'block'`, y tres
`PATCH /admin/jobs/77` con cuerpo `{}` llegaron a producción (~11:10Z). El #77 sigue `pendiente_agendar`,
`scheduledAt: null`, `notes: null`. Su `updatedAt` NO se ha podido medir: ninguna lectura lo expone (lista y
detalle, 0 veces; `/ics` → 409 `not_scheduled`), y no sé si Prisma lo mueve con `data: {}`. La cicatriz S4
del 1-oct ya decía esto, con «sin comprobación». Ahora la tiene:

- `tests/scrum1233g-banco-bloquea-el-sw.test.mjs`, por AST sobre `docs/master/evidencias/` + `scripts/`. Un
  fichero que llama a `.route(` y abre él mismo el contexto contra `yaqu.app` lleva `serviceWorkers: 'block'`.
  Si su contexto lo abre un import del repo, se le aplica lo mismo. Si lo abre un fichero que NO está en git,
  el banco va nombrado en `FUERA_DEL_REPO`. Las dos mitades: uno nuevo cae, y uno de la lista que deja de
  estarlo cae también.
- **Segundo error mío, en el mismo ticket:** el primer censo, por regex, dio «5 de 7 bancos sin bloquear».
  Era falso, porque contaba `yaqu.app` dentro de COMENTARIOS. Por AST, esas 5 sondas (1188e, 1227, 1231b,
  1482b, 917i) no abren contexto: lo abre `sondas-s2/comun.mjs`, fuera del repo, y ése SÍ bloquea (medido,
  su línea 15). Van en `FUERA_DEL_REPO`. Que dependan de un fichero que no está en git es de S2: reportado
  al orquestador, no tocado.
- **Rojo probado**, sobre `470b63668c573220a12a023abef75e657c6db11c` y deshecho cada vez (`git status` vacío):
  ① quitar el `serviceWorkers: 'block'` del `newContext` de `ver1233.mjs` (diff 1/1; el de su comentario
  se queda) → cae y lo nombra. ② sembrar una sonda que importa `./no-existe.mjs` → cae «fuera del repo» y
  la nombra. ③ subir junto a 917i un `comun.mjs` que bloquea → cae «sácalo de FUERA_DEL_REPO». ④ el mismo
  `comun.mjs` sin bloquear → cae «NO bloquea» con 917i. Población del verde: 895 ficheros, 8 llaman a
  `.route(` (bloquea 3 · fuera del repo 5).
A9: comprobación → `tests/scrum1233g-banco-bloquea-el-sw.test.mjs`

## 1233h — «Copiar enlace» copiaba la PORTADA cuando la factura aún no tenía cobro (S2, s2-18oct)

**Medido contra:** `origin/main` = `2cc3243ec30c41e27bbe04d0d5647f241c83c28c` · 2026-10-18T18:48:22Z

**Skill UI:** cargada · cambia un componente compartido (`waFallbackBar`, api.js) y una línea de la ficha del Trabajo; ningún texto nuevo.

**El defecto, medido antes de tocar nada.** La barra de fallo de WhatsApp de la ficha del Trabajo
(`jobDetailView.js:1475`) recibía `link: token ? origin + '/pay/invoice/' + token : location.origin`. Sin
`payToken` —la factura aún no tiene cobro— el botón «📋 Copiar enlace» copiaba `https://yaqu.app` y decía
«✓ Enlace copiado — mándaselo por SMS». Sonda `sondas-s2/enlace-falso.mjs` (fuera del repo, arnés
`comun.mjs` con el service worker bloqueado): código SERVIDO por yaqu.app (build `74e60ebe5`), el GET del
trabajo #77 completado con UNA factura de mentira (QA no tiene facturas) y el POST de reenvío CONTESTADO
por la sonda. Nada salió a producción (`noGet` = sólo ese POST, «contestada por la sonda»).

| caso (respuesta del reenvío, la forma real de `invoicesAdmin.routes.ts:645-690`) | lo que copia |
|---|---|
| CONTROL · con token · 200 `sent:false`, `pay_token` | `https://yaqu.app/pay/invoice/tokSONDA123` |
| cliente sin teléfono · 400 `customer_missing_phone` (el cobro no llega a crearse) | `https://yaqu.app` |
| cobro no creado · 200 `sent:false`, `pay_token: null` | `https://yaqu.app` |
| error de red · 500 | `https://yaqu.app` |

**La forma, y por qué ésta.** Sin enlace, la barra NO pinta «Copiar enlace»; «Enviar por email» y
«Reintentar WhatsApp» se quedan. Quien llama pasa `null`, nunca la portada. Un enlace falso con forma de
bueno es peor que no ofrecer copiar nada. Descartadas: ① un botón deshabilitado con su motivo → pide un
texto nuevo (regla 39); ② crear el cobro para que haya enlace → es backend y dinero (S1, STOP).
⚠️ **Choca con la letra de A20.5** (`docs/SPRINT_DEMO_READY_EXT3.md:417`, «SIEMPRE … Copiar enlace»),
que daba por hecho que había enlace. Con enlace, las tres salidas siguen; sin él, quedan dos. Declarado
aquí y al orquestador.

**El gemelo es de J1:** `invoiceDetailView.js:405` y `:421`, la misma rama a `location.origin`
(para-javier §25.4). Con este cambio, su arreglo es cambiar `: location.origin` por `: null` en esas dos
líneas, y bajar a 0 el techo de `invoiceDetailView.js` en el test. No lo toco: no es mi fichero.

**Test** `tests/scrum1233h-copiar-enlace-sin-enlace.test.mjs`: ① ejecuta la `waFallbackBar` REAL, recortada
de api.js, sobre un DOM mínimo — con control positivo (con enlace, el botón existe y copia ESE enlace) y sin
enlace (`null`, `undefined`, `''`) no hay botón y los otros dos sí. ② censo por fichero de `location.origin`
pasado a pelo como enlace, sobre código sin comentarios, con techo y sus dos mitades (J1: 2).
**Rojos sembrados** y deshechos (diff limpio después): `if (link)` → `if (true)` cae ①×3 (el control sigue
verde: la mutación es la que es); volver a `: location.origin` en jobDetailView cae ②. Tanda de los 159
ficheros que leen `api.js` o `jobDetailView.js`: los mismos 403 rojos en rama y en `main` limpio, nombre a
nombre (el worktree no tiene `dist`); la rama sólo suma estos 6 en verde. La tanda completa la da el CI.
A9: comprobación → `tests/scrum1233h-copiar-enlace-sin-enlace.test.mjs`
**Visto con la rama servida sobre yaqu.app** (build `74e60ebe5`; `enlace-falso.mjs <carpeta>` sirve `api.js` y
`jobDetailView.js` de la rama, 18-oct ~18:55Z). Pasada con el CONTROL en verde: con token la barra trae las tres
salidas y copia `…/pay/invoice/tokSONDA123`; sin teléfono, cobro no creado y error de red traen «Enviar por email» y
«Reintentar WhatsApp», y no hay nada que copiar. ⚠️ En una 2.ª pasada el control no llegó a abrir el «⋯» (mi sonda,
no el producto): esa pasada no cuenta. Prod a pelo, en la misma tanda: los tres casos siguen copiando `https://yaqu.app`.
### 1233h · DIVERGENCIA DECLARADA de A20.5 (18-oct ~19:15Z)

**Lo que dice la letra** (`docs/SPRINT_DEMO_READY_EXT3.md:417-420`, literal): «**A20.5 `[CC]` — Fallback WhatsApp
completo (J5).** En TODO fallo de envío (UI y cron): acciones SIEMPRE ofrecidas — Copiar enlace · Enviar por email ·
Reintentar. 131026 → "copia el enlace y mándaselo por SMS o llámale". Cron que falla registra y aparece en BO. Nunca
fallo silencioso.»

**Lo que hace ahora el código:** con enlace, las tres salidas, como siempre. SIN enlace (la factura aún no tiene cobro
y el reenvío no devolvió `pay_token`), sólo dos: «Enviar por email» y «Reintentar WhatsApp». «Copiar enlace» no se
pinta (`waFallbackBar`, `public/dashboard/js/api.js`, `if (link)`), y el aviso de error sigue saliendo: no es un
fallo silencioso.

**Y desde 1233i (19-oct), lo mismo con el email:** «Enviar por email» sólo se pinta si quien llama pasa `onEmail`
(envía) o `emailDisabledReason` (desactivado, con su motivo). Sin ninguno de los dos salía ACTIVO y SIN OYENTE: se
pulsaba y no pasaba nada. Los cuatro llamadores de hoy pasan siempre uno de los dos, así que ninguna pantalla
cambia; el caso lo trae el llamador del albarán (S4), que no tiene envío por email y para el que el único motivo
que existe («Este cliente no tiene email guardado») sería falso. Un botón que no hace nada, igual que un enlace
falso, no es una salida.

**Por qué:** la regla se escribió dando por hecho que había enlace. Nadie decidió «enseña un botón que copia la
portada», y eso es lo que pasaba (medido arriba, tres casos). La letra choca; la intención («que el profesional tenga
una salida que funcione, nunca un callejón») no: un enlace falso no la cumple, la contradice. Quitar una mentira no
añade texto (regla 39).

**Estado:** decidido por el orquestador el 18-oct que el arreglo entra con la divergencia DECLARADA. **La enmienda
de A20.5 la lleva el orquestador al fundador: está PENDIENTE, no aprobada.** El comentario de `waFallbackBar` remite
aquí. La parte del email (1233i) va en esta MISMA declaración, por petición del orquestador (19-oct); la enmienda
la lleva él.

### 1233i · «Enviar por email» sólo con algo que hacer (S2, 19-oct, rama `scrum-1233i-email-sin-accion-no-se-pinta`)

**Medido contra:** `origin/main` = `774c32b517918c9bca567d35c0c15d881885cb64` · 2026-10-19T07:33:07Z

**Skill UI:** no cargada · no cambia nada que se vea en ninguna pantalla de hoy (los cuatro llamadores pasan `onEmail`
o `emailDisabledReason`); sólo deja de crear un botón muerto en un caso que hoy no ocurre. Cero texto nuevo.

**Lo pidió** el orquestador (19-oct) con la medida de S4 contra `main` `1edb5ce4`: `bar.appendChild(emailBtn)` iba fuera
de todo `if`. **Lo comprobé yo antes de tocar**, leyendo los cuatro llamadores en `origin/main`:
`invoiceDetailView.js:404` y `:420` (J1), `jobDetailView.js:1475` y `quotesDetailView.js:148` pasan los dos, como
`email ? () => … : null` y `email ? null : 'Este cliente no tiene email guardado'`. Siempre llega uno de los dos.

**Cambio:** en `waFallbackBar` (`public/dashboard/js/api.js`), el botón de email se crea y se añade dentro de
`if (onEmail || emailDisabledReason)`. Dentro, lo de siempre: el motivo gana (desactivado + `title`), y si no, el oyente.

**Test** (en `tests/scrum1233h-copiar-enlace-sin-enlace.test.mjs`, junto a 1233h, sobre la `waFallbackBar` REAL):
① sin ninguno de los dos, la barra trae sólo «Copiar enlace» y «Reintentar WhatsApp»; CONTROL: con `onEmail` el botón
existe y su oyente envía, y con `emailDisabledReason` existe, desactivado y con el motivo en `title`. ② censo de los
llamadores por llaves emparejadas (con su CONTROL): todos pasan `onEmail` o `emailDisabledReason`. Población hoy: 4.
La lista `SIN_EMAIL_A_PROPOSITO` está vacía: el albarán de S4 entra en ella con su motivo.
**Rojos sembrados**, deshechos y comprobados byte a byte: ① `api.js` de `origin/main` · ② `if (onEmail)` a secas (el
desactivado desaparece) · ③ el oyente no se pone · ④ `jobDetailView` deja de pasar el email → cada uno cae en su caso.
Los 78 ficheros que leen `api.js` o la barra (726 tests), con la rama y con el `api.js` de `origin/main`: ningún rojo
nuevo; el único de la base es el caso ① de 1233i. (`tsc` con el error conocido de `activityKind`; sin `prisma generate`.)

A9: comprobación → `tests/scrum1233h-copiar-enlace-sin-enlace.test.mjs`

## SCRUM-1233j — cuatro avisos de `jobDetailView.js` pintaban el sufijo técnico del servidor (S2, s2-2nov-1233j)

**Medido contra:** `origin/main` = `70eefc40cba2eb9636992b733223bf1555c1755f` · 2026-11-02T20:15:12Z

**Skill UI:** no cargada · sin tokens, clases ni texto nuevo: sólo deja de pintarse un sufijo técnico

**El defecto, medido antes de tocar nada.** Cuatro avisos de `jobDetailView.js` componían
`'<rótulo>: ' + (e?.data?.message || e.message)` a mano: `falloDelCta` (CTA de cabecera, :939,
«No se pudo completar la acción»), cambiar el tipo de trabajo (:1337, «No se pudo guardar el tipo
de trabajo»), crear albarán (:1812, «No se pudo crear el albarán») y marcar factura como pagada
(:2251, «Error actualizando estado», que además llevaba un tercer respaldo, `e?.data?.error`).
`e.message` lo fabrica `apiRequest` (api.js:299) con `data?.message || \`API ${res.status}: ${data?.error
|| res.statusText}\``: un 500 sin `data.message` enseñaba «No se pudo crear el albarán: API 500:
internal_error» a un fontanero.

**El arreglo.** `mensajeDeFallo(rotulo, err)`, una función local nueva (jobDetailView.js, junto a
`jobDetAlbEstado`): `mensajeParaPersona(err, '') ? rotulo + ': ' + detalle : rotulo`. Mismo patrón que
`avisoDeFallo` (jobsView.js:397, SCRUM-1233e) y el mismo helper ya existente (`mensajeParaPersona`,
api.js:333). Con una frase para personas, igual que antes: «rótulo: frase». Sin ella, el rótulo SOLO,
sin los dos puntos — un PREFIJO EXACTO de lo que ya se pintaba, no microcopy nuevo.

**Decidido por el orquestador** (2-nov-2026, mensaje a S2): el rótulo solo es un prefijo exacto del
texto que ya se pinta; quitar el sufijo no es texto nuevo.

**Ninguno de los cuatro `try` tenía un `throw new Error(...)` LOCAL dentro.** Los tres primeros solo
relanzan lo que tira `apiRequest` (o `abrirAltaAlbaran`/`abrirAgendarTrabajo`, que tampoco lanzan en
local); el cuarto solo espera el `PUT /admin/invoices/:id/status`. No hay ningún texto aprobado local
(`errorParaPersona`) que este cambio pudiera pisar: antes y después, un error LOCAL no se da en ninguno
de los cuatro sitios.

**El censo de SCRUM-644/1233 ya cazaba la forma, medido ANTES de tocar nada.** El encargo pedía
comprobar si `crudosDe`/`crudosOcultosDe` (`tests/_censo-mensaje-crudo.mjs`) cazan
`(e?.data?.message || e.message)` y `err?.data?.message || err.message` con `?.`, y ampliarlos si no.
Medido con AST en vivo, en las tres formas (directa al pintor, concatenada con prefijo, y mediada por
variable/asignación) y con `?.` en cada nivel: el censo YA las veía, antes de esta rama. No se toca
`tests/_censo-mensaje-crudo.mjs`: no hay nada que afianzar, y aflojar un instrumento que ya mide bien
sin que nadie lo decida es justo el riesgo que SCRUM-645 señala. Lo que se añade es el caso SEMBRADO
que lo deja fijado como control permanente (`tests/scrum1233j-cuatro-sin-sufijo-crudo.test.mjs`), con
su control negativo (`mensajeParaPersona(e, '')` no es un hallazgo, en las dos vías).

**El techo del censo heredado BAJA** (`tests/scrum644-trinquete-mensaje-crudo.test.mjs`,
`CENSO_HEREDADO`): `jobDetailView.js` 9 → 5 (los cuatro sitios de arriba pasan por `mensajeDeFallo`,
que entra en `TRADUCTORES`), y el total de la tabla 53 → 49. Recalculado corriendo `censo(RAIZ)` sobre
el árbol tras el cambio, no a mano.

**Aviso: los dos de J3 no se tocan.** `settingsView.js:992` (`setAlert("error", "..." + err.message)`)
y `:1862` (`salida.textContent = 'No se pudo eliminar: ' + (e?.data?.message || e.message)`) son de
otro carril y siguen en su techo (3 en `CENSO_HEREDADO` el primero; en `TECHO` de
`scrum1233-mensaje-para-persona.test.mjs` el segundo no está declarado — entra por `crudosOcultosDe`
como «asignación» y ese fichero tampoco figura en esa tabla hoy). Ninguno de los dos cambia con esta
rama.

**Deuda declarada (familia SCRUM-1502):** los cuatro rótulos («No se pudo completar la acción», etc.)
no tienen firma localizable desde ANTES de este cambio — son literales que ya pintaba la pantalla, sin
referencia a un documento de microcopy aprobado. Este cambio no la crea ni la empeora: el texto
pintado, con frase del servidor, es carácter por carácter el mismo que antes; lo único que cambia es
qué se pinta cuando NO hay frase (antes: la tripa del sistema; ahora: el rótulo solo, que ya se pintaba
como prefijo).

**Test** `tests/scrum1233j-cuatro-sin-sufijo-crudo.test.mjs`: ① `mensajeDeFallo` con el `apiRequest`
REAL contra un 500 sin `data.message` (ROJO PRIMERO: ni «API 500» ni «internal_error», exactamente el
rótulo) y contra un 409 con `data.message` (CONTROL POSITIVO: «rótulo: El cliente no tiene teléfono») y
sin red (`Failed to fetch`, rótulo solo). ② el tercer respaldo (`e?.data?.error`) del cuarto sitio ya no
sale. ③ los cuatro sitios cubiertos: cada uno llama a `mensajeDeFallo` con su rótulo exacto (sobre el
fuente sin comentarios, `soloCodigo`), la forma cruda vieja no vuelve, y el censo de SCRUM-644 ya no los
acusa. ④ los dos sembrados del censo (directo y por variable, con `?.`) y el control de
`mensajeParaPersona`.

**Rojo probado:** las 7 aserciones de ①-③ caen contra `jobDetailView.js` tal como está en
`origin/main` (restaurado con `git show origin/main:public/dashboard/js/jobDetailView.js`, corrido, y
devuelto a esta rama; `git diff --stat` limpio después). Las de ④ ya pasaban antes de tocar nada, porque
miden el instrumento, no el código de esta rama.

| aceptación | dónde se ve |
|---|---|
| con frase del servidor: «rótulo: frase», igual que antes | `mensajeDeFallo`; test CONTROL POSITIVO |
| sin frase: el rótulo solo, sin los dos puntos | `mensajeDeFallo`; test ROJO PRIMERO |
| mismo patrón que `avisoDeFallo`/`mensajeParaPersona` | `mensajeDeFallo` llama a `mensajeParaPersona` (api.js:333) |
| los cuatro sitios migrados, ninguno con forma cruda | los 4 `setStatus(...)` de jobDetailView.js; test ③ |
| el censo de SCRUM-644 no sube | `CENSO_HEREDADO['jobDetailView.js']` 9 → 5, total 53 → 49 |
| settingsView.js (J3) no se toca | sin diff en ese fichero; declarado arriba |

A9: sin fallo que generalice — el cambio es mecánico (crudo → `mensajeDeFallo`), sin tocar camino de
emisión ni esquema; el único riesgo —perder la frase buena del servidor— lo cubre el control positivo
del test nuevo, y el supuesto hueco del censo que traía el encargo se verificó FALSO con AST antes de
tocar el instrumento, así que no hubo que ampliarlo ni aflojarlo.

# APÉNDICE — SCRUM-1233k · la ficha del albarán y el correo dejan de enseñar la tripa del sistema

**Puesto:** S4 · **Rama:** `scrum-1233k-albaran-y-correo-sin-tripa` · 23-dic-2026
**Skill UI:** cargada
**Medido contra:** `origin/main` = `11492e608a215911d864d5948315fc12938129c3` · 2026-12-23T15:43:00Z (cabecera `Date:` de `gh api -i zen`)
A9: comprobación → `tests/scrum1233k-albaran-y-correo-sin-tripa.test.mjs`
Mutaciones: catálogo → `tests/scrum1233k-albaran-y-correo-sin-tripa.test.mjs`

Cinco sitios pintaban «API 500: internal_error» o «Failed to fetch» cuando el servidor no mandaba motivo. Textos
firmados en SCRUM-1656 c.24236; los dos existían ya en la aplicación. `src/` no se toca.

- Ficha del albarán, cuatro acciones: emitir, enviar a firmar, convertir en factura y enviar por WhatsApp. Sin motivo
  dicen «No se ha podido completar la acción. Vuelve a intentarlo.».
- Correo de la barra de fallo de WhatsApp (`waFallbackBar`, que usan varias pantallas): sin motivo dice «No se pudo
  enviar el email. Puedes reintentarlo.», sin el prefijo «Email falló:». Con motivo, el aviso es el de siempre.
- Lo que iba delante sigue delante: el texto del albarán sin líneas (SCRUM-1673) y los motivos de la conversión.

**«Vuelve a intentarlo» en la conversión, mirado en el servidor:** si la primera petición llegó y se perdió la respuesta,
repetirla da 409 `albaran_ya_facturado`, no otra factura. Leído en `albaranes.routes.ts`, no intentado; no cubre dos
peticiones a la vez.

**Censo de SCRUM-644:** `albaranDetailView.js` 9 → 4 y `api.js` 1 → 0; la tabla, 44 → 38. Contado por el propio censo
sobre 110 ficheros. La mutación de SCRUM-751 que se anclaba en la clave `api.js` de esa tabla pasa a `app.js`.

| aceptación | dónde se ve |
|---|---|
| sin motivo del servidor, las cuatro acciones dicen el texto firmado (500 y sin red) | caso 1 del test |
| con motivo, se enseña como hoy | casos 2 y 4 del test |
| el correo sin motivo dice su texto, sin prefijo | caso 4 del test |
| visto en yaqu.app | NO HECHO → QA de S3 tras el despliegue |

# APÉNDICE — SCRUM-1233l · los cuatro sitios que quedaban pasan por `mensajeParaPersona`

**Puesto:** S4 · **Rama:** `scrum-1233l-ultimos-cuatro-al-helper` · 23-dic-2026
**Skill UI:** cargada
**Medido contra:** `origin/main` = `7efc6160fe8f3cb7cf400d80e177bf29f1fc5ed9` · 2026-12-23T19:31:03Z (cabecera `Date:` de `gh api -i zen`)
A9: comprobación → `tests/scrum1233l-ultimos-cuatro-al-helper.test.mjs`
Mutaciones: catálogo → `tests/scrum1233l-ultimos-cuatro-al-helper.test.mjs`

Solo pantalla, y ningún texto nuevo: cada sitio conserva el suyo como respaldo del helper. `src/` no se toca.

- `public/dashboard/js/jobDetailView.js`, «Reenviar por WhatsApp» de una factura: sin motivo del servidor decía «No se
  pudo enviar por WhatsApp: internal_error» (o «: desconocido» sin red). Ahora dice «No se pudo enviar por WhatsApp.»,
  el literal que esa misma acción ya usa cuando Meta rechaza el envío.
- `public/dashboard/js/albaranDetailView.js`, firma, foto y «Duplicar»: ya no enseñaban la tripa, pero decidían a mano y
  daban por buena una frase en blanco del servidor (aviso vacío, o «No hemos podido registrar la firma (  )»).
- `tests/scrum404-trazo-no-se-pierde.test.mjs`: su extractor recibe el `mensajeParaPersona` de verdad, porque la función
  que extrae ahora lo llama. Lo que exige no cambia.

**Censo de SCRUM-644:** `albaranDetailView.js` 4 → 2 y `jobDetailView.js` 5 → 4; la tabla, 38 → 35. Contado por el propio
censo.

Fuera a propósito: `cuerpoDelDocumentoSuelto.js` tiene un segundo helper con la misma regla; no entraba en el encargo.

| aceptación | dónde se ve |
|---|---|
| los cuatro sitios pasan por el helper con sus textos de hoy | los tres casos del test |
| «Reenviar por WhatsApp» no enseña el código del servidor (500 y sin red) | caso 3 del test |
| con motivo del servidor, se enseña como hoy | los tres casos del test, su último tramo |
| visto en yaqu.app | NO HECHO → QA de S3 tras el despliegue |

# APÉNDICE — SCRUM-1233m · `mensajeDelServidor` deja de ser un segundo helper

**Puesto:** sesión en la nube, de prueba · **Rama:** `claude/gracious-pascal-nh9vy3` · 23-dic-2026
**Skill UI:** cargada
**Medido contra:** `origin/main` = `449f9e52d38f0e39b0e2609447b812d807a09c42` · 2026-12-23T21:43:45Z (cabecera `Date:` de `gh api -i zen`, que en la nube responde 403)
A9: comprobación → `tests/scrum1233m-documento-suelto-al-helper.test.mjs`
Mutaciones: catálogo → `tests/scrum1233m-documento-suelto-al-helper.test.mjs`

Es el segundo helper que 1233l dejó fuera a propósito. `mensajeDelServidor`
(`public/dashboard/js/cuerpoDelDocumentoSuelto.js`) repetía a mano la regla de `mensajeParaPersona`; ahora la llama con
respaldo `''`. El respaldo sigue escrito en la pantalla (`rotulosDelDocumento.errorAlEmitir()` en `quotesView.js`, que
no se toca), a la vista del censo de SCRUM-601. Ningún texto cambia, ni el cuerpo que viaja al emitir.

- El helper se busca al LLAMAR, no al cargar: varias pruebas ejecutan el fichero solo, sin `api.js`, y sigue cargando.
  Llamar a `mensajeDelServidor` sin `api.js` lanza; no devuelve `''`, que escondería la frase del servidor.
- Diferencia de comportamiento, y es la que pone en rojo la prueba antes del arreglo: un error marcado con
  `errorParaPersona` (SCRUM-1233d) ahora se enseña. Hoy sólo los lanza `expensesView.js`, leído en el código: al emitir
  no llega ninguno.

| aceptación | dónde se ve |
|---|---|
| decide `mensajeParaPersona`, no una copia | caso 1 del test |
| sin frase para la persona, cadena vacía | caso 2 del test |
| el fichero se carga solo desde Node | caso 3 del test |
| la pantalla enseña la frase del servidor o su respaldo | caso 4 del test |
| visto en yaqu.app | NO HECHO: la rama no se despliega |

**La tanda, en la nube:** con Node 24 (el del CI) y la historia de git completa quedan 3 rojos, dos de
`tests/scrum1331-sin-red-se-dice.test.mjs` y uno de `tests/scrum876f-el-seco-se-decide-al-enviar.test.mjs`; los tres
caen igual en `449f9e52` sin este cambio. Los gateados por base de datos se saltan. Con lo que trae la nube de serie
(Node 22 y clon superficial) la primera pasada dio 83 rojos y 52 cancelados.

## SCRUM-1233n · S4 · «Enviar por WhatsApp» del parte no enseña la tripa

**Medido contra:** `origin/main` = `d5529eb2ca4d6c65d8e023085b05f7830a5c83d8` · 2026-12-24T00:18:56Z (hora de GitHub). Lo vio S3 (c.24506).

A9: sin fallo que generalice — el trinquete no veía este sitio porque pinta con `decir`, y desde hoy lo ve.

Mutaciones: catálogo → `tests/scrum1233n-parte-error-legible.test.mjs` (3 en `MUTACIONES_QUE_ME_TUMBAN`, las 3 caen).

**Skill UI:** cargada

**Qué cambia.** Si el servidor manda una frase, se lee esa. Si no (un 500, un corte), se lee «Este envío todavía no está
confirmado. Espera unos minutos y vuelve a mirar.», la que el servidor ya usa para este mismo envío
(`parteWhatsApp.service.ts`, firmada en SCRUM-1688). No se dice «no se ha enviado»: el corte puede llegar después de salir.

**El trinquete vigila más.** `decir` entra en los pintores del censo de SCRUM-644. Sin el arreglo cae nombrando los dos
sitios del parte; en el resto del panel no aparece ninguno, y ningún techo sube.

**Qué no cambia.** `src/`, a quién se envía, cuándo y cuántas veces. El botón sigue disponible tras el fallo, y el servidor sigue
frenando un segundo envío mientras el primero no está resuelto.

**Límite.** Un 4xx sin frase (el parte ya no existe) también dice que no está confirmado, aunque ahí no salió nada.

| aceptación | dónde se ve |
|---|---|
| Ni «API 500: …» ni «Failed to fetch», ni «no se ha enviado» | `tests/scrum1233n-parte-error-legible.test.mjs` |
| La frase del servidor se lee entera | la misma prueba |
| El trinquete lo caza | `tests/scrum644-trinquete-mensaje-crudo.test.mjs` |
| Visto en yaqu.app | NO HECHO → S3, al desplegar |

**GO del fundador** (es WhatsApp, fuera del permiso fijo): «sube el 1233n», escrito en la ventana del orquestador el
2026-12-24T00:25:11.196Z, uuid `17aadc10-b251-488e-b579-930ae98ad76f`.

## SCRUM-1233o · S2 · la ficha y el formulario del presupuesto, sin la tripa del error

**Medido contra:** `origin/main` = `1645031220352c18d632d13c7b314213939e3cf3` · 2026-12-24T03:54:54Z (hora de GitHub).

A9: sin fallo que generalice — era lo que quedaba declarado en el censo de SCRUM-644.

Mutaciones: catálogo → `tests/scrum1233o-presupuesto-sin-tripa.test.mjs`

**Skill UI:** cargada

**Qué pasaba.** Sin red, o con un error del servidor sin frase, la persona leía «Error enviando por WhatsApp: Failed to fetch».

**Qué cambia.** Todo lo que pintaba `err.message` en `quotesDetailView.js` (WhatsApp, correo, plan de cobro, marcar como
pagada, generar factura y la decisión) y en `quotesView.js` (correo, WhatsApp, cargar datos y generar) pasa por
`mensajeParaPersona`, con el texto que cada sitio ya tenía. En «Error cargando datos» y «Error generando presupuesto» no
había respaldo: sin frase del servidor se quedan en su propio rótulo, acabado en punto. **Ni un texto nuevo.**

Los tres textos que el formulario lanza a propósito («Este cliente no tiene email…») se marcan con `errorParaPersona`: sin
la marca se perderían.

**Dos sitios más de los del encargo:** el plan de cobro y generar factura. Mismo fichero y mismo defecto. En generar factura
solo cambia lo que se lee si falla la red; la petición es la misma.

**El techo de SCRUM-644 baja:** `quotesDetailView.js` 9 → 3, `quotesView.js` 5 → 1, total 35 → 25.

**Lo que queda, sin tocar.** Tres mensajes de la ficha enseñan el CÓDIGO del servidor (`data.error`) cuando no hay frase:
«No se pudo enviar: …», «Error marcando como pagada: …» y «No se pudo aceptar/rechazar: …». No es `err.message` y no estaba
en el encargo.

| aceptación | dónde se ve |
|---|---|
| Sin red, la ficha dice su texto y no el del navegador | `tests/scrum1233o-presupuesto-sin-tripa.test.mjs`, primer caso |
| La frase del servidor se sigue leyendo | la misma prueba, segundo caso |
| El techo baja a lo medido | `tests/scrum644-trinquete-mensaje-crudo.test.mjs` |
| Visto en yaqu.app | NO HECHO → S3, al servirse |

## SCRUM-1233p · S2 · tres avisos de la ficha del presupuesto, sin el código del servidor

**Medido contra:** `origin/main` = `9083ea019c680f0f33c40f0c647f3520cd5dd14d` · 2026-12-24T04:22:20Z (hora de GitHub).

A9: sin fallo que generalice — es el resto que dejó declarado SCRUM-1233o.

Mutaciones: catálogo → `tests/scrum1233p-ficha-sin-codigo-del-servidor.test.mjs`

**Skill UI:** cargada

**Qué pasaba.** Si el servidor fallaba sin mandar una frase, «No se pudo enviar: …», «Error marcando como pagada: …» y
«No se pudo aceptar/rechazar: …» acababan en su código (`internal_error`, `already_rejected`).

**Qué cambia.** Los tres pasan por `mensajeParaPersona`. Sin frase del servidor dicen «inténtalo de nuevo», lo que ya decían
esos botones sin red, y no «desconocido» (firmado por el orquestador por delegación, 24-dic-2026). Las frases propias de WhatsApp (sin teléfono, formato, pendiente de aprobar) siguen igual, y las peticiones
son las mismas. Si algún día el servidor manda frase al enviar o al decidir, ahora se lee; antes se perdía.

**Ancla movida.** El mutante de `scrum1832` que pierde la frase del servidor busca ahora el texto nuevo; se ha corrido y sigue
tumbando «la fecha rechazada». Lo que exige esa prueba no cambia.

**Lo que queda, sin tocar.** «Error generando factura: …» también cae en `data.error` cuando no hay frase. Esa pantalla llama a
emitir: pendiente de una frase de Luis.

| aceptación | dónde se ve |
|---|---|
| Un fallo sin frase no enseña el código | `tests/scrum1233p-ficha-sin-codigo-del-servidor.test.mjs`, primer caso |
| La frase del servidor se sigue leyendo | la misma prueba, segundo caso |
| Visto en yaqu.app | NO HECHO → S3, al servirse |

## SCRUM-1233q · S2 · si falla aceptar o rechazar, el aviso se ve

**Medido contra:** `origin/main` = `5d961faea3dc062d712c11bca036562fc12b9f70` · 2026-12-24T05:38:14Z (hora de GitHub).

A9: sin fallo que generalice — el aviso ya salía fuera de la pantalla antes de 1233p; lo vio S3 (c.24752 y c.24763).

Mutaciones: catálogo → `tests/scrum1233q-fallo-de-la-decision-a-la-vista.test.mjs`

**Skill UI:** cargada

**Qué pasaba.** En `public/dashboard/js/quotesDetailView.js`, el fallo de «Confirmar aceptación» y «Confirmar rechazo» se
pinta arriba de la ficha y los botones están abajo. Quien pulsaba no veía nada.

**Qué cambia.** Al fallar, la pantalla va al aviso. También al rechazar sin motivo, que tenía el mismo defecto en el mismo
panel. Ni un texto nuevo, y las peticiones son las mismas. Si la decisión sale bien, la pantalla no se mueve.

**Medido en navegador**, con el servidor simulado contestando 500 (borde superior del aviso, en px; negativo = por encima de
la pantalla). El botón pulsado estaba centrado, por eso las cifras no son las de S3:

| caso | 390 antes | 390 después | 1280 antes | 1280 después |
|---|---|---|---|---|
| aceptar | -452 | 72, se ve | -229 | 72, se ve |
| rechazar | -466 | 72, se ve | -243 | 72, se ve |
| rechazar sin motivo | -466 | 72, se ve | -243 | 72, se ve |

| aceptación | dónde se ve |
|---|---|
| Al fallar, el aviso se ve | `tests/scrum1233q-fallo-de-la-decision-a-la-vista.test.mjs`, y la tabla de arriba |
| Si sale bien, no se mueve | la misma prueba, el control |
| Visto en yaqu.app | NO HECHO → S3, al servirse |

## SCRUM-1233r · S2 · la ficha de la factura, sin el código del servidor

**Medido contra:** `origin/main` = `bb779847e405be1501fd6c285f1ac205fa585082` · 2026-12-24T06:24:53Z (hora de GitHub).

A9: sin fallo que generalice — es el resto de SCRUM-1233 en la ficha de la factura.

Mutaciones: catálogo → `tests/scrum1233r-factura-sin-codigo-del-servidor.test.mjs`

**Skill UI:** cargada

**Qué pasaba.** En `public/dashboard/js/invoiceDetailView.js`, «Enviar por WhatsApp» decía «No se pudo enviar por WhatsApp:
internal_error» con un 500 y «Error enviando por WhatsApp: Failed to fetch» sin red. «Marcar como pendiente» de un justificante
hacía lo mismo en los dos casos, y «Cobrar por Bizum», solo sin red.

**Qué cambia.** Los tres pasan por `mensajeParaPersona`, sin texto nuevo: WhatsApp dice lo que ya decía la ficha del trabajo
(«No se pudo enviar por WhatsApp.»); el estado, lo que ya decía la hoja de cobro; Bizum, lo que ya tenía de respaldo. La frase
del servidor escrita para personas se sigue enseñando tal cual. Las peticiones y los botones de después son los mismos.

**Los dos trinquetes bajan**, así que aprietan: SCRUM-644 de 4 a 2 (total, de 25 a 23) y SCRUM-1233 de 3 a 1 (total, de 10 a 8).
Lo autorizó el orquestador el 24-dic-2026, no Luis.

**Lo que queda, sin tocar.** Medido con el servidor simulado. Anular: con un 500 enseña «internal_error»; sin red, «Failed to
fetch». Rectificar: con un 500, «Error emitiendo la rectificativa.»; sin red, «Failed to fetch». El orquestador pedirá la frase a Luis.

| aceptación | dónde se ve |
|---|---|
| Con un 500 y sin red, WhatsApp dice lo mismo que la ficha del trabajo | `tests/scrum1233r-factura-sin-codigo-del-servidor.test.mjs`, casos 1 y 2 |
| La frase del servidor para personas se enseña tal cual | la misma prueba, caso 3 |
| Marcar como pendiente y Bizum, sin tripa | la misma prueba, casos 4 y 5 |
| Visto en yaqu.app | NO HECHO → S3, al servirse |

## SCRUM-1233s · S2 · sin enlace de pago, la ficha de la factura no ofrece «Copiar enlace»

**Medido contra:** `origin/main` = `cb0b3b602d35b2a2495fa7ef806439a619a48223` · 2026-12-24T06:47:59Z (hora de GitHub).

A9: sin fallo que generalice — es el resto de SCRUM-1233h en la ficha de la factura.

Mutaciones: catálogo → `tests/scrum1233s-factura-sin-enlace-no-se-copia.test.mjs`

**Skill UI:** cargada

**Qué pasaba.** Al fallar «Enviar por WhatsApp» en una factura sin enlace de pago, «Copiar enlace» copiaba la portada de
yaqu.app, y el profesional se la mandaba al cliente como si fuera su factura.

**Qué cambia.** Las dos llamadas a `waFallbackBar` de `public/dashboard/js/invoiceDetailView.js` pasan `null` cuando no hay
enlace, y la barra ya no pinta ese botón. El correo y el reintento se quedan. Sin texto nuevo. Decidido por el orquestador,
no por Luis (SCRUM-1233 c.24810).

**Los demás que llaman a la barra**, mirados uno a uno: la ficha del trabajo y la del presupuesto ya pasan `null`, y la del
albarán no la pinta sin enlace. El tope de esta vista en `scrum1233h` baja de 2 a 0, así que aprieta; lo autorizó el
orquestador el 24-dic-2026.

| aceptación | dónde se ve |
|---|---|
| Sin enlace de pago, no se ofrece «Copiar enlace» | `tests/scrum1233s-factura-sin-enlace-no-se-copia.test.mjs`, casos 1 y 2 |
| Con enlace, está y copia ese enlace | la misma prueba, el control |
| Visto en yaqu.app | NO HECHO → S3, al servirse |

## SCRUM-1233u · S1 · «Facturado en F-…» también dice si esa factura está anulada

**Medido contra:** `origin/main` = `979d829128414121bf187ab2b1bc227e808bef3a` · 2026-12-24T07:11:46Z (hora de GitHub).

A9: sin fallo que generalice — es un campo que la pantalla necesitaba para no llamar «facturado» a algo anulado.

Mutaciones: catálogo → `tests/scrum1233u-documento-dice-si-esta-anulada.test.mjs`

**Qué cambia.** `GET /admin/jobs/:id/facturable` añade `documento.anulada: true` al parte o al presupuesto cuya factura está
anulada. Si no lo está, el campo no viaja. Solo lo dice: lo que se puede elegir, y el motivo, no cambian.

**Dónde, y por qué ahí.** En la ruta, no en `facturableDelTrabajo()`: a esa función la llama el emisor antes de emitir
(regla 40), y SCRUM-2086 ya puso su ajuste en la ruta por lo mismo. El camino de emisión queda sin tocar. Cuesta una consulta,
atada al negocio, y ninguna si nada está facturado.

**Lo que no se ha tocado.** `gastos[].facturadoEn` no lleva el campo: el encargo era `documento`.

| aceptación | dónde se ve |
|---|---|
| `documento` dice si la factura está anulada | `tests/scrum1233u-documento-dice-si-esta-anulada.test.mjs`, caso 1 |
| No cambia lo que se puede elegir | la misma prueba, caso 2 |
| Lo que pinta la pantalla | NO HECHO → S2 |

## SCRUM-1233t · S2 · la factura del trabajo dice por qué el presupuesto no entra

**Medido contra:** `origin/main` = `6fd315ab027d47fb9826e4e141c59fbd2334cd70` · 2026-12-24T06:57:42Z (hora de GitHub).

A9: sin fallo que generalice — es un aviso que faltaba.

Mutaciones: catálogo → `tests/scrum1233t-por-que-no-se-factura.test.mjs`

**Skill UI:** cargada

**Qué pasaba.** En «¿Qué entra en la factura?» (`public/dashboard/js/presupuestoDelTrabajo.js`), un presupuesto que el
servidor no deja facturar por ahí desaparecía sin decir nada, y el total salía sin él.

**Qué cambia.** Sale en una fila sin casilla, con su motivo. Los nueve que manda el servidor tienen su frase; uno vacío o
desconocido dice «No se puede añadir a esta factura.», y el código no se enseña nunca. El total y lo que se manda al servidor
no cambian: la prueba compara el envío entero con y sin la fila. Textos: `docs/microcopy/2026-12-24-SCRUM-1233-por-que-no-se-factura.md`.

**Una prueba aprieta.** `scrum514` declaraba «No se puede facturar: …» como frase compuesta a trozos; esta pantalla ya la escribe
entera y la declaración sobraba. Se borra solo esa entrada, autorizado por el orquestador por delegación (SCRUM-1656 c.21978).

**La factura anulada.** Con `presupuesto.documento.anulada: true` dice «Facturado en F-2026-0007 (anulada)» y sigue llevando a ella; sin
el campo, la frase de siempre. La fila de cada PARTE dice lo mismo, en la factura y en el presupuesto del trabajo: la frase sale de un
solo sitio (`motivo.facturado`). Los gastos no cambian: `facturadoEn` no trae el campo. Lo manda la 1233u, de la S1: suben las dos juntas, con la autorización de Luis, porque esta
pantalla emite facturas.

| aceptación | dónde se ve |
|---|---|
| Se ve el presupuesto y por qué no entra | `tests/scrum1233t-por-que-no-se-factura.test.mjs`, casos 1 a 4 |
| Ni el total ni el envío cambian | la misma prueba, caso 5 |
| Factura anulada: «(anulada)» | la misma prueba, «con la factura anulada lo dice, y sigue llevando a ella» |

## SCRUM-1233v · S1 · al fallar, anular y rectificar dicen una frase; y suben juntas la 1233t y la 1233u

**Medido contra:** `origin/main` = `6e91ab9b5e312788f84845f2c46d98259de61ed4` · 2026-12-24T13:27:37Z (hora de GitHub).

A9: sin fallo que generalice — es el resto que SCRUM-1233r dejó escrito.

Mutaciones: catálogo → `tests/scrum1233v-anular-y-rectificar-sin-tripa.test.mjs`

**Skill UI:** cargada

**Permiso.** Luis, en la ventana del orquestador, 2026-12-24T12:34:01Z (uuid 06b71c42-a8b8-41cf-b4e9-d72d85ca0d5f, SCRUM-1656
c.24898): «sí, sube los cuatro arreglos pequeños de facturas y cambia esas pruebas: mensajes al anular y rectificar, nombre del
cliente en la copia de datos, por qué no entra un presupuesto, y los botones de la rectificada». Aquí, la primera parte y la tercera.

**Cruce de carril.** `public/dashboard/js/invoiceDetailView.js` es de J1. El orquestador dio la excepción el 24-dic-2026 solo para
los mensajes de esas dos llamadas, y avisa él al equipo de Javier. No se ha tocado nada más del fichero.

**Qué pasaba.** Al fallar «Anular factura» se leía «internal_error» (500) o «Failed to fetch» (sin red). Al fallar la
rectificativa, «Failed to fetch» sin red.

**Qué cambia.** Se lee «No se pudo anular la factura.» o «Error emitiendo la rectificativa.», que ya existían. Lo que el servidor
escribe para personas al anular se sigue enseñando tal cual, y «Esta factura ya tiene rectificativa (…)» también. Qué se envía y
cuándo no cambia: la prueba compara la petición entera.

**Una prueba existente cambia, con ese permiso.** `tests/scrum2014f-lineas-del-presupuesto.test.mjs` espera `anulada: true` en el
caso de la factura anulada, que es lo que manda la 1233u. La factura pendiente se compara como antes.

**Sin tocar.** Los topes de `scrum644` y `scrum1233` para esta vista tienen ahora holgura: bajarlos es cambiar dos pruebas que el
permiso no nombra. Y el servidor manda «[PENDIENTE microcopy oficial]» al rechazar una rectificativa por su estado: la pantalla no lo enseña.

| aceptación | dónde se ve |
|---|---|
| Al fallar anular, la frase y no el código | `tests/scrum1233v-anular-y-rectificar-sin-tripa.test.mjs`, casos 1 y 2 |
| Al fallar rectificar, la frase y no el error de red | la misma prueba, casos 3 y 4 |
| Lo que se envía no cambia | la misma prueba, caso 5 |
| «(anulada)» de punta a punta | `tests/scrum1233u-documento-dice-si-esta-anulada.test.mjs` y `tests/scrum1233t-por-que-no-se-factura.test.mjs` |
| Visto en yaqu.app | NO HECHO → S3, al servirse |

## SCRUM-1233w · S1 · el aviso al fallar la anulación sale en rojo, y bajan dos topes

**Medido contra:** `origin/main` = `9b1049f5e81827f6579cecde51f464c23f521981` · 2026-12-24T14:12:26Z (hora de GitHub).

A9: sin fallo que generalice — es lo que quedó a la vista al mirar las fotos de la 1233v.

Mutaciones: catálogo → `tests/scrum1233v-anular-y-rectificar-sin-tripa.test.mjs`

**Skill UI:** cargada

**Qué cambia.** En el cuadro «Anular la factura», el aviso de fallo salía en gris. Ahora lleva la clase de error que ya usa el resto
del panel (`.alert.error`). Ni un texto ni una regla de estilo nuevos. `public/dashboard/js/invoiceDetailView.js` es de J1: lo pidió
el orquestador el 24-dic-2026, con la misma excepción que la 1233v.

**Dos topes bajan, así que aprietan.** La ficha de la factura pasa de 2 a 1 en `scrum644` (total, de 23 a 22) y de 1 a 0 en
`scrum1233` (total, de 8 a 7). Autorizado por el orquestador el 24-dic-2026, no por Luis.

**Apuntado, sin tocar: es camino de emisión.** Si el estado de la factura no deja rectificarla, `POST /admin/invoices/:id/rectify`
contesta 409 con el mensaje «[PENDIENTE microcopy oficial]» (`src/modules/system/app/routes/invoicesAdmin.routes.ts`). La pantalla
no lo enseña: dice «Error emitiendo la rectificativa.», y lo comprueba el caso 3 de la prueba. Falta una frase firmada para ese caso.

| aceptación | dónde se ve |
|---|---|
| El aviso de fallo al anular sale en rojo | `tests/scrum1233v-anular-y-rectificar-sin-tripa.test.mjs`, caso 1 |
| Los topes bajan a lo que hay | `tests/scrum644-trinquete-mensaje-crudo.test.mjs` y `tests/scrum1233-mensaje-para-persona.test.mjs` |
| Visto en yaqu.app | NO HECHO → S3, al servirse |
