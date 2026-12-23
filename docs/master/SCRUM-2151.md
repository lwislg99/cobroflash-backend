# SCRUM-2151 — Cada empresa usa su IA: el cifrado de la clave y la capa de proveedor

**Puesto:** S1 · **Rama:** `scrum-2151-conexiones-ia-servidor` · 23-dic-2026
**Medido contra:** `origin/main` = `1981f0c61af7085b35806090ed1cbf7ea06ce895` · 2026-12-23T13:24:08Z (cabecera `Date:` de `gh api -i zen`)
A9: comprobación → `tests/scrum2151-cada-empresa-su-ia.test.mjs`
Mutaciones: catálogo → `tests/scrum2151-cada-empresa-su-ia.test.mjs`

Decisión del fundador, 23-dic: cada empresa conecta su propia IA pegando su clave, o usa una incluida por nosotros. Aquí
va sólo la pieza que no necesita tablas. **Ninguna función de YaQu la llama todavía: en producción no cambia nada.**

## Lo que hay

- `src/core/conexiones/cifradoDeClaves.ts`: AES-256-GCM. La clave va atada a su empresa y a su proveedor, y la maestra vive
  fuera de la base. Se puede cambiar la maestra sin perder las claves guardadas.
- `src/core/conexiones/proveedorIa.ts` y `proveedorGemini.ts`: la interfaz y Gemini por HTTP, sin dependencia nueva. La
  clave va en la cabecera. Un error lleva sólo nuestro código, nunca el texto del proveedor.
- `src/core/conexiones/iaDeLaEmpresa.ts`: qué IA tiene una empresa. Si la suya falla, se apaga y lo dice; no cae en la
  incluida ni en la de otra.

`PUERTA_GEMINI` sigue cerrada y no se toca. La clave gratuita `GEMINI_API_KEY` no se usa aquí.

## Lo que falta, por orden

1. Aplicar el ALTER (`conexiones_ia`, `usos_ia`) en las tres bases (A5). El sí del fundador es del 23-dic, 13:22Z.
2. El almacén y el libro sobre la base, con el tope contado bajo un cerrojo por empresa; las dos variables de la maestra;
   las rutas para conectar y borrar, sólo para el administrador; y `GET /admin/ia/disponible`.
3. Encender cada función, de una en una. Condición del orquestador (23-dic): siempre revisa una persona antes de guardar, y
   cada función se mide con datos inventados antes de abrirla.

Decidido por el fundador (tarjeta `conexiones-boceto-23dic`, 23-dic, 13:22Z): la incluida va dentro del precio, con 200 usos
al mes por empresa, y un uso fallido no cuenta; el dueño confirma con una casilla que su clave es de pago, y se apaga si
Google responde que es gratuita. Sigue abierto: el texto de protección de datos y la clave maestra en Railway.

## Aceptación

| aceptación | dónde se ve |
|---|---|
| Test rojo-primero: la empresa A nunca usa ni ve la clave de la B | `tests/scrum2151-cada-empresa-su-ia.test.mjs`, bloque ①, con dos mutaciones |
| La clave no aparece en ninguna respuesta, registro ni error, con su mutación | el mismo fichero, bloque ②, con dos mutaciones. Las rutas aún no existen: su respuesta se prueba en el paso 2 |
| Clave borrada o no válida: la función se apaga y lo dice; no cae en la clave de otro | el mismo fichero, bloque ③ |
| Comprobado en yaqu.app con +qa | NO HECHO → el orquestador, cuando haya tablas y rutas |

## Lo que no está probado

- Nada ha hablado con Google: las respuestas son dobles. Que un 429 de la cuota gratuita traiga `FreeTier` sale de los
  casos recogidos en SCRUM-912, no de su documentación.
- El almacén y el libro del test viven en memoria. El cerrojo del tope hay que probarlo contra una base real.

# SCRUM-2151b — Las conexiones y los usos, sobre la base

**Puesto:** S1 · **Rama:** `scrum-2151-conexiones-ia-servidor` · 23-dic-2026
**Medido contra:** `origin/main` = `c94711942564b201699ae56d80118d2a07377e36` · 2026-12-23T14:23:31Z (cabecera `Date:` de `gh api -i zen`)
A9: comprobación → `tests/scrum2151b-conexiones-en-base.test.mjs`
Mutaciones: catálogo → `tests/scrum2151b-conexiones-en-base.test.mjs`
Mutaciones: una vez → `docs/master/evidencias/SCRUM-2151b/mutar-2151b.mjs`

⛔ No se empuja hasta que `conexiones_ia` y `usos_ia` existan en producción (PR #3839). Sí del fundador a las dos tablas:
SCRUM-2151 c.24142.

## Qué entra

- Los modelos `ConexionIa` y `UsoIa` en `prisma/schema.prisma`, y `src/core/conexiones/almacenEnBase.ts`.
- **El tope de 200 al mes** se cuenta y se apunta bajo un turno por empresa (`pg_advisory_xact_lock`, 1756). Cuentan `ok` y
  `reservado`; un `fallo`, no. El mes es el de la zona horaria de la empresa.
- `GET`, `PUT` y `DELETE /admin/conexion-ia`, sólo para el administrador. La empresa sale de la sesión.
- **Al borrar la empresa** se van las dos tablas. Al **suprimirla** (RGPD), que redacta y no borra filas, se
  redacta la clave: ya no descifra y la conexión se apaga. Los usos se quedan, porque no llevan datos de nadie.

## La clave cifrada no sale de la base

Medido antes de arreglarlo: salía por dos sitios que nadie habría tocado.

- **La exportación de datos** deriva sus tablas del esquema, así que `conexionIa` entraba sola en el ZIP. Va a `EXCLUIDOS`,
  como las sesiones. Los usos sí se exportan.
- **La copia de seguridad.** `pg_dump` lo vuelca todo sin mirar la lista `TABLES`. Ahora la tabla va en la copia, pero vacía
  (`TABLAS_SIN_FILAS`), en la copia física y en la lógica. Tras restaurar, la empresa sale sin IA conectada y pega su clave
  otra vez. Medido con `pg_dump` 16.4: sin el argumento la clave sale una vez; con él, cero, y la tabla sigue definida.

## Qué falta

- Ninguna función usa todavía la conexión y no hay pantalla. Sin `CONEXIONES_CLAVE_MAESTRA` en Railway, conectar una clave
  propia contesta 503 `sin_maestra`; sin `CONEXIONES_CLAVE_INCLUIDA`, la incluida contesta 503.
- La prueba contra Postgres cayó una vez al repetirla y no se guardó el detalle: la causa de esa caída NO está probada.
  Sí se reprodujo aparte un fallo que encaja: con las conexiones ocupadas más de 2 s, la reserva moría con P2028 aunque
  quedara tope. Ahora espera hasta 10 s.
- **Defecto anterior, visto de paso y sin tocar:** la supresión (RGPD) escribe el mismo texto en `merchants.email`, que es
  único. La segunda empresa que se suprimiera daría 500. Está apagada (`MERCHANT_DELETE_ENABLED`), sin víctima hoy.
- Un uso que se queda en `reservado` porque el servidor se cae a mitad sigue contando ese mes. Es a favor del tope y no hay
  barrido que lo suelte.

## Aceptación

| aceptación | dónde se ve |
|---|---|
| Tope de 200 usos al mes, con su cerrojo probado contra un Postgres | `tests/scrum2151b-conexiones-en-base.test.mjs`, bloque ①: con 195 usos y 12 a la vez entran 5 |
| El fallido no cuenta; casilla «es de pago» | el mismo fichero, bloques ① y ③ |
| La clave no aparece en ninguna respuesta ni registro; el técnico no entra | el mismo fichero, bloque ③, con la aplicación montada |
| Borrar las filas al borrar la empresa | el mismo fichero, bloque ④ |
| La clave cifrada no sale en la exportación ni en la copia | el mismo fichero, bloque ⑤ |
| Comprobado en yaqu.app con +qa | NO HECHO → el orquestador, cuando estén las tablas y la clave maestra |
