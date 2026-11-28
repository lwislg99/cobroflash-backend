# SCRUM-1880 · De las fricciones a los mecanismos: seis fichas para que el fundador elija

**Medido contra:** `origin/main` = `e602f08946427f3300970666070182e799f484e3` · 2026-11-28T09:07:17Z
Versión: mantenimiento (SCRUM-1859)
A9: sin fallo que generalice — es una propuesta sin código, y la única premisa heredada que iba a citarse (la de la cerradura de carriles) se volvió a medir antes de escribirla

Sesión S0 (consultoría). Encargo del orquestador del 28-nov-2026, ticket creado por él con el resumen de las seis
fichas.

**Estado: PROPUESTA. No se construye nada.** El fundador decide cuáles entran. Las que tocan `.claude/**` (hooks)
llevan además su firma (regla 36).

**Material.** Es el resultado de la auditoría de 5 lectores (12 fricciones deduplicadas y ordenadas por coste por
su fase «dedup-rank»), que el orquestador me pasó el 28-nov. La fase de mecanismos solo llegó a la nº 1 («censo de
cerraduras»), y el juez no corrió. Las cifras de evidencia y de coste son **de la auditoría**: no las he vuelto a
medir, salvo las que dicen «medido hoy». ⚠️ El material vive en un `Temp` de la máquina. Si desaparece, este
borrador queda como única constancia, y por eso no copia evidencia privada: el repositorio es público.

**El criterio para cada ficha** sale del propio diagnóstico: *¿habría avisado o parado sin que nadie mirase?* Una
ficha que contesta «no» es otra nota, y no entra.

**Las pistas ya decididas, incorporadas:** el ticket va SIEMPRE antes del encargo · el literal de Jira va PEGADO
en el encargo · el run-id se COPIA, nunca se deduce · la versión declarada (D+C) ya está construida, en SCRUM-1874.
Este último es el patrón de despliegue de todas las fichas: **primero informativo con fecha de corte, después
bloqueante.**

**Lo medido hoy en `main`, de lo que dependen las fichas:**
- `scripts/equipo/sesion.mjs` es la ÚNICA puerta para lanzar (cabecera :3-5). `lanzar` lee el encargo de un
  fichero (:1305-1314), y `relevar` también (:1233-1264). **Todo encargo lanzado pasa por un `readFileSync` que hoy
  no mira lo que lee.**
- `scripts/equipo/parados.mjs:39` dice: «no contesta, no para, no relanza, no escribe en ningún sitio».
- `.claude/settings.json` registra cinco hooks: `identidad` y `latido-arranque` (SessionStart), `guard-dangerous`
  (Bash|PowerShell), `carril` (Edit|Write…) y `latido-cierre` (Stop). **No hay ninguno en `SendMessage` ni en la
  transición de Jira, y ninguno lee el contexto.**
- `git config core.hooksPath` sale vacío: no hay pre-push.
- 🔴 **La premisa de la cerradura de carriles, vuelta a medir el 28-nov (~20:50Z), y SIGUE EN PIE.** La auditoría
  decía «la cerradura de carriles nunca corrió, 63 arranques sin protección», con fecha del 2-nov. Hoy:
  - En `main` el hook SÍ está registrado: `git show origin/main:.claude/settings.json` trae
    `node .claude/hooks/carril.mjs` en `PreToolUse` (Edit|Write|NotebookEdit|MultiEdit).
  - Pero las sesiones no arrancan desde `main`. `%LOCALAPPDATA%\yaqu-equipo\config.json` tiene `repo =
    D:/MILLONARIO/cobroFlash/cobroflash-backend` y **no tiene la clave `mesas`**, y sin mesas `sesion.mjs` lanza
    desde `repo` (`sesion.mjs:338-340`).
  - Ese árbol está en la rama `scrum-1082-flujo-crear-factura-competencia` (`e4ea95e5a`), **7.249 commits por
    detrás** de `origin/main`. Su `.claude/settings.json` en disco no registra `carril`, ni `identidad`, ni
    `latido`, y en él **no existen** `.claude/hooks/carril.mjs` ni `.claude/carriles.json`.
  - **Conclusión medida:** una sesión lanzada por `sesion.mjs` arranca hoy en un árbol sin la cerradura. La
    premisa vale. Lo que esto NO mide es si una sesión que después entra en un worktree al día (`EnterWorktree`)
    pasa a cargar los hooks de ese worktree: no lo he podido comprobar desde fuera de una sesión lanzada. Es
    justo el caso que la ficha 6 convierte en sello: «corre» se mide, no se deduce.

---

## Ficha 1 · Las paradas sin actuador (fricción nº 2: 3,5 días de equipo parado; ~51 h-puesto el 26-nov)

**El fallo.** Una marca de aparcado vence y nadie relanza. Una pregunta (`needs`) muere con su sesión. Un PR con
automerge se queda en rojo días. Los instrumentos lo VEN (`parados`, `sala`, `latido`), pero ninguno ACTÚA, y el
fundador lo ve antes que el orquestador.

**El mecanismo: nada se aparca sin decir qué pasa al vencer, y el vencimiento lo ejecuta una tarea que no depende
de la atención del orquestador.**
1. `aparcar.mjs --hasta` exige `--al-vencer relanzar:<fichero-de-encargo>` o `--al-vencer avisar`. Sin una de las
   dos, la marca no se escribe y sale 1. Una parada indefinida sigue siendo posible, pero **sin `--hasta`**, con
   `--motivo`, y sale en la sala como «aparcado sin fecha», que es una alarma y no un estado.
2. La tarea programada (`arranque.cmd` → `orquestador-arranque.mjs`) gana un paso 5. Corre `parados.mjs --json`,
   y por cada marca vencida con `relanzar:` llama a `sesion.mjs lanzar <puesto> <fichero>`, la misma puerta y con
   cuota (`uso.mjs`). El resultado va a `arranque.log` y al libro de repartos del latido.
3. Los PR: un workflow con `schedule` (cada 2 h) lista los PR abiertos con automerge armado y el obligatorio en
   rojo más de 6 h. Comenta en el PR una sola vez, con el run-id copiado de la API, y pinta la sección PR del latido.

**Dónde vive.** `aparcar.mjs`, `orquestador-arranque.mjs` (paso 5) y `.github/workflows/` (uno nuevo).
**Quién.** S5 las tres piezas. El orquestador solo cambia su forma de aparcar.
**Coste.** 2 tramos: ① aparcar + paso 5 con sus tests · ② el workflow.
**Control positivo (en rojo).** ① `aparcar S9 --hasta 1m` sin `--al-vencer` sale 1, y la marca no existe. ② Un
fixture de jobs con la marca vencida hace que el paso 5, con `sesion.mjs` doblado, emita UNA llamada `lanzar` con
ese fichero. Con la marca sin vencer emite cero. ③ El workflow, contra un PR de prueba con un check rojo
fabricado, comenta, y la segunda pasada no vuelve a comentar.
**¿Para solo?** Sí. La tarea programada y el `schedule` corren sin nadie delante.
**Lo que NO cubre.** La pregunta (`needs`) de una sesión viva todavía la contesta una persona. Lo que cambia es que
`parados` la cuenta en minutos y el paso 5 la escribe en `arranque.log`. **MI LECTURA:** contestarla sola no se
puede, y ni se debe intentar.

## Ficha 2 · El encargo no se lanza si no es autosuficiente (fricción nº 3: ~7 preguntas bloqueantes por tanda; ≥35 casos)

**El fallo.** Encargos con un ticket adivinado, un «pídemelo», el run-id «de hacia las 17:45», material en un `tmp`
que desaparece y una cabecera retipeada que diverge entre puestos.

**El mecanismo: `sesion.mjs` pasa el encargo por un LINTER antes de lanzarlo, en el `readFileSync` que ya tiene.**
`scripts/equipo/encargo.mjs juzgar <fichero>`, proceso aparte y nunca `import` (la razón ya está escrita en
`orquestador-arranque.mjs`). Pide:
- **`Ticket: SCRUM-<n> — <título>`**, con el título COPIADO de Jira. El linter no puede leer Jira, pero sí exigir el
  par. Además coteja el número con `git log origin/main --grep` y con los registros `docs/master/SCRUM-<n>.md`: si
  ese número ya tiene un tramo con otra letra en vuelo, lo avisa. Es la colisión 1502v/w que se cazó hoy a mano.
- **Un bloque `Literal (c.<id>):`** si el encargo cita un comentario: el texto pegado, no solo el número.
- **Prohibidos, con su línea:** `pídemelo|pídeme|te lo paso|te lo pego`, rutas a `AppData\Local\Temp`,
  `scratchpad`, `/tmp` o `jobs\…\tmp` como material, horas aproximadas (`~HH:MM`) junto a «run» o «CI» sin un
  run-id de 11 cifras, y «byte a byte» sin un sha.
- **La cabecera GENERADA:** `norma.mjs --cabecera <puesto>` la imprime con su sha corto, y el linter comprueba que
  el bloque del encargo da ese sha. La cabecera retipeada deja de poder divergir.

Despliegue como en SCRUM-1874: informativo hasta una fecha (lanza y escribe el aviso en el libro de repartos), y
después `sesion.mjs` sale 1 con la lista de líneas.
**Dónde vive.** `scripts/equipo/encargo.mjs`, más dos líneas en `sesion.mjs` (`lanzar` y `relevar`) y la opción
`--cabecera` de `norma.mjs`.
**Quién.** S5 el linter y el cableado. S0 la lista de patrones, que es contenido de norma. El orquestador escribe los
encargos con la cabecera generada.
**Coste.** 2 tramos: ① `encargo.mjs` con un corpus de los encargos reales de los últimos 3 días como fixture · ②
el cableado en `sesion.mjs` y `norma.mjs --cabecera`.
**Control positivo (en rojo).** Los encargos del 26-nov (lote ya guardado) tienen que dar ≥1 rojo cada uno donde
la auditoría contó «pídeme». Si salen limpios, el linter está ciego. Y un encargo limpio fabricado tiene que dar 0.
**¿Para solo?** Sí, para todo lo que entra por `sesion.mjs`.
🔴 **El agujero, y es el de HOY:** un encargo que viaja por **SendMessage** no pasa por `sesion.mjs`. Este mismo
encargo llegó así, con el material en un `Temp` y sin ticket. Cerrarlo pide un hook `PreToolUse` con el matcher
`SendMessage` en la sesión del orquestador, que corra el mismo `encargo.mjs juzgar` sobre el texto cuando empieza
por «Pieza». Es `.claude/**`, y quién lo firma es la pregunta abierta de `dos-equipos.md` («firma un jefe»). **Ese
hook es decisión del fundador.**

## Ficha 3 · Ningún cierre en Jira sin su comprobante de máquina (fricción nº 5: 30-50% de cierres falsos, en 4 mediciones)

**El fallo.** Se cierra lo que vive en un PR abierto, con la respuesta de uno de dos puestos, o «verificado» contra
otra cosa que la aceptación.

**El mecanismo: la transición a Finalizada exige un SELLO reciente de `cierre.mjs` para ese ticket, y lo exige un
hook, no la memoria.**
1. `scripts/equipo/cierre.mjs <SCRUM-n> --aceptacion <fichero>` comprueba tres cosas. Que toda rama con ese número
   esté en `main` (reusa `ramas:sin-mergear`: regla 42). Que el registro `docs/master/SCRUM-n.md` exista en `main`.
   Y que cada criterio del fichero de aceptación (el literal PEGADO del ticket, uno por línea) tenga al lado un
   localizador que el script puede comprobar: `fichero:línea` existente en `main`, `PR #n` mergeado (vía `gh`), o
   una URL de `yaqu.app` con su código HTTP. Criterio sin localizador → ROJO. Si pasa, escribe el sello
   `%LOCALAPPDATA%\yaqu-equipo\sellos\cierre-SCRUM-n.json` y saca el comentario de cierre ya redactado, con los
   localizadores dentro.
2. Un hook `PreToolUse` con el matcher `mcp__.*Atlassian.*__transitionJiraIssue` en la sesión del orquestador. Si
   la transición va a un estado de cierre y no hay sello de menos de 30 min para esa clave, la deniega con el motivo.

**Dónde vive.** `scripts/equipo/cierre.mjs` y `.claude/hooks/cierre-jira.mjs`. Reusa `ramas:sin-mergear` y la criba
de `scripts/auditoria-cierres.mjs` (SCRUM-1372).
**Quién.** S5 el script y el hook. El hook es `.claude/**`: decide el fundador, como en la ficha 2. El orquestador
pega la aceptación.
**Coste.** 2 tramos: ① `cierre.mjs` · ② el hook.
**Control positivo (en rojo).** ① Un ticket con una rama sin mergear (hay en `ramas:sin-mergear` todos los días)
tiene que salir rojo, nombrando la rama. ② Un criterio con `fichero:línea` inexistente, rojo. ③ El hook, con un
payload de transición fabricado y sin sello, deniega, y con sello deja pasar. ④ Re-pasar a mano los 10 «Finalizada»
de la auditoría del 25-sep: tienen que salir rojos los 3 que la auditoría dio por no hechos.
**¿Para solo?** Sí, en el momento en que se intenta cerrar.
**Lo que NO cubre.** Que el localizador DEMUESTRE el criterio: el script comprueba que existe, no que dice lo que
debe. **MI LECTURA:** eso sigue siendo la revisión, y la mejora es que el comentario de cierre lleva los
localizadores y cualquiera puede desmentirlo en un clic.

## Ficha 4 · El contexto se mide dentro de la sesión, y el umbral actúa solo (fricción nº 6: 94,7% del gasto es arrastrar contexto; 6/6 cruzaron 200k)

**El fallo.** El aviso de checkpoint va en la cabecera y no cambia la conducta. Lo midió la propia memoria: S2 llegó
a 354k con la cláusula puesta. Y la A9 de SCRUM-1502z lo dice literalmente: «ningún hook de este árbol lo lee».

**El mecanismo: un hook lee el `transcript_path` del propio turno y reacciona a dos umbrales.**
- `PostToolUse` (todas las herramientas): lee el `usage` del último turno del jsonl. Reusa el lector de
  `sesion.mjs contexto`, sin copiar el clasificador. Al cruzar **140k** inyecta UNA vez el contexto adicional
  «checkpoint: commit y push AHORA, y luego sigue». Al cruzar **175k** lo repite en cada turno.
- `PreToolUse` a partir de **190k**: deniega `Edit`, `Write` y `Agent`, y deja pasar `git`, `SendMessage` y la
  escritura de la memoria de traspaso. La sesión ya no puede seguir construyendo: solo puede empujar, avisar y
  traspasar.
- En el encargo (ficha 2), el linter exige una línea `Tamaño: <estimación del material>`. Si pasa de 60k, exige un
  corte nombrado («al terminar la pieza ①, push y SendMessage con la cifra»). Es la cura que la memoria ya dio por
  buena y que se aplica a rachas.

**Dónde vive.** `.claude/hooks/contexto.mjs` y su registro en `.claude/settings.json`.
**Quién.** S5. El hook es `.claude/**`, así que firma el fundador. Los umbrales son una decisión del orquestador,
que ya los tiene escritos (140/175/200k en las cabeceras).
**Coste.** 1 tramo, porque el lector del jsonl ya existe.
**Control positivo (en rojo).** Un jsonl fabricado con `usage` de 141k hace que el hook emita el aviso, y uno de
139k no emite nada. Uno de 191k hace que un `Edit` salga denegado y un `git push` permitido. Y con el jsonl
ilegible el hook dice NO PUDE MIRAR y **no deniega**. Esta es la única ficha que falla abierta a propósito: un
hook de contexto roto no puede parar el trabajo del equipo. Lo declara en voz alta.
**¿Para solo?** Sí, en cada herramienta.

## Ficha 5 · «No pude mirar» tiene un código de salida, y cada instrumento prueba su rojo en CI (fricción nº 4: la familia dominante, 36 ficheros)

**El fallo.** Instrumentos y agentes que devuelven «no hay nada» cuando no pudieron mirar, sondas sin control
positivo, y veredictos de subagente aceptados sin cotejar.

**El mecanismo: un contrato de tres salidas y un guard de CI que lo exige a cada instrumento.**
1. **El contrato:** 0 = mirado y limpio · 1 = mirado y hallazgo · 2 = NO PUDE MIRAR. Ya lo usan varios
   (`sesion.mjs`, `orquestador-arranque.mjs`, `uso.mjs`). Lo que se añade es que cada instrumento de
   `scripts/equipo/` y cada censo de `scripts/` exporte `AUTOPRUEBA`: un juego embebido que DEBE dar 1. El patrón
   es el de `preview-migracion.mjs`.
2. **El guard de CI** (`tests/scrumN-instrumentos-con-autoprueba.test.mjs`) enumera esos ficheros y corre cada
   `--autoprueba`. Pasa si sale 1 con la cifra esperada. Si sale 0, el instrumento está ciego, y si no tiene
   autoprueba, ROJO por nombre. Un trinquete congela los que hoy no la tienen, para no exigir cien de golpe.
3. **Los subagentes:** la plantilla de `Agent` y `Workflow` del orquestador exige en el esquema de salida
   `examinados: <n>` y `controlPositivo: <qué encontró de lo sembrado>`. Un «no hay» con `examinados: 0` se trata
   como NO PUDE MIRAR. Esto es plantilla, no hook: **MI LECTURA** es que no para solo, y por eso va el último y
   como medio mecanismo.

**Dónde vive.** Un `tests/` nuevo y `AUTOPRUEBA` en cada instrumento. Reusa `scripts/meta-guard-mutaciones.mjs`
(SCRUM-745), que ya pregunta lo mismo a los guards.
**Quién.** S3 el guard (bancos e instrumentos de `tests/`). Cada dueño, la autoprueba de su instrumento. S5 las de
`scripts/equipo/`.
**Coste.** 1 tramo el guard con su trinquete, más ~½ tramo por cada lote de instrumentos que salga del trinquete.
**Control positivo (en rojo).** Romper a propósito el extractor de un instrumento (que devuelva `[]`): su autoprueba
sale 0 y el guard cae nombrándolo. Un instrumento sin `AUTOPRUEBA` fuera del trinquete: rojo.
**¿Para solo?** Sí en el CI, para los instrumentos. No para los subagentes.

## Ficha 6 · La lección no se archiva sin su cerradura (fricción nº 1, el META: multiplica todas las demás)

**Lo que propuso la auditoría** fue un «censo de cerraduras»: un libro, sellos al correr, un verificador que bloquea
`sesion.mjs lanzar`, y una cabecera obligatoria en cada nota nueva de memoria. Lo dejó en ~3 tramos.

**MI LECTURA, y es donde la recorto.** El núcleo es bueno: «corriendo» se MIDE por sello, no se deduce de que el
fichero exista. Pero **bloquear el lanzamiento de los seis puestos porque falte la cabecera de una nota del
orquestador** castiga al equipo entero por un despiste de uno, y crea justo la presión para escribir
`SOLO-SABER` por salir del paso. Propongo:
1. **Libro y sellos, como en la auditoría:** `scripts/equipo/cerraduras.json`, y `sello.mjs` llamado por cada
   cerradura al correr. Las fichas 1-5 nacen ya registradas en él.
2. **El verificador bloquea solo por cerraduras:** una cerradura registrada sin sello fresco hace que `sesion.mjs
   lanzar` se niegue, con la válvula `--sin-cerraduras <motivo>`, que deja un sello rojo visible. La cabecera de las
   notas va como **sección roja del latido, no bloqueante**.
3. **El trinquete de las notas, sin triaje masivo:** solo las notas NUEVAS desde la fecha de corte llevan
   `CERRADURA:` o `DEUDA: <fecha ≤7 días>` o `SOLO-SABER: <motivo>`. Las ~30 viejas no se triajan: se jubilan a
   medida que se tocan.
**Dónde vive.** `scripts/equipo/` (verificador, sello y libro), el paso de `sesion.mjs` y la sección del latido.
**Quién.** S5 construye. El orquestador pone la cabecera de sus notas.
**Coste.** 2 tramos, frente a los 3 de la auditoría: se cae el triaje.
**Control positivo (en rojo).** El de la auditoría, que es bueno: una fixture embebida que debe dar 4 rojos, el
estreno contra la memoria real DEBE salir rojo, y la prueba de bloqueo se mide con `ListAgents` y no con el mensaje.
**¿Para solo?** Sí para las cerraduras. Para las notas, solo si alguien abre el latido: el loop del orquestador lo
abre en cada tanda.

---

## Para elegir

| ficha | fricción (coste según la auditoría) | ¿para sola? | tramos | ¿toca `.claude/**`? (firma) |
|---|---|---|---|---|
| 1 · paradas con actuador | nº 2 · 3,5 días; 51 h-puesto/día | sí | 2 | no |
| 2 · linter del encargo | nº 3 · ~7 preguntas/tanda | sí (por `sesion.mjs`); SendMessage pide hook | 2 (+hook) | solo el hook de SendMessage |
| 3 · cierre con sello | nº 5 · 30-50% cierres falsos | sí | 2 | sí (hook de Jira) |
| 4 · contexto en hook | nº 6 · 94,7% del gasto | sí | 1 | sí |
| 5 · autoprueba en CI | nº 4 · familia dominante | sí (instrumentos) / no (agentes) | 1 + lotes | no |
| 6 · cerraduras (recortada) | nº 1 · META | sí (cerraduras) / latido (notas) | 2 | no |

**MI LECTURA del orden, si hay que empezar por una:** la **1**. Es la de mayor coste medido, no toca `.claude/**` y
no espera firma, y su actuador (la tarea programada) ya existe. La **4** es la más barata: un tramo contra el
94,7% del gasto, pero espera la firma del hook.

**Lo que NO he hecho.** No he vuelto a medir ninguna cifra de evidencia de la auditoría. No he leído entero
`sesion.mjs` (1.346 líneas), solo `lanzar` y `relevar`. No he probado que Claude Code entregue `transcript_path`
y `usage` en `PostToolUse` con la versión instalada: es la premisa técnica de la ficha 4, y su primer paso es
medirla. Tampoco las fricciones 7-12: el encargo pedía las 6 de más coste, y el orden es el de la auditoría.
