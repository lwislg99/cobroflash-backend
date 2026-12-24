# Parar el tiempo del parte sin cobertura

**Aprobado por el orquestador por delegación del fundador** el 2026-12-24 — SCRUM-1656 comentario 24923.

## 1 · En la ficha del parte, bajo el botón del tiempo

`public/dashboard/js/parteDetailView.js`. Sale cuando se ha pulsado «Parar» y aún no ha llegado a YaQu. Se quita solo al subir.

> Parado a las {hora}. Se subirá cuando vuelva la conexión.

- La hora es la de cuando se pulsó.
- «cuando vuelva la conexión» es la forma ya firmada en SCRUM-918.

## 2 · Al cerrar sesión con un paro sin subir

`public/dashboard/js/app.js`. Antes se intenta subir; solo se pregunta si no se puede. Es la misma pregunta que ya se hace con las firmas sin subir.

> Has parado el tiempo de un parte y aún no se ha subido. Si cierras sesión ahora, se pierde la hora a la que paraste. ¿Cerrar sesión?

Si el servidor no acepta el paro se dice «No se ha podido guardar el cambio — vuelve a intentarlo», que ya está firmado.
