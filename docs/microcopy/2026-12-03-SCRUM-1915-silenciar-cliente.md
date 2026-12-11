# El silencio del cliente en su ficha — insignia y botón · SCRUM-1954 (diseño en SCRUM-1915 ②)

**Aprobado por el orquestador por delegación del fundador** el 2026-12-03 — SCRUM-1656 comentario 23150.

**Firmado por el orquestador** el 3-dic-2026 con la delegación general de firma del fundador
(**SCRUM-1656**, uso **nº38**; la delegación en c.21978): «FIRMO los 3 literales, letra intacta, para la
ficha del cliente». S1 dejó escritos los literales en `docs/master/SCRUM-1915.md` sin pintarlos; los aplica
y escribe aquí jv-j2fy (J2, SCRUM-1954): es quien los aplicó contando que se firmaron, no la firma; la
firma es el registro del uso nº38.

Se pintan en `public/dashboard/js/customerDetailView.js` (`SILENCIO_CLIENTE.TEXTOS`): la insignia junto al
nombre, solo si el cliente está silenciado; el botón, solo al jefe, en la fila de acciones de la cabecera,
detrás de «✎ Editar», con uno u otro texto según el estado. Si el estado no se puede leer, no sale ninguno
de los tres. Un error al pulsar usa el genérico que la ficha ya tenía (SCRUM-1124 c.17002): no hay texto
nuevo.

## Textos aprobados, literales

> Silenciado: no se le envía nada

> Silenciar envíos

> Quitar silencio
