# Reenviar por WhatsApp una factura que ya no se debe

**Aprobado por el orquestador por delegación del fundador** el 2026-12-24 — SCRUM-1656 comentario 24723.

Los pinta la ficha de la factura cuando el profesional pulsa «Enviar por WhatsApp» y la factura ya no se cobra.
Los manda `POST /admin/invoices/:id/resend-whatsapp` con su 409 (SCRUM-2190d).

## Los dos avisos, literal

> Esta factura está anulada: ya no hay nada que cobrar.

> Esta factura está rectificada por el importe entero: ya no hay nada que cobrar.
