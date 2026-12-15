---
name: prisma-trampas
description: Trampas de Prisma 6 al escribir o revisar una consulta en YaQu — el tenant dentro del where, updateMany y deleteMany que devuelven un recuento, transacciones con llamadas externas dentro, @updatedAt que no salta en escrituras masivas, los errores P2002, P2025 y P2003, y el coste (N+1, select). Usar al escribir o revisar código con `prisma.` en `src/`. NO cubre cambios de esquema.
---

# Trampas de Prisma

> **Esquema: nada de aquí.** Un cambio de esquema sigue A5 de las normas comunes (decisión → ALTER
> aditivo en las tres bases → un PR) y su DDL sale de `node scripts/preview-migracion.mjs`. Las recetas
> de migración de la fuente original están prohibidas en esta casa y no se copian. El cliente se
> regenera como dice CLAUDE.md, «Comandos», nunca con `npx`.

Cliente único: `src/core/db/prisma.ts`. No se crea otro `PrismaClient`: cada uno abre su propio pool.

## 1 · El tenant va DENTRO del where (regla dura 2)
En Prisma 6, `findUnique`, `update` y `delete` aceptan el campo único MÁS filtros no únicos en el mismo
`where`. Lo prueba nuestro propio código, que compila: el `update` con `{ id, updatedAt }` de
`src/modules/system/app/routes/quotesAdmin.routes.ts`. No hay excusa para buscar por `id` solo:
```ts
// MAL: con un id adivinado, otro negocio lee la fila
prisma.quote.findUnique({ where: { id } });
// BIEN — la casa usa sobre todo findFirst con los dos
prisma.quote.findFirst({ where: { id, merchantId: req.merchantId } });
prisma.quote.update({ where: { id, merchantId: req.merchantId }, data }); // P2025 si no es suyo
```
La excepción es el modelo `merchant`, cuyo `id` ES el tenant. En los hijos de un `include`/`select`
que lleven `merchantId`, el filtro también (ejemplo:
`src/modules/billing/app/routes/chargesAdmin.routes.ts`).

## 2 · `updateMany` y `deleteMany` devuelven `{ count }`, no filas
- Para saber QUÉ cambió: leer los ids antes, escribir con `id: { in: ids }`, releer.
- `count === 0` es una respuesta, casi siempre «no era suyo» u «otro llegó antes»: se mira, no se
  ignora (A21: una operación que no se ejecutó se lee igual que un éxito).
- `deleteMany()` sin `where` vacía la tabla; sin `merchantId` en el `where`, la de todos los negocios.

## 3 · `@updatedAt` no salta en `updateMany`
Solo en `update` y `upsert`. Si un `updateMany` cambia algo que una pantalla versiona, se pone
`updatedAt: new Date()` a mano. Y esa versión es de la fila entera, no de un trozo (A10; el patrón de
escribir sobre la versión leída está en `src/core/db/escrituraConVersion.ts`).

## 4 · Transacciones
- Escrituras independientes: forma de array. Si un paso depende del anterior: la interactiva
  (`async (tx) => …`), y dentro SOLO `tx`; el `prisma` de fuera escribe fuera de la transacción.
- **Nada externo dentro:** WhatsApp, Stripe, correo, HTTP. La interactiva se cierra a los 5 s por
  defecto («Transaction already closed»), y si se deshace, el mensaje ya salió. Primero se escribe y
  después se envía, por su puerta (regla 28, J6). Subir `timeout` solo con una medición que lo pida.
- Comprobar y luego escribir, en dos sentencias, deja hueco a otra petición: la condición va dentro
  del `where` del `update` (SCRUM-1285).

## 5 · Errores conocidos
`P2002` único repetido → 409 · `P2025` no encontrado, o no casó la condición del `where` → 404 o 409 ·
`P2003` clave ajena → 400. Se traducen en la frontera del servicio con
`e instanceof Prisma.PrismaClientKnownRequestError && e.code === '…'`; el mensaje crudo de Prisma no
sale al cliente.

## 6 · Coste
- N+1: una consulta de relación dentro de un bucle → `include`/`select` o `in`. Para afirmar que una
  lista cuesta lo mismo con 1 fila que con 100, el test cuenta consultas con `QA_QUERY_LOG=1` (lo
  explica la cabecera de `src/core/db/prisma.ts`).
- `select` explícito en rutas calientes y en respuestas: la entidad cruda no sale tal cual.
- Paginar por cursor necesita un desempate único: `orderBy: [{ createdAt: 'desc' }, { id: 'desc' }]`
  y `take: n + 1` para saber si hay página siguiente.

---
Origen: Adaptado de ECC (github.com/affaan-m/ECC), MIT © 2026 Affaan Mustafa — ECC:skills/prisma-patterns/SKILL.md (sin sus recetas de migración ni lo de serverless, y corrigiendo su afirmación de que el `where` de un método «unique» no admite filtros no únicos: en Prisma 6 sí, y nuestro código lo usa)
