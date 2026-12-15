# SCRUM-1890 · `HEAVY_MS` recalculado con la regla de su propio fichero: de 45 a 92 min, y el TTL derivado de 55 a 102 (J6) · 15-dic

**Medido contra:** `origin/main` = `67d103faa8391f7a0663817941a2fde6d32711cb` · 2026-12-15T05:06:57Z (cabecera `Date:` de GitHub)

Versión: 1.8
Carril J6 (etiqueta `area-j6`). `scripts/_timeouts-tanda.mjs`: sin cerradura (fila general de `scripts/`, `node scripts/carriles.mjs de`); el test de SCRUM-265 y este registro, de quien trabaja el ticket. Sesión jv-j6hk.

## PASO 0

0 commits en `origin/main` con «SCRUM-1890», 0 ramas de 194 casan `^scrum-0*1890[a-z]?-`, 0 ficheros lo citan; `gh pr list --search 1890` solo devuelve el PR #1890 (otro ticket: control positivo de que la búsqueda responde). La fuente del dato sigue en disco: `cobroflash-jv-j6gy/.claude/evidencia-tanda.json` (342.707 B) → `commit d15e6c27b…`, `terminadaEn 2026-11-30T10:12:10.635Z`, `ficheros 1855`, `margenes.qa = {durMs: 3669468, limiteMs: 10800000}`. Leído, no re-medido: una tanda real no se ha corrido aquí.

## Rojo primero (`tests/scrum265-timeouts-tanda.test.mjs`, 8 casos)

Con `MEDIDO.qaPeorCompletadoMs = 3_669_468` y el código de main (`HEAVY_MS = 45 * 60 * 1000`): 7 pass · 1 fail.

    ✖ SCRUM-265 · el límite del bloque pesado deja margen real sobre lo medido
      🔴 el límite del bloque pesado (45 min) deja al hijo «qa» corriendo al 135.9 % de su tiempo.
        La peor duración conocida es 3669468 ms y se exige al menos un 30 % de margen, o sea 87 min.

El dato del 2-ago se queda en el test como historia (`qaPeorCompletado2agoMs`). bot y a55 del 30-nov (30.586 y 6.805 ms) quedan por debajo de los del 2-ago: `LIGHT_MS` no se toca.

## La cifra: recalculada, no elegida

La regla del PUNTO 1 del fichero, escrita como cuenta: **1,5× el peor caso conocido** (que queda al 2/3 ≈ 66 %), redondeado al minuto hacia arriba. Es la regla que se usó porque reproduce el número que salió de ella:

    2-ago-2026   1.792.800 ms × 1,5 = 44,82 min → 45 min  (el 45 que había; 66,4 %)
    30-nov-2026  3.669.468 ms × 1,5 = 91,74 min → 92 min  (el peor caso, al 66,5 %)

**Corrijo la cifra del encargo y del ticket (~93):** sale de «peor / 0,66», que con el dato del 2-ago da 46, no 45; es el redondeo de la regla, no la regla. Diferencia: 1 min.

**Decisión: derivada en código, no literal.** `HEAVY_MS = ceil(QA_PEOR_CONOCIDO_MS × CRECIMIENTO_ADMITIDO / minuto) × minuto`, con las dos constantes sin exportar y el dato con su fecha. Descartado el literal con la cuenta en un comentario: el comentario y el número divergen en cuanto alguien toca uno. El test NO importa el dato: su `MEDIDO` es copia independiente, o el límite se juzgaría a sí mismo.

## Lo que arrastra

- `ttlParaTanda(HEAVY_MS)` = 102 min (era 55). La fórmula de SCRUM-266 (`max(45, límite + 10)`) y el suelo de la CLI (`TTL_POR_DEFECTO_MS`, 45) no se tocan.
- El compromiso que el runner publica antes del hijo QA (`refrescarTurno`, SCRUM-249) es `timeoutDe(qa) + 10` = 102 min, y la duración prevista que anuncia sube de 60 a 107 min (suma de límites: 92 + 3 × 5).
- **Coste declarado, no medido:** un turno huérfano a mitad del bloque QA bloquea a las demás sesiones hasta ~47 min más que con 45. Hoy se suelta a mano con `marcar-staging.mjs` (`docs/RUNBOOKS.md`, «Si MATAS la tanda»).
- Tests de 188 y 266: sus TTL (30, 35, 36, 60 → 45, 70…) son entradas explícitas, no derivadas de `HEAVY_MS`; siguen verdes sin tocarlos. 265 sigue fijando `ttl === HEAVY + 10`.
- `scripts/staging-gated.mjs` importa el número y no se toca. `_margen-tanda.mjs` no tiene umbrales en %: solo calcula el porcentaje al leer.

## Docs, editados en sitio (mismo número de líneas: 951 y 1092)

- `docs/QA/SUITE_REGRESION.md:215` — la pantalla de ejemplo dice «caduca solo en 1h 42min» (lo que imprime `formatearDuracion(TTL_MS)` hoy).
- `docs/QA/SUITE_REGRESION.md:229` y `:231` — el TTL derivado (102) frente al suelo de la CLI (45), y la línea del override: un árbol anterior a SCRUM-1890 necesita `GATED_CHILD_TIMEOUT_MS` para una tanda real de ~1.850 ficheros (el 30-nov iba con `10800000`, dato medido, no recomendación).
- `docs/RUNBOOKS.md:399` y `:441` — «caduca a los 45 min» pasa a «hasta 102 min si murió en el bloque QA», con la misma línea del override.

## Verde

Sobre el commit 88fb41dcc, en local:

- `tests/scrum265-timeouts-tanda.test.mjs`, `scrum265-margen-en-recibo`, `scrum266-ttl-desatado` y `scrum188-turno-staging`: 44 casos · 44 pass · 0 fail · 0 skip.
- `npm run build`: salida 0 (con tipos, sin `--noCheck`).
- Tanda dirigida del encargo, 11 patrones que casan 15 ficheros (265 ×2, 188 ×4 —188, 1881, 1885, 1886—, 266, 1294, 267, 237, 700 sin filtro, 419, 719, 976, 189-): 148 casos · 146 pass · 0 fail · 2 skip · 0 cancelled. Los 2 skip son de SCRUM-1881, «sin LIBRO_PG_URL (banco desechable): corre en el check obligatorio del CI».
- `npm run guards:entrada`: 187 · 187 pass · 0 fail.
- `npm run pre-push`: 39 ficheros (17 + 22 + registros traídos de main), 187 + 170 casos, 0 fail, salida 0.
- La suite entera NO se corrió en local: no cabía en el contexto. Lo dije antes de empujar y el orquestador decidió que la juzgue el check obligatorio del PR.

## Lo que queda fuera

- La varianza entre tandas: el peor caso es UNA medición.
- El coste real del TTL más largo en un turno huérfano: se declara, no se mide.
- **Hallazgo, sin arreglar (fuera del encargo: tocaría el runner):** el margen del recibo (SCRUM-265 punto 3) se calcula contra el límite EFECTIVO, override incluido. La tanda del 30-nov registró `qa` al 34 % (3.669.468 / 10.800.000), cuando contra el límite por defecto iba al 136 %: con override, el recibo no puede avisar de que el defecto ya no alcanza.

A9: comprobación → `tests/scrum265-timeouts-tanda.test.mjs`
