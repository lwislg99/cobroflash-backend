# El rastro del gasto añadido desde el parte · SCRUM-1994

**Aprobado por el orquestador por delegación del fundador** el 2026-12-09 — SCRUM-1656 comentario 23294.

**Firmado por el orquestador** el 9-dic-2026 con la delegación general de firma del fundador
(**SCRUM-1656**, registrado en c.23294; la delegación en c.21978). Lo propuso la sesión que lo aplica (S2),
con el literal exacto, antes de empujar. Lo escribe aquí esa sesión: es quien lo aplicó contando que se
firmó, no la firma.

Se pinta en `public/dashboard/js/parteDetailView.js` (botón `data-parte-gasto-resumen`, junto a «+ Gasto»)
con los textos de `TEXTOS_GASTOS_EN_EL_PARTE` (`public/dashboard/js/gastosDelTrabajo.js`). Lleva a la
pestaña «Gastos» del trabajo.

## Textos aprobados, literales

> {1 gasto | N gastos} en este trabajo

Al operario. «1 gasto» / «N gastos» son los de la línea de la ficha (`resumenDeGastos`, SCRUM-917); lo
nuevo es « en este trabajo».

> {1 gasto | N gastos} en este trabajo · {importe}

A quien ve la economía (`puedeVerEconomia`). Ej.: «3 gastos en este trabajo · 142,10 €».

Con 0 gastos, o si la carga falla, no se pinta nada.

## Reutilizados (no estrenan microcopy)

- «✓ Gasto añadido a este trabajo.» — el toast que ya lanzaban los dos modales al guardar.
- «+ Gasto» — firmado nº35 (SCRUM-1656 c.23140).
