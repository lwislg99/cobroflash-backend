# SCRUM-2154 ④ · la hoja de cobro de la factura

**Aprobado por el orquestador por delegación del fundador** el 2026-12-23 — SCRUM-2154 comentario 24429.

Es una firma del orquestador (delegación general de SCRUM-1656 c.21978), dada en su respuesta al plan del trozo ④. El
comentario 24429 es la copia, escrita por la S2.

## Texto aprobado, literal

> ¿Qué importe has recibido?

> Es el total de la factura.

> Es el total del justificante.

> No coincide con el total ({total}). La factura seguirá pendiente y quedará anotado lo que has recibido.

> No coincide con el total ({total}). El justificante seguirá pendiente y quedará anotado lo que has recibido.

> Anotar importe

> Una factura cobrada no vuelve a pendiente. Repasa los datos antes de guardar.

## Dónde se pinta

- `public/dashboard/js/invoiceDetailView.js`, `HOJA_COBRO_TEXTOS`: la hoja que abre «Marcar como cobrada». Los de
  «justificante», solo si el documento lo es; el último, solo en facturas. Bajo el título, «Factura F260001 · Cliente de
  Prueba» o «Justificante J-0001 · Cliente de Prueba».
