# El margen en vivo del editor de presupuestos (solo el dueño)

**Aprobado por el orquestador por delegación del fundador** el 3-dic-2026 — SCRUM-1656 comentario 23145
(uso nº37 de la delegación: plan y literales) y el último comentario del mismo ticket con el uso nº39 (el
singular), sobre la propuesta de S2 para SCRUM-1902 (hotfix del piloto, SCRUM-1893).

## Textos aprobados, literales

- M1 · cifras: «Costes {X} · Documento {Y} · Margen {Z}%» (nº37)
- M2 · aviso, N ≥ 2: «faltan costes en {N} líneas» (nº37)
- M3 · aviso, N = 1: «falta el coste en 1 línea» (nº39)

Semáforo (nº37): ROJO < 0 % · ÁMBAR 0–15 % · VERDE ≥ 15 %. Con costes que faltan, sin color; sin base del
documento, sin panel (nº39, conducta aprobada).

## Dónde se pintan

- `public/dashboard/js/quoteMargen.js`, `textosMargenEnVivo` (M1–M3) y `UMBRALES_MARGEN_EN_VIVO_N37_C23145`.
- `public/dashboard/js/quotesView.js`, `pintarMargenEnVivo`: bloque `data-panel="margen-en-vivo"` del editor,
  encima del total, solo con `puedeVerEconomia`. Nunca en la vista previa, el payload ni el PDF.
