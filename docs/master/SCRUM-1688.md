# SCRUM-1688 — El cliente que firma un parte recibe su copia por WhatsApp

**Puesto:** S1 · **Rama:** `scrum-1688-parte-firmado-por-whatsapp` · 23-dic-2026
**Medido contra:** `origin/main` = `26d4ac4da71e1cdbb84454caf886517ae02f75cb` · 2026-12-23T12:31:24Z (cabecera `Date:` de `gh api -i zen`)
A9: comprobación → `tests/scrum1688-parte-firmado-por-whatsapp.test.mjs`
Mutaciones: catálogo → `tests/scrum1688-parte-firmado-por-whatsapp.test.mjs`

Decisión del fundador, recogida en el comentario 24118 del ticket: la copia del parte firmado le llega al cliente por
WhatsApp, con la plantilla que ya existe.

## Lo que cambia

Cuando el cliente firma un parte, se le manda el mismo PDF que descarga el profesional.

- **Una vez por parte, sin columna nueva.** La ruta de la firma escribe sólo si la ranura del cliente sigue vacía. La
  petición que la gana es la única que manda; el reintento y la segunda petición salen antes con un 409.
- **Lo dispara la firma del cliente, no la del técnico.** Si el técnico firma primero, el envío espera al cliente.
- **Canal:** ventana de 24 h abierta, el PDF como documento; cerrada, la plantilla `albaran_firmado_es` con el nombre
  del cliente, el número del parte y el título del trabajo. Si el documento queda sin respuesta de Meta no se manda
  además la plantilla: pudo salir, y serían dos.
- **J6:** fuera de 9 a 21 en la hora del negocio no sale, y tampoco se manda después. Una firma hecha sin cobertura
  puede subir de noche. El tope por cliente y día, la baja, el botón de emergencia y el silencio son los de siempre.
- **La firma no espera al envío ni depende de él.** Lo que no sale teniendo número deja su fila `failed`, con su motivo,
  en los mensajes de WhatsApp de la ficha del cliente.
- Si el parte y su trabajo dicen clientes distintos, no se le manda a ninguno: el PDF nombra al del parte.
- `sendWhatsAppDocument` admite un `media_id` además de un enlace: el PDF sólo se sirve con sesión.

Sin texto nuevo, sin plantilla nueva y sin esquema.

## Lo que falta

Confirmado por el orquestador el 23-dic-2026: lo dispara la firma del cliente, y para esta entrega vale que fuera de
la franja no salga. Quedan dos piezas sin construir:

- **El envío a las 9.** Una firma de fuera de la franja queda como fallida (`fuera_de_franja`) y nadie la manda después.
- **El reinicio.** Si el proceso muere entre la firma y el envío, ese parte se queda sin copia y sin fila. No hay reintento.

## Límite

- La ficha del cliente enseña el estado de estos mensajes con «—» en la columna del documento, igual que hoy los
  albaranes: ponerle nombre es un texto nuevo.

## Aceptación

| aceptación | dónde se ve |
|---|---|
| Firmar un parte → un envío con el PDF del parte y las 3 variables | `tests/scrum1688-parte-firmado-por-whatsapp.test.mjs`, primer caso; en rojo antes del arreglo |
| Firmar dos veces o reintentar → un solo envío | el mismo test: «dos firmas del cliente a la vez» y «reintentar la firma ya hecha» |
| Control: un parte en borrador no envía nada, y un cliente sin teléfono tampoco | el mismo test, los dos casos «CONTROL» |
| Prueba real solo en +qa, a un número de prueba autorizado | NO HECHO → el orquestador, cuando esté desplegado |
