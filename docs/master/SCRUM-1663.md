# SCRUM-1663 · SCRUM-1665 · SCRUM-1741 · La ficha del albarán: píldora de estado, primaria grande y sin «TRABAJO —» (S4, 23-dic-2026)

**Medido contra:** `origin/main` = `d752694bd228e7e35a126a4b99bd0e72013cea13` · 2026-12-23T03:48:50Z
**Skill UI:** cargada
A9: sin fallo que generalice — de paso pasé la marca de facturación a `badge` y la tumbó SCRUM-1375, que ya la fija como píldora; se retiró antes del commit.
Mutaciones: catálogo → `tests/scrum1663-ficha-albaran-estado-y-primaria.test.mjs`

Tres tickets en una rama porque son la misma pantalla y el mismo fichero (`albaranDetailView.js`). 1741 lo añadió el orquestador.

## Qué quedaba de cada uno

Los tickets se midieron en noviembre. SCRUM-1983 rehízo la ficha en diciembre y se llevó por delante dos de los defectos.

| ticket | punto | hoy, antes de tocar |
|---|---|---|
| 1663 | la barra de acciones, pegada al borde | **ya no pasa**: título y primer botón en x=12 (390) y x=272 (1280) |
| 1663 | el estado, un rótulo suelto | **pasa**: `status-pill` sin color, fondo transparente |
| 1665 | la primaria usa `btn-sm` | **pasa** en todas las primarias: «Emitir» a 12,5 px; «Facturar lo entregado», además, a 30 px de alto |
| 1665 | la divisoria corta a media anchura | **ya no pasa**: las filas del lateral van de borde a borde, también «Pendiente de facturar» |
| 1741 | «TRABAJO —» sin título | **pasa** |

## Qué cambia

- **Estado.** La ficha le pide la clase a la lista (`window.claseDeEstadoDeAlbaran`, en `albaranesView.js`) en vez de copiar el mapa. La píldora de al lado («Facturado en parte») lleva la neutra del inventario: tenía el mismo defecto.
- **Primaria.** `btn-primary` sin `btn-sm`, como manda `DESIGN.md` §5 (SCRUM-412). No había ninguna decisión detrás del tamaño pequeño: `accion-irreversible-btn-44` (SCRUM-786) fija los 44 px de «Emitir», y se queda.
- **«Trabajo».** Sin título, la fila no se pinta (SCRUM-1741 c.21957). No se rellena con el nombre del cliente.

Ningún texto nuevo, ningún color nuevo, `styles.css` sin tocar. «Emitir» hace lo mismo que hacía: sólo cambia su clase.

## Medido

`docs/master/evidencias/SCRUM-1663/medir-ficha.mjs`: yaqu.app, cuenta +qa (46; el guion para si la sesión es otra), sólo GET, 390 y 1280. Los albaranes los pone el guion. «Después» sirve los ficheros de la rama. Capturas en `antes/` y `despues/`.

| | antes | después |
|---|---|---|
| «borrador» | sin fondo | `status-pill-draft`, `rgb(241, 242, 238)` |
| «firmado» | sin fondo | `status-pill-accepted`, `rgb(220, 252, 231)` |
| «Emitir» | 12,5 px, `#047857`, 44 px de alto | 18,66 px, `#16a34a`, 44 px de alto |
| «Facturar lo entregado» | 12,5 px, 30 px de alto | 18,66 px, 44 px a 390 y 36 px a 1280 |
| fila «Trabajo» sin título | «—» | no existe; con título, sale |

La prueba, con la ficha de `main`, cae en todo menos en su control. Las 4 mutaciones del catálogo mueren.

`tests/scrum1167-irreversible-gana-la-cascada.test.mjs` no se toca. Su lista escribe las clases de «Emitir» con `btn-sm`; el botón ya no la lleva, y el cálculo sigue dando 44 px para las dos formas.

**Falta:** verlo en yaqu.app con el despliegue hecho. (Visto el 23-dic: c.23976, c.23977 y c.23978; de ahí sale el tramo de abajo.)

## 2.º tramo · «Facturado», con el color de la lista (S4, 23-dic-2026)

**Medido contra:** `origin/main` = `c3488b3da5bcbd266fcff09e5bcc029534f64f94` · 2026-12-23T05:05:59Z
**Skill UI:** cargada
A9: sin fallo que generalice — la orden pedía «la misma clase», y esa clase (`badge`) no la admite en la ficha SCRUM-1375; se iguala el color.
Mutaciones: catálogo → `tests/scrum1663-ficha-albaran-estado-y-primaria.test.mjs`

La QA en yaqu.app encontró que «Facturado» (albarán #59) salía verde en la lista y gris en la ficha.

**Qué cambia:** solo la ficha. «Facturado» lleva `status-pill-accepted` y «Facturado en parte», `status-pill-pending`. La lista no se toca: decisión del orquestador, porque pasarla a `status-pill` la pondría en mayúsculas y negrita. Sin texto nuevo ni CSS nuevo.

`docs/master/evidencias/SCRUM-1663/medir-ficha.mjs`, cuenta +qa (46), solo GET; a 390 y a 1280 sale lo mismo. Capturas en `docs/master/evidencias/SCRUM-1663/tramo2/`. «Después» sirve los ficheros de la rama.

| marca | antes | después |
|---|---|---|
| «Facturado» (#59, real) | `rgb(241, 242, 238)` | `rgb(220, 252, 231)` |
| «Facturado en parte» (albarán que pone el guion) | `rgb(241, 242, 238)` | `rgb(255, 251, 235)` |

La prueba compara el fondo y la letra que `styles.css` da a cada marca en las dos pantallas, con todos los estados del documento y todos los de facturación. Sustituye a «no es un rótulo suelto», que solo pedía que hubiera fondo. Con la ficha de `main` caen sus 3 casos. Las 5 mutaciones del catálogo mueren.

**Falta:** ver este tramo en yaqu.app con el despliegue hecho.
