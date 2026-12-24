# SCRUM-2081 · con CLABE y sin IBAN, un negocio de México sí puede cobrar por transferencia (punto 1)

**Medido contra:** `origin/main` = `388dd0a093c306f25aab0d0c61f69f0e28960b99` · 2026-12-24T04:14:58Z

A9: comprobación → `tests/scrum2081-clabe-cuenta-como-transferencia.test.mjs`
Mutaciones: catálogo → tests/scrum2081-clabe-cuenta-como-transferencia.test.mjs

**Qué pasaba.** `viasDeCobro` miraba solo el IBAN: a un negocio mexicano con CLABE el panel le decía que no tenía
transferencia, mientras la página de pago de su cliente sí la ofrecía.

**El cambio.** `viasDeCobro` pregunta a `transferenciaDisponible` (SCRUM-910), la misma función que ya usa la página de
pago, y `GET /admin/merchant` le pasa el país y la CLABE. La CLABE solo vale en México; el IBAN, en cualquiera.

**Fuera de este tramo.** El punto 2 del ticket (la tarjeta de la cuenta de demostración) espera decisión.

**No comprobado.** yaqu.app, que se mira cuando esté servido.

**Lo que salió mal.** La rama subió sin esta hoja y `scrum854` la paró en GitHub (#3940). Se escribe la hoja; la prueba no se toca.
