# SCRUM-1645 · el censo de firmas no aprueba la clave que ninguna firma de grupo nombra (S3, 23-dic-2026)

**Medido contra:** `origin/main` = `d752694bd228e7e35a126a4b99bd0e72013cea13` · 2026-12-23T03:50:48Z
A9: comprobación → `tests/scrum1645-la-cabecera-de-grupo-no-firma-a-la-intrusa.test.mjs`
Mutaciones: catálogo → `tests/scrum1645-la-cabecera-de-grupo-no-firma-a-la-intrusa.test.mjs`
**Skill UI:** no cargada · no se toca ninguna pantalla; `public/` sólo se lee.

**El fallo.** Encima de `COBROS_COPY` pone «Las seis cabeceras se aprobaron…». `scripts/_censo-convenio-microcopy.mjs`
repartía ese «seis» entre las seis primeras claves. Medido con una clave sin firma metida delante de `filtroTodos`: ella
salía APROBADO y `vacioPorFiltro`, que sí está firmada, salía acusada.

Desde SCRUM-1215g (13-oct, antes de abrirse este ticket) el trinquete ya se ponía rojo en ese caso, porque compara las
aprobadas por grupo con «porGrupo» del JSON de declarados. Lo que seguía mal era la CLASE: quien preguntaba al censo si
ese texto estaba firmado recibía un sí.

**Arreglo.** Una firma de grupo alcanza a las claves que «porGrupo» nombra. Bajo una firma de grupo, la que no está
nombrada sale acusada (`SIN_COMENTARIO`, con `sinNombrar`) y no gasta el hueco de una firmada. La cuenta sigue mandando:
si la firma dijera «cinco», la sexta caería aunque esté en la lista. Un JSON sin «porGrupo» no aprueba a nadie por grupo.

| aceptación | dónde se ve |
|---|---|
| una clave sin firma entre las seis: antes APROBADO, después ACUSADA | test ① (delante de cada una de las seis) y ② (dentro de un objeto anidado); con el código de antes caían los dos |
| la firma se ata a lo que firma | tests ①, ④ y ⑤ |
| las seis de Cobros siguen APROBADAS | test ③, y en ① con la intrusa puesta |
| la cifra, recalculada corriéndolo | abajo |

**La cifra**, corriendo `node scripts/_censo-convenio-microcopy.mjs` antes y después: **558 hojas · 18 acusadas · 140 fuera
de alcance · 176 por grupo**, iguales las dos veces. Las del ticket (353 · 33 · 124 · 176) son del 2-nov: las movió el
árbol desde entonces, no este arreglo.

**Lo que NO hace.**

- «porGrupo» nació como una foto del 13-oct. Que una clave esté en la lista dice que caía bajo esa firma aquel día, no
  que alguien comprobara que la firma la vio. Las seis de Cobros sí constan, en `docs/master/SCRUM-285.md`.
- La marca de `cobrosView.js` sigue diciendo «las seis cabeceras»: el fichero es de J2 y no se ha tocado.
- `censarFuente` y `censar` con `ambiguos` pasado a mano y sin lista siguen dando la lectura cruda de los comentarios. La
  usan los controles de SCRUM-1157, 1215f y 1215g, que no se han modificado.
