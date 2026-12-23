# SCRUM-2029 · S4 · Sin nadie marcado, «Responsable» dice «Sin asignar» (parte b)

**Medido contra:** `origin/main` = `1679e1d7add815ad196e114f395f147b54bb6505` · 2026-12-23T13:49:44Z (hora de GitHub).

A9: sin fallo que generalice — el defecto de paso (la casilla que no se deshacía) queda sujeto por el test de este tramo.

**Skill UI:** cargada

**El defecto, hoy.** En un presupuesto sin asignar, bajo «Responsable» salía «Operario QA». Era una casilla SIN marcar, y nada decía que la respuesta era «nadie».

**Qué entra.** «Sin asignar» (firmado, c.24152) encima de la lista mientras no haya ninguna casilla marcada. Aparece y se quita al marcar. Vale para el presupuesto y la factura: es la misma pieza. Es lo mínimo, porque SCRUM-2154 rediseña esas fichas.

**De paso, en la misma función.** Si el guardado fallaba, la casilla se quedaba marcada aunque nada se hubiera guardado: el código leía «lo de antes» cuando el navegador ya la había cambiado. Ahora vuelve a su sitio, y el texto con ella.

**Qué no cambia.** Lo que se manda al guardar, y quién puede ver o editar.

**Un caso sin medir.** Si el único asignado está dado de baja, no sale en la lista y ninguna casilla está marcada: se leería «Sin asignar».

Mutaciones: catálogo → tests/scrum2029-sin-asignar-en-el-documento.test.mjs

| aceptación (literal) | dónde se ve |
|---|---|
| b) En presupuesto y factura, sin ninguna casilla marcada, «Sin asignar» encima de la lista | `tests/scrum2029-sin-asignar-en-el-documento.test.mjs` |
| No cambia quién puede ver o editar | el mismo test, caso 2 (el cuerpo que se guarda) |
| a) La columna RESPONSABLE del trabajo dice los asignados, o «Sin asignar» | NO HECHO → S4, cuando entre #3789 |
