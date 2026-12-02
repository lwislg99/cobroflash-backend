# SCRUM-1796 · S2 · el prefijo de España en el presupuesto rápido de Inicio

**Medido contra:** `origin/main` = `e602f08946427f3300970666070182e799f484e3` · 2026-11-28T20:08:31Z

A9: comprobación → `tests/scrum1796-prefijo-en-el-presupuesto-rapido.test.mjs`

Mi tropiezo: la primera versión del caso ① leía el placeholder como PROPIEDAD (`input.placeholder`). El banco de vistas guarda los atributos del `innerHTML` en `_attrs`, así que esa propiedad sale vacía. Lo cazó la igualdad del mismo caso. Pero el `doesNotMatch` de al lado pasaba igual sobre la cadena vacía: un verde sobre la nada. Ahora se lee con `getAttribute`, y antes de juzgar hay un CONTROL que sale ciego si no hay placeholder.

**Skill UI:** cargada (`yaqu-premium-ui`), DESPUÉS de construir; la cargué al ver el rojo de `scrum1340` en la regresión. Checklist AB6 pasado sobre el diff:
- Cero clases nuevas y cero `style=` nuevos: la fila es `.campo-telefono` y el selector `.prefijo-pais`, los mismos de Clientes y del alta.
- Objetivo táctil: el selector y el campo miden 45 px de alto, por la hoja de estilos existente.
- Sin desborde lateral y 0 errores de página, a 390 y a 1280 px.
- Medida: guion de una vez sobre el panel real servido desde el árbol (red de mentira, nada se escribe). Fotos en `docs/master/evidencias/SCRUM-1796/captura-1796-rapido-{390,1280}.png`.
- A 390 px: selector 150 px y teléfono 184 px. A 1280 px: 208 y 256 px dentro del modal de 520.
- **Hueco que ya existía, declarado y no tocado:** el campo de teléfono del rápido no tiene `<label>`; su placeholder hace de rótulo. Darle uno sería texto nuevo (regla 39).

**Qué cambia** (`public/dashboard/js/homeView.js`, sin servidor):
- `#qq-customer-phone` lleva delante el selector de `prefijosPais.js` con +34 preseleccionado, en una fila `.campo-telefono`. La pieza es `telefonoConPrefijo` de `onboardingView.js` (SCRUM-1781b), la misma que ya usa `settingsView.js`: no hay una tercera copia de la regla de Clientes.
- Al guardar el cliente nuevo, el número se COMPONE con esa regla: dígitos con el prefijo delante, sin «+» y sin duplicarlo si ya venía dentro. Es el formato que guarda Clientes.
- Lo que llega del primer cliente del alta (`prefill.customerPhone`, ya compuesto) se REPARTE entre el selector y el campo. Guardar sin tocar nada devuelve lo mismo.
- Sin número, `phone` sigue sin viajar (SCRUM-1198).
- **Placeholder:** «Teléfono WhatsApp (ej: 521XXXXXXXXXX)» → «Teléfono WhatsApp». No es texto nuevo: se QUITA el ejemplo mexicano con el prefijo dentro, como 1781c quitó los «con código de país», y queda el rótulo que Configuración ya usa tras 1781b. Clientes no lleva placeholder; aquí no se puede quitar entero porque es el único rótulo del campo. Se pasó el literal al orquestador antes del push, y lo firmó tal cual como **registro nº17** de la delegación (SCRUM-1656 c.21978). El hueco del `<label>` queda aceptado como una pieza futura de accesibilidad.

**Test** `tests/scrum1796-prefijo-en-el-presupuesto-rapido.test.mjs` (4, banco de vistas, ejecuta los scripts reales):
- ① el selector va junto al campo y abre en +34, y el placeholder no lleva ejemplo con prefijo;
- ② en tres casos (España, número pegado con su 34, México), el alta guarda EXACTAMENTE lo que guarda Clientes;
- ③ lo que viene del alta del comercio se reparte y vuelve igual;
- ④ CONTROL de SCRUM-1198: sin número no viaja `phone`.

Rojo-primero con el `homeView.js` de `origin/main`: **4 de 4 en rojo**. Con el cambio: 4 de 4 en verde.

**Regresión dirigida:** los 59 ficheros de `tests/` que nombran `homeView`, `openQuickQuoteModal` o `qq-customer` dan 587 tests. Falló sólo `scrum1340`, por este registro que faltaba; el registro es esta entrada. `scrum1198`, `scrum1371`, `scrum1443` y `scrum1781b` siguen en verde.

## r42-mini · cotejo en vivo tras el merge (S5, 2-dic-2026)

**Medido contra:** `origin/main` = `c21a9f6ef93de380c99b27ceb968d25f52dd5145` · 2026-12-02T16:24:12Z · `/health` de yaqu.app = esa misma punta (el merge #3515 está dentro).

A9: sin fallo que generalice — cotejo de solo lectura; el placeholder se lee con `getAttribute`, que es la trampa que este mismo registro cuenta del banco.

Método recibo, cuenta +qa, ninguna escritura. Inicio → «Nuevo presupuesto rápido» → un nombre que no casa con ningún cliente (la búsqueda es un GET real), y aparece la fila del cliente nuevo. El único no-GET, `POST /admin/entorno`, se respondió dentro del navegador y no salió a la red; 0 peticiones a otros dominios y 0 errores de página. Guion `docs/master/evidencias/SCRUM-1796/r42-mini-1796-1856b.mjs` · medida `r42-mini-medida.json` · fotos `r42-1796-{390,1280}.png`.

| ancho | placeholder | selector (valor · texto) | selector · teléfono · fila (alto) | anchos selector · teléfono | desborde |
|---|---|---|---|---|---|
| 390 | «Teléfono WhatsApp» | `34` · «España +34» | 45 · 45 · 45 | 150 · 184 | no |
| 1280 | «Teléfono WhatsApp» | `34` · «España +34» | 45 · 45 · 45 | 208 · 256 | no |

Coincide con el banco de S2 de arriba (45 px; 150/184 y 208/256 px). Control: no hay un antes desplegado contra el que medir; la misma sonda, en 1856b, distingue un aviso de otro con dos controles (registro de SCRUM-1856, r42-mini). **Veredicto: VERDE en producción.**