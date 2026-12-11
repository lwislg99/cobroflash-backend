# SCRUM-1963 · un correo de acceso abre UNA sesión aunque el enlace y el código se canjeen a la vez

**Medido contra:** `origin/main` = `ea872fcf29577aa62269bca014d3f0599e1d3777` · 2026-12-11T16:30:49Z (cabecera `Date:` de GitHub)

Versión: El banco de la IA (SCRUM-1946)

Puesto J3 (sesión jv-j3dk), dueño de `src/modules/auth/**`. Nace de la revisión J3 de SCRUM-1894 (c.23211 ②, reproducción 1 de
`docs/master/SCRUM-1894.md`). `tests/scrum1894-codigo-al-correo.test.mjs` (S1) solo se leyó.

**El diff, en seis líneas** (`src/modules/auth/domain/auth.service.ts`, `verifyMagicLink`):
1. Un solo `const ahora = new Date()` para la caducidad y para la escritura.
2. Las comprobaciones previas se quedan igual: fila que no existe, `type !== 'magic_link'`, `usedAt` y caducidad → `null`.
3. `prisma.authSession.update({ where: { id } })` sin condición pasa a `updateMany` CONDICIONAL…
4. …con `where: { id, usedAt: null, expiresAt: { gt: ahora } }` y `data: { usedAt: ahora }`, como `canjearCodigoDeAcceso`.
5. `if (gastada.count !== 1) return null`: quien llega segundo no abre sesión.
6. La devolución no cambia: `abrirSesionDesde({ merchantId, teamMemberId })`. Cero textos nuevos (regla 39); nada de esquema.

**Test nuevo** `tests/scrum1963-un-correo-una-sesion.test.mjs`: Prisma doblado en memoria con una PUERTA en la lectura de la fila
`magic_link`. Los dos canjes leen (cada uno una copia) antes de que ninguno escriba, y el caso elige quién escribe primero. El
`updateMany` doblado respeta su condición y rechaza las que no sabe evaluar. Cada caso comprueba en la bitácora que hubo carrera
(dos lecturas antes de la primera escritura).

| caso | antes (`dist` sin arreglo) | después |
|---|---|---|
| enlace + código, escribe primero el código | ROJO: 2 sesiones | 1 |
| enlace + código, escribe primero el enlace | 1 | 1 |
| enlace + enlace (dos pestañas) | ROJO: 2 sesiones | 1 |
| control del instrumento: código + código | 1 | 1 |
| un token de sesión no se canjea como enlace | null, sin escribir | igual |
| operario invitado, enlace + código | ROJO: 2 sesiones | 1, suya y «active» |
| control medido: operario suspendido | ver abajo | igual |

Tests: `scrum1963` 4 pass · 3 fail → 7 pass · 0 fail (TAP a fichero fuera del árbol, `# tests 7`). `scrum1894` 15/0 después
(antes no lo corrí en este árbol).

**c.23211 ⑦, operario y suspendido: MEDIDO, no decidido.** Un operario suspendido con un enlace pedido ANTES de suspenderlo: su
código no entra (`cuentaDelCorreo` da `null` y ni lee la fila), pero su ENLACE abre sesión y `abrirSesionDesde` lo deja en
`status: 'active'`, así que deja de estar suspendido. Pasa antes y después de 1963. Es alcanzable: `suspendTeamMember`
(`src/modules/team/domain/team.service.ts`, carril S1) borra las filas `session` y no las `magic_link`, y una invitación vive 7 días.
Lo que tendría que pasar no está escrito en ningún sitio que haya leído: el master (líneas 727-728, «`suspended` = mismo trato que
"no existe"») habla de PEDIR el enlace, no de canjear uno que ya existía. No lo arreglo: queda como caso de control en el test, que
caerá cuando alguien decida y lo construya → SCRUM-2042, lo deciden Javier y Luis.

Mutaciones: catálogo → `tests/scrum1963-un-correo-una-sesion.test.mjs`

A9: sin fallo que generalice — el defecto lo había medido ya la revisión de 1894 y ahora lo ata el test nuevo, que sale en rojo con el código de antes; no se me escapó nada que necesite otra comprobación.
