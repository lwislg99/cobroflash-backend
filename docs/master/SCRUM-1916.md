# SCRUM-1916 · El detalle del presupuesto sirve el número al que sale el WhatsApp (S1)

**Medido contra:** `origin/main` = `4a1f5f89f4faff484d9e8e571d155b7b2a6798f9` · 2026-12-02T18:44:16Z

Versión: Hotfix del piloto (SCRUM-1893)

A9: comprobación → `tests/scrum1916-numero-de-whatsapp-en-detalle.test.mjs`

Mutaciones: catálogo → `tests/scrum1916-numero-de-whatsapp-en-detalle.test.mjs`

Puesto S1, encargo del orquestador (hija de SCRUM-1907b, S2). Rama `scrum-1916-numero-de-whatsapp-en-detalle`.

## Qué pasaba

La confirmación de envío (1907b) tiene que decir a qué número sale el WhatsApp. `getQuoteDetailAdmin` (`quoteAdmin.ts`) servía del cliente `phone` y el booleano `tieneNumeroDeContacto` (SCRUM-1166), pero no el número. El envío escribe al móvil si lo hay y, si no, al fijo (`canalDeWhatsApp`). En la rama de S2, el front lo calculaba con una COPIA del criterio, y caía a solo el nombre porque el detalle no trae `mobile`. La hoja de «creado» del presupuesto rápido lee ese mismo detalle (`GET /admin/quotes/:id`): una sola cura sirve a las dos pantallas.

## Lo que se hizo

- `customer.numeroDeWhatsApp: canalDeWhatsApp(quote.customer) || null`, con la MISMA función que el envío. `null` si no hay número, nunca `''`. El `mobile` a secas sigue sin viajar (SCRUM-1166): la pantalla recibe la decisión, no los dos números.
- Nombre: `numeroDeWhatsApp`, el del encargo y el del front de S2. Ojo: la ficha del trabajo sirve el mismo dato como `customer.numeroWhatsApp` (`jobs.routes.ts:616`). Son dos nombres para lo mismo y no los he unificado.

## Medido (sin base: el delegado `quote` se dobla, como `scrum1166`)

- **Rojo:** 1/4. Pasaba solo el caso aditivo; el detalle servía `undefined`.
- **Verde:** 4/4. Fijo + móvil da el móvil; solo fijo, el fijo; ninguno o en blanco, `null`. Lo aditivo sigue: `phone`, `tieneNumeroDeContacto` y la ausencia de `mobile`.
- **Mutación:** catálogo de 1, una copia del criterio con el fijo primero. Muere (caen el 1 y el 3) y el fichero se restaura.
- **Regresión dirigida:** 37 ficheros que nombran `quoteAdmin`, el detalle o `canalDeWhatsApp`: 271/283 en verde, 0 rojos, 12 saltados.

**No medido:** yaqu.app; el front de S2 pintándolo.
