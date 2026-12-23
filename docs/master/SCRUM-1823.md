# SCRUM-1823 · S4 · Las cantidades del parte, con coma también en la oficina

**Medido contra:** `origin/main` = `9efcb5bf8f2fb05a6c0d2a5ccdda143e9c863cc2` · 2026-12-23T13:08:13Z (hora de GitHub).

A9: sin fallo que generalice — el ancla con la hora en otro formato y esta misma línea sin motivo las cazó `guards:entrada` antes de empujar.

Mutaciones: catálogo → `tests/scrum1823-cantidad-del-parte-en-la-oficina.test.mjs` (1 en `MUTACIONES_QUE_ME_TUMBAN`; es el código anterior, y con él cae ①).

**Skill UI:** cargada

**Qué quedaba del ticket.** Lo que el ticket contaba en noviembre (parte firmado «0.5», borrador «0,5») ya estaba arreglado en `main`: SCRUM-1683 (`4d7b47b21`) puso `numeroParaLeer` en el parte firmado y en los kilómetros. El pad de firma y el PDF ya iban con coma. Faltaba una pantalla que pinta la cantidad del mismo parte: «Partes por valorar», donde la oficina pone los precios (`parteOficinaView.js`), que hacía `String(unds)`.

**Qué entra.** Una llamada: `fmtNumeroEs(x.l.unds)` en esa celda. Es la gemela de `formatNumeroEs`, la que usa el PDF del parte. La línea sin cantidad sigue diciendo «—». Consecuencia declarada: una cantidad con más de dos decimales se LEE redondeada a dos, como ya hacen el parte firmado y su PDF.

**Qué no cambia.** Ni lo que se guarda, ni el importe de la línea, ni el total: los calcula `repintarTotal` con el número original, y el caso ② del test lo exige (0,5 × 30 = 15,00 €). Ningún texto nuevo. Ningún fichero de emisión.

**Rojo primero.** Sobre el código de `main`: ① rojo (`['0.5', '2', '—']` contra `['0,5', '2', '—']`) y ② verde. Con el arreglo, 2/2. Los cinco ficheros de `tests/` que montan o leen esta vista (1857, tecnosel-precios, 1899, 1998, 705) más el nuevo: 44/44.

**AB6.** Sólo cambia el carácter decimal dentro de una celda que ya existía: ni tamaño, ni color, ni columna. Sin capturas.

| aceptación (literal) | dónde se ve |
|---|---|
| formato es-ES uniforme donde el parte pinta cantidades | `tests/scrum1823-cantidad-del-parte-en-la-oficina.test.mjs` ① (oficina); parte firmado: `filaDeLinea` en `parteDetailView.js`; PDF: `partePdf.service.ts` |
| sin tocar lo que se GUARDA ni el camino de emisión | el diff (un fichero de pantalla) y el caso ② |
| Rojo-primero con un caso 0,5 | el caso ①, línea «ZZ media hora» |
