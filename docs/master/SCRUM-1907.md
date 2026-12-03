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
