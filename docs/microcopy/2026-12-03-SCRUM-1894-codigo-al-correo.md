# Código al correo: el correo del enlace y la pantalla de acceso

**Aprobado por el orquestador por delegación del fundador** el 3-dic-2026 — SCRUM-1656 comentario 23139
(uso nº34 de la delegación), sobre la propuesta de S1 para SCRUM-1894 (lote T1–T7, «tal cual, letra intacta»).

Excepción de carril (auth y `login.html` son de J3): SCRUM-1894 comentario 23138.

## Texto aprobado, literal

Correo del enlace de acceso (el asunto, el título y el botón no cambian). T1, seguido del código en negrita con un
espacio en medio («123 456»):

> ¿Vas a entrar desde otro aparato? Escribe este código en la pantalla de acceso:

T2, la nota del pie:

> El enlace y el código son de un solo uso y caducan en 15 minutos. Si no lo solicitaste, puedes ignorar este correo.

Pantalla de acceso (aparece después de «Enlace enviado»). T3, la etiqueta:

> Código del correo

T4, la ayuda:

> Si abres el correo en otro aparato, escribe aquí las 6 cifras.

T5, el botón y su texto mientras comprueba:

> Entrar con el código

> Comprobando…

T6, el error del código:

> El código no es correcto o ha caducado. Usa el del último correo o pide otro.

T7, el error de formato:

> Escribe las 6 cifras del código.

Cuando hay demasiados intentos se reutiliza el texto que ya existía, «Demasiados intentos seguidos. Espera unos minutos y
vuelve a intentarlo.» (`RESPUESTA_DEMASIADOS_INTENTOS` en `src/core/http/rateLimit.ts`): no es texto nuevo.

## Dónde se pinta

- T1, T2: `src/modules/auth/domain/auth.service.ts`, `issueLoginLink` (`bajoElBotonHtml` y `footnote`).
- T3, T4, T5: `public/login.html`, formulario `#codigo-form`; «Comprobando…» en `src/modules/auth/app/routes/loginNavegador.ts`.
- T6, T7: `message` de `POST /auth/codigo` (`src/modules/auth/app/routes/auth.routes.ts`); la pantalla lo pinta tal cual.

## Qué cambió

T2 sustituye a la nota anterior del correo, «Este enlace es de un solo uso y caduca en 15 minutos. Si no lo solicitaste,
puedes ignorar este correo.», que dejaba de ser verdad: ahora hay enlace y código.
