# SCRUM-1945 · Fotos del parte v2: visor en modal + «Quitar» en borrador

**Medido contra:** `origin/main` = `94ede414ab316817db4d97b279b9396dd1e07814` · 2026-12-04T15:29:04Z (cabecera `Date` de GitHub)

Versión: Hotfix del piloto 2 (SCRUM-1937)

**Skill UI:** cargada (yaqu-premium-ui, por la sesión del tramo 1: consta su invocación en el jsonl
3904c7ca; tokens de styles.css/DESIGN.md; un visor modal con `cabeceraModal`, el modal de la casa, y
«Quitar» bajo cada foto; no es un rediseño).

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

## APÉNDICE · tramo 2 (S2, relevo, 4-dic-2026) — rematado y empujado

- Rama al día: merge de origin/main 94ede414a (SCRUM-1943, panel; no toca nada de este ticket).
- RUTAS contra Postgres desechable (loopback 127.0.0.1:55432, base `yaqu_libro_test`, esquema desde
  `prisma migrate diff --from-empty`: 37 modelos = 37 tablas): los tres ficheros (1945 + 1938 + 992),
  **32 pasan, 0 fallan, 0 saltados** (antes, 3 saltados). Entre ellos «SCRUM-1945 · RUTAS: quitar en
  borrador, 409 en firmado (la foto SE QUEDA), tenencia, rol e histórico del trabajo».
- Mutaciones (base sin mutar: 11 pasan, 0 fallan, sin banco): las 3 del catálogo en ROJO, 0 sobreviven —
  #1 sin el candado del DELETE cae «el DELETE de una foto cierra con 409…»; #2 sin el `confirm` cae
  «QUITAR en borrador: pregunta antes…»; #3 con «Quitar» siempre caen «FIRMADO: el visor abre, pero no
  hay «Quitar»» y «el TRABAJO: la pestaña «Fotos»…, y sin «Quitar»». Árbol restaurado (`git status` vacío).
- Rojo contra main: con `partes.routes.ts` de origin/main (sin el DELETE), el estructural del DELETE da
  0 pasan · 1 falla.
- Mutaciones: catálogo → tests/scrum1945-fotos-visor-y-quitar.test.mjs
- pre-push: el trinquete de SCRUM-1194d pedía declarar el par del DELETE nuevo (`ESTADOS_PARTE`): se
  declara en DECLARADOS con el mismo motivo que el DELETE de tramos (estado leído para el candado; el
  DELETE no lleva cuerpo). El guard no se toca.
- Microcopy: `docs/microcopy/2026-12-04-SCRUM-1945-visor-y-quitar-foto.md` (firma nº51, c.23193).

A9: comprobación → `tests/scrum1945-fotos-visor-y-quitar.test.mjs`

## FALTA

1. Verificación en yaqu.app (+qa/46) tras el despliegue del merge.

## 8-dic · la cola a verde (S3)

- Merge de `origin/main` (50787fcf7), limpio.
- Rojo REAL de la rama en el CI del 4-dic: **scrum337** (el `attachment.deleteMany` nuevo de
  `DELETE /admin/partes/:id/fotos/:fotoId` sin contestar) y **scrum419** (el test gateado nuevo sin
  declarar, 226 vs 225). Curado en el DATO, como piden los dos guards: la pregunta de 337 CONTESTADA
  (acción manual en borrador, ni prueba vencida ni inactividad) y el gateado declarado con su motivo.
- El rojo de «meta-guard · parte 3 de 3» no es de la rama: presupuesto del job (scrum757 cortado a los
  360 s, 14 mutaciones sin juzgar en scrum976 y vigia-atascados).
- Local tras el arreglo: scrum337 + scrum419 (18/18) · scrum411 + 652d + 683b + los de la rama (70 pass, 2 skip, 0 fail).
