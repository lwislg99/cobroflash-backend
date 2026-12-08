# SCRUM-1920 · Agentes de la casa en `.claude/agents/`: medidor · ciego · barrendero-ci · regresor

**Medido contra:** `origin/main` = `42f8c2578d93383b83b51c94b13572751e52ce27` · 2026-12-04T09:16:56Z

Versión: 1.5 Subidas rápidas (SCRUM-1932)

A9: sin fallo que generalice — tres defectos de mis propias fichas del 3-dic, los tres cazados ANTES del push por normas y guards que ya existían: la puerta CLI del hook copiaba el patrón `import.meta.url === 'file:///' + argv[1] || endsWith(nombre)` que SCRUM-765 ya había medido roto en Windows (si no abre, el hook sale 0 = fail-open); los nombres de test construidos en bucle (`scrum1415`); y la ficha del barrendero decía que el ÚNICO check obligatorio es `build + tests`, cuando el ruleset `protect-main` exige dos desde SCRUM-1798 (medido hoy por `gh api`). No hay comprobación nueva que añadir.

Puesto S5, encargo del orquestador (cabecera del 4-dic; firma SCRUM-1656 c.21408, delegación c.21978). Rama `scrum-1920-agentes-de-la-casa`. GO del fundador, literal en la descripción de SCRUM-1920 (chat del 3-dic): «venga a los agentes fijos pero peinsalos muy bien tienenq eu ser eprfectos cada uno con su peusto». Decisiones del orquestador del 3-dic tras las pruebas: (1) sonnet en las cuatro, con «No dictas veredictos» en la norma 7; (2) hook `PreToolUse` de lista blanca por agente; (3) guard del sha de las normas comunes.

`.claude/*` es derivado del máster (regla 35): **la propuesta de cambio de máster va en el cuerpo del PR**, para que el fundador la firme allí. Este PR NO toca `docs/YAQU_MASTER.md`. No es regla 36: las fichas son de la casa, no de terceros. Sin esquema, sin dependencias, sin texto visible al usuario, sin tocar el camino de emisión.

## Qué entra

- `.claude/agents/medidor.md` — verificador de SOLO LECTURA: premisas y estado con fichero:línea o SHA. Tools: Read, Grep, Glob, PowerShell, Bash.
- `.claude/agents/ciego.md` — autor a ciegas de holdouts adversarios para los bancos. Tool: **solo Write** (no puede leer el repo).
- `.claude/agents/barrendero-ci.md` — baja el log de un run rojo a un fichero fuera del árbol, lo excava y SUGIERE su tipo (PRODUCTO · GUARD · INFRA · RUIDO). No relanza ni comenta.
- `.claude/agents/regresor.md` — la receta de regresión (build → dirigida o completa con TURNO declarado → TAP a fichero → SKIP). No arregla ni empuja.
- `.claude/hooks/lista-blanca-agentes.mjs` — el hook `PreToolUse` que cada ficha engancha en su frontmatter con su perfil. Dos capas (PROHIBIDO en cualquier parte + la CABEZA de cada tramo en la lista del perfil); redirecciones solo a `$env:TEMP\yaqu-agentes\`; fail-closed; sale 2 con motivo, como `guard-dangerous.mjs`. **No es un sandbox**: convierte el error honesto en un bloqueo con motivo; la lista `COMANDOS:` que devuelve cada agente sigue siendo la auditoría.
- `tests/scrum1920-normas-de-los-agentes.test.mjs` — el guard de las fichas: población EXACTA de 4, el bloque `## NORMAS DE LA CASA` idéntico byte a byte en las cuatro (una ficha sin bloque da CIEGO), las tools de cada una, su hook con su perfil, `model: sonnet` y «No dictas veredictos».
- `tests/scrum1920-lista-blanca-agentes.test.mjs` — control POSITIVO con los comandos REALES que el medidor (11) y el barrendero (8) ejecutaron en su prueba, más la receta del regresor (6); control NEGATIVO con 39 escrituras que tienen que caer; el ciego; fail-closed; y la puerta de verdad (proceso + JSON, como lo lanza Claude Code).

Cambios sobre las fichas probadas el 3-dic (fuente: la carpeta de evaluación de S5, copiada byte a byte y comprobada por sha256 antes de tocar nada):
- **barrendero-ci, paso 2**: los obligatorios se leen del ruleset `protect-main` cada vez; medido hoy, son dos (`build + tests (con banco desechable)` y `guards de navegador (fuera de la tanda)`). Fuera del bloque de normas: su sha no cambia.
- **hook, la puerta CLI**: `pathToFileURL(realpath(argv[1])).href`, como `meta-guard-mutaciones` desde SCRUM-765, sin respaldo por nombre.
- **test de la lista blanca**: nombres de test literales con `nombreEscrito` (SCRUM-1415) y un caso de población de perfiles.

## Medido

- **Base sin mutar, en el árbol** (`.claude/agents/` real, población impresa `barrendero-ci, ciego, medidor, regresor`): 13/13 verdes (`node --test` sobre los dos ficheros).
- **Rojo**: 6 mutaciones declaradas en `MUTACIONES_QUE_ME_TUMBAN` (3 por fichero), aplicadas una a una sobre el árbol con todo commiteado (SHA `199eeea2425a487d0e8412fc75474bc996892b3c`): **6/6 VIVAS**, cada una tumba el caso que declara, y las 6 restauradas byte a byte (`git status --porcelain` vacío después). Son: quitar `push` de la regla de git del hook; quitar la comprobación «dentro del árbol» del ciego; cerrar la puerta CLI (sale 0 = fail-open); quitar `push` de la norma 3 del medidor; `model: opus` en el regresor; dar `Read` al ciego.

Mutaciones: catálogo → `tests/scrum1920-lista-blanca-agentes.test.mjs`

Mutaciones: catálogo → `tests/scrum1920-normas-de-los-agentes.test.mjs`

## Pruebas reales de las fichas (3-dic, sobre `origin/main` 1cf04b3b9)

Con la ficha pegada como instrucciones de un subagente `general-purpose` en sonnet. **La restricción de herramientas y el hook NO se ejercieron**, porque la ficha no estaba instalada: solo se probó el texto. Antes y después se sacó una foto del checkout y de la memoria, con control: idénticas.

| ficha | tarea real | resultado | qué se corrigió en la ficha |
|---|---|---|---|
| medidor | 3 premisas del traspaso de S5: ¿1907 en main? ¿#3535/#3530 mergeados? ¿existe `.claude/agents/`? (la 3.ª, ya medida = control) | **3/3 correctos**, citas comprobadas en dos lecturas (SHAs y horas idénticos); 15 comandos, todos de la lista blanca | leer `main` con `git show`, no con Read; existencia de una rama por `ls-remote` |
| barrendero-ci | el CI ROJO de `main` del 3-dic 13:44Z (run 47118891305) | bloqueaba; 14 990 tests, 1 fallo (scrum50, un aviso del bot); «RUIDO con reserva»; recuento y fallo bien citados en el log; **2 citas salieron del checkout desfasado** | leer el código en el SHA del run; segunda sonda antes de decir RUIDO. Hecha a mano: el siguiente `main` salió verde a las 14:13Z sin cambios en la zona (16 ficheros en el tramo, control > 0) → RUIDO medido |
| ciego | — | sin probar | — |
| regresor | — | sin probar (necesita árbol propio y memoria libre) | — |

Los 11 comandos del medidor y los 8 del barrendero de esas pruebas son el control positivo del test de la lista blanca.

## Lo que queda para quien instale (después del merge)

- Los hooks del frontmatter de un agente de PROYECTO **se saltan en silencio si la carpeta no tiene aceptado el diálogo de confianza** (documentación oficial de Claude Code). La primera vez, dentro del medidor, un `git push` de prueba tiene que salir BLOQUEADO con el motivo `git que escribe`. Un hook que no corre se lee igual que uno que deja pasar (A21). **NO HECHO aquí**: necesita las fichas ya en `main`.
- El ciego y el regresor no se han probado en una tarea real.
- sha256 (16) del bloque de normas comunes, idéntico en las cuatro: `1D9E6A1411E58BA5`.

## 8-dic · la cola a verde (S3)

- Merge de `origin/main` (50787fcf7), limpio. Cliente de Prisma regenerado (directorio propio).
- Rojo REAL de la rama en el CI del 4-dic, que en Windows NO se ve: «ciego: Write solo con ruta absoluta
  FUERA del árbol». El hook juzgaba con `path` de la plataforma, y en Linux `C:\bancos\…` no es absoluta:
  el ciego quedaba bloqueado siempre. Curado en el CÓDIGO del hook: si la ruta o el árbol llevan unidad,
  se juzga con `path.win32`. La mutación declarada se actualiza a la línea nueva y se comprobó EN ROJO
  (aplicada, tumba el test; restaurada, verde).
- Local tras el arreglo: los dos de SCRUM-1920 13/13 · scrum411 + 652d + 683b + los de la rama 61/61.
