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

- Teclear «1.234,56» letra a letra sigue dando 1,23456, en los dos idiomas, como antes. Se ve en la casilla.
- Pegar «1.234» sigue siendo 1,234, como antes.
- `public/admin.html` no carga `api.js`: su presupuesto rápido interno sigue con el fallo.
- Medido en Chrome, de escritorio y emulando un móvil Android, incluido un teclado que compone. Sin medir en Safari, en Firefox ni en un teléfono de verdad.
- No se ha mirado si alguna cuenta tiene ya importes mal guardados.

Pruebas: `tests/scrum2201-la-coma-no-se-pierde.test.mjs` (8 casos).
Mutaciones: catálogo → `tests/scrum2201-la-coma-no-se-pierde.test.mjs`
