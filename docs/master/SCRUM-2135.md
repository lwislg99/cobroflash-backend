# SCRUM-2135 · Las propuestas de mantenimiento, dentro de la franja del negocio

**Medido contra:** `origin/main` = `d80dee24e44bb40ff2a14e9dfc6b2553db53215b` · 2026-12-24T03:41:24Z (hora de GitHub).

## Lo medido, corriendo el cron (reloj fingido, WhatsApp en dry-run, sin envíos)

El cron era diario, a las 10:00 del servidor, que va en UTC, y además se saltaba los planes fuera de la franja 09-21 del
negocio. Hora LOCAL de la pasada:

| zona | antes | después |
|---|---|---|
| Madrid, invierno / verano | 11:00 / 12:00 | igual |
| Canarias, invierno | 10:00 | igual |
| Ciudad de México, invierno | le tocaba a las 04:00 y se saltaba: **no salía nunca** | 09:00 |
| Bogotá, Buenos Aires, Nueva York | (no medido antes) | 09:00 |

## Lo que cambia

- `core/cron/cron.ts`: el job de mantenimientos pasa cada hora. `avisarSiEntroClienteReal` (SCRUM-390) iba dentro y sale
  a su propio job, a las 10:00: sigue siendo una vez al día.
- `pasadaDeMantenimiento.ts` (nuevo): `negociosEnSuPasada` dice a qué negocios les toca, y el cron corre el ciclo solo para ellos. La regla es
  `leTocaAhora`, de `invoiceReminder.service.ts` (SCRUM-2133), que ahora se exporta; no hay copia.
- `maintenance.service.ts`: `runMaintenanceProposals` y `seleccionarLotes` aceptan `soloDe`. Va en la consulta, antes del
  tope de 50, para que un negocio con muchos planes no tape a los demás. Sin `soloDe` hacen lo de siempre.

## Regla 28

Cada negocio tiene una pasada al día. No cambian el tope de 1 propuesta por cliente cada 90 días, la baja, el
interruptor `MAINTENANCE_ENABLED` (sigue apagado por defecto), los textos ni los botones. El tope de 50 planes es por
pasada: España y América ya no comparten la misma.

La propuesta va al profesional. A un negocio de América con el interruptor encendido le empezará a llegar: es lo que
pide el ticket.

## Aceptación

| aceptación | dónde se ve |
|---|---|
| medir antes la hora local de Madrid y México | tabla de arriba; en rojo antes del arreglo cayeron 3 de los 5 casos |
| una sola pasada al día, dentro de la franja | casos «en América sale…» y «a cada negocio se le mira UNA vez al día…» |
| en Madrid sigue saliendo una vez al día | caso «en España sale a la misma hora que antes…» |
| el interruptor queda como está | caso «a cada negocio se le mira UNA vez al día…»: apagado, no sale nada |
| `avisarSiEntroClienteReal`, una vez al día | caso «la puerta del primer cliente real…» |
| visto en producción | NO HECHO → sin desplegar |

Mutaciones: catálogo → `tests/scrum2135-mantenimiento-en-franja.test.mjs`

A9: comprobación → `tests/scrum2135-mantenimiento-en-franja.test.mjs`

## Arreglo tras el rojo de GitHub (#3938)

`scrum568` cayó: el cron ya no llamaba a `runMaintenanceProposals`, sino a una función intermedia, y esa llamada es el ancla de una
promesa publicada. Se cambia el código y no la prueba: el cron vuelve a llamarla, y la pieza nueva solo devuelve los negocios.
