# SCRUM-2162 — El aviso «ya facturado» resta la rectificativa de la factura de un parte o de un gasto

**Puesto:** S1 · **Rama:** `scrum-2162-aviso-resta-partes-y-gastos`, encima de la de SCRUM-2134 · 23-dic-2026
**Medido contra:** `origin/main` = `90400b0568cf3db390039fd3dfb9204860096a3c` · 2026-12-23T16:41:09Z
A9: comprobación → `tests/scrum2086-aviso-ya-facturado-por-trabajo.test.mjs`
Mutaciones: catálogo → `tests/scrum2086-aviso-ya-facturado-por-trabajo.test.mjs`

## Qué pasaba

Reproducido con la ruta de verdad y la base doblada: una factura de 121 € salida de un parte, rectificada entera, seguía
diciendo «ya tiene 121 € facturados»; una de 60,50 € salida de un gasto, igual. La causa es la de SCRUM-2134: esas facturas
no llevan presupuesto, y a su rectificativa solo la une `rectifiesId`.

## Qué cambia

Solo la ruta que lee la pantalla, `GET /admin/jobs/:id/facturable`. Suma la rectificativa, que ya es negativa, con el lector
que ya usa la ficha del trabajo (`facturasPorSuDocumento.ts`). Va entera: esas facturas son de un solo trabajo. Cada una se
resta una vez, aunque llegue por varios partes, por un gasto, por su albarán o por su presupuesto. `facturableDelTrabajo()`,
que corre al emitir, no se toca (regla 40). Es solo lectura.

## Lo que me salió mal, y dónde queda

Mis dos primeras pruebas del gasto salieron verdes sin el arreglo. El aviso daba 0 € porque el gasto ni se leía: su servicio
se había quedado con la base doblada del primer test. Lo delató el caso mixto, que daba 121 y no 181,50. Ahora el banco
inyecta también ese servicio, y los casos de «queda en 0» exigen `n: 1`, que solo se cumple si la factura se ha contado.

## Aceptación

| aceptación | dónde se ve |
|---|---|
| Primero, una prueba en rojo para cada caso (parte y gasto) | los casos «SCRUM-2162» 🔴: daban 121, 60,5, 181,5 y 60,5 con el código de antes |
| Rectificada entera no cuenta nada; en parte, dice lo que queda | los mismos casos, con céntimos |
| Una factura anulada o de otro negocio no descuenta nada | los casos «ANULADA» y «regla 2» |
| `facturableDelTrabajo()` no se toca | el diff, y el último caso del fichero, que vigila la frontera |
| Visto en yaqu.app | NO HECHO → en +qa no se emiten facturas |

## Queda fuera

- Como en SCRUM-2134: rectificada entera, el importe es 0,00 € pero el número de facturas (`n`) no baja, y la pantalla pinta
  el aviso si es mayor que 0.
- Leído en el código, no ejecutado: `facturableDelTrabajo()` lee como mucho 200 gastos. Con más, la rectificativa de la factura
  de uno que no leyó se restaría sin haberse sumado.
