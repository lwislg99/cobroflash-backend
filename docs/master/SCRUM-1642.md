# SCRUM-1642 · el guard de conformidad deja de tragarse «Preparado para VERI*FACTU» (S3, 23-dic-2026)

**Medido contra:** `origin/main` = `b2faabfb500dbc2746e94b8d6c10d58477a32fc6` · 2026-12-23T04:44:30Z
A9: comprobación → `tests/scrum1642-guard-afirma-estado-de-yaqu.test.mjs`

**El fallo.** `scripts/_guard-conformidad-landing.mjs` (SCRUM-400) sólo conocía palabras de trámite: certificado,
conforme, cumple, adaptado… «Preparado para VERI*FACTU. Se activa con un interruptor» afirma lo mismo sin usar ninguna,
y pasaba en verde.

**Arreglo.** Una familia más en ese guard: «preparado para», «listo para», «compatible con» / «compatibilidad con» y «se
activa con», en singular y plural. Cae sólo si hay un término fiscal **en la misma frase**. «Se activa con…» al empezar
una frase mira además la de delante, para que partir la afirmación en dos no baste para colarla. Nada de lo que ya
paraba deja de pararse.

## Aceptación

| aceptación | dónde se ve |
|---|---|
| 1 · Rojo primero con la frase | `tests/scrum1642-guard-afirma-estado-de-yaqu.test.mjs` ①. Con el guard de `main`: 12 de 17 casos en rojo |
| 2 · La familia, una por una | el mismo test, ②: 9 formas, cada una con su frase y sólo por este motivo |
| 3 · Los 2 controles de hoy siguen cayendo | ③, con su motivo de siempre; y los 12 de `tests/scrum400-conformidad-landing.test.mjs`, sin tocar |
| 4 · Control del falso positivo | ④ (nombrar VeriFactu sin afirmar nada nuestro) y ⑤ («listos para reutilizar»). **H2: ver abajo** |
| 5 · Las tres latentes, declaradas | abajo; no se activa ni se quita nada |

Las 4 mutaciones declaradas caen donde dicen; la segunda es justo «prohibir la palabra».

**⚠️ El ticket daba por hecho que el guion H2 pasa este guard, y no pasa.** Medido antes de tocar nada: SCRUM-400 ya lo
paraba con 3 hallazgos (se declara «fabricante» y nombra la declaración responsable). Hacerlo pasar sería aflojar el
guard, así que no se hace. Lo que sujeta el test es que la familia nueva **no le añade ninguno**. Donde H2 sí pasa es en
el gemelo, `scripts/_guard-afirmacion-fiscal.mjs` (SCRUM-537), y sigue pasando.

**¿Había alguna frase así ya publicada? No.** El guard sale en verde sobre las 4 páginas que mira. Aparte, un barrido de
los 569 ficheros `.html`, `.js`, `.ts`, `.json` y `.webmanifest` de `public/` y `src/` encontró 48 menciones de la
familia y ninguna con un término fiscal a menos de 160 caracteres.

## Las tres latentes de la portada

| latente | hoy |
|---|---|
| «no cobra» en el título de la comparativa | ya no está: la quitó SCRUM-2060 |
| la fila `cobro-pendiente` | ya no está: la quitó SCRUM-2060 |
| 5 de los 6 gremios prometen el cobro | **sigue**, oculta: `public/index.html:556` (`#gremios`, `hidden`), tarjetas de las líneas 560, 561, 562, 564 y 565 |

Quien quite ese `hidden` publica cinco promesas de cobro: antes hay que mirar la regla 24 y firmar los textos
(la sección lleva `data-microcopy="PENDIENTE_FUNDADOR"`).

## Lo que este guard sigue sin ver

- **El gemelo de SCRUM-537 deja pasar «Preparado para VeriFactu…», y no se toca.** Tiene un control que lo exige, con la
  frase que decidió el fundador el 20-ago-2026 (SCRUM-328). Consecuencia: el día que
  `docs/legal/DECLARACION_RESPONSABLE.md` esté emitida, el guard de SCRUM-400 se aparta, como está diseñado, y esa
  familia pasará por los dos **aunque el envío a la AEAT siga sin existir**. Cambiarlo es decisión del fundador.
  **→ Resuelto el 23-dic-2026 (SCRUM-2148):** el fundador retiró la excepción hasta que el envío funcione, justo por
  esa consecuencia. El gemelo lleva ya esta familia (la D) y la para con declaración o sin ella.
- Una afirmación partida en dos líneas del fuente, o escrita en un atributo (`<meta content>`, `alt`), no la ve ninguna
  familia de este guard. Ya era así antes de este ticket.
- Mira 4 páginas públicas. Ni el panel, ni los correos, ni los PDF.
