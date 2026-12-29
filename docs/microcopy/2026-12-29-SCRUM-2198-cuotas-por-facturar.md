# Las cuotas por facturar, de toda la empresa

**Aprobado por el orquestador por delegación del fundador** el 2026-12-29 — SCRUM-2198 comentario 25399.

Se pintan en `public/dashboard/js/cuotasPorFacturar.js`, en la pestaña «Cuotas» de «Mantenimientos». Solo la ve el administrador, y solo con el
interruptor de mantenimientos encendido en su empresa. Hoy está apagado. «Cancelar», «← Volver», «Elige», «Instalación y cliente», «Población»,
«Estado», «Acción», los órdenes y «Hace {n} días» ya estaban firmados. Los motivos por los que no se factura una cuota son los
firmados con la factura de la cuota. Los de la empresa que no puede facturar ninguna son los de las demás facturas.

En `public/dashboard/js/mantenimientosView.js`:

- Nombre de la pestaña: «Cuotas»
- Nombre del filtro de fechas: «El periodo empieza»

## 1 · La lista y sus estados

| Clave | Texto |
|---|---|
| `toca` | Por facturar |
| `esperando_revision` | Falta la revisión |
| `aun_no` | Aún no toca |
| `falta_algo` | Hay que arreglar algo |
| `cuantasTocan` | {n} por facturar |
| `cuantasEsperan` | {n} sin revisión |
| `cuantasFaltan` | {n} por arreglar |
| `cuantasAunNo` | {n} aún no |
| `verUna` | Ver 1 cuota |
| `verVarias` | Ver {n} cuotas |
| `nada` | Ninguna cuota con estos filtros |
| `vacia` | No hay ninguna cuota pendiente |
| `vaciaAyuda` | La cuota se apunta en la ficha de cada instalación. Cuando toque facturarla, saldrá aquí. |
| `error` | No se han podido cargar las cuotas. |
| `mientrasTanto` | Mientras tanto puedes repasar lo que toca y marcar lo que ya hayas facturado fuera. |

## 2 · Cada fila

| Clave | Texto |
|---|---|
| `periodo` | Periodo |
| `delAl` | {desde} al {hasta} |
| `importe` | Total con IVA |
| `desdeEl` | Desde el {fecha} |
| `unoMas` | +1 periodo |
| `variosMas` | +{n} periodos |
| `sinPrimerDia` | Falta desde cuándo se cobra |
| `sumaCero` | La cuota suma cero |
| `malIva` | Revisa el IVA de la cuota |
| `otroRitmo` | De antes de cambiar cada cuánto se cobra |
| `sinPlan` | Sin ninguna revisión programada |

## 3 · Elegir varias

| Clave | Texto |
|---|---|
| `elegir` | Elegir {nombre} |
| `elegirTodas` | Elegir las {n} por facturar que se ven |
| `unaElegida` | 1 elegida |
| `variasElegidas` | {n} elegidas |
| `ningunaElegida` | No elegir ninguna |
| `repasar` | Repasar |

## 4 · Marcar una sin facturarla

| Clave | Texto |
|---|---|
| `marcar` | Marcar |
| `marcarAyuda` | Si este periodo no se va a facturar con YaQu, di por qué. No se hace ninguna factura y lo puedes deshacer. |
| `fuera` | Ya facturado fuera de YaQu |
| `noSeCobra` | No se cobra |
| `deshacer` | Deshacer |

## 5 · El repaso

| Clave | Texto |
|---|---|
| `titulo` | Repasa antes de emitir |
| `tituloDespues` | Facturas de las cuotas |
| `queVaAPasar` | Sale una factura por instalación, con fecha de hoy. No se le envía a nadie. Una factura emitida no se puede borrar. |
| `quitar` | Quitar {nombre} |
| `sinIva` | Sin IVA |
| `iva` | IVA |
| `total` | Total |
| `emitirUna` | Emitir 1 factura |
| `emitirVarias` | Emitir {n} facturas |
| `resultado` | Factura |

## 6 · La emisión y su resultado

| Clave | Texto |
|---|---|
| `vaPor` | Emitiendo la {i} de {n} |
| `parar` | Parar |
| `parando` | Se para al acabar esta |
| `enCola` | Sin emitir |
| `emitiendo` | Emitiendo… |
| `mirando` | Mirando si ha salido… |
| `emitida` | Emitida |
| `yaEstaba` | Ya estaba facturada |
| `noEmitida` | No emitida |
| `noConsta` | No consta que haya salido |
| `noConstaAyuda` | Algo falló al emitirla. Si la repites y ya estaba emitida, no se hace otra. |
| `noSeSabe` | No se sabe si ha salido |
| `noSeSabeAyuda` | Algo falló al emitirla. Míralo antes de seguir. |
| `mirar` | Mirar si ha salido |
| `repetir` | Volver a intentarlo |
| `seguirUna` | Emitir la que falta |
| `seguirVarias` | Emitir las {n} que faltan |
| `unaEmitida` | 1 emitida |
| `variasEmitidas` | {n} emitidas |
| `unaNo` | 1 no emitida |
| `variasNo` | {n} no emitidas |
| `unaDuda` | 1 sin saber si ha salido |
| `variasDudas` | {n} sin saber si han salido |
| `pendientes` | {n} sin emitir |
| `salisteAMedias` | Has salido y no se emiten más. Quedan {n} sin emitir. |
| `generico` | No se ha podido emitir. |
| `unaYa` | 1 ya estaba facturada |
| `variasYa` | {n} ya estaban facturadas |
| `salisteEnDuda` | Has salido sin saber si la última factura ha salido. Mira cómo está antes de repetirla. |
| `salisteSinSalir` | Has salido y la última factura no se ha emitido. |
