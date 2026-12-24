# SCRUM-2190 · Una factura anulada no se cobra ni se recuerda

## SCRUM-2190b · S2 · mitad de pantalla · rama `scrum-2190b-anulada-sin-acciones-en-el-trabajo`

**Medido contra:** `origin/main` = `b0f509d668885bfcb5d99091012d6152cbc3a30c` · 2026-12-23T23:10Z

**Skill UI:** cargada

**GO del fundador:** «sube el 2190», en la ventana del orquestador (uuid `c8aa5dfe-2a35-44e1-9e83-6f827a6f2bf4`, 2026-12-24T00:44:02.719Z, leído en su origen por S2). La mitad del servidor la sube S1 aparte.

A9: sin fallo que generalice — es la familia de SCRUM-153 (`!paid` no significa «pendiente»), y el caso ③ ata la fila al registro de la ficha de factura.

Mutaciones: catálogo → `tests/scrum2190b-anulada-no-se-cobra-ni-se-recuerda.test.mjs`

### Qué pasaba

Con una factura anulada de más de 7 días, el botón principal del trabajo era «Recordar pago». Su fila ofrecía «Marcar como PAGADA»,
«Recordar pago», «Reenviar por WhatsApp», «Enlace de pago» y «Cancelar cobro».

### Qué cambia

- `jobNextAction.js`: una anulada no se recuerda, y no tapa a la pendiente que venga detrás. Lo leen la ficha y la lista de Trabajos.
- `jobDetailView.js`: la fila de una anulada no ofrece ninguna acción, igual que la ficha de factura (`invoiceActionsRegistry.js`,
  columna `annulled`).
- Pendiente, vencida y pagada ofrecen lo mismo que antes. **Ningún texto nuevo.**

### Lo que queda fuera

- La original rectificada con R1: se decide con el dato que dé S1 en el ticket.
- El enlace de pago que el cliente ya tenga de una factura que luego se anula: contado en SCRUM-2190.

### Aceptación → dónde se ve

| aceptación | dónde se ve |
|---|---|
| Con una anulada, las dos rutas contestan error, no crean cobro y no llaman a WhatsApp | NO HECHO → S1, SCRUM-2190 |
| Pendiente, vencida y pagada siguen igual | `tests/scrum2190b-anulada-no-se-cobra-ni-se-recuerda.test.mjs`, caso ④ |
| La pantalla no ofrece esas acciones en una anulada | el mismo, casos ① y ② |
| Pruebas que fallan antes del arreglo | casos ① y ②, en rojo sin el arreglo |
