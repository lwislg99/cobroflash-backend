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
