# SCRUM-2136 — Cantidades del parte firmado y descripciones del dictado, en el móvil

**Puesto:** S4 · **Rama:** `scrum-2136-cantidades-y-dictado` · 23-dic-2026
**Skill UI:** cargada
**Medido contra:** `origin/main` = `17802299cc82583f1625ba1476ee9086c525e96f` · 2026-12-23T07:20:54Z (cabecera `Date:` de `gh api -i zen`)
A9: comprobación → `tests/scrum2136-cantidades-y-dictado.test.mjs`
Mutaciones: catálogo → `tests/scrum2136-cantidades-y-dictado.test.mjs`

Restos de SCRUM-1683 (c.24037). Entran las cantidades y las descripciones. Los encabezados se quedan como están y
«Técnicos» no se toca: espera decisión.

## Lo que cambia

- **Cada cantidad del parte firmado queda bajo «Cant.» a cualquier ancho.** La regla estaba dentro de la `@media` de
  pantalla ancha; ahora es la regla base, y la de dentro se quita por repetida.
- **Las descripciones de la propuesta del dictado se leen enteras.** Eran un `input` de una línea; ahora son el mismo
  `textarea` que crece de las líneas guardadas (SCRUM-1287). Intro no mete un salto, y uno pegado entra como espacio.
- **Las reglas del cuadro del dictado nombran ese cuadro.** Decían `textarea` a secas dentro de la tarjeta, y al cambiar
  la casilla las descripciones cortas pasaron a medir 88 px. Lo vio el banco, no los tests; lo sujeta el caso ③.

Ni textos ni tokens nuevos.

## Medido en navegador

`docs/master/evidencias/SCRUM-2136/medir.mjs`: vista y hojas reales, red doblada. Capturas y cifras en `antes/` y `despues/`.

| | antes | después |
|---|---|---|
| firmado, 390 · «Cant.» acaba en x=109 | «2,5» de 29 a 49,7 · «12» de 29 a 43,2 | «2,5» de 87,1 a 109 · «12» de 90,8 a 109 |
| firmado, 1280 · «Cant.» acaba en x=113 | todas acaban en 113 | igual: la captura es idéntica byte a byte |
| propuesta, 390 · descripción larga (dos) | faltan 368 y 286 px de texto | 0 px cortados; 83 px de alto |
| propuesta, 390 · descripción corta | 44 px de alto | 44 px |
| propuesta, 1280 | 44 px de alto, nada cortado | igual |

La propuesta está oculta en producción (SCRUM-1996): lo suyo solo se ha medido en el banco.

## Los encabezados «Mano de obra / Materiales»: se quedan (decisión)

Dentro de la propuesta cada uno sale una vez. Lo repetido es la pantalla: los pone la propuesta y los ponen debajo las
tablas del parte. Lo decidió el orquestador el 23-dic-2026, por mensaje a esta sesión y con la delegación de SCRUM-1656 c.21978:

- **Ocultar la tabla vacía mientras haya propuesta: no.** Se llevaría «+ Añadir línea», y hoy la propuesta no se puede
  descartar: se va al añadirla, al firmar o a los 7 días.
- **Ocultar solo el título de la tabla vacía: solo si quedaba limpio, y no queda.** Ensayado en
  `antes/ensayo-a4-390.png`: dos tarjetas iguales y sin nombre, con dos «Añadir línea» que no dicen a qué bloque van.
- **Por eso se dejan los títulos como están.** «Descartar la propuesta» queda como idea para un ticket aparte.

## Pruebas

`tests/scrum2136-cantidades-y-dictado.test.mjs`: los casos ① y ② cayeron sobre el código de `main` (3 de 3); el ③ nació
después, con el fallo de los 88 px. Las 3 mutaciones declaradas mueren.

Dos tests decían la forma anterior y se actualizan sin cambiar lo que exigen: `scrum1230` y `scrum1266` buscaban la fila
por el atributo `value`, que un `textarea` no tiene, y `scrum1266` pedía un `INPUT`.

## Aceptación

| aceptación | dónde se ve |
|---|---|
| en yaqu.app, en el parte firmado a 390, cada cantidad queda bajo su cabecera, y a 1280 no cambia | banco: `despues/firmado-390.png` y `firmado-1280.png` · en yaqu.app, NO HECHO → QA tras el despliegue, la manda el orquestador |
| en el banco, la propuesta enseña cada encabezado una sola vez | NO HECHO en la pantalla → decisión de arriba |
| en el banco, a 390 no corta las descripciones | `despues/propuesta-390.png` · caso ② |
| el punto 3, decidido antes de tocarlo | NO HECHO → espera decisión |
| un test que cae con la pantalla de hoy y pasa con el arreglo | casos ① y ② |
