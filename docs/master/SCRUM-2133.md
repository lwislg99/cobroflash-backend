# SCRUM-2133 · El recordatorio de facturas, dentro de la franja del negocio

**Medido contra:** `origin/main` = `aa79f44bfc0580724fd4cf682d8c597c364132b8` · 2026-12-23T06:06:56Z (hora de GitHub). S1.

## Lo medido, corriendo el cron (reloj fingido, WhatsApp en dry-run, sin envíos)

El cron era diario, a las 10:00 del servidor, que va en UTC. Hora LOCAL a la que salía:

| zona | antes | después |
|---|---|---|
| Madrid, invierno / verano | 11:00 / 12:00 | igual |
| Canarias, invierno | 10:00 | igual |
| México | 04:00 | 09:00 |
| Bogotá, Buenos Aires, Nueva York | fuera de 09-21 (10:00 UTC) | 09:00 |

J6 del máster (regla 28): «automatismos 09:00-21:00 hora del merchant».

## Lo que cambia

- `core/cron/cron.ts`: la tarea pasa cada hora en vez de una vez al día.
- `invoiceReminder.service.ts` · `leTocaAhora`: a cada negocio le toca **una** pasada al día. La de siempre (10:00 UTC)
  si cae en su franja; si no, la primera hora de su franja. La zona es la de `zonaDeLaFranja` (SCRUM-2051).
- A quién le toca se resuelve antes de pedir las facturas (`merchantId: { in: … }`): con el lote de 50, filtrarlas después
  dejaría que los negocios a los que no les toca taparan a los demás.

**No bastaba copiar presupuestos** (SCRUM-1912, «fuera de franja, `continue`»): aquel cron es horario y este era diario.
A un negocio de América no le habría salido nunca.

## Ni un envío más (regla 28)

Los candados de 7 y 14 días no cambian: dos avisos por factura como mucho. Una entrega que falla se repite al día
siguiente, no cada hora (SCRUM-116); está medido en tres días seguidos, en Madrid y en México. Ni textos ni plantillas
nuevos. El tope de 50 facturas por aviso y pasada sigue.

## Fuera de alcance

Las propuestas de mantenimiento (`runMaintenanceProposals`) siguen en un cron diario a las 10:00 UTC y sí miran la
franja: por lectura, no medido, a un negocio de América no le saldrían nunca. Van tras un flag por negocio.

Prueba: `tests/scrum2133-recordatorio-de-facturas-en-franja.test.mjs`. Cuatro pruebas vecinas pasan ahora la hora de la
pasada al llamar al servicio.

Mutaciones: catálogo → `tests/scrum2133-recordatorio-de-facturas-en-franja.test.mjs`

A9: comprobación → `tests/scrum2133-recordatorio-de-facturas-en-franja.test.mjs` — copiar «fuera de franja, `continue`» de un cron horario a uno diario no retrasa el aviso: lo borra; la prueba corre el cron con su propia expresión, y lo caza.
