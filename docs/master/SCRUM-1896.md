# SCRUM-1896 · El logo con vista previa en el documento (Ajustes › Marca) (S2)

**Medido contra:** `origin/main` = `09107f55bc22a56655c59fe30849b444c023f292` · 2026-12-03T13:35:56Z (Date de GitHub)

Versión: Hotfix del piloto (SCRUM-1893)

**Skill UI:** cargada (yaqu-premium-ui). Una pantalla (Ajustes › Marca) y un bloque de CSS con tokens de `tokens.css`. Sin tokens nuevos y sin `style=` en el código nuevo.

A9: comprobación → `tests/scrum1896-logo-con-vista-previa.test.mjs`

Mutaciones: catálogo → `tests/scrum1896-logo-con-vista-previa.test.mjs`

Puesto S2, encargo del orquestador (pieza ② del hotfix, pieza 3/14 de la ficha). Rama `scrum-1896-logo-con-vista-previa`.

## Lo que había (medido antes de construir)

- Ajustes › Marca (`settingsView.js`) ya tenía «Subir logo / Cambiar logo / Quitar». Solo aceptaba PNG, JPG o WebP, lo reescalaba en el cliente a ≤512 px y lo mandaba con «Guardar cambios». La única vista previa era una miniatura de 44 px: **nada enseñaba el documento**.
- El peso del original no tenía tope: se leía cualquier fichero. Un logo diminuto no tenía aviso, y el PDF lo estira. El tope del servidor (1,5M caracteres, `schemas.ts:477`) no se alcanza por el camino del canvas.
- El PDF del presupuesto (`generateQuotePdf`) usa un A4 con margen 50 pt y coloca el logo en una caja FIJA `fit: [110, 40]`, arriba a la izquierda; «Presupuesto» (18 pt) y «Presupuesto #N» (11 pt) van a la derecha. El albarán usa la misma caja y la factura `[120, 44]`.

## Lo que se hizo

- **Miniatura fiel** de la cabecera del presupuesto, bajo el botón del logo. Se pinta con el valor del campo, así que enseña lo elegido (ya reescalado) ANTES de guardar. Sin logo no pinta caja, igual que el PDF. Usa unidades de contenedor (`--pt: calc(100cqw / 595)`), y para un navegador sin ellas hay una escala fija de reserva.
- **Límites:** un original de más de 10 MB se rechaza ANTES de leerlo, con L4 (10 MB justos entran). Un ancho de menos de 200 px se deja usar y se avisa con L5, también con un logo ya guardado (al cargar la imagen).
- **«Todavía no está guardado…»** (L3) sale mientras lo de la miniatura no es lo guardado (lo que llegó del servidor, o lo último guardado bien). También al «Quitar».
- Se vacía el selector de fichero tras cada elección. Antes, volver a elegir el MISMO fichero después de un rechazo no hacía nada.
- La pista pasa a L6 ENTERA. Su condición está medida: `/pay/invoice` y `/pay/bizum` pintan `class="logo-img"` (`tests/scrum1647-pago-sin-manejadores-en-linea.test.mjs`, 9/9).
- Literales: SCRUM-1656 c.23137 (uso nº33), con la marca en cada línea y el registro en `docs/microcopy/2026-12-03-SCRUM-1896-logo-con-vista-previa.md`.
- **No se ha tocado ningún generador de PDF ni el servidor.** Leer `generateQuotePdf` por AST entra en la r38, sin GO.

## Medido

- **Rojo primero:** con el `public/` de `main`, el test cae 9 de 10. Solo pasa el SUELO, que lee el PDF.
- **Verde:** 10/10. En la tanda amplia (los que nombran `settingsView`, `styles.css`, `tokens.css`, Ajustes o la microcopia): **386 ficheros · 3464 tests · 3455 pass · 0 fail · 9 skip**, los nueve gateados por `LIBRO_PG_URL`, que corren en el CI.
- **Mutaciones** (medidas el 3-dic con un guion propio, que después se retiró: SCRUM-1387 exige que la lista sea la del catálogo. Las ocho están en `MUTACIONES_QUE_ME_TUMBAN` del test): BASE 10/10. Mueren las ocho: caja de 120 pt (M1), escala de 600 pt (M2), `object-fit: fill` (M3), sin tope (M4), tope `<` en vez de `<=` (M5), nunca avisa de logo pequeño (M6), lo cargado sale como pendiente (M7), la miniatura no pinta lo elegido (M8).
- **Guards que cayeron por el camino, y se arregló el CÓDIGO:** SCRUM-1157 (firma de grupo → la marca se puso en cada línea) y SCRUM-731 (sobraba una regla `[hidden]` nueva: se quitó; ningún nodo oculto fija su `display`).

## Lo que NO se ha hecho

- **El TAMAÑO del logo elegible por el usuario** («el tamaño elegido viaja al PDF real», en la ficha del ticket) es **SCRUM-1921** (carril S1). Necesita una columna nueva con ALTER y tocar los tres generadores, y la factura es camino de emisión (GO).
- La miniatura es la del presupuesto. La factura usa una caja algo mayor (120×44 pt). Para un comercio de México el PDF dice «Cotización» y la miniatura, «Presupuesto» (L2 firmado). España primero; declarado.
- yaqu.app: sin verificar (r42 tras el merge: Ajustes › Marca → «Cambiar logo» → la miniatura y L3 → «Guardar cambios» → desaparece L3 → el PDF de un presupuesto lleva ese logo; también a 390 px).
