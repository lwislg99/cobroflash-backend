# SCRUM-2170 · máster: los cuatro estados del trabajo que se ven y la conexión de IA · rama `scrum-2170-master-estados-que-se-ven`

**Medido contra:** `origin/main` = `1223511b4719bef0e345ec744604ab5d352cf972` · 2026-12-24T01:15:11Z

**Firma.** El fundador, por escrito, 24-dic-2026 01:05:09Z (SCRUM-1656 c.24551): «sí a las cuatro: […] y apunta los dos textos en el documento maestro».

A9: sin fallo que generalice — es un cambio de máster firmado, no la cura de un defecto de código.

**Qué cambia en `docs/YAQU_MASTER.md`** (dos líneas, sin añadir ni quitar ninguna): al final de la de Job, lo que se ve en pantalla; al final de la de estados con valores fijados, `ConexionIa.estado`. La fila `ConexionIa.estado` de `evidencias/scrum1500c/cotejo-once.cjs` pasa a leer el máster.

**Comprobado leyendo el código:**

- Los cinco valores siguen: `src/modules/jobs/domain/job.service.ts` (`JOB_STATES`). Los dos primeros se ven «Por hacer»: `public/dashboard/js/api.js:1355-1356`. La pestaña solo trae esos dos: `public/dashboard/js/jobsView.js:28` y `:389`.
- `activa | rechazada`, una por empresa: `prisma/schema.prisma:2153-2157`. Quitar borra la fila y guardar la deja activa: `src/core/conexiones/almacenEnBase.ts`. La clave propia se prueba antes de guardar: `prepararClave`, en `iaDeLaEmpresa.ts`. Solo la clave rechazada o gratuita la marcan rechazada: `iaDeLaEmpresa.ts:120`. La supresión la apaga: `supresionMerchant.service.ts:102`.
