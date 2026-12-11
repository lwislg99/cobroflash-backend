# SCRUM-1996 · El parte se dicta y NUESTRA IA lo ordena en líneas — pieza ①: `parte.ordenar_dictado` registrada y la ruta del dictado por la puerta del cerebro

**Medido contra:** `origin/main` = `8a9b23fec22684c0ea85a210d93d0a49e38fcbd6` · 2026-12-09T12:43:52Z

Versión: Tu IA (SCRUM-1936)

A9: sin fallo que generalice — las mutaciones las comprobé con un script aparte (fuera del repo), con restauración byte a byte, como en SCRUM-1987; es lo que ya existe.

Puesto S1, encargo del orquestador (9-dic, tarde) sobre la idea del fundador del 9-dic: «al crear el parte de trabajo poder hablar o escribir todo lo que ha hecho malamente y que te lo ordene en líneas». Rama `scrum-1996-dictado-cerebro-propio`. **Solo la pieza ①.** ② (banco), la capa propia y la verificación de S2 van aparte, y el ticket NO se cierra con esto.

Sin esquema, sin dependencias, sin variables de entorno, **sin texto visible nuevo** (ni un byte de `public/`), sin Gemini, sin tocar el camino de emisión.

## Qué se hizo

- **① La tarea, en el registro.** En `src/core/cerebro/cerebro.ts`, `TareaId` suma `'parte.ordenar_dictado'` y `REGISTRO_TAREAS` añade su definición. Copia el patrón de `gasto.leer_ticket` (SCRUM-1987): `version: '1'`, `metrica: 'dictados_ordenados_sin_editar'` (la proporción de dictados del banco cuyas líneas, ya saneadas, salen bien ENTERAS al primer intento), `umbral: 0.98`, `msMax: 10_000` y `ultimaMedida: MEDIDAS[…] ?? null` (hoy `null`). Sin prompt, a propósito: nace con su banco. El id es **exactamente** el que la pantalla ya pide (`TAREAS_IA_DE_PANTALLA.ordenarDictadoParte`, `api.js`). El ticket decía `parte.ordenar_lineas` y no era el bueno (hallazgo de S2, c.23317); el test lo lee del fichero.
- **② La ruta, por la puerta del cerebro.** `POST /admin/partes/:id/dictado` (`partes.routes.ts`) deja de llamar a `suggestLineasDeParte` (Gemini) y a `isAiConfigured`. Ahora llama a `ordenarDictadoConElCerebro(cerebroDelComercio(req.merchantId), dictado)`, que es el patrón del importador: el dominio recibe el cerebro de quien llama, y la puerta es única (SCRUM-1951). El dominio nuevo, `src/modules/jobs/domain/dictadoConElCerebro.ts`, hace estas cosas:
  - pide la tarea con `completarSinLanzar`;
  - usa el MISMO esquema que se le pedía al modelo externo, ahora en JSON Schema: `bloque`, `descripcion` y `unds` anulable, sin precio ni IVA;
  - pasa TODO por `sanearDictadoDelParte` con el dictado original, así que la cantidad que el texto no dice no llega (SCRUM-683);
  - devuelve el `fallo` del cerebro para que la ruta decida.
- **Lo que pasa hoy en producción.** `cerebroDelComercio` da «ninguno» (D3 sin firmar) y, aunque diera un modelo, la válvula dice `sin_medida`. La ruta contesta 200 con la propuesta VACÍA y `motivo: 'sin_lineas_reconocidas'`, como antes sin clave. La tarjeta «Cuéntalo con tu voz» sigue oculta (SCRUM-1925 P5), porque `GET /admin/ia/disponible` no anuncia la tarea.

## Guard REAPUNTADO por cambio de diseño (regla 41): GO del orquestador, SCRUM-1656 c.23324

`tests/scrum1856b-aviso-no-contesto.test.mjs` ② leía el handler y exigía `noContesto = esCaidaTransitoria(err)`, es decir, el 5xx transitorio de Gemini. Con el cerebro propio ese `err` ya no existe, porque el cerebro nunca lanza y devuelve su fallo como VALOR. Se descartó dejar un `catch` muerto solo para que pasara. El guard ahora exige `const noContesto = fallo === 'tiempo_agotado';`, que es lo que se cura reintentando, y tiene el MISMO rigor que antes:

- `noContesto` se asigna en UN solo sitio;
- `no_disponible`, `esquema_invalido`, `presupuesto_agotado` y `'error'` no aparecen en el handler;
- sigue prohibido fuera del handler;
- su mutación en `MUTACIONES_QUE_ME_TUMBAN` apunta a la línea nueva y **cae en rojo** (comprobado).

El literal firmado de la pantalla no cambia.

## Otros tests tocados a propósito (no se aflojan)

- `scrum1924` ③ «el registro es CERRADO»: la lista exacta pasa a `[mapeo, gasto.leer_ticket, parte.ordenar_dictado]`, y las sin medir son exactamente esas dos.
- `scrum1950` ④: las únicas sin prompt pueden ser esas dos, y para ellas sigue exigido `ultimaMedida === null` y que ni una medida buena las sirva sin prompt.
- `scripts/_sin-consumir-declarados.json` (trinquete SCRUM-1185): se declaran `suggestLineasDeParte` y `esCaidaTransitoria` (`gemini.ts`), los dos sin consumidor de producción desde este cambio, con carril S1, ticket SCRUM-1996 y el mismo motivo que el punto siguiente.
- `tests/_huerfanos-declarados.mjs` (trinquete SCRUM-411): `suggestLineasDeParte` se queda sin llamador. Se declara `SUPLANTADO_POR_UNA_COPIA` con fecha y motivo, que es el camino normal del fichero. No se borra de paso porque `scrum683b` ① y `scrum1856a` lo CORREN. Lo retira quien retire el cable de Gemini (SCRUM-1919), en el mismo commit que esos dos casos.

## Medido

- `tests/scrum1996-dictado-cerebro-propio.test.mjs` (5 tests), sin red y sin base:
  - ① registrada con el id del botón, `sin_medida`;
  - ② un «falso» `comoModelo` y `cerebroDelComercio(87)` dan `no_disponible` y la propuesta vacía con su motivo de siempre; el dictado vacío no gasta llamada;
  - ③ con el doble exento, el «dos» del dictado llega y el 3 inventado se retira y se cuenta;
  - ④ una respuesta de 10 min da `tiempo_agotado` a los 10 s simulados, con el motivo intacto;
  - ⑤ el handler llama por `cerebroDelComercio` y su código, sin comentarios, no nombra `suggestLineasDeParte`, `isAiConfigured`, `esCaidaTransitoria` ni `crearCerebro`.
- **Mutaciones:** caen las 4 del test nuevo y las 3 propias de `scrum1856b` (②③, incluida la reapuntada). La de `gemini.ts` (①) pide recompilar `dist/` y no es de este cambio.
- Vecinas en verde, 114/114: `scrum1924`, `1925`, `1925b`, `1950`, `1951`, `1987`, `683b`, `1856a`, `1856b`, `411` y `705`, más la nueva.

Mutaciones: catálogo → `tests/scrum1996-dictado-cerebro-propio.test.mjs`

## Lo que queda (NO es de esta pieza)

- **②** El banco de 15-20 dictados «malamente» con sus líneas esperadas (carril J, SCRUM-1947). Con él vienen su prompt en `prompts.ts`, su acta y la métrica `dictados_ordenados_sin_editar` enseñada a `scripts/cerebro/medir-tarea.mjs`. Hasta que exista, la tarea **no se sirve en ningún entorno, staging incluido**.
- **La verificación de S2 (c.23317)** solo podrá recorrer la pantalla entera cuando la tarea se sirva, es decir, con banco aprobado y un adaptador en `cerebroDelComercio` (D3). Tras el merge de esta pieza, lo que se puede comprobar en staging es que `POST /admin/partes/:id/dictado` contesta 200 con la propuesta vacía y sin llamar a Google.
- El comentario de `public/dashboard/js/api.js` que dice que el registro «solo tiene `importador.mapeo_columnas`» sigue desfasado. Es carril S2 (ya anotado en SCRUM-1987).
