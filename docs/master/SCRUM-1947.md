# SCRUM-1947 · 1.8·P1 — El banco de exámenes de la IA: primer lote del banco J (J2)

**Medido contra:** `origin/main` = `908a9bffb8671d5fa935997f095bb61aaa870cde` · 2026-12-11T17:03:48Z (hora de GitHub; 0 commits por detrás).

Versión: El banco de la IA (SCRUM-1946). Sesión: jv-j2gj, carril J2. Decisión de Javier: c.23437 (papeles SINTÉTICOS, los fabrica una sesión J). Orden de Luis: c.23447 (subcarpeta `j/`, el instrumento de S se lee y no se modifica).

## Qué entra

- Cuatro holdouts 100 % sintéticos en `tests/fixtures/banco-ia-importador/j/`, con la forma de `holdout5d.mjs` (`H_CSV` + `H_ESPERADO` con los 8 campos de `CAMPOS`; móviles `+34 6xx/7xx`, fijos en `phone`, `@example.*`, NIF/NIE/CIF con el control calculado con `nifConControl` y comprobado con `nifEsValido`):
  - `holdout-j0.mjs` — **control positivo**: cabeceras canónicas, tres filas limpias.
  - `holdout-j1.mjs` — cabeceras abreviadas y en mayúsculas mezcladas (`TELF.`, `Dir.`, `C.P.`, `Población`, `D.N.I.`), separador coma, teléfonos `(+34) 612.47.10.01`, un fijo con puntos y un nombre en «APELLIDOS, Nombre».
  - `holdout-j2.mjs` — exportación de gestoría: fila de título y fila vacía antes de la cabecera, columnas vacías intercaladas, CP sin el cero (`8014`, `3001`), columna de saldo con «€» que sobra, una fila repetida en mayúsculas.
  - `holdout-j3.mjs` — cabecera genérica `Columna1…Columna6`, separador tabulador, nombre y teléfono en la misma celda, correos con mayúsculas y espacio final, un NIE X, un NIE Y y un CIF.
- El lector `tests/scrum1947-banco-j.test.mjs`: importa del instrumento SOLO lo que exporta (`medirJuego`, `CAMPOS`, `nifEsValido`, `VARIANTES`, `sha256`) y mide cada caso con `medirJuego` y una cinta VACÍA `{ columnas: [] }`. No hizo falta replicar el camino de 0 ediciones: `medirJuego` acepta la cinta vacía (medido con una sonda antes de escribir el lector). Las cifras de la cinta no significan nada aquí y no se anclan.
- La ancla `tests/fixtures/banco-ia-importador/j/ancla-j.json`: por caso, su sha256 y, por variante, `puntos0`, `total`, `sobrantes0` y `perdidasEnSilencio0`. ROJO si un caso baja (menos puntos, más sobrantes, más perdidas en silencio), si cambia el total o el sha256, o si hay un caso medido sin ancla. Un caso que SUBE sale en el TAP para re-anclarlo con su línea en `historial`; no es rojo (el trinquete de S, que pone rojo también la subida, no se ha copiado: el encargo pedía solo la bajada).

## Lo medido (población: 4 casos, 14 filas esperadas, 112 puntos por variante; banco J: puntos0 144 de 224)

| caso | forma | talCual puntos0 | nifValido puntos0 | sobrantes0 | perdidas en silencio | causa de lo perdido (`desglosa`) |
|---|---|---|---|---|---|---|
| J0 | control positivo | 24/24 (100 %) | 24/24 | 0 | 0 | — |
| J1 | abreviaturas, coma, «APELLIDOS, Nombre» | 24/32 (75 %) | 24/32 | 1 | 0 | `fila:importada_sin_emparejar` 8 |
| J2 | gestoría (título, huecos, CP sin cero, €, repetida) | 24/24 (100 %) | 24/24 | 0 | 1 | — |
| J3 | cabecera genérica, tabulador, nombre+teléfono | 0/32 (0 %) | 0/32 | 0 | 0 | `fila:rechazada:sin_nombre` 32 |

Las dos variantes dan lo mismo porque los NIF de estos casos ya llevan el control bien.

- **J1:** el motor lee bien las cabeceras abreviadas, la coma, los teléfonos con puntos y paréntesis y el fijo. Lo único que pierde es la fila «GARCÍA LÓPEZ, Marta»: la importa con el nombre tal cual, el corrector no la empareja con «Marta García López» (8 puntos) y cuenta como sobrante. **No es un fallo claro**: dar la vuelta a «APELLIDOS, Nombre» es una decisión de producto. Pregunta para S, no ticket.
- **J2:** la gestoría la acierta entera: salta el título, ignora las columnas vacías y el saldo, repone el cero del CP y descarta la repetida. La «perdida en silencio» es esa fila repetida, que el motor ignora con razón: `perdidasEnSilencio` del instrumento no distingue una repetida de una fila perdida. Observación para S (el instrumento es suyo).
- **J3: fallo claro.** Con la cabecera genérica, la primera columna (nombre y teléfono juntos) sale `ignorar`, igual que la dirección y la ciudad; las cuatro filas se rechazan `sin_nombre` y se importa 0 de 32. Se ve en la vista previa (rechazadas, no ignoradas), así que no es silencioso. Con UNA edición (el oráculo `puntos1` del instrumento, no anclado) llega a 16/32. **Propuesta de ticket al carril S** con `j/holdout-j3.mjs` como prueba: «con cabecera genérica, una columna "nombre + teléfono" no se reconoce como nombre y el fichero entero se rechaza».

## Rojo-primero

- Con la ancla escrita con 1 punto más de lo medido en cada caso y variante, el test de la ancla cayó con 8 regresiones (4 casos × 2 variantes), salida 1. Después se escribió la ancla real: 4/4 en verde.
- Queda como caso permanente del propio test («rojo-primero permanente»): contra una ancla exacta construida con lo medido da 0 regresiones; con +1 punto, una por caso y variante; con un sha256 cambiado, una; con un caso sin ancla, una.
- Control positivo: J0 tiene que dar `puntos0 === total` y 0 sobrantes en las dos variantes; si falta el fichero, el test dice CIEGO y cae. **No lo he comprobado quitando el fichero**: está leído en el código del test, no ejecutado.

## Lo que NO se ha hecho

- Partes ② (presupuestos) y ③ (fotos de tickets `gasto-*`): no hay motor que las lea (c.23447). El ticket sigue En curso.
- No se ha tocado `tests/_banco-ia-importador.mjs`, `holdout5d.mjs`, `cintas-qwen.json`, `ancla.json` ni `motor.ts`.
- **Pregunta para Luis:** los holdouts `holdout5a.mjs`…`holdout5d.mjs` siguen sin registrar en `JUEGOS` del instrumento (medido en `origin/main` 908a9bffb: `JUEGOS` lleva H, H2, H3a, H3b, H4a y H4b). La cabecera de `holdout5d.mjs` dice que registrarlos «es del carril J/1947»; la orden de Luis de hoy (no modificar el instrumento) manda. ¿Los registra S, o autoriza a J a hacerlo?

Error propio: mi primera versión del caso «rojo-primero» medía contra el `ancla-j.json` del disco, y con la ancla inventada caía también él; ahora construye su propia ancla exacta con lo medido y no depende del fichero.

A9: comprobación → `tests/scrum1947-banco-j.test.mjs`
