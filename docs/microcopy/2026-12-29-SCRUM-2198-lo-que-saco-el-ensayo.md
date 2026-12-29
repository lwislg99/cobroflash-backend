# Lo que sacó el ensayo de Mantenimientos

**Aprobado por el orquestador por delegación del fundador** el 2026-12-29 — SCRUM-2198 comentario 25414.

Solo se ven con el interruptor de mantenimientos encendido en la empresa. Hoy está apagado.

## 1 · Borrar una instalación, en la ficha del cliente

En `public/dashboard/js/customerDetailView.js`. Van dentro de la pregunta de borrar un equipo, que ya estaba firmada, detrás de su nombre. Cada
cosa sale solo si la hay. Una revisión con historial no se nombra en «También se borra»: por ella sale `seConservan`.

| Clave | Texto |
|---|---|
| `tambien` | También se borra: {que}. |
| `unDetector` | 1 detector |
| `variosDetectores` | {n} detectores |
| `unaRevision` | su revisión |
| `variasRevisiones` | sus revisiones |
| `cuota` | su cuota |
| `seConservan` | Sus revisiones hechas se conservan. |
| `conVisita` | Esta instalación tiene una visita sin hacer. Termínala o archívala en Trabajos y vuelve a intentarlo. |

## 2 · Lo que vence

En `public/dashboard/js/mantenimientosView.js`.

| Clave | Texto |
|---|---|
| `sinFecha` | Sin fecha |
| `cuantasSinFecha` | {n} sin fecha |
| `queBuscar` | Alarma, cliente, abonado o dirección |

`queBuscar` sustituye al texto firmado en el comentario 25190.
