# SCRUM-2035 · Los papeles dicen la verdad sobre la cuenta de pruebas +qa (solo documentación) · rama `claude/scrum-2035-cuenta-de-pruebas-fiscal`

**Medido contra:** `origin/main` = `1645031220352c18d632d13c7b314213939e3cf3` · 2026-12-24T03:54:36Z

A9: aviso → A10 «Un dato copiado de un registro lleva la fecha en que se midió, no la de hoy.» — no se pudo comprobar: ningún test lee el modo de una cuenta en producción, así que un papel que lo afirma se queda viejo sin que nada se ponga rojo.

## El defecto

Varios documentos decían que la cuenta +qa (merchant 46) está en `modoEmision: "receipt"` y sin facturas, o sea que emitir en ella no tiene efecto. El 11-dic-2026 se midió en producción `modoEmision: "fiscal"` y 6 facturas emitidas. La causa: el fundador encendió la facturación para los comercios de España el 21-nov-2026 (SCRUM-1779). Quien leyera esos papeles podía emitir una factura de verdad, que no se borra (regla 29).

**Decisión del orquestador:** la cuenta se queda como está y se corrigen los papeles. La medida del 11-dic viene en el encargo; aquí NO se ha vuelto a medir (sin entrar en yaqu.app).

## La norma, ahora arriba en R24, R25, R26 y en la ficha de S6

> NADIE emite facturas en +qa: la cuenta está en modo fiscal y lo que se emita ahí es de verdad.

## Lista completa (líneas de `main` en el SHA de arriba)

Buscado en `docs/` (sin `docs/master/`), `scripts/qa/` y `.claude/skills/`, por el modo, el interruptor, «cero facturas» y los nombres de la cuenta.

| sitio | qué daba por hecho | qué se hizo |
|---|---|---|
| `docs/RUNBOOKS.md` R24, línea 843 | «el día que se encienda, la orden deja de funcionar sola», en futuro | corregido: ya se encendió |
| R24, 849 | `aceptado` deja un presupuesto aceptado | corregido: hoy se niega |
| R24, 865 | la factura en QA «sigue sin caso» | corregido |
| R25, 869 | «el daño es cero», sin distinguir firma de factura | corregido: solo la firma |
| R25, 877 | la prohibición, sin decir que nada la frena | corregido el motivo; la prohibición sigue |
| R26, 893 | `receipt` y cero facturas | corregido con la medida del 11-dic; el resto de la foto queda marcado como NO vuelto a medir |
| R26, 900 | facturas: imposible por `receipt`; el país «la pondría en modo fiscal» | se puede técnicamente, está prohibido, y por qué (el XML VeriFactu sigue sin poderse); el país sigue prohibido con el motivo cierto |
| R26, 901, 903 y 912 | esperan a SIF-1 o a «cuando haya facturas» | corregidos: lo que falta es permiso del fundador |
| `docs/equipo/sesion-6.md` 64-68 | `receipt`, interruptor en OFF, y el país | corregido |
| `docs/equipo/sesion-6.md` 92-96 | «está en modo recibo» | corregido, con la trampa contraria añadida |
| `docs/competencia/pasos-verifacturamos-vs-yaqu.md` 326, 328, 329, 331-335 y 369-372 | facturación apagada y listas vacías | es una medición fechada (2 y 7-oct): no se reescribe, lleva un aviso al lado |
| `scripts/qa/sembrar-albaranes.mjs` 37-38 | «Ninguna factura en la cuenta QA» sigue sin caso | SIN TOCAR: es código |
| `scripts/qa/sembrar-casos.mjs` 54-56 | «el día que se encienda», en futuro | SIN TOCAR: es código; la condición que describe sigue siendo cierta |
| `.claude/skills/` | nada sobre +qa | — |

## `sembrar-casos.mjs aceptado`: comprobado

`exigirModoSinEmision` pide `GET /admin/me` y, si `modoEmision` no es `receipt`, lanza `Rechazo` (salida 3) antes de crear o aceptar nada; lo repite pegado a la escritura. Vale también con `--presupuesto N`. `tests/scrum1367-sembrar-casos.test.mjs` lo ejecuta con `fiscal` y comprueba cero escrituras. Leído y probado sin red; no intentado contra producción. R24 dice que HOY no funciona y que está bien.

## Lo que se vio de paso en el código

- Aceptar un presupuesto por su enlace público (`POST /quote/:token/decision`) emite sola la factura del primer tramo si el plan los tiene y el modo no es `receipt` (`quotes.routes.ts`). Aceptar desde el panel (`acceptQuoteAdmin`) solo cambia el estado. Por eso la norma de R24 y la ficha de S6 lo avisan.
- Fuera de España `getEmissionMode` devuelve `fiscal` antes de mirar el interruptor: ése es hoy el motivo para no tocar el país.

## Fuera de este encargo, dicho y no tocado

- `docs/equipo/dos-equipos.md` 60 y `.claude/carriles.json` 11 dan a S6 «presupuestos, partes, trabajos y facturas»: invita a facturar en +qa. El segundo es copia generada del primero y `.claude/` no se toca aquí, así que van juntos en otro cambio.
- `CLAUDE.md` (regla dura 7), `.claude/skills/cerebro-yaqu/SKILL.md` 95 y `.claude/skills/verifactu/SKILL.md` 273 siguen diciendo que el interruptor está en OFF para comercios reales, sin la excepción del 21-nov-2026 que ya lleva la regla 24 del máster.
- R24 dice que `sembrar-casos.mjs` no se ha ejecutado nunca contra producción; la cabecera del guion dice que sí, una vez (14-oct-2026).

## SCRUM-2035b · la trampa de `datos.zip`, escrita en R26 (S3, solo documentación)

**Medido contra:** `origin/main` = `f8256f1576caa212cc752621ab308082b7366786` · 2026-12-24T04:37:51Z

A9: aviso → cicatriz S3 «Descargué `datos.zip` en +qa para leer su LÉEME creyendo que un GET no escribe, y congeló el PDF, el QR y la huella de las 7 facturas.» — no se pudo comprobar: es una orden que se lanza contra producción, y ningún test ve lo que una sesión descarga; el aviso queda en R26

**El fallo:** el 24-dic la S3 descargó `datos.zip` en +qa para leer el LÉEME, creyendo que un GET no escribe. Las 7 facturas de la cuenta se quedaron con PDF, QR y huella guardados (c.24692).

**Leído en el código:** `exports.routes.ts` llama a `ensureInvoicePdf` por cada factura; si `pdfSha256` está vacío, `generarYCongelar` guarda `pdfUrl`, `qrData` y `pdfSha256` en la fila. La misma función la usan el PDF del panel (`invoicesAdmin.routes.ts`) y el del recibo público (`receipt.routes.ts`), así que R26 las nombra a las tres. Es el comportamiento querido (SCRUM-665e): no se cambia código.

| aceptación | dónde se ve |
|---|---|
| La trampa está en R26 | `docs/RUNBOOKS.md`, R26, segundo aviso |
