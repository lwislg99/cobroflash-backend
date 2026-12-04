# Las fotos del parte (antes / después) · SCRUM-1938

**Aprobado por el orquestador por delegación del fundador** el 2026-12-04 — SCRUM-1656 comentario 23182.

**Firmado por el orquestador** el 4-dic-2026 con la delegación general de firma del fundador
(**SCRUM-1656**, uso **nº48**; la delegación en c.21978). Los propuso el diseño
`DISEÑO-1938-FOTOS-PARTE.md` §4 (SCRUM-1938 c.23184). Lo escribe aquí la sesión que los aplica (S1):
es quien los aplicó contando que se firmaron, no la firma; la firma es el registro del uso nº48.

Se pintan en `public/dashboard/js/parteFotos.js` (`TEXTOS_FOTOS_DEL_PARTE`) y los dos 409 los manda el
servidor (`MENSAJES_FOTOS_DEL_PARTE`, `src/modules/jobs/domain/fotosDelParte.ts`).

## Textos aprobados, literales

> 📷 Hacer foto

El botón de cámara de la sección «Fotos» del parte, solo en borrador.

> ¿Qué se ve? (opcional)

El `placeholder` (y nombre accesible) de la casilla de texto de cada foto, solo en borrador.

> Aún no hay fotos.

El vacío de la pestaña «Fotos» de la ficha del trabajo (calco del patrón N7 «Aún no hay partes.»).

> Un parte firmado está congelado: no admite fotos nuevas.

409 `parte_locked` de `POST /admin/partes/:id/fotos` (calco del albarán).

> Máximo 10 fotos por parte.

409 `max_fotos` de `POST /admin/partes/:id/fotos` (calco del albarán).

## Reutilizados (no estrenan microcopy)

- «Fotos» — título de la sección del parte y de la pestaña del trabajo: la palabra del albarán
  (`ROTULOS_RAIL_ALBARAN.fotos`, SCRUM-302), confirmada para estas pantallas en el uso nº48.
- «Cada foto puede ocupar como máximo 5 MB.» (413), «Formatos permitidos: JPEG, PNG o WebP.» (415) y
  «Falta el contenido de la foto (base64).» (400): literales de `POST /admin/albaranes/:id/fotos`.
- El aviso de foto que no se abre: el de `fotoParaGuardar` (`AVISO_FOTO_NO_SE_ABRE`, SCRUM-947).
- «—» (foto sin texto, en solo lectura): un guion, no una palabra (diseño §2.1).
