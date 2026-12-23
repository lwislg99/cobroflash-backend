# SCRUM-2177 · El aviso de importe distinto ya no enseña jerga interna (S1, 23-dic-2026)

**Medido contra:** `origin/main` = `449f9e52d38f0e39b0e2609447b812d807a09c42` · 2026-12-23T21:33:34Z
A9: comprobación → `tests/scrum1436d-los-importes-en-crudo.test.mjs`

Es la ruta del cobro: no se sube sin el sí escrito del fundador.

## El defecto

Al anotar que ha llegado un importe distinto del de la factura, el profesional leía un aviso acabado en «(runbook V4)» o
«(runbook V5)», el nombre de un documento interno.

## Qué hay ahora

Las dos frases de `POST /admin/invoices/:id/payment-anomaly` acaban sin ese paréntesis, y «sigue» va en minúsculas.
Firma: comentario 24411, ficha en `docs/microcopy/2026-12-23-SCRUM-2177-aviso-de-importe-distinto.md`.

No cambia ninguna otra línea de la ruta, ni importes ni estados.

## Dónde más vivía la frase

En el historial del cliente: `recordCustomerEvent`, tipo `payment_anomaly`, campo `detail`. Sale de la misma variable, así
que cambia a la vez. No va a `AuditLog`. **Lo ya guardado conserva el texto viejo** y no se reescribe.

## Pruebas

- En rojo primero, con la ruta sin tocar: 3 casos de 7 caídos en `scrum1436d` (parcial, sobrepago y la frase sin cifras).
- Con el arreglo, `scrum1436d`, `scrum1455b` y `scrum1455c`: 42 de 42.
