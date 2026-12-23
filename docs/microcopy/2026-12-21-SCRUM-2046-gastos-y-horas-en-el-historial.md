# Los gastos y las horas en el Historial del trabajo · SCRUM-2046

**Aprobado por el orquestador por delegación del fundador** el 2026-12-21 — SCRUM-2046 comentario 23867.

Es una firma del orquestador (delegación general de SCRUM-1656 c.21978), NO del fundador. Los propuso S2 y los
escribe aquí la sesión que los aplica (S2).

## Textos aprobados, literales

Un gasto:

> {quién} apuntó un gasto: {concepto}, {importe}

Unas horas:

> {quién} apuntó {duración} en el parte {número}

El reloj en marcha:

> {quién} puso en marcha el reloj en el parte {número}

Viven en `public/dashboard/js/jobHistorial.js` (`TEXTOS_HISTORIAL_DEL_TRABAJO`).

## Comportamientos decididos con ellos

- Sin {quién}, la frase empieza por el verbo, igual que las ya firmadas (c.23867).
- {duración}: el formato que ya enseña el parte, «3 h 30 min» (c.23867).
- {número}: el número entero, como lo enseña la app en el resto de pantallas («PT-2026-001»). El «12» del ejemplo
  firmado era solo un ejemplo (orquestador, encargo a S2 del 21-dic-2026, por mensaje).
