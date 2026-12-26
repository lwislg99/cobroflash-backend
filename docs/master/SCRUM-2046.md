# SCRUM-2046 · Historial del trabajo: quién lo asignó, lo movió de estado o de cita, y cuándo

## SCRUM-2046 a+b · S1 · el servidor: apuntar los cambios y servirlos · rama `scrum-2046-historial-servidor`

**Medido contra:** `origin/main` = `ce581ddced45900d8a11c3bbcc42ef9a81d2c439` · 2026-12-11T19:42:59Z

Versión: 1.11 (piloto)

A9: sin fallo que generalice — los rojos de la casa (nombres construidos, catálogo con variables, inventario de gateados) los dio `npm run pre-push` antes del primer commit.

Mutaciones: catálogo → `tests/scrum2046-historial-del-trabajo.test.mjs`

**Petición** del PILOTO-1 (fundador, panel, 11-dic 18:28Z): «una pestaña de histórico con los movimientos y qué cuenta lo
ha hecho». **Firma:** SCRUM-1656 c.23479 (delegación): las cuatro acciones, su `meta`, y que en esta versión lo ve solo el
jefe. La pestaña y sus textos son la parte c, de S2.

### a · Lo que se apunta

| Acción | Cuándo | `meta` |
|---|---|---|
| `trabajo_asignacion_cambiada` | `PATCH /admin/jobs/:id`, solo si cambia el CONJUNTO de técnicos | `{antes:[ids], despues:[ids]}` |
| `trabajo_estado_cambiado` | el mismo PATCH, si el estado es otro | `{antes, despues}` (claves de la Parte L) |
| `trabajo_cita_cambiada` | el mismo PATCH, si la fecha es otra | `{antes, despues}` (ISO, o `null` si no hay cita) |
| `trabajo_empezado` | `POST /admin/partes`, solo el parte que de verdad empieza el trabajo | `{antes, despues:'en_curso'}` |

`teamMemberId` = quien lo hizo; `null` = el propietario. Todo se apunta DESPUÉS de guardar: un PATCH rechazado o una
transacción deshecha no dejan fila. Los asignados de antes se leen dentro de la transacción y antes de `escribirAsignados`,
que borra la lista (`leerAsignados`).

### b · `GET /admin/jobs/:id/historial`

`requireRole('admin')` (técnico: 403) y detrás `findTrabajo`, la puerta de `GET /admin/jobs/:id` (ajeno 404, id imposible
400). Junta las filas de `AuditLog` del trabajo, sus gastos (la misma población que la pestaña «Gastos») y el tiempo de sus
partes, del más nuevo al más viejo:

```json
{ "movimientos": [
  { "tipo": "cambio", "id": 12, "fecha": "ISO", "quien": { "teamMemberId": null, "nombre": "…" },
    "accion": "trabajo_asignacion_cambiada", "antes": [{ "id": 11, "nombre": "…" }], "despues": [] },
  { "tipo": "gasto", "id": 50, "fecha": "ISO", "quien": { "teamMemberId": 11, "nombre": "…" },
    "gasto": { "concepto": "…", "importe": 12.5, "moneda": "EUR" } },
  { "tipo": "horas", "id": 70, "fecha": "ISO", "quien": { "teamMemberId": 11, "nombre": "…" },
    "horas": { "parteId": 60, "parteNumero": "…", "minutos": 90, "origen": "manual" } } ] }
```

En estado, `antes`/`despues` son la clave; en cita, ISO o `null`; en las acciones sin `meta` de antes y después
(`trabajo_creado`, `operario_asignado`, `tipo_operacion_elegido`), `null`. `minutos: null` = el reloj sigue corriendo.
Cero textos de pantalla.

### Decisiones de construcción (MI LECTURA, declaradas)

1. **La fecha que pone el sistema no es una cita movida.** Al empezar sin cita, el PATCH (y el primer parte) ponen la de
   hoy; se apunta el estado o el «empezado», y no una cita que nadie ha cambiado.
2. **El nombre del propietario** es `legalName`, y si no, `name`: el mismo que ya enseña la actividad del equipo
   (`metrics.service.ts`). Sin ninguno, `null`: no se inventa.
3. **La etiqueta del estado no viaja**: se manda la clave. Las etiquetas firmadas viven en `api.js`, y copiarlas en el
   servidor sería tenerlas dos veces.
4. **Fire-safe** (`recordAudit`): si el registro falla, el trabajo se guarda igual y falta esa línea. Vale para enseñar, no
   para decidir: así queda dicho en `LECTORES_CONOCIDOS` (SCRUM-1509j).

### Lo que NO hace

- **No hay pasado.** Las asignaciones, estados y citas de antes del despliegue no se recuperan; de los trabajos viejos
  salen los gastos, las horas y la fila de creación, si la tenían.
- El tiempo corregido o borrado en un parte no deja rastro propio: sale cada tramo como está hoy, con quien lo creó.
- Sin esquema, sin ALTER y sin tocar filas ya escritas.

### Comprobación

| aceptación | dónde se ve |
|---|---|
| a) asignación, estado y cita en el PATCH, con quién | `tests/scrum2046-historial-del-trabajo.test.mjs` ① |
| un PATCH que no cambia nada no apunta nada | el mismo, ② (siete formas de no cambiar, y su suelo) |
| `trabajo_empezado` al abrir el primer parte | el mismo, ④ |
| las cuatro acciones firmadas y ninguna más | el mismo, ⑧ |
| b) la ruta, con su puerta y 403 al técnico | el mismo, ⑤; y `ADMIN_ONLY_ROUTES` |
| gastos, horas, orden y nombres | el mismo, ⑥ |
| `merchantId` (regla 2) | el mismo, ⑦ |
| de punta a punta contra Postgres | el mismo, el caso gateado (`LIBRO_PG_URL`), declarado en SCRUM-419 |
| c) la pestaña | NO HECHO → S2, este mismo ticket |

- **Rojo primero** sobre `main` (`ce581ddce`): 13 de los 14 casos sin banco caen, cada uno por lo suyo; el que pasa es
  «un PATCH rechazado no apunta nada», que ya era verdad.
- **Cambio en un test ajeno a la rama, sin relajarlo:** el catálogo de `scrum1900b` nombra la línea que llama a
  `empezarTrabajoAlAbrirParte`, que ahora recoge su resultado; se actualiza el ancla y la mutación sigue muriendo.
- **Tanda entera con Postgres desechable** (`npm test` + `LIBRO_PG_URL`): 15.850 tests, 15.836 pass, 10 saltos declarados y
  4 rojos, ninguno de este cambio: SCRUM-854 (pedía esta entrada, aún sin comitear; verde después), SCRUM-351 (junctions
  rotos de otros árboles de esta máquina) y SCRUM-389 ×2, que cae IGUAL sin este cambio (árbol `74be1f413`) y pasa con
  `TZ=UTC`, como corre el CI.
- **Mutaciones:** 8 de 8 mueren, cada una en el caso que declara; las 3 de `scrum1900b` también siguen muriendo.
- **No visto en yaqu.app:** no hay pantalla hasta la parte c, y la rama se entrega sin empujar.

## SCRUM-2046 c · S2 · la pantalla: la pestaña «Historial» de la ficha · rama `scrum-2046-historial-del-trabajo`

**Medido contra:** `origin/main` = `7111eff2ef5ead0aad12bf5c5e186c63109fbfb6`, sobre la rama de S1 (`b44fc4807`) · 2026-12-11T20:08:28Z

Versión: 1.11 (piloto)

**Skill UI:** cargada (yaqu-premium-ui), ANTES de tocar `public/`. Tokens que ya existían (`--ink`, `--muted`,
`--neutral-100`), 0 `style=` nuevos. Reutiliza la tira de pestañas (SCRUM-1768) y el párrafo vacío de sección.

A9: sin fallo que generalice — dos rojos propios antes del primer commit: puse la pestaña la última y SCRUM-1768b exige
que cierre «El trabajo» (se movió la pestaña, no el test); y un caso de mi test pasaba `undefined`, que cae en el valor
por defecto «admin».
Y dos que cazó el CI con la rama ya empujada: un script nuevo del panel va también en `SHELL` de `public/sw.js` (SCRUM-274)
y una ruta nueva que pide una vista necesita su contrato en `scripts/_datos-del-censo.mjs` (SCRUM-1560). Ninguno de los dos
tests estaba en mi lista de vecinos; la tanda entera, que el sistema paró por memoria, los habría cazado.

Mutaciones: catálogo → `tests/scrum2046c-pestana-historial.test.mjs`

**Firma de los textos:** SCRUM-1656 c.23479, c.23483, c.23485 y c.23486 (delegación). Ficha:
`docs/microcopy/2026-12-11-SCRUM-2046-historial-del-trabajo.md`.

### Lo que hace

- Pestaña «Historial», detrás de los documentos y delante de «El trabajo». Solo el jefe, por lista blanca: a otro rol ni
  se le pinta ni se le pide la ruta.
- Una fila por movimiento, en el orden que manda el servidor, con su frase firmada y la fecha y hora en el formato que ya
  usa la ficha (`docDate`).
- El vacío y el fallo se dicen distinto. Una respuesta sin lista es un fallo, no «no hay cambios».

### Medido, y que cambió la construcción

1. `pendiente_agendar` y `agendado` se leen los dos «Por hacer» (SCRUM-2010): agendar habría escrito «cambió el estado de
   Por hacer a Por hacer». Esa fila no se pinta; la cita tiene la suya (firmado, c.23486).
2. `jobStatusMeta` contesta «Por hacer» a una clave que no conoce. Aquí sería contar algo que no pasó: se pregunta antes a
   `JOBS_ESTADOS_DE_LA_LISTA`, y lo desconocido no se pinta.

### Lo que NO hace

- **Gastos y horas no salen** en el historial, aunque la ruta los manda: no tienen frase firmada. Se ven en «Gastos» y en
  su parte.
- `operario_asignado` y `tipo_operacion_elegido` no salen (c.23485). Un trabajo nacido de un presupuesto aceptado no
  tiene, por tanto, línea de creación.

### Comprobación

| aceptación | dónde se ve |
|---|---|
| un historial en la ficha, del más nuevo al más viejo, con fecha y hora | `tests/scrum2046c-pestana-historial.test.mjs` |
| qué cambió y quién, con sus textos firmados | el mismo, caso «letra a letra» |
| solo el jefe | el mismo, caso «solo el jefe» |
| 390 y 1280 | `docs/master/evidencias/SCRUM-2046/banco-pestana-historial.mjs` |
| visto en yaqu.app con la ruta real, reasignando un trabajo de prueba de +qa | NO HECHO → S2, tras el despliegue (`--real`) |

- **Rojo primero:** sin la pestaña, 12 de los 13 casos caen; el que pasa es «solo el jefe», que sin pestaña ya es verdad.
- **Navegador** (trabajo 81 de +qa, dashboard de esta rama, **la respuesta de la ruta DOBLADA**): lleno, vacío y fallo a 390
  y a 1280, 6 de 6 sin desplazamiento horizontal, pestaña de 44 px y sin errores de página. Ninguna escritura: la única que
  intentó la página (`POST /admin/entorno`) se abortó. Capturas en `D:/MILLONARIO/cobroFlash/qa-capturas/2046/`.
- A 1280 la tira pasa a dos filas («El trabajo» baja a la segunda): es lo que su CSS decidió antes que esconder pestañas.

## SCRUM-2046 d · S1 · el propietario sale con el nombre comercial, en el Historial y en la actividad del equipo · rama `scrum-2046d-nombre-comercial`

**Medido contra:** `origin/main` = `e544803cc802f3b3a093d52491c6a1079e99eab5` · 2026-12-21T20:17:48Z

Versión: 1.11 (piloto)

A9: sin fallo que generalice — el test nuevo cayó en rojo por el nombre, y solo por eso, antes del arreglo.

Mutaciones: catálogo → `tests/scrum2046d-nombre-del-propietario.test.mjs`

**Firma:** SCRUM-2046 c.23867 (delegación): el nombre comercial y, si no lo hay, la razón social; en el Historial Y en la
actividad del equipo, para que digan el mismo. Sustituye a la decisión 2 del tramo a+b (`legalName`, y si no, `name`).

**Por qué:** la QA de S2 (c.23864) midió que con la razón social cada frase ocupa 2 o 3 líneas a 390 px.

### Lo que hace

- Los tres sitios (`historialDelTrabajo`, `getActividadEquipo` del técnico y `getTeamMetrics` del jefe) usan
  `nombreQueFirma` (SCRUM-2049), que ya tenía ese orden. No hay una copia nueva de la regla.
- Sin ningún nombre, cada sitio dice lo que ya decía: `null`, vacío y «Tu (propietario)».
- Un nombre comercial en blanco cuenta como que no lo hay.

### Lo que NO hace

- No toca documentos: en el PDF y en los libros sigue la razón social.
- No pinta los gastos, las horas ni el reloj: es `jobHistorial.js`, de S2. El servidor ya los manda.

### Comprobación

| aceptación | dónde se ve |
|---|---|
| nombre comercial, y si no lo hay la razón social | `tests/scrum2046d-nombre-del-propietario.test.mjs` |
| el mismo en el Historial y en la actividad del equipo | el mismo, que compara los tres sitios |
| visto en yaqu.app con +qa | NO HECHO → S1, tras el despliegue |

- **Rojo primero** sobre `main`: cae el caso de los dos nombres, en los tres sitios; los otros dos ya eran verdad.
- **Dos tests ajenos cambian de valor esperado, sin relajarse:** el orden de `scrum1341` y el ⑥ de `scrum2046` tenían
  escrita la razón social, que es lo que la firma cambia.
- **Mutaciones:** 4 de 4 caen. Vecinos: 15 ficheros, 96 pasan, 0 fallan y 3 saltan.

## SCRUM-2046 e · S2 · la pantalla: los gastos y las horas en la pestaña «Historial» · rama `scrum-2046e-gastos-y-horas-en-historial`

**Medido contra:** `origin/main` = `e544803cc802f3b3a093d52491c6a1079e99eab5` · 2026-12-21T20:18:49Z

Versión: 1.11 (piloto)

**Skill UI:** cargada (yaqu-premium-ui), ANTES de tocar `public/`. 0 CSS nuevo, 0 `style=` nuevos.

A9: sin fallo que generalice — el único rojo fue esta misma línea sin su motivo; lo dio `npm run pre-push` antes de subir.

Mutaciones: catálogo → `tests/scrum2046c-pestana-historial.test.mjs`

**Firma de los textos:** SCRUM-2046 c.23867 (delegación). Ficha:
`docs/microcopy/2026-12-21-SCRUM-2046-gastos-y-horas-en-el-historial.md`.

### Lo que hace

- Gasto: «{quién} apuntó un gasto: {concepto}, {importe}». El importe, con `fmtMoneyEs` y la moneda del gasto.
- Horas: «{quién} apuntó {duración} en el parte {número}». La duración sale de la MISMA función que usa el parte
  (`enHorasYMinutos`, que `parteDetailView.js` expone ahora como `window.parteEnHorasYMinutos`): ni se copia ni se mueve.
  El número, entero.
- Reloj en marcha: solo `minutos: null`. Un tramo de 0 minutos dice «0 min», no el reloj.
- Lo que llega a medias (sin concepto, sin importe legible, sin número de parte) no se pinta: `fmtMoneyEs` escribiría un
  importe ilegible como «0,00 €».

### Lo que NO hace

- No toca `src/`. El nombre largo del jefe (razón social) es de S1.
- `operario_asignado` y `tipo_operacion_elegido` siguen sin salir.

### Comprobación

| aceptación | dónde se ve |
|---|---|
| los tres textos, letra a letra, y sin {quién} | `tests/scrum2046c-pestana-historial.test.mjs`, casos SCRUM-2046e |
| la duración como el parte y el número entero | el mismo, caso «unas horas dicen la duración» |
| 390 y 1280 con la ruta real (dashboard de esta rama, trabajo 77 de +qa, dos gastos) | `banco-pestana-historial.mjs --real`: 2 filas, sin desborde ni errores |
| visto en yaqu.app desplegado, con gasto, horas y reloj, a 390 y 1440 | NO HECHO → S2, tras el despliegue |

- **Rojo primero:** 5 de los 6 casos nuevos caen; el que pasa es «a medias no se pinta», que sin las frases ya era verdad (lo
  prueban sus mutaciones).
- **Test cambiado:** «lo que hoy queda fuera no sale» daba por fuera los gastos y las horas; ya tienen frase firmada, y en su
  sitio va un tipo desconocido.
- **Mutaciones:** 10 de 10 mueren en su caso.
