# El parte sin cobertura: lo que se ve es una copia de este móvil

**Aprobado por el orquestador por delegación del fundador** el 2026-12-24 — SCRUM-1656 comentario 24906.

Se pinta arriba de la ficha del parte (`public/dashboard/js/parteDetailView.js`) cuando no se llega a YaQu, sin red o porque
no contesta, y ese parte ya se había abierto antes en el móvil. Desaparece solo en cuanto se relee del servidor.

## El texto, literal

> Esto es una copia guardada en este móvil el {fecha} a las {hora}, sin las fotos. Se pondrá al día cuando vuelva la conexión.

- «sin las fotos», porque no se guardan: sin decirlo, parecería que se han perdido.
- «cuando vuelva la conexión» es la forma ya firmada en SCRUM-918.

En «Trabajos», sin cobertura, esos partes salen bajo el rótulo «Partes», que ya existía (`jobDetailView.js`).
