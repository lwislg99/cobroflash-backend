# El primer día: la palabra del documento en Inicio e Informes

**Aprobado por el orquestador por delegación del fundador** el 2026-12-30 — SCRUM-1762 comentario 25437. Sólo los siete aplicados; los propuestos de abajo no están firmados.

«Presupuesto» sale donde el menú ya dice «Presupuestos» (España y Argentina). Donde dice «Cotizaciones» (México, Colombia, Perú y Chile) no
cambia la palabra. Los puntos 5 y 6 cambian para todos los países: quitan «funnel».

## Aplicados en el código

| Nº | Dónde | Antes | Después (España) | México y demás |
|---|---|---|---|---|
| 1 | `homeView.js`, actividad reciente, lector de pantalla | Cotización {n} de {cliente}, … | Presupuesto {n} de {cliente}, … | igual |
| 2 | `homeView.js`, actividad reciente | Cotización #{n} · {fecha} | Presupuesto #{n} · {fecha} | igual |
| 3 | `homeView.js`, servicios más vendidos, vacío | Sin cotizaciones aceptadas aún | Sin presupuestos aceptados aún | igual |
| 4 | `homeView.js`, presupuesto rápido, lector de pantalla | Modo de cotización | Modo de presupuesto | igual |
| 5 | `reportsView.js`, mientras carga | Cargando funnel… | Cargando… | Cargando… |
| 6 | `reportsView.js`, título de la tarjeta | Funnel de conversión · Presupuestos | Del envío al cobro · Presupuestos | Del envío al cobro · Cotizaciones |
| 7 | `reportsView.js`, rentabilidad por servicio, vacío | Aún no hay suficientes datos. Envía cotizaciones para ver estadísticas por servicio. | Aún no hay suficientes datos. Envía presupuestos para ver estadísticas por servicio. | igual |

Los dos literales que el guard de textos nuevos (`tests/scrum1634c-lo-nuevo-sin-firma-tumba.test.mjs`) busca en esta ficha, el 4 y el 6:

> Modo de {documento}

> Del envío al cobro · {documentos}

## Propuestos y NO aplicados

El asistente de inicio, la guía, el menú de plan y Clientes. Los tres primeros ficheros son de J3 y `customersView.js` es de J2. «Trial gratuito» lo
exige una prueba de `main` (`tests/scrum1623-plan-equipo-en-la-barra.test.mjs`).

| Dónde | Hoy | Propuesta (España) |
|---|---|---|
| `onboardingView.js:386` | Un catálogo te permite crear cotizaciones en segundos con autocompletado. | Un catálogo te permite crear presupuestos en segundos con autocompletado. |
| `onboardingView.js:434` | ¡Envía tu primera cotización ahora! 🚀 | ¡Envía tu primer presupuesto ahora! 🚀 |
| `onboardingView.js`, texto del último paso | …el cliente la recibe por WhatsApp y la firma con el dedo en segundos. | …el cliente lo recibe por WhatsApp y lo firma con el dedo en segundos. |
| `onboardingView.js:473` | 🚀 Enviar mi primera cotización | 🚀 Enviar mi primer presupuesto |
| `tutorial.js:25` | 📊 Aquí ves tu funnel de conversión y qué servicios te rentan más. | 📊 Aquí ves cuántos presupuestos salen adelante y qué servicios te rentan más. |
| `tutorial.js:167` | Pulsa "Nueva cotización rápida" en Inicio. | Pulsa "Nuevo presupuesto rápido" en Inicio. |
| `customersView.js:785` | …podrás enviarle cotizaciones profesionales por WhatsApp… | …podrás enviarle presupuestos profesionales por WhatsApp… |
| `app.js`, bajo el nombre, en el menú | Trial gratuito | Prueba gratuita |
