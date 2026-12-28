# Terminar una revisión a medias, la instalación del trabajo y las fotos del PDF · SCRUM-2198af

**Aprobado por el orquestador por delegación del fundador** el 2026-12-28 — SCRUM-2198 comentario 25303.

Ocho textos. Salen solo en empresas con los mantenimientos encendidos. Las alternativas no se eligieron.

## Aviso al pulsar «Marcar terminado»

En `public/dashboard/js/jobsCierreTrabajo.js`. Lo abren la ficha del trabajo y la lista. El otro botón es «Cancelar», el de siempre.

### 1 · Falta uno

> Falta 1 punto de {total} por contestar

### 2 · Faltan varios

> Faltan {n} puntos de {total} por contestar

Alternativa para 1 y 2: «Quedan {n} puntos sin contestar».

### 3 · Está todo contestado y falta firmar

> Falta la firma del técnico

Alternativa: «El técnico no ha firmado».

### 4 · Qué pasa si se sigue

> Si terminas el trabajo ahora, la revisión no contará como hecha: seguirá pendiente y habrá que crear otra visita.

Alternativa: «Puedes terminar el trabajo, pero la revisión seguirá pendiente. Para acabarla habrá que crear otra visita.».

### 5 · El botón

> Terminar igualmente

Alternativa: «Terminar el trabajo».

## La instalación, en la cabecera del trabajo

En `public/dashboard/js/jobDetailView.js`. Detrás van el nombre, el sitio y dónde está. En el PDF del parte ya se llama así.

### 6 · El rótulo

> Instalación:

Alternativa: «Alarma: », que no valdría para otros aparatos.

## Debajo de cada foto, en el PDF de un parte con lista

En `src/modules/jobs/infra/partePdfLista.ts`. `{punto}` es el punto de la lista y, si es de un detector, su nombre y su ubicación.

### 7 · De qué punto es

> Punto: {punto}

Alternativa: el punto a secas, sin rótulo.

## No se puede volver a poner en curso

En `src/modules/maintenance/domain/visitaDelTrabajo.ts`. Sale detrás de «No se pudo completar la acción: », el aviso de siempre.

### 8 · Ya hay otra visita

> esta revisión ya tiene otra visita creada.

Alternativa: «ya se ha creado otra visita para esta revisión.».

## Sin texto nuevo

- «Parado a las {hora}. Se subirá cuando vuelva la conexión.» (SCRUM-307) sale también junto a las firmas.
- SCRUM-2198ag (un trabajo cerrado tampoco cuenta como visita abierta) no estrena texto. Decisión de Luis: «sí, que un trabajo cerrado con la revisión a medias deje crear otra visita, cambia esa prueba y súbelo» (2026-12-28T16:08:19Z, 580dcf26-1671-4f45-ab3b-9d7f4fbd42bf) y «sí, cambia también las otras dos pruebas del trabajo cerrado a medias y súbelo» (2026-12-28T16:10:35Z, 3e263b36-c610-4ccf-83e4-67373f676a7f), escritas por Luis en la ventana del orquestador.
