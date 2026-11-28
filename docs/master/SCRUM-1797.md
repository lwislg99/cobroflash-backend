# SCRUM-1797a · «Duplicar» pierde `docFields` — mitad de SERVIDOR (punto 2, S1)

**Medido contra:** `origin/main` = `e602f08946427f3300970666070182e799f484e3` · 2026-11-28T19:38:05Z

Versión: 1.1 (SCRUM-1835)

A9: sin fallo que generalice — el test se vio caer en rojo por el defecto (no por el suelo) antes del arreglo, y la mutación del catálogo lo tumba.

Puesto S1. Rama `scrum-1797a-docfields-en-detalle`. Encargo del orquestador (28-nov): **solo el punto 2, la mitad del
servidor** — añadir `docFields` a la proyección de `GET /admin/quotes/:id` (`getQuoteDetailAdmin`, `quoteAdmin.ts`), y nada
más. El editor que APLICA la elección al duplicar (`quotesDetailView.js` / `quotesView.js`) es de S2, que lo hace detrás.
Los puntos 1 y 3 (vista previa) son de S2 y no se tocan aquí.

Nada en `public/`. No cambia ningún texto que vea el usuario: sale un campo más en el JSON del detalle.

## Qué pasaba

`docFields` (A20.4; `prisma/schema.prisma`, `Quote.docFields Json?`) guarda qué datos del cliente salen en el documento
(nombre, teléfono, NIF, email y, desde SCRUM-589, `usarRazonSocial`). El servidor lo guarda (`quotes.routes.ts:207`) y el PDF
lo obedece (`presupuestoParaPdf.ts:133`). La proyección explícita del detalle no lo traía, así que «⎘ Duplicar» —que copia lo
que devuelve ese GET— no podía conservar la elección (SCRUM-1785 c.22265). Cuarta vez del mismo defecto: SCRUM-888d
(descuento global), SCRUM-1187 (cabecera y pie), SCRUM-1180 (cláusulas excluidas).

## El cambio

`src/modules/system/quoteAdmin.ts`, en la proyección de `getQuoteDetailAdmin`, detrás de `clausulasExcluidas`:

    docFields: quote.docFields ?? null,

`null` = el presupuesto no guardó elección; la clave viaja SIEMPRE (forma estable), como `docHeaderText`/`docFooterText`.
No toca la consulta (el `findFirst` ya trae la fila entera con `include`) ni la tenencia.

## ROJO primero, luego verde — contra Postgres DESECHABLE, por la ruta real

Banco: cluster propio en el scratchpad de la sesión, `127.0.0.1:55797/yaqu_s1_test` (PostgreSQL 16.4), esquema desde
`migrate diff --from-empty` del `schema.prisma` de la rama (36 tablas de 36 modelos). Test:
`tests/scrum1797a-docfields-en-detalle.test.mjs` — carga el router REAL de `dist` y ejecuta el handler de `GET /:id` con una
sesión de propietario (`reqDeSesion`); pasa por `puedeVerElPresupuesto`, la proyección y el resto del handler. El arnés
exige que la ruta no tenga middlewares propios (si los tuviera, se los saltaría: SCRUM-1344).

| cuándo | caso | resultado |
|---|---|---|
| sin arreglo (`dist` de `e602f0894`) | ① el GET devuelve la elección | ✖ `«Duplicar» la perdería (undefined)` — suelo (200, id, líneas) en verde |
| sin arreglo | ② control: sin `docFields` → clave con `null` | ✖ `sin docFields la clave desaparece` |
| sin arreglo | ③ regla 2: otro comercio → 404 (con control: el dueño sí ve 200) | ✔ |
| con arreglo | ①②③ | ✔ 3 de 3 · fail 0 · skipped 0 |
| sin `LIBRO_PG_URL` | ①②③ | skipped 3 (motivo literal en cada `test`), exit 0 |

Declarado en `GATEADOS_DECLARADOS` de `tests/scrum419-ci-declara-lo-que-no-corre.test.mjs` con 3.

Mutaciones: catálogo → `tests/scrum1797a-docfields-en-detalle.test.mjs`

## Lo que este verde NO es

- No es «Duplicar conserva las casillas»: eso pide además que el editor aplique `docFields` desde la plantilla (S2). La
  aceptación del ticket («Duplicar conserva las casillas») NO se cumple con esta mitad sola.
- No mide la pantalla ni yaqu.app: mide el JSON del GET contra un Postgres de verdad.
