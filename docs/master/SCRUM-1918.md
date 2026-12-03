# SCRUM-1918 · El gasto pinta «—» en la ficha del trabajo (S2)

**Medido contra:** `origin/main` = `09107f55bc22a56655c59fe30849b444c023f292` · 2026-12-03T13:12:39Z (Date de GitHub)

Versión: Hotfix del piloto (SCRUM-1893)

**Skill UI:** no cargada · el cambio es de una línea: qué campo lee la fila (`concept`). No hay estilo, texto ni componente nuevo. La omisión se cuenta igual: la skill se cargó después, para SCRUM-1896, y no antes de tocar `public/` aquí. El check obligatorio lo cazó (SCRUM-1340 / SCRUM-976 ④).

A9: comprobación → `tests/scrum1918-concepto-del-gasto.test.mjs`

Puesto S2, encargo del orquestador (pieza ① del hotfix). Rama `scrum-1918-concepto-del-gasto`.

## Qué había

La sección de gastos de la ficha del trabajo (`public/dashboard/js/jobDetailView.js`, SCRUM-370) pide `GET /admin/jobs/:id/gastos`. Esa ruta responde con `listExpenses`, cuyo `select` (`CAMPOS_DE_LA_LISTA` en `src/modules/expenses/domain/expenses.service.ts`) devuelve el concepto como **`concept`**. La vista leía `g.description || g.concepto || '—'`. Ninguno de esos dos nombres llega en la respuesta, así que cada gasto salía con «—» en vez del concepto que había tecleado el profesional.

## Lo que se hizo

- `jobDetailView.js`: la fila lee `g.concept` primero (`g.concept || g.description || g.concepto || '—'`). El servicio no se toca. Sin texto nuevo: «—» ya existía.
- `tests/scrum1918-concepto-del-gasto.test.mjs`: lee por AST las claves REALES de `CAMPOS_DE_LA_LISTA` y monta con ellas la fila del banco, así que no hay un dato inventado. Comprueba que la ficha montada pinta el concepto y que un concepto vacío sigue saliendo «—».

## Medido

- **Rojo antes de la cura**, con el código de `main`: 1 de 3 en rojo, `el concepto real no se pinta: sale «—»`.
- **Verde con la cura:** el nuevo test y todos los que montan `renderJobDetailView`, **58 ficheros · 501 tests · 501 pass · 0 fail · 0 skipped**.
- `dist` sale del `tsc` del árbol. Da 6 errores de tipos, todos de `Customer.numero` / `Merchant.nextCustomerNumber`, porque el cliente de Prisma COMPARTIDO va por detrás del esquema. Es ajeno a este cambio y se ha avisado al orquestador.

## Lo que queda

- Comprobarlo en yaqu.app después del merge: ficha de un trabajo con un gasto → la fila enseña su concepto.
