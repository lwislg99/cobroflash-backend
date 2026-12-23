# SCRUM-2172 · Al suprimir una empresa se cierran sus sesiones, enlaces y códigos de acceso (S1, 23-dic-2026)

**Medido contra:** `origin/main` = `9cb3cecd399d295c508b2fccf010434ebc7e18a2` · 2026-12-23T18:36:43Z
A9: comprobación → `tests/scrum2172-cerrar-accesos-al-suprimir.test.mjs`
Mutaciones: catálogo → `tests/scrum2172-cerrar-accesos-al-suprimir.test.mjs`

Va encima de SCRUM-2167. Datos de clientes: no se sube sin el sí del fundador.

## El defecto, medido

Con la app real sobre un Postgres desechable, después de suprimir una empresa la cookie de antes seguía abriendo `GET /admin/me`: **200 el dueño y 200 el empleado**. Víctimas hoy: ninguna, `MERCHANT_DELETE_ENABLED` está apagado.

## Qué hay ahora

- Al suprimir se **caducan** todas las sesiones y los enlaces de esa empresa, los de acceso y los de invitación, del dueño y de los empleados. El código de 6 cifras sale del enlace, así que caduca con él.
- Se caducan y no se borran: la supresión no borra filas, y lo vigilan dos casos de `scrum497`. La primera versión de este arreglo las borraba y esos guards la pararon.
- Tapar los datos y cerrar los accesos van en **una sola transacción**. Antes cada tabla se escribía por su cuenta y un fallo a mitad dejaba la empresa medio tapada. La anotación en `AuditLog` queda fuera a propósito: el intento consta aunque lo demás se deshaga.
- De SCRUM-2042 se toma el criterio (sesiones y enlaces), no su función: aquélla va por operario y borra.

No hay cambio de esquema. No se toca el login, ninguna factura ni cómo se emite.

## Lo que NO cubre

Un enlace que se esté canjeando, o pidiendo, en el mismo instante en que se confirma la supresión puede dejar un acceso vivo. Deducido del código, no reproducido. Repetir la supresión lo cierra; impedirlo del todo pide tocar el login.

## Aceptación

| aceptación (literal) | dónde se ve |
|---|---|
| Medido primero, contra Postgres desechable: tras suprimir, la sesión de antes sigue abriendo rutas (dueño y empleado) | arriba, «El defecto, medido»: 200 y 200 |
| Al suprimir se invalidan, en la misma transacción, las sesiones, los enlaces y los códigos de acceso pendientes de esa empresa | `tests/scrum2172-cerrar-accesos-al-suprimir.test.mjs`: 401 con las dos sesiones, los dos enlaces no entran, y un fallo a mitad se deshace entero. El código no se prueba aparte: es la misma fila que el enlace |
| Se mira si SCRUM-2042 dejó algo que se pueda reutilizar | arriba, «Qué hay ahora» |
| Las sesiones de otra empresa siguen vivas, con su prueba | la misma prueba, empresa «ajena»: 200 y 200, y su invitación entra |
| Sin cambio de esquema | `prisma/schema.prisma` no está en el diff |

### 23-dic, después del CI: sin plazo propio en la transacción

El CI cayó por tres guards. `scrum560` y `scrum702` eran de la prueba (pedía con `fetch` y leía `NODE_ENV`). `scrum728` no
deja fijar plazo a una transacción, y la supresión llevaba uno de 60 s: se quita. Son dos líneas de
`supresionMerchant.service.ts` que cambiaron DESPUÉS del GO del fundador, con el visto bueno del orquestador. Queda el
plazo de Prisma, 5 s; si no cabe, la supresión falla y se deshace entera.

Medido contra Postgres 16 local, una vez cada tamaño, con 50 empleados:

| clientes | correos | tiempo |
|---|---|---|
| 500 | 500 | 1,4 s (con el arranque en frío) |
| 5.000 | 5.000 | 0,7 s |
| 20.000 | 20.000 | 3,8 s |

No mide presupuestos, partes ni facturas, ni la red de Railway.

🔴 **CONDICIÓN para encender `MERCHANT_DELETE_ENABLED`:** antes hay que medir la supresión con una empresa completa (también
presupuestos, partes y facturas) y decidir si se fija otro plazo o se reduce el trabajo dentro de la transacción. Sin esa
medida no se enciende.
