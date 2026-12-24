# SCRUM-1590 — Dos marcas ya firmadas dicen dónde consta su firma

**Puesto:** S2 · **Rama:** `scrum-2160c-total-siempre-a-la-vista` (mismo PR que SCRUM-2160c, por encargo) · 24-dic-2026
**Medido contra:** `origin/main` = `388dd0a093c306f25aab0d0c61f69f0e28960b99` · 2026-12-24T03:26:52Z
A9: sin fallo que generalice — faltaban dos líneas de comentario que el ticket ya daba escritas.

**Skill UI:** no cargada · solo comentarios: ni un texto ni un estilo cambia.

**Qué cambia.** `public/dashboard/js/reportsView.js` y `public/dashboard/js/jobRailBlocks.js` llevan junto a su marca la línea
`Consta en: SCRUM-1502 comentario 20514`. La firma se ha comprobado en `docs/master/SCRUM-1502.md` (tramo 1502d, filas 2 y 3
de ese comentario); el comentario de Jira no se ha vuelto a abrir.

**Los dos trinquetes bajan**, con el número que han dado ellos al correr: `SIN_RESPALDO` de 8 a 6 (scrum921c) y
`SIN_PROCEDENCIA` de 7 a 5 (scrum387).

| Aceptación | Dónde se ve |
|---|---|
| Las dos marcas ya no salen en `congeladas()` | `tests/scrum921c-firma-con-respaldo-en-codigo.test.mjs`, en verde con 6 |
| `scrum921c` y `scrum387` en verde con el número bajado en el mismo PR | los dos ficheros de prueba |
| Por este ticket, en `public/` solo cambian dos líneas de comentario | los dos `.js` del diff |
