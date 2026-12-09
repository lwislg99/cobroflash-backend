# SCRUM-1975 · Importador: jerarquía de la vista previa (qué pilló, qué no y qué propone la IA)

**Medido contra:** `origin/main` = `85d6ec5f51a6204474306ced8057cc1bdf504ab4` · 2026-12-09T09:29:38Z (cabecera `Date` de GitHub)

Versión: 1.10 (SCRUM-1973)

**Skill UI:** cargada (yaqu-premium-ui). Una pantalla (la vista previa de `importadorVistaPrevia.js`), motor
intacto. Sin componentes nuevos: el bloque de arriba reutiliza la lista `.imp-resultado` del resultado
final; el ✦ es `distintivoIA` (SCRUM-1927) tal cual. CSS nuevo solo con tokens de DESIGN.md (`--danger-ink`,
`--green-500`, `--brand-tint-ink`, `--neutral-200`), salvo el ámbar de texto `#b45309`, que es el mismo que
ya usa `.imp-fila-duda` para las dudas.

## Tramo 1 (S2, 9-dic-2026)

Literal del fundador (8-dic): «hacer más bonito y cómodo lo de importar cuando ya has añadido el excel» +
«poner la etiqueta de la IA YaQu».

### PASO 0 — medido (fuente)

- Los problemas (filas rechazadas y con duda) solo se veían en «Fila a fila», AL FINAL, bajo la tabla.
- El estado de cada columna solo se leía en su nota, columna a columna; no había un vistazo de conjunto.

### Obra

- ② **Arriba, bajo el recuento:** `#imp-problemas` — «Lo que no entrará» + una línea por motivo de las
  RECHAZADAS («{motivo}: {n}», motivos firmados de SCRUM-1905) y «{n} filas para revisar» (las que entran
  con duda). Las ignoradas no se cuentan como problema (títulos, vacías, la cabecera: ya las dice el
  recuento). Sin nada que decir, no se enseña.
- ① **Sobre la tabla:** «Columnas: N casadas · N con sugerencia · N sin destino» (sin las partes en 0), y cada
  `th` lleva `data-col-estado` con una marca de 3 px (verde casada · verde tinta con sugerencia · gris
  punteado sin destino). «Con sugerencia» = el mismo criterio que pinta el botón de la sugerencia (solo con
  origen 'ia'); al elegirla, pasa a casada.
- El ✦ NO se repite en la línea de columnas: lo lleva la leyenda que va justo debajo. Así lo pide además el
  test de 1905b/1927, que fija exactamente dos ✦ (leyenda + sugerencia) y prohíbe el glifo escrito a mano.
- Textos: firmados por delegación (SCRUM-1656 c.23296). Ficha:
  `docs/microcopy/2026-12-09-SCRUM-1975-jerarquia-importador.md`.

### ④ Excels raros para el banco

Decidido con el orquestador (c.23296): los 4 holdouts sintéticos (`.mjs`, H_CSV + H_ESPERADO) van en una rama
APARTE y su registro (sha256 en el instrumento de SCRUM-1949) es del carril J/1947. Rama y estado: anotados
en el ticket.

### Tests

- `tests/scrum1975-jerarquia-importador.test.mjs` (5): firma + ficha; sin cerebro, la línea y las marcas
  salen del plan del MOTOR real; con cerebro, la columna con sugerencia se cuenta aparte y pasa a casada al
  elegirla (y siguen siendo dos ✦); los problemas arriba, suman las rechazadas del recuento y van antes de la
  tabla; sin problemas, el bloque no sale.
- Local: 1975 + 1905b + 1927 + 1955 + 1941* + guards de microcopy (709, 726, 1194d, 283, 1157) → **76 tests,
  76 pasan, 0 fallan, 0 saltados**. Tanda completa local NO (RAM justa: la corre el CI).
- Mutaciones: catálogo → tests/scrum1975-jerarquia-importador.test.mjs
  (2 declaradas; corridas a mano con la BASE sin mutar en verde: las 2 MUEREN.)

- 🔴 **Cura tras el CI (#3607, 1 rojo):** SCRUM-985 — un comentario mío citaba la palabra «excel» del fundador en `public/`, donde ese guard solo admite su frase declarada. Se reformuló el comentario (la cita literal queda en el ticket). Local: 985 + 1975 + 1905b + 1927 → 36 tests, 36 pasan, 0 fallan.

A9: sin fallo que generalice — escribí el glifo ✦ en dos comentarios del fichero y el guard de SCRUM-1927 (que prohíbe el ✦ a mano en el importador) lo cazó al correr los vecinos antes del commit. Lo cubre ya ese guard
