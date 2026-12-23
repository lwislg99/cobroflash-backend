# SCRUM-1439 · el IVA a la vista en el presupuesto rápido

**Aprobado por el orquestador por delegación del fundador** el 2026-12-23 — SCRUM-1439 comentario 24248.

**Aplicado en el mismo acto** (regla 30). Es una firma del orquestador (delegación general de SCRUM-1656 c.21978).
El comentario 24248 es la copia, escrita por la S2. Que lo tecleado sea el precio sin IVA lo decidió el fundador:
SCRUM-1439 comentario 24221.

## Texto aprobado, literal

> IVA (%)

> Base imponible

> IVA

> Precio sin IVA

> {base} + {iva} de IVA = {total}

## Dónde se pinta

- `public/dashboard/js/homeView.js`, `QQ_IVA_TEXTOS`: el modal del presupuesto rápido, en sus dos modos.
- Al elegir el 10 % sale el aviso de `COPY_IVA_10`, ya firmado, que pone `tiposDeIva.js`.
