# SCRUM-2008 · El técnico asignado puede pasar el trabajo a otro técnico (PILOTO-1)

**Medido contra:** `origin/main` = `07a51f87f2e12de3b769bc6a363cacbda52270fd` · 2026-12-15T16:19:00Z
A9: sin fallo que generalice — la premisa de producción la traía mal la A5 («interruptor APAGADO»), y la corrigió el orquestador con la respuesta del fundador del 11-dic. No es un error de esta tanda, y la A5 es de la S0.

**Fecha:** 15-dic-2026 · **Carril:** S4 · **Gate:** el fundador, tarjeta `go-sql-2008`: «si» a las 16:33:39Z del 15-dic (eventos.log del panel, línea 491; lo relevó el orquestador).

## Tramo ② · el ALTER en producción, por `docs/sql/despliegue/` (SCRUM-2005, fase 2)

Este PR solo lleva `docs/sql/despliegue/0002-tecnicos-pueden-pasar-trabajos.sql`, con una sentencia:

    ALTER TABLE "merchants" ADD COLUMN "tecnicos_pueden_pasar_trabajos" BOOLEAN NOT NULL DEFAULT true;

- **Decisión ①:** D4-B del fundador, SCRUM-2008 c.23359: interruptor del jefe, ENCENDIDO de fábrica.
- **DDL:** sale de `prisma migrate diff` (`preview-migracion.mjs`, en `docs/sql/scrum-2008-tecnicos-pueden-pasar-trabajos.sql`). En staging, el aplicador lo cotejó contra el diff «base → schema.prisma de la rama»: «las 1 pendientes están en el diff, tal cual».
- **Staging:** APLICADO el 15-dic hacia las 16:17Z con `aplicar-sql-aditivo.mjs --base staging --go`. Paso 7: `current_database()=railway`; catálogo=true y uso=true; boolean, NOT NULL, default true; el preview de después da 0.
- **Dev:** `yaqu_dev_javier` es del carril de Javier. Se lo pide el orquestador.
- **Producción:** este fichero. Lo aplica el Pre-deploy de Railway con `SQL_AL_DESPLEGAR=on`. Según el fundador (11-dic 07:32Z, tarjeta `sql-variable`: «Sí, está puesta») está encendido. Desde aquí NO se ha medido.
- **Por qué va en un PR propio:** la A5 dice que ③ nunca va sin ②, y si fichero y código pueden ir juntos está SIN DECIDIR. Además, Prisma selecciona la columna en toda consulta de merchant sin `select`: si el ③ llegara antes que la columna, se rompería toda la app. Por eso el ③ no se empuja hasta CONFIRMAR la columna en producción.
- **Tests:** `tests/scrum2005b-sql-al-desplegar.test.mjs`, 16/16 con el fichero dentro. CONTROL POSITIVO: con el fichero cambiado por un `DROP COLUMN`, 14 pasan y 2 fallan, y el fallo nombra `0002-tecnicos-pueden-pasar-trabajos.sql: FILTRO ESTRICTO`. Así consta que el test lee este directorio.
- **Cómo se confirma en producción sin la llave:** en el log del Pre-deploy salen las líneas `+ 0002-tecnicos-pueden-pasar-trabajos.sql: aplicado` y `✅ 0002-tecnicos-pueden-pasar-trabajos.sql · … · catálogo=true · uso=true`. Si el fundador la pegó antes a mano, sale `= …: ya_estaba`.

# SCRUM-2008b · ③ El técnico asignado pasa el trabajo: ruta, interruptor, hoja y rastro

**Medido contra:** `origin/main` = `b6065c5cd78ecfec0a22a5da5ee14cd9a00bf3b8` · 2026-12-15T17:01:58Z
A9: sin fallo que generalice — el único tropiezo fue de la herramienta: un `` `r `` dentro de comillas dobles de PowerShell metió un CR en `jobsView.js`. Lo cazó mi recuento de bytes antes del commit (scrum942 deja fuera el CR, así que no lo habría visto); la lección vive en el traspaso de S4, no en el producto.
**Skill UI:** cargada
Mutaciones: catálogo → tests/scrum2008-pasar-trabajo.test.mjs

**② en producción, CONFIRMADO:** PR #3718, merge `b6065c5cd78ecfec0a22a5da5ee14cd9a00bf3b8`. Lo confirman las fotos del fundador del Deploy Log del despliegue `e0d7e9fd`, que relevó el orquestador a las 17:05Z del 15-dic:
- «+ 0002-tecnicos-pueden-pasar-trabajos.sql: aplicado»
- «✅ 0002-… · columna merchants.tecnicos_pueden_pasar_trabajos · catálogo=true · uso=true»
- «✅ railway · aplicados 1 · ya estaban 0 · registrados de antes 1»
- `yaqu.app/version` = b6065c5cd, health ok.

**② dev: pendiente de Javier (carril B); push autorizado sin esperar, por decisión del fundador del 15-dic.** En la ventana del orquestador, hacia las 17:15Z, el fundador escribió literal: «no pdoemos ahcerlo nosotros sin depender de javier?». La llave de `yaqu_dev_javier` no es nuestra, por la regla del fundador del 28-jul. Javier tiene la sentencia desde las 16:21Z, y el orquestador le avisa de que su dev necesita el ALTER antes de traer main.

**De paso, por la columna:**
- `docs/sql/deriva-prod.sql`: regenerado con `scripts/generar-sql-deriva.mjs`; pasa de 599 a 600 columnas (scrum461/733).
- `docs/legal/AUDITORIA_CAMINO_EMISION.md`, filas 4 y 8: las dos citas a `schema.prisma` bajan tres líneas, con su nota de «era…». Solo se mueve la coordenada; la afirmación no cambia (scrum525d, vía ①).

**Fecha:** 15-dic-2026 · **Carril:** S4 (también la ruta y los permisos, c.23637) · **Gate:** el ② en las tres bases antes de empujar (A5). Producción la confirma el log del Pre-deploy del #3718, y dev, el carril de Javier.

## Lo decidido, con su localizador

- D4-B del fundador (c.23359): interruptor del jefe, encendido de fábrica. Apagado, solo el jefe reasigna.
- Diseño de S4 (c.23351) y corrección del orquestador (c.23684): solo el ASIGNADO, y solo se cambia A SÍ MISMO. Se puede sin agendar, agendado y en curso. Con parte en borrador, sí. Con SU fichaje en marcha, 409 y T9.
- Firmas de c.23685, del orquestador por delegación: la marca `trabajo_pasado`, la etiqueta y la ayuda del interruptor, y que la opción NO se pinte con el interruptor apagado, en terminado o cerrado, sin ser asignado o sin compañeros.
- T7, T8 y T9 los firmó el fundador (c.23359). Fichas en `docs/microcopy/2026-12-10-SCRUM-2008-pasar-trabajo.md` y `…-2026-12-15-…-interruptor-pasar-trabajos.md`.

## Qué cambia

- `prisma/schema.prisma`: `Merchant.tecnicosPuedenPasarTrabajos Boolean @default(true)`. Su ② está en el tramo de arriba.
- `src/modules/jobs/domain/pasarTrabajo.ts`: la decisión pura (`decidirPaso`, `leerCompanero`).
- `jobs.routes.ts`:
  - `POST /admin/jobs/:id/pasar`: la misma puerta que `GET /:id`. Los asignados se leen DENTRO de la transacción; la columna y la tabla puente se escriben juntas. Después, `trabajo_pasado` (fire-safe).
  - `GET /admin/jobs/companeros`: activos, sin él, solo id y nombre. Va antes de `/:id`.
  - Las dos están declaradas en `TECNICO_ALLOWED`. El PATCH sigue cerrado a `assignedUserIds` (SCRUM-2012).
- `audit.service.ts`: `trabajo_pasado` (APROBADO · SCRUM-2008 comentario 23685).
- `historialDelTrabajo.ts`: lee `{de, a}` como `antes: [de]` y `despues: [a]`.
- `/admin/me`: lleva `tecnicosPuedenPasarTrabajos`. El perfil y el PUT de Ajustes lo leen y lo guardan.
- Pantalla:
  - `pasarTrabajo.js` (nuevo) decide si se pinta y abre la hoja. La API la inyecta quien llama, como en `jobAgendar.js`.
  - En el «⋯» de la lista, el técnico ve «Pasar a otro técnico» en lugar de «Técnicos», y la lista ya no pide `/admin/team` para él (de paso: cierra SCRUM-1738).
  - En la ficha, el botón va bajo «Quién lo ejecuta».
  - El Historial dice T8.
  - Ajustes › Equipo lleva el interruptor.
- Aviso: ninguno nuevo. El compañero lo ve en su lista y en su Inicio porque `GET /admin/jobs` filtra por los tres ejes (J6, regla 28).

## Declarado, no escondido

- Si quien lo pasa es el AUTOR (`operarioId`), lo sigue viendo. Lo devuelve la ruta (`sigueViendolo`).
- Al pasarlo no sale ningún toast de éxito, porque no hay texto firmado para él. La lista se refresca y el trabajo deja de salir; desde la ficha se vuelve a la lista.

## Medido

- `tests/scrum2008-pasar-trabajo.test.mjs` 7/7, con los routers reales de `dist/` y la base doblada.
- Mutaciones del catálogo: 5/5 mueren.
- Vecinos: 171 ficheros con 10 rojos, todos arreglados sin relajar ningún guard:
  - 1227 y 1269: el banco de Ajustes declara la clave nueva.
  - 366: la API se inyecta, como en jobAgendar.
  - 411: fuera los exports sin uso.
  - 412: `okPasar` declarado como MODAL.
  - 860: `select` en `/pasar`.
- Esos 7 ficheros, después: 59/59.
