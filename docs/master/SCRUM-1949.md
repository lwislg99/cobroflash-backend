# SCRUM-1949 · 1.6·IA① — El banco de la IA dentro de la suite, contra el `motor.ts` REAL (S5)

**Medido contra:** `origin/main` = `94ede414ab316817db4d97b279b9396dd1e07814` · 2026-12-04T16:03:04Z

Versión: Tu IA (SCRUM-1936)

A9: sin fallo que generalice — un tropiezo de entorno sin consecuencia: el primer `git worktree add` chocó con un `.git/config` bloqueado por otra sesión; la rama nació igual, a `origin/main`, y el segundo intento la usó.

Puesto S5, encargo del orquestador (cabecera del 4-dic; firma SCRUM-1656 c.21408, delegación c.21978). **GO del fundador:** AUDITORIA-IA-4DIC.md §④ mejora 1 («top 1»), botón «Dale a las 3» de la página del fundador, 15:50Z del 4-dic-2026. Rama `scrum-1949-banco-al-ci`. Espec: SCRUM-1949 + AUDITORIA-IA-4DIC §R1/§④.1 + BANCO-HIBRIDO-IMPORTADOR.md (los dos fuera del repo). Sin esquema, sin dependencias, sin texto visible.

## El problema (AUDITORIA-IA-4DIC §R1)

El banco del importador vivía fuera de git y medía una COPIA de laboratorio (`hibrido/v4.mjs`), no el `motor.ts` de main. Ningún PR del motor o del cerebro pasaba por él, y el `acierto: 0.5` de `REGISTRO_TAREAS['importador.mapeo_columnas']` era la medida de un programa que no está en producción.

## Qué se hizo

- **① Los holdouts al repo:** `tests/fixtures/banco-ia-importador/` con H, H2, H3a, H3b, H4a y H4b (`.mjs`) y `holdout4b.xlsx`, **copiados byte a byte**: sus sha256 los fija el instrumento y coinciden con los que el banco de fuera dejó congelados (H4a `d4fcd42b…`, H4b `875414…` + xlsx `c1042d1c…`, los de `resultados/h4-runner-congelado.txt`). **100 % sintéticos** (cabecera de cada fichero; `@example.*`, NIF de relleno). Nada del PILOTO-1: ni el `piloto1/` ni la «PRUEBA REAL 3-dic» entran, porque el repo es público.
- **Las cintas de Qwen:** `cintas-qwen.json`, el primer intento (rep 0) de `qwen2.5:7b-instruct` con el prompt de la v4 sobre cada juego, sacado de `v4-dev-…`, `v4-ciego-H3-…` y `h4-ciego-…` (sha256 de cada fuente dentro). **Solo el mapeo** (rol por columna y cabecera): ni una celda. Se reproducen con el adaptador «falso» de `crearCerebro`.
- **El instrumento:** `tests/_banco-ia-importador.mjs`. Pasa cada juego por `leerFichero` → `analizar` → `planConMapeo` de `dist/` (el xlsx entra por la lectura REAL de xlsx, no por un conversor de laboratorio) y lo puntúa con el corrector del banco (8 campos por cliente). Dos adaptaciones, declaradas en su cabecera: ① el teléfono se compara sin el `+` inicial (el motor guarda `34600…`, forma de SCRUM-884); ② la variante `nifValido` recalcula el control de los NIF de relleno, en la tabla y en el esperado. La `talCual` mide los bytes congelados sin tocar.
- **El test:** `tests/scrum1949-banco-ia-importador.test.mjs`, 8 casos: población (6 juegos, 65 clientes, 520 puntos, sha256, una cinta por juego con el mismo nº de columnas que lee el motor); control positivo del corrector; control de la variante `nifValido` (la tal cual SÍ tiene NIF malos, la arreglada ninguno); control de `perdidasEnSilencio` (bajar la cabecera 3 filas en H4a da > 0); ley ① del motor (con la cinta, mismo mapeo y mismas filas); **③ el trinquete**; **④ el registro**; el historial del ancla.
- **② El trinquete, de dos mitades,** contra `tests/fixtures/banco-ia-importador/ancla.json`: por juego y variante, `puntos0`, `sobrantes0`, `perdidasEnSilencio0` (0 ediciones), `puntos1`, `sobrantes1` (mejor con UNA edición, oráculo exhaustivo como el de `h4.mjs`) y `puntosCinta`, `sobrantesCinta`, `edicionesCinta` (aceptando la cinta). **Empeora → rojo** («se arregla el MOTOR, no el ancla», regla 41). **Mejora → rojo también, hasta re-anclar**: cifras nuevas en `ancla.json` + una línea `AAAA-MM-DD · SCRUM-NNN · motivo` en su `historial`, que otro caso exige con ese formato.
- **④ El registro deja de copiarse a mano:** `ultimaMedida.acierto` tiene que ser EXACTAMENTE lo que el banco mide sobre H4 (H4a+H4b), tal cual, al primer intento. Re-anclado en `src/core/cerebro/cerebro.ts` a **0,045**, fuente `SCRUM-1949 c.23196`, `banco` que nombra el test; `umbral` 0,98 y `pruebaReal` intactos. La foto de `tests/scrum1924-cerebro-completo.test.mjs` pasa de `{2026-12-03, SCRUM-1879 c.23167, 0.5}` a `{2026-12-04, SCRUM-1949 c.23196, 0.045}`.

## Medido (SCRUM-1949 c.23196)

| juego | tal cual, 0 ed | tal cual, ≤ 1 ed | NIF válido, 0 ed | NIF válido, ≤ 1 ed | cinta Qwen (tal cual / NIF válido) |
|---|---|---|---|---|---|
| H | 8/80 | 69/80 | 78/80 | 78/80 | 7 / 21 (2 sugerencias) |
| H2 | 39/88 | 63/88 | 69/88 | 80/88 | 47 / 87 (3) |
| H3a | 23/88 | 72/88 | 87/88 | 87/88 | 23 / 87 (1) |
| H3b | 3/88 | 33/88 | 29/88 | 48/88 | 46 / 61 (3) |
| H4a | 8/88 | 78/88 | 88/88 | 88/88 | 8 / 88 (2) |
| H4b | 0/88 | 8/88 | 0/88 | 87/88 | 8 / 85 (3) |
| **total** | **81/520** | | **351/520** | | |
| **H4 → registro** | **8/176 = 0,045** | | **88/176 = 0,5** | | |

Sobrantes 0 y perdidas en silencio 0 en las 12 medidas.

**Lectura (MI LECTURA):**
- El 0,5 del registro no era el motor de main. Main, con los H4 congelados, acierta 0,045 al primer intento.
- La causa principal está medida: los NIF de relleno tienen la letra mal y el motor rechaza la fila entera (`nif_no_valido`). Con el control recalculado, H4 da 0,5.
- Que el motor rechace a un cliente entero por un NIF mal escrito es una decisión de producto de SCRUM-1905, del carril de S1. Aquí se mide, no se toca.
- H4b da 0 en las dos variantes porque la columna del nombre queda en `ignorar`. Con UNA edición sube a 87/88 con NIF válido.
- Aceptar a ciegas la cinta de Qwen empeora H con NIF válido: de 78 a 21. Es justo lo que la ley ① del motor evita, porque el modelo solo sugiere.

**Peso (③ de la cabecera):** ~0,5 s las 12 medidas, oráculo de 1 edición incluido (`node --test` del fichero: 0,78 s de pared). Muy por debajo de 20 s: **se queda en la tanda** y no necesita un script propio en el CI. El oráculo de 2 ediciones exhaustivo de `h4.mjs` (~11 000 planes por juego) NO entra, por ese peso.

**Rojo primero:**
- **④ contra el registro de main:** con `cerebro.ts` sin tocar, el caso ④ cae: «el registro dice 0.5 y el banco mide 0.045». Es R1, cazado por el test.
- **Mutaciones del motor:**

Mutaciones: catálogo → `tests/scrum1949-banco-ia-importador.test.mjs`

  Son las 2 de su `MUTACIONES_QUE_ME_TUMBAN`, sobre `dist/…/motor.js`, con la réplica `docs/master/evidencias/SCRUM-1949/mutar.mjs`. BASE verde; **2 de 2 mueren por su `cae`**, 0 ciegas, y el árbol queda restaurado byte a byte:
  - el móvil que empieza por 7 deja de normalizarse → `BAJA H/talCual.puntos0: 8 → 7`, y 5 cifras más;
  - el motor deja de comprobar la sugerencia contra el contenido → `BAJA H3b/nifValido.puntosCinta: 61 → 45`, con `edicionesCinta` 3 → 5.

**Verde, con build (`npm run build`, salida 0) sobre el último cambio:**
- `scrum1949` 8/8 + `scrum1924` + `scrum1905` + `scrum1905b` + `scrum1925` = 62/62, 0 saltados.
- `npm run pre-push`: 39 ficheros, salida 0.
- `guards:entrada`: 17 guards, salida 0.
- Los 5 de árbol entero que solo corren en el CI (SCRUM-1560): 38/38.

**La tanda completa NO la he corrido.** No tengo el turno del orquestador (A6.2). La corre el CI sobre el merge.

## Lo que NO hace este ticket

- No cambia el motor: ni el rechazo por `nif_no_valido` ni la cabecera de H4b. Son hallazgos para S1, y quedan en la tabla de arriba y en c.23196.
- No hace que el registro gobierne nada (`disponibles()` sigue sin leer `umbral`): eso es la mejora 2 de la auditoría (S1).
- No mete los ciegos nuevos (H5…). Siguen fuera hasta que se usen, como pide la auditoría.
- No mete la «pruebaReal» del PILOTO-1 (192 filas). Sigue siendo la medida de la copia v4 y en el registro se queda como estaba. Sus datos no pueden entrar en un repo público.
- Las cintas son de UN modelo y de UN prompt (los de la v4). Un prompt nuevo necesita cintas nuevas, que se graban fuera, con GPU, y se re-anclan.

## Aceptación → dónde se ve

| aceptación (literal) | dónde se ve |
|---|---|
| traer el banco al repo y al CI contra el motor real | `tests/scrum1949-banco-ia-importador.test.mjs` + `tests/_banco-ia-importador.mjs` (importa `dist/…/motor.js`) |
| holdouts sintéticos H a H4 | `tests/fixtures/banco-ia-importador/holdout*.mjs` + `holdout4b.xlsx` |
| las cintas de Qwen reproducidas con el adaptador «falso» | `tests/fixtures/banco-ia-importador/cintas-qwen.json`; `medirJuego` en el instrumento |
| corre en la tanda (o job propio barato) | en la tanda: `tests/*.test.mjs`, ~0,5 s |
| FALLA si el acierto baja del registrado | casos ③ y ④ del test; las mutaciones de `docs/master/evidencias/SCRUM-1949/mutar.mjs` |
| sin datos personales reales | cabeceras de los holdouts («100 % SINTÉTICOS»); las cintas solo llevan roles |
