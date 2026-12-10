# SCRUM-2003 · 1.9 · El formulario de la consultoría tiene a dónde llegar: `POST /public/consultoria`

**Medido contra:** `origin/main` = `b0cb7aecb0406dccf0b0b409675b6de5db4ccbf4` · 2026-12-10T17:09:16Z

Versión: 1.9 (consultoría, SCRUM-1957)

**Skill UI:** no cargada · el único cambio de `public/` (tramo 3) es una viñeta de TEXTO firmado dentro de la lista ya existente de `privacidad.html`, y la fecha; ni estilos, ni tokens, ni componentes.

A9: aviso → A10 «Un escape de separador de línea Unicode que escribe la herramienta Write llega al disco como el carácter CRUDO, y dentro de una regex rompe el build: los controles se escriben con `\x` y lo demás se corrige desde PowerShell y se cuenta con un recorrido de caracteres.» — no se pudo comprobar: ningún guard del árbol mira U+2028/U+2029 crudos (scrum942 cuenta solo bytes de control C0); el fallo, abajo en «A9, en detalle».
Mutaciones: una vez → `docs/master/evidencias/SCRUM-2003/mutar.ps1`


### A9, en detalle

Escribí los controles de las regex con escapes `\u` (A22 pide `\x`) y la herramienta Write convirtió los escapes de los separadores de línea Unicode en los caracteres crudos: el build cayó con «Unterminated regular expression literal». Volvió a pasar al escribir este mismo registro. Corregido desde PowerShell y contado con un recorrido de caracteres: 0 crudos en `src/`, en el test y aquí.

## PASO 0 — el defecto existe hoy

`dist/app.js` de `origin/main` levantado en un puerto efímero: `POST /public/consultoria` → **404**.
`public/consultoria/consultoria.js:271` intercepta el envío y solo enseña un aviso; en `src/` no había
ninguna ruta de consultoría.

## Qué hay (carril S1, solo servidor)

| pieza | dónde |
|---|---|
| validación estricta, lista CERRADA de campos y topes | `src/modules/consultoria/domain/solicitud.ts` |
| la entrega elegida por el fundador (LISTA): `entregarSolicitud`, una fila en `consultoria_solicitudes`; **sin el modelo en el cliente, falla cerrada** | `src/modules/consultoria/domain/entrega.ts` |
| la ruta: límite por IP → parser de 16 KB → trampa → validación → tope global → entrega | `src/modules/consultoria/app/routes/consultoriaPublic.routes.ts` |
| montaje antes del parser global, y declaración pública (SCRUM-98) | `src/app.ts` · `src/core/http/publicAccessDeclarations.ts` |
| los dos textos de error, **FIRMADOS** tal cual (c.23348) | `src/modules/consultoria/domain/textos.ts` |
| 18 casos sin base (los 18 campos malos van en uno; la escritura, con cliente espía) + 1 CONTRA POSTGRES gateado (tramo 2) | `tests/scrum2003-formulario-consultoria.test.mjs` |
| el modelo `ConsultoriaSolicitud` (tramo 2) | `prisma/schema.prisma` |

### El contrato (para S2, que lo cablea en `scrum-2002-consultoria-v2`)

`POST /public/consultoria`, `Content-Type: application/json`, cuerpo ≤ 16 KB:

| campo | obligatorio | regla |
|---|---|---|
| `nombre` | sí | 2–80 caracteres tras recortar, una línea, sin controles |
| `empresa` | sí | 2–120, ídem |
| `contacto` | sí | 5–120; correo (`x@y.z`) o teléfono (`+`, cifras, espacio, `().-`; 9–15 cifras) |
| `personas` | sí | exactamente `1-5`, `6-20`, `21-50` o `Más de 50` |
| `texto` | no | ≤ 2000 tras recortar; admite saltos de línea; vacío = `null` |
| `web` | no | **campo trampa**: oculto, siempre vacío |

Cualquier otra clave → 400 `desconocido`.

| respuesta | cuándo |
|---|---|
| `200 {ok:true}` | entregada — **y también si el campo trampa viene relleno** (no se entrega nada; el robot no debe distinguirlo) |
| `400 {ok:false, error:'peticion_invalida', campo, motivo, message}` | `motivo` ∈ `falta`·`formato`·`corto`·`largo`·`desconocido`·`cuerpo` (no es JSON/objeto) |
| `413 {… motivo:'cuerpo_grande', message}` | más de 16 KB |
| `429 {error:'too_many_requests', message}` | más de 5 peticiones/hora por IP (válidas o no), o más de 30 entregas/hora sumando todas las IP |
| `503 {ok:false, error:'no_entregada', message}` | no se guardó: la base falló, o el modelo aún no está en el esquema (**hoy, siempre**: ver abajo) |

### Freno anti-abuso, y por qué hay DOS topes

`requestIpForLimit` toma la primera IP de `X-Forwarded-For`, que el cliente puede inventarse. El tope
por IP (el `rateLimit` de la casa) para al visitante normal; el tope GLOBAL de entregas impide que
rotando esa cabecera se inunde la entrega. El freno vive en memoria: **no guarda nada en ninguna tabla**.

### 🔴 Ningún dato del formulario al log

La única línea que escribe la ruta es `[consultoria] {"evento":"no_entregada","motivo":…}`. La
excepción de la entrega no se registra (su mensaje podría llevar los datos), y el error de `JSON.parse`
no se devuelve (el `jsonError` global haría eco de trozos del cuerpo). Lo vigila el último caso del
test, con un espía de `console.*` y su control positivo.

## Lo que NO está, y de quién es

- **El modelo en `prisma/schema.prisma`.** La entrega por correo (`enviarCorreo`) chocaba con el guard
  de SCRUM-508 —todo envío deja fila con `merchantId`, y un visitante no tiene— y con J6/regla 28; el
  orquestador NO firmó la excepción y el fundador eligió **LISTA** (botón «consultoria-entrega», 10-dic
  17:10Z, recibido por el orquestador). Tabla aditiva `consultoria_solicitudes`, DDL sacado con
  `node scripts/preview-migracion.mjs --desde <schema de main>` (veredicto ✔ aditiva):

  ```sql
  CREATE TABLE "consultoria_solicitudes" (
      "id" SERIAL NOT NULL,
      "nombre" TEXT NOT NULL,
      "empresa" TEXT NOT NULL,
      "contacto" TEXT NOT NULL,
      "personas" TEXT NOT NULL,
      "texto" TEXT,
      "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT "consultoria_solicitudes_pkey" PRIMARY KEY ("id")
  );
  ```

  Dev y staging las aplica S5 (SCRUM-2005); producción, el fundador o la fase 2 de S5. ✅ Hecho: ver
  «Tramo 2».
- **La vista en admin** para leer las solicitudes: otra pieza (orden del orquestador).
- **El borrado** que haría verdad un plazo de conservación (S0, c.23355): nada borra filas de
  `consultoria_solicitudes` hoy. Pieza de S1 cuando el fundador fije el plazo y firme el párrafo de privacidad.
- **El freno** es por proceso (memoria): con más de una instancia de Railway, cada una lleva su cuenta.
- **Los textos** 3 («enviado») y 4 (protección de datos), firmados en c.23348: los pone S2 en la pantalla.
- **La pantalla** (④ del ticket): S2, en `scrum-2002-consultoria-v2`. Cuando la conecte, mueve la
  `ruta · POST /public/consultoria` de `declaradas` a `retiradas` en `scripts/_sin-consumir-declarados.json`.
- **Empujar**: solo con el GO nominal del fundador, junto con la v2.

## Tramo 2 — el modelo, con la tabla ya en las tres bases (S1 relevo, 10-dic)

**Medido contra:** `origin/main` = `b0cb7aecb0406dccf0b0b409675b6de5db4ccbf4` (base de la rama; `d7ea7927d0af10289d5bce8bf8d56b5db055d63b`
· 2026-12-10T18:12:29Z no toca `prisma/schema.prisma` ni la consultoría).

A9: sin fallo que generalice — el relevo llegó tras un reinicio de la máquina; nada de este tramo salió mal.

- **A5 completo** (orquestador, 10-dic): producción (fundador 17:12:56Z), staging y dev (S5, con segunda pasada
  «nada que aplicar»). S5 reconstruyó el bloque `model` porque la copia del temporal ya no existía; cotejado:
  `node scripts/preview-migracion.mjs --desde <schema de la base de la rama>` con el bloque añadido da
  **exactamente** el `CREATE TABLE` de arriba (✔ aditiva). Mismo DDL que el aplicado.
- `prisma generate` desde el árbol de la rama (node_modules propio) + `scripts/_prisma-client-guard.mjs` ✔.
- **Test:** el caso 1 manda un cuerpo vacío (400): prueba que la ruta está montada sin escribir, haya base o
  no. El caso 2 («sin tabla → 503») se sustituye por «el cliente de la app trae `consultoriaSolicitud`»: el
  503 de una entrega que falla sigue fijado por los casos de entrega espía. Caso NUEVO contra Postgres
  (gateado: `LIBRO_PG_URL` o `QA_DB_TEST=1`; declarado en scrum419): la app de verdad contesta 200 y deja UNA
  fila con lo validado y recortado; las filas con contactos de prueba se borran al acabar.
- **Medidas** (banco desechable propio, loopback, base `yaqu_s2003_test`): sin banco 18 ✔ + 1 saltado con su
  motivo; con banco 19/19 ✔ y 0 filas al acabar. **Mutación** (la entrega no ve la tabla) con banco: 3 ✖,
  entre ellos el de Postgres con `503 no_entregada`.
- Textos 1 y 2 de `textos.ts`: ya eran los literales firmados; cambia solo su cabecera (localizador de la firma).
- **Lo que una tabla nueva arrastra** (lo cazó la suite): `docs/sql/deriva-prod.sql` regenerado con su generador
  (SCRUM-222/461); `consultoria_solicitudes` en `TABLES` del backup (SCRUM-241); censo de datos personales
  (SCRUM-497/1547): `personas` a `NO_PERSONALES` (tramo de lista cerrada) y `nombre`, `empresa`, `contacto` y
  `texto` a `SIN_DECIDIR` con su pregunta —el plazo de conservación, que decide el fundador (c.23355)—; el
  trinquete pasa de 99 a 103 con su historia, por el mismo camino que SCRUM-1938.
- **Suite completa** (sin banco): 15.592 tests, 7 ✖ → 5 de esta rama (los de arriba), curados y re-corridos en
  verde; SCRUM-351 (entorno, conocido); SCRUM-754b (`fs.watch` mudo), que cae igual en el árbol de SCRUM-2012
  —donde había pasado en su suite— y no toca nada de esta rama: intermitente de la máquina, lo juzga el CI.

## Tramo 3 — borrado a los 12 meses + viñeta de privacidad (rama `scrum-2003b-borrado-y-privacidad`)

**Medido contra:** `origin/main` = `b0cb7aecb0406dccf0b0b409675b6de5db4ccbf4` + la rama `scrum-2003-formulario-consultoria`
(`cc2c8a6fc`), de la que nace: el borrado necesita el modelo.

A9: sin fallo que generalice — los rojos de la suite (formato de esta línea, SCRUM-553 por tres búsquedas de etiqueta con el `>` pegado en el test, SCRUM-1340 por la línea de Skill UI, y SCRUM-337 por el borrado por tiempo) se cazaron antes de empujar; el de 337 lo resuelve S3 en su PR (`scrum-337-alcance-sin-merchant`), no se ha esquivado.

- **Firma:** fundador, panel local, item `privacidad-consultoria`, «firmo-12m-auto», 2026-12-10T18:59:37.455Z
  (c.23360): el párrafo de S0 con «12 meses» y borrado AUTOMÁTICO. Cubre ESTE borrado y ningún otro.
- `src/modules/consultoria/domain/caducidad.ts` · `borrarSolicitudesCaducadas`: borra las filas con `created_at`
  ANTERIOR a ahora menos 12 meses; devuelve solo cuántas. Se cuenta desde `created_at` (no hay «última
  comunicación»): es la fecha más temprana, así que nunca se guarda una fila más de lo prometido.
- `src/core/cron/cron.ts`: job diario a las 4:30 con la anotación de SCRUM-475; al log, solo el número.
- `public/privacidad.html`: la viñeta firmada, literal, al final de la §2, y «Última actualización: 10 de
  diciembre de 2026». En el MISMO PR que el borrado.
- **Test** `tests/scrum2003b-borrado-consultoria.test.mjs`: rojo primero (el módulo no existía); corte exacto
  (2026-12-10T12:00Z → `lt` 2025-12-10T12:00Z); el cron lo monta a diario; el párrafo firmado una vez, literal;
  CONTRA POSTGRES (gateado, declarado en scrum419): de cuatro filas (13 meses, 12 meses y un minuto, 11 meses,
  hoy) quedan las dos últimas. Sin banco 3 ✔ + 1 saltado con motivo; con banco 4/4 ✔.
- **Mutaciones** (declaradas en el test): `lt`→`lte` tumba el caso del corte; el cron sin llamar al borrado
  tumba el del cron.
- **«Si llegamos a trabajar juntos» — DECIDIDO A** por el fundador: panel local, `eventos.log`, item
  `go-push-2003b`, respuesta «go-y-a», 2026-12-10T19:27:12.646Z. No hay marca de trato: la solicitud se borra igual
  a los 12 meses, porque si hay trato los datos pasan a la ficha de cliente.
- **Orden de empuje** (mismo localizador): después de #3619 en main (✔) y del PR de S3 que da a SCRUM-337 la
  excepción estructural «modelo sin merchantId» (`scrum-337-alcance-sin-merchant`); esta rama solo FUSIONA
  `origin/main` y re-corre, sin tocar el guard.
- **Fusión y re-corrida** (medido contra `origin/main` = `85a2403a6f269718aa120fcea3e87924a56ae1ef` · 2026-12-10T20:01:21Z,
  con #3620 dentro): la capa ① de SCRUM-337 sale VERDE sin tocarla (la excepción de S3 reconoce el modelo sin
  merchantId). La capa ② pide declarar el sitio nuevo `caducidad.ts::consultoriaSolicitud.deleteMany#1` en
  `BORRADOS_DECLARADOS`, con la respuesta a su pregunta escrita al lado: borra por tiempo, pero NO al vencer la prueba
  ni por inactividad, y NO datos del profesional. Declararlo es el uso normal de esa capa, no aflojarla (confirmado por
  el orquestador al desbloquear). 337 + 2003b (con banco) + 419: 30/30 ✔, 0 saltados. Las dos mutaciones, otra vez:
  `lt`→`lte` tumba «el corte…» (y además el build: el tipo solo admite `lt`); el cron sin llamar tumba «el cron lo
  monta…». Las dos restauradas y verificadas con `git status`.
