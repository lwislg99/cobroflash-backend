# SCRUM-1595 · el listado de facturas que se descarga dice el cliente que lleva la factura

**Medido contra:** `origin/main` = `1223511b4719bef0e345ec744604ab5d352cf972` · 2026-12-24T02:12:38Z

A9: sin fallo que generalice — el dato congelado ya existía y ya había un lector único; solo faltaba usarlo.
Mutaciones: catálogo → `tests/scrum1595-facturas-csv-con-el-cliente-congelado.test.mjs`

**Decisión del fundador** (SCRUM-1656 c.24552, 2026-12-24T01:05:10Z: «todo lo que recomiendes tu»): levanta el STOP de
este ticket SOLO para `exports/invoices.csv`.

**Qué cambia:** en `GET /admin/exports/invoices.csv`, la columna «Cliente» sale de `clienteDelDocumento`, el lector único
de SCRUM-729: el nombre congelado al emitir. Antes salía el de la ficha de hoy.

**Las facturas antiguas:** si se emitieron antes de que se congelara el cliente, no guardan nombre, y sale el de la ficha
actual, igual que hasta hoy. No se ha contado cuántas hay.

**Qué NO cambia, y conviene saberlo:**

- El `facturas.csv` que va DENTRO de `datos.zip` sigue con el nombre de la ficha de hoy. Sale del mismo constructor, pero
  `datos.zip` cuenta como export fiscal (SCRUM-221) y la decisión nombra solo el listado suelto. Consecuencia: si se
  corrige una ficha después de facturar, los dos ficheros pueden no coincidir en ese nombre. Igualarlos es pasar la misma
  opción en `construirCsvsDelPaquete`, cuando se decida.
- «Email cliente» sigue siendo el de la ficha: la decisión habla del nombre.

**Siguen abiertos los otros lectores del ticket:** el PDF del albarán (pendiente de decisión). El listado y la ficha de
albarán y el buscador se separaron a SCRUM-1650 y aquí no se tocan. El sobre de la firma no es deuda: está decidido en
SCRUM-1576 c.20454.

| aceptación | dónde se ve |
|---|---|
| sale el nombre congelado | `tests/scrum1595-facturas-csv-con-el-cliente-congelado.test.mjs`, por la ruta real |
| una factura antigua saca el de la ficha | el mismo test |
| ninguna otra columna se mueve | el mismo test |

**No medido:** en yaqu.app. No lo he intentado.
