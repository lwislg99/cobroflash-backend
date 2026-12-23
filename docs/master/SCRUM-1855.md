# SCRUM-1855 · «📲 Confirmar Bizum recibido» solo con Bizum manual encendido (ficha del trabajo)

## 23-dic-2026 · S2 · la ficha del trabajo mira el mismo interruptor que la de factura

**Medido contra:** `origin/main` = `b2faabfb500dbc2746e94b8d6c10d58477a32fc6` · 2026-12-23T04:40:34Z
A9: sin fallo que generalice — el guard que se habría quedado ciego se corrió antes de empujar.
Mutaciones: catálogo → `tests/scrum1840-bizum-solo-con-cobro-pendiente.test.mjs`
**Skill UI:** cargada · cero textos, clases y `style=` nuevos: solo se estrecha la condición de un botón que ya existía.

Encargo del orquestador (23-dic-2026), hallazgo de SCRUM-1840. [Escrito por la sesión, no por Luis.] Toca un botón de
COBRO: el PR va en BORRADOR y lo sube el orquestador con el fundador.

**El defecto.** `jobDetailView.js` pintaba el botón sin mirar `window.appBizumManualEnabled`. Con
`BIZUM_MANUAL_ENABLED` apagado, su segundo toque acaba en 409 `bizum_disabled`. La ficha de factura ya lo miraba (SCRUM-402).

**Qué entra.**
- `public/dashboard/js/jobDetailView.js`: a la condición se le suma `&& window.appBizumManualEnabled`. Sin servir, cae CERRADO.
- `tests/scrum1840-bizum-solo-con-cobro-pendiente.test.mjs`: dos casos nuevos y dos mutaciones más. Los casos de 1840
  corren ahora con la bandera ENCENDIDA; apagada, sus negativos pasarían sin mirar el cobro.
- `scripts/guard-objetivo-tactil.mjs` y `scripts/_pagina-panel.mjs`: la fixture de la ficha declara la bandera encendida
  (parámetro nuevo `globales`, vacío por defecto). Sin ella el guard salía CIEGO (salida 2: no medía el botón). Lo que
  el guard exige no cambia (regla 41): `conocidos`, `distintosEsperados: 0` y las sondas, iguales.
- `scripts/capturas-1840-bizum-oculto.mjs`: enciende la bandera, o su control positivo no vería el botón.

**Rojo primero:** sin el cambio, 5 tests · 4 pass · 1 fail (el de la bandera apagada). Con el cambio, 5/5.
**Mutaciones:** 4 de 4 caen, cada una en el caso que declara.
**`guard:objetivo-tactil`:** con el cambio y la fixture vieja, 2 ciegos; con la nueva, 0 hallazgos y 0 ciegos.

| aceptación | dónde se ve |
|---|---|
| con el flag en false el botón NO está | el test, caso SCRUM-1855 🔴; `docs/master/evidencias/SCRUM-1855/bizum-manual-apagado-despues-390.png` y `-1280.png` |
| con true y el cobro pendiente sigue (control positivo) | el test, CONTROL POSITIVO; `bizum-manual-encendido-despues-390.png` y `-1280.png`, misma caja que antes |
| cero texto nuevo | el diff de `jobDetailView.js`: una condición y un comentario |
| mutación al catálogo | `MUTACIONES_QUE_ME_TUMBAN` del test |
| visto en yaqu.app | NO HECHO → tras el merge. El botón no se pulsa en yaqu.app: es dinero |

Capturas: `node docs/master/evidencias/SCRUM-1855/capturas-1855.mjs` (8 de 8, salida 0; ANTES el botón se ve en las cuatro).
