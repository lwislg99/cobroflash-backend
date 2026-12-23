# SCRUM-2158 · Suprimir una segunda empresa ya no choca con la primera (S1, 23-dic-2026)

**Medido contra:** `origin/main` = `18ce04317634791b5c2cba757bfa2692739868bf` · 2026-12-23T16:47:27Z
A9: comprobación → `tests/scrum2158-correo-al-suprimir.test.mjs`
Mutaciones: catálogo → `tests/scrum2158-correo-al-suprimir.test.mjs`

## El defecto, reproducido

`Merchant.email` es único y la supresión escribía el mismo texto en todas las empresas. Contra un Postgres desechable, la primera se anonimiza y la segunda falla con «Unique constraint failed on the fields: (`email`)», ya anotada en `AuditLog` y sin redactar. Víctimas hoy: ninguna, `MERCHANT_DELETE_ENABLED` está apagado.

## Qué hay ahora

El correo de la empresa se **vacía** (NULL) en vez de llevar el texto fijo. La columna ya lo admitía: no hay cambio de esquema. El resto de campos se redacta igual que antes.

Por qué NULL y no un texto distinto por empresa:

- no dice nada de quién era;
- el ciclo de vida y el resumen semanal filtran por `email: { not: null }`: con un texto, habrían intentado escribir a una dirección que no existe;
- los demás lectores de `merchant.email` ya contemplan que falte.

Efecto visible: al volver a generar un PDF que lea el correo de la ficha, esa línea no sale, en lugar de salir el texto de redacción. No se toca ninguna factura guardada, ni su huella, ni cómo se emite.

## Aceptación

| aceptación | dónde se ve |
|---|---|
| dos empresas seguidas contra Postgres desechable; cae antes y pasa después | `tests/scrum2158-correo-al-suprimir.test.mjs`, «CONTRA POSTGRES» |
| el valor nuevo no permite saber quién era la empresa | la misma prueba: correo NULL, y no aparece en ninguna otra columna de la empresa |
| sin cambio de esquema | `prisma/schema.prisma` no está en el diff |

La prueba sin base mira en `schema.prisma` qué campos personales son únicos: si mañana entra otro en la lista, cae también en `npm test`.
