# RUNBOOKS — YaQu

> Derivado de `docs/YAQU_MASTER.md` Parte O (única fuente de verdad). Formato fijo:
> **Síntoma → Dónde mirar → Acción → Qué decir al merchant → Prevención.**
> Si un incidente no encaja en ningún runbook: registrarlo en `docs/BUGS.md` y proponer
> el runbook nuevo como cambio de master.

---

## R1 · WhatsApp no llega

- **Síntoma:** el merchant dice que su cliente no recibió el presupuesto/factura por WhatsApp.
- **Dónde mirar:** logs de Railway (errores `[WhatsApp]`); en F2, `WhatsAppMessage.status`.
- **Acción:** código `131026` → el destinatario no tiene WhatsApp: no reintentar.
  `#132000`/`#132001` → bug de variables o de plantilla: **NO reintentar**, abrir issue en
  `docs/BUGS.md` (el guard J7 debería haberlo impedido). Mientras tanto: botón **Copiar enlace**.
- **Qué decir al merchant:** "Ese número no tiene WhatsApp (o el mensaje no salió). Copia el
  enlace del presupuesto y mándaselo por SMS o llámale."
- **Prevención:** validación J7 de variables antes de llamar a Meta; test
  `tests/whatsappTemplates.test.mjs` en verde antes de cada deploy.

## R2 · Plantilla rechazada o pausada por Meta

- **Síntoma:** los envíos de una plantilla empiezan a fallar; Meta la marca rechazada/pausada.
- **Dónde mirar:** WhatsApp Manager (estado de la plantilla) + logs de Railway.
- **Acción:** activar el fallback manual: mensaje completo prearmado para que el pro lo envíe
  desde su WhatsApp personal. Corregir y re-someter la plantilla en Meta (**acción del
  usuario/fundador**, ver `docs/WHATSAPP_TEMPLATES.md`). **No tocar nombres de plantilla en código.**
- **Qué decir al merchant:** "WhatsApp está revisando nuestra plantilla; mientras tanto te
  preparamos el mensaje para que lo mandes tú con un toque."
- **Prevención:** categoría Utility, cero marketing (J6); cambios de plantilla solo vía spec.

## R3 · Pago cobrado pero webhook perdido

- **Síntoma:** el cliente pagó con tarjeta pero el cobro sigue `pending` y la factura impagada.
- **Dónde mirar:** Dashboard de Stripe → buscar la Checkout Session por importe + fecha.
- **Acción:** si en Stripe está `paid`: marcar manualmente cobro + factura como pagados
  (auditado, `paid_via='card'`, anotar el event id de Stripe en la nota).
- **Qué decir al merchant:** "El pago está confirmado en la pasarela; ya lo hemos reflejado.
  No se cobró dos veces."
- **Prevención:** `scripts/reconcile-stripe.mjs` (F2) + idempotencia por `event.id`.

## R4 · Stripe Connect en estado `restricted`

- **Síntoma:** merchant con Connect activo deja de poder cobrar con tarjeta.
- **Dónde mirar:** webhook `account.updated` / Dashboard Stripe del conectado (`connectStatus`).
- **Acción:** banner "Stripe necesita un dato más" + link al onboarding de Connect; la opción
  tarjeta se desactiva sola y la landing vuelve a transferencia/Bizum. Avisar al merchant.
- **Qué decir al merchant:** "Stripe te pide un dato más para seguir procesando tarjetas
  (2 min). Mientras, tus clientes pueden pagarte por Bizum o transferencia."
- **Prevención:** monitorizar `account.updated`; checklist de readiness en Configuración.

## R5 · Bizum confirmado por error

- **Síntoma:** el pro confirmó "Bizum recibido" sin haberlo recibido.
- **Dónde mirar:** charge (`paid_via='bizum_manual'`) y si la factura asociada fue remitida al SIF.
- **Acción:** factura **NO remitida** al SIF → "Deshacer pago" (acción admin, auditada).
  Factura **remitida** → rectificativa **R1** + nueva factura si procede. **Nunca editar la emitida.**
- **Qué decir al merchant:** "Lo hemos deshecho/rectificado; la numeración queda correcta de
  cara a Hacienda. Confirma solo cuando veas el Bizum en tu banco."
- **Prevención:** doble confirmación en UI ("¿Has recibido X € de Y en tu Bizum?").

## R6 · Transferencia que no llega

- **Síntoma:** cobro por transferencia lleva días en `pending`.
- **Dónde mirar:** nada que arreglar en sistema: `pending` es el estado correcto por diseño.
- **Acción:** los recordatorios 7/14d actúan solos (J6). Botón para reenviar los datos
  (IBAN + referencia) con un toque. **No marcar pagado "por confianza".**
- **Qué decir al merchant:** "El cobro sigue pendiente; le hemos recordado al cliente los
  datos. Márcalo pagado solo cuando lo veas en tu cuenta."
- **Prevención:** referencia única por cobro (`CF-YYYYMMDD-XXXX`) para casarlo en el banco.

## R7 · Falla el sellado local de una factura

> **CORREGIDO 23-sep-2026 (SCRUM-1094, jv-j4):** esta entrada describía un rechazo de la
> AEAT vía una cola `VfSubmission` que nunca se construyó [13-oct-2026, SCRUM-1500h, decisión del fundador en SCRUM-1500 c.18993: eso era cierto el 23-sep-2026; desde el 30-sep-2026 (SCRUM-1296) la tabla existe, la emisión la llena y ningún proceso la vacía (SCRUM-1500d, Jira c.18919); sigue sin haber envío. NO medido: ninguna base de datos (ni si la tabla existe en producción, staging o dev, ni cuántas filas tiene) ni el valor de `SIF_ENABLED` en Railway.] (cero tabla, cero envío, cero
> llamada de red). El máster ya no la publica (Parte L, `docs/YAQU_MASTER.md`) tras
> SCRUM-534n. El guion que había aquí para el merchant se **retira**, no se reescribe: nadie
> ha diseñado qué decirle en esta incidencia, e inventarlo aquí sería regla 39 sin firma.

- **Síntoma:** `Invoice.vfEstado` se queda en `pendiente_de_sellado`; la huella SHA-256 y el
  QR no se pudieron calcular tras la emisión. La factura no produce PDF ni QR hasta
  resellarse.
- **Dónde mirar:** `AuditLog`, acción `sellado_fallido` (ahí queda el motivo). Fuente del
  estado: `src/modules/invoicing/domain/selladoEstado.ts` (máster, Parte L).
- **Acción:** **[FALTA decidir el mecanismo de reintento — hoy no hay ninguno automático,
  medido; no se inventa aquí porque es carril de código, no de este runbook — máster, Parte
  O · R7.]**
- **Qué decir al merchant:** **[FALTA un guion aprobado. No comunicar nada sobre esta
  incidencia hasta que un jefe firme un texto (regla 39).]**
- **Prevención:** **[FALTA — el máster no define ninguna para este fallo; no se inventa
  aquí.]**
- **Esto NO es un rechazo de la AEAT:** la remisión telemática no está construida (S1-D); hoy
  la AEAT no puede rechazar nada (máster, Parte L y Parte O · R7).

## R8 · "Abrir PDF" falla

- **Síntoma:** el botón/enlace de PDF devuelve error o un documento vacío.
- **Dónde mirar:** la ruta on-demand regenera el PDF; si re-falla → log de `pdf.service`.
- **Acción:** reintentar por la ruta on-demand (regenera). Si persiste, issue con el id del
  documento. **Nunca enlazar `pdfUrl` crudo** (siempre la ruta que regenera).
- **Qué decir al merchant:** "Vuelve a abrirlo desde el botón del detalle; se regenera al
  momento. Si sigue fallando ya lo tenemos localizado."
- **Prevención:** QA de PDFs por release (quote firmado, factura, R1 negativa, watermark demo).

## R9 · Email no llega

- **Síntoma:** el cliente/merchant no recibe el email (PDF, confirmación...).
- **Dónde mirar:** dashboard de Resend → estado del envío (bounce/spam/etc.).
- **Acción:** bounce → verificar la dirección y reenviar. Problema de dominio → revisar DNS
  de `yaqu.app` (SPF/DKIM).
- **Qué decir al merchant:** "Revisa que el email del cliente esté bien escrito y mira su
  carpeta de spam; te lo reenviamos ya."
- **Prevención:** dominio verificado en Resend; emails transaccionales únicamente.

## R10 · Anular o rectificar una factura

- **Síntoma:** el merchant pide cambiar/borrar una factura emitida.
- **Dónde mirar:** la factura y su estado de remisión al SIF.
- **Acción:** importe/datos erróneos → **rectificativa R1** (serie propia). Duplicado total →
  **anulación** (post-SIF, con su registro de anulación). **Flujo único, sin ediciones ni
  borrados** (regla 29).
- **Qué decir al merchant:** "Una factura emitida no se puede editar (es lo que exige la
  normativa): hacemos una rectificativa que la corrige y queda todo trazado."
- **Prevención:** UI no ofrece editar/borrar emitidas; solo "Rectificar" / "Anular".

## R11 · El merchant pide sus datos o se da de baja

- **Síntoma:** solicitud RGPD de export o baja.
- **Dónde mirar:** módulo `exports`; Parte S4 del master (plazos y anonimización).
- **Acción:** entregar export en CSVs (+ zip de PDFs en F2) + XML RRSIF (post-SIF). Baja:
  clientes con facturas NO se borran → anonimizar según S4.
- **Qué decir al merchant:** "Te llevas todos tus datos en formatos estándar. Las facturas
  emitidas debemos conservarlas el plazo legal, anonimizando lo demás."
- **Prevención:** exports siempre disponibles (RGPD, incluido en todos los planes).

## R12 · Rollback de flags

- **Síntoma:** una feature recién activada causa un incidente.
- **Dónde mirar:** tabla de flags (Parte P) — cada flag tiene rollback seguro documentado.
- **Acción:** orden fijo: **apagar flag → verificar flujo legacy → comunicar**.
  `WHATSAPP_TEMPLATES_ENABLED` global solo se toca en incidente grave con Meta.
- **Qué decir al merchant:** "Hemos desactivado temporalmente esa función; todo lo demás
  sigue funcionando con normalidad."
- **Prevención:** cambios de flag global = stop condition (OK del fundador) + auditados.

## R13 · "Mi cliente tiene una inspección"

- **Síntoma:** un merchant (o su gestoría) pide documentación para una inspección de Hacienda.
- **Dónde mirar:** módulo exports (XML RRSIF) + facturas PDF + declaración responsable vigente.
- **Acción:** entregar: export XML RRSIF + facturas en PDF + declaración responsable +
  guía de 1 página del pack gestoría (S1-H).
- **Qué decir al merchant:** "Aquí tienes el paquete completo que entiende cualquier gestoría:
  registros oficiales, facturas y nuestra declaración responsable."
- **Prevención:** pack gestoría preparado y versionado por release (S1-E/S1-H).

## R16 · Fijar `INTERNAL_API_SECRET` a mano (más de una réplica)

- **Síntoma:** hay más de una réplica de la API detrás del balanceador — un self-call
  interno (webhooks de pago → `/webhooks/psp`, `invoiceWhatsApp` → `/charges`) podría
  aterrizar en una réplica con un secreto aleatorio distinto (`internalAuth.ts`
  genera uno **por proceso** si la env var no está puesta) y fallar con 404.
- **Dónde mirar:** `src/core/http/internalAuth.ts` — el guard solo exige
  `.length >= 16` **caracteres** si se fija a mano, no entropía real. El fallback
  automático sin la env var sí genera 256 bits reales (`crypto.randomBytes(32)`).
- **Acción:** fijar `INTERNAL_API_SECRET` en Railway (mismo valor en TODAS las
  réplicas) generándolo así, nunca a mano con una frase:
  ```bash
  node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
  ```
  Una frase legible de 16-20 caracteres pasa el check de longitud pero tiene
  muchísima menos entropía que el fallback automático — no la uses.
- **Prevención:** mientras haya una sola réplica, no fijar esta variable — el
  fallback aleatorio por-proceso ya es más fuerte que cualquier valor manual.

## R14 · Disputa de tarjeta (chargeback)

- **Síntoma:** webhook `charge.dispute.created` (Connect; los direct charges caen en la
  cuenta del MERCHANT).
- **Dónde mirar:** Dashboard Stripe de la cuenta conectada + el documento asociado al charge.
- **Acción:** aviso al pro por WA/BO + **paquete de evidencia en 1 clic**: presupuesto firmado,
  evidencia de aceptación (timestamp/IP/user-agent), factura y mensajes de entrega.
- **Qué decir al merchant:** "Tienes la firma digital del cliente y toda la traza: adjuntamos
  el paquete de evidencia a la disputa. Las firmas ganan disputas."
- **Prevención:** firma/aceptación con evidencia SIEMPRE antes de cobrar — y úsese como
  argumento de venta.

## R15 · Pago parcial o sobrepago (V4/V5 — A21.2, nada automático en F1)
**Señal:** al marcar una factura como pagada, el importe recibido NO coincide con el total
(el BO lo pregunta siempre); o el banco muestra un abono distinto al esperado.
1. NO la marques pagada. Al meter el importe real, el BO la deja **pendiente** y anota el
   evento en la ficha del cliente (⚠️ importe distinto — parcial o sobrepago).
2. **Parcial (V4):** habla con el cliente — o llega el resto (la factura sigue pendiente y
   los recordatorios siguen su curso) o pactáis ajustar: rectificativa R1 + factura nueva
   por el importe real (R10). JAMÁS "pagada" sin estar completa: el justificante miente.
3. **Sobrepago (V5):** devuelve la diferencia por el MISMO canal por el que llegó
   (transferencia/Bizum), guarda el resguardo, anota la devolución en las notas del
   cliente y ENTONCES márcala pagada con el importe exacto del total.
4. Entidad Refund automática = F2: no existe a propósito. Todo movimiento de vuelta es
   manual y con resguardo.


---

## R17 · El CI bloquea un merge (y cuándo es legítimo saltárselo)

- **Síntoma:** el check **CI / build + tests (sin gate)** sale en rojo en un PR y GitHub no
  deja pulsar "Merge". El fundador es el único que mergea, así que un CI atascado por causa
  ajena lo deja sin poder entregar NADA — de ahí este runbook.
- **Dónde mirar:** pestaña **Checks** del PR → job `build + tests (sin gate)`. El paso que
  falla ya dice de qué se trata: **`Compilar (tsc)`** = error de compilación;
  **`Tests sin gate`** = un test en rojo; **`npm ci`** = lockfile/registro.

### Primero: clasificar el rojo. Solo hay dos casos.

| | 🔴 **Rojo REAL** (el código está mal) | 🟠 **Rojo AJENO** (la infraestructura está mal) |
|---|---|---|
| **Cómo se ve** | Un assert con su mensaje, un `error TS`, un guard nombrando el fichero que lo rompe | `npm ci` con `ETIMEDOUT`/`ENOTFOUND`/503 del registro, el runner sin arrancar, timeout de 10 min sin salida de tests, incidencia abierta en githubstatus.com |
| **Se reproduce en local** | **SÍ** — `npm ci && npm run build && npm test` falla igual | **NO** — en local pasa entero y en verde |
| **Qué hacer** | **Arreglarlo.** Nunca se salta | Bypass, con las condiciones de abajo |

**La prueba que decide es siempre la misma: correr `npm ci && npm run build && npm test`
en local, sobre la rama del PR.** Si falla, es rojo real, y da igual lo rara que parezca la
causa. Si pasa entero, es rojo ajeno.

### Acción — bypass como admin del repo

Solo si el rojo es **AJENO** y verificado con la prueba de arriba:

1. En el PR, abajo del todo, GitHub ofrece al admin **"Merge without waiting for
   requirements to be met (bypass branch protections)"**. Ese es el escape. No hace falta
   desactivar la protección de rama: **jamás se toca la configuración para desatascar un
   merge** — se apaga para todos y se queda apagada.
2. **Escribe el motivo en el PR antes de mergear**, en un comentario: qué falló, por qué es
   ajeno, y que `npm test` pasa en local. Sin esa línea, dentro de dos semanas nadie sabe si
   aquel bypass fue legítimo.
3. **Vuelve a lanzar el CI después** (Checks → *Re-run all jobs*) cuando la causa externa se
   haya resuelto, para confirmar que `main` está de verdad en verde.

### Qué NO es motivo legítimo de bypass

- **"Es un test que no tiene que ver con mi cambio."** Es exactamente el caso de SCRUM-51 que
  originó todo esto: un guard cazando algo real que venía de otra rama. Que no sea *tuyo* no
  lo hace ajeno — hay que arreglarlo (o pedir que lo arreglen) antes de mergear encima.
- **"Corre con prisa."** El coste de `main` en rojo lo pagan todas las sesiones a la vez, y
  cada merge posterior hereda el fallo.
- **"Ya lo arreglo en el siguiente PR."** El siguiente PR se mergea sobre una `main` rota, y
  a partir de ahí ningún CI vuelve a dar información útil hasta que alguien lo limpie.
- **"El test está mal escrito."** Puede que sí — pero entonces se arregla el test en su PR,
  con su motivo. Saltárselo deja el test malo Y el hueco abierto.

### Qué decir al merchant

Nada: esto es interno, no afecta a producción. Un CI rojo impide desplegar código nuevo;
lo que ya está desplegado sigue funcionando.

### Prevención

- El CI corre también en **push a `main`**, no solo en PR: dos ramas verdes por separado
  pueden dar una `main` roja al mezclarse, y esa es justo la rotura que nadie ve venir.
- Si un guard nuevo va a romper ramas vivas (porque prohíbe algo que ya existe en ellas),
  avísalo al mergearlo — o esas ramas se enterarán al aterrizar, que es tarde.
- Un bypass repetido por la misma causa **no es un bypass: es un CI mal montado**. Dos veces
  seguidas por lo mismo → ticket para arreglarlo, no una tercera.

## R18 · Un cambio de schema no está aplicado hasta estar en las TRES BD (SCRUM-169)

**Síntoma:** tests gateados o `npm run dev` en rojo, o `P2022`, tras un cambio de schema que
"ya se aplicó". Costó 16 tests rojos y un lote entero de diagnóstico para acabar en "faltaba
un `db push`".

**Regla:** una columna nueva / `ALTER` NO está aplicada hasta estar en las TRES bases. El MISMO
mapa y el MISMO criterio están, verbatim, en la cabecera de `docs/MIGRATIONS_PENDING.md`; si
divergen en una palabra, el problema no está resuelto, solo movido. **Desde SCRUM-225 eso lo
comprueba un test** (`tests/scrum225-mapa-tres-bd.test.mjs`): la prosa pedía que coincidieran y
nada lo ataba, que es el mismo defecto que este runbook describe.

**⛔ «¿está aplicada en esa base?» NO se contesta leyendo un documento (SCRUM-225).** Ni éste ni
`MIGRATIONS_PENDING.md`: los dos lo decían a mano, y una lista a mano se desfasa en silencio —
en la dirección cara, «APLICADO» sobre algo que no lo está, el resultado es un 500 en producción
(SCRUM-220). Se le pregunta a la base:

- **`docs/sql/deriva-prod.sql`** — se pega entero en la consola de Postgres de la base que sea
  (Railway → base → Query). `SELECT` de SOLO LECTURA, autocontenido: sin node, sin CLI de Prisma
  y **sin credenciales en ninguna parte**. 0 filas = esa base tiene todo lo que el código nombra.
- **El chequeo de arranque** (`src/core/db/schemaDrift.ts`, SCRUM-222): en producción no arranca
  si falta algo, y dice qué.

**Alcance, para que no se le suponga de más:** ese censo ve **presencia de tabla y columna**, y
nada más. **No ve backfills ni datos, ni índices, tipos, nullability, defaults, claves ajenas o
enums.** Lo que caiga fuera vive en `MIGRATIONS_PENDING.md` marcado **✋ DECLARACIÓN MANUAL, SIN
MECANISMO**, y se cree bajo la palabra de quien lo escribió. No se construye un segundo
comprobador para eso: sería otra herramienta haciendo lo que ya hace una (SCRUM-240).

Un cambio de schema NO está aplicado hasta estar en las TRES bases:

```
1. acela.proxy.rlwy.net / railway          — STAGING. Protegida por el máster: no se toca
                                             sin que el fundador lo sepa.
2. acela.proxy.rlwy.net / yaqu_dev_javier  — DESARROLLO. El fundador dijo que NO requiere su
                                             GO para aplicarle schema.
3. autorack.proxy.rlwy.net                 — PRODUCCIÓN.
```

> ### 🔒 INTERINO desde el 4-sep-2026 · STAGING ESTÁ CONTAMINADA COMO SUJETO DE MEDIDA
>
> **Decisión del fundador (SCRUM-668). No es una sospecha: es una declaración de estado.**
>
> `DATABASE_URL_TESTS` en los carriles `b1`, `b2` y `b3` apunta a `acela/railway`, que **es la
> misma base que `DATABASE_URL_STAGING`**. O sea: la suite gateada ESCRIBE en la base que
> también se usa para medir. Y son 61 ficheros de test los que están gateados por esa clave,
> con `_merchant-fixture.mjs` creando un merchant y barriéndolo sobre 23 modelos por pasada.
>
> **Consecuencia operativa, y es lo único que hay que recordar:**
>
> * **Una cifra sacada de `acela/railway` NO vale como medición.** Filas, totales, huecos,
>   duplicados, «no hay ninguno»: nada de eso distingue el estado real del sedimento de una
>   tanda. Una base que es a la vez el sujeto de la medida y el vertedero de los tests no da
>   resultados: da coincidencias.
> * **Sirve igual para lo de siempre**: correr la suite gateada, probar una pantalla, un
>   `db push` de ensayo. Lo que se retira es su valor como FUENTE DE UN NÚMERO.
> * **Si necesitas medir de verdad**, mide contra producción en sólo-lectura (`autorack`, y
>   di en el informe que era producción) o levanta una base propia.
>
> **No se relaja nada para esto.** `assertSafeStagingUrl` es una allowlist de host y es
> fail-closed: sigue igual. Esto no cambia ni una variable de entorno — sólo dice qué valor
> tiene el dato que sale de ahí.
>
> **Se levanta cuando** cada carril tenga su base de pruebas propia (`yaqu_tests_b1|b2|b3`), que
> es el objetivo acordado y necesita infraestructura: **espera a Javier**. Se descartó mandar
> los cuatro carriles a `yaqu_dev_javier`: cuatro sesiones escribiendo en la misma base es
> cambiar un problema por otro.
>
> ⚠️ Y lo que **no** se sabe, dicho como resultado y no como tranquilidad: **no está medido si
> alguna cifra de staging ya publicada salió contaminada.** No se ha barrido quién midió qué
> contra `acela/railway` ni cuándo. Un «no» sin medir no habría sido un resultado.

> ### 📌 QUÉ BASE TOCA CADA WORKTREE — MAPA MEDIDO el 6-ago-2026
>
> **Método:** censo de `.env*` en los cuatro árboles, imprimiendo `clave → host/base` con
> `describirBD` (nunca el valor). Es una FOTO fechada, no una verdad permanente: si alguien
> cambia una clave en Railway, esta tabla envejece sin que nadie la toque. Re-medir antes de usarla.
>
> **ESTADO ACTUAL — tras SCRUM-383 (6-ago-2026).** Los cuatro árboles llevan las TRES claves, con
> el mismo host y las mismas credenciales; solo cambia el nombre de la base:
>
> | Clave | `cobroflash-backend` | `cobroflash-b1` · `b2` · `b3` |
> | --- | --- | --- |
> | `DATABASE_URL_STAGING` | `acela…/railway` | `acela…/railway` |
> | `DATABASE_URL_DEV` | `acela…/yaqu_dev_javier` | `acela…/yaqu_dev_javier` |
> | `DATABASE_URL_TESTS` | `acela…/yaqu_dev_javier` | `acela…/railway` |
>
> `DATABASE_URL_TESTS` es **la base de pruebas DE ESE CARRIL**, y es la que leen los seis
> consumidores de la tanda. Que difiera por worktree **no es un defecto**: el reparto por carril
> es DELIBERADO (23-jul-2026), para aislar los carriles. Lo que se arregló es el NOMBRE.
>
> **Y por eso hay DOS turnos de staging, no uno.** El marcador del turno vive DENTRO de la base
> (`current_database()` + comentario de schema), así que el turno del árbol principal está en
> `yaqu_dev_javier` y el que comparten b1/b2/b3 está en `railway`. Nadie compite con nadie por un
> turno ajeno, y no es casualidad: es la consecuencia de que cada carril pruebe en su base.
>
> **REGISTRO — lo que se midió el 6-ago-2026 ANTES de SCRUM-383** (se conserva: es la prueba de
> por qué se hizo el ticket, no una descripción del presente):
>
> | Worktree | Clave | Base real | Cuál es |
> | --- | --- | --- | --- |
> | `cobroflash-backend` | `DATABASE_URL_STAGING` | `acela…/yaqu_dev_javier` | **DEV** |
> | `cobroflash-b1` | `DATABASE_URL_STAGING` | `acela…/railway` | **STAGING** |
> | `cobroflash-b2` | `DATABASE_URL_STAGING` | `acela…/railway` | **STAGING** |
> | `cobroflash-b3` | `DATABASE_URL_STAGING` | `acela…/railway` | **STAGING** |
>
> 🔴 **Una misma clave significaba DOS bases distintas según el directorio**, y ningún comando lo
> recordaba. Ninguna apuntaba a producción (`autorack`). SCRUM-383 no movió a nadie de base: dio
> nombre propio a cada destino, para que el nombre dejara de mentir.
>
> ⚠️ Antes de eso, aquí ponía que staging era «la base del worktree `cobroflash-b2`» y dev la «de
> `cobroflash-b1`». **Medido: era falso.** `b1` tiene STAGING, y quien tiene DEV es el worktree
> PRINCIPAL, que ni se mencionaba. Se corrigió el 6-ago-2026; la afirmación anterior no llevaba
> fecha ni método, que es justo por lo que pudo envejecer sin que nadie lo notara.
>
> **Lo vigila `tests/scrum383-clave-vs-destino.test.mjs`**: compara lo que la clave PROMETE con el
> destino REAL y aborta antes de cualquier operación de esquema. Para comprobarlo en un árbol:
> `node scripts/comprobar-claves-bd.mjs` — y hay que correrlo EN LOS CUATRO, porque «según la
> carpeta» era precisamente la dimensión del fallo.

⚠️ Las dos primeras viven en el MISMO servidor (`acela`) y son bases DISTINTAS. Ninguna es
"local". Por eso pueden divergir de esquema sin que nada avise: `scripts/_db-guard.mjs` valida
el HOSTNAME, no la base, y el marcador `YAQU_STAGING` está en las dos. Las salvaguardas
garantizan "NO es producción", no "es la base que crees" — y eso es exactamente lo que produjo
los 16 rojos crípticos de SCRUM-160.

Fuente de los hostnames: `scripts/_db-guard.mjs` (`PROD_HOST` / `STAGING_HOST`), único sitio que
los define en el árbol.

**El TURNO de una de esas bases (SCRUM-188).** Que dos sesiones no la usen a la vez ya no
depende de que nos acordemos: `npm run test:staging:gated` **toma el turno** al arrancar, lo
escribe en el propio marcador de la base (`YAQU_STAGING lock:<dueño>@<ISO>`) y lo suelta al
acabar. Si lo encuentra tomado **no arranca** (exit 5) y dice quién lo tiene y desde cuándo.
Caduca solo (el runner se compromete a dar señales antes del límite del hijo en curso + 10 min: en el bloque QA, 102 min desde SCRUM-1890), así que una sesión muerta no bloquea a nadie para siempre; un árbol anterior a SCRUM-1890 (`HEAVY_MS` a 45 min) necesita `GATED_CHILD_TIMEOUT_MS` para una tanda real de ~1.850 ficheros (el 30-nov-2026 se lanzó con `10800000`: dato medido, no recomendación). Para liberarlo a mano
—**solo si sabes que la otra sesión está muerta**—:
`DATABASE_URL="<url de esa base>" node scripts/marcar-staging.mjs`. Detalle en
`docs/QA/SUITE_REGRESION.md` § «El TURNO de staging».

**CONSULTAR y TOMAR el turno sin lanzar una tanda (SCRUM-232).** Hasta aquí solo estaba escrito
cómo LIBERARLO: tomarlo lo hacía únicamente el runner gateado, así que sostenerlo durante
cualquier otra operación contra staging —un `npm install` en el árbol compartido, una semilla,
una conciliación— obligaba a improvisar un script cada vez. Ya no:

```bash
npm run turno:estado     # quién lo tiene, QUÉ está corriendo y cuánto le queda. Solo lectura.
npm run turno:tomar      # lo toma para lo que vayas a hacer (--ref <rama> --minutos <N>)
npm run turno:soltar     # lo suelta (recuerda tu marca; --marca "<marca>" si se perdió la nota)
```

`turno:estado` es el que evita la conducta peligrosa: quien llega y lo ve ocupado puede **saber
si le compensa esperar** en vez de elegir entre esperar a ciegas o romper el lock. Desde
SCRUM-232 el rechazo del runner dice también qué está corriendo y cuánto le queda de verdad —
que **no es el TTL**: el TTL dice cuándo caduca el turno (1h 10min), no cuánto tarda la tanda
(~27 min). Si la otra sesión corre código anterior a SCRUM-232, sale «NO CONSTA» y el mensaje
degrada al de siempre.

> Estos comandos leen `DATABASE_URL_TESTS` del `.env` **de su propio árbol** (SCRUM-383).
>
> ⚠️ **CORREGIDO el 6-ago-2026.** Aquí ponía que `.env` «solo existe en el checkout principal, no
> en los worktrees», y **medido: es falso** — los CUATRO tienen su `.env` (`b1`/`b2`/`b3` con seis
> claves cada uno). La instrucción que seguía —ejecutarlos con el cwd del principal— era además
> **activamente dañina**: el turno se toma sobre la base a la que apunte la clave del árbol desde
> el que corres, así que hacerlo desde el principal tomaba el turno de `yaqu_dev_javier` cuando lo
> que querías sostener era `railway`. Cada carril corre sus comandos **desde su propio árbol**.
>
> Para ver a qué base apunta cada clave aquí: `node scripts/comprobar-claves-bd.mjs`. Nunca pases
> la URL por línea de órdenes (regla 9).

**Ninguno de los tres rompe un lock ajeno**, a propósito: para eso está `marcar-staging.mjs`, y
solo sabiendo que la otra sesión está muerta.

> **Si MATAS la tanda, el turno se queda TOMADO (SCRUM-207, 29-jul-2026).** Lo suelta al
> *acabar*, no al morir: un `kill` se salta ese paso. Síntoma: la siguiente tanda no arranca
> (exit 5) y nombra a un dueño que ya no existe. Se comprueba leyendo el marcador
> (`shobj_description(oid,'pg_database')` → `YAQU_STAGING lock:…`) y se suelta con
> `marcar-staging.mjs`, que lo reescribe limpio. O se espera a que venza: hasta 102 min si murió en el bloque QA (SCRUM-1890). **No es un fallo
> del lock:** caducar solo es justo lo que impide que una sesión muerta bloquee al equipo.
>
> **CÓMO SABER SI SIGUE VIVA, que es de donde salió todo lo anterior.** Dos trampas, y las dos
> hacen que una tanda SANA parezca colgada:
>
> · **`| tail` no muestra nada hasta el final.** `tail` buferea la tubería entera, así que
>   ~11 min de silencio son indistinguibles de un cuelgue. **Escribe a fichero y lee el
>   fichero:** `npm run test:staging > /tmp/tanda.log 2>&1`, y sigues con `tail -f`.
>
> · **`ps -ef` en Git Bash NO VE los procesos de la tanda.** Solo muestra su propio árbol de
>   sesión, así que da 0 procesos mientras el runner y sus hijos corren tan tranquilos. Es la
>   trampa peor de las dos, porque la respuesta parece un dato objetivo. **Míralo con lo que sí
>   ve todo Windows:**
>   `powershell -c "Get-CimInstance Win32_Process -Filter \"Name='node.exe'\" | ft ProcessId,CommandLine"`
>   o `tasklist //FI "PID eq <pid>"`. El PID del runner es además el dueño del turno
>   (`lock:<host>.<pid>@…`): si ese PID vive, la tanda vive y **el turno no se toca**.
>
> Aprendido ejecutando, y en este orden: se leyó mal el silencio del `tail`, se confirmó el
> «cuelgue» con un `ps -ef` que era ciego, se mató una tanda que iba perfectamente — y ese
> `kill` fue lo que dejó el turno tomado. Los tres párrafos de este aviso son **el mismo
> incidente**, y el error de fondo no fue esperar poco: fue tratar «no veo nada» como «no hay
> nada».

Nomenclatura fijada por carril B el 27-jul-2026 con la regla de desempate del fundador. El
criterio para asignar el papel ha sido la AUTORIZACIÓN, no la ubicación ni el uso: las dos
primeras están en el mismo servidor y las dos las ejercitan tandas gateadas; lo que las
distingue es quién puede tocarlas. Se descarta llamar a `yaqu_dev_javier` "segunda BD de
staging" (SCRUM-84) porque implicaría el régimen de `railway` y no lo tiene. Si el fundador lo
ve de otra forma, es una línea.

**EL DIFF PUEDE PEDIR UN `DROP`, Y ENTONCES EL QUE VA ATRASADO ERES TÚ (SCRUM-207, 29-jul-2026).**
`migrate diff` compara la BD contra **tu** `schema.prisma`, no contra `main`. Si tu árbol es
viejo y la BD ya tiene el cambio, el preview propone **borrarlo** — y `db push` **no pide
`--accept-data-loss` para tirar un índice**, así que ahí el guard no te frena. Antes de aplicar
nada: `git pull` y repetir el preview. **Un `DROP` inesperado en un preview casi nunca significa
«sobra en la BD»; significa «falta en mi árbol».**

> **Medido el día que apareció:** el índice `audit_log_merchant_id_entity_type_entity_id_idx` se
> aplicó a staging **antes** de que su PR se mergeara, así que durante esa ventana la BD iba por
> DELANTE de todos los árboles. Censo de entonces: **78 de 79 worktrees** no lo declaraban —
> incluido el checkout principal, 15 commits por detrás— y cualquiera de ellos veía
> `DROP INDEX` en su preview. **La ventana la abre aplicar schema a una BD compartida mientras
> la declaración vive solo en una rama sin mergear:** mergea primero, o dilo en voz alta.
>
> ⚠️ **Y al censar, mira DENTRO del bloque `model`.** El primer censo dio los 79 en verde y era
> falso: `@@index([merchantId, entityType, entityId])` existe **también en `Attachment`**, así que
> un grep sobre el fichero casa siempre. Mismo patrón que la trampa de autorreferencia — el
> literal que buscas vive en otro sitio del mismo fichero.

**Prevención:** cada entrada de `docs/MIGRATIONS_PENDING.md` lleva las tres como checkbox; una
sin marcar = migración NO aplicada.

---

## R19 · Desplegué un arreglo del front y al profesional le sigue saliendo el viejo (SCRUM-231)

**Síntoma:** el deploy está en `main` y en Railway, pero un usuario con la pestaña abierta —o que
vuelve al rato— sigue ejecutando el JS anterior. Sin ninguna señal de que eso esté pasando.

**Dónde mirar, y en este orden.** La causa tiene DOS capas y mirar solo una lleva a conclusiones
falsas:

1. **La caché HTTP del navegador**, que es la que mordía. Se comprueba **comparando el MISMO
   fichero por los dos caminos** — no vale mirar solo el dominio, porque eso no distingue quién
   pone la cabecera:
   ```bash
   curl -sSI https://cobroflash-backend-production.up.railway.app/dashboard/js/api.js | grep -i cache-control   # ORIGEN
   curl -sSI https://yaqu.app/dashboard/js/api.js | grep -i cache-control                                        # con Cloudflare
   ```
   **Los dos deben decir `public, max-age=0`.** Si el segundo dice otra cosa, **Cloudflare está
   pisando al origen**: Caching → Configuration → Browser Cache TTL tiene que estar en «Respect
   Existing Headers» (su default son 4 h = 14400 s, que fue el valor observado en SCRUM-231).
   Política completa: `docs/CACHE_POLICY.md`.
2. **El service worker** (`public/sw.js`). Desde SCRUM-224 es network-first, así que ya no es la
   causa por sí solo. Ojo: su `fetch` usa el modo de caché por defecto, o sea que **consulta la
   caché HTTP** — con una cabecera larga en (1), el network-first ni se ejercita.

**Acción:** si (1) está mal, es un cambio de panel de Cloudflare → **acción del fundador**, no se
arregla desde el repo. Verificar DESPUÉS con los dos `curl`: el clic no es la evidencia.

**Qué decir al merchant:** "Cierra y vuelve a abrir la pestaña; ya lo tienes actualizado." Y si
hay prisa de verdad: recargar con Ctrl+F5.

**Prevención:** `docs/CACHE_POLICY.md` deja la política **en el repo** — el problema de SCRUM-231
no fue el valor, fue que vivía en un panel que nadie ve desde el código. La solución de fondo es
fingerprint por contenido en el nombre del fichero (**SCRUM-274**), que permite cachear un año
sin este riesgo.

## R28 · Restaurar la base de datos desde un backup lógico

> **PROBADO de principio a fin el 10-ago-2026** contra una base desechable: volcar → vaciar →
> restaurar → comparar → emitir. Evidencia pegada en `docs/evidencias/scrum242-restauracion.md`.
>
> La prueba **encontró dos fallos que hacían el backup lógico irrestaurable** (tipos y orden de
> inserción), y los dos están corregidos en `scripts/backup-restore.mjs`. Ninguno se veía leyendo el
> código.
>
> Lo que la prueba **no** cubre está dicho al final de la evidencia: el volumen (fueron 5 filas), y
> que hoy **nadie dispara el volcado**.

**Cuándo:** se ha perdido la base y hay un fichero `yaqu-AAAAMMDD.logical.gz.enc`.

**Formato:** el **lógico** (JSON), que es el que se produce en Railway porque su imagen de Node no
trae `pg_dump`. Si tu fichero es `.pgdump.` en vez de `.logical.`, esto **no** es tu procedimiento:
usa `pg_restore` con el fichero descifrado.

**Necesitas:** el fichero `.enc`, la `BACKUP_ENCRYPTION_KEY` **con la que se cifró** (sin ella no
hay restauración posible: el cifrado es AES-256-GCM), y una base de destino **vacía y con el schema
ya aplicado**.

### 1 · Comprobar que el backup está íntegro ANTES de tocar nada

```
BACKUP_DIR=<carpeta del fichero> BACKUP_ENCRYPTION_KEY=<la clave>   node scripts/backup-dump.mjs --restore-test
```

Descifra, valida el tag GCM (integridad criptográfica) y compara los conteos contra la base
**viva**. Si la base está caída, este paso fallará al comparar conteos: eso es esperado, y lo que
importa es que **llegue a descifrar**. Si falla al descifrar, la clave no es la correcta o el
fichero está corrupto — **para aquí**.

### 2 · Preparar el destino

El schema se aplica **desde el repo**, no desde el backup: el volcado lógico lleva **filas, no
estructura**.

```
DATABASE_URL=<destino> npx prisma db push
```

### 3 · Escribir las filas de vuelta

```
BACKUP_ENCRYPTION_KEY=<la clave> node scripts/backup-restore.mjs <fichero.logical.gz.enc>
```

`scripts/backup-restore.mjs` descifra, inserta **padres antes que hijos** —orden topológico derivado
del schema, no una lista a mano— y repone las secuencias del paso 4. Existe desde la prueba de
SCRUM-242: antes de ella, este paso **no tenía código** y la restauración del formato lógico era una
promesa escrita en una cabecera.

⚠️ **El destino tiene que estar VACÍO, y el script lo comprueba antes de escribir.** La
restauración **no es transaccional**: si falla a mitad, la base queda a medias y el reintento muere
con `Key (id)=(1) already exists`, que despista. Si te pasa: vacía y vuelve al paso 2.

Tres cosas que se descubrieron ejecutándolo, por si vuelven a aparecer:

- **Los tipos.** JSON no tiene fechas ni decimales; sin castear, Postgres rechaza el INSERT
  («column … is of type timestamp … but expression is of type text»). Los casts se derivan del DMMF.
- **El orden NO es `ORDEN_BORRADO_MERCHANT` invertido.** Esa lista enumera los *hijos* de un
  merchant: `merchants` no está en ella y acaba insertándose después de `customers`, que lo
  referencia.
- **Los ficheros.** `attachments.data` es `bytea`: las **fotos de los trabajos viven dentro de
  Postgres**. Sin decodificarlas al insertar: «column "data" is of type bytea but expression is of
  type jsonb», y se recuperaba todo **menos los ficheros de los clientes**. Desde `yaqu-logical-v2`
  viajan en **base64** (ver §6, el techo); el códec lo comparten volcado y restauración en
  `scripts/_backup-codec.mjs`, y la restauración sigue leyendo los ficheros `v1`.

### 4 · Reponer las secuencias — SIN ESTO LA BASE QUEDA ROTA

Lo hace el script del paso 3, pero conviene saber por qué está ahí. El volcado hace
`SELECT * FROM <tabla>`: trae los **ids**, pero **no el estado de las secuencias**. Los **24**
modelos con `@default(autoincrement())` quedarían con su contador en 1, así que **el siguiente
INSERT chocaría con una fila restaurada**.

Para cada tabla con id autoincremental:

```
SELECT setval(pg_get_serial_sequence('"<tabla>"', 'id'), COALESCE((SELECT MAX(id) FROM "<tabla>"), 1));
```

Esto **está medido**, no razonado: en la prueba, dejando la secuencia en 1 el siguiente INSERT
devolvió `Unique constraint failed on the fields: (id)`.

**En facturas esto no es un inconveniente, es un incidente:** un número de factura repetido no se
arregla borrando (regla 29).

### 5 · Comparar — qué se compara, que es lo que decide si la restauración vale

Conteos por tabla es el **mínimo**, y no basta: una restauración con el número correcto de filas y
el contenido mal es el peor verde del proyecto. Lo que se comprobó, en orden de lo que duele:

1. **Conteos** por tabla.
2. **Claves**: los ids restaurados son los mismos, no unos nuevos equivalentes.
3. **Sumas de importes**: el dinero cuadra al céntimo.
4. **La cadena de huellas VeriFactu**: el `vfPrevHash` de cada factura == el `vfHash` de la
   anterior. Una cadena rota no se ve en ningún conteo y no se puede recomponer después.
5. **Que la base pueda seguir emitiendo**: un INSERT sin id explícito que no choque (paso 4).
6. **Los ficheros, byte a byte.** `sha256` de `attachments.data` antes y después. Un adjunto con el
   tamaño correcto y los bytes mal no se nota hasta que alguien abre la foto.

Y una sexta que se olvida: **comprobar que el comparador sabe ver una diferencia**. En la prueba se
mutó un importe del censo restaurado y se verificó que la comparación lo detectaba. Si no, «los dos
censos coinciden» y «el comparador no compara nada» son el mismo verde.

### 6 · EL TECHO: hasta cuántas fotos aguanta este formato

**El volcado lógico no crece indefinidamente, y conviene saber dónde para antes de necesitarlo.**
Todo el volcado acaba en **un único `JSON.stringify`**, así que el límite no es el disco ni la RAM:
es `MAX_STRING_LENGTH` de V8 — **536.870.888** caracteres en Node 24. Y `attachments.data` es
`bytea`: **las fotos de los trabajos viven dentro de Postgres** (MEDIA-1, fallback sin R2).

| formato | caracteres por byte de fichero | techo | a 5 MB/foto | a 2 MB/foto |
|---|---|---|---|---|
| `yaqu-logical-v1` (objeto de índices) | 12,4–13,4× *(crecía con el tamaño)* | ~41 MB | **8 fotos** | 20 |
| **`yaqu-logical-v2` (base64)** | **1,333×** *(constante)* | **~384 MB** | **76 fotos** | **191** |

⚠️ **Al pasarse NO se degrada: `JSON.stringify` LANZA**, y con el fail-closed de SCRUM-241 **no se
escribe fichero**. O sea: el día que se sube la foto que sobra, se deja de tener backup **del todo**.
Si además el disparador solo escribe en un log, nadie se entera.

**El tope no ha desaparecido, se ha movido**, y 76 fotos siguen siendo pocas para un año de trabajo.
Cuando se acerque, las salidas son `pg_dump` (formato físico, sin este límite) o sacar los ficheros
de Postgres a R2. Lo vigila con número `tests/scrum242-backup-codec.test.mjs`: si alguien cambia el
códec y el factor sube, sale rojo antes de que el techo se desplome en silencio.

### Los tests de `LIBRO_PG_URL` — el banco DESECHABLE (SCRUM-419 / SCRUM-456)

**No son los de staging.** Los gateados por `QA_DB_TEST` usan la base de staging y van por
`npm run test:staging:gated` (arriba). Éstos son otros **7**, y piden un Postgres **de usar y
tirar**: crean y **borran** filas, y prueban tenencia contra el motor real.

> 🔴 **Sus guards exigen `127.0.0.1`/`localhost` y una base terminada en `_test`, y no se
> relajan.** No es burocracia: `exigirBancoDesechable` es lo único que impide que una tanda que
> BORRA se ejecute contra algo que importe. Lo que se arregla es saber montar el banco, no el guard.

CI ya lo hace en cada PR (`ci.yml`, servicio `postgres:16-alpine`). En local, la misma receta:

```bash
# 1) un Postgres desechable en loopback (cualquier vía: contenedor, instalación local…)
# 2) la base, con el nombre que los guards exigen
psql "postgresql://postgres@127.0.0.1:55432/postgres" -c 'CREATE DATABASE yaqu_libro_test'
# 3) el esquema. `migrate diff --from-empty` NO toca ninguna base: escribe el DDL a un fichero.
#    Se evita `db push` a propósito: es el mecanismo reservado a las bases del proyecto (regla 3).
npx prisma migrate diff --from-empty --to-schema-datamodel prisma/schema.prisma --script > /tmp/esquema.sql
psql "postgresql://postgres@127.0.0.1:55432/yaqu_libro_test" -q -f /tmp/esquema.sql
# 4) la tanda, con la variable puesta
LIBRO_PG_URL="postgresql://postgres@127.0.0.1:55432/yaqu_libro_test" npm test
```

**Cómo saber qué NO se ha ejecutado.** `npm test` termina en «0 fallos» tanto si un test pasó como
si saltó, y el reporter por defecto (`spec`) **no imprime el motivo del salto**. Por eso nadie vio
durante meses que 67 tests se apagaban en silencio. Para verlos:

```bash
rm -f "${TMPDIR:-/tmp}/yaqu-tanda.tap"
node --test --test-force-exit --test-reporter=spec --test-reporter-destination=stdout \
     --test-reporter=tap --test-reporter-destination="${TMPDIR:-/tmp}/yaqu-tanda.tap" 'tests/*.test.mjs'
grep "# SKIP" "${TMPDIR:-/tmp}/yaqu-tanda.tap"
```

> ⚠️ **SCRUM-1245 · el patrón va ENTRE COMILLAS SIMPLES.** Sin ellas lo expande bash, y con ~1.060
> ficheros la lista desborda la línea de órdenes de Windows (`Argument list too long`): **node no
> arranca**, y el `grep` lee el TAP de la tanda ANTERIOR y sale `0` aunque haya un test en rojo.
> Entre comillas lo expande node. El `rm -f` de antes es para que un node que no arrancó no deje a
> la vista el TAP viejo. El arreglo ya estaba escrito en `docs/equipo/trampas-del-entorno.md` §7.

> ⚠️ **SCRUM-850 · el TAP va a fichero y se lee en un SEGUNDO comando, nunca por tubería.** Aquí
> ponía `… tests/*.test.mjs | grep "# SKIP"`, y en una tubería el código de salida es el del
> **último** tramo: con esa forma, **una tanda en rojo salía `0`**. El fichero va fuera del árbol
> porque un temporal dentro del repo es el rojo intermitente que midió SCRUM-824.

Todo salto **declara su motivo** y el comando que lo arregla; que siga siendo así lo vigila
`tests/scrum419-ci-declara-lo-que-no-corre.test.mjs`, que corre **sin gate** — el guard que vigila a
los gateados no puede estar gateado él mismo.

---

## R20 · Lanzar el CLI de Prisma desde un script (y por qué `node_modules/.bin/prisma` no vale)

**Síntoma.** Un script propio lanza Prisma con `execFileSync`/`spawnSync` apuntando a
`node_modules/.bin/prisma` y **falla siempre en Windows**, con un error que no habla de Prisma:
`spawnSync ... ENOENT`, o una salida vacía y un código distinto de 0. El mismo comando escrito a
mano en la terminal funciona, así que se lee como «Prisma no puede generar» — y eso es otra cosa.

**Dónde mirar.** `ls node_modules/.bin/prisma*` → hay **tres** ficheros: `prisma` (script sh),
`prisma.cmd` y `prisma.ps1`. Ninguno es un ejecutable: son **lanzadores de shell** que npm crea.
`execFileSync` ejecuta un binario, no los interpreta.

**Acción — la forma correcta, y es la que la casa ya usa en tres sitios:**

```js
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';

const requireDelRepo = createRequire(path.join(RAIZ, 'x.js'));
const PRISMA_JS = requireDelRepo.resolve('prisma/build/index.js');   // el JS, no el lanzador
const r = spawnSync(process.execPath, [PRISMA_JS, 'generate'], { cwd: RAIZ, encoding: 'utf8' });
```

Se lanza **`process.execPath`** (el node que ya está corriendo) con el JS como primer argumento.
Funciona igual en Windows, Linux y en el runner del CI, y no depende de `PATH` ni de `npx` —que
además se baja otro CLI de la red en silencio si el local falta (incidente del 5-ago-2026).

Precedentes en el árbol: `scripts/aplicar-sql-dev.mjs`, `scripts/preflight-schema-drift.mjs`,
`scripts/_prisma-sync.mjs` y `scripts/preview-migracion.mjs` ya lo hacen así.

**⚠️ Y una trampa aparte, del mismo día:** Prisma **infiere la raíz del proyecto desde la ruta que
se le pasa en `--schema`**. Con un schema de usar y tirar fuera del repo, infiere el directorio de
ese fichero, no encuentra `package.json`, se lanza a un `npm i prisma` y muere. Un schema temporal
va **dentro de `prisma/`**, y se borra al terminar.

**🔴 Y el guard SÍ mira esta forma, desde SCRUM-744.** Hasta entonces no: el hook sólo reconocía
`prisma db push` tecleado con espacios y a menos de 40 caracteres del nombre, así que la
invocación correcta de aquí arriba —con los verbos en un array— **pasaba sin saltar**, `db push`
y `--force-reset` incluidos. Escribirla bien nunca fue un rodeo de la barrera, pero durante unas
horas lo pareció. Ahora el guard mira **qué hace** el comando, no cómo está escrito.

**Qué decir al merchant.** Nada: es de herramienta interna, no llega a producción.

**Prevención.** Medido el 4-sep-2026 (SCRUM-733/742). El censo
`npm run censo:internos-prisma` enumera quién lanza el CLI y quién sólo nombra su ruta, para que
un cambio del punto de entrada se pueda evaluar con la lista delante.

---

## R21 · Antes del go comercial (medios de pago) — SCRUM-568

**La condición, firmada por el fundador en SCRUM-564 (20-ago-2026):** antes del go comercial, o los
medios de pago están encendidos, o estos nueve textos publicados cambian. La decisión no se
documenta con una nota en la landing (regla 30: nada nuevo sin pasar por el master) — se comprueba
sola, y este runbook es el disparador humano: el mecanismo (`scripts/_afirmaciones-publicadas.mjs`)
no avisa por su cuenta, alguien tiene que correrlo el día del go.

**1 · Correr la línea de estado** (segundos, no compila ni toca la base):

    npm run antes-del-go

Imprime `de las 9 afirmaciones condicionadas a un flag, M son alcanzables hoy` y la lista de flags
(`PAYMENTS_CONNECT_ENABLED`, `BIZUM_MANUAL_ENABLED`). Hoy da **0 de 9**: con los dos flags apagados,
un merchant nuevo sólo tiene transferencia, y los nueve textos publicados nombran tarjeta y Bizum
además.

**2 · Comprobar SIF-1 8/8** en `docs/YAQU_MASTER.md`, Parte U (sprint registry) — regla 17/24/26:
cero claims fiscales hasta que SIF-1 esté completo.

**3 · Leer el veredicto:**

- Si `M` = 9 (las nueve alcanzables): los flags ya están encendidos para el merchant real, los
  textos publicados ya son ciertos. Nada que hacer aquí.
- Si `M` < 9: **no se lanza comercialmente en España con esos textos tal cual.** O se encienden los
  flags que faltan (`PAYMENTS_CONNECT_ENABLED`/`BIZUM_MANUAL_ENABLED`, decisión del fundador — reglas
  18/23), o se cambian los textos afectados (propuesta de cambio de master primero, nunca directo:
  regla 30).

**Qué decir al merchant.** Nada: esto es un paso de preparación interno, no llega a producción por
sí mismo.

**Prevención.** El mecanismo entero (anclas, alcanzabilidad, la línea de estado) está verificado por
`tests/scrum568-promesa-con-mecanismo.test.mjs` — 12 casos, incluido que el veredicto cambia SOLO al
encender los flags, sin tocar ningún fichero. Si `npm run antes-del-go` y ese test discrepan, gana
el test: el script es sólo la puerta para correrlo a mano.

---

## R22 · Producción congelada (el arranque no llega a escuchar) — deriva de schema sin aplicar (SCRUM-1122)

**Síntoma:** `yaqu.app` sirve la versión de siempre pese a que `main` sigue recibiendo merges;
`/version` no se mueve tras uno o varios deploys. El `vigía` (`.github/workflows/vigia-despliegue.yml`,
cron cada 2h) pasa a `FAILURE` y **la lectura no se mueve entre dos comprobaciones seguidas** — Railway
nunca ve la caída (el proceso viejo sigue vivo), así que no hay alerta de infraestructura, solo el
vigía. Medido el 25-sep-2026: 193h congelada, sin que nada más lo señalara.

**Causa:** `src/core/db/schemaDrift.ts` (`assertSchemaSinDeriva`, invocado en `src/index.ts`, SCRUM-222)
aborta el arranque en `NODE_ENV=production` si el DMMF de Prisma nombra una tabla o columna que la base
todavía no tiene. Un PR con un `ALTER`/`CREATE TABLE` **declarado en `schema.prisma` pero pendiente de
aplicar en producción** (ver R18: un cambio de schema no está aplicado hasta estar en las TRES BD) hace
que cada deploy siguiente muera igual en el arranque, sin llegar a escuchar el puerto.

**Los 4 pasos:**

1. **Confirmar el síntoma.** `GET https://yaqu.app/version` contra `git rev-parse origin/main`: si
   difieren y `vigía` está en `FAILURE`, es candidato. Dispararlo a mano para no esperar al cron:
   `gh workflow run vigia-despliegue.yml`.
2. **Mirar `[schema] DERIVA` en los Deploy Logs de Railway.** El log de arranque en producción imprime
   qué tabla o columna falta — eso apunta directo al PR/ticket que la declaró sin aplicar el ALTER.
   Confirmación de solo lectura sin entrar a Railway: pegar `docs/sql/deriva-prod.sql` en la consola de
   Postgres de la base que sea (0 filas = esa base tiene todo lo que el código nombra).
3. **Aplicar el `.sql` pendiente de `docs/sql/`** (el que declaró el PR causante, ver
   `docs/MIGRATIONS_PENDING.md`) contra la base de PRODUCCIÓN. Son aditivos (`ADD COLUMN` /
   `CREATE TABLE`), nunca `DROP`; lo ejecuta el fundador o quien tenga acceso a la consola de Postgres
   (regla 3: nunca `db push` contra prod, y la clave no se pega en el chat — regla 9).
4. **Redeploy** en Railway. Verificar con el mismo par de comprobaciones del paso 1: `/version` debe
   igualar `origin/main`, y el `vigía` disparado a mano debe salir `success`.

**Prevención:** cada PR que declare un cambio de schema no aditivo-ya-aplicado debe dejar su `.sql` en
`docs/sql/` con entrada en `docs/MIGRATIONS_PENDING.md` (R18) ANTES o en el mismo PR que el código que
lo asume — nunca "declarado, pendiente de aplicar" como único registro, que es lo que costó las 193h.

## R23 · Entrar al panel de yaqu.app con la cuenta demo, para LEER (SCRUM-1222)

`node scripts/qa/sesion-panel.mjs login [correo]` (demo@yaqu.app por defecto; secreto SOLO en `C:/Users/Admin/.yaqu-qa-secret.txt`, la cookie queda en `C:/Users/Admin/.yaqu-qa-sesion.txt` y no se imprime) y luego `node scripts/qa/sesion-panel.mjs get /admin/…`.
Sólo GET contra `https://yaqu.app` (rechaza otro método u otro host antes de salir a la red); exit 1 = no pude entrar / no 2xx, 2 = CIEGO (sin secreto o sin sesión), 3 = uso rechazado. Nunca un `fetch` a mano: esta es la única vía, para que la cubra una sola regla de permiso.

**Antes de medir nada en producción: `node scripts/qa/sesion-panel.mjs estado`** (SCRUM-1430). La sesión de `test-login` muere a las **24 h** de abrirse aunque su cookie declare 30 días, y no suena nada: el 2-oct-2026 se cayeron todas las verificaciones a la misma hora. La primera línea dice una de tres cosas: **VIVA** (exit 0) · **MUERTA** (exit 1) · **NO SE PUEDE SABER** (exit 2: sin sesión, sin fichero de caducidad, fichero de otra cookie, o la sonda no dio ni 2xx ni 401). Hace UN `GET /admin/me`; con `--sin-red` contesta sólo con el fichero `C:/Users/Admin/.yaqu-qa-sesion.txt.caducidad.json`, que escribe `login` con la hora del servidor. Una sesión muerta se renueva con `login`, nada más.
🔴 **Nunca un `POST /auth/logout` de verdad con esa cookie:** la mata para TODAS las sesiones. Quien pruebe el cierre de sesión en producción corta ese POST antes de pulsar.

## R24 · Los casos que le faltan a la cuenta QA: cómo se crean sin tocar producción a mano (SCRUM-1367)

🔴 **NADIE emite facturas en +qa: la cuenta está en modo fiscal y lo que se emita ahí es de verdad.** Medido en producción el 11-dic-2026: `modoEmision: "fiscal"` y 6 facturas emitidas (SCRUM-2035). Hasta el 24-dic-2026 estas páginas (R24 y R26) decían «receipt»; había dejado de ser verdad porque el fundador encendió la facturación para los comercios de España el 21-nov-2026 (SCRUM-1779). Una factura emitida no se borra (regla 29). La cuenta se queda como está: cambiar el modo es cosa del fundador. ⚠️ **También emite sin pulsar «Emitir»:** aceptar un presupuesto por su ENLACE PÚBLICO (`POST /quote/:token/decision`) emite sola la factura del primer tramo, si su plan de cobro tiene tramos y el modo no es `receipt` (leído en `quotes.routes.ts` el 24-dic-2026, no probado).

🔴 **`scripts/qa/sembrar-casos.mjs` NO se ha ejecutado nunca contra producción.** Lo de abajo es lo que hará cada orden; hoy está probado sin red (`tests/scrum1367-sembrar-casos.test.mjs`). La regla de `aceptado` existe: SCRUM-1367 c.18479 (6-oct-2026), con cinco condiciones que la orden comprueba ella misma (SCRUM-1367e). Las otras órdenes siguen sin regla propia.

⛔ **HOY `sembrar-casos.mjs aceptado` NO FUNCIONA, y está bien que no funcione** (SCRUM-2035). Se niega sola, con salida 3 y sin escribir nada, si el servidor no dice `modoEmision: "receipt"` (`exigirModoSinEmision`), y la cuenta está en `fiscal`. `aceptado --presupuesto N` se niega igual. Es el cerrojo haciendo su trabajo: no se rodea, no se relaja y no se cambia el modo de la cuenta para que pase. Leído en el código y visto en sus pruebas sin red el 24-dic-2026; no intentado contra producción.

**Lo que `aceptado` comprueba antes de escribir, y se niega si no:** que el servidor diga `modoEmision: "receipt"` en `GET /admin/me` (España, no demo, `INVOICING_ES_ENABLED` en OFF; se encendió el 21-nov-2026, y por eso la orden ha dejado de funcionar sola) · que los teléfonos de la ficha del cliente QA sean del rango imposible (SCRUM-262) · que las listas de facturas, cobros y albaranes se lean enteras. **Y después de aceptar** compara los ids de esas tres listas con los de antes: si algo cambió, sale 1 gritando. ⚠️ **No deshace:** un aceptado no se rechaza (409) y un documento emitido no se borra (regla 29). Por eso la comprobación del modo va antes y es la que protege.

Antes: `node scripts/qa/sesion-panel.mjs login luisdragonball+qa@gmail.com` y `node scripts/qa/sembrar-qa.mjs sembrar` (el cliente, el Trabajo y el albarán de base: los casos se montan encima). Sólo escribe si el servidor dice merchant 46 y owner.

| Orden | Qué deja | Qué NO hace |
|---|---|---|
| `node scripts/qa/sembrar-casos.mjs aceptado` | ⛔ **Hoy, nada: se niega** (modo `fiscal`, arriba). Con la cuenta en `receipt` dejaba un presupuesto `[QA-1367-ACEPTADO]` en `accepted` y el Trabajo que el servidor crea al aceptarlo, con su importe aceptado. | No emite documento, no cobra, no envía. No deja un tramo emitido («Parcial» sigue sin caso). 🔴 **No se quita por el panel:** el presupuesto y su Trabajo se quedan; repetir la orden no crea otro. |
| `node scripts/qa/sembrar-casos.mjs plan` | Un presupuesto `[QA-1367-PLAN]` en borrador con plan de cobro propio (dos tramos, 40 % y 60 %). | No lo acepta. |
| `node scripts/qa/sembrar-casos.mjs perfil-fiscal` | Razón social, NIF, dirección y WhatsApp **de prueba** en el merchant QA (`PRUEBAS QA YAQU - NO ES UNA EMPRESA REAL`, `B00000000`). | No pisa un campo que ya tenga otro valor. ⚠️ Razón social y NIF entran en el hash de la firma de los albaranes: uno firmado ANTES dejará de verificar. |
| `node scripts/qa/sembrar-casos.mjs mismo-id` | Nada: dice si hay un albarán y un parte con el mismo id. | No escribe. |
| `… mismo-id --crear-hasta N` | Hasta N partes en borrador (tope 50 por orden), hasta que uno coincida con el id de un albarán. | No borra: cada parte creado se queda. Si el contador de partes ya pasó del mayor albarán, para al primero y lo dice. |

Repetir una orden no crea nada nuevo. Salidas: 0 hecho · 1 NO PUDE (lo dice) · 2 CIEGO: sin sesión · 3 rechazado.

**Los dos casos de albarán (SCRUM-1367b)** viven en `scripts/qa/sembrar-albaranes.mjs`, un fichero aparte con SU permiso: tampoco se ha ejecutado nunca contra producción (`tests/scrum1367b-sembrar-albaranes.test.mjs`). Cada orden usa un albarán PROPIO, distinto del de base, con dos líneas de prueba (2,5 m y 12345 ud).

| Orden | Qué deja | Qué NO hace |
|---|---|---|
| `node scripts/qa/sembrar-albaranes.mjs diez-fotos` | Un albarán emitido con exactamente 10 fotos (cuadrados de colores), contadas al releer. Emitirlo gasta un número ALB. | No lo firma (un firmado no admite fotos). Si ya hay fotos de otra mano, sube sólo las que caben. |
| `node scripts/qa/sembrar-albaranes.mjs firmado` | Otro albarán, emitido y **firmado en el sitio** con una firma de prueba y el firmante `FIRMA DE PRUEBA QA - NO ES UN CLIENTE REAL`. | 🔴 **No se deshace:** queda congelado. No envía nada. **No firma con el perfil fiscal vacío** (razón social y NIF entran en el hash): antes va `sembrar-casos.mjs perfil-fiscal`. |
| `node scripts/qa/sembrar-albaranes.mjs sin-movil` | (SCRUM-1367c) Un cliente PROPIO, «Cliente sin móvil de pruebas QA», sin móvil ni teléfono, con su Trabajo y un albarán emitido. Emitirlo gasta un número ALB. | No usa el cliente #84. **Si alguien le pone un número al cliente, la orden se niega** sin escribir: ya no es el caso. No firma. |

Ninguna de las tres factura, cobra ni envía. Una factura en la cuenta QA no es un caso que se siembre: la cuenta está en modo fiscal, así que emitirla es emitir de verdad (medido el 11-dic-2026, SCRUM-2035), y no entra por un sembrador.

## R25 · Firmar en la cuenta de QA: un parte y un albarán, con seis condiciones (SCRUM-1367g)

🔴 **NADIE emite facturas en +qa: la cuenta está en modo fiscal y lo que se emita ahí es de verdad.** Medido el 11-dic-2026 (SCRUM-2035). R25 autoriza firmar un parte y un albarán, nunca facturarlos.

**Decidido por el orquestador de Luis el 16-oct-2026**, con la delegación que el fundador le dio ese día («NO SE que dices de las firmas hazlo tú»). **Por qué se puede:** en la cuenta de QA no hay clientes reales, así que el daño de una FIRMA es cero (el de una factura no: sale de verdad). Lo que faltaba no era seguridad, era permiso. Sin esta regla seguían parados la carrera de las dos firmas del parte (SCRUM-1302s, verificada por CI y nunca en producción), su gemela del albarán y `privacidad:92` de SCRUM-1236.

Se puede firmar **un parte y un albarán** en `luisdragonball+qa@gmail.com` (merchant 46) si se cumplen **las seis** condiciones:

1. **Sólo esa cuenta, y sólo sobre documentos que ha creado el equipo.** Nunca `demo@yaqu.app` (regla 8) ni la cuenta de nadie.
2. **Antes de firmar se anotan el id y el estado del documento.** Firmar no tiene vuelta atrás: sin el «antes» no queda qué contar.
3. **Un documento firmado no se intenta borrar ni editar.** La regla 29 vale igual en QA. Se deja como está y se nombra en el registro.
4. **Un documento por medida, con su gemelo SIN firmar al lado como control.** Así «sale bien» distingue el arreglo de que, sin más, no haya fallado nada.
5. **NUNCA una factura.** R25 cubre partes y albaranes, que no son facturas. Emitir una factura sigue siendo STOP del fundador (reglas 24, 26 y 29), y en esta cuenta nada lo frena: está en modo fiscal (11-dic-2026, SCRUM-2035).
6. **En el registro del ticket va qué se firmó (tipo e id), con qué cuenta, a qué hora (la de GitHub, A14) y qué se midió.** Sin registro, la firma no cuenta como medida.

**Qué firma entra: la del panel**, `POST /admin/partes/:id/firmar`, `POST /admin/partes/:id/firmar-tecnico` y `POST /admin/albaranes/:id/firmar`. Leído el 16-oct-2026 sobre `555c65fa9`: ninguno de los tres handlers llama a un envío. Es la misma firma que hace `sembrar-albaranes.mjs firmado` (R24), y esa orden queda cubierta por esta regla.

**Lo que R25 NO cubre:**

* 🔴 **Firmar por el ENLACE PÚBLICO del albarán** (`POST /:token/firmar`, en `albaranPublic.routes.ts`). **Queda fuera para siempre, no «de momento»** (decisión del orquestador, 16-oct-2026). Ese handler llama solo a `sendAlbaranFirmadoWhatsApp` (SCRUM-49). Firmar por ahí no es sólo firmar: **es firmar Y mandar un WhatsApp de verdad a un teléfono de verdad, y eso cuesta dinero.** R25 autoriza firmar. Un envío no lo puede autorizar el orquestador: es dinero y es la regla 28 (J6). **Lo decide el fundador.**
* Enviar la copia firmada (`POST /admin/albaranes/:id/enviar-whatsapp`): es otra orden, manual.
* Facturar el parte o el albarán ya firmado: eso sí es emitir, y con la cuenta en modo fiscal sale una factura de verdad.
* Firmar con el perfil fiscal vacío: la razón social y el NIF entran en el hash de la firma (R24, `perfil-fiscal`).

## R26 · Lo que la cuenta de QA NO puede verificar, y qué haría falta (SCRUM-1367h)

🔴 **NADIE emite facturas en +qa: la cuenta está en modo fiscal y lo que se emita ahí es de verdad.** Que el panel deje emitir no es un permiso. Medido el 11-dic-2026: `modoEmision: "fiscal"` y 6 facturas emitidas (SCRUM-2035).

🔴 **En +qa no se descarga `datos.zip` ni el PDF de ninguna factura «para mirar»: esa descarga ESCRIBE.** Aunque sean GET, si la factura todavía no tiene su PDF congelado, lo generan y guardan en su fila la ruta del PDF, el QR y la huella del fichero (`pdf_sha256`). Desde ahí ese PDF ya no se regenera. Pasó el 24-dic-2026: por mirar el LÉEME del paquete, las 7 facturas de +qa se quedaron con los tres datos. Importes, estados y números no cambiaron; no se ha intentado deshacer (SCRUM-2035 c.24692).
- **Qué rutas:** `GET /admin/exports/datos.zip`, `GET /admin/invoices/:id/pdf` y el PDF del recibo público. Las tres pasan por `ensureInvoicePdf` (`src/lib/invoicing.ts`).
- **Qué se hace en su lugar:** el LÉEME se comprueba con las pruebas del código (`tests/scrum104-leeme-criterios.test.mjs`), no con la descarga.
- **Si comparas un antes y un después de +qa,** una descarga de éstas en medio cambia la foto: la diferencia no es del cambio que estás mirando.

**Para qué sirve:** para mirarlo ANTES de empezar una verificación en `luisdragonball+qa@gmail.com` (merchant 46), y no descubrir a mitad de camino que la cuenta no puede llegar a ese estado. Lo escribió S4 el 23-oct-2026 sobre `6c8706dae`, después de que le pasara dos veces el mismo día. El estado de la cuenta se ha medido con GET (`sesion-panel.mjs get /admin/merchant` y `/admin/me`). La causa de cada fila se ha leído en el código. **Si la cuenta cambia, esta tabla caduca:** se vuelve a medir con los mismos dos GET.

**Lo que la cuenta tenía el 23-oct-2026.** ⚠️ De esta lista sólo se han vuelto a medir el modo y las facturas (11-dic-2026, SCRUM-2035). **Todo lo demás es la foto del 23-oct y no se ha vuelto a medir para esta corrección:** antes de apoyarte en un valor, repite los dos GET. Hay medidas posteriores de otros tickets en `docs/master/` (por ejemplo, SCRUM-1805).

**La foto:** `timezone` null · `legalName`, `taxId` y `address` null · `whatsappPhone`, `bizumPhone`, `iban` y `clabe` null · `connectStatus` sin activar (`viasDeCobro` todo `false`) · `flags` null · `slug` null y `publicProfileEnabled` false · plan `pro` (un solo usuario) · ~~`modoEmision: "receipt"` · cero facturas~~ → **desde la medida del 11-dic-2026: `modoEmision: "fiscal"` y 6 facturas emitidas**. Los PDF del panel se generan en el momento de pedirlos: su `CreationDate` coincide al segundo con la cabecera `Date` de la respuesta.

| no se puede (o está prohibido) verificar | por qué, exactamente | qué haría falta | de quién depende |
|---|---|---|---|
| **Fechas que dependen de la zona del negocio** (PDF del albarán y del presupuesto, validez del presupuesto, página del cliente, numeración por año, partes, corte y meses de los consolidables): si salen en el día del negocio o en el anterior | Con `timezone` null, `zonaDelMerchant` cae a `UTC`, que es la zona del proceso (**medido**: el sello del #47 sale en la hora UTC exacta, en un PDF generado el 23-oct). Las dos fechas coinciden siempre, así que un arreglo y su ausencia se ven iguales. **Ninguna ruta escribe `timezone`:** `merchantProfileUpdateSchema` no la lleva, y sólo la escribe el alta (`auth.service.ts:347`). | Poner la zona en el merchant 46. Con `Europe/Madrid`, la diferencia sólo se ve si la firma cae entre las 22:00Z y las 23:59Z, y **desde el 25-oct, por el horario de invierno, sólo entre las 23:00Z y las 23:59Z** (medición de S1). Con una zona muy al este (`Pacific/Kiritimati`, UTC+14: en ella cayó un fixture de SCRUM-1445, `96efbe859`) se vería de día, pero sería una cuenta «española» con una zona que no existe en España. | **Escribir en la base de producción** (no hay ruta). No se hace con otra cuenta: con más de 13 merchants se abre la puerta de SCRUM-390 (`puertaClienteReal.ts`, cron diario), que avisa al fundador por WhatsApp. → **fundador** |
| **Firmar un albarán o un parte en QA** (R25), y con ello el papel firmado: el sello, «Firmado el», la carrera de las dos firmas del parte (SCRUM-1302s) y su gemela del albarán | R24 y R25 no firman con el perfil fiscal vacío, porque la razón social y el NIF entran en el hash. **Y el perfil sigue vacío:** el 19-oct el clasificador de permisos DENEGÓ `sembrar-casos.mjs perfil-fiscal`. | Rellenar `legalName`, `taxId` y `address` con los valores de prueba de R24. `PUT /admin/merchant` (rol admin) los admite. 🔴 **No tiene vuelta atrás por el panel:** los tres son `z.string().min(1).optional()`, no nullable (`schemas.ts:409-411`), así que el PUT no acepta ni `null` ni `""`. Una vez puestos, sólo se vacían escribiendo en la base. No es «prueba y deshaz»: es «decide y se queda puesto». | El fundador autorizó el 29-sep guardar Configuración en QA, también los campos fiscales, pero la orden la denegó el clasificador. → **el fundador**: le cuesta un minuto en Configuración, o dar el permiso de esa orden. |
| ⚠️ **El aviso de R24 «uno firmado ANTES dejará de verificar»** | **NO vale para el #47. MEDIDO el 23-oct por `GET /admin/evidencias.zip?year=2026&quarter=4`: `AB260002` v:3, cuadra** (`albaranes-verificacion.csv`: `AB260002;3;si;;`; manifiesto: 1 examinado, 1 que cuadra). Desde el 10-ago-2026 (`ALBARAN_CONTENIDO_VERSION_ACTUAL = 3`, SCRUM-438) el sobre guarda emisor y NIF **congelados**, y la receta v:3 los toma de ahí (`albaranVerificacion.ts:333-361`). El propio paquete lo dice en `alcance-de-la-verificacion.txt`. El aviso sólo vale para sobres v:1 y v:2. | **Comprobarlo antes y después con el MISMO GET:** antes da `AB260002;3;si`; después de rellenar el perfil tiene que seguir dándolo. Si diera `no`, la fila trae su motivo. **El PDF NO lo enseñaría:** imprime el hash guardado, no una verificación. | quien rellene el perfil |
| **Facturas y todo lo que cuelga de ellas**: cobrado, «Parcial» y «Pagado», el céntimo de SCRUM-1451, recibo, página de pago, «Confirmar Bizum recibido», recapitulativa, R1 y anulación, libros, modelo 303, XML VeriFactu, facturas en el portal del cliente | ⛔ **Técnicamente SE PUEDE, y está PROHIBIDO.** La cuenta está en `modoEmision: "fiscal"` (medido el 11-dic-2026, SCRUM-2035); la causa es que se encendió `INVOICING_ES_ENABLED` para España (21-nov-2026, SCRUM-1779). El `409 facturacion_no_disponible` que cortaba en `receipt` ya no protege. Lo que se emita es una factura de verdad, gasta número de la serie y no se borra (regla 29). `totalCobrado` sólo suma facturas `paid`, así que cobrado, «Parcial» y «Pagado» piden una. **Excepción, el XML VeriFactu:** ése sigue sin poderse, porque las facturas salen sin VeriFactu mientras `SIF_ENABLED` esté en OFF (regla 24 del máster). | Nada técnico (salvo el XML, que espera a SIF-1): falta permiso. Antes de SIF-1 8/8, en España, eso es emitir documentos fiscales de verdad (regla 24). LEER con GET las facturas que ya existen no emite nada. Emitir, cobrar, rectificar o anular, no. | **El fundador** (y SIF-1, para el XML). STOP (reglas 24, 26 y 29). No se adelanta. ⛔ **`country` SÍ es editable por `PUT /admin/merchant`, y cambiarlo sigue prohibido:** fuera de España el modo es `fiscal` siempre, así que la cuenta seguiría emitiendo aunque el fundador apagara el interruptor. Eso es emitir por la puerta de atrás. |
| De las fechas por zona de la primera fila, las que además salen de una factura o de un cobro: PDF y número de factura, recibo, cobros, garantías retenidas, portal, modelo 303, evidencias, export | Necesitan la zona Y una factura. Emitirla se puede técnicamente (modo `fiscal`, 11-dic-2026, SCRUM-2035), pero está prohibido: sería de verdad. | La zona, y permiso para la factura. | **fundador** |
| **Cobro con tarjeta** (Stripe Connect) | `connectStatus` sin activar. La tarjeta sólo se cobra con Connect activo en ese merchant (reglas 18 y 23). | Dar de alta una cuenta conectada de verdad en Stripe. | **fundador** |
| **Bizum y transferencia en la página de pago**, y el aviso «falta teléfono» resuelto | `bizumSinTelefono: "falta_telefono"`; `iban` null. | Teléfono e IBAN de prueba por `PUT /admin/merchant`. La página de pago necesita además una factura, y emitirla para probar está prohibido aunque el modo `fiscal` lo permita (SCRUM-2035). Si alguna de las 6 que ya existen serviría para LEER esa página, no se ha medido. | teléfono e IBAN, el equipo; una factura, **el fundador** |
| **Otro rol** (técnico u operario: lo que ve cada uno) | Plan `pro`, con `maxUsers: 1` (`entitlements.ts:19`). Invitar a otro da `409 user_limit`. | Plan `equipo` (5 usuarios). | **fundador** (el plan) |
| **Entrantes de WhatsApp del cliente QA** (SCRUM-1518b) | **Medición de S1:** el cliente #83 tiene sólo `mobile` y no `phone`, así que `recordInboundWaMessage` nunca le crea un entrante. | Es carril J2: no se toca desde aquí. | J2 / fundador |
| **Cualquier envío por WhatsApp a ese cliente**, el enlace público de firma y la `privacidad:92` que cuelga de él | El móvil del #83 es **el real del fundador**. Enviar cuesta dinero y pasa por la regla 28 (J6). El `firmaToken` sólo nace al enviar. R25 deja fuera el enlace público para siempre. | Un envío autorizado. | **fundador** |
| **Funciones con su flag en OFF**: dictado en albarán (`VOICE_ALBARAN_ENABLED`), perfil público (`PUBLIC_PROFILE_ENABLED`; además `slug` null), bot, mantenimiento, supresión de merchant | Están apagadas por defecto (`flags.ts`), y `merchants.flags` no tiene ninguna ruta que la escriba. | Encender el flag para el merchant 46, en la base o en el entorno. | **fundador** (Parte P) |

**La pregunta que decide: ¿qué cambia sembrando dos campos (la zona y el perfil fiscal)?**
- **El perfil fiscal desbloquea una fila entera:** firmar albarán y parte por R25, y con ello todo lo que se mide en un papel firmado. Es un minuto del fundador en Configuración, la base no se toca y lo ya firmado no se rompe (medido). Pero es de una sola dirección: los valores de prueba se quedan puestos.
- **La zona desbloquea a medias:** las fechas por zona que no necesitan factura (en mi clasificación por fichero, 13 de los 26 que llaman a `zonaDelMerchant`; la lista está en `docs/master/SCRUM-1367.md`, 1367h), y sólo midiendo de noche o con una zona inventada. **Pide escribir en la base**, porque ninguna ruta la escribe.
- **Ni los dos juntos tocan el bloque más grande**, el de facturas y cobros. Ése ya no lo frena la cuenta, que está en modo fiscal (11-dic-2026, SCRUM-2035): lo frena la prohibición de emitir, que sólo levanta el fundador.

## R27 · Activar el plan Equipo a mano en Stripe, sobre la MISMA suscripción (SCRUM-1402j)

**Para qué sirve:** Equipo (5 usuarios, 59 €/mes) es oferta manual (W1): no se lista en ninguna página y el checkout propio lo rechaza con `400 invalid_plan` (`subscriptions.routes.ts:14-24` y `:99-100`). La decisión del fundador del 24-oct-2026 (SCRUM-1402, c.20832, P1 «Sí, a mano y por escrito») es que se active en el panel de Stripe sobre la suscripción que el cliente ya tiene. Lo hace el fundador; **ninguna sesión toca claves ni llama a la API de Stripe**. Todas las rutas de abajo son de `src/modules/billing/app/routes/` salvo que digan otra cosa, y se leyeron sobre `origin/main` `82e1bb530d3158777b719ca824c1f573b66715a1`.

⚠️ **NO PROBADO.** Nadie lo ha ejecutado: está leído en el código, no medido contra la cuenta de Stripe. Lo que sólo se sabe mirando la cuenta va como «comprobar en el panel».

### Antes de empezar (las cuatro tienen que cumplirse)

0. **Que esté en producción lo de P2** (c.20832: «Antes del primer cliente en Equipo»): quitar a quien tiene Equipo la oferta de Pro y del fundador, y que el checkout rechace una segunda suscripción. Hasta entonces la pantalla le ofrece «Suscribirme — 19,90 €/mes» (`public/dashboard/js/plansView.js:46` y `:181`) y el checkout no mira si ya tiene una (`subscriptions.routes.ts:69-138`).
1. **El merchant tiene UNA sola suscripción viva**, en el cliente de Stripe que guarda `Merchant.stripeCustomerId`. → comprobar en el panel: Clientes → ese cliente → Suscripciones. Por qué: las dos puertas de cancelación bajan a `trial` por `merchant_id`, sin mirar QUÉ suscripción se cancela (`stripe.routes.ts:229` y `:244`), y P3 (c.20832) decidió no tocarlas.
2. **Esa suscripción lleva en sus metadatos `merchant_id` = el id del merchant.** La pone el checkout en la sesión y en la suscripción (`subscriptions.routes.ts:119` y `:130`). Sin ella el webhook no escribe nada (`stripe.routes.ts:173` y `:179`). → comprobar en el panel: la suscripción → Metadatos.
3. **El precio `yaqu_equipo_monthly` existe y está activo** (producto «YaQu Equipo», 5.900 céntimos al mes: `scripts/setup-stripe-prices.mjs:26`; clave en `src/modules/billing/domain/stripePrices.ts:15`). → comprobar en el panel: Productos → «YaQu Equipo» → el precio con esa clave de búsqueda (*lookup key*). Si no existe, crearlo es del fundador; ese guion pide la clave secreta (`setup-stripe-prices.mjs:16`) y **no lo corre ninguna sesión**.
4. **El endpoint de yaqu.app recibe `customer.subscription.updated`**, que es el evento que escribe el plan (`stripe.routes.ts:168-171`). → comprobar en el panel: Desarrolladores → Webhooks → el endpoint de yaqu.app → eventos.

### Los pasos, en el panel y sobre la MISMA suscripción

1. **Cambiar el precio** de la línea de la suscripción al de `yaqu_equipo_monthly`, cantidad 1. → comprobar en el panel: qué opciones de prorrateo ofrece y qué se cobra hoy (qué cobrar lo decide el fundador), y, si venía del anual de Pro (`yaqu_pro_annual`), qué hace con el periodo ya pagado al pasar a mensual.
2. **Poner en los metadatos de la SUSCRIPCIÓN `plan` = `equipo`**: exacto, en minúsculas, sin espacios. Ni en los del cliente, ni en los del producto, ni en los del precio: el webhook lee `sub.metadata.plan` (`stripe.routes.ts:174`) y lo contrasta con la lista de planes (`planQueExiste`, `stripe.routes.ts:46-55`, que lee `PLANES_CONOCIDOS` de `src/core/entitlements.ts:29`). `Equipo` o `equipo ` no activan nada y dejan una línea `[stripe] ⚠️ plan desconocido` en el log.
   - 🔴 **Cambiar sólo el precio no basta:** los metadatos que puso el checkout se quedan (`pro`), que es un plan válido, y la cuenta sigue en 1 usuario **sin ningún aviso** (c.20825; que Stripe no toque los metadatos al cambiar el precio es su comportamiento conocido, sin medir aquí).
   - **Orden:** si el panel deja hacer los dos cambios en la misma edición, mejor (→ comprobar en el panel). Si van por separado, primero el precio y después los metadatos: cada edición manda su `customer.subscription.updated` y manda el último, y así YaQu no da Equipo antes de cobrarlo.
3. **Lo que hace YaQu al recibirlo** (rama `active`/`trialing`, `stripe.routes.ts:187-209`): escribe `plan: 'equipo'`, `subscriptionStatus: 'active'`, `stripeSubscriptionId` y `planExpiresAt` con el fin del periodo (`finDePeriodo`, `stripe.routes.ts:63-70`). **No** manda el correo de primer pago ni el premio de referido: ésos sólo salen en `checkout.session.completed` (`stripe.routes.ts:142` y `:153`).

### Cómo se comprueba después

1. **Stripe lo entregó:** → comprobar en el panel: Webhooks → el endpoint → el último `customer.subscription.updated` de esa suscripción, con respuesta **200** y cuerpo `{"received":true}` (`stripe.routes.ts:264`). Un 400 es un fallo que Stripe reintenta (`stripe.routes.ts:271`).
2. **No hubo aviso:** en los logs de Railway, ninguna línea `plan desconocido` con ese evento (`stripe.routes.ts:48-53`) ni `sin fin de periodo utilizable` (`stripe.routes.ts:194-197`).
3. **`Merchant.plan` = `equipo`, en yaqu.app:** con la cuenta del fundador, `GET /admin/metrics/platform-funnel` da cada merchant con su `plan` (ruta en `src/modules/metrics/app/routes/metrics.routes.ts:61`; el campo, en `src/modules/metrics/domain/metrics.service.ts:393` y `:438`). Desde la cuenta del propio merchant, `GET /admin/billing/plans` devuelve `currentPlan: "equipo"` (`subscriptions.routes.ts:27-40`).
4. **`maxUsers` = 5:** ninguna respuesta lo enseña salvo la del tope. Se comprueba invitando: caben 4 miembros no suspendidos además del dueño (`src/modules/team/app/routes/team.routes.ts:75-79`, `1 + activos >= maxUsers`), y al quinto el `409 user_limit` lleva `maxUsers: 5` (`team.routes.ts:80-86`). El 5 sale de `src/core/entitlements.ts:21`.

### Cómo se deshace

1. **En el mismo panel y la misma suscripción:** el precio que tenía (`yaqu_pro_monthly`, `yaqu_pro_annual` o `yaqu_founding_monthly`) y `plan` = el que tenía (`pro` o `founding`). Lo escribe la misma rama del webhook (`stripe.routes.ts:187-209`), y se comprueba igual que arriba.
2. **Lo que NO se deshace solo:**
   - **Los miembros ya invitados no se suspenden.** El tope sólo se mira al invitar (`team.routes.ts:75-79`): la cuenta conserva los que tenga y no puede invitar a más. Suspenderlos lo decide el dueño.
   - **La plaza del fundador.** Una plaza es `plan: 'founding'` + `subscriptionStatus: 'active'` (`src/modules/billing/domain/founding.ts:34`): al pasar a Equipo se libera. Volver a `founding` por el panel no mira si quedan plazas (eso sólo lo hace el checkout, `subscriptions.routes.ts:76-79`). → antes, `founding.seatsLeft` en `GET /admin/billing/plans`.
3. **Lo que NO es deshacer:**
   - Cancelar la suscripción: baja a `trial` (`stripe.routes.ts:229` y `:244`).
   - Escribir `Merchant.plan` a mano en la base: la siguiente renovación lo machaca con lo que digan los metadatos (`stripe.routes.ts:202`).
