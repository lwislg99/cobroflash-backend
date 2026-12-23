# SCRUM-2042 — Un operario suspendido no entra con un enlace ni con un código de antes

**Puesto:** S1 · **Rama:** `scrum-2042-suspendido-no-entra` · 23-dic-2026
**Medido contra:** `origin/main` = `4942b9dfdcc8684ba9905f87c0439473de0819d7` · 2026-12-23T15:12:30Z
A9: comprobación → `tests/scrum2042-suspendido-no-entra.test.mjs`
Mutaciones: catálogo → `tests/scrum2042-suspendido-no-entra.test.mjs`

Decisión del orquestador, con la delegación de SCRUM-1656 c.21978: las dos puertas. No es una regla nueva: `getSession` ya
dice «Suspendidos no pueden entrar».

## Lo que pasaba

`suspendTeamMember` borraba las filas `session` y dejaba vivas las `magic_link`. `abrirSesionDesde` ponía
`status: 'active'` sin mirar el estado. Con un enlace pedido antes de la suspensión, el operario entraba y dejaba de estar
suspendido. Por código, el estado sí se miraba al leer, pero no al abrir la sesión.

## Lo que cambia

1. **Al suspender** (`team.service.ts`) se borran sus sesiones y sus enlaces sin gastar, los de acceso y los de invitación.
   El código sale del enlace, así que cae con él. Los enlaces ya gastados se quedan. El estado se escribe primero.
2. **Al canjear** (`auth.service.ts`, `abrirSesionDesde`, que comparten enlace y código) solo se admite a quien está
   `invited` o `active`. La condición va en la escritura, y la escritura y la sesión en una transacción: una suspensión
   simultánea o llega antes y no se admite, o llega después y borra esa sesión.
3. **Al volver a invitar a un suspendido** se borra lo que le quedara de antes. Hace falta para los que se suspendieron
   cuando los enlaces no se borraban: su enlace viejo dura 7 días y reviviría.

El operario ve la respuesta que ya existía para un enlace no válido. Ni textos nuevos ni esquema.

`tests/scrum1963-…`: se reescribe solo el caso que documentaba el fallo, y el doble de Prisma aprende las dos llamadas nuevas.

## Aceptación

| aceptación | dónde se ve |
|---|---|
| Suspender con un enlace vivo → el canje devuelve null, sin fila `session`, y sigue suspendido, por enlace y por código | `tests/scrum2042-…test.mjs`, los tres casos de la puerta 2 |
| Sin carrera con una suspensión simultánea | el mismo fichero: el caso del hueco, en memoria, y el de Postgres (`LIBRO_PG_URL`), donde el canje espera por la fila y no entra |
| Un invitado entra y queda activo; un activo sigue entrando | los dos casos «control» |
| Volver a invitar funciona con el enlace nuevo y no con el viejo | caso «volver a invitar» |

Rojo primero: con el código de `main` caían 4 de los 8 casos de memoria. Los otros 4 son controles.
