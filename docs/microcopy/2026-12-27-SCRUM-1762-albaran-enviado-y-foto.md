# El albarán enviado y la foto añadida

**Aprobado por el orquestador por delegación del fundador** el 2026-12-27 — SCRUM-1762 comentario 25201 (delegación: SCRUM-1656 comentario 21978).

Se pintan en el aviso flotante de la casa, en la ficha del albarán (`public/dashboard/js/albaranDetailView.js`), después de refrescarla.

## Los textos, literales

> Albarán enviado por WhatsApp.

Tras «Enviar por WhatsApp», solo si el servidor confirma que salió (`sent: true`).

> Foto añadida.

Tras «📷 Añadir foto», solo si se ha añadido una. Si esa foto ya estaba (`already`), no sale.
