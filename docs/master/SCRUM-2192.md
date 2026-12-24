# SCRUM-2192 — S1-D, pasos P1 a P5: el envío en pruebas, construido y sin disparar

**Puesto:** S1 · **Rama:** `scrum-2192-envio-aeat-solo-pruebas` · 24-dic-2026
**Medido contra:** `origin/main` = `223e2764d14279c432ff7422d76d96d2ad43e590` · 2026-12-24T02:36:54Z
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

**Lo que NO prueba esto:** que la AEAT acepte un registro. El servicio de los tests es falso.
