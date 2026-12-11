# «Abrir factura», la tira del trabajo y «Cambiar lo elegido» · SCRUM-2014 Pieza 2

**Aprobado por el fundador** el 2026-12-11 — SCRUM-2014 comentario 23410.

El comentario transcribe la decisión del panel local (`D:/MILLONARIO/cobroFlash/panel-yaqu/eventos.log`, item
`decision-2014-facturar`, respuesta `opcion-1`, `2026-12-11T07:02:39.280Z`). La tarjeta decía, literal: «Hay 3
textos nuevos sin firmar («Abrir factura», «Del trabajo … · n partes · m gastos», «Cambiar lo elegido»): firmarlos es
elegir esta opción.» Lo escribe aquí la sesión que los aplica (S4), cuando entran en el código.

## Textos aprobados, literales

> Abrir factura

T1 · primaria de la selección «¿Qué entra en la factura?» (`public/dashboard/js/presupuestoDelTrabajo.js`,
`TEXTOS_FACTURA_DEL_TRABAJO.abrir`). Sustituye a R18 «Revisar y emitir» en esta pantalla; R18 sigue siendo el
título del último paso del editor.

> Del trabajo {título} · {n} partes · {m} gastos

T2 · tira dentro de la cabecera del editor de factura (`TEXTOS_FACTURA_DEL_TRABAJO.delTrabajo`). Singular
«1 parte», «1 gasto»; sin gastos se omite su tramo. Cuenta lo ELEGIDO (`parteIds`/`gastoIds`), no las líneas.

> Cambiar lo elegido

T3 · botón de la tira (`TEXTOS_FACTURA_DEL_TRABAJO.cambiar`): vuelve a la selección; tras R21, la vuelve a cargar.

Se retiran de esta pantalla con la revisión de solo lectura: R18 (como primaria) y R19 («¿Emitir la factura de
este trabajo? Una factura emitida no se puede cambiar.»), que ya no se pinta en ningún sitio.
