# SCRUM-2006 · 1.11 Pedidos del piloto 3: diseño de Trabajos (2007 eliminar · 2008 reasignar · 2009 pantalla · 2010 estados) (S4)

**Medido contra:** `origin/main` = `b0cb7aecb0406dccf0b0b409675b6de5db4ccbf4` · 2026-12-10T17:45:48Z

Medición en pantalla: yaqu.app, cuenta QA (merchant 46), a la hora de `medida.json` (`cuando`).

Versión: 1.11 Pedidos del piloto 3 (SCRUM-2006)

**Skill UI:** no cargada · fase de DISEÑO: no se toca `public/` ni `src/`; las maquetas viven en una página local fuera del producto (`D:\MILLONARIO\cobroFlash\v1-11-propuesta\index.html`) y usan los tokens de `public/tokens.css` leídos a mano.

A9: sin fallo que generalice — fase de diseño, sólo docs y una sonda de lectura.

Límite que se declara: la sonda abrió la ficha de cada estado desde la PRIMERA fila de su pestaña. Los ids de `FICHAS` no casaron con el DOM de la fila, y la fila no lleva `data-id`. Lo dice `medida.json` (`como: primera-de-la-pestana`), y el estado de cada ficha se comprobó por su píldora.

Puesto S4, encargo del orquestador (10-dic, orden del fundador en el panel a las 17:39Z: «pon a las sesiones paradas a trabajar en las versiones que estamos para cerrarlas»). Rama `scrum-2006-diseno-piloto3`. **No se construye nada:** esto es auditoría y diseño. Lo que se construye espera a las decisiones D1-D6 del fundador.

## Lo entregado

- **Página de propuesta** (local, con las fotos): `D:\MILLONARIO\cobroFlash\v1-11-propuesta\index.html`. Lleva las decisiones D1-D6 en llano, la auditoría con fotos, tres maquetas (la lista por defecto a 390/1280, eliminar/archivar y el técnico que pasa el trabajo) y los textos T1-T9 para firmar.
- **Instrumento** (en git): `docs/master/evidencias/SCRUM-2006/auditoria-trabajos.mjs`. Sonda Playwright de SÓLO LECTURA: aborta todo lo que no sea GET (2 cortadas en la pasada) y bloquea los service workers. Mide la lista por defecto, cada pestaña y la ficha de cada estado, a 390 y 1280.
- **Medida y fotos** (fuera de git, 24 PNG + `medida.json`): `D:\MILLONARIO\cobroFlash\v1-11-propuesta\fotos\`.
- **Defecto de paso, registrado y SIN arreglar** (no es de este carril): `docs/BUGS.md`, «SCRUM-2008 (hallazgo) · el candado de asignar no mira `assignedUserIds`».

## ③+④ · Auditoría (SCRUM-2009, SCRUM-2010)

Censo de `GET /admin/jobs` en la cuenta QA: **18 trabajos**. Son 8 sin agendar, 2 agendados, 3 en curso, 3 terminados y 2 cerrados. Por defecto «Todos» pinta 16 filas, con los 2 cerrados plegados tras «Ver 2 cerrados».

| | 390 px | 1280 px |
|---|---|---|
| alto de la página | 5.062 px | 1.648 px |
| y de la primera fila | 624 | 469 |
| filas enteras sin scroll | **0 de 16** | 4 de 16 |
| alto de una fila | 210-385 px | 61-68 px |
| errores de página | 0 | 0 |

Lo que confunde o falla, medido:
1. «Todos» mezcla los terminados con lo pendiente, y en el móvil no se ve ningún trabajo entero sin bajar.
2. «Para hoy · 3 trabajos» son los 3 en curso desde el 11, 16 y 23-nov: `grupoDeTrabajo` (`jobsView.js:394`) los cuenta sin mirar la fecha. Los 2 agendados tienen la cita en el pasado (18 y 23-nov) y nada lo dice. En la ficha sale «Cita: mié 18 nov».
3. La fila propone «Abrir parte» en sin agendar, agendado y en curso, y la ficha propone otra cosa: «Agendar» en el sin agendar y ningún CTA en el agendado (`medida.json`, `fichas.*.cabecera`).
4. Si no hay título propio, la fila se llama como el cliente: 4 filas «Cliente de pruebas QA» y 2 «QA 1198…».
5. A 390, las pestañas «Terminado» y «Cerrado» se salen de la pantalla por la derecha.
6. La caja «Técnico [ ]» vacía (ya apuntada en SCRUM-1725 c.22098 para 1762) y el «Trabajos» repetido a 1280.

Estados: **ningún cambio de máster propuesto**. La FSM (`job.service.ts:29-35`, Parte L línea 412) no es lo que confunde: confunde cómo se enseña. La propuesta es la pestaña «Por hacer» por defecto (sin agendar + agendado + en curso), la marca «Cita pasada», «Para hoy» solo con lo de hoy, una fila compacta en el móvil y que la lista y la ficha propongan lo mismo (canon de SCRUM-831).

Límite declarado: la cuenta QA tiene solo 3 terminados. El «chorro» de terminados del piloto no se ha visto, porque los datos del merchant 47 no se abren.

## ① · Eliminar (SCRUM-2007): respuestas leídas en el código

- Hoy no se puede: `jobs.routes.ts` no tiene `DELETE /:id`.
- Lo que cuelga de un Job (`schema.prisma`): `Quote.jobId`/`Job.quoteId` (sin FK), `ParteTrabajo.jobId` y de ahí `ParteTramo` (los fichajes), `Albaran.jobId`, `Expense.jobId`, `JobAssignee` (FK con cascada) y `Attachment entityType:'job'`. Las facturas cuelgan por `Invoice.quoteId`, `Albaran.invoiceId` y `ParteTrabajo.invoiceId`.
- Precedente que se espeja: `quotes/domain/borradoPresupuesto.ts` (SCRUM-1897, con cerrojo `FOR UPDATE`, recuento después y 409 con código) y `quotes/domain/archivado.ts` (SCRUM-1273/1917, `archivedAt`).
- Propuesta (D3-A): borrado real solo de un trabajo VACÍO, es decir, sin presupuesto, partes, albaranes ni cobro. Fotos y asignados se van con él y los gastos se desvinculan. Lo demás se archiva con `Job.archivedAt`. Sólo el admin. La factura no se toca nunca (regla 29).
- **Esquema (A5):** sólo el archivado: `ALTER TABLE "jobs" ADD COLUMN "archived_at" TIMESTAMP(3);` más el índice `(merchant_id, archived_at)`. Es una PROPUESTA; el DDL definitivo sale de `scripts/preview-migracion.mjs` y lo aplica el colaborador en las tres bases.
- **STOP:** ninguno si se construye así. Sería STOP cualquier cascada que borre o desvincule albaranes, partes firmados o facturas.
- Rastro: `trabajo_eliminado` y `trabajo_archivado` en la unión `AuditAction` (`audit.service.ts:30`). Es código, no esquema.

## ② · Reasignar (SCRUM-2008): respuestas leídas en el código

- Hoy asignar es solo del admin **en teoría**: `ADMIN_ONLY_JOB_FIELDS` (`roleCapabilities.ts:94`). **En la práctica, el gate no mira `assignedUserIds`** (`roleCapabilities.ts:103-112`) y el PATCH lo acepta (`jobs.routes.ts:1353`). La pantalla manda siempre esa forma (`jobsView.js:704`, `:1008`; `jobAsignados.js:202`). Ningún test lo cubre: `scrum164-gate-por-campo` sólo prueba el escalar. Es MI LECTURA del código, sin probar en producción, porque probarlo exige escribir como técnico. Va a BUGS.md para S1, con rojo-primero.
- «Es suyo» tiene tres ejes (`asignacionDeTrabajo.ts:130-163`). Quien pasa un trabajo y es su autor (`operarioId`) lo sigue viendo. Se declara, no se esconde.
- Hoy no existe ningún aviso de asignación (ni WhatsApp, ni correo, ni campana).
- Propuesta (D4-A, D5-A): ruta propia `POST /admin/jobs/:id/pasar {a}`, en la que el asignado se cambia a sí mismo por un compañero. Se puede en sin agendar, agendado y en curso. Con su fichaje en marcha da 409. Rastro `trabajo_pasado` en AuditLog. El técnico elige de una lista estrecha de compañeros (id y nombre), porque `GET /admin/team` es solo del dueño. En el «⋯» del técnico, «Pasar a otro técnico» sustituye a «Técnicos», y eso cierra de paso SCRUM-1738.
- **Esquema:** ninguno con D4-A. Con D4-B (interruptor en Ajustes) haría falta una columna en `merchants`, por A5.
- **STOP:** D5-B (WhatsApp o correo automático: J6, regla 28).

## Textos nuevos (todos PROPUESTA, nada aplicado)

T1 «Por hacer» · T2 «Cita pasada» · T3 «Eliminar trabajo» · T4 «¿Eliminar este trabajo?» / «Se borra para siempre, con sus fotos. No se puede deshacer.» / «Eliminar» · T5 «Este trabajo ya tiene documentos y no se puede eliminar. Puedes archivarlo.» · T6 «Archivar» / «Archivados» / «Desarchivar» (existentes en Presupuestos, en un sitio nuevo) · T7 «Pasar a otro técnico» / «¿A quién se lo pasas?» / «Pasar» / «Dejarás de verlo en tu lista. El parte que hayas empezado se queda en el trabajo.» · T8 «Pasado de {quien} a {quien} el {fecha}.» · T9 «Para primero tu fichaje y luego pásalo.»

## Decisiones para el fundador

D1 la vista por defecto · D2 las fechas que confunden · D3 eliminar/archivar · D4 quién reasigna · D5 el aviso · D6 la firma de T1-T9. Están en llano, con su recomendada, en la página.
