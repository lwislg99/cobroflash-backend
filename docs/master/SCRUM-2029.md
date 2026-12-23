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
