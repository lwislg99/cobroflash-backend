# SCRUM-2197 — «Para hoy» del Inicio se pulsa y abre Trabajos con los de hoy

**Puesto:** S2 · **Rama:** `scrum-2197-para-hoy-se-pulsa` · 26-dic-2026
**Medido contra:** `origin/main` = `75c7fb35c26326e65d0f9e2bba8e5bfcf667988c` · 2026-12-26T19:49:04Z
**Skill UI:** cargada · yaqu-premium-ui, antes de tocar `public/`. Solo tokens de `tokens.css`; 0 `style=` nuevos; ningún texto nuevo.
A9: comprobación → `tests/scrum2197-para-hoy-se-pulsa.test.mjs`
Mutaciones: catálogo → `tests/scrum2197-para-hoy-se-pulsa.test.mjs`

Lo pidió el fundador en su panel el 26-dic-2026 (18:11Z). Entra en su permiso ampliado: cambio de programa con pruebas en verde.

| Aceptación | Cómo queda | Dónde se ve |
|---|---|---|
| Con más de 200 trabajos, los de hoy salen | la lista traía 200 empezando por los más antiguos; llena, ahora añade los de alrededor de ahora | casos ① y ② |
| Pulsar «Para hoy» abre Trabajos con el filtro puesto, a la vista y que se quita | la caja es un botón; en Trabajos sale «Para hoy ✕» en la barra de filtros | ③, ④ y capturas |
| El número y las filas coinciden, también para el operario | la misma función (`esParaHoy`) cuenta y filtra, con el día del negocio | ③ (dos roles), ⑤ y ⑥ |
| 44 px y teclado | botón de 366×119 a 390 px; filtro de 44; tabulador e Intro | `docs/master/evidencias/SCRUM-2197/banco-para-hoy.mjs`, 36 de 36 |

## Decisiones

- **Qué es «hoy» se decide en un solo sitio**, la pantalla. El servidor manda de más (25 h antes y después, que contiene el día entero en
  cualquier zona) y no vuelve a preguntar si los de hoy ya venían. La segunda lectura lleva el mismo filtro de negocio, rol y archivados.
- **La zona es la del negocio** (`zonaDelNegocio` en `GET /admin/me`): la guardada; sin ella, Madrid si es de España. Si no hay ninguna,
  la hora de quien mira, como antes. Vale también para «Cita pasada» y para el orden de la lista.
- **Llegar desde Inicio suelta los filtros anteriores** (cobro, técnico y pestaña): si no, saldrían menos trabajos que los que dice Inicio.
- **Quitar el filtro** devuelve «Por hacer», la pestaña de entrada, y deja el foco en ella.
- **Con 0 trabajos para hoy** se abre Trabajos sin filtro, no una lista vacía.
- El texto del filtro, «Para hoy», es el ya firmado de la cifra (SCRUM-917, comentario 15881).

## Lo que queda fuera

- Con más de 200 trabajos, los de **pasado mañana en adelante** pueden seguir sin salir en la lista: el tope de 200 no se ha tocado.
- La fecha escrita en cada fila sigue en la hora de quien mira: solo se nota si mira desde otra zona.

Capturas: `docs/capturas/scrum-2197/` (390 y 1280 px, jefe y operario).
