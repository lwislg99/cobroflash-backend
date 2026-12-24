# «¿Le has retenido IRPF?», en el modal del gasto

**Aprobado por el fundador** el 12-nov-2026 — descripción de SCRUM-1721 (firma transcrita, sin comentario propio).

La firma está en la descripción del ticket, bajo «Textos FIRMADOS por el fundador (copiar byte a byte)».
La transcribe el orquestador del equipo de Javier; no hay comentario de Jira del propio fundador, y se dice.

## Los textos, literales

En `public/dashboard/js/expensesView.js`, la pregunta y el rótulo del importe:

> ¿Le has retenido IRPF?

> Importe retenido (€)

Las opciones con porcentaje salen de `src/modules/expenses/domain/retencionPracticadaEntrada.ts` y llegan
al panel por `/admin/me`; la pantalla no escribe ninguna:

> Sí, 15 %

> Sí, 7 %

> Sí, 19 % (alquiler)

## Lo demás

- «No» también está firmado en esa descripción. «—» es el mismo de partida que ya lleva «Tipo de IVA».
- El aviso de un importe no válido tiene firma delegada y ficha propia.
- Los textos de la pantalla del borrador 111/115 (pieza ⑧) no están en esta ficha: no se pintan todavía.
