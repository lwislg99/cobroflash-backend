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
