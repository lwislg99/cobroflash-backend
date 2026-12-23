# SCRUM-2000 ① · Por qué ninguna factura de +qa/46 sale sellada — la condición exacta (S1, 21-dic-2026)

**Medido contra:** `origin/main` = `daf32a0e9a438a13ef5b5b35914ca8ee72110f09` · 2026-12-21T18:56:53Z

Solo lectura del camino de emisión (regla 38): ni una línea de `src/`, ni un flag tocado. Leído sobre
`origin/main` `daf32a0e9` y medido en producción con la sesión +qa (comercio 46) por
`scripts/qa/sesion-panel.mjs get`, que solo deja salir GET. Ninguna escritura, ninguna emisión.

## La respuesta en una línea

**Las para `SIF_ENABLED` en OFF**, en `src/modules/invoicing/domain/selladoEstado.ts:156-165`. No es un
fallo: es lo que decidió SCRUM-1779d (GO del fundador, SCRUM-1779 c.22239), en `main` desde el
21-nov-2026 (merge `6bb74a248`, PR #3282).

## La condición, leída en la fuente

`POST /admin/jobs/:id/facturar` (la ruta del QA de SCRUM-1980) emite y después llama a
`sellarTrasEmision` (`facturaDelTrabajo.ts:367`), y `veriFactu` es `estado === SELLADO_HECHO`. Dentro
de `sellarTrasEmision` hay tres salidas antes del sello, en este orden:

| # | dónde | condición | deja |
|---|---|---|---|
| 1 | `selladoEstado.ts:134` → `entraEnLaCadena`, `:76` | `country === 'ES' && taxId && !isReceiptNumber(numero)` es falso | `no_aplica` **y congela el PDF** (`:139`) |
| 2 | `selladoEstado.ts:156` → `:160-165` | `isFlagEnabled('SIF_ENABLED', { merchant })` es falso | `no_aplica` **sin congelar el PDF** |
| 3 | `selladoEstado.ts:171` → `:176-194` | `applyVeriFactu` lanza | `pendiente_de_sellado` + auditoría `sellado_fallido` |

`isFlagEnabled` (`src/core/flags.ts:78-100`): país ES → override del comercio si es booleano (`:93`) →
variable de entorno (`:96-97`) → valor por defecto, `SIF_ENABLED: false` (`flags.ts:20`).

## Lo medido en producción (21-dic-2026, ~18:55Z, GET de solo lectura)

- `GET /admin/merchant` → comercio 46: `country: "ES"`, NIF presente (9 caracteres), **`flags: null`**.
  `getMerchantProfile` selecciona `flags` (`merchantAdmin.ts:162`), así que ese `null` es la columna,
  no un campo que no viaja.
- `GET /admin/invoices?status=all` → población **7** facturas, las 7 de la serie F (`F260001` a
  `F260007`, del 2 al 15-dic), **las 7 `vfEstado: "no_aplica"` y `vfHash: null`**. Ninguna en
  `pendiente_de_sellado` ni en `sellado`.

## Por qué es la salida 2 y no otra — dos sondas independientes

1. **Descarta la 1:** las 7 llevan `merchantTaxId` congelado en la emisión con 9 caracteres (el NIF
   estaba puesto AL EMITIR, no solo hoy), el comercio es ES y el número es de la serie F, no un
   justificante `J-`. `entraEnLaCadena` daba verdadero.
2. **Descarta la 3:** un fallo de `applyVeriFactu` deja `pendiente_de_sellado`, y las 7 están en `no_aplica`.
3. **Confirma la 2 por otro lado:** la salida 1 congela el PDF al emitir y la 2 no. Las 7 tienen
   `pdfUrl: "PENDING_PDF"` y `pdfSha256: null`: nunca se congeló su PDF, que es lo que deja la salida 2.

Con `flags: null` no hay override, así que el valor efectivo es el del entorno de Railway o, si no
está puesto, el `false` por defecto. **No medido:** cuál de los dos (no se mira Railway); da igual
para la respuesta, los dos dan OFF.

## Hallazgo de paso (no se arregla aquí: es camino de emisión)

La salida 2 vuelve en `:165` **sin pasar por `congelarTrasEmitir`**. El comentario de SCRUM-665e
(`selladoEstado.ts:210-214`) dice que las llamadas a `sellarTrasEmision` congelan el PDF al emitir en
`sellado` o `no_aplica`; con `SIF_ENABLED` en OFF no ocurre, y el PDF se congela la primera vez que
alguien lo pide (`:219-222`). Medido en las 7 de la 46. Modificarlo es STOP (regla 40): se pasa al
orquestador.

## Qué haría falta para que la 46 selle (NO se hace: decisión del fundador)

Encender `SIF_ENABLED` SOLO para el comercio 46 (override en `merchants.flags`, con
`scripts/cambiar-flag-fiscal.mjs`). Eso sellaría las facturas NUEVAS y las encolaría en `VfSubmission`
—que nadie vacía, ver SCRUM-1531—; las 7 de hoy no cambian (regla 29: `portonDocumento.ts:104-107`
mira el estado que dejó la emisión, no el flag de hoy). Tocar el flag global es STOP (Parte P).

## Errores de la sesión (A9)

- El primer `npm ci` en `D:` cayó dos veces con ENOSPC (disco lleno, 0,15 GB); lo avisé y seguí en un
  clon en `C:` por la receta del orquestador.
- Mi primer filtro del JSON falló por la línea de estado que el script imprime antes del cuerpo;
  repetido leyendo desde la primera llave.

A9: sin fallo que generalice — los dos los cazó el código de salida, que iba a fichero.
