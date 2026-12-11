# «Presupuesto del trabajo»: elegir partes y gastos del trabajo y abrir el presupuesto

**Aprobado por el orquestador por delegación del fundador** el 9-dic-2026 — SCRUM-1656 comentario 23278,
sobre la lista literal que mandó S1 para la Fase 1 de SCRUM-1980 (rótulos R de DISEÑO-1980.md §6). Una
sola enmienda del orquestador: R23 cambia «por facturar» por «para el presupuesto» (en una pantalla de
presupuesto, «por facturar» confundía). Todo lo demás, literal.

## Textos aprobados, literales

| # | Dónde | Texto |
|---|---|---|
| R2 | Botón en el «⋯» de la ficha del trabajo (solo admin) | Presupuesto del trabajo |
| R4 | Título de la pantalla de selección | ¿Qué entra en el presupuesto? |
| R5 | Cabeceras de las dos listas | Partes · Gastos |
| R6 | Marcar todo, por lista | Todos |
| R7 | Motivo de un parte que no se elige | Sin firmar |
| R8 | Motivo (enlaza a la factura) | Facturado en {número} |
| R9 | Motivo (enlaza al albarán) | En el albarán {número} |
| R10 | Motivo | Sin precios |
| R11 | Motivo | Otro cliente |
| R14 | Referencia junto al precio del gasto | coste {importe} |
| R15 | Pie (una pieza «IVA» por tipo) | Base {importe} · IVA {tipo} % {importe} · Total {importe} |
| R16 | Aviso arriba (no bloquea) | Este trabajo ya tiene {importe} facturados. |
| R17 | Primaria | Abrir presupuesto |
| R23 | Nada que elegir | Este trabajo no tiene partes firmados ni gastos para el presupuesto. |

## Reutilizados (ya firmados; no se reescriben)

«Poner precios» (SCRUM-1899) · «✓ en el presupuesto {N}», «Precio al cliente», «(ticket)» y «pon un precio»
(SCRUM-1898b, `TEXTOS_GASTOS_DEL_TRABAJO`) · «Cerrar» (aria-label de la ×) · «Cargando trabajo…» y «No pudimos
cargar el trabajo.» (`jobDetailView.js`).

## Dónde se pinta

- `public/dashboard/js/presupuestoDelTrabajo.js` (`TEXTOS_PRESUPUESTO_DEL_TRABAJO`), y R2 en el «⋯» de
  `jobDetailView.js` (`btnPresupuestoDelTrabajo` en `jobActionsRegistry.js`).
- Al «⋯» y no a secundaria: las dos secundarias de la ley (`JOB_PATRON_LEY`) ya estaban ocupadas; el
  orquestador lo dio por bueno en el mismo comentario.
- No sale en ningún documento del cliente: es una pantalla del panel.
- Lo fija `tests/scrum1980-presupuesto-del-trabajo-front.test.mjs`.
