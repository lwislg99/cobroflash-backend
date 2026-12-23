# SCRUM-2161 — Un trabajo archivado ya no se baja al móvil ni cuenta en «Llevas N»

**Puesto:** S1 · **Rama:** `scrum-2161-archivado-fuera-de-la-precarga` · 23-dic-2026
**Medido contra:** `origin/main` = `90400b0568cf3db390039fd3dfb9204860096a3c` · 2026-12-23T16:32:57Z
A9: sin fallo que generalice — archivar trabajos es posterior a la precarga, y esta consulta no se revisó al añadirlo.
Mutaciones: catálogo → `tests/scrum2161-archivado-fuera-de-la-precarga.test.mjs`

## Qué pasaba

La precarga del Inicio no miraba `archivedAt`. Un trabajo archivado agendado para hoy o mañana seguía entrando, y uno
recién archivado entraba siempre: archivar mueve `updatedAt`, que es lo que decide «reciente» durante 7 días.

## Qué cambia

`whereDePrecarga` pide `archivedAt: null` y `motivosDePrecarga` aplica el mismo corte, para el dueño y para el técnico. Al
desarchivarlo, vuelve. «Por cobrar» no se toca y sigue contándolo. Sin cambio de esquema ni de textos.

## Aceptación

| aceptación | dónde se ve |
|---|---|
| Un trabajo archivado con un albarán por firmar no entra en la precarga; al desarchivarlo, vuelve | `tests/scrum2161-archivado-fuera-de-la-precarga.test.mjs` |
| La prueba cae con el código de hoy | los 3 casos en rojo antes del arreglo; las 2 mutaciones caen |
| Sin cambio de esquema ni de textos | el diff: `src/modules/jobs/domain/precarga.service.ts` |
| Visto en yaqu.app | NO HECHO → al desplegar, con un trabajo de +qa |
