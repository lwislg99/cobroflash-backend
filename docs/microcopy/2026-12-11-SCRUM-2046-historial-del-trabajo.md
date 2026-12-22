# La pestaña «Historial» del trabajo · SCRUM-2046

**Aprobado por el orquestador por delegación del fundador** el 2026-12-11 — SCRUM-1656 comentario 23479 (y los comentarios 23483, 23485 y 23486, junto a su texto).

Es una firma del orquestador (delegación general de SCRUM-1656 c.21978), NO del fundador. Los propuso S2 y los
escribe aquí la sesión que los aplica (S2). Los números de comentario los dio el orquestador por mensaje.

## Textos aprobados, literales

Rótulo de la pestaña (c.23479):

> Historial

Sin nada apuntado (c.23479):

> Aún no hay cambios apuntados en este trabajo.

Asignar (c.23479):

> {quién} asignó el trabajo a {técnico}

Quitar (c.23479):

> {quién} quitó a {técnico}

Reasignar (c.23479):

> {quién} pasó el trabajo de {técnico} a {técnico}

Estado (c.23479):

> {quién} cambió el estado de {antes} a {después}

Cita (c.23479):

> {quién} cambió la cita al {fecha y hora}

Alta (c.23479):

> {quién} creó el trabajo

Primer parte (c.23483):

> {quién} empezó el trabajo

Cita quitada (c.23485):

> {quién} quitó la cita

No se pudo leer (c.23486):

> No se pudo cargar el historial.

Viven en `public/dashboard/js/jobHistorial.js` (`TEXTOS_HISTORIAL_DEL_TRABAJO`); el rótulo, en el `<h3>` de la
sección (`public/dashboard/js/jobDetailView.js`). {antes} y {después} son las etiquetas ya firmadas de los estados
(`jobStatusMeta`, api.js).

## Comportamientos firmados con ellos (c.23485 y c.23486)

- {quién} sin nombre no se escribe: la frase empieza por su verbo («Asignó el trabajo a Ana»).
- «Pasó el trabajo de X a Y» solo si sale uno y entra uno. Con varios, una frase por técnico.
- Un cambio entre dos estados que se leen igual («Por hacer») no se pinta; la cita tiene su propia fila.
- No salen `operario_asignado` ni `tipo_operacion_elegido`. Los gastos y las horas salen desde el 21-dic-2026, con
  las frases de SCRUM-2046 c.23867.
