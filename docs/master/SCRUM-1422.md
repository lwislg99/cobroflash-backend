# SCRUM-1422 · La ficha abierta del parte se entera de que su firma ha subido

**Medido contra:** `origin/main` = `b06d474d32e59e2bb04b62fa7fcaf5c3c84fb486` · 2026-10-02T12:54:34Z
A9: comprobación → `tests/scrum1422-el-parte-escucha-la-cola.test.mjs`

**Skill UI:** cargada (`yaqu-premium-ui`, en esta sesión y antes de editar). Cambio de lógica en `public/dashboard/js/parteDetailView.js`: sin marcado, sin estilos y **sin texto**.

2-oct-2026 · **S4** (`s4-2octb`) · rama `scrum-1422-el-parte-escucha-la-cola`, **apilada** sobre `scrum-1420-la-ficha-recuerda-el-aviso` (PR #2154, mi mitad de SCRUM-1420, aún sin mergear al escribir esto).

## PASO 0 · el defecto existía, y no era el de SCRUM-1420

El orquestador preguntó si el parte tenía el hueco de SCRUM-1420 (olvidar el aviso de la cola cuando llega con el pad abierto). Medido **ejecutando**, con una sonda sobre `tests/_banco-almacen-local.mjs` y el código de `origin/main` `a2fe215e`:

| Paso | Resultado |
|---|---|
| Pintar la ficha | suscripciones a `alConfirmarseFirmas`: **0** |
| Firmar sin red | la firma queda en la cola (`firma:parte:7`) |
| Vuelve la red, se vacía la cola | sube, y la cola **sí avisa** (`{tipo:'parte', documentoId:7}`) |
| La ficha después | sigue ofreciendo firmar; **0** lecturas |
| Control: repintar a mano | deja de ofrecer firmar y dice que ya firmó |

O sea: la ficha sabía pintar «firmado»; nadie se lo decía. No oía el aviso **nunca**, tampoco con el pad cerrado.

## Qué cambia (`parteDetailView.js`)

- La ficha se suscribe a `alConfirmarseFirmas` (contrato en `docs/master/SCRUM-1373.md`), sólo por los recuadros que aún no están firmados (`parte`, `parte-tecnico`) y sólo por SU parte.
- Con el pad cerrado, se pone al día al llegar el aviso.
- Con el pad abierto **no** se repinta: se apunta, y se pone al día cuando el pad avisa de que se cerró (`onClose`, contrato en `docs/master/SCRUM-1420.md`). `firmarParte` pasa `onClose` en el mismo objeto de opciones, así que le llega igual al pad real que al inyectado.
- Una ficha que ya no está en pantalla se suelta sola, y cada pintado suelta la escucha del anterior.
- **Se lee antes de pintar.** Si la lectura falla, la ficha se queda como estaba. `renderParteDetailView` gana un cuarto argumento, `parteYaTraido`, para pintar lo ya leído; no va en `opciones` porque las opciones se heredan en cada repintado.

## Decisión tomada al construir (aceptación 5)

Con la firma ya subida y la lectura fallando había dos salidas sin texto nuevo: tapar la ficha con «no se pudo cargar» o dejarla como estaba. Se deja como estaba: el técnico no ha hecho nada y la pantalla no debe romperse sola. **Lo que eso deja sin arreglar:** en ese caso la ficha sigue ofreciendo firmar hasta que se reabra. Es el estado de antes de este ticket, no uno nuevo.

## Verificado, ejecutando

`tests/scrum1422-el-parte-escucha-la-cola.test.mjs`, 9 tests. Código real de la vista, la cola y el almacén; el pad es fingido, deja `[data-sp-aviso]` en el documento y cumple el contrato de cierre.

- **Antes del cambio: 5 rojos, 4 verdes.** Rojos: firma del cliente, firma del técnico, pad abierto y luego cerrado, reabrir la ficha, lectura que falla (su suelo: nadie intentaba leer). Verdes, los cuatro controles de «no pasa nada»: cierre sin aviso, firmar con red, aviso de otro documento, ficha fuera de pantalla.
- **Después: 9 de 9.**

⚠️ Para quien escriba otro test del cierre: los pads falsos de `scrum890b` y `scrum919` sólo guardan `onConfirm`. Un test del cierre tiene que llamar él a `onClose`, o no mide nada.

## Tres rojos de CI en la punta `526a9a3ac772424ee8e28195337578bd7d6df7b4`, y qué eran (2-oct-2026 ~16:10Z, `s4-2octc`)

- **SCRUM-1415** — error de este registro: los dos primeros tests salían de un bucle con el nombre en una plantilla. Ahora son dos `test()` de nombre literal sobre una función común. Siguen siendo 9. Censo después: `construidas=2 lista=2` (las de `scrum809`, ajenas).
- **SCRUM-1340** y **SCRUM-976 ④** — no se ha tocado nada para ellos. Con `main` traído (PR #2154 ya mergeado) el primero dice `lo de esta rama: DECLARA` y el segundo sale 0. **No reproduje el rojo de 1340 sobre la punta vieja**: que viniera de ir apilada sobre #2154 es una inferencia, no una medición.
- Corridos en local tras el arreglo: `scrum811c` + `scrum1415` 33 de 33; `scrum976` + este fichero 20 de 20. La tanda entera no la he corrido.

## Lo que NO está medido, y lo que queda fuera

- **No visto en yaqu.app.**
- El pad real con la ficha del parte: aquí el pad es fingido. El real lo mide `tests/scrum1420-el-pad-avisa-al-cerrarse.test.mjs`, solo.
- Si el aviso llega mientras el técnico escribe en un campo de un parte que acaba de firmarse, la ficha se repinta y lo tecleado no guardado se pierde. El servidor ya no lo aceptaría (el parte está firmado), pero no lo he ejecutado.
- Fuera: la ficha del parte no dice que hay una firma guardada en el móvil, ni pregunta antes de reemplazarla (lo que SCRUM-1353 hizo en el albarán). Pide texto: ticket aparte.

## 28-dic-2026 · SCRUM-1422b · La prueba espera a que el pad se abra

**Medido contra:** `origin/main` = `7161cb80b76fee4b9149d6bd4c4edbf5822b5144` · 2026-12-28T10:24:57Z
A9: comprobación → `tests/scrum1422-el-parte-escucha-la-cola.test.mjs`

La prueba fallaba a ratos con «el pad no se ha abierto». El toque en «Firmar» mira la cola del móvil antes de abrir el pad, y la prueba miraba a los
20 ms fijos: con la máquina cargada el plazo vence antes que esa lectura. **Es de la prueba:** en 800 toques con carga, 7 no estaban abiertos a los
20 ms, los 7 se abrieron en la vuelta siguiente y ninguno se quedó sin abrir.

Ahora espera a que esté abierto, con un tope de 10 s, en los dos sitios que miraban a los 20 ms. Al volver la red espera además el aviso de la cola,
que fallaba igual aunque menos; los 120 ms que siguen se quedan, porque comprueban que no se pide nada de más. Ningún aserto cambia.

| Medida | Antes | Después |
|---|---|---|
| Con carga, 600 pasadas de cada una alternadas | 14 rojas (2,3 %) | 0 rojas |
| Con un parón de 30 ms en cada vuelta del proceso | 10 rojas de 10 | 0 rojas de 40 |
| Seis cambios que rompen la pantalla | caen los seis | caen los seis, en los mismos casos |

**Pendiente, sin tocar:** la misma espera fija tras tocar «Firmar» está en `scrum1977` (20 ms), `scrum1426` (30 ms) y `scrum1351` (40 ms), y con carga
fallan igual. `scrum307t5` también falla a ratos con carga, por otra espera que no se ha mirado.

Mutaciones: ninguna → el fichero no declara catálogo; las seis de la tabla se pusieron a mano y se quitaron
