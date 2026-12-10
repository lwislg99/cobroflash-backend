# SCRUM-2012 · Cambiar los asignados de un trabajo es del admin, por las dos vías (S1) · rama `scrum-2012-asignados-solo-admin`

**Medido contra:** `origin/main` = `b0cb7aecb0406dccf0b0b409675b6de5db4ccbf4` · 2026-12-09T13:23:45Z
(re-cotejado con `origin/main` = `d7ea7927d0af10289d5bce8bf8d56b5db055d63b` · 2026-12-10T18:12:29Z: cero cambios en
`roleCapabilities.ts`, `adminRouteDeclarations.ts`, `jobs.routes.ts`, scrum120 y scrum164).

Versión: 1.11 (va ANTES de SCRUM-2008).

A9: sin fallo que generalice — la sesión que lo empezó murió por un reinicio de la máquina (Kernel-Power 41) con el rojo ya
medido y guardado; la relevista lo retomó desde el árbol y los ficheros de salida, sin repetirlo.

## El hallazgo (S4, SCRUM-2006 c.23349) y el rojo

`adminOnlyJobField` (`src/core/http/roleCapabilities.ts`) daba 403 a `assignedUserId` pero no a `assignedUserIds`, y
`PATCH /admin/jobs/:id` acepta la lista (SCRUM-650). **Reproducido** contra un Postgres desechable (`LIBRO_PG_URL`,
loopback, base `…_test`) con el código de `main`: un técnico asignado manda `PATCH {assignedUserIds:[otro]}` → **200**
(esperado 403). Salida: `evidencias/SCRUM-2012/rojo-sobre-main.txt`.

## El arreglo (mínimo)

- `adminOnlyJobField`: una línea — `assignedUserIds` presente (lista, vacía o `null`) → 403 con `field:'assignedUserIds'`.
  Va después del escalar: con los dos a la vez, el 403 sigue nombrando `assignedUserId`.
- `ADMIN_ONLY_JOB_FIELDS` y `FIELD_LEVEL_ROLE_GATES` (la declaración de SCRUM-164) lo nombran: regla y declaración no
  se separan (lo vigila scrum164).
- **Sin cambio de pantalla:** el selector de asignados ya es de solo lectura para el técnico (`jobAsignados.js`,
  `puedeEditar` falso → nota «soloAdmin»). El servidor se pone a la altura de lo que la pantalla ya decía.
- **Fuera de aquí, a propósito:** D4-A del fundador (SCRUM-2006 c.23354: el técnico asignado podrá pasárselo a otro) va
  en SCRUM-2008 con su ruta propia, no por este PATCH.

## Comprobación — `tests/scrum2012-asignados-solo-admin.test.mjs`

1. **Sin base (corre siempre):** la regla con la lista, vacía, `null`, mezclada con lo operativo; el escalar igual; el día
   a día del técnico sigue en `null`; lista y declaración nombran el campo.
2. **Con base (gateado como scrum120: `LIBRO_PG_URL` o `QA_DB_TEST=1`):** ruta montada con `withMerchant`. Técnico: pasar
   con la lista → 403 nombrando el campo, `job_assignees` y la columna intactos; añadir → 403; mezcla → 403 entera
   (fail-closed); escalar → 403; CONTROL: su `queHayQueHacer` → 200. Jefe: lista → 200 y escalar → 200, con las filas.

| Medida | Resultado |
|---|---|
| Rojo sobre `main` (sin el arreglo) | 2/2 ✖ — regla `null`; ruta **200 ≠ 403** |
| Con el arreglo (2012 + scrum120 + scrum164, banco) | ✔ todos |
| Mutación: quitar la línea nueva | 2/2 ✖ — `200 !== 403` (`evidencias/SCRUM-2012/mutacion-sin-la-linea.txt`) |

**Suite completa** (sin banco): 15.575 tests, 4 ✖ → SCRUM-351 (entorno local, conocido) y tres de esta rama, curados
y re-corridos en verde: scrum419 ×2 (el gateado nuevo, declarado en `GATEADOS_DECLARADOS`) y SCRUM-533 (las dos
evidencias se guardaron con CRLF; pasadas a LF).

Las mutaciones quedan declaradas en el test (`MUTACIONES_QUE_ME_TUMBAN` sin base; `MUTACIONES_CON_BASE` con banco).
Merchant 47 no se toca: todo contra un merchant de fixture en un banco desechable.
