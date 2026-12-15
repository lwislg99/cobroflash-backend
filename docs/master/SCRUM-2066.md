# SCRUM-2066 · `npm ci` (y lo que borre `node_modules`) desde un árbol cuyo `node_modules` es una junction: medido en temporales, puerta en `guard-dangerous` solo para lo medido (J6) · 15-dic

**Medido contra:** `origin/main` = `e16f74d61b244266b4cf3d2decb5b00504478c38` · 2026-12-15T03:29:36Z (cabecera `Date:` de GitHub)

Versión: 1.8
Carril, consultado ANTES de escribir (`node scripts/carriles.mjs de`): `.claude/hooks/**` es de J6 (`docs/equipo/dos-equipos.md:234`); el test y este registro, de quien trabaja el ticket (etiqueta `area-j6`).

## PASO 0

Sin commits (`git log origin/main --grep=SCRUM-2066`: 0), sin rama `scrum-2066*` en el remoto y sin registro. El PR #2066 que sale al buscar es otro (`scrum-1339-…`, por número).

## Medición (temporal fuera de todo árbol)

Banco: `%TEMP%\scrum2066-jv-j6hh\` (`git rev-parse` fuera: «not a git repository»). Por caso, recién montado: `real/node_modules/centinela.txt` y `enlace/node_modules` → junction a `real/node_modules` con `cmd /c mklink /J` (`dir` la lista como `<JUNCTION>`); en `enlace/`, un `package.json` sin dependencias y su `package-lock.json` (`npm install --package-lock-only`, sin red, salida 0). Versiones: npm 11.16.0 · node v24.18.0 · git 2.55.0.windows.2 · PowerShell 5.1.26100.9818.

| orden | shell | ¿la paró el hook? | centinela en el destino | junction |
|---|---|---|---|---|
| `npm ci` | Git Bash | no | **BORRADO** (destino con 0 entradas) | quitada (`npm warn reify Removing non-directory …\enlace\node_modules`) |
| `npm ci` | PowerShell 5.1 | no | **BORRADO** | quitada |
| `npm ic` · `npm clean-install` · `npm install-clean` · `npm isntall-clean` | Git Bash | no | **BORRADO** (las cuatro, salida 0) | — |
| `npm cit` · `npm clean-install-test` · `npm sit` · `npm install-ci-test` | Git Bash | no | **BORRADO** (las cuatro; salida 1 por `Missing script: "test"`, el borrado va antes) | — |
| `npm ci --dry-run` | Git Bash | no | SIGUE | sigue |
| `rm -rf node_modules` | Git Bash | **sí, regla 7** | no medida: la paró el hook con «'node_modules' contiene un ENLACE (junction) … Un borrado recursivo lo SIGUE y se lleva el destino» | sigue |
| `Remove-Item -Recurse -Force node_modules` | PowerShell 5.1 | **sí, regla 7** | no medida: la paró el hook con el mismo literal | sigue |
| `git clean -xdf` (repo temporal, junction sin trackear) | Git Bash | **sí, regla 6b** | no medida: la paró el hook con «git clean BORRA ficheros no rastreados. Esto es lo que se llevaria: Would remove node_modules/» | sigue |

Los alias salen de `npm ci --help` («aliases: clean-install, ic, install-clean, isntall-clean») y `npm install-ci-test --help` («aliases: cit, clean-install-test, sit»). Ninguna orden se rodeó.

## Qué cambia

Regla 4-ter en `.claude/hooks/guard-dangerous.mjs`: `VERBOS_QUE_VACIAN_NODE_MODULES` (los nueve verbos medidos) y `ordenQueVaciaNodeModules` (por palabra: el programa `npm`/`npm.cmd`/`npm.ps1` y su primer argumento sin guion; `--dry-run` pasa). Si el `node_modules` que resuelve `nodeModulesEnlazado` desde el `cwd` del arnés (el de 2064, con `cd` delante) es un enlace, PARA: qué orden, por qué (A1, compartido) y qué hacer (desde `cobroflash-backend` con el checkout quieto, o quitar la junction con `cmd /c rmdir` sin `/s`). Sin `.claude/allow-destructivo`, como la 4-bis. `rm -rf`, `Remove-Item` y `git clean` no llevan puerta nueva: ya paraban.

La nota del punto 3 (árbol sin `node_modules` anidado bajo el compartido; los del lanzador J son hermanos) va en el bloque «SCRUM-2066 — lo que la regla 4-ter NO cubre» del hook.

## Rojo y verde (`tests/scrum2066-npm-ci-sobre-enlace.test.mjs`, 7 casos)

- **Rojo**, hook de main: 2 pasan y 5 caen. `población: 10 órdenes lanzadas contra el hook, 0 paradas`; con carpeta propia, 10 pasan.
- **Verde**, con el cambio: 7 de 7. `población: 10 órdenes lanzadas contra el hook, 10 paradas`; con carpeta propia, 10 pasan.
- Negativos en el enlazado: `npm ci --dry-run` (medido), `npm help ci`, `npm cache verify`, `npm run ci`, `npm run test:ci`, y la orden dentro de un texto. `npm cache clean --force` no sirve de negativo: lo para la regla del `--force`.

Mutaciones: catálogo → `tests/scrum2066-npm-ci-sobre-enlace.test.mjs`

Las tres, una vez en local con pasada base (7/7) y `replace` de la primera ocurrencia: cada una tumba el caso que declara.

## Mi error

Para leer los alias corrí `npm install-ci-test --help` con el `cwd` de MI árbol, que cuelga del compartido: fuera del temporal, contra lo que pedía el encargo. La ayuda no ejecuta la orden (el compartido seguía con 280 entradas y su fecha de septiembre), pero era el verbo medido. Desde hoy esa misma línea la para la 4-ter: está entre las envolturas del test.

## Lo que queda fuera

- Banderas con valor delante del verbo (`npm --prefix x ci`), `npm install`/`prune`/`uninstall` (no medidas) y qué hace `git clean -xdf` con la junction si se autoriza con `.claude/allow-destructivo` (no medido: lo paró el hook). Detalle en el bloque «NO cubre» del hook.

A9: comprobación → `tests/scrum2066-npm-ci-sobre-enlace.test.mjs`
