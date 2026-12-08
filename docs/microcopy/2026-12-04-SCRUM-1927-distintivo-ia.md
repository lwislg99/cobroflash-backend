# El distintivo ✦ de procedencia de la IA

**Aprobado por el orquestador por delegación del fundador** el 4-dic-2026 — SCRUM-1656 comentario 23172
(firma nº46 de la delegación), sobre el lienzo D5 de textos de la IA YaQu
(`LIENZO-D5-TEXTOS-IA.md`, sha256 `774eecec51baace22c97d097ad26fff2d16af5a4dc33c2fb4d76cae5d52708b9`,
comprobado antes de copiar). De ese lienzo, SCRUM-1927 usa SOLO los tres textos del ✦ de **procedencia**
(T5, T6 y T7). La **marca** (T1-T4) es del asistente y llegará con su vista.

## Texto aprobado, literal

T5 · la etiqueta visible, junto a lo que trae `origen: 'ia'` (el ✦ con `aria-hidden`):

> ✦ sugerido

T6 · su `aria-label`:

> Sugerido por la IA YaQu. Revísalo.

T7 · su tooltip, al pasar el ratón y al recibir el foco del teclado:

> Es una sugerencia de la IA YaQu. Revísala.

## Dónde se pinta

Solo desde `public/dashboard/js/distintivoIA.js`, y solo si la respuesta trae `origen: 'ia'`. Primer uso:
la vista previa del importador de clientes (leyenda de la propuesta y cada sugerencia de columna). Nunca en
un documento que sale del negocio ni junto a nada fiscal (`tests/scrum1927-distintivo-ia.test.mjs`).
