# SCRUM-2067 · el test de SCRUM-742 compara las tablas de `docs/CENSO_INTERNOS_PRISMA.md` con el censo (J6) · 15-dic

**Medido contra:** `origin/main` = `e16f74d61b244266b4cf3d2decb5b00504478c38` · 2026-12-15T03:52:01Z (cabecera `Date:` de GitHub)

Versión: 1.8
Carril, consultado ANTES de escribir (`node scripts/carriles.mjs de`): el documento, «sin fila: nadie lo reclama»; el test, «el test de un ticket» (`docs/equipo/dos-equipos.md:185`); este registro, de quien trabaja el ticket (`dos-equipos.md:228`).

## PASO 0 · lo que había hoy

- **El atraso del documento ya NO existe:** lo arregló #3686 (SCRUM-2064, `43948b69b`, 14-dic 18:13Z). Censo de hoy contra el documento de main, superficie a superficie: `dmmf` 15 y 15, `fichero-del-cliente` 1 y 1, `paquete-interno` 0 y 0, `ruta-del-cli` 9 y 9, con los mismos nombres. Ni faltan ni sobran.
- **Lo que SÍ existe hoy:** ningún test compara el documento con el censo (el caso ⑤ del 742 sólo mira que el fichero exista). Es lo que pide el ticket.
- **Corrección al encargo:** decía que `censoDelArbol()` vive en `tests/_la-ruta-que-calla.mjs` y que el ticket la nombraba mal. Hay DOS: la del 742 está en `tests/scrum742-internos-de-prisma.test.mjs:33` (local, sin exportar). El ticket acertaba. Esa función excluye sólo el script, no `LOS_MIOS`: por eso los «hoy» de `TOPES` dicen 16 y 10, uno más que el documento. El caso nuevo filtra con `esDelInstrumento`, que es lo que imprime `npm run censo:internos-prisma`.

## El rojo, contra el documento de main (el formato, no el contenido)

El documento no se podía leer sin ambigüedad: `fichero-del-cliente` y `ruta-del-cli` eran prosa, y la prosa de `paquete-interno` nombra entre acentos `scripts/_pares-del-schema.mjs`, que sólo lo menciona en un comentario: un parser de rutas entre acentos lo habría contado como «sobra». **Formato fijado:** cabecera `### 🟠 … · **N ficheros** · superficie \`<id del script>\`` y una tabla con una fila por fichero. Salida del caso nuevo contra main (9 casos: 8 pass, 1 fail):

    ✖ SCRUM-2067 · 🔴 el documento lleva exactamente los ficheros del censo, superficie a superficie
      dmmf: el documento no tiene la subsección «· superficie `dmmf`» (CIEGO: 0 en el documento, 15 en el censo)
      fichero-del-cliente: … (CIEGO: 0 en el documento, 1 en el censo)
      paquete-interno: … (CIEGO: 0 en el documento, 0 en el censo)
      ruta-del-cli: … (CIEGO: 0 en el documento, 9 en el censo)

## El verde

Documento con el formato fijado: 9 casos, 9 pass, 0 fail, 0 skipped. `POBLACIÓN · dmmf: 15 en el documento, 15 en el censo · fichero-del-cliente: 1 en el documento, 1 en el censo · paquete-interno: 0 en el documento, 0 en el censo · ruta-del-cli: 9 en el documento, 9 en el censo`. El control sembrado: 5 documentos (exacto → 0 problemas; le falta `b.mjs` → 1; le sobra `x.mjs` con la cabecera bien → 2, sobra y cabecera; la cabecera dice 3 con 2 filas → 1; sin subsecciones → 2, CIEGO). `cli-invocado` no tiene tabla: el caso exige que sea subconjunto de `ruta-del-cli` (hoy 6 de 9).

Qué cambió en el documento: el id de la superficie en las cuatro cabeceras, «**0 ficheros**» en `paquete-interno`, las tablas de `fichero-del-cliente` (1 fila) y `ruta-del-cli` (9 filas, cada «para qué» leído en su fichero: la línea del `spawnSync` o la cadena que nombra la ruta), y dos líneas de cabecera que dicen que el test lo compara. La prosa de las secciones 2-4, sin tocar.

Mutaciones: catálogo → `tests/scrum742-internos-de-prisma.test.mjs`
(tres: sin «faltan», sin «sobran» y sin la cabecera; las tres tumban el control sembrado. **No las corrí en local**: las mide el meta-guard de CI.)

## Lo que queda fuera

- Los totales fechados de la cabecera («hoy son 24», «Totales del 14-dic») y la prosa de la sección 1 («De ésos, 4 LANZAN»): no se comparan. Ni el control negativo ni la prosa: se mueven con cada uso normal de Prisma.
- La función local `censoDelArbol()` del 742 sigue contándose a sí misma (encargo: no se tocan los 7 casos ni sus topes).

A9: comprobación → `tests/scrum742-internos-de-prisma.test.mjs`
