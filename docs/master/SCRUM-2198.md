# SCRUM-2198 — Partes sin facturar

## 2198a · Los partes firmados, con importe y sin factura, en su lista

**Puesto:** S1 · **Rama:** `scrum-2198a-partes-sin-facturar` · 26-dic-2026
**Medido contra:** `origin/main` = `4f0d375ee30c52c20ce2b961b2be753292c75a9c` · 2026-12-26T22:22:15Z
**Skill UI:** cargada (`yaqu-premium-ui`; 0 tokens nuevos, componentes que ya existían: pestañas, tarjeta-fila, distintivo, vacío y error)
A9: sin fallo que generalice — era una lista que faltaba, no una regla mal escrita.
Mutaciones: catálogo → `tests/scrum2198-partes-sin-facturar.test.mjs` y `tests/scrum2198-pantalla-sin-facturar.test.mjs`

**El hueco.** Con el último precio puesto, un parte firmado salía de «Partes por valorar» y no entraba en ninguna otra lista.

### Qué hace

Segunda pestaña, «Sin facturar», en la pantalla «Partes por valorar» de la oficina, con cuántos hay. La fila **abre** el parte ahí
mismo; la factura se hace con el «+ Nueva factura» que el parte ya llevaba. La lista no escribe nada ni tiene botón que emita.

| Parte | ¿Sale? |
|---|---|
| Firmado, todos los precios puestos, importe mayor que 0, `invoiceId` nulo | Sí |
| Su factura se anuló o se rectificó entera | Sí: `soltarLoFacturado` (SCRUM-2195) ya suelta la marca |
| Borrador, facturado, a 0 €, o con algún precio o IVA por poner (sigue en «Por valorar») | No |
| Ya en un albarán | No: se cobra por él (SCRUM-1695) |
| De un trabajo con presupuesto aceptado, o con una factura del presupuesto que sigue valiendo | No, pero se **cuenta** y se dice al pie |

Las reglas se importan (`lineasDelParteParaFactura`, `partesEnAlbaran`, `facturasQueValen`); el camino de emisión no se toca. El
importe es **sin IVA**: el `totalBase` de la ficha del parte, de la misma función, para que la fila y el parte abierto coincidan al céntimo.

La lista sale de `GET /admin/partes/oficina/pendientes?vista=sin-facturar`. Sin el parámetro, la ruta responde lo de siempre y no hace
ninguna consulta de más (la usa el recuento del menú). Filtra por negocio en cada consulta; operario 403; facturas apagadas 409, y la
pantalla ni enseña la pestaña ni la pide.

### Límites

- 🟠 La emisión sí permite facturar un parte de un trabajo con presupuesto (SCRUM-1780 c.22244 ③). La lista es más prudente: no invita.
- 🟠 Los albaranes anteriores a SCRUM-1914 no guardan de qué parte vienen: su parte saldría aquí.
- 🟠 Las facturas anuladas antes de SCRUM-2195 no soltaron su marca: esos partes no vuelven.
- El menú sigue contando solo los de «Por valorar».
- Sin tope de filas. Sin cambios de esquema.

Textos: `docs/microcopy/2026-12-26-SCRUM-2198-partes-sin-facturar.md`, firmados en SCRUM-2198 comentario 25076.
