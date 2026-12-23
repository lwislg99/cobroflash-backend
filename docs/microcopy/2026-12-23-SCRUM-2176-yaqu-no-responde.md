# Los avisos de «YaQu no responde» al abrir la app · SCRUM-2176

**Firma sin constancia verificable todavía.** El orquestador dio los dos textos, literales, en el encargo de
SCRUM-2176 (23-dic-2026), con la delegación general de SCRUM-1656 comentario 21978. Falta el comentario de Jira
que lo diga: cuando exista, esta línea pasa a la forma de firma delegada del README, con su número.

## Textos, literales

Mientras se reintenta:

> YaQu no responde ahora mismo. Lo estamos intentando otra vez.

Agotados los intentos, con el botón «Reintentar» que ya existe:

> YaQu no responde ahora mismo. Vuelve a intentarlo en un minuto.

## Dónde se pinta

`public/dashboard/js/arranqueSinCobertura.js` — constantes `AVISO_REINTENTANDO` y `AVISO_NO_RESPONDE`. Las pinta
`app.js` (`pintarAvisoDeArranque`) arriba de la app, en el mismo aviso ámbar de SCRUM-918, cuando al abrir YaQu
GET /admin/me da 502, 503 o 504, o no contesta teniendo el móvil red.

## Qué cambia

Un 502 mandaba a la pantalla de Acceder con la sesión viva, y sin respuesta salía «Sin cobertura…» con el móvil
conectado. Ese texto (el de SCRUM-918) no cambia: se queda solo para
cuando el móvil no tiene red.
