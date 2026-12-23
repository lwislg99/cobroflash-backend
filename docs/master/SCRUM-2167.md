# SCRUM-2167 · Al suprimir una empresa se tapan también sus empleados y su dirección web (S1, 23-dic-2026)

**Medido contra:** `origin/main` = `9cb3cecd399d295c508b2fccf010434ebc7e18a2` · 2026-12-23T18:27:11Z
A9: comprobación → `tests/scrum2167-suprimir-empleados.test.mjs`
Mutaciones: catálogo → `tests/scrum2167-suprimir-empleados.test.mjs`

Va encima de SCRUM-2158 (mismo fichero). Datos de clientes: no se sube sin el sí del fundador.

## El defecto, reproducido

Contra un Postgres desechable, una empresa suprimida conservaba en claro el nombre y el correo de sus empleados y su dirección web (`Merchant.slug`). Víctimas hoy: ninguna, `MERCHANT_DELETE_ENABLED` está apagado.

No era un descuido: los tres estaban en la lista «sin decidir» de `tests/scrum497-dato-personal-no-sobrevive.test.mjs`, cada uno con su pregunta, y ningún otro camino de la supresión trataba a los empleados. Este ticket contesta las tres; la lista baja de 104 a 101.

## Qué hay ahora

| dato | qué pasa | por qué |
|---|---|---|
| nombre del empleado | el texto de redacción de siempre | igual que el resto |
| correo del empleado | `suprimido-<al azar>@suprimido.invalid`, distinto en cada fila | es único y obligatorio: ni admite NULL ni el mismo texto dos veces |
| dirección web | se vacía | es única y opcional, como el correo de la empresa en SCRUM-2158 |

- El valor del correo es al azar y no sale del id: nadie puede adivinarlo para pedir un código de acceso, ni ocuparlo antes para que la supresión choque. A `.invalid` no llega correo nunca (RFC 2606).
- La fila del empleado se conserva con su rol y su estado: de ella cuelgan asignaciones.
- Repetir la supresión no falla.
- Con el correo tapado, el empleado ya no puede pedir un enlace de acceso.
- `/p/<dirección>` de una empresa suprimida pasa a no existir, y la dirección queda libre para otra empresa.

No hay cambio de esquema. No se toca ninguna factura, ni su huella, ni cómo se emite.

## Lo que NO cubre

- El nombre y la firma del técnico dentro de un parte firmado (`parteTrabajo.firmadoTecnicoNombre`, `signatureTecnicoUrl`) siguen en «sin decidir»: es un documento firmado, otra pregunta.
- La supresión no cierra las sesiones abiertas, ni la del dueño ni las de los empleados. Leído en el código, no ejecutado. Ya era así.

## Aceptación

El ticket no trae lista de aceptación; estas líneas salen de su descripción y del encargo.

| aceptación | dónde se ve |
|---|---|
| comprobar si se dejaron fuera a propósito | arriba, «El defecto» |
| nombre y correo de los empleados tapados; cae antes y pasa después | `tests/scrum2167-suprimir-empleados.test.mjs`, «CONTRA POSTGRES» |
| dirección web tapada | la misma prueba |
| otra empresa y sus empleados, intactos | la misma prueba, tercera empresa |
| sin cambio de esquema | `prisma/schema.prisma` no está en el diff |
