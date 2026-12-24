# Copiar el enlace de un presupuesto es entregarlo

**Aprobado por el orquestador por delegación del fundador** el 2026-12-24 — SCRUM-1656 comentario 24894.

**Firmado por el orquestador** con la delegación general de firma del fundador (la delegación en c.21978).

Dos textos nuevos. El aviso de que se ha copiado («✓ Enlace copiado — mándaselo por SMS o desde tu WhatsApp») ya existía y
no cambia.

## La línea del historial del cliente, literal

> Presupuesto {número}: enlace copiado para enviárselo al cliente

El número es el que se ve en el panel: `#12`, o `#12.1` con revisión. Uno antiguo sin número queda en «Presupuesto: enlace…».

La escribe `src/modules/quotes/domain/entregaPorEnlace.ts` y se lee en «Actividad reciente», en la ficha del cliente.

## El aviso si YaQu no llega a apuntarlo, literal

> El enlace está copiado, pero no hemos podido confirmar que quede como enviado.

Sale en la ficha del presupuesto (`TEXTO_ENLACE_SIN_APUNTAR`, `public/dashboard/js/quotesDetailView.js`). Dice «confirmar» y no
«apuntar» porque también sale sin red, cuando no se sabe si el servidor llegó a apuntarlo.
