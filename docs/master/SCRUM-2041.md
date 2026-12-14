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

Se les dio lo que faltaba con un módulo aparte que cada uno importaba. Ya no está: el CI cayó en un quinto
fichero y el arreglo pasó al doble (el tramo «El rojo del CI en scrum1571», abajo). Ninguna aserción de esos
ficheros ha cambiado.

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

### El rojo del CI en scrum1571 (jv-j2gp)

Medido a las 2026-12-14T19:10Z sobre la punta `96b489a49` de esta rama, con `origin/main` en `71b2f01a7`.

El check obligatorio del PR #3688 cayó en «tanda · trozo 1 de 2» (run 49364707474); el trozo 2 salió verde. Un solo
caso, `tests/scrum1571-cliente-ajeno-no-contesta-hecho.test.mjs`, «CONTROL NEGATIVO: DELETE de un cliente PROPIO
sigue contestando 204». Reproducido en local, 7 pasan y 1 cae:

    AssertionError [ERR_ASSERTION]: 🔴 un borrado legítimo contesta 500
    500 !== 204

Es la misma causa que los cuatro ficheros de arriba. Se escapó porque se buscó qué tests nombran
`borrarClienteYSusDocumentos`, y éste no la nombra: borra por la ruta `DELETE /admin/customers/:id`.

**Población, por lo que cada test inyecta.** 10 ficheros de `tests/` pasan a `inyectarBase` alguno de los módulos del
borrado (`customerAdmin.js`, `customersAdmin.routes.js`, `borradoEnBloque.js`). 4 llevaban el parche; 6 no, y de
esos cae 1.

| sin el parche | resultado antes del arreglo |
|---|---|
| scrum1571 | 7 pasan, **1 cae** |
| scrum1456 | 62 de 62 |
| scrum1571c | 9 de 9 |
| scrum1632c | 8 de 8 |
| scrum590b | 6 de 6 |
| `_banco-firma-del-parte.mjs`, por sus dos tests | scrum1302d 10 de 10; scrum1646 15 de 15 |

El reparto contaba 11 y 7. El que sobra es `tests/scrum1833b-equipos-postgres.test.mjs`: no usa el doble, va
contra un Postgres de verdad. En local se salta (pide `LIBRO_PG_URL`).

**La decisión: lo contesta el doble, no cada test.** `tests/_envio-doblado.mjs` reconoce la sentencia del silencio
en el cliente de la transacción, al lado del cerrojo de SCRUM-1513. Un test que borra un cliente no tiene por qué
saber que el silencio existe; con el parche por fichero, cada test nuevo que borrara uno volvería a caer. Los
cuatro parches se quitan y esos ficheros quedan iguales a los de main. El módulo aparte se funde en el doble, que
era su único uso. Tres límites:

- Sólo dentro de una transacción, que es donde se borra. Con el cliente a secas sigue lanzando.
- Sólo si el test no declara su propio `$executeRaw`: el suyo manda, como antes. Por eso no cambia nada a los demás:
  sólo contesta donde antes lanzaba.
- Dice «una fila tocada» y nada más. La lista no cambia, porque el doble no tiene estado.

**Que no pase otra vez.** Un caso nuevo en `tests/scrum2041b-borrar-cliente-limpia-silenciados.test.mjs` (ahora 6):
con el doble sin declarar nada del silencio, el cliente se borra; y otras dos escrituras de `flags`, una de ellas
con `jsonb_set` sobre otra clave, siguen lanzando.

Mutaciones: catálogo → `tests/scrum2041b-borrar-cliente-limpia-silenciados.test.mjs`

Dos más, seis en total, y las seis tumban el caso que declaran (base 5 de 5, más el que pide banco): el doble que
deja de contestar, y el doble que contesta a cualquier `jsonb_set`.

**Corrido en local después del arreglo:** los 138 ficheros de test que usan el doble, en tres tramos: 1.297 casos,
1.292 pasan, 0 caen, 5 saltados. Build con tipos, salida 0. La suite entera no se ha corrido en local: la corre el
CI sobre el merge. Nada de `src/` cambia en este tramo.

A9: comprobación → `tests/scrum2041b-borrar-cliente-limpia-silenciados.test.mjs`
