# SCRUM-2193 — La página del cliente no enseña presupuestos sin enviar

**Puesto:** orquestador · **Rama:** `scrum-2193-portal-sin-borradores` · 24-dic-2026
**Medido contra:** `origin/main` = `32b42b80d796957cbc8ac5ec67f6a6f848d14524` · 2026-12-24T02:32:08Z
A9: sin fallo que generalice — era la única lista de presupuestos que se pinta para el cliente y no miraba el estado.
Mutaciones: catálogo → `tests/scrum2193-el-portal-no-ensena-borradores.test.mjs`

**Skill UI:** no cargada · no cambia ni un texto ni un estilo; cambia qué filas se leen.

**Qué pasaba.** `GET /cliente/:token` leía los 20 últimos presupuestos del cliente sin mirar el estado. Un borrador, y uno que
espera el visto bueno del jefe, salían con sus líneas y su precio antes de enviarse.

**Qué cambia.** La consulta deja fuera `draft` y `pending_approval`. Enviado, aceptado, rechazado y caducado siguen igual. Si
no queda ninguno sale el texto que ya había. Un enlace que el profesional ya copió sigue abriendo su presupuesto: esa ruta
no se toca.

**Quién lo pidió.** El fundador, por escrito en la ventana del orquestador, 2026-12-24T02:22:55.458Z, uuid
`cd7a94f5-57b1-4a91-ae58-6f7ca6315d29`: «quita los borradores de la página del cliente». `pending_approval` va dentro porque es
lo mismo: un presupuesto que el cliente aún no ha recibido. El fichero es del J2 (equipo de Javier): avisado su orquestador.

| Aceptación | Dónde se ve |
|---|---|
| Un borrador no sale, ni sus líneas ni su enlace | primer caso del test |
| Los enviados y decididos siguen saliendo | caso CONTROL |
| Rojo sin el arreglo | dos mutaciones, las dos tumban el primer caso |
