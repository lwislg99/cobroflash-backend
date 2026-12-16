# SCRUM-2025 · «Formas de pago que verá el cliente» sólo enseña las que el negocio puede cobrar

**Medido contra:** `origin/main` = `7a74d999e8ac3ed3e14df7bce1c5aa204700286b` · 2026-12-16T16:42:16Z (cabecera `Date:` de GitHub)
A9: comprobación → `tests/scrum2025-formas-de-pago-solo-las-configuradas.test.mjs`

**Skill UI:** cargada (`yaqu-premium-ui`, antes del primer cambio en `public/`).

Sesión 2 (relevo), encargo del orquestador del 16-dic-2026. Arranca de la medición de jv-j2gu (J2) en
SCRUM-2025 c.23622, devuelta a S2 en c.23623 (el fichero es de S2: `dos-equipos.md:163`).

## Quién dice sí

Orquestador, firma delegada, 16-dic-2026, respuesta a las preguntas de c.23622:

- La excepción de carril para J2 no aplica: el ticket es de S2.
- Bizum se rige por `viasDeCobro.bizum`, el criterio del servidor (SCRUM-519). Si dice `true`, queda marcada.
- Tarjeta sin Connect (`viasDeCobro.tarjeta` false): se QUITA la casilla, sin texto nuevo (A10).
- Sin Tarjeta se oculta también la nota del 0,9 %. No cambia ningún texto.
- Transferencia, por `viasDeCobro.transferencia`; el bloque de `quotesView.js` deja de poner estilos en línea.

## Qué hace

| caso (`viasDeCobro`) | antes | después |
|---|---|---|
| el del ticket (`tarjeta:false, bizum:true, transferencia:false`) | ☑ Tarjeta ☑ Bizum ☐ Transferencia «(añade tu IBAN…)» + nota 0,9 % | ☑ Bizum ☐ Transferencia «(añade tu IBAN…)»; sin Tarjeta y sin la nota del 0,9 % |
| todo configurado | las tres marcadas + nota | igual |
| sin `viasDeCobro` (perfil reducido del técnico) | las tres; transferencia desactivada sólo si `iban` viene vacío sin CLABE | igual |
| `bizum: false` o `null` | ☑ Bizum | sin Bizum (ver «Decisión propia» abajo) |

- La regla vive en una pieza pura nueva, `public/dashboard/js/formasDePagoDisponibles.js`
  (`casillasPara(merchant)` y `paraElEnvio(marcadas, casillas)`), que la suite ejecuta sin navegador.
  Patrón `formaDePagoPorDefecto.js`. Cableada en `dashboard/index.html` (antes de `quotesView.js`),
  en el shell de `public/sw.js` y en `SCRIPTS_DEL_DASHBOARD` / `DEPENDENCIAS_DE_CARGA` del banco.
- `selectedPayMethods()` pasa por `paraElEnvio`: nunca manda una vía no disponible, y con alguna quitada
  manda la LISTA en vez de `undefined` («sin límite»), para que la tarjeta no se cuele por ahí. Nunca la
  lista vacía (el esquema pide `.min(1)`).
- El bloque «métodos HONESTOS» de `loadInitialData` (antes `:5677-5695`) ahora llama a la pieza; la
  etiqueta desactivada lleva la clase `.pay-methods-off` (atenuado de la casa para lo desactivado,
  `opacity: .5` como `.btn:disabled`) en vez de `style.opacity = '.55'` en línea.
- **Textos:** ninguno nuevo. Los dos de la transferencia («Añade tu IBAN en Configuración para ofrecer
  transferencia» y «(añade tu IBAN en Configuración)») son los mismos literales, movidos de sitio.

## Decisión propia, para que el orquestador la vea

**Bizum `false`/`null` → se quita**, igual que la Tarjeta. El encargo sólo decidió el caso `true`. Lo
apliqué por la misma A10 que firmó para la Tarjeta: no hay literal firmado para el editor (c.23622 ④), y
`null` (teléfono ilegible) cae del lado seguro como en el servidor. Si se prefiere otra cosa, es una línea
en `casillasPara`.

## Lo que NO cambia y conviene saber

- **Merchant demo (id=1, regla 8):** la página de pago ofrece tarjeta con `cardChargeMode = demo_platform`,
  pero `viasDeCobro.tarjeta` sólo es `true` con Connect activo. En el editor del demo la casilla de Tarjeta
  se quita. No toco `src/` (prohibido en el encargo); si el demo debe enseñarla, lo decide el servidor.
- **CLABE (MX):** `viasDeCobro.transferencia` mira sólo el IBAN. Un merchant con CLABE y sin IBAN tendría
  ahora la transferencia desactivada en el editor (antes no). España-first; criterio del servidor.

## Medido

- Rojo antes de tocar `quotesView.js`: `docs/master/evidencias/SCRUM-2025/rojo-antes-de-quotesView.txt`
  (6/6 rojos; el del banco, «sin Connect la fila tiene 3 casillas», con su control positivo en verde).
