---
name: YaQu
description: SaaS WhatsApp-first para cobrar antes de empezar — claridad de fintech, calidez de oficio.
colors:
  brand: "#16a34a"
  brand-bright: "#22c55e"
  brand-ink: "#052e16"
  brand-tint: "#ecfdf5"
  ink: "#0f1c17"
  body: "#3f4a45"
  muted: "#6b756f"
  bg: "#f6f7f5"
  surface: "#ffffff"
  border: "#e7e9e5"
  positive: "#16a34a"
  danger: "#dc2626"
  warning: "#b45309"
  info: "#2563eb"
typography:
  display:
    fontFamily: "Inter, system-ui, -apple-system, sans-serif"
    fontSize: "clamp(1.9rem, 4vw, 2.75rem)"
    fontWeight: 800
    lineHeight: 1.08
    letterSpacing: "-0.02em"
  headline:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.01em"
  body:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: "normal"
  label:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "0.04em"
rounded:
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "22px"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "40px"
components:
  button-primary:
    backgroundColor: "{colors.brand}"
    textColor: "{colors.surface}"
    rounded: "{rounded.full}"
    padding: "12px 20px"
  button-primary-hover:
    backgroundColor: "#15803d"
  button-primary-sm:
    backgroundColor: "{colors.brand-tint-ink}"
    textColor: "{colors.surface}"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.full}"
    padding: "12px 20px"
  card:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.lg}"
    padding: "20px"
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "11px 13px"
---

# Design System: YaQu

## 1. Overview

**Creative North Star: "El recibo de confianza"**

YaQu se siente como el momento en que un buen profesional te entrega un presupuesto claro y te da la mano: serio porque hay dinero de por medio, pero cercano porque lo entiendes a la primera. Tomamos la **claridad y jerarquía impecable de Stripe** (una acción principal por pantalla, tipografía que manda, alineación perfecta, aire que respira) y la **calidez y confianza de pago de Wise/Mercado Pago** (verde vivo pero contenido, neutros con un punto cálido, copy humano). Es un producto luminoso, nunca oscuro.

Rechaza explícitamente el aspecto de **plantilla genérica / Bootstrap / "hecho por IA"**: nada de cards grises planas idénticas, sombras duras, azul Bootstrap ni espaciados a ojo. Rechaza la **saturación**: el degradado verde→cian es un acento de marca (logo, momento WOW), jamás un fondo omnipresente. Y rechaza lo **frío e impersonal**: los neutros llevan una pizca de verde/calidez, no gris azulado de oficina.

Está pensado para el **pulgar en una obra y a pleno sol**: una columna, targets generosos, lo importante arriba, contraste alto. Densidad media-baja: preferimos una pantalla que respira a una llena de datos.

**Key Characteristics:**
- Claridad de fintech: una acción principal, jerarquía tipográfica fuerte.
- Verde de marca contenido (acento, no fondo).
- Neutros cálidos, superficies blancas, luz.
- Sombras suaves y estratificadas (profundidad sutil, nunca dura).
- Mobile-first real, accesible (AA), legible a pleno sol.

## 2. Colors

Una paleta luminosa anclada en un verde de confianza, sobre neutros cálidos casi imperceptibles.

### Primary
- **Verde Confianza** (#16a34a): color de acción — botones primarios, enlaces, foco, acentos de estado positivo. Sobre blanco con texto blanco para CTAs. Es el único color que "manda".
- **Verde Vivo** (#22c55e): solo para el degradado de marca (logo, momentos de celebración) y micro-acentos. No es color de texto ni de fondo de página.
- **Verde Tinta** (#052e16): texto sobre superficies verde claro y sobre el degradado de marca.

### Secondary
- **Verde Tinte** (#ecfdf5): fondos de realce suaves (badges positivos, banners de éxito, hover de acento).

### Neutral
- **Tinta** (#0f1c17): titulares y cifras importantes. Casi negro con una gota de verde — cálido, nunca el negro puro ni el slate azulado.
- **Cuerpo** (#3f4a45): texto de párrafo. Cumple ≥4.5:1 sobre blanco y sobre el fondo cálido.
- **Apagado** (#6b756f): metadatos, ayudas, placeholders (en superficies blancas mantiene 4.5:1).
- **Fondo** (#f6f7f5): lienzo de la app — blanco cálido, no gris frío.
- **Superficie** (#ffffff): cards, inputs, modales.
- **Borde** (#e7e9e5): divisores y contornos de 1px. Cálido y discreto.

### Semantic
- **Peligro** (#dc2626) · **Aviso** (#b45309, ámbar para "pendiente de aprobación") · **Info** (#2563eb, badges de conteo).

### Named Rules
**La Regla de Una Sola Voz.** El verde de marca ocupa ≤10% de cualquier pantalla. Su escasez es lo que lo hace premium: si todo es verde, nada destaca. Una pantalla = un botón verde primario.

> **SCRUM-368 (5-ago-2026) — esta regla se incumplía en 35 sitios**, y por eso existe **Primary
> (small)** arriba. Había pantallas con un botón primario grande **y** varios pequeños, todos en
> Verde Confianza: varias voces y ninguna mandando. Sacar la variante pequeña del verde de marca
> **reduce las voces por pantalla**, que es lo que esta regla pide. La enmienda no rebaja el
> documento para que cuadre con el código: mueve el código hacia lo que el documento ya exigía en
> esta línea. Medido y contado en `docs/master/SCRUM-368.md`.

**La Regla del Neutro Cálido.** Prohibido el gris azulado de oficina como fondo. Los neutros tienden a verde/tierra. Si un gris se ve "de hospital", está mal.

## 3. Typography

**Display & Body Font:** Inter (con system-ui, -apple-system, sans-serif de fallback).
**Character:** Una sola familia, humanista y neutra, que va de cifras potentes a cuerpo legible sin cambiar de voz. Inter con `font-feature-settings: "cv11","ss01"` para cifras y minúsculas más nítidas; titulares con tracking negativo para densidad de marca.

### Hierarchy
- **Display** (800, clamp(1.9rem→2.75rem), 1.08, -0.02em): héroes de landing, números grandes de cobro.
- **Headline** (700, 1.25rem, 1.2, -0.01em): títulos de sección y de card.
- **Title** (600, 1rem, 1.35): subtítulos, nombres en listas.
- **Body** (400, 0.9375rem/15px, 1.55): párrafos y celdas. Línea máx. 65–75ch.
- **Label** (600, 0.75rem, 0.04em, MAYÚSCULAS): etiquetas de KPI, encabezados de tabla, secciones del sidebar.

### Named Rules
**La Regla del Importe.** Las cifras de dinero siempre en Tinta (#0f1c17), peso ≥700, tabular. El dinero nunca se pinta en gris apagado.

## 4. Elevation

Sistema **estratificado pero suave**: las superficies descansan planas con un borde de 1px cálido; la sombra aparece como respuesta a estado (hover, modal, dropdown) o para separar lo flotante. Nunca sombras duras de alto contraste — eso "huele a 2014".

### Shadow Vocabulary
- **Reposo** (`box-shadow: 0 1px 2px rgba(16,24,40,.04)`): cards en estado normal, casi imperceptible; el borde hace el trabajo.
- **Elevado** (`box-shadow: 0 4px 12px -2px rgba(16,24,40,.08), 0 2px 6px -2px rgba(16,24,40,.05)`): hover de cards interactivas, KPIs, acciones rápidas.
- **Flotante** (`box-shadow: 0 18px 40px -12px rgba(16,24,40,.18)`): modales, dropdowns, popovers.
- **Foco** (`box-shadow: 0 0 0 3px rgba(34,197,94,.30)`): anillo de foco accesible en inputs y botones.

### Named Rules
**La Regla Plano-por-Defecto.** Las superficies son planas en reposo (borde 1px + sombra Reposo). La sombra Elevado solo aparece al hover. Si una card "levita" sin que la toques, la sombra es demasiado.

## 5. Components

### Buttons
- **Shape:** pastilla (radius full, 9999px). Altura cómoda al pulgar: **≥44px en móvil** (el
  escritorio se queda en 36px a propósito — con ratón cumple, y subirlo sería un cambio de aspecto
  que nadie ha pedido).
  **Única excepción, y es deliberada: `btn-sm`, que se queda en 30px también en móvil.** Un botón
  pequeño que subiera a 44 dejaría de ser pequeño. Y la exención se escribe en el CSS como
  `:not(.btn-sm)` por una razón medida, no por gusto: sin ella un `btn-primary btn-sm` **suelto**
  saltaría a 44 mientras su gemelo `btn btn-primary btn-sm` se queda en 30 — `.btn.btn-sm` es
  (0,2,0) y gana, `.btn-sm` a secas es (0,1,0) y pierde por orden. Dos botones idénticos con
  alturas distintas según cómo se escribiera su clase.
  **La frontera que hace aceptable la excepción:** una acción **primaria de pantalla nunca usa la
  variante pequeña**, así que ningún target de 30px es la acción que el profesional necesita pulsar
  (SCRUM-412). Sin esa frontera, la excepción sería un agujero.
  ⚠️ Esta lista de exenciones **está atada al CSS**: `tests/scrum352-target-tactil-variantes` compara
  lo escrito aquí con los `:not(...)` de la regla de móvil y **cae si divergen**. Una excepción
  documentada que no está atada al código vuelve a divergir en un mes.
- **Primary:** fondo Verde Confianza (#16a34a), texto blanco, peso 700, padding 12px 20px. Hover #15803d + leve `translateY(-1px)`.
- **Primary (small):** fondo Verde Tinte Tinta (`{colors.brand-tint-ink}`), texto blanco. **La variante pequeña del botón primario no usa el Verde Confianza.** Dos motivos, y el segundo pesa más que el primero: ① con texto de 12,5px el blanco sobre Verde Confianza da 3,30:1 y no llega a AA, y a un botón pequeño no se le puede poner la letra de 18,66px que salva al grande sin dejar de ser pequeño (este token da **5,48:1**); ② el pequeño y el grande en el mismo verde **compiten**, y eso incumple la Regla de Una Sola Voz de más abajo — con el tono oscuro aparece una escalera (relleno oscuro › contorno › texto plano) y el primario grande manda sin discusión.
- **Secondary:** superficie blanca, texto Tinta, borde 1px Borde. Hover fondo Fondo (#f6f7f5).
- **Ghost:** sin fondo ni borde; texto Apagado→Tinta al hover. Para acciones terciarias.
- **Danger:** fondo Peligro (#dc2626), texto blanco. Solo acciones destructivas.
- **Focus:** anillo Foco visible siempre (`:focus-visible`).

### Cards / Containers
- **Corner Style:** 16px (lg) para cards de contenido; 12px (md) para piezas internas.
- **Background:** Superficie (#fff).
- **Shadow Strategy:** Reposo por defecto, Elevado al hover si es interactiva (ver Elevation).
- **Border:** 1px Borde (#e7e9e5) — el borde, no la sombra, define la card en reposo.
- **Internal Padding:** 20px (lg) en bloques; las tablas van edge-to-edge dentro de la card.

### Inputs / Fields
- **Style:** fondo blanco, borde 1px Borde, radius 12px (md), padding 11px 13px, texto Tinta.
- **Focus:** borde Verde Confianza + anillo Foco. Sin glow difuso.
- **Error:** borde Peligro + texto de ayuda en Peligro.
- **Label:** estilo Label (12px, 600) en Apagado encima del campo.

### Status pills
- **Aceptado:** texto/borde Verde Confianza sobre Verde Tinte.
- **Pendiente de aprobación:** ámbar (#b45309) sobre #fff7ed con borde.
- **Rechazado:** Peligro sobre #fef2f2. **Borrador:** Apagado sobre Fondo.
- Forma pastilla, 11–12px, peso 700, MAYÚSCULAS, tracking 0.02em.

### Navigation (sidebar)
- Fondo Tinta muy oscuro, texto blanco a baja opacidad; item activo con realce verde sutil y barra/acento. Badges de conteo (info/aviso) alineados a la derecha. En móvil: off-canvas con overlay.

### Signature: KPI / cifra de cobro
- Card con Label arriba (MAYÚSCULAS, Apagado) y cifra Display (Tinta, 800, tabular) debajo. Tendencia con flecha ▲▼ en Positivo/Peligro. Es el corazón del Home: debe leerse de un vistazo.

### Progress / barra de avance
- Componente compartido (`.progress` > `.progress-fill`) para **% cobrado** de un Trabajo y **% de uso** (plan/cuota). Track: Neutro claro (`--neutral-100`), pastilla (`--r-full`), alto ~8 px. Fill: **Verde Confianza** (`--green-600`) para avance/completo; **ámbar** (`--amber-500`) para estado parcial (o cerca de un límite en barras de uso). El ancho es DATO → único valor inline (`width:X%`); el resto son tokens. Motion sobria `width .2s`, anulada con `prefers-reduced-motion`. Accesible: `role="progressbar"` + `aria-valuenow/min/max`. Acompañar SIEMPRE de la cifra/porcentaje en texto (el color no es el único canal). El % cobrado se empareja con el status pill de cobro (Pagado/Parcial/Pendiente). Helper JS compartido **`progressBar(pct, estado, {cobrado, aceptado, currency})`** (`api.js`, SCRUM-12) que devuelve el bloque (label "Cobrado X de Y · %" + barra); úsalo desde las vistas en vez de duplicar el markup.

### Distintivo ✦ de procedencia
- Componente compartido (`public/dashboard/js/distintivoIA.js`, SCRUM-1927) que marca lo que **propuso la IA** para que la persona lo revise: `distintivoIA.procedencia(origen)` devuelve el chip **solo** si `origen === 'ia'`; con cualquier otro, nada. Ninguna vista escribe su marcado a mano.
- Pastilla (`--r-full`) baja, 12px peso 600: fondo Verde Tinte (`--brand-tint`), texto y filete en su tinta (`--brand-tint-ink`, 5,21:1). Nunca relleno de marca: una sugerencia no habla más alto que la decisión de la persona. Foco con el anillo Foco (`--ring`).
- No depende del color ni del glifo: el ✦ va con `aria-hidden` junto a la palabra visible, y el chip lleva `role="img"` y su `aria-label` firmado. Tooltip en Tinta (`--ink`) sobre Elevado (`--shadow-md`) al pasar el ratón **y** con el foco del teclado; Escape lo cierra; `prefers-reduced-motion` sin transición.
- Solo en el panel interno: **jamás** en un documento que sale del negocio (PDF, presupuesto del cliente, factura, WhatsApp) ni junto a nada fiscal. Si la persona edita o elige lo sugerido, el chip se va.

## Webs públicas (`/` y `/consultoria/`)

- **Titulares:** Archivo, peso 800, ancho 87,5 %, espaciado −0.01em (`public/webs-publicas.css`). Fuente propia en
  `public/fonts/archivo-latin.woff2`, licencia OFL al lado. Solo en `h1`/`h2`, los `h3` de tarjeta y el nombre en grande.
  El cuerpo sigue en Inter. **En el panel y en los documentos, Archivo no se usa.**
- **Rótulos:** Inter, sin mayúsculas forzadas ni monoespaciada, salvo el recibo.
- **Verde:** el de YaQu, `#22c55e`, y `#16a34a` para lo secundario. Sin turquesa y sin verde neón.
- **Hologramas:** puntos en verde de YaQu, sin resplandor, sin destello y sin pulso. Lienzo al 78 %. Cada uno tiene su
  sitio: al lado del titular en ordenador, encima en móvil. Nunca detrás de un texto que se está leyendo.
- **Entrada de la consultoría:** negro, y el cerebro se completa en el centro en 5,2 s; al abrirse la página se desliza a
  su sitio en 0,9 s. Mismo brillo que en la página. Se salta con el botón o con Escape. No sale con
  `prefers-reduced-motion`, sin WebGL ni al llegar con un ancla. Tope de 9 s: la página nunca se queda tapada.
- **Quién lo decidió:** SCRUM-2149, GO del fundador del 23-dic-2026.

**Dos excepciones**

- «Motion ≤ 200 ms»: vale para el panel. La entrada y los hologramas de las webs públicas quedan fuera.
- El logo pequeño conserva el turquesa en la «Q»: es el logo, no un color de la página.

## 6. Do's and Don'ts

### Do:
- **Do** usar un solo botón Verde Confianza por pantalla (Regla de Una Sola Voz).
- **Do** pintar todo importe en Tinta (#0f1c17), peso ≥700 (Regla del Importe).
- **Do** definir cards con borde 1px cálido + sombra Reposo; elevar solo al hover.
- **Do** verificar contraste ≥4.5:1 (cuerpo) y ≥3:1 (texto grande); placeholders también a 4.5:1.
- **Do** targets ≥44px, foco visible, y respetar `prefers-reduced-motion`.
- **Do** mobile-first: una columna, CTA accesible al pulgar, lo importante arriba.

### Don't:
- **Don't** look de plantilla genérica / Bootstrap / "hecho por IA": cards grises planas idénticas, azul Bootstrap, sombras duras, espaciado a ojo.
- **Don't** saturar: nada de degradados llamativos por todas partes ni varios acentos compitiendo. El verde→cian es un acento puntual, no un fondo.
- **Don't** gris azulado de oficina como fondo (Regla del Neutro Cálido); nada de modo oscuro como base.
  - **Excepción, solo la portada pública (`public/index.html`, SCRUM-2048):** va en oscuro. Decisión del fundador (13-dic-2026, 14:15:40Z, tarjeta `portada-decisiones`): oscuro SOLO en la portada, si pasa AA. La firma el orquestador por delegación, con la auditoría delante: 468 medidas de texto y 52 anillos de foco, 0 por debajo (peor cuerpo 4,67 · grande 3,30 · foco 4,67). Sus tokens de noche viven en `public/landing.css` y no salen de ahí. El panel, los documentos y las demás páginas siguen en claro. Si cambia un color de la portada, se repite `docs/master/evidencias/SCRUM-2048/auditar-contraste.mjs`.
- **Don't** que parezca un juguete: maneja dinero, cero infantilismo.
- **Don't** pintar dinero ni datos clave en gris claro "por elegancia": es el motivo nº1 de que un diseño se lea mal.
- **Don't** sombras de alto contraste tipo 2014; usar las suaves y estratificadas de Elevation.
