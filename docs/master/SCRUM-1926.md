# SCRUM-1926 · Las rutas de IA que apagó SCRUM-1919 pasan a TAREAS del cerebro: presupuesto y albarán

**Medido contra:** `origin/main` = `35d61f6e2e0418a56701fe23302a2d0c1fc1d445` · 2026-12-24T16:19:22Z

Versión: Tu IA (SCRUM-1936)

A9: sin fallo que generalice — una mutación nació con el ancla repetida y la cazó el propio guion al exigir que apareciera una sola vez.

Encargo del orquestador (24-dic-2026). Sin esquema, sin dependencias, sin variables ni interruptores, sin texto visible nuevo,
sin tocar el camino de emisión ni `public/`. `PUERTA_GEMINI` sigue cerrada y `gemini.ts` no se borra: es decisión aparte.

## Dónde estaba cada una de las cinco

| En el ticket | Cómo estaba en `main` | Qué se hace |
|---|---|---|
| `parte.lineas_dictado` | Hecha en SCRUM-1996 como `parte.ordenar_dictado`; la ruta la pide por `cerebroDelComercio` | Nada |
| `ticket.leer_foto` | Registrada en SCRUM-1987 como `gasto.leer_ticket`, no servida | Nada: el ticket pide registrarla y no encenderla |
| `mensaje.redactar_whatsapp` | La función y su ruta se RETIRARON por decisión del fundador (SCRUM-1182, SCRUM-1656 c.24552) | Nada: registrarla sería una tarea sin quien la pida |
| `presupuesto.sugerir_lineas` | Sin registrar; la ruta preguntaba por Gemini | **Hecha aquí** |
| `albaran.lineas_dictado` | Sin registrar; la ruta preguntaba por Gemini | **Hecha aquí** como `albaran.sugerir_lineas`, que es el id que la pantalla ya espera (`TAREAS_IA_DE_PANTALLA`, `api.js`) |

## Qué cambia

- Las dos tareas entran en `REGISTRO_TAREAS` con el régimen de las otras dos sin banco: `version: '1'`, umbral 0,98, tope de
  10 s, **sin medida ni prompt**. La válvula dice `sin_medida` con cualquier modelo, y `GET /admin/ia/disponible` no las anuncia.
- `POST /admin/ai/suggest-quote` y `POST /admin/ai/suggest-albaran-lines` preguntan al cerebro del comercio si sirve su tarea
  (`cerebroSirve`), en el mismo sitio donde preguntaban por Gemini. Ya no llegan a Gemini ni con su puerta abierta.
- Lo que conteste el cerebro pasa por el saneador de siempre: `mapearLineasSugeridas` y `sanearLineasAlbaran`. En un albarán
  SIN_VALORAR no sale precio ni IVA aunque el cerebro los diga.
- Los fallos del cerebro salen con respuestas que ya existían: `no_disponible` → 503; plazo, presupuesto o error → 502
  `ai_provider_error`; esquema inválido → 422.
- El esquema que se le pide se DERIVA del que se le pedía a Gemini (`aJsonSchema`), sin segunda copia.
- El camino viejo de Gemini sigue dentro de `suggestQuoteLines` y `suggestAlbaranLines` cuando no se les pasa cerebro; las
  rutas lo pasan siempre. Lo ejecutan `scrum1919`, `scrum2186` y `scripts/voice-eval.mjs`. Se va cuando se decida borrar `gemini.ts`.

## Medido

- **Byte a byte:** 18 peticiones (dos rutas; interruptor del albarán encendido y apagado; cuerpos buenos, malos y ausentes) contra el
  código de `main` y contra éste: estado, `Content-Type` y cuerpo idénticos (12 × 503, 6 × 404).
- Pruebas nuevas: 5 + 5, por HTTP contra las rutas reales de `dist/`, sin red y sin base. Contra `main`, las 5 del presupuesto caen.
- Mutaciones: las 10 declaradas caen, y siguen cayendo las 4 de `scrum2186` que apuntan a `ai.service.ts`.

Mutaciones: catálogo → `tests/scrum1926-sugerir-lineas-cerebro.test.mjs`
Mutaciones: catálogo → `tests/scrum1926b-albaran-lineas-cerebro.test.mjs`

## Censos ampliados, con permiso

**Permiso del fundador**, en la ventana del orquestador, 2026-12-26T17:59:30Z (uuid `694b2a96-cdba-47d1-9b88-24a43dcbc52c`):
«sí, sube las dos rutas de la IA apagadas y apúntalas en las listas de las pruebas».

Listas escritas a mano que se amplían, sin tocar nada más de esas pruebas:

- `scrum1924` ③ (dos casos) y `scrum1950` ④: las tareas registradas suman `presupuesto.sugerir_lineas` y `albaran.sugerir_lineas`.
- `_huerfanos-declarados.mjs` (`scrum411`): se declara `isAiConfigured`, que se queda solo para el camino viejo de Gemini.

## Lo que NO se ha hecho

- Ni banco ni prompt para las dos tareas: sin ellos no se sirven en ningún entorno.
- El tope de 40 usos por hora sigue siendo el de siempre, común a las dos rutas.
- El 503 sigue llevando el texto viejo que nombra Railway: cambiarlo es otro texto y otra firma.
- yaqu.app: sin verificar.
