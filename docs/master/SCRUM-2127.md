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

---

# SCRUM-2127b · Archivar trabajos: la pantalla (S2, 23-dic-2026)

**Medido contra:** `origin/main` = `d752694bd228e7e35a126a4b99bd0e72013cea13` · 2026-12-23T03:41:15Z

**Skill UI:** cargada · **Rama:** `scrum-2127b-archivar-pantalla`, nacida de `7fc378f8d` (la rama de S1, #3787).

A9: sin fallo que generalice — es la pantalla de una función nueva; las dos condiciones de S1 (2 y 4 de arriba) se cierran aquí.

⛔ **En borrador hasta que #3787 esté en `main` y el ALTER aplicado.** Lo marca como listo el orquestador.

## Qué hace

| dónde | qué |
|---|---|
| Lista (`jobsView.js`) | pestaña «Archivados», la última, tras «Todos», que no los incluye. Con todo archivado sigue habiendo puerta |
| «Por cobrar» | suma la lista viva **y** `?archivados=1`. «Para hoy» no los cuenta |
| Ficha (`jobDetailView.js`) | «Archivar» en el «⋯» (solo el jefe), con confirmación; archivado, un aviso con «Desarchivar» |
| Equipo (`teamView.js`) | la lista del miembro trae los archivados: su rótulo dice «Histórico completo» y su número ya los contaba |
| T5 (`borradoTrabajo.ts`) | recupera «Puedes archivarlo.» |

- **Si los archivados no se pueden leer, «Por cobrar» no se pinta.** Una suma a medias se leería como el total.
- **Solo cuenta lo que trae `archivedAt`:** un servidor que no conozca `?archivados=1` contesta la lista viva, y sumarla
  otra vez enseñaría el doble.
- **La lista de Equipo pierde su corte a 50:** ya hacía que la lista y el número contaran distinto.
- Textos: los dos `docs/microcopy/2026-12-23-SCRUM-2127-archivar-*.md`, uno por firmante. Las dos filas de `_sin-consumir-declarados.json`, retiradas.

## Cambios de exigencia declarados

- `scrum2009`, `scrum2010`, `scrum1725` y `guard:lista-trabajos-917` (A.4): la tira de pestañas gana «Archivados» al final.
  Igualdad exacta, como antes. Firma del texto: SCRUM-2006 c.23354 (T6). OK del orquestador al cambio, 23-dic-2026.
- `scrum2007*`: T5 vuelve a ser el texto entero; SCRUM-2007c dejó escrito que la frase volvía cuando archivar existiera.

## Medido

- **Rojo antes:** con las vistas de `7fc378f8d`, 8 de 9 casos de `tests/scrum2127b-archivar-pantalla.test.mjs` caen; el de
  «Por cobrar», con «archivar un trabajo ha cambiado lo que le deben». El noveno vigila un defecto que solo puede traer
  el arreglo (contar dos veces); lo prueba su mutación. **Después:** 9 de 9.
- **Mutación:** 10 de 10 caen (9 de la pantalla y la de T5).
- **Banco local, 390 y 1280, datos de muestra:** «Por cobrar» 5.356,61 € con todo vivo y 5.356,61 € con dos archivados;
  sin sumarlos serían 4.616,61 €. Desborde 0; las seis pestañas enteras, en dos renglones a 390; «Desarchivar» a 44 px.
- **Sin QA en yaqu.app:** la columna no existe en producción.

## Hallazgos previos (regla 37), sin tocar

1. **El tope de 200 de `GET /admin/jobs`** ya estaba en `origin/main` (`take: 200`). Partir en dos listas no lo empeora: son
   200 + 200. Con 200 filas en cualquiera de las dos, «Por cobrar» **no se pinta** (regla de SCRUM-917c): no sale corto,
   desaparece. La lista de Equipo sí se corta en 200 por mitad.
2. **Un trabajo ya archivado con papeles** también recibe T5 si se intenta eliminar: «Puedes archivarlo.», cuando ya lo está.
3. **Gastos:** un gasto ligado a un trabajo archivado conserva su vínculo, con el rótulo de siempre («Vinculación actual
   (trabajo cerrado o sin trabajo abierto)»), que no nombra el archivo.

## Tramo del 23-dic · `main` dentro (S4)

**Medido contra:** `origin/main` = `c94711942564b201699ae56d80118d2a07377e36` · 2026-12-23T14:36:58Z (hora de GitHub), con #3787 dentro.

**Skill UI:** cargada

A9: sin fallo que generalice — chocó una sola función, `resumenDeLaLista`, y se conservan los dos lados.

- **El choque:** SCRUM-2032 había repartido «Por cobrar» en «en facturas» y «aceptado sin facturar». El reparto cuenta ahora también los archivados, igual que el total.
- **La prueba ① se refuerza:** los trabajos llevan facturado, y archivar no cambia ni la cifra ni el reparto.
- **El Inicio no se descuadra:** solo pinta «Para hoy»; quita la cifra de dinero.
- **Hallazgo previo, sin tocar:** la franja del Inicio que habla de trabajos sin cerrar (SCRUM-2026) cuenta solo la lista viva, sin los archivados.
- **Sin QA en yaqu.app.** El servidor ya está en producción; falta la pantalla.

Mutaciones: catálogo → tests/scrum2127b-archivar-pantalla.test.mjs
