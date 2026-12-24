# SCRUM-1438 · El IVA a la vista: cuatro sitios que decían algo sobre el IVA sin apellido

## SCRUM-1438b · «Sobre la base» en todo el informe del año (24-dic-2026, ayudante del orquestador)

**Medido contra:** `origin/main` = `0695d9ccf21c7857b1563c1866c7150376898d0a` · 2026-12-24T18:35:16Z (`gh api -i zen`)
**Fecha:** 24-dic-2026
**Rama:** `scrum-1438b-iva-a-la-vista-en-informes`
**Skill UI:** cargada (leído `yaqu-premium-ui` antes de tocar la pantalla. Sin componente, color ni clase nuevos.)

A9: sin fallo que generalice — el selector de SCRUM-1134 se construyó solo para las tres tarjetas; ahora manda en todo el bloque del año.

### Las cuatro caras, hoy

| cara | estado | dónde se ve |
|---|---|---|
| 1 · presupuesto rápido al 0 % | hecha antes | SCRUM-1439; no se ha vuelto a medir aquí |
| 2 · Informes, «Sobre la base» | **arreglada aquí** | `tests/scrum1438-informes-sobre-la-base.test.mjs` |
| 3 · vista previa del presupuesto | hecha antes | SCRUM-2033 (rótulo «Total · IVA incluido») y SCRUM-2160 (con apartados, importe sin IVA). Vuelta a medir con 3 × 37,19 € al 21 %: «Total · IVA incluido» 135,00 €; con apartados, «Importe» 111,57 € = «Base imponible» 111,57 € |
| 4 · «Beneficio» de Inicio y de la ficha del cliente | **viva** | con 121,00 € cobrados y 60,50 € de gasto, `getHomeMetrics` y `GET /admin/customers/:id/detail` dan 60,50 €, sin decir que llevan IVA. Falta un texto firmado |

### La cara 2

Con «Sobre la base» cambiaban las tarjetas, y el gráfico, su leyenda, la tabla mensual, «TOTAL año» y el desglose por
empleado seguían con IVA. Ahora:

- `GET /admin/reports/pl` añade `revenueBase`, `expensesBase` y `profitBase` a cada mes y a cada empleado, con la misma
  función y las mismas listas que ya daban la del año. Solo añade: lo que ya mandaba no cambia.
- `reportsView.js`: el selector repinta gráfico, leyenda y las dos tablas. Las cabeceras usan los tres nombres de las
  tarjetas de esa misma pantalla. Al cambiar se conserva a quién se había quitado de la suma.
- El desglose por empleado no estaba en el ticket: sin él quedaban dos «TOTAL» del mismo año con cifras distintas.
- Si faltara la base por mes o por empleado, gráfico y tablas se quedan con IVA y con sus nombres de siempre.

**Mirado en navegador local** (banco de SCRUM-1637, datos inventados, 390 · 768 · 1280): con «Con IVA», 0 píxeles
distintos frente a `main`; con «Sobre la base», cambian las cifras y los nombres.

Mutaciones: catálogo → `tests/scrum1438-informes-sobre-la-base.test.mjs`

### Lo que queda

- Cara 4: el texto que diga que ese beneficio es con IVA, en Inicio (S2) y en la ficha del cliente (J2).
- Los nombres «(base)» en las cabeceras se toman de las tarjetas; no consta una firma suya en `docs/microcopy/`.
- No visto en yaqu.app.
