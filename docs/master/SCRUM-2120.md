# SCRUM-2120 · El uso de WhatsApp del mes, contra el tope del plan (servidor) (S1, 21-dic-2026)

**Medido contra:** `origin/main` = `e7a71c1789201fbfdef36f2187be8a276b689776` · 2026-12-21T22:00:39Z

Solo lee la tabla de mensajes. No cambia ningún envío, ni el tope diario, ni el esquema, ni
`src/integrations/whatsapp.ts`. W2 dice aviso, nunca corte: esto es la cifra para avisar.

## PASO 0 · qué era verdad del ticket

El ticket decía que nadie lee `waFairUseMonthly`, y era verdad. También que faltaban el contador y el
aviso, y eso no: están desde A9.3. `GET /admin/metrics/whatsapp` cuenta las plantillas del mes del
comercio, y `renderWaFairUseCard` (`public/dashboard/js/settingsView.js:1368`) las pinta y avisa desde
el 80 %. Leyendo las dos puntas salen tres defectos:

1. La tarjeta lleva `FAIR_USE = 300` escrito a mano (`settingsView.js:1369`). A un plan Equipo, que
   tiene 1.000, le dice 300 y le avisa con 240.
2. Cuenta `month.total`, que incluye las plantillas que el proveedor rechazó.
3. Si la base no contesta, el servicio devuelve ceros y la tarjeta diría «0 de 300»: «no pude mirar»
   contado como «no has gastado nada».

## Qué cambia

`GET /admin/metrics/whatsapp` (la misma ruta, solo admin, por `req.merchantId`) entrega un campo más:

    fairUse: { used: number, limit: number } | null

- `limit` sale de `getEntitlements(plan)`, el único sitio donde el plan se traduce a límites (regla 34).
- `used` son las plantillas del mes **del comercio** (su zona horaria) con identificador del proveedor o
  todavía en `queued`. Es la misma definición que el tope diario: `plantillasDeHoy` y el mes la piden
  ahora a una sola función, `plantillasDesde`.
- Los avisos al profesional (`merchant_alert_es`) cuentan: también se pagan (SCRUM-1597 c.20635).
- `null` cuando no se pudo contar.

Lo que ya había en la respuesta no se mueve (`month`, `byTemplate`, `alert`, `channel`).

`getEntitlements` avisa en el log cuando un plan no existe, y su comentario pedía agruparlo si se
llamaba en cada petición. Ahora tiene dos llamantes: invitar, y estas métricas, que corren al abrir
Configuración o Informes. No es cada petición; el comentario lo dice.

## Lo que falta: la pantalla (S2)

Hasta que la tarjeta lea `fairUse`, **en pantalla no cambia nada**. S2 tiene que:

- pintar `fairUse.used` de `fairUse.limit`, sin el 300 a mano;
- con `fairUse: null`, no enseñar la cifra;
- pasado el tope, el texto firmado por el orquestador el 21-dic-2026 (delegación SCRUM-1656 c.21978):
  «Este mes has pasado el uso razonable de tu plan. No se corta nada: si tu volumen crece, hablamos.»

## Pruebas

`tests/scrum2120-uso-de-whatsapp-con-el-tope-del-plan.test.mjs`: 5 casos sobre las funciones reales de
`dist/`. Antes del arreglo, 5 de 5 en rojo; después, 5 de 5 en verde. Mutaciones: 3 de 3 caen, y las 2 de
`scrum1522b`, que comparte la función, siguen cayendo.

| qué se pide (el encargo; el ticket no traía aceptación) | dónde se ve |
|---|---|
| contar por comercio las plantillas del mes | `tests/scrum2120-uso-de-whatsapp-con-el-tope-del-plan.test.mjs`, «sólo cuenta ESTE comercio, ESTE mes» |
| exponer usadas / tope del plan | el mismo fichero, «el tope es el del plan» |
| aviso, nunca corte | el mismo fichero, «aviso, NUNCA corte» |
| el aviso en pantalla con el tope del plan | NO HECHO → S2, en este mismo ticket |

A9: sin fallo que generalice — la premisa se comprobó antes de escribir código, y cambió el encargo.

## SCRUM-2120b · S2 · la tarjeta «WhatsApp este mes» lee el tope del plan · rama `scrum-2120b-tarjeta-uso-razonable`

**Medido contra:** `origin/main` = `ba7c9f1ac65bbb5ce7813994380dd355c5e3b308` · 2026-12-23T00:58:44Z

Versión: mantenimiento (SCRUM-1859)

**Skill UI:** cargada (yaqu-premium-ui), ANTES de tocar `public/`. 0 CSS nuevo, 0 `style=` nuevos.

Mutaciones: catálogo → `tests/scrum2120b-tarjeta-uso-razonable.test.mjs`

A9: sin fallo que generalice — el primer rojo no valía (el banco no agrega `textContent`, límite 4 de su cabecera, ya escrito); se vio al no ponerse verde y se repitió el rojo contra `main`.

`renderWaFairUseCard` (`public/dashboard/js/settingsView.js`) deja el 300 escrito a mano y pinta `fairUse.used` de
`fairUse.limit`. Con `fairUse: null` no sale la tarjeta entera, como ya pasaba si la petición fallaba: cuando el servidor no
pudo contar, las demás cifras de esa respuesta también son ceros que nadie ha medido. Pasado el tope sale el texto firmado
(`docs/microcopy/2026-12-21-SCRUM-2120-uso-razonable-pasado.md`); justo en el tope sigue el de «cerca», que no cambia.

Medido en yaqu.app con la cuenta +qa (46), plan de 1.000, sirviendo el fichero de la rama, a 390 y 1280:

| caso | antes (producción) | con la rama |
|---|---|---|
| uso real | «6 de 300» | «6 de 1000» |
| 850 de 1000 | «6 de 300» | aviso de «cerca», barra al 85 % |
| 1412 de 1000 | «6 de 300» | el texto firmado, barra al 100 % |
| no se pudo contar | «6 de 300» | sin tarjeta y sin cifra |

0 desbordes en los ocho. Los tres últimos casos cambian `fairUse` en la red: +qa no tiene ese uso.

| aceptación | dónde se ve |
|---|---|
| la tarjeta lee `fairUse` y no el 300 | `tests/scrum2120b-tarjeta-uso-razonable.test.mjs`, «el tope es el que manda el servidor» |
| con `null`, ninguna cifra | el mismo fichero, «si no se pudo contar» |
| pasado el tope, el texto firmado | el mismo fichero, «pasado el tope» |
| visto en yaqu.app con +qa | tras el despliegue, en el comentario de Jira |