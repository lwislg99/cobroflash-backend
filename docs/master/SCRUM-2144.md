# SCRUM-2144 — El globo «Presupuestos» del administrador no cuenta los enviados archivados

**Puesto:** S1 · **Rama:** `scrum-2144-globo-presupuestos-del-admin` (lleva dentro la de SCRUM-2140) · 23-dic-2026
**Medido contra:** `origin/main` = `a8afe059341b3e67a709f8ce6850fb964b79b311` · 2026-12-23T10:53:20Z (cabecera `Date:` de `gh api -i zen`)
A9: comprobación → `tests/scrum2140-globo-de-presupuestos-por-rol.test.mjs`
Mutaciones: catálogo → `tests/scrum2140-globo-de-presupuestos-por-rol.test.mjs`

Decisión del orquestador en el ticket, con la delegación de SCRUM-1656 c.21978: la misma regla de SCRUM-2138 y
SCRUM-2140. El globo cuenta lo que enseña la lista que abre, también para el administrador.

## Lo que cambia

`GET /admin/metrics/home` deja fuera los enviados archivados. Esa consulta alimenta tres cifras del Inicio, y cambian las
tres. Lo decidió el orquestador el 23-dic (opción A), porque «Ver presupuestos» abre esa misma lista:

1. el globo «Presupuestos» del menú;
2. la tarjeta «Presupuestos sin respuesta»;
3. «Tienes en juego»: el importe «esperando el sí» y su recuento, y con ellos el total. Son euros que se enseñan: no se
   toca ningún cobro ni ninguna factura.

Motivo: archivar es que el profesional lo da por cerrado. Si lo desarchiva, vuelve a contar. Si el cliente lo acepta,
vuelve a la lista (SCRUM-1273 c.19605) pero ya no cuenta aquí: aceptado, no espera respuesta.

El control de SCRUM-2140 fijaba 7 para el administrador, «el archivado incluido». Pasa a 6 por esta decisión. Las otras
dos cifras de ese control, facturas y solicitudes, no cambian.

## Aceptación

| aceptación | dónde se ve |
|---|---|
| Un test que cae con el código de hoy y pasa con el arreglo, con su mutación | `tests/scrum2140-…test.mjs`, caso «SCRUM-2144 · 🔴»: antes, el globo decía 7 y su lista enseñaba 6 |
| Control: el globo del Técnico no cambia, ni ningún otro globo del administrador | los tres casos del Técnico y el de control, en el mismo fichero |
| Medido en yaqu.app (+qa) con el administrador, antes y después | NO HECHO → el orquestador, cuando esté desplegado |

El caso del archivado que se acepta está probado aquí con la fila ya cambiada. Que la decisión del cliente lo desarchiva lo
prueba `tests/scrum1273-decidir-desarchiva.test.mjs`.
