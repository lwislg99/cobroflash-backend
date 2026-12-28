# SCRUM-2202 — Un envío cada vez

**Puesto:** S1 · **Rama:** `scrum-2202-un-envio-cada-vez` · 28-dic-2026
**Medido contra:** `origin/main` = `4278f08befb41186b6c2e63198fb608dd2a49474` · 2026-12-28T07:47:29Z
A9: comprobación → `tests/scrum2202-un-envio-cada-vez.test.mjs`
Mutaciones: catálogo → `tests/scrum2202-un-envio-cada-vez.test.mjs`

El mismo documento, al mismo destino y por la misma vía sale una vez cada dos minutos. Pasados, «Reenviar» vuelve a salir.
Vale para el presupuesto por WhatsApp y por correo, el albarán para firmar y el albarán firmado.

## Cómo

`src/modules/messaging/domain/unEnvioCadaVez.ts`: antes de mandar reserva una fila en `whatsapp_messages` bajo un cerrojo corto por
negocio (espacio 1760), y habla con el proveedor ya fuera de él. Es el modelo del parte (SCRUM-1688), que se queda como está.

| Qué pasó con el primero | Qué contesta la repetición |
|---|---|
| Salió | Lo mismo que él, sin mandar ni apuntar otra vez |
| Se aceptó y después el proveedor avisa de que no llegó | Deja de contar: «Reenviar» sale sin esperar |
| No salió, y es seguro | Se puede volver a enviar en el momento |
| No se sabe | «No está confirmado»; no manda otro |
| El proceso murió | Igual que «no se sabe», hasta que pasan los dos minutos |

- **Contenido cambiado:** la clave lleva una huella del contenido. En el presupuesto, los campos que hereda una revisión
  (`REVISION_HEREDA`), el número y los nombres; en el albarán, su `version`, el número y los nombres. Si algo cambia, sale.
- **Lo que no entra en la huella:** el estado, las fechas de envío y la llave del enlace, porque los cambia el propio envío.
- **La reserva no es un envío.** Nace sin cliente, sin documento y sin número, que es por donde buscan las listas, el chip de entrega,
  la ficha del cliente y el paquete de disputa. No es plantilla: no gasta tope ni entra en la tasa de entrega. Las métricas de ventana
  la apartan. No se borra ninguna: la que ya no cuenta se vuelve a usar, así que no se acumulan.
- **Sin cambio de esquema** y sin ningún envío ni reintento automático nuevo.

## Aceptación → dónde se ve

| Aceptación | Dónde |
|---|---|
| Dos y siete a la vez, un envío | el test, y con procesos distintos `docs/master/evidencias/SCRUM-2202/procesos-a-la-vez.mjs` |
| Dentro de dos minutos no sale; pasados, sí | «repetir antes de dos minutos…» |
| Avisan de que no llegó: se reenvía, y sale uno | «si el proveedor avisa de que no llegó…», y con procesos distintos |
| Documento cambiado o destino corregido: sale | «si el documento ha cambiado…», «a otro destino, sale» |
| Ni tope, ni métricas, ni chip | «nadie lee la reserva como un envío» |
| Sin respuesta no se dice que ha fallado | «el albarán sin respuesta…» |

## Decisiones

- **El correo reserva también en `whatsapp_messages`,** no en `email_messages`: `scrum508` fija qué escrituras puede tener esa tabla
  y la reserva pediría más. La fila del correo se sigue escribiendo igual.
- **Texto sin respuesta:** el albarán usa la frase ya aprobada del parte, palabra por palabra. El presupuesto conserva las suyas
  (`ENVIO_NO_SALIO`), que tampoco dicen que haya fallado.

## Límites

- La prueba con Postgres se lanza a mano; no corre en el CI (pediría una línea en el inventario de `scrum419`).
- La fila de un proceso muerto queda en la tabla, sin que nadie la lea, hasta el siguiente envío de ese negocio.
