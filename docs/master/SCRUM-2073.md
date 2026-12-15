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
