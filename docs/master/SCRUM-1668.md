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

## SCRUM-1668b · la línea «IVA (21 %)» entre Base y Total (S2, 23-dic-2026)

**Medido contra:** `origin/main` = `1981f0c61af7085b35806090ed1cbf7ea06ce895` · 2026-12-23T13:21:24Z
A9: sin fallo que generalice — es una decisión del fundador que faltaba construir.
Mutaciones: catálogo → `tests/scrum1668b-iva-en-el-albaran.test.mjs`
**Skill UI:** cargada

**Hecho.** La página de firma y el PDF del albarán con precios enseñan Base, IVA y Total, con una línea por cada tipo de IVA del
documento. El renglón lo escribe una sola función (`textoIvaAlbaran`) y la cuota sale de `calcAlbaranTotales` por tipo: suman exacto.
Decisión: SCRUM-1656 c.24117, punto 3. No se toca el camino de emisión ni el esquema.

**Un albarán ya firmado sale como se firmó.** El PDF se regenera cuando falta en disco, así que la firma guarda ahora `papelConIva: true`
en su sobre (Json, fuera del hash). Sin esa marca, el papel sale sin la línea. Probado borrando el fichero y regenerando.
Límite: quien tenga la página abierta desde ANTES del despliegue y firme DESPUÉS verá la línea en el PDF aunque su pantalla no la llevaba.
Base y Total son los mismos.

**Un guard cambiado, con permiso expreso** (regla 41). `scrum468` exigía que la cuota NO saliera. El fundador dijo que sí a cambiar sólo
ese assert: tarjeta `iva-en-parte-1668`, `eventos.log` línea 737 (2026-12-23T13:14:26Z). Siguen prohibidos el rótulo «Cuota», el QR y la
serie fiscal.

**No se toca** la ficha del albarán en el panel del profesional: sigue diciendo Base y Total. No estaba en la decisión.
Capturas: `docs/master/evidencias/SCRUM-1668b/`.
