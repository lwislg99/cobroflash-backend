# SCRUM-2109 · ALCANCE_BETA: las tres frases que chocaban con la excepción de la regla 24 del 21-nov (S0) · rama `scrum-2109-alcance-beta-tres-frases`

**Medido contra:** `origin/main` = `0ef8883860b6adcced34eaec206d243f569c78b3` · 2026-12-21T01:31:46Z

**Firma:** el fundador firmó las tres frases, literales, el 21-dic-2026 a las 01:21:42Z en la tarjeta `alcance-beta-3-frases-21dic` del panel (botón «Firmo las 3»). La tarjeta también avisaba de que quien ya había aceptado tendría que aceptar otra vez. Los textos los redactó S0 y el orquestador los llevó a la tarjeta tal cual.

A9: sin fallo que generalice — el texto legal se quedó atrás cuando cambió la regla; es un cambio de texto firmado, no la cura de un defecto de código.

**Qué pasaba.** `docs/legal/ALCANCE_BETA.md` decía que YaQu no emite facturas ni cobra por ti hasta tener VeriFactu. Pero la excepción del fundador del 21-nov-2026 (SCRUM-1779; `docs/YAQU_MASTER.md`, Parte I, regla 24) pone `INVOICING_ES_ENABLED` en ON para todos los comercios de España con `SIF_ENABLED` en OFF. Desde entonces las facturas salen sin VeriFactu: sin QR, sin leyenda, sin envío a la AEAT, y no se podrán convertir (regla 29).

**Qué cambia** (sólo estas tres frases):
- **A**, la primera viñeta de la sección 2: el cobro a través de YaQu funciona sobre las facturas, sin cambio de precio. Sustituye a R4 (SCRUM-1551 c.20208), «Hasta entonces YaQu no cobra por ti».
- **B**, desde «Hasta ese momento»: YaQu permite emitir facturas, pero sin VERI\*FACTU (sin QR ni leyenda, sin envío a Hacienda y sin poder convertirse después). El cumplimiento fiscal sigue siendo responsabilidad del profesional. La etiqueta `[REVISAR ASESOR]` se queda.
- **C**: «Cuando el cobro se active, el pago con tarjeta necesitará…» pasa a «El pago con tarjeta necesita además…». Lo sigue exigiendo la regla 18.
- `tests/scrum1551i-vinetas-enteras.test.mjs`: sólo el comentario que citaba R4. El test lee el documento al vuelo y no fija ninguna frase.

**Forma, no contenido:** el renderizador de `/legal/alcance-beta` (`legalPages.routes.ts`, `inline()`) empareja dos `*` sueltos de la misma línea de fuente como cursiva. Por eso cada «VERI\*FACTU» de B va en su propia línea, y así el asterisco se sirve literal.

**Qué NO cambia:** ni el título de la sección 2 ni la cabecera de las líneas 4-5, que cita el máster U1.1 (necesitan otra firma y, la cabecera, antes un cambio del máster). Tampoco ningún claim de VeriFactu (reglas 17 y 26): B sólo dice lo que esas facturas NO hacen. El documento sigue siendo un BORRADOR del asesor (regla 25).

**Efecto en las aceptaciones:** la versión es el hash del HTML servido, así que cambia. Lo único que mira la aceptación vigente es el checkout founding (`subscriptions.routes.ts:115-129`): ahí se vuelve a pedir que se acepte (412 `alcance_not_accepted`). Nada más depende de ella: ni crear presupuestos ni el panel. Una cuenta con suscripción viva no llega a esa comprobación (el 409 va antes).
