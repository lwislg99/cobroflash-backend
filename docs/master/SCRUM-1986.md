# SCRUM-1986 · Doble facturación parte ↔ albarán — CONFIRMADA en banco; el arreglo espera el GO
**Medido contra:** `origin/main` = `79763014a2ada641a28d85b23a4bf0df434e72ed` · 2026-12-08T17:25:36Z (cabecera `Date` del servidor; banco desechable propio, Postgres 16.4, loopback, `yaqu_libro_test`)

Versión: 1.10 (SCRUM-1973)

A9: sin fallo que generalice — el tropiezo de los node_modules ya va como cicatriz S1 en el PR de SCRUM-1978 (#3590), y el `git switch` lo paró `guard-dangerous`, que hizo su trabajo

Rama `scrum-1986-doble-factura-parte-albaran` (S1). Este PR solo LEE el camino de emisión (regla 38). Trae el test y los registros.

## La medida (las rutas reales, app compilada, banco desechable)

`tests/scrum1986-parte-y-albaran-no-facturan-dos-veces.test.mjs`: presupuesto aceptado, parte firmado, y el albarán dado de alta por `POST /admin/jobs/:id/albaranes`, que es la ruta que escribe `parteId`. El fixture solo enlaza su línea a la del presupuesto y lo firma, que en la pantalla hacen el profesional y el cliente.

| fila | camino | resultado medido |
|---|---|---|
| ① | `convertir-en-factura` del albarán → `POST /admin/partes/:id/facturar` | **201**, segunda factura (F260001 + F260002, 91,96 € las dos) |
| ② | albarán en una recapitulativa (`Albaran.invoiceId`) → facturar el parte | **201**, segunda factura |
| ③ | facturar el parte → `convertir-en-factura` de su albarán | **201**, segunda factura |
| control | facturar el parte con su albarán SIN facturar | 201, una factura (verde) |

La fila donde la causa NO está (el control) existe y sale verde. Las tres en rojo comparten la misma causa.

## La causa

- `facturarParteDeMerchant` (`src/modules/invoicing/domain/facturaDesdeParte.ts`) solo mira `ParteTrabajo.invoiceId`.
- `convertir-en-factura` (`src/modules/jobs/app/routes/albaranes.routes.ts`) solo mira el libro (`albaranLineaFacturada`) y `Albaran.invoiceId`. El fichero no nombra el parte ni una vez, así que **`facturar-parcial` y `consolidar` tendrían el mismo hueco**. Es MI LECTURA: no está medido.
- SCRUM-1914 lo cerró en la PRECARGA (`algunAlbaranDelParteFacturado`, `albaranDesdeParte.ts`), no en la emisión. Su propio comentario lo dice: «La factura sale del albarán y el parte no se entera».

## Por qué no va el arreglo en este PR

1. **Regla 40:** el arreglo MODIFICA el camino de emisión, y eso exige el GO del fundador. La delegación del orquestador no cubre STOPs.
2. **Carril:** `facturaDesdeParte.ts` es de J1 (`node scripts/carriles.mjs de …`). `albaranes.routes.ts` es de S1.

## Propuesta de arreglo (para el GO), sin texto nuevo

- **Parte:** en `facturarParteDeMerchant`, antes de emitir, `algunAlbaranDelParteFacturado(prisma, { merchantId, parteId })`. Si es verdad → 409 `parte_ya_facturado`, el código que ya existe. Lo hace J1.
- **Albarán:** en `convertir-en-factura` (y en `facturar-parcial` y `consolidar`), si `albaran.parteId` apunta a un parte con `invoiceId` → 409 `albaran_ya_facturado`, con su literal ya firmado («Este parte ya está facturado entero.», SCRUM-895). Lo hago yo.
- Límite conocido: como en 1914, solo se ve en los albaranes con `parteId`, que se escribe desde SCRUM-1914. Los anteriores no son detectables.
- El test de este PR es el rojo-primero: el PR del arreglo quita los tres `todo`.

## Errores

- En SCRUM-1978, el mismo día, lancé los guards en un worktree recién creado, sin `node_modules`, y salieron 5 rojos falsos. La cicatriz va en aquel PR (#3590). Aquí instalé `node_modules` antes de medir.
- Para pasar a la rama nueva intenté `git switch -c`, y `guard-dangerous` lo paró: miró el checkout compartido, que es el directorio de arranque. No lo esquivé y abrí un worktree aparte (`C:/yaqu-wt/s1-8dic-1986`).
