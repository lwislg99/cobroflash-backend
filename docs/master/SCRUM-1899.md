# SCRUM-1899 · Factura o presupuesto desde el parte, el trabajo o el albarán

## SCRUM-1899 · P1 · S4 · el parte firmado sin valorar enseña el camino a la factura

**Medido contra:** `origin/main` = `8169a3d9bbcdff9a5cda00c90900cbc7da73a8e5` · 2026-12-03T16:17:09Z (fecha del commit)

**Versión:** Hotfix del piloto (SCRUM-1893). Puesto: S4. Rama `scrum-1899-p1-parte-a-factura`.

**Skill UI:** cargada (`yaqu-premium-ui`). Sin componentes ni tokens nuevos: el botón secundario y el
hueco `.parte-salida-presupuesto` de 915b/1780; ni un `style=` nuevo.

A9: aviso → cicatriz S4 «Medí el rojo sin mi código con `git checkout origin/main -- <f>`, que escribe también el índice, y el commit siguiente se llevó la versión de main de una vista» — no se pudo comprobar: ocurre entre dos órdenes de git en mi árbol, antes de que exista nada que un test pueda leer

Los tres tropiezos de esta tanda, contados. ① El de la cicatriz: el commit del registro se llevó la versión
de `main` de `parteOficinaView.js`. Lo vi en `git status` antes de empujar y corregí ese commit local, que
aún no estaba empujado. ② La primera pasada roja del test nuevo no era el rojo del defecto: el banco
necesita `dist/` y el árbol no lo tenía (17/17 en rojo, controles positivos incluidos; es la cicatriz S4 del
14-oct, y esta vez la leí a tiempo). ③ Una de las cuatro mutaciones del catálogo sobrevivía: quitar
`sinValorar === true` sólo se nota cuando falta el campo, y eso ya lo mata otra. La cambié por la de
`invoiceId` estricto.

### De dónde sale

La matriz de 1899 (espec local de S4 `ESPEC-1899-MATRIZ.md`, registrada por el orquestador en el ticket),
celda «parte firmado → factura»: la ruta y el botón existen (SCRUM-1780), pero el botón sólo sale con
`sinValorar === false`, y el técnico cierra el parte SIN precios por diseño. En el caso normal no salía
nada, ni un enlace a «Partes por valorar», que sólo se abría desde el menú, y al guardar los precios allí
tampoco salía la factura. Eran tres pantallas sin un enlace entre ellas.

### La firma

- Forma (hueco de 1780, misma regla fail-closed salvo `sinValorar === true`, abre «Partes por valorar» con
  el parte abierto) y rótulo **«Poner precios»**: orquestador por delegación del fundador,
  **SCRUM-1656 comentario 23161, uso nº41**. Ficha: `docs/microcopy/2026-12-03-SCRUM-1899-poner-precios.md`.

### Lo construido

- `public/dashboard/js/parteDetailView.js`: `faltanPreciosParaFacturar` (la regla de `puedeFacturarse`
  con `sinValorar === true` estricto) y `salidaValorarDelParte` (el botón; sólo navega a
  `partes-oficina` con `{ parteId }`). `salidaFacturaDelParte` la devuelve cuando al parte sólo le faltan
  los precios, así que el detalle y la fila del trabajo (`jobDetailView.js`, sin tocar) la reciben sin
  cambiar a sus llamadores. `o.soloEmitir` la apaga.
- `public/dashboard/js/parteOficinaView.js`: con `opts.parteId` abre ese parte al entrar y marca su fila
  (`aria-current`, como SCRUM-1692); tras pintar un parte, cuelga `window.parteSalidaFactura(parte,
  { soloEmitir: true })`, que es la misma pieza de 1780 con su confirmación. Al guardar los precios se
  repinta con lo que devuelve el servidor, y la factura aparece ahí mismo. Cero texto nuevo en este fichero.
- Ni servidor, ni esquema, ni camino de emisión: la ruta `POST /admin/partes/:id/facturar` es la de 1780,
  sin tocar.

### Medido

| aceptación (del encargo) | dónde se ve |
|---|---|
| el parte firmado sin valorar enseña el camino (detalle) | `tests/scrum1899-parte-sin-valorar-a-factura.test.mjs` ① |
| misma regla fail-closed que 1780 salvo `sinValorar` | ídem ② (8 casos escritos) |
| también en su fila del trabajo | ídem ③ |
| abre «Partes por valorar» con el parte abierto | ídem ④ (+ control positivo sin `parteId`) |
| allí, con precios, «+ Nueva factura» (y nunca «Poner precios») | ídem ⑤ y ⑥ (al guardar) |
| en yaqu.app | NO HECHO → tras el merge, con +qa (merchant 46); la cuenta del merchant 47 no se toca |

- Test nuevo: **17/17** en el banco. Rojo medido con `dist/` y las dos vistas de `origin/main`: **5 rojos,
  12 verdes**. Caen exactamente los cinco de lo nuevo (①, ③, ④ y los dos de la factura en la oficina, ⑤ y
  ⑥), y siguen verdes los fail-closed y los controles positivos. La primera pasada, sin `dist/`, salió
  17/17 en rojo, y ésa no cuenta (A9 arriba).
- Vecinos, en verde: `scrum1780-boton-nueva-factura`, `scrum1908-fila-con-boton`,
  `scrum1285-guardado-en-vuelo`, `scrum1562c-partes-oficina-con-teclado`, `scrum915b-presupuesto-desde-el-parte`.
- Mutaciones del catálogo (`MUTACIONES_QUE_ME_TUMBAN`): **4 de 4 mueren**, cada una tumba su caso.

## Rojo tras el merge del motor #3563 (3-dic-2026, noche)

- CI del run 47178912186: cae SCRUM-1321 (`scrum836-ancla-de-mutacion-viva`) y el meta-guard parte 1 marca
  **3 CIEGO**, misma causa: `faltanPreciosParaFacturar` repite las guardas de `puedeFacturarse`, y tres anclas
  de `scrum1780` casaban 2 veces en `parteDetailView.js`. Es mío (lo nuevo es mi función), no del motor.
- Cura, la que pide el guard: alargar esas tres `de` con contexto hasta ser únicas (las dos primeras hasta
  `function puedeFacturarse`, la tercera hasta su `return … === false`). Ni la declaración ni mi línea se quitan.
- Medido: `scrum836` 17/17 en verde; aplicando cada mutación re-anclada cae exactamente el test que nombra
  (3/3), y sin mutar `scrum1780` sale 0.
