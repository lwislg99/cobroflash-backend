# El parte: al ir a firmar, si queda un cambio sin guardar

**Aprobado por el orquestador por delegación del fundador** el 2026-12-24 — SCRUM-1656 comentario 21978.

Se pinta dentro de la hoja de firma (`public/dashboard/js/signaturePad.js`), entre el resumen de lo que se firma y la
confirmación, a la vista sin desplazar. El texto lo pone el parte (`public/dashboard/js/parteDetailView.js`), igual para el
cliente y para el técnico, y solo cuando en la ficha queda algo escrito que no ha llegado a YaQu. No bloquea la firma.

## El texto, literal

> Hay un cambio sin guardar. No va en lo que se firma.
