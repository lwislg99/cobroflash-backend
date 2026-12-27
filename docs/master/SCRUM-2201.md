# SCRUM-2201 · Con el navegador en inglés, «12,50» se guardaba como 1250 sin avisar

**Medido contra:** `origin/main` = `1556d647f500be27b95d90bfee05cecf8df869f2` · 2026-12-27T09:33:22Z
A9: sin fallo que generalice — una casilla `type="number"` trata la coma según el idioma del navegador; se arregla en un solo sitio para todo el panel
**Skill UI:** cargada (`yaqu-premium-ui`). Ni marcado, ni estilos, ni textos nuevos.
**Permiso:** el ampliado de Luis (24-dic 00:47:20Z, uuid 202e5a87-264d-48ec-8226-1a091c8b3010). No toca emisión: la cantidad a facturar de un albarán queda fuera.

**Qué fallaba:** con el navegador en inglés, esas casillas se comen la coma al teclear y al pegar. Guardado de verdad en una base desechable, tecleando «12,50» (y «2,5» en la cantidad del presupuesto rápido):

| dato | en inglés, antes | en inglés, ahora | en español, ahora |
|---|---|---|---|
| importe del gasto | 1250 | 12,5 | 12,5 |
| precio del producto | 1250 | 12,5 | 12,5 |
| precio de una línea del parte | 1250 | 12,5 | 12,5 |
| presupuesto rápido, cantidad × precio | 25 × 1250 | 2,5 × 12,5 | 2,5 × 12,5 |
| presupuesto, cantidad × precio | 1250 × 1250 | 12,5 × 12,5 | 12,5 × 12,5 |

**Qué cambia:** un solo oyente en `public/dashboard/js/api.js`, para todas las casillas de número del panel y las que se abren después. No se ha tocado ninguna casilla ni ninguna prueba.

- **Al teclear, en inglés:** la coma entra como punto. Se respetan el cursor, la selección y deshacer.
- **Al teclear, en español:** no se toca nada.
- **Al pegar, en los dos idiomas:** «1.234,56», «1,234.56» y «1.234.567» entran con su valor; antes, en español, «1.234,56» entraba como 1,23456.
- **Lo que no se entiende no entra** («12,5,3», «27.12.2026», «unos 12,50»), y «1,234» en inglés tampoco, porque tiene dos lecturas.
- **También arregla los porcentajes del plan de cobro:** «33,33» ya no es 3333.

El idioma se le pregunta al navegador con `Intl.NumberFormat()`. `navigator.language` no sirve: con el navegador en inglés y las páginas en español dice «es», y la casilla se come la coma igual.

**Fuera, a propósito:** la cantidad a facturar de un albarán (`openFacturarParcialSheet`) sigue como estaba, a la espera del sí de Luis. Una prueba lo fija sobre la hoja de verdad.

**Los enteros, igual que hoy:** años, horas y minutos, desplazamientos, números de serie y años de oficio.

**Límites:**

- Teclear «1.234,56» letra a letra sigue dando 1,23456, en los dos idiomas, como antes. Se ve en la casilla. *(Arreglado en 2201b, abajo.)*
- Pegar «1.234» sigue siendo 1,234, como antes.
- `public/admin.html` no carga `api.js`: su presupuesto rápido interno sigue con el fallo. *(Arreglado en 2201d, abajo.)*
- Con el navegador en inglés, teclear «3», pegar «,5» y pulsar Ctrl+Z quita las dos cosas de una vez, en lugar de volver a «3». Rehacer devuelve «3.5». Chrome junta en un solo paso lo tecleado y lo que mete la pieza; separarlos obliga a mover el cursor, y eso rompe pegar sobre una selección (medido: «1.234,56» sobre «99» daba 91234,569).
- Medido en Chrome, de escritorio y emulando un móvil Android, incluido un teclado que compone. Sin medir en Safari, en Firefox ni en un teléfono de verdad.
- No se ha mirado si alguna cuenta tiene ya importes mal guardados.

Pruebas: `tests/scrum2201-la-coma-no-se-pierde.test.mjs` (8 casos).
Mutaciones: catálogo → `tests/scrum2201-la-coma-no-se-pierde.test.mjs`

---

# SCRUM-2201b · «1.234,56» tecleado se guardaba como 1,23, también en español

**Medido contra:** `origin/main` = `bf2d8b9c912a5fb43299942b3eaf33ea73e10c24` · 2026-12-27T10:11:40Z
A9: sin fallo que generalice — el mismo oyente de arriba aprende a reconocer los miles que ya se han tecleado
**Skill UI:** cargada (`yaqu-premium-ui`). Ni marcado, ni estilos, ni textos nuevos.
**Permiso:** el ampliado de Luis (24-dic 00:47:20Z, uuid 202e5a87-264d-48ec-8226-1a091c8b3010). No toca emisión: la cantidad a facturar de un albarán sigue fuera.

**Qué fallaba:** el navegador toma el primer punto como decimal y tira el separador que viene después. Guardado de verdad en una base desechable, tecleando «1.234,56»; sale lo mismo en español y en inglés:

| dato | antes | ahora |
|---|---|---|
| importe del gasto | 1,23 | 1234,56 |
| precio del producto | 1,23 | 1234,56 |

**Qué cambia:** al llegar el otro separador, lo de antes solo pueden ser miles, y la casilla pasa a decirlo:

| se teclea | antes | ahora |
|---|---|---|
| 1.234,56 · 1,234.56 | 1,23456 | 1234,56 |
| 12.345,6 | 12,3456 | 12345,6 |
| 1.234.567,89 · 1,234,567.89 | 1,23456789 | 1234567,89 |
| 1.234 · 1,234 | 1,234 | 1,234 |
| 1.234.567 (sin decimales) | 1,234567 | 1,234567 |
| 1.23,4 · 0.123,4 · 12,5,3 | 1,234 · 0,1234 · 12,53 | igual |

**Solo si se escribe seguido y por el final.** La casilla no dice dónde está el cursor. Si se mueve, se selecciona, se deshace, se pega o se sale y se vuelve, no se adivina y queda como antes. Borrar la última cifra y seguir sí vale. Deshacer una vez devuelve «1.234».

**Límites:**

- «1.234» y «1.234.567» tecleados sin decimales siguen entrando como 1,234 y 1,234567.
- Reabrir un «1.234» ya guardado y añadirle «,5» sigue dando 1,2345.
- `public/admin.html` sigue con el fallo: compartir la pieza hace caer pruebas que ya existen, y no se han tocado. *(Arreglado en 2201d, abajo.)*
- Medido en Chrome, de escritorio y emulando un móvil. Con un teclado que compone la palabra (algunos móviles) los miles tecleados se quedan como antes.

Pruebas: `tests/scrum2201b-miles-tecleados.test.mjs` (6 casos).
Mutaciones: catálogo → `tests/scrum2201b-miles-tecleados.test.mjs`

---

# SCRUM-2201d · La consola interna (`admin.html`) tampoco pierde la coma

**Medido contra:** `origin/main` = `758adf9cbc651cac220f79c212df3579dd150cf5` · 2026-12-27T10:40:52Z
A9: sin fallo que generalice — la misma pérdida de la coma, en la única página que no carga `api.js`
**Skill UI:** cargada (`yaqu-premium-ui`). Ni estilos ni textos nuevos; las casillas miden lo mismo.
**Permiso:** el ampliado de Luis (24-dic 00:47:20Z, uuid 202e5a87-264d-48ec-8226-1a091c8b3010). No toca emisión.

**Qué cambia:** el importe y el IVA de «Crear presupuesto rápido» pasan a ser casillas de texto con teclado de decimales, y la página lee el número. No se comparte ningún fichero: cargar `api.js` allí hacía caer pruebas que ya existen.

Página de verdad en Chrome, con el envío cortado. Importe que viaja:

| se teclea | en inglés, antes | en español, antes | ahora, en los dos |
|---|---|---|---|
| 12,50 | 1250 | 12,5 | 12,5 |
| ,5 | 5 | 0,5 | 0,5 |
| 1.234,56 | no se enviaba | no se enviaba | 1234,56 |
| 1,234.56 | 1234,56 | no se enviaba | 1234,56 |
| 1.234 | no se enviaba | no se enviaba | no se envía |
| 1,234 | 1234 | no se enviaba | no se envía |
| unos 12 | 12 | 12 | no se envía |
| 12,5,3 | 1253 | 12,53 | no se envía |
| IVA 5,2 | 52 % | 5,2 % | 5,2 % |
| IVA abc | 0 % | 0 % | no se envía |

**Los avisos:** un importe que no se entiende saca el que ya había («El importe debe ser un número mayor que 0.»). Un IVA que no se entiende, o de más de 100, lo para el navegador con su propio mensaje, como ya hacía.

**Límites:**

- Con «1.234» el aviso del importe no explica qué pasa. Uno mejor sería un texto nuevo.
- Siguen valiendo dos decimales como mucho en el importe y uno en el IVA, igual que antes.
- Medido en Chrome de escritorio.

Pruebas: `tests/scrum2201d-coma-en-admin.test.mjs` (5 casos).
Mutaciones: catálogo → `tests/scrum2201d-coma-en-admin.test.mjs`

---

# SCRUM-2201e · Reemplazar un valor y teclear «1.234,56» muy deprisa ya no da 1,23456

**Medido contra:** `origin/main` = `98a4dc5b3c6734c22b471d7866fa5cb03e9587fe` · 2026-12-27T11:53:00Z
A9: sin fallo que generalice — Chrome entrega el aviso `select` después de la primera tecla
**Skill UI:** cargada (`yaqu-premium-ui`). Ni marcado, ni estilos, ni textos nuevos.
**Permiso:** el ampliado de Luis (24-dic 00:47:20Z, uuid 202e5a87-264d-48ec-8226-1a091c8b3010). No toca emisión.

**Qué fallaba:** al seleccionar un valor y teclear en el acto, el aviso de selección llegaba tras la primera cifra y borraba el apunte de 2201b.

**Qué cambia:** el aviso trae la hora en que se seleccionó. Si es anterior a la primera cifra, no borra nada. Y si al llegar el separador hay algo seleccionado, no se adivina, aunque su aviso no haya llegado.

**El aviso no sobra:** el código puede seleccionar por su cuenta sin tecla, puntero ni foco, y una prueba de main exige que `select` borre.

Aciertos en Chrome, español + inglés, sin pausa entre teclas. En los tres primeros casos, tampoco entre intentos:

| caso | antes | ahora |
|---|---|---|
| Ctrl+A y teclear | 174/200 | 200/200 |
| Ctrl+A, Supr y teclear | 175/200 | 200/200 |
| casilla vacía, justo después de otra selección | 170/200 | 200/200 |
| llegar con Tab | 36/60 | 60/60 |
| seleccionada por el código | 34/60 | 60/60 |
| a mitad: seleccionada por el código y «,5» | 3/60 | 60/60 |
| a mitad: Ctrl+A, doble clic, «Seleccionar todo», Mayús+flecha | 60/60 cada uno | 60/60 cada uno |

A 30 y 100 ms, los doce casos aciertan 30 de 30 en cada idioma. Antes solo fallaba «a mitad, seleccionada por el código» a 30 ms (30/60), que daba 1234,5.

**Límites:**

- Los negativos con miles no se reconocen: «-1.234,56» tecleado sigue dando -1,23456. «-12,50» sí va bien.
- Tras «1.234,5», el primer Ctrl+Z vuelve a «1.234» y el segundo vacía la casilla entera; no va tecla a tecla.
- Medido en Chrome de escritorio.

Pruebas: `tests/scrum2201e-select-tardio.test.mjs` (3 casos).
Mutaciones: catálogo → `tests/scrum2201e-select-tardio.test.mjs`

---

# SCRUM-2201c · La cantidad a facturar de un albarán tampoco pierde la coma

**Medido contra:** `origin/main` = `a9ecbed9e2680f3e808b70d94ca2199806b0596b` · 2026-12-27T15:18:20Z
A9: sin fallo que generalice — se quita la exclusión que 2201 dejó a propósito
**Skill UI:** cargada (`yaqu-premium-ui`). Ni marcado, ni estilos, ni textos nuevos.
**Permiso:** Luis, 27-dic-2026 15:04:11Z, uuid 1d618898-a21b-4a4b-8efe-a90e68e8665a: «sí, arregla también la coma y los miles en la cantidad a facturar de un albarán, cambia esa prueba y súbelo». El código que emite la factura no se toca; cambia el número que la pantalla le manda.

**Qué cambia:** se quita de la pieza la excepción de «Facturar lo entregado» (`openFacturarParcialSheet`), y la prueba que la fijaba dice ahora lo contrario. El «Fuera, a propósito» de la primera sección deja de valer.

Hoja de verdad en Chrome, pulsando «Emitir factura» con el envío cortado. Cantidad que viaja:

| se teclea | en inglés, antes | en inglés, ahora | en español, antes | en español, ahora |
|---|---|---|---|---|
| 2,5 | 25 | 2,5 | 2,5 | 2,5 |
| 12,50 | 1250 | 12,5 | 12,5 | 12,5 |
| 0,125 | 125 | 0,125 | 0,125 | 0,125 |
| 2.5 | 2,5 | 2,5 | 2,5 | 2,5 |
| 3 | 3 | 3 | 3 | 3 |
| 1.234,5 | 1,2345 | 1234,5 | 1,2345 | 1234,5 |

**En español cambia una cosa:** las cantidades con punto de miles y decimales, tecleadas o pegadas. Lo demás viaja igual.

**Límites:** no se ha emitido ninguna factura. El servidor sigue rechazando lo que pase de lo pendiente, así que antes un «2,5» leído como 25 solo se colaba si quedaban 25 o más.

Pruebas: `tests/scrum2201-la-coma-no-se-pierde.test.mjs` (el último caso, al revés que antes).
Mutaciones: catálogo → `tests/scrum2201-la-coma-no-se-pierde.test.mjs`
# SCRUM-2201d · La consola interna (`admin.html`) tampoco pierde la coma

**Medido contra:** `origin/main` = `758adf9cbc651cac220f79c212df3579dd150cf5` · 2026-12-27T10:40:52Z
A9: sin fallo que generalice — la misma pérdida de la coma, en la única página que no carga `api.js`
**Skill UI:** cargada (`yaqu-premium-ui`). Ni estilos ni textos nuevos; las casillas miden lo mismo.
**Permiso:** el ampliado de Luis (24-dic 00:47:20Z, uuid 202e5a87-264d-48ec-8226-1a091c8b3010). No toca emisión.

**Qué cambia:** el importe y el IVA de «Crear presupuesto rápido» pasan a ser casillas de texto con teclado de decimales, y la página lee el número. No se comparte ningún fichero: cargar `api.js` allí hacía caer pruebas que ya existen.

Página de verdad en Chrome, con el envío cortado. Importe que viaja:

| se teclea | en inglés, antes | en español, antes | ahora, en los dos |
|---|---|---|---|
| 12,50 | 1250 | 12,5 | 12,5 |
| ,5 | 5 | 0,5 | 0,5 |
| 1.234,56 | no se enviaba | no se enviaba | 1234,56 |
| 1,234.56 | 1234,56 | no se enviaba | 1234,56 |
| 1.234 | no se enviaba | no se enviaba | no se envía |
| 1,234 | 1234 | no se enviaba | no se envía |
| unos 12 | 12 | 12 | no se envía |
| 12,5,3 | 1253 | 12,53 | no se envía |
| IVA 5,2 | 52 % | 5,2 % | 5,2 % |
| IVA abc | 0 % | 0 % | no se envía |

**Los avisos:** un importe que no se entiende saca el que ya había («El importe debe ser un número mayor que 0.»). Un IVA que no se entiende, o de más de 100, lo para el navegador con su propio mensaje, como ya hacía.

**Límites:**

- Con «1.234» el aviso del importe no explica qué pasa. Uno mejor sería un texto nuevo.
- Siguen valiendo dos decimales como mucho en el importe y uno en el IVA, igual que antes.
- Medido en Chrome de escritorio.

Pruebas: `tests/scrum2201d-coma-en-admin.test.mjs` (5 casos).
Mutaciones: catálogo → `tests/scrum2201d-coma-en-admin.test.mjs`
