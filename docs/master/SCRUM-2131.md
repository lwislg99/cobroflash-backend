# SCRUM-2131 · la línea «A9:» admite a los puestos que existen, no a los de una lista copiada

**Medido contra:** `origin/main` = `b2faabfb500dbc2746e94b8d6c10d58477a32fc6` · 2026-12-23T04:33:00Z

A9: comprobación → `tests/scrum1294-a9-leccion-en-a10.test.mjs`
Mutaciones: catálogo → tests/scrum1294-a9-leccion-en-a10.test.mjs

**El fallo.** El guard de la A9 escribía los puestos a mano dos veces: `S[0-5]` en `RE_AVISO` y la lista `PUESTOS`.
S6 y S7 existen desde el 11-dic (SCRUM-2019), así que su aviso de cicatriz se rechazaba por formato, y nadie echaba
en falta sus fichas.

**El cambio.** Las dos salen ahora de `PUESTOS` de `scripts/_carriles.mjs`, como en SCRUM-2024. El guard no se afloja:
un puesto que no existe (S9) sigue cayendo, y ahora exige dos fichas más.

**Lo que destapó.** Con la lista buena cayó «cada puesto tiene su fichero de cicatrices»: faltaban
`docs/equipo/cicatrices/S6.md` y `S7.md`. Se crean con la cabecera de las demás y sin ninguna cicatriz: las escribe
cada puesto.

| aceptación | dónde se ve |
|---|---|
| un caso en rojo con S7 antes del arreglo | `tests/scrum1294-a9-leccion-en-a10.test.mjs`, control positivo: cayó con «la cicatriz de un puesto que existe tiene que valer» |
| verde después | el mismo fichero, 4 de 4 |
| una mutación que devuelva `S[0-5]` y caiga | la primera de su `MUTACIONES_QUE_ME_TUMBAN` |
| registro | este fichero |
