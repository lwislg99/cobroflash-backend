# SCRUM-2138 · El globo «Facturas» del Técnico cuenta lo que enseña su lista (S1, 23-dic-2026)

**Medido contra:** `origin/main` = `76dfabbb6be312cff24add00de22ffe71ea2496e` · 2026-12-23T09:51:07Z
A9: comprobación → `tests/scrum2138-globo-de-facturas-por-rol.test.mjs`
Mutaciones: catálogo → `tests/scrum2138-globo-de-facturas-por-rol.test.mjs`

## El defecto

En yaqu.app (+qa, 23-dic, medido por S4), a un Técnico sin facturas suyas el globo «Facturas» del menú le decía 6 y la lista que abre salía vacía. El 6 eran las pendientes de todo el negocio: `getInicioOperario` contaba por comercio, y la lista (`GET /admin/invoices`) recorta por persona desde SCRUM-1397.

## Qué hay ahora

Decisión del orquestador con la delegación de SCRUM-1656 (c.21978): el globo cuenta lo mismo que la lista que abre, para ese rol.

- El recuento de facturas de `GET /admin/metrics/inicio` pide el recorte a la misma puerta que la lista, `whereFacturasVisibles`, y deja fuera los justificantes, como ella.
- El recorte es un parámetro sin valor por defecto: quien llame a la función tiene que decir de quién es la cifra.
- Al administrador no le cambia nada. Sus globos salen de `GET /admin/metrics/home`, que no está en este cambio.
- No hay texto nuevo, ni cambia la pantalla. Con 0 el globo se esconde, como cualquier otro a 0.
- Solo se lee: no toca emisión, cobro ni esquema.

## Rojo, pruebas y mutaciones

- La prueba pide las dos rutas reales sobre las mismas filas y compara el globo con la lista. Con el código de antes caían los tres casos del Técnico (el globo decía 7 con la lista vacía). Ahora pasan los 4.
- Las 3 mutaciones declaradas, una a una: cae el caso que nombra cada una.
- `tests/scrum1516c-frontera-en-el-obligatorio.test.mjs` tenía esta ruta declarada como deuda («el técnico ve el mismo recuento de facturas pendientes que el administrador»). Al pagarse, el propio test exige quitarla de la lista en este PR. Quitada: lo que exige no baja, sube.
- `tests/_censo-origen-factura.mjs` (SCRUM-289) clasifica el recuento nuevo como TRATADO: el presupuesto es solo uno de los caminos del recorte. Una factura suelta asignada al Técnico entra en la lista y en el globo; es la fila 2 de la prueba.

## Lo que no está hecho

- SCRUM-2140: el globo de **Presupuestos** del Técnico (`quotesAwaiting`) sigue contando los de todo el negocio, y su lista también está recortada (SCRUM-1403). Es el mismo defecto en otra cifra; esta decisión solo nombra las facturas.
- Falta medirlo en yaqu.app con el Técnico real y con el administrador después del despliegue: lo hace el orquestador.
