# SCRUM-1945 · Fotos del parte v2: visor en modal + «Quitar» en borrador

Versión: Hotfix del piloto 2 (SCRUM-1937)

## APÉNDICE · tramo 1 (S2, 4-dic-2026) — A MEDIAS, sin empujar

- MEDIDO: el albarán NO tiene DELETE de adjunto (el único DELETE de attachment es el de documentos del
  cliente, solo admin). → `DELETE /admin/partes/:id/fotos/:fotoId` NUEVO y aditivo, calcado del DELETE de
  tramos: `findParte` → `puedeEditarContenido` (409 `parte_locked`, la foto se queda) → `deleteMany` con
  merchantId + entityType 'parte' + entityId = este parte (0 filas = 404). Declarado del técnico en
  `adminRouteDeclarations.ts`; censo de SCRUM-992 de 18 a 19.
- Pantalla (`parteFotos.js`): la miniatura pasa a ser un botón que abre el visor (modal de la casa con
  `cabeceraModal`): ✕, fuera, Esc, «atrás» (pushState/popstate), ‹ ›, deslizar. En el parte (borrador y
  firmado) y en la pestaña «Fotos» del trabajo (por grupo). «Quitar» bajo cada foto solo en borrador, con
  confirmación. CSS en styles.css (bloque SCRUM-1945).
- Textos: 3 nuevos firmados por delegación (SCRUM-1656 c.23193, firma nº51): «Foto anterior», «Foto
  siguiente», «¿Quitar esta foto del parte?». Reutilizados: «Fotos», «Quitar» (c.23182), «Cerrar».
- Rojo primero: `tests/scrum1945-fotos-visor-y-quitar.test.mjs`, 10 de 12 en rojo antes de la pantalla.
  Después, 29 pasan, 0 fallan y 3 se saltan (1945 + 1938 + 992); los 3 saltados son los de RUTAS, que
  piden `LIBRO_PG_URL`.
- Mutaciones: catálogo → tests/scrum1945-fotos-visor-y-quitar.test.mjs (3 declaradas, SIN correr aún).

## FALTA

1. RUTAS contra Postgres desechable (`LIBRO_PG_URL`), sin correr.
2. Correr las 3 mutaciones del catálogo y demostrar el rojo del estructural del DELETE contra origin/main.
3. `npm run pre-push`, guards:entrada, control del sufijo, push (el PR lo abre el bot).
4. Fila de microcopy en `docs/microcopy/` para la firma nº51, y verificación en yaqu.app (+qa/46).
