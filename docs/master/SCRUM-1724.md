# SCRUM-1724 · El robot de GitHub propone el parche y no empuja

**Medido contra:** `origin/main` = `1223511b4719bef0e345ec744604ab5d352cf972` · 2026-12-24T01:23:38Z (cabecera `Date:` de GitHub)

Versión: mantenimiento (SCRUM-1859)

A9: sin fallo que generalice — se cambia una decisión anterior del fundador, no se arregla un descuido

**Qué:** cuando el avisador despierta a `@claude` por un rojo, el robot diagnostica, se corre el guard que cayó sobre su arreglo y se publica el parche en el PR. **No empuja nunca**, tampoco con el guard en verde. Hasta hoy, en verde, empujaba a la rama y podía pisar a la sesión que la llevaba (SCRUM-1655 c.21612, 12-nov-2026).

**Quién lo decide (regla 41: cambia lo que exige una prueba):** el fundador, en la ventana del orquestador, 2026-12-24T01:05:09.609Z, transcripción `ed676fd1-feb4-4658-bda2-01f4bf9fb3fc.jsonl`, uuid `6c656b2c-8d95-4089-87ef-8434083e6540`, origen `human`: «sí a las cuatro: […] cambia la prueba para que el robot de GitHub no suba […]». Los otros tres puntos no son de este ticket.

**Qué prueba cambia, y sólo ésa:** el control positivo de `tests/scrum834-puerta-avisador-rojo.test.mjs` (`:519` en el árbol de partida). Exigía `EMPUJA-GUARD-VERDE` y `empujar: true`; ahora exige `PROPONE-GUARD-VERDE`, `empujar: false`, `declarar: true` y que el comentario diga la verdad en verde. El caso de una PERSONA que escribe `@claude` no se toca: su push sigue saliendo.

**Rojo primero:** con el código de antes, `expected: 'PROPONE-GUARD-VERDE' · actual: 'EMPUJA-GUARD-VERDE'` (52 pass, 1 fail). Con el arreglo, 60 de 60 en `scrum834`, `scrum1263` y `scrum900`.

Mutaciones: catálogo → `tests/scrum834-puerta-avisador-rojo.test.mjs`

**Lo que queda escrito y no se alcanza:** en `.github/workflows/claude.yml`, el `push` del paso `empuje` y el paso «¿Disparó CI el push?» cuelgan de que `decidir` mande empujar, y para el avisador ya no lo manda nunca. No se retiran: `scrum834` exige que el paso `disparo` exista, y esa prueba no entra en el sí. En el workflow sólo cambian comentarios, un nombre de paso y una línea del resumen.

| aceptación (literal) | dónde se ve |
|---|---|
| Con un rojo provocado, el bot comenta el diagnóstico y el parche y **no aparece ningún commit de** `claude[bot]` en la rama. Se mide con `git log --author=claude`, no se deduce. | NO HECHO → S5, después de entrar en `main`: `claude.yml` ejecuta la copia de `main` del script |
| Antes de cambiarlo, el test que fije la nueva conducta sale ROJO con el código de hoy. | `tests/scrum834-puerta-avisador-rojo.test.mjs`, caso SCRUM-1724 |
| Si algún guard exige el empuje, se cambia con decisión del fundador y se dice cuál (regla 41). | este fichero |
