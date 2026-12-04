# SCRUM-1933 · 1.5·obra① — `npm run pre-push`: los trinquetes y censos que más tumban, antes de empujar (S5)

**Medido contra:** `origin/main` = `12798510894197275d42e565403447fcf98b360a` · 2026-12-04T10:55:04Z

Versión: 1.5 Subidas rápidas (SCRUM-1932)

A9: sin fallo que generalice — mis dos tropiezos (un `node` hijo que heredaba el entorno y un script nuevo sin fila) los cazó el propio `pre-push` en local, antes del primer push: es justo lo que el comando viene a hacer, y están contados abajo como su rojo real.

Puesto S5, encargo del orquestador (cabecera del 4-dic; firma SCRUM-1656 c.21408, delegación c.21978). Hija de SCRUM-1932: la auditoría c.23177 (S3) midió que el 43 % de los PR pasan por un rojo, que 16 de 22 rojos son trinquetes y declaraciones de la casa, y que un día con rojo cuesta ~155 min contra 24. Rama `scrum-1933-pre-push`.

## ① Qué tumba PR, medido en el CI (no recordado)

El fichero de datos de la auditoría (`AUDITORIA-CI.md`) es local de la S3 y no lo tengo. Lo rehice desde la fuente:
`gh run list --status failure --created ">=2026-12-02"` → **30 runs rojos del workflow CI** (más 6 de Claude Code, fuera).
De cada uno, el log de sus pasos caídos (`gh run view --log-failed`) y, **sólo del job «build + tests»** (el meta-guard imprime
caídas de mutantes, que son esperadas), las líneas `test at tests/…`. Instrumento: `docs/master/evidencias/SCRUM-1933/rojos-del-ci.mjs`;
salida entera en `salida-rojos-del-ci.txt`, lista de runs en `runs-rojos-2-a-4-dic.json`.

Población: 30 runs · **24 con fichero identificable** · 6 sin él (meta-guard, guards de navegador o build: no son de esta obra).

| runs que tumbó | fichero |
|---|---|
| 4 | `scrum1415-nombres-construidos` |
| 3 | `scrum1480f-un-script-nuevo-no-entra-sin-fila`, `scrum1572-registro-creado-por-dos-ramas` |
| 2 | `scrum726`, `scrum222`, `scrum234-censo-reserva-serie`, `scrum461`, `scrum525d`, `scrum733`, `scrum984`, `scrum1349`, `scrum808` (=1179-B), `scrum775` |
| 1 | 22 más (lista en `salida-rojos-del-ci.txt`) |

Los seis que nombraba el encargo están: 1480f (3), 1415 (4), 984 (2), 1179-B = `scrum808` (2), 234 (2), 619 (**0**: no cayó en esta ventana; no entra).

## ① Cuánto tarda cada uno aquí, y el subconjunto elegido

Cronómetro uno a uno (`evidencias/SCRUM-1933/cronometro.mjs`): `node --test <fichero>` aislado, sin `dist` y sin base, sobre
`origin/main` limpio, con pass/fail/skip leídos del TAP. Los 51 candidatos (los 35 caídos + los 17 de `guards:entrada`, sin repetir),
en `tiempos-uno-a-uno-con-carga.tsv` (con otra pasada corriendo a la vez: las cifras son altas); los caros, repetidos sin carga, en
`tiempos-los-caros-sin-carga.tsv`.

Criterio de entrada (escrito también en `LOS_QUE_TUMBAN`, en `scripts/pre-push.mjs`): cayó en «build + tests» de esos 30 runs ·
pasa sin `dist` y sin base con tests > 0 y skipped = 0 · es trinquete, censo o declaración de la casa · el comando entero cabe en < 60 s.

**Entran 22**, además de los 17 de `guards:entrada` (que corre entero como paso 1): 1415, 1480f, 1572, 726, 234, 461, 733, 525d, 808,
1349, 1194d, 1215g, 1215i, 1157, 709, 1839, 289, 700, 694, 812, 824, 864c.

**Fuera, con su motivo medido:**

| fichero | por qué no |
|---|---|
| 222, 704, 836, 984, 1897b | caen sin `dist` (necesitan compilar: no son «de segundos»). 984 es además test de producto de una rama |
| 1920 | no existe en `main` (era el test de una rama): CIEGO |
| 50, 58 | saltan sin base (gateados) |
| 1405c | un salto sin base, y es de la familia de los inestables (SCRUM-1923) |
| 775 | 27,3 s solo y sin carga: no cabe |
| 837 | 20,7 s solo y sin carga, 1 run: no cabe |
| 976 | lanza `guards:entrada` otra vez por dentro (31 s): sería correrlo dos veces |
| 619 | 0 runs en la ventana |

**El comando entero, medido en esta máquina** (12 núcleos, sin otra pasada mía a la vez):

| versión | paso 1 · guards:entrada (17) | paso 2 · los que tumban | total |
|---|---|---|---|
| v1 (15 extra) | 24,3 s | 7,5 s | **31,9 s** |
| v2 (22 extra, la que entra), pasada 1 | 24,6 s | 26,8 s | **51,4 s** |
| v2, pasada 2 | — | — | **50,9 s** |
| v2, en verde (BASE del rojo provocado, `f4241871`) | 19,0 s | 28,9 s | **48,0 s** |
| v2 (en rojo por el 242), con 7 `node` vivos en la máquina | 46,2 s | 30,9 s | 77,1 s: la carga, no la lista; cada paso sigue bajo su plazo de 90 s |
| v2 final (`3c4d8d1b`), CPU al 100 % con dos tandas enteras de otras sesiones | 90,3 s → **CIEGO** | 49,9 s | 141,5 s · **salida 2**: el plazo cortó y lo dijo, sin dar verde ni rojo |
| v2 final (`3c4d8d1b`), repetido con la CPU al 59 % | 27,9 s | 33,1 s | **61,1 s · salida 0** |

El 1349 es el que más pesa del paso 2 (~22 s solo) y entra igual: tumbó 2 runs y cazó la primera versión de este mismo script.
`guards:entrada` solo, con otra tanda corriendo a la vez, tardó 61,5 s: la carga de la máquina mueve estas cifras (SCRUM-1345), y
por eso el plazo del runner es de 90 s y pasarse sale CIEGO (2), no rojo.

## ② `npm run pre-push` (`scripts/pre-push.mjs`)

- **Paso 1:** `node scripts/guards-entrada.mjs` tal cual, con su salida y su veredicto (incluye su aviso de mutación puesta).
- **Paso 2:** los 22 en un solo runner (`--test-reporter=spec`), con su salida ENTERA; las cuentas, con `cuentasDeLaPasada` de
  `guards-entrada.mjs` y `veredictoDe` (`_hallazgos-y-ciegos.mjs`), las mismas que el resto de la casa.
- **Resumen al final:** cada paso con su veredicto y sus segundos; por cada fichero caído, qué vigila, su `test at fichero:línea`
  y la orden para repetir sólo ése. Lo que hay que declarar o tocar NO se reescribe: lo dice el mensaje del guard, arriba.
- **Salida:** 0 verde · **1 rojo** (manda aunque el otro paso saliera ciego) · 2 no supe medir. Un paso con código raro (matado) es 2, nunca 0.
- **No es un hook de git**, a propósito: no frena un push de WIP. Lo sujeta `tests/scrum1933-pre-push.test.mjs` (ningún script de
  `package.json` instala un gancho), junto con el veredicto conjunto, el lector de «dónde cayó» y la lista.
- **Es un atajo, no una red** (como `guards:entrada`, SCRUM-1179): todo lo que corre ya lo corre el check obligatorio. Su verde lo dice.

## ③ La norma

En `docs/equipo/00-normas-comunes.md`, A4 (sale en `norma.mjs --arranque`): «Ningún PR se deja en rojo al acabar el turno, y antes
de cada push se corre `npm run pre-push`», con SCRUM-1932 c.23177 y SCRUM-1933.

## El pre-push en ROJO, con fallos reales

**De mi propia rama, sin provocarlos** (commit `595902450` y siguientes; salida en local):

1. `scrum1349`: «HAY UN `node` HIJO NUEVO QUE HEREDA EL ENTORNO DE QUIEN LO LANZA: scripts/pre-push.mjs». El mensaje decía el
   arreglo (construir el entorno y quitar `FORCE_COLOR`/`NODE_OPTIONS`/`NODE_TEST_CONTEXT`); se arregló el código, no el guard.
2. `scrum1480f`: «1 fichero(s) de scripts/ sin fila … scripts/pre-push.mjs», con sus dos salidas. SCRUM-1933 no lleva etiqueta de
   área (leído en Jira el 4-dic), así que va a `scripts/_sin-fila-declarados.json` con su ticket y su motivo.
3. `scrum242` (paso 1): el script nombraba `docs/master/SCRUM-1933.md` antes de que existiera. Lo arregla este fichero. Y dos
   veces más después: dos de mis descripciones de `LOS_QUE_TUMBAN` escribían la plantilla de nombre de un registro, y el guard la lee
   como un documento que no existe. Reescritas sin la plantilla (commits `751e22b8` y `f4241871`).

La pasada que los enseñó salió `EXIT=1` con el resumen «1 · guards:entrada … ROJO · 2 · los que tumban … ROJO».

**El rojo provocado, en un fichero desechable** (A23: árbol commiteado antes de inyectar, `f4241871f14aaec13d14a654d2d33d08322aeb6c`):

| pasada | estado del árbol | salida | tiempo | evidencia |
|---|---|---|---|---|
| BASE | sin inyectar | **0**, verde | 48,0 s | `evidencias/SCRUM-1933/salida-pre-push-base-verde.txt` |
| inyección sin trackear | `?? scripts/desechable-1933.mjs` | **0**, verde | 47,4 s | `salida-pre-push-sin-trackear-verde.txt` |
| inyección en el índice | `A  scripts/desechable-1933.mjs` (numstat `3 0`) | **1**, rojo: cae `scrum1480f` y el resumen da su `test at …:60:1` y cómo repetirlo | 46,5 s | `salida-pre-push-rojo-provocado.txt` |
| deshecha | `git rm --cached` + borrado; `git status` sin el desechable | — | — | — |

El desechable lanzaba un `node -e` hijo sin entorno propio; el 1349 no lo acusó (sólo cayó el 1480f). No lo investigué: el rojo
que se pedía es el del comando, y ése sale.

**Lo que el rojo enseñó del instrumento:** los guards listan los ficheros con git, así que **lo sin trackear no lo ve ninguno** — el
mismo fichero dio verde sin `git add` y rojo con él. No es un defecto del pre-push (lo que se empuja es lo commiteado), pero sí su
población, y ahora la dice: si hay ficheros sin trackear, el comando los nombra antes de empezar (`sinTrackear`, con su caso en
`tests/scrum1933-pre-push.test.mjs`); y si git no contesta, dice que no pudo mirar. No cambia la salida: empujar un WIP es legítimo.

## Lo que el pre-push NO vio en esta misma rama (medido, no supuesto)

Antes de empujar corrí además `npm run tanda:dirigida` (con `npm run build`): 457 ficheros · 4.152 tests · **4 fail** · 8 min 57 s.
Con el pre-push en verde, la dirigida cazó tres trinquetes míos que no están en `LOS_QUE_TUMBAN` y uno del entorno:

| caído | qué era | arreglo | solo, aquí |
|---|---|---|---|
| SCRUM-533 (`scrum480-fin-de-linea`) | las salidas de `evidencias/SCRUM-1933/*.txt` llevaban CRLF y BOM (escritas desde PowerShell) | reescritas en LF sin BOM | 25,5 s |
| `scrum710b` | mi test citaba `fichero:línea` de dos tests reales | el ejemplo del lector usa ficheros ficticios | 40,8 s (con carga) |
| `scrum737` | una cifra de la auditoría sin fecha en un comentario | anclada a su fecha en la misma línea | 13,6 s |
| `scrum351` | lee los `node_modules` de los árboles de OTRAS sesiones de esta máquina (29 ilegibles) | ninguno: es del entorno, no de la rama | 3,9 s |

Ninguno de los tres primeros cayó en los 30 runs de la ventana, y juntos rompen el presupuesto de 60 s; por eso no entran.
`guards:entrada` ya nombra 710b y 737 en su verde como «a mano antes de empujar» (SCRUM-1560). Para quien decida la siguiente
obra de la 1.5: la dirigida sí los ve, pero cuesta ~9 min con la máquina compartida.
