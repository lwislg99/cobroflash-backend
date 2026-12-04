# SCRUM-1953 · La puerta de envíos en el sumidero de WhatsApp (J2)
**Medido contra:** `origin/main` = `94ede414ab316817db4d97b279b9396dd1e07814` · 2026-12-04T16:30:11Z

Versión: El banco de la IA (SCRUM-1946)

Puesto: J2 (carril de `src/integrations/whatsapp.ts`). Rama `scrum-1953-puerta-en-whatsapp`. Las firmas son de S1 en
SCRUM-1656: c.23102 (fila P de `OUTBOUND_TO_CUSTOMERS_ENABLED`: «OFF corta TODO envío a cliente final … dejando fila
failed con motivo · no corta avisos al merchant ni magic-link») y c.23150 (silenciar a UN cliente: «Silenciado: no se
le envía nada»). Mis decisiones de puesto, en c.23202.

A9: aviso → cicatriz J2 «crucé el tope del primer empujón (175k) en la LECTURA» — no se pudo comprobar: ningún hook del repositorio lee el contexto a mitad de tanda

Mutaciones: catálogo → `tests/scrum1953-la-puerta-corta-las-ocho-vias.test.mjs`

## Qué cambia

La puerta de S1 (`src/core/envios/puertaDeEnvio.ts`, sin tocar: `corteDeEnvioACliente` y `registrarCorteDeWhatsApp`)
se pregunta ahora en las OCHO vías del sumidero `src/integrations/whatsapp.ts`, con un ayudante privado,
`corteDeLaPuerta`, que va justo DESPUÉS del corte de la baja en cada vía (en `sendWhatsAppTemplate`, antes de validar
la plantilla y de reservar el tope: un envío cortado no ocupa hueco). Si corta, deja la fila `failed` con el motivo
(`envios_apagados` · `cliente_silenciado` · `puerta_no_comprobable`, los de `MotivoDeCorte`) y devuelve la MISMA
forma que la baja (`{ ok: false, reason }`; en `WindowFirst`, `{ ok: false, via: 'none', reason }`). Los llamadores
no cambian y no hay texto nuevo: los tres motivos están fuera de `SEND_FAILURE_MESSAGES` y cada camino cae en su
genérico de siempre.

| vía | `customerId` que se pregunta | admite `exentoDeLaBaja` | admite `exentoDeLaPuerta` | sin merchant | fila del corte (`type` · `templateName`) |
|---|---|---|---|---|---|
| `sendWhatsAppTemplate` | `log.customerId` | no | **sí** | no pregunta | `template` · `params.templateName` |
| `sendWhatsAppWindowFirst` | `params.customerId ?? log.customerId` | no | no | (merchant obligatorio) | `service` · `params.template.templateName` |
| `sendWhatsAppText` | `log.customerId` | sí | **sí** | no pregunta (`sinMerchant`) | `service` · — |
| `sendWhatsAppButtons` | `log.customerId` | sí | **sí** | no pregunta (`sinMerchant`) | `service` · — |
| `sendWhatsAppList` | `log.customerId` | sí | no | no pregunta (`sinMerchant`) | `service` · — |
| `sendWhatsAppCtaUrl` | `log.customerId` | sí | **sí** | no pregunta (`sinMerchant`) | `service` · — |
| `sendWhatsAppDocument` | `log.customerId` | no | no | no pregunta | `service` · — |
| `sendWhatsAppLocationRequest` | `log.customerId` | sí | no | no pregunta (`sinMerchant`) | `service` · — |

`type`/`templateName` son los mismos que deja la fila de la baja en esa vía. Sin `merchantId` la puerta no se pregunta:
se guarda POR merchant, igual que la baja (la confirmación de la propia baja sale con `sinMerchant: 'multi-merchant'`).

**`exentoDeLaPuerta: 'aviso-al-merchant'`** (tipo propio, `MotivoExencionPuerta`, aparte de `MotivoExencionBaja`) sólo
existe en las cuatro vías con un llamador al merchant hoy, y se declara en los seis avisos al teléfono del merchant
del carril J2, leídos uno a uno: `notifyMerchantAlert` (`src/integrations/whatsappNotifications.ts`, sus tres envíos:
CtaUrl, Text y la plantilla `merchant_alert_es`; `to = normalizePhone(params.merchantPhone)`), la solicitud de
presupuesto del portal (`src/modules/system/app/routes/customerPortal.routes.ts`, `to: mPhone` =
`customer.merchant.whatsappPhone`) y los dos avisos «aceptó / rechazó por WhatsApp»
(`src/modules/whatsappBot/app/routes/whatsappIncoming.routes.ts`, `to: mPhone` = `merchant.whatsappPhone`).

**Una desviación del encargo, medida:** el ayudante llama a `corteDeEnvioACliente(…, prisma)` con el `prisma` de
`whatsapp.ts` (como `reservarPlantilla(prisma, …)` en el mismo fichero), no con el de por defecto. En producción es el
mismo cliente. Con el de por defecto, la puerta se quedaba con la base del PRIMER caso de los bancos que reinyectan el
doble (`inyectarBase` descarta `whatsapp.js` y no `puertaDeEnvio.js`): medido en `scrum1465-lo-que-salio-salio`, cuyo
caso de WhatsApp siguió rojo con el merchant ya dado, y en `scrum1288-dinero-es-en-avisos-s1`, cuyo caso 2 sólo estaba
verde porque heredaba el merchant del caso 1.

## Decisión 1 · la exención es un parámetro explícito, y por defecto todo es cliente

No hay hoy una marca fiable de «esto va al merchant»: de los 39 envíos del bot (26 en
`src/modules/whatsappBot/domain/botFlow.service.ts` y 13 en `whatsappIncoming.routes.ts`, contados con `grep` el
4-dic sobre esta base) ninguno pasa `log:`, así que ninguno lleva `customerId`; y el teléfono no distingue al merchant
de su equipo. Así que la falla es CERRADA: un aviso al merchant que olvide la marca se ve cortado en su fila y se
arregla; un envío a cliente que saliera por olvido no se vería.

## Decisión 2 · la puerta NO honra `exentoDeLaBaja`

Gana el literal firmado de c.23150 («Silenciado: no se le envía nada»): con el OFF o con el silencio, la respuesta del
bot a quien acaba de escribir también se corta. Aceptada por el orquestador. **PERO**, y va al fundador: como el bot
no pasa `customerId` en ninguno de sus 39 envíos, el silencio de UN cliente hoy NO corta al bot; sólo lo corta el OFF.
Cumplirlo entero exige pasar `customerId` en el bot: obra J2 aparte, SCRUM-1960.

## Lo NO hecho, declarado

- **Las vías `sinMerchant`** no preguntan a la puerta: no hay merchant al que preguntar.
- **Los avisos al pro del carril S1 quedan CORTADOS con el OFF** hasta que S1 les ponga la marca, porque no son
  ficheros de J2: `src/modules/maintenance/domain/maintenance.service.ts:452` (`sendWhatsAppButtons`) y
  `src/modules/maintenance/domain/maintenance.service.ts:521` (`sendWhatsAppText`), y
  `src/modules/quotes/app/routes/quotes.routes.ts:251` (`sendWhatsAppText`). Ticket para S1 que abre el orquestador;
  su número irá en un comentario de SCRUM-1953.
- **El bot sin `customerId`** (Decisión 2): SCRUM-1960.
- `src/core/envios/*` no se toca (carril S1), ni `asegurarSalidaAMetaPermitida`.

## Tests

- **Nuevo, `tests/scrum1953-la-puerta-corta-las-ocho-vias.test.mjs`: 43 casos.** Doble de `prisma` en `require.cache`
  antes de cargar `dist/`, `WHATSAPP_DRY_RUN=1` y el buzón `globalThis.__waDryRunOutbox`; el OFF y los silenciados con
  el formato de `tests/scrum1915-boton-de-emergencia.test.mjs`. POBLACIÓN (los `sendWhatsApp*` exportados son los 8),
  (a) OFF ×8, (b) silenciado ×8 con la precisión de otro cliente, (c) aviso al merchant ×4 más las cuatro vías que no
  admiten la exención, (d) puerta ilegible ×8, (e) control positivo ×8 contando las lecturas de la PUERTA (las que piden
  `flags`: la reserva del tope también lee el merchant), la baja que sigue cortando antes, `exentoDeLaBaja` que no
  levanta la puerta, la vía sin merchant, la población de las declaraciones de la exención por AST (6 literales en 3
  ficheros, 4 reenvíos sólo en `whatsapp.ts`) y el autochequeo de la mutación. Antes del commit, 42 de 43: el
  autochequeo lee el ancla en `HEAD`, y ahí aún no estaba.
- **Rojo primero:** quitado el cable de `sendWhatsAppList` (la mutación del catálogo) y recompilado, cayeron 5 casos,
  todos nombrando la vía: «SCRUM-1953 🔴 (a) sendWhatsAppList: con el botón de envíos en OFF no sale NADA y queda fila
  failed con motivo», sus (b), (d) y (e), y el de las vías sin exención. Vuelto a poner (con Edit), verde.
- **Bancos que ganan el merchant** (`'merchant.findUnique'` → `{ country: 'ES', flags: null }`), como hizo S1 en
  `docs/master/SCRUM-1915.md:78` («Bancos que ganan el merchant»): su doble no lo tenía y la puerta, que falla cerrada,
  cortaba el envío. La base real siempre lo tiene (FK); ninguna aserción cambia. `tests/scrum1262-la-baja-corta-todas-las-vias`,
  `scrum1436-ventana-abierta-envio-fallido`, `scrum1436b-el-recordatorio-nombra-por-el-numero`,
  `scrum1436d-los-importes-en-crudo`, `scrum1465-lo-que-salio-salio`, `scrum1465b-las-frases-del-envio`,
  `scrum1477-meta-dijo-que-no-o-no-contesto` (y su ayudante `tests/_meta-de-laboratorio.mjs`),
  `scrum1478-la-factura-que-no-sale`, `scrum1509g-el-tope-bloquea`, `scrum1514-el-reenvio-es-del-comercio`,
  `scrum1631-la-fila-del-fallo-se-espera`, `scrum590-el-movil-es-el-canal`, `scrum590b-el-campo-en-la-pantalla` (por
  `enviarPresupuestoDeVerdad` de `tests/_envio-doblado.mjs`), `scrum1288-dinero-es-en-avisos-s1` (su caso 2),
  `scrum195-loop-adicional` (usa el cliente real sin base: se le escribe la premisa, como ya hacía con la baja) y
  `scrum529-a-que-numero-se-envio`, donde la respuesta distingue la lectura de la puerta (pide `flags`) para que su
  `reservaRota` siga rompiendo SÓLO la reserva del tope.
- **Población de los bancos:** los 41 tests que nombran `integrations/whatsapp` más los que usan sus ayudantes
  (`_envio-doblado`, `_meta-de-laboratorio`, `_wa-log-sync`, `_copy-publico`): 156 ficheros, 1.454 casos, 0 rojos y 9
  saltados (gateados por base: `QA_DB_TEST`, `A55_DB_TEST`, `LIBRO_PG_URL`). Antes de dar el merchant, 73 rojos, todos
  `puerta_no_comprobable` o su consecuencia.
- Tipos: `tsc -p .` sale 0, sin errores.

## Aceptación → dónde se ve

| aceptación | dónde se ve |
|---|---|
| OFF corta las ocho vías y deja fila `failed` con motivo | casos (a) del test nuevo |
| el silencio corta a ESE cliente y no a otro | casos (b) |
| no corta los avisos al merchant | casos (c) y la población de las declaraciones por AST |
| falla cerrada si no se puede leer | casos (d) |
| con todo encendido sale, y la puerta se preguntó | casos (e) |
| la baja sigue mandando antes (`wa_opt_out`) | «la baja sigue cortando ANTES» |
| la respuesta del bot también se corta (Decisión 2) | «`exentoDeLaBaja` NO levanta la puerta» |
| un noveno sender no pasa sin entrar en la tabla | «POBLACIÓN» |

**Obligatorio del primer push (#3584, run 47381757102):** 2 rojos de 15.301, los dos trinquetes (1395b: veredicto de
mudez caducado para scrum529; 812: la cobertura subió a 49), arreglados en el segundo commit; meta-guard parte 3
código 2, no obligatorio, visto (lo leyó el orquestador en ese run; su log no lo bajé). El segundo commit (jv-j2ga)
va tras mergear `origin/main` = `69327a83897ba07adef8f8687d12dd6c0459ea43`: `npm run censo:mudez -- --escribir`
re-midió 1 de 152 (`scrum529`, sigue VIVO; sólo cambia su huella en `tests/_veredicto-mudez.json`), y
`SUELO_GUARD_QUE_DECLARAN` pasa de 48 a 49 con su bloque en el comentario y la declaración de su mutación ④
re-anclada al 49 (sin ella, `scrum812` cae en «mi ancla ④ muta la CONSTANTE»: medido en local). El 49 se midió en
local antes de tocar el número: con el suelo en 48, «LA COBERTURA HA SUBIDO a 49 (el suelo decía 48)», con el fichero
nuevo en la lista; ese mismo estado es la mutación ④, y tumba su caso.
