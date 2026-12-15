# SCRUM-2064 · `guard-dangerous` para la orden de Prisma que genera el cliente cuando `node_modules` es un enlace al compartido (J6) · 14-dic

**Medido contra:** `origin/main` = `921a91059b46602011e6a338077657a04d057aa2` · 2026-12-14T17:50:25Z (cabecera `Date:` de GitHub)

Versión: 1.8
Carril, consultado ANTES de escribir (`node scripts/carriles.mjs de`): `.claude/hooks/**` es de J6 (`docs/equipo/dos-equipos.md:234`); el test y este registro, de quien trabaja el ticket.

## PASO 0

En ese sha, `git grep -nE 'generate|isSymbolicLink|readlink' -- .claude/hooks/guard-dangerous.mjs` da una sola línea, la 432 (`isSymbolicLink`, de SCRUM-429). El hook no nombra el verbo. Sin commits, rama ni registro previos de este ticket.

## Censo de las formas (en `origin/main`)

| forma | dónde está |
|---|---|
| `npx prisma generate` | `.github/workflows/ci.yml:220` |
| `./node_modules/.bin/prisma generate` (Bash) | `CLAUDE.md:171` |
| la misma, en PowerShell | `.claude/settings.json:10` (la regla 7) |
| la misma, con `\` | no está escrita: es la ruta nativa de Windows en PowerShell |
| `prisma generate` | `package.json:21` y `:23` |
| `node node_modules/prisma/build/index.js generate` | `docs/equipo/00-normas-comunes.md:56` (la que enseña A1) |
| `node -e` con `require.resolve('prisma/build/index.js')` y el verbo en un array | `docs/RUNBOOKS.md:729` (`scripts/_prisma-sync.mjs:56` igual) |
| `npm run prisma:generate` | `package.json:21`; la recomienda `scripts/_prisma-client-guard.mjs:335` |
| `npm run postinstall` | `package.json:23` |

Nueve. Las tres últimas filas y la de `build/index.js` no estaban en el encargo.

## Qué cambia

1. `.claude/hooks/guard-dangerous.mjs`, regla 4-bis: si la acción es una de esas formas (identidad de palabra sobre el tokenizador de SCRUM-454; nada de otro parser) y el `node_modules` que Node resolvería desde la carpeta de la orden es un enlace, sale con 2 y nombra la orden, el enlace, su destino, el porqué (A1) y qué hacer. La carpeta es el `cwd` de la entrada; si no llega, la del proceso; y un `cd X &&` manda sobre las dos. Ninguna otra regla cambia.
2. Se busca subiendo desde esa carpeta, para que desde `src/` no se escape.
3. El mensaje no dice «genera tú desde el checkout dueño», como pedía el encargo: A1 lo prohíbe. Dice que lo hace el orquestador desde allí, con la sección 10 de `trampas-del-entorno.md`.
4. `tests/scrum744-el-guard-mira-la-accion.test.mjs`: su censo dice que `generate` no se bloquea y evaluaba con la carpeta del proceso, así que en un árbol enlazado salía rojo y en CI verde. Ahora fija un árbol con carpeta propia. Lo que exige no cambia.

## Rojo y verde (`tests/scrum2064-generar-desde-enlace.test.mjs`, 7 casos)

- **Rojo**, con el hook de main (blob `77d2e6c6b`, 56.208 B, comprobado en el árbol antes de lanzar): 3 pasan y 4 caen. `población: 9 formas lanzadas contra el hook, 0 paradas`. El control positivo (9 pasan con carpeta propia) y el negativo siguen verdes.
- **Verde**, con el cambio: 7 de 7. `población: 9 formas lanzadas contra el hook, 9 paradas`; con carpeta propia, 9 pasan.

Mutaciones: catálogo → `tests/scrum2064-generar-desde-enlace.test.mjs`

Mi primer rojo no valía: `git show origin/main:.claude/…` no corre en Git Bash y dejó un hook de 0 bytes. Lo delató el tamaño; lo repetí por blob. La trampa estaba escrita en mi encargo.

## Lo que queda fuera

- Un árbol SIN `node_modules` anidado bajo el checkout compartido: A1 también lo prohíbe, y el encargo lo dejó fuera.
- `npm install` en un árbol enlazado no entra: npm quita el enlace y crea una carpeta propia (leído en su `reify.js`, no intentado).
- `npm ci` en un árbol enlazado: su `ci.js` borra una a una las entradas de `node_modules`, así que vaciaría el compartido. Leído en el código, no intentado. El hook no lo mira; va al orquestador.
- La suite entera no se ha corrido: no cabía en el tope de contexto. Sí: build con tipos, salida 0; dirigida, 269 casos, con 1 rojo mío (`scrum702`: el test leía `process.platform`), arreglado en el test y verde al repetirlo.

A9: comprobación → `tests/scrum2064-generar-desde-enlace.test.mjs`

## Tope de SCRUM-742 (14-dic, jv-j6hf)

**Medido contra:** `origin/main` = `350f25ed9b212c6a60934653afa35e28ad40fadc` · 2026-12-14T18:13:50Z (cabecera `Date:` de GitHub)

El CI de #3686 cayó en un test: `tests/scrum742-internos-de-prisma.test.mjs`, «la superficie interna no crece sin que nadie lo diga». No pide un arreglo: pide decirlo. Esto es decirlo.

**Rojo**, sobre la rama con ese main dentro (`13479f2fc`): 7 casos, 6 pasan y 1 cae, `ruta-del-cli: 10 > 9`. El décimo es `tests/scrum2064-generar-desde-enlace.test.mjs`; sin él son 9, así que el tope ya estaba a ras. **Verde**, con el cambio: 7 de 7.

| superficie | mide el test | tope antes | tope ahora | por qué |
|---|---|---|---|---|
| `ruta-del-cli` | 10 | 9 | 13 | el test nuevo escribe la ruta para probar que la regla 4-bis la ve; sin ella no se puede probar esa forma |
| `dmmf` | 16 | 16 | 19 | de paso, en mi carril (c.23550): estaba a ras sin fichero nuevo en este PR; se le devuelve la holgura de 3 del bloque |

Los otros tres topes no se tocan: `fichero-del-cliente` 1 de 3, `paquete-interno` 0 de 1, `cli-invocado` 6 de 7.

**El documento** (`docs/CENSO_INTERNOS_PRISMA.md`): `npm run censo:internos-prisma` sólo imprime, no lo regenera; se copia a mano de su salida, y ahora lo dice su cabecera. Recontado entero: población 2.962 ficheros, 24 distintos que tocan un interno (eran 15 el 4-sep), contra `prisma` 6.18.0. Ruta del CLI, de 6 a 9: además de `scrum2064` faltaban `scrum744` y `scrum996d`. De paso, `Prisma.dmmf`, de 13 a 15: entran `_censo-frontera`, `scrum1515` y `scrum665b`, y sale `scrum742`, que es el propio instrumento. Las dos listas, comparadas por conjuntos con la salida del censo: no falta ni sobra ninguno.

El test cuenta uno más que el script en esas dos superficies porque no se excluye a sí mismo. Y el censo da 6 que lanzan el CLI cuando son 4: `scrum2064` lanza el hook y `scrum744` no lanza nada. Es el límite que el documento ya declara en el punto 2 de su sección 4.

**Lo que no ve ningún guard:** que el documento vaya por detrás. Mientras queda holgura, un fichero nuevo entra sin que nadie lo anote; así faltaban cinco.

**Tests:** build con tipos, salida 0 · dirigidos, 12 ficheros (los 9 del encargo más 976, 996d y 176b): 115 casos, 115 pasan, 0 saltan · guards de árbol entero que sólo corren en CI más 812, 1185 y 411: 80 de 80 · `guards:entrada`: 17 guards, 187 tests. La suite entera NO se ha corrido.

A9: aviso → cicatriz J6 «Escribí en el documento del censo que scrum744 lanza el hook, por analogía con scrum2064 y sin abrirlo: no lanza nada» — no se pudo comprobar: ningún guard contrasta la prosa de un censo con el fichero que nombra; lo cazó leer sus import antes del commit
