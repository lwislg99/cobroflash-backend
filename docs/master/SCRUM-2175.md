# SCRUM-2175 · `git -C <árbol> switch -c / checkout -- / restore` pasaba el `guard-dangerous` sin que mirara ningún árbol (J6) · 23-dic

**Medido contra:** `origin/main` = `449f9e52d38f0e39b0e2609447b812d807a09c42` · 2026-12-23T21:56:09Z (cabecera `Date:` de GitHub)

Versión: 1.8

## Reproducción (dos repos de prueba, el JSON por la entrada del hook; ninguna orden se ejecutó)

`<S>` = repo con `f.txt` modificado y `nuevo.txt` sin rastrear · `<L>` = repo limpio. «Desde» es la carpeta de la sesión.

| desde | orden | hook de main | con el cambio |
|---|---|---|---|
| S | `git switch -c X` | bloquea | bloquea |
| L | `cd <S> && git switch -c X` | bloquea | bloquea |
| L | `git -C <S>` + `switch -c X` · `checkout -b X` · `checkout -- f.txt` · `checkout .` · `restore f.txt` · `reset --hard` · `clean -fd` | **pasa** (las siete) | bloquea |
| L | `git -C "<S>" switch -c X` con `\` (PowerShell) y con `/c/…` | **pasa** | bloquea |
| L | `git -C .. -C "sucio dir" restore f.txt` | **pasa** | bloquea |
| S | `git -c core.pager=cat checkout -- f.txt` · `git --no-pager reset --hard` | **pasa** | bloquea |
| L | `git --git-dir=<S>/.git --work-tree <S> checkout -- f.txt` | **pasa** | bloquea |
| L | `git -C "$WT" checkout -- f.txt` · `git -C <no existe> restore f.txt` | **pasa** | bloquea: no se puede saber el árbol |
| S | `git -C <L> switch -c X` · `git -C <L> checkout -- f.txt` · `cd <L> && git switch -c X` | pasa | pasa |
| S / L | `git -C <S> status` · `git -C "$WT" log --oneline` | pasa | pasa |

La contradicción del ticket: usar `git -C` para `switch` «porque el hook mira el directorio de la sesión» funcionaba porque el hook no miraba NADA, no porque mirara el árbol bueno. Desde aquí `-C` con la ruta escrita sí mira ese árbol.

## Qué cambia en `.claude/hooks/guard-dangerous.mjs`

- `invocacionGit` salta las opciones globales y entrega a la regla 6 la orden sin ellas (`descarteGit` no se toca). `-C`, `--git-dir`, `--work-tree`, las de pathspec y tres claves de `-c` (`core.worktree`, `core.bare`, `core.excludesFile`) se le repiten a git en la pregunta: las encadenadas las resuelve git.
- Las demás `-c` NO se le pasan a git: hay claves que ejecutan (`core.fsmonitor`) y el hook corre antes del permiso.
- Árbol en una variable, una sustitución o un glob, opción global desconocida o `include.path`: PARA, solo si la orden es de la familia.
- Regla 7: la ruta relativa de `git -C X worktree remove rel` se mira ADEMÁS desde X.
- Los avisos dicen qué árbol se ha mirado y, primero, `cd <tu arbol> && …`; el permiso de un solo uso va después.

## Rojo, verde y no regresión

- **Rojo**, hook de main: 18 tests, 3 pasan (el banco y los dos controles de «deja») y 15 caen. **Verde**: 18 de 18.
- **Ningún bloqueo perdido**: las 441 llamadas a `evaluar()` de los tests del hook, por el hook de main y por el nuevo: 193 bloquean en los dos, 188 pasan en los dos, 60 pasaban y ahora bloquean (todas con opciones globales de git) y **0** bloqueaban y ahora pasan.

Mutaciones: catálogo → `tests/scrum2175-guard-git-c.test.mjs`

Las 19, de una en una en local: cada una tumba el caso que declara.

## Lo que queda fuera

El bloque «SCRUM-2175 — … NO cubre» del hook: `GIT_DIR`/`GIT_WORK_TREE` por el entorno, alias de git, `git.exe`/`env git`, las formas que la regla 6 nunca ha mirado (`checkout -f`, `checkout <ruta>` sin `--`, `switch --create`, `switch --discard-changes`) y varios `cd` en la misma orden. Precio: `git -C "$WT" reset --hard` para aunque ese árbol esté limpio; se escribe la ruta.

A9: comprobación → `tests/scrum2175-guard-git-c.test.mjs`
