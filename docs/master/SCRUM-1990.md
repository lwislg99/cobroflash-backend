# SCRUM-1990 · El flaky nocturno de scrum1939: el tramo sembrado a `ahora − 1 h` caía AYER entre las 00:00 y las 01:00 de Madrid (S3)

**Medido contra:** `origin/main` = `18aa0d47b0143ede7b57278f28284ab2963fe69a` · 2026-12-09T07:05:32Z

Versión: 1.5 Subidas rápidas (SCRUM-1932)

A9: sin fallo que generalice — el defecto era de un test escrito antes de este ticket, y se cura y se prueba en rojo aquí; mi único tropiezo fue de herramienta (`[IO.File]` de PowerShell no sigue a `Set-Location`), y el control «CIEGO: no encuentro M1» del propio comando lo cazó antes de mutar nada.

La lección del defecto, para quien escriba el próximo test de tramos: un test que siembra instantes relativos a `Date.now()` contra una ruta que razona en el DÍA de una zona tiene una franja horaria roja. Se ancla dentro del día de esa zona y se prueba con el reloj en el borde (00:30 de la zona), no sólo a la hora a la que se escribe.

Puesto S3, encargo del orquestador (cabecera del 9-dic; firma SCRUM-1656 c.21408, delegación c.21978). Las dos mediciones independientes del defecto están en el ticket (c.23273). Rama `scrum-1990-flaky-medianoche`.

## El defecto

`tests/scrum1939-tiempo-del-parte.test.mjs`, test «② 🔴 TENENCIA», sembraba el tramo con `inicio = Date.now() − 1 h`. Entre las 00:00 y las 01:00 de Madrid ese inicio es del día ANTERIOR, y `POST /:id/tramos/parar` hace lo que debe (`partes.routes.ts`, `abiertoDeOtroDia`): pide la hora real de fin → `400 tramo_pide_hora_de_fin` → rojo. Dos daños:

- rojo en **cualquier PR** cuyo CI corra en esa franja (23:00-00:00Z en invierno);
- el **meta-guard parte 3** quedaba CIEGO en esa franja: con el test ya rojo de partida, la mutación M1 (`deleteMany` sin merchant) «caía», pero por la razón equivocada.

## La cura: en el TEST, la ruta no se toca (regla 38)

El inicio se siembra en `max(ahora − 1 h, 00:00 de hoy en Madrid)` y el fin, a medio camino entre el inicio y `ahora`. Lo que el fichero ya tenía (`D.vistaDeTramos(...).hoy` y `D.instanteEnPared`, del propio dominio) da la medianoche de Madrid con su cambio de hora, sin ayudante nuevo. Diff: 7 líneas en un solo test, con comentario que cita SCRUM-1990. Se descartó «00:05 de hoy» (lo que proponía el ticket): entre las 00:00 y las 00:05 el inicio quedaría en el FUTURO y `/parar` respondería `tramo_fin_antes_que_inicio`.

Límite, dicho: si el test corre en el mismo milisegundo de la medianoche de Madrid, inicio = ahora y `/parar` vería fin = inicio. Es una ventana de 1 ms al día.

## Probado EN ROJO

Reloj falso por `--import` (un `Date` desplazado que arranca a la hora pedida y sigue corriendo, con control positivo de que se aplicó), corriendo el fichero directamente con `node`:

| fichero | reloj (UTC) | Madrid | salida |
|---|---|---|---|
| VIEJO | 2026-12-08T23:30:00Z | 00:30 | **1** — `🔴 post /:id/tramos/parar contestó 400 {"error":"tramo_pide_hora_de_fin", …}` |
| VIEJO | 2026-12-09T11:00:00Z | 12:00 | 0 |
| NUEVO | 2026-12-08T23:00:00.200Z | 00:00:00.2 | 0 |
| NUEVO | 2026-12-08T23:30:00Z | 00:30 | 0 |
| NUEVO | 2026-12-08T23:59:30Z | 00:59:30 | 0 |
| NUEVO | 2026-12-09T11:00:00Z | 12:00 | 0 |
| NUEVO | 2026-07-14T22:30:00Z | 00:30 (verano, UTC+2) | 0 |
| NUEVO | reloj real | — | 0 (23 pass, 0 fail) |

**El meta-guard vuelve a ver:** M1 aplicada a mano en `partes.routes.ts`, build, y el test NUEVO a las 00:30 de Madrid → salida 1 con `🔴 /:id/tramos/:tramoId · parteTramo.deleteMany sin merchantId`, la aserción de la tenencia y no la del día. Restaurado (`git checkout`), rebuild y `git status` limpio salvo el test.

## Lo que queda FUERA

- No se ha barrido el resto de la tanda en busca de la misma familia (`Date.now() − N h` contra rutas que miran «hoy»). Si el orquestador lo quiere, es un censo aparte.
