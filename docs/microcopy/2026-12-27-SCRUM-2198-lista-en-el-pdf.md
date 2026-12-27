# La lista de comprobación en el PDF del parte

**Aprobado por el orquestador por delegación del fundador** el 2026-12-27 — SCRUM-2198 comentario 25126.

Viven en `src/modules/jobs/infra/partePdfLista.ts` (`LISTA_PDF_ROTULOS`). Los lee el cliente en el PDF del parte, y solo salen
si el parte lleva la lista de una revisión.

## 1 · Los datos de la lista

> Lista de comprobación

> Lista:

> {nombre} · versión {version}

> Norma de referencia:

`{norma}` es lo que lleva escrito la lista; no afirma que se cumpla.

> {norma} · texto del {fecha}

> Instalación:

> Resultado:

Detrás van los recuentos: «Bien: 59 · Mal: 2 · No aplica: 2 · Sin contestar: 6».

> En esta visita solo se miran los puntos que quedaron pendientes.

Solo desde la segunda visita.

## 2 · La tabla de puntos

> Punto

> Resultado

> Sin contestar

> Falta decir qué falla: cuenta como sin contestar.

Debajo de un punto marcado «Mal» sin su nota.

> Nota:

> Fotos:

Detrás, los números de las fotos de ese punto: «Fotos: 1, 3».

## 3 · Fotos, piezas y hojas

> Foto {n}

Delante del pie que cada foto ya tenía.

> Esta foto no se puede imprimir.

> Piezas cambiadas

> Página {n} de {total}

## Reutilizados, ya firmados

«Bien», «Mal» y «No aplica» (SCRUM-2198 comentario 25086). «Parte {numero} · {fecha}», «Cant.», «Descripción», «Fotos» y «No se apuntó nada en
este apartado.» son los del PDF del parte.
