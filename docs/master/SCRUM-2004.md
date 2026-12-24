# SCRUM-2004 · Vigilantes de la página de consultoría

## SCRUM-2004b · «YaQu ERP» recibe el toque en 44 px o más · rama `scrum-2004b-toque-yaqu-erp`

**Medido contra:** `origin/main` = `6eb2e05e91960d6db7714f80c53b55693961e0af` · 2026-12-24T04:16:00Z

Versión: 5.0

A9: sin fallo que generalice — el alto de un enlace en línea es su letra más su relleno, y la letra encoge con el ancho; lo vigila ahora una prueba que mide el toque en navegador

**Skill UI:** cargada (`yaqu-premium-ui`).

**Superficie pública:** commit LOCAL, sin empujar. Lo sube Luis.

### Qué cambia

`public/consultoria/consultoria.css`, `.erp-nombre`: `padding-block` de 4 a 5 px. Ni texto, ni color, ni letra. El anillo de foco del teclado, que rodea la caja, queda 1 px más alto por arriba y por abajo.

| ancho | toque antes | toque después | alto del titular |
|---|---|---|---|
| 360 | 43,7 | 45,7 | 97,9, igual |
| 390 | 43,8 | 45,8 | 97,9, igual |
| 1440 | 77,5 | 79,5 | 195,8, igual |

Las capturas de antes y después (900 px de alto, enlace centrado, sin movimiento) son el mismo fichero byte a byte a los tres anchos.

### Aceptación → dónde se ve

| aceptación | dónde se ve |
|---|---|
| 44 px o más a 360, 390 y 1440 | `tests/scrum2004b-toque-yaqu-erp.test.mjs`, caso b): rojo con el CSS de `main` (43,7 y 43,8), verde con el cambio |
| sin cambiar texto ni aspecto | mismo fichero, caso c), y las capturas |
| servido en yaqu.app | NO HECHO → lo sube Luis |
