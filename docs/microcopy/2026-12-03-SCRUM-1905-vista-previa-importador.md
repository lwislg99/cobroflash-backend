# Importador de clientes: la vista previa editable

**Aprobado por el orquestador por delegación del fundador** el 3-dic-2026 — SCRUM-1656 comentario 23156
(uso nº40 de la delegación), sobre la propuesta de S2 para SCRUM-1905b: los 38 literales del lote, letra
intacta, y la nota de diseño (tabla de COLUMNAS con título, selector y muestras; debajo, la lista FILA A FILA
con el cliente que saldría y su estado o motivo). En el mismo comentario el «✦» queda consagrado como el
distintivo de la IA de la casa: **sugerencia visible que jamás decide sola**.

`{N}`, `{X}`, `{Y}`, `{Z}`, `{C}`, `{n}`, `{total}`, `{letra}`, `{campo}`, `{otro}`, `{valor}` y `{max}` son los
huecos que rellena la pantalla con la cifra o el dato; el resto es literal.

## Texto aprobado, literal

Recuento, arriba y siempre a la vista:

> Entraron {N} filas → se importarán {X} · rechazadas {Y} · ignoradas {Z}
> Entró 1 fila
> Recalculando…

Columnas:

> Así hemos entendido tus columnas
> Cambia cualquier columna si no es lo que pone. El recuento se actualiza al momento.
> Fila de los títulos
> Sin fila de títulos
> Fila {n}
> Columna {letra}
> (sin título)
> Apellidos
> Contacto (teléfono o email)
> Ponía {campo}, pero trae {otro}: la hemos cambiado.

Las dos frases de la sugerencia se firmaron aquí con su ✦ delante: «✦ Sugerencia: {campo}» y «✦ Sugerencia
automática: no cambia nada hasta que la eliges.». Desde la firma nº49 (SCRUM-1656 comentario 23190, SCRUM-1927)
van sin el glifo, que lo pone en exclusiva el componente del distintivo; su letra vigente está en la
ficha de SCRUM-1927 de este mismo directorio. Se dejan aquí sin `>`: son lo que había antes.

> Elige qué columna es el Nombre para poder importar.
> ¿Se ven raros los acentos? Probar de otra forma

Filas (las tres pastillas, en caja de frase: re-firmadas en SCRUM-1656 comentario 23163, uso nº43, porque `.status-pill` ya las pinta en mayúsculas por CSS y en pantalla se ven igual; la primera firma, en mayúsculas, chocaba con el control negativo de SCRUM-514):

> Fila a fila
> Se importa
> Rechazada
> Ignorada
> Parece un título
> Fila vacía
> Es la fila de los títulos
> Repite la fila de los títulos
> Es una fila de totales
> No tiene nombre
> El NIF/CIF no es válido
> Solo tiene nombre: falta un teléfono, email o NIF
> Repetida en el archivo
> La has dejado fuera
> Revisa: está encima de la fila de los títulos
> Revisa: trae un dato de más ({valor})
> Revisa: código postal raro ({valor})
> Se ven las primeras {n} filas de {total}.

Ejecutar y resultado:

> Importar {X} clientes
> Importar 1 cliente
> Elegir otro archivo
> Importación terminada
> Entraron {N} filas → creados {C} · rechazadas {Y} · ignoradas {Z}
> Ya estaba en tus clientes
> Sin teléfono, email ni NIF para comprobar si ya existe
> No se pudo guardar: vuelve a intentarlo

Errores:

> El archivo está vacío.
> El archivo tiene más de {max} filas. Pártelo en varios.
> El archivo ha cambiado desde la vista previa. Vuelve a subirlo.
> Revisa las columnas: falta el Nombre o hay una que no vale.

## Textos que se REUTILIZAN (ya firmados, no se repiten aquí)

Título del modal, elegir y pegar fichero (SCRUM-985/1022), «Leyendo el archivo…», «Importando…», «Cerrar»,
los rótulos de campo de SCRUM-1136 (c.17445), «No sabemos qué es esta columna. Elige un campo o déjala
fuera.», «No hemos recibido ningún archivo. Vuelve a elegirlo.», «No hemos podido leer el archivo.» y «No
hemos podido importar el archivo.».

## Dónde se pinta

- `public/dashboard/js/importadorVistaPrevia.js` (`window.abrirImportadorVistaPrevia`), que abre el botón
  «Importar» de Clientes (`customersView.js`).
- Lo mide `tests/scrum1905b-vista-previa-importador.test.mjs` (caso ①).
