# SCRUM-1887 · el turno de staging no se abre con el `.env` que carga Prisma (S5, 23-dic-2026)

**Medido contra:** `origin/main` = `64d9bb071a56f382475d76fdae2ca6c0b6744670` · 2026-12-23T04:27:40Z
A9: comprobación → `tests/scrum932-el-turno-tiene-mecanismo.test.mjs`

*Error propio:* ninguno que cambie el resultado.

**El fallo.** `tests/scrum932-el-turno-tiene-mecanismo.test.mjs` caía ×4 en los árboles que llevan un `.env` con las
claves de base, que son los únicos donde la tanda gateada puede correr. En el CI no hay `.env` y salía verde.

**La causa.** Al GENERAR el cliente, si hay un `.env` en el árbol, Prisma guarda su ruta en
`node_modules/.prisma/client/index.js` (`schemaEnvPath`) y lo carga al IMPORTARSE. `scripts/turno-staging.mjs` lo
importaba arriba, o sea antes de `cargarEnvDelEquipo()`. No era sólo del test: con `YAQU_ENV_FILE` puesto, el turno se
abría sobre la base del `.env` del árbol y no sobre la declarada, sin decirlo.

**Arreglo.** `turno-staging.mjs` importa Prisma con `await import()` justo antes de construir el cliente, cuando la clave ya
está elegida y el guard de host ya ha pasado. Los 12 casos que había no se tocan. Hay 3 nuevos, con un `@prisma/client` de
mentira que pone claves al importarse: así el rojo se ve en cualquier máquina, también en el CI, y sin conectar a nada.

**Medido** (`.env` FALSO escrito a propósito: URL inventada, loopback, base `*_test`; cliente regenerado con él puesto):

| | sin `.env` | con `.env` falso |
|---|---|---|
| antes | 12 de 12 | 9 de 12 |
| antes, con los 3 casos nuevos | sin medir | 10 de 15 |
| después | 15 de 15 | 15 de 15 |

El cuarto rojo de Javier (el de `YAQU_ENV_FILE`) no cae con mi `.env`: su URL también la rechaza el guard de host y el
mensaje es el mismo. Lo cubre el caso nuevo que mira CONTRA QUÉ BASE se abre el cliente, y ése sí se vio en rojo.

Mutaciones: catálogo → tests/scrum932-el-turno-tiene-mecanismo.test.mjs

**Límites.**

- No se ha corrido en la máquina de Javier ni con un `.env` de verdad.
- `scripts/staging-gated.mjs` importa Prisma arriba igual que hacía éste: ahí `YAQU_ENV_FILE` sigue perdiendo contra el
  `.env` del árbol. No se toca: es zona roja en `CODEOWNERS`.
