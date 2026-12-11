# La firma del parte, vista, y el parte en PDF · SCRUM-1952

**Aprobado por el orquestador por delegación del fundador** el 2026-12-04 — SCRUM-1656 comentario 23199.

Firmados por el orquestador el 4-dic-2026 con la delegación general de firma del fundador (**SCRUM-1656**,
uso **nº53**; la delegación en c.21978). Los propuso la S4 al construir SCRUM-1952; lo escribe aquí la sesión
que los aplica, que no es la firma: la firma es el registro del uso nº53.

Se pintan en `public/dashboard/js/parteDetailView.js` (`TEXTOS`) y en el PDF del parte
(`src/modules/jobs/infra/partePdf.service.ts`, `PARTE_PDF_ROTULOS`).

## Textos aprobados, literales

> Firmado el {fecha} a las {hora}

R1 · bajo «Firmado por el cliente …» y «Firmado por el técnico …» en la ficha del parte firmado, y bajo
cada firma del PDF (el sitio del PDF lo confirmó el firmante en el mismo uso nº53). `{fecha}` = «4 de
diciembre de 2026», `{hora}` = «10:32», en la zona del negocio.

> PARTE DE TRABAJO

R2 · título del PDF del parte.

> Parte {numero} · {fecha}

R3 · subtítulo del PDF del parte (`{fecha}` = «04/12/2026»).

> Cliente: 

R4 · rótulo del cliente en el PDF del parte (con su espacio final: el nombre va detrás). El albarán dice
«Receptor: ».

> Huella del contenido (SHA-256): {hash}

R5 · bajo las firmas del PDF, sólo si el parte tiene sello (`contenido_hash`, que se imprime tal cual; no se
recalcula).

## Reutilizados (estrenan sitio, no palabra; en el mismo uso nº53)

- «Descargar PDF» — el botón del albarán, del presupuesto y de la factura; en la ficha del parte, sólo con el
  parte firmado (en borrador el servidor responde 409).
- «En calidad de: » — `ALBARAN_ROTULOS.pdfEnCalidadDe` (asesor, 5-ago-2026), en la ficha y en el PDF.
- Del PDF del albarán: «Emisor: », «NIF: », «WhatsApp », «Firmado por: » y «Generado con YaQu · yaqu.app».
- De la ficha del parte (`TEXTOS`, cada uno con su firma allí): «Firma del cliente», «Firma del técnico»
  (también como texto alternativo del trazo), «Dirección de la obra», «REF», «Tipo de intervención» y sus
  tres tipos, «Técnicos», «Entrada», «Salida», «Desplazamientos (nº de viajes)», «Kilómetros», «Sin
  apuntar», «Mano de obra», «Materiales», «UNDS», «Descripción», «No se apuntó nada en este apartado.»,
  «Notas», «Tiempo en la obra», «Total», «a mano», «Fotos», «Firmas», «Falta la firma del cliente.» y
  «Falta la firma del técnico.».
