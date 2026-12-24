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
