# SCRUM-1776 · El comentario del export deja de repetir el motivo caducado de «un XML por año natural»

**Medido contra:** `origin/main` = `d80dee24e44bb40ff2a14e9dfc6b2553db53215b` · 2026-12-24T03:41:32Z (cabecera `Date` de GitHub)

Versión: mantenimiento

A9: sin fallo que generalice — un comentario copiaba un motivo del máster y el máster lo cambió; ahora lo cita en vez de copiarlo.

Tarea programada en la nube (rutina «frases que ya no son verdad»), sin puesto asignado. Rama `claude/scrum-1776-frases-caducadas`,
compartida con SCRUM-1776, 1964, 1881 y 1523, un commit por ticket.

**Qué pasaba.** El comentario de la fase 1b de `GET /admin/exports/datos.zip` (`src/modules/exports/app/routes/exports.routes.ts`)
decía «el registro RRSIF se organiza por ejercicio y la cadena de huellas es anual — recortar por meses rompería el
encadenamiento…». SCRUM-1770 retiró ese motivo del máster el 19-nov-2026: el corte por año es una decisión de producto.

**Qué cambia.** Cuatro líneas de comentario, ni una de código. El motivo ya no se copia: se remite a `docs/YAQU_MASTER.md`, entrada
«SCRUM-82 (23-jul-2026)», por la frase «Es una decisión de PRODUCTO, no una exigencia de la norma», no por su número de línea.

**Prueba.** No hay ninguna: es un comentario y no cambia ninguna conducta. Se comprobó que la frase citada sale una sola vez en el máster.

**Visto y no tocado (fuera del encargo).** `src/modules/exports/domain/exportData.ts`, en el comentario de SCRUM-82 de `construirLeeme`,
sigue diciendo «el registro RRSIF es por ejercicio», que es la misma idea.
