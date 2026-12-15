# SCRUM-2043 · Las 51 reglas de permisos de `.claude/settings.local.json` pasan a `.claude/settings.json`, y el local sale de git (J6) · 11-dic

**Medido contra:** `origin/main` = `78dee59b89cb8c7494a7162041f44c1fa71c6af3` · 2026-12-11T18:53:04Z (cabecera `Date:` de GitHub)

Versión: mantenimiento (SCRUM-1859)

Decisión: Javier, tarjeta ⑲ del Puente, 2026-12-11T18:38:52Z (transcrita en la descripción de SCRUM-2043). Revisión: **Luis**; el PR va en BORRADOR hasta su OK escrito en el ticket.
Carril, consultado ANTES de escribir (`node scripts/carriles.mjs de`): `.claude/**` sin cerradura, «un jefe» (`docs/equipo/dos-equipos.md:233`); `.gitignore` sin fila («nadie lo reclama»); este registro, «quien trabaja el ticket».

## Qué cambia

1. `.claude/settings.json`: clave nueva `permissions.allow`, al principio del objeto, con las 51 reglas en el mismo orden, copiadas por TEXTO línea a línea (nada re-serializado). `hooks` intacto. Diff: 55 sumas y 0 restas (51 reglas + 4 líneas de envoltura). Ninguna duplicada: el compartido no tenía `permissions`.
2. `.gitignore`: `.claude/settings.local.json`, con su comentario de una línea, detrás de `.claude/evidencia-tanda.json`.
3. `git rm --cached .claude/settings.local.json`: sale del índice. En el disco de este árbol sigue (`git hash-object` = el blob de main).

## Medido

- El local en main: blob `75ef8af6bbab358205b1f52e368d7b1110d5c6c0`, **4.327 B** (el ticket decía 4.293: son caracteres, no bytes; los 34 B de diferencia son tildes y rayas en UTF-8), LF, sin BOM, una sola clave `permissions` con `allow` = 51, las 51 distintas.
- El compartido en main: blob `ed6645cf5eae193e7fc124a0b1bf2a49ff83db9d`, 1.005 B, solo `hooks`.
- Tres sondas del movimiento: (a) JSON: el `allow` nuevo es igual al del local y los `hooks` son idénticos; (b) texto: cada una de las 51 líneas de regla del local está tal cual en el nuevo; (c) contra los blobs de `origin/main`, no contra el disco: 51 = 51, 0 duplicadas, `hooks` iguales, ninguna clave más. Control positivo de (c): quitándole una regla al nuevo, la sonda lo caza.

## Lo que el ticket daba por hecho y no es así: «el fichero se queda en el disco de cada máquina»

Medido en un repo de juguete (uno desnudo y tres clones):

- en el árbol que hace `git rm --cached`, el fichero se queda;
- en otro árbol que trae el commit con su local SIN tocar, git lo BORRA del disco. Es inocuo: sus reglas son las 51 que ahora trae el compartido;
- con el local MODIFICADO (lo que hace el arnés al pulsar «permitir siempre»), `git pull` aborta («Your local changes to the following files would be overwritten by merge») y el árbol se queda en su commit;
- la salida, probada: `mv .claude/settings.local.json <fuera del árbol>` → `git merge origin/main` → `mv` de vuelta (con `mkdir -p .claude` si hiciera falta). El fichero vuelve con sus reglas, ignorado por el `.gitignore` del repo, y `git status` limpio. `git checkout --` no sirve: lo para `guard-dangerous`, con razón, porque descarta el cambio.

Censo en ESTA máquina, la de Javier (la de Luis NO está medida): `git worktree list` = 522 árboles. 489 tienen el local igual al blob de main y 33 distinto; de esos 33, **31 están modificados respecto a su propio HEAD** (el checkout compartido `cobroflash-backend` y 30 árboles de octubre). En esos 31, el primer `git merge origin/main` después de este PR abortará hasta apartar el fichero. Control positivo: mi árbol da el blob de main.

Además, esta máquina tiene `~/.config/git/ignore` (31 B) con `**/.claude/settings.local.json`. Está fuera del repo y no cambia nada para un fichero ya rastreado; pero un repo de prueba montado aquí con `git add -A` se salta ese fichero sin avisar.

## Quién lee estos ficheros

El grep del encargo (`tests/*.test.mjs scripts/*.mjs .claude/hooks/*`) da 11: siete tests (`scrum1295`, `scrum1298b`, `scrum1356`, `scrum1418`, `scrum1427`, `scrum1506c`, `scrum951d`) y cuatro hooks (`carril.mjs`, `guard-dangerous.mjs`, `latido-arranque.mjs`, `latido-cierre.mjs`). No baja a `scripts/equipo/`, donde hay cinco más: `arranque.mjs`, `comprobar-instalacion.mjs`, `instalar.mjs`, `latido.mjs` y `sesion.mjs`. Ninguno exige que el local esté rastreado; `comprobar-instalacion.mjs` lo lee si existe y tolera que falte.

## Las 51 reglas movidas, tal cual (escapes de JSON incluidos)

```
01 "Bash(git add *)"
02 "Bash(git commit -m ' *)"
03 "Bash(git push *)"
04 "Bash(git commit -m 'fix: usar API HTTP de Resend para magic links \\(evita timeout SMTP\\) *)"
05 "Bash(git commit -m 'ux: login con countdown reenvío 60s, botón cambiar email, register redirige a login *)"
06 "Bash(npm install *)"
07 "Bash(npx prisma *)"
08 "Bash(taskkill /F /IM node.exe)"
09 "Bash(npm run *)"
10 "Bash(git commit -m 'feat\\(3.3\\): recordatorio automático 24h para cotizaciones sin respuesta *)"
11 "Bash(git commit -m 'feat\\(3.4\\): reseña Google automática al cobrar *)"
12 "Bash(git commit -m 'feat\\(3.1\\): firma digital del cliente en landing de aceptación *)"
13 "Bash(git commit -m 'feat\\(3.5\\): portal del cliente — URL permanente con cotizaciones, facturas y pagos *)"
14 "Bash(grep -v \"//.*Presupuesto\")"
15 "Bash(node -e ' *)"
16 "Bash(git commit -m 'feat\\(3.6\\): i18n básico es-ES/es-MX/es-CO/es-AR/es-PE/es-CL *)"
17 "Bash(git commit -m 'feat\\(Sprint 4\\): Good/Better/Best — 3 opciones de precio por cotización *)"
18 "Bash(curl -s https://cobroflash-backend-production.up.railway.app/health)"
19 "Bash(curl -s -X POST https://cobroflash-backend-production.up.railway.app/quote/create -H 'Content-Type: application/json' -d '{ *)"
20 "Bash(curl -s https://cobroflash-backend-production.up.railway.app/pay/quote/1/accept)"
21 "Bash(curl -s -X POST https://cobroflash-backend-production.up.railway.app/quote/1/decision -H 'Content-Type: application/json' -d '{\"decision\":\"accept\",\"tierId\":\"best\",\"comment\":\"Quiero el Premium\"}')"
22 "Bash(curl -s -X POST https://cobroflash-backend-production.up.railway.app/quote/create -H 'Content-Type: application/json' -d '{\"merchant_id\":1,\"customer_id\":1,\"currency\":\"EUR\",\"tiers\":[ *)"
23 "Bash(python3 -c \"import sys,json; d=json.load\\(sys.stdin\\); print\\(f'Quote #{d[\\\\\"id\\\\\"]} creado — total: {d[\\\\\"total\\\\\"]}€ \\(tier Estándar\\)'\\)\")"
24 "Bash(git commit -m 'docs+feat\\(Sprint 5\\): doc master v2 + PWA instalable + top clientes/servicios *)"
25 "Bash(git commit -m 'feat\\(5.4\\): módulo de gastos — CRUD, margen por trabajo, beneficio neto en Home *)"
26 "Bash(git commit -m 'feat\\(5.3\\): notas internas por cotización — autoguardado, privadas, indicador en lista *)"
27 "Bash(git commit -m 'feat\\(UI polish\\): design system v2 — Inter, sidebar con SVG icons, design tokens *)"
28 "Bash(curl -s -o /dev/null -w 'HTTP %{http_code} — size: %{size_download} bytes\\\\n' https://cobroflash-backend-production.up.railway.app/dashboard/)"
29 "Bash(curl -s https://cobroflash-backend-production.up.railway.app/dashboard/)"
30 "Bash(xargs grep -h \"className\\\\|innerHTML\\\\|querySelector\\\\|getElementById\")"
31 "Bash(git commit -m 'fix\\(UI polish\\): correcciones post-deploy — clases, empty states, planes, settings *)"
32 "Bash(git commit -m 'fix\\(UI\\): layout desktop + scroll móvil en todas las vistas *)"
33 "Bash(git commit -m 'fix\\(UI\\): data-card pattern — tablas edge-to-edge sin overflow en facturas y proveedores *)"
34 "Bash(git commit -m 'docs: CLAUDE.md v2 + MASTER v2.1 — estado completo post Sprint 5 + Sprint 6 detallado *)"
35 "Bash(powershell *)"
36 "Bash(git commit *)"
37 "PowerShell(npm run *)"
38 "Bash(git *)"
39 "Bash(node .agents/skills/impeccable/scripts/context.mjs)"
40 "Bash(curl -s \"http://localhost:3000/pay/quote/12/accept\")"
41 "Read(//tmp/**)"
42 "Bash(claude mcp *)"
43 "PowerShell(npx prisma generate)"
44 "PowerShell(npm test *)"
45 "PowerShell(node -e \"const fs=require\\('fs'\\);const p='package.json';const j=fs.readFileSync\\(p,'utf8'\\);fs.writeFileSync\\(p,j.replace\\('tests/utils.test.mjs tests/locales.test.mjs','tests/utils.test.mjs tests/invoiceNumber.test.mjs tests/locales.test.mjs'\\)\\)\"; node --test tests/invoiceNumber.test.mjs tests/utils.test.mjs)"
46 "PowerShell(claude mcp *)"
47 "PowerShell(claude *)"
48 "PowerShell(cmd /c \"claude mcp add playwright -- npx -y @playwright/mcp@latest\")"
49 "PowerShell(git add *)"
50 "PowerShell(git push *)"
51 "Bash(git fetch *)"
```

## Aceptación → dónde se ve

| aceptación (literal) | dónde se ve |
|---|---|
| en main, `git ls-files .claude/settings.local.json` vacío | este PR: el fichero sale como borrado del índice; en main, tras el merge |
| `.gitignore` lo excluye | `.gitignore`, detrás de `.claude/evidencia-tanda.json` |
| `.claude/settings.json` lleva las 51 reglas (contarlas) y conserva todo lo que tenía | `.claude/settings.json`: `permissions.allow` = 51; `hooks` igual que en main (sonda c) |
| un worktree nuevo desde main arranca con las reglas (son del compartido) | por construcción, el fichero rastreado las lleva; verlo CARGADO en una sesión nueva NO lo he medido |
| ningún otro fichero tocado | el diff: `.claude/settings.json`, `.gitignore`, `.claude/settings.local.json` (fuera del índice) y este registro |

## Tests

`npm run build` (tsc con tipos): salida 0. TAP a un fichero fuera del árbol, leído en un segundo comando:

- Los lectores de los dos ficheros y los que nombran `gitignore`, 16 ficheros: **194 tests · 194 pass · 0 fail · 0 skip**. `scrum1295-carriles`, `scrum1298b-latido-arbol-de-arranque`, `scrum1356-latido-enganchado`, `scrum1418-sesiones-que-no-volvieron`, `scrum1427-traspaso-derivado`, `scrum1506c-jv-jn-por-su-forma`, `scrum951d-ensayo-instalacion`, `scrum161-evidencia-tanda`, `scrum1648b-guard-dangerous-powershell-y-cwd`, `scrum242-backup-verificado`, `scrum414-url-a-mano`, `scrum454-destructivo-sin-comprobacion`, `scrum608-tipo-de-documento-en-la-cabecera`, `scrum624e-a-solo-en-f1`, `scrum624y-pdf-r1-total-del-desglose`, `scrum949-el-suelo-como-cociente`.
- Los guards de suite y de registro, 9 ficheros: **104 tests · 104 pass · 0 fail · 0 skip**. `scrum1294-a9-leccion-en-a10`, `scrum1874-version-declarada`, `scrum237-negacion-respaldada`, `scrum267-ancla-de-medicion`, `scrum419-ci-declara-lo-que-no-corre`, `scrum700-filtros-de-comentario` (sin filtro), `scrum719-el-suelo-de-los-doce`, `scrum723-guard-contra-su-base`, `scrum976-guards-entrada-con-techo`.
- `npm run guards:entrada`: 17 guards, 187 tests, verde. Los cinco de árbol entero que pide a mano (`scrum195`, `scrum414`, `scrum694`, `scrum710b`, `scrum737`): **38 tests · 38 pass · 0 fail · 0 skip**. `npm run pre-push`: 39 ficheros (17 de entrada + 22 «los que tumban»), salida 0.
- La tanda ENTERA no la he corrido: por tramos no me cabía en el tope de contexto del encargo (215k; iba por 171k al empezar los tests), y lo dije antes de empujar. Lo que no corrí lo ve el obligatorio de CI.

A9: sin fallo que generalice — es el único formato que este encargo me deja, y lo digo: el tropiezo que tuve SÍ generaliza (el primer repo de juguete salió ciego porque `~/.config/git/ignore` de esta máquina excluye `**/.claude/settings.local.json` y el `git add -A` se lo saltó sin avisar; lo cazó git en la misma pasada con «pathspec did not match»), pero su cicatriz va en `docs/equipo/cicatrices/J6.md`, que el encargo veda; se la paso al orquestador para que la ponga quien pueda, sin fingir que apuntarla aquí lo arregla.

## Revisión de Luis (11-dic, 19:06Z): quedan 10

**Medido contra:** `origin/main` = `5d87759a128ac32edc02c0df61638e3f56ce0dbe` · 2026-12-14T15:07:35Z

Sesión jv-j6hb (J6). Rama `scrum-2043-permisos-al-compartido`, puesta al día con `git merge origin/main` (sin conflictos) antes de tocar nada.

### La decisión, transcrita

- **Luis, c.23477** (por Entre CEOs; la transcribe el orquestador J; recibida hacia las 19:06Z del 11-dic): «Luis ha elegido "sí, solo las seguras" (clic en su tarjeta, 19:06:12Z). Al compartido pasan solo la 1, 2, 9, 37, 39, 41, 43, 44, 49 y 51; el local sale del índice y va a .gitignore. Podéis rehacer el borrador así. Por el cambio 1 de la retro de hoy, un clic no es el sí para mergear: cuando el PR esté rehecho, se lo pido a Luis por escrito y os lo transcribo con su localizador.»
- **Javier, c.23480** (clic en el Puente, tarjeta 1211-22, 2026-12-11T19:24:27Z; lo transcribe el orquestador J): «acepto las 10 y el lanzador».
- Sigue en pie: el PR #3667 se queda en BORRADOR, y el sí de merge llega por escrito de Luis, con su localizador.

### Quién hizo qué en esta rama

- `bb7ee009f` (jv-j6gz, 11-dic): las 51 al compartido, el local fuera del índice y en `.gitignore`, y el tramo de arriba.
- `c2e8ebe87` (jv-j6ha, 11-dic 19:30:39Z, fecha del commit): deja en `.claude/settings.json` solo las 10 (41 líneas quitadas, nada más). Su cuerpo dice «WIP: falta el tramo del registro, la cicatriz J6 y los tests; sin empujar». La sesión murió sin hacer lo demás. Lo empujó tal cual el orquestador; la hora del empujón (14-dic, 14:58Z) es la del encargo, no la he medido yo.
- Este tramo (jv-j6hb): el registro, la cicatriz J6 y los tests. No cambio ninguna regla: las 10 de `c2e8ebe87` coinciden con la decisión (abajo).

### Las 10 que pasan al compartido (n.º y texto, sacados de la lista de arriba, no retecleados)

```
01 "Bash(git add *)"
02 "Bash(git commit -m ' *)"
09 "Bash(npm run *)"
37 "PowerShell(npm run *)"
39 "Bash(node .agents/skills/impeccable/scripts/context.mjs)"
41 "Read(//tmp/**)"
43 "PowerShell(npx prisma generate)"
44 "PowerShell(npm test *)"
49 "PowerShell(git add *)"
51 "Bash(git fetch *)"
```

### Las 41 que se quedan en el local de cada máquina (ídem)

```
03 "Bash(git push *)"
04 "Bash(git commit -m 'fix: usar API HTTP de Resend para magic links \\(evita timeout SMTP\\) *)"
05 "Bash(git commit -m 'ux: login con countdown reenvío 60s, botón cambiar email, register redirige a login *)"
06 "Bash(npm install *)"
07 "Bash(npx prisma *)"
08 "Bash(taskkill /F /IM node.exe)"
10 "Bash(git commit -m 'feat\\(3.3\\): recordatorio automático 24h para cotizaciones sin respuesta *)"
11 "Bash(git commit -m 'feat\\(3.4\\): reseña Google automática al cobrar *)"
12 "Bash(git commit -m 'feat\\(3.1\\): firma digital del cliente en landing de aceptación *)"
13 "Bash(git commit -m 'feat\\(3.5\\): portal del cliente — URL permanente con cotizaciones, facturas y pagos *)"
14 "Bash(grep -v \"//.*Presupuesto\")"
15 "Bash(node -e ' *)"
16 "Bash(git commit -m 'feat\\(3.6\\): i18n básico es-ES/es-MX/es-CO/es-AR/es-PE/es-CL *)"
17 "Bash(git commit -m 'feat\\(Sprint 4\\): Good/Better/Best — 3 opciones de precio por cotización *)"
18 "Bash(curl -s https://cobroflash-backend-production.up.railway.app/health)"
19 "Bash(curl -s -X POST https://cobroflash-backend-production.up.railway.app/quote/create -H 'Content-Type: application/json' -d '{ *)"
20 "Bash(curl -s https://cobroflash-backend-production.up.railway.app/pay/quote/1/accept)"
21 "Bash(curl -s -X POST https://cobroflash-backend-production.up.railway.app/quote/1/decision -H 'Content-Type: application/json' -d '{\"decision\":\"accept\",\"tierId\":\"best\",\"comment\":\"Quiero el Premium\"}')"
22 "Bash(curl -s -X POST https://cobroflash-backend-production.up.railway.app/quote/create -H 'Content-Type: application/json' -d '{\"merchant_id\":1,\"customer_id\":1,\"currency\":\"EUR\",\"tiers\":[ *)"
23 "Bash(python3 -c \"import sys,json; d=json.load\\(sys.stdin\\); print\\(f'Quote #{d[\\\\\"id\\\\\"]} creado — total: {d[\\\\\"total\\\\\"]}€ \\(tier Estándar\\)'\\)\")"
24 "Bash(git commit -m 'docs+feat\\(Sprint 5\\): doc master v2 + PWA instalable + top clientes/servicios *)"
25 "Bash(git commit -m 'feat\\(5.4\\): módulo de gastos — CRUD, margen por trabajo, beneficio neto en Home *)"
26 "Bash(git commit -m 'feat\\(5.3\\): notas internas por cotización — autoguardado, privadas, indicador en lista *)"
27 "Bash(git commit -m 'feat\\(UI polish\\): design system v2 — Inter, sidebar con SVG icons, design tokens *)"
28 "Bash(curl -s -o /dev/null -w 'HTTP %{http_code} — size: %{size_download} bytes\\\\n' https://cobroflash-backend-production.up.railway.app/dashboard/)"
29 "Bash(curl -s https://cobroflash-backend-production.up.railway.app/dashboard/)"
30 "Bash(xargs grep -h \"className\\\\|innerHTML\\\\|querySelector\\\\|getElementById\")"
31 "Bash(git commit -m 'fix\\(UI polish\\): correcciones post-deploy — clases, empty states, planes, settings *)"
32 "Bash(git commit -m 'fix\\(UI\\): layout desktop + scroll móvil en todas las vistas *)"
33 "Bash(git commit -m 'fix\\(UI\\): data-card pattern — tablas edge-to-edge sin overflow en facturas y proveedores *)"
34 "Bash(git commit -m 'docs: CLAUDE.md v2 + MASTER v2.1 — estado completo post Sprint 5 + Sprint 6 detallado *)"
35 "Bash(powershell *)"
36 "Bash(git commit *)"
38 "Bash(git *)"
40 "Bash(curl -s \"http://localhost:3000/pay/quote/12/accept\")"
42 "Bash(claude mcp *)"
45 "PowerShell(node -e \"const fs=require\\('fs'\\);const p='package.json';const j=fs.readFileSync\\(p,'utf8'\\);fs.writeFileSync\\(p,j.replace\\('tests/utils.test.mjs tests/locales.test.mjs','tests/utils.test.mjs tests/invoiceNumber.test.mjs tests/locales.test.mjs'\\)\\)\"; node --test tests/invoiceNumber.test.mjs tests/utils.test.mjs)"
46 "PowerShell(claude mcp *)"
47 "PowerShell(claude *)"
48 "PowerShell(cmd /c \"claude mcp add playwright -- npx -y @playwright/mcp@latest\")"
50 "PowerShell(git push *)"
```

### Recuentos (salida literal)

- `.claude/settings.json`: claves `permissions,hooks`; `permissions` solo con `allow`; `allow` = **10**, en este orden: 1 `Bash(git add *)` · 2 `Bash(git commit -m ' *)` · 3 `Bash(npm run *)` · 4 `PowerShell(npm run *)` · 5 `Bash(node .agents/skills/impeccable/scripts/context.mjs)` · 6 `Read(//tmp/**)` · 7 `PowerShell(npx prisma generate)` · 8 `PowerShell(npm test *)` · 9 `PowerShell(git add *)` · 10 `Bash(git fetch *)`.
- Cruce del fichero con la lista de arriba (guion de un solo uso, fuera del árbol: toma el bloque de las 51 de este registro, las separa por número y las compara con el `allow` del fichero, por conjunto Y orden):

      población: registro 51 reglas · compartido 10 · pasan 10 · quedan en local 41 · pasan+quedan=51
      números que pasan: 1, 2, 9, 37, 39, 41, 43, 44, 49, 51
      VERDE · el compartido es exactamente las 10 del registro, en su orden; ninguna de las 41 está en él

  Control positivo: con una regla menos en el compartido, el mismo guion sale `ROJO · allow del compartido = 9, no 10 · …` y con salida 1.
- `git diff --numstat origin/main -- .claude/settings.json` → 14 añadidas, 0 quitadas: solo entra la clave `permissions` (10 reglas + 4 líneas de envoltura). Los `hooks` son iguales a los de main, comparados como JSON contra el blob de `origin/main`. Control positivo: si los alteras, la comparación da `false`.
- `git diff --stat origin/main...HEAD`: 4 ficheros, que son `.claude/settings.json`, `.claude/settings.local.json` (sale del índice), `.gitignore` y este registro. A eso este tramo le suma `docs/equipo/cicatrices/J6.md`.
- `git ls-files .claude/settings.local.json` → vacío (control positivo: `git ls-files .claude/settings.json` lo lista). `git check-ignore -v` → `.gitignore:157:.claude/settings.local.json`.

### Lo que el encargo daba por hecho y aquí no es así: el local «sigue en disco»

En ESTE árbol (`cobroflash-jv-j6hb`) **no hay** `.claude/settings.local.json`. Es lo que cabe esperar de un árbol que nace de una rama que ya no rastrea el fichero, y cuadra con lo que midió jv-j6gz arriba. Pero también dice que la parte (b) de c.23480 («el lanzador … copiará el `.claude/settings.local.json` de la máquina a cada árbol nuevo») no ha corrido para este árbol. El checkout compartido `cobroflash-backend` sí lo tiene (4.513 B). No lo he tocado ni lo he creado aquí: el lanzador no es de este ticket.

### La cicatriz de jv-j6gz (c.23476), ya escrita

En `docs/equipo/cicatrices/J6.md`, una línea, con la frase literal del comentario. Va con «sin comprobación» y no con «comprobación: `ruta`» porque el guion que lo evitaba (fixtures con `git add -f`, y `git ls-files` del commit base impreso antes de medir) no está en git: `git grep -l -E "config/git/ignore|add -f" -- scripts tests .claude` no devuelve nada (control positivo: `git grep -l "settings.local.json" -- scripts .claude/hooks` devuelve `scripts/equipo/comprobar-instalacion.mjs`). La A9 del tramo de arriba (formato «sin fallo que generalice») se queda como está, porque el guard de la A9 la da por buena. El aviso va en la A9 de este tramo.

### Aceptación → dónde se ve (con la decisión de Luis: 10, no 51)

| aceptación (literal) | dónde se ve |
|---|---|
| en main, `git ls-files .claude/settings.local.json` vacío | PR #3667 (sale del índice); en main, tras el merge |
| `.gitignore` lo excluye | `.gitignore:157` |
| `.claude/settings.json` lleva las 51 reglas (contarlas) y conserva todo lo que tenía | cambiado por c.23477 y c.23480: lleva **las 10**; `permissions.allow` = 10, `hooks` igual que en main |
| un worktree nuevo desde main arranca con las reglas (son del compartido) | NO HECHO: se mira tras el merge, en una sesión nueva. Las 41 dependen del lanzador (c.23480 b), que en este árbol no copió el local |
| ningún otro fichero tocado | el diff: los 4 de arriba + `docs/equipo/cicatrices/J6.md` (la cicatriz que pidió c.23476) |

### Tests

`npm run build` (tsc con tipos): salida 0. TAP a un fichero fuera del árbol, leído en un segundo comando:

- Dirigida, 25 ficheros: los 16 que nombran `settings(.local).json` o `gitignore` (el mismo `grep -l -E` que arriba) más los 9 guards de suite y de registro (`scrum1294`, `scrum1874`, `scrum237`, `scrum267`, `scrum419`, `scrum700` sin filtro, `scrum719`, `scrum723`, `scrum976`): **298 tests · 298 pass · 0 fail · 0 skip**. Los `ok` anclados más los `not ok` anclados (0) suman 298, que es el total declarado. Población del guard de la A9 en esa pasada: 1.518 registros, 3.135 anclas, 1.751 desde el 2026-09-30.
- Al guard de la A9 le pregunté por este tramo: con una sola palabra de la cicatriz cambiada («git NO avisa»), `scrum1294` cae (3 pass, 1 fail, salida 1) y nombra `SCRUM-2043.md:118 · el aviso «Monté un repo de juguete…» no está LITERAL`. La cicatriz volvió a su sitio (`cmp` contra la copia: igual byte a byte). No lleva línea de «Mutaciones» porque la mutación se hizo a mano, en la línea de órdenes, y no hay guion en git: no cuenta como evidencia repetible (A3).
- `npm run guards:entrada`: 17 guards, 187 tests, salida 0. Los cinco de árbol entero que pide a mano (`scrum195`, `scrum414`, `scrum694`, `scrum710b`, `scrum737`): **38 tests · 38 pass · 0 fail · 0 skip**. `npm run pre-push`: 39 ficheros (187 + 170 tests, 0 fail), salida 0.
- **La tanda ENTERA no la he corrido**, y lo digo antes de empujar. Había 1,06 GB de RAM libre, por debajo de los 2,7 GB que pide esta máquina para una tanda, y el contexto iba por 147k de un tope de 215k. Lo que no corrí lo ve el obligatorio de CI.

A9: aviso → cicatriz J6 «Monté un repo de juguete con `git add -A` y salió ciego: `~/.config/git/ignore` de esta máquina excluye `**/.claude/settings.local.json`, y git no avisa» — no se pudo comprobar: el guion de jv-j6gz que lo evitaba no está en git, y un repo de juguete se monta fuera del árbol, donde no mira ningún hook

## Decisión de Luis (14-dic, 15:59Z): sí, con lo de prisma cambiado

**Medido contra:** `origin/main` = `0c866ceb6573804f1836e9e6dd265e371eda5be0` · 2026-12-14T16:04:48Z

Sesión jv-j6hc (J6). Misma rama, puesta al día con `git merge origin/main` (sin conflictos) antes de tocar nada. Punta de partida: `dd9f1605e`.

### La frase y su localizador

- **Luis:** «sí, con lo de prisma cambiado». Chat de su orquestador (ed676fd1), 14-dic-2026, hacia las 15:59Z, tarjeta permisos-2043-si, que ofrecía «Sí, cambiando lo de prisma», «Sí, tal cual» y «No» (c.23517). La escribió también en el panel, en la misma tarjeta, el 2026-12-14T15:59:42.880Z, línea 375 de `eventos.log` (c.23518). Los dos comentarios salen de la cuenta de Luis; el orquestador J la transcribe en c.23519.
- **Qué autoriza**, según c.23517: las 10 reglas con la 37 cambiada, sacar el PR de borrador y mergear con todo en verde. De lo segundo no hago nada: lo hace el orquestador.
- **Javier** aceptó las 10 en c.23480. La sustitución la recomendó el orquestador J en la tarjeta ㉔ (c.23513); no he visto en Jira un clic de Javier sobre esa tarjeta.

### La regla, antes y después (copiado del diff)

```
-      "PowerShell(npx prisma generate)",
+      "PowerShell(./node_modules/.bin/prisma generate)",
```

⚠️ **Ojo con el número.** Las decisiones y el encargo la llaman «la 37». En la lista numerada de este registro es la **n.º 43**; la 37 es `PowerShell(npm run *)`, que no se toca. Se cambió por su texto, no por su número: la frase de Luis dice «lo de prisma», y de `PowerShell(npx prisma …)` solo había una en el compartido.

**La nueva NO es una de las 51 originales.** Es una regla escrita para este PR. La vieja permitía sin preguntar una orden que `CLAUDE.md` prohíbe: «nunca `npx prisma` (SCRUM-385)», porque si falta el CLI local `npx` se baja otro de la red sin avisar. La forma de la casa es `./node_modules/.bin/prisma`. La vieja no pasa a ningún sitio: en el local de cada máquina sigue donde estuviera, y ese fichero no lo toca este PR. Donde el tramo de arriba dice que pasa la n.º 43 tal cual, manda éste.

### Recuentos

- Antes de tocar: `permissions.allow` = 10 y una sola regla con `PowerShell(npx prisma`, en la posición 7.
- Después: `allow` = **10**, 10 distintas; con `npx prisma`, 0; con `./node_modules/.bin/prisma`, 1, en la misma posición 7. Comparadas una a una con las de `dd9f1605e`, cambia solo la posición 7. El verbo es el mismo: se sustituyó el prefijo, no se reescribió la regla.
- `git diff --numstat` de `.claude/settings.json` → 1 añadida, 1 quitada. El JSON parsea y los `hooks` son iguales a los de `origin/main` (control: contra un objeto vacío, la comparación da `false`).
- Cruce con las 51 de este registro: la nueva no está entre ellas; la vieja sí (control positivo).
- `.claude/settings.local.json` no se ha tocado. En este árbol sí está (4.513 B, ignorado por `.gitignore:157`, fuera del índice): lo copió el lanzador, como dice c.23512.

### Lo que la regla nueva no resuelve

Permite la forma correcta, pero no mira desde dónde se lanza. A1 prohíbe generar el cliente desde el árbol compartido o desde uno que cuelgue de él, y el `node_modules` de este mismo árbol es un enlace. Con la regla, una sesión en un árbol así no recibe la pregunta, y `guard-dangerous.mjs` no nombra `generate` (0 líneas; control: sí nombra `db push`). La regla vieja tenía el mismo hueco, así que no empeora. No lanzo la orden ni toco el hook: va reportado al orquestador.

Y el local de esta máquina conserva dos reglas con `npx prisma`: la n.º 7, `Bash(npx prisma *)`, más ancha, y la n.º 43. Están fuera de git, y las decide cada fundador para su máquina.

### Tests

`npm run build` (tsc con tipos): salida 0. TAP a fichero fuera del árbol, leído después:

- Dirigida, 24 ficheros: los 16 que nombran `settings(.local).json` o `gitignore` más `scrum1294`, `scrum267`, `scrum237`, `scrum700` (sin filtro), `scrum419`, `scrum719`, `scrum723` y `scrum976`: **289 tests · 289 pass · 0 fail · 0 skip** (289 `ok` anclados).
- `npm run guards:entrada`: 17 guards, 187 tests, salida 0. `npm run pre-push`: 39 ficheros (187 + 170 tests, 0 fail), salida 0.
- Al guard de la A9 le pregunté por este tramo: con una palabra de la frase cambiada cae (salida 1) y nombra la línea A9 de este tramo. Restaurado y comparado byte a byte. Fue a mano, sin guion en git: no cuenta como evidencia repetible (A3).
- **La suite ENTERA, por tramos (17 de 17):** 1.991 ficheros · 15.945 tests · 15.686 pass · **3 fail** · 256 sin correr (saltos; no he leído sus motivos). El resumen dice ROJO. Los tres caen igual sueltos, ninguno lee lo que cambia este PR, y los tres son de esta máquina:
  - `scrum1289b`, dos casos: el test pasa la ruta del TAP por `NODE_OPTIONS`, y el espacio del nombre de usuario la parte (`EPERM … open 'C:\Users\Javier'`).
  - `scrum2005-filtro-sql-aditivo`, el último: espera parar por falta de `DATABASE_URL_STAGING`, pero este árbol tiene un `.env` que la lleva, así que para una puerta después, en el filtro, con salida 1 en vez de 2. Pasó esa puerta con la clave de staging cargada y un `package.json` como SQL: el filtro lo rechazó entero y no se aplicó nada. Reportado; los dos tests son de otros carriles.

A9: aviso → A10 «Una prohibición sin mecanismo es una frase.» — no se pudo comprobar: «nunca `npx prisma`» (SCRUM-385) no tiene guard que mire `permissions.allow`, y por eso la regla pasó por las tres sesiones J6 de esta rama sin que ninguna la cruzara con `CLAUDE.md`; el test que lo impediría queda propuesto al orquestador, porque este encargo veda tocar tests y guards
