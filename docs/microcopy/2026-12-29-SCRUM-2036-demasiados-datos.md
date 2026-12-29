# Una petición con demasiados datos · SCRUM-2036e

**Aprobado por el orquestador por delegación del fundador** el 2026-12-29 — SCRUM-2036 comentario 25403.

Lo contesta el servidor (`src/core/http/topeDeElementos.ts`) cuando las listas de una petición suman más elementos que el tope
general. El panel lo pinta donde ya pinta los mensajes del servidor (`mensajeParaPersona`, `public/dashboard/js/api.js`).

> Has enviado demasiados datos de una vez. Divídelo en partes más pequeñas.
