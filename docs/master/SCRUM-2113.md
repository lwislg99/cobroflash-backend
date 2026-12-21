# SCRUM-2113 · Borrar un cliente se lleva también las fotos de sus solicitudes

## Arreglo · rama `scrum-2113-fotos-al-borrar-cliente`

**Medido contra:** `origin/main` = `daf32a0e9a438a13ef5b5b35914ca8ee72110f09` · 2026-12-21T18:53:12Z

Versión: mantenimiento (SCRUM-1859)

A9: aviso → cicatriz S4 «Al arrancar leí `00-normas-comunes.md` entero con un Read en vez de `norma.mjs --arranque`, y la lectura de arranque pagó la A19.1, la A22 y la A23 enteras sin que la tanda las pidiera» — no se pudo comprobar: ningún hook mira qué se lee; la regla ya está en la A1.

**Origen:** SCRUM-2063 (lista A18, punto 1). Es el mismo fallo que SCRUM-2095, que se cierra como duplicado de éste.

### La decisión que lo permite

Borrar datos de clientes es STOP. Lo decidió el fundador en el panel local (`eventos.log` línea 656, 21-dic-2026 18:39:03Z, tarjeta `fotos-al-borrar-cliente-2113`): pulsó «Sí, que se borren con el cliente». El orquestador lo transcribió en **Jira SCRUM-2113, comentario 23802**, que levanta el STOP para este cambio y solo para él. El orquestador revisa el diff antes del push.

### El defecto, medido

`borrarClienteYSusDocumentos` (`src/modules/system/customerAdmin.ts`) borraba las solicitudes del cliente y, al final, solo los adjuntos con `entityType: 'customer'`. Los adjuntos de sus solicitudes (`entityType: 'quote_request'`: las fotos del bot y de la lista de espera, y el audio) se quedaban en `attachments` colgando de una solicitud que ya no existía.

Rojo antes del arreglo, sobre el código de `daf32a0e9`, con la prueba nueva: 6 tests, 2 controles en verde, **3 rojos** y 1 saltado (el de Postgres). El primero dice `actual: [1, 2, 3, 4]` / `expected: []`: las cuatro fotos y el audio del cliente siguen en la base.

### Dónde viven los ficheros

En la misma fila: la columna `attachments.data` (bytea, MEDIA-1). No hay almacenamiento fuera de la base:

- `attachment.service.ts` lo dice en su cabecera («al no haber R2») y guarda los bytes en `data`;
- los tres sitios que crean adjuntos `quote_request` (el bot, `botFlow.service.ts`; la lista de espera, `esperaPublic.routes.ts`; y el propio servicio) pasan por `saveQuoteRequestPhoto`;
- `R2_`, `S3Client`, `putObject` y `@aws-sdk` dan cero en `src/`. El control positivo de esa búsqueda es que encuentra el comentario «al no haber R2».

Borrar la fila borra el fichero. El caso contra Postgres lo comprueba sobre `data`: antes del borrado, los bytes están en la fila; después, la fila ya no existe.

### El arreglo

En `borrarClienteYSusDocumentos`, **antes** de borrar las solicitudes (después ya no se sabe cuáles eran):

1. busca los ids de sus solicitudes, con el comercio (`merchantId`, `customerId`);
2. si hay alguna, borra los adjuntos `{ merchantId, entityType: 'quote_request', entityId: { in: ids } }`, de todos los `kind`: un dato personal no se queda por su `kind`.

Va dentro de la misma transacción que todo lo demás: con un presupuesto, una factura, un trabajo, un parte o un plan, el borrado se para antes (409) y no toca ninguna foto. El borrado en bloque (`borradoEnBloque.ts`) pasa por la misma función.

No se toca el esquema, ni la cuenta del modal («documentos» sigue contando los del cliente), ni ningún texto.

**Censo de borrados de SCRUM-337:** el nuevo `attachment.deleteMany` entra en `BORRADOS_DECLARADOS`, con su respuesta: no se dispara al vencer la prueba ni por inactividad, solo cuando un admin borra el cliente. La numeración es por orden en el fichero: #2 son ahora los adjuntos de las solicitudes y los documentos del cliente pasan a #3. Así lo dice el comentario del censo.

### La prueba: `tests/scrum2113-fotos-al-borrar-cliente.test.mjs`

Dos caminos, como `scrum2041b`:

- **① Sin Postgres**: corre siempre. Usa una base en memoria que entiende igualdad e `in`, y que lanza con cualquier otro filtro o método. Siembra un cliente con 2 solicitudes, 3 fotos y 1 audio, y **6 trampas**: la foto de otro cliente del mismo comercio; la de una solicitud de B con el mismo número de cliente; una fila de B que nombra la solicitud 101 (solo la separa el comercio); y tres adjuntos de A de otro tipo (`customer`, `albaran`, `parte`) con el número 101 (solo los separa el tipo).
- **② Con Postgres desechable** (`LIBRO_PG_URL`, que pone el CI): `deleteCustomer` y `borrarEnBloque` de verdad. Hay 2 comercios, 4 clientes, 5 solicitudes y 7 fotos guardadas con `saveQuoteRequestPhoto`. Cubre el bloqueo con presupuesto, el borrado de la ficha, el intento desde otro comercio y el borrado en bloque. En local no corre: aquí no hay Postgres. Lo corre el check obligatorio «build + tests (con banco desechable)». Medido en el job 157042758886 del PR #3764: «✔ SCRUM-2113 · 🔴 contra Postgres… (413 ms)».

**Inventario de SCRUM-419.** Ese caso se salta sin banco, así que entra en `GATEADOS_DECLARADOS` (`tests/scrum419-ci-declara-lo-que-no-corre.test.mjs`) con su motivo. La primera pasada del CI lo cazó sin declarar (268 contra 267): yo no había corrido `scrum419` en local. Va arreglado en el código de la declaración, no en el guard (regla 41).

| Qué | Antes (`daf32a0e9`) | Después |
|---|---|---|
| Control: hay 4 adjuntos en sus solicitudes y las 6 trampas | verde | verde |
| Control: la base en memoria dice lo que no sabe imitar | verde | verde |
| 🔴 Borrar el cliente deja 0 adjuntos de sus solicitudes | **rojo** | verde |
| 🔴 No toca otros clientes, otros comercios ni otros tipos | **rojo** | verde |
| 🔴 Un cliente bloqueado, o de otro comercio, no pierde fotos | **rojo** | verde |
| 🔴 Contra Postgres: filas y bytes, ajenas intactas | saltado en local | CI |

**Verde dirigido después**, con este fichero y sus vecinos (`scrum1868a`, `scrum2041b`, `scrum1941`, `scrum337`): 56 tests, **54 pasan, 0 fallan**, 2 saltados (los dos de Postgres).

### Mutaciones

Mutaciones: catálogo → `tests/scrum2113-fotos-al-borrar-cliente.test.mjs`

Se corrieron las 5 con `correr` y `aplicarUna` del meta-guard, solo las de este fichero y con la base limpia primero. **Cayeron las 5.** Al acabar, `git status` estaba limpio.

| Mutación | Cae |
|---|---|
| Sin el borrado de las fotos (el código de antes) | 0 adjuntos de sus solicitudes (+2 más) |
| Sin el comercio en el borrado de las fotos | no toca otros clientes, comercios ni tipos |
| Sin el tipo en el borrado de las fotos | no toca otros clientes, comercios ni tipos |
| Sin el comercio al buscar sus solicitudes | un cliente de otro comercio no pierde fotos |
| Solo `kind: 'photo'` (el audio se quedaría) | 0 adjuntos de sus solicitudes (+1 más) |

### Lo que queda fuera, dicho

- **Las fotos que YA están huérfanas** en producción (de clientes borrados antes de este cambio) siguen allí. El arreglo vale desde que entre. Contarlas pide leer producción, y este encargo no da acceso a la base. Borrarlas es otro borrado de datos de clientes, así que es STOP y lo decide el fundador.
- Esquema, textos, la cuenta del modal y el camino de emisión: no se tocan.

### Árbol

El disco D: estaba lleno (0 bytes libres) y `git worktree add` murió a mitad. Por orden del orquestador, el árbol es un `git clone --shared` en `C:/yaqu-wt/s4-21dic-2113`, con `origin` apuntando a GitHub.
