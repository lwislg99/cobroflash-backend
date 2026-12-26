# SCRUM-1930 · 1.2·P2 — El adaptador `ollama-local` del cerebro, solo para desarrollo y bancos (S1) · rama `scrum-1930-adaptador-local`

**Medido contra:** `origin/main` = `0695d9ccf21c7857b1563c1866c7150376898d0a` · 2026-12-24T18:21:21Z

Versión: Tu IA (SCRUM-1936)

A9: comprobación → `tests/scrum1930-ollama-local.test.mjs`

La lección: «la dirección es 127.0.0.1» no basta para que los datos no salgan: Ollama también sirve modelos de su nube por la dirección local, y Node puede mandar los `fetch` por un proxy. El encargo no lo nombraba; salió al leer la documentación oficial, y está probado.

Mutaciones: catálogo → `tests/scrum1930-ollama-local.test.mjs`

🔴 **NUNCA se configura en Railway.** Dicho también en `ollamaLocal.ts` y `delComercio.ts`, y si alguien pusiera las variables allí, el adaptador no arranca.

Sin esquema, sin dependencias, sin textos visibles, sin tocar el camino de emisión.

## Qué se hizo

- **`src/core/cerebro/ollamaLocal.ts` (nuevo).** No arranca, y la puerta se queda en «ninguno», si:
  - la dirección no es, letra por letra, `http://127.0.0.1:<puerto>`. `localhost` (lo resuelve el sistema) y `::1` se RECHAZAN: la decisión dice «solo 127.0.0.1». Se mira el texto y no `new URL()`, que convierte `127.1` o `0x7f.0.0.1` en 127.0.0.1;
  - `NODE_ENV` es `production` o hay cualquier variable `RAILWAY_*` (staging y `railway run` incluidos);
  - Node manda los `fetch` por un proxy (`NODE_USE_ENV_PROXY`, `--use-env-proxy`);
  - el modelo se llama `…cloud`. Y un alias con nombre local lo delata `/api/show` (`remote_host`, `remote_model`), que se pregunta ANTES de mandar un solo dato.
- **La petición** es `POST /api/chat` según https://docs.ollama.com/api/chat (`stream: false`, `format` = el esquema, `num_predict` = el tope de tokens), con los valores de las cintas del banco (temperatura 0, semilla 42, contexto 4096). Una redirección no se sigue. No escribe logs.
- **La puerta, el plazo y el umbral son los de siempre.** `cerebro.ts`: `elegir` y `ConfigCerebro` conocen `ollama-local`, y `completar` le pasa al adaptador la petición entera (necesita el esquema y el tope de tokens).
- **`delComercio.ts` lee `CEREBRO_ADAPTADOR` y `CEREBRO_TAREAS`** (decisión D3, c.24740). Sin `CEREBRO_ADAPTADOR=ollama-local`, «ninguno», como antes. La dirección (`http://127.0.0.1:11434`) y el modelo (`qwen2.5:7b-instruct`) van fijos: la decisión solo nombra dos variables.

## Límites

- **Hoy no sirve ninguna tarea.** La válvula del banco (SCRUM-1950) también manda aquí, y ninguna tarea pasa su umbral (el mapeo, 155/176 frente a 0,98). Para que P10 mida un modelo nuevo por esta puerta hará falta decidir cómo mide un banco una tarea sin aprobar; aquí no se ha abierto ese hueco.
- Probado con un servidor FALSO, no con un Ollama de verdad.
- El esquema que hoy pide el importador no es el que grabó las cintas (ya lo decía SCRUM-1950): su primera medida con este adaptador es una versión nueva.
- No avisa en el log cuando no arranca: se ve en `adaptador: 'ninguno'`.

## Medido

- **Rojo primero:** en la primera entrega, 12 de 12 en rojo con el `cerebro.ts` y el `delComercio.ts` de `origin/main` (los casos de rechazo caen por su control positivo: el adaptador no existía). **Verde:** 12 de 12.
- **Mutaciones:** 19 de 19 caen. Las de las vecinas del cerebro siguen cayendo: 1924 9/9, 1925 7/7, 1950 8/8, 1951 4/4, 1987 3/3. La primera pasada dio «0 de 0 caen» con salida 0: el censo solo lee literales y los nombres iban en variables. Corregido.
- `scrum1325b` cayó en la primera versión por cuatro expresiones regulares sin declarar en `ollamaLocal.ts`. No se tocó su catálogo: se reescribieron como comparaciones de texto, que aquí son más claras.

## Rojo en el CI (#4039): scrum1185 ①

El guard vio dos piezas. No la corrí antes de entregar: `pre-push` no la incluye.

- `export · …::adaptadorOllamaLocal`: `elegir` lo cargaba con `require()` y el censo no sigue eso. Ahora es un import normal, y el guard ya no la marca. Se retira la prueba de la carga perezosa: quedan 11. **Efecto:** `scrum1987` ② y ③ cayeron, porque su banco copia `cerebro.js` a un temporal sin `ollamaLocal.js`. Se añade UNA línea a su `copiaDelCerebro`, que enseña a la copia el fichero nuevo; no cambia ninguna afirmación de la prueba (visto bueno del orquestador).
- `ciega-llamada-opaca`: las dos rutas van ya literales en su `fetch`, y el guard la SIGUE marcando (`::responder`). La sonda solo reconoce rutas cuyo primer tramo es de un router de YaQu, y `/api` no lo es: no puede leer una llamada a un servidor ajeno. Las de Gemini y WhatsApp están declaradas por lo mismo.

**Declarada con permiso del fundador.** Luis, en la ventana del orquestador, 2026-12-26T18:00:10Z (uuid `3dbb28de-d2cd-46f8-83a5-dad9f2ba6207`): «sí, apunta la IA de nuestro ordenador en la lista de esa prueba y súbela». Es UNA entrada en `scripts/_sin-consumir-declarados.json` (carril S1); la sonda y la prueba `scrum1185` no se tocan. La cita la transmitió el orquestador.
