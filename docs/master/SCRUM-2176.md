# SCRUM-2176 · Abrir YaQu mientras el servidor no responde

**Medido contra:** `origin/main` = `449f9e52d38f0e39b0e2609447b812d807a09c42` · 2026-12-23T21:47:33Z

A9: comprobación → `tests/scrum2176-arranque-aguanta-un-corte.test.mjs`

Mutaciones: catálogo → `tests/scrum2176-arranque-aguanta-un-corte.test.mjs` (11 en `MUTACIONES_QUE_ME_TUMBAN`).

**Skill UI:** cargada

## El defecto

Abrir la app durante un despliegue: con un 502 se acababa en la pantalla de Acceder con la sesión viva; sin
respuesta salía «Sin cobertura…» con el móvil conectado; y nada se recuperaba solo (medida de S3, comentario 24413).

## Lo que cambia (solo el panel)

- 502, 503 y 504 en GET /admin/me ya no llevan a Acceder: se abre con la copia local y un aviso propio. El resto de
  respuestas (400, 401, 403, 404, 429, 500…) sigue como estaba. En un 500 ha contestado YaQu, no el intermediario.
- Se vuelve a pedir /admin/me a los 2, 4, 8 y 15 s y se para. Las esperas (2, 2, 4 y 7 s) cuentan desde que acaba el
  intento anterior: nunca hay dos a la vez, y si cada intento agota su plazo de 10 s la serie se alarga.
- La vuelta de la red o cualquier «Reintentar» de la pantalla corta la espera y empieza la serie otra vez.
- Al contestar: se quita el aviso, se vuelve a pedir la precarga de albaranes (GET) y se carga el Inicio. No se carga
  si hay un campo activo, la firma o una ventana abierta, ni si la persona está ya en otra pantalla.
- «Sin cobertura…» sale solo si no hubo respuesta y el navegador dice que no hay red. Ahí no se insiste: se espera a la red.
- Una respuesta que llega después de «Salir» no vuelve a guardar la copia de la sesión que se acaba de borrar.
- Al recargar, Chrome recolocaba la página debajo del aviso y lo tapaba (5 de 24 recargas a 1280). Mientras está el
  aviso, esa recolocación se apaga: 0 de 40.

Textos: `docs/microcopy/2026-12-23-SCRUM-2176-yaqu-no-responde.md`.

## Antes y después (navegador, 390 px, corte de 10 s, datos guardados, en local)

| qué falla | antes | después |
|---|---|---|
| La API da 502 o 503 | Acceder, y ahí se queda | aviso; el Inicio vuelve solo a los 15 s |
| Igual, sin copia guardada | Acceder | aviso; arranca solo a los 15 s |
| La API corta la conexión | «Sin cobertura…», no vuelve | aviso; vuelve solo a los 15-16 s |
| Igual, sin copia guardada | «Sin cobertura…» e Inicio vacío | aviso; arranca solo a los 15 s |
| La API no contesta | datos a los 10 s con «Sin cobertura…» encima para siempre | datos a los 10 s; el aviso se va a los 12 s |
| Corte de 25 s | no vuelve | a los 15 s para y sale «Reintentar», que lo trae todo |
| Móvil sin red | «Sin cobertura…»; al volver la red el Inicio sigue sin datos | «Sin cobertura…»; al volver la red se carga |
| 502 solo en los datos del Inicio | «No pudimos cargar tus métricas…» + Reintentar | igual |
| 502 también en la página | el 502 crudo | igual (servidor y service worker, fuera de este ticket) |
| YaQu ya abierto y se vuelve al Inicio con 502 | «No pudimos cargar tus métricas…» + Reintentar | igual |

## Límites

- «El navegador dice que no hay red» falla hacia un lado: con una wifi sin salida dice que sí la hay, y saldría «YaQu no responde».
- Tras recuperarse con la copia, el rol y los interruptores siguen siendo los de la copia hasta la siguiente carga,
  como ya pasaba en SCRUM-918.

## La prueba que cambia, con su autorización (regla 41)

`tests/scrum918-arranque-sin-red.test.mjs` exigía que un 502 llevara a Acceder, que es el fallo de este ticket. Sale
SOLO el 502; 401, 403 y 500 se quedan. Lo que hacen 502, 503 y 504 lo fija `scrum2176`.

Autorizado por escrito por el fundador en la ventana del orquestador: «sube el 2176 y cambia esa prueba»
(uuid 90d5c186-b977-479a-8d14-f7b3cb01ed07, 2026-12-23T22:33:39.719Z).

# SCRUM-2176b · Sin red o con el servidor caído sale la última copia del panel

**Medido contra:** `origin/main` = `275e7103aa2895030efc0411e5d4fd667e1fceec` · 2026-12-24T01:51:55Z

A9: comprobación → `tests/scrum2176b-la-copia-del-panel.test.mjs`

Mutaciones: catálogo → `tests/scrum2176b-la-copia-del-panel.test.mjs` (5 en `MUTACIONES_QUE_ME_TUMBAN`).

**Skill UI:** no cargada · solo cambia `public/sw.js`, que no pinta nada

## El defecto

Medida de S3 (comentario 24510): sin red salía la copia del día en que se instaló la app, no la última; y un 502 en un
solo fichero durante un despliegue dejaba la pantalla rota hasta recargar.

## Lo que cambia

- Una copia por fichero, guardada por su ruta sin `?v=`: cada versión pisa a la anterior.
- 🔴 **Con 502, 503 o 504 sale la copia.** Sin copia, la respuesta tal cual. Un 4xx o un 500 llegan siempre como son.
- Solo se guardan los ficheros del panel: `/dashboard/`, `/fonts/`, `/icons/`, `/tokens.css` y `/manifest.json`.
- 🔴 **Sin red ya no se abren la portada, Acceder, `/cliente`, `/pay` ni `/albaran`.** Esas páginas llevan datos de
  clientes y dejan de guardarse en el aparato; la portada y Acceder quedan fuera porque la lista dice solo lo que sí se guarda.
- Al actualizarse se borran las copias de antes (`yaqu-v4`), también las que llevaban datos de clientes.

## Medido

- Con el `sw.js` de main caen los 6 casos; con el nuevo pasan los 6 y mueren las 5 mutaciones.
- Chromium de verdad, 13 comprobaciones de 13: la app instalada se actualiza sola en 3 s
  (`docs/master/evidencias/SCRUM-2176/banco-sw.mjs`).
- No medido: un móvil real ni yaqu.app.

| aceptación | dónde se ve |
|---|---|
| Sin red sale la última versión vista | `tests/scrum2176b-la-copia-del-panel.test.mjs` ① |
| Un 502, 503 o 504 no rompe la pantalla | el mismo, ② |
| Ninguna ruta de datos se guarda | el mismo, ④ |
| Visto en yaqu.app | NO HECHO → al servirse, S3 |
