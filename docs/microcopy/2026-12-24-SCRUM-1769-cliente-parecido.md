# «Trabajo nuevo»: cuando nadie se llama así, pero hay parecidos

**Aprobado por el orquestador por delegación del fundador** el 2026-12-24 — SCRUM-1656 comentario 21978.

Lo pinta el buscador de cliente de «Trabajo nuevo» (`public/dashboard/js/jobNuevoModal.js`) encima de los parecidos, y solo
cuando ningún cliente coincide con lo tecleado. Entre las comillas va lo
que se ha tecleado: con «Peres», «No hay ningún «Peres». ¿Es alguno de estos?».

## El texto, literal

> No hay ningún «{lo tecleado}». ¿Es alguno de estos?

El hueco del buscador («Buscar por nombre, teléfono, email o referencia…») y «Sin resultados para tu búsqueda» no son
nuevos: son los del presupuesto, leídos de `buscadorDeClientes.js`.
