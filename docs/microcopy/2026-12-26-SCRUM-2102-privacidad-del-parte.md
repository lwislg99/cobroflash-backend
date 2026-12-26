# El aviso de privacidad del parte cuando el negocio tiene las facturas apagadas

**Aprobado por el fundador** el 2026-12-26 — SCRUM-2102 (firma transcrita, sin comentario propio).

La firma es su frase en la ventana del orquestador, el 2026-12-26T17:58:46Z, uuid `1f05c061-a1b5-48bf-8278-3c6ab75dc380`:
«sí, sube los textos para negocios sin facturas, también el del aviso de privacidad del parte, y cambia esas tres
pruebas». La transcribe la sesión que lo aplica, con la hora y el uuid que le dio el orquestador.

`src/modules/jobs/app/routes/albaranPublic.routes.ts`, `avisoPrivacidad`, la primera frase, sólo en modo `receipt`:

> Al firmar, {negocio} tratará tus datos (nombre, contacto y dirección del servicio) para gestionar este parte de trabajo.

Lo único que cambia es que se va «y su cobro». Con las facturas encendidas sigue. El resto del aviso no se toca.
