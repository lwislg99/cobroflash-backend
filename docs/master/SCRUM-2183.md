# SCRUM-2183 · La ficha del trabajo pintaba «Pendiente» una factura anulada

## SCRUM-2183 · S2 · la fila lee la pieza oficial del estado de factura · rama `scrum-2183-anulada-en-ficha-del-trabajo`

**Medido contra:** `origin/main` = `b0f509d668885bfcb5d99091012d6152cbc3a30c` · 2026-12-23T22:45Z

**Skill UI:** cargada

A9: sin fallo que generalice — era la última copia del mapa de estados de factura en el panel (`'expired' ?` da cero sitios más en `public/dashboard/js`).

Mutaciones: catálogo → `tests/scrum2183-anulada-en-la-ficha-del-trabajo.test.mjs`

### Qué pasaba

Reproducido en el banco, con la ficha real montada: una factura `annulled` salía «Pendiente» con la píldora ámbar.
`jobDetailView.js` tenía su propia copia del mapa, que solo conocía `paid` y `expired`; el resto caía en «Pendiente».

### Qué cambia

- La fila lee `invoiceStatusMeta` (`api.js`), la misma pieza que la lista de Facturas, su ficha, el buscador y la ficha del cliente.
- Pagada, vencida y pendiente se ven igual: `.status-pill` ya las pinta en mayúsculas y la clase no cambia.
- **Ningún texto nuevo:** «ANULADA» ya estaba en producción en esa pieza.

### Sumas: miradas, no se tocan

La anulada no suma en ningún sitio de la ficha: `facturasVigentes` (`jobCobroHuecos.js`) la quita de lo facturado y de «sin cobrar», y
`totalFacturadoDe` (servidor) la salta.

### Lo que queda fuera: las ACCIONES sobre una anulada

Medido en el banco y sin tocar, porque es dinero y WhatsApp. Está contado en Jira, SCRUM-2183.

### Aceptación → dónde se ve

| aceptación | dónde se ve |
|---|---|
| Una factura anulada se ve como anulada; pagada, vencida y pendiente siguen igual | `tests/scrum2183-anulada-en-la-ficha-del-trabajo.test.mjs`, casos 1 y 2 |
| Un estado desconocido no se disfraza de «Pendiente» | el mismo fichero, caso 3 |
| Prueba que falla antes del arreglo | casos 1 y 3, en rojo sobre `main` |
| Mirar si alguna suma o aviso cuenta la anulada como pendiente | sumas, no; «Recordar pago» sí la trata como pendiente → contado en Jira |
