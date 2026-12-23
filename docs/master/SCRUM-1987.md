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

## SCRUM-1987c · El examen con `qwen3-vl:4b` (S5) — SIN PASAR: la máquina no tuvo 5 GB libres

**Medido contra:** `origin/main` = `e544803cc802f3b3a093d52491c6a1079e99eab5` · 2026-12-21T20:10:54Z (hora de GitHub; el reloj de la máquina iba ~10 s por delante, así que las horas de abajo valen tal cual)

Puesto S5 (instrumentos), relevo del 21-dic por la noche. El encargo del orquestador sale de la decisión del fundador (panel, `eventos.log` línea 653, 2026-12-21T18:38:00Z: «Sí, el recomendado»), que autoriza **un solo modelo nuevo: `qwen3-vl:4b`**. Rama `scrum-1987c-examen-qwen3-vl`. Antes de empezar: `git log origin/main --grep=SCRUM-1987` (solo ① y 1987b) y `git ls-remote --heads` (ninguna rama `scrum-1987c*`).

**Lo que ya había (S5 anterior, 21-dic):** `qwen3-vl:4b` bajado en `D:\ollama-modelos` sin tocar la configuración de Ollama; id `a1b29c246319` (3,3 GB, lo vuelve a dar `ollama list` hoy); licencia Apache-2.0 leída en ollama.com; `ollama show`: `vision` sí, y *thinking* encendido por defecto. No se ha vuelto a bajar ni se ha cambiado nada de Ollama.

### La regla de memoria del encargo, y lo medido

Antes de cargar el modelo se mide la memoria libre. Con menos de 5 GB no se carga: se esperan 15 min y se vuelve a medir, hasta 3 veces, y si sigue igual se para. Máquina: 15,94 GB visibles. Medido con `Win32_OperatingSystem.FreePhysicalMemory`, y `ollama ps` vacío en todas (ningún modelo cargado):

| hora (Z) | RAM libre | qué es |
|---|---|---|
| ~19:20 | 3,99 GB | primera medida, al arrancar |
| 19:25:18 | 2,85 GB | después de `npm ci` y `npm run build` en el árbol |
| 19:28:24 | 2,42 GB | de paso (GPU: 1.308 de 6.144 MiB usados) |
| 19:40:35 | 2,88 GB | **re-medida 1 de 3** |
| 19:55:43 | 3,87 GB | **re-medida 2 de 3** |
| 19:56:56 | 3,25 GB | Claude Code mató la espera de la 3.ª **por memoria del sistema críticamente baja**; la espera se completó en primer plano |
| 20:06:59 | 4,26 GB | de paso |
| 20:11:04 | 3,74 GB | **re-medida 3 de 3** |

**Ninguna llegó a 5 GB, así que el modelo NO se ha cargado y el examen NO se ha pasado.** No hay nota, ni por campo ni de tiempo, y no se estima ninguna. Lo que la máquina tenía abierto en esas horas eran las sesiones del equipo (una S2 nueva se lanzó en medio, aviso del orquestador). Ningún proceso se tocó: solo se paran los programas que uno ha arrancado.

### Lo que sí queda hecho: el lanzador, listo para las dos pasadas

El lanzador de 1987b (`examen.mjs --maquina`) no servía tal cual para este encargo, por dos motivos medidos al leerlo:

- **Pregunta a TODOS los modelos de Ollama.** A los que no leen imágenes les manda una sonda, y eso cargaría `llama3.1` (4,9 GB) y `qwen2.5` (4,7 GB) en una máquina que no tiene 5 GB libres. Además, no son el modelo autorizado.
- **No deja elegir el *thinking*.** No había forma de pedir `think=false`.

Además, un ticket que no contestara en 300 s tiraba el examen entero, porque `fetch` lanzaba y nadie lo recogía.

| fichero | qué cambia |
|---|---|
| `scripts/examen-ticket/examen.mjs` | `--modelo <nombre>` examina SOLO ese modelo: los demás no reciben ni `/api/show`, y un modelo que no está es CIEGO (sale 2). `--think true\|false` va en cada pregunta; sin él, el cuerpo no lleva `think` y decide el modelo. Al acabar, el modelo se descarga (`keep_alive: 0`): una pasada cada vez. Un ticket con error o sin respuesta a tiempo es **fallo contado** y el examen sigue. Cada caso deja en `--salida` su tiempo, los campos que falla, el error y lo que contestó. El servidor tiene que ser 127.0.0.1, o sale CIEGO. Sin `--modelo`, hace lo mismo que antes. |
| `tests/scrum1987c-examen-un-modelo-y-think.test.mjs` | 4 tests contra un Ollama FALSO en 127.0.0.1, sin modelo de verdad (abajo). |

**Las dos pasadas, cuando haya ≥ 5 GB libres** (medirlo antes de cada una; una cada vez, y la segunda solo después de que la primera se haya descargado):

    node scripts/examen-ticket/examen.mjs --maquina --modelo qwen3-vl:4b --think false --salida <fuera-del-repo>/1987c-think-false.json
    node scripts/examen-ticket/examen.mjs --maquina --modelo qwen3-vl:4b --salida <fuera-del-repo>/1987c-think-defecto.json

Cada una imprime la nota por campo (proveedor, NIF, fecha, base, IVA y total sobre 24), los ms por ticket (mínimo, mediana y máximo) y una línea por cada caso fallado, con sus campos. **El listón es el del registro** (`src/core/cerebro/cerebro.ts`, `gasto.leer_ticket`): `umbral: 0.98` sobre `tickets_leidos_sin_editar`, que con 24 casos son **24 de 24 enteros**, y `msMax: 10_000`, el plazo de pared de cada llamada: un ticket que pase de 10 s no cabe. Si no lo pasa, no se enchufa. Si lo pasa, se le dice al orquestador ANTES de enchufar nada.

### Medido (del lanzador, no del modelo)

- **Rojo primero:** el test nuevo, antes del arreglo, cae al cargar (`examen.mjs` no exporta `cuerpoDePregunta`).
- **Verde:** `node --test` del test nuevo y del de 1987b da 8/8. `examen.mjs --autoprueba` da 9/9 controles sobre 24 casos (el corrector no se ha tocado).
- **Mutación, 9 de 9 cazadas, cada una en el test que nombra.** Están declaradas en el catálogo `MUTACIONES_QUE_ME_TUMBAN` del propio test, así que las repite el meta-guard del CI. Cada una estropea `examen.mjs` en un solo sitio, sobre una base en verde, y el fichero se restaura comprobándolo byte a byte. Lo estropeado:
  - `think` siempre en el cuerpo;
  - `think` nunca;
  - sin filtro de modelo;
  - un ticket roto tumba el examen;
  - sin descarga al acabar;
  - un servidor de fuera admitido;
  - un modelo ausente que no sale CIEGO;
  - la fila que no dice su `think`;
  - un caso sin su tiempo.
- Mutaciones: catálogo → `tests/scrum1987c-examen-un-modelo-y-think.test.mjs`
- **Guards:** después de mezclar `origin/main` (`e544803cc`), `npm run guards:entrada` da 17 en verde. Los 5 de árbol entero que solo corren en el CI (195, 414, 694, 710b y 737), con los tres de 1987 (①, 1987b y 1987c), dan 51/51.

Lo que salió mal y se arregló:

- **La primera versión de este registro no llevaba su línea A9.** La cazó `guards:entrada` (SCRUM-1294) antes de empujar.
- **El catálogo se pasó primero con descripciones en `cae`.** El contrato pide el nombre del test que cae, y se corrigió leyendo `scripts/meta-guard-mutaciones.mjs` antes de empujar.

El fallo que generaliza es otro: un lanzador de examen que pregunta a todos los modelos de la máquina y se cae entero por un solo ticket. Desde hoy lo sujeta el test nuevo:

A9: comprobación → `tests/scrum1987c-examen-un-modelo-y-think.test.mjs`

### Lo que queda

- **Pasar el examen** con las dos órdenes de arriba cuando la máquina tenga ≥ 5 GB libres. Lo decide el orquestador. Nada más que hacer en el código.
- **El apéndice con la nota** (por campo, ms por ticket y fallos típicos) va debajo de éste, con la medida de memoria de antes de cada pasada.

---

## SCRUM-1987d · Afinar la lectura con `qwen3-vl:4b` (S5): de 17/24 a 23/24, y 22/24 en tickets nuevos

**Medido contra:** `origin/main` = `26d4ac4da` · 2026-12-23T13:40:51Z (hora de GitHub). Rama `scrum-1987d-afinar-lector-de-tickets`. Solo tickets sintéticos, sin modelos nuevos y sin encender nada en producción.

**No llega al listón (0,98 = 24 de 24): no se enchufa.**

### Por qué fallaban los 7 (primera nota, c.24124)

- **15, 22 y 24, vacíos:** se acababa el contexto pensando. Repetidos con la configuración original: entrada + salida = 1.127+2.969, 1.181+2.915 y 1.165+2.931, 4.096 justos en los tres, con `done_reason: length`.
- **`think: false` no apaga nada:** la plantilla de este modelo en Ollama abre `<think>` siempre.
- **16, 17 y 18:** daba el nombre comercial, y la verdad pide el titular del NIF. La pregunta no lo decía. **La verdad del banco está bien.**
- **07:** acortó «Materiales de Construcción Peñarroya SL» a «PEÑARROYA SL». La verdad también está bien.

### Antes y después, en los 24 de siempre (un cambio cada vez)

| configuración | enteros | proveedor | nif | fecha | base | iva | total | vacías | mediana |
|---|---|---|---|---|---|---|---|---|---|
| primera nota (c.24124, del orquestador) | 17 | 17 | 21 | 21 | 21 | 21 | 21 | 3 | 27,5 s |
| razonamiento apagado de verdad | 12 | 21 | 24 | 18 | 18 | 23 | 24 | 0 | 3,0 s |
| + qué es el proveedor (v2) | 16 | 24 | 24 | 20 | 18 | 23 | 24 | 0 | 3,1 s |
| + cómo se lee la fecha (v3) | 14 | 24 | 24 | 19 | 18 | 23 | 24 | 0 | 3,3 s |
| + la base es una suma (v4) | 15 | 24 | 24 | 19 | 18 | 24 | 24 | 0 | 3,8 s |
| **el modelo copia y el código convierte (v5)** | **23** | 24 | 24 | 24 | 23 | 23 | 24 | 0 | 3,4 s |
| v5 + «un descuento no es IVA» (v6) | 23 | 24 | 24 | 24 | 23 | 23 | 24 | 0 | 3,0 s |

v5 se corrió 3 veces, con la misma nota y el mismo fallo; las demás, una. v6 no cambió nada y se queda v5. Explicarle al modelo la fecha y la suma no sirvió (v3 y v4): ve bien los números y los convierte mal. En v5 copia la fecha como está impresa, y `interpretar` la pasa a ISO y suma las bases.

**Más contexto (8.192), descartado en esta máquina y SIN nota:** el modelo ya no cabe entero en la gráfica (30 de 37 capas), la RAM libre bajó a 0,36 GB y la pasada se cortó. Más salida no se probó: sin razonar, ninguna respuesta se corta.

### La nota: 24 tickets NUEVOS

`docs/cerebro/examenes/gasto.leer_ticket-nuevos/` (`pintar.mjs --semilla 20261223`), generados DESPUÉS de cerrar la configuración en el commit `91a333ab5`. Con otra semilla las tiendas habrían sido las mismas, y el proveedor es el campo que más fallaba: por eso con semilla nueva los nombres también son nuevos.

| enteros | proveedor | nif | fecha | base | iva | total | vacías | mediana | máx. |
|---|---|---|---|---|---|---|---|---|---|
| **22/24 (91,7 %)** | 23 | 24 | 24 | 23 | 23 | 24 | 0 | 3,1 s | 11,8 s |

Tres pasadas completas, con la misma nota y los mismos dos fallos (la tabla lleva los tiempos de la primera). Una cuarta se cortó a medias y no cuenta.

- **caso-05:** un «DTO. 10%» entre los artículos le hace inventarse una fila de IVA al 10 %. Es el mismo fallo que en el banco viejo.
- **caso-21:** «ALCAÑIZ» leído «ALCANZ» en un ticket arrugado.
- El del descuento se delata solo: base + cuota no da el total. El del nombre, no.

**Estos 24 ya están mirados: no valen para otra nota.** Si se vuelve a afinar, otra semilla.

### Lo que esta nota NO dice

- Los nuevos salen del mismo generador, con el mismo dibujo. La pregunta nombra «FECHA:» y «Titular:», que son las etiquetas de ese dibujo. **Con tickets de verdad la nota puede ser otra**, y no está medida.
- **El tiempo depende de que la gráfica esté libre.** El máximo incluye cargar el modelo (primer ticket). En una pasada (v5, la 2) la imagen se leyó con el procesador y la mediana fue de 28,2 s, con el mismo acierto.
- Con `--hilos 3` (el valor por defecto desde hoy, a petición del orquestador), el examen entero tarda 88 s y usa 1,46 núcleos de media.

Datos de cada pasada: `docs/master/evidencias/SCRUM-1987/1987d-pasadas.json`. Para repetirla:

    node scripts/examen-ticket/examen.mjs --banco docs/cerebro/examenes/gasto.leer_ticket-nuevos --maquina --modelo qwen3-vl:4b --sin-razonar --pregunta v5

Mutaciones: catálogo → `tests/scrum1987d-examen-configuracion-y-banco-nuevo.test.mjs`

A9: sin fallo que generalice — la pasada con contexto 8.192 se lanzó sin vigilar la RAM mientras corría, y la máquina se quedó en 0,36 GB. Se cortó y se descargó el modelo; el límite de hilos y la descarga al acabar quedan en el propio examen.

---

## SCRUM-1987e · Avisar cuando la lectura no cuadra (S5)

**Medido contra:** `origin/main` = `b186d22cd639b67e1d279239f488478040293842` · 2026-12-23T21:01:12Z (hora de GitHub). Rama `scrum-1987e-avisar-lectura-que-no-cuadra`. Sin cargar ningún modelo.

`scripts/examen-ticket/comprobar.mjs` mira si lo leído cuadra consigo mismo y marca «dudoso» el campo que no. **Nunca corrige ni propone.** Nadie lo sirve: el lector sigue sin enchufar, y el listón (0,98 y 10 s) no cambia.

### Qué comprueba

| qué | si falla, dudan | margen |
|---|---|---|
| base × tipo = cuota, por cada tipo | iva, base | 1 céntimo, por el redondeo |
| suma de las bases = base | base, iva | ninguno |
| base + cuotas = total | base, iva, total | ninguno |
| tipo de IVA que existe (`TIPOS_IVA_ES_BP`, la lista que ya había en `src/`) | iva, base | — |
| control del NIF/CIF/NIE (`validarNifEspanol`, el que ya había) | nif | — |
| la fecha existe y no es futura | fecha | — |
| falta el dato | ese campo | — |

- **El proveedor sale «sin comprobar»,** no como bueno: no hay con qué comprobarlo.
- **Cuando una suma no sale, dudan todas sus partes:** no se sabe cuál está mal, y elegir una sería inventar.
- **Un NIF vacío es dudoso,** aunque el validador lo dé por válido (en el formulario es opcional).

### La medida: es de la COMPROBACIÓN, no nota del modelo

Con las 12 pasadas guardadas de SCRUM-1987d. Los 24 tickets nuevos ya estaban mirados: no valen como nota.

| pasada | tickets malos atrapados | tickets buenos marcados | campos buenos marcados | se escapan |
|---|---|---|---|---|
| **nuevos, v5** (3 pasadas iguales) | **1 de 2** | **0 de 22** | 1 de 141 | caso-21, el nombre |
| **viejos, v5** (3 pasadas iguales) y v6 | **1 de 1** | **0 de 23** | 1 de 142 | — |
| viejos, v1 | 6 de 12 | 0 de 12 | 10 de 128 | 3 fechas y 3 nombres |
| viejos, v2 | 7 de 8 | 0 de 16 | 13 de 133 | 1 fecha |
| viejos, v3 | 7 de 10 | 0 de 14 | 13 de 132 | 3 fechas |
| viejos, v4 | 6 de 9 | 0 de 15 | 12 de 133 | 3 fechas |
| configuración original, solo los 3 vacíos | 3 de 3 | — | — | — |

- El «DTO. 10%» se atrapa en los dos bancos. Marca también el total, que estaba bien leído: es el campo bueno marcado de v5.
- **Lo que se escapa siempre es lo mismo:** un nombre mal leído, y una fecha mal leída que existe y ya ha pasado.

### Lo que esta medida NO dice

- **Las 0 falsas alarmas salen de tickets inventados, cuyas cuentas cuadran al céntimo porque las hizo un generador.** Con tickets de verdad puede haber: redondeos por artículo, tickets sin desglose, IGIC de Canarias. No está medido.
- Los fallos son pocos y se repiten: en v5 son 3 distintos (2 en los nuevos y 1 en los viejos).
- La respuesta literal del modelo solo se guardó en los tickets fallados. En los acertados se usa la del banco, que coincide campo a campo ya normalizada.

Para repetirla: `npm run build` y `node scripts/examen-ticket/comprobar.mjs`.

Mutaciones: catálogo → `tests/scrum1987e-avisar-lectura-que-no-cuadra.test.mjs`

A9: sin fallo que generalice — nada se rompió en esta pieza.
