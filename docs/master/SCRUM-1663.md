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

**Falta:** verlo en yaqu.app con el despliegue hecho.
