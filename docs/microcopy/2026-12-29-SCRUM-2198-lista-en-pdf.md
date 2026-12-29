# Traer la lista de revisión en PDF

**Aprobado por el orquestador por delegación del fundador** el 2026-12-29 — SCRUM-2198 comentario 25426.

Solo lo ve el administrador, en «Traer mi lista», y solo con el interruptor de mantenimientos encendido en su empresa. Hoy está apagado. Todos viven en
`public/dashboard/js/traerLista.js`. El primero y `pdf_no_se_lee` sustituyen a los que se firmaron cuando el PDF no se podía leer (SCRUM-2198 c.25423).

## 1 · Al traerla (`TEXTOS`)

| Clave | Texto | Dónde sale |
|---|---|---|
| `formatos` | PDF, Word (.docx), Excel (.xlsx), .ods o CSV. | Debajo de «Elegir archivo» |

## 2 · Lo que hay que mirar (`DUDAS`), encima del editor, en «Mira si está bien»

| Clave | Texto | Dónde sale |
|---|---|---|
| `pdf_incompleto` | El PDF parece incompleto | Título de un recuadro siempre a la vista |
| `pdf_incompleto` | Puede faltar el final de la lista. Compárala con tu PDF o vuelve a descargarlo. | Debajo |
| `paginas_sin_texto` | Páginas sin leer | Título de un recuadro siempre a la vista |
| `paginas_sin_texto` | No hay texto en estas páginas: {texto}. Si son una foto o un escaneado, escribe tú sus puntos. | Debajo, con los números: «2, 3» |
| `letras_sin_leer` | Líneas con letras sin leer | Título plegado; dentro, las líneas |
| `letras_sin_leer` | Compáralas con tu PDF y escribe lo que falte. | Dentro |
| `dos_columnas` | Hoja con dos columnas | Título plegado; dentro, el primer punto |
| `dos_columnas` | Hemos puesto primero los puntos de la izquierda y luego los de la derecha. | Dentro |
| `bloque_dudoso` | Bloques que hay que comprobar | Título plegado; dentro, los bloques |
| `bloque_dudoso` | No está claro qué puntos van en cada uno. | Dentro |

## 3 · Lo apartado, por qué (`APARTADO`)

| Clave | Texto | Dónde sale |
|---|---|---|
| `texto_de_lado` | Texto escrito de lado | Título de un grupo en «Lo que hemos apartado» |
| `nota_o_formulario` | Notas y campos rellenados | Igual |
| `sin_colocar` | Líneas que no hemos sabido colocar | Igual |

## 4 · Cuando no se puede leer (`ERRORES`), en el aviso rojo debajo del archivo

| Clave | Texto | Dónde sale |
|---|---|---|
| `pdf_no_se_lee` | No hemos podido abrir este PDF. Ábrelo tú, copia el texto y pégalo aquí abajo. | El archivo está estropeado |
| `pdf_sin_texto` | Este PDF es una foto o un escaneado, sin texto que podamos leer. Trae la lista en Word o Excel, o escríbela aquí abajo. | No tiene letras |
| `pdf_demasiado_grande` | Este PDF es demasiado grande. Ábrelo, copia solo la lista y pégala aquí abajo. | Pesa más de 1,5 MB o tiene demasiado dentro |
| `demasiadas_paginas` | El PDF tiene demasiadas páginas: caben {max}. Deja solo las de la lista y vuelve a elegirlo. | Más de 20 páginas |
| `lector_ocupado` | Ahora mismo estamos leyendo otros PDF. Espera un momento y vuelve a intentarlo. | Con «Volver a intentarlo» al lado |
| `lector_no_disponible` | Ahora mismo no podemos leer PDF. Vuelve a intentarlo más tarde, o copia el texto y pégalo aquí abajo. | Con «Volver a intentarlo» al lado |
