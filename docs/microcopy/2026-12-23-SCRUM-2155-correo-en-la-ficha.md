# SCRUM-2155 y SCRUM-1558 (b) · el correo, en la ficha del presupuesto

**Aprobado por el orquestador por delegación del fundador** el 2026-12-23 — SCRUM-2155 comentario 24387.

**Aplicado en el mismo acto** (regla 30). Es una firma del orquestador (delegación general de SCRUM-1656 c.21978).
El comentario 24387 es la copia, escrita por la S4. La frase del rebote la firmó antes el fundador: SCRUM-1558
comentario 22575.

## Texto aprobado, literal

> Correo: Enviado

> Correo: Entregado

> Correo: No entregado

> Correo: No enviado

> El email no llegó: la dirección de tu cliente lo ha rechazado. Revisa su email o envíale el enlace por WhatsApp.

## Dónde se pinta

- `public/dashboard/js/api.js`, `correoDeliveryChip`: la etiqueta, con la fecha del intento detrás (« · 21 dic»).
- `public/dashboard/js/quotesDetailView.js`: la etiqueta junto a la de WhatsApp, y la frase debajo cuando el último
  correo rebotó.