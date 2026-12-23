# SCRUM-1582 · el Técnico no abre el adjunto de un compañero ni manda su presupuesto a la IA

**Medido contra:** `origin/main` = `55515815cf6d0249640fae2a5eb633e1e2adfc69` · 2026-12-23T06:35:04Z

A9: sin fallo que generalice — las dos puertas las describía el ticket y salieron rojas a la primera.
Mutaciones: catálogo → `tests/scrum1582-el-tecnico-y-el-adjunto-ajeno.test.mjs`

Dos rutas miraban el comercio y no la persona:

- `GET /admin/attachments/:id`: el Técnico abría lo de cualquiera cambiando el número de la dirección. Ahora, lo que
  cuelga de un albarán, un parte, un trabajo o un presupuesto solo le llega si es suyo (`esSuyoElTrabajo`,
  `puedeVerElPresupuesto`). Lo ajeno contesta el `not_found` de siempre.
- `POST /admin/ai/quote-message` con `quoteId`: pregunta a `puedeVerElPresupuesto` antes de leer; lo ajeno contesta
  `quote_not_found`, igual que un número que no existe, y nada viaja a la IA.

El alcance lo decidió el orquestador en el ticket (c.24017): el documento de CLIENTE se queda como está, porque su ruta
propia ya se lo deja ver al Técnico. Un parte sin trabajo no es de ningún técnico, como en su ficha (SCRUM-992). Un tipo
de adjunto que no exista hoy se le niega al Técnico hasta que alguien diga de quién es.

| aceptación | dónde se ve |
|---|---|
| el adjunto ajeno contesta como uno que no existe; administradora y dueña sin cambios | `tests/scrum1582-el-tecnico-y-el-adjunto-ajeno.test.mjs`, por la ruta real y contra Postgres: antes del arreglo se abrían los cinco ajenos (trabajo, albarán, parte, presupuesto y parte sin trabajo) |
| el presupuesto ajeno no manda nada a la IA | el mismo test, con la red doblada: antes viajaban el cliente y el concepto |
| el gasto imputado a un presupuesto ajeno | ya cerrado por SCRUM-1898; aquí no se toca |
| las puertas de la casa, no un criterio nuevo | los tres casos AST del mismo test |
| `suggest-albaran-lines` | se queda como está, decidido en c.24017: no viaja contenido |
| ningún texto nuevo | el diff: se reutilizan `not_found` y `quote_not_found` |

**No medido:** en yaqu.app. La cuenta de QA no tiene un segundo usuario Técnico con el que probarlo (no lo he intentado).
