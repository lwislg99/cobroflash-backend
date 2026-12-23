# SCRUM-2117 · Con `SIF_ENABLED` en OFF el PDF no se congela al emitir — la causa y el arreglo propuesto (S1, 21-dic-2026)

**Medido contra:** `origin/main` = `dee79d8cf2504b34a5223415d15f765dc7745f45` · 2026-12-21T19:22:35Z

Solo lectura del camino de emisión (regla 38): ni una línea de `src/` en este cambio, ni un flag
tocado, ni una petición a producción. Los datos de +qa/46 son los que midió SCRUM-2000 (no los he
vuelto a pedir). **Los datos del comercio 47 no se han mirado, ni con GET: lo que se dice de él es una
DEDUCCIÓN del código, y se marca así.**

**STOP:** el arreglo toca el camino de emisión (regla 40). Aquí solo se propone; no se aplica.

## La respuesta en una línea

`sellarTrasEmision` (`src/modules/invoicing/domain/selladoEstado.ts`) tiene dos salidas que dejan la
factura en `no_aplica`, y solo una congela el PDF. La de `SIF_ENABLED` en OFF (`:160-166`) escribe
`no_aplica` y vuelve **sin llamar a `congelarTrasEmitir`**, que la otra salida sí llama (`:139`) y el
camino del sello también (`:203`). Las 7 de +qa/46 salieron por ahí, y desde entonces nadie ha pedido
su PDF.

## Las tres salidas, leídas en la fuente

| # | dónde | condición | estado | ¿congela el PDF? |
|---|---|---|---|---|
| 1 | `:134-141` | el documento no entra en la cadena (`entraEnLaCadena`, `:75-77`: no ES, sin NIF o justificante `J-`) | `no_aplica` | **sí** (`:139`) |
| 2 | `:150-166` | entra en la cadena y `SIF_ENABLED` está en OFF para el comercio de la factura | `no_aplica` | **no** |
| 3 | `:168-204` | se sella (o falla y se queda `pendiente_de_sellado`, `:176-195`) | `sellado` | sí (`:203`), solo si sella |

El comentario de SCRUM-665e (`:207-223`) dice que toda llamada a `sellarTrasEmision` pasa por el
congelado cuando la factura queda en `sellado` o `no_aplica`. Era cierto cuando se escribió; la salida 2
llegó después con SCRUM-1779d y no lo llama.

## Qué camino siguen de verdad (censo por AST, no `grep`)

Sonda de un solo uso, fuera del repo (`censo-2117.cjs`, compilador de TypeScript sobre `src/`: 429
ficheros `.ts` leídos; control positivo: si no encuentra ninguna llamada, sale CIEGO).

**13 llamadas a `sellarTrasEmision`** (el comentario de 665e dice 11):
`lib/invoicing.ts:304` (`ensurePdfAndEvent`, el cobro) · `facturaDelTrabajo.ts:367`
(`POST /admin/jobs/:id/facturar`) · `facturaDesdeParte.ts:170` · `reintentoSellado.ts:289` ·
`albaranes.routes.ts:1474` y `:1763` · `jobs.routes.ts:2198` · `recapitulativa.service.ts:145` ·
`quotes.routes.ts:727` · `invoicesAdmin.routes.ts:232` y `:1309` · `quotesAdmin.routes.ts:405` y `:684`.

**Solo una de las 13 congela por su cuenta después:** `ensurePdfAndEvent` llama a `ensureInvoicePdf`
en `lib/invoicing.ts:333` si el PDF está pendiente. Las otras 12 dependen enteramente de
`sellarTrasEmision`, así que con `SIF_ENABLED` en OFF no congelan nada.

**Las 7 de +qa/46 no vinieron por el cobro:** `ensureInvoicePdf` escribe `pdfUrl`, `qrData` y
`pdfSha256` en la misma escritura (`lib/invoicing.ts:169`), y las 7 tienen `pdfUrl: "PENDING_PDF"` y
`pdfSha256: null` (SCRUM-2000). O sea: salieron por una de las otras 12, por la salida 2, y **ninguna
de las 6 llamadas a `ensureInvoicePdf` ha tocado esas facturas desde entonces** (o las tocó y falló;
con lo medido no se puede separar, y el resultado es el mismo).

## Lo que la descripción del ticket dice de más

«Si el PDF no queda congelado, se regenera cada vez»: **no es así**. Leído en `lib/invoicing.ts:84-95`:
la primera vez que alguien pide el PDF se genera UNA vez, se guarda su `pdfSha256` y desde ahí se
sirve siempre ése, o se falla cerrado si falta o no cuadra (`exigirPdfCongelado`, `:185-194`). Es la
regla de c.21191 para las emitidas sin huella.

El defecto real es la **ventana entre la emisión y la primera petición**. Lo que puede cambiar el PDF
en esa ventana (leído en `generarYCongelar`, `:97-170`; al menos esto):

- **el código y la plantilla del PDF:** cualquier despliegue entre la emisión y la primera petición;
- **`inv.merchant.timezone`**, que se lee vivo (`:162`) y decide el día que imprime «Fecha:»;
- **`isDemoMerchant(inv.merchant)`**, la marca de agua, también viva (`:160`).

Cliente, emisor, líneas, dirección, observaciones, forma de pago y vencimiento salen de columnas
congeladas al emitir: esos no cambian.

Quién dispara la primera petición (las otras 5 llamadas a `ensureInvoicePdf`):
`GET /admin/invoices/:id/pdf` (`invoicesAdmin.routes.ts:1399`) · `GET /recibo/:token/pdf`, la
pública (`receipt.routes.ts:439`) · el envío por correo (`email.service.ts:107`) · el ZIP de
exportación (`exports.routes.ts:215`) · el cobro (`lib/invoicing.ts:333`).

## Por qué no lo vio ningún test

- `tests/scrum665e-pdf-de-la-emitida-congelado.test.mjs` pone `SIF_ENABLED=true` para todo el fichero
  (línea 15, desde que se juntó con 1779d el 23-nov), y su caso ⑨ («`no_aplica` congela») usa un
  comercio portugués: es la salida 1. La salida 2 no la mira.
- `tests/scrum1054-suplido-al-sellar-defecto-declarado.test.mjs` también enciende el flag (línea 39).
- `tests/scrum1779d-factura-sin-verifactu.test.mjs` sí emite con el flag en OFF, pero su `pdfDe`
  pone `pdfUrl` a `PENDING_PDF` y genera el PDF bajo demanda: mira lo que dice el documento, no si
  quedó congelado al emitir.

## El comercio 47 (PILOTO-1) — DEDUCCIÓN, no medida

- El valor efectivo del flag (`src/core/flags.ts`): comercio español → override de `merchants.flags`
  si es booleano → variable de entorno → `false` por defecto.
- La variable de entorno es la misma para todos los comercios. El 46, con `flags: null`, emitió del 2
  al 15-dic por la salida 2, así que **en esas fechas el entorno estaba en OFF o sin poner**.
- Por tanto, **salvo que la 47 tenga su propio `SIF_ENABLED: true` en `flags`** (no medido, y no se
  mira), cada factura suya que entra en la cadena (comercio ES con NIF, serie que no es `J-`) y sale
  por una de las 12 llamadas que no son el cobro **se queda con `pdfSha256` null hasta que alguien
  pide su PDF**. Las que salen por el cobro se congelan al emitir. Si la 47 no tiene NIF o no es ES,
  o es un justificante `J-`, va por la salida 1 y se congela al emitir.
- Cuántas facturas de la 47 están así, y si alguna sigue sin abrir: **no medido**.

## Arreglo propuesto (NO aplicado: STOP, regla 40)

Una línea en la salida 2 de `sellarTrasEmision`, la misma que ya lleva la salida 1, **después** de
escribir `no_aplica`:

```ts
  if (!sifEncendido) {
    await prismaClient.invoice.update({
      where: { id: invoice.id },
      data: { vfEstado: SELLADO_NO_APLICA },
    });
    await congelarTrasEmitir(invoice, prismaClient, congelarPdf);   // ← la línea nueva
    return { estado: SELLADO_NO_APLICA };
  }
```

En el mismo PR: corregir «Las 11 llamadas» del comentario de 665e (son 13) y retirar
`DEFECTO_CONOCIDO.pdfSinCongelarConSifApagado` del test de este ticket, que pasa a exigir el congelado.

Qué hace y qué no:

- **Cambia el MOMENTO, no lo que se escribe:** `pdfUrl`, `qrData` y `pdfSha256` se escriben hoy en la
  primera petición; con el arreglo, al emitir. Son las mismas tres columnas y la misma función
  (`ensureInvoicePdf`).
- **No toca** el registro, el XML, la huella fiscal ni `vfEstado`. Con `no_aplica` el portón deja salir
  el documento (`portonDocumento.ts:107`) y sin QR (`:121`), igual que hoy en la primera petición.
- **No puede tumbar la emisión:** `congelarTrasEmitir` no lanza (`:232-245`); si falla, lo dice en el
  log y la factura sigue con la regla de c.21191. Lo prueba el caso ⑪ de 665e.
- **Coste:** la emisión espera a que se genere el PDF, como ya pasa en la salida 1 y al sellar.
- **Medido en mi árbol, aplicado un momento y revertido (`git checkout` del fichero, `git status`
  limpio):** con la línea puesta y la declaración retirada, `scrum2117` 2 de 2; `scrum1779d` y
  `scrum665e` siguen en verde (19 de 19 entre los tres ficheros).

**Lo que NO se propone:** rellenar el PDF de las facturas ya emitidas (las 7 de la 46 y las que tenga
la 47). Escribir en facturas emitidas de la 47 es STOP, y congelarlas hoy daría el PDF del código de
hoy, que es lo mismo que pasará cuando alguien las pida. Si el fundador lo quiere, es otra decisión.

## La prueba

`tests/scrum2117-pdf-sin-congelar-con-sif-apagado.test.mjs`, sin gate. Ejecuta `sellarTrasEmision` de
`dist/` con un doble de la base y el `congelarPdf` espía que la función ya acepta (`:131`). No
necesita tocar `src/`. Es un **trinquete de un defecto declarado** (A23 · 7, como `scrum1054`):

- con el defecto declarado y presente: verde, e imprime que es un defecto conocido, no una conformidad;
- con la declaración retirada y el defecto presente: **rojo** (medido);
- con la declaración retirada y el arreglo de arriba: verde (medido);
- control sembrado: el mismo doble por la salida 1 SÍ congela; si no, CIEGO.

Mutaciones: catálogo → `tests/scrum2117-pdf-sin-congelar-con-sif-apagado.test.mjs` (2 de 2 caen)

## Errores de la sesión (A9)

A9: sin fallo que generalice — en esta tarea no falló ningún instrumento: el censo por AST llevaba su control positivo y la mutación dejó el árbol limpio.

---

# SCRUM-2117b · El arreglo: el PDF se congela al emitir también con `SIF_ENABLED` en OFF (S1, 23-dic-2026)

**Medido contra:** `origin/main` = `ba7c9f1ac65bbb5ce7813994380dd355c5e3b308` · 2026-12-23T00:55:59Z

**Autorización del contenido (regla 40):** tarjeta `pdf-al-emitir-2117` del panel, `eventos.log` línea 675,
2026-12-22T23:05:57.120Z, respuesta literal «si-arreglar». Es un clic, con `texto: null`: según
`docs/equipo/nunca-mas.md` §3 no autoriza la SUBIDA.

**Autorización de la subida:** escrita por el fundador en la ventana del orquestador: «sube el arreglo de
SCRUM-2117: dejar el PDF fijo al emitir». Transcripción `ed676fd1-feb4-4658-bda2-01f4bf9fb3fc.jsonl`, uuid
`6864f635-8869-4e22-afcd-8fcc6849ebe7`, 2026-12-23T01:00:18.529Z. Leída por la S1 en el fichero: turno `user`,
origen humano.

**El cambio en `src/`:** una línea en la salida 2 de `sellarTrasEmision`, la propuesta arriba. Cambia cuándo
se escriben `pdfUrl`, `qrData` y `pdfSha256`, no qué se escribe. No toca registro, XML, huella del registro ni
`vfEstado`, ni ninguna factura ya emitida.

**La prueba:** `DEFECTO_CONOCIDO` se retira y el test pasa a exigir el congelado, ya en `no_aplica`. Rojo sin
la línea (1 de 2 cae), verde con ella (2 de 2).

Mutaciones: catálogo → `tests/scrum2117-pdf-sin-congelar-con-sif-apagado.test.mjs` (2 de 2 caen)

**Lo que el arreglo pide además de la línea.** La tarjeta decía «una línea»; hacen falta dos cosas más:

- `tests/scrum523d-version-del-sif.test.mjs`: se recongela la huella de `selladoEstado.ts`
  (`d7419e27e7450aa1` → `cab71947910edd81`), sin subir `VERIFACTU_VERSION`. Regla del fundador, SCRUM-1585
  c.21290, según la cita el propio test: «sólo hasta la primera declaración entregada: un cambio del camino con
  GO de regla 40 propio se recongela aquí en SU PR, sin subir la versión, si no cambia cómo se crea o se remite
  un registro». Autorizado por el orquestador el 23-dic con esa condición.
  - No cambia el registro: congelar escribe `pdfUrl`, `qrData` y `pdfSha256` (`lib/invoicing.ts:169`);
    `src/modules/fiscal` no lee ninguna, y `verifactu.service.ts:375-378` solo usa `qrData` si ya hay `vfHash`.
  - No hay declaración entregada (comprobado por el orquestador): `docs/legal/DECLARACION_RESPONSABLE.md` sigue
    siendo la plantilla con huecos, `docs/legal/EMAIL_ASESOR.md:22` la llama borrador y
    `docs/legal/ALCANCE_BETA.md:33` dice que la remisión no está construida.
- `docs/legal/AUDITORIA_CAMINO_EMISION.md:40`: la cita `selladoEstado.ts:199` pasa a `:203`, donde está hoy la
  llamada (`scrum525d`).

**No comprobado en yaqu.app:** nadie emite facturas en +qa. La evidencia son los tests.

A9: sin fallo que generalice — la propuesta del 21-dic no corrió `scrum523d` con el arreglo puesto, y por eso la tarjeta decía solo «una línea».
