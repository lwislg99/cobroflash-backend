# SCRUM-2032 · de qué está hecha la cifra «Por cobrar»

**Aprobado por el orquestador por delegación del fundador** el 2026-12-23 — SCRUM-2032 comentario 24058 (y el comentario 24060, el singular).

**Aplicado en el mismo acto** (regla 30). Es una firma del orquestador (delegación general de SCRUM-1656 c.21978),
NO del fundador. La medida y la propuesta están en SCRUM-2032 c.24055 y c.24057.

Las dos cifras eran correctas y distintas con el mismo nombre. Los totales no cambian: cada pantalla dice de qué
está hecho el suyo.

## Formato aprobado, literal

Trabajos, pie de «Por cobrar»:

> {x} en facturas · {y} aceptado sin facturar · {n} trabajos sin importe

Su singular:

> 1 trabajo sin importe

Inicio, la línea de «Tienes en juego»:

> {x} en facturas por cobrar ({n})

`{x}` e `{y}` son importes y `{n}` un recuento. Ejemplo: «18,15 € en facturas · 1.556,06 € aceptado sin facturar ·
10 trabajos sin importe». La parte que vale cero no se pinta (no es un texto nuevo, es no pintar uno: el criterio de
SCRUM-917 comentario 15938).

## Texto aprobado: sus partes fijas, tal cual están en el código

> en facturas

> aceptado sin facturar

> sin importe

> en facturas por cobrar

## Dónde se pinta

- `public/dashboard/js/jobsView.js`, `pintarCifrasDeLaLista`.
- `public/dashboard/js/homeView.js`, `renderHero`.

## Texto retirado

- Trabajos: «en N trabajos sin cerrar» y «N sin importe de referencia, no entran», con sus dos singulares
  (SCRUM-917 comentarios 15881 y 15938).
- Inicio: «N por cobrar (N facturas)».