# SCRUM-1653 — La llave pública de un presupuesto no nace al abrir su ficha

**Puesto:** S2 · **Rama:** `scrum-1653-la-llave-no-nace-al-mirar` · 24-dic-2026
**Medido contra:** `origin/main` = `b54b2bb58b5876bff12a54cbf1e0773157fc724f` · 2026-12-24T03:03:09Z
A9: sin fallo que generalice — el diagnóstico (SCRUM-1653 c.24561) ya decía qué piezas había que tocar, y no salió otra.
Mutaciones: catálogo → `tests/scrum1653-la-llave-no-nace-al-mirar.test.mjs`

**Skill UI:** cargada

**Qué pasaba.** Abrir la ficha de un presupuesto en el panel le creaba su llave pública, que es permanente, aunque fuera un
borrador que nadie había enviado.

**Qué cambia.**

- La ficha devuelve la llave que haya, o `null`. Leer no escribe.
- Ruta nueva, `POST /admin/quotes/:id/enlace`: crea la llave si falta y la devuelve. Lleva la misma puerta que la ficha y
  filtra por comercio en su propia consulta, porque a un admin esa puerta le dice que sí sin mirar de quién es el presupuesto.
- La pantalla la pide cuando un envío por WhatsApp ha fallado y no había llave, y pinta la barra de siempre. No la pide al
  pulsar «Copiar enlace», porque Safari solo deja copiar pegado al toque.

**Qué no cambia.** Ni un texto. Las llaves ya creadas siguen siendo las mismas. WhatsApp, correo, recordatorio, portal y bot
siguen creando la suya si falta.

**Quién puede pedirla.** También el operario: fila en `TECNICO_ALLOWED` junto a send-email, decidida por el orquestador el
24-dic-2026. Ya recibía esa llave en la ficha y la ruta le contesta 404 en lo que no es suyo, así que no gana ningún acceso.

**Límite, aceptado por el orquestador.** Sin red y sin llave previa no hay enlace: la barra sale con el correo y el
reintento, y sin «Copiar enlace».

| Aceptación | Dónde se ve |
|---|---|
| Abrir la ficha de un borrador no escribe nada | primer caso ① del test (en rojo contra `main`) |
| Las llaves ya creadas no se tocan | segundo caso ① |
| Otro comercio recibe 404 | caso ② del 404, con llave y sin ella |
| Un operario recibe 404 en uno de su comercio que no es suyo, y la llave en el suyo | casos ② del operario |
| «Copiar enlace» sale y copia un enlace bueno cuando falla el envío | caso ③, con las tres formas de fallar |
| Nunca se copia «…/pay/quote/null» | último caso ③ |

# SCRUM-1653b — Pendiente de aprobar, no hay enlace para nadie

**Medido contra:** `origin/main` = `1645031220352c18d632d13c7b314213939e3cf3` · 2026-12-24T03:54:54Z (hora de GitHub).

A9: sin fallo que generalice — la regla no estaba escrita y se preguntó antes de construir.

Mutaciones: catálogo → `tests/scrum1653-la-llave-no-nace-al-mirar.test.mjs`

**Skill UI:** cargada

**La regla.** Decidida por el orquestador el 24-dic-2026 con la delegación del fundador: mientras un presupuesto está
pendiente de aprobar no hay enlace, ni para el operario ni para el jefe. Se aprueba y ya se puede copiar. Es lo que ya
hacían WhatsApp y correo.

**Qué cambia.** `POST /admin/quotes/:id/enlace` contesta 409 `pending_approval`, y la ficha da `payToken: null` mientras esté
pendiente. La llave no se borra: al aprobarlo vuelve a salir la misma. Ni un texto.

**Quién lee esa llave.** Buscado en `public/` y `src/`: solo `showWaFallback`, la barra de la propia ficha. PDF, vista previa,
portal, reenvíos y recordatorios no pasan por ahí.

**Límite.** Cierra el panel. Si un enlace ya se hubiera mandado antes, la página del cliente sigue abriéndolo.

| aceptación | dónde se ve |
|---|---|
| Pendiente: 409 al jefe y al operario | caso «pendiente de aprobar» del test |
| Aprobado: 200 a los dos | caso «aprobado (vuelve a borrador)» |
| El enlace ya enviado de uno normal no cambia | el mismo caso |
| Al aprobar, la ficha lo ofrece sin recargar a mano | caso «el jefe aprueba en la ficha» |
| Visto en yaqu.app | NO HECHO → S3, al servirse |
