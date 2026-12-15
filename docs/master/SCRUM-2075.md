# SCRUM-2075 · A6: la suite completa deja de correrse en local; la corre el CI

**Medido contra:** `origin/main` = `f732b4ba0a0dbe628b7d4b698e0d00d4251b1148` · 2026-12-15T15:44:18Z (cabecera `Date:` de `api.github.com/zen`)
A9: sin fallo que generalice — cambio de normas por decisión del fundador; ningún paso mío que un guard pudiera haber parado

**Decisión (fundador, 15-dic-2026 15:42Z, tarjeta «velocidad-sesiones», respuesta «si-recomendado»):** las sesiones
ya no corren la suite completa en local antes de empujar. La corre el CI (check obligatorio «build + tests
(con banco desechable)»). Un rojo del CI se arregla en el código, nunca en el guard (regla 41). El TURNO de
memoria entre sesiones desaparece.

## Qué cambia (solo docs)

- `docs/equipo/00-normas-comunes.md`, A6: nueva regla (build, tests de lo tocado y vecinos,
  `guards:entrada`, `guards:visuales` si hay UI, pre-push). La lista de 5 casillas queda solo para quien corra
  una suite completa a propósito; la casilla 2 (TURNO) pasa a «una a la vez por máquina». Se mantienen TAP
  fuera del árbol, `FORCE_COLOR` y el umbral de memoria.
- `.claude/skills/cerebro-yaqu/SKILL.md`: «Suite completa en verde» pasa a «CI en verde».

## Lo que NO se toca

- `docs/YAQU_MASTER.md`: no exige suite completa local antes de empujar (las menciones son cifras históricas
  de tickets). `CLAUDE.md`: la receta de `npm test` es de uso, no una exigencia previa al push; sin cambios.
