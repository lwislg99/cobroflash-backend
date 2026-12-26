# SCRUM-1531 · Qué falta para que el servidor envíe a la AEAT — el mapa, por fin en el repo (S1, 21-dic-2026)

**Medido contra:** `origin/main` = `daf32a0e9a438a13ef5b5b35914ca8ee72110f09` · 2026-12-21T18:56:53Z

El mapa original lo entregó `jv-j5c` en Jira (SCRUM-1531 c.19221, 13-oct, sobre `b95e33e4`) y lo
verificó `jv-j2i` (c.19349). Nunca llegó a `main`. Aquí se **rehace contra `origin/main` `daf32a0e9`**
(21-dic-2026), se añade lo del sello de entidad (c.19272) y el plan de S1-D en pasos.

Es un mapa de código, **no una afirmación sobre lo que cumplimos** (reglas 7, 17 y 26). No se ha
escrito una línea de `src/`, no se ha tocado ningún certificado, base ni Railway, y no se ha enviado
nada a la AEAT.

## Cómo se midió

Sonda AST con el compilador `typescript` del propio repo (fuera del árbol, solo lee): **429** ficheros
`.ts` de `src/` y **2.286** `.mjs` de `tests/`, todos parseados. Cuenta por nodo: definiciones,
`CallExpression` (directas y `x.f()`), importaciones estáticas y `import()`, accesos
`*.vfSubmission.<op>` / `*.vfFlujoObligado.<op>`, lecturas `process.env.X` / `process.env['X']` y
llamadas `cron.schedule` / `programar`.

**Controles positivos** (lo que se sabe que está, y la sonda lo ve): `decidirTrasEnvio` 1 llamada
(`sif.procesador.ts:128`); `encolarAltaTrasSellado` 1 (`selladoEstado.ts:202`); `sellarTrasEmision`
13 en `src/`; 8 `programar` en `cron.ts`.

**Límite declarado:** la sonda no ve una lectura de entorno hecha a través de un PARÁMETRO.
`leerEndpointDeConfiguracion(env = process.env)` lee `env[VARIABLE_ENDPOINT]` (`sif.client.ts:189-190`)
y por eso no sale en el recuento de entorno; se ha leído a mano.

## Lo que ha cambiado desde el mapa de octubre

1. 🔴 **Con `SIF_ENABLED` en OFF ya no se sella NI se encola.** Desde SCRUM-1779d (merge `6bb74a248`,
   21-nov) `sellarTrasEmision` lee el flag del comercio (`selladoEstado.ts:156`) y, en OFF, deja la
   factura `no_aplica` sin huella y sin fila en la cola (`:160-165`). En octubre la cola «se llenaba y
   nadie la vaciaba»; hoy, para todo comercio sin override, **ni se llena**. Medido en +qa/46: 7 de 7
   facturas en `no_aplica` (ver `docs/master/SCRUM-2000.md`).
2. **Ya hay un cron de cada minuto:** `cron.ts:165` «reintento de sellado (cada minuto)». En octubre el
   más rápido era horario. Es el precedente para el disparador de la remisión.
3. Líneas movidas: `flags.ts:19-20` (los dos flags, `false`); `schema.prisma:2067` (`VfSubmission`) y
   `:2097` (`VfFlujoObligado`); `scripts/_sin-consumir-declarados.json` líneas 64, 66, 147, 148 y 149
   (`enviarSobre`, `leerEndpointDeConfiguracion`, `procesarObligado`, `decidirTrasEnvio`,
   `recuperarEnviadoSinCierre`); la regla del guard de afirmaciones fiscales que NO cuenta como llamante
   un fichero `src/modules/fiscal/verifactu/sif.<algo>.ts`, en `_guard-afirmacion-fiscal.mjs:263`.

## Lo que hay hoy, medido

| pieza | dónde | estado medido |
|---|---|---|
| Cliente SOAP con mTLS | `sif.client.ts:355` `enviarSobre` | 1 definición · **0 llamadas en `src/`** · 3 en tests. `src/` solo importa de él TIPOS (`sif.cola.ts:21`) |
| Política de la cola (pura) | `sif.cola.ts:140` `decidirTrasEnvio` | 1 llamada, desde el procesador |
| Procesador de UN obligado | `sif.procesador.ts:70` `procesarObligado` | 1 definición · **0 llamadas en `src/`** · 15 en tests · **0 importaciones de `sif.procesador` en `src/`** |
| Dirección del servicio | `sif.client.ts:161` `VERIFACTU_AEAT_ENDPOINT`, `:189` | sin valor por defecto; `leerEndpointDeConfiguracion` 0 llamadas en `src/` |
| Certificado | `sif.client.ts:84-90` `OpcionesTls` (`pfx`, `passphrase`, `cert`, `key`, `ca`) | solo el tipo. **Ninguna** lectura de entorno de `src/` nombra certificado, `pfx`, TLS o sello (43 claves leídas en total) |
| Quién ESCRIBE en la cola | `encolarRemision.ts:61` `vfSubmission.create` | el único `create`, y siempre `tipoOperacion: 'Alta'` |
| Quién LEE/ACTUALIZA la cola | `sif.procesador.ts:81, 98, 120, 168` y `vfFlujoObligado` `:92, :142` | solo el procesador, que nadie llama (más un `count` en `borradoMerchant.ts:241`) |
| Crons | `cron.ts`, 8 `programar` | ninguno toca la remisión |

## (a) Lo que falta de CÓDIGO para enviar en el entorno de PRUEBAS

| # | qué | dónde iría | notas |
|---|---|---|---|
| C5 | La función `enviar` que junta dirección + TLS + `enviarSobre` (el tipo `Enviar`, `sif.procesador.ts:31`) | fichero nuevo | Si se llama `src/modules/fiscal/verifactu/sif.<algo>.ts`, el guard (`:263`) **no** lo cuenta como llamante y la landing sigue cerrada: es lo que se quiere mientras sea pruebas |
| C6 | **Cómo le llega el certificado al proceso sin pasar por el repo:** leerlo de variables SECRETAS de Railway que pone el fundador (el `.p12` en base64 y su contraseña, dos variables), convertirlo a `OpcionesTls` en memoria y no escribirlo nunca: ni a disco, ni a la traza, ni a un error | junto a C5 | Falla CERRADO: sin variable o ilegible → no se envía y la cola NO se toca. Los nombres de las variables los fija el paso P1 |
| C7 | Listar los NIF con filas `pending` (el procesador procesa UNO) | junto a C5 | — |
| C8 | Quién dispara | para pruebas, un disparo A MANO acotado a UN NIF; el cron, después (precedente `cron.ts:165`) | El procesador lee `SIF_ENABLED` SIN comercio (`sif.procesador.ts:77`): es el GLOBAL. Para no tocar el global, el disparador le pasa `sifEnabled` = el flag DEL COMERCIO de ese NIF |
| C9 | Que dos procesos no manden lo mismo | cerrojo por NIF alrededor de `procesarObligado` | hoy lee `pending` y marca `sent` sin cerrojo (`:98-123`) |
| C10 | Candado «solo pruebas» | junto a C5 | `validarEndpoint` acepta cualquier `https:` (`sif.client.ts:184`). Con SELLO la dirección es otra (c.19272) |
| C11 | Devolver una fila de `manual_review` o `rejected` | — | si la primera vez el certificado falla, el lote entero (hasta 1.000) cae en `manual_review` al PRIMER intento (`sif.cola.ts:153-167`) y nada lo saca |
| C12 | Que una persona vea lo que pide persona (`requierePersona`, `subsanar`, líneas huérfanas) | — | el texto pide firma (regla 39) |
| C13 | Encolar ANULACIONES | camino de emisión | el único `create` escribe `Alta` (`encolarRemision.ts:22, 68`) → **STOP (regla 40)** |
| C14 | Subsanación | camino de emisión | **STOP (regla 40)** |
| C15 | Reintentos | ya escritos, no faltan | `sif.cola.ts`: backoff 60 s ×2 con techo 30 min (`:83-86`), `manual_review` al 5.º intento (`:30, :105`), `sent` colgado >10 min vuelve a `pending` (`sif.procesador.ts:38, :81-89`), espera de la AEAT por NIF (`:92-95`) |

**Para UN envío de prueba desde el servidor:** C5, C6, C7, C8 y C10, más (b) 1, 2 y 6. De C9 a C14 es
lo que separa «salió un envío» de «se puede dejar encendido».

## (b) Lo que falta de FUERA (ninguna línea de código lo resuelve)

1. **Certificado de la S.L. (SCRUM-1531 c.19272).** Con la S.L. como obligado, el certificado tiene
   que identificarla: **sello de entidad** (el indicado para envío desatendido; usa una dirección de
   servicio propia) o representante de persona jurídica. El personal del fundador solo vale si la S.L.
   lo inscribe como apoderado. Lo obtiene y lo custodia el fundador; lo pega él en Railway. Nadie del
   equipo lo pide, lo busca ni lo abre.
2. **Qué se manda en pruebas.** La cola guarda `obligadoNif` = NIF del comercio que selló
   (`encolarRemision.ts:67`). Con el certificado de la S.L., solo las filas cuyo obligado es la propia
   S.L. no exigen representación. Un comercio de pruebas con el CIF de la S.L. lo resuelve; remitir
   por otros NIF pide el punto 3.
3. **Convenio 017 (SCRUM-143, «Acción del fundador»).** La AEAT lo exige a una sociedad mercantil; con
   la S.L. ya constituida, se puede tramitar. Es lo que permite remitir por los clientes (terceros).
4. **Datos del productor (SCRUM-870, «Acción del fundador»).** `productor.ts:39-42` lleva hoy el
   productor de PRUEBAS (una persona física, SCRUM-870b). Con la S.L. pasan a su razón social y CIF,
   que viajan en cada registro: cambiarlos es `src/` del camino de emisión → GO, y espera al valor del
   CIF, que aún no tenemos.
5. **Declaración responsable (SCRUM-523, «Acción del fundador»).** Requisito de interfaz, una por
   versión; no construida. Depende del punto 4.
6. **La dirección de pruebas** en `VERIFACTU_AEAT_ENDPOINT` (Railway). Depende del tipo de certificado
   (punto 1). No está escrita en el repo, a propósito.
7. **Asesor (SCRUM-1264, «Acción del fundador»):** el sitio único de preguntas, parado «sin asesor
   hasta la SL» (c.22060). Con la S.L. ya hay: modelo de representación, sello o representante, y la
   política de firma del modo sin remisión (c.19272, sin leer).
8. **El GO para enganchar (regla 40)**, citable. El envío al entorno REAL de la AEAT es otra parada.

## Plan de S1-D en pasos pequeños, cada uno con su prueba

Cada paso es un PR. Ninguno empieza sin el «sí» del fundador a la tarjeta `verifactu-arranque-sl-21dic`.
Rojo primero, después el código, después la mutación (A21).

| paso | qué | su prueba (en rojo antes) |
|---|---|---|
| P1 | C6: certificado desde el entorno → `OpcionesTls` en memoria | sin variable → «sin certificado» y 0 escrituras en la cola; variable corrupta → «ilegible»; la traza de un envío no contiene ni un byte del certificado (se busca la cadena entera en todo lo emitido) |
| P2 | C10: candado de pruebas | una dirección fuera de la lista de pruebas → no se envía, y lo dice con su motivo |
| P3 | C5 + C7: `enviar` y la lista de NIF | `procesarObligado(nif, enviar)` contra el servidor falso de los tests: `Correcto` → `accepted` con CSV; 302 → `manual_review` al primer intento; sin respuesta → `pending` con backoff |
| P4 | C8: disparo a mano, UN NIF, con el flag de SU comercio | con el flag del comercio en OFF → `pausada` y 0 filas tocadas; las filas de otro NIF no cambian (control negativo con dos NIF en la misma base) |
| P5 | C9: cerrojo por NIF | DOS PROCESOS sobre un Postgres desechable (`LIBRO_PG_URL`): el lote sale una vez. `Promise.all` en un solo node NO vale como concurrencia (ficha S1) |
| P6 | Primer envío real al entorno de PRUEBAS | fuera de la tanda: lo dispara quien tenga el GO, con el obligado = la S.L.; la evidencia es el CSV que devuelve la AEAT, nada más |
| P7 | C11 + C12: sacar de `manual_review` y enseñarlo | una fila en `manual_review` vuelve a `pending` solo por la acción de una persona; textos firmados |
| P8 | C13 + C14: anulación y subsanación en la cola | camino de emisión: **STOP**, cada uno con su GO |
| P9 | El cron, modelado en `cron.ts:165` | con `DISABLE_CRONS` no arranca; un error de un NIF no para a los demás |
| P10 | Cierre de pruebas | lo que pide S1-D: 10 o más seguidos de alta, anulación y R1 aceptados |

## Errores de la sesión (A9)

- Al escribir la sonda incluí un nombre que no existe (`reintentarSellados`); salió con 0 definiciones
  y 0 llamadas y no se usa en ninguna cifra de aquí.
- La lectura de entorno por parámetro no la ve la sonda; lo vi porque el endpoint, que sé que se lee,
  no salía. Queda declarado arriba como límite.

A9: sin fallo que generalice — el segundo lo cazó un control positivo, que es la norma A3.
