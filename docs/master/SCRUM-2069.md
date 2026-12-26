# SCRUM-2069 · meta-guard en cuatro partes

**Medido contra:** `origin/main` = `67d103faa8391f7a0663817941a2fde6d32711cb` · 2026-12-15T04:58:06Z (cabecera `Date:` de GitHub)
A9: comprobación → `tests/scrum267-ancla-de-medicion.test.mjs`

*Error propio:* el primer push salió sin «Medido contra» y el CI lo paró aquí; el guard existía, el fallo fue dar `guards:entrada` por verde antes de escribir el registro.

**Qué:** la matriz del job `meta-mutaciones` pasa de 3 a 4 partes en `.github/workflows/ci.yml`
(`name`, `matrix.parte`, `META_PARTE: .../4`, `--juntar meta-partes 4`) y el bloque de comentario
SCRUM-1620b lo dice. `tests/scrum1620b-la-matriz-del-ci.test.mjs`: solo sus dos mutaciones declaradas
(`de:`) siguen el texto nuevo; su comprobación «el K de la matriz, `META_PARTE` y `--juntar` casan» no se toca.

**Por qué:** el run de main 49455043820 cayó en «meta-guard · parte 2 de 3»: la parte agotó su
presupuesto de 1695 s con margen 0, y el propio script recomienda más partes.

**Comprobado:** `node --test` de scrum1620b, scrum1620, scrum1643, scrum1324 y scrum812 (31 de 31 en verde);
`npm run guards:entrada` (17 guards, 187 tests, en verde).

**NO cambiado (pendiente, decisión aparte):** `scripts/vigia-silencio-de-main.mjs` línea 101
(`PARTES_DEL_META_GUARD`) sigue con «parte N de 3», y su test scrum1324 lo ata a un historial congelado.
Con las partes «de 4» el vigía las verá como SIN-DECLARAR y dejará de ver las «de 3».

## SCRUM-2069d · un segundo intento de arranque del navegador, y su motivo a la vista (S5, 23-dic-2026)

**Medido contra:** `origin/main` = `4942b9dfdcc8684ba9905f87c0439473de0819d7` · 2026-12-23T15:00:23Z (cabecera `Date:` de GitHub)
A9: comprobación → `tests/scrum2069d-segundo-arranque-del-navegador.test.mjs`
Mutaciones: catálogo → `tests/scrum2069d-segundo-arranque-del-navegador.test.mjs`

**El fallo.** El 23-dic `guard-trabajo-movil-primera-pantalla` salió 3 (el navegador no arrancó) en cinco runs, dos de `main`.
El meta-guard lo contaba como «salió 3: NO SUPO MEDIR», sin el motivo que el guard sí había escrito.

**Decisión:** del orquestador por delegación del fundador (SCRUM-1656 c.24193).
* `abrirNavegador` (`scripts/_banco-lista.mjs`) intenta el ARRANQUE dos veces. Si la primera falla, lo dice con su motivo. Si
  fallan las dos, sale 3 como hasta hoy. La medida no se repite: un hallazgo sigue saliendo 1 a la primera.
* `resultadoDeNavegador` (`scripts/meta-guard-mutaciones.mjs`) añade al veredicto ciego lo que escribió el guard, recortado.

**Comprobado** con un navegador de mentira: falla una vez → 2 arranques y salida 0; falla siempre → 2 arranques y salida 3;
no falla → 1 arranque. Tres mutaciones, las tres tumban su caso.

**Lo que NO cubre:** no se sabe por qué falló el arranque aquel día; el motivo lo dirá la próxima vez. Y cuatro guiones lanzan el
navegador sin ningún reintento (censo de `.launch(` en `scripts/` y `tests/`); se apuntan y no se arreglan aquí:
* `scripts/guard-marcadores-en-pantalla.mjs` (línea 212)
* `scripts/medir-hueco-condicion.mjs` (línea 193)
* `scripts/recorrido-entre-vistas.mjs` (línea 70)
* `scripts/capture-demo.mjs` (línea 55)

`scripts/_navegador.mjs` también lanza por su cuenta, pero `lanzarNavegador` ya tiene sus propios intentos.

## SCRUM-2069b · de cuatro a cinco partes (S3, 21-dic-2026)

**Medido contra:** `origin/main` = `daf32a0e9a438a13ef5b5b35914ca8ee72110f09` · 2026-12-21T19:09:43Z (cabecera `Date:` de GitHub)
A9: comprobación → `tests/scrum267-ancla-de-medicion.test.mjs`

**El rojo, en main.** Con cuatro partes, la «parte 3 de 4» se cortó en sus 1695 s cuatro veces del
16 al 21-dic. En esos mismos runs, las otras partes acabaron entre 779 y 1198 s:

| run | sha | parte 3 de 4 |
|---|---|---|
| 49767745580 | `2fa717a2d` | 1696 s, cortada |
| 49850615410 | `e18fe901d` | 1696 s, cortada |
| 50159337855 | `f5f784546` | 1696 s, cortada |
| 50712103955 | `98e5a1b96` | 1695 s, cortada |

Además, el run de `7a74d999e` acabó en verde con 1684 s, a 11 s del corte. Las duraciones de las
cuatro partes en los 45 últimos runs de main están en
`evidencias/SCRUM-2069/salida-1-duracion-de-las-partes-45-runs.txt`
(`duracion-de-las-partes.mjs`).

**Por qué cinco y no otra cosa.** He sacado el coste de cada guard de los logs de las cuatro partes
del run verde 50838798134 (`daf32a0e9`). Con esos costes he simulado el reparto real, «por turno»,
`n % K` sobre el censo ordenado como lo lee el script:
`evidencias/SCRUM-2069/simular-reparto-k.mjs`, con salida en `salida-2-reparto-run-50838798134.txt`.

* **Control positivo:** con K=4, la simulación pone a los 592 guards en la parte en la que salieron
  de verdad (592 de 592), y la suma de cada parte es lo que midió el run: 1053, 825, 1393 y 1102 s.
* **K=4:** la peor parte tarda 1393 s, un margen de 302 s. Con un runner un 25 % más lento son
  1741 s, que es el corte que se ha visto. El runner más lento tarda hasta un 60 % más (SCRUM-935).
* **K=5:** la peor parte tarda 1050 s, un margen de 645 s. Con el runner un 25 % más lento son
  1312 s, y quedan 383 s de margen.
* **K=6:** la peor parte tarda 922 s. Gana poco sobre K=5 y cuesta un job más en cada run.

La parte 3 no se cortaba por mala suerte. Le tocaba más trabajo: 1393 s frente a 825-1102 s, entre
otros por `scrum1885` (104 s), `scrum1326` (90 s), `scrum1500` (57 s), `scrum853c` (53 s) y
`scrum813` (53 s). Con K=5 el turno los reparte de otra forma.

**Qué cambia:**
* En `.github/workflows/ci.yml`: `name … de 5`, `parte: [1, 2, 3, 4, 5]`,
  `META_PARTE: ${{ matrix.parte }}/5` y `--juntar meta-partes 5`, y el comentario de SCRUM-1620b
  dice cinco.
* En `tests/scrum1620b-la-matriz-del-ci.test.mjs` solo cambian las dos mutaciones declaradas cuyo
  `de:` cita el texto viejo (`/4` → `/5` y `de 4` → `de 5`). La comprobación «la matriz,
  `META_PARTE` y `--juntar` dicen el MISMO K» no se toca.
* No se sube el techo (`timeout-minutes: 30`) ni el presupuesto (1695 s), y ninguna mutación sale
  del censo.
* Cuesta un job más por run, con su `npm ci` y su `npm run build`. Son minutos de máquina, no de
  espera, porque las partes corren en paralelo.

**Comprobado en el clon `C:/yaqu-wt/s3-21dic-cosecha`:**
* Rojo antes del arreglo: con la matriz y `META_PARTE` ya en 5 y `--juntar` todavía en 4, scrum1620b
  ① cae con «la matriz tiene 5 partes y --juntar espera 4».
* Verde después: `node --test` de scrum1620b, scrum1620, scrum1643, scrum1324 y scrum812 da 31 de
  31 en verde.
* Las mutaciones: las tres declaradas de scrum1620b sobre `ci.yml`, aplicadas una a una, tumban su
  test (3 VIVAS, 0 mudas). `meta-guard-mutaciones.mjs --solo-censo` sale 0.
* `npm run guards:entrada` salió CIEGO dos veces (salida 2, «corté al runner al pasar el plazo de
  90 s», con la CPU de la máquina al 100 %). Ese plazo no se puede subir desde el entorno, así que
  corrí sus 17 ficheros con `node --test`, sin plazo y con esta rama ya commiteada: 187 de 187 en
  verde, 0 saltados, en 92 s.

**Lo que esto NO demuestra:** que las cinco partes quepan en el CI. Eso lo dice la primera pasada
de main con la matriz nueva. Si una parte pasa de unos 1400 s, el aviso «¿cuánto ha tardado?» del
job lo dirá.

**Sigue sin cambiar (lo mismo que arriba):** `scripts/vigia-silencio-de-main.mjs:101` sigue con
«parte N de 3». Con «de 5» el vigía ve las partes igual que con «de 4», como SIN-DECLARAR. Es una
decisión aparte y no entra aquí.

## SCRUM-2069c · los obligatorios, primeros en la cola (S5, 23-dic-2026)

**Medido contra:** `origin/main` = `4942b9dfdcc8684ba9905f87c0439473de0819d7` · 2026-12-23T14:44:21Z (cabecera `Date:` de GitHub)
A9: sin fallo que generalice — cambio de orden decidido, con su prueba en rojo antes
Mutaciones: catálogo → `tests/scrum2069c-la-cola-del-ci.test.mjs`

**Decisión:** del orquestador por delegación del fundador (SCRUM-1656 c.24193). En `ci.yml`, `meta-mutaciones` (sus cinco
partes) y `trinquete-zona` llevan `needs: [test, guards-visuales]` con `if: ${{ !cancelled() }}`: piden runner cuando acaban
los dos checks obligatorios de su mismo run, en verde o en rojo.

**Por qué.** Sin orden, siete jobs no obligatorios se disputaban los runners con los que deciden si el PR entra. Base del
23-dic, 73 runs de PR, desde que se crea el run hasta que acaban los obligatorios: **mediana 44 min, 10 % peor 124 min**
(simulados; reales, 122). La simulación con este orden, sobre los mismos runs: 31 y 67.

**Lo que no cambia:** los nombres de los checks obligatorios, la protección de `main`, los techos, y que las dos
comprobaciones corren en cada PR y en cada push a `main`. Ninguna pasa a opcional: ya no eran obligatorias.

**Lo que cambia y hay que saber:**
* El run entero dura más, porque lo que iba a la vez va seguido. El avisador de rojo y el vigía de main saltan cuando acaba el
  run ENTERO, así que un obligatorio en rojo se anuncia más tarde que antes. El check del PR se pone rojo a la misma hora.
* Un PR puede entrar antes de que el meta-guard y el trinquete acaben (ya podía: no son obligatorios), y ahora será lo normal.
  Un rojo suyo se ve en el run del PR ya mezclado y en el de `main`.
* El tope con el que el vigía de main da un run por colgado es la SUMA de los techos de `ci.yml`: el run en serie cabe.

**Comprobado:** `tests/scrum2069c-la-cola-del-ci.test.mjs` cae con el `ci.yml` de `main` y pasa con éste; sus tres mutaciones lo
tumban. **Falta:** la medida con runs reales, que solo existe después de entrar.

---

## SCRUM-2069e · los lentos de PR, por carriles (S5, 23-dic-2026)

**Medido contra:** `origin/main` = `b186d22cd639b67e1d279239f488478040293842` · 2026-12-23T21:06:49Z (hora de GitHub). Rama `scrum-2069e-carriles-para-los-lentos`.

El fundador dijo que no a GitHub Pro (23-dic, eventos.log 783, según el orquestador). El orquestador eligió esta opción entre cinco medidas.

**Qué cambia:** en un PR, cada parte del meta-guard tiene 2 carriles y el trinquete de zona tiene 3. Como mucho hay 13 lentos de PR a la vez, y quedan runners para los obligatorios. **Qué no cambia:** corren los mismos jobs con las mismas condiciones. Los obligatorios no llevan carril, y en `main` ningún lento espera a otro run.

### Lo que se espera (simulado, no medido en real)

Los 114 runs de PR y los 70 de main del 23-dic hasta las 21:03Z, con sus duraciones reales:

| | hoy | con carriles |
|---|---|---|
| obligatorios, mediana / 10 % peor | 41 / 77 min | 21 / 36 min |
| run entero, mediana / 10 % peor | 111 / 160 min | 168 / 362 min |
| lentos esperando en un carril, máximo | — | 15 |

El modelo, contra los 18 runs reales desde las 17:34Z: 10 % peor 80 y 80 min; mediana 63 simulada y 50 real.

### El precio

- **Los lentos acaban más tarde: el 10 % peor, a las 6 h.** Un rojo del meta-guard o del trinquete en un PR se sabrá horas después, casi siempre con el PR ya en `main`. El aviso de rojo salta al acabar el run, así que también llega después.
- **Con más de 100 esperando en un mismo carril, GitHub cancela los que sobran.** El 23-dic se habría llegado a 15.

### Cómo se vigila

Durante las 24 h siguientes a entrar, ningún lento puede salir `cancelled` en un run que no se canceló entero. Si sale uno, se deshace.

### Cómo se deshace

Quitar los dos bloques `concurrency:` de `meta-mutaciones` y `trinquete-zona` en `ci.yml`, y `tests/scrum2069e-carriles-de-los-lentos.test.mjs`. No hay nada más que tocar.

### Lo que se midió y se descartó

- **`carriles.json`:** 5 de las 114 vueltas. **Instalar y compilar en los lentos:** un 2 % de su tiempo.
- **Un carril por parte:** con las llegadas de un día entero se acercaba al tope de 100.
- **Máquinas propias:** GitHub lo desaconseja en repos públicos.

Mutaciones: catálogo → `tests/scrum2069e-carriles-de-los-lentos.test.mjs`

A9: sin fallo que generalice — cambio de orden decidido, con su prueba en rojo antes.

## SCRUM-2069f · al cerrarse un PR, sus lentos sueltan la máquina (S5, 24-dic-2026)

**Medido contra:** `origin/main` = `d5529eb2ca4d6c65d8e023085b05f7830a5c83d8` · 2026-12-24T00:10:38Z (cabecera `Date:` de GitHub)
A9: sin fallo que generalice — pieza nueva, con su prueba
Mutaciones: catálogo → `tests/scrum2069f-soltar-lentos-de-pr-cerrado.test.mjs`

**Por qué.** De los 302 runs de CI creados el 23-dic-2026, los lentos de PR ya cerrados gastaron 4.798 minutos de máquina de 25.216: 334 trabajos de 88 PR. La medida entera, en SCRUM-2069 c.24503. Lo decidió el orquestador el 24-dic-2026.

**Qué hace.** `.github/workflows/soltar-lentos.yml` corre al cerrarse un PR y cancela su run de CI si es de ese PR, de esa rama y de ese commit, y sus dos obligatorios ya terminaron. Lo que no puede leer no lo cancela, y sale en rojo. No baja código, y su único permiso es `actions: write`. `ci.yml` no se toca. Cada run cancelado deja en el resumen cuántos trabajos cortó, cuántos no habían empezado y los minutos que llevaban.

**Qué se pierde.** Saber qué PR trajo un rojo lento, y verlo antes cuando `main` va atrasado. De los 26 rojos que salieron tras el cierre aquel día, `main` vio también 20; 4 aún no los había visto y 2 quedaron sin identificar.

🔴 **Vuelta atrás:** si `main` pasa más de 6 h sin una pasada lenta entera (las partes del meta-guard y el trinquete, todas con veredicto) y tiene algo sin probar, se apaga con `gh workflow disable soltar-lentos.yml`. Lo dice el «Vigía de PR atascados» en su issue, una vez por hueco. Pasa cada 3 h, así que el aviso puede llegar hasta 3 h después. No lo apaga solo.

**Medido.** Prueba 8 de 8, contra el guion que va dentro de cada workflow; las 4 mutaciones caen. Con datos reales y el envío bloqueado: cancelaría el run de #3903 (6 lentos sin empezar) y no toca el de #3885, con obligatorios a medias. El vigía vio la última pasada entera de `main` hacía 2,4 h. El avisador de rojos solo reacciona a `failure`: un cancelado no lo despierta.

**No medido:** que el cierre hecho por yaqu-bot dispare el evento, y que al cancelar pase el siguiente del carril. Solo se ve con el fichero en `main`.

## SCRUM-2069g · `main` en verde otra vez (S5, 25-dic-2026)

**Medido contra:** `origin/main` = `a85c2cbc33fd5a39f7f48ed013adf463395f2bf3` · 2026-12-25T01:17:15Z (cabecera `Date:` de GitHub)
A9: sin fallo que generalice — el defecto lo trajo otro PR; aquí se arregla
Mutaciones: catálogo → `tests/scrum1981-fotos-del-presupuesto.test.mjs`

### 1 · `scrum1981`, MUDO en `main` desde el 24-dic a las 14:17Z

**Qué lo trajo:** #4003 (SCRUM-1999), que añadió una cuarta lectura de las fotos en la ruta de la marca. El guard exige al menos tres filtros de fotos con su tipo. Con cuatro, quitarle el tipo al borrado dejaba tres y el guard seguía en verde.

**Arreglo:** esa cuarta lectura repetía el filtro de `fotosDelPresupuesto()`, que ya dice si las fotos valen para el PDF. Ahora se usa ésa. Ni la prueba ni su mutación cambian.

**Medido en local:** antes, 2 mutaciones VIVAS y 1 MUDA; después, las 3 VIVAS, y las 9 de `scrum1999` también.

**Queda:** el guard cuenta los filtros que llevan tipo, no mira el que no lo lleva. Si alguien añade otra lectura, vuelve a quedar MUDO. Endurecerlo es cambiar su aserción, y no se ha hecho aquí.

### 2 · Las partes cortadas: siete partes, repartidas por lo que tardan

Mutaciones: catálogo → `tests/scrum2069g-reparto-por-peso.test.mjs`

**Causa.** Es tiempo. El 24-dic el censo pasó de 3.189 a 3.722 mutaciones y de unos 5.800 a 7.600 s, y cinco partes dan 8.475 s si salen iguales. No salían: el reparto por turno juntaba guards caros, y una parte acababa en 1.150 s mientras otra se cortaba a los 1.695. Los siete runs de `main` creados entre las 18:36Z y las 23:54Z salieron cortados. En los seis runs medidos, todo CIEGO es de una pasada en vuelo al cortar o de lo que quedó sin juzgar; ninguno es un fallo del guard.

**Los CIEGOS de esa madrugada** (`scrum2151b` y `scrum2185`, 00:31Z a 05:17Z) eran otra cosa y ya no salen desde el run de las 06:48Z.

**Qué cambia.** De cinco a siete partes, y cada guard va a su parte por los segundos medidos en el CI (`scripts/_pesos-del-meta-guard.mjs`, generado de 25 logs). Todas las partes llevan los mismos guards, uno arriba o abajo. No sale ninguna mutación, ni cambian el techo ni el presupuesto.

| la parte más lenta (corte: 1.695 s) | por turno | por peso |
|---|---|---|
| 5 partes | 1.754 s | 1.554 s |
| 6 partes | 1.432 s | 1.283 s |
| 7 partes | 1.595 s | 1.115 s |
| 8 partes | 1.091 s | 988 s |

Simulado con el código que se sube y la mediana de lo que tardó cada guard en seis runs de `main`. Por turno, el resultado cambia cada vez que entra un guard; por peso, no.

**El precio.** Dos trabajos más por run, de unos 40-60 s de preparación cada uno: con los runs del 24-dic, 5 h de máquina al día como mucho, sobre 236. A la vez, un run de `main` pasa de 6 a 8 lentos, y los de PR, de 13 a 17 como máximo (2 carriles por parte y 3 del trinquete). Con los 20 llenos, los obligatorios esperarán más; el 24-dic los lentos de PR pasaron de 9 a la vez un 3 % del tiempo.

**Cuánto dura.** Si el censo vuelve a crecer como el 24-dic (un tercio en un día), siete partes se quedan justas en un día o dos. Los 68 guards de 20 s o más se llevan casi la mitad del tiempo: lo siguiente es abaratarlos, no añadir partes.

**Rehacer los pesos:** `docs/master/evidencias/SCRUM-2069/pesos-de-los-guards.mjs`. Unos pesos viejos solo reparten peor.

**Sin tocar:** `tests/scrum2069e-carriles-de-los-lentos.test.mjs` sigue mirando las partes 1 a 5 y su cabecera dice 13. Pasa, pero no ve los carriles de la 6 y la 7.

### 3 · El vigía ya no da por entera una pasada que no lo miró todo

Mutaciones: catálogo → `tests/scrum2069g-pasada-entera-de-verdad.test.mjs`

**Qué pasaba.** El vigía miraba solo si cada lento acabó en verde o en rojo, y una parte cortada o ciega también acaba en rojo.

**Qué hace ahora.** De cada lento en rojo lee el log. Un guard MUDO, o un trinquete que habla, cuenta: lo miró todo. Con algo sin juzgar, una ciega, un fichero muerto o ningún veredicto, la pasada no es entera, y dice qué parte y por qué. Si no puede leer el log, no lo sabe: sale en rojo y no avisa.

**Con los datos reales de `main`, solo leyendo:** el de antes decía «última pasada entera hace 0,7 h»; el nuevo dice 6,7 h y 7 pasadas que no contaron. Así que **su primera pasada en `main` puede avisar en su issue**, y será cierto.

**`scrum2069f` pasa sin tocarlo, con un matiz:** su caso «con un lento en rojo, sí es entera» no lleva log. Hoy calla porque no lo puede leer, no porque la dé por entera. El caso entero, con log, está en la prueba nueva.

### 4 · Por qué #4034 consta mezclado 52 s antes de su obligatorio

No entró por su cuenta. La rama de #4036 llevaba dentro la punta de #4034 (`df438a3bb`), y #4036 se mezcló a las 18:50:01Z con sus dos obligatorios en verde. Al estar ya su punta en `main`, GitHub dio #4034 por mezclado tres segundos después: los dos tienen el mismo commit de mezcla (`41bc66328`), y #4034 no tiene autor de la mezcla. El ruleset estaba activo, sin excepciones y con los dos obligatorios. De 263 PR mezclados del 23 y el 24-dic, solo hay otro igual: #3813, que entró dentro de #3814.

## SCRUM-2069h · el corredor corre sólo el caso que debe caer (S5, 25-dic-2026)

**Medido contra:** `origin/main` = `a28f26f1111ddf5e321271b735a6e818e0b8ddfa` · 2026-12-25T05:04:01Z (cabecera `Date:` de GitHub)
Skill UI: no aplica
A9: sin fallo que generalice — cambio de coste, con su comparación y su prueba
Mutaciones: catálogo → `tests/scrum2069h-el-corredor-corre-solo-su-caso.test.mjs`

**Por qué.** Los 68 guards de 20 s o más se llevan 3.584 s de CI. Por cada mutación se corría el fichero de prueba entero, y el veredicto sólo mira un caso.

**Qué cambia**, sólo en `scripts/meta-guard-mutaciones.mjs`:
* La limpia entera se corre como siempre. Después, una limpia de cada caso filtrable: vale si sale verde y ha corrido exactamente ese caso. Si no vale, ese caso va con el fichero entero.
* Cada mutación corre sólo su caso. Si no cae, se repite con el fichero entero, y juzga ésa. Un MUDO sale siempre de una pasada entera.
* Se filtra sólo si el guard entero pasa de 20 s y la cuenta sale, según lo que tardó la limpia. Los guards de navegador van como antes.
* Donde sólo corrió el caso nombrado, «cayeron además» dice que no se midió, y en cuántas.
* `META_ENTERO=1` vuelve al modo de siempre. Está en `--help`.

No cambian las mutaciones, los topes, los pesos, las partes ni la espera de 200 ms.

**La comparación.** Las dos formas, mutación por mutación, en los 66 guards de 20 s o más que no son de navegador (`evidencias/SCRUM-2069/comparar-entera-y-filtrada.mjs`; tabla en `salida-3-entera-contra-filtrada.txt`):

| guards | mutaciones | comparadas | veredicto distinto | entero | corredor nuevo |
|---|---|---|---|---|---|
| 66 | 581 | 576 | 0 | 6.086 s | 3.697 s |

Se comparó todo caso con limpia válida, saliera a cuenta o no. En esa máquina el filtro se usaría en 457 mutaciones de 53 guards.

* **5 sin comparar**, porque van enteras: 3 no nombran un caso único (`scrum307t5` dos, `scrum1603` una) y 2 de `scrum951a` no pasan solas.
* **1 MUDA en las dos formas:** `scrum858b`, «una tanda MUDA más que el tope…». Sale igual sin filtro, así que no la trae este cambio. Falta mirar si es sólo de Windows.
* **Pierden algo:** `scrum753` (112 → 153 s) y `scrum307t1` (54 → 64 s). Los tiempos son de una sola pasada, con la máquina compartida.

**El corredor de verdad**, con `META_PARTE=1/60`: 54 mutaciones de 14 guards, los mismos 54 veredictos con filtro y con `META_ENTERO=1`; 221 s y 351 s.

**Lo que NO se sabe:**
* Cuánto ahorra en el CI. Todo esto es Windows con Node 26; el CI es Linux con Node 24. Lo dirá la primera pasada de `main`.
* Los guards de menos de 20 s en el CI no se compararon, y en un runner lento alguno puede pasar del corte y filtrarse.
* Un caso que sólo caiga por correr solo y con la mutación puesta daría una VIVA falsa. No salió ninguna en las 576, pero un guard nuevo no está comparado.
