# SCRUM-2039 · nunca-mas.md, lecciones compartidas de los dos equipos

**Medido contra:** `origin/main` = `18dc354cc197faf1f42210ed825ec1d501c004b2` · 2026-12-11T13:17:25Z
A9: comprobación → `tests/scrum996d-a1-no-regenera-a-ciegas.test.mjs`

**Fecha:** 11-dic-2026 · **Carril:** S0 (normas y documentos del equipo) · **Gate:** commit LOCAL; el push lo
hace el orquestador después de revisar el diff

## La orden

Encargo del orquestador de Luis a la S0, 11-dic-2026. El fundador lo pidió ese día a las 13:12Z en el panel:
lo aprendido no debe viajar en mensajes sueltos entre orquestadores, sino en un único documento que lean los dos
equipos. El encargo trae las siete lecciones; ninguna sale de otro sitio.

## Lo que cambia

| fichero | qué |
|---|---|
| `docs/equipo/nunca-mas.md` | NUEVO. Siete lecciones con cinco campos cada una: qué pasó (fecha) · por qué importa · la regla · el mecanismo · quién lo vigila. Donde la regla ya estaba escrita, enlaza (regla 35) |
| `docs/equipo/00-normas-comunes.md` | UNA línea en A1, justo después del bloque de órdenes y de su primera frase: LECTURA OBLIGATORIA de `nunca-mas.md`. Va en A1 y no en la cabecera porque `norma.mjs --arranque` no imprime la cabecera y A1 sí. Ninguna otra norma cambia |
| `docs/equipo/dos-equipos.md` | §3.3: fila de dueño de `nunca-mas.md` → S0 |
| `.claude/carriles.json`, `.claude/rules/carril-s0.md` | REGENERADOS con `node scripts/carriles.mjs generar` |

`CLAUDE.md` NO se toca: es derivado del máster (regla 35) y ya manda a `norma.mjs --arranque`, que imprime A1.

## Lo que se comprobó antes de escribir

- Ninguna rama remota con «nunca» (`git ls-remote --heads origin`) y ningún ticket previo en Jira.
- Los mecanismos de las entradas 1, 2 y 6 existen, leídos en el código del panel (fuera de este repositorio):
  `decir.mjs` sale con «NO DICHO» si el mensaje habla de una tarjeta sin `--tarjeta=<id>` existente;
  `server.mjs` crea `auto-espera-<puesto>` con `ESPERA_MIN = 5` y el botón «Avisa al jefe»; el botón de modo de
  `index.html` escribe «Ahora: modo …» al pulsarlo.
- El reparto de la versión 1.8 «Banco de la IA» al equipo de Javier consta en la tarjeta del panel donde el
  fundador eligió el reparto.
- Reglas ya escritas que se ENLAZAN en vez de copiarse: `limites-del-fundador.md` («CÓMO VIAJA UN «SÍ» DEL
  FUNDADOR»), `orquestador-autonomo.md` §3, §5bis.5 y §7, `dos-equipos.md` §1, §3 y §4,
  `docs/producto/DECISIONES-DEL-FUNDADOR.md`, `cicatrices/S0.md` (18-oct), A8, A13 y A21 de
  `00-normas-comunes.md`. En `docs/ERRORES_ASESOR.md` no hay ninguna de las siete.
- No hay guard de lenguaje claro para `docs/equipo/` en la casa (buscado por nombre en `tests/` y `scripts/`).

## Lo que me salió mal (A9)

Puse la línea como PRIMERA de A1, delante del bloque de órdenes. `tests/scrum996d-a1-no-regenera-a-ciegas.test.mjs`
exige que A1 abra con ese bloque y cayó en rojo en mi árbol, antes de empujar («la A1 debería abrir con ≥ 2 órdenes
y veo 0»). Lo arreglé moviendo la línea, sin tocar el test (regla 41). Ya lo impide ese test.

## Pruebas

- `npm run guards:entrada`
- `node scripts/carriles.mjs comprobar`
- `tests/scrum1295-carriles.test.mjs`, `tests/scrum996-suelo-de-arranque.test.mjs`,
  `tests/scrum996d-a1-no-regenera-a-ciegas.test.mjs`, `tests/scrum514-aprobado-y-aplicado.test.mjs`,
  `tests/scrum2019-puestos-s6-s7.test.mjs`, `tests/scrum1294-a9-leccion-en-a10.test.mjs`

---

# SCRUM-2039 · apéndice · lección 8: apéndices entrelazados al traer `main` (S0)

**Medido contra:** `origin/main` = `bdd3c0322d58b9bcf2e48d0419a58fc6ec1c7ce2` · 2026-12-11T17:48:35Z
A9: sin fallo que generalice — el primer juguete no reprodujo (dio conflicto) porque le faltaba la regla `union` del repo; eso llevó a la causa y queda escrito abajo, no es un fallo de proceso

**Rama:** `scrum-nunca-mas-apendices`, de `origin/main` · worktree `D:/yaqu-wt/s0-11dic-apendices` · **Gate:** commit
LOCAL; el push lo hace el orquestador.

## La orden

Encargo del orquestador a la S0, 11-dic-2026 (noche): una lección en `nunca-mas.md` con el hallazgo de la S5
(1956o) y el de la S2 (1956f), medida con dos ramas de juguete y con el comando que lo caza y su control
positivo. Si cabe un guard barato, se propone con carril y no se hace.

## Lo que cambia

| fichero | qué |
|---|---|
| `docs/equipo/nunca-mas.md` | entrada 8, con los cinco campos de las demás. Enlaza A4 en vez de copiarla |
| `docs/master/SCRUM-2039.md` | este apéndice |

`docs/master/SCRUM-1956.md` no se toca (lo dejó bien la S5).

## La causa, medida

`.gitattributes` da `merge=union` a `docs/master/*.md` (SCRUM-839d) y a `docs/equipo/cicatrices/*.md`
(SCRUM-1734). Con dos sumas en el mismo sitio, `union` se queda con las dos y no pone marcas. Si las dos sumas
comparten líneas, git las casa y reparte el resto alrededor.

- **El merge real se repite tal cual:** `git merge-tree --write-tree ad1e4a400 bc3aa187e` sale 0 (sin
  conflicto), y el blob de `docs/master/SCRUM-1956.md` que deja es `3f3768802a39…`, el MISMO que el del merge
  `2a61774a6` de la S5. Sin `union`, `git merge-file` sobre esas tres versiones da 1 conflicto.
- **Juguete, en `D:/yaqu-tmp/juguete-union` y `D:/yaqu-tmp/juguete-sin`** (Git Bash; el guion entero, abajo):
  base de 3 líneas, la rama añade «Apéndice O» (14) y `main` «Apéndice N» (15), los dos con «## Aceptación →
  dónde se ve», la cabecera de tabla y «## Medido». Con `R.md merge=union`: el merge sale 0 y deja 26 líneas
  donde tocaban 32, con las filas de N debajo del «## Medido» de O. Sin la regla: `CONFLICT (content)`, sale 1.
- **El caso de la S2 es otra forma:** en `ad1c59d51` el fichero no existía en la base (los dos lados lo
  crearon). La rama tenía SOLO su apéndice (100 líneas) y `union` lo puso DELANTE de `main` entero (386). Contra
  `main` es un solo tramo, pero en `@@ -0,0`, no al final. Por eso la comprobación pide las dos cosas: un tramo,
  y al final.

## La comprobación y sus controles

Contra `main` (padre 2 del merge): `git diff -U0 <merge>^2 <resultado> -- <F> | grep '^@@'` debe dar UNA línea
que empiece por `@@ -N,0`, con N = `git show <merge>^2:<F> | grep -c ''`.

| caso | qué sale | veredicto |
|---|---|---|
| juguete, merge con `union` | `@@ -4,0 …` y `@@ -12,0 …` (N = 18) | mezclado ✔ |
| juguete, rehecho «main + O» | `@@ -18,0 +19,14 @@` | bien ✔ |
| S5, merge `2a61774a6` | `@@ -1094,0 …` y `@@ -1185,0 …` (N = 1.234) | mezclado ✔ |
| S5, rehecho `acab85622` | `@@ -1234,0 +1235,78 @@` | bien ✔ |
| S2, merge `ad1c59d51` | `@@ -0,0 +1,100 @@` (N = 386) | mezclado ✔ |
| S2, rehecho `baa127332` | `@@ -386 +386,120 @@` | lo marca: el `main` de entonces acababa sin salto de línea, y el rehecho se lo puso. Mirado a ojo, solo cambia ese final |

Segunda sonda, la de la S5: líneas del resultado = las de `main` + las de la rama − las de la base. Juguete:
26 frente a 32; S5: 1.307 frente a 1.312, y 1.312 en el rehecho.

Las líneas se cuentan con `grep -c ''` y no con `wc -l`: `wc` no cuenta una última línea sin salto, y en
`ad1c59d51^2` da 385 donde hay 386.

## El juguete, para repetirlo

```bash
D=/d/yaqu-tmp/juguete-union   # vacío y FUERA del repo; sin el `echo` de .gitattributes, es el control sin union
rm -rf "$D"; mkdir -p "$D"; cd "$D"
git init -q -b main; git config user.email j@ejemplo.invalid; git config user.name juguete
echo 'R.md merge=union' > .gitattributes
printf '# SCRUM-T · registro\n\nPrimer tramo.\n' > R.md; git add -A; git commit -qm base
git checkout -qb rama
printf '\n# Apéndice O\n\nLo que hizo O.\n\n## Aceptación → dónde se ve\n\n| punto | dónde |\n|---|---|\n| O1 | aquí |\n\n## Medido\n\nO midió 3 de 3.\n' >> R.md
git commit -qam 'apéndice O'; git checkout -q main
printf '\n# Apéndice N\n\nLo que hizo N.\n\n## Aceptación → dónde se ve\n\n| punto | dónde |\n|---|---|\n| N1 | aquí |\n| N2 | allí |\n\n## Medido\n\nN midió 4 de 4.\n' >> R.md
git commit -qam 'apéndice N'; git checkout -q rama
git merge -q --no-edit main; echo "merge sale: $?"
# rehecho «main entero + tu apéndice» (vale si tu rama solo AÑADIÓ al final; si no, a mano):
F=R.md; B=$(git merge-base HEAD^1 HEAD^2)
{ git show HEAD^2:$F; git show HEAD^1:$F | tail -n +$(( $(git show $B:$F | grep -c '') + 1 )); } > $F
git commit -qam 'registro rehecho: main entero + apéndice O'
```

El rehecho se hace en Git Bash: en PowerShell 5.1, `>` y `Set-Content` cambian la codificación del fichero.

## Propuesta de guard barato (NO hecho) · carril S5

Dueña: S5 (`node scripts/carriles.mjs de scripts/conflicto-de-registro.mjs .github/workflows/conflicto-de-registro.yml`
→ S5 los dos).

1. **En el job `conflicto-de-registro`**: después de su merge con `union`, por cada registro que tocaron los dos
   lados, la comprobación de arriba. Si no sale un tramo al final, NO empuja y lo deja a una persona. Es el sitio
   que más importa, porque hoy empuja esos merges sin que nadie los mire.
2. **En `npm run pre-push`**: la misma comprobación sobre los merges de `main` de la rama que aún no están en
   `origin/main`.

Coste: dos `git diff -U0` y un `git show` por registro tocado. Falso positivo conocido: un `main` que acaba sin
salto de línea (caso S2, `baa127332`), y un merge donde `main` corrigió una línea vieja del registro además de
añadir; los dos se miran a ojo. Que se abra el ticket lo decide el orquestador: la S0 no abre tickets.

## Pruebas

- `npm run guards:entrada`
- `npm run pre-push`
- A mano: `tests/scrum836-ancla-de-mutacion-viva.test.mjs`, `tests/scrum411-exports-inalcanzables.test.mjs`,
  `tests/scrum1294-a9-leccion-en-a10.test.mjs`

---

# SCRUM-2039b · apéndice · el guard de los apéndices entrelazados: job y pre-push (S5)

**Medido contra:** `origin/main` = `c01c1d719e2c0f0d2ca31b62bda10abaa9d91011` · 2026-12-11T18:37:27Z
A9: sin fallo que generalice — dos tropiezos de banco, cazados antes de entregar: una cifra mal sumada en mi test (16 donde S0 midió 18) y un analizador de mutaciones que cortaba los nombres con paréntesis

**Rama:** `scrum-2039b-guard-apendices`, de `origin/main` · worktree `D:/yaqu-wt/s5-2039b` · **Gate:** commit LOCAL;
el push lo hace el orquestador.

## La orden

Encargo del orquestador a la S5, 11-dic-2026 (tarde): la propuesta de guard de S0 (arriba). ① El job
`conflicto-de-registro` pasa la comprobación de S0 sobre cada registro que juntó su merge `union`; si no sale bien,
no empuja y lo dice en el resumen con el fichero y los tramos. ② Si cabe, lo mismo en `npm run pre-push`.
Prohibido quitar `merge=union` o cambiar cómo se hacen los merges. Durante el trabajo, por `SendMessage`, el
orquestador levantó esa prohibición SOLO para invertir el orden de los dos argumentos del merge del job, y aceptó
98 de 130 (abajo). Ninguna decisión del fundador citada.

## PASO 0

`decidir()` del job, con los padres REALES de los merges, antes de tocar nada: `2a61774a6` (1956o) → `EMPUJAR`;
`6b13c009c` (1956q, S1) → `EMPUJAR`; `ad1c59d51` (1956f) → `NO-EMPUJA` por `FUERA-DE-REGISTRO` (chocaba también en
`.claude/carriles.json`). El job empujaba registros entrelazados.

## El dato que cambió el encargo: `union` pone primero lo de «ours»

El job hacía `merge-tree <PR> <main>`: «ours» era el PR, y `union` escribe primero las líneas de «ours». Así, aunque
no se entrelacen, el apéndice del PR queda DELANTE del de main, y la comprobación de S0 («un tramo, al final») no
pasa casi nunca. Medido con `docs/master/evidencias/SCRUM-2039/tres-variantes.mjs` sobre los **130 merges que empujó
el job y están en `main`** (1 registro en conflicto por merge). Control: con el orden de entonces, `merge-tree`
reproduce el árbol real en 130/130.

| variante | pasan (por merge) |
|---|---|
| hoy · PR como «ours» · estricta (A) | 1 / 130 |
| hoy · PR como «ours» · un tramo donde sea, nunca en `-0,0` (B) | 103 / 130 |
| invertido · main como «ours» · estricta (A), con la excepción de «sin salto final» | **98 / 130** ← la entregada |
| invertido · main como «ours» · (B) | 112 / 130 |

Sin la excepción de «sin salto final», la invertida estricta da 93. Desglose por registro — hoy: bloque delante 102 ·
bloque en `-0,0` 9 · entrelazados 15 · sin tramos (resultado = main) 3 · bien 1. Invertido: bien 93 · bien sin salto
final 5 · bloque delante 14 · entrelazados 15 · sin tramos 3. Fuera de los registros, invertir **no cambia nada**:
0 de 130 árboles difieren en un fichero que no sea registro, y 0 merges pasan a tener conflicto. Los 32 que no pasan
vuelven a resolverse a mano, que es lo seguro.

**Los 15 entrelazados**, que siguen entrelazados con el orden invertido, para que se puedan revisar:

| registro | merges |
|---|---|
| `docs/master/SCRUM-1787.md` ×6 | `42c067f7b` · `5bcc4e6ca` · `c57b1672f` · `f7350fd16` · `28b934f7d` · `fbf5d2cb9` |
| `docs/equipo/cicatrices/J1.md` ×3 | `f7c0c791a` · `e5cd20c0a` · `2c1273fc2` |
| `docs/master/SCRUM-1807.md` | `973604ddc` |
| `docs/master/SCRUM-1732.md` | `24a3ade8b` |
| `docs/master/SCRUM-1756.md` | `2b20d4c89` |
| `docs/master/SCRUM-1647.md` | `2babe8ab8` |
| `docs/master/SCRUM-1569.md` | `fa1897e48` |
| `docs/master/SCRUM-964.md` | `18c3e3686` |

Están en `main` desde que se mergearon: este guard solo impide los siguientes. Revisarlos es otra tarea.

## Lo que cambia

| fichero | qué |
|---|---|
| `scripts/conflicto-de-registro.mjs` | `apendiceAlFinal()` (la comprobación de S0, con su excepción) · `registrosTraidosDeMain()` (para el pre-push) · en `decidir()`: el merge con main como «ours» y la cerradura 3, que devuelve `NO-EMPUJA` / `APENDICE-MEZCLADO` con fichero, tramos y por qué |
| `.github/workflows/conflicto-de-registro.yml` | el resumen de `NO SE TOCA` lista cada registro mezclado con sus tramos; la cabecera lo cuenta |
| `scripts/pre-push.mjs` | paso 3/3: los merges de main que la rama trae y no están en ningún remoto de origin; cada registro que tocaron los dos lados se mira en la PUNTA contra el último main que trae la rama. MAL → ROJO (1) con fichero, tramos y la receta de `nunca-mas.md` entrada 8; no poder mirar → CIEGO (2) |
| `tests/scrum2039b-apendice-al-final.test.mjs` | NUEVO, 21 tests: juguetes, los merges reales, el job por efecto y el pre-push |
| `docs/master/evidencias/SCRUM-2039/tres-variantes.mjs` | la medida de las cuatro variantes |
| `tests/scrum723-guard-contra-su-base.test.mjs` | declarados, con su motivo: mi test en `[rev-parse]` (repos sintéticos, como 839d/839e) y, en las indirectas, `conflicto-de-registro.mjs`, `pre-push.mjs` y el test, por el `main = 'origin/main'` por defecto del paso 3 (contra la punta solo pregunta `--is-ancestor`; el registro se compara con `merge-base`). Los cazó el propio pre-push |
| `scripts/_escritores-opacos-declarados.json` | mi test, declarado: escribe en repos de juguete del temporal (lo cazó `tests/scrum808`, SCRUM-1179-B) |

Las tres cerraduras de antes siguen igual. Los tests del job que ya había (839c, 839d, 839e) pasan sin tocar sus
juguetes: con main como «ours», sus dos apéndices quedan en el orden bueno.

## El falso positivo de «main sin salto final»: se acepta, estrecho

64 de los 1.522 registros de `main` acababan sin salto de línea (11-dic). Sin excepción, ninguno se podría juntar
solo. Se acepta UN caso: el tramo es `@@ -N +N,M @@`, su `-` es la última línea de main, la siguiente es
`\ No newline…` y el primer `+` es esa misma línea; el resto, solo sumas. Si la última línea cambia, es MAL (test
propio y mutación propia). Caso real: `baa127332` → `@@ -386 +386,120 @@`, BIEN. La otra forma que S0 apuntó, main
que corrige una línea vieja del registro, sigue saliendo MAL: queda a mano.

## Controles

| caso | sale | |
|---|---|---|
| `2a61774a6` contra su `^2` (1956o) | MAL · `@@ -1094,0 …` y `@@ -1185,0 …` (N = 1.234), «entrelazado» | test |
| `acab85622` contra `2a61774a6^2` | BIEN · `@@ -1234,0 +1235,78 @@` | test |
| `ad1c59d51` contra su `^2` (1956f) | MAL · `@@ -0,0 +1,100 @@` (N = 386), delante de main entero | test |
| `baa127332` contra `ad1c59d51^2` | BIEN, por la excepción · `@@ -386 +386,120 @@` | test |
| `6b13c009c` contra su `^2` (1956q) | MAL · `@@ -1234,0 …` y `@@ -1303,0 …` (N = 1.312) | a mano |
| `ba6fbc70f` contra `6b13c009c^2` | BIEN · `@@ -1312,0 +1313,72 @@` | a mano |
| `decidir()` con los padres reales de `2a61774a6` y de `6b13c009c`, ya invertido | `NO-EMPUJA` / `APENDICE-MEZCLADO`: comparten líneas y siguen entrelazados | test (el primero) |
| juguete de S0 en `D:/yaqu-tmp/s5-2039b/juguete`, fuera del repo | merge: MAL, `-4,0` y `-12,0` (N = 18), lo mismo que el comando a mano; rehecho: BIEN, `-18,0 +19,14` | a mano |
| `npm run pre-push` de verdad, en un worktree desechable con un merge de main entrelazado sin empujar | paso 3 ROJO con fichero y tramo, salida 1; rehecho el registro, paso 3 verde | a mano, worktree y rama borrados |

El paso del pre-push mira lo que NO está en ningún remoto: sobre la rama de 1956q, ya empujada por el orquestador
mientras medía, dice «0 merges», que es lo cierto.

Rojo primero: el test entró en rojo, 20 de 20, contra el código de antes (commit
`1e6fe3354fdcf09afb10c56c641e02aedfb51411`). El job empujaba el entrelazado, y el positivo dejaba «PR delante de
main».

Mutaciones: catálogo → `tests/scrum2039b-apendice-al-final.test.mjs`

Nueve, aplicadas una a una sobre la base sin mutar (21/21), cada una con `git diff --numstat` 1/1 y restaurada con
`git restore --source=HEAD`: las nueve mueren en el test que declaran, y el árbol queda limpio. La nº 3 (`!== 1` →
`< 1`) vivía: con dos tramos el primero nunca está en `-N,0`, así que el veredicto no cambiaba; ahora el control
real exige el diagnóstico «entrelazado», que es lo que lee quien corre el pre-push.

## Pruebas

- `tests/scrum2039b-apendice-al-final.test.mjs` 21/21
- Vecinos: `tests/scrum839c-la-pasada-se-ejecuta.test.mjs`, `tests/scrum839d-union-solo-en-el-registro.test.mjs`,
  `tests/scrum839e-solo-pr-armados.test.mjs`, `tests/scrum1933-pre-push.test.mjs`, `tests/scrum1263-gancho-pre-push.test.mjs`
- A mano: `tests/scrum836-ancla-de-mutacion-viva.test.mjs`, `tests/scrum411-exports-inalcanzables.test.mjs`,
  `tests/scrum262-telefonos-de-prueba.test.mjs`, `tests/scrum414-url-a-mano.test.mjs`,
  `tests/scrum419-ci-declara-lo-que-no-corre.test.mjs`: 62/62, 0 saltados
- `npm run pre-push`: paso 1 (`guards:entrada`) verde · paso 3 verde · paso 2 ROJO SOLO en `tests/scrum461` y
  `tests/scrum733`, con `MODULE_NOT_FOUND` de `.prisma/client`: este worktree es nuevo y no tiene el cliente de
  Prisma generado (no lo generé: bajaría motores, y no toco nada de esquema). No es de esta rama; lo dirá el CI
- `tests/scrum723-guard-contra-su-base.test.mjs`, `tests/scrum808-el-arbol-que-queda-mutado.test.mjs`: verdes
- Este apéndice, con su propia comprobación: contra el `SCRUM-2039.md` de `main`, un tramo al final

## Lo que NO se hizo

- No se empuja nada (lo hace el orquestador). El ticket no se cierra: es la parte 2 de 2.
- El orden de los merges que hace cada sesión a mano (`git merge origin/main`) no cambia: el pre-push lo comprueba
  y, si sale mal, pide rehacerlo.

## Dos rojos del CI en el PR #3666 (run 48851664810), y su arreglo (S5, 2026-12-11T19:28:04Z)

Los dos, reproducidos en local sobre `5cb1b1ead2607303091bbd1532ca6602e7a17b1c` antes de tocar nada. No se toca
ningún guard ni ninguna declaración, y el job y el pre-push no cambian.

| guard | qué decía | qué se cambia |
|---|---|---|
| SCRUM-1179-B · `tests/scrum775-suelo-que-no-dispara.test.mjs` (el censo de SUELOS, no el de escritores opacos) | «NUEVO suelo que el censo NO SABE LEER: `tests/scrum2039b-…` · decidir · v.accion (1 vistos, 0 declarados)»: hay 7 ficheros con una `decidir`, y mi test la sacaba del espacio de nombres | el test importa `decidir` y `gitReal` por su nombre; el censo ya lee ese suelo y no hace falta declararlo |
| SCRUM-846c · `tests/scrum846c-trinquete-instrumentos-con-caso.test.mjs` | «HAY 1 INSTRUMENTO(S) DE MEDICIÓN SIN UN CASO CONOCIDO DELANTE: `scripts/conflicto-de-registro.mjs` :: contarLineas» | test nuevo con cuatro respuestas sabidas (con salto final, sin él, líneas en blanco y vacío) y su mutación en el catálogo: sin la cuenta de la última línea, ese test cae |

El test pasa de 21 a 22 casos y el catálogo, de nueve a diez mutaciones; la décima, aplicada y restaurada por
bytes: cae. Ninguno de los dos guards está en `npm run pre-push`, y por eso su verde no los avisó: meterlos ahí es
otra tarea y la decide el orquestador.
