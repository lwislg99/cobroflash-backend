# SCRUM-1922 · «Eliminar presupuesto»: la tabla dice `overflow` y la ficha lo pintaba visible (S2)

**Medido contra:** `origin/main` = `cefeaa2a9fd16190c368c78ce309427c0ea5cf4a` · 2026-12-03T13:54:25Z

Con la punta de SCRUM-1917b (`b143ea946`, PR #3551) mezclada en la rama: este cambio reparte el «⋯» que 1917b estrena.

Versión: Hotfix del piloto (SCRUM-1893)

**Skill UI:** cargada (yaqu-premium-ui; sin pantalla nueva ni tokens: el «⋯» de la casa, `overflowMenu`, AB3).

A9: comprobación → `tests/scrum1897b-pantalla-eliminar-presupuesto.test.mjs`

Mutaciones: catálogo → `tests/scrum1897b-pantalla-eliminar-presupuesto.test.mjs`

Puesto S2, encargo del orquestador (3-dic). Rama `scrum-1922-eliminar-tabla-pantalla`. Sin textos nuevos.

## La regla (del ticket)

Manda la letra de la firma nº28 (SCRUM-1656 c.23106, la de SCRUM-1897b): «botón en la cabecera junto a
«Archivar»». Por estado: si la ley (`patronDetalleAcciones.js`: una primaria, dos secundarias) deja sitio, la
TABLA pasa a `secundaria`; si no, la PANTALLA lo pone en el «⋯» de la casa (el patrón de SCRUM-1917b) y la tabla
se queda `overflow`. La confirmación en línea (`data-eliminar`) no cambia.

## Por estado (secundarias de la tabla antes del cambio)

| Estado | Secundarias | Hueco | «Eliminar» |
|---|---|---|---|
| draft | Descargar PDF, Editar líneas | no | `overflow` → «⋯» de la cabecera |
| pending_approval | Descargar PDF, Editar líneas | no | `overflow` → «⋯» |
| sent | Descargar PDF, Enviar por WhatsApp | no | `overflow` → «⋯» |
| accepted | — | — | `oculta` (no se borra lo aceptado; sin cambio) |
| rejected | Descargar PDF | **sí** | tabla → `secundaria`, botón en la fila |
| expired | Descargar PDF, Enviar por WhatsApp | no | `overflow` → «⋯» |

## Qué cambia

| Pieza | Antes | Ahora |
|---|---|---|
| `btnEliminar.rejected` (`quoteActionsRegistry.js`) | `overflow` | `secundaria` |
| «Eliminar» en la ficha (`quotesDetailView.js`) | botón visible en los cinco estados | donde diga la tabla: «⋯» en cuatro, botón en `rejected` |
| El «⋯» de la cabecera | uno propio de «Archivar» (1917b) | UNO compartido por «Archivar» y «Eliminar» (`pintarMasAcciones`): con los dos en `overflow`, dos «⋯» habrían sido dos menús para lo mismo |
| Tras un 409/404 del borrado | `eliminarBtn.remove()` | `quitarEliminar()`: lo quita de la fila y rehace el «⋯» (que fija sus ítems al crearse; sin rehacerlo, el ítem volvía a salir al reabrir) |

Falla cerrado como 1917b: sin `overflowMenu`, lo que va al «⋯» no se ofrece.

## Rojo primero

Con los tests nuevos y la ficha de 1917b, `scrum1897b` cae 3: ① (la tabla en `rejected`), el caso nuevo TABLA =
PANTALLA («draft/pending_approval/sent/rejected/expired: tabla overflow; pantalla 1 visible(s), 0 en el «⋯»») y el
② nuevo (mismo «⋯»). Con el cambio: `scrum1897b` + `scrum984` + `scrum1273` + `scrum421` → 69/69.

Mutaciones (catálogos de `scrum1897b` y `scrum1273`): 11 aplicadas, 11 tumban el caso que nombran; base sin mutar
en verde. Cambian dos entradas porque cambió el código que fijaban (`eliminarBtn.remove();` → `quitarEliminar();`;
`archivarBtn = window.overflowMenu([boton]);` → `enMasAcciones.archivar = boton;`) y entran dos nuevas (Eliminar
visible pese a `overflow`; Eliminar en un «⋯» propio).

## Lo que NO se ha hecho

- yaqu.app: sin verificar; se mira tras el merge (regla 42), con un borrador y un rechazado de la cuenta +qa.
