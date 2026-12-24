# El parte cambia mientras se firma

**Aprobado por el orquestador por delegación del fundador** el 2026-12-24 — SCRUM-1656 comentario 24901.

Se pinta en la ficha del parte (`public/dashboard/js/parteDetailView.js`), dentro del bloque que ha cambiado, cuando la firma
se acaba de hacer con cobertura y el servidor la rechaza porque el parte ya no es el que se estaba leyendo. Vale para el
cliente y para el técnico.

## El texto, literal

> El parte ha cambiado mientras se firmaba. Revísalo y vuelve a firmar.

La firma que sí estaba esperando cobertura conserva su texto, el de SCRUM-890.
