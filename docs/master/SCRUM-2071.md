# SCRUM-2071 · lo útil de ECC, reescrito como skills nuestras

**Medido contra:** `origin/main` = `4553033c0ecfe856c36bb82dc51c3869fa315075` · 2026-12-15T10:31:24Z (cabecera `Date:` de GitHub)
A9: aviso → A10 «Cero resultados con tu vocabulario no es silencio del documento.» — no se pudo comprobar: es una selección a mano de ficheros de test en un comando de sesión, y ningún guard ve ese comando

*Error propio:* la lista de tests de este PR la saqué con `grep -l "\.claude/skills"` y se dejó fuera `tests/scrum565-encargo-completo.test.mjs` y `tests/scrum570-cr-en-disco.test.mjs`, que construyen la ruta con `path.join('.claude', 'skills')`; lo vi al cotejarla con un barrido anterior más ancho, y entraron antes de correr nada.

**Qué:** el fundador pidió (panel, 15-dic, 10:22Z y 10:27Z) estudiar a fondo el repositorio ECC
(github.com/affaan-m/ECC, MIT © 2026 Affaan Mustafa, clon de solo lectura con `--depth 1` en el
commit `055ab4aecca6096ca4c569195bd5392ad80f69e7`) y llevarnos lo que mejore cómo trabaja el equipo.
Regla 36: no se instala nada suyo. Se leyó, se eligió y se REESCRIBIÓ como texto nuestro: seis skills
en `.claude/skills/` y su licencia en `docs/terceros/ECC-LICENSE.txt`. Ni hooks, ni scripts, ni
settings, ni `CLAUDE.md`. Ninguna skill repite una regla: apuntan a A3, A5, A6, A8, A19, A25 y a las
reglas del máster (regla 35).

Las rutas de ECC se escriben con el prefijo `ECC:` (por ejemplo, ECC:skills/verification-loop/SKILL.md)
para que el censo de documentos citados (SCRUM-534b) no las cuente como documentos nuestros que faltan.
Medido antes y después con `censar()` de `scripts/_documentos-citados.mjs`: 116 fantasmas y 172 deudas
de nombre en los dos casos, y 0 citas nuevas desde estos ficheros.

## Tomado, de dónde y por qué

| skill nuestra | de ECC | por qué |
|---|---|---|
| `verificar-antes-de-hecho` | ECC:skills/verification-loop/SKILL.md · ECC:skills/loop-design-check/SKILL.md · ECC:skills/delivery-gate/SKILL.md | ordena nuestras comprobaciones en un bucle con parte fijo; trae la «frontera» contra el verificador que se gana borrando el test, y separa el verde LOCAL de la comprobación en DESTINO (yaqu.app) |
| `contexto-y-atascos` | ECC:skills/strategic-compact/SKILL.md · ECC:skills/context-budget/SKILL.md · ECC:rules/common/performance.md · ECC:skills/agent-introspection-debugging/SKILL.md · ECC:agents/loop-operator.md | la tabla de cuándo compactar por fase y qué sobrevive a un /compact (las autorizaciones no); medir con el contador nativo; la captura y el diagnóstico de un atasco antes de reintentar |
| `traspasar-contexto` | ECC:commands/save-session.md · ECC:commands/resume-session.md · ECC:skills/iterative-retrieval/SKILL.md · ECC:rules/common/agents.md | lo que a nuestro traspaso le falta (lo que NO funcionó y por qué; decisiones con motivo; estado con prueba), leer un traspaso contrastándolo con git, y el contrato de cierre de un subagente |
| `leer-antes-de-tocar` | ECC:skills/gateguard/SKILL.md · ECC:skills/safety-guard/SKILL.md | las preguntas de hechos por clase de fichero y la del comando destructivo (con su línea de vuelta atrás), sin su hook; el «perímetro de escritura» casado con el carril de §11bis |
| `revisar-pr` | ECC:agents/code-reviewer.md · ECC:agents/silent-failure-hunter.md · ECC:agents/pr-test-analyzer.md | el filtro de cuatro preguntas antes de un hallazgo, la prueba exigida a los graves, «cero hallazgos es válido» y los falsos positivos típicos; más una tabla de lo nuestro que apunta a cada regla |
| `prisma-trampas` | ECC:skills/prisma-patterns/SKILL.md | `updateMany` devuelve un recuento, nada externo dentro de una transacción, `@updatedAt` no salta en masivas, códigos P2002/P2025/P2003; casadas con el tenant (regla dura 2) y con `src/core/db/escrituraConVersion.ts` |

**Corrección a la fuente, medida en nuestro código:** ECC dice que el `where` de un método «unique»
no admite un filtro no único junto al `id`. En Prisma 6 sí lo admite, y nuestro build lo compila:
`src/modules/system/app/routes/quotesAdmin.routes.ts` hace `prisma.quote.update({ where: { id: quote.id, updatedAt: leida.version } })`.
La skill lo dice así, porque la versión de ECC empujaría a leer por `id` solo.

## Rechazado (una línea cada uno)
- ECC:skills/token-budget-advisor — un menú de «profundidad» con tokens estimados a ojo antes de cada respuesta; A19 exige medir, no estimar, y al fundador no se le hacen preguntas de formato.
- El hook de strategic-compact y todos los demás hooks, instaladores y scripts de ECC — regla 36; de esa skill solo se tomó su tabla.
- La auditoría de context-budget (un script de Python sobre el jsonl) — ejecuta código ajeno; solo se tomó «usa `/context`».
- ECC:commands/checkpoint.md — guarda con `git stash` (A15 lo prohíbe) y escribe un log dentro de `.claude/`; nuestro punto seguro es un commit local con su SHA (A19).
- El almacén de sesiones de save-session y resume-session en la carpeta personal — nuestra memoria del proyecto y A19.1 ya son el sitio; dos sitios son dos verdades.
- El modo «careful» de safety-guard — `guard-dangerous` ya lo hace con mecanismo en `.claude/hooks/`; solo se tomó «congelar» la escritura.
- Las recetas de migración de prisma-patterns (y su ECC:skills/database-migrations) — prohibidas aquí (regla 3, A5, SCRUM-385).
- Lo de serverless, adaptadores de conexión, ids `cuid()` y borrado lógico de prisma-patterns — no aplica: servidor largo en Railway, ids enteros y ninguna columna `deletedAt` en el esquema (0 apariciones).
- Lint, cobertura del 80 % y el grep de secretos de verification-loop — no tenemos `lint` ni umbral de cobertura, y un grep de secretos que da cero no dice sobre cuántos ficheros miró (A10).
- ECC:skills/delivery-gate como hook de Stop — bloquea según la fecha de ficheros de memoria y del disco; solo se tomó su lista de frases de atajo, como aviso.
- ECC:skills/continuous-learning-v2, ECC:commands/learn.md y los «instincts» — hooks que observan las sesiones y reescriben skills solas; A9 ya convierte un fallo en una comprobación.
- ECC:skills/team-agent-orchestration (Kanban en JSON, panel de control) — ya hay Jira, panel y latido; otra pizarra sería otra fuente de verdad.
- «Immediate Agent Usage» y «ALWAYS parallel» de ECC:rules/common/agents.md — chocan con A25 (subagentes con presupuesto); solo se tomó el contrato de cierre.
- La elección de modelo de ECC:rules/common/performance.md — es una decisión cerrada del fundador.
- «Busca en GitHub y npm antes de escribir» de ECC:rules/common/development-workflow.md — una dependencia nueva la decide el fundador (regla 36, A7).
- ECC:skills/council y ECC:skills/santa-method (varios revisores a la vez) — multiplican el gasto; el CI y las mutaciones ya hacen de segundo juez.
- ECC:skills/agent-self-evaluation (autonota de 1 a 5) — la autoevaluación siempre aprueba (lo dice la propia gateguard); A9 pide comprobación, no nota.
- ECC:commands/aside.md — útil, pero no responde a ningún dolor medido del equipo.
- ECC:skills/windows-desktop-e2e — es para aplicaciones de escritorio, no para nuestra web.
- Las reglas, agentes y skills de otros lenguajes y marcos — fuera del alcance por encargo.

## Propuestas para otros dueños
No se tocan en este PR: cada fichero tiene su dueño (§11bis de `docs/equipo/orquestador.md`).

**P1 · A19.1, «Qué lleva el traspaso» — dueña: S0 (`docs/equipo/00-normas-comunes.md`).** Añadir tras
el punto 6: «7. **lo que NO funcionó, y por qué**: el enfoque o el comando y el motivo exacto, una
línea cada uno; sin esto, la sesión siguiente lo reintenta. 8. **decisiones con su motivo**, para no
volver a discutirlas.» Y en el paso 5 de «Cómo se releva»: «contrasta con git lo que el traspaso da por
hecho (`merge-base --is-ancestor`, `ls-remote`) antes de presentarse».

**P2 · §4, «Cómo se escribe un encargo» — dueño: el orquestador (`docs/equipo/orquestador.md`).**
Añadir dos casillas: «CONTRATO DE CIERRE — si la sesión delega en subagentes, recoge e integra antes de
entregar; un informe que dice "esperando a los agentes" no es una entrega» y «TOPE DE VUELTAS — dos
intentos iguales sin avance → para, captura y BLOQUEO por el canal (skill `contexto-y-atascos`)».

**P3 · «Skills locales» de `CLAUDE.md` — dueños: S0 prepara, el fundador aprueba.** Añadir una línea con
las seis skills de este PR, y desde A6 un puntero a `verificar-antes-de-hecho`. Sin eso se cargan solo
por su descripción, y SCRUM-811 midió que una skill que nadie nombra se usa en el 0,9 % de los casos.

**P4 · `.claude/agents/` — dueño de las fichas y de su guard (SCRUM-1920).** Una quinta ficha de solo
lectura, `revisor`, con la lista blanca de `medidor` y el filtro de `revisar-pr` (las cuatro preguntas,
la prueba de los graves, «cero hallazgos es válido»). Exige ampliar `tests/scrum1920-normas-de-los-agentes.test.mjs`,
que hoy fija exactamente cuatro fichas.

**P5 · Medir si las skills se usan — dueña: S5 (eficiencia).** Dentro de dos semanas, contar en los
registros y en los jsonl cuántas entregas nombran o cargan estas seis skills. Si casi ninguna, se
retiran o se convierten en mecanismo (A10: «Una prohibición sin mecanismo es una frase.»).

## Comprobado
`npm run build` sale 0. `node --test` de los 32 ficheros cuyo nombre o contenido nombra skills,
`.claude/skills`, regla 35, regla 36, plugins o terceros: 271 tests, 270 pasan, 0 fallan y 1 saltado
(`tests/scrum25-exports.test.mjs`, gateado sin `QA_DB_TEST`). `npm run guards:entrada` en verde, después
de escribir este registro (17 guards, 187 tests). Y los cinco de árbol entero que nombra su salida
(scrum195, scrum414, scrum694, scrum710b, scrum737): 38 de 38.
