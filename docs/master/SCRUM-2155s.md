# SCRUM-2155s — La ficha del presupuesto recibe si salió por correo, y qué fue del último (servidor)

**Puesto:** S1 · **Rama:** `scrum-2155s-correo-en-la-ficha` · 23-dic-2026 · también SCRUM-1558 b
**Medido contra:** `origin/main` = `90400b0568cf3db390039fd3dfb9204860096a3c` · 2026-12-23T16:12:59Z
A9: sin fallo que generalice — faltaba un dato en la respuesta; no hubo error que corregir.
Mutaciones: catálogo → `tests/scrum2155s-correo-en-la-ficha.test.mjs`

## Qué pasaba

`GET /admin/quotes/:id` traía el estado del último WhatsApp y nada del correo. `sendQuoteEmail` deja una fila en
`email_messages` por cada intento, y ninguna pantalla podía decir que el presupuesto salió por correo o que rebotó.

## Qué cambia

Dos campos nuevos en esa respuesta, leídos por `correoDelPresupuesto()` con `merchantId` en el filtro (regla 2):

- `correoEnviado` (boolean): algún intento salió. Usa `correoDelDocumentoSalio`, la misma regla que la ficha de la factura.
- `ultimoCorreo`: `{ status, at }` del intento más reciente, o `null` si no hay ninguno. `status` es uno de `ESTADOS_CORREO`
  y `at` es cuándo se hizo el intento, no cuándo rebotó. Sin dirección ni motivo.

Los dos son independientes: si un correo salió y el siguiente rebotó, llegan `true` y `rebotado`.

No cambia ningún envío, ni el esquema, ni un texto. Lo que se pinta con esto es de la pantalla (S2).

## Aceptación

| aceptación | dónde se ve |
|---|---|
| Sin correos, enviado, rebotado, rebotado y después otro que salió, y uno de otra empresa | `tests/scrum2155s-correo-en-la-ficha.test.mjs`, por la app entera con la base doblada |
| Sin dirección ni motivo | el mismo fichero, caso «rebotado» |
| La pantalla lo enseña | NO HECHO → S2, SCRUM-2155 |
| Visto en yaqu.app | NO HECHO → al desplegar, leyendo un presupuesto de +qa |
