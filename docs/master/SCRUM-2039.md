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
