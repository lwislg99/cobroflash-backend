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

## SCRUM-1595e · S1 · el `facturas.csv` de `datos.zip` también dice el cliente que lleva la factura

**Medido contra:** `origin/main` = `9b1049f5e81827f6579cecde51f464c23f521981` · 2026-12-24T13:59:57Z (hora de GitHub).

A9: sin fallo que generalice — es el otro lector del mismo constructor, que esperaba permiso.

Mutaciones: catálogo → `tests/scrum1595e-facturas-del-zip-con-el-cliente-congelado.test.mjs`

**Permiso.** Luis, en la ventana del orquestador, 2026-12-24T12:34:01Z (uuid 06b71c42-a8b8-41cf-b4e9-d72d85ca0d5f, SCRUM-1656
c.24898): «sí, sube los cuatro arreglos pequeños de facturas y cambia esas pruebas: mensajes al anular y rectificar, nombre del
cliente en la copia de datos, por qué no entra un presupuesto, y los botones de la rectificada». Aquí, la segunda parte.

**Qué cambia.** `construirCsvsDelPaquete` pide las facturas con la misma opción que `invoices.csv`. En la columna «Cliente» sale
el nombre congelado al emitir; si la factura es antigua y no lo guarda, el de la ficha. Los dos ficheros vuelven a coincidir.

**Qué no cambia.** Columnas, orden, filas y «Email cliente», que sigue saliendo de la ficha. Los demás CSV del paquete, tampoco.
`cobros.csv` y `trabajos.csv` siguen con el nombre de la ficha de hoy: el mismo cliente puede salir con dos nombres en la copia.

**Quién lee ese fichero.** Ningún código de `src/` lo vuelve a leer: los importadores son de clientes y de catálogo.

**Una prueba queda con el título viejo.** «el paquete datos.zip no entra en la decisión…», en
`tests/scrum1595-facturas-csv-con-el-cliente-congelado.test.mjs`, sigue en verde porque mira `buildFacturas` sin la opción, no el
paquete. No se ha tocado: el permiso no la nombra.

| aceptación | dónde se ve |
|---|---|
| El facturas.csv del ZIP lleva el nombre congelado | `tests/scrum1595e-facturas-del-zip-con-el-cliente-congelado.test.mjs`, caso 1 |
| Una factura antigua saca el de la ficha | la misma prueba, caso 2 |
| Ni columnas, ni orden, ni los demás ficheros cambian | la misma prueba, caso 3 |
| Es igual que el listado suelto | la misma prueba, caso 4 |
| Visto en yaqu.app | NO HECHO → S3, al servirse |

## SCRUM-1595f · el `facturas.csv` de dentro de `datos.zip`, descargado y leído

**Medido contra:** `origin/main` = `110813a9176a1cc8ab0f78aa54b92a39d3a7e506` · 2026-12-24T18:01:07Z

A9: sin fallo que generalice — es una comprobación, sin código.

En local, sobre `e3571ee53`: la ruta `GET /admin/exports/datos.zip` de verdad, con su sesión, contra un Postgres desechable. Dos facturas
sembradas como fila, sin sellar ni enviar nada; después se cambia el nombre del cliente. La base se borró al acabar.

| aceptación | dónde se ve |
|---|---|
| El CSV del ZIP lleva el nombre que tenía al hacer la factura | F269901 dice «Bar Antes SL», con la ficha ya en «Bar Después SL» |
| Una factura antigua, sin nombre guardado, saca el de la ficha | F269902 dice «Bar Después SL» |
| Coincide con el listado suelto | `invoices.csv` y `csv/facturas.csv`, idénticos byte a byte |

**NO mirado:** yaqu.app, ni los PDF del paquete: al no estar selladas, esas facturas no dan PDF y el ZIP se declara incompleto.
