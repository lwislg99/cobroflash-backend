# SCRUM-1964 · El limitador de intentos cuenta en una ventana FIJA, y su comentario ya lo dice

**Medido contra:** `origin/main` = `d80dee24e44bb40ff2a14e9dfc6b2553db53215b` · 2026-12-24T03:41:32Z (cabecera `Date` de GitHub)

Versión: mantenimiento

A9: comprobación → `tests/scrum1964-la-ventana-es-fija.test.mjs`

Mutaciones: catálogo → `tests/scrum1964-la-ventana-es-fija.test.mjs`

Tarea programada en la nube (rutina «frases que ya no son verdad»), sin puesto asignado. Rama `claude/scrum-1776-frases-caducadas`,
compartida con SCRUM-1776, 1964, 1881 y 1523, un commit por ticket.

**Qué pasaba.** El comentario de `src/core/http/rateLimit.ts` decía «ventana deslizante simple». Es fija: se abre con el primer
intento y al vencer la cuenta vuelve a cero. Lo midió J3 en SCRUM-1894b (9 intentos sobre un código con tope 5).

**La decisión (viene en el encargo).** Se acepta el coste y se deja escrito. No cambian ni el comportamiento ni los topes: el cambio
en `src/` es solo de comentario.

| lo que dice ahora el comentario | caso que lo fija, con el reloj fingido |
|---|---|
| el tope vale dentro de una ventana | «dentro de UNA ventana pasan N y ni uno más» |
| a caballo de dos caben hasta el doble menos uno | «a caballo de dos ventanas caben 2N−1»: 1 al abrir, 4 un segundo antes de vencer y 5 al vencer |
| cada despliegue vacía los contadores | «los contadores viven en la memoria del proceso»: una segunda carga del módulo, con la misma clave y hora, vuelve a dejar pasar 5 |

**Rojo.** La prueba describe lo que ya había, así que nace en verde. El rojo es por mutación: estirar la ventana en cada intento y subir
el tope en uno la tumban las dos.

**No medido.** Un despliegue real en Railway: el caso lo imita volviendo a cargar el módulo.

`docs/master/SCRUM-1894.md` afirmaba «como mucho 5 intentos por código»: lleva al final una nota fechada que lo corrige.
