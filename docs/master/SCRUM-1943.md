# SCRUM-1943 · El panel de versiones en modo «product owner»: resumen ejecutivo, tarjetas por versión y lo vivo arriba (S5)

**Medido contra:** `origin/main` = `12798510894197275d42e565403447fcf98b360a` · 2026-12-04T09:52:48Z

Versión: 1.5 Subidas rápidas (SCRUM-1932)

A9: comprobación → `tests/scrum1943-panel-resumen.test.mjs`

El fallo que generaliza: **una mutación puede salir MUDA porque los datos de prueba hacen que dos cuentas coincidan**. En el ejemplo hay 1 pieza en el robot y 1 en cola, así que «contar el robot como cola» daba el mismo número y el test seguía en verde. Se arregló haciendo que el test mire QUÉ piezas nombra cada casilla, no sólo cuántas. Lección: un test de cuentas tiene que comprobar también la identidad de lo contado, o usar datos de prueba en los que las cuentas no coincidan.

Puesto S5 (`scripts/equipo/**`). Rama `scrum-1943-panel-po-pro`. Orden del fundador (4-dic, literal en el ticket): «quiero que
mejores el panel de versiones, lo pongas modo product owner pro y mucho más bonito, AHORA ESTÁ LIOSO Y FEO». Encargo del
orquestador, misma fecha.

## Qué cambia

| Fichero | Cambio |
|---|---|
| `scripts/equipo/panel/generar-panel.mjs` | La SALIDA se rediseña entera. El validador se conserva línea a línea; se le añade una regla (`dentroEl`). Exporta además `resumenEjecutivo(datos)`. |
| `scripts/equipo/panel/panel.schema.json` | `dentroEl`: OPCIONAL en la pieza. Nada más. |
| `tests/scrum1943-panel-resumen.test.mjs` | 6 casos y 5 mutaciones declaradas. Nació en ROJO (abajo). |
| `docs/master/evidencias/SCRUM-1943/` | La salida del test contra el generador viejo, la salida de las mutaciones, dos capturas y los datos inventados con los que se tomaron. |

## La página, de arriba abajo

1. **Cabecera**: el nombre, el intervalo de medida (igual que antes) y un botón de tema claro/oscuro (`data-theme`, recordado en
   `localStorage` si el navegador lo deja; sin el botón manda `prefers-color-scheme`).
2. **Resumen ejecutivo**: cuatro casillas, cada una con su cifra y hasta tres piezas nombradas que enlazan con su tarjeta:
   - **Entró hoy**: piezas «dentro» cuyo `dentroEl` cae en el día (Madrid) de la **última medida**, no el del reloj, así que los
     mismos datos siguen dando los mismos bytes.
   - **En el robot** y **En obra**: piezas en ese estado, de todas las versiones.
   - **Espera decisión**: versiones en estado «propuesta».
   Debajo, los `kpis` de los datos, como píldoras («cifras de la tanda»): el contrato los sigue trayendo y se siguen pintando.
3. **Versiones**: un índice horizontal (se desplaza en el móvil) y una tarjeta por versión, **ordenadas por lo vivo**: en obra,
   arrancada, propuesta y, al final, terminada.
   - Encabezado: «Versión N.N», el nombre grande y el estado como chip grande (lleva el % si está en obra), con la ficha.
   - El objetivo, cortado a dos líneas (el texto entero, en el `title`).
   - La **barra partida por estado** (dentro · robot · obra · cola, cada tramo calculado de las filas). El número grande sigue
     siendo Dentro ÷ total, con «N de M dentro» debajo, y un desglose con las cuatro cuentas.
   - Las piezas, **agrupadas por estado**: robot, obra y cola abiertas, y «Dentro» **plegado** en un `<details>`. Las versiones
     terminadas, enteras plegadas, como antes.
4. **Leyenda** de sellos y estados, y el pie de siempre con las fichas.

**Móvil primero**: en el móvil cada fila de la tabla es una ficha (título arriba, sellos, hora y referencia debajo) y el
resumen va en 2×2. Desde 720 px se ve una tabla con las columnas alineadas entre grupos y la cabecera una sola vez por tarjeta;
desde 900 px, el resumen en una fila. **Modo oscuro** con `prefers-color-scheme` y con `data-theme="dark"|"light"`, como antes.
La animación de la barra se apaga con `prefers-reduced-motion`.

Capturas (datos INVENTADOS, `demo.data.json` de la misma carpeta): `escritorio-claro.png` y `movil-oscuro.png`.

## «Entró hoy» y por qué `dentroEl` (lo único que se añade al contrato)

`medidoA` **no sirve** para saber qué entró hoy: es cuándo se MIDIÓ la fila, y una pieza que se mergeó hace un mes se vuelve a
medir hoy (en el propio ejemplo, la pieza de la 9.0, terminada el 24 nov, lleva `medidoA` del 26). Contar por `medidoA` habría
pintado como «entró hoy» todo lo que está dentro.

Por eso se añade `dentroEl`, **opcional** (el `mergedAt` del PR), y sólo en piezas «dentro». **El `panel.data.json` de siempre
sigue valiendo tal cual** (lo comprueba un caso CONTROL), pero mientras no lo traiga, la casilla dice **«— · Sin dato: ninguna
pieza "dentro" trae `dentroEl`»** y no 0: «no pude mirar» no es «no hay nada». Si lo traen unas piezas y otras no, da la cuenta y
avisa de cuántas piezas «dentro» de versiones vivas no lo traen («puede faltar alguna»).

➡️ **Para el orquestador**: para que la casilla tenga cifra, al regenerar los datos añade `"dentroEl": "<mergedAt del PR>"` a
cada pieza «dentro».

## Los guards: TODOS se conservan, vistos en ROJO después del cambio

Mutaciones aplicadas una a una sobre el generador ya rediseñado, con el test que cada una tiene que tumbar
(`evidencias/SCRUM-1943/salida-mutaciones.txt`, **10 de 10 en ROJO**, con los bytes restaurados y comparados):

| Mutación | Test que cae |
|---|---|
| % = 33 fijo en vez de Dentro ÷ total | SCRUM-1870 · cada número sale de las filas |
| `medidoA` deja de ser obligatoria | SCRUM-1870 · 🔴 pieza sin «medidoA» |
| una clave `pct` deja de nombrarse como cifra a mano | SCRUM-1870 · 🔴 % a mano como CLAVE |
| un «50 %» en un texto pasa | SCRUM-1870 · 🔴 % a mano en un TEXTO |
| deja de mirar correo, teléfono e importe | SCRUM-1870 · 🔴 el panel es PÚBLICO |
| la casilla del robot cuenta la cola | SCRUM-1943 · resumen del ejemplo |
| «entró hoy» sin fechas se pinta como 0 | SCRUM-1943 · resumen del ejemplo |
| «hoy» en UTC y no en Madrid | SCRUM-1943 · «hoy» es el día de la última medida en Madrid |
| `dentroEl` en una pieza que no está dentro pasa | SCRUM-1943 · 🔴 `dentroEl` fuera de sitio |
| **«dentro» y «robot» dejan de exigir #PR** | SCRUM-1943 · 🔴 «dentro»/«robot» sin #PR (línea de órdenes, los dos estados) |

El último guard lo nombra el ticket y no tenía mutación declarada; ahora la tiene. El test de SCRUM-1870 pasa **sin tocar
una línea**: los marcadores que mira (barra con `aria-valuenow`, «En obra · 50 %», las píldoras `.kpi`, una `<tr><td class="p">`
por pieza con «a las HH:MM», el intervalo de la cabecera, los tokens, `data-theme`, «DATOS DE EJEMPLO», misma salida para los
mismos datos) siguen en la página.

### El test nuevo nació en ROJO

Contra el generador de `origin/main` (con el generador y el esquema guardados en un stash, sólo para esta medición):
**4 de 6 en rojo** (`evidencias/SCRUM-1943/salida-test-contra-generador-viejo.txt`): no había casillas de resumen, y `dentroEl`
no existía. Los 2 en verde son los que tenían que estarlo: el guard de #PR (ya existía en SCRUM-1870) y el CONTROL del contrato.

Una mutación salió **MUDA** en la primera pasada: es el fallo que cuenta la línea A9 de arriba. Se reforzó el test y volvió a
correr: 10 de 10 en ROJO.

## Lo que no se ha hecho

- No hay capturas con el `panel.data.json` real: no hay copia en el árbol, y la regenera el orquestador. Las capturas son de
  datos inventados.
- DESIGN.md no manda aquí (es un instrumento interno, lo dice el encargo). Los colores de la casa siguen saliendo de
  `public/tokens.css` al generar.
