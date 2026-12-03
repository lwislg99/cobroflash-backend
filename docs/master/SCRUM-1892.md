# SCRUM-1892 · Un producto podía apuntar al proveedor de OTRA empresa, y leer su nombre (S1)

**Medido contra:** `origin/main` = `188b655607d66107c6cc3983acc99b1462baf87e` · 2026-12-02T17:08:04Z

Versión: mantenimiento (SCRUM-1859)

A9: comprobación → `tests/scrum1892-proveedor-ajeno-en-productos.test.mjs`

Puesto S1, encargo del orquestador (verificado por él contra `origin/main` b41cecaab). Rama `scrum-1892-provider-ajeno-en-productos`.

## Qué pasaba

`createProduct` y `updateProduct` (`src/modules/products/domain/products.service.ts`) escribían `providerId` a pelo. La FK garantiza que el proveedor EXISTE, no que sea de este merchant (regla 2). Y `listProducts` y `getProductById` lo devuelven con `include: { provider: { id, name } }`: un id ajeno colado deja leer el nombre del proveedor de otra empresa. La sospecha sobre el PUT era cierta: `updateProduct` miraba la tenencia del producto, no la del proveedor nuevo.

Rojo-primero, medido con el banco desechable (Postgres 16 en 127.0.0.1, base `yaqu_1892_test`, esquema por `migrate diff --from-empty`) ANTES de tocar `src/`: los 3 casos en rojo. `createProduct` y `updateProduct` aceptaban el proveedor ajeno («Missing expected rejection»), y `POST /admin/products` con él respondía **201**.

## Qué se hizo

- `ProductRefError` (código `provider_not_found`) y `assertProviderOwned` en el DOMINIO, con el patrón de `ExpenseRefError` (SCRUM-135). Se llama en el alta y, en la edición, tras la comprobación de que el producto es del merchant. Mismo código para «no existe» y «no es tuyo»: no sirve de oráculo. `providerId: null` (quitar el proveedor) sigue siendo legítimo.
- `POST /admin/products` y `PUT /admin/products/:id` responden **400** `{ ok: false, error: 'provider_not_found' }`, sin texto nuevo para el usuario (regla 39; como el resto de códigos de esas rutas).
- `docs/BUGS.md`: la entrada va en este mismo PR que la cura (repo público).
- `tests/scrum419-…`: el gateado nuevo se declara en el inventario (3 casos).

No se toca el importador CSV ni `load-catalog`: no escriben `providerId`.

## Medido

- `tests/scrum1892-proveedor-ajeno-en-productos.test.mjs`, 3 casos con dos merchants, cada rechazo con su positivo delante:
  - alta: el propio entra, el ajeno lanza `ProductRefError`, no se escribe nada, y la lista del atacante no trae el nombre ajeno;
  - edición: re-vincular al propio funciona, al ajeno lanza y la fila conserva el propio, y `null` sigue funcionando;
  - rutas: POST y PUT con el ajeno → 400 `provider_not_found`; la ficha no enseña el nombre ajeno.
- Rojo (sin la cura): 0/3. Verde (con la cura): 3/3.
- Regresión dirigida contra el banco: los 30 tests que nombran el servicio, las rutas, `/admin/products` o `provider_not_found` (`scrum135` y el nuevo incluidos), más `scrum419`, `scrum1599f`, `scrum876e`, `scrum1415`, `scrum237` y `scrum1886`. Son 36 ficheros: 338/338.

**No medido:** yaqu.app (hasta el merge); el destino de staging del test (no hay `DATABASE_URL_TESTS` en esta máquina; el CI lo corre por `LIBRO_PG_URL`).
