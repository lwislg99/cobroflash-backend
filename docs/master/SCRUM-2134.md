# SCRUM-2134 — El aviso «ya facturado» resta la rectificativa de una factura de albarán

**Puesto:** S1 · **Rama:** `scrum-2134-aviso-resta-la-rectificativa` · 23-dic-2026
**Medido contra:** `origin/main` = `8d144732eb462ceca2de6dfb582d52f26e20385e` · 2026-12-23T15:36:51Z
A9: sin fallo que generalice — era un límite declarado en `docs/master/SCRUM-2086.md`, «Queda fuera».
Mutaciones: catálogo → `tests/scrum2086-aviso-ya-facturado-por-trabajo.test.mjs`

## Qué pasaba

Medido con la ruta de verdad y la base doblada: una recapitulativa de 242 € en dos trabajos, rectificada entera, seguía
diciendo «ya tiene 121 € facturados» en cada uno. La rectificativa de una factura con presupuesto sí se restaba, porque
copia su `quoteId`; la de una factura de albarán solo la une `rectifiesId`, y nadie la buscaba.

## Qué cambia

Solo la ruta que lee la pantalla, `GET /admin/jobs/:id/facturable`. Suma la rectificativa, que ya es negativa, con la parte
de este trabajo según el reparto al céntimo de `facturasDeAlbaran.ts`. No resta si la original está anulada (no se contó) ni
si la anulada es la rectificativa. `facturableDelTrabajo()`, que corre al emitir, no se toca (regla 40). Es solo lectura.

El caso de SCRUM-2086 «la rectificativa, que el aviso no cuenta, tampoco resta» fijaba el 121 de antes: lo sustituyen los
casos de este ticket, en el mismo fichero.

## Aceptación

| aceptación | dónde se ve |
|---|---|
| Medido primero qué dice hoy el aviso | arriba, y los tres casos en rojo con el código de `main` |
| El aviso cuenta el neto, con los céntimos cuadrados | `tests/scrum2086-aviso-ya-facturado-por-trabajo.test.mjs`, casos «SCRUM-2134» |
| Sin tocar el camino de emisión | el último caso de ese fichero, que vigila la frontera, sigue en verde |
| Visto en yaqu.app | NO HECHO → en +qa no se emiten facturas |

## Queda fuera

- Rectificada entera, el aviso dice «0,00 €» y sigue saliendo: el número de facturas (`n`) no cambia y la pantalla lo pinta
  si es mayor que 0. Con una factura de presupuesto ya pasaba igual.
- Leído en el código, no ejecutado: la rectificativa de la factura de un PARTE o de un GASTO tampoco se resta. Tiene la
  misma causa (sin presupuesto, solo `rectifiesId`), y no es de albarán.

# SCRUM-2134b · La pantalla: rectificado entero, no hay aviso

**Medido contra:** `origin/main` = `92b048b82dc54a2872c154040e789ba49e520308` · 2026-12-23T20:35:29Z

**Skill UI:** cargada

A9: comprobación → `tests/scrum624-cuantos-sitios-calculan-dinero.test.mjs`

En la pantalla de presupuesto y factura del trabajo (`public/dashboard/js/presupuestoDelTrabajo.js`), si lo facturado queda en
0,00 € el aviso «ya facturado» no sale. Se mira redondeado al céntimo: con 0,01 € sigue saliendo, y si el importe no llega, también. Ni
un texto cambia. No toca el servidor ni las rutas que emiten.

| aceptación | dónde se ve |
|---|---|
| Rectificado entero, sin aviso; con algo facturado, sí | `tests/scrum1980-presupuesto-del-trabajo-front.test.mjs`, caso SCRUM-2134b, en rojo antes del arreglo |
| Visto en yaqu.app | NO HECHO → en +qa no se emiten facturas |

La primera versión redondeaba en céntimos a mano y el CI la paró: mezclaba dos formas de redondear en un fichero. Ahora usa
`r2`, la que ya tenía. 400.024 importes comparados, con medio céntimo por arriba y por abajo y con importes que faltan: 0
cambian de resultado.

Mutaciones: catálogo → `tests/scrum1980-presupuesto-del-trabajo-front.test.mjs`

**GO del fundador** para subir `cb505c231`: «sube el 2134», escrito en la ventana del orquestador (transcripción
`ed676fd1-feb4-4658-bda2-01f4bf9fb3fc.jsonl`, uuid `7e3baae7-89c7-4f51-9bc2-83f31a1b08bf`, 2026-12-23T21:01:47.496Z,
origen humano), leído en su origen por S2.
