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

---

## SCRUM-1987b · El examen de `gasto.leer_ticket` (S5) — sin construir el lector

**Medido contra:** `origin/main` = `603cde978d423f8e5a8a5c13221591e666b98fde` · 2026-12-21T00:54Z (hora de GitHub; el `medidoEn` del JSON de evidencia sale del reloj de la máquina, que va adelantado)

Puesto S5 (instrumentos), encargo del orquestador de Luis del 21-dic sobre la decisión del fundador del 18-dic: la primera tarea de nuestra IA para empresas es **leer tickets de gasto**, y antes de construir nada hace falta su examen. Rama `scrum-1987-examen-leer-ticket`. Antes de empezar: `git ls-remote` completo (ninguna rama `scrum-1987-*` viva; las refs `pull/1987` y `pull/2092` son números de PR, no del ticket) y `git log origin/main --grep=1987` (solo la pieza ① de S1, PR #3596).

A9: sin fallo que generalice — el encargo decía «Playwright para pintar HTML» y lo que el repo usa para pintar es `puppeteer-core` sobre Edge (`scripts/_navegador.mjs`, el de los guards de navegador); usé eso, que ya estaba, en vez de traer Playwright. Mi primer intento de mutación no se ejecutó (ruta relativa en `[IO.File]`), y lo dijo el propio guion («ANCLA NO ENCONTRADA»): se repitió con ruta absoluta.

Sin esquema, sin dependencias, sin modelo descargado, sin IA de fuera, sin tocar la pantalla de gastos ni `src/`. Ni un ticket real ni un dato de cliente: **todo es inventado**.

### Qué hay

| fichero | qué es |
|---|---|
| `scripts/examen-ticket/casos.mjs` | los 24 casos: 8 clases de compra × 3 estados (limpio · con trampa · degradado), generados con semilla fija. Cada caso lleva sus líneas (PVP con IVA) y su respuesta correcta, calculada de esas mismas líneas. Los NIF se calculan con su control (DNI + letra para el autónomo; B/A + 7 cifras + dígito para las sociedades); no se han buscado en ningún registro. |
| `scripts/examen-ticket/pintar.mjs` | pinta cada caso como imagen JPEG (HTML → Edge, sin dependencias nuevas) y escribe `respuestas.json` y `manifiesto.json` (población y huella SHA-256 de cada imagen). |
| `scripts/examen-ticket/examen.mjs` | el corrector (`--respuestas`), su autoprueba (`--autoprueba`) y la medida de lo que hay en la máquina (`--maquina`, SOLO Ollama en 127.0.0.1). Sale 2 (CIEGO) si el banco no cuadra con su huella o Ollama no contesta: «no pude mirar» nunca sale como un 0. |
| `docs/cerebro/examenes/gasto.leer_ticket/` | el banco: `caso-01.jpg` … `caso-24.jpg` (1,1 MB en total), `respuestas.json`, `manifiesto.json`. |
| `tests/scrum1987b-examen-leer-ticket.test.mjs` | 4 tests, sin navegador ni modelo (ver abajo). |
| `docs/master/evidencias/SCRUM-1987/medida-maquina.json` | la salida entera de `--maquina` del 21-dic. |

**Las clases:** gasolinera, ferretería, almacén de material, restaurante, supermercado (IVA 4 + 10 + 21 en el mismo ticket), bar de autónomo (persona física: el nombre grande es el comercial, el proveedor es el titular con su NIF), parking y papelería (21 + 4, con libro). **IVA:** 21 % en 18 casos, 10 % en 9, 4 % en 6; 6 tickets con varios tipos, 3 con los tres. **Trampas** (una por clase, en el caso «trampa»): entregado y cambio mayores que el total, descuento en negativo, NIF impreso con `ES-`, importe con separador de miles y nº de albarán con aspecto de importe, propina sugerida después del total, «ahorro en esta compra», «importe máximo diario», «entregado a cuenta», y fecha con año de dos cifras. **Degradados** (8): torcidos 2,5–7°, arrugados (filtro de desplazamiento) y con la tinta térmica gastada y una franja desvaída; los miré a ojo (`caso-15` y `caso-17`) y una persona los lee entero.

**La respuesta** de cada caso: `{ proveedor, nif, fecha (AAAA-MM-DD), base, iva: [{tipo, base, cuota}], total }`. Un caso cuenta como BIEN solo si los seis campos están bien: es la métrica `tickets_leidos_sin_editar` del registro (umbral 0,98, que con 24 casos significa **24 de 24**). El corrector acepta el mismo dato escrito de otra forma (`1.234,56`, `ES-B…`, «S.L.», el desglose en cualquier orden) y nada más.

### Medido

- **Autoprueba del corrector** (`examen.mjs --autoprueba`): 9/9 controles sobre 24 casos — perfectas → 24/24; la misma respuesta en formato español → bien; cada uno de los seis campos estropeado → ese campo cae en 24/24 casos sin tocar los otros cinco; sin respuestas → 0 enteros y 24 «sin respuesta».
- **Test** (`node --test tests/scrum1987b-examen-leer-ticket.test.mjs`): 4/4. Población 20–30 con las clases y los tipos del encargo, y los mismos ids en `casos.mjs`, `respuestas.json` y `manifiesto.json` (conjuntos, no cuentas); aritmética propia en céntimos contra cada respuesta; validador de NIF con control bueno/malo antes de usarlo; huella de las 24 imágenes, con control (una copia con `caso-07.jpg` tocada → «huella distinta»). **En rojo a propósito:** con el corrector dando siempre bueno el NIF, el test cae (3 pasan, 1 falla); restaurado, 4/4.
- **La máquina, hoy** (`examen.mjs --maquina`): Ollama 0.40.25 con dos modelos, y **ninguno lee imágenes**. Dos sondas independientes dicen lo mismo:

| modelo | tamaño | capacidades (`/api/show`) | sonda con `caso-01.jpg` | nota |
|---|---|---|---|---|
| `llama3.1:8b-instruct-q4_K_M` | 4,9 GB | `completion, tools` | HTTP 400 «Multimodal data provided, but model does not support multimodal requests.» | **no lee imágenes** |
| `qwen2.5:7b-instruct` | 4,7 GB | `completion, tools` | HTTP 400, el mismo error | **no lee imágenes** |

  No hay nota sobre 24: un modelo que no recibe la imagen no saca un 0, sencillamente no se le puede examinar. Máquina: 16 GB de RAM, NVIDIA RTX 2060 con 6 GB (`nvidia-smi`; WMI dice 4 GB porque su campo es de 32 bits).

### Modelos locales que SÍ leen imágenes — para que decida el fundador (NO se ha descargado ninguno)

Tamaño: el de la etiqueta por defecto en ollama.com/library. Licencias leídas el 21-dic en Hugging Face o en la web del fabricante (las páginas de Ollama no la dicen).

| modelo (Ollama) | tamaño | licencia | ¿uso comercial? | ¿cabe en esta máquina (6 GB de GPU)? |
|---|---|---|---|---|
| `qwen2.5vl:7b` | 6,0 GB | Apache-2.0 | sí | justo; parte iría a CPU. Su ficha cita facturas y formularios (DocVQA 95,7) |
| `qwen3-vl:4b` | 3,3 GB | Apache-2.0 | sí | sí. Que la versión 0.40.25 de Ollama lo cargue, **sin verificar** |
| `qwen3-vl:8b` | 6,2 GB | Apache-2.0 (leída en la ficha del 4B; la del 8B, sin verificar) | sí | justo |
| `granite3.2-vision:2b` (IBM) | 2,4 GB | Apache-2.0 | sí | sí. Hecho para documentos (DocVQA 0,89) |
| `minicpm-v:8b` | 5,5 GB | pesos con «MiniCPM Model License» | sí, **tras registrarse** con un cuestionario | justo |
| `gemma3:4b` (Google) | 3,4 GB | Gemma Terms of Use (no es licencia abierta) | amplio, con política de usos prohibidos que no pude leer | sí |
| `moondream:1.8b` | 1,7 GB | Apache-2.0 | sí | sí; contexto corto (2K) en Ollama |

**Descartados por licencia:** `llama3.2-vision:11b` (7,8 GB): su política de uso **no concede los derechos sobre los modelos multimodales a empresas con sede principal en la UE**, y una empresa española que lo meta en su producto queda fuera. `qwen2.5vl:3b` (3,2 GB): Qwen Research License, **solo uso no comercial**. **Por tamaño:** `mistral-small3.1:24b` (15 GB, Apache-2.0).

Sin modelo, y para la capa ③ de este ticket (reglas sobre OCR local): **Tesseract** y **PaddleOCR**, los dos Apache-2.0. Tampoco se ha descargado ninguno.

### Aceptación → dónde se ve

| aceptación (literal del encargo) | dónde se ve |
|---|---|
| Casos SINTÉTICOS (20-30): tickets españoles inventados (gasolinera, ferretería, almacén de material, restaurante; con IVA 21/10/4, varios tipos en uno, ticket arrugado o torcido, mal impreso) | `scripts/examen-ticket/casos.mjs` · test 1 de `tests/scrum1987b-examen-leer-ticket.test.mjs` |
| como imagen, cada uno con su respuesta correcta en JSON: proveedor, NIF, fecha, base, IVA por tipo y total | `docs/cerebro/examenes/gasto.leer_ticket/` (24 `.jpg` + `respuestas.json`) · tests 2 y 3 |
| Las imágenes se generan con lo que ya hay en el repo (Playwright para pintar HTML), sin dependencias nuevas | `scripts/examen-ticket/pintar.mjs` — con `puppeteer-core` + Edge, que es lo que ya hay (ver A9 arriba); `package.json` sin tocar |
| Medida de hoy: lo que haya en la máquina | `docs/master/evidencias/SCRUM-1987/medida-maquina.json` · la tabla de arriba: «no lee imágenes», los dos |
| Una lista corta de modelos locales que leen imágenes, con su licencia y su tamaño, SIN descargar ninguno | la tabla de arriba |
| Registro en docs/master/SCRUM-1987.md | este apartado |

### Lo que queda (no es de este encargo)

- **El fundador:** qué modelo de visión se prueba (o ninguno, y solo OCR). Con uno descargado, la nota sale con `node scripts/examen-ticket/examen.mjs --maquina` sin tocar nada.
- **El lector** (S1, piezas ②③ de este ticket): el prompt, la capa con lo nuestro y el paso de `POST /admin/expenses/leer-ticket` por `cerebroDelComercio`. La métrica sigue sin enseñarse a `scripts/cerebro/medir-tarea.mjs` (de S1): este banco es su entrada natural.
- **Los reales anonimizados** (carril J, SCRUM-1947): siguen siendo del carril J. Este banco es inventado y no los sustituye: un lector que saque 24/24 aquí todavía no está medido con fotos de la calle.
