# SCRUM-1884 · El tramo de una rama puede tener DOS letras (scrum804 dejaba de cuadrar con `scrum-1502aa-…`)

**Medido contra:** `origin/main` = `e602f08946427f3300970666070182e799f484e3` · 2026-11-28T20:51:04Z

Versión: mantenimiento (SCRUM-1859)

A9: sin fallo que generalice — el rojo se reprodujo con la regla vieja antes de curarlo, y el control (tres letras, sin número) se dejó escrito en los mismos tests.

Puesto S5, encargo urgente del orquestador (28-nov). **Re-spec firmada en SCRUM-1656, «registro nº21»**: el sufijo de tramo pasa
a admitir hasta dos letras (`[a-z]{1,2}`, opcional) en scrum804 y en todos los gemelos del patrón. Los ficheros son del carril J6 (`.claude/rules/carril-j6.md`); el encargo los pone en mantenimiento.

## El rojo

`tests/scrum804-la-rama-viva.test.mjs` · «🔴 SUELO: el censo cuadra rama a rama» caía en TODOS los PR con
`soloEnGit: ['scrum-1502aa-curas-peso1']` (runs de #3509, #3510 y #3512). SCRUM-1502 se quedó sin letras pasada la `z`, y su
rama `aa` es legítima. Con la regla vieja, `numeroDeRama('scrum-1502aa-curas-peso1')` da `null`: el censo la deja en
`sinNumero`, `git for-each-ref` sí la lista, y no cuadran. Reproducido antes de tocar nada (regla vieja → `null`; con la cura → `1502`).

## Población (impresa antes de tocar)

`git grep -nE "\[a-z\]\?"` sobre los lectores de NOMBRE DE RAMA / fichero con número de ticket:

| Sitio | Qué lee | Antes → ahora |
|---|---|---|
| `scripts/_numero-de-rama.mjs:115` `numeroDeRama` | nombre de rama (la raíz del `soloEnGit`) | `[a-z]?\d*` → `[a-z]{0,2}\d*` |
| `tests/scrum804-la-rama-viva.test.mjs` (3 lecturas: `ramasPerdidas`, historia de merges, control ①) | nombre de rama | `[a-z]?` → `[a-z]{0,2}` |
| `scripts/_censo-alcanzabilidad.mjs:342` | rama en el asunto del merge | `[a-z]?-` → `[a-z]{0,2}-` |
| `scripts/censo-regla-42.mjs:197` `NOMBRE_EN_RUTA` | nombre de fichero con ticket | `[a-z]?\d*` → `[a-z]{0,2}\d*` |

Las identidades fijadas en tests (`scrum-72bb → null`, decisión de 804f «dos letras no son una fase») quedan **sustituidas por la firma**:
`tests/scrum738…:55`, `tests/scrum804f…:67`, `tests/scrum804h…:108` → `scrum-72bb` da 72 y **`scrum-72bbb` sigue dando `null`**.
Los dos controles «quien ya casaba no se mueve / qué se rescata» (804f y 804h) llevan la forma de dos letras como rescate
DELIBERADO, en lista con su ticket. La mutación de 804b sobre `NOMBRE_EN_RUTA` se reescribió con la línea nueva (la mutación es la
misma: quitar el corte). El bloque `FORMAS:` de `_numero-de-rama.mjs` declara `scrum-72bb-x → 72`,
`scrum-1502aa-curas-peso1 → 1502` y `scrum-72bbb-x → null`.

`scripts/guard-rama-con-numero.mjs` (SCRUM-1801) no cambia de lógica: importa `numeroDeRama`, así que `scrum-1787aa-…` y
`scrum-1502aa-…` salen ahora VERDES. Su ejemplo de ROJO en `tests/scrum1801…` y `tests/scrum1827…` pasa a `scrum-1787aaa-x`
(tres letras), y el texto del aviso dice «Pasada la `zz` (tres letras), ticket hijo.» en vez de «A la 27ª pieza».

**Fuera de alcance, declarado:** los lectores de CLAVE de ticket (`SCRUM-\d+[a-z]?`: `scripts/equipo/panel/*`, `ya-esta.mjs`,
`abierto-con-trabajo-en-main.mjs`, `tests/_marcadores-declarados.mjs`, `scrum1294`, `scrum1412`, `scrum1628`) responden otra pregunta
(la clave, no la rama) y hoy no tumban nada; `scrum1839` ya admitía `[a-z]{1,2}`. Si una clave `SCRUM-<n>aa` llega a alguno, es otro ticket.

## Medido

- Los 8 ficheros tocados o vecinos directos: 49/49.
- Los 17 ficheros que importan las reglas tocadas: 124/125 antes de este registro (el que faltaba era el `scrum854` de esta rama, que pedía el registro).
- Control: `scrum-72bbb` y `scrum-72bbb-x` → `null`; `scrum-paso0-dinero` → `null` (sin número), sin cambios.
