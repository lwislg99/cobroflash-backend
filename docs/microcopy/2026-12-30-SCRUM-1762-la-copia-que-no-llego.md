# La copia firmada que no le llegó al cliente por el máximo de mensajes

**Aprobado por el orquestador por delegación del fundador** el 2026-12-30 — SCRUM-1762 comentario 25439.

## Texto aprobado, literal

> La copia firmada no le llegó a tu cliente: ese día ya había recibido el máximo de mensajes. Envíasela por WhatsApp o descarga el PDF.

## Dónde se pinta

`public/dashboard/js/albaranDetailView.js`, `TEXTO_COPIA_NO_LLEGO_POR_EL_TOPE`: en la ficha del albarán firmado, encima de los botones, cuando la
última copia no salió por el máximo diario del cliente y ninguna otra ha salido. Se quita cuando sale una.

Si la copia falló por otro motivo, o el cliente ya no puede recibir WhatsApp, salen los dos textos ya firmados en SCRUM-1460.
