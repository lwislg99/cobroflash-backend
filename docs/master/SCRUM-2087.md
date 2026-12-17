# SCRUM-2087 · `main` en rojo: el test del importador no veía dos errores del servidor

## SCRUM-2087 · S2 · el lector de errores del caso ⓪ lee también los ternarios · rama `scrum-2087-lector-de-errores-del-importador`

**Medido contra:** `origin/main` = `eb2ddd2c22d3933b7340c18e35d458f980fd83bb` · 2026-12-17T18:37:50Z (cabecera `Date:` de GitHub)

A9: comprobación → `tests/scrum2050d-pantalla-importador.test.mjs`

Mutaciones: catálogo → `tests/scrum2050d-pantalla-importador.test.mjs`

### Qué pasaba

El caso ⓪ de `tests/scrum2050d-pantalla-importador.test.mjs` (PR #3734) saca los códigos de error de
`src/modules/system/domain/importadorCatalogo/peticion.ts` y exige que la pantalla traduzca cada uno. Los buscaba con la forma
`no(400, 'código')`. El PR #3735 (SCRUM-1956t) escribió dos en un ternario, `no(400, e instanceof FormatoNoAdmitido ?
'formato_no_admitido' : 'fichero_ilegible')`, y el test dejó de verlos: «🔴 CIEGO: leo 8 errores», con un mínimo de 10. Cada PR pasó
su CI sin ver al otro, y el rojo apareció en `main`. La pantalla traduce los dos: el profesional no lo ha notado.

### Qué cambia

Solo el test. El lector recoge todos los códigos que haya dentro de `no(…)`, también los de un ternario, y vuelve a leer 10. El mínimo
sigue en 10 y no se quita ninguna comprobación: lee más y pide lo mismo. Una mutación nueva en su catálogo: si la pantalla deja de
traducir `formato_no_admitido`, el caso ⓪ cae.

**OK del orquestador a tocar este guard**, 17-dic-2026: no baja el umbral, no añade excepciones y no recorta el ámbito (regla 41), y va
con su ticket (regla 37).

### Aceptación → dónde se ve

| aceptación | dónde se ve |
|---|---|
| ⓪ en rojo contra `main` | medido en `eb2ddd2c2`, antes del cambio: 14 de 15, «leo 8 errores» |
| ⓪ en verde con el arreglo, leyendo 10 | `tests/scrum2050d-pantalla-importador.test.mjs`: 15 de 15 |
| la mutación de `formato_no_admitido` cae | su catálogo `MUTACIONES_QUE_ME_TUMBAN`; corrida a mano: «`formato_no_admitido` cae al texto genérico» |
| la tanda sale verde | el CI del PR de esta rama |
