# SCRUM-2053 · ¿cada despliegue de Railway corta yaqu.app unos segundos? — SÍ, en 6 de 6

**Medido contra:** `origin/main` = `bca6539c7c431e75ba4b580e9bb3228f31bede5e` · 2026-12-15T13:39:19Z (cabecera `Date:` de GitHub)
A9: sin fallo que generalice — medición de solo lectura; la caída de la sonda a las 12:03Z la provocó la memoria de la máquina, no el instrumento, y queda declarada abajo como hueco

Puesto: S5 (instrumentos). Encargo del orquestador, 15-dic-2026. **Solo lectura:** una petición por segundo a
`https://yaqu.app/version`; nada de Railway ni de producción se ha cambiado.

## Resultado

**Cada despliegue medido cortó yaqu.app ~5 s: 6 de 6.** En el momento del cambio de commit, una petición se
queda colgada sin respuesta. La sonda la corta a los 5 s, y la siguiente ya contesta con el commit nuevo. En
uno de los seis hubo además un **502**.

| # | merge a `main` (PR) | commit antes → después | cambio visto en `/version` | peticiones en la ventana | no-200 | segundos sin 200 |
|---|---|---|---|---|---|---|
| 1 | 11:41:34Z (#3692) | `2be94a0f3` → `e69b41556` | 11:43:00Z (+87 s) | 258 | 1 · sin respuesta en 5 s (11:42:55Z) | 5,0 |
| 2 | 12:16:53Z (#3699) | `6223d8a01` → `fb3c49c4f` | 12:18:32Z (+100 s) | 273 | 1 · sin respuesta en 5 s (12:18:27Z) | 5,0 |
| 3 | 12:28:42Z (#3700) | `fb3c49c4f` → `f586d7321` | 12:31:20Z (+158 s) | 332 | 1 · sin respuesta en 5 s (12:31:15Z) | 5,0 |
| 4 | 12:52:09Z (#3702) | `f586d7321` → `4db0b875e` | 12:53:35Z (+87 s) | 261 | 1 · sin respuesta en 5 s (12:53:30Z) | 5,0 |
| 5 | 13:03:34Z (#3701) | `4db0b875e` → `ae214b026` | 13:05:15Z (+101 s) | 275 | 1 · sin respuesta en 5 s (13:05:10Z) | 5,0 |
| 6 | 13:24:08Z (#3703) | `ae214b026` → `bca6539c7` | 13:25:41Z (+93 s) | 266 | 2 · **502** en 56 ms (13:25:34Z) y sin respuesta en 5 s (13:25:35Z) | 6,0 |
| — | 12:01:59Z (#3693) | `e69b41556` → `6223d8a01` | **SIN MEDIR** | — | — | — |

- **Ventana de cada fila:** desde 60 s antes del merge hasta 120 s después del cambio visto. Todas las horas
  van en hora de GitHub.
- **Control positivo:** la sonda vio el cambio de commit en los 6 despliegues, así que la medida vale.
- **Fuera de las ventanas:** en las 7.346 peticiones no hubo ningún otro no-200.
- **Antes y después del corte:** la petición anterior al corte contesta en 45-70 ms con el commit viejo, y
  la siguiente en 50-80 ms con el nuevo. No hay degradación previa: es un salto.

Detalle, el despliegue 2 (hora de la máquina, que va ~26 s adelantada, con la `Date:` del servidor al lado):

    12:18:52.564 d=12:18:26 st=200 ms=51   v=6223d8a01
    12:18:53.574 d=-        st=ERR:TimeoutError ms=5016
    12:18:58.590 d=12:18:32 st=200 ms=52   v=fb3c49c4f

## Lo que la medida NO dice (declarado)

- **Cuánto dura de verdad el cuelgue.** La sonda corta a los 5 s, así que «5,0 s» es un suelo. No sabemos
  si la petición colgada habría acabado contestando, ni cuándo. Un navegador esperaría más: lo que vería un
  usuario es una carga colgada de 5 s o más, o un 502.
- **Por qué pasa.** Hipótesis (lectura de S5, no medida): las peticiones que están en curso en el
  contenedor viejo se pierden al apagarlo. Lo que sí está LEÍDO en el código, sin tocarlo: `src/index.ts:34`
  arranca con `app.listen(...)`, no guarda el servidor y no hay ningún manejador de `SIGTERM` en `src/`. Un
  proceso que recibe `SIGTERM` sin manejador muere al momento, con lo que tenga a medias. Tampoco hay en el
  repo ninguna configuración de Railway (`railway.json`/`railway.toml`): esa configuración vive en el panel.
- **Una sola sonda.** Las peticiones salen de una máquina, con conexiones reutilizadas por `fetch` de
  Node, a través de Cloudflare. Una segunda sonda independiente (conexión nueva en cada petición) separaría
  «se pierde la petición en vuelo» de «se cuelga una conexión reutilizada». No se ha hecho.
- **Hueco de la sonda.** De 12:02:56Z a 12:05:21Z no midió: la máquina se quedó sin memoria y Claude Code
  paró la sonda. Se relanzó con el sí del orquestador. El despliegue de #3693 cayó en ese hueco y no está
  medido.

## Qué mirar (propuesta; NO se ha cambiado nada; cambiar producción pide el sí del fundador)

1. **En Railway** (lo ejecuta un jefe): el healthcheck del servicio y el tiempo de solapamiento y de drenaje
   entre el despliegue viejo y el nuevo. Según la documentación de Railway, son las variables
   `RAILWAY_DEPLOYMENT_OVERLAP_SECONDS` y `RAILWAY_DEPLOYMENT_DRAINING_SECONDS` (los nombres no los he
   comprobado desde aquí). La idea es que el contenedor viejo siga atendiendo hasta que el nuevo esté sano,
   y que tenga unos segundos para terminar lo que está en curso.
2. **En el código** (carril del servidor, no de S5; se le pasa al orquestador): cierre ordenado al recibir
   `SIGTERM`. Es decir, `server.close()` para dejar de aceptar peticiones y terminar las que están en curso,
   y salir después. Sin eso, el drenaje del punto 1 no sirve de nada: el proceso muere antes de usarlo.
3. **Comprobarlo** con esta misma sonda en 2-3 despliegues después del cambio: el resultado esperado es
   0 no-200 en las ventanas, con el cambio de commit visto.

## Instrumento

Todo está en `docs/master/evidencias/SCRUM-2053/`: la sonda (`sonda-version.mjs`), los datos crudos (`sonda-1.jsonl` y `sonda-2.jsonl`), el analizador que saca la tabla (`node analizar-sonda.mjs <sonda.jsonl> <raíz git> 26`) y el que da el detalle segundo a segundo (`detalle.mjs`). La sonda hace una petición por segundo, timeout de 5 s,
una línea JSON por petición (hora, código, commit servido, latencia y, desde el relanzamiento, la `Date:`
del servidor). Las cifras de arriba salen de:

- primera pasada: 1.838 peticiones, de 11:31:48Z a 12:02:56Z;
- segunda pasada: 5.508 peticiones, de 12:05:21Z a 13:38:18Z (la paré yo: los seis despliegues bastaban, y la máquina iba justa de memoria).

El desfase del reloj de la máquina (~26 s adelantado) se midió dos veces: contra `gh api -i zen` a las
11:32Z, y contra la `Date:` de cada respuesta en la segunda pasada. Se resta en todas las horas de la tabla.
Las horas de merge son la fecha de commit del merge en `main`.
