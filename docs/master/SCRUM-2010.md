# SCRUM-2010 · 1.11 ④ · Los estados del trabajo: qué confunde y propuesta de cambio de máster (S4)

**Medido contra:** `origin/main` = `b47621efcb772615fd55ac5e27d91c1cc408e602` · 2026-12-10T22:24:51Z

Lleva SCRUM-2009 (PR #3621). S4, sesión fresca.

Versión: 1.11 Pedidos del piloto 3 (ficha SCRUM-2006)

**Skill UI:** no cargada · fase de PROPUESTA: no se toca `public/` ni `src/`. Lo único nuevo en git es este registro y la sonda de lectura `docs/master/evidencias/SCRUM-2010/sonda-estados.mjs`.

A9: sin fallo que generalice — auditoría y propuesta, sólo docs y una sonda de lectura.

**Pedido (literal del fundador, SCRUM-2010 c.23345):** «que hay que mejroarlos se ven muy confusos y mola mejro filtrados peus cuando esta agentdado en proceso y finalizado y tal sabes no se eso es simplemente para auditar a ver si haciendo una bateria tu con playrigth ves que algo falla o que es conguso peus merjoarlo». La petición del piloto, en SCRUM-2006, era: «revisar eso de los estados agendados y tal».

**No se cambia ningún estado ni ninguna transición.** Los estados están CERRADOS (Parte L, regla 5). Todo lo de abajo es una PROPUESTA de cambio de máster y la firma el fundador. Hasta entonces no se construye nada.

**Lo que ya se hizo antes, y no se repite aquí:** SCRUM-2006 auditó los estados el 10-dic por la tarde (c.23353) y concluyó «no hace falta cambio de máster: confunde cómo se enseñan». De ahí salió SCRUM-2009, ya en `main`: Trabajos abre en «Por hacer», marca la «Cita pasada» y deja «Para hoy» solo con lo de hoy. Esta pasada mira qué queda confuso DESPUÉS de 2009 y si alguna confusión no tiene arreglo sin tocar la Parte L.

---

## ① Auditoría (solo lectura)

### Los estados que hay hoy (Parte L, `docs/YAQU_MASTER.md:412`, = `src/modules/jobs/domain/job.service.ts:9`, `:29-35`)

| estado (código) | cómo se ve | cómo se llega | quién | se puede volver atrás |
|---|---|---|---|---|
| `pendiente_agendar` | «Sin agendar» | al dar de alta el trabajo, o al aceptarse un presupuesto | — | — |
| `agendado` | «Agendado» | «Agendar»: poner fecha (`jobAgendar.js:128`) | técnico y jefe | la FSM deja volver a `pendiente_agendar`, pero **ninguna pantalla lo ofrece** (en `public/` no hay quien escriba `pendiente_agendar`) |
| `en_curso` | «En curso» | **sola**, al abrir el primer parte (`job.service.ts:42`, `empezarTrabajoAlAbrirParte`). No hay botón «Empezar» (SCRUM-1900) | quien abre el parte | **no**: `en_curso: ['terminado']` |
| `terminado` | «Terminado» | «Marcar terminado» (ficha `jobDetailView.js:1293-1302`; «⋯» de la lista `jobsView.js:1488`) | técnico y jefe | **no**: `terminado: ['cerrado']`. Un toque por error no tiene vuelta |
| `cerrado` | «Cerrado» | «Cerrar trabajo» con su modal (`jobsCierreTrabajo.js:94`, solo desde `terminado`) | **solo el jefe** (`status:'cerrado'` es campo de admin, `jobs.routes.ts:1249-1265`) | **no**, es irreversible a propósito (SCRUM-344) |

Píldoras (`public/dashboard/js/api.js:1326-1335`): «Sin agendar», «Agendado» y «Cerrado» llevan **la misma clase**, `status-pill-draft`. «En curso» lleva `status-pill-pending` y «Terminado», `status-pill-accepted`.

Al lado del estado, la lista y la ficha enseñan **otros dos ejes** que no son estados: el del cobro («Te falta por cobrar» / «Cobrado», solo al jefe) y el de los papeles (albaranes emitidos o firmados).

### Cómo se ve hoy en yaqu.app (cuenta QA, merchant 46, a 390 y 1280)

Pasada: 2026-12-10T22:24:51Z, con la sonda `docs/master/evidencias/SCRUM-2010/sonda-estados.mjs`. Solo GET: aborta lo demás, y abortó 2 peticiones. Bloquea los service workers y usa la cookie QA de `scripts/qa/sesion-panel.mjs`. Salida: `D:\MILLONARIO\cobroFlash\v1-11-propuesta\fotos-2010\` (42 PNG y `medida.json`, fuera de git). La sonda la escribió un subagente (sonnet) y la he leído entera antes de comitearla. Carga `playwright-core` desde una ruta de la caché de npx de esta máquina (línea 7), así que en otra máquina hay que cambiar esa línea.

**Población:** 18 trabajos. Sin agendar 8 · Agendado 2 · En curso 3 · Terminado 3 · Cerrado 2.

**La tira de pestañas** es igual en los dos anchos: Por hacer 13 (activa al abrir) · Sin agendar 8 · Agendado 2 · En curso 3 · Terminado 3 · Cerrado 2 · Todos 18. **A 390 solo se ven las tres primeras**: la tira mide 807 px de ancho y caben 364. «En curso», «Terminado», «Cerrado» y «Todos» quedan fuera por la derecha, sin ninguna señal de que haya más. A 1280 caben todas.

**Por estado.** La ficha medida es la primera fila de cada pestaña; la fila no lleva id (`medida.json`, `como`). Los colores son iguales en los dos anchos.

| estado | píldora (fondo / texto) | fila de la lista: botones · «⋯» | ficha: acción principal · «⋯» | foto |
|---|---|---|---|---|
| Sin agendar | gris `draft` · rgb(241,242,238) / rgb(75,85,79) | Abrir parte · Ver detalle · ⋯ = Agendar / Técnicos | **Agendar** · Presupuesto del trabajo / Factura del trabajo | `390-ficha-pendiente_agendar.png` |
| Agendado | **el mismo gris** | Abrir parte · Ver detalle · ⋯ = Técnicos / Reagendar / Añadir a mi calendario | **ninguna** · Presupuesto / Factura (no hay «Reagendar» en la ficha) | `390-ficha-agendado.png`, `-menu` |
| En curso | ámbar `pending` · rgb(255,251,235) / rgb(146,64,14) | Abrir parte · Ver detalle · ⋯ = albarán / Técnicos / Marcar terminado | **+ Nuevo albarán**, y Marcar terminado al lado · Presupuesto / Factura | `390-ficha-en_curso.png` |
| Terminado | verde `accepted` · rgb(220,252,231) / rgb(21,128,61) | (en `medida.json`) | **Enviar para firmar** · Cerrar trabajo / Presupuesto / Factura. **Nada para volver atrás** | `390-ficha-terminado.png`, `-menu` |
| Cerrado | **el mismo gris** que Sin agendar | (en `medida.json`) | ninguna · Presupuesto / Factura | `390-ficha-cerrado.png` |

Errores: 1 de consola por ancho (`net::ERR_FAILED`). Casi seguro es una de las 2 peticiones que abortó la sonda; la URL no se ha medido. Ningún error de página.

### Qué confunde, medido (después de SCRUM-2009)

1. **El estado y la marca se contradicen en la misma fila.** En «Por hacer», a 390, los dos agendados dicen «AGENDADO» y debajo «CITA PASADA» (`390-pestana-por_hacer.png`). 2009 añadió la marca, pero el estado sigue diciendo que está agendado. **No tiene arreglo en la pantalla mientras la fecha sea un estado guardado**: el estado se puso un día y nadie lo cambia cuando la fecha pasa. Es lo que separa a YaQu de los tres competidores.
2. **El principio y el final se pintan igual.** «Sin agendar», «Agendado» y «Cerrado» comparten píldora gris (`api.js:1328-1332`, medido: rgb(241,242,238) / rgb(75,85,79)). Un trabajo acabado y uno sin empezar solo se distinguen leyendo la palabra.
3. **En el móvil, lo terminado no se ve.** Las dos pestañas de la fecha («Sin agendar» y «Agendado», que ya están dentro de «Por hacer») ocupan el sitio y empujan «En curso», «Terminado» y «Cerrado» fuera de la pantalla.
4. **«Marcar terminado» no tiene vuelta.** Lo pulsa el técnico desde la fila o desde la ficha, y la FSM solo deja ir a `cerrado` (`job.service.ts:33`). Si el cliente llama porque falta algo, el trabajo no puede volver a «En curso». La competencia sí deja: Jobber tiene «Reopen Job» y en ServiceM8 «Unsuccessful» vuelve atrás.
5. **«Agendado» no tiene salida en la ficha.** No hay acción principal, y «Reagendar» solo está en el «⋯» de la fila de la lista. Es el canon de SCRUM-831: una decisión de producto viviendo en una vista. Defecto de PANTALLA y no de estados; se arregla con cualquiera de las tres opciones, o antes, en el carril de S2.
6. Ya conocido y fuera de este ticket: la fila propone «Abrir parte» en los tres estados de «Por hacer», y la ficha propone otra cosa (Agendar, nada, o + Nuevo albarán). Lo midió SCRUM-2006 (punto 3), y la coherencia entre fila y ficha quedó fuera de 2009.

**Conclusión, distinta de la de SCRUM-2006:** 2009 arregló lo que se podía arreglar enseñando mejor. Lo que queda (1 y 4) viene de la FSM: la fecha guardada como estado y el final que no se deshace. Eso solo se cambia en la Parte L. El 2 y el 3 sí se arreglan sin tocarla.

### La competencia (benchmark de SCRUM-1686, c.21407, refrescado hoy con sus centros de ayuda)

| | Jobber | ServiceM8 | Tradify | YaQu hoy |
|---|---|---|---|---|
| estados guardados | la lista enseña Active, Upcoming, Today, **Late**, **Unscheduled**, Action Required, Requires Invoicing, Archived. Las de fecha salen de la fecha de la visita (*deducido*) | **4 fijos**: Quote, Work Order, Completed, Unsuccessful | 8 por defecto: Unassigned, Assigned, **Scheduled**, In Progress, que se ponen **solos**, y Complete, Cancelled, To Invoice y On Hold, que se ponen a mano. Admite estados propios | 5 fijos |
| ¿«tener fecha» es un estado? | **no**: es una vista calculada («Late… the scheduled visit date has passed») | **no**: la agenda va aparte, en la pizarra y en «Queues» | sí, pero **automático** al reservar la cita | **sí**, guardado. Y sigue diciendo «Agendado» aunque la cita fuera hace tres semanas (2009 lo tapa con «Cita pasada») |
| terminar y cerrar | dos pasos; el cierre es manual; **«Reopen Job»** | «Completed» = hecho y listo para facturar; Unsuccessful se puede devolver; lo pagado **se archiva solo a las 2 semanas** | Complete y Cancelled son manuales y salen de «Active Jobs» | dos pasos; terminar no se deshace; cerrar es manual, solo del jefe e irreversible |
| el cobro | vista «Requires Invoicing» | **eje aparte** (Awaiting Approval / Awaiting Payment / Paid) | estado «To Invoice» | eje aparte («Te falta por cobrar») |

Fuentes: help.getjobber.com (`jobs-list-page-and-key-metrics`, `job-basics`) · support.servicem8.com (`what-does-job-status-mean`, `use-queues-track-status-jobs`) · help.tradifyhq.com (`Understanding-Job-Statuses-in-Tradify`, devolvió 403 al leerlo; Tradify sale de los resúmenes del buscador y es la fila **menos fiable**). ServiceM8 se vio también por dentro el 2-oct (`docs/competencia/pasos-verifacturamos-vs-yaqu.md` §8).

**Lo que dicen los tres juntos:** ninguno obliga a nadie a poner a mano un estado que solo dice «tiene fecha». La fecha se enseña como dato: hoy, próxima, retrasada o sin fecha. Y Jobber y ServiceM8 dejan deshacer el final.

---

## ② Propuesta: tres opciones, en llano

Pensadas para el dueño de una empresa de oficios, que mira la lista por la mañana y se pregunta tres cosas: qué tengo pendiente, qué está en marcha y qué está acabado.

### Opción A · Dejar los cinco estados y terminar de enseñarlos bien (sin cambio de máster)

**Qué cambia para el usuario:**
- Cada estado tiene su color. Hoy «Cerrado» se pinta igual que «Sin agendar».
- En «Por hacer», en vez de la píldora «Sin agendar» o «Agendado», la fila enseña la fecha: «Sin fecha», «hoy», «mié 18 nov» o «Cita pasada».
- En la pestaña «Terminado», un botón para cerrar de una vez los que ya están cobrados. Es el mismo paso de hoy, en bloque y solo para el jefe.
- En el móvil, la tira deja de enseñar «Sin agendar» y «Agendado» como pestañas sueltas, porque ya caen en «Por hacer». Así «En curso» y «Terminado» entran en la pantalla.

**Qué cambia en el máster:** nada en la Parte L. Hacen falta textos nuevos con firma (regla 39): «Sin fecha» y el del cierre en bloque.

**Lo que NO arregla:** un «Marcar terminado» pulsado por error sigue sin vuelta, y «Agendado» sigue siendo un estado que se pone a mano y miente en cuanto pasa la fecha.

### Opción B · Cuatro estados y poder deshacer «terminado» (RECOMENDADA, cambio de máster)

**Qué cambia para el usuario:**
- Un trabajo está **Por hacer → En curso → Terminado → Cerrado**. «Sin agendar» y «Agendado» dejan de ser dos estados: los dos son «Por hacer», y la fecha se enseña como dato, igual que en la opción A («Sin fecha», «hoy», la fecha o «Cita pasada»). Poner o quitar fecha ya no cambia el estado.
- **«Volver a en curso»** en un trabajo terminado que aún no está cerrado. Así un toque por error, o un cliente que llama porque falta algo, se arregla sin rehacer el trabajo.
- «Cerrar» sigue igual: solo el jefe, con su aviso, irreversible.
- Lo de A se queda: un color por estado y el cierre en bloque de los cobrados.

**Qué cambia en el máster (Parte L, línea 412, propuesta de texto):**
> **Job:** `pendiente → en_curso → terminado → cerrado` · `terminado → en_curso` (reabrir, mientras no esté cerrado). La FECHA no es un estado: `scheduledAt` es un dato del trabajo, y su vocabulario DERIVADO `sin_fecha | hoy | proxima | cita_pasada` se calcula y no se guarda (mismo patrón que el cobro del albarán, línea 414). `pendiente → en_curso` al abrir el primer parte; sin paso Empezar.

**Cómo se construiría (para el máster, no para hoy):**
- **Sin tocar datos de nadie.** `pendiente` puede seguir guardándose con su valor de hoy, `pendiente_agendar`, y la pantalla lo llama «Por hacer» (T1, ya firmado). Los trabajos que hoy están `agendado` se leen como «Por hacer» y nadie vuelve a escribir ese valor. Así no hay que hacer ni un `UPDATE` sobre los trabajos del piloto (merchant 47) ni ALTER del esquema: la columna es texto y no cambia.
- Superficie leída en el repo: `agendado` sale 25 veces en 8 ficheros de `src/` y `public/`, y `agendado|pendiente_agendar`, 187 veces en 43 ficheros de `tests/`. Servidor: S1 (FSM, reabrir, lectura del valor heredado). Pantalla: S2/S4.
- Leído en el código, no medido: reabrir quita a ese trabajo el «Cobrar el resto», que solo sale en `terminado` (`jobs.routes.ts:1715`). No mueve dinero, pero toca el camino del cobro: **S1 lo revisa con GO propio** (STOP AA1.4).
- Textos nuevos con firma: «Sin fecha» y «Volver a en curso». «Por hacer» y «Cita pasada» ya están firmados (SCRUM-2006 c.23354).

**Por qué la recomiendo:** es la única de las tres que quita las dos confusiones que la pantalla no puede tapar: el estado que miente cuando pasa la fecha y el final que no se deshace. Y lo hace igual que la competencia (fecha calculada como Jobber; reabrir como Jobber y ServiceM8), sin tocar datos ni esquema.

### Opción C · B y, además, que «Cerrado» se ponga solo (cambio de máster mayor) — NO recomendada

**Qué cambia para el usuario:** cuando un trabajo terminado tiene todo cobrado y los albaranes firmados, se cierra solo, o pasados unos días, como el archivado de ServiceM8. Nadie tiene que acordarse de cerrar.

**Qué cambia en el máster:** la línea 412 ya dice «`cerrado` = todo cobrado o decisión del pro»; habría que fijar la regla automática y su plazo.

**Por qué no:** (1) cerrar es irreversible, y hacerlo sin que nadie lo pulse choca con el canon de S4 («un acto irreversible no es nunca la acción principal»). (2) En España, con `INVOICING_ES_ENABLED` en OFF, YaQu no cobra (regla 24), así que «todo cobrado» depende de que alguien lo apunte. Un trabajo sin presupuesto tiene 0 € pendientes y se cerraría nada más terminar. El cierre en bloque de A y B da casi lo mismo sin ese riesgo.

### Resumen para decidir

| | A | **B (recomendada)** | C |
|---|---|---|---|
| estados | 5, como hoy | **4**: Por hacer · En curso · Terminado · Cerrado | 4 |
| la fecha | se enseña como dato | dato; ya no es estado | dato |
| deshacer «terminado» | no | **sí** (hasta cerrar) | sí |
| cerrar | a mano, y en bloque los cobrados | a mano, y en bloque los cobrados | solo |
| cambio de máster | no (solo textos) | **sí, línea 412** | sí, mayor |
| datos o esquema | no | **no** | no |
| textos nuevos con firma | 2 | 2 | 2 y la regla |

**Decisión que se pide al fundador:** E1 = A, B o C. Con B, firmar también el texto de la línea 412 de arriba y los dos textos nuevos. La Parte L la redacta S0 (SCRUM-2010, «Dueño del texto de la Parte L: S0»): este texto es el borrador que se le pasa.

---

## ③ Entrega

| aceptación (literal del ticket y del encargo) | dónde se ve |
|---|---|
| «Censo medido: qué estados existen hoy en el código y en la UI, cómo se pasa de uno a otro y cuántos trabajos hay en cada uno en +qa/46» | este fichero, ① (tabla de estados y población) · `docs/master/evidencias/SCRUM-2010/sonda-estados.mjs` |
| «qué confunde al usuario real» (con el literal del fundador, c.23345) | ①, «Qué confunde, medido», con fotos en `D:\MILLONARIO\cobroFlash\v1-11-propuesta\fotos-2010\` (fuera de git) |
| recorrido en yaqu.app a 390 y 1280, fotografiado | la misma carpeta: 42 PNG y `medida.json` |
| comparación con Jobber, ServiceM8 y Tradify | ①, «La competencia» |
| «2-3 opciones como mucho, con tu recomendación, en llano» y qué cambia en el máster | ②: A, **B recomendada**, C |
| no se cambia ningún estado ni transición en el código | `git diff --stat` de la rama: solo `docs/master/` |
| construir la opción elegida | **NO HECHO**: espera la firma del fundador (E1) y el texto de la Parte L de S0 |

---

## SCRUM-2010b · B1 CONSTRUIDO (solo presentación) y propuesta de cambio de máster

**Medido contra:** `origin/main` = `b47621efcb772615fd55ac5e27d91c1cc408e602` · 2026-12-11T07:18:43Z

**Skill UI:** cargada (yaqu-premium-ui). 0 tokens y 0 clases nuevas: Cerrado usa `status-pill-accepted`, una de
las cuatro píldoras de DESIGN.md; «Sin fecha» usa `jobs-fecha-dia`, la del día de la celda.

A9: sin fallo que generalice — tramo de obra pequeño y en verde a la primera, salvo un caso de mi propio test mal planteado antes de existir el código (ninguno en el código).

### Decisiones, con su localizador

- **E1 = B**, del fundador: `panel-yaqu/eventos.log`,
  `{"item":"decision-2010-estados","respuesta":"b","texto":null,"fotos":[],"cuando":"2026-12-11T07:03:38.048Z"}`.
- **Plan B1 aprobado** por el orquestador (SendMessage, 11-dic ~07:20Z, «MI LECTURA, por delegación»): solo
  presentación, sin UPDATE ni ALTER, se sigue escribiendo `agendado`; sin nada de reabrir.
- **«Sin fecha»**: firma del ORQUESTADOR por delegación, SCRUM-1656 c.23380 → `docs/microcopy/2026-12-11-SCRUM-2010-sin-fecha.md`.
- **B2 (reabrir `terminado → en_curso`)**: el fundador dio `go-2010-reabrir` = «go» (07:16:35Z, según el
  orquestador) y con él firma «Volver a en curso». Lo hace **S1** en el servidor. El orquestador me ofreció
  dejar preparado el sitio en el «⋯» de la ficha sin activarlo: **no lo he hecho**. Un botón que no se puede
  usar no se deshabilita, se quita (canon de S4, SCRUM-823), y código apagado a la espera es una rama que
  vive en `main`. Entra entero, con su test, cuando la transición exista.

### Qué cambia (B1)

| fichero | cambio |
|---|---|
| `public/dashboard/js/api.js` | `jobStatusMeta`: `pendiente_agendar` y `agendado` → «Por hacer» (gris, draft); `cerrado` → `status-pill-accepted` (deja el gris del principio). Un estado que no se conoce sigue cayendo en «Por hacer» (fail-closed de SCRUM-748). |
| `public/dashboard/js/jobsView.js` | tira = «Por hacer» (suma, como en 2009) · En curso · Terminado · Cerrado · Todos (`JOBS_PESTANAS_DE_ESTADO`). Celda de fecha: si el trabajo está «Por hacer» (`JOBS_ESTADO_POR_HACER`) y no tiene cita → «Sin fecha». «Cita pasada» sigue igual. |
| la ficha y la del cliente | sin tocar: leen `jobStatusMeta`, así que dicen «Por hacer» solas. |
| `tests/scrum2010-cuatro-estados-b1.test.mjs` | nuevo (① tira, ① control negativo, ② píldoras, ③ fecha como dato, ④ lo guardado no cambia), con 4 mutaciones. |
| `tests/scrum2009-trabajos-por-hacer.test.mjs` | **cambio de exigencia DECLARADO** (mío): la tira de ①, y en ③ el vencido se busca en «Por hacer» (ya no hay pestaña «Agendado»). |
| `tests/scrum1725-lista-operario-sin-cobro.test.mjs` | **cambio de exigencia DECLARADO** (de S2): `PESTANAS` nuevas; el control negativo «pestaña a cero» de ② se MUDA entero a 2010 ① (esta población ya no tiene ninguna a cero). El cruce vacío estado × cobro de ③ sigue aquí. Mutación nº5 (los contadores) **re-anclada** a la línea nueva de la tira, con OK del orquestador (abajo). |
| `scripts/guard-lista-trabajos-917.mjs` | **cambio de exigencia DECLARADO, con OK del orquestador ANTES** (abajo): A.4 = la tira de 5; B.3 = «Sin fecha». Igual de estricto o más, nunca más laxo. |

Lo que NO cambia, y lo sujeta ④: `JOB_STATES`, `TRANSITIONS` (`terminado: ['cerrado']`) y «Agendar» escribiendo
`agendado` (el portal, `customerPortal.routes.ts:188`, y el historial, `historialDelCliente.ts:80`, lo buscan).

Un punto para quien mire después: la PESTAÑA «Por hacer» (2009, D1-A) suma también lo que está en curso, y la
PÍLDORA «Por hacer» es solo lo que no ha empezado. Se ha dejado así a propósito: la puerta de la lista la firmó el
fundador para ver todo lo pendiente de trabajo. Si se quiere que la pestaña sea solo el estado, es una decisión aparte.

### Rojo primero

`tests/scrum2010-cuatro-estados-b1.test.mjs` sobre el código de main: **4 de 5 `not ok`** (①, ① control, ②, ③). ④
pasaba ya, porque es el candado de «no se toca lo guardado». Después: 2010 5/5 · 2009 · 1725 en verde (16/16).

Mutaciones: catálogo → `tests/scrum2010-cuatro-estados-b1.test.mjs`.

### `guard:lista-trabajos-917`: el guard se cambia a la especificación nueva, no se baja (regla 41)

**Autorización:** OK del orquestador en el encargo del relevo del 11-dic («MI LECTURA, por delegación»). La
decisión de fondo es del fundador: `decision-2010-estados` = «b», `panel-yaqu/eventos.log`, 2026-12-11T07:03:38.048Z.
«Sin fecha» lo firmó el orquestador por delegación (SCRUM-1656 c.23380). Le puso tres condiciones: ① igual de
estricto o más, ② rojo contra el código viejo y ③ declararlo aquí.

| comprobación | antes (2009) | ahora (2010 B1) | ¿más laxo? |
|---|---|---|---|
| A.4 tira | igualdad exacta con Por hacer · **Sin agendar · Agendado** · En curso · Terminado · Cerrado · Todos, con cuentas y pulsada | igualdad exacta con **Por hacer · En curso · Terminado · Cerrado · Todos**, con cuentas y pulsada | no: misma igualdad exacta |
| A.4 «Por hacer» pulsada | las píldoras valen si están entre las etiquetas **que devuelve el producto** (`jobStatusMeta`) | las píldoras valen solo si son las **literales** «Por hacer» / «En curso» | **más estricto**: antes aceptaba cualquier rótulo que dijera el código |
| B.3 sin fecha | el trabajo 4 tiene la celda **vacía** | los **tres** «Por hacer» sin fecha del fixture (4, 5 y 6) dicen **exactamente** «Sin fecha» | **más estricto**: de un trabajo a tres, y texto exacto |
| B.3 con fecha | el 3 enseña algo en Fecha | el 3 enseña su fecha sin «Sin fecha», y **ninguna** fila con fecha dice «Sin fecha» | **más estricto**: comprobación nueva |

**Rojo → verde, con control negativo:**
- Código nuevo (rama, 999d4c9cd): **57 de 57**, salida 0.
- **Control negativo:** el guard nuevo contra el front de antes de B1 (`api.js` y `jobsView.js` de `0169e7cff`, puestos
  en su sitio y restaurados después): **3 de 57 en rojo**, salida 1. Cae A.4, la tira (sale la de 7). Cae A.4 en
  «Por hacer», porque las píldoras dicen «Agendado» y «Sin agendar». Y cae B.3, con `4=«» · 5=«» · 6=«»`.
- **Mutación de la comprobación nueva** (escribir «Sin fecha» también en las filas con fecha): **1 de 57 en rojo**
  (B.3 «dom, 13 dic, 08:00 Sin fecha»), y el fichero queda restaurado. Con la versión de 2009 esta mutación pasaba, según el código (no lo he corrido): solo pedía que el 3 enseñara algo.
- Los otros guards de Trabajos, sin tocar y en verde: `guard:lista-trabajos` (816) salida 0, `guard-escalera-por-estado`
  salida 0 y `guard-detalle-trabajo-917` 260/260.

### Mutación nº5 de scrum1725, re-anclada

Su `de` estaba en la línea de la tira que reescribe B1 (`JOBS_ESTADOS_DE_LA_LISTA.map(...)`), así que no aplicaba.
Ahora vive en `JOBS_PESTANAS_DE_ESTADO.map((estado) => [estado, jobStatusMeta(estado).label, porEstado.get(estado)])`
y hace lo mismo: la cuenta de cada pestaña pasa a ser el total. **MUERE** en «SCRUM-1725i ① · pestañas de ESTADO con
contador», y lo que falla son los contadores (`'En curso 4'` ≠ `'En curso 1'`, `'Terminado 4'` ≠ `'Terminado 1'`). Sí
vigila los contadores.

### Cifras (11-dic, rama `scrum-2010-estados-del-trabajo` sobre `b47621efc`)

- 2010 + 2009 + 1725: **16/16**.
- Mutaciones de los tres catálogos (1725 ×10, 2009 ×3, 2010 ×4), cada una aplicada en su sitio y restaurada:
  **17 de 17 MUEREN**, sin ningún NO APLICA.
- Vecinos: **322 ficheros**. Son los que nombran `jobsView`, `jobStatusMeta`, `JOBS_`, `status-pill`, `api.js`,
  «Sin agendar», «Agendado», la ficha, `JOB_ACTION_REGISTRY`, `jobs.routes`, el portal o el historial del cliente.
  Resultado: **2779 tests, 2744 pass · 0 fail · 35 skip**. Los 35 saltos son todos de banco de datos
  (`QA_DB_TEST`, `LIBRO_PG_URL`, `SERIE_PG_URL`, `TRAMOS_PG_URL`). La medida anterior del subagente (220 ficheros,
  1918/1935, 0 fail) usaba otra selección, y no la he cotejado fichero a fichero con esta.
- `guards:entrada` y `pre-push`: en el commit que completa el wip (abajo).

### Antes del push (11-dic, GO `go-push-2010b1`, eventos.log 2026-12-11T07:46:02.795Z)

- Merge de `origin/main` `6eccea2fe` (entran 2014 #3629, 2015, 2016, 1962 y 2005): **sin conflictos**.
- Vecinos **605 ficheros** (los de arriba, más la ficha, `job.service`, 2014/2015/2016 y `_banco-vistas`):
  **4936 tests, 4889 pass · 0 fail · 47 skip**, todos de BD.
- Mutaciones 1725 + 2009 + 2010 + 2014: **21 de 21 MUEREN**.
- `guard:lista-trabajos-917` **57/57**. Control negativo contra `api.js` y `jobsView.js` de `origin/main` (= antes de
  B1): **3/57 en rojo** (A.4 tira, A.4 píldoras, B.3 «Sin fecha»). `guard:lista-trabajos`, `guard-escalera-por-estado`
  y `guard-detalle-trabajo-917` (260/260) en verde.

### Propuesta de cambio de máster (Parte L, `docs/YAQU_MASTER.md:412`). La redacta S0; aquí NO se toca el máster

> **Job (lo que se ve):** Por hacer → En curso → Terminado → Cerrado. Lo que se guarda no cambia:
> `pendiente_agendar` y `agendado` son los dos «Por hacer», y `agendado` solo dice que tiene fecha. La FECHA no
> es un estado: es un dato (`sin_fecha | hoy | proxima | cita_pasada`) que se calcula y no se guarda (mismo
> patrón que el cobro del albarán, línea 414). `pendiente → en_curso` al abrir el primer parte, sin paso Empezar.
> **[PENDIENTE DE B2]** `terminado → en_curso` (reabrir, hasta que se cierra; «Volver a en curso»).

La última línea NO describe `main` hasta que S1 construya B2: va marcada para que nadie la lea como hecha.

---

## SCRUM-2010 B2 · SERVIDOR: «Volver a en curso» (`terminado → en_curso`) (S1) · rama `scrum-2010-volver-a-en-curso`

**Medido contra:** `origin/main` = `5b11edba91016a6eb6a75d76a20b49857b3eea90` · 2026-12-11T10:06:43Z

A9: sin fallo que generalice — no pude montar el banco Postgres local (el clasificador de permisos de mi sesión lo denegó) y no lo he rodeado: la mitad con base queda para el check obligatorio del CI, y se dice abajo.

### El GO, con su localizador

`D:/MILLONARIO/cobroFlash/panel-yaqu/eventos.log`:
`{"item":"go-2010-reabrir","respuesta":"go",…,"cuando":"2026-12-11T07:16:35.528Z"}`. La tarjeta, según la cita del
orquestador: «Falta una pieza: poder «Volver a en curso» un trabajo terminado (mientras no esté cerrado), con la
opción en el «⋯» de la ficha. Afecta al cobro: mientras el trabajo vuelve a estar en curso, desaparece «Cobrar el
resto», y vuelve cuando lo marcas otra vez terminado. Por eso te pido el sí aparte. Si dices que sí, también firmas
el texto «Volver a en curso».» → **«Volver a en curso» queda FIRMADO.** Entra en `docs/microcopy/` cuando entre en
el código, con el botón (S2/S4). Este tramo no pinta ningún texto.

### Qué cambia

| fichero | cambio |
|---|---|
| `src/modules/jobs/domain/job.service.ts` | `TRANSITIONS.terminado = ['cerrado', 'en_curso']`. `cerrado` sigue en `[]`. Ninguna otra arista cambia. |
| `src/modules/quotes/app/routes/quotes.routes.ts` | solo un comentario: lo que SCRUM-195 decidió que no se hace es reabrir AUTOMÁTICAMENTE al colgar un adicional. Eso sigue igual; la reapertura manual existe desde B2. |
| `tests/scrum2010-volver-a-en-curso-b2.test.mjs` | nuevo: ① la FSM (sin base, par a par); ② la ruta y ③ el dinero (con base desechable). 2 mutaciones. |
| `tests/scrum2010-cuatro-estados-b1.test.mjs` | **cambio de exigencia DECLARADO**: el cable trampa de B1 ④ («la FSM cambió: "Volver a en curso" es B2 (S1, con su sí)») pasa a fijar la FSM con B2. |
| `tests/scrum1900b-primer-parte-es-empezar.test.mjs` | **cambio de exigencia DECLARADO**: «terminado no vuelve atrás» pasa a ser «terminado vuelve a en curso; cerrado no vuelve atrás». |
| `tests/scrum195-loop-adicional.test.mjs` | solo un comentario, la misma precisión que en `quotes.routes.ts`. |
| `tests/scrum419-ci-declara-lo-que-no-corre.test.mjs` | el inventario de gateados declara `scrum2010-volver-a-en-curso-b2.test.mjs: 2`, con su motivo. |

### El dinero, medido en el código (lo que pedía el encargo: «si había un cobro ya pedido o pagado, ¿qué pasa?»)

- **Solo el PATCH escribe `Job.status`** (`jobs.routes.ts`, y `empezarTrabajoAlAbrirParte`, que solo sale de los
  estados de «Por hacer»). Ningún webhook, cron ni cobro lee ni escribe el estado del trabajo. Lo único que el pago
  escribe en el trabajo es `totalCobrado`, y eso es independiente del estado. Buscado `job.update(` / `updateMany(`
  en todo `src/`.
- **Un cobro ya pedido** (factura del tramo emitida, cobro pendiente): reabrir no toca la factura ni el cobro. El
  enlace de pago sigue vivo y el cliente puede pagarlo con el trabajo en curso.
- **Un cobro ya pagado**: igual, nada se mueve.
- **«Cobrar el resto»** (`POST /:id/collect-rest`) exige `terminado` y responde 409 `job_not_finished` en curso.
  La pantalla lo esconde sola, porque `jobNextAction` y `jobsView` ya lo condicionan a `terminado`. Al volver a
  terminar, el tramo se elige por las facturas YA EMITIDAS de cada presupuesto, contadas dentro del cerrojo de
  serie (SCRUM-814). Por eso emite el tramo que queda y nunca repite uno pedido o pagado; con el plan agotado da
  409 `nothing_pending`.
- **Conclusión: no hay ningún caso de dinero dudoso, así que no he parado.** ③ lo fija contra Postgres en el CI.

### MI LECTURA, para que el orquestador la confirme o la corrija

- **Quién puede reabrir: quien puede marcar terminado.** El técnico, en su trabajo, puede hoy pasar `en_curso →
  terminado` (`status` no es campo solo de admin, salvo `cerrado`), y he dejado que también pueda deshacerlo. No
  mueve dinero: solo esconde «Cobrar el resto», que de todos modos es solo de admin, hasta que se vuelve a
  terminar. Si se quiere solo para admin, hace falta una puerta en el PATCH que mire el estado de ORIGEN
  (`adminOnlyJobField` solo ve el cuerpo, `roleCapabilities.ts:105`). No la he puesto sin que se decida.

### CONTRATO (para S2/S4, botón «Volver a en curso» en el «⋯» de la ficha)

```
PATCH /admin/jobs/:id      { "status": "en_curso" }
  desde terminado → 200, el trabajo serializado (status 'en_curso'; la cita scheduledAt NO cambia)
  desde cerrado   → 409 { error: 'invalid_transition', from: 'cerrado', to: 'en_curso' }
  ajeno/no existe → 404 { error: 'not_found' }
```
El botón solo debe salir con `status === 'terminado'` (nunca con `cerrado`). Volver a terminar es el `PATCH
{ status: 'terminado' }` de siempre. Tras el 200, la escalera de la ficha vuelve a la de un trabajo en curso.

### Rojo primero

`tests/scrum2010-volver-a-en-curso-b2.test.mjs` contra `main` (dist compilado de `5b11edba9`): **① `not ok`**, y ②③
saltan sin `LIBRO_PG_URL`. 🔴 **② y ③ NO están medidos aquí, ni en rojo ni en verde**: necesitan Postgres, y montar el
banco local me lo denegó el clasificador de permisos de esta sesión. Leído en el código, contra main los dos
caerían en su primer PATCH (`terminado → en_curso` = 409). Los corre el check obligatorio del CI («build + tests
(con banco desechable)»): su resultado se mira en el PR antes de dar nada por cerrado.

### Verde, con su población

- `scrum2010-b2` ① 1/1 (② y ③ saltan con motivo) · `scrum2010-b1` 5/5 · `scrum1900b` 4/4.
- Mutaciones (BASE verde 3/3, 5/5 y 4/4): las 2 de B2, las 4 de B1 y las 3 de 1900b **MUEREN (9/9)**. `job.service.ts`
  queda con el mismo SHA-256 antes y después.
- Vecinos: 319 ficheros (los que nombran `job.service`, `canTransition`, `jobs.routes`, `'terminado'`, `en_curso`,
  `collect-rest`, `quotes.routes`, Parte L, 2010, 1900 o scrum195) → **2720 tests: 2632 pass · 0 fail · 88 skip**.
  Los 88 saltos son todos de banco (`QA_DB_TEST`, `LIBRO_PG_URL`, `SERIE_PG_URL`, `TRAMOS_PG_URL`).
- La propuesta de Parte L de arriba (S4) lleva «[PENDIENTE DE B2]»: cuando esta rama esté en `main`, esa línea ya
  describe `main`. La redacción del máster es de S0; aquí no se toca.

---

## SCRUM-2010d · B2 · PANTALLA: «Volver a en curso» en el «⋯» de la ficha (S4) · rama `scrum-2010b2-volver-a-en-curso-pantalla`

**Medido contra:** `origin/main` = `b2703a7ecd341692fab951de8a15dd98e1adb159` · 2026-12-11T12:30:13Z

**Skill UI:** cargada (yaqu-premium-ui), ANTES de tocar `public/`. 0 tokens, 0 `style=`, 0 CSS nuevo: el botón es
`btn-ghost btn-sm job-toolbar-btn-44`, como «Cerrar trabajo» y «Eliminar trabajo» en el mismo «⋯».

A9: sin fallo que generalice — en esta pieza no se me torció nada que haya medido; la única lección del día (una aserción de ausencia sin control positivo) es de la Pieza 2 de 2014 y va en su registro.

### El encargo y la firma, con su localizador

- Encargo del orquestador a S4, 11-dic: botón «Volver a en curso» en el «⋯» del trabajo, solo con
  `status==='terminado'`; `PATCH /admin/jobs/:id {status:'en_curso'}`; el 409 `invalid_transition` se muestra como
  los demás errores. Contrato: la sección «CONTRATO» de B2, arriba (#3639 `b2703a7ec`).
- Texto firmado por el fundador: `go-2010-reabrir` = «go» (`eventos.log`, 2026-12-11T07:16:35.528Z), transcrito en
  **SCRUM-2010 c.23383**. Registro: `docs/microcopy/2026-12-11-SCRUM-2010-volver-a-en-curso.md`.

### Qué cambia

| fichero | cambio |
|---|---|
| `public/dashboard/js/jobDetailView.js` | con `job.status === 'terminado'` (nunca cerrado), botón «Volver a en curso» (`data-volver-a-en-curso`) → `patchTrabajo({status:'en_curso'})`, el mismo ayudante de «Marcar terminado»: relee la ficha al acertar (sin aviso: sería un texto nuevo) y el fallo sale por `mensajeDeFallo` en la caja de estado. Sin puerta de rol, como «Marcar terminado» (la LECTURA de S1 en el contrato). |
| `public/dashboard/js/jobActionsRegistry.js` | `{ id: 'btnVolverAEnCurso', destino: 'overflow' }`. |
| `tests/scrum2010d-volver-a-en-curso-front.test.mjs` | nuevo: ①-③, catálogo de 3 mutaciones. |
| `docs/master/evidencias/SCRUM-2010/banco-volver-a-en-curso.mjs` | banco de navegador (yaqu.app +qa/46, solo GET; el PATCH se contesta en la máquina). |

Textos nuevos: **0** aparte del firmado. El censo de SCRUM-601 no cambia (medido por conjuntos contra
`origin/main`: 8/12/172 en los dos, 0 filas entran o salen).

### Rojo primero

`tests/scrum2010d-volver-a-en-curso-front.test.mjs` sobre `main` (dist compilado de `b2703a7ec`): **3 de 3 `not
ok`**, por la razón correcta (un trabajo terminado no ofrece el botón).

Mutaciones: catálogo → `tests/scrum2010d-volver-a-en-curso-front.test.mjs`.

### Verde, con su población

- `scrum2010d` 3/3 · `scrum2007b` 6/6 (el «⋯» vecino).
- Mutaciones (BASE sin mutar 3/3; runner que restaura los BYTES y lo comprueba): **3/3 MUEREN** (ofrecerlo
  también en cerrado · llevarlo a secundaria · mandar `terminado` en vez de `en_curso`).
- Vecinos: 247 ficheros (los que nombran `jobDetailView`, `jobActionsRegistry`, `JOB_ACTION_REGISTRY`,
  `renderJobDetailView`, 2010, `overflowMenu`, `en_curso`, `_microcopy`, SCRUM-601 o leen todo
  `public/dashboard/js`), 9 lotes, 0 ciegos → **2042 tests: 2005 pass · 0 fail · 37 skip**. Los 37 saltos son
  todos de banco (23 `QA_DB_TEST`, 13 `LIBRO_PG_URL`, 1 `SERIE_PG_URL`).

### Verificación en navegador (local; NO se cambia ningún estado)

`node docs/master/evidencias/SCRUM-2010/banco-volver-a-en-curso.mjs <salida> 96 [--arbol <rama>]`: yaqu.app,
cuenta +qa (merchant 46), trabajo 96 (Terminado), a **390 y 1280**. Todo lo que no es GET se ABORTA;
`PATCH /admin/jobs/96` se CONTESTA en el navegador. Fotos y medidas en
`D:/MILLONARIO/cobroFlash/qa-capturas/2010-b2/` (fuera del repo).

| | 390 | 1280 |
|---|---|---|
| antes: el «⋯» | Cerrar trabajo · Presupuesto del trabajo · Eliminar trabajo | igual (185×44) |
| después: el «⋯» | **Volver a en curso** (374×51) · Cerrar trabajo · Presupuesto del trabajo · Eliminar trabajo | igual (185×44) |
| cuerpo enviado | `{"status":"en_curso"}` | igual |
| 200 simulado | la ficha se relee | igual |
| 409 `invalid_transition` simulado | caja de estado: «No se pudo completar la acción» | igual |
| desborde horizontal · errores de página | no · 0 | no · 0 |

### Lo que NO entra

- Las dos notas de S6 sobre la tira de pestañas a 390 y «Todos» (c.23401/c.23402, «entran en B2») **no son de este
  encargo**, que es solo el botón: quedan para quien reparta.
- En yaqu.app, tras el merge: solo GET y pantallas. Pulsarlo en +qa/46 cambiaría el estado de un trabajo de QA;
  no se hace sin que el orquestador lo diga.

### Antes de entregar

- `npm run pre-push` **verde** (39 ficheros: guards:entrada 17 ficheros y los que tumban 170/170, 0 hallazgos,
  0 ciegos).
- **Sin empujar**: el push espera el sí nominal del fundador, que pide el orquestador.

---

## SCRUM-2010e · restos de PANTALLA: la tira de pestañas a 390 y «Reagendar» en la ficha (S2) · rama `scrum-2010e-pestanas-y-agendado`

**Medido contra:** `origin/main` = `d2b773ed181cab202895b77acb140d81c2f0bbdc` · 2026-12-11T14:32:21Z

**Skill UI:** cargada (yaqu-premium-ui), ANTES de tocar `public/`. 0 tokens nuevos, 0 `style=`, 0 componentes nuevos:
la tira sigue siendo `.data-card-tabs` (solo cambia su regla acotada a `.jobs-pantalla`) y el botón es
`btn-ghost btn-sm job-toolbar-btn-44`, como sus vecinos del «⋯».

A9: comprobación → `tests/scrum700-filtros-de-comentario.test.mjs`

(Lo que se me torció, y lo cazó la casa: el test quitaba los comentarios CSS con su propia regex; `pre-push` lo
paró con el trinquete de SCRUM-700 y pasó a `soloEjecutable`. Y `soloEjecutable` a secas es un filtro SIN SUELO: lo
paró `scrum719` (SCRUM-1395 ②, que `pre-push` no corre y sí el CI, como le pasó a 2014c), y quedó en `ejecutableDe`
con el selector que mira como ancla, más su ficha en `tests/_veredicto-mudez.json` (`npm run censo:mudez --
--escribir`: VIVO). Y el primer rojo de ② y ③ salió por
`MODULE_NOT_FOUND` —worktree recién creado, sin `dist`—: se compiló, se repitió y se leyó el motivo de cada rojo
antes de contarlo.)

### El encargo, con su localizador

- Encargo del orquestador a S2, 11-dic («restos de pantalla de Trabajos»), tareas 1 y 2.
- Tarea 1 · **c.23401** (S6) y **c.23402**: a 390 la tira de pestañas de la lista medía 561 px para 364; «Cerrado»
  asomaba 18 px y «Todos» nada, sin otra señal de que había más. Que quepan o se desplacen bien, sin desbordar la
  página, a 44 px.
- Tarea 2 · **c.23371** (defecto 5 de la auditoría de arriba): la ficha de un trabajo «Agendado» no tiene ninguna
  acción, y «Reagendar» solo está en el «⋯» de la lista. Arreglarlo con textos y estados que YA existen.

### Qué cambia

| fichero | cambio |
|---|---|
| `public/dashboard/css/styles.css` | `.jobs-pantalla .data-card-tabs`: `overflow-x: auto` (+ ocultar la barra) → `flex-wrap: wrap; overflow: hidden`. Si las pestañas no caben, bajan ENTERAS a un segundo renglón; cada una conserva `white-space: nowrap`, `flex-shrink: 0` y sus 44 px. Donde caben (1280) no cambia nada. El párrafo viejo que explicaba el desplazamiento se marca como historia. |
| `public/dashboard/js/jobsView.js` | solo el comentario de `JOBS_PESTANAS_DE_ESTADO`, que decía que a 390 «Terminado» y «Cerrado» cabían (no cabían: lo midió S6). |
| `public/dashboard/js/jobDetailView.js` | con `job.status === 'agendado'`, botón «Reagendar» (`data-reagendar`) → `abrirAgendarTrabajo(job, patchTrabajo)`: el MISMO modal y la misma petición que el «⋯» de la lista (`PATCH /admin/jobs/:id {status:'agendado', scheduledAt}`), y el mismo ayudante de la ficha (relee al acertar; el fallo sale por `mensajeDeFallo`). Sin puerta de rol, como en la lista. |
| `public/dashboard/js/jobActionsRegistry.js` | `{ id: 'btnReagendar', destino: 'overflow' }`. Al «⋯», como en la lista: las dos secundarias de la ley son `btnGasto` y `btnTerminar`. |
| `tests/scrum2010e-pestanas-y-reagendar.test.mjs` | nuevo: ①-③, catálogo de 4 mutaciones. |
| `docs/master/evidencias/SCRUM-2010/banco-pestanas-agendado-facturar.mjs` | banco de navegador (yaqu.app +qa/46, solo GET; todo lo demás se aborta). Mide también el destino de «Facturar el trabajo», que es SCRUM-2014d. |

**Textos nuevos: 0.** «Reagendar» es el literal del «⋯» de la lista desde SCRUM-727b, y el modal que abre ya se
titulaba así (`jobAgendar.js`); aquí cambia de sitio, no se estrena. Precedente de mover estos dos rótulos de sitio:
SCRUM-816 («la misma palabra cambiando de sitio», aprobado por el fundador el 7-sep-2026). **Estados nuevos: 0.**
Lo que la ficha de un agendado ya ofrecía y se conserva: «Abrir parte» relleno en la pestaña Partes (medido abajo).

### Rojo primero

`tests/scrum2010e-pestanas-y-reagendar.test.mjs` sobre los cuatro ficheros de `origin/main` (con `dist` compilado):
**0 de 3**, por la razón correcta: ① «la tira no se parte», ② «la ficha de un trabajo agendado no ofrece
«Reagendar»», ③ (no hay botón que pulsar).

Mutaciones: catálogo → `tests/scrum2010e-pestanas-y-reagendar.test.mjs`.

### Verde, con su población

- `scrum2010e` 3/3.
- Mutaciones (BASE sin mutar 3/3; runner que aplica cada una, corre SOLO el test que la declara y restaura los
  BYTES comprobándolo con `Buffer.compare`): **4/4 MUEREN** (la tira vuelve a desplazar · ofrecerlo en todo
  estado no cerrado · llevarlo a secundaria · el botón no abre nada).
- Vecinos: 508 ficheros (los que nombran `jobDetailView`, `jobActionsRegistry`, `JOB_ACTION_REGISTRY`, `jobsView`,
  `styles.css` o montan `_banco-vistas`), 13 tandas de 40, 0 ciegas → **4132 tests: 4120 pass · 0 fail · 12 skip**.
  Los 12 saltos son de banco (10 `LIBRO_PG_URL`; 2 `QA_DB_TEST` o `LIBRO_PG_URL`), leídos en el TAP.

### Verificación en navegador (local; NO se escribe nada)

`node docs/master/evidencias/SCRUM-2010/banco-pestanas-agendado-facturar.mjs <salida> 86 112 [--arbol <rama>]`:
yaqu.app, cuenta +qa (merchant 46), lista de Trabajos y ficha del trabajo 86 (Agendado, cita pasada del 18-nov), a
**390 y 1280**. Chrome sin `--force-color-profile=srgb` (nunca-mas §5). Cada paso arranca de una carga limpia (la
primera pasada dejaba el «⋯» del paso anterior abierto en la foto siguiente: era del banco, no del producto). Todo lo
que no es GET se ABORTA y se apunta: en cada modo, 6 veces `POST /admin/entorno` (lo que la página manda al cargar),
ninguna de un botón. «Reagendar» se pulsa para ABRIR el modal y no se confirma.
Fotos y medidas en `D:/MILLONARIO/cobroFlash/qa-capturas/2010e/{antes,despues}/` (fuera del repo). El «antes» es
producción (`/health` = `d2b773ed1`, el mismo `origin/main`).

| | 390 antes | 390 después | 1280 antes = después |
|---|---|---|---|
| la tira | 364 px visibles, 561 de contenido: **desplaza** | 364×92, dos renglones, **no desplaza** | 982×52, un renglón |
| pestañas enteras a la vista | 3 de 5 (Cerrado y Todos fuera) | **5 de 5** | 5 de 5 |
| alto de cada pestaña | 44 | 44 | 52 |
| desborde de la página | no | no | no |
| ficha del 86: cabecera | «+ Gasto» · «⋯» | igual | igual |
| ficha del 86: el «⋯» | Presupuesto del trabajo · Eliminar trabajo | **Reagendar** (374×51) · Presupuesto del trabajo · Eliminar trabajo | después: **Reagendar** (185×44) · … |
| «Reagendar» → modal | — | «Reagendar», con la cita guardada (18/11/2026 18:30) | igual |
| errores de página | 0 | 0 | 0 |

### Lo que NO entra

- **c.23402 ②**: «Todos» ≠ la suma de las cuatro pestañas porque «Por hacer» incluye En curso. Es una decisión del
  fundador (y, si va texto, firma): no se toca.
- Subir «Reagendar» a la cabecera como secundaria o primaria: cambiaría la ley de la escalera (`jobNextAction`, guard
  de SCRUM-823 en las dos pantallas). Para un agendado, el paso del día sigue siendo «Abrir parte».
- En yaqu.app, tras el merge: solo GET. Confirmar un «Reagendar» en +qa/46 cambiaría la cita de un trabajo de QA; no
  se hace sin que el orquestador lo diga.

### Antes de entregar

- `npm run pre-push` **verde** (39 ficheros: guards:entrada 17 y los que tumban 22, 0 hallazgos, 0 ciegos), y los 5
  de árbol entero que solo corren en el CI (195, 414, 694, 710b, 737): 38/38.
- Los de declaración que tumbaron el CI de 2014c (`scrum719`, `scrum810`, `scrum810b`) y el censo de textos
  `scrum601`, con el test: **60/60**.
- Los 275 tests que barren el árbol (`readdirSync`, `ls-files`, `globSync`…), 7 tandas, 0 ciegas: **2464 tests: 2457
  pass · 1 fail · 6 skip**. El fallo es `scrum351` (CONTROL NEGATIVO de la topología de `node_modules`): recorre TODOS
  los worktrees de ESTA máquina y encuentra 30 `node_modules` rotos de otras sesiones. Es del entorno, no de la rama:
  sale igual en el árbol de SCRUM-2014d (que solo cambia un `click`) y en el CI no hay otros worktrees.
- **Sin empujar**: el empuje lo hace el orquestador tras revisar el diff.

---

## SCRUM-2010f · S0 · `terminado → en_curso` entra en el máster (Parte L, Job)

El fundador lo firmó el 2026-12-22T23:06:31Z («Sí a las 3», tarjeta `cambios-master-21dic`). Solo entra esa transición: el
resto de la propuesta de arriba («Por hacer» como un solo estado visible, la fecha como dato) no iba en la tarjeta y NO se
ha escrito en el máster. La cita entera y el antes → después, en `docs/master/SCRUM-2048.md`, tramo f.

---

## SCRUM-2010g · «Por hacer» enseña solo lo no empezado (S4) · rama `scrum-2010g-por-hacer-solo-lo-no-empezado`

**Medido contra:** `origin/main` = `4942b9dfdcc8684ba9905f87c0439473de0819d7` · 2026-12-23T15:06:03Z

(La rama sale de `0f93c4acc`, la de SCRUM-2127b, que toca las mismas líneas y aún no está en `main`.)

**Skill UI:** cargada (yaqu-premium-ui). 0 tokens, 0 clases, 0 CSS y 0 textos nuevos: cambia qué trabajos cuenta una pestaña.

A9: sin fallo que generalice — decisión de producto nueva, no el arreglo de un defecto.

**Decisión:** «Sí, solo lo no empezado» (fundador, tarjeta `por-hacer-2010`, 2026-12-23T14:21:28Z; SCRUM-2010 c.24184).
Cierra lo que quedó fuera en SCRUM-2010e (c.23402 ②): las pestañas no sumaban lo que dice «Todos».

### Qué cambia

`jobsView.js`: desaparece la lista de tres estados (`JOBS_POR_HACER`) y queda una sola, `JOBS_ESTADO_POR_HACER`
(`pendiente_agendar`, `agendado`), para la pestaña y para el estado. Los estados guardados y sus nombres (Parte L) no cambian.

**Sin nada por hacer y con trabajos en curso**, Trabajos sigue abriendo en «Por hacer 0»: arriba «Para hoy» y «Por
cobrar», la tira con «En curso N» y, en la lista, el texto que ya había para un filtro vacío («No hay trabajos con ese
filtro.»). Lo fija el caso ③ del test. Al empezar un trabajo desde «Por hacer», ese trabajo pasa a «En curso».

### Rojo primero

`tests/scrum2010g-por-hacer-solo-lo-no-empezado.test.mjs` sobre el producto de antes: 0 de 3 («Por hacer 7 · En curso 3 ·
Terminado 1 · Cerrado 1» para «Todos 9»). Con el cambio, 3 de 3.

Mutaciones: catálogo → `tests/scrum2010g-por-hacer-solo-lo-no-empezado.test.mjs`.

### Cambio de exigencia DECLARADO (sí del orquestador, 23-dic): solo la cuenta, siempre por igualdad exacta

| sitio | antes | después |
|---|---|---|
| `scrum1725` ① | Por hacer 2 | Por hacer 1 |
| `scrum1725` ② al entrar | agendado, en_curso | agendado |
| `scrum1725` ③ «Pendiente» en «Por hacer» | agendado, en_curso | agendado |
| `scrum2009` ① | Por hacer 6, con los 2 en curso | Por hacer 4, sin ellos |
| `scrum2009` ② | «Todos» 7; volver a «Por hacer» 6 | «Todos» los mismos 7; volver, 4 |
| `scrum2010-cuatro-estados-b1` ① y su control | Por hacer 5 | Por hacer 3 |
| `guard-lista-trabajos-917` ⓪ y A.4 | 7, «Por hacer» o «En curso» | 6 (recuento de la misma siembra), solo «Por hacer» |

### Dónde mira la prueba (misma autorización): pulsa «Todos» y NO cambia ninguna aserción

Miraban una fila en curso dando por hecho que estaba en la pestaña de entrada, y salían CIEGAS: `scrum1562d`, `scrum1562f`,
`scrum1725j` (su contador de «⋯» se pone a cero antes de pulsar, porque la primera pintura ya creó los suyos), `scrum1751` y
`guard-lista-trabajos` (de 8 filas pasa a 16; su mínimo de 10 sigue igual).

Cada una sigue cayendo por lo suyo:

| prueba | mutación | qué cae |
|---|---|---|
| `scrum1562d` | «Ver detalle» no abre en la fila en curso | 3 casos |
| `scrum1562f` | «Ver detalle» dentro de `.jobs-acciones` en la fila en curso | 2 casos |
| `scrum1725j` | el albarán vuelve a la fila en curso | los 2 casos ③ |
| `scrum1751` | el fallo del alta desde la lista no se dice | su caso |
| `guard-lista-trabajos` | la fila no respeta el desplegable | 2 hallazgos (abrir y marcar navegan) |
| 1725, 2009, 2010-b1, 2010g, guard 917 | vuelve la regla de antes | los de la tabla de arriba |

Mutaciones: catálogo → `tests/scrum1562d-trabajos-con-teclado.test.mjs`.
Mutaciones: catálogo → `tests/scrum1562f-ver-detalle-fuera-de-acciones.test.mjs`.
Mutaciones: catálogo → `tests/scrum1751-aviso-de-visita-nueva.test.mjs`.
Mutaciones: catálogo → `tests/scrum1725j-lista-lavado.test.mjs`.

La de `guard-lista-trabajos` no cabe en un catálogo (es un guion de navegador, no un test) y se corrió a mano el 23-dic:
quitar de `jobsView.js` la línea `if (e.target.closest('[data-fila-no-navega]')) return;`.

### Verde, con su población

- Los 48 ficheros de `tests/` que nombran `jobsView` o `renderJobsView`: 442 de 442, 0 saltos.
- Navegador, 390 y 1280: `guard-lista-trabajos-917` (60 comprobaciones, las mismas que antes del cambio),
  `guard-lista-trabajos` y `guard-escalera-por-estado`, los tres con salida 0.
