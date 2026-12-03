# El logo con vista previa en el documento (Ajustes › Marca)

**Aprobado por el orquestador por delegación del fundador** el 3-dic-2026 — SCRUM-1656 comentario 23137
(uso nº33 de la delegación), sobre la propuesta de S2 para SCRUM-1896 (hotfix del piloto, SCRUM-1893).

L1 a L5 se firmaron tal cual. L6 se firmó CONDICIONADA: la versión entera solo si la página pública del
cliente pinta el logo de verdad, y si no, la recortada («PNG, JPG o WebP, hasta 10 MB. Saldrá en tus PDFs.»).
**Medido el 3-dic-2026:** `/pay/invoice` y `/pay/bizum`, servidas por la app real con un comercio que tiene
logo, pintan `class="logo-img"` (`tests/scrum1647-pago-sin-manejadores-en-linea.test.mjs`, 9/9, con sus
suelos en las líneas 181 y 189). Va la versión ENTERA.

## Textos aprobados, literales

- L1 · título de la miniatura: «Así se verá en tus presupuestos»
- L2 · cabecera de muestra, copia de la del PDF: «Presupuesto» y «Presupuesto #1»
- L3 · mientras no se guarda: «Todavía no está guardado. Pulsa «Guardar cambios» para usarlo.»
- L4 · rechazo por peso: «El logo pesa demasiado (máx. 10 MB). Prueba con una imagen más ligera.»
- L5 · aviso de logo pequeño (menos de 200 px de ancho; deja usarlo): «Tu logo es pequeño y puede verse borroso en el PDF. Si tienes uno más grande, mejor.»
- L6 · la pista, que sustituye a la anterior: «PNG, JPG o WebP, hasta 10 MB. Saldrá en tus PDFs y en la página que ve tu cliente.»

## Dónde se pintan

- `public/dashboard/js/settingsView.js`, `TEXTOS_LOGO` (una línea por literal, cada una con su marca), en
  Ajustes › Marca, bajo «Subir logo / Cambiar logo / Quitar».
