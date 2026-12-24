# SCRUM-1961 · Con los envíos apagados, los avisos al profesional salen

**Medido contra:** `origin/main` = `d80dee24e44bb40ff2a14e9dfc6b2553db53215b` · 2026-12-24T03:41:24Z (hora de GitHub).

**La tabla del guard se completó después, con permiso escrito:** está en «Lo que falta».

## Qué pasaba

La fila P de `OUTBOUND_TO_CUSTOMERS_ENABLED` dice que apagar los envíos «no corta avisos al merchant». Tres avisos se
cortaban porque no declaraban la exención que lee la puerta (`exentoDeLaPuerta`, SCRUM-1953):

| aviso | destinatario, leído en el código |
|---|---|
| la propuesta de mantenimiento, con botones (`maintenance.service.ts`, `runMaintenanceProposals`) | `proPhone` = `merchant.whatsappPhone` |
| la respuesta a esos botones (`maintenance.service.ts`, `handleMaintenanceButton`) | `proPhone` = `merchant.whatsappPhone`; además, si quien pulsa no es ese teléfono, sale antes sin contestar |
| «pendiente de tu aprobación» (`quotes.routes.ts`, `POST /quote/create`) | `adminPhone` = `merchant.whatsappPhone` |

Los tres van al negocio; ninguno a un cliente.

## Lo que cambia

Los tres llevan `exentoDeLaPuerta: 'aviso-al-merchant'`, el único valor de `MotivoExencionPuerta`. `whatsapp.ts` no se
toca, y no hay textos nuevos.

## Lo que falta: la tabla del guard de SCRUM-1953

`tests/scrum1953-la-puerta-corta-las-ocho-vias.test.mjs`, caso «la exención de la puerta sólo la declaran los avisos al
teléfono del merchant», sale en ROJO: su tabla `DECLARADAS` es una lista cerrada, y cada exención nueva entra en ella a
mano con su destino leído. El encargo prohíbe añadir excepciones a un guard sin permiso, así que no se ha tocado. Con el
visto bueno, serían estas dos filas:

    { fichero: 'src/modules/maintenance/domain/maintenance.service.ts', destino: 'proPhone', veces: 2 },
    { fichero: 'src/modules/quotes/app/routes/quotes.routes.ts', destino: 'adminPhone', veces: 1 },

**HECHO el 24-dic-2026.** Añadidas con el sí escrito del fundador en la ventana del orquestador
(2026-12-24T03:56:12.165Z, uuid `13b56050-1b28-4831-a0c4-6f0f18f0a9d3`): «sí a las tres: cambia los avisos del libro y su
prueba, apunta «voy de camino» en el documento maestro, y añade los tres avisos al negocio a la lista de la prueba».

## Aceptación

| aceptación | dónde se ve |
|---|---|
| con los envíos apagados, los tres avisos al profesional salen | los tres primeros casos de `tests/scrum1961-avisos-al-pro-con-envios-apagados.test.mjs`, en rojo antes del arreglo (`envios_apagados`) |
| un mensaje a un cliente sigue cortado | el cuarto caso, con su control: con los envíos encendidos sí le llega |
| el guard de SCRUM-1953 en verde | las dos filas de `DECLARADAS`, con el permiso de abajo |
| visto en producción | NO HECHO → sin desplegar |

Mutaciones: catálogo → `tests/scrum1961-avisos-al-pro-con-envios-apagados.test.mjs`

A9: comprobación → `tests/scrum1961-avisos-al-pro-con-envios-apagados.test.mjs`
