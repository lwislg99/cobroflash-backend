# Traer la lista de revisión de la empresa

**Aprobado por el orquestador por delegación del fundador** el 2026-12-29 — SCRUM-2198 comentario 25423.

Solo lo ve el administrador, y solo con el interruptor de mantenimientos encendido en su empresa. Hoy está apagado. «Elegir archivo», «o arrástralo hasta
aquí», el aviso de que el archivo pesa demasiado, «Cancelar», «Guardar», «Una lista puede tener 100 puntos como mucho.», «{n} puntos en {n} bloques» y
«¿Salir sin guardar los cambios de la lista?» ya estaban firmados.

## 1 · Traerla (`traerLista.js`, `TEXTOS`)

| Clave | Texto | Dónde sale |
|---|---|---|
| `titulo` | Traer mi lista | Botón junto a «Empezar una vacía», y título de la pantalla |
| `ayuda` | Elige el archivo o pega el texto. Antes de guardar verás qué hemos leído. | Debajo del título |
| `formatos` | Word (.docx), Excel (.xlsx), .ods o CSV. | Debajo de «Elegir archivo» |
| `pega` | O pega aquí el texto | Rótulo del campo de texto |
| `pegaAyuda` | Un punto en cada línea. | Debajo del campo |
| `leer` | Leer el texto | Botón principal |
| `leyendo` | Leyendo… | En el botón pulsado, mientras lee |
| `sinTexto` | Pega el texto de tu lista o elige un archivo. | Error al pulsar «Leer el texto» sin nada escrito |
| `otraVez` | Volver a intentarlo | Botón junto al nombre del archivo, si no se ha podido leer por la conexión |

## 2 · Repasarla (`traerLista.js`, `TEXTOS`), encima del editor

| Clave | Texto | Dónde sale |
|---|---|---|
| `repasa` | Repasa tu lista | Título del editor con la lista recién leída |
| `hemosLeido` | Hemos leído {resumen}. | Debajo: «Hemos leído 100 puntos en 10 bloques.» |
| `ningunPunto` | No hemos encontrado ningún punto. Mira lo que hemos apartado o escríbelos tú. | En su lugar, si no ha salido ninguno |
| `hojaDelArchivo` | Hoja del archivo | Desplegable, si el archivo tiene varias hojas |
| `leerHoja` | Leer esta hoja | Botón a su lado |
| `seguroOtraHoja` | ¿Leer otra hoja? Se pierde lo que has cambiado en esta. | Pregunta, si ya se ha tocado algo |
| `porArreglar` | Arregla esto antes de guardar | Título de lo que impide guardar, siempre a la vista |
| `porMirar` | Mira si está bien | Título de las dudas que no impiden guardar, plegadas |
| `ver` | Ver | Botón de cada fila: abre el bloque y lleva al punto |
| `verMas` | Ver {n} más | Cuando hay más de tres filas |
| `sinNombre` | Un bloque no tiene nombre | Fila de lo que impide guardar |
| `letrasDeMas` | Tiene {hay} letras y caben {max}. | Debajo de un punto o un nombre demasiado largo |
| `sobraUno` | Sobra 1 punto | Fila, con 101 puntos |
| `sobranVarios` | Sobran {n} puntos | Fila, con más de 101 |
| `apartado` | Lo que hemos apartado | Título plegado |
| `apartadoAyuda` | No parecen puntos de revisión. Si alguno lo es, añádelo. | Dentro |
| `anadir` | Añadir | Botón de cada línea apartada |
| `anadirComoPunto` | Añadir como punto | Lo que oye quien usa lector de pantalla en ese botón, seguido de la línea |
| `anadido` | Punto añadido a «{bloque}». | Aviso corto |
| `sinMarcas` | Líneas a las que hemos quitado la viñeta, el número o las casillas: {n}. | Al final de lo apartado o, si no hay nada apartado, debajo del recuento |

## 3 · Las dudas que no impiden guardar (`traerLista.js`, `DUDAS`)

| Clave | Título | Dentro |
|---|---|---|
| `dos_listas` | Dos listas juntas | Parecen dos listas, una al lado de la otra. Las hemos puesto seguidas. |
| `columnas_sin_titulo` | Columnas sin título | Hemos cogido como puntos la columna con más texto. Las demás están en lo apartado. |
| `titulo_sin_puntos` | Títulos sin puntos debajo | Los hemos dejado como puntos. |
| `linea_juntada` | Líneas que hemos juntado | Parecían una sola frase cortada. |
| `repetido` | Puntos repetidos | Los hemos dejado todos. — y en cada uno: Sale {n} veces. |

## 4 · Lo apartado, por qué (`traerLista.js`, `APARTADO`)

| Clave | Texto |
|---|---|
| `nombre_de_la_hoja` | Nombre de la lista |
| `datos_de_la_hoja` | Datos de cada visita |
| `otra_columna` | Otras columnas |
| `cabecera` | Títulos de las columnas |
| `encabezado_o_pie` | Encabezado y pie de página |
| `casillas` | Casillas |

## 5 · Cuando no se puede leer (`traerLista.js`, `ERRORES`)

| Clave | Texto |
|---|---|
| `pdf_no_se_lee` | Todavía no leemos PDF. Ábrelo, copia el texto y pégalo aquí abajo. |
| `foto_no_se_lee` | Todavía no leemos fotos. Trae la lista en Word o Excel, o escríbela aquí abajo. |
| `word_antiguo` | Es un Word antiguo (.doc). Ábrelo, guárdalo como .docx y vuelve a elegirlo. |
| `excel_antiguo` | Es un Excel antiguo (.xls). Ábrelo, guárdalo como .xlsx y vuelve a elegirlo. |
| `archivo_con_contrasena` | El archivo tiene contraseña. Quítasela y vuelve a elegirlo. |
| `formato_no_admitido` | Este tipo de archivo no lo podemos leer. Tráelo en Word o Excel, o pega el texto aquí abajo. |
| `fichero_ilegible` | No hemos podido abrir el archivo. Ábrelo tú, guárdalo otra vez y vuelve a elegirlo, o pega el texto aquí abajo. |
| `fichero_vacio` | No hemos encontrado nada escrito. |
| `demasiado_texto` | Es demasiado largo: caben {max} letras. Deja solo la lista y vuelve a probar. |
| `demasiadas_filas` | Es demasiado largo: caben {max} líneas. Deja solo la lista y vuelve a probar. |
| `hoja_no_valida` | No encontramos esa hoja. Elige otra. |
| `sin_conexion` | No hay conexión. Lo que has puesto sigue aquí: vuelve a intentarlo cuando tengas señal. |
| `otro` | No hemos podido leerla. Lo que has puesto sigue aquí: vuelve a intentarlo. |

## 6 · Al guardar, en cualquier lista (`listaPorBloques.js`, `TEXTOS`)

| Clave | Texto | Dónde sale |
|---|---|---|
| `nombreLargo` | Este nombre tiene {hay} letras y caben {max}. Acórtalo. | Debajo del nombre del bloque |
| `puntoLargo` | Este punto tiene {hay} letras y caben {max}. Acórtalo o pártelo en dos. | Debajo del punto |
