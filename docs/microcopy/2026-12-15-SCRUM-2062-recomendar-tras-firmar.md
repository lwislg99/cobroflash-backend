# «Recomendar a {Negocio}» tras firmar, y su tarjeta en Ajustes · SCRUM-2062

**Aprobado por el orquestador por delegación del fundador** el 2026-12-15 — SCRUM-2062 comentario 23618.

Propuestos por la S2 en `docs/master/SCRUM-2062.md` (tabla antes → después). El orquestador firmó 1-11
con dos cambios de comillas: dentro de «» van “ ”, en el 4 y en el 7.

**Dónde se pintan:**
- Página del cliente (`src/modules/system/app/routes/quoteDecisionLanding.routes.ts`, `TEXTOS_RECOMENDAR`): el
  botón y su línea, tras firmar (los pinta `quoteDecisionNavegador.ts` con `textContent`) y debajo de
  «Ya aceptaste…» (servidor, escapado). El mensaje reenviado lo compone el servidor y va codificado en
  `wa.me/?text=`.
- Ajustes › Tu página pública (`public/dashboard/js/settingsView.js`, `RECOMENDAR_COPY`).

**Qué cambió:** tras firmar, «Compartir por WhatsApp» pasa a «Recomendar a {Negocio}», y el mensaje
«✅ He aceptado mi presupuesto con {Negocio}. ¡Gracias!» pasa al de abajo. Con la casilla quitada vuelven los
dos de antes, sin tocar. El texto N3 «Ya aceptaste…» no cambia.

## Textos aprobados, literales

Con huecos (el guard no los cruza):

> Recomendar a {Negocio}

> Te paso el contacto de {Negocio}, me acaba de hacer un presupuesto. Escríbele aquí: {enlace}

> {Negocio} dice: “{detalle}”

Fijos:

> Pásale su contacto a un amigo o vecino por WhatsApp.

> Que te recomienden

> Cuando un cliente firma tu presupuesto, ve un botón para pasarle tu contacto a un amigo por WhatsApp. Lo manda él desde su móvil: YaQu no envía nada.

> Mostrar “Recomendar” a mis clientes después de firmar

> Un detalle para quien llegue recomendado (opcional)

> Va en el mensaje tal cual, a tu nombre. Lo cumples tú: YaQu no lo aplica ni lo cobra.

> Guardar

> Guardando…

«✓ Guardado.» y «No se pudo guardar. Inténtalo de nuevo.» ya existían en la tarjeta de la página pública.
En LATAM el mensaje dice «una cotización» en lugar de «un presupuesto» (el mismo criterio de género que el
«aceptado/a» de la página).

## Lo que queda sin firmar en esta pantalla

Nada nuevo.
