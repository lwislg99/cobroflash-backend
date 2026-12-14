# SCRUM-2061 · Erratas e incoherencias de la web pública

## SCRUM-2061b · punto 7: la demo de QA autónomo decía «0 pruebas por dispositivo» · rama `scrum-2061b-qa-contador`

**Medido contra:** `origin/main` = `a41f647ca679d3cc8d4a0a101ffa3ebfcf4ad49c` · 2026-12-14T16:14:04Z

Versión: 5.0

A9: sin fallo que generalice — el «0» era un relleno del HTML que sólo el guion sustituía; quien lee la página sin ejecutarlo (el robot que audita la web, un buscador, la vista previa de un enlace) veía el relleno. Se arregla en la página y lo vigila un guard nuevo con sus dos mutaciones medidas

**Skill UI:** cargada (`yaqu-premium-ui`). Sin estilos nuevos: la frase es la misma, sólo cambia la cifra que trae el HTML y un envoltorio para poder ocultarla.

**Autorización del fundador:** arreglar erratas e incoherencias de la web, 14-dic 16:04:33Z (transmitida por el orquestador en el encargo de SCRUM-2061; el punto 7 lo levantó el robot que audita la web).

### Causa (medida en producción, antes del cambio)

- `curl https://yaqu.app/consultoria/qa-autonomo/`: el HTML servido trae `<span id="ini-total">0</span> pruebas por dispositivo`.
- Navegador con guion: «… · 16 pruebas por dispositivo». Navegador SIN guion: «… · 0 pruebas por dispositivo».
- No es una carrera ni un dato que falte: `pintaInicio()` en `qa.js` escribe `PRUEBAS.length` (16) y lo hace bien. El fallo es el relleno estático, que es lo que ve todo lector que no ejecuta el guion, y lo que se ve un instante antes de que el guion corra.

### Qué cambia

| Fichero | Antes | Después |
|---|---|---|
| `public/consultoria/qa-autonomo/index.html` | `<span id="ini-total">0</span>` | `<span id="ini-total">16</span>`, la cifra de la lista `PRUEBAS` de la propia demo, dentro de `<span id="ini-total-txt">` |
| `public/consultoria/qa-autonomo/qa.js` | escribía la cifra | la sigue escribiendo desde `PRUEBAS.length` y, si la lista quedara vacía, oculta la frase entera (`hidden`) en vez de decir «0» |
| `tests/scrum2061b-qa-contador-sin-cero.test.mjs` | — | guard nuevo (abajo) |

Ninguna cifra inventada: el 16 es el número de entradas de `PRUEBAS` en `qa.js`, y el guard comprueba que los dos coinciden.

### Medidas (después, servidor local con la misma CSP)

- Con guion: « · 16 pruebas por dispositivo». Sin guion: « · 16 pruebas por dispositivo». Cero errores de consola (sólo el 404 del favicon, igual que en producción).
- 360, 390 y 1440 px con movimiento reducido: la frase visible, desborde horizontal 0.

### Guard

`tests/scrum2061b-qa-contador-sin-cero.test.mjs`: ① la cifra del HTML es igual al número de pruebas de `PRUEBAS`, ni 0 ni vacía, y cae si no encuentra la lista o el contador; ② el guion escribe desde `PRUEBAS.length` y oculta `#ini-total-txt`, y el envoltorio rodea al contador. Declara sus dos mutaciones para el meta-guard.

| Mutación | Resultado |
|---|---|
| base | verde (salida 0) |
| el HTML vuelve a `0` | cae ① |
| se quita la línea que oculta la frase | cae ② |
| revertidas las dos | verde (salida 0) |

### Tandas

- `guards-entrada`: 187 de 187. Los cinco de árbol entero que sólo corren en el CI: 38 de 38.
- `tanda:dirigida`: 945 ficheros · 7692 tests · 1 fallo, el trinquete de SCRUM-553: los lectores del guard nuevo buscaban `<span id="ini-total">` con el `>` pegado. Corregido en el guard (`<span\b[^>]*\bid="ini-total"[^>]*>`); SCRUM-553, SCRUM-757 y el guard nuevo, 28 de 28, y las dos mutaciones se volvieron a medir después de la corrección (caen ① y ②).
