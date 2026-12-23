# SCRUM-2033 · el total de cada línea dice que lleva el IVA

**Aprobado por el orquestador por delegación del fundador** el 2026-12-23 — SCRUM-2033 comentario 24151.

**Aplicado en el mismo acto** (regla 30). Es una firma del orquestador (delegación general de SCRUM-1656 c.21978),
NO del fundador.

## Texto aprobado

> Total · IVA incluido

Solo si hay cuota de IVA (la condición de SCRUM-1431). Al 0 %, en un suplido o en un renglón en blanco sigue «Total».
La columna de la vista previa lo dice si alguna línea lleva IVA. «Total del apartado» no cambia (c.22269).

## Dónde se pinta

- `public/dashboard/js/quotesView.js`, `rotuloDelTotal`: el total de cada línea del editor y la última columna de
  «Así lo verá el cliente».
