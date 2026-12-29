# El editor de las listas de revisión, y con cuál se hace la revisión del Excel

**Aprobado por el orquestador por delegación del fundador** el 2026-12-29 — SCRUM-2198 comentario 25421.

Solo lo ve el administrador, y solo con el interruptor de mantenimientos encendido en su empresa. Hoy está apagado. «Editar», «Guardar», «Cancelar»,
«Quitar», «Punto {n}», «+ Añadir punto», «Contestarlo en cada aparato», «Nombre de la lista», «Cada cuántos meses», «Máximo de meses entre una y otra»,
«La lista necesita al menos un punto.», «Hay un punto sin escribir. Escríbelo o quítalo.» y «Guardado.» ya estaban firmados.

## 1 · «Mantenimientos» → «Listas de revisión» (`mantenimientosView.js`, `LISTAS`)

| Clave | Texto | Dónde sale |
|---|---|---|
| `empezarVacia` | Empezar una vacía | Botón, a la derecha de «Tus listas» |
| `nueva` | Lista nueva | Título del editor al crearla |
| `editar` | Editar lista | Título del editor al editarla |
| `laUsaUna` | La usa 1 instalación. | En la tarjeta de la lista y arriba del editor |
| `laUsanVarias` | La usan {n} instalaciones. | Igual |
| `laUsaUnaEnPausa` | La usa 1 instalación, que está en pausa. | Igual |
| `laUsanConPausas` | La usan {n} instalaciones, {pausa} en pausa. | Igual |
| `archivar` | Archivar | Botón de la tarjeta, solo si no la usa ninguna instalación |
| `seguroArchivar` | ¿Archivar «{lista}»? Dejará de salir en tus listas y no podrás recuperarla. Lo ya hecho no cambia. | Pregunta antes de archivar |
| `archivada` | Lista archivada. | Aviso corto al archivarla |
| `noArchivadaUna` | No se ha archivado: ahora la usa 1 instalación. | Aviso, si alguien la ha puesto en una instalación entre medias |
| `noArchivadaVarias` | No se ha archivado: ahora la usan {n} instalaciones. | Igual |
| `yaNoEsta` | Esta lista ya no está: alguien la ha archivado. Copia lo que quieras conservar. | En el editor, al guardar una que otra persona ha archivado |
| `demasiadas` | Ya tienes {max} listas, el máximo. Archiva una que no uses para poder crear otra. | En el editor, al guardar la que pasa del máximo |

## 2 · Los bloques del editor (`listaPorBloques.js`, `TEXTOS`)

| Clave | Texto | Dónde sale |
|---|---|---|
| `unPunto` | 1 punto | Recuento de cada bloque y del total |
| `variosPuntos` | {n} puntos | Igual |
| `ningunPunto` | Sin puntos | Recuento de un bloque vacío |
| `unBloque` | 1 bloque | Dentro de `resumen` |
| `variosBloques` | {n} bloques | Dentro de `resumen` |
| `resumen` | {puntos} en {bloques} | Encima de los bloques: «40 puntos en 6 bloques» |
| `enCadaAparato` | {n} en cada aparato | Marca del bloque cerrado, si tiene puntos que se contestan en cada aparato |
| `bloqueSinNombre` | Bloque sin nombre | En el sitio del nombre, mientras no lo tenga |
| `nombreDelBloque` | Nombre del bloque | Rótulo del campo |
| `anadirBloque` | + Añadir bloque | Botón, debajo de los bloques |
| `quitarBloque` | Quitar bloque | Botón, dentro del bloque |
| `seguroQuitarUno` | ¿Quitar el bloque «{bloque}» con su punto? | Pregunta antes de quitarlo, si tiene un punto |
| `seguroQuitar` | ¿Quitar el bloque «{bloque}» con sus {n} puntos? | Igual, con varios |
| `cambiarOrden` | Cambiar el orden | Botón, debajo de los bloques |
| `ordenListo` | Orden listo | El mismo botón, mientras se ordena |
| `subir` | Subir el bloque «{bloque}» | Lo que dice el lector de pantalla en la flecha ↑ |
| `bajar` | Bajar el bloque «{bloque}» | Lo que dice el lector de pantalla en la flecha ↓ |
| `mover` | Mover | Botón de cada punto |
| `moverABloque` | Mover a otro bloque | Lo que dice el lector de pantalla en ese botón, con su bloque y su punto |
| `aQueBloque` | A qué bloque | Rótulo del desplegable |
| `moverAqui` | Mover aquí | Botón que lo mueve |
| `movido` | Punto movido a «{bloque}». | Aviso corto al moverlo |
| `faltaNombre` | Ponle un nombre al bloque. | Junto al campo, al guardar |
| `repetido` | Ya hay un bloque que se llama «{bloque}». Cambia el nombre de uno de los dos. | Igual |
| `vacio` | Este bloque no tiene puntos. Añade uno o quita el bloque. | Igual |

## 3 · «Traer instalaciones de un Excel», paso «Revisar» (`traerInstalaciones.js`, `CUAL_LISTA`)

Solo con varias listas de los mismos meses y al menos una propia.

| Clave | Texto | Dónde sale |
|---|---|---|
| `cadaMes` | ¿Con qué lista haces la revisión de cada mes? | La pregunta, si es mensual. Debajo, los nombres de las listas |
| `cadaMeses` | ¿Con qué lista haces la revisión de cada {n} meses? | La pregunta, en los demás casos |
| `unaFila` | Vale para 1 fila. | Debajo de las respuestas |
| `variasFilas` | Vale para {n} filas. | Igual |
| `antesElige` | Antes, elige la lista de revisión. | Encima de «Crear», que está apagado hasta contestar |
