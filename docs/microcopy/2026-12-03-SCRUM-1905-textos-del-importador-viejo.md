# Importador de clientes: los textos del modal viejo que reutiliza la vista previa (regularización)

**Aprobado por el orquestador por delegación del fundador** el 3-dic-2026 — SCRUM-1656 comentario 23162
(uso nº42 de la delegación), sobre la petición de S2 para SCRUM-1905b.

Estos doce textos se pintan en producción desde el modal viejo (`csvImport.js`), anterior a `docs/microcopy/`,
con «Microcopy APROBADA (fundador)» escrito solo en un comentario del código y sin ficha. La vista previa
de SCRUM-1905b los reutiliza; al medirlo con `literalesAprobados()` no constaban en ningún sitio (A9 de
SCRUM-1905b, en `docs/master/SCRUM-1905.md`). Se firman tal cual se pintan hoy: ninguna letra cambia.

## Texto aprobado, literal

> — o pega el contenido —
> nombre;telefono;email
> Leyendo el archivo…
> Importando…
> No sabemos qué es esta columna. Elige un campo o déjala fuera.
> No hemos recibido ningún archivo. Vuelve a elegirlo.
> No hemos podido leer el archivo.
> No hemos podido importar el archivo.
> — dejar fuera —
> Nombre
> Teléfono
> Email

## Dónde se pinta

- `public/dashboard/js/importadorVistaPrevia.js` (la vista previa) y `public/dashboard/js/csvImport.js` (el
  modal viejo, de J2, que ya los pintaba).
- Lo mide `tests/scrum1905b-vista-previa-importador.test.mjs` (caso ①, «REUTILIZADOS»).
