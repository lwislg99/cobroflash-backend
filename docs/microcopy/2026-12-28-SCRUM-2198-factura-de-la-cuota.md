# La factura de una cuota de mantenimiento

**Estado:** PROPUESTA. Pendiente de firma del orquestador, con el número de su comentario en SCRUM-2198.

## 1 · Lo que dice cada línea de la factura

Lo pone el servidor en `conceptoConPeriodo` (`src/modules/maintenance/domain/periodosDeCuota.ts`). Es lo único de esta ficha que ya está en el código, y lo
lee el cliente en su factura. Va del mismo día al mismo día. Está apagado: solo sale con el interruptor de mantenimientos encendido.

> {concepto}, periodo del {dd/mm/aaaa} al {dd/mm/aaaa}

Por ejemplo: «Conexión con la central, periodo del 01/07/2026 al 01/07/2027».

## 2 · Frases para la pantalla que venga después

Aún no hay pantalla: el servidor contesta con un código y ningún texto. Van en tabla y no como cita porque ningún código las pinta todavía.

| Código | Frase propuesta |
|---|---|
| `sin_cuota` | Esta instalación no tiene cuota. |
| `falta_primer_dia` | Falta decir desde cuándo se cobra. Sin esa fecha no se puede facturar. |
| `cuota_cambiada` | La cuota ha cambiado mientras la mirabas y no se ha hecho ninguna factura. Míralo como está ahora. |
| `periodo_ya_facturado` | Este periodo ya está facturado, en la factura {número}. |
| `periodo_no_facturable` · `aun_no` | Este periodo todavía no toca. Se podrá facturar desde el {fecha}. |
| `periodo_no_facturable` · `esperando_revision` | Falta hacer la revisión de este periodo. |
| `periodo_no_facturable` · `sin_plan_de_revision` | Esta cuota se factura después de la revisión, y la instalación no tiene ninguna programada. |
| `periodo_no_facturable` · `baja` | Este periodo empieza después de la baja. |
| `periodo_no_facturable` · `fuera_de_yaqu` | Este periodo está marcado como facturado fuera de YaQu. |
| `periodo_no_facturable` · `no_se_cobra` | Este periodo está marcado como que no se cobra. |
| `fee_start_before_billed` | Ya hay periodos facturados. Lo nuevo puede empezar desde el {fecha}. |
| `instalacion_con_facturas` | Esta instalación tiene cuotas facturadas y no se puede borrar. Si ya no se cobra, pon hasta cuándo. |
| `factura_sin_lineas` | La cuota suma cero: no hay nada que facturar. |

`facturacion_no_disponible`, `sii_declarado`, `sii_no_consta`, `tipo_iva_no_emitible`, `causa_linea_no_emitible` y `serie_ocupada` son los de las demás facturas.
