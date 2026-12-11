# SCRUM-1987 · Leer el ticket de gastos con NUESTRO cerebro — pieza ①: `gasto.leer_ticket` registrada, no servida

**Medido contra:** `origin/main` = `76537c7f9ec29c1bb9169a08a339c22d28d1c702` · 2026-12-08T22:12:53Z

Versión: Tu IA (SCRUM-1936)

A9: sin fallo que generalice — el instrumento de mutaciones de la casa (`npm run meta:mutaciones`) corre el censo ENTERO; para comprobar solo las tres mutaciones de este test las apliqué con un script aparte (fuera del repo), con restauración byte a byte. Lo que ya existe.

Puesto S1, encargo del orquestador (cabecera del 8-dic; firma SCRUM-1656 c.21408, delegación c.21978) sobre la **decisión del fundador del 8-dic** (chat ~18:35, punto ① de su página Para-ti): «hacelo con nuestra propia ia […] nos vale para enseñarla y mejorar». Rama `scrum-1987-leer-ticket-registro`. **Solo la pieza ①**; ②③④ van aparte y el ticket NO se cierra con esto.

Sin esquema, sin dependencias, sin variables de entorno, **sin texto visible nuevo**, sin Gemini, sin tocar el camino de emisión.

## Qué se hizo

- **① La tarea, en el registro.** `src/core/cerebro/cerebro.ts`: `TareaId` suma `'gasto.leer_ticket'` y `REGISTRO_TAREAS` su definición — `version: '1'`, `metrica: 'tickets_leidos_sin_editar'` (proporción de tickets del banco leídos bien ENTEROS al primer intento, sin editar un campo), `umbral: 0.98` (el listón de la casa: D4 de SCRUM-1950, «nunca sin umbral»), `msMax: 10_000`, `ultimaMedida: MEDIDAS['gasto.leer_ticket'] ?? null` (hoy `null`: no hay acta). El id es **exactamente** el que la pantalla ya pide (`TAREAS_IA_DE_PANTALLA.leerTicketGasto` en `public/dashboard/js/api.js`); el test lo lee del fichero, no lo copia.
- **Sin prompt, a propósito.** `prompts.ts` pasa a `Partial<Record<TareaId, …>>`: la tarea no tiene prompt hasta que tenga banco (un prompt sin medir es una corazonada, y su forma depende de la capa ③). Sin prompt no hay huella, y sin huella la válvula no sirve la tarea nunca.
- **El tope `msMax`, en el registro y cumplido.** `DefinicionTarea` lleva `msMax`; la puerta (`responderConPlazo`) usa el MENOR entre el de la petición y el de la tarea (`msMaxConTope`). Pedir más no da más; un tope inválido no deja llamar (`presupuesto_agotado`, como SCRUM-1951). Al mapeo de columnas se le pone `10_000`, el mismo plazo que ya pide el importador (`motor.ts`): no cambia nada de lo que hace hoy.
- **Por la puerta única y con el umbral mandando.** No hay llamador nuevo: la tarea se pide, el día que la haya, con `cerebroDelComercio(merchantId)` (SCRUM-1951). Hoy esa puerta da «ninguno» (D3 sin firmar) y, aunque diera un modelo, la válvula de SCRUM-1950 dice `sin_medida`: **no se sirve a nadie** y `GET /admin/ia/disponible` no la anuncia, así que el botón «Leer ticket» sigue oculto (SCRUM-1925 P5).
- **Sin tocar la pantalla.** El comentario de `public/dashboard/js/api.js` (SCRUM-1925 P5) que dice que el registro «solo tiene `importador.mapeo_columnas`» queda desfasado; corregirlo es tocar un fichero de interfaz (carril S2, con la declaración de skill de UI que exige `scrum811c`), así que se deja para la próxima pasada de S2 por ese fichero. No engaña a nadie: lo que el comentario pide —que el id del registro sea EXACTAMENTE el del botón— lo ata ahora el test ①.

## Tests tocados a propósito (no se aflojan)

- `scrum1924` ③ «el registro es CERRADO»: la lista exacta pasa a `[mapeo, gasto.leer_ticket]` — el propio test dice «una tarea nueva se añade aquí a propósito». En «cada tarea lleva…» se exige además `msMax` válido, y que la ÚNICA sin medir sea `gasto.leer_ticket`.
- `scrum1950` ④ «cada tarea tiene su prompt»: ahora la ÚNICA sin prompt puede ser `gasto.leer_ticket`, y para ella se exige `ultimaMedida === null` y que ni una medida buena la sirva sin prompt. Las demás, como antes.

## Medido

- **Rojo primero, las dos caras** (`tests/scrum1987-leer-ticket-registrado.test.mjs`, 5 tests): con el registro real → `veredictoDelBanco` = `sin_medida`; un «falso» `comoModelo` con guion → `no_disponible` sin llegar al adaptador y `disponibles()` vacío; `cerebroDelComercio(87)` → «ninguno», vacío; `GET /admin/ia/disponible` (app REAL de `dist/`) → `tareas: []` con «ninguno» y con el modelo. Con un **banco ficticio aprobado** (copia aislada de `dist/core/cerebro/` en el temporal del sistema, con un prompt y una medida sellada de mentira, 99/100) → la ruta SÍ devuelve `{ tarea: 'gasto.leer_ticket', tareaVersion: '1' }`. Con 90/100 y el umbral de verdad → `bajo_umbral`; la misma medida con el umbral mutado a 0,5 → se anuncia. El tope: lectura de 10 min pedida con 10 min → `tiempo_agotado` a los 10 s simulados (`mock.timers`), no antes de 9.
- **Mutaciones** (catálogo en el test): 3 de 3 mueren — tope decorativo (`return pedido;`), la tarea con otro id, sin la válvula (`conUmbral`).
- Vecinas: `scrum1924`, `scrum1925`, `scrum1925b`, `scrum1949`, `scrum1950`, `scrum1951` + la nueva → 57/57.

Mutaciones: catálogo → `tests/scrum1987-leer-ticket-registrado.test.mjs`

## Lo que queda (NO es de esta pieza)

- **②** banco de exámenes con tickets REALES anonimizados (carril J, SCRUM-1947), su prompt en `prompts.ts`, su acta en `docs/cerebro/medidas/` y la métrica `tickets_leidos_sin_editar` enseñada a `scripts/cerebro/medir-tarea.mjs` (hoy no la sabe medir: no hay medida posible).
- **③** la primera capa con lo nuestro (reglas sobre OCR local si lo hay) y el hueco para el modelo local (SCRUM-1930). El botón «Leer ticket», al pulsarse, sigue llamando a `POST /admin/expenses/leer-ticket` (la ruta de Gemini, apagada por SCRUM-1919): antes de que la tarea pueda servirse, esa ruta tiene que pasar por `cerebroDelComercio`.
- **④** cero dependencia nueva de Google.
