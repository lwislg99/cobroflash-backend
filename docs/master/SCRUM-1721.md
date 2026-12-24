# SCRUM-1721 (mitad S1) · la ruta de gastos recoge la retención de IRPF practicada, y el borrador 111/115 se monta

**Medido contra:** `origin/main` = `124043f23b4b4ce333fc1ededc7ed4697a1656f2` · 2026-11-12T19:07:37Z (hora de GitHub, de `scripts/equipo/ancla.mjs`; sesión S1, por encargo del orquestador `cobroflash-backend-5f`. La rama nació de `9bf51c10e`, que es donde se midió el rojo, y se unió con este main antes de la tanda final)

A9: sin fallo que generalice — el único tropiezo (escribir `declarada` en el alta contra la decisión que fija `scrum1103:81`) lo cazó la tanda acoplada antes de empujar, que es justo para lo que está.

**Cero textos** (solo códigos de error: `retencion_tipo_invalido`, `retencion_cuota_invalida`; los textos firmados del ticket son de la pantalla, piezas ⑤⑧ de S2, y aquí no se pinta ninguno), **cero estados, cero flags, cero esquema** (las tres columnas existen desde SCRUM-1103).

## Qué piezas y de dónde

Encargo: descripción de SCRUM-1721 + c.21656 (reparto: S1 ①②③④⑦) + c.21660 (contrato de J1: las 2 líneas de montaje, `TIPOS_RETENCION_PRACTICADA_VALIDOS` congelada, `hayRetencionAnotadaEnElAño`) + SCRUM-1066 c.21634 §2.

| pieza | estado | dónde |
|---|---|---|
| ① POST pasa tipo y cuota | HECHO | `expenses.routes.ts` (POST `/`) |
| ② PUT, `undefined` ≠ `null` | HECHO | `expenses.routes.ts` (PUT `/:id`): solo viajan las claves que llegan |
| ③ validación 15/7/19, cuota ≥ 0 | HECHO | `src/modules/expenses/domain/retencionPracticadaEntrada.ts` (nuevo), con la lista de J1. Cuota: finita, ≥ 0, máx. 2 decimales, ≤ techo de `Decimal(12,2)`. `''` = `null` (campo de formulario vacío); `"15"`/`"70.5"` valen |
| ④ «No» = `declarada=false` | **FUERA DE ESTE PR, a propósito** → SCRUM-1721b | ver abajo |
| ⑦ montaje `GET /admin/retenciones` | HECHO | `src/app.ts`: las dos líneas literales de c.21660, junto al 303, con `requireRole('admin')` |

## ④ fuera: el motivo literal (regla 41)

`tests/scrum1103-retencion-practicada-en-gastos.test.mjs:81` («DECISIÓN: `retencionPracticadaDeclarada` NO es parámetro de alta, igual que `vatDeducible`») cae en cuanto `createExpense` escribe `declarada`. Su motivo registrado: «sin que exista el cubo de tipos válidos por 111/115 (SCRUM-1103.md §6)». Ese cubo ya existe (lo construyó J1 en 1066g/h), pero re-anclar la decisión que fija el guard es cosa de su dueño (J1, `f4be18002`): cambiarlo desde aquí sería relajar el guard. Decisión del orquestador (12-nov, noche): empujar ①②③⑦ ahora, que la petición a J1 la ponga él en SCRUM-1721 y que ④ sea **SCRUM-1721b** cuando J1 mueva su guard. Propuesta: «`declarada` solo entra por `leerRetencionPracticada`». El diseño de ④ ya está medido (rojo→verde en una versión anterior de esta rama, sin empujar): `false` = «No», y borra tipo y cuota; con un tipo o un importe a la vez → `400 retencion_contradictoria`; un tipo escribe `declarada=true`. Hoy el test fija lo contrario: la ruta NO escribe `declarada` (queda `null`).

## Rojo primero, por la ruta real

- **Sonda de J1** (`docs/master/evidencias/scrum1066/sonda-1066g-retencion-por-la-ruta.mjs`, sin tocar): sobre main el POST guarda `null`/`null`, el 111 tiene la casilla 09 a 0 y el 115 a 0, y el PUT que solo lleva la retención da `400 empty_update` → `evidencias/SCRUM-1721/sonda-1066g-antes-main-9bf51c10e.txt`. Con la rama: **111 c.07=1 · c.08=1000 · c.09=150; 115 retenciones=114; PUT 200 con tipo 15** → `…/sonda-1066g-despues.txt`. El control positivo (P) sale en las dos pasadas.
- **Test nuevo** `tests/scrum1721-retencion-practicada-por-la-ruta.test.mjs` (rutas y servicio reales de `dist/`, base doblada con `_envio-doblado.mjs`, `req` con `reqDeSesion`; el ⑦ se lee en el AST de `src/app.ts`): sobre main dio **14 rojos de 16**. Los 2 verdes eran los que tenían que serlo (alta sin campos → `null`; la lista de J1). Con la rama: verde.
- **Mutantes** (`MUTACIONES_QUE_ME_TUMBAN`, 6): los 6 caen.

## Qué guards se mueven al montar la ruta (medido, declarado nuestro en c.21669)

Tanda acoplada: 70 ficheros (los que nombran `mountAdmin`, `src/app.ts`, `expenses.routes/service`, `retencionPracticada`, `retenciones.routes` o `_sin-consumir-declarados`) más el nuevo.

1. **SCRUM-158** (`scrum158-montajes-admin-muestreados`): todo montaje con gate de admin necesita al menos una ruta suya en `ADMIN_ONLY_ROUTES` → añadido `GET /admin/retenciones` en `src/core/http/adminOnlyRoutes.ts` (más cobertura; el test de permisos exige un 403 para el técnico).
2. **SCRUM-1185** (`scrum1185-trinquete-sin-consumir`): ② doce piezas de J1 pasan a tener consumidor y van a `retiradas` (sus motivos decían «se retira en el PR de S1 que monte la ruta» / «el día que se monte»). ① cinco piezas nuevas sin consumidor (eran siete con ④): `ruta · GET /admin/retenciones` y `cuerpo · POST|PUT …::retencionPracticadaTipo|Cuota`. Las consume la pantalla de S2 (⑤⑧, misma tarea), así que se **declaran** con carril S1 y «se retira en el PR de S2». Primero salió `ciega-lector-cuerpo` en POST y PUT, porque pasaba `req.body` entero; se arregló en el CÓDIGO pasando los campos uno a uno.
3. **SCRUM-1344 ⑤** (`scrum1344-arnes-de-prueba-con-rol`): con la ruta montada bajo /admin, el arnés de J1 `tests/scrum1066h-ruta-borrador-retenciones.test.mjs:109` (`req.userRole = 'admin'` a mano) entra en el censo. Se pasa a `reqDeSesion({ rol: 'admin', merchantId })`, el arreglo que indica el propio guard, sin tocar ninguna aserción. Va avisado a J1 por el orquestador.
4. **SCRUM-854**: este registro.

Resultado final de la tanda acoplada: 745 tests · 734 pasan · 10 saltos declarados · 1 fallo antes de escribir este registro (SCRUM-854 ②, que es este fichero).

## Contrato para S2 (⑤⑧)

- Alta/edición: el cuerpo lleva `retencionPracticadaTipo` (15 · 7 · 19) y `retencionPracticadaCuota` (número o texto numérico, ≥ 0, 2 decimales). En la edición, la clave que no se manda no se toca y `null` la borra. Errores: `400 { ok:false, error:'retencion_tipo_invalido' | 'retencion_cuota_invalida' }`.
- La opción «No» todavía no tiene campo en el servidor (④ → 1721b): hasta entonces, no mandar `retencionPracticadaDeclarada` (la ruta la ignora).
- Borrador: `GET /admin/retenciones?año=&trimestre=` (contrato de J1 en c.21660), admin-only.

## Falta

- ④ → SCRUM-1721b (cuando J1 re-ancle `scrum1103:81`).
- Recorrido en **yaqu.app** tras el merge: un gasto con tipo 15 y su importe sale en el 111 (07-09); uno de «Alquiler de local» con 19 sale en el 115. Por API hasta que S2 ponga la pantalla.

## CI rojo de #3157 (12-nov, noche) y su arreglo

Cayó UN test: `scrum836d` — «ninguna mutación declarada nombra un test que no existe». Tres `cae` de
`MUTACIONES_QUE_ME_TUMBAN` eran rótulos inventados (`③ validación` ×2, `⑦ montaje`), no nombres de test.
Se decidieron MIDIENDO (cada mutación aplicada, mirado qué cae, restaurado byte a byte):

| mutación | caen | `cae` nuevo |
|---|---|---|
| tipo: `includes(tipo)` → `Number.isFinite(tipo)` | ③ «un tipo fuera de 15/7/19…» y ② «PUT · la misma validación…» | `SCRUM-1721 · ③ un tipo fuera de 15/7/19` |
| cuota: quitar `cuota < 0 ||` | sólo ③ «un importe negativo…» | `SCRUM-1721 · ③ un importe negativo` |
| montaje sin `requireRole('admin')` (sobre `src/app.ts`: el test lo lee por AST) | sólo ⑦ | ``SCRUM-1721 · ⑦ `GET /admin/retenciones` está montado`` |

Base: 836d rojo en CI con esas 3. Con el arreglo: 836 + 1721 → **30/30**.

# SCRUM-1721c (S2, pieza ⑤) · el campo «¿Le has retenido IRPF?» en el alta y en la edición del gasto

**Medido contra:** `origin/main` = `d3c56dfb62ab5310e35eb0f7b4cbb2cff1e0986b` · 2026-12-24T09:52:28Z (hora de GitHub).
**Skill UI:** cargada
A9: sin fallo que generalice — los contratos de la mitad de servidor estaban escritos y se han cumplido tal cual.
Mutaciones: catálogo → `tests/scrum1721c-campo-retencion-del-gasto.test.mjs`

- `public/dashboard/js/expensesView.js`: un desplegable en el paso 3 del modal, tras el proveedor, y el importe al lado solo con un «Sí». Textos copiados de la descripción de SCRUM-1721 (firmados por el fundador). El «—» de partida es el mismo que ya lleva «Tipo de IVA».
- **La retención solo viaja si se ha cambiado.** Abrir y guardar no manda ninguna de las dos claves; «No» y «—» mandan `null` en las dos y borran lo que hubiera.
- **«No» no se pinta como guardado:** `retencionPracticadaDeclarada` no se manda (SCRUM-1721b) y un gasto sin tipo se abre en «—».
- Ningún 400 sale en crudo: `retencion_cuota_invalida` enseña «Revisa el importe retenido: no puede ser negativo ni llevar más de dos decimales.» (firmado por delegación, c.24876; ficha en `docs/microcopy/`) y `retencion_tipo_invalido`, que no puede salir del desplegable, «Error al guardar.».
- `scripts/_sin-consumir-declarados.json`: las cuatro piezas `cuerpo · POST|PUT …::retencionPracticada…` pasan a `retiradas`. Sigue declarada `ruta · GET /admin/retenciones`, que consume la pieza ⑧.
- Un «Sí» sin importe se guarda: el borrador lo cuenta como `sin_cuota`, dentro de «Hay {n} gastos con retención que no podemos colocar…».

Medido: 8 casos, 8 rojos antes y 8 verdes después; 5 mutantes, 5 caen. En navegador a 390 y 1280: controles de 45 px de alto, sin desborde, con 9.999,99.

## CI rojo de #3989 (24-dic) y su arreglo

- **`scrum293`** (ningún porcentaje de retención a mano en el front): las tres opciones con porcentaje estaban escritas en la plantilla. Ahora salen de `opcionesDeRetencionPracticada()` (`src/modules/expenses/domain/retencionPracticadaEntrada.ts`), que recorre `TIPOS_RETENCION_PRACTICADA_VALIDOS`; viajan en `/admin/me` como `retencionPracticadaOpciones` y `app.js` las guarda en `window.appRetencionPracticadaOpciones`. Si la lista no llega, el campo no se pinta y la retención no viaja: la guardada se queda como estaba.
- **`scrum1634c`** (textos nuevos sin firma): faltaba la ficha de los cinco textos del fundador. Es `docs/microcopy/2026-11-12-SCRUM-1721-retencion-del-gasto.md`. La del aviso cita ahora c.24876, el comentario del orquestador, y no su transcripción (c.24877).
- **`scrum601`** busca el rótulo «Facturas» del menú en la línea 408 de `app.js`. Las dos listas de retención van en una línea cada una, como sus vecinas, y el rótulo sigue en la 408: la prueba no se toca.

Medido: 11 casos en verde; 7 mutantes, 7 caen.

## Falta

- La pantalla del borrador (⑧), y verlo en yaqu.app con la cuenta +qa tras subir.

# SCRUM-1721d (S2, pieza ⑧) · la tarjeta del borrador 111/115 en Informes

**Medido contra:** `origin/main` = `d3c56dfb62ab5310e35eb0f7b4cbb2cff1e0986b` · 2026-12-24T10:09:16Z (hora de GitHub).
**Skill UI:** cargada
A9: sin fallo que generalice — los rótulos se cotejaron con la imagen del impreso y no con la cita del código.
Mutaciones: catálogo → `tests/scrum1721d-borrador-111-115.test.mjs`

**Permiso para subir y firma de los textos.** Luis, en la ventana del orquestador, 24-dic-2026 12:31:05Z, uuid
`613bab37-9d51-4224-95b7-1c93fa8d5fa6`:

> sí, sube el borrador de los modelos 111 y 115 con esos textos

«Esos textos» son los de la tarjeta `borrador-111-115-24dic`, copiados en
`docs/microcopy/2026-12-24-SCRUM-1721-borrador-111-115.md`. Cubre esos y ninguno más.

- `public/dashboard/js/borradorRetenciones.js` (nuevo), montado por `reportsView.js` bajo «Resumen del trimestre», con su propio selector 1T-4T. Informes ya es solo de administrador, en la pantalla y en la ruta.
- Enseña el `valor` de cada casilla que manda `GET /admin/retenciones`: la pantalla no suma ni resta. La prueba lo fija con cifras que no cuadran entre sí a propósito.
- Las casillas 29 y 4 («A deducir») no se pintan: el servidor las manda siempre a 0.
- Oculta si `hayRetencionAnotadaEnElAño` es `false`. Si la petición falla, se enseña y lo dice.
- «Borrador para tu asesor» está en todos los estados visibles. No hay botón de presentar ni frase de cumplimiento.
- El aviso del 19 % sale solo con `tipo 19` y motivo `tipo_sin_modelo`: un alquiler ya marcado al que le falta otro dato no lo enciende.

## Textos: qué está firmado y qué no

| texto | estado |
|---|---|
| «Retenciones que has hecho · modelos 111 y 115» · los dos avisos (el primero, en plural) | FIRMADOS por el fundador (descripción de SCRUM-1721; SCRUM-1066 c.21636) |
| «Borrador para tu asesor» | FIRMADO (SCRUM-1065 c.20820) |
| «1T»-«4T» | firmados para el Resumen y el 303 (SCRUM-1064 c.20780); aquí, los de la foto de la tarjeta |
| «No se ha podido cargar el borrador. Vuelve a intentarlo.» · «Casilla», «Concepto», «Importe» | FIRMADOS por el fundador (24-dic, tarjeta) |
| «Hay 1 gasto con retención que no podemos colocar en ningún modelo. Revísalo.» | FIRMADO (24-dic, tarjeta) |
| «Modelo 111», «Modelo 115» y los nueve rótulos de casilla | FIRMADOS (24-dic, tarjeta y su foto) |
| «Ningún gasto de este trimestre tiene una retención anotada para este modelo.» | FIRMADO (24-dic, tarjeta) |
| «Elige también el proveedor. Sin él, esta retención no entra en los modelos 111 y 115.» | FIRMADO (24-dic, tarjeta) |

## Cotejo de los rótulos con el impreso

Leídas las dos imágenes del BOE que cita `casillas.ts`: Orden EHA/586/2011, Anexo I, y Orden de 20-nov-2000, Anexo II. Se quita solo la fórmula entre paréntesis.

| casilla | impreso | tarjeta | coincide |
|---|---|---|---|
| 111 · 07 | N.º de perceptores | N.º de perceptores | sí |
| 111 · 08 | Importe de las percepciones | Importe de las percepciones | sí |
| 111 · 09 | Importe de las retenciones | Importe de las retenciones | sí |
| 111 · 28 | Suma de retenciones e ingresos a cuenta (03 + 06 + … + 27) | Suma de retenciones e ingresos a cuenta | sí, sin la fórmula |
| 111 · 30 | Resultado a ingresar (28 – 29) | Resultado a ingresar | sí, sin la fórmula |
| 115 · 1 | N.º de perceptores | N.º de perceptores | sí |
| 115 · 2 | Base de las retenciones e ingresos a cuenta | Base de las retenciones e ingresos a cuenta | sí |
| 115 · 3 | Retenciones e ingresos a cuenta | Retenciones e ingresos a cuenta | sí |
| 115 · 5 | Resultado a ingresar (3 - 4) | Resultado a ingresar | sí, sin la fórmula |

No cotejado: el formulario que sirve HOY la sede electrónica. No se ha abierto.

## Un modelo sin nada anotado

«Ningún gasto de este trimestre…» sustituye a la tabla de ceros de cada modelo, por separado. No sale si un gasto sin
colocar podría ser de ese modelo, porque sería falso: se quedan los ceros con el aviso de arriba. Un 19 % nunca es
del 111; sin alquileres en el trimestre (`vacioPorque`), del 115 solo podrían ser un 19 % o un gasto sin tipo. La
prueba pasa por el borrador compilado, no por respuestas escritas a mano.

Un trimestre sin ningún gasto dice lo mismo en los dos modelos. «Sin movimientos en este trimestre.» no estaba en la
tarjeta firmada y ya no sale aquí; sigue en el Resumen.

Si la petición falla, la tarjeta no lleva los botones de trimestre. `scrum1049` ③ cuenta los de toda la pantalla de
Informes con las demás rutas contestando vacío: con los nuestros salían 12 y no 8. Se cambia la tarjeta, no esa prueba.

# SCRUM-1721g (S2) · el aviso del gasto con retención y sin proveedor

**Medido contra:** `origin/main` = `3a53d0bf0759fa20dd4c31d32a105387f10bcacc` · 2026-12-24T12:40:08Z (hora de GitHub).
**Skill UI:** cargada
A9: sin fallo que generalice — el hueco se vio al probar 1721c en yaqu.app (c.24886).
Mutaciones: catálogo → `tests/scrum1721c-campo-retencion-del-gasto.test.mjs`

- Sale bajo la retención con cualquier «Sí» y sin proveedor, en el alta y en la edición. Se va al elegir proveedor o al pasar a «No» o «—». No impide guardar.
- Es cierto siempre que sale: sin `providerId` no se coloca ningún gasto. No promete lo contrario: con proveedor, a un gasto le puede faltar la base, el importe o, al 19 %, la categoría de alquiler, y eso lo dice la tarjeta.
- Mientras carga la lista de proveedores, un gasto guardado con el suyo no avisa.

## Medido (1721d y 1721g)

- `scrum1721c`: 15 casos en verde, 11 mutantes, 11 caen. `scrum1721d`: 7 casos en verde, 8 mutantes, 8 caen.
- En navegador, a 390 y 1280, con `docs/master/evidencias/SCRUM-1721/capturas-1721d-borrador-y-aviso.mjs`: 12 estados por ancho, sin desborde, incluido «Leer el ticket» poniendo el proveedor. El aviso con la lista ya cargada solo se mira ahí: el mini-DOM no lleva `<option selected>` al valor.
- Cuatro pruebas de árbol entero que pre-push no corre salieron rojas en GitHub (`scrum409`, `scrum921`, `scrum352`, `scrum1560`). Se curan en lo nuestro: merchant inventado (71), la procedencia del texto en su línea, la clase del botón con `className` y `/admin/retenciones` en `scripts/_datos-del-censo.mjs` con la forma que da `construirBorradorRetenciones`.

## Falta

- Verlo en yaqu.app con la cuenta +qa tras subir.
