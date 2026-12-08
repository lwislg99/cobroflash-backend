# Eliminar clientes en bloque y deshacer una importación

Una firma, por la delegación general (SCRUM-1656, comentario 21978), uso nº52:

**Aprobado por el orquestador por delegación del fundador** el 4-dic-2026 — SCRUM-1656 comentario 23198 («FIRMO R1-R11 tal cual»).

**Aplicado en el mismo acto** (regla 30). Ticket: SCRUM-1941.

## Textos aprobados, literales (claves en `public/dashboard/js/borradoEnBloque.js`)

`{n}` y `{m}` son DATO (cuántos), sin separador de millares, como el contador de la selección.

| Rótulo | Clave | Texto | Dónde |
|---|---|---|---|
| R1 | `TEXTOS_SELECCION.boton` | Eliminar seleccionados | barra de selección de Clientes (solo admin, con algo marcado) |
| R2 | `TEXTOS_SELECCION.titulo` | Eliminar clientes seleccionados | título del modal |
| R3 | `TEXTOS_SELECCION.seBorranUno` | Se elimina 1 cliente con sus documentos, sus sitios y sus equipos. | modal |
| R3 | `TEXTOS_SELECCION.seBorranVarios` | Se eliminan {n} clientes con sus documentos, sus sitios y sus equipos. | modal |
| R4 | `TEXTOS_SELECCION.enUsoUno` | 1 no se puede eliminar porque está en uso: | modal, sobre la lista de nombres |
| R4 | `TEXTOS_SELECCION.enUsoVarios` | {m} no se pueden eliminar porque están en uso: | modal |
| R5 | `TEXTOS_SELECCION.ninguno` | Ninguno de los seleccionados se puede eliminar: todos están en uso. | modal sin nada que borrar |
| R6 | `TEXTOS_SELECCION.hechoUno` | 1 cliente eliminado | aviso de la lista |
| R6 | `TEXTOS_SELECCION.hechoVarios` | {n} clientes eliminados | aviso de la lista |
| R7 | `TEXTOS_IMPORTACION.boton` | Deshacer esta importación | resumen del importador, y título de su modal |
| R8 | `TEXTOS_IMPORTACION.seBorranUno` | Se elimina el cliente que creó esta importación. | modal |
| R8 | `TEXTOS_IMPORTACION.seBorranVarios` | Se eliminan los {n} clientes que creó esta importación. | modal |
| R9 | `TEXTOS_IMPORTACION.enUsoUno` | 1 ya se ha usado y se queda: | modal |
| R9 | `TEXTOS_IMPORTACION.enUsoVarios` | {m} ya se han usado y se quedan: | modal |
| R10 | `TEXTOS_IMPORTACION.ninguno` | Todos los clientes de esta importación ya se han usado: no se elimina ninguno. | modal sin nada que borrar |
| R11 | `TEXTOS_IMPORTACION.hechoUno` | Importación deshecha: 1 cliente eliminado. | resumen del importador |
| R11 | `TEXTOS_IMPORTACION.hechoVarios` | Importación deshecha: {n} clientes eliminados. | resumen del importador |

## Lo que se pinta y NO es un texto nuevo

- **«Cancelar», «Eliminar», «Cerrar», «Esto no se puede deshacer.»**, los **motivos** («Facturas emitidas»,
  «Presupuestos», «Trabajos», «Partes de trabajo», «Mantenimientos») y el genérico **«No se ha podido completar
  la acción. Vuelve a intentarlo.»**: los de «Eliminar cliente» (SCRUM-1868), leídos de `window.borrarCliente.TEXTOS`
  en tiempo de ejecución; no hay segunda copia.
- **El nombre de cada cliente en uso**: DATO del profesional.
- **« · »** entre motivos: el separador que ya usa el aviso del etiquetado en bloque (SCRUM-1135).
