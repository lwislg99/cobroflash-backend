# SCRUM-2037 · Importador de clientes: títulos raros y alguno vacío

**Medido contra:** `origin/main` = `aa79f44bfc0580724fd4cf682d8c597c364132b8` · 2026-12-23T05:51:22Z (hora de GitHub). S1.

## Lo que había

Los CSV literales del ticket (A-D) **ya entraban** en `main`: `col1` es un título genérico desde SCRUM-1956s
(`7948eb6ce`). Pero con otro título cualquiera (`yy` en vez de `col1`) las cuatro variantes seguían fallando igual que
en el ticket: sin fila de títulos, solo una columna reconocida, 0 clientes.

La causa, medida: `cabeceraQueRotula` (SCRUM-1956m) exige que la fila tenga algo escrito encima de TODAS las columnas de
datos, y en el ticket el título del NIF (o el del correo) está vacío. Sin fila de títulos, esa fila cuenta como un
cliente y rompe el «todo el contenido a favor» de cada columna.

## Lo que cambia (`importadorClientes/motor.ts`)

1. **`titulaElNombre`**: un título vacío se perdona si la fila titula la columna del nombre («NOM.», «Nombre») con un
   texto que no se repite debajo. Solo el nombre: «Local» o «Pro» abrevian una localidad o una provincia, pero también
   pueden ser el valor de un cliente.
2. **`filaDudosa`**: si no hay forma de saber si la primera fila son títulos («yy;xx;;zz»), la fila se queda a la vista,
   pero las columnas las decide lo que hay debajo, con TODO el contenido a favor y dos celdas o más. Compiten entre sí
   como las de SCRUM-1956e. Si la fila trae un dato, es un cliente y no se le perdona nada.

El motor sigue sin adivinar nombres. Ni textos ni estados nuevos.

## Medida (los CSV del ticket con `yy` en vez de `col1`)

| variante | antes | después |
|---|---|---|
| A, B | sin fila de títulos · solo NIF · 0 clientes | fila 1 · nombre, correo, teléfono y NIF · 5 clientes |
| C | sin fila de títulos · solo correo · 0 clientes | teléfono, NIF y correo; el nombre lo elige la persona |
| D | sin fila de títulos · solo NIF · 0 clientes | fila 1 · las cuatro columnas · 5 clientes |
| control (dos títulos del diccionario) | 5 clientes | igual |

En C sigue saliendo «importar 0» hasta que la persona elige la columna del nombre: es a propósito. La fila dudosa no
entra como cliente, porque sin teléfono ni correo se rechaza, a la vista.

Prueba: `tests/scrum2037-titulos-raros-con-un-hueco.test.mjs`, con sus mutaciones declaradas.

Mutaciones: catálogo (6, declaradas en el propio test; las 6 caen).

A9: sin fallo que generalice — el ticket describía un fallo ya tapado por casualidad («col1» es un título genérico); se vio cambiando esa palabra por otra antes de darlo por hecho.
