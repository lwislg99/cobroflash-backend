# SCRUM-1668 · cabeceras en mayúsculas y guía en el selector; el IVA, pendiente del fundador (S1, 23-dic-2026)

**Medido contra:** `origin/main` = `d752694bd228e7e35a126a4b99bd0e72013cea13` · 2026-12-23T03:52:48Z
A9: sin fallo que generalice — eran textos sin decidir, y ya están firmados.
Mutaciones: catálogo → `tests/scrum1667-pagina-de-firma-legible.test.mjs`

**Hecho.** En la página de firma del parte valorado, las cinco cabeceras van como en el PDF: CONCEPTO · CANTIDAD · UNIDAD · PRECIO UD. ·
IMPORTE. El selector «¿En calidad de qué firma?» arranca con «Elige una opción», con valor vacío: sigue sin declarar nada.
Firma: SCRUM-1668 c.21895 y SCRUM-1656 c.23927. Ficha: `docs/microcopy/2026-12-23-SCRUM-1668-pagina-de-firma.md`.

Las cabeceras nuevas son más anchas y a 1280 sacaban un importe de cinco cifras: por eso la cabecera del valorado baja de 12 a 11 px y sus
celdas llevan 4 px por lado en vez de 6. Las filas miden lo mismo de alto que antes.

**No se toca** el parte sin precios: conserva «Concepto · Cant. · Unidad», porque su HTML está fijado byte a byte por SCRUM-468.

**PENDIENTE DEL FUNDADOR · la línea del IVA.** Enseñar Base · IVA · Total en la página y en el PDF del parte enseña un importe nuevo al
cliente y toca un documento. Está decidido en SCRUM-1668 c.21895, pero queda fuera del permiso fijo de subida: lo apila el orquestador.
No hay nada construido. El dato ya existe (`calcAlbaranTotales().cuota`): no haría falta ningún cálculo nuevo.
