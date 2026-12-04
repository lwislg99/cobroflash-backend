# SCRUM-1925 · 1.2·P4 — Disponibilidad honesta de la IA: `GET /admin/ia/disponible` + `origen`/`tareaVersion` (S1, tramo SERVIDOR)

**Medido contra:** `origin/main` = `44796f501e10cab71723ab4d6582adc9c6bfd44f` · 2026-12-04T07:39:43Z

Versión: 1.2 Tu IA (SCRUM-1819)

A9: sin fallo que generalice — seis tropiezos míos en la primera tanda completa, todos cazados ANTES del push por guards que ya existían: nombres de test construidos con constantes (`scrum1415`), mutaciones del catálogo que nombraban el router en un literal (`scrum1344`), la ruta nueva sin declarar como «sin consumir» (`scrum1185`), el ancla de medición abreviada (`scrum267`), la línea A9 ausente (`scrum1294`) y `disponibles()` duplicando —también en un comentario mío— el ancla `de` de una mutación de SCRUM-1924 (`scrum836`/SCRUM-1321). Los guards funcionaron; no hay comprobación nueva que añadir.

Puesto S1, encargo del orquestador (cabecera del relevo del 4-dic; firma SCRUM-1656 c.21408, delegación c.21978). Rama `scrum-1925-ia-disponible`. Este registro cubre SOLO P4 (servidor); **P5 (pantallas: ocultar los botones de IA muertos) es de S2 y va encima de esta rama.** El ticket NO se cierra con esta mitad.

Sin esquema, sin dependencias, sin variables de entorno, **sin texto visible nuevo** (los del lienzo nº46 c.23172 son del front).

## Qué se hizo

- **① `Cerebro.disponibles()`** (`src/core/cerebro/cerebro.ts`): las tareas del REGISTRO que el adaptador contesta AHORA, `[{ tarea, tareaVersion }]`, con la versión del registro. Cada adaptador declara `ofrece(tarea)`: «ninguno» → nunca; «falso» → si su guion tiene línea para la tarea (una lista agotada deja de anunciarse). Una tarea fuera del registro no se anuncia aunque el guion la traiga. Nunca lanza: ante error, `[]`.
- **`cerebroDelComercio(merchantId)`** (`src/core/cerebro/delComercio.ts`): el único sitio que dice qué cerebro le toca a un comercio. HOY devuelve `crearCerebro()` («ninguno») para todos: de dónde sale la config en producción sigue siendo D3 (pendiente del fundador). No lee entorno, base ni flags.
- **`GET /admin/ia/disponible`** (`src/modules/system/app/routes/iaAdmin.routes.ts`, montada en `/admin/ia`) → `{ adaptador, tareas }`. Detrás de `requireAuth`. En producción responde `{ "adaptador": "ninguno", "tareas": [] }`: **lo honesto**.
  - **Declarada en `TECNICO_ALLOWED`** (`adminRouteDeclarations.ts`, la red SCRUM-55 la exigía). No es un permiso nuevo: es el reflejo de `POST /admin/ai/suggest-quote`, `quote-message` y `suggest-albaran-lines`, que el técnico YA tiene; sin esta lectura su pantalla no sabría si pintar esos botones. No lee base ni datos del comercio. **Decisión de permisos tomada por S1; el orquestador la revisa.**
- **② `origen` y `tareaVersion`** en la única respuesta que hoy pasa por el cerebro: `plan.cerebro` del importador (`motor.ts`, `EstadoCerebro`). `origen: 'ia'` SOLO si el cerebro contestó algo válido; en cualquier otro caso (no consultado, «ninguno», fallo, salida inválida, mapeo de la persona) `'codigo'`. `tareaVersion`: la del registro cuando contestó; si no, `null`. Las cinco rutas de IA de `/admin/ai` (apagadas en SCRUM-1919) NO pasan por el cerebro: no se tocan aquí.

## Medido

- Test: `tests/scrum1925-ia-disponible.test.mjs` — 8/8. La ruta se mide sobre la **app real** de `dist/` (`_banco-camino-real.mjs`, sin base), con el `requireAuth` real: propietario, técnico y sin sesión.
  - «ninguno» → `tareas: []`; «falso» con la tarea → aparece con `tareaVersion` del registro; comercio con flags y sin flags → respuesta idéntica (con «ninguno» y con «falso»); sin sesión → 401; técnico → 200.
- **Rojo por mutación**: 8 mutaciones aplicadas sobre `dist/` una a una, las 8 MUEREN. Al catálogo van 7: las que tocaban `iaAdmin.routes.js` nombraban el router en un literal y el censo de SCRUM-1344 lo cuenta como «carga un router sin armar req»; la de rol pasó al montaje en `dist/app.js`, y la de «cerebro de otro comercio» (`req.merchantId` → `1`) quedó medida a mano, no en el catálogo.
- `GET /admin/ia/disponible` declarada en `scripts/_sin-consumir-declarados.json` (carril S2, SCRUM-1925): la consume P5. Al conectarla, S2 la pasa a `retiradas`.
- Vecinas: `scrum1924`, `scrum1905-*`, `scrum1919`, `scrum55`, `scrum1344` y los censos: verdes (410 → 1 rojo, `scrum55`, curado con la declaración de arriba).
- Tanda completa: ver el comentario del PR / el informe de cierre.

Mutaciones: catálogo → `tests/scrum1925-ia-disponible.test.mjs`

## Para P5 (S2)

`GET /admin/ia/disponible` → `{ adaptador: string, tareas: { tarea: TareaId, tareaVersion: string }[] }`. Un botón de IA se pinta SOLO si su tarea está en `tareas`. Hoy el registro tiene una sola tarea (`importador.mapeo_columnas`) y en producción la lista sale vacía: **ningún botón de IA de las 5 rutas tiene hoy una tarea en el registro**, así que con esta respuesta P5 los oculta todos. Darles tarea propia es otro encargo (registro cerrado: añadir una es un cambio revisado).
