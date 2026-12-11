# SCRUM-1995 · Pestaña «Fotos» del trabajo: decir por qué una foto de parte firmado no se quita

**Medido contra:** `origin/main` = `85d6ec5f51a6204474306ced8057cc1bdf504ab4` · 2026-12-09T09:14:21Z (cabecera `Date` de GitHub)

Versión: 1.10 (SCRUM-1973)

**Skill UI:** cargada (yaqu-premium-ui). Sin componentes nuevos: la nota reutiliza el dibujo del candado
del parte (`.parte-candado`, SCRUM-1822; el `--parte-icono` se declara junto al suyo) y el color de las
notas (`--muted`). Una regla de CSS nueva (`.trabajo-fotos-candado`). Sin `style=` en línea.

## Tramo 1 (S2, 9-dic-2026)

Literal del fundador (9-dic, staging): «las fotos desde trabajo no se pueden borrar».

### La medida (S3, SCRUM-1995 c.23284) — no se repite aquí

① foto de parte en borrador desde el trabajo → «Quitar» funciona (200) · ③ foto del trabajo → funciona
(200) · ② foto de parte FIRMADO → el servidor cierra con 409 `parte_locked` (correcto, regla de congelado)
y la pantalla no ofrecía el botón NI decía por qué: el grupo quedaba mudo. No es bug de 1974: es la pista
que faltaba. PASO 0 (A2) hecho por esa medida, sobre `f82c104`; el código medido (`parteFotos.js`
`pintarFoto`/`pintarLista`) no cambió hasta `85d6ec5`.

### Obra (solo pantalla; servidor intacto)

- `public/dashboard/js/parteFotos.js`: en `trabajoPintarFotos` → `pintarLista`, el grupo de un parte con
  `editable === false` **y** fotos pinta, bajo su rótulo, `<p class="trabajo-fotos-candado">` con la frase
  firmada. Con `editable` ausente no se pinta (no se afirma «firmado» de lo que el servidor no dice). El
  texto vive en `TEXTOS_FOTOS_FIRMADAS` (objeto propio para no tocar el conjunto exacto que fija el test
  de 1974).
- `public/dashboard/css/styles.css`: `.trabajo-fotos-candado` (nota 13 px, `--muted`, candado 14 px).
- Texto: 1 nuevo firmado por delegación (SCRUM-1656 c.23293): «Parte firmado: sus fotos ya no se pueden
  quitar.». Ficha: `docs/microcopy/2026-12-09-SCRUM-1995-pista-foto-firmada.md`.

### Tests

- `tests/scrum1995-pista-foto-firmada.test.mjs` (4): literal + firma en la línea + ficha; firmado con
  fotos → candado y frase, sin «Quitar»; borrador / firmado sin fotos / grupo sin `editable` → sin pista;
  CSS comparte el candado de 1822.
- Local: 1995 + 1974 + 1945 + 1938 + 1822 → **53 tests, 50 pasan, 0 fallan, 3 saltados** (los tres de
  RUTAS, sin `LIBRO_PG_URL` en esta máquina; los corre el CI). Tanda completa local NO (RAM justa: la
  corre el CI).
- Mutaciones: catálogo → tests/scrum1995-pista-foto-firmada.test.mjs
  (2 declaradas; corridas a mano con la BASE sin mutar en verde: las 2 MUEREN — quitar la pista, y
  pintarla con `editable !== true`.)

A9: sin fallo que generalice — un tropiezo cazado antes de correr nada: puse la frase dentro de `TEXTOS_FOTOS_DEL_TRABAJO`, cuyo test de 1974 fija el conjunto exacto con la firma c.23245 en cada línea; la saqué a su objeto propio en vez de tocar aquel test. Lo cubre ya ese mismo test (deepEqual del objeto), que habría salido rojo
