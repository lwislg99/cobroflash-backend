# SCRUM-1873 · Vivir en docs/ no es decir dónde consta una firma

**Medido contra:** `origin/main` = `d464de9b625375aba074036a49e3d20ccd88e5d9` · 2026-12-24T01:05:26Z (cabecera `Date:` de GitHub); la rama sale de `b92d000f1`

A9: sin fallo que generalice — el censo ciego era anterior a este ticket, y la prueba nueva fija que la mitad docs/ puede acusar

**Qué:** el censo de firmas (`tests/_censo-firmas-autorizacion.mjs`) daba procedencia a toda marca que viviera en docs/, porque la ruta de su propio fichero casaba con «docs/…». Del NOMBRE del fichero ahora sólo vale el ticket; el documento tiene que decirlo el texto.

**Medido:** 1.444 marcas canónicas, 999 en docs/. Sin procedencia: antes 16, ninguna de docs/. Ahora, además, 31 de docs/; quedan 29 tras lo del README.

**Dos topes, no uno** (condición del orquestador, 24-dic): el de fuera de docs/ sigue en 16, sin tocar. Las 29 de docs/ se congelan UNA A UNA (fichero y huella de la línea, `DOCS_SIN_PROCEDENCIA`), no por número. Así, que baje docs/ no abre sitio a una marca nueva en `src/` o `tests/`, y una nueva en docs/ cae aunque se vaya otra.

**El README de docs/microcopy:** las dos líneas que salían (:36 y :49) son MODELOS de cómo se escribe una firma, no firmas. Se han pegado a su explicación quitando la línea en blanco de encima, para que el bloque cite de dónde sale cada uno: SCRUM-726 (commit `8f6e0f088`) y SCRUM-861 (commit `8fd8042e9`). No cambia ni una palabra.

**Rojo primero:** `una marca de docs/ que no dice dónde consta sale con procedencia: la da su propia ruta`.

Mutaciones: catálogo → `tests/scrum921-firmas-con-respaldo.test.mjs`

| aceptación (literal) | dónde se ve |
|---|---|
| del nombre del fichero contar solo el patrón SCRUM-<n> | `tests/_censo-firmas-autorizacion.mjs`, `RE_TICKET_EN_NOMBRE` |
| la procedencia docs/ debe salir del CONTENIDO de la marca, no de la ruta | `tests/scrum921-firmas-con-respaldo.test.mjs`, caso «vivir en docs/ no es decir dónde consta» |
| construir el caso que hoy pasa en silencio […] y tras la cura verlo caer | el mismo caso |

## Las 29 congeladas

Ninguna atribución se ha tocado: quien sepa dónde consta cada una, lo escribe en su bloque y la quita de la lista.

- `docs/AFIRMACIONES_DEL_COPY_PUBLICADO.md:92` · - marca el COBRO por «tarjeta», y no afirma que hoy se pueda cobrar: anuncia que llegará y con qué comisión. L
- `docs/EVIDENCIAS_E2E.md:21` ·  1  Login demo (magic link de un solo uso, autorizado por el fundador; sesión revocada al acabar)  ✅ /admin/me
- `docs/EVIDENCIAS_E2E.md:53` · ## 5. Parte HUMANA — ✅ COMPLETADA (confirmada por el fundador, 11 jun 2026)
- `docs/MICROCOPY_APROBADA_SIN_APLICAR.md:25` · # Microcopy APROBADA por el fundador, pendiente de aplicar
- `docs/MIGRATIONS_PENDING.md:1746` · sync). El de prod, autorizado por el fundador (GO explícito tras el preview), aplicado justo tras
- `docs/MIGRATIONS_PENDING.md:1788` · tras el merge del PR #8, ambos autorizados por el fundador (preview migrate diff
- `docs/MIGRATIONS_PENDING.md:1804` · prisma db push aplicado contra Railway, autorizado por el fundador (eligió backend
- `docs/MIGRATIONS_PENDING.md:1819` · prisma db push aplicado contra Railway, autorizado por el fundador (respuesta explícita
- `docs/MIGRATIONS_PENDING.md:1829` · prisma db push aplicado contra Railway, autorizado por el fundador (respuesta explícita
- `docs/MIGRATIONS_PENDING.md:1846` · prisma db push aplicado contra Railway, autorizado por el fundador (sprint DEMO-READY,
- `docs/MIGRATIONS_PENDING.md:1861` · prisma db push aplicado contra Railway, autorizado por el fundador ("dame OK para el
- `docs/MIGRATIONS_PENDING.md:1966` · - Aditiva y anulable; aprobada por el fundador en sesión (AskUserQuestion) y aplicada
- `docs/MIGRATIONS_PENDING.md:1983` · - Aditiva; aprobada por el fundador en sesión (AskUserQuestion, EXT3 A10.1).
- `docs/MIGRATIONS_PENDING.md:2002` · - 0 DROPs, todo aditivo; aprobado por el fundador en sesión (AskUserQuestion, EXT3).
- `docs/MIGRATIONS_PENDING.md:2114` · - Aditiva, 0 DROPs; aprobada por el fundador (AskUserQuestion, A14.3) — la aprobación
- `docs/MIGRATIONS_PENDING.md:2295` · merchant_id = 1; el demo lo veía en su lista y su dueño no. 🟢 Firmado por el fundador.
- `docs/competencia/capturas/verifacturamos/README.md:3` · 👁 Visto por dentro, con cuenta de prueba. Autorizado por el fundador en el chat de la Sesión 0 el
- `docs/diseno/bloque-c.md:20` · ② Las cinco opciones que enumera C5 NO son las aprobadas. Las aprobadas por el fundador
- `docs/equipo/dos-equipos.md:69` · ### 2.2 · Equipo de Javier (aprobado por el fundador el 18-sep-2026 ~12:30Z)
- `docs/evidencias/scrum1388/banco-rojos.mjs.txt:63` · { id: 'M10 · la ficha deja de llevar la firma del fundador', hacer: () => cambiar(FICHA, 'Aprobado por el fund
- `docs/evidencias/scrum1400/censo-frases-de-principio.salida.txt:306` · 3 · FIRMADO POR EL FUNDADOR
- `docs/evidencias/scrum1400/censo-frases-de-principio.salida.txt:769` · 2 · MICROCOPY APROBADA POR EL ASESOR
- `docs/evidencias/scrum1400/censo-frases-de-principio.salida.txt:773` · 2 · MICROCOPY APROBADA POR EL FUNDADOR
- `docs/evidencias/scrum1400/censo-frases-de-principio.salida.txt:777` · 2 · MICROCOPY FIRMADA POR EL ASESOR
- `docs/evidencias/scrum1400/censo-frases-de-principio.salida.txt:781` · 2 · MICROCOPY FIRMADA POR EL FUNDADOR
- `docs/master/evidencias/scrum1502n/semilla-fuente.md.txt:3` · Aprobado por el fundador: «Frase sembrada por la sonda de mil quinientos dos ene para ver su nivel».
- `docs/master/evidencias/scrum1502n/semilla-marca.mjs.txt:1` · // Siembra de un solo uso: texto aprobado por el fundador, sin ancla ni referencia.
- `docs/master/evidencias/scrum1511d/censo-firma-delegada.mjs:121` · // Lo que consta firmado por el fundador, por identidad de literal: las citas de SUS fichas, y del
- `docs/master/evidencias/scrum1511d/salida.txt:20` · el mismo literal consta tambien firmado por el fundador (otra ficha o el congelado): 12
