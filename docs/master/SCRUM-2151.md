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
- ~~Un uso que se queda en `reservado` porque el servidor se cae a mitad sigue contando ese mes.~~ Arreglado en 2151c.

## Aceptación

| aceptación | dónde se ve |
|---|---|
| Tope de 200 usos al mes, con su cerrojo probado contra un Postgres | `tests/scrum2151b-conexiones-en-base.test.mjs`, bloque ①: con 195 usos y 12 a la vez entran 5 |
| El fallido no cuenta; casilla «es de pago» | el mismo fichero, bloques ① y ③ |
| La clave no aparece en ninguna respuesta ni registro; el técnico no entra | el mismo fichero, bloque ③, con la aplicación montada |
| Borrar las filas al borrar la empresa | el mismo fichero, bloque ④ |
| La clave cifrada no sale en la exportación ni en la copia | el mismo fichero, bloque ⑤ |
| Comprobado en yaqu.app con +qa | NO HECHO → el orquestador, cuando estén las tablas y la clave maestra |

# SCRUM-2151c — Los arreglos de la revisión

**Puesto:** S1 · **Rama:** `scrum-2151-conexiones-ia-servidor` · 23-dic-2026
**Medido contra:** `origin/main` = `11492e608a215911d864d5948315fc12938129c3` · 2026-12-23T15:49:33Z
A9: comprobación → `tests/scrum2151b-conexiones-en-base.test.mjs`
Mutaciones: catálogo → `tests/scrum2151-cada-empresa-su-ia.test.mjs`
Mutaciones: una vez → `docs/master/evidencias/SCRUM-2151b/mutar-2151b.mjs`

Revisión de `91fb11080` encargada por el orquestador. Los cinco puntos y el del JSON eran ciertos.

1. **Reserva huérfana.** Cuentan los `ok` y los `reservado` de menos de 5 minutos, al reservar y en `usadosEsteMes`.
2. **Un PUT lento resucitaba la clave.** `guardarSiSigueIgual` comprueba en una transacción corta que la empresa existe y
   que la conexión es la de antes de llamar a Google. Si no, no guarda y contesta 409 `conexion_cambiada` (código nuevo).
3. **Al suprimir, la conexión va lo primero**, antes de anonimizar nada: sin clave y en `rechazada`, también la incluida. La
   revisión pedía BORRAR la fila; `scrum497` prohíbe que la supresión borre filas y un guard no se relaja (regla 41). El
   efecto pedido es el mismo: si falla otro paso, la clave ya no está y la incluida está apagada.
4. **600 intentos al mes** por empresa en la incluida, contando los fallidos; después, `intentos_agotados` y no se llama.
   Decisión del orquestador (SCRUM-1656 c.21978). Los 200 usos no cambian.
5. **JSON roto.** El mensaje del parser cita un trozo de lo recibido, y aquí lo recibido es una clave. En
   `/admin/conexion-ia` se contesta `invalid_json` a secas; las demás rutas, como estaban.

## Límites que quedan

- `conexiones_ia` no tiene clave ajena a `merchants`. Si la empresa se está borrando y no tenía conexión, una clave
  guardada justo entre los dos pasos quedaría suelta. El borrado está apagado (`MERCHANT_DELETE_ENABLED`).
- Un intento puede ser más de una petición a Google: si un modelo falla de forma pasajera, se prueba el de respaldo.

## 2151c · Junta con la supresión de SCRUM-2172 (S1, 23-dic-2026)

**Medido contra:** `origin/main` = `916b6fa09ca5eb061056364623bcef051b7123e1` · 2026-12-23T20:00:00Z
A9: sin fallo que generalice — la junta cambia una garantía a propósito, y va dicha abajo.
Mutaciones: catálogo → `tests/scrum2151b-conexiones-en-base.test.mjs`

Al suprimir una empresa, quitar la clave de IA y apagar la conexión es lo primero que se hace, DENTRO de la transacción de
SCRUM-2172. Contra Postgres, con dos empresas: la suprimida se queda sin clave y la otra conserva la suya, encendida.

**Lo que cambia:** antes la clave se quitaba fuera y antes de todo, así que un fallo posterior la dejaba ya quitada. Ahora
un fallo lo deshace todo, también eso: la empresa sigue como estaba, con su clave, y no queda medio suprimida. El tramo 3
de arriba («Al suprimir, la conexión va lo primero») se lee con este cambio. El borrado está apagado.

**Si las tablas no estuvieran en producción,** la versión nueva no arrancaría (`assertSchemaSinDeriva`, `src/index.ts`): Railway
dejaría la de antes, y ningún despliegue posterior entraría. Por eso el PR nace en borrador y no se arma hasta que el job
«constancia del ALTER» conteste 0 con `conexiones_ia` y `usos_ia` entre lo comparado.

## 2151d · La caída suelta de la prueba con base: era la prueba (S1, 23-dic-2026)

**Medido contra:** `origin/main` = `56788778e531ebb19818452b6bd420cd7ae48309` · 2026-12-23T20:01:14Z
A9: comprobación → `docs/master/evidencias/SCRUM-2151b/rafaga.cjs`
Mutaciones: catálogo → `tests/scrum2151b-conexiones-en-base.test.mjs`

La prueba con base caía de vez en cuando (1 de 18) sin que se supiera el caso. Guardando la salida de cada pasada cayó 1
de 40: «con 195 usos y 12 pulsaciones a la vez», con `Can't reach database server` a los 0,4 s. No era el tope: no se
pudo ABRIR una conexión. Es la primera ráfaga del fichero, con el cliente recién creado.

| 12 consultas a la vez, sin nada del producto (`rafaga.cjs`, 40 s) | ráfagas | con fallo |
|---|---|---|
| cliente recién creado | 161 | 4 (todas P1001) |
| con las conexiones ya abiertas | 121 | 0 |

**Arreglo, solo en la prueba:** se abren las conexiones antes de la ráfaga y ahí, y solo ahí, se reintenta ese fallo, cinco
veces como mucho. Lo exigido no baja: siguen siendo 12 a la vez, entran 5 y en la base hay 200. Sin el turno por empresa
el caso cae (entran 12). Medido en Windows, con el Postgres 16 local; en el CI no se ha visto.

## 2151e · El campo de estado nuevo entra en el cotejo del máster (S1, 23-dic-2026)

**Medido contra:** `origin/main` = `56788778e531ebb19818452b6bd420cd7ae48309` · 2026-12-23T20:25:00Z
A9: comprobación → `tests/scrum1537-los-dos-cotejos.test.mjs`

El CI cayó en `scrum1537` (run 51424486110): `ConexionIa.estado` es un campo de estado y `cotejo-once` no lo tenía en su
tabla. Entra con sus dos escritores y con `master: null`, igual que `VfSubmission.status`: sale `ESTADO_SIN_MAQUINA_EN_EL_MASTER`.
`columnas` pasa de flecha a `function` porque el instrumento solo lee funciones declaradas; hace lo mismo.

**Pendiente, y es cambio de máster:** que la Parte L nombre `ConexionIa.estado` (`activa`, `rechazada`).

**Constancia del ALTER:** job 158901188695, 2026-12-23T20:10:54Z, salida 0: «no le falta ninguna de las 628 columnas
preguntadas». La lista que envía, sacada con `esperadasDelDatamodel` en esta rama, tiene 628 e incluye las 9 de
`conexiones_ia` y las 11 de `usos_ia`.

**El otro trozo cayó en `scrum1381`:** `guardarSiSigueIgual` usaba el `updatedAt` de la fila como versión. Se arregla en el
código y no se declara: compara lo que la fila dice (origen, estado y clave cifrada). Volver a guardar la misma clave la
cifra con otro vector, así que se nota. Caso nuevo en la prueba con base: si se apaga mientras tanto, no se guarda. Lo
único que ya no se ve es que, estando en la incluida, alguien pase a la propia y vuelva a la incluida entre medias.

## La junta con main (23-dic, 21:50Z)

La rama se juntó con main tres veces en local. El paso 3 de `pre-push` acusó «el apéndice se perdió» en 9 registros que
esta rama nunca tocó. Medido: la junta es idéntica a main en todos, la rama no tiene ningún commit propio sobre ellos, y
lo que traía era main o una versión anterior de main.

| versión de `scripts/conflicto-de-registro.mjs` | en rojo, de 9 |
|---|---|
| main `449f9e52d` | 9 |
| SCRUM-2173 (#3886) | 3: SCRUM-1233, 2155 y 2159 |
| SCRUM-2173b, `e4fa1ec7d`, aprobada por el orquestador | 0 |

Se empuja con esa comprobación pasada con la versión de SCRUM-2173b, **sin meterla en esta rama**. Los demás pasos, con lo
de main. Ningún job del CI corre esa función: el workflow `conflicto-de-registro.yml` solo llama a `decidir()`.
