# SCRUM-2072 · Rehacer `docs/COMO_FUNCIONA_YAQU.md` (el manual funcional en lenguaje llano)

**Medido contra:** `origin/main` = `bca6539c7c431e75ba4b580e9bb3228f31bede5e` · 2026-12-15T13:40:19Z (cabecera `Date:` de `gh api -i zen`)
A9: sin fallo que generalice — el único choque de la tanda fue de la premisa del encargo con la regla 24 del máster (abajo, «La premisa del encargo»), y se resolvió escribiendo el documento de forma que sea cierto en los dos estados; no hubo un paso mío que un guard pudiera haber parado

**Por qué:** el fundador preguntó el 15-dic si todo lo que tenemos está en algún conocimiento funcional. El
documento era del 22-jul-2026 y decía cosas falsas. Solo docs: ni `src/`, ni `public/`, ni `prisma/`, ni el máster.

## Qué cambia

`docs/COMO_FUNCIONA_YAQU.md` reescrito entero. Se conservan la cabecera y las tres reglas de mantenimiento;
la fecha pasa a 15-dic-2026. Estructura nueva: la frase (sin prometer cobro), un aviso de factura y cobro, el
flujo de hoy, una sección por entrada del menú en su orden (`public/dashboard/index.html`, `.sidebar-nav`), lo
que ve el cliente final, seguridad, «En camino» aparte y «Lo que YaQu NO es».

**Recuento:** 65 funciones descritas como vivas (4 de ellas solo en cuentas con la facturación activada:
Facturas, Cobros, Libro de registro y Facturas recibidas) y 10 en «En camino». Contadas a mano sobre los
puntos y párrafos de función del documento; «Seguridad y privacidad» no entra en la cuenta.

## Fuentes, y dónde vive en el código cada función que el documento da por viva

| sección | fichero en `origin/main` |
|---|---|
| orden del menú, qué es solo del jefe, qué se oculta sin facturación | `public/dashboard/index.html` (`data-rol`, `data-oculta-en-modo`) y `aplicarModoALaBarra` en `public/dashboard/js/app.js` |
| Inicio: resumen, «Para hoy», presupuesto rápido con 3 versiones, primeros pasos, bloques a elegir | `public/dashboard/js/homeView.js` |
| Solicitudes y zona de cliente | `public/dashboard/js/quoteRequestsView.js`, `src/modules/system/app/routes/customerPortal.routes.ts` |
| Trabajo que se abre solo al aceptar | `ensureJobForQuote` en `src/modules/jobs/domain/job.service.ts` |
| Nuevo trabajo sin presupuesto | `public/dashboard/js/jobNuevoModal.js` |
| estados, «Por hacer», volver a en curso, agendar, calendario, asignar | `public/dashboard/js/jobsView.js`, `jobDetailView.js`, `jobActionsRegistry.js`, `jobAgendar.js` |
| tipo de trabajo, eliminar | `public/dashboard/js/jobDetailView.js` |
| historial del trabajo | `public/dashboard/js/jobHistorial.js` |
| fotos (parte y trabajo) | `public/dashboard/js/parteFotos.js` |
| gastos del trabajo | `public/dashboard/js/gastosDelTrabajo.js` |
| parte: sin precios, tiempo, firmas, «Visita n de m» | `public/dashboard/js/parteDetailView.js`, `parteVisita.js` |
| firmar sin cobertura | `public/dashboard/js/colaDeFirmas.js`, `almacenLocal.js`, `estadoFirma.js`, `arranqueSinCobertura.js` |
| presupuesto: apartados, descuentos, margen, caducidad, dirección de obra, revisiones, plantillas, IVA | `public/dashboard/js/quoteApartados.js`, `quoteDescuentos.js`, `descuentoPorDefecto.js`, `formaDePagoPorDefecto.js`, `quoteMargen.js`, `quoteCaducidad.js`, `quoteAtajosVencimiento.js`, `quoteDireccionObra.js`, `quoteRevisiones.js`, `quotesTabs.js`, `tiposDeIva.js` |
| acciones del presupuesto (aprobación, enviar, duplicar, archivar, eliminar, albarán) | `public/dashboard/js/quoteActionsRegistry.js` |
| ver a quién va antes de enviar | `public/dashboard/js/confirmarEnvio.js` |
| recordatorio a las 24 h, una vez, en horario de día; caducidad sola | `src/modules/quotes/domain/reminder.service.ts`, `src/core/cron/cron.ts` |
| albaranes: lista, desde presupuesto, emitir, firmar aquí o a distancia | `public/dashboard/js/albaranesView.js`, `albaranDesdePresupuestoModal.js`, `albaranDetailView.js`, `src/modules/jobs/app/routes/albaranes.routes.ts` |
| copia firmada por WhatsApp (best-effort) | `src/modules/jobs/app/routes/albaranPublic.routes.ts` |
| Partes por valorar | `public/dashboard/js/parteOficinaView.js` |
| Facturas y Cobros | `public/dashboard/js/invoicesView.js`, `presupuestoDelTrabajo.js`, `cobrosView.js` |
| clientes: ficha, sitios, equipos, silenciar, importar, deshacer, borrar en bloque | `public/dashboard/js/customersView.js`, `customerDetailView.js`, `importadorVistaPrevia.js`, `borradoEnBloque.js` |
| productos, proveedores, gastos, informes | `public/dashboard/js/productsView.js`, `providersView.js`, `expensesView.js`, `reportsView.js` |
| libro de registro y facturas recibidas | `public/dashboard/js/libroRegistroView.js`, `facturasRecibidasView.js` |
| equipo, planes | `public/dashboard/js/teamView.js`, `plansView.js` |
| configuración y sus pestañas | `public/dashboard/js/settingsSubmenus.js`, `settingsView.js` |
| Tu página pública y «Que te recomienden» (SCRUM-2062, `bca6539c7`) | `public/dashboard/js/settingsView.js`, `src/modules/system/app/routes/quoteDecisionNavegador.ts`, `docs/master/SCRUM-2062.md` |
| Descargar datos | `public/dashboard/js/exportView.js` |
| buscador, primer arranque, consejos, resumen semanal | `public/dashboard/js/globalSearch.js`, `onboardingView.js`, `tutorial.js`, `src/core/cron/cron.ts` |
| el cliente contesta en el chat, aviso al profesional, BAJA | `src/modules/whatsappBot/app/routes/whatsappIncoming.routes.ts` |
| técnico sin costes ni márgenes | `public/dashboard/js/economiaVisible.js` |

Además: `panel-yaqu/versiones.json` (piezas `"e":"produccion"`, leído el 15-dic; fuera del repo) y
`docs/producto/ESTADO-DEL-PRODUCTO.md` (medida del 29-oct y foto del 11-nov).

«En camino», de dónde sale cada fila: voz y bot, `src/core/flags.ts` (`VOICE_QUOTE_ENABLED`,
`VOICE_ALBARAN_ENABLED`, `BOT_INBOUND_ENABLED`, `MAINTENANCE_ENABLED`, todos OFF por defecto); IA de líneas,
`src/modules/ai/app/routes/ai.routes.ts` (503 sin clave) y la pieza SCRUM-2059 de `versiones.json`; volver a
llamar, `public/dashboard/js/clienteVolverALlamar.js` cargado en `index.html` y sin ruta ni columna en el
esquema; importador de productos y lista de espera, piezas SCRUM-2050 y SCRUM-2063 de `versiones.json`.

## Afirmaciones del documento viejo que se quitan por falsas

1. «YaQu … presupuesta, documenta el trabajo hecho **y cobra**» y «el camino corto entre "he hecho el trabajo"
   y "**me han pagado**"».
2. El flujo con «6. COBRO» y «5. JUSTIFICANTE/FACTURA» como pasos de todos.
3. «Hoy YaQu emite **justificantes de cobro**»: en modo justificante la regla 24 no deja emitir ningún documento.
4. Métodos de cobro «Tarjeta (enlace de pago…)», «Bizum», «Transferencia» y los planes de cobro por tramos
   como algo de todos; el cobro con tarjeta no está para nadie.
5. «Los mensajes usan plantillas aprobadas por Meta, lo que **garantiza que llegan**».
6. «**No es un ERP**»: el fundador lo retiró el 17-sep-2026 (`docs/equipo/limites-del-fundador.md`, «Qué es YaQu»).
7. «Emitir documentos de cobro, marcar como pagado» como acciones del administrador de toda cuenta.
8. En «En camino» había cosas que ya funcionan: la distinción «varios avisos sueltos / una obra larga» (ya en
   la ficha del trabajo) y la exportación de datos («Descargar datos»).
9. «Recordatorios de pago: se puede recordar un cobro pendiente por WhatsApp con un toque» como función de todos.

Y se quitan, sin decir que sean falsas, porque no las he encontrado en el código: factura de anticipo,
recibo domiciliado (SEPA), certificaciones de obra y bandeja de partes con aviso del plazo legal.

## La premisa del encargo

El encargo dice que en España los profesionales reales tienen `INVOICING_ES_ENABLED` en OFF. El máster (regla
24, Parte I) lleva desde el 21-nov-2026 la excepción firmada en SCRUM-1779 c.22289: el interruptor en ON para
todos los comercios ES en producción antes de SIF-1, con `SIF_ENABLED` en OFF (facturas sin VeriFactu).
`docs/master/SCRUM-1779.md` (1779g) dice que la variable de Railway la pone y la comprueba el fundador, y
ninguna sesión la ha leído. `CLAUDE.md` sigue con la forma vieja (derivado, regla 35).

Por eso el documento no afirma ni lo uno ni lo otro: describe Facturas, Cobros, Libro de registro y Facturas
recibidas como «solo con la facturación activada», que es lo que hace el código
(`data-oculta-en-modo="receipt"`), y deja en «En camino» la factura con VeriFactu y el cobro por YaQu con
tarjeta, Bizum desde enlace, señal y recordatorios de pago. Si el orquestador quiere otra redacción, es un
cambio de este documento, no del código.

## Sin verificar

- El valor de `INVOICING_ES_ENABLED`, `SIF_ENABLED`, `BIZUM_MANUAL_ENABLED`, `PUBLIC_PROFILE_ENABLED` y de
  los flags de voz, bot y mantenimientos en las variables de Railway de producción: «construido y apagado» sale
  de los valores por defecto de `src/core/flags.ts` y de `versiones.json`, no de producción.
- Nada se ha visto en yaqu.app en esta tanda: todo está leído en el código de `origin/main`.
- Que la copia firmada del albarán llegue: el código la manda «best-effort» y el documento dice «intenta».

## Tests

- `npm run guards:entrada`: ver la salida en el comentario de entrega.
- `npm test` NO se ha corrido: el worktree nace sin `dist/` y sin `node_modules/`, y el encargo prohíbe
  instalarlos o enlazarlos. Es un PR solo de docs; lo mide el obligatorio de CI.
