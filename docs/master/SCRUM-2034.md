# SCRUM-2034 · El modal «Nuevo cliente» no se cerraba con Escape y sobrevivía al cambio de pantalla por la dirección (J2) · 15-dic

## SCRUM-2034 — Escape y el cambio de `#…` cierran el modal por `closeModal`, y los oyentes se sueltan al cerrar

**Medido contra:** `origin/main` = `6223d8a01b15e20734af00d79c7a79dc9e01d57b` · 2026-12-15T12:14:41Z

Hallazgo de la sesión S6 (equipo de Luis), 11-dic, yaqu.app, cuenta +qa: descripción del ticket y su
comentario c.23393. Encargo del orquestador de Javier: c.23627.

### PASO 0

`git log origin/main -i --grep=SCRUM-2034`: 0 commits. `git ls-remote origin 'refs/heads/scrum-2034*'`: 0
ramas (control positivo `scrum-2070*`: 1). `gh pr list --state all --search 2034`: 1, el #2034, que es de
SCRUM-1257 (casa por el número del PR, no por el ticket). En `public/dashboard/js/customersView.js` de main,
`Escape`, `keydown` y `hashchange`: 0 apariciones. Carril: `node scripts/carriles.mjs de
public/dashboard/js/customersView.js` → J2.

### El rojo, antes de tocar la vista

`tests/scrum2034-el-modal-de-cliente-se-cierra.test.mjs` contra la vista de main, reporter spec:

    ✖ SCRUM-2034 · ① Escape con el foco en la página cierra el modal
      AssertionError [ERR_ASSERTION]: 🔴 tras Escape el modal «Nuevo cliente» sigue colgado del body (SCRUM-2034, paso 2)
    ✖ SCRUM-2034 · ② Escape con el foco en «Nombre» cierra el modal
      AssertionError [ERR_ASSERTION]: 🔴 tras Escape con el foco en «Nombre» el modal sigue colgado del body
    ✖ SCRUM-2034 · ③ cambiar el # de la dirección cierra el modal
      AssertionError [ERR_ASSERTION]: 🔴 tras cambiar a #quotes-new el modal sigue encima de la pantalla nueva (SCRUM-2034 c.23393)
    ✖ SCRUM-2034 · ④ al cerrar se sueltan los dos oyentes, y un Escape de más no revienta
      AssertionError [ERR_ASSERTION]: 🔴 al abrir esperaba UN oyente de teclado nuevo en document
    ✖ SCRUM-2034 · ⑤ otra tecla no lo cierra, y un oyente que llegue tarde con el modal cerrado no revienta
      AssertionError [ERR_ASSERTION]: 🔴 SUELO: el modal abierto no registró sus oyentes
    ✖ SCRUM-2034 · ⑥ abrir, cerrar y volver a abrir: el mismo nodo, y el segundo Escape también cierra
      AssertionError [ERR_ASSERTION]: 🔴 el primer Escape no lo cerró
    ℹ tests 6 · ℹ pass 0 · ℹ fail 6

①, ② y ③ caen por el defecto. En ⑤ la parte «Enter, Tab y `Esc` no cierran» ya pasaba en main (es su
primera aserción); cae después, en su suelo, porque no hay oyentes que llamar tarde.

Cómo mide: el banco de vistas (`tests/_banco-vistas.mjs`) pinta Clientes y se pulsa «Nuevo cliente». Los
oyentes de `document` el banco no los guarda: el test los captura (con la regla del navegador, el mismo par
tipo+función registrado dos veces es uno). Los de `window` sí los guarda el banco. El banco no dispara
`hashchange` al cambiar `location.hash`: el test cambia el hash y dispara el evento a mano a TODOS los oyentes
de `window`; el router (`app.js`) no se carga en el banco (medido: 0 oyentes de `window` tras pintar), así que
sólo están los de la vista. «Cerrado» = ningún `.modal-overlay` conectado al `body`.

### La decisión

En `public/dashboard/js/customersView.js`: `openModal` llama a `ponerOyentesDelModal()` y `closeModal` a
`quitarOyentesDelModal()`. Escape (`e.key === "Escape"`, en `document`) y `hashchange` (en `window`) llaman a
`closeModal()` y a nada más, y sólo si el modal está colgado del `body`.

- **Al abrir y al cerrar, con una marca**, y no uno fijo en `buildModal`: así, con el modal cerrado no queda
  ningún oyente en `document` ni en `window` (el caso ④ lo mide), y la marca impide dos al abrir dos veces
  seguidas sin depender de que el navegador deduplique (el banco de `window` no lo hace; el caso ⑥ abre dos
  veces). Uno fijo en `buildModal` habría dejado un oyente vivo para siempre en cada pantalla.
- **Un solo mecanismo de cierre:** `closeModal` tal como está (descuelga el nodo, SCRUM-777). El atajo «N»
  (`atajoNuevo.js`) y el botón de ayuda (`styles.css`, `body:has(.modal-overlay)`) dependen de eso.
- Escape cierra igual que la ✕ de la cabecera y que el clic en el fondo, que ya llamaban a `closeModal`.
- Sin estilos, sin textos, sin tocar `cabeceraModal`, el `submit`, el router ni nada de S2.

### El verde, y qué pieza trabaja

El mismo test tras el cambio: `ℹ tests 6 · ℹ pass 6 · ℹ fail 0 · ℹ skipped 0`.

Mutaciones: catálogo → `tests/scrum2034-el-modal-de-cliente-se-cierra.test.mjs`

Corridas una vez con un guion de la sesión (base sin mutar: 6 de 6 en verde; árbol igual después):
sin el `addEventListener` de Escape caen ①②④⑤⑥; sin el `removeEventListener` de Escape caen ④ y ⑥
(la fuga); sin el `addEventListener` de `hashchange` caen ③④⑤. Las tres MUEREN.

### Lo que no se ha medido

- Un navegador de verdad, ni yaqu.app: el arreglo no se ve hasta que entre en main y despliegue.
- Otros modales del panel: el ticket sospecha del contenedor común (S2); no lo he medido.

**Skill UI:** cargada · `yaqu-premium-ui`, antes de la primera edición. Un componente (el modal de Clientes), vanilla,
cero estilos en línea nuevos, ningún token ni texto nuevo; el cierre por teclado no cambia nada visible.

A9: comprobación → `tests/scrum2034-el-modal-de-cliente-se-cierra.test.mjs`
