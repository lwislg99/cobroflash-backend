# El visor de fotos y «Quitar» foto del parte · SCRUM-1945

**Aprobado por el orquestador por delegación del fundador** el 2026-12-04 — SCRUM-1656 comentario 23193.

**Firmado por el orquestador** el 4-dic-2026 con la delegación general de firma del fundador
(**SCRUM-1656**, uso **nº51**; la delegación en c.21978). Lo escribe aquí la sesión que los aplica (S2):
es quien los aplicó contando que se firmaron, no la firma; la firma es el registro del uso nº51.

Se pintan en `public/dashboard/js/parteFotos.js` (`TEXTOS_VISOR_FOTOS`).

## Textos aprobados, literales

> Foto anterior

Nombre accesible (`aria-label`) del botón «‹» del visor, cuando hay más de una foto.

> Foto siguiente

Nombre accesible (`aria-label`) del botón «›» del visor, cuando hay más de una foto.

> ¿Quitar esta foto del parte?

La confirmación antes de mandar `DELETE /admin/partes/:id/fotos/:fotoId` (solo en borrador).

## Reutilizados (no estrenan microcopy)

- «Fotos» — título de la sección del parte y de la pestaña del trabajo (ficha de SCRUM-1938, uso nº48).
- «Quitar» — el botón bajo cada foto en borrador (SCRUM-1656 c.23182).
- «Cerrar» — el ✕ del visor: el de `cabeceraModal`, el modal de la casa.
- «‹» y «›» son flechas, no palabras: su nombre accesible es el de arriba.
