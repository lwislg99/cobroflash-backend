# SCRUM-2156 · S4 · Un filtro sin resultados no es una cuenta vacía

**Medido contra:** `origin/main` = `1679e1d7add815ad196e114f395f147b54bb6505` · 2026-12-23T14:07:13Z (hora de GitHub).

A9: sin fallo que generalice — el defecto era de una sola lista; las otras ya distinguían el filtro.

**Skill UI:** cargada

**El defecto, hoy.** En Presupuestos (`public/dashboard/js/quotesListView.js`), con la cuenta llena y un filtro que no encuentra nada, la lista ofrecía «Crear mi primer presupuesto». La misma invitación salía cuando la lista no se podía leer.

**Qué entra.** Con una búsqueda, un estado o una fecha puestos y nada que enseñar, la lista lo dice y ofrece «Quitar los filtros», que los suelta todos y vuelve a pedir la lista. «Archivados» con una búsqueda encima, igual. Si la lista no se puede leer, queda solo el aviso de error.

**Textos.** Ninguno nuevo: «Nada con estos filtros» y «Prueba con otra búsqueda o limpia los filtros.» son los de Facturas; «Quitar los filtros», el de Gastos.

**Qué no cambia.** Sin ningún presupuesto sigue la invitación, también con un filtro puesto. «No tienes presupuestos archivados.» sigue igual.

**Las otras listas, leídas en el código:** Facturas, Trabajos, Clientes, Albaranes y Cobros ya distinguen el filtro del vacío. Partes no tiene lista con filtros: solo la cola de oficina. De todas ellas, ninguna trae botón para quitar los filtros; no se añade aquí.

**Queda sin cubrir.** Una cuenta con todos sus presupuestos archivados sigue viendo la invitación al entrar: la pantalla no sabe que hay archivados sin preguntarlo aparte.

**No visto en un navegador real:** medido montando la pantalla en el banco de vistas.

Mutaciones: catálogo → tests/scrum2156-filtro-sin-resultados.test.mjs

| aceptación (literal) | dónde se ve |
|---|---|
| Con presupuestos en la cuenta y un filtro o búsqueda sin resultados, la lista dice que no hay resultados para ese filtro y deja quitarlo. | `tests/scrum2156-filtro-sin-resultados.test.mjs`, casos 1 y 2 |
| Sin ningún presupuesto en la cuenta sigue saliendo «Crear mi primer presupuesto». | el mismo test, caso 3 |
| Mirar si Facturas, Trabajos, Partes y Clientes hacen lo mismo, y decirlo aquí. | el párrafo «Las otras listas» de arriba, y el comentario de Jira |
| Test que cae con la pantalla de hoy y pasa con el arreglo. | el mismo test: con `main`, 4 de 5 en rojo; con el arreglo, 5 de 5 |
