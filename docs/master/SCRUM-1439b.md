# SCRUM-1439b · S2 · El presupuesto rápido enseña base, IVA y total, y la página del cliente suma (con SCRUM-1433)

**Medido contra:** `origin/main` = `11492e608a215911d864d5948315fc12938129c3` · 2026-12-23T15:51Z (hora de GitHub).

A9: sin fallo que generalice — la primera versión de la prueba no llevaba un importe de medio céntimo y salió verde; el descuadre se vio en las capturas y ya está en la prueba.

Mutaciones: catálogo → `tests/scrum1439-iva-en-el-presupuesto-rapido.test.mjs` (4 en `MUTACIONES_QUE_ME_TUMBAN`, las 4 caen).

**Skill UI:** cargada

**Decisión del fundador:** «100 más IVA» (SCRUM-1439 c.24221).

**Qué entra.**
- El presupuesto rápido lleva un selector «IVA (%)», uno para todo el presupuesto, puesto al 21. Es el de `tiposDeIva.js`, con su lista y su aviso al 10 %.
- «Un precio» enseña base, IVA y total. «3 opciones» enseña la cuenta debajo de cada precio.
- La cuenta la hace `quoteDescuentos.totalesConDescuento`, la del editor completo, sobre las mismas líneas que se envían. Antes, una línea con precio y sin concepto sumaba en pantalla y no se enviaba.
- `tax` viaja en fracción (0,21).
- SCRUM-1433: la tarjeta de cada opción pone «Base imponible» e «IVA» encima del total, con la misma función que la página sin opciones. Con descuento de línea también suma.

**El céntimo.** 1.850,50 € al 21 % son 388,605 € de IVA. La página decía 388,60 y el total guardado es 2.239,11, así que no sumaba. Medido con cantidad 1, de 1,00 a 3.000,00 €: 1.016 de 299.901 importes al 21 %, 1.027 al 10 %, 0 al 4 %. Ya pasaba en el presupuesto normal. Ahora, con un solo tipo de IVA, la página pone ese céntimo en la cuota.

**Qué NO se toca y queda abierto.** `calcVatBreakdown`, el PDF y la factura siguen igual. En esos mismos importes el pie del PDF dice 388,60 y las líneas de la factura suman 2.239,10, un céntimo menos que lo aceptado. Es la convención de redondeo (SCRUM-624) y es camino de emisión.

**Los guardados al 0 %** no se tocan ni se recalculan: su página no lleva desglose.

**Capturas.** `npm run build && node scripts/capturas-1439-rapido-con-iva.mjs <carpeta>`: el modal en los dos modos y la página del cliente, a 390 y 1280.

| aceptación (literal) | dónde se ve |
|---|---|
| Antes de enviar se ve base, IVA y total | `tests/scrum1439-iva-en-el-presupuesto-rapido.test.mjs` |
| Los dos modos, «Un precio» y «3 opciones» | el mismo test |
| `tax` viaja como fracción (0,21) | el mismo test |
| En cada tarjeta, lo que se lee encima del total suma el total (SCRUM-1433) | el mismo test |
| Con IVA 0 y sin descuento la tarjeta sale como hoy (SCRUM-1433) | el mismo test |
| Visto en yaqu.app con un presupuesto de opciones real (SCRUM-1433) | NO HECHO → QA, cuando esté en `main` |
