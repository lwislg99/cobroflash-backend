# SCRUM-2148 · la frase «preparado para…» deja de estar permitida hasta que el envío funcione (S3, 23-dic-2026)

**Medido contra:** `origin/main` = `26d4ac4da71e1cdbb84454caf886517ae02f75cb` · 2026-12-23T12:44:14Z
A9: comprobación → `tests/scrum2148-preparado-cae-sin-envio.test.mjs`
Mutaciones: catálogo → `tests/scrum2148-preparado-cae-sin-envio.test.mjs`

**Decisión del fundador** (23-dic-2026, panel, tarjeta `decisiones-23dic-tarde`, punto 7): se retira el permiso que
tenía desde el 20-ago (SCRUM-328) la frase que cita `docs/equipo/puesto-j3.md`, hasta que el envío a Hacienda funcione.

**El hueco.** Dos guards miran las páginas públicas. El de SCRUM-400 para esa frase, pero se aparta cuando la
declaración responsable esté emitida. El de SCRUM-537, que no mira papeles sino si el envío existe en el código, la
dejaba pasar a propósito. Emitida la declaración, la frase habría pasado por los dos sin que exista el envío.

**Arreglo.** Familia D en `scripts/_guard-afirmacion-fiscal.mjs`: «preparado / listo para», «compatible con» y «se
activa con», junto a un término fiscal. Cae mientras el envío no esté construido, haya declaración o no, y deja de caer
sola cuando lo esté, igual que las familias B y C. El vocabulario es el de SCRUM-1642, importado: hay una lista, no dos.
No admite la salida de la negación, porque la frase retirada lleva un «sin» que niega otra cosa.

## Aceptación

| aceptación | dónde se ve |
|---|---|
| Rojo primero: hoy pasa, con el cambio cae | `tests/scrum2148-preparado-cae-sin-envio.test.mjs` ① y ②. Con el guard de `main`, 4 de 7 en rojo |
| Las frases legítimas que ya pasan siguen pasando | el mismo test, ④; y las que quedan en el control de `tests/scrum537-afirmacion-falsa.test.mjs` |
| Mutación declarada | seis, en el catálogo del test |
| Las dos notas dicen que se retiró y por qué | `docs/equipo/puesto-j3.md` y `docs/master/SCRUM-1642.md` |

Ninguna página pública cambia: la frase no estaba publicada en ninguna.

## Límite conocido: «existe» no es «funciona»

El fundador dijo hasta que el envío **funcione**. El guard solo sabe ver si **existe en el código** (alguien llama al
cliente de envío y `SIF_ENABLED` está en ON por defecto; SCRUM-1128), y ese día deja de parar la frase. Que el guard
calle no es el permiso: antes de publicarla se le pregunta al fundador.

## Lo que sigue sin ver

- Una afirmación partida en dos líneas del fuente, o escrita en un atributo (`<meta content>`, `alt`). Es de antes y
  vale para las cuatro familias.
- Mira 4 páginas públicas. Ni el panel, ni los correos, ni los PDF.
- Una frase negada y verdadera («todavía no estamos preparados para…») también cae. Ya caía en el guard de SCRUM-400.
