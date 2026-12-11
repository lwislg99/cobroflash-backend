# SCRUM-2046 · Historial del trabajo: quién lo asignó, lo movió de estado o de cita, y cuándo

## SCRUM-2046 a+b · S1 · el servidor: apuntar los cambios y servirlos · rama `scrum-2046-historial-servidor`

**Medido contra:** `origin/main` = `ce581ddced45900d8a11c3bbcc42ef9a81d2c439` · 2026-12-11T19:42:59Z

Versión: 1.11 (piloto)

A9: sin fallo que generalice — los rojos de la casa (nombres construidos, catálogo con variables, inventario de gateados) los dio `npm run pre-push` antes del primer commit.

Mutaciones: catálogo → `tests/scrum2046-historial-del-trabajo.test.mjs`

**Petición** del PILOTO-1 (fundador, panel, 11-dic 18:28Z): «una pestaña de histórico con los movimientos y qué cuenta lo
ha hecho». **Firma:** SCRUM-1656 c.23479 (delegación): las cuatro acciones, su `meta`, y que en esta versión lo ve solo el
jefe. La pestaña y sus textos son la parte c, de S2.

### a · Lo que se apunta

| Acción | Cuándo | `meta` |
|---|---|---|
| `trabajo_asignacion_cambiada` | `PATCH /admin/jobs/:id`, solo si cambia el CONJUNTO de técnicos | `{antes:[ids], despues:[ids]}` |
| `trabajo_estado_cambiado` | el mismo PATCH, si el estado es otro | `{antes, despues}` (claves de la Parte L) |
| `trabajo_cita_cambiada` | el mismo PATCH, si la fecha es otra | `{antes, despues}` (ISO, o `null` si no hay cita) |
| `trabajo_empezado` | `POST /admin/partes`, solo el parte que de verdad empieza el trabajo | `{antes, despues:'en_curso'}` |

`teamMemberId` = quien lo hizo; `null` = el propietario. Todo se apunta DESPUÉS de guardar: un PATCH rechazado o una
transacción deshecha no dejan fila. Los asignados de antes se leen dentro de la transacción y antes de `escribirAsignados`,
que borra la lista (`leerAsignados`).

### b · `GET /admin/jobs/:id/historial`

`requireRole('admin')` (técnico: 403) y detrás `findTrabajo`, la puerta de `GET /admin/jobs/:id` (ajeno 404, id imposible
400). Junta las filas de `AuditLog` del trabajo, sus gastos (la misma población que la pestaña «Gastos») y el tiempo de sus
partes, del más nuevo al más viejo:

```json
{ "movimientos": [
  { "tipo": "cambio", "id": 12, "fecha": "ISO", "quien": { "teamMemberId": null, "nombre": "…" },
    "accion": "trabajo_asignacion_cambiada", "antes": [{ "id": 11, "nombre": "…" }], "despues": [] },
  { "tipo": "gasto", "id": 50, "fecha": "ISO", "quien": { "teamMemberId": 11, "nombre": "…" },
    "gasto": { "concepto": "…", "importe": 12.5, "moneda": "EUR" } },
  { "tipo": "horas", "id": 70, "fecha": "ISO", "quien": { "teamMemberId": 11, "nombre": "…" },
    "horas": { "parteId": 60, "parteNumero": "…", "minutos": 90, "origen": "manual" } } ] }
```

En estado, `antes`/`despues` son la clave; en cita, ISO o `null`; en las acciones sin `meta` de antes y después
(`trabajo_creado`, `operario_asignado`, `tipo_operacion_elegido`), `null`. `minutos: null` = el reloj sigue corriendo.
Cero textos de pantalla.

### Decisiones de construcción (MI LECTURA, declaradas)

1. **La fecha que pone el sistema no es una cita movida.** Al empezar sin cita, el PATCH (y el primer parte) ponen la de
   hoy; se apunta el estado o el «empezado», y no una cita que nadie ha cambiado.
2. **El nombre del propietario** es `legalName`, y si no, `name`: el mismo que ya enseña la actividad del equipo
   (`metrics.service.ts`). Sin ninguno, `null`: no se inventa.
3. **La etiqueta del estado no viaja**: se manda la clave. Las etiquetas firmadas viven en `api.js`, y copiarlas en el
   servidor sería tenerlas dos veces.
4. **Fire-safe** (`recordAudit`): si el registro falla, el trabajo se guarda igual y falta esa línea. Vale para enseñar, no
   para decidir: así queda dicho en `LECTORES_CONOCIDOS` (SCRUM-1509j).

### Lo que NO hace

- **No hay pasado.** Las asignaciones, estados y citas de antes del despliegue no se recuperan; de los trabajos viejos
  salen los gastos, las horas y la fila de creación, si la tenían.
- El tiempo corregido o borrado en un parte no deja rastro propio: sale cada tramo como está hoy, con quien lo creó.
- Sin esquema, sin ALTER y sin tocar filas ya escritas.

### Comprobación

| aceptación | dónde se ve |
|---|---|
| a) asignación, estado y cita en el PATCH, con quién | `tests/scrum2046-historial-del-trabajo.test.mjs` ① |
| un PATCH que no cambia nada no apunta nada | el mismo, ② (siete formas de no cambiar, y su suelo) |
| `trabajo_empezado` al abrir el primer parte | el mismo, ④ |
| las cuatro acciones firmadas y ninguna más | el mismo, ⑧ |
| b) la ruta, con su puerta y 403 al técnico | el mismo, ⑤; y `ADMIN_ONLY_ROUTES` |
| gastos, horas, orden y nombres | el mismo, ⑥ |
| `merchantId` (regla 2) | el mismo, ⑦ |
| de punta a punta contra Postgres | el mismo, el caso gateado (`LIBRO_PG_URL`), declarado en SCRUM-419 |
| c) la pestaña | NO HECHO → S2, este mismo ticket |

- **Rojo primero** sobre `main` (`ce581ddce`): 13 de los 14 casos sin banco caen, cada uno por lo suyo; el que pasa es
  «un PATCH rechazado no apunta nada», que ya era verdad.
- **Cambio en un test ajeno a la rama, sin relajarlo:** el catálogo de `scrum1900b` nombra la línea que llama a
  `empezarTrabajoAlAbrirParte`, que ahora recoge su resultado; se actualiza el ancla y la mutación sigue muriendo.
- **Tanda entera con Postgres desechable** (`npm test` + `LIBRO_PG_URL`): 15.850 tests, 15.836 pass, 10 saltos declarados y
  4 rojos, ninguno de este cambio: SCRUM-854 (pedía esta entrada, aún sin comitear; verde después), SCRUM-351 (junctions
  rotos de otros árboles de esta máquina) y SCRUM-389 ×2, que cae IGUAL sin este cambio (árbol `74be1f413`) y pasa con
  `TZ=UTC`, como corre el CI.
- **Mutaciones:** 8 de 8 mueren, cada una en el caso que declara; las 3 de `scrum1900b` también siguen muriendo.
- **No visto en yaqu.app:** no hay pantalla hasta la parte c, y la rama se entrega sin empujar.
