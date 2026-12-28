# Los datos de las fichas en el papel de la revisión

**Aprobado por el orquestador por delegación del fundador** el 2026-12-28 — SCRUM-2198 comentario 25352, y el NIF del técnico, con su
«No consta», en el 25354.

Viven en `src/modules/jobs/infra/partePdfLista.ts` (`LISTA_PDF_ROTULOS`). Los lee el cliente en el PDF del parte, y solo salen
si el parte lleva la lista de una revisión y la copia de esos datos.

## 1 · La empresa y la central

> Nº de autorización:

> Marca y modelo

> Número de serie

## 2 · La tabla de aparatos

> Aparatos de la instalación

> Aparato

> No consta

En la marca y el modelo, en el número de serie y en el NIF del técnico, cuando no se sabe.

## Reutilizados, ya firmados

«NIF: », el de la empresa en este mismo papel (`PARTE_PDF_ROTULOS.nif`), bajo «Firmado por:» en la casilla del técnico.
