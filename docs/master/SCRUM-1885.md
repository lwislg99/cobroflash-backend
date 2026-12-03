# SCRUM-1885 · El meta-guard no se calla: la pasada colgada la corta el padre y lo dice (S3)

**Medido contra:** `origin/main` = `46d5cbc0fcc8b81149b9e755d1b20e19c55e912f` · 2026-12-02T16:49:35Z

Versión: mantenimiento (SCRUM-1859)

A9: sin fallo que generalice — dos sondas mías midieron el vacío y las dos las cazó un control antes de dar nada por bueno (en «Trampas de la sonda», abajo); el caso sembrado se vio rojo sobre el `correr()` de `main` antes de la cura, y las 6 mutaciones declaradas tumban su caso (6 de 6 VIVAS).
Mutaciones: catálogo → `tests/scrum1885-la-pasada-colgada-se-dice.test.mjs`

Puesto S3. `scripts/meta-guard-mutaciones.mjs` es de S3; `.github/workflows/ci.yml` es de S5 y **no se toca**. Rama `scrum-1885-metaguard-no-se-calla`, desde `c21a9f6ef`. Viene del aviso del equipo J (30-nov) y lo encarga el `orquestador`.

## ① Reproducción con población

Población: todos los runs de `ci.yml` que GitHub conserva desde el 22-nov. Son 628 runs, del 24-nov 14:08 al 30-nov 09:24 UTC. De cada run, sus jobs (`gh api …/runs/<id>/jobs`), y de ésos, los de las tres partes del meta-guard: **1.557**. Salieron 1.328 `success`, 40 `failure` y 189 `cancelled`. De las canceladas, **6 duran 30,3 min**: son el techo, y son las seis del aviso. En 3 de ellas el obligatorio del mismo run estaba en verde.

| run | job | parte | obligatorio | agregador (`meta-veredicto`) |
|---|---|---|---|---|
| 45402385846 | 138474075261 | 2/3 | cancelled | cancelled |
| 45580569404 | 139089264904 | 1/3 | failure | failure |
| 45973641258 | 140419879082 | 3/3 | **success** | failure |
| 46126547527 | 140925230383 | 2/3 (push a `main`) | **success** | failure |
| 46184861757 | 141102384838 | 1/3 | failure | failure |
| 46194786215 | 141133419665 | 3/3 | **success** | failure |

Los seis logs son iguales: tres `✔ scrum757 · una declaración NO EVALUABLE…` y luego **14-20 min de nada** hasta `##[error]The operation was canceled.` En el `Cleaning up orphan processes` de los seis queda vivo un segundo `MainThread`, que es el hijo de la pasada. Lo que se colgó fue la 4.ª mutación de `scrum757` (`NEGATIVO: un objeto cualquiera del fichero NO se denuncia`, la que hace que el lector trague TODO inicializador del árbol). En tres verdes del 30-nov esa misma mutación termina en **2,5 s**.

Lo que NO pasaba: el agregador sí salió rojo en 5 de 6, con «NO DEJÓ RESUMEN». Lo que faltaba es que la PARTE dijera algo. Moría `cancelled`, sin «CORTO YO», sin resumen y sin decir dónde.

**Reproducción local del cuelgue: NO.** En Windows (node 26.13) apliqué esa 4.ª mutación 250 veces con `aplicarUna`: 250 VIVAS, entre 3,9 y 6,1 s, sin un solo cuelgue (en CI, ~1 %). El cuelgue es de Linux y aquí no lo he podido provocar. Lo que sí se reproduce, y es lo que pide el ticket, es el SILENCIO: un hijo colgado y el padre sin reloj (②). Ese caso es el que va sembrado en el test.

## ② Causa (fichero:línea, en `main` @ c21a9f6ef)

El cuelgue lo provoca el hijo de la pasada. El SILENCIO lo provoca el padre, en dos sitios:

1. `scripts/meta-guard-mutaciones.mjs:1358`: `correr()` le pasaba a `run()` `timeout: TIMEOUT_MS` (300 s) y no tenía reloj propio. Ese plazo lo cumple **el hijo** con sus temporizadores. Sonda con `run({ timeout: 3000 })`: un hijo con el bucle bloqueado sigue vivo a los 25 s y el padre sigue esperando; uno dormido en un `setInterval` sí cae a los 3 s. Con `signal` y un `abort()` del padre, vuelve a los 3 s y el hijo muere (sin huérfano).
2. `:2136` y `:2146`: el presupuesto del paso (`debeCortar`) se mira **entre** pasadas. Si una pasada no vuelve, no se llega a mirar y el «CORTO YO» no se escribe. El job choca con la pared y GitHub lo da como `cancelled`.

Por qué se cuelga el hijo en esa mutación: **MI LECTURA, no medida.** La mutada tumba un segundo test (`+1 test(s) más caídos` en los verdes) cuyo `deepEqual` lleva el censo ENTERO de inicializadores del árbol. En local, su informe ocupa 319 KB en TAP y 168 KB en spec; los ~2 MB del aviso no los he vuelto a medir. El hijo lo escribe por una tubería que `tuberia-bloqueante.mjs` pone bloqueante (SCRUM-1339s). La cura no depende de esta lectura.

## ③ Cura (fail-closed)

- `correr(guard, propias, opciones)` lleva un `AbortController` propio. Se pasa a `run()` como `signal` (y al guard de navegador, como `kill`) y se aborta en `plazoDeLaPasada()`: el MENOR entre `PLAZO_DE_PASADA_MS` (360 s, para que el `timeout` de 300 s del hijo, cuando puede cumplirse, hable primero) y lo que quede de presupuesto. Devuelve `cortada: { porPresupuesto, plazoMs, llevabaMs }`.
- `aplicarUna()`: una LIMPIA cortada no es base, así que sale CIEGO sin mutar nada. Una MUTADA cortada se mira **antes** que `cayo()`: un hijo abortado deja sus tests como `test:fail` (AbortError), y sin ese orden la mutación saldría VIVA, que es un verde falso.
- El bucle: si la pasada se cortó por presupuesto, entra como CIEGA con su motivo y se corta con «🔴 CORTO YO», que ahora trae la línea `La pasada EN VUELO (<guard> · <test>) no terminó: la corté yo, con su hijo…`. Sale 2. Si se cortó por su plazo propio, es una CIEGA más con su motivo, y se sigue.
- Lo que este proceso no puede cortar (el propio padre bloqueado, un OOM): antes de cada pasada, con `META_SALIDA_EN`, la parte deja escrito su resumen con `codigo: null` y `enVuelo`. Si muere en la pared, `--juntar` la sigue diciendo CIEGA y ahora añade `· murió con EN VUELO: <guard> · <test> (desde el s N del paso)`. `meta-partes/` no está en `FAMILIAS_VIGILADAS`, así que escribirlo no mueve el árbol vigilado. Al salir normal, el `exit` lo sobrescribe con el código.

### Rojo-primero

El caso sembrado es un fichero de fuera del árbol cuyo hijo deja una marca y bloquea su bucle. Sobre el `correr()` de `main`, `correr()` vuelve a los **9.650 ms** (el hijo acaba solo), con `cortada=null`, y el test colgado cuenta como **pasado**. Con la cura vuelve al plazo, con `cortada` y AbortError. La mutación 0 de mi declaración (quitar el `signal`) deja `correr()` como estaba en `main`, y el guard cae.

`tests/scrum1885-la-pasada-colgada-se-dice.test.mjs`: 8/8 en verde. Mutaciones (`docs/master/evidencias/SCRUM-1885/mutar.mjs`, salida en `salida-mutar.txt`): **6 de 6 VIVAS**. Coste para el meta-guard: 11 s de limpia y ~110 s de mutaciones, repartidos entre las 3 partes.

### Trampas de la sonda (medidas al escribirla)

- `correr()` no se puede llamar dentro de un test: un `run()` anidado sale con «called recursively… skipping». Va en un subproceso, como `_sonda-saltados.mjs`.
- El subproceso NO puede ser `node -e`, porque `run()` les pasa su `execArgv` a los nietos y el nieto ejecutaba la sonda en vez del fichero sembrado. Salía «1 test pasado» en 3 s, y la mutación 0 salía **MUDA**. Lo cazó el meta-guard. Ahora la sonda es un fichero temporal, y el entorno va sin `NODE_TEST_*`.
- El primer control positivo («volvió con algo») no distinguía nada de eso. Ahora el test sembrado deja una MARCA al empezar a colgarse y se exige. Con 1,5 s de plazo el nieto no llegaba a empezar en esta máquina, y la marca lo cazó. Plazo 4 s y bloqueo 15 s.

## Batería

- Los 19 guards que anclan líneas del meta-guard, `scrum836` (anclas vivas) y el nuevo: 151/152. El rojo es `scrum754 · con fs.watch MUDO el control positivo SIGUE pasando`, que es de `scripts/_arbol-quieto.mjs` (no lo toco) con temporal propio. Corrido solo, cae 1 de 3 veces: es intermitente en local e independiente de este diff.
- `guards:entrada`: dos hallazgos míos, ya curados: el registro aún no existía (`scrum242`) y una negación sin hermano (`scrum237`).

## Lo que queda fuera

- `scrum757` no se toca: su 4.ª mutación es legítima y en verde tarda 2,5 s.
- `ci.yml` (S5) no se toca. El techo, el `upload-artifact` con `always()` y el agregador ya hacen su parte.
- La causa del cuelgue en Linux sigue siendo una lectura. Con esta cura, la próxima vez la parte dirá qué pasada se colgó y cuánto llevaba, en vez de morir `cancelled`.

## Reparación del PR #3535 (S5, 3-dic-2026)

- En CI caían dos trinquetes por el test nuevo, y con ellos el meta-guard: `SCRUM-824 · el conjunto de ficheros SIN PROBAR no crece` (la sonda se escribía en `path.dirname(c.f)`, una ruta que llega por parámetro y que el censo no sigue) y `SCRUM-864c · ③ NINGÚN temporal nuevo nace sin borrarse` (el `mkdtempSync` de `colgado()` solo se borraba si todo salía bien). La parte 3 y «los guards caen cuando deben» caían porque ese `864c` ya estaba rojo en la pasada limpia: no había base.
- Se arregla el test, no los trinquetes (regla 41): los dos temporales salen de `temporal()` (`tests/_temporal.mjs`), que se borra al salir pase lo que pase y cuelga de `os.tmpdir()` a la vista del censo. `SIN_PROBAR_CONOCIDOS` no crece.
- En local: `scrum824` + `scrum864c` + `scrum1885`, 21/21, 0 saltados. El control positivo del sembrado (la marca) sigue pasando.
