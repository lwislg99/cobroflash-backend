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
