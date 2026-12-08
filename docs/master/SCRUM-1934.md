# SCRUM-1934 · 1.5·obra③ — la tanda del robot en trozos paralelos, con un agregador que conserva el check obligatorio (S3)

**Medido contra:** `origin/main` = `94ede414ab316817db4d97b279b9396dd1e07814` · 2026-12-04T16:05Z (hora de GitHub)

Versión: 1.5 Subidas rápidas (SCRUM-1932)

A9: aviso → cicatriz S3 «Retoqué un test con Get-Content y Set-Content en PowerShell 5.1, que leyó el UTF-8 sin BOM como ANSI y lo dejó en mojibake.» — no se pudo comprobar: es un comando de mi shell, y ningún guard lee lo que una sesión teclea. Los otros tres tropiezos (un `node` hijo con el entorno heredado, un temporal que se borraba fuera de la función que lo crea y una cifra sin ancla en un comentario) los cazó el `pre-push` antes del primer push.

Puesto S3, encargo del orquestador (cabecera del 4-dic; firma SCRUM-1656 c.21408, delegación c.21978). Hija de SCRUM-1932: la auditoría c.23177 (S3, `AUDITORIA-CI.md` §③.3) propuso partir la tanda y el navegador en shards con un agregador que conserve el nombre del check. Rama `scrum-1934-shards-tanda`. Cogido en Jira c.23197.

## Qué entra

| pieza | qué hace |
|---|---|
| `.github/workflows/ci.yml` · job `tanda-trozos` | matriz `trozo: [1, 2]`, `fail-fast: false`. Cada trozo es la receta de siempre (Postgres desechable, `npm ci`, Prisma, tsc, banco, **`npm test` sin tocar**) con `TANDA_TROZO: k/2`, y sube `tanda-trozo-<k>` con su TAP, su log `spec` y `estado.json`. La carrera de tramos va sólo en el trozo 1. Nombre «tanda · trozo k de 2». |
| `.github/workflows/ci.yml` · job `test` | **el agregador**: misma clave y mismo nombre, «build + tests (con banco desechable)». `needs: tanda-trozos`, `if: always()`, techo 10 min. Baja los trozos, los junta y corre detrás los pasos de siempre (por qué cayó, integridad, suelo, TAP completo, señal de nombres, duración de la puerta) sobre el TAP junto. «Versión declarada» se mudó aquí (una vez por run). |
| `scripts/trozos-de-la-tanda.mjs` | `--lista k/N`, `--reparto` y `--juntar`. Junta los TAP en uno con UN resumen sumado y la numeración de raíz corrida; junta los `spec` con UNA sección «✖ failing tests:». Salidas 0 verde · 1 rojo · 2 CIEGO. |
| `scripts/tanda-con-veredicto.mjs` | lee `TANDA_TROZO`, **lo borra del entorno** antes de lanzar nada y añade `--test-shard=k/N` detrás de `--test`. Si no puede, sale con 2 sin correr nada. |
| `tests/scrum1934-trozos-de-la-tanda.test.mjs` | seis casos ①–⑥ y seis mutaciones declaradas (meta-guard). |
| `docs/equipo/dos-equipos.md` §3.3 | fila del script nuevo: la de los instrumentos que corre el CI (S3). |

## Los cuatro cuidados del encargo

**① Reparto estable, por lista.** Es el `--test-shard` del propio node: ordena los ficheros y el trozo k se queda con los de índice `i % N == k−1`. Medido el 4-dic con node 26: siete ficheros pasados en orden, al revés y por patrón dan el mismo reparto (el caso ③ del test lo repite con node en cada tanda). Sobre el árbol: 948 + 948 de 1.896. Se intentó antes pasar la lista de cada trozo por argumentos (reparto por hash del nombre): en Windows la línea de órdenes revienta (`spawn ENAMETOOLONG`), y se descartó.

**② TAP por trozo a fichero fuera del árbol, y agregador falla-cerrado.** El TAP de cada trozo sigue yendo a `${{ runner.temp }}/tanda.tap` (SCRUM-850: fuera del árbol), y el agregador escribe el junto en el mismo sitio, que es el que leen sus pasos. Falla cerrado en tres sitios: `if: always()` (un obligatorio `skipped` cuenta como pasado para el ruleset: sin él, un trozo rojo dejaría entrar el PR); `--juntar` sale 2 si falta un trozo, su `estado.json` o su TAP, o si un TAP no se lee como el de una tanda; y sale 1 si `needs.tanda-trozos.result` no es `success` aunque las dos tandas digan 0 (un paso caído fuera de la tanda, como la carrera). La bajada de artefactos es `continue-on-error`: decide `--juntar`, no ella. Ensayado en local con el TAP real de `main` (run 47345798284, 15.250 tests): el junto de dos copias lo leen como el de UNA tanda los tres lectores de la casa (`integridadDelTap`, `integridadTap` y `leerTap` con `lineasDeTest == tests`).

**③ Techo de paralelismo, con la cuenta escrita** (también en la cabecera del script). Plan Free: 20 runners para toda la cuenta. Un PR lanzaba 8 jobs a la vez (6 largos). Con N trozos son 7 + N, porque el agregador corre después:
- **N = 2 → 9 a la vez (7 largos): dos PR simultáneos caben en 18 de 20.** Tanda ≈ 12,9 / 2 + ~2 min de preparación.
- N = 3 → 10 a la vez: dos PR llenan los 20 y el tercero hace cola. Los ~2 min de más que ganaría no se ven en el merge mientras el navegador (12,8 min) sea el suelo.

**④ En ROJO.** En local, las seis mutaciones declaradas tumban su caso (guion de inyección aplicado y restaurado; árbol limpio después, `git status --porcelain` vacío). En el CI, con commits adrede en la rama del PR: ver «Pruebas en el CI», abajo.

## Lo que NO entra, y por qué: el navegador

**MI LECTURA, con números de la auditoría:** con la tanda partida, el suelo del merge pasa a ser «guards de navegador» (12,8 min p50) y la ganancia de este PR es **~2 min por run** (15,1 → ~13), no los −7 de la obra entera. Partir el navegador no es el mismo cambio: `guards-visuales.mjs` corre su lista en serie y habría que darle un trozo, y el job `guards-visuales` lo fijan cinco guards de otros carriles (`scrum1179c` ×3, `scrum1284`, `scrum522`) por su clave, su nombre y sus pasos (`solo-docs`, los tres censos). Hacerlo bien es la siguiente pieza de esta obra, con el mismo patrón (`if: always()`, agregador con el nombre del check). Lo dejo dicho en el ticket.

## Fuera de carril, declarado

`scripts/tanda-con-veredicto.mjs` está en la fila de S5 de `dos-equipos.md` (los scripts del bucle PR → CI → merge). El cambio son 18 líneas que leen y borran `TANDA_TROZO`; sin él, el paso del CI dejaría de ser `npm test` (y con él su `pretest`, su build y su vigilante de silencio, que `scrum1289` fija tal cual). Lo hice dentro de este encargo y lo digo aquí y en la entrega.

## Pruebas en el CI

| prueba | commit | run | qué salió |
|---|---|---|---|
| ROJO ADREDE 1 (un test roto) | `ede6c0353` | 47377761711 | los dos trozos `failure`; el agregador junta los dos TAP y sale ROJO. |
| ROJO ADREDE 2 (el trozo 2 no sube su parte) | `a93a27b3e` (con `main` mergeado) | 48101553893 | el agregador baja sólo `tanda-trozo-1`, pinta «2 · NO LLEGÓ: sin estado» y sale con **2 (CIEGO)**. Falla cerrado con un trozo ausente. |

**Dos rojos que NO eran adrede, y eran del PR** (relevo de S3, 8-dic). Los dos salieron en esas pruebas y se arreglan en el commit del revert:
- `scrum1295` (carriles): la fila nueva de `dos-equipos.md` se escribió sin regenerar `.claude/carriles.json` ni `.claude/rules/carril-s3.md` (`node scripts/carriles.mjs generar`).
- `scrum622` (censo de redes benignas): `ciego ? CIEGO : rojo ? ROJO : VERDE` deja el verde como lo que queda por defecto, y el censo lo caza. Ahora el verde se afirma (`verde ? VERDE : ciego ? CIEGO : ROJO`), y por defecto queda el rojo. El código que sale es el mismo, y los 26 casos de `scrum1934` + `scrum622` + `scrum1295` pasan en local. El guard no se ha tocado (regla 41).

**VERDE, con los dos rojos revertidos** · commit `d98ec9197` (con `main` mergeado otra vez: `carriles.json` chocaba y se regeneró desde la tabla junta) · run 48113169528:

| job | empieza (UTC) | acaba (UTC) | dura |
|---|---|---|---|
| tanda · trozo 2 de 2 | 17:03:39 | 17:10:22 | 6,7 min |
| tanda · trozo 1 de 2 | 17:05:05 | 17:12:54 | 7,8 min |
| build + tests (con banco desechable), el agregador | 17:12:56 | 17:13:27 | 0,5 min |

- **En paralelo:** los dos trozos se solapan de 17:05:05 a 17:10:22. El trozo 1 arrancó 1,4 min tarde por la cola de runners, no por un `needs`.
- **El nombre:** el check obligatorio que publica el agregador es exactamente «build + tests (con banco desechable)», en `success`.
- **El tiempo:** del arranque del primer trozo al final del agregador van **9,8 min**. El mismo job en `main` tardó 19,6 min (run 48098860398, `01afafa94`), 19,2 (run 47391700506, `9e0257b98`) y 19,2 (run 47388041086, `69327a838`): baja unos 9,5 min. Ahora el suelo del merge lo pone «guards de navegador», como avisaba la lectura de arriba.
- `scrum1669` (total por fila de albarán) no salió en ninguno de los dos trozos.

Durante el ROJO 2 se desarmó el auto-merge (`gh pr merge --disable-auto`). Así, un agregador que fallara abierto no podía mergear el rojo. El push del revert lo vuelve a armar `pr-automatico`.
