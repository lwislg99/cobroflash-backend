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

## Tramo 2 (S2, 9-dic-2026) · ④ Cuatro excels raros (holdouts sintéticos) para el banco

**Medido contra:** `origin/main` = `85d6ec5f51a6204474306ced8057cc1bdf504ab4` · 2026-12-09T09:29:38Z (cabecera `Date` de GitHub)

Versión: 1.10 (SCRUM-1973) · rama aparte (`scrum-1975b-holdouts-banco`, apilada sobre la de la pantalla porque el registro es este mismo fichero), por decisión del
orquestador (SCRUM-1656 c.23296).

### Qué se entrega

Cuatro holdouts en `tests/fixtures/banco-ia-importador/`, con el formato de los existentes (`H_CSV` +
`H_ESPERADO`, campos `name · mobile · phone · email · taxId · billingAddress · billingPostalCode ·
billingCity`). **100 % sintéticos:** nombres inventados, `@example.*`, NIF/CIF con su letra de control
calculada. Nada del PILOTO-1 (repo público).

| fichero | forma rara | filas CSV | esperados |
| --- | --- | --- | --- |
| `holdout5a.mjs` | columnas GIRADAS (email primero, nombre al final) + fila sin nombre | 6 | 4 |
| `holdout5b.mjs` | encabezados en MAYÚSCULAS y abreviados («NOM.», «TLF.», «C.P.», «D.N.I./C.I.F.») + título | 7 | 4 |
| `holdout5c.mjs` | MEZCLAS: «móvil / fijo» en una celda, CP y ciudad dentro de la dirección, notas, fila de total | 5 | 3 |
| `holdout5d.mjs` | encabezados en INGLÉS, nombre partido, columnas que sobran, una fila REPETIDA | 5 | 3 |

### Lo que NO hace (y de quién es)

🔴 **NO están registrados** en el instrumento (`tests/_banco-ia-importador.mjs`, sha256 congelados de
SCRUM-1949): el congelado es del dueño del instrumento, **carril J / SCRUM-1947**. Hasta que lo registre, el
banco no los mide. Medido: con ellos en la carpeta, `scrum1949` + `scrum1950` → 16 tests, 16 pasan, 0 fallan.
`H_ESPERADO` es la respuesta CORRECTA que debería dar el importador, no la salida del motor de hoy.

A9: sin fallo que generalice — nada se torció: los ficheros salen de un generador con los NIF calculados, para que ningún esperado dependa de un NIF con letra mal puesta
