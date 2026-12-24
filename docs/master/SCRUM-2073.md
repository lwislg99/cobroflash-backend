# SCRUM-2073 · El servidor se cierra en orden al recibir SIGTERM (S1) · rama `scrum-2073-cierre-ordenado`

**Medido contra:** `origin/main` = `f732b4ba0a0dbe628b7d4b698e0d00d4251b1148` · 2026-12-15T15:37:05Z (hora de GitHub).

Encargo del orquestador, 15-dic, cola «si-todo» (13:22:51Z, tarjeta `go-1-11-cierre`): 2014f → 2018 → 2016 p1 → 2073.
No toca el camino de emisión, ni dinero, ni esquema, ni texto que vea el usuario. Solo el arranque y la parada del proceso.

A9: aviso → cicatriz S1 «Paré a medias el guion de mutaciones y devolví `src/` a mano, pero `dist/` seguía compilado con la mutación: el test de después salió rojo por la copia compilada, no por el código.» — no se pudo comprobar: ningún guard compara `dist/` con `src/` fuera del build; se cazó porque `dist/core/http/cierreOrdenado.js` no tenía la línea que `src/` sí, y tras recompilar salió 5/5.

Mutaciones: catálogo → `tests/scrum2073-cierre-ordenado.test.mjs`

## El encargo

- **SCRUM-2073** (sale de SCRUM-2053, medido por S5): en 6 de 6 despliegues una petición a yaqu.app se quedaba colgada al cambiar de commit, y en uno salió un 502.
- Lo pedido: «al recibir SIGTERM, cerrar ordenadamente: server.close(), drenar las conexiones abiertas con un tope de tiempo, cerrar Prisma y salir. Primero un test que lo pruebe en rojo.»
- **Fuera de alcance:** la configuración de Railway (healthcheck, solapamiento, segundos entre SIGTERM y SIGKILL). Eso es del fundador.

## Lo medido antes de tocar

- `src/index.ts` arrancaba con `app.listen(config.PORT, …)` sin guardar el servidor. **No había ningún manejador de SIGTERM ni de SIGINT en `src/`.** Railway le pide al proceso viejo que se vaya y se iba con lo que tuviera en vuelo.
- Los crons (`node-cron` ^4.2.1) no se paraban. La librería expone `getTasks()`, y cada tarea tiene `stop()` y `getStatus()`: medido, `idle` pasa a `stopped`.
- Node v26: `server.close`, `closeIdleConnections` y `closeAllConnections` existen.

## Qué cambia

| fichero | cambio |
|---|---|
| `src/core/http/cierreOrdenado.ts` | nuevo. `instalarCierreOrdenado({ server, alCerrar, topeMs })`. Con SIGTERM o SIGINT, **una sola vez**: `server.close()` (no entran conexiones nuevas, las que están en vuelo terminan) → `closeIdleConnections()` → si al tope sigue algo abierto, `closeAllConnections()` → los pasos de `alCerrar` en orden, aunque uno falle → sale 0 si drenó entero, 1 si tuvo que cortar. Tope por defecto `TOPE_DRENAJE_MS` = 10 s (MI LECTURA, no medida: tiene que quedar por debajo de lo que Railway deje entre SIGTERM y SIGKILL). |
| `src/core/cron/cron.ts` | `detenerCronJobs()`: para TODAS las tareas que `node-cron` tiene registradas. |
| `src/index.ts` | `const server = app.listen(…)` e `instalarCierreOrdenado({ server, alCerrar: [detenerCronJobs, () => prisma.$disconnect()] })`. |
| `tests/scrum2073-cierre-ordenado.test.mjs` | sin base: 5 casos y catálogo de 6 mutaciones. |
| `tests/_hijo-cierre-ordenado.mjs` | el proceso hijo: un servidor de verdad con el cierre instalado y tres rutas (rápida, lenta 600 ms, colgada). |

**Textos nuevos: 0. Estados nuevos: 0. Esquema: 0.** Las líneas de `[cierre] …` van al log del servidor, no al usuario.

## Los casos

1. La petición **en vuelo** termina con 200; una conexión **nueva** después de la señal ya no entra; corre `alCerrar`; sale 0, sin esperar al tope.
2. Una petición que **no acaba nunca** no retiene el proceso: al tope (400 ms en el test) se corta, corre `alCerrar` igual y sale 1.
3. Dos o tres señales seguidas cierran **una** vez.
4. `detenerCronJobs` para todas las tareas registradas (control: recién programadas están `idle`).
5. `src/index.ts`, leído por AST: guarda el resultado de `app.listen` y lo pasa a `instalarCierreOrdenado`, con los crons y `prisma.$disconnect()` en `alCerrar`.

La señal se emite dentro del hijo (el padre la pide por IPC), igual en todas las plataformas. Lo que se mide son los manejadores de `instalarCierreOrdenado`; entregar la señal del sistema es cosa de Node.

**Primer CI (PR #3719), en rojo y arreglado en el código:** la primera versión del test elegía, según `process.platform`, entre IPC (Windows) y `kill('SIGTERM')` real (Linux). Eso puso a `scrum702` en 26 ficheros leyendo una señal del entorno, con un tope de 25. Una comprobación que solo asevera en un entorno no se comprueba en el otro. Se quitó la rama del test; el tope no se toca (regla 41).

## Rojo primero

Commit `253446d1f` (solo el test y el hijo), contra el código de `main`: **4 de 4 caen**. Entonces eran cuatro: el ⑤ de los crons se añadió con la implementación y su mutación lo tumba.

Los topes de cada caso (30 s, y 8 s esperando a que salga el hijo) se añadieron después. Sin manejador, el hijo no salía nunca y el test se quedaba colgado en vez de ponerse rojo: lo destapó la mutación M1, que dejó la tanda colgada 10 minutos.

## Medido

- Los 5 del ticket: 5/5.
- Mutaciones: **6/6 mueren.** M1–M3 en la primera pasada, que el sistema mató por falta de memoria a mitad de la M4; M4–M6 en una segunda, con `MUT_SOLO=4,5,6`. Después de cada una, `src/` limpio contra git y `dist/` recompilado.
- Vecinos directos (norma A6, SCRUM-2075): los 15 tests que nombran `src/index.ts`, `dist/index.js`, `core/cron/cron`, `startCronJobs`, `avisosSinProgramar` o `node-cron`, más el 237 y el 775: **239/239**, con 3 saltados por base. El saltado de 2003b, contra el Postgres desechable: 4/4. Los otros 2 son de staging (scrum222, `test:staging:gated`).
- `guards:entrada` y pre-push: en el mensaje del push.

## Después del despliegue

Re-medir con la sonda de S5 (rama `scrum-2053-corte-al-desplegar`, `docs/master/evidencias/SCRUM-2053`): si con esto siguen saliendo peticiones colgadas, lo que queda es configuración de Railway (cuánto espera entre SIGTERM y SIGKILL, y si deja de mandar tráfico al proceso viejo antes de la señal). Eso es del fundador, no de este código.

## SCRUM-2073b · publicar juntas las subidas, pasos ① y ②: el CI a mano, el robot en ensayo y los dos avisos (S5, 23-dic-2026)

**Medido contra:** `origin/main` = `c0a421a36e374e60ae69dddbab4b995e2693f883` · 2026-12-23T19:18:40Z (cabecera `Date:` de GitHub)
A9: sin fallo que generalice — pieza nueva, con su prueba en rojo antes
Mutaciones: catálogo → `tests/scrum2073b-publicar-juntas.test.mjs`

**El encargo.** El fundador eligió publicar juntas a las 22:30, encendido después del piloto, y que el orquestador pueda publicar lo urgente (panel, `eventos.log` línea 776; diseño en SCRUM-2073 c.24334). Aquí van SOLO los pasos ① y ②.

🔴 **No enciende nada.** No existe la rama `publicado`, no se ha tocado Railway, el robot no tiene horario y sus permisos son de lectura. Ninguna comprobación del CI se quita, se baja ni pasa a opcional.

**Qué cambia**

| pieza | qué hace |
| --- | --- |
| `ci.yml` | se puede lanzar a mano. Ese run va en su propio grupo de `concurrency`: en el de `main`, el siguiente push lo cancelaría mientras espera. |
| `publicar-juntas.yml` + `scripts/publicar-juntas.mjs` | el robot, en ensayo: qué commit publicaría, qué PR entran, qué SQL se aplicaría y qué se queda. Solo da por bueno un commit con los DOS obligatorios en verde en ese mismo commit. |
| vigía del despliegue | si existe `publicado`, compara producción con ella y no con `main`. Además canta si `publicado` lleva más de 30 h sin recogerse lo que espera en `main`: sin eso, un robot muerto se leería «al día». |
| constancia del ALTER | si existe `publicado`, una columna cuyo SQL ya está en `main` y no en `publicado` se nombra como «sin publicar» y no pone el aviso en rojo. Cualquier otra que falte, sí. |

**Mientras no exista `publicado`, los dos avisos comparan como siempre**, con una diferencia: antes preguntan a GitHub si la rama existe. Si esa pregunta falla, el vigía dice «no supe mirar».

**Crear la rama `publicado` es encender** los dos avisos en el modo nuevo. Se crea justo antes de cambiar la rama en Railway, no antes.

**Decisiones que no estaban en el diseño**

- Un rojo y un verde del mismo job en el mismo commit cuentan como rojo: el intermitente se relanza en su run, no se elige la corrida buena.
- Con producción en una versión distinta de la publicada (publicación fallida o vuelta atrás), el robot se para. Lo urgente se salta esa pausa, pero no el verde.
- El hueco contra `publicado` se cuenta desde que se movió la rama (API `activity` de GitHub). Con la hora de entrada en `main`, un PR de las 10:00 daría alarma a las 22:31.

**Medido**

- Rojo primero: `b7c8c9ed5` (el módulo no existía). Ahora 20/20, y las 6 mutaciones del catálogo hacen caer su caso.
- Robot contra producción, 19:19Z: «no publicaría nada», porque se servía el último commit de `main`.
- Robot con datos reales de GitHub y una producción supuesta 8 subidas más atrás: **no publicaría**, porque ninguno de los 8 commits tiene los dos obligatorios en verde. Confirma la condición previa del diseño: hace falta lanzar un CI completo antes de publicar.
- Vecinos: 109 ficheros de test que miran workflows, vigías o carriles, 1161 pruebas y un rojo, `scrum723` (el censo de quién pregunta por la punta de `main`). Pide declarar cada fichero con su motivo: se declaran tres (el robot, su test y el vigía) y no se cambia nada de lo que exige.

**No medido:** el workflow nuevo y el CI a mano corriendo en GitHub: `workflow_dispatch` solo se puede lanzar cuando el fichero está en `main`. Tampoco si Railway publica cuando la rama la mueve un robot.

**Falta, y es del fundador:** tres noches de ensayo (dos avisos de horario en `publicar-juntas.yml`) y el cambio en Railway.

## SCRUM-2073c · lo que tumbó #3885, y un `--help` que arrancaba las mutaciones (S5, 23-dic-2026)

**Medido contra:** `origin/main` = `6b296dae2e2c429778ba64ce76d7deb06f37d971` · 2026-12-23T23:47:29Z (cabecera `Date:` de GitHub)
A9: sin fallo que generalice — los dos fallos quedan cerrados en el código, cada uno con su prueba
Mutaciones: catálogo → `tests/scrum765-la-puerta-y-el-suelo.test.mjs`

- **El rojo de #3885.** `build + tests` cayó por `scrum702`: 26 ficheros leían una señal del entorno y el tope es 25. El de más era `tests/scrum2073b-publicar-juntas.test.mjs`, que nombraba la señal del CI para apagarla en el proceso hijo. No se sube el tope: el banco ya no hereda nada del CI (variables de GitHub, del runner y del vigía). Con esas variables puestas pasa igual, 20 de 20; sin el filtro, el vigía escribía su resumen y su estado fuera del banco. Las 6 mutaciones del catálogo de 2073b siguen cayendo.
- **`scrum702` entra en el pre-push.** Se repite: tumbó #3719, el PR de SCRUM-2172 y #3885. Tarda unos 3,5 s solo.
- **`meta-guard-mutaciones.mjs` ya no arranca con una opción que no conoce.** S5 le pidió `--help`, que no existía, y empezó a mutar su árbol. Ahora `--help` dice el uso y cualquier otra cosa desconocida sale 2 sin tocar nada. Lo que le pasa el CI (sin opción, y `--juntar <dir> <K>`) funciona igual.
