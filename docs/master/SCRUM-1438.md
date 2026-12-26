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

## SCRUM-1438c · La cara 4: el beneficio con IVA lo dice (26-dic-2026, ayudante del orquestador)

**Medido contra:** `origin/main` = `4b1ce74f6a69bb4c48f676c04f9dbc3e71e8aa1d` · 2026-12-26T18:01:13Z (`gh api -i zen`)
**Fecha:** 26-dic-2026
**Rama:** `scrum-1438b-iva-a-la-vista-en-informes`
**Skill UI:** cargada (leído `yaqu-premium-ui` en el tramo anterior. Solo cambia texto: sin componente, color ni clase nuevos.)

A9: sin fallo que generalice — faltaba el apellido en dos tarjetas; la cifra era la que tenía que ser.

**La autorización.** El fundador, el 26-dic-2026 a las 17:59:58Z en la ventana del orquestador (uuid
`56947c28-bd33-4c64-9a83-fe90bea7dd66`): «sí, sube Informes con las tablas sobre la base y pon «con IVA» en los beneficios
de Inicio y de la ficha del cliente». La transcribe el orquestador en su encargo, que con ella levanta el «PARADO» del ticket
para este alcance. Ficha: `docs/microcopy/2026-12-26-SCRUM-1438-beneficio-con-iva.md`.

| qué | dónde se ve |
|---|---|
| Inicio: «ingresos − gastos, con IVA» | `tests/scrum1438-informes-sobre-la-base.test.mjs` ⑧, en positivo y en pérdida |
| Ficha del cliente: «con IVA» bajo «Beneficio», y en ninguna otra tarjeta | el mismo test, ⑨ |

La cifra no cambia: cobrado con IVA menos gastos con IVA. `customerDetailView.js` es de J2: se toca una línea, con aviso del
orquestador a su equipo.

**Mirado en navegador local** (datos inventados, 48.999,99 € cobrados, a 390 y 1280 px, en positivo y en pérdida): los dos
textos caben enteros en su tarjeta y la página no se desborda. En Inicio la tarjeta mide lo mismo que antes; en la ficha crece
22 px de alto, porque antes no llevaba nota.

**Al traer `main`** chocó `reportsView.js` con SCRUM-1762u (la tarjeta del resumen se esconde mientras carga). Se conservan
las dos cosas.

Mutaciones: catálogo → `tests/scrum1438-informes-sobre-la-base.test.mjs`

Con esto quedan hechas las cuatro caras. **No visto en yaqu.app.**
