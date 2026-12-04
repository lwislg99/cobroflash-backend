# SCRUM-1902 · Margen en vivo en el editor (S2) · rama `scrum-1902-margen-en-vivo`

**Medido contra:** `origin/main` = `8169a3d9bbcdff9a5cda00c90900cbc7da73a8e5` · 2026-12-03T16:28:32Z

Versión: Hotfix del piloto (SCRUM-1893)

**Skill UI:** cargada (yaqu-premium-ui; tokens de `tokens.css` y el Aviso #b45309 de DESIGN.md; un bloque, una pantalla).

A9: sin fallo que generalice — el único rojo de la tanda fue del instrumento del test (la casilla «Coste» vive en la hoja de ajustes, no en la fila), y se corrigió el test antes de dar nada por bueno.

**Depende de:** `scrum-1898b-gastos-front` (S2, empujada en f71e35d7aa811d2622b97bbddcce8682e1b161a6). Esta rama nace
de esa punta y va DETRÁS en el robot: hasta que 1898b esté en `main`, su PR enseña también los commits de 1898b.

Puesto S2, encargo del orquestador (cabecera del 3-dic). Plan APROBADO tal cual por delegación: uso **nº37**
(SCRUM-1656 c.23145); singular y conducta fail-closed: uso **nº39** (último comentario de SCRUM-1656). Literales
transcritos en `docs/microcopy/2026-12-03-SCRUM-1902-margen-en-vivo.md`.

### Obra

- `quoteMargen.js` (funciones PURAS, al lado de las de SCRUM-229): `costeDeLineaEnVivo` (coste × cantidad; vacío,
  ilegible o negativo = `conocido: false`, nunca cero), `tonoDelMargen` + `UMBRALES_MARGEN_EN_VIVO_N37_C23145`
  (ROJO <0 · ÁMBAR 0–15 · VERDE ≥15), `margenEnVivo` (`null` sin base >0; `tono: null` si faltan costes; el tono
  sale del % redondeado que se lee) y `textosMargenEnVivo` (los tres literales).
- `quotesView.js`: bloque propio `data-panel="margen-en-vivo"` en el editor, encima del KPI del total y FUERA del
  documento de la derecha (DOC-08 / SCRUM-598). Solo con `puedeVerEconomia` (lista blanca) y no en el documento
  suelto (el emisor descarta el coste, SCRUM-616). Costes y «faltan» se acumulan DENTRO del bucle de
  `recalcTotals` (SCRUM-229); «Documento» es `T.baseImponibleCents` (la base sin IVA con descuentos de
  `totalesConDescuento`, la misma del KPI). La casilla «Coste» gana el oyente `input` (no lo tenía: teclear un
  coste no rehacía nada).
- `styles.css`: `.quote-margen-vivo` — el semáforo es la barra izquierda; la cifra va siempre en tinta (AA).
- **No tocado (r40):** PDF, generadores, camino de emisión, payload, `schema.prisma`, `schemas.ts`.

### Medido

- **Rojo primero** (`tests/scrum1902-margen-en-vivo.test.mjs`): 8 de 11 en rojo sobre el código viejo. Los 3 verdes
  son garantías negativas que el código viejo ya cumplía (sin base no hay panel; nada en la vista previa; nada en el
  PDF); cada uno lleva su SUELO (el instrumento ve la línea / el concepto).
- **Verde:** 11/11, sobre el editor REAL del banco (dueño y técnico), el POST leído del `fetch` y el PDF del
  `generateQuotePdf` de `dist` leído con `_texto-del-pdf.mjs`.
- Base 11/11; 5 mutantes, 5 mueren: sin oyente del coste, panel en la vista previa, panel para cualquier rol,
  línea sin coste = cero, color con costes que faltan.

Mutaciones: declaradas en el test (`MUTACIONES_QUE_ME_TUMBAN`, las corre el meta-guard) → a mano,
`node docs/master/evidencias/SCRUM-1902/mutaciones.mjs`.

- **Reconciliación tras el merge del motor (#3563), 4-dic:** el guion vivía en `scripts/scrum1902-mutaciones.mjs`
  con su lista propia y su `spawnSync`, y el obligatorio lo tumbó por SCRUM-1480f (script sin fila en
  dos-equipos.md §3.3) y SCRUM-1349 (heredaba el entorno). Regla 41: se cura el código, no el guard. Las 5
  mutaciones pasan al test como `MUTACIONES_QUE_ME_TUMBAN` (cada una nombra el caso que tumba) y el guion se
  muda a `docs/master/evidencias/SCRUM-1902/` con las piezas de la casa (patrón de SCRUM-1737).

- **Regresión dirigida** (los ficheros que nombran `quotesView`, `quoteMargen`, `styles.css`, `renderQuotesView`,
  `textoMargen` o `margenDeLinea`): **212 ficheros, 1.834 casos**, en 5 lotes de ≤50: 1.830 pass · 1 skipped (lote 1)
  · **3 fallos**, los tres el mismo censo de nodos de `renderQuotesView` (`scrum697` y dos de `scrum698`): 268 → 269.
  Por IDENTIDAD, medido en el banco: el +1 es `div.quote-margen-vivo`, oculto y sin hijos sin base del documento. Las
  tres cifras se suben a 269 con su línea de explicación, como hizo SCRUM-1807e (r41: el censo pide anotar cada alta;
  no se relaja nada). Re-corridos: 31/31 (`scrum697` + `scrum698` + el de 1902). `guards:entrada`: 17 en verde.

**No medido:** yaqu.app (hasta que 1898b y esta rama estén en `main`); la suite completa (va en el CI). Abierto,
sin decidir aquí: una línea de **suplido** sin coste cuenta como «falta el coste» igual que cualquier otra.
