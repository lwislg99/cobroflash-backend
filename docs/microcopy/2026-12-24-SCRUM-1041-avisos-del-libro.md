# SCRUM-1041 · los 5 avisos del Libro de registro, sin marcador

**Aprobado por el fundador** el 24-dic-2026 (03:56:12Z, ventana del orquestador, uuid
`13b56050-1b28-4831-a0c4-6f0f18f0a9d3`): «sí a las tres: cambia los avisos del libro y su prueba […]».
Los textos son los de SCRUM-1041 comentario 24647.

El singular de `descuadre` va aparte: **aprobado por el orquestador por delegación del fundador** el
24-dic-2026 (delegación en SCRUM-1656 comentario 21978).

`public/dashboard/js/libroRegistroView.js`, objeto `COPY`. `{N}` y `{números}` los pone el código.

| ranura | se pinta |
|---|---|
| `descuadre` | Se han revisado {N} facturas y no ha salido ningún asiento. |
| `descuadre`, con una | Se ha revisado 1 factura y no ha salido ningún asiento. |
| `avisoIlegibles` | No se han podido leer los importes de estas facturas: {números}. |
| `avisoAjenas` | Se han descartado facturas que no son de este negocio. |
| `avisoSinNumero` | {N} factura sin número no aparece como asiento. / {N} facturas sin número no aparecen como asiento. |
| `trazaNoSellado` | Albarán posterior al sello |

## Lo que sigue siendo del asesor

Si hay que aconsejar algo, bloquear la descarga o decir el importe que queda fuera
(`docs/legal/PREGUNTAS_ASESOR.md` §21). Estos textos solo dicen el hecho.
