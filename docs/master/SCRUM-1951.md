# SCRUM-1951 · Una sola puerta y un `msMax` que se cumple en el cerebro (top 3 de la auditoría IA del 4-dic)

**Medido contra:** `origin/main` = `94ede414ab316817db4d97b279b9396dd1e07814` · 2026-12-04T13:38:40Z

Versión: Tu IA (SCRUM-1936)

A9: sin fallo que generalice — una mutación mía (quitar la carrera) SOBREVIVIÓ a la primera versión del test porque el adaptador «falso» contestaba `tiempo_agotado` él solo al abortarse y tapaba la falta de la carrera; la cazó correr el catálogo antes del push (la práctica que ya existe, SCRUM-1387). Arreglado en el adaptador: abortado, contesta su línea TARDE y el `tiempo_agotado` lo decide solo la puerta.

Puesto S1, encargo del orquestador (cabecera del 4-dic; firma SCRUM-1656 c.21408, delegación c.21978). **GO del fundador: botón de su página de pendientes (canal oficial), 4-dic 15:50Z**, sobre el top 3 de `AUDITORIA-IA-4DIC.md` §top3 (fila 3: «Una sola puerta y un tiempo máximo que se cumple», hallazgos R3 y R4). Rama `scrum-1951-puerta-unica-msmax`.

Sin esquema, sin dependencias, sin variables de entorno, **sin texto visible nuevo**, sin tocar el camino de emisión.

## Qué se hizo

- **① Una sola puerta (R3).** `POST /admin/customers/import/analizar` pide `cerebroDelComercio(req.merchantId)` en vez de `crearCerebro()` (`customersAdmin.routes.ts`). El motor (`motor.ts`, `analizar`) deja de crear un «ninguno» de reserva: el cerebro lo trae quien llama, el tipo lo exige (`opciones: { cerebro: Cerebro }`), y si un llamador en JS no lo pasa no se consulta a nadie (`motivo: 'sin_cerebro'`, `origen: 'codigo'`; código técnico, no texto de pantalla). Así, cuando D3 encienda un adaptador en `cerebroDelComercio`, `GET /admin/ia/disponible` y el importador dirán lo mismo.
  - **Censo** de llamadores que se saltaban la puerta: por AST, en `src/`, solo dos — `customersAdmin.routes.ts:408` y el de reserva `motor.ts:596` (los dos que nombraba la auditoría). Hoy, cero. Queda como test (censo por AST con control positivo y suelo de ficheros leídos): `crearCerebro` solo se llama en `cerebro.ts` y `delComercio.ts`.
- **② `msMax` se impone en la puerta (R4).** `crearCerebro` envuelve al adaptador en `responderConPlazo`: carrera con un temporizador; al vencer el plazo aborta la `AbortSignal` que recibió el adaptador y contesta `tiempo_agotado` (con `coste.msPared` medido). El importador ya trataba cualquier fallo como camino sin IA: **se repliega a `origen: 'codigo'`** con el mismo plan que sin cerebro. Un `msMax` ausente, no numérico, ≤ 0, no finito o mayor que lo que `setTimeout` respeta (2^31 − 1) **no significa «sin límite»**: el adaptador ni se llama (`presupuesto_agotado`). Falla cerrado; nunca cuelga.
  - El adaptador «falso» acepta en su guion `ms` (retraso) para simular la tarea lenta; un `ms` mal escrito es `error`, como cualquier línea mal escrita.
- **No hecho (declarado):** `coste.msPared` solo se rellena en `tiempo_agotado`; en una respuesta a tiempo sigue siendo la del adaptador (0 en «falso»). Rellenarlo siempre rompería los `deepEqual` de coste de SCRUM-1924 con un número que varía; queda para cuando exista un adaptador con red (P2).

## Medido

- **Rojo primero:** `tests/scrum1951-puerta-unica-msmax.test.mjs` sobre el código de `origin/main` → **6 de 6 en rojo**, cada uno por su motivo (la ruta usó «ninguno» con el doble programado; el censo vio las dos llamadas; la línea lenta contestó en el acto ignorando el plazo; el `ms` inválido no daba `error`; el plazo inválido dejaba llamar; el importador salió con `origen: 'ia'`).
- **Verde:** 6/6. La ruta, sobre la app REAL de `dist/` (`_banco-camino-real.mjs`, sin base), con `delComercio.js` doblado como en SCRUM-1925. El importador, con `mock.timers`: 10 s simulados, sin esperar de verdad.
- **Mutaciones** (catálogo en el test): 4 de 4 mueren — sin la carrera, sin el aborto (queda un temporizador vivo), plazo inválido tratado como «sin límite», la ruta volviendo a `crearCerebro()`. Las 9 de SCRUM-1924 (`docs/master/evidencias/SCRUM-1924/mutar.mjs`) siguen muriendo 9 de 9.
- Vecinas: `scrum1924`, `scrum1925`, `scrum1905-importador-motor`, `scrum1905b-vista-previa-importador` + la nueva → 60/60.
- ⚠️ `tsc` en este árbol da errores de tipos AJENOS (`Attachment.texto`, `ParteTramo`): el cliente de Prisma del `node_modules` compartido va por detrás de `main`. No se regenera desde una sesión (`docs/equipo/trampas-del-entorno.md` §10); avisado al orquestador.

Mutaciones: catálogo → `tests/scrum1951-puerta-unica-msmax.test.mjs`

## 8-dic · la cola a verde (S3)

- Merge de `origin/main` (50787fcf7), limpio.
- Rojo REAL de la rama en el CI del 4-dic: **scrum1344 ⑦** — el censo ve que el test nombra
  `dist/.../customersAdmin.routes.js` (el `fichero` de su mutación declarada) y no le ve armar un `req`.
  Mirado el fichero: llama la ruta por HTTP contra la app entera (`montarAppReal`) con la cookie de una
  sesión doblada, como scrum231b. Opción (b) del propio guard: añadido a `SIN_FORMA_DE_SESION` con lo
  que hace con el router.
- Local tras el arreglo: scrum1344 + scrum1951 33/33 · scrum411 + 652d + 683b + scrum1951 54/54.
