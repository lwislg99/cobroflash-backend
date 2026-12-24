# SCRUM-2192 — S1-D, pasos P1 a P5: el envío en pruebas, construido y sin disparar

**Puesto:** S1 · **Rama:** `scrum-2192-envio-aeat-solo-pruebas` · 24-dic-2026
**Medido contra:** `origin/main` = `388dd0a093c306f25aab0d0c61f69f0e28960b99` · 2026-12-24T03:24:11Z
A9: sin fallo que generalice — la primera versión de P5 sostenía una transacción de hasta 5 min durante la red; lo cazó scrum728 y se rehízo.
Mutaciones: catálogo → `tests/scrum2192-certificado-desde-el-entorno.test.mjs`
Mutaciones: catálogo → `tests/scrum2192-candado-de-solo-pruebas.test.mjs`
Mutaciones: catálogo → `tests/scrum2192-enviar-y-lista-de-nif.test.mjs`
Mutaciones: catálogo → `tests/scrum2192-disparo-a-mano-un-nif.test.mjs`

Plan: `docs/master/SCRUM-1531.md`. **No se ha enviado nada a la AEAT.** `SIF_ENABLED` sigue en OFF, nada de `src/`
llama al disparo y la landing sigue cerrada para el guard de afirmaciones fiscales.

| paso | dónde | qué hace |
|---|---|---|
| P1 | `sif.certificado.ts` | lee `VERIFACTU_CERT_P12_BASE64` y `VERIFACTU_CERT_P12_PASSWORD`, comprueba que abre y lo deja en memoria |
| P2 | `sif.candado.ts` | solo admite las dos direcciones de pruebas (o loopback); otra → `endpoint_fuera_de_pruebas` |
| P3 | `sif.envio.ts` | junta certificado, dirección y cliente; lista los NIF con algo pendiente |
| P4 | `sif.disparo.ts`, `scripts/remision-pruebas-un-nif.mjs` | dispara UN NIF; manda `SIF_ENABLED` del comercio. Sin `--enviar`, solo mira |
| P5 | `sif.procesador.ts` (`enExclusiva`), `sif.disparo.ts` | cerrojo por NIF en la reserva del lote; con un envío en vuelo, `ocupado` |

**Decidido aquí:**
- Un NIF con dos comercios y uno en OFF no manda nada: el lote los llevaría juntos.
- El cerrojo no se tiene durante la red: solo mientras se lee lo pendiente y se marca `sent`.
- La espera que impone la AEAT se escribe antes de soltar las filas, y recuperar un envío interrumpido no pisa el que otro
  proceso ya haya vuelto a mandar.

**Para P6, medido:** un `.p12` exportado con el cifrado antiguo (`openssl pkcs12 -legacy`) no lo abre el Node del servicio.
Sale `certificado_cifrado_antiguo`: hay que volver a exportarlo con cifrado AES.

**Permiso (regla 40 y las dos pruebas):** «sube el envío a Hacienda en pruebas, apagado, y cambia esas dos pruebas sin
subir la versión». Escrito por el fundador en la ventana del orquestador, 2026-12-24T03:05:54.817Z, uuid
`c76c130a-ba18-4b95-a45f-f85b00f0b40b`; leído en la transcripción, origen humano.
- `scrum1127`: entran en la lista los cuatro ficheros nuevos que importan el cliente, cada uno con su motivo.
- `scrum523d`: recongeladas las huellas sin subir `VERIFACTU_VERSION` (SCRUM-1585 c.21290: la primera declaración no se
  ha entregado).

🔴 **Servido no es encendido.** Subir esto no manda nada: `SIF_ENABLED` sigue en OFF, no hay certificado ni dirección en
el servicio y nada lo dispara (eso es P6, con su propio permiso). El plazo de los obligados es ahora el 6-oct-2028
(SCRUM-2192 c.24614).

**Lo que NO prueba esto:** que la AEAT acepte un registro. El servicio de los tests es falso.

**Tras el primer CI (24-dic), dos rojos y su arreglo en el código.** `scrum243` avisó de dos lecturas de la cola sin
comercio. Ahora el disparo pasa al procesador los comercios cuyo interruptor ha comprobado, y solo se leen y se mandan
los registros de ésos; la lista de NIF también los pide. Cierra además un hueco real: un registro que otro comercio
encolase con el mismo NIF justo después de la comprobación salía sin mirar su interruptor. Queda por NIF, a propósito,
la pregunta de si hay un sobre en vuelo: la AEAT cuenta los envíos por NIF. El censo de 44 no se ha tocado.
`scrum876e`: orden de imports en la prueba. Sigue apagado: ni interruptor, ni disparador, ni variables.

**Después de ese permiso cambian tres ficheros del envío.** El procesador buscaba solo por NIF, y un registro de otro negocio
con el mismo NIF podía salir sin mirar si tenía el envío encendido. Ahora solo salen los de los negocios comprobados. Por eso
`scrum523d` lleva tres huellas nuevas, y solo tres: `sif.disparo.ts` `022fe41055959e25`, `sif.envio.ts` `f92089ffd875b72c` y
`sif.procesador.ts` `84a39e7b3f555e1a`. `VERIFACTU_VERSION` no sube.

**Permiso para esas tres huellas y para subirlo:** escrito por el fundador en la ventana del orquestador, 2026-12-24T12:34:17Z,
uuid `5ed139b9-4bdb-43dc-bee2-339d51bf9b49`: «sí a las siete: la consultoría con sus vigilantes, las tres huellas de Hacienda en
pruebas, el libro y el parte, los dos textos, el recuento del importador, la hora del albarán y el total del correo, con sus
pruebas». Alcance: tarjetas `siete-permisos-24dic` (punto 2) y `hacienda-tres-huellas-24dic`. Sigue apagado.

**La prueba `scrum2192-dos-procesos-un-envio` en la lista de `scrum419`.** Pide base de datos, así que en local se salta y en
GitHub se hace. Escrito por el fundador en la ventana del orquestador, 2026-12-24T13:47:50.408Z, uuid
`e07914b7-dc25-4eab-bd4a-7de5963932ec` (SCRUM-1656 c.24909): «sí, apunta la prueba nueva de Hacienda en la lista de las que se
hacen en GitHub».
# SCRUM-2192e · Una prueba cae si algo de `src/` llega al disparo del envío

**Medido contra:** `origin/main` = `5d961faea3dc062d712c11bca036562fc12b9f70` · 2026-12-24T05:38:40Z

A9: comprobación → `tests/scrum2192e-nadie-importa-el-disparo.test.mjs`

Mutaciones: catálogo → `tests/scrum2192e-nadie-importa-el-disparo.test.mjs`

Que el envío a la AEAT solo se dispare a mano era una frase en un comentario. Ahora lo exige una prueba: ningún fichero de
`src/` puede nombrar `sif.disparo` ni el guion `remision-pruebas-un-nif`, sea con `import`, `export … from`, `require` o
`import()`. Lee el código por AST; un comentario no cuenta. No ve una ruta montada a trozos.

No toca `src/`. Va encima de la rama de SCRUM-2192 y se empuja cuando ésa esté en `main`.

| aceptación | dónde se ve |
|---|---|
| Cae si algo de `src/` importa `sif.disparo.ts` | `tests/scrum2192e-nadie-importa-el-disparo.test.mjs` |
