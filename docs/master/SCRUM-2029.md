# SCRUM-2029b · S4 · La columna RESPONSABLE del trabajo dice los asignados (parte a)

**Medido contra:** `origin/main` = `1679e1d7add815ad196e114f395f147b54bb6505` · 2026-12-23T13:59:22Z (hora de GitHub).

A9: sin fallo que generalice — mi prueba salió roja también con el arreglo porque el banco no suma el texto de los hijos; lo cazó la base sin mutar antes de contar las mutaciones.

**Skill UI:** cargada

**El defecto, hoy.** La columna decía quién creó el trabajo, y la línea «Quién lo ejecuta», en la misma pantalla, «Sin asignar».

**Qué entra.** La columna dice los asignados, o «Sin asignar» (firmado, c.24152), con la misma función que esa línea. La ficha deja de pedir los datos del negocio para esto.

**De paso, en el selector de esa misma pantalla.** Si el guardado fallaba, la casilla se quedaba marcada sin haberse guardado. Ahora vuelve a su sitio.

**Qué no cambia.** El dato de quién lo creó sigue llegando, y nadie gana ni pierde permisos.

**Negocio de una sola persona.** La columna dice «Sin asignar», como manda la firma; «Quién lo ejecuta» sigue diciendo «No tienes equipo».

Mutaciones: catálogo → tests/scrum2029b-responsable-del-trabajo.test.mjs

| aceptación (literal) | dónde se ve |
|---|---|
| a) La columna RESPONSABLE del trabajo dice los asignados, o «Sin asignar» | `tests/scrum2029b-responsable-del-trabajo.test.mjs`, casos 1 y 2 |
| Quién lo creó deja de verse ahí; el dato no se borra | el mismo test, caso 1; ningún fichero de `src/` cambia |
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
