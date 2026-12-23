# SCRUM-2032 · «Por cobrar»: cada pantalla dice de qué está hecha su cifra (S4, 23-dic-2026)

**Medido contra:** `origin/main` = `30f91edb6ad1fa1abcb32a500f0376ed46818565` · 2026-12-23T07:56:26Z
**Skill UI:** cargada
A9: comprobación → `tests/scrum2032-de-que-esta-hecho-por-cobrar.test.mjs`
Mutaciones: catálogo → `tests/scrum2032-de-que-esta-hecho-por-cobrar.test.mjs`

## El defecto

«Por cobrar» valía 18,15 € en el Inicio y 1.574,21 € en Trabajos (+qa/46, 23-dic, c.24055). Las dos son correctas: el Inicio cuenta facturas pendientes y Trabajos suma además lo aceptado sin facturar. Con el mismo nombre, no se sabía cuál creer.

## Qué hay ahora (opción A, c.24058 y c.24060)

| pantalla | antes | ahora |
|---|---|---|
| Trabajos, pie de «Por cobrar» | en 7 trabajos sin cerrar · 10 sin importe de referencia, no entran | 18,15 € en facturas · 1.556,06 € aceptado sin facturar · 10 trabajos sin importe |
| Inicio, «Tienes en juego» | 18,15 € por cobrar (6 facturas) | 18,15 € en facturas por cobrar (6) |

- **Los totales no cambian.** De cada trabajo sin cerrar, «en facturas» es lo facturado menos lo cobrado, sin bajar de 0 ni pasar de lo que falta. «Aceptado sin facturar» sale por resta del total pintado, en céntimos: las dos partes suman siempre ese total.
- `GET /admin/jobs` y la ficha mandan un campo más, `totalFacturado`: el valor que ya se calculaba para el importe de referencia. Sin consulta ni esquema nuevos. Al operario le llega vacío (`trabajoParaElRol`).
- La parte que vale cero no se pinta. Si no llega `totalFacturado`, el importe sale y el reparto se calla.

## Rojo, pruebas y mutaciones

- Rojo con el código de antes: 9 de 9 casos. Después: 9 de 9 en verde. Uno compara el total con una suma aparte en céntimos enteros, sobre 400 listas.
- Las 6 mutaciones declaradas, una a una: cae el caso que nombra cada una.
- Navegador, antes y después, a 390 y 1280: el pie queda dentro de su caja y no hay scroll horizontal, también con importes de 9.876.543,21 € y 150 trabajos sin importe. A 390 la tarjeta de Trabajos pasa de 115 a 131 px de alto. Capturas en `docs/master/evidencias/SCRUM-2032/`.

## Pruebas que cambian de exigencia, con el OK del orquestador (23-dic)

Cambia el texto firmado (c.24058 y c.24060), no lo que se exige:

1. `scripts/guard-lista-trabajos-917.mjs`, A.2: el pie nuevo, por igualdad exacta. Las dos partes esperadas se calculan para que sumen el total.
2. `tests/scrum428-terminado-sin-cobrar.test.mjs`, «la cifra y su SALVEDAD viajan juntas»: la salvedad es «{n} trabajos sin importe» / «1 trabajo sin importe», y cada parte del reparto sigue condicionada.
3. `tests/scrum514-aprobado-y-aplicado.test.mjs`: las dos citas de SCRUM-917 pasan a la nueva. En las fichas de 917 el texto viejo se conserva, marcado como sustituido.

## Lo que no está hecho

- La opción C (que el Inicio sume lo aceptado sin facturar) no se construye: la decide el fundador.
- Falta comprobarlo en yaqu.app con +qa después del despliegue.
