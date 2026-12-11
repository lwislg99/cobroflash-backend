# SCRUM-1968 · 1.5 — La sala distingue y CUENTA: cuántas sesiones trabajan, cuántas esperan al robot y cuántas están aparcadas (S5)

**Medido contra:** `origin/main` = `08fef92f33990a22eddfca58d5d6281dd3636a8d` · 2026-12-08T17:39:13Z

Versión: 1.5 Subidas rápidas (SCRUM-1932)

A9: sin fallo que generalice — mi único tropiezo fue de herramienta: al añadir tests al plugin importé `juzgarVigia` por segunda vez en el mismo fichero y `claude plugin test` lo cazó al cargar (abajo, en «Plugin»).

Puesto S5, encargo del orquestador (cabecera del 8-dic; firma SCRUM-1656 c.21408, delegación c.21978). Rama `scrum-1968-marcador-sala`.

## El pedido

Literal del fundador (8-dic): «molaría añadir a la sala un marcador de cuántas sesiones están trabajando, porque siempre nos liamos, o dejas sesiones por atender que en verdad están a la espera de subir a main o pusheando».

Hasta hoy la línea bajo el prompt decía «los 6 trabajando» cuando no había ningún aviso, que es deducir el verde de una ausencia. Y un puesto cuya sesión había acabado su turno con su PR en el CI salía como TE ESPERA, o como VACIO si ya no tenía sesión, y contaba como aviso igual que un puesto caído.

## Qué lee la sala (medido antes de tocar)

- El plugin vivo es `D:/MILLONARIO/cobroFlash/mods-yaqu/yaqu-sala/hooks/register.js`: el marketplace `yaqu` es de tipo `directory` (`~/.claude/plugins/known_marketplaces.json`). La copia de `~/.claude/plugins/cache/yaqu/yaqu-sala/0.1.0/` es la COPIA MUERTA con su `LEEME`, y no la he tocado.
- El plugin corre `node D:/MILLONARIO/cobroFlash/_sala/scripts/equipo/sala.mjs` cada 3 min. Lee su stdout (una línea por cosa, `ESTADO|…`) y su código de salida, y lo deja en una caché compartida. Comprueba que la salida cuadra: 0 sin avisos, 1 con avisos; cualquier otra combinación es «NO SÉ cómo está el equipo».
- `sala.mjs` ya LLAMA como procesos a `parados.mjs --json` (las sesiones, con dos fuentes) y a `rojos.mjs` (los PR en rojo, SCRUM-1971). El marcador sale por ese MISMO camino. No hay fichero nuevo ni otro reloj.

## Qué fuente miente menos para «trabajando»

Las dos fuentes candidatas:
- el **lanzador**: `sesion.mjs estado`, que lee `claude agents --json` (lo que el código llama «el panel»);
- el **registro**: `~/.claude/jobs/<id>/state.json`.

`parados.mjs` ya cruza las dos. Las comparé con un muestreo cada ~10 s durante 12 min sobre el equipo vivo (de 17:33Z a 17:45Z del 8-dic), y antes con una foto suelta:

| | |
|---|---|
| rondas | 69 (cada ~10 s), 0 con el panel ilegible |
| lecturas sesión × instante | 276 (sesion-1, -2, -3 y -5, todas con `pid`) |
| coinciden | 273 |
| discrepan | **3, todas en el mismo sentido**: el registro ya dice `done` y el panel sigue diciendo `working/busy` |

Las tres, literales:

```
17:33:35.849Z sesion-1 panel=working/busy  registro=done/active@17:33:35.568Z
17:33:46.180Z sesion-1 panel=working/busy  registro=done/active@17:33:35.568Z
17:45:04.088Z sesion-1 panel=working/busy  registro=done/active@17:45:00.161Z
```

La foto suelta de antes da lo mismo con otra sesión. A las 17:31:3xZ `sesion.mjs estado` (la copia instalada, `AppData/Local/yaqu-equipo`) daba `sesion-3` por `working/busy`, y su `state.json` ya decía `done` desde las 17:31:38.041Z. A las 17:31:55Z el panel ya la daba por `done/idle`.

Lo que mide esto, y lo que NO:
- **en el cambio de turno, el panel va por detrás del registro, entre 10 y 20 s**: en esa ventana, contar sólo con el panel cuenta como trabajando una sesión que ya acabó. El registro no se adelantó ni una vez en sentido contrario (nunca dijo `working` con el panel diciendo `done`);
- el registro escribe `done` con `tempo=active` (las tres veces), así que `tempo` solo tampoco dice si trabaja: lo dice `state`;
- en estos 12 min **ninguna sesión se bloqueó** ni murió, así que esta muestra no mide los otros dos casos que ya están medidos de antes: el panel que da por `working` a trabajos muertos sin `pid` (SCRUM-954) y el bloqueo que sólo vive en `tempo`/`needs` del registro (SCRUM-1357b). No los vuelvo a afirmar con esta muestra; los cito.

**Miente menos el registro** en el cambio de estado, pero **no sabe si hay proceso**, que sólo lo sabe el panel.

**Decisión:** «trabajando» = el PANEL la da por `working` CON proceso (`pid`) **y** el REGISTRO no la da por terminada ni bloqueada. Es la clase `trabajando` de `parados.mjs`, sin copiarla. Ninguna de las dos fuentes vale sola:
- **el panel** es el único que sabe si hay proceso; sin `pid` da por `working` a trabajos muertos desde hace semanas (SCRUM-954). Y su `working/busy` va **por detrás** en el cambio de turno;
- **el registro** es el primero en decir que la sesión acabó o se bloqueó (`tempo=blocked`, `needs`, que el panel no enseña); pero no sabe si hay proceso.

Cuando discrepan, gana la que NO dice «trabajando». Por eso el marcador cuenta sólo lo que las dos dan por vivo y trabajando.

## La obra

**`scripts/equipo/rojos.mjs`**: nueva `enCursoDe(prs, {obligatorios})`. Devuelve los PR de rama `scrum-*` con algún check OBLIGATORIO cuya última ejecución sigue en cola o en marcha en la punta. Sale de la MISMA llamada a `gh` y de la MISMA lista de obligatorios (leída del ruleset) que los rojos. `medir` y `--json` llevan ahora `enCurso`. La salida en modo línea no cambia: esperar al robot no es un aviso.

**`scripts/equipo/sala.mjs --marcador`** (sólo con la opción):
- primera línea `MARCADOR|3 trabajando|2 esperando-robot|1 aparcada(s)|1 aviso(s)`;
- `ROBOT|S3|#3583|scrum-1934-shards-tanda|checks corriendo hace 12 min|sesion-3 acabó su turno (pid 22424)` **en lugar del** TE ESPERA de una sesión que acabó su turno, o del VACIO de un puesto sin sesión, cuando ese puesto tiene un PR esperando al robot. Igual que APARCADO, no cuenta para la salida;
- la rama se ata a su puesto por el worktree donde vive (`git worktree list --porcelain`, y la carpeta `C:/yaqu-wt/s3-4dic-1934` da S3 con `puestoDe`). Una rama en worktrees de dos puestos distintos no se ata a ninguno.

**Lo que no se pudo atar o mirar no se calla.** Puede ser una rama sin worktree de puesto, `gh` o `git` sin contestar, o un `rojos.mjs` viejo sin `enCurso`. En esos casos el TE ESPERA o el VACIO se quedan como estaban (más ruido, nunca un verde) y el marcador dice `? esperando-robot (por qué)`. Si `parados.mjs` no pudo mirar algo, dice `? trabajando (contadas N, no pude mirarlo todo)`.

**Por qué va detrás de una opción.** El plugin comprueba que la salida cuadra. Un plugin viejo que leyera MARCADOR o ROBOT los contaría como avisos con salida 0 y pintaría «NO SÉ». Con la opción, plugin viejo + guion nuevo da lo de siempre, y plugin nuevo + guion viejo (`_sala` sin actualizar) no ve el MARCADOR y escribe «? trabajando (… ponlo al día con main)». Ninguno de los dos cruces pinta un número inventado.

## Plugin (`mods-yaqu`, fuera del repo; copias `register.js.bak-8dic-antes-de-1968` y `sala.test.ts.bak-8dic-antes-de-1968`)

- llama al vigía con `--marcador`;
- `MARCADOR` y `ROBOT` no son avisos: ni para la comprobación de salida ni para el toast;
- la línea bajo el prompt dice el marcador tal cual (`SALA · ⛔ 2 PR en rojo >2h · 4 trabajando · 0 esperando-robot · 1 aparcada(s) · 3 aviso(s) · PR hoy: …`), y no un «los 6 trabajando» deducido de que no haya avisos;
- `/sala`, `/jefe` y `/panel` enseñan el marcador; los ROBOT van en su propio bloque «⏳ Esperando al robot (no es un aviso)», y en el panel el puesto sale con ⏳;
- **caché `v2` → `v3`**: las sesiones abiertas siguen con el plugin de antes hasta que se relanzan, y leerían las líneas nuevas como avisos.

Tests del plugin (`claude plugin test .`): **38 pass** (33 de antes y 5 nuevos). El tropiezo: el primer intento no cargó porque importé `juzgarVigia` dos veces («has already been declared»).

## Probado EN ROJO

**Un estado de cada tipo** (`tests/scrum1968-marcador-sala.test.mjs`, 10 tests). El banco tiene S1 y S2 trabajando, S3 que acabó su turno con su PR en el CI, S4 sin sesión y con su PR en el CI, S0 aparcado y S5 sin sesión ni PR. Sale `MARCADOR|2 trabajando|2 esperando-robot|1 aparcada(s)|1 aviso(s)`, con dos ROBOT y un solo VACIO, y salida 1.

**Una sesión parada a propósito → el contador baja.** Con `sesion-2` parada (`stopped`, sin proceso) sale `MARCADOR|1 trabajando|…|2 aviso(s)` y aparece `VACIO|S2`. Se prueba con la función pura y también POR EFECTO, con `sala.mjs --marcador` de verdad sobre `parados.mjs`, `rojos.mjs` y `git` doblados (`PARADOS_CLAUDE`, `ROJOS_GH` y `SALA_GIT`, nuevo).

**Mutaciones a mano**: cada una tumba el test nuevo (no se declaran en `MUTACIONES_QUE_ME_TUMBAN`: se pagan en el CI de todos, SCRUM-935):

| mutación | tests que caen |
|---|---|
| M1 contar «trabajando» sin mirar la clase | 6 |
| M2 ROBOT cuenta como aviso | 4 |
| M3 `enCursoDe` con cualquier check, no sólo obligatorios | 1 |
| M4 una rama con dos dueños se ata igual | 1 |
| M5 sin poder mirar las ramas, se ata igual (fail-open) | 3 |
| M6 aceptar un `rojos.mjs` viejo sin `enCurso` | 1 |

En el plugin: P1 «ROBOT y MARCADOR cuentan como aviso» → 2 fallos · P2 «vigía sin `--marcador`» → 1 · P3 «sin marcador, decir "los 6 trabajando"» → 1.

**Contra el equipo vivo** (17:3xZ, este árbol):

```
MARCADOR|4 trabajando|0 esperando-robot|1 aparcada(s)|3 aviso(s)
ROJO|#2881|scrum-523c-declaracion-dos-firmantes|en rojo hace 1032.0 h|…
ROJO|#3586|scrum-1954-ficha-silencio|en rojo hace 94.4 h|…
VACIO|S4|ninguna sesión suya con proceso|su puesto está SIN CUBRIR|estaba aparcado, pero sesion-4 se lanzó después de aparcarlo (2026-12-08T17:00Z)
APARCADO|S0|hasta 2026-12-08T20:00Z|…
```

Las 4 «trabajando» coinciden una a una con `claude agents --json` en ese minuto: `sesion-1`, `sesion-2`, `sesion-5` y `sesion-3`, ésta relanzada como `42c02dcd`. Sin `--marcador`, la salida es idéntica a la de antes, sin la primera línea.

Tests relacionados en verde: `scrum1968`, `scrum1971-rojos`, `scrum1357d-sala`, `scrum1357e-aparcado-no-es-caido` y `scrum1357f-pregunta-sin-proceso` (41/41).

## Lo que queda FUERA (y de quién es)

- **`_sala` sigue a `main` A MANO** (está en `f3e473eb2`, detached). Mientras no se ponga al día tras el merge, la sala dirá «? trabajando (… ponlo al día con main)». Eso es honesto pero no sirve. Al verde lo pongo al día yo (`git -C D:/MILLONARIO/cobroFlash/_sala checkout --detach origin/main`); si no llego, es del orquestador.
- Las sesiones ya abiertas siguen con el plugin de antes hasta que se relanzan (el código del mod se carga al arrancar la sesión).
- Una rama cuyo worktree se borró, o vive en una carpeta sin `sN-` (`wt-s3-…`), no se ata: su puesto sigue saliendo como aviso. Así se falla hacia el ruido.
- Un puesto con una sesión TRABAJANDO y un PR en el CI cuenta como trabajando y no como esperando-robot: la sesión está viva y mirando, y eso es lo que el fundador quiere saber.
