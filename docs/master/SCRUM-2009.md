# SCRUM-2009 · Trabajos abre en «Por hacer», marca «Cita pasada» y aprieta la tarjeta del móvil (cubre SCRUM-2010) (S4)

**Medido contra:** `origin/main` = `d7ea7927d0af10289d5bce8bf8d56b5db055d63b` · 2026-12-10T18:56:17Z

Medición en pantalla: yaqu.app, cuenta QA (merchant 46), con el banco `docs/master/evidencias/SCRUM-2009/banco-lista.mjs`; la hora exacta de cada pasada está en su `medida.json` (`cuando`).

Versión: 1.11 Pedidos del piloto 3 (SCRUM-2006)

**Skill UI:** cargada · `yaqu-premium-ui`: una pantalla (la lista de Trabajos), tokens de `public/tokens.css` y ninguno nuevo, controles a 44 px (AB6), capturas antes/después a 390 y 1280, sin `style=` en línea.

A9: comprobación → `scripts/guard-escalera-por-estado.mjs`

Mutaciones: catálogo → `tests/scrum2009-trabajos-por-hacer.test.mjs`

El fallo de la A9: la vista por defecto escondía un defecto mío. Con la lista abriendo en «Por hacer», el desborde de 5 px de la fila de un terminado con dos técnicos no salía en ninguna medida a la vista: lo cazó `guard:lista-trabajos-917` (G.3, a 390 px) en cuanto se le enseñó «Todos». Lo que generaliza: **cuando un cambio esconde filas por defecto, los guards que miden la lista tienen que seguir viéndolas todas.** Si no, todo lo que vigilan sobre las filas escondidas pasa a ser verde por vacío. Es lo que le pasó a `guard:escalera-por-estado` ③, que daba «✅ sin acción principal» con cero filas. Se le añade un suelo por filas.

Puesto S4, encargo del orquestador (10-dic, modo turbo). **Excepción de carril declarada por el orquestador:** es una pantalla (carril de S2), pero S2 está en 1.9 y S4 la diseñó en SCRUM-2006. Rama `scrum-2009-trabajos-por-hacer`. **Sin empujar:** el merge despliega y el fundador quiere su GO nominal.

## Lo decidido y firmado (no se reabre)

- **D1-A** y **D2-A**, y los textos **T1 «Por hacer»** y **T2 «Cita pasada»**, firmados TAL CUAL por el fundador: SCRUM-2006 c.23354 («Todo A, y firmo los textos»; panel `decisiones-1-11`, respuesta `todo-a`, 2026-12-10T18:06:21Z). Registro de los textos: `docs/microcopy/2026-12-10-SCRUM-2006-trabajos-por-hacer.md`.
- Ningún otro texto nuevo. Ningún estado nuevo (Parte L): «Por hacer» SUMA tres estados de la ficha y «Cita pasada» MARCA un agendado, cuya píldora de estado sigue diciendo «Agendado».
- Sin esquema y sin servidor: todo sale de lo que `GET /admin/jobs` ya manda (`status`, `scheduledAt`).

## Lo construido (`public/dashboard/js/jobsView.js`, `public/dashboard/css/styles.css`)

1. **T1 · «Por hacer», la pestaña de entrada.** Va primera y pulsada al entrar, con su cuenta. Agrupa `pendiente_agendar` + `agendado` + `en_curso`. Detrás vienen las cinco de la ficha y «Todos», al final. Bajo «Todos» los cerrados siguen plegados como antes (SCRUM-428).
2. **T2 · «Cita pasada».** Es la píldora `status-pill-rejected` (rojo suave de la casa) junto a la fecha de un `agendado` cuya cita era **de un día anterior a hoy** (hora local de quien mira). Esa fila sube la primera: tramo `vencida` delante de `en_curso` en la cola de la lista. Una cita de hoy que ya pasó de hora no se marca: sigue siendo «para hoy».
3. **«Para hoy» cuenta solo lo de hoy (D2-A).** Entra un `agendado` o `en_curso` con la cita hoy. Ya no entra todo lo que está en curso: medido antes, «Para hoy · 3 trabajos» eran tres en curso de noviembre. **Cambia también en el Inicio, a propósito:** `homeView.js` pinta la misma cifra con `pintarCifrasDeLaLista`, y es una sola definición.
4. **La tarjeta del móvil, más compacta (≤ 640 px, solo esta pantalla).**
   - Las dos cifras van lado a lado.
   - El estado sube bajo el importe, con la fecha debajo.
   - Tarea, tipo y dirección van a un renglón cada uno, con elipsis.
   - Los técnicos se pintan como texto con su flecha, con el objetivo de 44 px.
   - Las acciones caben en un solo renglón.
   - No cambia ningún texto, ningún botón ni el orden del DOM.

## Antes / después (mismo banco, misma cuenta, mismos datos)

Fotos y `medida.json`, fuera de git (llevan nombres de la cuenta QA): `D:\MILLONARIO\cobroFlash\v1-11-propuesta\fotos-2009\antes\` y `…\despues\`. El ANTES se sirve desde `origin/main` (jobsView.js y styles.css de `d7ea7927d`). Control positivo de cada pasada: el testigo `--jobs-lavado` de la hoja, 4 piezas servidas desde el árbol, 2 peticiones no-GET abortadas, 0 errores de página.

| | antes 390 | después 390 | antes 1280 | después 1280 |
|---|---|---|---|---|
| pestaña al entrar | Todos · 18 | Por hacer · 13 | Todos · 18 | Por hacer · 13 |
| filas pintadas | 16 | 13 | 16 | 13 |
| trabajos ENTEROS sin bajar | **0** | **2** | 4 | 4 |
| alto de una tarjeta/fila | 210-385 px | 142-178 px | 61-68 px | 61-68 px |
| alto de la página | 5062 px | 2643 px | 1648 px | 1391 px |
| «Para hoy» | 3 (en curso de nov.) | 0 («Nada para hoy.») | 3 | 0 |
| scroll horizontal | no | no | no | no |

**Límite que se declara:** a 390×844 se ven **2** trabajos enteros, no más. El tercero acaba hacia y≈963. Para llegar a tres habría que subir la barra de filtros a un renglón, escondiendo el buscador o el rótulo «Técnico», o quitar contenido de la tarjeta. Las dos cosas quitan función o piden texto sin firmar. **No se construye**, y queda como propuesta para el fundador.

**Fuera de alcance, no hecho:** la coherencia del botón de la fila con el de la ficha (punto de la propuesta de SCRUM-2006). No es D1 ni D2.

## Tests

- **Nuevo, rojo primero:** `tests/scrum2009-trabajos-por-hacer.test.mjs`. Contra el `jobsView.js` de `origin/main` cae **4 de 4**; con el cambio, verde.
  - ① «Por hacer» delante, pulsada y con sus cuentas, para admin y técnico.
  - ② «Terminado», «Cerrado» y «Todos» siguen a un toque.
  - ③ «Cita pasada» solo en el agendado de ayer (ni hoy, ni mañana, ni el en curso viejo), con su literal, la primera, y sin salir de «Agendado».
  - ④ «Para hoy» = agendado de hoy + en curso de hoy, sin el en curso de hace 20 días.
  - Lleva su `MUTACIONES_QUE_ME_TUMBAN` (tres mutaciones).
- **Cambian de exigencia por D1-A/D2-A (c.23354), declarado en cada uno:**
  - `tests/scrum1725-lista-operario-sin-cobro.test.mjs`: la tira de pestañas y la de entrada (①, ②) y la mutación del orden de la cola (`SECUENCIA` con `vencida`).
  - `tests/scrum1686h4-inicio-operario.test.mjs` ③/⑥: el en curso de la muestra pasa a tener la cita HOY, y se añade uno en curso de hace dos días que se exige que NO cuente.
- **Ven la lista entera pulsando «Todos» con el control del producto,** porque miden terminados o cerrados que «Por hacer» ya no enseña. Lo que exigen no cambia. Se añade el ayudante `verTodosLosTrabajos` en `tests/_banco-vistas.mjs`, que se declara CIEGO si no hay pestaña o no tiene quien la escuche. Los ficheros:
  - `tests/scrum1205-cobrar-resto-lista-modo.test.mjs`
  - `tests/scrum1700-abrir-parte-y-partes-por-valorar.test.mjs`
  - `tests/scrum1739-una-rellena-por-tarjeta.test.mjs`
  - `tests/scrum1900c-abrir-parte-es-empezar.test.mjs`
  - `tests/scrum1725-lista-operario-sin-cobro.test.mjs`

## Guards de navegador (fuera de la tanda)

- `scripts/guard-lista-trabajos-917.mjs`: **re-anclado, no aflojado.**
  - ⓪ y A.4 miden la ENTRADA: «Por hacer», 7 de 12 filas, nada plegado, y la tira «Por hacer» + cinco + «Todos». Además se pulsa «Por hacer» y se exige que vuelva.
  - A.2 «Para hoy» = [2]. Se añade que NO nombre al en curso de ayer ni al agendado de pasado mañana.
  - Lo demás mide tras pulsar «Todos» (`abrirLista`), como antes.
  - Control positivo: contra el `jobsView.js` de `origin/main` cae con 4 rojos (⓪, A.4 ×2, A.2).
  - Con el cambio: 0 rojos y 0 ciegos. Destapó el desborde de 5 px (A9), arreglado en la hoja.
- `scripts/guard-escalera-por-estado.mjs`: `DESPLEGAR` pulsa «Todos» antes de «Ver N cerrados». En ③ se añade un **suelo por filas** a la LISTA, el agujero que dejaba pasar el verde por vacío.
- `scripts/guard-lista-trabajos.mjs`: sin tocar, verde.

## Cambios de exigencia: autorizados con nombre, con sus cuatro condiciones

El orquestador autorizó los cambios por mensaje a S4 el 10-dic, con la norma de 1725j/1900c y la decisión D1-A/D2-A (SCRUM-2006 c.23354). Puso cuatro condiciones:
1. Lo nuevo se exige al menos con la misma fuerza; ninguno queda vacío.
2. Cada cambio tiene su rojo con una mutación que deshaga la decisión.
3. El suelo de escalera ③ entra con su rojo.
4. Esta tabla.

Las mutaciones de los catálogos se corrieron una a una con el fichero de su test: limpia en verde, mutada en rojo con el test que nombra, y restaurada. **15 de 15 tumban, 0 ciegas.** El meta-guard completo NO se corrió en local: el sistema lo mató por falta de memoria a medias. Lo corre el CI.

| Test / guard | Qué exigía | Qué exige ahora | Mutación que lo tumba |
|---|---|---|---|
| `tests/scrum1725-lista-operario-sin-cobro.test.mjs` ① | tira «Todos» (pulsada) + 5 | «Por hacer» (pulsada, 2) + 5 + «Todos» | `jobsEstadoFilter = 'all'` → cae ① (catálogo) |
| `tests/scrum1725-lista-operario-sin-cobro.test.mjs` ② | al entrar, los 3 sin cerrar + «Ver 1 cerrado» | al entrar, solo agendado + en curso; «Todos» da lo de antes; volver a «Por hacer» devuelve la entrada | filtro de pestaña `(j) => true` → cae ② (catálogo) |
| `tests/scrum1725-lista-operario-sin-cobro.test.mjs` (orden) | `SECUENCIA` sin `vencida` | `SECUENCIA` con `vencida` primero | `terminado` primero en `SECUENCIA` → cae 1725g (catálogo) |
| `tests/scrum1686h4-inicio-operario.test.mjs` ③ y ⑥ | «Para hoy» = en curso (cualquier día) + agendado hoy → 2 | = lo que tiene la cita hoy → 2; el en curso de hace 2 días NO sale (aserción nueva) | `deHoy` vuelve a contar todo en curso → caen ③ y ⑥ (catálogo nuevo) |
| `scripts/guard-lista-trabajos-917.mjs` ⓪, A.4, A.2 | entrada = 11 filas en «Todos»; tira «Todos» + 5; «Para hoy» = [1, 2] | entrada = 7 filas en «Por hacer», nada plegado; tira «Por hacer» + 5 + «Todos»; pulsar «Por hacer» vuelve; «Para hoy» = [2] y NO nombra a [1, 3] | el `jobsView.js` de `origin/main` (deshace D1-A y D2-A) → 4 rojos, salida 1 |
| `scripts/guard-escalera-por-estado.mjs` ① y ③ | `DESPLEGAR` pulsa «Ver N cerrados»; ③ sin suelo por filas | `DESPLEGAR` pulsa antes «Todos»; ③ exige ≥ 1 fila en la LISTA | quitar el clic en «Todos» → 3 ciegos (terminado, cerrado y el suelo nuevo de ③), salida 2 |

Los de abajo NO cambian lo que exigen: pulsan «Todos» con `verTodosLosTrabajos`, que se declara CIEGO sin pestaña o sin oyente.
- `tests/scrum1205-cobrar-resto-lista-modo.test.mjs`
- `tests/scrum1700-abrir-parte-y-partes-por-valorar.test.mjs`
- `tests/scrum1739-una-rellena-por-tarjeta.test.mjs`
- `tests/scrum1900c-abrir-parte-es-empezar.test.mjs`

## Tanda completa (local, antes del commit)

`node --test "tests/*.test.mjs"`, TAP a fichero fuera del árbol:
- 15577 tests: 15331 pasan, 244 saltados, **2 fallan, ninguno por este cambio.**
- SCRUM-854: le falta este registro en la rama. Se cura con el commit, y se vuelve a correr después.
- SCRUM-351: 29 `node_modules` en JUNCTION rotos en worktrees de OTRAS sesiones bajo `.claude/worktrees/` del checkout compartido. Es de la máquina, no de la rama.
