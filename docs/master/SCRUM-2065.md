# SCRUM-2065 · Ninguna regla de `permissions.allow` del `.claude/settings.json` compartido permite lo que CLAUDE.md prohíbe (J6) · 14-dic

**Medido contra:** `origin/main` = `921a91059b46602011e6a338077657a04d057aa2` · 2026-12-14T17:35:05Z

Versión: 1.8 (SCRUM-2065)

Origen: SCRUM-2043, c.23513 y c.23530. La regla `PowerShell(npx prisma generate)` estuvo en la rama de #3667 (`dd9f1605e`) y pasó por tres sesiones J6 sin que ninguna la cruzara con `CLAUDE.md`; la vio a ojo el orquestador de Luis. Aquel registro lo dejó como aviso («Una prohibición sin mecanismo es una frase»). Esto es el mecanismo.

Carril, consultado ANTES de escribir (`node scripts/carriles.mjs de --nueva`): el test, «el puesto que trabaja el ticket» (`docs/equipo/dos-equipos.md:185`; la etiqueta de Jira es `area-j6`); este registro, «quien trabaja el ticket».

## Qué entra

`tests/scrum2065-allow-compartido-sin-prohibidas.test.mjs`, y nada más. `.claude/settings.json` se LEE: ninguna regla cambia.

La lista de prohibidas se declara en el test. Se casa por SUBCADENA, tal cual está escrita:

| subcadena que casa | origen | frase literal de `CLAUDE.md` en `921a91059` | línea |
|---|---|---|---|
| `npx prisma` | SCRUM-385 | «nunca `npx prisma` (SCRUM-385)» | 171 |
| `migrate dev` | regla dura 3 de CLAUDE.md | «`migrate dev` está PROHIBIDO (el hook lo bloquea)» | 87 |

Se quedan FUERA, porque `CLAUDE.md` no las prohíbe en todas sus formas o no nombra la orden:

- `db push`: la prohibición es «contra PRODUCCIÓN» (líneas 84 y 170); en staging, con el turno, vale.
- `prisma generate` desde el árbol compartido o enlazado a él (línea 172): depende del árbol, no de la regla. Es SCRUM-2064.
- El empujón directo a `main` (línea 39): depende de la rama de destino.
- Matar todos los `node` de Windows: `CLAUDE.md` lo prohíbe, pero no escribe la orden (`taskkill …`). Meterla sería deducirla.

## Medido

- **PASO 0:** ningún test, script ni hook leía `permissions.allow` (`git grep -n -E "permissions\.allow" origin/main -- tests scripts .claude`, vacío; control positivo, el mismo `git grep` sobre `SCRUM-385` sí encuentra ficheros).
- **ROJO, contra `dd9f1605e`:** copia del test y de su `.claude/settings.json` (1.384 B, el tamaño del blob) en una carpeta fuera del árbol. El test busca la raíz desde su propia ruta, así que no hizo falta ninguna variable de entorno: el test no tiene ninguna puerta para apuntarlo a otro fichero. Salida 1:

  ```
  ✖ SCRUM-2065 · ① ninguna regla de permissions.allow del fichero compartido nombra una orden prohibida
  ℹ .claude/settings.json: 10 regla(s) de permissions.allow leídas, comparadas con 2 orden(es) prohibida(s)
  .claude/settings.json deja ejecutar SIN preguntar lo que CLAUDE.md prohíbe (10 regla(s) de permissions.allow leídas, comparadas con 2 orden(es) prohibida(s)):
    · regla 7: PowerShell(npx prisma generate) → nombra «npx prisma» (SCRUM-385). CLAUDE.md dice: «nunca `npx prisma` (SCRUM-385)»
  ℹ tests 4 · pass 3 · fail 1
  ```

- **ROJO, sin `permissions`:** el mismo montaje con el fichero de `687d7a04c` (el `main` de antes de SCRUM-2043). Salida 1: «NO PUDE MIRAR .claude/settings.json: no existe la clave `permissions`. Cero no es «está limpio»».
- **VERDE, contra `main`** (`.claude/settings.json` sin diferencias con `origin/main`). Salida 0: 10 reglas leídas, comparadas con 2 órdenes, 0 ofensivas; 4 tests, 4 pass, 0 fail, 0 skip.
- La lista sembrada del control positivo es IDÉNTICA a la de `dd9f1605e` (10 = 10), comparada contra el blob, no a ojo. La lista real de `main` la mide ①, leyendo el fichero.

Mutaciones: catálogo → `tests/scrum2065-allow-compartido-sin-prohibidas.test.mjs`

Son dos, corridas con `correr` y `aplicarUna` de `scripts/meta-guard-mutaciones.mjs` en un árbol desechable, para no tocar las reglas del árbol en el que corre la sesión. Cada una tumba su test y ninguno más; una pasada dura unos 0,1 s:

- la regla vieja vuelve a entrar en `.claude/settings.json` → cae ①. Su ancla es `"allow": [`, no una regla concreta: si los fundadores cambian las reglas, la mutación no caduca;
- el comparador exige igualdad en vez de contener → cae ②.

## Lo que NO mira

- Una regla ANCHA que permita la orden sin nombrarla (`Bash(npx *)`, `Bash(*)`). Hoy no hay ninguna así entre las 10, leídas una a una. Cazarla exige imitar cómo casa los comodines el arnés, y eso ya no es una subcadena declarada.
- Otra manera de escribir la misma orden (`npx -y prisma`).
- `.claude/settings.local.json`, que no viaja en git desde SCRUM-2043: ahí las reglas son de cada máquina.

## Tests corridos

- Build con tipos (`npm run build`): salida 0.
- Dirigida, 19 ficheros (los del encargo, los que nombran `settings.json`, y 385, 812, 273 y 1321): 188 tests, 188 pass, 0 fail, 0 skip.
- `npm run guards:entrada`: 17 guards, 187 tests en verde. `npm run pre-push`: 39 ficheros, salida 0.
- **Suite entera por tramos, 17 de 17, sobre la primera versión del test:** 1.995 ficheros, 15.963 tests, 15.702 pass, **5 fail**, 256 sin correr.
  - **Dos eran míos, y la dirigida no los tenía.** `scrum742`: escribí como literal la ruta del CLI de Prisma, y su censo la cuenta (10 > 9). `scrum189`: el mensaje «la regla 2 de…» se lee como una cita a la doctrina sin fichero. Arreglados en el test; ni el tope ni el guard se tocan. Después, 2065 + 742 + 189: 146 tests, 137 pass, 0 fail, 9 skip.
  - Los otros tres son de esta máquina y ya salían en SCRUM-2043 (c.23530): dos de `scrum1289b` (el espacio del nombre de usuario) y uno de `scrum2005-filtro-sql-aditivo`.
  - La suite entera NO se repitió tras el arreglo: cambiaron 8 líneas de un solo fichero, el test nuevo.

## Corrección a SCRUM-2043 (c.23530): por qué cae `scrum2005` en local

Allí se atribuyó a que el árbol tiene un `.env` con `DATABASE_URL_STAGING`. Cae IGUAL con ese `.env` apartado. `scripts/_cargar-env.mjs` tiene como último candidato el `.env` del checkout PRINCIPAL, y lo lee aunque se pase `YAQU_ENV_FILE`. El caso quiere probar «sin credencial» y en esta máquina siempre la encuentra; quien lo para es el filtro de SQL, que rechaza el fichero entero antes de aplicar nada. No se toca aquí: se reporta.

A9: comprobación → `tests/scrum2065-allow-compartido-sin-prohibidas.test.mjs`
