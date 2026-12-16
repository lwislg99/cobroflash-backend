# SCRUM-2051 · negocio sin zona horaria: la franja 09:00-21:00 de J6 se contaba en UTC (S1) · rama `scrum-2051-zona-horaria-por-defecto-es`

**Medido contra:** `origin/main` = `7a74d999e8ac3ed3e14df7bce1c5aa204700286b` · 2026-12-16T10:19:01Z (hora del commit en GitHub) · medido el 16-dic-2026 ~16:30Z.

> Decisión del orquestador (encargo del 16-dic-2026): ES sin zona → `Europe/Madrid` AL LEER, sin
> escribir en la base y sin esquema. Canarias, como límite registrado. Sin zona y sin país: lo de hoy.
> J6 (regla 28): no cambia qué se envía ni a quién; solo cuándo.

A9: sin fallo que generalice — la primera mutación del catálogo no compilaba (nombraba un import que el
arreglo había quitado) y el ejecutor lo dijo («build rojo»), no la dio por muerta. Se cambió por una que
compila e imita el defecto (país ignorado → UTC) y muere.

## Medido

- **Prueba en rojo, sobre `main` sin arreglo** (commit `14d13b9eded677b44191c6d0b276fb04308cf9bd`):
  negocio `country: 'ES'`, `timezone: null`, 20:30Z del 10-dic (21:30 en Madrid) → el recordatorio
  **sale** (buzón: 1, esperado 0). Control positivo: 09:00Z (10:00 en Madrid) → sale (1).
- **La premisa del ticket «ninguna ruta escribe la zona» ya no es cierta:** desde SCRUM-1522e el alta la
  escribe desde la provincia (`zonaDeAlta`, `auth.service.ts:452`). Un negocio ES sin zona es, por
  tanto, uno anterior a eso o creado por otro camino. **Cuántos hay en producción no lo he medido**
  (no se leen datos de producción desde aquí).
- **Censo por AST** de `isQuietHours(…)` en `src/` (todos los `.ts`): **4 llamadas** — recordatorio,
  reseña tras el pago y mantenimiento ×2. Las cuatro contaban la zona con `zonaDelMerchant` (UTC sin zona).

## Arreglo

- `src/core/envios/zonaDeLaFranja.ts` (nuevo): la zona de la franja de J6. Zona guardada y válida → esa;
  sin zona y país `ES` → `Europe/Madrid`; si no → `zonaDelMerchant` (UTC, lo de hoy).
- **No se toca `ZONA_POR_DEFECTO`** (`core/zonaDelMerchant.ts`): la leen el sello de la factura, el año
  de la serie y los plazos — camino de emisión (regla 40).
- Pasan a `zonaDeLaFranja`: el recordatorio de presupuestos (`reminder.service.ts`) y las dos llamadas
  del mantenimiento (`maintenance.service.ts`; `horaTranquilaDe` pide además `country` en su `select`).
- `tests/scrum1912-recordatorio-en-franja.test.mjs`: su catálogo apunta a la línea nueva (las mismas dos
  mutaciones; las dos siguen muriendo).

**Efecto en el reloj, para un negocio ES sin zona:** invierno, de 10:00-22:00 a 09:00-21:00 de Madrid;
verano, de 11:00-23:00 a 09:00-21:00. La hora 09:00-10:00 (invierno) pasa a estar permitida: es el
mismo envío, antes. Ningún envío nuevo.

## Lo que queda fuera, y por qué

- **Reseña tras el pago** (`resenaTrasElPago.ts`): sigue con `zonaDelMerchant`. Para que sepa el país,
  los DOS webhooks de cobro que la llaman (`psp.routes.ts`, `mpWebhook.routes.ts`) tendrían que pedir
  `country` en su `select`: tocar esas rutas es STOP de dinero. Está en la lista de EXCEPCIONES del censo,
  por línea y con su motivo. El orquestador (16-dic) NO lo autoriza dentro de este ticket: va aparte en
  **SCRUM-2080**, sin GO todavía, y la excepción del censo se queda como está. Hueco conocido: un negocio ES sin zona
  puede recibir la petición de reseña hasta las 22:00 de su reloj en invierno.
- **Canarias (límite, no se adivina):** un negocio canario sin zona cae a la península; con la franja de
  Madrid, en Canarias puede salir a las 08:00 de su reloj. No se deduce Canarias de ningún otro dato.
  (Lo más estricto para J6 sería la intersección de las dos franjas, 10:00-21:00 de Madrid. El
  orquestador, 16-dic: se queda como límite registrado, sin intersección; las altas nuevas ya guardan
  la zona, así que sólo afecta a altas antiguas de Canarias.)

## Pruebas

`tests/scrum2051-franja-sin-zona.test.mjs` — 7 casos: el recordatorio real de `dist/` con la base
doblada y el WhatsApp en dry-run (control 10:00 sale · 21:30 NO sale · sin país sigue en UTC), la
función caso a caso, y el censo por AST (población: los `.ts` de `src/`, suelo ≥ 4 llamadas; lista de
excepciones con su mitad «caducada»).

Mutaciones: catálogo → `tests/scrum2051-franja-sin-zona.test.mjs` (4/4 mueren, build entre una y otra,
restauradas con `git restore --source=HEAD`, `git status --porcelain` vacío al acabar) y
`tests/scrum1912-recordatorio-en-franja.test.mjs` (2/2 mueren con el catálogo actualizado).

Vecinos: 20 ficheros (1586, 1622, 1727b, 1912, 1915, 1915b, 2049 ×7, 2051, 2057, 262, 332, 394, 643 ×2)
→ 141 tests · 139 pass · 0 fail · 2 skipped (1915b y 2049 punta a punta, gateados por base).
