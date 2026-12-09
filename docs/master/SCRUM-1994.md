# SCRUM-1994 · Rastro del gasto añadido desde el parte

**Medido contra:** `origin/main` = `85d6ec5f51a6204474306ced8057cc1bdf504ab4` · 2026-12-09T09:22:06Z (cabecera `Date` de GitHub)

Versión: 1.10 (SCRUM-1973)

**Skill UI:** cargada (yaqu-premium-ui). Sin componentes nuevos: el resumen es un botón fantasma de la casa
(`btn-ghost btn-sm job-toolbar-btn-44`, 44 px) junto a «+ Gasto»; la confirmación es el toast de siempre
(`showToast`). CSS: `.parte-gasto` pasa a fila flexible y `.parte-gasto-resumen[hidden]`. Sin `style=` nuevo.

## Tramo 1 (S2, 9-dic-2026)

Literal del fundador (9-dic, staging): «los gastos cuando los añades en un parte de trabajo como que se
añaden y no queda muestra de que se han añadido».

### PASO 0 — medido (fuente y banco)

- La confirmación YA existía: los dos modales (corto del operario, `abrirGastoCorto`; completo del jefe,
  `abrirAltaDeGasto` → `onSaved`) lanzan `showToast('✓ Gasto añadido a este trabajo.')`, también desde el
  parte (lo fija el test nuevo). Lo que faltaba es lo que QUEDA: el parte pasaba `alGuardar = null` y no
  enseñaba nada de los gastos del trabajo.
- La ficha del trabajo no tenía forma de abrirse en una pestaña pedida desde otra pantalla.

### Obra (solo pantalla; servidor intacto)

- `public/dashboard/js/gastosDelTrabajo.js`: `TEXTOS_GASTOS_EN_EL_PARTE` (firmados) y
  `resumenDeGastosEnElParte(gastos, veEconomia, moneda)` — '' sin lista, vacía o sin `resumenDeGastos`;
  importe solo a quien ve la economía y solo si todas las filas tienen importe legible y una moneda.
- `public/dashboard/js/parteDetailView.js`: junto a «+ Gasto», el botón `data-parte-gasto-resumen` (nace
  escondido); `atarGastoDelParte` pide `GET /admin/jobs/:id/gastos` (ruta existente) TRAS GUARDAR
  (`alGuardar`), y al pulsarlo lleva a la pestaña «Gastos» del trabajo.
- 🔴 **Límite, dicho:** NO se pide al ABRIR el parte. La primera versión lo hacía y tumbó dos tests ajenos
  (1938 y 1945), que fijan el contrato de SCRUM-1697: el parte abre con UNA petición. Regla 41: se cambió
  el código, no el guard. Por eso, al reabrir el parte el resumen no sale hasta el siguiente gasto; para
  enseñarlo al abrir haría falta que `GET /admin/partes/:id` trajera la cuenta (servidor: fuera de este
  ticket, que pide cero cambios de servidor). Propuesto como resto al orquestador.
- 🔴 **Cura tras el CI (#3605, 2 rojos):** SCRUM-366 (el parte pinta primario y empezó a nombrar
  `/admin/jobs/` → «superficie de Trabajo sin escalera») y SCRUM-731 (una regla `.clase[hidden]` nueva). Se
  arregló el código, no los guards: la ruta vive en `jobDetailView.js` (`pedirGastosDelTrabajo`) y el parte
  la llama sin nombrarla; la regla `[hidden]` se quitó (la global ya lo cubre). Local tras la cura: 366 +
  731 + 1994 + 1979 + 1938 + 1945 → 58 tests, 56 pasan, 0 fallan, 2 saltados; mutaciones 3/3 mueren.
- 🔴 **Segunda cura (#3605, 1 rojo):** SCRUM-666b — al quitar la regla `[hidden]`, la clase `.parte-gasto-resumen` se quedó sin ninguna regla («clase desnuda»). Se le dio una de verdad (`font-variant-numeric: tabular-nums`). Local: 666* + 731 + 366 + 1994 → 37 tests, 37 pasan.
- `public/dashboard/js/jobDetailView.js`: `abrirTrabajoEnPestana(jobId, clave)` — pestaña pedida de UN
  SOLO USO (como `altaAlbaran`, SCRUM-606), que manda sobre la recordada solo para ese trabajo.
- Textos: firmados por delegación (SCRUM-1656 c.23294): «{1 gasto | N gastos} en este trabajo» y, al jefe,
  « · {importe}». Ficha: `docs/microcopy/2026-12-09-SCRUM-1994-rastro-del-gasto.md`.

### Tests

- `tests/scrum1994-rastro-gasto-parte.test.mjs` (6): firma + ficha; al abrir no pide gastos y no hay
  resumen, y una carga fallida tras guardar no pinta nada; guardar desde el parte → toast de siempre y el
  resumen aparece (operario sin importe); el resumen (jefe con importe, fila ilegible sin él, vacío → '');
  el resumen lleva a `[77,'gastos']`; la ficha abre en «Gastos» y solo una vez.
- Local: los 25 ficheros de parte/ficha/fotos/gastos/textos (1994, 1979, 1982, 1938, 1945, 1974, 1768*,
  1898*, 1822, 917, 606, 1677, 1952, 1780, 1939, 1940, 1194d, 709, 726, 283, 1157) → **277 tests, 273
  pasan, 0 fallan, 4 saltados** (RUTAS sin `LIBRO_PG_URL`). `guards:entrada` en verde (código de salida 0).
  Tanda completa local NO (RAM justa: la corre el CI).
- Mutaciones: catálogo → tests/scrum1994-rastro-gasto-parte.test.mjs
  (3 declaradas; corridas a mano con la BASE sin mutar en verde: las 3 MUEREN.)

A9: sin fallo que generalice — la primera versión pedía los gastos al abrir el parte y rompía el contrato de una sola petición de SCRUM-1697; lo cazaron los tests de 1938/1945 al correr los vecinos antes del commit, que es justo para lo que están. Lo cubre ya ese contrato (y el test nuevo lo repite para los gastos)
