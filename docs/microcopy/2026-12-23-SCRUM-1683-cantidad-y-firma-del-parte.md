# La cantidad del parte y lo que falta para firmar · SCRUM-1683

**Aprobado por el orquestador por delegación del fundador** el 2026-12-23 — SCRUM-1656 comentario 23940.

Es una firma del orquestador (delegación general de SCRUM-1656 c.21978), NO del fundador. La propuesta está en
SCRUM-1683 c.23938. Lo escribe aquí la sesión que lo aplica (S4).

## Textos aprobados, literales

La cabecera de la cantidad en los dos bloques del parte. Sustituye a «UNDS»:

> Cant.

Vive en `public/dashboard/js/parteDetailView.js` (`TEXTOS.unds`) y en `src/modules/jobs/infra/partePdf.service.ts`
(`PARTE_PDF_ROTULOS.cantidad`). Condición de la firma: el PDF de los partes ya firmados no cambia, así que esos
conservan «UNDS» (`PARTE_PDF_ROTULOS.unds`).

Por qué «Confirmar firma» está apagado. Uno a la vez, encima de los botones y sólo mientras falte:

> Falta el nombre de quien firma.

> Falta escribir en calidad de qué firma.

> Falta la firma en el recuadro.

Viven en `public/dashboard/js/signaturePad.js` (`syncOk`). El pad es el mismo para el parte y para el albarán.

## Texto retirado

La guía de las horas, `TEXTOS.horasGuia` (SCRUM-916 comentario 17251: «La hora se elige, no se escribe.»). Se retira con
la misma firma y ya no se pinta en ningún sitio.
