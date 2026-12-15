# SCRUM-1966 · `guard-dangerous` dejaba pasar una redirección que trunca cuando el destino va en una variable (`for f in …; do git show …:"$f" > "$f"; done`): puerta 5-bis por la FORMA del destino (J6) · 15-dic

**Medido contra:** `origin/main` = `67d103faa8391f7a0663817941a2fde6d32711cb` · 2026-12-15T04:39:09Z (cabecera `Date:` de GitHub)

Versión: 1.8 (El banco de la IA, SCRUM-1946)
Carril, consultado ANTES de escribir (`node scripts/carriles.mjs de`): `.claude/hooks/guard-dangerous.mjs` es de J6 (`docs/equipo/dos-equipos.md:234`); el test y este registro, de quien trabaja el ticket (etiquetas `area-j6`, `equipo-javier`).

## PASO 0

Sin commits (`git log origin/main -i --grep=SCRUM-1966`: 0), sin rama `scrum-1966*` en el remoto (con control positivo: `refs/heads/scrum-20*` sí lista ramas) y sin registro. El PR #1966 que sale al buscar es otro (`scrum-1268b-sembrar-presupuesto`, por número). El ticket no tiene comentarios.

Cobertura previa: de los 18 tests que citan `guard-dangerous` (19 con éste), **0** le mandan al hook un destino de redirección con forma de variable. Los cinco `> "${…}"` de `scrum1648b` son interpolación de JavaScript: llegan al hook como ruta literal. Control positivo del mismo `grep`: este test sí sale.

## Rojo (hook de `main` sin tocar, test nuevo)

`tests/scrum1966-redireccion-con-destino-en-variable.test.mjs` lanza el HOOK DE VERDAD (proceso aparte, entrada JSON) desde un repo fabricado en un temporal, con `a`, `b`, `x.mjs` y `lista.txt` rastreados y sin ignorar. En el temporal no hay remoto: el caso literal va con `HEAD` y no con `origin/main`, porque lo que se mide es la redirección.

- `for f in a b; do git show HEAD:"$f" > "$f"; done` → **PASA** (el defecto, el 4-dic con 12 ficheros).
- Las otras 14 formas del mismo defecto (otros bucles, `$(…)`, acentos graves, glob, `>|`, `&>`, asignación en el comando, `bash -c`, PowerShell) → **0 de 14 paradas**.
- Control positivo: `git show HEAD:a > a` → **PARA** (la 5.ª regla del hook, la de siempre).
- Negativos → 8 de 8 pasan.
- Total: 7 casos · 3 pasan · 4 caen. Uno de los cuatro era **mío**, no del hook (ver «Mi error»).

## Qué cambia (puerta 5-bis, dentro de `perdidaInminente`, cede a `.claude/allow-destructivo` como la 5)

Se decide por la FORMA, sin evaluar el shell ni resolver la variable:

1. `construir()` SUMA a la acción `opacas`: los destinos de `>`, `>|` y `&>` que llevan `$`, acentos graves o un glob SIN comillas (lo dice la `mascara` del token, que ya existía). `redirecciones` y la regla 5 no se tocan.
2. Para si además el comando corre en un bucle (`for`, `while`, `until`, `foreach`, `ForEach-Object`, `%`: el bucle es del COMANDO, porque los `;` lo parten en tres acciones) o si la variable del destino se asigna EN el comando a un fichero que git no ignora (`f=a; … > "$f"`, `export f=b && …`), preguntado con la misma `ficheroQueSePierde` de la regla 5.
3. ALLOWLIST con motivo: un destino opaco que empieza por `/tmp/`, `$TMPDIR/` o `${TMPDIR…}/` no para, porque es la carpeta que el canon de la casa usa para las salidas.

El mensaje dice qué vio (`'> $f'`), por qué (el bucle o la asignación, y A10 «Una red de seguridad que no caza tiene el mismo aspecto que una que no tuvo nada que cazar.») y qué hacer (la ruta en claro, `>>`, o `.claude/allow-destructivo` de un solo uso).

Descartado: (a) parar todo destino opaco: tumba `node x.mjs > "$TMPDIR/salida.log"`, que es uso diario; es la mutación 2 del catálogo y la caza el negativo. (b) Exigir «el comando nombra cualquier fichero del árbol»: con `x.mjs` rastreado, el mismo negativo para. Por eso el banco hace a `x.mjs` fichero rastreado de verdad: si no, el fixture regalaba ese negativo (A23 n.º 13). (c) Resolver la variable leyendo el entorno del hook: el del hook no es el del shell que va a correr.

## Verde y mutaciones

Con el cambio: 7 de 7 · población 24 órdenes · **PARAN 16** (el caso, el control positivo y 14 formas) · **PASAN 8**: `git show HEAD:x > /tmp/fuera` (el del ticket) · `node x.mjs > "$TMPDIR/salida.log" 2>&1` · `for f in tests/*.mjs; do node --check "$f" > /dev/null; done` · `>>` en el bucle · `out="$TMPDIR/x.log"; node x.mjs > "$out"` · `> "${TMPDIR:-/tmp}/copia-$f"` y `> "/tmp/copia-$f"` en el bucle · el bucle mencionado dentro de un `echo '…'`.

Mutaciones: catálogo → `tests/scrum1966-redireccion-con-destino-en-variable.test.mjs`

Las tres, aplicadas sobre el commit `f61b617c78dc9d2e0645817dee88dcce11d34045` con base sin mutar 7 de 7, y restaurado el hook con `git restore --source=HEAD` (árbol limpio tras cada una): puerta anulada → 3 caen, entre ellos EL CASO · condición ensanchada → 2 caen, entre ellos el negativo · `BUCLES` vacío → 2 caen, entre ellos «las demás formas». Las tres MUEREN.

## Mi error

En el primer rojo cayó también «el banco es lo que dice ser», y no por el hook: le pasé a `git check-ignore -q` tres rutas, y con `-q` solo admite una (sale 128). Lo cazó la propia aserción del test. Ahora pregunta una a una, igual que el hook. Y en la tanda dirigida, `tests/scrum189-citas-con-destino.test.mjs` me cazó dos «regla 5 de» en el test sin nombrar fichero: reescritas como «la 5.ª regla del hook» con su ruta, no tocado el guard.

## Lo que queda fuera (dicho, no tapado; también en el comentario final del hook)

- Sin bucle y sin la asignación en el propio comando (`cat a > "$f"` con `f` del entorno, `f=$(git ls-files | head -1)`): pasa.
- `Out-File`, `Set-Content` y `Tee-Object` de PowerShell con destino en variable (no son redirecciones), y `$f = 'a'` de PowerShell.
- `xargs -I{} sh -c '… > {}'` y `find -exec`. `~/x` (la tilde no se expande: regla 5).
- PRECIO, a sabiendas: en un bucle para TODO destino opaco que no empiece por la carpeta temporal (`> "$f.bak"`, `> "$OUT/$f"`). Y si `TMPDIR` apunta dentro del árbol, la allowlist no lo ve.

A9: comprobación → `tests/scrum1966-redireccion-con-destino-en-variable.test.mjs`
