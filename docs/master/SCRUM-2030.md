# SCRUM-2030 · CLIENTES a 1366 px: la tabla parte nombre, teléfono, email y fecha y deja «Portal» e «Historial» fuera (J2) · 15-dic

## SCRUM-2030 — la medición ANTES y el instrumento; la cura pasa a S2

**Medido contra:** `origin/main` = `ae214b02697cd1f6bd7391e2db38491f6489cdc1` · 2026-12-15T13:29:01Z

Instrumento: `scripts/guard-clientes-1366.mjs` (nuevo). Es el panel real con 5 clientes de ejemplo, en Edge por
puppeteer-core. Cada ancho se pinta dos veces, con las notas y con las notas vacías. Tiene control positivo
sembrado («ancho» y «alto»), y vio los dos. Su salida está en `docs/master/evidencias/SCRUM-2030/antes.txt`.
Sale 1 contra main. NO está registrado en `guards:visuales`: hoy tumbaría todos los PR. Se registra cuando S2 cure.

ANTES, a 1366×860. La fila del cliente #5 mide 171 px y la tabla 1250 px en una caja de 1068. «Portal» empieza
en x=1347 e «Historial» en x=1415, con el borde de la caja en x=1341. Reproduce lo que midió la S6 (1249 / 1068 /
1347 / 1415). Sin ninguna nota, la fila sigue midiendo 171 px y la tabla 1101 > 1068. A 390 px no hay desborde.

Hipótesis descartada: «en una tabla automática `max-width` no acota el `<td>` y la columna crece con la nota
entera». Chrome sí la acota: Notas mide 220 px con nota y 71 sin ella, así que la nota suma 149 px. El desborde
sale de las cabeceras de una línea («Pendiente de cobro» 166, «Última visita» 120, «Etiquetas» 98) más la celda
de acciones (257). Por eso un `span` acotado a 220 no cambia nada. La cura es CSS de `styles.css` (S2): lo decidió
el orquestador de Javier el 15-dic-2026, y las preguntas para el fundador están en SCRUM-2030 c.23650. J2 no tocó
`customersView.js`. No se corrió ninguna tanda: el PR solo trae un script y documentos, y lo juzga CI.

A9: aviso → cicatriz J2 «otra vez no me medí entre la lectura de Jira (134.663) y la primera medición en navegador (180.720), con el tope del encargo en 215k; el encargo no cupo y lo cerró un relevo de alcance (SCRUM-2030)» — no se pudo comprobar: ningún hook del repositorio lee el contexto a mitad de tanda
