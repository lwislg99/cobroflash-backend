# SCRUM-2026 · Inicio decía «no tienes trabajos abiertos ni agendados» encima de «PARA HOY · 1 trabajo»

## SCRUM-2026 · S2 · la franja de la precarga solo afirma lo que alguien ha medido · rama `scrum-2026-inicio-franja-precarga`

**Medido contra:** `origin/main` = `daf32a0e9a438a13ef5b5b35914ca8ee72110f09` · 2026-12-21T18:52:01Z (cabecera `Date:` de GitHub)

**Skill UI:** cargada

A9: sin fallo que generalice — la primera versión de la prueba dejaba viva una mutación (no repintar al llegar la lista) porque en el banco la lista llegaba antes que el resto de Inicio; ahora la prueba la retiene y la mutación cae.

Mutaciones: catálogo → `tests/scrum2026-inicio-franja-dice-lo-que-mide.test.mjs`

### Qué pasaba: qué cuenta cada bloque

Medido en yaqu.app el 21-dic con la cuenta +qa (46), solo lecturas (`scripts/qa/sesion-panel.mjs get`):

| bloque de Inicio | de dónde sale | qué cuenta | qué dio en la 46 |
|---|---|---|---|
| franja «No hay nada que llevarte: no tienes trabajos abiertos ni agendados.» | `GET /admin/precarga` → `precargarAlbaranes` (almacenLocal.js) → `pintarPrecarga` (estadoFirma.js) | **albaranes emitidos** (por firmar) de los trabajos agendados hoy o mañana, o tocados en los últimos 7 días | `LISTA`, 0 albaranes, `trabajos.total = 1` → `NADA_QUE_PRECARGAR` |
| «Para hoy · N trabajos» | `GET /admin/jobs` → `pintarCifrasDeLaLista` (jobsView.js) | trabajos en curso + agendados hoy | 20 trabajos: 18 sin cerrar (9 sin agendar, 2 agendados, 4 en curso, 3 terminados) y 2 cerrados |

La primera mitad del texto firmado de SCRUM-357, «No hay nada que llevarte», era cierta: no había ningún albarán por firmar. La
segunda, «no tienes trabajos abiertos ni agendados», no la mide nadie. La precarga cuenta albaranes, no trabajos, y el cliente
convierte «cero albaranes» en ese texto sin mirar cuántos trabajos hay. Por eso Inicio se contradecía con su propio «Para hoy».

### Qué cambia (`public/dashboard/js/homeView.js`, sin texto nuevo)

- `pintarTrabajoDeHoy`, que ya pedía `GET /admin/jobs` para «Para hoy», guarda cuántos trabajos sin cerrar trae la lista. Si no
  llegó, falló o viene cortada en su tope (200, `take: 200` en jobs.routes.ts) sin ninguno abierto, guarda «no se sabe». Al
  llegar la lista, repinta la franja.
- `pintarPrecargaEnHome` solo pinta el texto de «nada» cuando su segunda mitad es cierta: la lista llegó entera y no trae
  ningún trabajo sin cerrar. Con alguno abierto, o sin saberlo, la franja no afirma nada.
- «Sin cerrar» es `status !== 'cerrado'`, el mismo criterio que usa la precarga (`ESTADO_CERRADO` negado). Un estado nuevo
  cuenta como abierto, y así nunca se afirma de más.
- No cambian ni «Llevas N albaranes…» ni «No hemos podido preparar tus albaranes…»: los dos dicen solo lo que la precarga
  mide. `pintarPrecarga` (estadoFirma.js) no se toca, y las pruebas de SCRUM-357 siguen en verde sin cambiarlas.

**Lo que ve el profesional después:** en la cuenta 46, la franja verde desaparece y queda «Para hoy». En un negocio sin ningún
trabajo sin cerrar, la franja sigue diciendo el texto firmado, que ahí es cierto.

**Si se quiere que la franja hable también con trabajos abiertos y nada que llevar**, hace falta un texto nuevo (regla 39). Lo
propongo al orquestador aparte. Este arreglo no lo necesita.

### Aceptación → dónde se ve

| aceptación | dónde se ve |
|---|---|
| Inicio no dice «no tienes trabajos abiertos ni agendados» cuando los hay | `tests/scrum2026-inicio-franja-dice-lo-que-mide.test.mjs` ① y ①b, con admin y con operario, y la precarga llegando antes y después de la lista |
| la franja y «Para hoy» no se contradicen | mismo ①: el banco reproduce «Para hoy 1 trabajo» con la frase al lado (rojo antes, verde después) |
| el texto firmado sigue saliendo donde es cierto | ② (control positivo, con la lista llegando la última) |
| «no pude mirar» no se convierte en «no hay nada» | ③ (lista caída) y ④ (lista cortada en su tope) |
| «Llevas N» y «No hemos podido» no cambian | ⑤, y `tests/scrum357-que-lleva-encima.test.mjs` sin tocar |
| en yaqu.app, con la cuenta +qa, a 390 y 1440 px | QA tras el despliegue (en el comentario de Jira, con capturas) |

Contra `origin/main`: 2 de 9 en verde (suelo y ⑤). Con el arreglo: 9 de 9. Vecinos en verde: 357, 460, 469, 1686h4 y 1762c (52 de 52
en total). Mutaciones del catálogo, corridas a mano con la base en verde (población 9): 4 de 4 tumban su caso declarado.
- **Rojo del CI (21-dic, trozo 2):** `scrum601-copy-del-documento-vs-flag` busca la nota de condiciones del Inicio por su línea, y esta
  rama la baja 40 (1000 → 1040). Re-anclado con la cifra medida; la comprobación no cambia. Los 46 tests que nombran `homeView`: 485 pass, 0 fail.
