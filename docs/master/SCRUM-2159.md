# SCRUM-2159 — Las solicitudes de consultoría se pueden leer (servidor)

**Puesto:** S1 · **Rama:** `scrum-2159-solicitudes-de-consultoria` · 23-dic-2026
**Medido contra:** `origin/main` = `8d144732eb462ceca2de6dfb582d52f26e20385e` · 2026-12-23T15:24:11Z
A9: comprobación → `tests/scrum2159-solicitudes-de-consultoria.test.mjs`
Mutaciones: catálogo → `tests/scrum2159-solicitudes-de-consultoria.test.mjs`

El formulario de `/consultoria/` guarda cada solicitud en `consultoria_solicitudes` (SCRUM-2003) y nada las enseñaba.
Esta es la parte de servidor. La pantalla la hace la S4.

## La ruta

`GET /admin/plataforma/consultoria`, de solo lectura, sin parámetros:

```json
{
  "solicitudes": [
    { "fecha": "2026-12-23T10:00:00.000Z", "nombre": "…", "empresa": "…", "contacto": "…", "personas": "6-20", "texto": null }
  ],
  "hayMas": false
}
```

- La más nueva primero, 200 como mucho. `hayMas` dice si se ha quedado alguna fuera.
- `texto` puede ser `null`. `contacto` es lo que escribió la persona. `personas` es el tramo que eligió.
- Sin solicitudes: `{ "solicitudes": [], "hayMas": false }`. Quien no es el dueño: 403 `{ "error": "forbidden" }`.

## La puerta

La de `platform-funnel` y `planAdmin.routes.ts`: `requireRole('admin')` delante y `isVerifiedPlatformOwner` detrás (correo
en `OWNER_EMAILS` y marca en la base). Va antes de leer la tabla. No filtra por `req.merchantId` porque esta tabla no tiene
comercio: son personas que escribieron a YaQu.

Son datos personales: ninguno va al log. Si la consulta falla, se escribe solo el código del error.

Declarada en `src/core/http/adminOnlyRoutes.ts` y, hasta que la S4 la conecte, en `scripts/_sin-consumir-declarados.json`.

## Aceptación

| aceptación | dónde se ve |
|---|---|
| Fecha, nombre, empresa, contacto, personas y texto, la más nueva primero y con tope | `tests/scrum2159-…test.mjs`, casos «el dueño las ve» y «con más filas que el tope» |
| 403 para todos los demás, incluido el administrador de una empresa | los tres casos en rojo del mismo fichero: además, no se lee ninguna fila |
| Nada de datos personales en los logs | caso «si la base falla», y el del dueño, que exige el log vacío |
| La pantalla | NO HECHO → S4, en SCRUM-2159 |

No se ha leído la tabla de producción.

## 2159b · La misma ruta por la app entera (S1, 23-dic-2026; solo pruebas)

**Medido contra:** `origin/main` = `c0a421a36e374e60ae69dddbab4b995e2693f883` · 2026-12-23T19:21:00Z
A9: sin fallo que generalice — no había defecto: faltaba la prueba con `dist/app.js`.
Mutaciones: catálogo → `tests/scrum2159b-solicitudes-por-la-app-entera.test.mjs`

Sin sesión, 401; el administrador normal de una empresa, 403; una ruta inventada al lado, 404; y el dueño, 200. En los tres
primeros no se lee ni una fila. Las 2 mutaciones caen: quitar el montaje y quitar la puerta del dueño.

La sesión la exigen dos montajes de `src/app.ts`: el de `/admin/plataforma`, anterior, y el de la propia ruta. Quitarla solo
del segundo no abre nada, y esta prueba no lo distingue (medido).

# SCRUM-2159b — La pantalla de las solicitudes de consultoría

**Puesto:** S4 · **Rama:** `scrum-2159b-pantalla-solicitudes`, sobre la de S1 · 23-dic-2026
**Skill UI:** cargada
**Medido contra:** `origin/main` = `a6569f690805600254ed98468997a32f0de39034` · 2026-12-23T16:01:24Z
A9: comprobación → `tests/scrum2159b-pantalla-de-las-solicitudes.test.mjs`
Mutaciones: catálogo → `tests/scrum2159b-pantalla-de-las-solicitudes.test.mjs`

Tarjeta propia en Informes (`public/dashboard/js/reportsView.js`), justo encima de «Funnel de plataforma», sin entrada en
el menú. Textos: `docs/microcopy/2026-12-23-SCRUM-2159-solicitudes-de-consultoria.md`. La ruta de S1 no se toca.

- La tarjeta nace oculta y solo se enseña cuando la ruta contesta. Con 403 se queda oculta y vacía.
- El error solo sale si el embudo ha contestado, que es lo que prueba que mira el dueño. Si fallan los dos, no sale nada.
  Las dos piezas comparten la misma llamada al embudo: no se pide dos veces.
- Una respuesta sin lista es un error, no «Todavía no hay solicitudes.».
- Lo que escribió la persona entra con `textContent`.
- La ruta pasa a `retiradas` en `scripts/_sin-consumir-declarados.json`.

## Medido en navegador

`scripts/capturas-solicitudes-consultoria.mjs`, con datos inventados y servidor local: 8 escenas de 8 sin defecto (con
solicitudes, vacía, error y sin permiso, a 390 y 1280). Nada se sale de la tarjeta, tampoco un correo de 95 caracteres;
sin desborde; «Reintentar» mide 44 px. Capturas en `docs/master/evidencias/SCRUM-2159/`.

## Aceptación

| aceptación | dónde se ve |
|---|---|
| El dueño lee las solicitudes en su pantalla, con sus campos | casos «el dueño ve cada solicitud» y «justo encima de Funnel» de `tests/scrum2159b-pantalla-de-las-solicitudes.test.mjs` |
| Con 403 no se pinta nada, ni el hueco | caso «con 403» del mismo test, y la escena `sin-permiso` del guion |
| Lo que escribió la persona es texto, nunca HTML | caso «es texto, nunca HTML» |
| Visto en yaqu.app | NO HECHO → tras el despliegue; solo lo puede ver la cuenta del dueño |

No se ha leído ninguna solicitud real.
