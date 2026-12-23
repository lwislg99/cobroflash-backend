# SCRUM-1911 · «scrum389 cae en main: el Libro da 1.551,89 y los Informes 1.501,89»

**Medido contra:** `origin/main` = `c3488b3da5bcbd266fcff09e5bcc029534f64f94` · 2026-12-23T05:08:56Z
A9: sin fallo que generalice — la causa ya estaba escrita en SCRUM-1872b, «Medido y fuera del alcance» (1); faltaba curarla

**No mentía ninguna pantalla: fallaba el test.** Ni el Libro ni los Informes se tocan.

**① ¿Dónde cae?** Depende de la zona horaria de la máquina, no de la base. Mismo árbol, misma base recién creada:
con la máquina en hora de Madrid caen los 2 casos (Informes 1.501,89 · Libro 1.551,89 · 303 1.501,89); con
`TZ=UTC`, como el CI, pasan los 2.

**② Contra el cálculo a mano.** La base sembrada suma 1.551,89 y la diferencia es una sola fila, «Borde ini», de
50,00 €. El test la sembraba con `new Date(2026, 3, 1)`, que en una máquina en Madrid es `2026-03-31T22:00Z`. Su
comercio no declaraba zona, así que su trimestre es el de UTC y esa factura es de marzo: Informes y el 303 la
dejaban fuera, y hacían bien. La cifra «del Libro» la sacaba el propio test con otro trimestre, el de la máquina.

**③ Causa.** `tests/scrum389-un-solo-iva.test.mjs:67` llamaba a `rangoTrimestre(año, trimestre)` sin la zona del
comercio, y las líneas 124-125 sembraban los bordes en hora local. Los lectores del producto ya cortan por la zona
del comercio (el 303 desde SCRUM-1445f, `/vat` desde SCRUM-1872b, `reports.routes.ts:278-279`).

**La cura, solo en el test:** el comercio declara `Europe/Madrid`, los bordes van como instantes
(`2026-03-31T22:00:00.000Z` y `2026-06-30T21:59:59.999Z`) y el Libro se lee con la zona del comercio. Las cifras
calculadas a mano no cambian. Se añade `vat.to`. Que `/vat` siga
cortando en la zona del comercio lo vigila, sin base, `tests/scrum1872b-resumen-iva-en-la-zona.test.mjs`.

**Medido** con `LIBRO_PG_URL` (Postgres desechable, loopback): 2 de 2 en `UTC`, `Europe/Madrid`,
`America/Los_Angeles` y `Pacific/Kiritimati`.

**En el CI** (check obligatorio del PR #3792, trozo 2 de 2, job 158286215354, 04:27Z): los 2 casos salieron en verde
con el test de antes. Es la única pasada mirada.
