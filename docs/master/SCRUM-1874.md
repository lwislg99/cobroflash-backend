# SCRUM-1874 · Versión declarada: una línea en cada registro nuevo (D) y el cotejo de ronda sin-version (C)

**Medido contra:** `origin/main` = `b627357327a4d595c8116baa38183ca967160fda` · 2026-11-27T08:12:16Z

Versión: mantenimiento (SCRUM-1859)

A9: sin fallo que generalice — el guard se vio nombrar al registro nuevo sin línea antes de darlo por bueno, y cada mutación tumbó su caso y sólo el suyo (5 de 5 VIVAS).

Puesto S5 (`scripts/equipo/**`, `.github/workflows/ci.yml` y `scripts/guards-entrada.mjs` son de S5, `docs/equipo/dos-equipos.md`
§3). Rama `scrum-1874-version-declarada`. Encargo del orquestador (26-nov, noche): construir **D + C** de la propuesta «PR sin
versión» de S5 (26-nov: 373 PR en 15 días, mediana apertura→merge 27 min, sólo 16 tickets con etiqueta `version-*`). A (mapa
obligatorio) sólo si C demuestra fugas frecuentes; B (token de Jira en el CI) no, mientras las etiquetas no sean la verdad.

## Qué hay

| Fichero | Qué es |
|---|---|
| `docs/equipo/version-en-curso` | UNA línea: `1.1 (SCRUM-1835)`. Cambia una vez por versión. No puede ser «mantenimiento». |
| `scripts/equipo/version-declarada.mjs` | D. Motor (`juzgarRegistro`, `registrosNuevos`, `medirRama`) + línea de órdenes. |
| `scripts/equipo/sin-version.mjs` | C. Cotejo de ronda: PR abiertos + ramas sin mergear contra la lista del orquestador. |
| `tests/scrum1874-version-declarada.test.mjs` | Los dos, en rojo primero; catálogo de 5 mutaciones. Corre en la tanda del obligatorio, como todo `tests/*.test.mjs`. |
| `.github/workflows/ci.yml` | Un PASO informativo en el job obligatorio (`continue-on-error` de paso), antes de `npm ci`. |

**Dos cambios sobre el encargo, y por qué:**

- **No es un job aparte, es un paso.** El vigía de `main` lee de `ci.yml` qué jobs son informativos (`jobsInformativosDelCI`,
  SCRUM-1643) y su test fija que son dos; un job nuevo obligaba a tocar el vigía y su lista. En el obligatorio ya están
  `fetch-depth: 0` y `origin/main`, que es lo que hace falta para saber qué registro es nuevo. Visto: con el job, `scrum1643`
  cayó (1 de 141); con el paso, los vecinos de `ci.yml` 97/97.
- **No está en `guards:entrada`.** `scripts/guards-entrada.mjs` es de **J3** (`docs/equipo/dos-equipos.md:201`, decisión del
  fundador en SCRUM-1556). Se escribió la línea, el carril lo dijo y se deshizo sin commitear. Queda pedido a J3 por el
  orquestador: añadir `tests/scrum1874-version-declarada.test.mjs` a `GUARDS` y `MINIMO` 17 → 18 (tarda ~1,6 s, sin `dist` ni
  base). Mientras, antes de empujar: `node scripts/equipo/version-declarada.mjs`.

## D · la regla

Todo `docs/master/SCRUM-*.md` que la rama CREA lleva, al principio de una línea, `Versión: 1.1 (SCRUM-1835)` (la del fichero) o
`Versión: mantenimiento (SCRUM-1859)`. Se aceptan también `Versión: 1.1` y `Versión: mantenimiento` a secas, y la forma en negrita
`**Versión:**`. No pasan: sin línea, dos líneas, otra versión (una pieza atribuida a una versión cerrada falsea el panel igual que
una sin atribuir), la 1.1 con otro ticket, texto libre, y la línea citada en mitad de una frase.

«Nuevo» se le pregunta al CAMBIO, no al registro (la lección de SCRUM-1340): añadido desde la base de la rama (`baseDeLaRama`, el
motor de SCRUM-533/723) + sin rastrear. Un registro viejo con un tramo nuevo NO se acusa. Sin base resoluble: NO PUDE MIRAR, salida 2.

**INFORMATIVO hasta el 4-dic-2026.** La línea de órdenes sale 0 aunque falten líneas (en el CI, un `::warning` por fichero, que
GitHub enseña en el resumen del PR); el test sobre el árbol real sólo cuenta, como diagnóstico. Pasar a obligatorio es
`OBLIGATORIO = true` en `version-declarada.mjs`, en su PR, cuando se haya medido cuántos no declaran.

## C · el cotejo

    node scripts/equipo/sin-version.mjs --lista <fichero>  [--todas]

La lista la genera el orquestador de Jira: una línea por ticket, clave primero (`SCRUM-1835 1.1`), `#` y vacías se ignoran; una línea
sin clave es ERROR (salida 2), y una lista vacía también (todo saldría «sin versión» y sería la lista la que falla). Sin `gh`, salida 2:
no se informa sólo de ramas. Reusa `instantanea`/`alcanzabilidadDe`/`suelo` de `ramas:sin-mergear` y `numeroDeRama`. Salida en dos
bloques, PR primero: `PR #N (scrum-M) sin versión declarada, edad X`, con una columna de ayuda que dice si el registro de la rama
declara (D). Las ramas sin número salen aparte: no se pueden cotejar.

## Rojo

Los casos de repositorio corren en `os.tmpdir()` (fuera del árbol, SCRUM-824) con un `main` propio. El que decide: una rama que
crea `SCRUM-9.md` (commiteado, sin línea), `SCRUM-10.md` (bien) y `SCRUM-11.md` (sin rastrear, sin línea), y toca el viejo
`SCRUM-1.md`. La línea de órdenes, con `--anotar` (lo que pasa el paso del CI), sale 0 (informativo) y escribe `registros NUEVOS ... 3 · declaran 1 ·
sin declarar 2` y un `::warning file=docs/master/SCRUM-9.md::SCRUM-1874 · sin línea «Versión:»…` (y otro para el 11); al viejo no
lo nombra. Sin `main` ni `origin`: NO PUDE MIRAR, salida 2. CONTROL: una rama sin registros nuevos da 0 y sale 0.

Mutaciones: catálogo → tests/scrum1874-version-declarada.test.mjs

| # | Mutación | Cae (sólo ése) |
|---|---|---|
| ① | `--diff-filter=A` → `AM` (el viejo tocado cuenta como nuevo) | «un registro NUEVO sin línea se NOMBRA; uno viejo tocado, no» |
| ② | los sin rastrear se pierden | el mismo |
| ③ | no se compara QUÉ versión | «juzgarRegistro: sin línea, otra versión…» |
| ④ | sin base, «0 nuevos» en vez de ciego | «sin base de la rama: NO PUDE MIRAR» |
| ⑤ | la rama pisa la fila del PR abierto | «cotejar: PR y rama se cuentan UNA vez…» |

Base sin mutar: 0 caídos. Las 5 VIVAS, cada ancla casa una vez, restauradas y comparadas byte a byte (guion de un solo uso en el tmp
del job, no en el árbol), sobre el commit `b537907a0`; repetidas tras la cura de abajo, mismo resultado. Tanda del fichero: 9/9,
~1,6 s.

De paso, cazado por `guards:entrada` antes del push: `scrum723` (referencia MÓVIL) acusó al test y al script por NOMBRAR la punta
de `main` en dos cadenas (un `rev-parse` en el caso del árbol real y el texto del motivo de «sin base»). Curado sin tocar el
guard: el caso pregunta a `baseDeLaRama` y las dos cadenas ya no nombran la referencia. Después: `guards:entrada` 17/17 (186
tests); los 5 de árbol entero de SCRUM-1560, 38/38; `meta-guard-mutaciones --solo-censo`, salida 0.

Ensayo de C contra el remoto real (27-nov, lista de 2 tickets): 12 PR abiertos, 166 ramas sin mergear, 8 s. De ahí el orden de la
salida: los 11 primeros «sin versión» eran ramas de más de 120 días que tapaban los PR; ahora salen en dos bloques, PR primero.

## El rojo del primer CI (#3489, run 45965247366, punta `64ab595ca`)

3 fallos de la tanda, los tres por el test nuevo, y su arrastre en el meta-guard parte 2 (`scrum864c` CIEGO: su base salía roja):

- `scrum702`: 25 ficheros leyendo una señal del entorno con tope 24. El test nombraba `GITHUB_ACTIONS` para pasárselo al hijo, y
  el script lo leía. Ahora va por argumento: `--anotar`, que pone el paso del CI. Ninguno de los dos lee el entorno.
- `scrum864c`: dos `mkdtempSync` que no se borraban si caía un `assert`. Ahora son `temporal()` (`tests/_temporal.mjs`), que
  borra al salir.
- `scrum824`: `escribir(dir, …)` escribe en una carpeta que le llega por parámetro, y el censo no atraviesa la llamada. Se
  declara en `SIN_PROBAR_CONOCIDOS` con su motivo, como 951d y 1540 (cada ticket declara su propia línea en su PR).

Visto en local tras la cura: 702 + 824 + 864c + 723 + 1643 + 710b + el de este ticket, 58/58; las 5 mutaciones siguen VIVAS.
Ningún guard se ha tocado (regla 41): sólo se ha añadido la declaración propia en el censo de 824.

## Lo que NO dice esto

- Que la versión declarada sea la VERDADERA: el guard mide declaración, como `**Medido contra:**` (SCRUM-811 lo discute igual).
- Que los registros de antes estén atribuidos: la regla es para los nuevos.
- El cuerpo del PR no se mira: la línea va en el registro (decisión del orquestador).
- Huecos de carril que no puedo cerrar yo: `docs/equipo/version-en-curso` no tiene fila en §3 (`carriles.mjs de` → «nadie lo
  reclama»), y SCRUM-1874 no lleva etiqueta `area-…`, que es lo que da el dueño de su test (§3, «el test de un ticket»). Las
  dos van al orquestador.

## SCRUM-1874b · la fila de `docs/equipo/version-en-curso` en §3 (S0, solo docs)
**Medido contra:** `origin/main` = `e602f08946427f3300970666070182e799f484e3` · 2026-11-28T09:07:17Z
A9: comprobación → `tests/scrum1295-carriles.test.mjs`

Sesión S0, encargo del orquestador del 28-nov-2026. Cierra el primer hueco de «Huecos de carril» de arriba.

- **Antes:** `node scripts/carriles.mjs de docs/equipo/version-en-curso` → «sin fila en §3: nadie lo reclama».
- **Cambio:** una fila en `docs/equipo/dos-equipos.md` §3.3, debajo de la de las normas comunes. Dueño **S0**. El
  script que la lee, `scripts/equipo/version-declarada.mjs`, sigue siendo de S5 por `scripts/equipo/**`.
- **Después:** `carriles.mjs de` → «S0 (puesto) · docs/equipo/dos-equipos.md:159». `carriles.mjs generar` reescribe
  `.claude/carriles.json` y `.claude/rules/carril-s0.md`. En el json solo cambian el sha de la tabla, los números de
  línea de las filas que bajan una, y la regla nueva. Después, `carriles.mjs comprobar` → «IGUAL a la tabla».

**El segundo hueco, cerrado fuera de esta rama:** la etiqueta `area-s5` de SCRUM-1874 la puso el orquestador el 27-nov
(etiquetas `area-s5`, `equipo-luis` e `instrumentos`; lo dice él el 28-nov, y no lo he leído en Jira).

## SCRUM-1874c · la medida, y la lista de versiones ABIERTAS (S5)
**Medido contra:** `origin/main` = `13b8c10dd841b4f96b542567003c475088c9d1c1` · 2026-12-23T07:45:00Z
A9: comprobación → `tests/scrum1874-version-declarada.test.mjs`

Encargo del orquestador del 23-dic-2026 (delegación, SCRUM-1656 c.21978). La semana informativa acabó el 4-dic sin que nadie
midiera. Medido ahora (SCRUM-1874 c.24052): de los 193 registros creados en `main` desde el 28-nov, **20 pasaban la regla**; 87 no
llevaban línea y 86 la llevaban y se rechazaban, casi todos por nombrar otra versión. La regla suponía UNA versión en curso y el
equipo construye varias a la vez.

**Decisión:** ni aceptar cualquier nombre (se perdería cazar la versión cerrada, que es para lo que sirve) ni obligatorio hoy.

- `docs/equipo/version-en-curso` pasa de una línea a una **lista de versiones abiertas**, una por línea y sólo el número (el
  repositorio es público). Hoy `2.1` y `2.2`: las del panel del orquestador con número y estado distinto de cerrada. El bloque de
  tareas de Javier está abierto, pero no es una versión y no tiene número.
- La regla: `Versión: <una de la lista>` o `Versión: mantenimiento (SCRUM-1859)`. Una cerrada o desconocida se marca. El ticket
  detrás del número se admite, pero sin ticket en la lista **no se contrasta**.
- Lista vacía, con una repetida o con algo que no sea un número: NO PUDE MIRAR, salida 2.
- `node scripts/equipo/sin-version.mjs --semana` (sin lista de Jira ni `gh`): % por día de los últimos 7, cada registro juzgado con
  las abiertas de SU merge. Un día sin registros sale como tal, no como 0 % ni 100 %. Primera lectura: 2 de 51 (4 %), 0 días de 7 por
  encima del 90 %.
- **Sigue INFORMATIVO** (`OBLIGATORIO = false`). Obligatorio: 7 días seguidos por encima del 90 % y aviso previo al equipo J; lo
  decide el orquestador.

**Rojo**, con el código de antes: el caso «la LISTA de abiertas» cae (1 de 10) porque un fichero de dos líneas daba NO PUDE MIRAR,
salida 2. Con la cura, 11 de 11. El catálogo pasa a 7: ③ con el ancla nueva, ⑥ (sólo cuenta la primera de la lista) y ⑦ (la semana
juzga con la lista de hoy). Las 7 VIVAS, cada una tumba su caso;
② y ③ tumban además los casos nuevos, que ejercen lo mismo.

Mutaciones: catálogo → tests/scrum1874-version-declarada.test.mjs

Antes de empujar cayeron dos por el test nuevo, y se curó el test: `scrum710b` (un array con números en la misma línea; ahora uno
por línea) y `scrum723` (medía contra `main` por su nombre; ahora contra un SHA, como en el uso real).

**Pendiente, de otros carriles:**

- **J3:** `tests/scrum1874-version-declarada.test.mjs` en `GUARDS` de `scripts/guards-entrada.mjs`, y `MINIMO` de 17 a 18. Etiqueta
  `aviso-a-javier` en SCRUM-1874.
- **S0:** la fila de `docs/equipo/version-en-curso` en `docs/equipo/dos-equipos.md` §3.3 dice «UNA línea, la versión en curso» y ya
  es una lista.
- El comentario del paso en `.github/workflows/ci.yml` sigue diciendo «hasta el 4-dic-2026»: es sólo texto (el modo lo imprime el
  script) y se cambia en el PR que lo haga obligatorio, que toca ese paso.

## SCRUM-1874d · la racha de 7 días, contada por el instrumento (S5)

**Medido contra:** `origin/main` = `223e2764d14279c432ff7422d76d96d2ad43e590` · 2026-12-24T01:55:44Z

A9: comprobación → `tests/scrum1874-version-declarada.test.mjs`

El paso a obligatorio pide 7 días seguidos por encima del 90 %, y un día sin registros no cuenta ni rompe la racha (orquestador, c.24067). `--semana` contaba días de calendario: con un fin de semana vacío nunca daría 7. Ahora `rachaDe` la cuenta hacia atrás desde ayer, saltando los días vacíos, y mira más atrás de la semana sólo si nada la corta antes. Hoy no entra: está a medias.

**Primera lectura:** semana 8 de 104 (8 %) · racha 0 de 7, la corta el 23-dic. No se pasa a obligatorio.

**Rojo primero:** el test pide `rachaDe` y no existía. Mutaciones: catálogo → `tests/scrum1874-version-declarada.test.mjs`

## SCRUM-1874e · los dos comentarios que seguían contando la regla vieja (S5)

**Medido contra:** `origin/main` = `1645031220352c18d632d13c7b314213939e3cf3` · 2026-12-24T03:56:24Z

A9: sin fallo que generalice — son dos comentarios que se quedaron atrás en 1874c; ningún programa los lee.

Solo texto; ninguna orden ni condición cambia.
- `.github/workflows/ci.yml`, comentario del paso «Versión declarada»: decía «INFORMATIVO hasta el 4-dic-2026» y «la de version-en-curso». Ahora dice que no tiene fecha de fin, que vale una de la lista y cuándo pasa a obligatorio (c.24053 y c.24067).
- `docs/equipo/dos-equipos.md` §3.3, fila de `docs/equipo/version-en-curso`: decía «UNA línea»; es la lista de versiones abiertas. La fila es de S0; la cede el orquestador en el encargo z10 del 24-dic.

**Sigue abierto:** pasar a obligatorio (racha 0 de 7 en 1874d) y el test en `guards-entrada.mjs`, que es de J3.
