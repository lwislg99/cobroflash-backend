# SCRUM-2050 · Importar clientes, productos y proveedores desde cualquier Excel o CSV

## SCRUM-2050 · S1 · parte A, pasos 1 a 3: el servidor · rama `scrum-2050-importador-excel`

**Medido contra:** `origin/main` = `46b22b525c9139b1364e08f22084e86fabd04a52` · 2026-12-13T14:47:36Z

Versión: 1.0

A9: sin fallo que generalice — comparar nombres con `mode: 'insensitive'` no quita tildes y depende del locale de la base; lo enseñó el test contra Postgres antes del commit, y quedó en `altasDeProveedores`.

Mutaciones: catálogo → `tests/scrum2050-importe-espanol.test.mjs`, `tests/scrum2050-importar-deja-apunte.test.mjs`, `tests/scrum2050-importar-tarifa.test.mjs`, `tests/scrum2050-importar-proveedores.test.mjs`

**Plan aprobado** por el orquestador (13-dic-2026): sin deshacer, reglas antes que IA, con IVA o sin él lo marca la persona,
lo que ya existe se salta y se informa, y una tarifa es precio y coste del producto. La acción de auditoría
`importacion_ejecutada` está en el comentario 23490. Sin cambios de esquema.

### Qué había

- **Clientes:** importador completo (SCRUM-1905), pero no dejaba rastro de quién importó ni cuándo.
- **Productos:** solo un CSV con cabeceras en inglés, y «12,50» se leía como «no es un número».
- **Proveedores:** nada.

### Qué hay ahora

| | Ruta | Qué hace |
|---|---|---|
| Clientes | la de siempre | Además deja UNA fila `importacion_ejecutada` por importación: quién, cuándo, huella del fichero, recuento y lote. Ningún dato de los clientes |
| Productos | `POST /admin/products/import/analizar` y `/ejecutar` | Cualquier tarifa en Excel (.xlsx) o CSV, con precio y coste |
| Proveedores | `POST /admin/providers/import/analizar` y `/ejecutar` | Nombre, razón social, NIF, teléfono, correo y notas |

`POST /admin/products/import` (el CSV de antes) sigue igual hasta que su pantalla se cambie.

### Contrato, para la pantalla (S2, parte B)

Es el de clientes. Las cuatro piden administrador, y `analizar` nunca escribe.

- **Entra:** `{ fichero: <base64>, codificacion?, mapeo?, excluidas?, huella }`. La `huella` solo la exige `ejecutar`: es la que
  devolvió `analizar`. En productos, además, `iva` (tanto por uno: `0.21`) y `decimal` (`","` o `"."`).
- **`analizar` devuelve** `{ ok, huella, codificacion, origen, mapeo: { filaCabecera, columnas }, columnas, filas, recuento }`. Cada
  columna trae `cabecera`, `rol`, `origen`, `muestras` y `pregunta`. Cada fila, `estado` (`importar`, `rechazada`, `ignorada`),
  `motivo`, `datos` y `dudas`. Con `mapeo` recalcula el plan con lo que cambió la persona.
- **`ejecutar` devuelve** `{ ok, recuento: { entrada, creadas, rechazadas, ignoradas }, porMotivo, filas, lote: null }`.
- **Columnas de productos:** `nombre`, `descripcion`, `precio`, `precio_con_iva`, `coste`, `referencia`, `ref_proveedor`, `unidad`,
  `activo`, `ignorar`. Hace falta `nombre` y UNO de los dos precios.
- **Columnas de proveedores:** `nombre`, `razon_social`, `nif`, `telefono`, `correo`, `notas`, `ignorar`. Hace falta `nombre` o `razon_social`.
- **Lo que la pantalla tiene que preguntar:**
  - columna con `pregunta: "precio_con_o_sin_iva"` (título «PVP»): se queda en `ignorar` hasta que la persona elija;
  - motivo `falta_el_iva`: hay precio con IVA y no se ha dicho el tipo;
  - motivo `precio_dudoso`: «1.234» sin nada que aclare si el punto es decimal o de miles. Se resuelve con `decimal`.
- **Errores, como código:** `sin_fichero`, `formato_no_admitido` (.xls antiguo o PDF), `fichero_ilegible`, `fichero_vacio`,
  `demasiadas_filas` (tope 5.000), `mapeo_no_valido`, `excluidas_no_validas`, `iva_no_valido`, `decimal_no_valido` y, con 409, `fichero_distinto`.
- ⚠️ **Los textos de pantalla de todos estos códigos están sin escribir:** los firma el fundador (regla 39).

### Lo que no se adivina

- Un precio con más de dos decimales se rechaza y se dice: guardarlo redondeado sería otro precio.
- El precio con IVA se guarda sin él, a dos decimales. Ningún producto nace con un tipo de IVA puesto (SCRUM-646).
- Un coste, un NIF, un teléfono o un correo que no se entiende no tumba la fila: entra sin ese dato, y la duda lleva lo que venía.
- Lo que ya está no se pisa. En productos manda el nombre; en proveedores, el nombre o el NIF, sin tildes ni mayúsculas.

### Comprobado

- Por HTTP contra la app compilada, con la base doblada: los cuatro ficheros de arriba. Las 13 mutaciones declaradas tumban su test.
- Contra un Postgres desechable (`tests/scrum2050-importar-en-base.test.mjs`): dos importaciones a la vez no duplican ni productos ni
  proveedores. Sin el cerrojo salían 47 proveedores en vez de 24.
- **No comprobado:** en producción, ni con la tarifa de un proveedor real.

### Queda abierto

1. **Sugerencia de la IA para las columnas que no se reconocen** (paso 4 del plan). Hoy no cambiaría nada en producción:
   `cerebroDelComercio` devuelve «ninguno» para todos los negocios. Es una tarea nueva del cerebro, con su propio banco de medida.
2. **Deshacer una importación** de productos o de proveedores pide una columna nueva (`import_lote`) en las dos tablas: ALTER, STOP.
3. **Tamaño:** el cuerpo admite 2 MB, que son unos 1,5 MB de fichero. Es el mismo límite que en clientes.
