# SCRUM-2058 · el vigía del despliegue calla y nadie lo dice; «Cerrar el aviso» cae en rojo por un tropiezo de la API

**Medido contra:** `origin/main` = `bca6539c7c431e75ba4b580e9bb3228f31bede5e` · 2026-12-15T13:41:15Z (cabecera `Date:` de GitHub)
A9: comprobación → `tests/scrum2058-vigia-del-vigia.test.mjs`

*Error propio:* la primera pasada del test dio 2 rojos sobre el código sano. Buscaba `gh workflow run` y
`actions: write` en el YAML con sus comentarios, y los comentarios que explican el lanzamiento contienen esas
mismas palabras (A23 nº 2). Se vio antes de comitear. El test lee ahora el YAML sin las líneas de comentario.

Puesto: S5 (instrumentos). Encargo del orquestador, 15-dic-2026. Decisión A+B del orquestador por delegación
general (17-nov), apuntada por él en SCRUM-1656.

## PASO 0 · el defecto existe hoy, y es mayor de lo que decía la ficha

Fuente: API de Actions, `repos/lwislg99/cobroflash-backend/actions/workflows/vigia-despliegue.yml/runs?per_page=100`,
leída el 15-dic-2026 a las 11:34Z (cabecera `Date:` de GitHub). Ventana: las **99** ejecuciones con
`event=schedule` entre el **7-nov-2026 10:44:44Z** y el **14-dic-2026 16:29:28Z** (98 huecos entre una y la siguiente).

| medida | valor |
|---|---|
| hueco mínimo | 3,7 h |
| hueco mediano | **8,2 h** |
| p90 | **14,4 h** |
| máximo | **24,7 h** |
| huecos > 6 h | 79 de 98 |
| huecos > 8 h | 53 de 98 |
| huecos > 12 h | 16 de 98 |

El cron dice «cada 2 h», y desde hace semanas corre cada 8-24 h. El hueco del 14-dic (01:25Z → 16:29Z) no fue
un caso suelto. A las 11:34Z del 15-dic el vigía llevaba **19 h** sin correr.

Duración de las ejecuciones del vigía, sobre las mismas 100 (para el plazo de abajo): mediana **20 s**, máxima
**2.367 s** (39,5 min). La cola más larga entre crear y arrancar fue de **55 s**.

## Qué se entrega

**1 · El vigía del vigía** (`.github/workflows/vigia-del-vigia.yml`, nuevo, de S5). Salta al acabar cada CI de
`main` (`workflow_run`, que no es el cron) y además tiene un cron propio de reserva (`41 */3 * * *`). La decisión
es pura y está en `scripts/vigia-despliegue-aviso.mjs`, en `juzgarSilencio` y `decidirAvisoDelSilencio`:

| situación | qué hace | job |
|---|---|---|
| el vigía miró hace ≤ 8 h | nada; cierra el aviso si había uno abierto | verde |
| calla, nadie lo relanzó en este hueco y no hay aviso abierto | lo relanza UNA vez y comprueba en GitHub que la ejecución existe | verde |
| relanzado (o con una ejecución en marcha) hace ≤ 45 min | espera, sin avisar | verde |
| sigue callado tras relanzarlo, o la relanzada terminó sin mirar | Issue (si no hay uno abierto) | **rojo** |
| el relanzamiento falla o no aparece en 2 min | Issue | **rojo** |
| no llegaron las ejecuciones o los Issues, lista vacía, hora ilegible | Issue si se puede; si no, `no-se-sabe` | **rojo** |
| ya hay un aviso abierto | no relanza otra vez ni duplica el Issue | **rojo** |

«Miró» = ejecución terminada en `success` o en `failure`: el vigía cantando también es el vigía corriendo.
No cuentan un simulacro (el mismo prefijo que aparta el latido), ni una ejecución cancelada, ni una en marcha.

Condiciones del orquestador y dónde se ven:
- **Solo `vigia-despliegue.yml`, con el nombre literal.** Hay un único `gh workflow run` en el fichero, sin
  variable. Test ④, primer caso.
- **`actions: write` solo en el job que relanza.** El workflow declara `permissions: {}`; `juzgar` lee,
  `relanzar` escribe en Actions y `avisar` escribe en Issues. Test ④.
- **Un relanzamiento por hueco.** Un `workflow_dispatch` posterior a la última ejecución que miró cuenta como
  «ya relanzado», lo lanzara este vigía o una persona. Con un aviso abierto tampoco se relanza. El
  `gh workflow run` no se reintenta, para no lanzar dos veces. Las pasadas van de una en una
  (`concurrency`, `cancel-in-progress: false`), y `relanzar` no termina hasta ver la ejecución nueva en la
  API: así la pasada siguiente ya la ve.
- **Plazo de 45 min.** Cubre la peor duración medida (39,5 min) más la peor cola (55 s), y es menos de una
  décima parte del margen de 8 h.
- **Margen de 8 h.** Es el que el propio vigía da por bueno: cron de 2 h y margen de 6 h, o sea aviso entre
  6 y 8 h.

**2 · Reintentos antes del rojo** (`conReintentos` y el modo `api` del mismo script). Son 3 intentos de
`gh api`, con esperas de 10 s y 20 s. Si se agotan, la salida es 1 y stdout queda vacío: el que llama da el
mismo rojo que antes. En «Cerrar el aviso (SCRUM-1605)» se reintentan la lista de Issues y la lectura de
vuelta del estado. Los tres `::error::` y los tres `exit 1` del paso no cambian (los cuenta `scrum1605`). El vigía del vigía usa el
mismo modo para todas sus lecturas.

## Comprobado

- `tests/scrum2058-vigia-del-vigia.test.mjs`: 18 casos, dentro del mecanismo. Cubren la decisión pura, el
  CLI tal como lo corre el workflow (con un `gh` doble que falla N veces, en un temporal fuera del árbol) y
  el cableado del YAML leído sin comentarios.
- Junto con `scrum1605` y `scrum1123`, 40 de 40 en verde antes de la tanda. Al pasar la tanda, SCRUM-1387 pidió que las mutaciones fueran al catálogo del test (`MUTACIONES_QUE_ME_TUMBAN`): están ahí, y el guion las lee de ahí. Así el meta-guard también las corre en CI.
- **Cada guard, visto en rojo:** 10 mutaciones sobre 3 ficheros, las 10 mueren y cada una tumba el caso que
  la nombra. La base estaba en verde (18 de 18) y los ficheros se restauraron byte a byte (huella sha256).
  Mutaciones: una vez → `docs/master/evidencias/SCRUM-2058/mutar-2058.mjs`
  Las mutaciones viven en el guion y no en el catálogo del meta-guard, que va justo de tiempo (c.23539).

## Tanda completa (15-dic, con turno reservado por el orquestador)

La tanda corrió en primer plano, en 11 trozos que suman todos los ficheros de `tests/`. La primera, en
segundo plano, la mató Claude Code por falta de memoria en la máquina, y su resultado no cuenta.

| ficheros | tests | pass | fail | skipped |
|---|---|---|---|---|
| 2.009 | 16.085 | 15.826 | 1 | 258 |

- **El fail es `tests/scrum351-topologia-node-modules.test.mjs` («CONTROL NEGATIVO»), y es del entorno.**
  En esta máquina hay 30 `node_modules` de otros árboles que no se pueden resolver (ENOENT). Corrido en el
  árbol de SCRUM-2053, que es `main` más documentación y no lleva este código, cae igual: 30 !== 0. En CI
  no existe ese entorno.
- **Los 258 skipped declaran su motivo**: son los gateados por `QA_DB_TEST` / `A55_DB_TEST` / `LIBRO_PG_URL`
  (`grep "# SKIP"` sobre los TAP).
- **Lo que la tanda cazó y se arregló aquí mismo:**
  - SCRUM-1387: el banco de mutaciones nuevo tiene que estar en el catálogo del test.
  - SCRUM-1321: la función nueva repetía `const quien = mencionValida(mencion);`, que es el ancla de una
    mutación de SCRUM-1123f. Ahora la variable se llama `aQuien`.
  - SCRUM-864c: los temporales del test no se borraban si fallaba un `assert`. Ahora usan `tests/_temporal.mjs`.
- **Después de esos dos últimos arreglos** se repitieron el trozo 11 entero y los 31 ficheros que leen el
  módulo, los workflows o este test, o que recorren `tests/` (los censos): 316 de 316 en verde, más el
  trozo 11 (1.316 tests, solo el fail de entorno de arriba). El guion de mutaciones, otra vez: 10 de 10 mueren.

## Lo que NO se puede saber hasta que corra en GitHub (declarado, no supuesto)

- Que `workflow_run` y el cron del vigía del vigía salten. El cron de este repo llega cada 8-24 h, y por
  eso el disparador principal es el CI de `main`.
- Que `gh workflow run` con el `GITHUB_TOKEN` cree la ejecución. La documentación de GitHub dice que
  `workflow_dispatch` es la excepción que sí dispara. Si no la crea, el propio job lo ve (no aparece en
  2 min) y da Issue y rojo: no puede quedarse en verde por eso.
- Que el Issue se escriba y que la mención notifique (lo mismo que declara SCRUM-1123f).
- Primera prueba real después del merge: lanzar `vigia-del-vigia.yml` a mano. Si el vigía sigue callado
  (llevaba 19 h), tiene que relanzarlo y dejar la ejecución nueva en la lista.
