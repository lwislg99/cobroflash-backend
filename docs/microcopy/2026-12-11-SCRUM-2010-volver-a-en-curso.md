# «Volver a en curso» en el «⋯» de la ficha del trabajo · SCRUM-2010 B2

**Aprobado por el fundador** el 2026-12-11 — SCRUM-2010 comentario 23383.

El comentario transcribe la decisión del panel local (`D:/MILLONARIO/cobroFlash/panel-yaqu/eventos.log`, item
`go-2010-reabrir`, respuesta `go`, `2026-12-11T07:16:35.528Z`). La tarjeta decía: «Si dices que sí, también firmas
el texto «Volver a en curso»». Lo escribe aquí la sesión que lo aplica (S4), cuando entra en el código.

## Texto aprobado, literal

> Volver a en curso

`public/dashboard/js/jobDetailView.js`, botón del «⋯» de la cabecera de la ficha del trabajo (registro
`btnVolverAEnCurso` en `jobActionsRegistry.js`), solo con el trabajo `terminado`. Manda
`PATCH /admin/jobs/:id {status:'en_curso'}` (contrato de B2 en `docs/master/SCRUM-2010.md`).

No estrena ningún otro texto: al acertar no hay aviso (la ficha se relee) y el fallo sale por `mensajeDeFallo`,
como el resto de acciones de la ficha.
