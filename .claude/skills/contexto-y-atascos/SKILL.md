---
name: contexto-y-atascos
description: Qué hacer con el contexto en cada FRONTERA de fase de una tarea (investigar → planear → construir → probar): cuándo compactar, qué escribir antes, qué se pierde y cuándo toca relevo en vez de compactar. Y cómo salir de un atasco (el mismo comando fallando, vueltas sin avance) sin reintentar a ciegas. Usar al cambiar de fase, antes de un /compact, al pasar los umbrales de A19 y cuando llevas dos intentos sin avanzar.
---

# Contexto por fases, y atascos

> Los NÚMEROS (aviso, relevo, techo a mitad de entrega) y cómo se lee la cifra viven en A19 y A25 de
> las normas comunes, y mandan. Aquí no se repiten: aquí va qué hacer en cada frontera.

## 1 · Medir, no estimar
- En vivo: `/context` en Claude Code, o el `usage` del último mensaje de tu jsonl (A19, casilla 1).
  Desde fuera: `node scripts/equipo/latido.mjs`.
- Contar ficheros leídos o palabras es una estimación, y una estimación no es la cifra.

## 2 · Fronteras de fase
| frontera | ¿compactar? | antes, deja escrito… |
|---|---|---|
| investigar → planear | sí | lo hallado, cada cosa con su fuente (fichero:línea, SHA) |
| planear → construir | sí | el plan de ficheros, en el registro o en un commit local |
| construir → probar | quizá | nada si los tests citan lo que acabas de tocar; si cambias de foco, sí |
| depurar → otra pieza | sí | qué falló y por qué (lo que NO hay que reintentar) |
| a mitad de una edición | no | — |
| tras un enfoque fallido | sí | el motivo exacto del fallo |

Si por A19 toca RELEVAR, no se compacta: se escribe el traspaso (skill `traspasar-contexto`) y se pide
el relevo. Y una sesión que ya compactó se releva en el siguiente punto limpio (A19).

## 3 · Qué sobrevive a un /compact
| se queda | se pierde |
|---|---|
| CLAUDE.md, los ficheros en disco, git | el contenido de lo que leíste (hay que releer) |
| la memoria del proyecto | el razonamiento intermedio y por qué descartaste algo |
| | lo que un jefe dijo en este chat, **autorizaciones incluidas** (A19.1) |
| | la lista de tareas, si la herramienta no está cargada |

**Lo que no está en un fichero antes del /compact no existe después.** Y el `/compact` lleva su
foco: `/compact sigue con <pieza>; el plan está en <ruta>`.

## 4 · El gasto que no se ve
- El coste no es lo que entra, es lo que se arrastra (A10): una salida larga leída una vez se paga en
  cada turno siguiente. A fichero fuera del árbol, y se lee el trozo que hace falta.
- Lectura ancha (muchos ficheros, solo quieres la conclusión) → subagente con salida acotada (A25).
- Trabajo de muchos ficheros (refactor, depurar interacciones) no se empieza en el último tramo
  antes del relevo; una edición de un fichero o un documento sí cabe.

## 5 · Atasco: dos vueltas sin avance → para
Señales: el mismo comando falla igual dos veces · reintentas lo mismo con otras palabras · el
«arreglo» no mueve el test rojo · vuelves a escribir el mismo plan.
1. **Captura, antes de reintentar:**
   ```
   Objetivo (1 línea) · último paso que salió · comando que falla + código de salida + mensaje
   Patrón repetido · supuestos del entorno por comprobar (cwd, rama, árbol, dist, servicio)
   ```
2. **Clasifica:** ¿LÓGICA (la hipótesis es mala), ESTADO (el fichero, la rama o el `dist/` no son los
   que crees), ENTORNO (Windows, PATH, Git Bash: `docs/equipo/trampas-del-entorno.md`) o PERMISO (un
   hook o el harness te para)?
3. **Una comprobación que discrimine**, la más pequeña y reversible: `git status`,
   `git rev-parse HEAD`, ¿existe el fichero?, el test rojo solo.
4. Solo entonces reintentas, y cambias el plan solo si esa comprobación lo apoya.
5. **Escala** — BLOQUEO por el canal (A8), con la captura — si es un permiso denegado (no se esquiva
   con otra forma del mismo comando), si roza dinero, fiscal o esquema, o si la segunda comprobación
   tampoco explica el fallo.

Al cerrar el atasco: patrón · causa · acción · prueba de que mejoró, o «sigue bloqueado». Si el
patrón puede repetirse, es una línea `A9:` en tu registro.

---
Origen: Adaptado de ECC (github.com/affaan-m/ECC), MIT © 2026 Affaan Mustafa — ECC:skills/strategic-compact/SKILL.md (tabla de fases y qué sobrevive; sin su hook) · ECC:skills/context-budget/SKILL.md (medir con el contador nativo) · ECC:rules/common/performance.md (el último tramo del contexto) · ECC:skills/agent-introspection-debugging/SKILL.md y ECC:agents/loop-operator.md (captura, diagnóstico, escalado)
