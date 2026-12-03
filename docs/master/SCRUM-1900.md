# SCRUM-1900 · Obra B: abrir el primer parte es empezar el trabajo

## SCRUM-1900c · S2 · el front: sin «▶ Empezar», una sola puerta al parte

**Medido contra:** `origin/main` = `a0d577eb3c0be9d12e6b00a2ab1a6bfa6ceb18b0` · 2026-12-03T07:57:54Z

**Versión:** Hotfix del piloto (SCRUM-1893). Puesto: S2 (front), relevo del 3-dic.

A9: comprobación → `tests/scrum1900c-abrir-parte-es-empezar.test.mjs`

Mutaciones: catálogo → `tests/scrum1900c-abrir-parte-es-empezar.test.mjs`

> ⚠️ **Este fichero puede crearlo también S1** (servidor, la transición de SCRUM-1900b, sin empujar al
> escribir esto). Quien entre SEGUNDO en `main` resuelve el add/add CONCATENANDO: el tramo de S1 delante
> y este detrás, sin tocar una línea del otro. Este PR no se empuja hasta que S1 confirme, vía el
> orquestador, que su transición de servidor está empujada: sin ella, «Abrir parte» en un trabajo
> agendado crearía el parte SIN empezar el trabajo.

**Decisión:** variante B (SCRUM-1900 c.23099): el servidor pasa el trabajo a `en_curso` al crear su
primer parte, y el paso «▶ Empezar» desaparece. Mismo criterio y mismo rótulo en lista y ficha
(SCRUM-1900 c.23098). Plan aprobado por el orquestador por delegación del fundador en SCRUM-1656
c.23114 (uso nº29, que firma también el aviso A1) y el peso del botón en la lista en c.23119 (uso nº30).
**Skill UI:** cargada la norma (yaqu-premium-ui: dos pantallas, patrones existentes, sin tokens nuevos).
**Microcopy:** `docs/microcopy/2026-12-03-SCRUM-1900-aviso-agendado-otro-dia.md`.

**SCRUM-1909 queda absorbido** (registro en `docs/master/SCRUM-1909.md`): «▶ Empezar» escribía en un clic
una transición que la FSM no deja deshacer. El botón ya no existe.

### La pieza

- `jobNextAction.js`: sale el peldaño `agendado → 'empezar'` y el `kind` `empezar`. La escalera de un
  agendado no propone nada: su paso es el parte, que no es de la escalera.
- `jobDocsReparto.js`: **LA puerta al parte**, `abrirParteDelTrabajo`, una función para la lista y la
  ficha. Pide frescos los partes y el comercio; abre el borrador de HOY (en la zona del negocio) si lo
  hay; si no, crea — avisando antes si el trabajo estaba agendado para OTRO día (A1) o si es otra visita
  (SCRUM-1751). Sin comercio no decide ni crea. `ESTADOS_CON_PUERTA_AL_PARTE` = sin agendar, agendado,
  en curso. ⚠️ **Cambio de conducta en la LISTA**: antes reabría CUALQUIER borrador del trabajo (también
  el de una visita de otro día); ahora la regla estricta de la ficha (aprobado en c.23114).
- `jobsView.js`: fuera «▶ Empezar» de la fila y del «⋯». «Abrir parte» en los tres estados; relleno
  sólo donde es el paso de hoy (en curso, y agendado PARA HOY), con contorno en sin agendar y agendado
  otro día: la regla viva de SCRUM-1739 c.22030, una rellena por tarjeta (c.23119). «Agendar» baja al
  «⋯», primero y con su identidad `data-accion="escalera"`, como el albarán de EN CURSO en 1725j.
- `jobDetailView.js`: fuera el ejecutor del PATCH `en_curso`. La puerta de la sección Partes dice
  «Abrir parte» (N1, antes «+ Nuevo parte», N9) y va rellena en los tres estados (una por pantalla);
  en terminado se sigue ofreciendo, con contorno.

### Las pruebas

`tests/scrum1900c-abrir-parte-es-empezar.test.mjs`, 14 casos sobre el banco de vistas: ① los tres
estados y el mismo rótulo en las dos pantallas, sin «Empezar»; ② cuándo se avisa (sólo agendado de otro
día), el «hoy» de la zona del negocio (caso frontera Madrid/UTC), falla cerrado sin calendario, la fecha
«5 de diciembre»; ③ el aviso en la ficha: texto firmado sin crear, «Cancelar» no crea y devuelve el
botón, aceptar crea UNO y lo abre; ④ la misma frase y la misma decisión desde la lista; ⑤ el agendado
de hoy crea directo, el borrador de hoy se abre sin aviso; ⑥ sin comercio, nada.

- **Rojo-primero** en un árbol limpio de `origin/main` (`c2097bc69`) con `dist` y el test copiado:
  11 de 14 caen por su motivo (`ESTADOS_CON_PUERTA_AL_PARTE is not iterable`, «la fila pendiente_agendar
  tiene 0 «Abrir parte»», «la ficha dice «+ Nuevo parte»», «no avisa»…). Los 3 que pasan son controles
  de no-regresión (hoy crea directo, borrador de hoy, sin comercio): su vida la prueban las mutaciones.
- **Mutaciones**: las 8 del catálogo tumban su caso (puerta sólo en curso, A1 que nunca sale, falla
  abierto sin calendario, «hoy» en UTC, «Cancelar» que acepta, borrador de hoy ignorado, «05 de
  diciembre», sin comercio decide igual).
- **Re-especificados, cada uno con su cita en la línea** (la decisión cambió la espec; ninguno se
  debilita: donde la espec vieja cae se exige ahora su AUSENCIA):
  · `scrum823`: el agendado ya no propone nada (ni documentos, ni «▶ Empezar»); se exige la ausencia de
    «Empezar» en las tres piezas; fuera de la lista de rótulos de la escalera. Veredicto de
    `censo:mudez` renovado para este fichero (sigue VIVO).
  · `scrum1700`: ① «Abrir parte» también en el agendado; ③ los borradores llevan fecha (regla estricta)
    y caso NUEVO: un borrador de otro día NO se reabre, se crea el de hoy.
  · `scrum1725j`: el agendado lleva «Abrir parte» primero y sin acción de escalera.
  · `scrum1739`: el paso de los agendados es «Abrir parte»; la rellena sigue siendo UNA y la del paso de
    hoy; «Agendar» fuera de la fila. Su mutación del orden se re-ancló (mismo defecto: «Ver detalle»
    delante de su paso, que ya no vive en la caja).
  · `scrum1749`: la ficha rellena «Abrir parte» en los tres estados; sin «▶ Empezar».
  · `scrum1694`: N9 → N1 en la ficha. `scrum412`: fuera la declaración de `bSiguiente` (ya no hay
    primaria de escalera en la fila); la de `bParte`, a los tres estados. `scrum1215i`: la marca de
    firma de «Cancelar».
  · **Guards de navegador** (fuera de `npm test`): `guard:escalera-por-estado` — ① lee «Agendar» del
    «⋯» en el sin agendar (como 1725j hizo con EN CURSO), ② lo pulsa ahí, ②-bis exige que «▶ Empezar»
    NO exista en ninguna de las dos y que «Abrir parte» sí (control positivo); medido en rojo
    devolviendo un «▶ Empezar» al «⋯»: cae nombrándolo. `guard:lista-trabajos-917` — C.1 pulsa «Agendar»
    en el «⋯» y exige el agendado de otro día sin «Empezar» y con «Abrir parte» en contorno; C.2, la
    tabla del «⋯». En `main` los dos daban 0; en esta rama, 0.
- **Regresión**: los 148 ficheros de `tests/` que leen las cuatro piezas o montan su vista, más el
  nuevo → 1.283 verdes, 0 rojos, 1 saltado (gateado, el mismo de la base), sobre el árbol ya fusionado
  con `a0d577eb3`. Por el camino: 1395b (veredicto de mudez caducado por `scrum823`; renovado, sigue
  VIVO) y SCRUM-237 (mi `const codigo` nuevo en `scrum823` le quitaba a otra negación su rastro de
  «fuente leída»; renombrada la mía, vuelve a ESTRUCTURAL como en `main`). `guards:entrada` → 0; los 5 de
  árbol entero y los de firma y microcopy (514, 921c, 1215g, 1215i, 757, 1387, 1415, 563, 745) → 162/162.
