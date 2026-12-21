# SCRUM-2107 · Foco medido: PR y tickets de producto frente a consultoría, y plantilla de horas y caja (S5)

**Medido contra:** `origin/main` = `daf32a0e9a438a13ef5b5b35914ca8ee72110f09` · 2026-12-21T18:00:00Z (corte de las tres ventanas; 19:00 en Madrid)

Versión: 2.0 (sale de SCRUM-2097, pregunta 5 del abogado del diablo del 18-dic: «¿a qué os dedicáis de verdad?»)

A9: comprobación → `docs/master/evidencias/SCRUM-2107/foco.mjs`

Mutaciones: catálogo → `tests/scrum2107-foco-medido.test.mjs`

Solo lectura: git, `gh` y Jira con consultas de conteo. No toca código de producto, ni textos que vea nadie, ni datos de clientes.
La parte de S0 del carril (cómo se cuenta esto ante el jurado) no es de este registro.

## En corto

1. **La consultoría casi no pasa por el repo.** En 90 días son **10 PR de 2.029 (0,5 %)**: 8 de consultoría y 2 mixtos, todos
   mergeados entre el 8 y el 14 de diciembre. En tickets, **6 de 1.030 creados (0,6 %)** llevan la etiqueta `consultoria`, y
   **ninguno se había resuelto** a la hora del corte.
2. **En 90 días entran en `main` más PR del propio equipo que de producto: 1.155 (56,9 %) frente a 862 (42,5 %).** «Equipo»
   aquí es todo PR que no toca `src/`, `public/`, `prisma/` ni `data/`: tests, guards, CI, scripts, registros y normas.
3. **En los últimos 30 días el reparto se da la vuelta:** producto 238 de 444 (53,6 %) y equipo 196 (44,1 %).
4. **En tickets, producto es más de la mitad en las tres ventanas** (54,6 % de los creados en 90 días). Pero el instrumento
   es flojo: **el 38 % de los creados en 30 días no tiene área** y no se puede repartir. Tres tickets de consultoría están
   ahí sin ninguna etiqueta (SCRUM-1957, 1958 y 1959), así que los 6 de consultoría de 30 días son un SUELO: son al menos 9.
5. **Horas y caja: sin datos del fundador.** El repo no ve el trabajo de consultoría que se hace fuera de él (reuniones,
   propuestas, clientes). La plantilla está lista y vacía; hasta que se rellene, ese hueco no se estima.

## Cambio de la aceptación (medido antes de contar)

La aceptación firmada (Jira c.23805) contaba los tickets con la etiqueta `equipo-luis`. **Con ese filtro, la consultoría daba
0 por construcción:** ninguno de sus tickets lleva `equipo-luis` (SCRUM-2002, 2003 y 2054, medido el 21-dic), y el 1959 no
tiene ninguna etiqueta. Buscar «consultor*» en el título falla en los dos sentidos: 4 de 4 aciertos eran falsos (2107, 2084,
2048 y 1437) y no salía ninguno de los de verdad. La población pasó a ser **el proyecto SCRUM entero**, y el reparto, por
etiqueta y área. Lo aceptó el orquestador el 21-dic, en modo fuera, con la delegación de SCRUM-1656 c.21978.

## La regla de reparto

**PR** (población: los PR mergeados a `main` según GitHub, por `mergedAt`). Los ficheros salen de SU commit en `main`
(merge o squash), comparado con su primer padre:

| clase | regla |
|---|---|
| CONSULTORÍA | toca `public/consultoria/`, `src/modules/consultoria/`, o un fichero de `docs/microcopy/`, `docs/sql/` o `tests/` con «consultori» en el nombre; y nada de producto |
| PRODUCTO | toca `src/`, `public/`, `prisma/` o `data/` (fuera de lo de consultoría); y nada de consultoría |
| MIXTO | las dos cosas |
| EQUIPO · con tests | nada de lo anterior, y toca `tests/` |
| EQUIPO · sin tests | nada de lo anterior, ni `tests/`: scripts, `.github/`, docs, normas, `package.json`… |
| SIN CLASIFICAR | su commit no trae ficheros |

**Tickets** (población: proyecto SCRUM entero, creados o resueltos en la ventana). Áreas según `dos-equipos.md` §2:

| clase | regla |
|---|---|
| CONSULTORÍA | etiqueta `consultoria` (manda sobre el área) |
| PRODUCTO | área s1, s2, s4, j1, j2, j3, j4 o j5, y ninguna de equipo |
| EQUIPO | área s0, s3, s5 o j6, y ninguna de producto |
| MIXTO | áreas de las dos |
| SIN CLASIFICAR | ninguna de esas etiquetas |

## PR mergeados a `main`

| ventana | total | producto | consultoría | mixto | equipo · con tests | equipo · sin tests | sin clasificar |
|---|---|---|---|---|---|---|---|
| 30 días | 444 | 238 (53,6 %) | 8 (1,8 %) | 2 (0,5 %) | 89 (20,0 %) | 107 (24,1 %) | 0 |
| 60 días | 1.046 | 491 (46,9 %) | 8 (0,8 %) | 2 (0,2 %) | 227 (21,7 %) | 316 (30,2 %) | 2 |
| 90 días | 2.029 | 862 (42,5 %) | 8 (0,4 %) | 2 (0,1 %) | 480 (23,7 %) | 675 (33,3 %) | 2 |

La suma de las clases da el total en las tres ventanas.

- **Consultoría y mixtos (los mismos 10 en las tres ventanas):** #3587 (SCRUM-1959), #3615 (2005), #3619 (2003, mixto),
  #3623 (2003b, mixto), #3645 (2002), #3675 (2054), #3677 (2055), #3679 (2056), #3682 (2056b), #3683 (2061b).
- **Sin clasificar:** #3205 y #3055. Su merge no trae ficheros: el contenido ya estaba en `main`.

**Cruce de las dos sondas (git y GitHub), por SHA, en 90 días.** GitHub da 2.029 PR y git, 2.000 commits de primer padre
(1.994 merges y 6 squash). La diferencia está explicada entera:

- **32 commits los comparten dos o tres PR apilados.** Ejemplo: `39a8d0acc` ← #3736 + #3738. Un contador que solo leyera
  git contaría un PR donde GitHub cuenta dos.
- **3 PR tienen DOS commits en `main`:** el suyo y otro que GitHub le apunta (#3317, #2898 y #2651). El guion suma los
  ficheros de los dos.
- **Discrepancia conocida, #3462:** GitHub lo da por CERRADO sin merge (closedAt 2026-11-25T16:56:43Z), pero su merge
  `cfcc099fd` entró en `main` a las 15:48:59Z del mismo día.
- PR cuyo merge no está en `main`: **ninguno**. Commits de `main` que ningún PR reclama: **ninguno**, quitado el #3462.

**Control positivo, sobre datos reales:** #3675 → CONSULTORÍA, #3619 → MIXTO, #3676 → PRODUCTO, #3742 → EQUIPO · con
tests, #3744 → EQUIPO · sin tests. 5 de 5.

## Tickets de Jira

Contados con las JQL que imprime el guion. Hoy no hay credenciales de la API en la máquina, así que se contaron a través
del conector de Jira, con el mismo texto de consulta.

| ventana | campo | total | producto | consultoría | equipo | mixto | sin clasificar |
|---|---|---|---|---|---|---|---|
| 30 días | creados | 326 | 129 (39,6 %) | 6 (1,8 %) | 62 (19,0 %) | 5 (1,5 %) | 124 (38,0 %) |
| 30 días | resueltos | 255 | 121 (47,5 %) | 0 | 51 (20,0 %) | 5 (2,0 %) | 78 (30,6 %) |
| 60 días | creados | 538 | 296 (55,0 %) | 6 (1,1 %) | 96 (17,8 %) | 5 (0,9 %) | 135 (25,1 %) |
| 60 días | resueltos | 497 | 284 (57,1 %) | 0 | 89 (17,9 %) | 5 (1,0 %) | 119 (23,9 %) |
| 90 días | creados | 1.030 | 562 (54,6 %) | 6 (0,6 %) | 210 (20,4 %) | 7 (0,7 %) | 245 (23,8 %) |
| 90 días | resueltos | 887 | 501 (56,5 %) | 0 | 188 (21,2 %) | 7 (0,8 %) | 191 (21,5 %) |

- **La partición cuadra:** en las seis filas, las cinco clases suman el total. Es el control de que las JQL son disjuntas
  y no se dejan nada fuera.
- **«Resueltos» quiere decir que tienen fecha de resolución.** Se comprobó que no hay ningún ticket en «Finalizada» sin
  resolución (JQL `statusCategory = Done AND resolution is EMPTY` → 0). El SCRUM-2054 se resolvió a las 18:57:32Z del
  21-dic, después del corte: por eso los resueltos de consultoría dan 0.
- **Los 6 de consultoría:** SCRUM-2002, 2003 y 2056 (Por hacer), 2004 (En curso), 2054 y 2055 (Finalizada después del corte).
- **Control positivo, con la JQL de su clase y `key =` (cada una da 1):** SCRUM-2003 → CONSULTORÍA, SCRUM-2114 → PRODUCTO,
  SCRUM-2088 → EQUIPO, SCRUM-1959 → SIN CLASIFICAR. Este último es un caso de consultoría que la regla NO puede ver.
- **Los 7 mixtos de 90 días:** SCRUM-1157, 1172, 1798, 1819, 1904, 1907 y 1910.
- **Los 124 sin clasificar de 30 días** (los leyó un agente con la JQL de su clase; la suma de grupos da 124):
  - 84 no tienen ninguna etiqueta: SCRUM-1920 a 1922, 1924 a 1946, 1948 a 1953, 1956 a 1959, 1961, 1962, 1964, 1968 a
    1999, 2021, 2022, 2035, 2036, 2038, 2071 a 2076, 2080 y 2081.
  - 40 llevan etiquetas que no son de área. Las más comunes son las viejas «S1», «S2», «S4» y «S5» (2045, 2046, 2052, 2053,
    2057 a 2063, 2082, 2090, 2111 y 2113), `equipo-javier` sin área (1954, 1955, 2043, 2044 y 2068), «carril-S3» (2078) y
    las fichas de versión.
  - Por equipo: 25 llevan `equipo-luis`, 7 `equipo-javier` y 92 ninguna de las dos.
  - Los de consultoría que se ven por el título son SCRUM-1957 (la ficha de la versión «Consultorías IA», 1.9), 1958 y 1959.
  - Los sin clasificar de 60 y 90 días no se han leído uno a uno. La consultoría empezó el 4-dic (orden del fundador en el
    1957), así que no se espera ninguno más antiguo, pero eso es una lectura, no una medida.

## Plantilla de horas y caja

`docs/master/evidencias/SCRUM-2107/plantilla-horas-y-caja.csv`, **vacía**. Su cabecera explica cada columna y avisa de que
**la copia rellena vive FUERA del repo**, porque el repo es público: `%USERPROFILE%\.yaqu\horas-y-caja.csv`, o la ruta que se
pase con `--plantilla`.

Columnas, una fila por semana: `semana`, `horas_producto`, `horas_consultoria`, `horas_otras`, `eur_cobrados_consultoria`,
`eur_gastados_producto` y `nota`.

`foco.mjs` la lee si existe y suma por ventana. Avisa de que esas cifras son privadas y no se pegan en el repo. Sale en rojo
(2) si la copia rellena está dentro del repo o si alguna fila no se entiende. Si no existe, dice «sin datos del fundador» y
no inventa nada. Hoy no existe.

## Lo que el equipo no puede medir (dicho, no estimado)

- **Las horas del fundador y la caja de la consultoría.** Sin la plantilla rellena, no hay cifra.
- **El trabajo de consultoría que no pasa por el repo:** clientes, reuniones, propuestas. El 0,5 % de PR mide el repo, no la
  dedicación.
- **El tamaño de cada PR.** Todos pesan lo mismo: un PR de una línea cuenta igual que uno de mil.
- **«Equipo · con tests» incluye tests que vigilan el producto** sin tocar `src/`. Quien quiera leer los tests como
  producto tiene la columna aparte para sumarla.

## Cómo se repite

```
node docs/master/evidencias/SCRUM-2107/foco.mjs --hasta 2026-12-21T18:00:00Z          # la medida de este registro
node docs/master/evidencias/SCRUM-2107/foco.mjs                                       # hasta la hora de GitHub de ahora
node docs/master/evidencias/SCRUM-2107/foco.mjs --autoprueba                          # 31/31 sobre entradas fabricadas
node --test tests/scrum2107-foco-medido.test.mjs                                     # la regla, en la tanda (sin red ni git)
node docs/master/evidencias/SCRUM-2107/mutar.mjs                                      # sus 9 mutaciones del catálogo: 9/9 caen, base en verde
```

- **Lo que vigila el test:** las funciones puras de la regla (clases de PR y de ticket, JQL, hora de Madrid, asunto de un
  squash, lectura del `git log`, plantilla). Sus 9 mutaciones están en el catálogo del meta-guard (SCRUM-1387).
- **Lo que no vigila:** el cruce git↔gh por SHA. Ese lo vigilan, sobre datos reales, el control positivo del guion y su
  salida 1 cuando hay una discrepancia sin explicar.

- **Salida 2 hoy, y es correcta:** Jira «NO PUDE MIRAR (sin credenciales de Jira en esta máquina)». La parte de git y `gh`
  sale entera. La de Jira imprime sus JQL, que dan las cifras de arriba.
- **Con credenciales**, las mismas que usa versiones-sync, el guion la lee él solo con GET.

## A9 · lo que me salió mal

1. **Propuse la aceptación sin medir antes dónde estaban los casos de consultoría.** El filtro `equipo-luis` la dejaba a 0
   por construcción. Lo vi yo antes de contar, al buscar los tickets conocidos. Ese control ahora va dentro: los tickets
   conocidos de cada clase se comprueban con su JQL.
2. **La primera versión del guion contaba PR por el asunto «Merge pull request #N»:** se dejaba los 6 squash y contaba dos
   PR apilados como uno (32 casos). Lo destapó el cruce con GitHub, que ahora va dentro del guion. Si una discrepancia
   no está explicada, sale en rojo (1). En el test, la mutación «parsearLog solo guarda los merges» cae.
3. **El aviso de los 115k de contexto no lo di.** Lo medí tarde, en ~310k, y paré al entregar esta tarea. La norma ya
   existe (A19).

## Visto, sin arreglar (no es de mi carril)

- **Jira:** 84 de los 326 tickets creados en 30 días no tienen ninguna etiqueta, y 92 de los 124 sin área no llevan
  etiqueta de equipo. Los de consultoría no llevan `equipo-luis`. Mientras sea así, cualquier censo por etiqueta se queda
  corto. Etiquetar es cosa del orquestador (A13, paso 1).
- **GitHub:** el PR #3462 figura como «CLOSED» con su merge dentro de `main`.
