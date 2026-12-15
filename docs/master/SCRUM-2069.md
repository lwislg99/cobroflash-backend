# SCRUM-2069 · meta-guard en cuatro partes

**Medido contra:** `origin/main` = `67d103faa8391f7a0663817941a2fde6d32711cb` · 2026-12-15T04:58:06Z (cabecera `Date:` de GitHub)
A9: comprobación → `tests/scrum267-ancla-de-medicion.test.mjs`

*Error propio:* el primer push salió sin «Medido contra» y el CI lo paró aquí; el guard existía, el fallo fue dar `guards:entrada` por verde antes de escribir el registro.

**Qué:** la matriz del job `meta-mutaciones` pasa de 3 a 4 partes en `.github/workflows/ci.yml`
(`name`, `matrix.parte`, `META_PARTE: .../4`, `--juntar meta-partes 4`) y el bloque de comentario
SCRUM-1620b lo dice. `tests/scrum1620b-la-matriz-del-ci.test.mjs`: solo sus dos mutaciones declaradas
(`de:`) siguen el texto nuevo; su comprobación «el K de la matriz, `META_PARTE` y `--juntar` casan» no se toca.

**Por qué:** el run de main 49455043820 cayó en «meta-guard · parte 2 de 3»: la parte agotó su
presupuesto de 1695 s con margen 0, y el propio script recomienda más partes.

**Comprobado:** `node --test` de scrum1620b, scrum1620, scrum1643, scrum1324 y scrum812 (31 de 31 en verde);
`npm run guards:entrada` (17 guards, 187 tests, en verde).

**NO cambiado (pendiente, decisión aparte):** `scripts/vigia-silencio-de-main.mjs` línea 101
(`PARTES_DEL_META_GUARD`) sigue con «parte N de 3», y su test scrum1324 lo ata a un historial congelado.
Con las partes «de 4» el vigía las verá como SIN-DECLARAR y dejará de ver las «de 3».
