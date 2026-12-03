# SCRUM-1907 · Que nada se envíe por error a un cliente (correo o WhatsApp)

## SCRUM-1907b · S2 · la confirmación con el destinatario antes de cada envío (vías de S2)

**Medido contra:** `origin/main` = `ae446e2b3a911bcf5b8103e2be4b172b97ca95a6` · 2026-12-02T18:27:34Z

**Versión:** Hotfix del piloto (SCRUM-1893). Puesto: S2 (front). La rama sale de `d5ae6d6b7`.

A9: aviso → cicatriz S2 «Medí unas líneas del censo de otro puesto con un agente de lectura sobre el árbol de OTRA rama mía, con 32 líneas sin mergear en ese fichero, y le «corregí» al censo cuatro números que estaban bien» — no se pudo comprobar: el agente lee el disco que se le da, y ningún guard sabe en qué árbol miró
(El defecto de producto lo vigila `tests/scrum1907b-confirmaciones-de-envio.test.mjs`. El censo de S5 era correcto en `origin/main`. Solo queda una corrección real: `quotesView.js:153` no es un envío, es la firma de `openQuoteModal` (:151).)

**Skill UI:** cargada (yaqu-premium-ui). **Microcopy:** FIRMADO por el orquestador con la delegación del
fundador (SCRUM-1656, uso nº27), sin cambiar letra; registrado en
`docs/microcopy/2026-12-02-SCRUM-1907-confirmar-envio.md`.

> ⚠️ **Este fichero lo crea también S5** (tramo ① del censo, rama `scrum-1907-nada-se-envia-por-error`,
> sin mergear al escribir esto). No copio su tramo: su línea `A9:` apunta a un script que en esta rama no
> existe, y el guard de A9 saldría rojo. Quien entre SEGUNDO en `main` resuelve el add/add CONCATENANDO:
> el tramo ① de S5 delante y este apéndice detrás, sin tocar una línea del otro.

### La pieza

`public/dashboard/js/confirmarEnvio.js` (nueva; cargada en `index.html` antes de las vistas, en el SHELL de
`sw.js` y en la lista del banco):

- `confirmarEnvio({ que, canal, nombre, contacto, junto, donde?, antes? }) → Promise<boolean>`. El botón NO
  envía: pinta junto a él (o detrás de `donde`) la caja `.alert.info` con la frase y
  `.alb-confirmar-fila` con «Enviar» (`btn-primary`) y «Cancelar» (`btn-ghost`). Mientras se decide, el
  botón de origen se esconde, y un segundo clic no abre otra caja. Solo «Enviar» resuelve `true`.
- `fraseDeEnvio(datos)`: L1, L1b o L1c; `null` si no hay ni nombre ni contacto, o si {QUÉ} o {CANAL} no
  están en la lista firmada. **FAIL-CLOSED**: sin frase no se pinta nada y no se envía.
- `numeroDeWhatsApp(cliente)`: **hallazgo de la obra.** El servidor escribe al MÓVIL y, si no lo hay, al
  fijo (`canalDeWhatsApp`, `src/core/contacto/canalDeWhatsApp.ts:67`). Enseñar `phone` cuando el cliente
  tiene móvil sería enseñar un número al que NO va el envío. Por eso solo se enseña número si el cliente
  trae el campo `mobile`. La ficha del trabajo lo trae (`jobs.routes.ts:97/120`). La del presupuesto, a
  propósito, no (`quoteAdmin.ts:323-334`, SCRUM-1166), y el buscador del presupuesto rápido solo da
  `phone` (`homeView.js:1406`). En esas pantallas la frase sale con el nombre (L1b), nunca con el fijo.
- `waFallbackBar` (`api.js`) admite `confirmarCorreo` (opcional): con él, el «Enviar por email» de la barra
  de respaldo también confirma. Sin él, nada cambia: las pantallas de J1 y S4 lo añaden en su rama.

### Las vías de S2 (reparto A17 del orquestador: J1, J2 y S4 llaman a la pieza en sus ramas cuando entre ésta)

| vía | dónde | qué / canal / a quién |
|---|---|---|
| ① WhatsApp del presupuesto | `quotesDetailView.js` (botón «Enviar/Reenviar por WhatsApp») | presupuesto · WhatsApp · nombre (sin número: la ficha no trae el móvil) |
| ① ídem, en la hoja de «presupuesto creado» | `quotesView.js`, `openQuoteModal` (recibe `cliente` del detalle que ya se pedía) | ídem; sin detalle, no se envía |
| ① ídem, en el presupuesto rápido | `homeView.js`, `submitQuickQuote` | presupuesto · WhatsApp · nombre y, si el cliente es NUEVO, el teléfono con el que se le da de alta. Lo creado queda guardado; «Cancelar» abre su ficha sin texto nuevo, como el caso de aprobación |
| ② correo del presupuesto | `quotesDetailView.js` (botón y barra de respaldo) y `quotesView.js` (hoja) | presupuesto · correo · nombre y correo |
| ③ WhatsApp de la factura | `jobDetailView.js`, «Reenviar por WhatsApp» de la fila | factura · WhatsApp · nombre y número (móvil manda) |
| ④ recordatorio | `jobDetailView.js`, «Recordar pago» de la fila y el CTA `recordar` | recordatorio · WhatsApp |
| ⑤ correo de respaldo de la factura | `jobDetailView.js`, `invWaFallback` | factura · correo |
| ⑦ albarán a firmar | `jobDetailView.js`, CTA `firmar` y la confirmación de «Entregar y enviar a firmar» | albarán para que lo firme · WhatsApp. En la hoja, L1 va DEBAJO de la frase firmada de SCRUM-993, que no se toca; sin frase, el botón no se monta |
| ⑧ cobrar | `jobDetailView.js`, CTA `cobrar` («Cobrar el resto», que mandaba un WhatsApp sin decirlo) | petición de cobro · WhatsApp |

«Recordar pago» y «Reenviar por WhatsApp» viven en el menú «⋯» (`overflowMenu`), que se cierra al pulsar y
se lleva lo que se le cuelgue. Su caja se pinta detrás de la fila de acciones (`donde: acts`).

### Tests

- **Nuevo** `tests/scrum1907b-confirmaciones-de-envio.test.mjs`: 11 casos. Las pantallas son las REALES en el
  banco, con la red doblada, y se CUENTAN los POST de envío: la frase (L1/L1b/L1c/null) · el móvil manda, y
  sin `mobile` no hay número · fail-closed de la pieza · ficha del presupuesto por WhatsApp (pulsar = 0
  POST, Cancelar = 0, Enviar = 1, sin el fijo) y por correo · hoja de «presupuesto creado», por el camino
  real de «Generar», con y sin detalle · presupuesto rápido, con Enviar y con Cancelar · «Cobrar el resto»
  con el móvil · ⑦ con la frase firmada intacta y L1 debajo.
  **Rojo primero:** con las cuatro vistas y `api.js` de `main` y la pieza cargada, salen 8 rojos de 8 casos
  de pantalla; los 3 de la pieza sola, en verde. **Mutaciones del catálogo: 5 de 5 mueren.** (La del
  fail-closed colgaba la tanda en vez de caer, porque la pieza se quedaba esperando un clic. El caso corre
  ahora en carrera con un plazo.)
- **Banco:** `aceptarConfirmacionesDeEnvio(ctx)` en `tests/_banco-vistas.mjs` envuelve la pieza REAL: deja
  que pinte, lee la frase y pulsa «Enviar». Es para los tests que miden lo que pasa DESPUÉS del envío.

### AB6 (lo hecho y lo que no)

Componentes del inventario (`.alert.info`, `.alb-confirmar-fila`, `btn-primary`/`btn-ghost`), sin estilo
en línea. El foco va a «Cancelar» al abrir (la salida segura), y la caja lleva `role="group"`.
**No hecho:** capturas antes/después ni matriz de dispositivos; van en el cotejo r42 en producción.

### Pendiente

- r42 tras el merge, en yaqu.app con +qa: abrir cada confirmación y pulsar **«Cancelar»** (0 envíos). No se
  pulsa «Enviar» contra un cliente real.
- J1 (`invoiceDetailView`), J2 (`cobrosView`) y S4 (`albaranDetailView`, `jobsView`) llaman a la pieza en
  sus ramas.

### Reparación del PR #3545 (S2, 3-dic-2026)

El CI caía en SCRUM-1157 ① y ③, 1215g, 1215i y 726: los literales de `CONFIRMAR_ENVIO_TEXTOS` no llevaban
marca de firma legible (el censo los daba como «APROBADO POR GRUPO, sin nombrar») y la ficha de microcopy
no tenía la línea de firma canónica. Se añade la marca a cada literal y la línea a la ficha, citando el
uso nº27 por su comentario, **SCRUM-1656 c.23103** (leído en Jira el 3-dic: «firmo los literales
propuestos por S2: L1 … L4»). Ninguna letra cambia. `que` lleva la marca ENCIMA: un objeto de varias
líneas con la marca al final de su línea de apertura sigue saliendo «por grupo» (medido).
