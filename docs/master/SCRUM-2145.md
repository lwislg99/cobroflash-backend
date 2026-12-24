# SCRUM-2145 · «Partes por valorar» lee los albaranes una vez, no dos

**Puesto:** S1 (hecho por un ayudante) · **Rama:** `scrum-2187-hora-de-madrid-al-pintar` · 24-dic-2026
**Medido contra:** `origin/main` = `d464de9b625375aba074036a49e3d20ccd88e5d9` · 2026-12-24T01:00:43Z
A9: comprobación → `tests/scrum2141-precios-de-un-parte-en-albaran.test.mjs`

## Lo que cambia

`GET /admin/partes/oficina/pendientes` leía los albaranes para marcar cada parte (SCRUM-2141) y otra vez para quitar
de la lista los que ya están en uno (SCRUM-2143). Se queda la segunda. La primera no aportaba nada aquí: los partes que
salen no están en ningún albarán, y para ellos el candado de los precios da lo mismo con la marca que sin ella.

La que se queda no se traga el error: si los albaranes no se pueden leer, la ruta sigue dando 500.

## Aceptación

| aceptación | dónde se ve |
|---|---|
| Una sola lectura, con el mismo resultado | ② de `scrum2141`: la cifra pasa de 2 a 1, como pide el ticket; en rojo antes. Lo demás que exige no cambia |
| Los tests de 2141, 2143, 1780i y 1695 siguen en verde | corridos; solo se ha tocado esa cifra y su comentario |
| Si no se pueden leer, 500 | «si los albaranes no se pueden leer, la lista falla» de `scrum2143`, sin cambios |
| Sin texto nuevo ni cambios en lo que se ve | el diff no toca `public/` |
