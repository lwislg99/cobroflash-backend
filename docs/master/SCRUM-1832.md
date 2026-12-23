# SCRUM-1832 · El trabajo y el presupuesto dejan decir CUÁNDO se cobró

## 23-dic-2026 · S2 · los dos caminos de «pagada» que quedaron de SCRUM-1618

**Medido contra:** `origin/main` = `c3488b3da5bcbd266fcff09e5bcc029534f64f94` · 2026-12-23T05:16:42Z (hora de GitHub)
A9: comprobación → `tests/scrum1832-fecha-de-cobro-trabajo-y-presupuesto.test.mjs`
Mutaciones: catálogo → `tests/scrum1832-fecha-de-cobro-trabajo-y-presupuesto.test.mjs`
**Skill UI:** cargada (`yaqu-premium-ui`) antes de tocar las vistas. Cero `style=` y cero clases nuevas; componentes de siempre.

[Escrito por S2, una sesión; no por el fundador.] La línea `A9:` es un fallo mío pequeño: copié el rótulo firmado en dos
comentarios de código, y lo cazó el caso «CERO copias» de este mismo test. Quitado.

🔴 Toca el COBRO: el PR va en BORRADOR y sin auto-merge. Lo sube el fundador.

### El cambio

- **Ficha del trabajo** (`jobDetailView.js`): el campo de fecha sale en toda factura pendiente, encima de las acciones y
  debajo de «¿Cómo lo has cobrado?» cuando hay línea al 10 % (SCRUM-1804, sin tocar). Al técnico no se le pinta: no puede marcarla.
- **Ficha del presupuesto** (`quotesDetailView.js`): el campo sale debajo del método, en la tarjeta de la factura pendiente.
- En los dos, el campo nace vacío y `paidAt` viaja SOLO si se escribe una fecha (`cuerpoConFechaDeCobro`). Qué fecha vale
  lo decide el servidor (`resolverFechaDeCobro`), que ya la aceptaba (SCRUM-1609). No se toca `src/`.
- `styles.css`: el campo a 44 px de toque, con su rótulo encima, acotado a esas dos fichas.

**Textos:** ninguno nuevo. Son los de `COPY_FECHA_DE_COBRO` (SCRUM-1618 c.21183; alcance a estas dos pantallas, c.21221),
pintados por `window.pintarFechaDeCobro`. El test exige que ninguna de las dos vistas los copie.

### De paso, en la ficha del presupuesto

- **Tocar el campo se llevaba a otra pantalla.** La tarjeta entera abre la factura al pulsarla, y el selector de método vivía
  dentro sin parar el clic: medido con el ratón en el navegador sobre `main`, tocarlo abría la factura (390 y 1280). Los dos
  campos van ahora en una zona que para el clic; el resto de la tarjeta abre igual que antes.
- **El rechazo enseñaba el código interno.** Con una fecha futura se habría leído «fecha_futura»; ahora sale la frase del
  servidor, como en la ficha de factura (misma composición, `data.message || data.error`).

### Medido

- Rojo primero, commit `2570033e5482cbdb4deaa5fc39da99689f32764a`: 15 casos, 8 rojos, y los controles en verde. Con el arreglo, 15 de 15.
- Mutaciones del catálogo: 4 de 4 tumban el caso que declaran.
- Navegador (`docs/master/evidencias/SCRUM-1832/capturas-1832-fecha-de-cobro.mjs`, 12 capturas en su misma carpeta), a 390 y 1280:
  campo de 148×44, cabe, sin desborde y sin errores de consola; tocar los campos no cambia de pantalla.
- Tests de lo tocado, vecinos y censos de árbol: 308 ficheros, 2.497 casos, 2.492 pasan, 0 fallan, 5 saltados (antes del
  último retoque de CSS, que solo pone el rótulo encima).

### Lo que NO cubre

- «📲 Confirmar Bizum recibido» es otro botón y no manda la fecha del campo. Igual que en la ficha de factura desde SCRUM-1618.
- En la ficha del trabajo el rechazo del servidor sale en la barra de estado de arriba, como los demás errores de ese botón.
- No visto en yaqu.app: se mira tras el despliegue, sin pulsar el botón (mueve dinero).
