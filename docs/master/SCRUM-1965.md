# SCRUM-1965 · S3 · contrato de `GET /admin/customers/:n/silencio` en el censo táctil

**Medido contra:** `origin/main` = `b2703a7ecd341692fab951de8a15dd98e1adb159` · 2026-12-11T12:18:26Z

Puesto S3, rama `scrum-1965-contrato-silencio-censo`, worktree `C:/yaqu-wt/s3-11dic-1965`, por encargo del orquestador de Luis (petición de J por «Entre CEOs», 12:04Z). Rama de #3586 (J2, SCRUM-1954): `scrum-1954-ficha-silencio` @ `7cae08c17c474fae30d51c7af82213f9f1be11c1`, leída, no tocada.

**Carril:** `scripts/_datos-del-censo.mjs` es de S3 (`docs/equipo/dos-equipos.md` §3, su fila propia; `git log` del fichero: SCRUM-1560 y SCRUM-1005d, los dos de S3). El test `tests/scrum1560-…` también (SCRUM-1560, `area-s3`).

**Lo que dice el servidor (leído en `origin/main`, no en la cita):** `src/modules/messaging/app/routes/silencio.routes.ts` monta `router.get('/:id/silencio', …)` bajo `/admin/customers` (`src/app.ts:610`). El 200 es `res.json({ silenciado: r.silenciado, desde: r.desde })`; `EstadoDeSilencio` (`src/core/envios/silencio.ts:28`) tipa `desde: string | null`, y es `null` sin silencio (`:46`). 404 `{ error: 'not_found' }` y 503 `{ error: 'silencio_no_comprobable' }` no se sirven en el banco. La cita de J (`{silenciado, desde|null}`) cuadra.

**Qué:**
- `scripts/_datos-del-censo.mjs`: el contrato que propuso J2 en la descripción del ticket, sin cambiar la forma: `objeto`, claves `silenciado` y `desde`, `fuente` = `silencio.routes.ts`, `get` = `/:id/silencio`, dato `{ silenciado: false, desde: null }` (`comprobarForma` mira `k in valor`, así que `null` cumple). Va junto al de `/documentos`, marcado `// J2: SCRUM-1954`.
- `tests/scrum1560-datos-de-muestra-con-forma.test.mjs`: un caso nuevo, «SCRUM-1965 · /admin/customers/:n/silencio tiene contrato, con las claves del res.json de su router». Son dos sondas que no se miran entre sí: el contrato y las claves del único `res.json({…})` del router, leído sin comentarios (`soloCodigo`). Si hay 0 o más de un `res.json({…})`, o salen menos de 2 claves, cae CIEGO y no da verde.

**Rojo primero (`node --test tests/scrum1560-…`, con `npm run build` antes):**

| árbol | contrato | resultado |
|---|---|---|
| main `b2703a7ec` + caso nuevo | sin | **12/13 ✖** · cae el caso nuevo con «🔴 sin contrato para /admin/customers/7/silencio» |
| main + caso + contrato | con | 13/13 ✔ |
| main + `7cae08c17` (merge sin commit en un worktree desechable, ya retirado) | sin | **11/12 ✖** · cae «en el banco…» (`:267` en main) con `actual: [ '/admin/customers/:n/silencio' ]`, el rojo de la descripción |
| main + `7cae08c17` + esta rama | con | **13/13 ✔**, incluido «ninguna vista pinta undefined/NaN» con el dato de muestra |

El merge de `7cae08c17` sobre main da **un conflicto** en `scripts/_sin-consumir-declarados.json`: la rama de #3586 aún declara `GET /admin/ia/disponible`, que main ya no declara, y main declara las tres rutas del silencio como «sin consumir» (SCRUM-1915). Para medir se tomó el lado de main; no afecta a `scrum1560`. Es de J2 resolverlo en su rama.

**Mutaciones: catálogo → `tests/scrum1560-datos-de-muestra-con-forma.test.mjs`** (③ y ④ de `MUTACIONES_QUE_ME_TUMBAN`). Corridas a mano sobre el commit `13da1fbea85810f74606eea74448970b8f24e7b2`, con la BASE antes (13/13): ③ el servidor renombra `desde` a `silenciadoDesde` → cae el caso nuevo (12/13); ④ el contrato deja de casar con su ruta → cae el caso nuevo y «cada contrato…» (11/13). Las dos se restauraron y se compararon byte a byte con los bytes leídos antes de mutar (`true`/`true`). `meta-guard-mutaciones.mjs --solo-censo`: exit 0, y ③ sale en la lista de mutaciones de la frontera src ↔ dist, que es informativa.

**Población:** los 27 tests que importan `_datos-del-censo` (`git grep -l`) dan 151/151, 0 saltados.

**Lo que esto NO mide:** el verde del obligatorio de #3586. Lo mide su CI cuando J2 traiga main a su rama: tiene el conflicto de arriba y su otro rojo (`scrum451`), que es de J2. Tampoco mide el POST ni el DELETE, que van detrás de un clic y el banco no los pide al montar. Y con `silenciado: false` el banco no pinta la píldora «Silenciado»: mide la ficha de un cliente sin silenciar.

A9: aviso → cicatriz S3 «Inyecté las dos mutaciones de SCRUM-1965 antes de commitear el arreglo (A23 casilla 9); no se perdió nada porque mi guion restauraba desde los bytes leídos y lo miré con `git status`, y las repetí sobre el commit.» — no se pudo comprobar: es el orden en que tecleo, y ningún guard sabe si había un commit antes de inyectar.
