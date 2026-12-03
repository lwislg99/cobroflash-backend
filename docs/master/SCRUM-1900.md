# SCRUM-1900 · Obra B: abrir el primer parte es empezar el trabajo

## SCRUM-1900b · S1 · el servidor: la transición al abrir el primer parte

**Medido contra:** `origin/main` = `a0d577eb3c0be9d12e6b00a2ab1a6bfa6ceb18b0` · 2026-12-03T08:08:10Z

Versión: Hotfix del piloto (SCRUM-1893)

A9: comprobación → `tests/scrum1900b-primer-parte-es-empezar.test.mjs`

Mutaciones: catálogo → `tests/scrum1900b-primer-parte-es-empezar.test.mjs`

Puesto S1 (relevo del 3-dic), encargo del orquestador. Rama `scrum-1900b-primer-parte-es-empezar`.

**Decisión:** variante B, del fundador (SCRUM-1900 c.23099); fila L firmada como uso nº25 de la delegación
(SCRUM-1656). Texto copiado LITERAL en `docs/YAQU_MASTER.md` (Parte L, línea del Job):
«pendiente_agendar | agendado → en_curso al abrir el primer parte; si no tenía fecha, scheduledAt = alta;
no hay paso Empezar; agendado no es obligatorio».

### Qué hace

| Pieza | Fichero | Qué |
|---|---|---|
| FSM | `src/modules/jobs/domain/job.service.ts` | `pendiente_agendar → en_curso` EXPLÍCITA en `TRANSITIONS` |
| Helper | `job.service.ts` · `empezarTrabajoAlAbrirParte(tx, {jobId, merchantId, alta})` | dos `updateMany` condicionales y por merchant: estado sólo desde `pendiente_agendar`/`agendado`; `scheduledAt = alta` sólo si era `null` |
| Ruta | `src/modules/jobs/app/routes/partes.routes.ts` (`POST /admin/partes`) | llama al helper DENTRO de la `$transaction` que crea el parte, con su `tx`; el alta es la `fecha` del parte |
| PATCH | `src/modules/jobs/app/routes/jobs.routes.ts` | al ir a `en_curso` sin fecha (ni en el cuerpo ni en la fila), pone la de ahora |
| Comentario | `src/modules/exports/domain/exportData.ts` (:92-95) | decía que la FSM impedía `en_curso` sin pasar por `agendado`; ya no es así, y el invariante que importa (todo `en_curso` tiene fecha) lo sostienen las dos escrituras de arriba |
| Máster | `docs/YAQU_MASTER.md` (Parte L, Job) | la fila firmada, literal, con su cita |

El botón «▶ Empezar» y el aviso «estaba agendado para otro día» son del FRONT (S2, SCRUM-1900c): aquí no se tocan.

### Decisiones de construcción (MI LECTURA, declaradas)

1. **«El primer parte» se decide por el ESTADO, no contando partes.** Los partes siguientes no re-transicionan
   porque el trabajo ya está `en_curso` y la FSM no vuelve atrás desde ahí. Y un trabajo VIEJO con partes
   que sigue `agendado` (nadie pulsó «Empezar») empieza con el siguiente parte, en vez de quedarse sin
   camino a `en_curso` cuando el botón desaparezca. Si el fundador quería contar partes, es una línea.
2. **El PATCH también rellena la fecha.** Con la transición en `TRANSITIONS`, el PATCH de estado la acepta
   (antes 409 `invalid_transition`). Sin rellenar, dejaría un `en_curso` sin `scheduledAt`, que el export
   (`exportData.ts`, criterio de rango por `scheduledAt`) da por imposible: el trabajo saldría del paquete.
3. **Un parte sobre un trabajo `terminado`/`cerrado` no lo toca** (no está en los estados que empiezan).
4. Sin auditoría nueva: el PATCH de estado tampoco audita las transiciones (sólo `tipoOperacion`).

### Rojo primero (banco desechable, Postgres local 55900, `yaqu_1900_test`)

Con la FSM cambiada y la ruta SIN cablear, el caso con banco cae con 5 fallos:

```
not ok 3 - SCRUM-1900 · 🔴 abrir el primer parte EMPIEZA el trabajo; el segundo no re-transiciona
      🔴 ① pendiente_agendar + primer parte → en_curso
      🔴 ① sin fecha: scheduledAt = el alta del parte
      🔴 ② agendado + primer parte → en_curso
      🔴 ③ el segundo parte no re-transiciona
      🔴 ⑤ un en_curso nunca queda sin scheduledAt
```

(En `main`, además, `canTransition('pendiente_agendar','en_curso')` es `false` y el PATCH contesta 409.)
Tras cablear: `scrum1900b` 4/4 con banco, 3/3 + 1 salto declarado sin él; `scrum1674`, `scrum1700`,
`scrum120` y `scrum419` verdes con el mismo banco. El gateado queda declarado en `GATEADOS_DECLARADOS` (1).

### Lo que NO se ha medido

- En yaqu.app: no. Lo verá quien mergee el par 1900b + 1900c (el front sin «Empezar» depende de esto).
- Staging (`npm run test:staging:gated`): no corrido; sólo el banco desechable.
