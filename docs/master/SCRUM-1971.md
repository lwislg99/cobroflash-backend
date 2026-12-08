# SCRUM-1971 · 1.5·eq② — El rojo SUENA donde se mira: la línea de la sala cuenta los PR en rojo de más de 2 h (S5)

**Medido contra:** `origin/main` = `8df50e2325d23e4b0bdcc778e51b9b955c5347df` · 2026-12-08T16:14:26Z

Versión: 1.5 Subidas rápidas (SCRUM-1932)

A9: sin fallo que generalice — mi tropiezo fue de herramienta: un here-string de PowerShell con comillas dobles se comió una comilla invertida (`` `r `` = retorno de carro) al parchear el plugin, y `claude plugin validate` lo cazó antes de que lo cargara ninguna sesión (abajo, en «Plugin»).

Puesto S5, encargo del orquestador (cabecera del 8-dic; firma SCRUM-1656 c.21408, delegación c.21978). Obra top-2 de `AUDITORIA-EQUIPO-8DIC.md` (SCRUM-1969). Rama `scrum-1971-rojo-suena`.

## El defecto, medido por la auditoría

El 4-dic nacieron rojos 9 de 9 PR nuestros, entre 25 y 41 min después del push y con su sesión ya parada. Los vigías lo vieron todo: el `@claude` con el parche en 7 de 9, el vigía de PR atascados (issue #1241) a las 14:07, el de main (#2641) a las 19:20. Pero escribían en issues que nadie lee, y la sala, que es lo que sí se mira, «no sabe qué es un rojo»: pintaba igual 15 abiertos verdes que rojos. Un rojo con sesión viva costaba ~2 h. Sin ella costó 93 h.

## Qué lee la sala (medido antes de tocar)

- La sesión carga el plugin desde `D:/MILLONARIO/cobroFlash/mods-yaqu/yaqu-sala/hooks/register.js`. El marketplace `yaqu` es de tipo `directory`, y la copia de `~/.claude/plugins/cache/` es una COPIA MUERTA con su `LEEME`.
- El plugin **no lee ningún fichero de avisos**: corre `node D:/MILLONARIO/cobroFlash/_sala/scripts/equipo/sala.mjs` cada 3 min, lee su stdout (una línea por aviso, `ESTADO|…`) y su código de salida, y lo deja en la caché compartida `~/.claude/yaqu-sala-cache-v2.json`. Todo lo que no es `AVERIA|` ni `APARCADO|` cuenta como aviso y hace sonar el toast una sola vez por huella, que son los 3 primeros campos.
- `_sala` es un árbol que sigue a `origin/main` **a mano** (SCRUM-1357). Hoy va **4.199 commits por detrás** (`bea841585`).

**El enganche más simple, y lo digo:** nada de un fichero nuevo ni de un vigía con su propio reloj. `sala.mjs` LLAMA a `rojos.mjs` como proceso, igual que ya llama a `parados.mjs`, y añade sus líneas `ROJO|…`. Así el rojo entra solo por el mismo camino del aviso, la caché y el toast que ya existen, y no hay un segundo latido que se pueda morir. El «fichero que el orquestador lee cada ronda» es la salida de `node scripts/equipo/sala.mjs`, la misma que la banda bajo su prompt; si la quiere en disco, está en la caché `yaqu-sala-cache-v2.json`, con su hora.

## ① El vigía: `scripts/equipo/rojos.mjs`

Lee los **PR OPEN de ramas `scrum-*`** con `gh pr list --json number,headRefName,title,statusCheckRollup`. Un PR sale cuando:
- tiene un **check obligatorio** en `FAILURE`, `TIMED_OUT`, `CANCELLED`, `ACTION_REQUIRED`, `STARTUP_FAILURE` o `ERROR`. Los obligatorios **se leen del ruleset** de `main` en cada pasada (`gh api repos/…/rules/branches/main`), no se escriben en el código. Hoy son «build + tests (con banco desechable)» y «guards de navegador (fuera de la tanda)»;
- cuenta **la última ejecución** de ese check: un re-run en curso tras el rojo es alguien curándolo;
- **sin push después:** `statusCheckRollup` es el de la punta, y un push nuevo trae checks nuevos;
- lleva **más de 2 h** desde el `completedAt` del rojo.

Línea: `ROJO|#3586|scrum-1954-ficha-silencio|en rojo hace 92.9 h|sin push desde el rojo|build + tests (con banco desechable): FAILURE`. La huella es `ROJO|#N|rama`, que no cambia de un repintado a otro.

**Fail-closed:** si `gh` no está, no tiene sesión, devuelve basura o el ruleset no tiene obligatorios → `AVERIA|no pude mirar los PR en rojo: …` y salida 2. Nunca «ninguno». En `sala.mjs`, `correrRojos` comprueba además que las líneas y la salida cuadran (0 sin líneas, 1 con `ROJO|`, 2 con `AVERIA|`); lo que no cuadra es avería.

**Lo que NO mira, dicho:** un PR cuya punta no tiene el check obligatorio (un push de bot no dispara el CI) no es un rojo y no sale. Tampoco entra en `main`, pero es otro defecto y le toca otro vigía.

**Coste:** 2 llamadas a `gh` por medida. La caché del plugin ya limita a una medida cada 3 min para las seis sesiones.

## ② La línea de la sala: «⛔ N PR en rojo >2h»

El plugin vive fuera del repo (`mods-yaqu`, que no es un repositorio git). Su fuente de verdad se tocó **in situ**, con copia previa (`register.js.bak-8dic-antes-de-1971`, `sala.test.ts.bak-8dic-antes-de-1971`):
- banda: `SALA · ⛔ 2 PR en rojo >2h · nada que atender · … · PR hoy: …`. Los rojos no se suman a «aviso(s) que atender» de los puestos;
- toast: «SALA: N aviso(s) que atender (⛔ N PR en rojo >2h sin push)»;
- `/sala` y `/panel`: la marca va arriba en negrita y cada `ROJO|#N…` se lista; en el panel van con ⛔, no con ❔;
- **fail-closed contra `_sala` viejo:** el plugin lee la fuente del `sala.mjs` que corre y, si no nombra `rojos.mjs`, pinta **`⛔ ? en rojo (el sala.mjs de _sala no mira rojos: ponlo al día con main)`**, no un silencio que parecería «ningún rojo».

Tests del plugin (`claude plugin test yaqu-sala`): **33 pass** (28 de antes y 5 nuevos). `claude plugin validate`: ✔.
Mutaciones en el plugin, las tres cazadas (2 fallos cada una): quitar el «?» sin medir; la marca siempre vacía; no reconocer nunca `rojos.mjs`.

**Plugin.** Mi primer parche llevaba un `\r` suelto dentro de un comentario (el here-string se comió la comilla invertida de `` `rojos.mjs` ``). `claude plugin validate` y `plugin test` dijeron «does not parse (55:8)». Lo arreglé en el mismo minuto: 0 CR sueltos, validate ✔. Durante esa ventana, una sesión que ARRANCARA habría cargado el plugin roto. Las vivas no recargan un plugin de marketplace.

## ③ SCRUM-1968 (marcador trabajando / esperando-robot / aparcadas): NO se integra aquí

Decidido: va en su ticket. Razones:
- 1968 cambia cómo se CLASIFICAN las sesiones (`parados.mjs` y el `state.json`), y esta pieza no toca nada de cómo se ven, se paran o se lanzan, que es lo que pedía el encargo;
- juntas harían un PR con dos fuentes (`gh` y el registro de sesiones) y dos riesgos;
- lo que 1968 necesita de aquí ya existe: «esperando-robot» es «PR abierto y sin rojo», y la mitad roja la da `rojos.mjs` (`--json`).

## ④ Probado EN ROJO

**Con PR rojos REALES** (`node scripts/equipo/rojos.mjs`, 2026-12-08T16:06Z, salida 1):

```
ROJO|#2881|scrum-523c-declaracion-dos-firmantes|en rojo hace 1030.6 h|sin push desde el rojo|build + tests (con banco desechable): FAILURE
ROJO|#3586|scrum-1954-ficha-silencio|en rojo hace 92.9 h|sin push desde el rojo|build + tests (con banco desechable): FAILURE
```

Control en el mismo instante: **#3587** (`scrum-1959-pagina-consultoria`) estaba en FAILURE desde las 15:58:45Z, 8 min antes. **No sale**, y es correcto: su dueño puede estar mirándolo. Saldrá a las 17:58Z si nadie empuja.

**Tests del repo** (`tests/scrum1971-rojos.test.mjs`, 7, y `scrum1357d-sala`, que ahora dobla `gh` con `ROJOS_GH`):
- lo ROJO se ve rojo: dos de >2 h, el más viejo primero, con su check y su conclusión;
- lo que no es un rojo sin dueño no hace ruido: recién caído, re-run en curso, verde, check NO obligatorio, rama que no es `scrum-*`, punta sin CI. Control: el recién caído sí sale cuando pasan las 2 h;
- `gh` ausente, sin sesión, ruleset sin obligatorios, lista que no es lista o HTML → AVERIA y 2;
- en la sala, el ROJO cuenta como aviso (1), va delante y no se come el VACIO de un puesto;
- `correrRojos`: cinco salidas que no cuadran → AVERIA;
- POR EFECTO: `sala.mjs` y `rojos.mjs` de verdad, con `gh` y el panel doblados: limpio → 0 y nada; rojo de 2,5 h → `ROJO|#3586…` y 1; `gh` con salida 4 → `AVERIA|…gh salió con 4` y 2.

**Mutaciones del repo, las cinco cazadas:**

| mutación | fallos |
|---|---|
| `sala.mjs` no añade las líneas ROJO | 2 |
| `sala.mjs` no llama a `rojos.mjs` | 1 |
| `rojos.mjs` toma la PRIMERA ejecución y no la última | 2 |
| `rojos.mjs` sin umbral de 2 h | 2 |
| `rojos.mjs` acepta un ruleset sin obligatorios | 1 |

Las mutaciones se corrieron a mano y no se declaran en `MUTACIONES_QUE_ME_TUMBAN`: cada una se paga en el CI de todos (SCRUM-935).

## Primer CI de #3589: ROJO, y su arreglo

«build + tests» cayó a las 17:06:17Z con 2 fallos, los dos míos:
- `scrum853` · **CENSO: un solo sitio lee la lista de obligatorios** (`scripts/vigia-atascados.mjs`). Mi `rojos.mjs` tenía su propia copia del lector. Ahora importa `checksObligatoriosDeReglas` de ahí, y su `null` («no la pude leer») sigue siendo AVERIA.
- `scrum1357e` · POR EFECTO de `aparcar.mjs`: corre `sala.mjs` de verdad y, sin `gh` doblado, el CI daba AVERIA. Ahora dobla `gh` con `ROJOS_GH`, igual que `scrum1357d`. Busqué los demás que lanzan `sala.mjs`: no hay más (`scrum1357f` sólo importa `aLineas`).

El `pre-push` no cazaba ninguno de los dos: ni están en su lista ni en `guards:entrada`, y la máquina iba demasiado cargada para la tanda entera. En local, con los cinco ficheros afectados: 65/65.

## Lo que queda FUERA (y de quién es)

- **Poner `_sala` al día con `main`** cuando esto entre. Mientras no se haga, la banda dice `⛔ ?`, a propósito. Lo hace S5 al ver el merge: `git -C D:/MILLONARIO/cobroFlash/_sala checkout --detach origin/main` tras un `fetch`.
- **#2881 lleva 43 días en rojo.** Saldrá en la banda hasta que alguien lo cure o lo cierre: es un rojo sin dueño de verdad, no ruido. Lo decide el orquestador y ya está en su cola. **#3586** es del carril de Javier, y lo ve el orquestador con él. Que salgan en la banda mientras tanto es lo que se busca (orquestador, mensaje del 8-dic).
- **Poner `_sala` al día** tiene el OK del orquestador (8-dic). Entre `bea841585` y main, `sala.mjs` no ha cambiado de formato: sólo han cambiado `parados.mjs` y `latido.mjs`.
- La mención a las 2 h en el issue #1241 y la línea en la página «Para ti» del fundador (puntos b y c de la auditoría) no entran en este ticket.
