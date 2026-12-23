# SCRUM-1683 — Unidades y firma en el parte de trabajo

**Puesto:** S4 · **Rama:** `scrum-1683-unidades-y-firma-parte` · 23-dic-2026
**Skill UI:** cargada
**Medido contra:** `origin/main` = `d752694bd228e7e35a126a4b99bd0e72013cea13` · 2026-12-23T04:07:12Z (cabecera `Date:` de `gh api -i zen`)
A9: aviso → cicatriz S4 «Lancé `meta-guard-mutaciones.mjs` con un fichero detrás creyendo que filtraba por él: no filtra, recorrió el catálogo del repo entero y, al pararlo, dejó mutado un fichero fiscal ajeno hasta que su propia red lo devolvió.» — no se pudo comprobar: el instrumento no rechaza un argumento que no conoce y es de otro carril. Lo repetí con `--help`; el árbol quedó limpio, mirado con `git status`.

Las tres decisiones están firmadas por el orquestador por delegación: SCRUM-1656 comentario 23940. Los textos constan en
`docs/microcopy/2026-12-23-SCRUM-1683-cantidad-y-firma-del-parte.md`.

## Lo que ya estaba resuelto (PASO 0, SCRUM-1683 c.23938)

Día y hora de cada firma (SCRUM-1952), los desplazamientos con su unidad (SCRUM-1746), los botones a 44 px y el nombre
del técnico propuesto (SCRUM-1742).

## Lo que cambia

- **«UNDS» → «Cant.»** en los dos bloques, en la ficha y en el PDF.
- **El PDF de los partes ya firmados no cambia.** No se guarda: se genera en cada petición. Lo decide la PRIMERA firma del
  parte (`cabeceraDeCantidad`, `partePdf.service.ts`): anterior al 28-dic-2026 a las 00:00 de Madrid, «UNDS»; desde ahí,
  «Cant.». El corte va por delante del despliegue a propósito. Si fuera anterior, un parte firmado entre el corte y el
  despliegue habría salido primero con una palabra y después con la otra. Hasta el corte, un parte recién firmado dice
  «Cant.» en la ficha y «UNDS» en su PDF.
  ⚠️ Si esta rama se mergeara después del 28-dic, el corte hay que moverlo hacia delante ANTES del merge.
- **La misma cifra, igual antes y después de firmar:** «2,5» y «12,5 km» en el parte firmado y en el resumen del pad. Las
  casillas editables conservan el punto en su `value`: `type="number"` con coma sale vacío.
- **El resumen del pad** pone cada línea bajo su bloque («Mano de obra», «Materiales») y a la derecha sólo la cantidad.
  Se leía «1 Materiales». El albarán sigue con su tabla única y su unidad.
- **La pregunta «¿En calidad de qué firma?»** se lee encima de las seis opciones. Es un texto ya firmado (SCRUM-300) que
  sólo iba en `aria-label`.
- **«Confirmar firma» apagado dice qué falta**, uno a la vez y encima de los botones. El hueco de esa línea está siempre
  reservado: el motivo se va con el primer punto del trazo, y si se llevara su alto la tarjeta se movería debajo del dedo.
- **Se quita «La hora se elige, no se escribe.»**

- De paso: en el resumen del pad la cantidad iba pegada a la descripción («cocina, 02,5»). Lleva 12 px de separación.

El pad es compartido: el albarán presencial también gana la pregunta y los tres motivos.

## Medido

`docs/master/evidencias/SCRUM-1683/pdf-byte-a-byte.mjs`, con el reloj congelado, sobre el `dist/` de `origin/main` y sobre
el de la rama. Primeros 16 caracteres del sha256:

| parte | main | rama | |
|---|---|---|---|
| firmado el 4-dic por los dos | `48f7203f7e0741a2` | `48f7203f7e0741a2` | idéntico |
| firmado el 23-dic, sólo el técnico | `35d99a957514e7f0` | `35d99a957514e7f0` | idéntico |
| técnico el 4-dic, cliente el 15-ene | `07dc59e01cc9f1e8` | `07dc59e01cc9f1e8` | idéntico |
| firmado el 15-ene por los dos | `98e69048ef537ff3` | `654ce0bafd4e2d3b` | cambia (control: el instrumento lo ve) |

El guard byte a byte que nombraba el encargo, el de SCRUM-468, es del ALBARÁN y no mira este PDF. Por eso existe el guion
de arriba. El de SCRUM-468 se corre igual.

`tests/scrum1683-cantidad-y-firma-del-parte.test.mjs`: 9 en rojo sobre el código de `main`, 9 en verde aquí.
Mutaciones: catálogo → `tests/scrum1683-cantidad-y-firma-del-parte.test.mjs`

Tres tests decían el texto anterior y se actualizan con la firma delante: `scrum818` (la cabecera), `scrum1175` (la guía
retirada ahora se exige AUSENTE) y `scrum1977` («12,5 km»).

## Aceptación

La primera línea del ticket pedía horas en la mano de obra. La decisión firmada es «Cant.»: ese bloque lleva también viajes
y trabajos, y «Horas» sería falso para ellos.

| aceptación | dónde se ve |
|---|---|
| la mano de obra se lee en horas y el resumen lleva unidad, no el nombre del bloque | cambiada por la firma: «Cant.» y las líneas bajo su bloque · test ② y ③ |
| la misma cifra se escribe igual antes y después de firmar | test ② y ③ |
| cada firma enseña día y hora | SCRUM-1952, ya en `main` |
| lo que falta para confirmar se dice | test ④ |
| los tres botones miden 44 px a 390 | `npm run guard:pad-de-firma-cabe` |

## Lo que NO hace

- La propuesta del dictado sigue repitiendo «Mano de obra / Materiales»: ese rótulo dice a qué bloque irá cada línea, y
  quitarlo lo callaría. Sus descripciones largas siguen en una línea a 390 px.
- «Técnicos» sigue siendo texto libre. Sacarlo del equipo de la cuenta es una función nueva.
