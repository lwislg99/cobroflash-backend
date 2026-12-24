# SCRUM-1545 · Guardar como plantilla un presupuesto de 3 opciones

**Medido contra:** `origin/main` = `ea8dece1df90430ae0b269e200be137ff5462b72` · 2026-10-19T11:18:55Z
A9: comprobación → `tests/scrum1545c-tiers-de-plantilla-con-forma.test.mjs`

## SCRUM-1545c · el servidor valida la forma de `tiers` (punto 3 de la aceptación)

Puesto S1. Encargo del orquestador del 19-oct («defensivo, sin texto, y hoy no lo manda nadie; rojo primero»).
Es SÓLO el punto 3. Los puntos 1 (dónde vive el gesto, encargo de diseño), 2 (el consumidor), 4 (textos)
y 5 (mover las dos claves de `declaradas` a `retiradas`) siguen sin hacer: **este tramo no cierra el ticket**.

### El defecto

`POST /admin/templates` y `PUT /admin/templates/:id` guardaban `tiers` sin mirar su forma: un objeto, un
texto, dos opciones o una opción sin líneas entraban en la columna. Hoy no lo manda nadie, así que no ha
mordido; el día que exista el consumidor (punto 2) leería como «3 opciones» lo que no lo es.

### Lo construido

| Pieza | Qué hace |
|---|---|
| `templates.routes.ts` (`tiersParaLaBase`) | `tiers` distinto de `null` tiene que pasar `CreateQuoteSchema.shape.tiers`, la MISMA regla que acepta un presupuesto de 3 opciones (no hay una segunda lista). Si no: `400 { error: 'invalid_tiers' }` y no se escribe nada. Lo que se guarda es lo que devuelve esa regla. |
| `tests/scrum1545c-tiers-de-plantilla-con-forma.test.mjs` (nuevo) | el handler real de `dist/` con la base doblada: 9 formas malas → 400 sin escritura (POST y PUT); tres opciones buenas → se guardan; `null` y la clave ausente, como antes |
| `tests/scrum1188d-tiers-tambien-se-vacia.test.mjs` | su fixture `NIVELES` no llevaba `label`; con la regla nueva daba 400. Se le añade. Lo que mide no cambia |

**Sin texto:** el 400 lleva sólo un código, como `name_required` y `lines_required` de la misma ruta.
**`schemas.ts` no se toca:** `CreateQuoteSchema` ya se exporta, y ese fichero tiene coordenadas de línea citadas
en `docs/` que cualquier línea nueva desplazaría.

### Lo que cambia para quien llame a mano, declarado

- `tiers: []` antes se guardaba (una lista vacía); ahora es 400. Vaciar es `tiers: null` (SCRUM-1188d).
- Lo guardado sale de la regla: una opción sin `recommended` se guarda con `recommended: false`, y las claves
  que la regla no declara no se guardan.

### Medido

- **Rojo primero:** el test nuevo contra el código de `main` sin tocar: 4 de 9 caen (los dos «forma mala» y los dos «se guarda como la regla»); el control y los casos de `null`/ausente, verdes.
- Con el cambio: 9 de 9; con `scrum1188c` y `scrum1188d`, 17 pasan y 3 saltan (piden base).
- **Contra Postgres real** (cluster desechable propio, `127.0.0.1`, base `yaqu1545_test`, esquema de `main` por `migrate diff --from-empty`): `scrum1188d` + el nuevo, 13 de 13, los tres de base incluidos.
- **Control de que la regla corre en el camino con base:** el mismo `scrum1188d` con el fixture viejo (sin `label`), copiado aparte y borrado después: caen 2 de 4.
- Tanda dirigida, 542 ficheros (`templates.routes`, `quoteTemplate`, `/admin/templates`, `status(400)`, trinquetes y censos): 5.374 tests, 7 rojos. Míos y arreglados en la rama: `scrum1415` (nombres de test construidos: ahora literales) y `scrum854` (este registro). Los otros 5 (`scrum222` deriva 515/514, `scrum461` ×2, `scrum733` ×2) son el cliente de Prisma local desfasado, la familia conocida que también cae en `main`; no se ha corrido `prisma generate` (orden del orquestador).

## SCRUM-1545d · guardar y usar la plantilla (puntos 1, 2, 4 y 5 de la aceptación)

**Medido contra:** `origin/main` = `30528cce9724cdf48442ffbec9b6276f0ecb4f75` · 2026-12-24T04:45:01Z
A9: comprobación → `tests/scrum1545d-plantilla-con-opciones.test.mjs`
**Skill UI:** cargada
Mutaciones: catálogo → `tests/scrum1545d-plantilla-con-opciones.test.mjs`

Puesto S2. El orquestador vio el prototipo (24-dic) y aprobó las cuatro decisiones: «Usar» abre el presupuesto rápido;
el botón de la ficha solo sale si el presupuesto cabe en él; en el editor salen en «Usar plantilla» y no en las fichas
rápidas ni en la factura suelta; al sustituir una desde el editor se vacían sus opciones viejas.

### Lo construido

| Pieza | Qué hace |
|---|---|
| `plantillaConOpciones.js` (nuevo) | qué presupuesto cabe en el rápido (`paraElRapido`), si se ofrece «Usar» (`seOfrece`), el botón y la hoja de la ficha |
| `homeView.js` | `openQuickQuoteModal({ tiers })` abre en «3 opciones» con concepto, precios, qué incluye, IVA y cobro; el cliente queda por elegir |
| `templatesView.js` · `quotesView.js` | la de opciones va al rápido; la que no cabe no se ofrece; el botón «Usar plantilla» no se esconde si hay una sin ficha |
| `quotesView.js` | el nombre de la plantilla se escapa en la lista de «Usar plantilla» |

**Ningún texto nuevo:** la hoja de la ficha usa los del editor y «3 opciones» es el del presupuesto rápido.

### Lo que el prototipo perdía sin decirlo, y ya no

- **El cobro.** El detalle (`quoteAdmin.ts`) lo manda en `decision.paymentTerms`, no arriba: un 50 % · 50 % se habría
  guardado sin cobro y vuelto como «100% al aceptar». Las fotos no lo enseñaban porque el banco lo ponía arriba.
- **El «Dto. %».** Su clave es `dto` y el filtro miraba otros nombres. Ahora una línea cabe solo si no lleva NADA más que
  concepto, cantidad, precio e IVA: una clave futura tampoco se perderá en silencio.
- **Moneda, plan de cobro propio, otro nombre de opción u otra recomendada:** tampoco caben.
- **El botón «Usar plantilla»** se escondía con tres o menos: la de opciones no se alcanzaba desde el editor.
- El «undefined» de las fotos era del banco: su `/admin/me` no mandaba `userRole` ni `isOwner`; el servidor sí.

### Medido

- **Rojo primero** contra el prototipo: 8 de 10 caían, y 4 de esas 8 también por la propia prueba, que contaba como
  fichas de plantilla las de validez y miraba un evento que el banco no tiene. Corregida la prueba y con el arreglo,
  10 de 10; las 7 mutaciones mueren.
- Navegador, panel real y servidor de pega (`scripts/capturas-1545-plantilla-con-opciones.mjs`), a 360, 390 y 1280: el
  viaje entero vuelve con los tres precios, los tres «qué incluye», el IVA y el 50 % · 50 %; nada se sale; el botón nuevo
  recibe el toque en 44 px o más. No pulsa «Enviar».

- Punto 5: las dos claves (`POST` y `PUT` de `/admin/templates`, `tiers`) pasan de `declaradas` a `retiradas`.

**NO HECHO:** verlo en yaqu.app. Hasta entonces no se cierra el ticket.

## SCRUM-1545e · «Duplicar» conserva la forma de cobro

**Medido contra:** `origin/main` = `c560a8d5783f8f25631a1210b6ee0e5e29cf3d6c` · 2026-12-24T05:07:31Z
A9: comprobación → `tests/scrum1545e-duplicar-conserva-el-cobro.test.mjs`
**Skill UI:** no cargada · no cambia ningún elemento, estilo ni texto: sólo qué dato lee `duplicateQuote`
Mutaciones: catálogo → `tests/scrum1545e-duplicar-conserva-el-cobro.test.mjs`

### El defecto

`duplicateQuote` (`public/dashboard/js/quotesDetailView.js`) leía `detail.paymentTerms`, y `getQuoteDetailAdmin`
manda ese dato sólo en `detail.decision.paymentTerms`. Un presupuesto «50% al aceptar, 50% al finalizar» o «Solo
presupuesto (facturación manual)» se duplicaba en «100% al aceptar», y así se creaba la copia, sin ningún aviso.

Las pruebas anteriores de «Duplicar» no lo vieron porque su detalle de mentira llevaba `paymentTerms` en la raíz, una
forma que el servidor no manda. La prueba nueva saca el detalle de `getQuoteDetailAdmin` (`dist`) y recorre el viaje
entero hasta el cuerpo del `POST /quote/create`, leído por `CreateQuoteSchema`.

### Medido

- Rojo primero, sin el arreglo: 2 de 3 caen (`FULL_UPFRONT` donde se espera `FIFTY_FIFTY` y `MANUAL`); el control, verde.
- Con el arreglo: 3 de 3. El mutante (volver a la línea vieja) tumba los dos casos.
- Vecinos (`scrum1186`, `scrum1651`, `scrum1797b`, `scrum1180`) y éste: 22 de 22.

### Lo que NO arregla

- **Un plan de cobro por tramos se sigue perdiendo al duplicar.** Medido con un 30/70: el detalle trae `hasCustomPlan`
  y los dos tramos en `billingPlan`, «Duplicar» no los copia, y la copia se abre y se crea en «100% al aceptar».
- «Sin condiciones específicas» (guardado como `null`) también se abre en «100% al aceptar».

## SCRUM-1545f · «Duplicar» conserva el plan de cobro por tramos

**Medido contra:** `origin/main` = `c560a8d5783f8f25631a1210b6ee0e5e29cf3d6c` · 2026-12-24T05:12:40Z (rama encima de SCRUM-1545e)
A9: comprobación → `tests/scrum1545f-duplicar-conserva-los-tramos.test.mjs`
**Skill UI:** no cargada · no cambia ningún elemento, estilo ni texto: rellena el editor de tramos que ya existe
Mutaciones: catálogo → `tests/scrum1545f-duplicar-conserva-los-tramos.test.mjs`

Un 30/70 con sus etiquetas se duplicaba en «100% al aceptar» (lo que 1545e dejó declarado). «Duplicar» copia ahora los
tramos de `billingPlan` cuando `hasCustomPlan`, y el editor los abre con `ponerTramos`, que es el bloque que ya usaba
el borrador, sacado a una función para que no haya dos. Sin tocar `src/` y sin texto nuevo.

- **Plan ilegible.** Antes: «100% al aceptar», callado. Ahora un porcentaje que no se lee queda en blanco, el editor dice
  «deben sumar 100 %» y la copia no se crea hasta arreglarlo. Si lo guardado no es una lista, el servidor
  dice `hasCustomPlan: false` y la copia sigue la condición fija, igual que hace al facturar.
- Rojo primero: 4 de 5 caen sin el arreglo; el control, verde. Con él, 5 de 5, y 3 de 3 de 1545e.
- Cuatro mutantes, los cuatro muertos: la copia sin tramos, el editor que no los pone (los dos, en el catálogo), el
  porcentaje con ruido de coma flotante y el ilegible convertido en 0.

## SCRUM-1545g · el total fijo del móvil lleva fondo, y los avisos del editor llevan color

**Medido contra:** `origin/main` = `3b45ddc1155f99d52bd378df32bc7ed39589fb5f` · 2026-12-24T06:02:36Z
A9: comprobación → `tests/scrum1545g-total-con-fondo.test.mjs`
**Skill UI:** cargada
Mutaciones: catálogo → `tests/scrum1545g-total-con-fondo.test.mjs`

Dos defectos vistos por la S3 en el editor de presupuesto. Sin textos ni colores nuevos.

- **El total.** Por debajo de 768 px se queda fijo abajo y no tenía fondo: el texto de detrás se leía encima de la cifra.
  Ahora lleva `--surface`, borde `--border` y radio `--r-md`. En ordenador, la misma caja que antes (544 × 75, sin fijar).
- **Los avisos.** No bastaba con pedir `warning` en vez de `aviso`: el `setAlert` del editor solo ponía clase a `success`
  y `error`. Ahora también a `warning` e `info`, y con ello sale con color «Borrador restaurado», que tenía el mismo defecto.
  No hay más llamadas con `aviso` en el panel.
- Rojo primero: los 2 casos caen sin el arreglo. Tres mutantes, tres muertos.
- Con el panel real a 390 y a 1280: al llegar abajo, 0 de 9 controles tapados por el total, y sin desborde.
- **Falta** verlo en yaqu.app: S3, al servirse.
