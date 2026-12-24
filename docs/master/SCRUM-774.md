# SCRUM-774 · aislamiento entre sesiones — el árbol (cara A del ticket plegado)

**Fecha:** 22-sep-2026 10:34Z · **Carril:** S5 · infraestructura/sesiones
**Medido contra:** `origin/main` = `1f92f5733359880115b3f76824d38db25bef56e0` · 2026-09-22T08:34Z
**Rama:** `scrum-774-arbol-mio` · **Worktree:** `wt-s5-774`
**Decisión del fundador:** comentario Jira 16265 (21-sep) — `npm run arbol:mio` en el PASO 0 de las
normas + ampliar `guard-dangerous.mjs:479` a `checkout -b`/`switch -c` con cambios sin commitear.
Condición previa: reproducir el pisotón HOY antes de construir.

Este ticket llegó plegado con dos caras más (LA BASE de dev compartida, LAS REFS de origin que
otras sesiones mueven — comentarios 14629/14647/14706/14710 de Javier) que **no se tocan aquí**:
siguen bloqueadas por «¿qué base le toca a cada worktree?», sin responder. Esta entrega es sólo
**CARA A: el árbol**, que es la que el fundador desbloqueó el 21-sep.

## ① PASO 0 — reproducido, con el guard de HOY (antes de tocar nada)

Repo temporal: rama `scrum-586-victima` con `a.sql` y `b.sql` sin commitear. Sobre ese mismo
árbol, `git checkout -b scrum-760-otra-sesion`:

    ANTES del arreglo → { bloqueado: false, motivo: '' }
    el 'reset --hard' que vino DESPUÉS en el incidente real → { bloqueado: true, ... } (ya cubierto)

**Confirmado: hoy `checkout -b` sobre un árbol con trabajo sin commitear de otra rama NO salta
nada.** El `reset --hard` posterior sí estaba cubierto (regla 6 vieja de `guard-dangerous.mjs`) —
el agujero real es el paso de en medio: cambiar de rama, que no descarta nada pero mueve el suelo
bajo los pies de quien tenía el trabajo.

## ② El arreglo — `.claude/hooks/guard-dangerous.mjs`

`descarteGit()` gana dos casos nuevos, con un campo `tipo` para diferenciar el mensaje:

- `git checkout -b <rama>` / `git checkout -B <rama>` con el árbol sucio → `tipo: 'cambio-de-rama'`.
- `git switch -c <rama>` / `git switch -C <rama>` con el árbol sucio → igual.
- **Fuera de alcance a propósito** (decisión explícita del fundador): cambiar a una rama YA
  EXISTENTE sin crearla (`git checkout otra`, `git switch otra`) sigue sin bloquear, aunque el
  árbol esté sucio — es la operación de rutina de una sola sesión en su propio árbol, y el control
  negativo `'cambiar de rama'` de `scrum454` (l.191, ya existente) lo exige así.

El mensaje para `tipo: 'cambio-de-rama'` NO dice «se perdería» (nada se pierde: git arrastra el
trabajo a la rama nueva) — dice que la rama actual CAMBIA bajo un árbol con algo sin commitear, cita
el incidente y remite a `npm run arbol:mio`.

## ③ `npm run arbol:mio` — punto 2 del ticket

`scripts/arbol-mio.mjs`, sólo lectura: `arbolMio(cwd, ticket)` devuelve `{arbol, rama, veredicto}`.
Veredictos: `MIO` (la rama empieza por `scrum-0*<ticket>[a-z]?-`) · `NO-MIO` · `CIEGO` (HEAD
desacoplado, o no es un repo git) · `INFORMATIVO` (sin ticket, sólo reporta). CLI: exit 1 si
`NO-MIO`/`CIEGO`, exit 0 en los otros dos. Usa `ejecutadoDirectamente()` de
`scripts/_puerta-de-entrada.mjs` para la puerta de entrada (SCRUM-765) — no se reinventa la
comparación rota que otros dos tickets de este mismo lote (922/773) estaban arreglando.

**No se ha tocado `docs/equipo/00-normas-comunes.md`.** Ese fichero tiene un solo dueño (S0,
cabecera del propio documento: «nadie más lo edita») — se REPORTA aquí y en Jira para que la S0
añada la línea de `npm run arbol:mio` al PASO 0, en vez de escribirla yo.

## Medido

- `tests/scrum774-arbol-de-otra-sesion.test.mjs`: **11 pass · 0 fail** — el pisotón reproducido y
  cerrado, el `reset --hard` posterior sigue cubierto, positivo (árbol limpio no bloquea),
  negativo (checkout/switch a rama existente no bloquea), `switch -c` cae igual que `checkout -b`,
  `veredictoArbol` (MIO/NO-MIO/CIEGO/INFORMATIVO, con el caso «7740 no es 774»: un prefijo no es
  un nombre), `arbolMio` sobre repo real y fuera de un repo, y el CLI por código de salida.
- `tests/scrum454-destructivo-sin-comprobacion.test.mjs`: **41 pass · 0 fail**, igual que antes de
  tocar el hook — ningún control negativo se rompió (en particular, l.191 «cambiar de rama» sigue
  sin bloquear).
- Las dos suites juntas + `scrum176`/`scrum176b`: **81 pass · 0 fail**.
- `npm run guards:entrada`: 11 guards, verde (un literal `'main'` en un test disparó el censo de
  SCRUM-723 sobre referencias móviles; se cambió por `'rama-cualquiera'` en vez de declarar una
  excepción — el test no necesitaba ese literal en concreto).

## Lo que NO se ha hecho

- ⛔ Las caras B (la base de dev compartida) y C (las refs de origin) del ticket plegado — siguen
  bloqueadas por la pregunta sin responder de qué base le toca a cada worktree.
- ⛔ `stash@{0}` de S1 — no se toca (regla explícita del ticket).
- ⛔ Ninguna rama reescrita, ningún `--force`.
- ⛔ `docs/equipo/00-normas-comunes.md` — reportado, no editado (dueño único: S0).

## SCRUM-774b · `arbol:mio` en el PASO 0 de las normas (S0)

**Fecha:** 26-sep-2026 · **Carril:** S0 (dueña de `00-normas-comunes.md`)
**Medido contra:** `origin/main` = `c3031d8929b268ed37a13b7674f81785aa61a9ed` · 2026-09-26T12:35Z
**Rama:** `scrum-774b-arbol-mio-en-el-paso-0`

Cierra el punto que la sección de arriba dejó «reportado, no editado»: la decisión del fundador
(com. 16265) pedía `npm run arbol:mio` en el PASO 0, y A2 no lo nombraba.

**Corrido antes de escribirlo en la norma:**

| llamada | veredicto | exit |
|---|---|---|
| `node scripts/arbol-mio.mjs 774` desde la rama `scrum-774b-…` | `MIO` | 0 |
| `node scripts/arbol-mio.mjs 1139` desde esa misma rama | `NO-MIO` | 1 |

**Cambio:** `docs/equipo/00-normas-comunes.md` §A2, un párrafo al final: el comando, qué dice y qué
se hace con `NO-MIO`/`CIEGO` (parar y avisar, sin `checkout -b` ni `reset --hard`). Nada más.
A2 ya está en la selección de arranque de `norma.mjs` (`IDS_ARRANQUE` de `scrum996`), así que el
párrafo llega a toda sesión en su `--arranque` sin más cambios.

**Siguen sin tocar:** las caras B y C, y la ampliación de `guard-dangerous` (ya la hizo S5, arriba).

## SCRUM-774c · los censos que leían refs sin foto fija (S5, 24-dic-2026)

Los árboles de trabajo comparten refs: otra sesión hace `fetch` y las tuyas se mueven a media medida. Un censo que
las lee dos veces publica un informe de dos árboles, y nada falla. La foto es `instantanea()` (SCRUM-753).

**Criterio:** es CENSO sin foto si cuenta o clasifica una población de refs y, para un mismo informe, las lee más
de una vez o las lee por su NOMBRE a los dos lados de un `fetch`. Población: los 10 que salen de buscar
`for-each-ref|ls-remote` en `scripts/`. Quien use otra orden de git no está en esa lista.

| script | ¿censo sin foto? | qué se hace |
|---|---|---|
| `censo-reparto.mjs` | sí | leía las entradas de main ANTES del `fetch` y firmaba con el sha de DESPUÉS → foto al principio |
| `censo-tablero-vs-arbol.mjs` | sí | dos lecturas para población y filas (el 454/453), una más por ticket en el motor, y el `fetch` al final → una foto para todo |
| `verificacion-s5/enlace-ticket-rama.mjs` | sí | leía `origin/main` por su nombre a los dos lados de congelarla → se congela antes. Las ramas vivas siguen saliendo de `ls-remote`, que es su autoridad |
| `censo-regla-42.mjs` | es censo, y ya tiene foto | `leerRemoto()` (SCRUM-1539): una lectura y el sha de main en el mismo momento |
| `_censo-reparto.mjs` | no lee refs | recibe el texto; solo se corrige su mensaje, que nombraba `ls-remote` |
| `guard-rama-con-numero.mjs` | no lee refs | `ls-remote` sale solo en un comentario |
| `publicar-juntas.mjs` | no es censo | lee dos refs en UNA orden para decidir una subida |
| `_publicar-juntas.mjs` | no es censo | comprueba DESPUÉS de empujar: tiene que leer el remoto vivo |
| `vigilante-de-despliegue.mjs` | no es censo | una ref, una vez; pregunta por el ahora |
| `verificacion-s5/ramas-borrables.mjs` | no se toca | congela main, y relee el remoto justo antes de borrar a propósito: una foto ahí borraría un commit nuevo |

De paso, mismo defecto: `abierto-con-trabajo-en-main.mjs` tenía la foto y no se la pasaba al motor, que releía las
refs por ticket.

**Prueba:** `tests/scrum774c-los-censos-miden-una-foto.test.mjs` MUEVE las refs en medio. Con el código de antes caen
los cuatro casos; el del reparto, por lo que dice: firmaba con un commit cuyas entradas no había leído.

**`scrum723` pierde cuatro excepciones**: tres de `HALLAZGOS_DECLARADOS` (`censo-reparto [ls-tree]` y `[rev-parse]`,
`enlace-ticket-rama [log]`) y una de `INDIRECTAS_DECLARADAS` (`censo-tablero-vs-arbol`). Ya no leen o no nombran
`origin/main` y el propio guard exige quitarlas. Lo autorizó el orquestador, no Luis, el 24-dic-2026: son
permisos que dejan de hacer falta y el guard queda más estricto. Visto mordiendo: con `enlace-ticket-rama` leyendo
otra vez `origin/main` en su `log`, `scrum723` cae.

Límite: ese guard solo mira ficheros que llaman a git, y `censo-tablero-vs-arbol` ya no lo hace. Nombrar allí `origin/main` en una
cadena suelta no lo tumba; volver a leerlo con git, sí. Las dos cosas, medidas.

**Sin prueba propia:** el cambio de `enlace-ticket-rama` lo sujeta solo `scrum723`. Y su `git log --all` sigue leyendo
las refs del momento, también las locales (y dos controles de `--controles` ya salían rojos en main, igual que ahora): es evidencia de commits sueltos, no decide qué rama está mergeada.

Mutaciones: catálogo → `tests/scrum774c-los-censos-miden-una-foto.test.mjs`

A9: sin fallo que generalice — defecto antiguo ya descrito en `_censo-alcanzabilidad.mjs`; aquí se cierra donde seguía.

## SCRUM-774d · cara B: una cifra de una base compartida es una foto (24-dic-2026)

**Tipo:** documentación. Decidido por el orquestador en SCRUM-774 c.24745, por delegación del fundador.

La norma A2 gana un párrafo: una cifra sacada de desarrollo o de staging lleva fecha, hora y nombre de la base,
y se vuelve a medir antes de compararla. Con esto quedan hechas las tres caras del ticket: A (árbol), B (base) y C (ramas).

No cambia código ni pruebas.

A9: sin fallo que generalice — es la norma que faltaba por escribir.
