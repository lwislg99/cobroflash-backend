# SCRUM-2041 · Borrar un cliente deja su entrada en la lista de silenciados del comercio (J2) · 14-dic

El ticket es SCRUM-2041. El tramo va con letra «b» porque la letra sin sufijo la ocupa en el remoto una rama
mal numerada del equipo de Luis, `scrum-2041-fotos-galeria-y-peso` (PR #3668, cerrado): ese trabajo es
SCRUM-2045 y no tiene nada que ver con éste (SCRUM-2041 c.23481 y c.23558). No hay un tramo «a».

## SCRUM-2041b — el borrado recoge la entrada en la misma transacción, con la puerta que ya tiene la casa

**Medido contra:** `origin/main` = `71b2f01a7ac2ad4bcdda738f12586dd0f965a4cc` · 2026-12-14T18:42:16Z

Versión: 1.8 (SCRUM-2041)

### PASO 0

`quitarSilencio` en `src/modules/system/customerAdmin.ts` de main: 0 veces. `docs/master/SCRUM-2041.md` en
main: no existe. Ramas `scrum-2041*` en el remoto: sólo la de Luis. En los commits de main el número sale una
vez, en el de SCRUM-2045 (el renumerado). El defecto estaba vivo.

### Qué pasaba

Silenciar a un cliente escribe `{id, desde}` en `merchants.flags`, bajo `CLAVE_DE_SILENCIADOS` (SCRUM-1915).
`borrarClienteYSusDocumentos`, por donde pasan el borrado de la ficha (`deleteCustomer`) y el borrado en
bloque (`borradoEnBloque.ts`), no tocaba esa columna: el cliente desaparecía y su entrada se quedaba. Medido
en staging el 11-dic por otra sesión (id 3967, comercio 2); aquí se ha reproducido contra un Postgres
desechable, no contra staging.

### Qué cambia, y por qué ahí

Una llamada a `quitarSilencio(tx, merchantId, id)` en `borrarClienteYSusDocumentos`, justo antes de
`desvincularYBorrar`. `silencio.ts` y `puertaDeEnvio.ts` no se tocan: la puerta se usa. `borradoEnBloque.ts`
tampoco hizo falta tocarlo.

- **Antes de borrar la fila, no después.** La puerta comprueba que el cliente es del comercio (regla 2); sin
  fila contesta `not_found` y no escribe. El test afirma el orden.
- **Después del bloqueo.** Un cliente con facturas o presupuestos no se borra, y conserva su silencio.
- **`not_found`** en ese punto es imposible (el cliente se acaba de leer en la misma función): se lanza y la
  transacción se deshace entera.
- **`no_comprobable`** (la lista del comercio no se puede leer) **no bloquea** el borrado. La entrada de un
  cliente no puede impedir que se borren sus datos por un dato del comercio que ya estaba roto. Si lo ilegible
  es OTRA entrada de la lista, la sentencia ya ha quitado la de éste antes de que la lectura lo diga; si la
  clave no es una lista, no hay entrada que recoger.

### Rojo y verde

`tests/scrum2041b-borrar-cliente-limpia-silenciados.test.mjs`, 5 casos: 4 sin base (una transacción falsa que
apunta las llamadas en orden) y 1 contra Postgres, que salta y dice por qué si no hay banco.

| | sin banco | con banco |
|---|---|---|
| código de main | 2 pasan, 2 caen, 1 saltado | 2 pasan, 3 caen |
| con el arreglo | 4 pasan, 0 caen, 1 saltado | 5 pasan, 0 caen |

En main caen por lo suyo: «el borrado no escribe la lista de silenciados» (20 llamadas apuntadas, ninguna a la
lista), «Missing expected rejection» y «el borrado dejó su entrada». Los dos que ya pasaban afirman lo que no
debía cambiar: un cliente ajeno o bloqueado no pierde su silencio, y una lista ilegible no impide borrar.
Con el arreglo son 24 llamadas: la sentencia va antes de `customer.deleteMany`.

El banco es PGlite por socket en loopback, base `yaqu_libro_test`, con el DDL de `migrate diff --from-empty`
(38 tablas, 38 modelos). Es Postgres 18 y el del check obligatorio es 16: el veredicto que cuenta es el del CI.

Mutaciones: catálogo → `tests/scrum2041b-borrar-cliente-limpia-silenciados.test.mjs`

Cuatro, y las cuatro tumban el caso que declaran, compilando con tipos (base 4 de 4, final 4 de 4): sin la
llamada, con la fila borrada antes, sin mirar `not_found`, y bloqueando con la lista ilegible.

### Tests que cayeron al meter la llamada

Nueve casos de cuatro ficheros, todos por lo mismo: su doble de la base no sabe imitar `$executeRaw`.

- `tests/scrum1868a-borrar-cliente-rutas.test.mjs`: 5
- `tests/scrum1941-borrado-en-bloque.test.mjs`: 2
- `tests/scrum1005b-documentos-cliente.test.mjs`: 1
- `tests/scrum1833b-equipos-rutas.test.mjs`: 1

Se les da lo que falta con `tests/_silencio-doblado.mjs`, un solo sitio para los cuatro. Contesta a la
sentencia de la lista (por la clave de la casa) y al cerrojo que el doble ya imitaba; a cualquier otra, lanza.
Ninguna aserción de esos ficheros ha cambiado.

`tests/scrum419-ci-declara-lo-que-no-corre.test.mjs` lleva una entrada nueva: es su inventario de casos que
piden banco, y este ticket añade uno.

### Lo que queda fuera

- **La fusión de clientes.** `src/modules/system/domain/fusionClientes.ts` (línea 212) llama a
  `desvincularYBorrar` directamente, sin pasar por la función que se arregla aquí: el silencio del absorbido
  ni se arrastra al que queda ni se recoge. Sigue siendo el coste declarado en `docs/master/SCRUM-1915.md`.
- **Las entradas huérfanas que ya existen** (punto 3 del ticket; en staging, al menos la 3967). Barrerlas toca
  datos de una base: STOP AA1.4. No se ha ejecutado ni medido; lo decide el fundador.
- No se ha tocado ni leído ninguna base real, ni staging ni producción.

### Mis dos errores en este tramo

La primera pasada con banco recibió el fichero de salida con ruta relativa y lo escribió en la raíz del árbol
de trabajo. El propio banco dijo «CIEGO» (0 casos) y `git status` enseñó el fichero: se borró antes de
cualquier commit.

Y declaré dos mutaciones con una constante en vez de con un literal: el catálogo no las podía leer y se habrían
quedado sin vigilar. Lo cazó `tests/scrum757-la-declaracion-que-nadie-lee.test.mjs` en el `pre-push`, antes de empujar.

A9: comprobación → `tests/scrum2041b-borrar-cliente-limpia-silenciados.test.mjs`
