# SCRUM-1894 · Entrar con el CÓDIGO del correo, además del enlace (S1, excepción de carril J3)

**Medido contra:** `origin/main` = `09107f55bc22a56655c59fe30849b444c023f292` · 2026-12-03T13:31:21Z

Versión: Hotfix del piloto (SCRUM-1893)

**Skill UI:** no cargada · un campo de formulario en `login.html` con las clases que ya tiene `auth.css`, sin CSS ni tokens nuevos. Falta mía: la skill es obligatoria antes de tocar UI y no la cargué; J3, dueño de la pantalla, está invitado a revisarla en el PR (SCRUM-1894 c.23138)

A9: comprobación → `tests/scrum1894-codigo-al-correo.test.mjs`

Mutaciones: catálogo → `tests/scrum1894-codigo-al-correo.test.mjs`

Puesto S1, encargo del orquestador (3-dic, tarde). Rama `scrum-1894-codigo-al-correo`.
**Excepción de carril:** `src/modules/auth/**` y `public/login.html` son de J3 (`docs/equipo/dos-equipos.md` :127 y :148).
S1 lo dijo antes de escribir una línea (A20); el orquestador declaró la excepción, puntual y solo para este ticket, en
SCRUM-1894 c.23138, con la invitación a J3 a revisar el PR. Diseño y textos T1–T7 firmados por delegación en SCRUM-1656
c.23139 (uso nº34): ficha `docs/microcopy/2026-12-03-SCRUM-1894-codigo-al-correo.md`.

## Lo medido antes de tocar

- `POST /auth/login` → `requestMagicLink` crea una fila `AuthSession` con `type='magic_link'`, un token de 32 bytes
  aleatorios y `expiresAt` a 15 min (`MAGIC_LINK_TTL_MS`), y manda el correo «Tu enlace de acceso a YaQu».
- `GET /auth/verify` → `verifyMagicLink`: un solo uso (`usedAt`), caducidad y sesión de 30 días.
- Límites: envío 5/15 min por IP+correo; canje 30/15 min por IP. Son en memoria (una instancia de Railway).
- Las invitaciones al equipo usan la MISMA clase de fila (`magic_link`), pero duran 7 días.

## Qué cambia

| Pieza | Qué hace |
|---|---|
| `codigoDelEnlace(token)` (interna) | 6 cifras sacadas de `sha256` del token. Sin columna ni fila nueva: misma fila, mismos 15 min, mismo `usedAt`. El test la recalcula con su propia copia (oráculo aparte) |
| `canjearCodigoDeAcceso(email, codigo)` | busca la cuenta como `requestMagicLink` (dueño > operario; suspendido = no existe); solo vale el código del **último** correo de acceso (las invitaciones no cuentan); compara en tiempo constante; gasta la fila con una escritura condicional (`usedAt: null` y sin caducar) |
| `POST /auth/codigo` | 400 si el código está mal escrito (T7) · 401 idéntico para «no existe» y «no vale» (T6) · límites: 5/15 min por IP+correo **y** 5/15 min por correo venga de la IP que venga → como mucho 5 intentos por código |
| Correo del enlace | T1 + el código en negrita bajo el botón (sin `style=`: lo vigila `scrum1866`); T2 sustituye a la nota de caducidad |
| `login.html` + `loginNavegador.ts` | formulario `#codigo-form` (T3–T5), oculto hasta enviar el enlace; tolerante a un `login.html` viejo en caché |
| `verifyMagicLink` | sin cambio de conducta: lo que pasa tras gastar la fila se extrae a `abrirSesionDesde`, compartido con el código |
| `RESPUESTA_DEMASIADOS_INTENTOS` (`rateLimit.ts`) | el 429 de siempre, exportado para que el tope por correo no copie el texto a mano |
| `publicAccessDeclarations.ts` · `scrum334` | `/auth/codigo` declarada (`token`) y con su base jurídica de lector de correo (6.1.b: entra en su propia cuenta; no persiste el correo) |

## Tests

- `tests/scrum1894-codigo-al-correo.test.mjs`: 15 casos, sin red y con Prisma doblado en memoria. Cubren el código en el
  correo, abrir sesión y gastarse, que gastar el enlace mata el código, solo el último correo, el caducado, la invitación,
  que no delata cuentas, el código mal escrito, los dos topes y la pantalla en un DOM de banco.
- **Rojo:** el test se escribió junto al código, no antes; el rojo se demostró por mutación sobre `dist/` (base 15/0 con
  la pantalla, 12/0 antes de ella). Mueren las cinco: cualquier correo vale · no se gasta · la invitación cuenta · sin
  tope por correo · correo sin código. Las cuatro primeras están en `MUTACIONES_QUE_ME_TUMBAN`.
- Tres guards ajenos cayeron y se arreglaron **en el código**: `scrum275` (el 429 nuevo sin `message` visible → campos
  explícitos) y `scrum243` (al extraer `abrirSesionDesde`, la lectura por token de `verifyMagicLink` dejó de mencionar
  `merchantId` → se pasan los dos campos explícitos; el censo NO sube). `scrum334` pide declarar la base jurídica de una
  ruta pública nueva que lee un correo, y se declaró (es su mecanismo, no un relajo).
- Los 41 ficheros que tocan auth, login, rateLimit, declaraciones públicas y la plantilla de correo: 297 pass, 0 fail y 4 saltados declarados.

## Lo que NO se ha hecho

- El estilo del formulario usa las clases que ya hay en `auth.css` (J3): sin CSS nuevo. Si J3 quiere ajustar el espaciado, es suyo.
- Los límites siguen en memoria, como los de siempre: con dos instancias de Railway, cada una tendría sus 5 intentos.
- yaqu.app: sin verificar hasta el merge (hace falta un correo real: Resend en producción).
