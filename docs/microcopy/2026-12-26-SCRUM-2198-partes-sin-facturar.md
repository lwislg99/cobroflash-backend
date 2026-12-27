# Partes firmados, con precio y sin factura

**Aprobado por el orquestador por delegación del fundador** el 2026-12-26 — SCRUM-2198 comentario 25076.

Se pinta en `public/dashboard/js/parteOficinaView.js`, la pantalla «Partes por valorar» de la oficina.
Solo la ve el administrador de un negocio que puede facturar.

## 1 · Las dos pestañas

> Por valorar

> Sin facturar

## 2 · La cabecera de la segunda

> Partes sin facturar

> Firmados, con precio y todavía sin factura. Abre uno para hacerla.

## 3 · La suma y cada fila

> 1 parte · {importe} sin IVA

> {n} partes · {importe} sin IVA

> Firmado el {fecha}

## 4 · Cuando no hay ninguno

> No te queda ningún parte por facturar.

## 5 · Los que se quedan fuera por tener presupuesto

No se dice «factúralo»: puede que el presupuesto ya lo cobre.

> Hay 1 parte más de un trabajo con presupuesto. Míralo en el trabajo.

> Hay {n} partes más de trabajos con presupuesto. Míralos en cada trabajo.

Para los lectores de pantalla, el grupo de pestañas se llama «Partes». Si la lista no carga sale «No se han podido cargar los partes», que ya estaba.
