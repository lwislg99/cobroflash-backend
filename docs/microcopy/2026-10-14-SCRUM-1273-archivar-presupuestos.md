# Archivar un presupuesto: la ficha, la lista y el 409 del servidor

**Aprobado por el orquestador por delegación del fundador** el 14-oct-2026 — SCRUM-1273 comentario 19605.

La delegación de microcopy es la permanente de `docs/equipo/limites-del-fundador.md`. Los textos
los propuso S2 en el comentario 19604; el orquestador firmó nueve tal cual y **cambió T2**: el
presupuesto archivado vuelve a salir solo si el cliente lo acepta (decisión 1 del mismo comentario),
y el texto tenía que decirlo.

Esta ficha la escribieron las dos mitades del ticket por separado, con el mismo nombre: S1 con T10
(la ruta) y S2 con T1–T9 (la pantalla). Se juntaron al traer `main` a la rama de S2, sin cambiar
ningún literal.

## Texto aprobado, literal

T1 · el botón de la ficha (`quoteActionsRegistry.js`, `QUOTE_ACTION_ROTULOS.btnArchivar`):

> Archivar

T2 · la confirmación (`quotesDetailView.js`, `TEXTOS_ARCHIVO.confirmar`):

> ¿Archivar este presupuesto? Dejará de salir en tu lista. Podrás desarchivarlo cuando quieras, y si tu cliente llega a aceptarlo volverá a salir.

T3 · el aviso en la ficha de un archivado (`TEXTOS_ARCHIVO.avisoArchivado`):

> Presupuesto archivado. No sale en tu lista de presupuestos.

T4 · el botón de ese aviso (`TEXTOS_ARCHIVO.desarchivar`):

> Desarchivar

T5 y T6 · el aviso al terminar (`TEXTOS_ARCHIVO.archivado`, `TEXTOS_ARCHIVO.desarchivado`):

> Presupuesto archivado.

> Presupuesto desarchivado.

T7 y T8 · los fallos (`TEXTOS_ARCHIVO.errorArchivar`, `TEXTOS_ARCHIVO.errorDesarchivar`):

> No se pudo archivar el presupuesto. Inténtalo de nuevo.

> No se pudo desarchivar el presupuesto. Inténtalo de nuevo.

T9 · la opción del selector de estado y la lista vacía (`quotesListView.js`, `TEXTOS_ARCHIVADOS`):

> Archivados

> No tienes presupuestos archivados.

T10 · el `message` del 409 `no_archivable` de `POST /admin/quotes/:id/archivar`: **sustituido por
SCRUM-1917** (3-dic-2026), que ensanchó el archivado y dejó falso el texto. Lo que decía, como histórico
y sin cita: «Solo se puede archivar un borrador, uno rechazado o uno caducado.» El literal vigente, firmado
en SCRUM-1656 c.23122, está en la ficha de SCRUM-1917 de este mismo directorio (el listado es el índice,
SCRUM-709: una ficha no nombra a otra).

## Dónde se pinta T10

- `src/modules/quotes/domain/archivado.ts`, `COPY_NO_ARCHIVABLE`, que devuelve
  `src/modules/system/app/routes/quotesAdmin.routes.ts` (SCRUM-1273, parte de S1).
- La ficha del presupuesto lo enseña al fallar, por `mensajeParaPersona`, como cualquier
  `data.message` (parte de S2).

## Lo que esta firma no cubre

- La palabra es «presupuesto» en todos los mercados. En México, Colombia, Perú y Chile el panel dice
  «cotización» (`appLocale.quote`), y estos textos no se adaptan: la firma es del literal español.
- La marca «Archivado» en el resultado del buscador queda escrita como remedio si molesta
  (comentario 19605, decisión 2), **sin construir y sin texto firmado**.
