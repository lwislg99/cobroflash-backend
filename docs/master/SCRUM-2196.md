## SCRUM-2196 — Los PDF aguantan una imagen que no se puede leer

**Medido contra:** `origin/main` = `3779b49c931b9e02ceae238ed5486e1e441c3bfd` · 2026-12-24T08:36:53Z (hora de GitHub).

A9: sin fallo que generalice — los sitios que pintaban la imagen confiaban en su `try`; ahora preguntan antes a una sola función.

Mutaciones: catálogo → `tests/scrum2196-pdf-aguanta-imagen-ilegible.test.mjs`

| aceptación | dónde se ve |
|---|---|
| El PDF sale sin la imagen que no se puede leer: presupuesto, albarán y parte (logo, firma y foto) | casos ① |
| Una imagen sana sigue saliendo | casos ② |
| La firma y el logo que no se pueden leer se rechazan al entrar, con los textos de siempre | casos ③. En el parte y el albarán, lo que ni siquiera es una imagen sigue entrando como hoy, y el papel sale sin trazo |
| El generador de la factura no se toca | `tests/scrum723-guard-contra-su-base.test.mjs` |

La comprobación vive en `src/core/imagenes/imagenLegible.ts`. No hay textos nuevos ni dependencias.

**No hecho:** verlo en yaqu.app.

# SCRUM-2196b — El PDF de la factura también aguanta un logo que no se puede leer

**Medido contra:** `origin/main` = `3a53d0bf0759fa20dd4c31d32a105387f10bcacc` · 2026-12-24T12:41:59Z

A9: comprobación → `tests/scrum2196-pdf-aguanta-imagen-ilegible.test.mjs`

Mutaciones: catálogo → `tests/scrum2196-pdf-aguanta-imagen-ilegible.test.mjs`

**Permiso de Luis** (24-dic-2026, 12:32:24Z, uuid 6fc5dcb1-0ccd-4787-a053-3c84012cffc2; SCRUM-2196 c.24899): «sí, protege también el logo en el PDF de la factura y pon al día las dos pruebas que lo vigilan»

El cambio es una línea en `generateInvoicePdf`: el logo se comprueba antes de pintarlo, como ya se hace en el presupuesto, el albarán y el parte.

| aceptación | dónde se ve |
|---|---|
| La factura sale sin el logo que no se puede leer | caso «① factura · logo» |
| Con logo sano o sin logo, el PDF es el mismo que antes | medido una vez en local, con la fecha fija y datos inventados: factura, rectificativa y justificante, con 6 logos sanos y sin logo: 21 PDF de 21 idénticos byte a byte |
| Las dos pruebas que vigilan la factura, al día sin aflojarlas | `tests/_cambios-autorizados-de-la-factura.mjs`: una entrada más, con sus huellas. Un byte de más vuelve a tumbarlas |

**No hecho:** verlo en yaqu.app.

# SCRUM-2196d — En el parte y en el albarán sólo entra como firma una imagen

**Medido contra:** `origin/main` = `e3571ee53dc462a8708f5fd691d2c2fb9616c9c8` · 2026-12-24T17:51:46Z

A9: comprobación → `tests/scrum2196d-firma-que-no-es-imagen.test.mjs`

Mutaciones: catálogo → `tests/scrum2196d-firma-que-no-es-imagen.test.mjs`

`firmaAdmisible` pasa a pedir lo mismo que el logo y las fotos: una imagen que se puede leer (`imagenLegible`). Las cuatro rutas ya
preguntaban antes de guardar, así que no cambian: contestan `400 firma_invalida` con sus mensajes de siempre. Sin textos nuevos.

**Qué hace la cola del móvil con esa respuesta (leído y probado).** `400:firma_invalida` está en su lista de rechazos definitivos: deja
constancia, saca la firma de la cola y el documento dice que hay que firmar otra vez. No la reintenta sin fin ni la da por subida. Si no
puede dejar constancia, la firma no sale. Una firma del recuadro no llega ahí: 54 lienzos de Chromium de 54 se admiten.

| aceptación | dónde se ve |
|---|---|
| Lo que no es una imagen no entra, y no se guarda nada, en las cuatro rutas | `tests/scrum2196d-firma-que-no-es-imagen.test.mjs`, cuatro primeros casos |
| Una firma sana entra igual, también después de un rechazo | la misma prueba, casos 5 y 6 |
| La cola la da por definitiva | la misma prueba, último caso |
| Las firmas ya guardadas no se tocan | el cambio está sólo en la entrada; los PDF no cambian |

**Permiso.** Luis, en la ventana del orquestador, 2026-12-26T17:59:53Z (uuid 939e37e9-04bd-46d7-b9a2-0efc4a1405a0): «sí, que solo
entre como firma una imagen de verdad, y cambia esa prueba». La prueba es
`tests/scrum2196-pdf-aguanta-imagen-ilegible.test.mjs`: una línea pasa de `true` a `false`, con el mensaje «lo que no es una imagen
tampoco entra». Nada más de ella cambia.

**Pruebas que firmaban con un texto.** Ocho ficheros y un banco usaban como firma algo que no es una imagen. Ahora usan
`firmaDePrueba`, que sí lo es. Cambia sólo el dato de entrada: ninguna afirmación.

**No hecho:** verlo en yaqu.app.
