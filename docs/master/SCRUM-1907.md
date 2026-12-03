# SCRUM-1907 · Que nada se envíe por error a un cliente (correo o WhatsApp)

## SCRUM-1907 (tramo ①) · S5 · CENSO, solo lectura

**Medido contra:** `origin/main` = `d5ae6d6b7b41e2c1afd8021b406adc72c32d9fee` · 2026-12-02T17:53:20Z

Literal del fundador: «controlar muy bien que no se mande algo por error a un cliente al correo o al
wasap». Precedente: el incidente del 2-dic-2026: «Cobrar el resto» del C2 mandó un WhatsApp real al
número del fundador. Este tramo solo MIDE; no toca producto.

A9: comprobación → `scripts/scrum1907-censo-envios.mjs`
(La primera pasada del instrumento estaba ciega a `const { f } = await import(…)`: el envío de presupuesto
por correo y el de factura por correo no salían en el censo, sin ningún error. Lo vi antes de entregar,
con una búsqueda de control de los `import(` que nombran módulos de envío: 2 sitios que el censo no tenía.
Lo corregí resolviendo el símbolo por su TIPO, y el control positivo del script exige ahora al menos un
`import()` dinámico resuelto: si vuelve a quedarse ciego a ellos, sale con 3 en vez de dar un censo corto.)

### Instrumento

`node scripts/scrum1907-censo-envios.mjs [--json salida.json]` usa el type-checker de TypeScript y resuelve
alias de import e `import()` dinámicos (SCRUM-203: AST, no grep).
- **Sumideros:** los 8 `send*` de `src/integrations/whatsapp.ts`, `enviarCorreo` y `enviarPorResend` de
  `src/integrations/enviarCorreo.ts`, y cualquier `.sendMail(`.
- **Raíces:** el handler de ruta (`x.get|post|…('/ruta', …)`), el módulo (arranque, crons) o una función
  que nadie llama.
- **Población:** 373 `.ts` de `src/`, 15.120 llamadas, **27 raíces**: 25 rutas, más `src/index.ts`
  (crons) y el CLI de alta.
- **Control positivo:** sale ≠ 0 si una familia queda sin llamadores, si no aparece ninguna ruta o si no
  resuelve ningún `import()`.

Lo que hace la pantalla lo revisó un subagente (sonnet) sobre `public/`: 103 `.js` de
`public/dashboard/js` y 8 `.html`. Comprobé a mano dos de sus filas: `jobDetailView.js:1173` y
`homeView.js:1664`. No leyó por dentro los `*ActionsRegistry.js`, que solo deciden si un botón se ve; la
búsqueda de los sufijos de envío no encontró ninguno en ellos. Eso es «no pude mirar» su lógica de
condiciones, no «no hay nada».

### A · Envíos HUMANOS al cliente final (panel)

Botones en `public/dashboard/js/`.

| envío | ruta del servidor | botón | ¿confirma? | ¿muestra destinatario? |
|---|---|---|---|---|
| presupuesto por WA | `src/modules/system/app/routes/quotesAdmin.routes.ts:705` | `quotesDetailView.js:496` · `quotesView.js:345` · `homeView.js:1664` (encadenado al crear, en el mismo submit) | no | no |
| presupuesto por correo | `quotesAdmin.routes.ts:816` | `quotesDetailView.js:550` · `quotesView.js:307` · `quotesDetailView.js:153` (respaldo si falla el WA) | no | no |
| reenviar factura por WA | `src/modules/system/app/routes/invoicesAdmin.routes.ts:780` | `invoiceDetailView.js:588` · `jobDetailView.js:2888` | no | no |
| recordatorio de factura | `invoicesAdmin.routes.ts:869` | `invoiceDetailView.js:878` · `jobDetailView.js:2872` · `jobDetailView.js:1182` (CTA de cabecera multiuso) | no | no |
| factura por correo | `invoicesAdmin.routes.ts:832` | `cobrosView.js:111` · `invoiceDetailView.js:608/624` y `jobDetailView.js:1817` (respaldo) | no | no |
| albarán firmado por WA | `src/modules/jobs/app/routes/albaranes.routes.ts:1298` | `albaranDetailView.js:911` | no | no |
| albarán a firmar | `albaranes.routes.ts:1315` | `albaranDetailView.js:731` (no) · `jobDetailView.js:1193` CTA (no) · `jobDetailView.js:2525` **sí** (confirmBox `jobDetailView.js:3798-3843`) | 1 de 3 | no: nombra el canal, no a quién |
| **cobrar el resto** (el incidente) | `src/modules/jobs/app/routes/jobs.routes.ts:1496`; envía en `:1708` | `jobDetailView.js:1173` (CTA) · `jobsView.js:1376` | no | no; el botón dice «Cobrar el resto (importe)» y el WhatsApp es un efecto secundario |
| mantenimiento → presupuesto | botón en el WhatsApp del pro → `src/modules/maintenance/domain/maintenance.service.ts:528` → `src/modules/quotes/domain/sendQuote.service.ts:67` | (WhatsApp del pro) | el propio botón | nombre del cliente (`maintenance.service.ts:456`); número, no |

### B · Envíos AUTOMÁTICOS al cliente final

| disparador | sitio | J6 (regla 28) |
|---|---|---|
| el cliente acepta el presupuesto (página pública) → petición de cobro | `src/modules/quotes/app/routes/quotes.routes.ts:353` → `:736` | topes de plantilla, sí; lo dispara el cliente |
| el cliente firma el albarán → copia | `src/modules/jobs/app/routes/albaranPublic.routes.ts:284` → `:386` | ídem |
| cron de recordatorio de presupuestos, **cada hora, las 24 h** | `src/core/cron/cron.ts:60` → `src/modules/quotes/domain/reminder.service.ts:71` | 1 por presupuesto ✔ · tope 3/día ✔ · **franja 09-21 ✘**: ni el cron ni el servicio miran la hora ni la zona del merchant (MI LECTURA: leído, no corrido) |
| cron de recordatorio de facturas, 10:00 | `cron.ts:75` → `src/modules/billing/domain/invoiceReminder.service.ts:93` | 7 d / 14 d ✔ · las 10:00 del servidor, sin la zona del merchant (MI LECTURA) |
| webhooks de pago (psp / Mercado Pago) | `src/modules/billing/app/routes/psp.routes.ts:36` (328 confirmación y factura, 86/257 factura por correo, 367 reseña) · `src/modules/billing/app/routes/mpWebhook.routes.ts:46` (207, 151, 243) | la reseña sí mira 09-21 y la ventana de 24 h (SCRUM-1727b) |
| bot entrante | `src/modules/whatsappBot/app/routes/whatsappIncoming.routes.ts:90` | respuestas a quien escribe (exentas de la baja) |

### C · Envíos que NO van al cliente final

Van al merchant, a su equipo o a quien los pide:
- `src/modules/system/app/routes/customerPortal.routes.ts:492` (solicitud de presupuesto → al pro)
- `quotes.routes.ts:251` (aviso de aprobación al dueño)
- propuestas de mantenimiento al pro
- disputas
- `notifyMerchantPaid` / `notifyMerchantAlert`
- correos de ciclo de vida
- aprobar un presupuesto → correo al técnico (`quotesAdmin.routes.ts:874`)
- invitaciones de equipo, magic-link, soporte y el CLI de alta

Ruta de desarrollo: `src/modules/system/app/routes/dev.routes.ts:69` (`POST /email-invoice/:chargeId`).
No he medido si se monta en producción.

### D · Lo que corta hoy

En todo envío de WhatsApp, por `src/integrations/whatsapp.ts`:
- el merchant demo solo puede enviar a `DEMO_SAFE_NUMBERS` (`:373`);
- la baja se respeta y, si no se puede comprobar, el envío no sale (`:222`);
- los topes A3.2/J6 se aplican **solo a las plantillas** (`:396-442`): el texto y el botón-enlace
  dentro de la ventana no cuentan.

En el correo no he medido si hay un guard equivalente: no lo he mirado.

**No existe ningún interruptor por merchant.** La Parte P solo tiene `WHATSAPP_TEMPLATES_ENABLED`, que es
global, y el esquema no tiene ningún campo de pausa.

### Lo que sale de aquí (reparto del orquestador, 2-dic-2026)

- **Confirmación con el destinatario visible** en las vías de A: lo hace S2 en su rama
  `scrum-1907b-confirmaciones-de-envio`, con este censo como especificación. Los literales los propone S2
  y los firma el orquestador.
- **Interruptor por merchant** `OUTBOUND_TO_CUSTOMERS_ENABLED`, más silenciar a un cliente: tiene el GO
  del fundador y pasa a SCRUM-1915, con la fila de la Parte P propuesta en el censo.
- **Hallazgos de J6** para el reparto:
  - ① la franja 09-21 no se mira en el cron de presupuestos;
  - ② el tope diario no cuenta los mensajes que no son plantilla.

### Reparación del PR #3543 (S2, 3-dic-2026)

El CI caía en «SCRUM-1480f · NO SUBE»: `scripts/scrum1907-censo-envios.mjs` nació sin fila en
`docs/equipo/dos-equipos.md` §3.3. SCRUM-1907 lleva DOS etiquetas de área (`area-s1`, `area-s5`, leídas en
Jira el 3-dic), así que el criterio de §3.3 no da UN puesto: se toma la salida 2 del guard y se DECLARA en
`scripts/_sin-fila-declarados.json` con su ticket y su motivo (precedente: `scripts/go-live/puerta.mjs`).
Ni la foto ni `suelo.quedan` se tocan. Era el único rojo del CI (log de la ejecución 46937811401).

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
