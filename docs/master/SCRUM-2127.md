# SCRUM-2127 · Archivar trabajos: el servidor (S1, 23-dic-2026)

**Medido contra:** `origin/main` = `d752694bd228e7e35a126a4b99bd0e72013cea13` · 2026-12-23T02:39:32Z

A9: sin fallo que generalice — es una función nueva con decisión previa, no el arreglo de un defecto.

**Decisión:** D3-A del fundador (tarjeta `decisiones-1-11`, «todo-a», 2026-12-10T18:06:21Z; transcrita en
SCRUM-2006 c.23354). Se borra de verdad solo el trabajo vacío (SCRUM-2007); el que tiene papeles se archiva.
Diseño: SCRUM-2007 c.23350.

⛔ **El PR no se mezcla hasta que la columna exista en producción**, y eso pide el GO escrito del fundador.

## Qué hace

`Job.archivedAt` (NULL = no archivado). Es una fecha y no un estado: la Parte L no se toca.

| | |
|---|---|
| `POST /admin/jobs/:id/archivar` | solo el jefe · 200 `{ id, archivedAt }` · en cualquier estado y con papeles |
| `POST /admin/jobs/:id/desarchivar` | solo el jefe · 200 `{ id, archivedAt: null }` |
| `GET /admin/jobs` | **sin** archivados (de ahí sale también «Para hoy») |
| `GET /admin/jobs?archivados=1` | **solo** los archivados, con el mismo recorte por rol |
| lista y ficha | cada trabajo trae `archivedAt` |

Se escribe la fecha y nada más: ni estado, ni cita, ni dinero, ni documentos (regla 29). Repetir no mueve la
fecha ni duplica el rastro. El rastro (`trabajo_archivado`, `trabajo_desarchivado`) va dentro de la transacción;
`trabajo_desarchivado` está firmado como clave interna en SCRUM-1656 c.23922.

## Esquema (A5)

SQL en `docs/sql/scrum-2127-archivar-trabajos.sql`, salido de `preview-migracion.mjs` (aditivo, 38 tablas de control).

| base | estado el 23-dic-2026 |
|---|---|
| dev | SIN APLICAR: es del carril de Javier (A5); se le pide por el orquestador |
| staging | SIN APLICAR: la herramienta no encuentra `DATABASE_URL_STAGING` en esta máquina |
| producción | SIN APLICAR: STOP hasta el GO escrito del fundador |

🔴 El SQL **no** está en `docs/sql/despliegue/` a propósito: con `SQL_AL_DESPLEGAR` en ON (`docs/master/SCRUM-2063.md`),
mezclar un fichero allí es aplicarlo a producción.

## Medido

- **Rojo antes:** la mitad determinista no arrancaba, porque el módulo no existía. **Después:** 6 de 6.
- **Mutación:** 5 de 5 caen (el comercio al archivar y al desarchivar, el filtro de la lista y el rol en las dos rutas).
- **El viaje con factura de verdad** (borrar → 409, archivar → 200, factura y presupuesto idénticos) está en
  `tests/scrum2127-archivar-trabajo.test.mjs` y pide `LIBRO_PG_URL`: **no se ha corrido en local**, lo corre el CI.
  Es también lo único que ata el filtro a la ruta de la lista.

## Resto (A18)

1. **Pantalla, S2:** pestaña «Archivados», botones y avisos. T6 («Archivar» · «Archivados» · «Desarchivar») está firmado
   en SCRUM-2006 c.23354; la confirmación, los avisos y la lista vacía están sin firmar. Al conectarla, S2 retira las dos
   filas de `scripts/_sin-consumir-declarados.json`.
2. 🔴 **CONDICIÓN PARA S2 · «Por cobrar» lo suma la pantalla con la lista** (`resumenDeLaLista`, `jobsView.js`, y el Inicio). Para que no baje
   al archivar tiene que sumar también `?archivados=1`. Mientras no haya botón no hay archivados y no cambia nada.
3. **T5 no recupera aquí «Puedes archivarlo.»:** vuelve con la pantalla, cuando haya dónde pulsar.
4. **Equipo:** el recuento de trabajos por persona (`teamOverview.service.ts`) sigue contando los archivados y su lista no.
   Sin decidir; no se toca.
5. **Un trabajo vacío también se deja archivar.** La decisión no lo prohíbe, y negarlo pediría un texto nuevo.
