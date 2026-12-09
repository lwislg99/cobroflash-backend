# Ficha del albarán: qué es, y por qué «Emitir»

Tres literales, por la delegación general (SCRUM-1656, comentario 21978):

**Aprobado por el orquestador por delegación del fundador** el 9-dic-2026 — SCRUM-1656 comentario 23279.

**Aplicado en el mismo acto** (regla 30). Tickets: SCRUM-1983 (L1, L2) y SCRUM-1991 (el botón en borrador).

## Textos aprobados, literales (claves en `public/dashboard/js/albaranDetailView.js`)

| Rótulo | Clave | Texto | Dónde |
|---|---|---|---|
| L1 | `TEXTO_QUE_ES_EL_ALBARAN` | Este albarán recoge lo que se ha entregado o hecho en la obra. Cuando el cliente lo firma, queda constancia de la entrega. | ficha del albarán, bajo el número, en los tres estados |
| L2 | `TEXTO_POR_QUE_EMITIR` | Al emitirlo se fijan los datos del cliente y queda listo para firmar. Si el cliente está delante, «Firmar aquí mismo» hace las dos cosas de una vez. | ficha del albarán, bajo la barra, SÓLO en borrador; «Emitir» la nombra con `aria-describedby` |
| — | `ROTULOS_ALBARAN.btnFirmarAqui` | Firmar aquí mismo | ya existía (SCRUM-1215 c.17494) en `emitido`; c.23279 lo aprueba también como secundaria del BORRADOR |

## Lo que la firma decidió además, y por qué

- **Fuera el «se numera» del ticket.** El número existe desde la creación del albarán; lo que de verdad pasa
  al emitir es que se congelan los datos del cliente (`congelarCliente`, SCRUM-841). El texto no lo promete.
- **«Firmar aquí mismo» y no «Firmar» a secas:** distingue la firma en el móvil del profesional de la firma a
  distancia («Enviar para firmar»), que ya existe.
- **«Descargar PDF» del borrador pasa al «⋮»** por el tope de dos secundarias: el papel que se entrega es el
  emitido o el firmado, y en esos dos sigue a la vista.

## Lo que se pinta y NO es un texto nuevo

- El error de un albarán sin líneas al firmar desde el borrador: el de SCRUM-1673 (c.21707), leído de
  `errorDeEmitirSinLineas` (`albaranAccion.js`); no hay segunda copia.
- Los fallos de red al emitir dentro del pad: los de SCRUM-404/919 (`mensajeDeFalloAlFirmar`).
