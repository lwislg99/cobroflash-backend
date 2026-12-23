# SCRUM-2179 — El pre-push corre scrum1295-carriles (S5, 23-dic-2026)

**Medido contra:** `origin/main` = `176c7b8386fd578078cc1d81a044516f5b630e32` · 2026-12-23T21:48:43Z
A9: comprobación → `tests/scrum2179-carriles-en-el-pre-push.test.mjs`
Versión: mantenimiento
Mutaciones: catálogo → `tests/scrum2179-carriles-en-el-pre-push.test.mjs`

## Por qué

De los 16 runs de PR del 23-dic con una prueba obligatoria caída, `scrum1295-carriles` cayó en 2 (51357336398 y 51367500700), por
un `.claude/carriles.json` sin regenerar. El pre-push no la corría. La tabla entera, en SCRUM-2069 c.24418.

## Qué cambia

Una fila más en `LOS_QUE_TUMBAN` (`scripts/pre-push.mjs`). `scrum560`, `scrum1185`, `scrum1280` y `scrum1381` salieron una vez cada
una y se quedan fuera: entran si se repiten.

## Medido

| qué | resultado |
|---|---|
| `scrum1295-carriles` sola, con `dist/` apartado y sin base de datos | 8 de 8, 0 saltos, 3,0 s |
| pre-push con un `carriles.json` viejo puesto a propósito (el de `a05f986d5`) | ROJO, y nombra a `SCRUM-1295` |
| la prueba nueva, sin la fila | cae |
