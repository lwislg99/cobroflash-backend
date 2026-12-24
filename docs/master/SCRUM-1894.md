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

## SCRUM-1894b · revisión J3 (solo lectura, 4-dic)
**Medido contra:** `origin/main` = `5e949567ad1b7e22f2a33b858356a06e01872221` · 2026-12-04T17:02:30Z

Versión: Hotfix del piloto (SCRUM-1893)

Puesto J3 (dueño de `src/modules/auth/**` y `login.html`), invitado en c.23138; encargo del orquestador como punto ③ de
SCRUM-1948. Solo lectura: ningún fichero de `src/`, `public/` ni `tests/` cambia. Todo se midió sobre `dist/` de mi árbol
(`tsc --noCheck`), con Prisma doblado en memoria; nada contra yaqu.app ni staging. Los textos firmados están en
**SCRUM-1656** c.23139 (el encargo los situaba en SCRUM-1894, que solo tiene c.23138 y c.23148).

| punto | veredicto | lo medido |
|---|---|---|
| ① el código | OK | 6 cifras de `sha256` de un token de `crypto.randomBytes(32)`; no se guarda (sale del token, que ya se guardaba en claro, como antes); `timingSafeEqual` con longitud comprobada. Sesgo del `% 1e6`: 4.295 frente a 4.294 preimágenes, despreciable |
| ② caducidad y un uso | **DEFECTO** | gastar el código desactiva el enlace y al revés, pero solo si no se cruzan: `verifyMagicLink` lee y luego escribe SIN condición. Ver reproducción 1. Segundo correo: el código del anterior muere; su ENLACE sigue valiendo (comportamiento previo del enlace) |
| ③ topes | **DEFECTO** | el tope por correo va antes de leer la base (OK) y el 429 es `RESPUESTA_DEMASIADOS_INTENTOS` (OK), pero la ventana es FIJA desde el primer intento, no deslizante: caben **9** intentos sobre un mismo código, no «como mucho 5». Ver reproducción 2. Contadores en un `Map` del proceso: un redespliegue los pone a cero (leído, no medido) |
| ④ enumeración | OK, con nota | 401 idéntico en los cuatro casos. Idas a la base: no existe 2 · dueño con código malo 2 · operario suspendido 2 · **operario activo 3**. El tiempo real NO lo medí (sin Postgres); `/auth/login` ya espera al envío del correo, que pesa mucho más |
| ⑤ logs | OK | en el tramo, un solo `console.error` con `err?.message`; en el servicio, solo `maskEmail`. Sin medir: si un error de Prisma cita sus argumentos (el correo) en `message` |
| ⑥ pantalla | OK en textos; 2 avisos | T3–T7 iguales byte a byte a c.23139 (`grep -F`); `inputmode`, `one-time-code`, `label`, `aria-describedby` y anillo de foco (`input:focus`) presentes. Avisos: al destaparse el formulario el foco NO va a `#codigo` (el email queda deshabilitado), y `#codigo-form` no tiene regla en `auth.css` (la etiqueta pega con el botón de arriba). 44 px y contraste: NO medidos en navegador. Sin JS no funciona, igual que el enlace |
| ⑦ el test | OK, con huecos | base 15/0; las cinco mutaciones nombradas siguen tumbándolo (cada una con su caso). No cubre: operario ni suspendido (su doble de `teamMember` da siempre `null`), la carrera, la ventana fija, los logs, el foco ni el segundo correo |

**Reproducción 1 (②).** `docs/master/evidencias/SCRUM-1894b/sonda1894.mjs` (salida al lado): fila viva; el enlace lee la fila, el código la gasta, el enlace la
vuelve a gastar → `{"codigoAbre":true,"enlaceAbre":true,"sesionesCreadas":2}`. Control, sin cruzarse →
`{"enlaceAbre":true,"codigoAbre":false,"sesionesCreadas":1}`. Arreglo probable: el mismo `updateMany` condicional en `verifyMagicLink`.

**Reproducción 2 (③).** `hitRateLimit` con el reloj doblado: 1 intento en t0, el correo en t0+1 s, 4 intentos en
t0+15 min−1 s y 5 en t0+15 min, con el código vivo → `{"totalSobreUnCodigo":9}`. El comentario de `rateLimit.ts` dice «ventana
deslizante» y no lo es. Sin tope acumulado, un atacante que pida correos sigue a 5 cada 15 min: 480 intentos al día por cuenta.

Mutaciones: una vez → `docs/master/evidencias/SCRUM-1894b/mut1894.mjs`

Lo NO medido: el tiempo de respuesta contra Postgres (④), los 44 px y el contraste en navegador (⑥), cómo trata Railway
`X-Forwarded-For` (el limitador toma la primera IP de la cabecera) y si un error de Prisma imprime el correo (⑤).

A9: aviso → cicatriz J3 «Crucé el tope de 175k del primer empujón antes de escribir el registro: lecturas enteras de código y dos volcados de Jira se comieron el margen.» — no se pudo comprobar: cuándo se mide una sesión no deja rastro en el árbol

## SCRUM-1894c · nota del 24-dic-2026: no son «como mucho 5 intentos por código», son hasta 9

**Medido contra:** `origin/main` = `d80dee24e44bb40ff2a14e9dfc6b2553db53215b` · 2026-12-24T03:41:32Z (cabecera `Date` de GitHub)

Versión: mantenimiento

A9: comprobación → `tests/scrum1964-la-ventana-es-fija.test.mjs`

La tabla «Qué cambia» de este registro dice, en la fila de `POST /auth/codigo`, «como mucho 5 intentos por código». No es así: la
ventana del limitador es fija y no deslizante, y a caballo de dos ventanas caben hasta el doble menos uno, **9** con tope 5 (ya lo midió
la revisión 1894b, punto ③). Además los contadores viven en memoria y cada despliegue los vacía. El coste está aceptado y
escrito en SCRUM-1964, y no cambia ningún tope. Arriba no se borra nada.
