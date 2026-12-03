# SCRUM-1905 · El importador de clientes «de cualquier Excel»: el MOTOR y sus dos rutas (S1)

**Medido contra:** `origin/main` = `8169a3d9bbcdff9a5cda00c90900cbc7da73a8e5` · 2026-12-03T18:25:01Z

Versión: Hotfix del piloto (SCRUM-1893)

A9: sin fallo que generalice — dos tropiezos de medición, cazados antes de afirmar nada y ya cubiertos por la A3 escrita («un cero es "no he mirado"»): la primera tanda completa salió CIEGA (1.883 ficheros en la línea de órdenes de Windows, sin TAP; se relanzó con el glob `tests/*.test.mjs`), y el primer control positivo del sufijo miró una rama ya borrada (se repitió sobre una que existe hoy).

Puesto S1, encargo del orquestador (cabecera del relevo del 3-dic; firma SCRUM-1656 c.21408, delegación c.21978). Rama `scrum-1905-importador-motor`. Espec: SCRUM-1879 c.23151 (las tres leyes de la prueba real del 3-dic). Lo empezó la sesión anterior del puesto (contrato del cerebro y tests en rojo, `946e1214a`), que cayó por límite de uso; esta sesión lo termina. Sin cambios de esquema, sin dependencias nuevas (`read-excel-file` ya autorizada, SCRUM-1022 c.16597), sin texto de pantalla: los errores y motivos son CÓDIGOS (`sin_nombre`, `mapeo_no_valido`…); los textos los pondrá la vista previa (S2) con su firma.

## Qué se hizo

- **`src/modules/system/domain/importadorClientes/motor.ts`** — `leerFichero` (xlsx por la firma, CSV troceado ENTERO sin tirar líneas vacías), `analizar`, `planConMapeo`, `comprobarRecuento`, `mapeoValido`, `ROLES`.
  - ① **El código manda.** Diccionario CERRADO de cabeceras (igualdad exacta sobre la forma normalizada, sin «se parece a»): «Tfno», «Domic.», «NOMBRE COMUNIDAD» se quedan en `ignorar` con origen `ninguno` y sus muestras. Una cabecera conocida cuyo contenido no casa (una «Teléfono» con correos) se corrige a lo que el contenido COMPRUEBA, y lo dice (`correccion`). Una columna SIN cabecera solo se decide por contenido comprobable (correo, NIF; teléfono y CP con al menos dos celdas): una nota suelta no es nada.
  - El **cerebro** (`src/core/cerebro/cerebro.ts`, adaptador «ninguno» en producción, sin env) se consulta UNA vez por fichero, con ≤ 15 filas, y solo si queda alguna columna sin decidir. Su respuesta se comprueba contra el contenido y, si sobrevive, va a la columna como `sugerencia` (con `discrepa` cuando el código ya había decidido). Nunca cambia el mapeo ni las filas: lo prueba el test con un adaptador que revienta y otro que devuelve basura.
  - ② `planConMapeo` rehace el plan con el mapeo de la persona: cualquier rol en cualquier columna, cualquier fila de cabecera, filas excluidas.
  - ③ **Recuento:** cada fila sale UNA vez como `importar`, `rechazada` o `ignorada`, las dos últimas siempre con motivo; `comprobarRecuento` lanza `recuento_descuadrado` si no, y se llama dentro de `construirPlan`: un plan descuadrado no sale.
- **`ejecutar.ts`** — `ejecutarImportacion` y la primitiva `altaConNumero`: por cada alta, una transacción con `pg_advisory_xact_lock(1754, merchantId)` (espacio nuevo; los existentes van de 1748 a 1753), búsqueda por la llave, `reservarNumeroDeCliente` (SCRUM-1906) y `create`. Un fallo al guardar rechaza ESA fila (`error_al_guardar`) y sigue. Repetir el mismo plan no duplica (`ya_existe`).
- **Rutas** (`customersAdmin.routes.ts`, las dos con `requireRole('admin')`, merchant de la sesión):
  - `POST /admin/customers/import/analizar` `{fichero, codificacion?}` → el plan + `huella` (sha256 del fichero). No escribe.
  - **Ampliación de contrato** (orquestador, 3-dic, a petición de S2): con `{mapeo, excluidas}` opcionales devuelve `planConMapeo` con la MISMA huella, para que la vista previa recalcule el recuento tras cada reasignación. Mapeo o excluidas inválidos → 400, sin escribir. Sin ellos, igual que antes.
  - `POST /admin/customers/import/ejecutar` `{fichero, huella, mapeo, excluidas?}` → huella distinta 409 `fichero_distinto`; mapeo inválido (nº de columnas, rol fuera de `ROLES`, sin `nombre`, cabecera fuera de rango) 400 `mapeo_no_valido`; bien → `{recuento, porMotivo, filas}`.
  - Tope: 5.000 filas (`demasiadas_filas`).

## La LLAVE DE IDEMPOTENCIA (aprobada por el orquestador tal como la propuso la sesión anterior)

Dos filas del fichero, o una fila y un cliente ya guardado DEL MISMO merchant, son el mismo cliente si comparten CUALQUIERA de:
- teléfono/móvil en sus formas buscables (`formasBuscables`, cruzadas entre `phone` y `mobile`);
- correo, sin distinguir mayúsculas;
- NIF normalizado (`normalizarNif`), sin distinguir mayúsculas.

Sin ninguno de los tres: nombre + dirección, o nombre + CP. `name` solo nunca es llave (precisión 2 del fundador en SCRUM-578). Consecuencia declarada: una fila con nombre y SOLO ciudad (sin teléfono, correo, NIF, dirección ni CP) no tiene llave y se rechaza como `solo_nombre`, en vez de entrar sin poder deduplicarse. Dentro del fichero, la segunda aparición sale `ignorada · duplicada_en_el_fichero`; contra la base, `ignorada · ya_existe`. Dos «ejecutar» a la vez del mismo merchant se ponen en fila por el cerrojo.

## BUG HEREDADO, misma zona (regla 37)

El `POST /admin/customers/import` VIEJO creaba con `prisma.customer.create` a pelo y esquivaba la numeración por empresa de SCRUM-1906: los clientes importados salían con `numero = null` y el censo B no los veía. Ahora `importarClientes` recibe la base con `$transaction` y crea por `altaConNumero`, el mismo camino del importador nuevo (cerrojo + llave + número + alta en una transacción). Rojo primero: `tests/scrum1905-import-viejo-con-numero.test.mjs` (commit `17aced70f`), por el handler REAL del router: antes del arreglo, las dos altas llegaban por el delegado suelto, sin número.

Los dobles de tres tests del importador viejo (`scrum312`, `scrum884`, `scrum1136`) ganan un `$transaction` con contador: es la firma nueva de la función, no una relajación; sus afirmaciones no cambian.

## Medido

- `tests/scrum1905-importador-motor.test.mjs`: 21/21 (H2, H3a, H3b, fila-nota en .xlsx de verdad, cerebro ×4, vista previa, recuento con su control y 300 tablas al azar con semilla fija, ejecutar ×3, rutas ×4 con la ampliación). Fixtures 100 % SINTÉTICOS, NIF calculados.
- Suite dirigida (1905 ×2, 312, 884, 1136): 64/64.
- `guards:entrada`: 17 guards, 187 tests, 0 fallos.

## Lo que NO hace este ticket

- La vista previa (pantalla) es de S2, encima de estas rutas.
- No retira el `/import` viejo ni su pantalla: siguen vivos hasta que la vista previa los sustituya.
- Ningún adaptador de modelo de red: en producción el cerebro es «ninguno» (SCRUM-1879 c.23091).
