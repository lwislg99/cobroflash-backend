# SCRUM-2171 — El aviso de la foto que no se abre no habla del ticket donde no hay ticket

**Puesto:** S4 · **Rama:** `scrum-2171-aviso-foto-sin-ticket` · 23-dic-2026
**Skill UI:** cargada
**Medido contra:** `origin/main` = `9cb3cecd399d295c508b2fccf010434ebc7e18a2` · 2026-12-23T18:21:31Z
A9: comprobación → `tests/scrum2171-aviso-de-la-foto-por-uso.test.mjs`
Mutaciones: catálogo → `tests/scrum2171-aviso-de-la-foto-por-uso.test.mjs`

## Lo que cambia

`fotoParaGuardar(file, uso)` (`public/dashboard/js/expensesView.js`) ya recibía para qué es la foto y lanzaba siempre el
aviso del gasto. Ahora la foto de obra lleva el suyo, en los tres motivos por los que se rechaza: no se abre, se abre sin
tamaño o no cabe ni reducida. Texto firmado: `docs/microcopy/2026-12-23-SCRUM-2171-foto-de-obra-que-no-se-abre.md`.

Quién lo enseña, mirado en el código: el parte, el trabajo y el presupuesto (los tres con `'obra'`) enseñan el nuevo; el alta
de gastos y el gasto corto del operario (los dos con `'ticket'`), el de siempre. El albarán usa la misma función pero no
enseña su aviso: dice «No se pudo subir la foto.», y no se ha tocado.

## Aceptación

| aceptación | dónde se ve |
|---|---|
| El parte y el trabajo enseñan el texto nuevo, y los gastos el de siempre, con un test por cada lado | `tests/scrum2171-aviso-de-la-foto-por-uso.test.mjs` (parte y trabajo, en su pantalla; en rojo antes del arreglo) y `tests/scrum1425-foto-pequena-que-no-es-imagen.test.mjs` (el gasto, en su pantalla) |
| Se mira si el presupuesto y el albarán usan el mismo aviso; si lo usan, llevan el texto nuevo | el presupuesto sí: su caso en `tests/scrum2171-aviso-de-la-foto-por-uso.test.mjs`. El albarán no lo enseña: `tests/scrum2045b-albaran-foto-grande.test.mjs` |
| Visto en yaqu.app | NO HECHO → QA de S3 tras el despliegue |
