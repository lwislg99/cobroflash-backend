# SCRUM-2059 · La portada decía que la IA propone las líneas del presupuesto, y esa IA está apagada

## SCRUM-2059 · S2 · fuera la frase de «Cómo funciona», y un guard para que no vuelva · rama `scrum-2059-portada-ia-lineas`

**Medido contra:** `origin/main` = `9169a843d73f6ca5a5394080b035fe923278b956` · 2026-12-17T20:43:08Z (cabecera `Date:` de GitHub)

A9: comprobación → `tests/scrum2059-portada-ia-sin-sello.test.mjs`

**Skill UI:** cargada (`yaqu-premium-ui`) antes de tocar la portada. Sin estilos ni textos nuevos: solo se quita una frase.

Mutaciones: catálogo → `tests/scrum2059-portada-ia-sin-sello.test.mjs`

### Qué cambia

| | antes | ahora |
|---|---|---|
| `public/index.html`, #como, paso «1 · Crea el presupuesto» | «Del catálogo de tu oficio, ajustas cantidades y el total se calcula solo. O le cuentas el trabajo a la IA y te propone las líneas.» | «Del catálogo de tu oficio, ajustas cantidades y el total se calcula solo.» |
| `scripts/_afirmaciones-publicadas.mjs`, `como/p#2` | la misma frase, anclada a `/suggest-quote` | la frase recortada, anclada solo al catálogo |
| `docs/AFIRMACIONES_DEL_COPY_PUBLICADO.md` | generado antes de SCRUM-2048e y SCRUM-2061 | regenerado con su script; trae también los cambios de esos dos tickets, que nadie había regenerado |

La otra aparición, la de la demo (`data-cap="ia-lineas"`), se queda como está: ya lleva «Próximamente».

### Quién dice sí

- **Quitar la frase:** firma del orquestador, SCRUM-1656 c.23766 (delegación general del 17-nov).
- **Recortarla también en `_afirmaciones-publicadas.mjs`:** OK del orquestador, 17-dic. Es la copia del texto publicado que lee
  scrum564; ningún test existente cambia.

### El guard

`tests/scrum2059-portada-ia-sin-sello.test.mjs`, dentro de la suite. Lee el árbol del HTML por bloques, cada uno con el titular que
tiene al lado; los atributos que también se publican (meta, alt, title, aria-label, placeholder); el JSON-LD, y las cadenas de los
guiones propios de la página (por su AST). Cae si un texto nombra a la IA y habla de líneas, de presupuestos o de proponerlos o
crearlos, y no lleva su `<span class="pronto">Próximamente</span>` en el mismo bloque o en su `data-cap`.

| prueba | resultado |
|---|---|
| con la frase todavía publicada | ROJO: cae ① y nombra el párrafo de #como |
| sin la frase | verde, 4 de 4 |
| mutación: vuelve la frase quitada | cae ① |
| mutación: la línea de la demo pierde su «Próximamente» | cae ① |
| mutación: desaparece el «con IA» de la deuda declarada | cae ② |
| control positivo | siete textos sembrados que tienen que caer y cuatro que no; y la línea de la demo se lee como afirmación y pasa por su sello |

**Lo que no ve:** es un léxico. Una frase que lo insinúe sin nombrar a la IA se le escapa.

### Una segunda frase, sin resolver

#todo, pieza «Presupuestos y firma»: «Créalos en 30 s del catálogo de tu oficio, con IA, y fírmalos por WhatsApp.» Dice lo mismo y
tampoco lleva su marca. No se toca aquí: su texto está firmado en SCRUM-1641 c.22605 y `tests/scrum1641-portada-sin-validez-legal.test.mjs`
lo exige letra por letra. El guard la declara por su texto exacto en `PENDIENTES_DE_FIRMA`, y ② cae si la frase cambia o desaparece, para que
la declaración no se quede tapando nada. El orquestador se lo pregunta al fundador (17-dic); si dice que sí, va en otro PR con su cita.

### Aceptación → dónde se ve

| aceptación | dónde se ve |
|---|---|
| la frase ya no está en la portada | `tests/scrum2059-portada-ia-sin-sello.test.mjs` ① |
| un guard impide que vuelva | el mismo test: rojo con la frase puesta, y sus dos mutaciones |
| nada se rompe a 390 ni a 1280 px | los 43 guards de navegador (`npm run guards:visuales`), verdes; y, antes y después: el paso mide lo mismo (350 × 338 a 390, 550 × 473 a 1280), 0 px de desborde y 0 errores de página |
| lo mismo, en yaqu.app | NO HECHO → S2, cuando se despliegue esta rama |
