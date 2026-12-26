# SCRUM-2198 — Mantenimientos

## 2198d · El esquema en el código, lo que cuelga de él, y el cron que ya no propone lo que es una revisión

**Puesto:** S1, con J2 y J3 en su propio commit · **Rama:** `scrum-2198d-esquema-mantenimientos` · 27-dic-2026
**Medido contra:** `origin/main` = `b8a2b447478e8a1fdc5d5b61e40d3b47f97a2248` · 2026-12-26T23:15:54Z
A9: sin fallo que generalice — son columnas nuevas, y los guards de la casa ya nombraban cada sitio que había que tocar.
Mutaciones: catálogo → `tests/scrum2198d-revision-sin-presupuesto.test.mjs`, `tests/scrum2198d-dni-del-tecnico.test.mjs` y `tests/scrum2198d-borrar-tapar-exportar.test.mjs`

**Permiso del fundador para la base** (26-dic-2026 22:36:31 UTC, uuid 3654134b-f7ce-41f0-bd63-8552d78778a8): «sí, aplica el cambio de la
base de datos de los mantenimientos, con el DNI del técnico, y enciéndelo solo en la cuenta de pruebas». El SQL va antes y en su propio
PR (`docs/sql/despliegue/0006`). `MAINTENANCE_ENABLED` sigue en OFF: aquí no se enciende nada.

### Qué hace

| Pieza | Cómo queda |
|---|---|
| Esquema | 16 columnas, la tabla `maintenance_checklists` y 4 índices, tal cual el SQL. `docs/sql/deriva-prod.sql`, regenerado |
| Aviso diario | `seleccionarLotes` pide `proposeQuote: true` en los dos lotes. Una revisión vencida no crea presupuesto, ni WhatsApp, ni aviso en la ficha. Un plan de los de antes nace con `true` y se propone igual |
| DNI del técnico | Lo omite por defecto el cliente de Prisma (`src/core/db/prisma.ts`). Las rutas de equipo devolvían la fila entera al invitar y al editar. Quien lo necesite lo pide por su nombre |
| Borrar una instalación | Se lleva sus detectores, en la misma transacción y soltando los documentos de cada uno |
| Borrar la empresa | Se lleva sus listas. El trabajo cae ahora antes que el plan, porque le apunta |
| Tapar sus datos | También el DNI de sus técnicos, el nº de contrato y el sitio de cada aparato |
| Descarga completa | Pide todas las columnas por su nombre: lleva las listas y el DNI. Es solo de administrador |
| Copia de seguridad | Lleva `maintenance_checklists` |

### Sin decidir

- 🔴 **El DNI que ya vaya dentro de un parte firmado.** Taparlo rompe la huella del parte. Es del fundador; aquí solo se tapa el de la ficha.
- `equipment.externalRef` (la referencia de su Excel) y `merchant.licenseNumber` (el nº de autorización): si se redactan al suprimir. Hoy no.

### Límites

- 🟠 Si se borra una instalación, su plan de revisión se queda activo y sin instalación, como ya pasaba con un equipo.
- 🟠 El tipo de TypeScript dice que `identityDoc` viene en la fila entera, y en ejecución no viene. Hay que pedirlo con `select`.
- No hay rutas ni pantallas para nada de esto todavía.

| Aceptación | Dónde se ve |
|---|---|
| Borrar una instalación no deja detectores sueltos | `tests/scrum2198d-borrar-tapar-exportar.test.mjs` |
| El DNI se tapa | `tests/scrum2198d-borrar-tapar-exportar.test.mjs` |
| Un técnico no ve el DNI de otro | `tests/scrum2198d-dni-del-tecnico.test.mjs` |
| Una revisión vencida no crea presupuesto ni WhatsApp; un plan antiguo, igual que hoy | `tests/scrum2198d-revision-sin-presupuesto.test.mjs` |
| Comprobado en yaqu.app | NO HECHO → no hay ruta ni pantalla que mirar |
