# SCRUM-2027 · El buscador del panel encuentra trabajos, partes, gastos, conceptos y teléfonos

## SCRUM-2027 · S1 · rama `scrum-2027-buscador-trabajos-partes-gastos`

**Medido contra:** `origin/main` = `c3488b3da5bcbd266fcff09e5bcc029534f64f94` · 2026-12-23T05:39:37Z

**Skill UI:** cargada

A9: sin fallo que generalice — era una función que faltaba. El recorte del Técnico, que es lo que podía salir mal, lo miden la prueba con base y sus mutaciones.

Mutaciones: catálogo → `tests/scrum2027-el-buscador-encuentra-trabajos-partes-gastos-y-telefono.test.mjs`

Mutaciones: catálogo → `tests/scrum2027b-el-desplegable-pinta-trabajos-partes-y-gastos.test.mjs`

### Qué pasaba

`GET /admin/search` solo miraba clientes, presupuestos y facturas. Y el teléfono sí se buscaba, pero solo en la columna `phone`: el móvil
vive en `mobile`, y escrito con espacios o con el +34 tampoco casaba.

### Qué cambia

| se busca | por |
|---|---|
| cliente | además, móvil, teléfono con o sin separadores y con o sin 34, y la referencia interna |
| presupuesto | además, el texto de sus líneas y de sus opciones |
| trabajo | nombre, «Qué hay que hacer», dirección, su cliente, o el concepto del presupuesto que lo abrió |
| parte | número entero o corto (PT-020), obra, referencia, su cliente o el texto de una línea |
| gasto | concepto, proveedor o número de su factura |

- La lista de Clientes (`listCustomers`) tenía el mismo hueco con el móvil y usa la misma pieza, `porTelefono`.
- Los conceptos viven en JSON y Prisma no busca texto dentro de una lista. Los de los presupuestos van con SQL parametrizado y el negocio
  dentro. Los de los partes, con consultas de Prisma por tandas de 500 y el filtro en código: SCRUM-1488 rechaza el SQL en crudo sobre su
  tabla, también para leer. Se mira solo el texto de la línea; buscar una cifra no delata un precio.
- Medido el 23-dic en un Postgres 127.0.0.1 desechable: el SQL y el código dan los mismos ids en el mismo orden (30 búsquedas, 12.000
  partes en un negocio y 50 en otro). Coste por búsqueda: 0,2-0,4 s con 12.000 partes (el SQL, 0,03 s) y 1-3 ms con 50. En una base con
  idioma «C» el SQL no encuentra «BAÑERA» buscando «bañera», porque su `lower()` no baja la Ñ; el código sí. Presupuestos sigue con SQL.
- **Quién ve qué:** el Técnico encuentra solo lo de sus obras. Trabajos y partes, con `whereSuyoElTrabajo`; gastos, con
  `whereGastosVisibles`, nueva y con la misma unión que `puedeVerElGasto`. Las notas del trabajo ni se buscan ni viajan (SCRUM-1662).
- En pantalla, tres grupos con los rótulos firmados (SCRUM-2027 c.24004). La ficha del gasto es del jefe: al operario la fila le abre el
  trabajo.
- Las filas de presupuesto y factura salen de una sola pieza, así que los trinquetes de SCRUM-1773 (562 → 557) y SCRUM-1866 (19 → 14 en
  ese fichero) bajan y se recongelan.
- Los dobles de scrum1483, scrum1489 y scrum1650 conocen las consultas nuevas. Lo que afirman no se afloja: la del admin enumera ahora
  las siete consultas.

### Lo que no hace

- Un «_» o un «%» tecleados siguen siendo comodines en los `contains` de Prisma (nombres, números): ya pasaba y no se toca.
- El trabajo no se encuentra por el concepto de un presupuesto **adicional**; el presupuesto sí.

### Aceptación → dónde se ve

| aceptación | dónde se ve |
|---|---|
| todo lo que la tabla del ticket daba «Sin resultados» se encuentra | `scrum2027-…`, caso con base: Postgres real y la app por HTTP |
| el Técnico, solo lo suyo; otro negocio, nada | el mismo caso, en los seis grupos |
| el desplegable lo pinta y cada fila abre su sitio | `scrum2027b-…` |
| en yaqu.app, con la cuenta +qa | QA tras el despliegue (en el comentario de Jira) |

Rojo primero: con la ruta de `main`, «el admin busca «bañera» y no encuentra sus quotes».
