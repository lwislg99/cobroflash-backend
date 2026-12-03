# SCRUM-1909 · «▶ Empezar» escribía en un clic una transición sin vuelta atrás

**Medido contra:** `origin/main` = `a0d577eb3c0be9d12e6b00a2ab1a6bfa6ceb18b0` · 2026-12-03T07:57:54Z

**Versión:** Hotfix del piloto (SCRUM-1893).

**Skill UI:** cargada (yaqu-premium-ui; el cambio de interfaz es el de SCRUM-1900c, declarado en `docs/master/SCRUM-1900.md`).

A9: comprobación → `tests/scrum1900c-abrir-parte-es-empezar.test.mjs`

Mutaciones: catálogo → `tests/scrum1900c-abrir-parte-es-empezar.test.mjs`

**Absorbido por SCRUM-1900c** (S2, el front de la obra B). Con la variante B (SCRUM-1900 c.23099) abrir
el primer parte ES empezar, y el paso «▶ Empezar» desaparece de la lista, de su «⋯» y de la ficha: el
PATCH `agendado → en_curso` de un clic que este ticket señalaba ya no existe en ninguna pantalla. La
asignación la hizo el orquestador en la cabecera del relevo de S2 del 3-dic («SCRUM-1909 queda
absorbido»). El detalle, las pruebas y su ausencia exigida, en `docs/master/SCRUM-1900.md`.
