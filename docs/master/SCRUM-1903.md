# SCRUM-1903 · al PILOTO-1 no le salía «Crear factura»: cotejo con INVOICING_ES_ENABLED activo

**Medido contra:** `origin/main` = `d5ae6d6b7b41e2c1afd8021b406adc72c32d9fee` · 2026-12-02T17:31:23Z

**Versión:** Hotfix del piloto (SCRUM-1893). Puesto: S2. Sin código: es un cotejo (método recibo, 0 escrituras).

A9: sin fallo que generalice — cotejo de lectura, sin cura propia; lo que faltaba (la fila) tiene su ticket y su comprobación en SCRUM-1908.

**Skill UI:** no aplica (sin cambios en `public/`). **Microcopy:** ninguna.

## Cómo se midió

Cuenta +qa en yaqu.app (merchant 46, con el flag activo), `scripts/qa/sesion-panel.mjs get` (solo GET). Las respuestas de producción, pintadas en las vistas REALES del panel (árbol = `origin/main` de arriba, que es lo desplegado) con el banco `tests/_banco-vistas.mjs`, aplicando `/admin/me` como lo hace `app.js:31/:52/:64`. El guion bloquea cualquier método que no sea GET.

`GET /admin/me` → `userRole=admin · documentoSuelto=factura · modoEmision=fiscal · motivoSinEmision=null`.

## Las puertas y lo que sale

| pantalla | puerta (fichero:línea) | con +qa |
|---|---|---|
| Lista de facturas | `appDocumentoSuelto !== 'no'` (`invoicesView.js:334`) | **SALE** «Nueva factura», activo |
| Ficha del presupuesto aceptado #5 (id 206, FULL_UPFRONT, 0 facturas) | `facturaFiscalDisponible()` = `modoEmision ∈ {fiscal, demo}` (`albaranAccion.js:66`, `quotesDetailView.js:1166`) | **SALE** «Generar factura (100%)», activo. Los otros 5 aceptados ya tienen su factura emitida («Factura ya generada»): el camino emite. |
| Detalle del parte valorado PT-2026-002 (#10) | `puedeFacturarse` (`parteDetailView.js:1105`): admin + `documentoSuelto==='factura'` + candados + `invoiceId===null` + `sinValorar===false` | **SALE** «+ Nueva factura» |
| Fila de PT-2026-002 en la ficha del trabajo 76 | la misma pieza, con `job.partes` de `GET /admin/jobs/:id` | **NO SALE** hoy: `["+ Nuevo parte","PT-2026-002","+ Nuevo presupuesto","PT-2026-001"]`. Con los campos que añade SCRUM-1908 (valores de `/admin/partes`): `[…,"+ Nuevo presupuesto","+ Nueva factura",…]`. |

## Veredicto

Con el flag activo, el camino de crear factura sale en las tres pantallas; **la única que lo oculta es la fila**, y su causa (el detalle del trabajo no mandaba los datos de la puerta) la cura **SCRUM-1908, PR #3538**. No hay otra condición que lo esconda: `puertaSerieDisponible:false` es solo la pregunta de numeración de Ajustes (`puertaSerie.js:99`), y `faltaNif` (`facturaPreEmision.js:66`) es la revisión del NIF del CLIENTE dentro del flujo de emisión, no una puerta de entrada.

**Lo que NO se midió:** el merchant del piloto (no hay sesión de solo lectura para él); se midió +qa, con el mismo flag. Sus puertas son las mismas cuatro de arriba y dependen solo de `/admin/me` y de los datos del parte/presupuesto.

Se cierra cuando 1908 esté en `main` y su r42 vea el botón en la fila (r42).
