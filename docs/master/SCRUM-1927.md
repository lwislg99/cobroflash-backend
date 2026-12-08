# SCRUM-1927 · El distintivo ✦ de procedencia de la IA, como pieza propia (S2)

**Medido contra:** `origin/main` = `4def34d895198bc7204ac8ffc0dbbfb6fd30a98c` · 2026-12-04T12:43:21Z

Versión: Tu IA (SCRUM-1936)

**Skill UI:** cargada (yaqu-premium-ui, antes de tocar `public/`)

A9: sin fallo que generalice — un tropiezo del banco cazado en el primer verde: el mini-DOM no guarda el texto suelto entre dos elementos (`<span>✦</span> sugerido` se leía «✦»). Se curó en el componente (la palabra va en su propio `span`, también mejor en el navegador), no en el test.

Puesto S2, encargo del orquestador (cabecera del 4-dic; firma SCRUM-1656 c.21408, delegación c.21978), ADELANTADO por orden del fundador (botón «Adelanta el iconito ✦ ya», 4-dic 12:08Z). Rama `scrum-1927-distintivo-ia`. Espec: el ticket SCRUM-1927 y sus 4 candados. Sin esquema, sin rutas nuevas, sin dependencias.

## Textos

- **Lienzo D5** (`LIENZO-D5-TEXTOS-IA.md`, sha256 `774eecec51baace22c97d097ad26fff2d16af5a4dc33c2fb4d76cae5d52708b9`, comprobado antes de copiar), **firma nº46 c.23172**: se usan SOLO T5 «✦ sugerido», T6 (aria-label) y T7 (tooltip). Ficha `docs/microcopy/2026-12-04-SCRUM-1927-distintivo-ia.md`.
- **Firma nº49 c.23190** (a pregunta de S2: con el chip al lado se veían dos ✦): sale SOLO el glifo inicial de «✦ Sugerencia: {campo}» y «✦ Sugerencia automática: no cambia nada hasta que la eliges.» (nº40); el ✦ lo pone en exclusiva el componente. Ficha `docs/microcopy/2026-12-04-SCRUM-1927-sugerencia-sin-glifo.md`. En la ficha de nº40 (`2026-12-03-SCRUM-1905-…`, del puesto S2) esas dos líneas pierden el `>` y quedan como «lo que había antes», con la referencia a nº49: es la salida que el propio guard SCRUM-514 prescribe para un texto sustituido (con el `>` puesto contaba como firmado y no aplicado).

## Qué se hizo

- **`public/dashboard/js/distintivoIA.js`** (nuevo) — `window.distintivoIA.procedencia(origen)` devuelve el chip como HTML **solo** si `origen === 'ia'`; con cualquier otro valor, `''`. El candado ④ vive DENTRO del componente, no en cada llamada. Marcado: `span.ia-procedencia` con `role="img"`, `tabindex="0"` y `aria-label` T6; el ✦ en su `span` con `aria-hidden`; la palabra «sugerido»; el tooltip T7 en `span.ia-procedencia__ayuda` (`aria-hidden`: ya lo dice T6). Escape cierra el tooltip (WCAG 1.4.13). Listo para el asistente y el dictado: una llamada, sin re-obra.
- **`styles.css`** — bloque «SCRUM-1927 … fin SCRUM-1927», solo tokens (Verde Tinte y su tinta, `--ring`, `--ink`, `--shadow-md`, `--r-full`/`--r-md`), tooltip con `:hover` **y** `:focus-visible`, `prefers-reduced-motion`.
- **`DESIGN.md`** — §5 «Distintivo ✦ de procedencia»: tokens, accesibilidad y dónde NO va (candado ③).
- **Primer uso: la vista previa del importador** (`importadorVistaPrevia.js`). El servidor ya mandaba `cerebro.origen` ('ia'|'codigo') en la respuesta de `/import/analizar` (`...plan`): no se tocó ni la ruta ni el motor. La pantalla guarda el `origen` de la PRIMERA propuesta y pinta el chip en la leyenda de la propuesta y junto a cada sugerencia de columna. Elegida la sugerencia, el botón y su ✦ se van. Sin origen 'ia' no se ofrece la sugerencia.
- Carga: `index.html` (antes de `importadorVistaPrevia.js`), `sw.js`, y en el banco la LISTA (`SCRIPTS_DEL_DASHBOARD`) y el ORDEN (`DEPENDENCIAS_DE_CARGA`) declarados.
- En producción el cerebro es «ninguno» (`origen: 'codigo'`): hoy ningún comercio ve el ✦. Se ve con un cerebro que conteste.

## Los cuatro candados → su caso en `tests/scrum1927-distintivo-ia.test.mjs`

| Candado | Caso |
|---|---|
| ① jamás en un documento que sale del negocio | el componente solo lo carga `dashboard/index.html`; `src/` (PDF, WhatsApp, correo, página del cliente) no lleva el ✦ ni sus textos (población declarada: >200 ficheros) |
| ② jamás junto a nada fiscal | los consumidores van en una lista cerrada con su motivo; ninguno es factura/VeriFactu/fiscal/PDF/WhatsApp |
| ③ un componente, tokens, aria y tooltip firmados, no solo color | T5 visible, T6 aria-label, T7 tooltip, `role`, `tabindex`, glifo `aria-hidden`; CSS sin colores a mano, con hover+foco, anillo y reduced-motion; nadie más escribe `ia-procedencia`, T6 ni T7; la ficha cuenta como aprobada; DESIGN.md lo nombra |
| ④ un ✦ sin `origen: 'ia'` es mentira | 13 orígenes falsos (`codigo`, `ninguno`, `IA`, `' ia'`, `true`…) → `''`; en el importador, sugerencia presente pero `origen: 'codigo'` → cero ✦ |

## Rojo primero y mutaciones

- **Rojo** (componente ausente, antes de escribirlo): 11 casos, **7 en rojo** — los cuatro negativos pasaban ya, como debe ser sin componente.
- **Verde:** `scrum1927` + `scrum1905b` → 25/25 (`scrum1905b` ajustado a la firma nº49: el botón dice «Sugerencia: Nombre» y hay 2 chips con cerebro, 0 sin él).
- **Mutaciones** (aplicadas y restauradas): M1 `if (!origen)` en vez de `origen !== 'ia'` → 2 rojos; M2 quitar el chip de la sugerencia de columna → 1 rojo.

## Fuera de esta pieza

- La **marca** (T1-T4: «Asistente ✦» del menú y la cabecera de su vista) va con la vista del asistente.
- «✨ Generar sugerencias» de `aiQuoteAssistant.js` (lienzo §F.1) **no se tocó**: cambiar ✨ por ✦ pide su propia firma.

## 8-dic · la cola a verde (S3)

- Merge de `origin/main` (50787fcf7), limpio. El cliente de Prisma del árbol era anterior al esquema
  de main (`parteTramo`): regenerado con `./node_modules/.bin/prisma generate` (directorio propio, no
  compartido según `npm run topologia`).
- Rojo REAL de la rama en el CI del 4-dic:
  · **scrum666b** — `.ia-procedencia__texto` se pintaba sin regla. No la lee nadie (ni JS ni tests) y
    hereda todo del padre: se quita la CLASE y queda el `<span>`, mismo render. No se añade a
    `CONOCIDAS` (lista de herencia, sólo baja).
  · **scrum1306** — las dos búsquedas de ficha de `scrum1927-distintivo-ia` iban por
    `.ruta.replace(…).endsWith(…)`, que el censo cuenta «por ticket». `a.ruta` ya es relativa con `/`:
    ahora `a.ruta === '<ruta exacta>'`, la forma fuerte que pide el guard.
- Local tras el arreglo: scrum1306 + 666b + 1927 + 1905b 38/38 · scrum411 + 652d + 683b + los de la rama 74/74.
