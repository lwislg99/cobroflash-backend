# SCRUM-2023 · `parados.mjs` mira por defecto todos los puestos S, también S6 y S7 (S5, 23-dic-2026)

**Medido contra:** `origin/main` = `d752694bd228e7e35a126a4b99bd0e72013cea13` · 2026-12-23T04:08:00Z
A9: comprobación → `tests/scrum2023-parados-toma-los-puestos-de-carriles.test.mjs`
Mutaciones: catálogo → `tests/scrum2023-parados-toma-los-puestos-de-carriles.test.mjs`

**El fallo.** `scripts/equipo/parados.mjs` tenía escrita a mano la lista de puestos que mira sin `--puestos` (S0 a S5).
S6 y S7 nacieron el 11-dic-2026 (SCRUM-2019) y se quedaron fuera: sin nadie en ellos, no salían como puesto vacío, ni
aquí ni en el panel «La sala», que llama a `parados.mjs`.

**Arreglo.** La lista sale de `PUESTOS` de `scripts/_carriles.mjs`, solo los S: los J son de la otra máquina y aquí
saldrían siempre vacíos. Es el mismo patrón que SCRUM-2024.

| aceptación | dónde se ve |
|---|---|
| S6 y S7 sin sesión salen como vacíos sin pasar `--puestos` | test ②, con el guion de verdad; con el código de antes caía nombrando a los dos |
| la lista no se repite | el `import` de `parados.mjs`, y las dos primeras mutaciones declaradas |

**Cuatro bancos cambian y ninguna aserción se relaja.** `scrum1357d`, `1357e`, `1968` y `1971` corren `sala.mjs` de verdad
con un panel doblado de seis puestos: ahora doblan (o aparcan) todos los de la lista. `scrum1357c` fijaba la lista S0-S4 de
vacíos: ahora espera todos los que se piden menos el que tiene sesión.

**Efecto en la sala, desde que esto entre.** Mientras no haya nadie en S6 y S7, salen como «SIN CUBRIR» y la salida es 1,
salvo que el orquestador los aparque (`aparcar.mjs S6,S7 --hasta … --motivo …`). Medido con el panel de verdad el 23-dic a
las 04:08Z: «PUESTO(S) SIN NINGUNA SESIÓN VIVA: S6, S7».
