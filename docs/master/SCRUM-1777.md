# SCRUM-1777 · el panel ve el Bizum de cada negocio: `/admin/me` y `/admin/merchant` leen `merchants.flags`

**Medido contra:** `origin/main` = `388dd0a093c306f25aab0d0c61f69f0e28960b99` · 2026-12-24T03:40:11Z (cabecera `Date:` de GitHub).

A9: comprobación → `tests/scrum1774a-bizum-override-en-admin.test.mjs`
Mutaciones: catálogo → tests/scrum1774a-bizum-override-en-admin.test.mjs

**Qué pasaba.** Resto de SCRUM-1774a. Tres llamadas a `isFlagEnabled('BIZUM_MANUAL_ENABLED', …)` de `src/app.ts` armaban el
comercio como `{ id, country }`, sin `flags`, y contestaban el global: `bizumManualEnabled` y `bizumSinTelefono` de
`GET /admin/me`, y `viasDeCobro` de `GET /admin/merchant`. Con el interruptor encendido solo para un negocio, el panel le
decía que no tenía Bizum mientras `confirm-bizum` sí le aceptaba el cobro.

**El cambio.** Se pasa `flags` en las tres. Los dos `select` ya lo traían (`/admin/me`, por SCRUM-289; `getMerchantProfile`,
por A14.3): no se toca ninguna consulta. `isFlagEnabled` no cambia.

**La columna en crudo.** No sale en `/admin/me` ni en el perfil reducido del técnico (caso ④). En `GET /admin/merchant` del
jefe YA salía antes (`...merchant`) y sigue igual: ni se añade ni se quita.

| aceptación | dónde se ve |
|---|---|
| global apagado + negocio encendido → encendido; al revés → apagado; las dos rutas | `tests/scrum1774a-…test.mjs`, casos 1777 ①, ② y ③ |
| negocio sin nada propio, igual que hoy | los mismos casos: `null` y `{}`, con el global en los dos valores |
| `flags` en crudo no sale por donde no salía | caso 1777 ④ (control: verde también antes del arreglo) |
| rojo antes del arreglo | contra el `dist/` de `main`: 10 casos, 7 pasan y caen ①, ② y ③ |
| mutación que quite los `flags` | las tres nuevas del catálogo, una por llamada |

**Cómo prueba.** La app real de `dist/` por HTTP, con su `requireAuth` (`tests/_banco-camino-real.mjs`), y un doble de Prisma
que devuelve solo las columnas del `select`.

**Las otras llamadas de esas dos rutas, miradas y sin tocar:**
- `PUBLIC_PROFILE_ENABLED` (`/admin/merchant`): ya pasaba `flags`.
- `VOICE_QUOTE_ENABLED` y `VOICE_ALBARAN_ENABLED` (`/admin/me`): tampoco los pasan. La Parte P del máster los declara de
  alcance **global**, así que no es el mismo defecto; pero `POST /admin/ai/suggest-albaran-lines` (`ai.routes.ts`) sí mira los
  `flags` del negocio con `VOICE_ALBARAN_ENABLED`, y ahí pantalla y servidor pueden discrepar. Decidirlo no es de este ticket.

**No comprobado:** yaqu.app (la rama no está desplegada), la tanda completa y el ticket en Jira (sin acceso desde esta sesión: se trabajó con el encargo).
