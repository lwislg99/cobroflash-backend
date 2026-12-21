# SCRUM-2101 + SCRUM-41 · Qué espera el código para cobrar la suscripción, y los pasos para pasar Stripe a modo real (S1, 21-dic-2026)

**Medido contra:** `origin/main` = `daf32a0e9a438a13ef5b5b35914ca8ee72110f09` · 2026-12-21T18:56:53Z

Solo lectura del código, sobre `origin/main` `daf32a0e9`. **No se ha llamado a Stripe con ninguna clave
ni se ha creado nada allí**, y no se ha mirado Railway. Lo que sigue dice qué ESPERA el código; qué
hay puesto hoy en Railway y en Stripe no está medido.

## La pregunta de V0-4: ¿se cobra en real?

**No: Stripe está en modo PRUEBAS**, lo contestó el fundador (panel, 21-dic 18:37Z). El código no
distingue modos: ninguna línea de `src/` mira `sk_live`, `sk_test` ni `livemode` (0 coincidencias). El
modo es el de la clave que haya en `STRIPE_SECRET_KEY`. Solo el script de precios lo dice en voz alta
(`scripts/setup-stripe-prices.mjs:20`).

## Lo que espera el código

**Variables de entorno** (`src/core/config/env.ts`):

| variable | línea | para qué | si falta |
|---|---|---|---|
| `STRIPE_SECRET_KEY` | `:53` | todo Stripe: suscripción, tarjeta del cliente final y Connect | sin cliente de Stripe |
| `STRIPE_WEBHOOK_SECRET` | `:54` | firma del webhook de la suscripción (`stripe.routes.ts:84`) | el webhook rechaza (fail-closed) y el arranque en producción lo avisa (`env.ts:174-177`) |
| `STRIPE_PRICE_ID_PRO` | `:55` | RESPALDO del precio mensual | se usa solo si no se encuentra el precio por su clave |
| `STRIPE_PRICE_ID_PRO_ANNUAL` | `:56` | RESPALDO del precio anual | ídem |
| `STRIPE_CONNECT_WEBHOOK_SECRET` | `:61` | webhook de Connect | fuera de esta tarea (CONNECT-1) |

**Precios** (`src/modules/billing/domain/stripePrices.ts`): se buscan en Stripe por `lookup_key`
(`:27-46`); si no aparecen, el respaldo de arriba (`:20-23`); si tampoco, no hay precio y el pago no
sale. El resultado se guarda en memoria del proceso (`:25, :28`): un precio cambiado pide reiniciar.

| clave | importe que dice el código | quién la usa |
|---|---|---|
| `yaqu_pro_monthly` | 19,90 €/mes | el checkout (`subscriptions.routes.ts:135`) |
| `yaqu_pro_annual` | 199 €/año | el checkout (`:135`) |
| `yaqu_founding_monthly` | 9,90 €/mes de por vida, 20 plazas | el checkout (`:131`) |
| `yaqu_equipo_monthly` | 59 €/mes, «NO listado» | **nadie**: no hay checkout de Equipo |

Los importes en céntimos que crearía el script: 1990, 19900, 990 y 5900 (`setup-stripe-prices.mjs:23-26`).
Ni el código ni el script fijan cómo va el IVA en el precio (0 coincidencias de `tax_behavior` y
`automatic_tax` en `src/`).

**Webhook:** `POST https://yaqu.app/webhooks/stripe` (`app.ts:183`, `stripe.routes.ts:72`). Eventos que
trata: `checkout.session.completed` (`:114`), `checkout.session.expired` (`:248`),
`customer.subscription.created` y `.updated` (`:169-170`), `customer.subscription.deleted` (`:236`),
`payment_intent.payment_failed` (`:157`) y `charge.dispute.created` (`:108`).

**Rutas del profesional** (montadas en `/admin/billing`, solo jefe, `app.ts:673`): `GET /plans`,
`POST /checkout` (sesión de pago de Stripe, `:155`) y `POST /portal` (portal de cliente de Stripe, `:185`).

## 🔴 El descuadre de importes

| plan | código y script de Stripe | lo que dicen las páginas |
|---|---|---|
| Autónomo (`pro`) | 19,90 €/mes · 199 €/año | 19,90 €/mes (`precios.html:7`) ✔ |
| Fundador | 9,90 €/mes | — |
| **Equipo** | **59 €/mes** (`stripePrices.ts:15`, `setup-stripe-prices.mjs:26`) | **39 €/mes · 390 €/año** (`index.html:393`, `precios.html:7`, `plansView.js:15`) |
| **Empresa** | **no existe** (ni clave ni precio) | **79 €/mes · 790 €/año** (`index.html:394`, `precios.html:7`, `plansView.js:16`) |

Hoy no cobra mal a nadie: Equipo y Empresa no tienen checkout, su botón abre un correo
(`plansView.js:11`). Pero quien cree los precios en real tiene que saber cuál vale. **Decisión de
precio pendiente** (es dinero): ¿Equipo 39 o 59? ¿Se crea Empresa a 79? Y las páginas dicen «IVA
incluido»: hay que crear los precios en Stripe con el IVA dentro, o cambiar lo que dicen.

## Los pasos para pasar a real

### Lo que hace el fundador en Stripe (modo REAL)

1. **Activar la cuenta** (SCRUM-41) con los datos de la S.L. y la cuenta bancaria de cobro.
2. **Crear los precios en modo real**: los de pruebas no existen allí. Mismas claves exactas
   (`yaqu_pro_monthly`, `yaqu_pro_annual`, `yaqu_founding_monthly`; Equipo y Empresa, según la
   decisión de arriba), en EUR y recurrentes, con el IVA como se decida. Recomendado: desde el panel de
   Stripe, poniendo la «lookup key» en cada precio. El script `setup-stripe-prices.mjs` también los
   crea, pero pide tener la clave real en el ordenador de quien lo corre.
3. **Crear el webhook en modo real**: `https://yaqu.app/webhooks/stripe` con los 7 eventos de arriba.
   Copiar su secreto de firma (`whsec_…`): el de pruebas no sirve.
4. **Guardar la configuración del portal de cliente en modo real** (el código lo abre en `POST /portal`).

### Lo que hace el fundador en Railway (producción)

5. `STRIPE_SECRET_KEY` → la clave secreta REAL. `STRIPE_WEBHOOK_SECRET` → el secreto del webhook REAL.
   Las pega él en Railway; nunca en el chat ni en el repo.
6. `STRIPE_PRICE_ID_PRO` y `STRIPE_PRICE_ID_PRO_ANNUAL`: **vaciarlas o poner los ID reales**. Un ID de
   pruebas con la clave real deja el respaldo roto.
7. Redesplegar (la configuración se lee al arrancar y los precios se guardan en memoria).

⚠️ La misma `STRIPE_SECRET_KEY` mueve también la tarjeta del cliente final (`payCard.routes.ts:108-109`)
y Connect. Antes del paso 5, comprobamos nosotros que el guard de la regla 23 (tarjeta solo con cuenta
conectada, SCRUM-130) está en verde en `main`. No medido hoy.

### Lo que comprobamos nosotros después

8. El arranque de producción no avisa de que falte `STRIPE_WEBHOOK_SECRET` (`env.ts:174-177`).
9. `GET /admin/billing/plans` con la cuenta +qa: 200 y los precios que dice el código.
10. En el panel de Stripe, un evento de prueba al webhook real llega con 2xx.
11. **La primera suscripción real** (dinero de verdad: la hace o la autoriza el fundador): el webhook
    pone el plan del comercio y el portal se abre. Nada de esto contra el comercio 47.

## Errores de la sesión (A9)

Ninguno propio en esta parte: todo lo que digo de Stripe y Railway lleva «no medido», porque no se ha mirado.

A9: sin fallo que generalice — lectura de código sin instrumento propio; las cifras salen de líneas citadas.
