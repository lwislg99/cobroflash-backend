# SCRUM-2070 · el margen del recibo de la tanda se mide también contra el límite POR DEFECTO, y quien lee el recibo avisa (J6) · 15-dic

**Medido contra:** `origin/main` = `e69b41556be4433f715530ea7ba8d8d6f40dc561` · 2026-12-15T11:56:02Z (cabecera `Date:` de GitHub)

Versión: 1.8
Carril J6 (etiqueta `area-j6`). `scripts/staging-gated.mjs` es J6 (`dos-equipos.md:221`); `scripts/_margen-tanda.mjs` y `scripts/verificar-evidencia-tanda.mjs`, sin cerradura (fila general de `scripts/`); el test y este registro, de quien trabaja el ticket (`node scripts/carriles.mjs de`, consultado ANTES de escribir). Sesión jv-j6hl. Nace de SCRUM-1890 (c.23599, `docs/master/SCRUM-1890.md`).

## PASO 0

0 commits en `origin/main` con «SCRUM-2070»; 0 ramas de 190 casan `scrum-0*2070[a-z]?-` (positivo de la misma lista: `claude/pr-1190-20260915-1027` → 1); `gh pr list --search 2070` solo devuelve el PR #2070 (otro ticket); 0 ficheros de main citan «SCRUM-2070» ni `limitePorDefectoMs`. `limiteDe(hijo, 0)` (`scripts/_timeouts-tanda.mjs:166`) devuelve `HEAVY_MS`/`LIGHT_MS` según `pesado`: es el límite por defecto, leído en la función.

## Rojo primero (`tests/scrum2070-margen-contra-el-defecto.test.mjs`, 8 casos, contra el código de main)

El recibo del 30-nov fabricado: `{ durMs: 3669468, limiteMs: 10800000, limitePorDefectoMs: 2700000 }`. Literal:

    ℹ tests 8
    ℹ pass 0
    ℹ fail 8
    AssertionError [ERR_ASSERTION]: 🔴 _margen-tanda.mjs no exporta porcentajeDelDefecto: el recibo solo sabe medir contra el límite efectivo

Los otros tres rojos: `medirMargen` tiraba el cuarto argumento (`deepEqual`), y ni el runner ni el lector estaban cableados.

## Lo que cambia

- **El campo nuevo:** `margenes.<hijo>.limitePorDefectoMs` en `.claude/evidencia-tanda.json`. Lo escribe `scripts/staging-gated.mjs` con `medirMargen(t0, timeoutMs, Date.now(), limiteDe(h, 0))`. `medirMargen` solo lo añade si es un número: quien llama con dos o tres argumentos recibe lo mismo que antes (los `deepEqual` de `tests/scrum265-margen-en-recibo.test.mjs` siguen en verde).
- **Las piezas** (`scripts/_margen-tanda.mjs`): `porcentajeDelDefecto(margen)`, `superaElDefecto(margen)` e `informeDeMargenes(recibo)`. `textoDeMargen` imprime los dos porcentajes cuando el defecto difiere del efectivo («· 34% del límite · 136% del límite por defecto»).
- **Quien lee:** `scripts/verificar-evidencia-tanda.mjs` imprime, tras el veredicto y en toda pasada, un bloque «MÁRGENES de la tanda» con una línea por hijo y un `⚠️ AVISO <hijo>` cuando `durMs > limitePorDefectoMs`. **Es aviso, no rojo:** no cambia la salida del CLI. Una tanda verde con override sigue probando que los tests pasan; lo que dice el aviso es que el defecto se quedó corto.
- **Recibos viejos:** sin el campo → `porcentajeDelDefecto` da `null` (ni 0 ni el efectivo), el informe dice «sin límite por defecto en el recibo (anterior a SCRUM-2070): no sé si el override lo tapó» y no avisa. Sin `margenes` (anterior a SCRUM-265) o sin recibo, también lo dice: el informe nunca sale vacío.
- **De paso (mismo fichero):** la cabecera de `verificar-evidencia-tanda.mjs` decía «APAGADO, SIEMPRE sale 0»; `ACTIVO = true` (`_evidencia-tanda.mjs:168`) y sin recibo sale 1, medido. Corregida. `docs/QA/SUITE_REGRESION.md:278` decía lo mismo: editada en sitio (misma línea; hay registros que citan ese fichero por número).
- **No tocado:** `_timeouts-tanda.mjs` (solo se importa `limiteDe`), `_staging-lock.mjs`, `HEAVY_MS`, `LIGHT_MS`, `tests/scrum265-timeouts-tanda.test.mjs`, ningún recibo real. No se ha corrido ninguna tanda gateada: el recibo se fabrica.

## Verde

Los 6 ficheros de la familia (`scrum2070`, `scrum265` ×2, `scrum161`, `scrum199`, `scrum239`): 67 casos, 67 pass, 0 fail, 0 skipped. El test nuevo, 8/8.

**Dos rojos míos que cazaron los guards de suite, ya arreglados:** `tests/scrum719-el-suelo-de-los-doce.test.mjs` (SCRUM-1395 ②) tumbó mis dos `leerFuente` sin ancla (con el filtro ciego devuelven «» y una aserción sobre la nada pasa siempre): ahora anclan en `margenes[h.clave] = margen;` y en `process.stdout.write(mensajeVeredicto(`. Y SCRUM-1395b: el test no tenía ficha en `tests/_veredicto-mudez.json`; `npm run censo:mudez -- --escribir` la midió: `VIVO` (154 fichas, 1 medida ahora).

Después del arreglo: 10 guards de suite (`scrum1185`, `411`, `419`, `700`, `719`, `723`, `850`, `850b`, `237`, `976`) 125/125; `scrum189-citas-con-destino`, `scrum1294`, `scrum267`, `237`, `976` y el nuevo, 47/47; `npm run guards:entrada` 187/187 (17 guards); `npm run pre-push` 39 ficheros, salida 0; `npm run build` (con tipos) salida 0. **La suite ENTERA no se corrió en local**: 17 tramos y ~2.000 s no cabían en el tope de contexto de la sesión; manda el obligatorio del CI.

Nota para quien reparte: el glob `tests/scrum189*.test.mjs` del encargo casa también `scrum1890…1899` (76 rojos de `dist/` ausente en el árbol, ajenos); el fichero de SCRUM-189 es `tests/scrum189-citas-con-destino.test.mjs`.

## Lo que queda fuera (no medido)

Cuántos recibos históricos llevan override (no se han leído los de otros árboles). Que el CLI imprima el bloque se comprueba por el TEXTO del fuente, no corriéndolo contra un recibo fabricado: el CLI lee el recibo de su propio árbol, y escribir uno ahí es tocar un recibo real.

A9: comprobación → `tests/scrum2070-margen-contra-el-defecto.test.mjs`
