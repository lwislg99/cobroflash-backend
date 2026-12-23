# SCRUM-1754 · S4 · Desde la casilla vacía, lo que no es un número también se dice

**Medido contra:** `origin/main` = `1679e1d7add815ad196e114f395f147b54bb6505` · 2026-12-23T13:54:35Z (hora de GitHub).

A9: sin fallo que generalice — la idea se probó en Chromium antes de escribir el arreglo, y salió a la primera.

**Skill UI:** cargada

**El defecto, hoy.** En el parte, con «Desplazamientos» vacía, teclear «1e» o «-» y salir no avisaba de nada. La casilla se quedaba enseñando «1e» sin haberse guardado. El navegador no dispara `change` porque para él el valor sigue vacío.

**Qué entra.** Las casillas numéricas miran también al salir. Si lo escrito no es un número, sale el aviso que ya estaba firmado (SCRUM-1491/1492) y la casilla se limpia. Vale también para «Kilómetros». Ningún texto nuevo.

**Qué no cambia.** Con un dato guardado, un solo aviso y el dato sigue. Un valor bueno se guarda una vez, como antes. Las horas a medias siguen sin aviso: no hay texto firmado para ellas.

**Medido en Chromium** con una casilla de prueba y el mismo código: 8 casos con y sin el arreglo (vacía, con «3», «1e», «-», «2», «1,5», y una hora). Solo cambian «vacía + 1e» y «vacía + -». No medido en un móvil real.

Mutaciones: catálogo → tests/scrum1754-casilla-vacia-lo-dice.test.mjs

| aceptación (literal) | dónde se ve |
|---|---|
| desde casilla vacía, una entrada no numérica al salir deja el estado claro (aviso existente o casilla limpia) | `tests/scrum1754-casilla-vacia-lo-dice.test.mjs`, caso 1: las dos cosas |
| con dato guardado, sin cambios (control) | el mismo test, caso 2 |
| test que reproduzca el caso «» → entrada inválida → blur | el mismo test, caso 1 |
