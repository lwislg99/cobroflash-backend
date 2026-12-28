# Censo de internos de Prisma — cuánto de esta casa depende de lo que Prisma no promete

> **SCRUM-742 · 4-sep-2026 · recontado el 14-dic-2026 (SCRUM-2064).** `npm run censo:internos-prisma`
> sólo LEE e IMPRIME: no escribe este documento. Aquí se copia a mano lo que imprime.
> **Desde el 15-dic-2026 (SCRUM-2067)** `tests/scrum742-internos-de-prisma.test.mjs` compara las tablas de la
> sección 1 con el censo y cae si este documento se queda atrás. Por eso cada superficie lleva en su
> cabecera «· **N ficheros** · superficie `<id del script>`» y una tabla con una fila por fichero.
> **⛔ Este documento no decide nada.** Las dependencias las decide el fundador (regla 36). Aquí
> está la lista para que la decisión se tome con ella delante y no con una impresión.

**Medido contra lo instalado (14-dic-2026):** `prisma` 6.18.0 · `@prisma/client` 6.18.0 · `@prisma/engines`
6.18.0 · `@prisma/config` 6.18.0 · `@prisma/internals` **no instalado**.
**Población:** 2.962 ficheros `.ts/.mjs/.js` en `src/`, `scripts/` y `tests/` (sin `.d.ts`, sin
`node_modules`, y sin los dos ficheros del propio instrumento — el script y su trinquete).

**«Media docena» era una impresión. Eran 15 ficheros el 4-sep-2026 y hoy son 25** (28-dic-2026), más el bloque
`prisma` de `package.json`.

> **Totales del 14-dic-2026, copiados de la salida del censo:** `Prisma.dmmf` 15 · fichero del
> cliente 1 · paquetes internos 0 · ruta del CLI 9 · CLI lanzado 6 (solapa con la anterior). Fuera del
> total: prosa 31 · API pública 193.

---

## 1 · Qué toca cada quién

Las superficies **se solapan a propósito** (quien lanza el CLI nombra también su ruta), así que el
número que manda es el de **ficheros distintos**, no la suma de las columnas.

### 🟠 `Prisma.dmmf` — el modelo de datos compilado dentro del cliente generado · **16 ficheros** · superficie `dmmf`

| fichero | para qué |
|---|---|
| `scripts/backup-restore.mjs` | recorre los modelos para restaurar tabla por tabla |
| `scripts/constancia-del-alter.mjs` | columnas esperadas por el código desplegado |
| `scripts/generar-sql-deriva.mjs` | genera `docs/sql/deriva-prod.sql` |
| `src/core/db/schemaDrift.ts` | el chequeo de deriva del ARRANQUE |
| `src/modules/exports/domain/portabilidadCompleta.ts` | qué modelos son del merchant (RGPD) |
| `tests/_censo-frontera.mjs` | qué modelos llevan `merchantId`, para medir si una ruta enseña lo de otro comercio |
| `tests/scrum1515-nuestra-puerta-de-alta.test.mjs` | las tablas que cuelgan de un merchant, para comparar el alta con su foto |
| `tests/scrum2202b-lo-que-se-compara.test.mjs` | las columnas de cada modelo, para cambiarlas una a una y mirar si cuentan como otro envío |
| `tests/scrum222-deriva-arranque.test.mjs` | vigila el censo de deriva |
| `tests/scrum235-cliente-por-columnas.test.mjs` | cliente vs schema por nombre de columna |
| `tests/scrum242-restauracion-cubre-todos-los-tipos.test.mjs` | cobertura de la restauración |
| `tests/scrum244-cobertura-portabilidad.test.mjs` | cobertura de la portabilidad |
| `tests/scrum665b-el-esquema-declara.test.mjs` | las siete columnas del emisor en `Invoice`, con su `@map` y nullable |
| `tests/scrum729-el-cliente-congelado-en-el-cliente.test.mjs` | las columnas congeladas del cliente existen en el modelo |
| `tests/scrum805-que-firmo-el-cliente.test.mjs` | los campos de `Quote` que entran en la firma |
| `tests/scrum815-el-modelo-apunta-a-la-tabla.test.mjs` | los `@map` de `GatewayEvent` contra las columnas reales de `gateway_events` |

**No cuentan, y es el dato que justifica el método:** `scripts/_pares-del-schema.mjs` y
`tests/scrum461-censo-no-encoge.test.mjs` **sólo lo nombran en un comentario**. Por texto son 18;
de verdad son 16.

> **Actualizado el 15-sep-2026 (SCRUM-815).** Eran 9 cuando se escribió esta tabla y hoy son 13:
> `scrum729`, `scrum742` y `scrum805` entraron sin anotarse aquí, y `scrum815` es el de este
> cambio. Se anotan los cuatro: el censo existe para que la decisión de subir de versión se tome
> con el número de hoy, y un censo que va por detrás la toma con datos viejos.

> **Actualizado el 28-dic-2026 (SCRUM-2202).** Eran 15 y hoy son 16: entra `tests/scrum2202b-lo-que-se-compara.test.mjs`.
>
> **Actualizado el 14-dic-2026 (SCRUM-2064).** La tabla listaba 13 y hoy son 15. Entran
> `_censo-frontera`, `scrum1515` y `scrum665b`, que se añadieron al árbol sin anotarse aquí; sale
> `scrum742`, que es el propio instrumento y el censo no cuenta. El trinquete dice **16** porque él sí
> se cuenta.

### 🟠 Un FICHERO de dentro del cliente generado · **1 fichero** · superficie `fichero-del-cliente`

| fichero | para qué |
|---|---|
| `scripts/_prisma-procedencia-guard.mjs` | lee la copia del schema que guarda el cliente generado, para comprobar que salió de ESTE schema |

`scripts/_prisma-procedencia-guard.mjs` lee `node_modules/.prisma/client/schema.prisma` —la copia
del schema que Prisma guarda al generar— para comprobar que el cliente salió de ESTE schema. El
propio fichero ya lo declara como *«detalle interno de Prisma, no API documentada»* y por eso se
pone **rojo y jamás verde** si desaparece. Era el único de los quince del 4-sep-2026 que ya llevaba
su propio suelo para este riesgo.

### 🟠 La RUTA del CLI dentro de `node_modules` · **9 ficheros** · superficie `ruta-del-cli`

| fichero | para qué |
|---|---|
| `scripts/_prisma-sync.mjs` | lanza `generate` con la ruta del CLI, sólo donde regenerar el cliente no rompe a nadie |
| `scripts/aplicar-sql-dev.mjs` | lanza `db execute` para aplicar un `.sql` a la base de desarrollo |
| `scripts/generar-sql-deriva.mjs` | nombra `node_modules/.bin/prisma generate` en el mensaje que le dice al operador cómo regenerar el cliente |
| `scripts/preflight-schema-drift.mjs` | lanza `migrate diff` para el chequeo de deriva previo |
| `scripts/preview-migracion.mjs` | lanza `migrate diff` para el preview obligatorio antes de un `db push` |
| `tests/scrum176b-force-por-identidad.test.mjs` | `./node_modules/.bin/prisma db push --force-reset` en una cadena de ejemplo para `guard-dangerous` |
| `tests/scrum2064-generar-desde-enlace.test.mjs` | las formas censadas de `generate` en cadenas de ejemplo, para probar la puerta del enlace de `guard-dangerous` |
| `tests/scrum744-el-guard-mira-la-accion.test.mjs` | `./node_modules/.bin/prisma` y `node_modules/prisma/build/index.js` en cadenas de ejemplo para `guard-dangerous` |
| `tests/scrum996d-a1-no-regenera-a-ciegas.test.mjs` | `./node_modules/.bin/prisma generate` en cadenas, para que la norma A1 no vuelva a abrir con esa orden |

De ésos, **4 LANZAN el CLI** (`spawnSync(process.execPath, [prisma/build/index.js, …])`). Los otros
cinco sólo la NOMBRAN: `generar-sql-deriva.mjs` en el mensaje que le dice al operador cómo regenerar
el cliente, y los cuatro tests en cadenas de ejemplo. `scrum176b`, `scrum744` y `scrum2064` las usan
para probar que `guard-dangerous` las ve; `scrum996d`, para que la norma A1 no vuelva a abrir con esa
orden. No son acoplamiento, pero dependen de la FORMA del comando, que es justo lo que cambiaría.

> **Actualizado el 14-dic-2026 (SCRUM-2064).** Eran 6 y hoy son 9: `scrum744` y `scrum996d` entraron
> sin anotarse aquí, y `scrum2064` es el de este cambio. Dos números que no se contradicen con éstos:
> el trinquete (`tests/scrum742-…`) dice **10** porque se cuenta a sí mismo; y el censo dice que **6**
> lanzan el CLI porque `cli-invocado` es una condición de fichero (hueco 2 de la sección 4):
> `scrum2064` lanza el hook, no el CLI, y `scrum744` no lanza nada (importa el hook; su `spawn` está en
> cadenas de ejemplo). Leídos a mano.

### 🟠 El bloque `prisma` de `package.json` · **1**, y es el único con fecha

Existe, con la clave `seed`. El CLI **instalado** dice de él, literalmente:
*«is deprecated and will be removed in Prisma 7»*.

### 🟠 Paquetes internos (`@prisma/internals`, `@prisma/engines`, `runtime/…`) · **0 ficheros** · superficie `paquete-interno`

Nadie los importa. `scripts/_pares-del-schema.mjs` menciona `@prisma/internals` en un comentario,
prediciendo justamente el escenario de la sección 2: *«El día que `@prisma/internals` esté
instalado, `getDMMF` hace esto mejor y este fichero sobra.»*

### ·· Control negativo — API pública · **193 ficheros**

`PrismaClient`, errores tipados, `Decimal`, `$transaction`. Se cuentan a propósito: **si el barrido
no viera el uso normal, su cero de internos no significaría nada.**

### ·· Prosa — un comando de Prisma escrito en un mensaje · 31 ficheros, **no cuentan**

Instrucciones al fundador («regenera con `npx prisma generate`») y mensajes de guards. No son
acoplamiento, pero envejecen igual si cambian los comandos.

---

## 2 · Qué se va en Prisma 7, y con qué evidencia

🔴 **Cada fila dice DE DÓNDE sale.** Lo que esta máquina puede afirmar por sí sola es sólo la
primera. Lo demás es fuente externa consultada el 4-sep-2026, y se cita para que se pueda volver a
comprobar; y lo que no consta, se dice que no consta en vez de suponerlo estable.

| superficie | qué pasa | evidencia |
|---|---|---|
| bloque `prisma` de `package.json` | **desaparece**; se migra a `prisma.config.ts` | 🟢 **MEDIDO AQUÍ** — la cadena está dentro de `@prisma/config` instalado, y el CLI la imprime en cada `generate` |
| el cliente en `node_modules/.prisma/client` | **deja de generarse ahí por defecto**: `output` pasa a ser **obligatorio** en el bloque `generator` | 🟡 **FUENTE EXTERNA** — guía oficial de subida a Prisma 7 |
| generador `prisma-client-js` | *«will be removed in future releases»*; el nuevo es `prisma-client` | 🟡 **FUENTE EXTERNA** — misma guía |
| `Prisma.dmmf` | **no se expone** en la salida del generador nuevo `prisma-client` | 🟠 **FUENTE EXTERNA, issue cerrada** (26-sep-2025). El sustituto que se propone allí es `getDMMF` de `@prisma/internals`, que **no está instalado** y sería dependencia nueva |
| `Prisma.dmmf` como API | Prisma lo trata como **interno y no documentado**, sujeto a romper en versiones menores | 🟠 **FUENTE EXTERNA** — hilos del repo de Prisma |
| `node_modules/prisma/build/index.js` (punto de entrada del CLI) | **NO CONSTA** en la guía de subida | ⚪ **no se afirma nada** |

**Fuentes externas:**
[guía de subida a Prisma 7](https://www.prisma.io/docs/orm/more/upgrade-guides/upgrading-versions/upgrading-to-prisma-7) ·
[issue #28166 — falta el DMMF en la salida del generador `prisma-client`](https://github.com/prisma/prisma/issues/28166) ·
[issue #19392 — sustituir `Prisma.dmmf` por una API pública de reflexión](https://github.com/prisma/prisma/issues/19392) ·
[issue #28348 — el DMMF se simplifica sin motores Rust](https://github.com/prisma/prisma/issues/28348)

---

## 3 · Lo que esto significa, dicho sin adornos

**El golpe no es el bloque de `package.json`** —una clave `seed` que se muda a un fichero de
configuración—. **El golpe es el DMMF.** Dieciséis ficheros lo leen, y entre ellos están:

* el **chequeo de deriva del ARRANQUE** (`src/core/db/schemaDrift.ts`),
* la **portabilidad RGPD** (`portabilidadCompleta.ts`), que decide qué se le entrega a un merchant
  que pide sus datos,
* la **restauración de backup** (`backup-restore.mjs`),
* y el generador del censo que el fundador pega en producción.

Si el DMMF deja de estar, esos cuatro no fallan por igual: los tres primeros son **camino de
producción**; el cuarto es herramienta. Y hay un quinto efecto, más callado: **once de los dieciséis
viven en `tests/`**, o sea que parte de la red que vigila los otros cinco también se apoya en el DMMF.

**El segundo golpe es `output` obligatorio**: si el cliente deja de vivir en
`node_modules/.prisma/client`, el guard de procedencia (SCRUM-252) pierde el fichero que compara —
aunque ése, al menos, está construido para ponerse rojo y no verde.

**Lo que NO está en riesgo:** los 193 ficheros de API pública. El uso normal de Prisma en esta casa
no depende de nada de esto.

---

## 4 · Los huecos de este censo

1. **Es un censo por TEXTO sobre la parte ejecutable** (`soloEjecutable`, SCRUM-700/719), no por
   AST: `src/` es TypeScript y acorn no lo parsea. Distingue código de comentario, que es el error
   caro; **no** distingue código vivo de código muerto.
2. **`cli-invocado` es una condición de FICHERO** —nombra la ruta Y llama a `spawn`—, no de
   sentencia. Se llegó a ella después de que dos versiones con ventana dieran **falsos negativos**
   (`_prisma-sync.mjs` y `preview-migracion.mjs`, donde la ruta cruza líneas o funciones). Los
   cinco ficheros se revisaron **a mano**.
3. **No se ha probado a subir a Prisma 7.** No se sabe qué rompe DE VERDAD: se sabe qué dice Prisma
   que cambia. Medirlo exigiría instalar la versión nueva, que es exactamente lo que este ticket
   tiene prohibido.
4. **`getDMMF` de `@prisma/internals` no se ha evaluado** como sustituto: no está instalado y
   traerlo es decisión del fundador.
5. **No se han censado los ficheros `.sql`, `.yml` ni la documentación**, que también nombran
   comandos de Prisma.
6. **La clasificación público/interno es de Prisma, no mía**, y no siempre es explícita:
   `Prisma.dmmf` es un export **público** del cliente generado y a la vez una API que Prisma
   describe como interna. Esa ambigüedad es del proveedor y se deja escrita tal cual.
