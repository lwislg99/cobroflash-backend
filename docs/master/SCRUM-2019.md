# SCRUM-2019 · Dos puestos nuevos (S6 cliente de pruebas, S7 diseño y marca), la norma de la retro y la investigación de puestos

**Medido contra:** `origin/main` = `5d81945ada95ed5c6ba06b4011c4a4bc9369e1b6` · 2026-12-11T07:20:54Z
A9: comprobación → `tests/scrum2019-puestos-s6-s7.test.mjs`

**Fecha:** 11-dic-2026 · **Carril:** S0 (normas, carriles y consultoría) · **Gate:** commit LOCAL; el push lleva GO
nominal del fundador (encargo del orquestador)

**Skill UI:** no cargada · no se toca ninguna pantalla ni estilo: `public/consultoria/` sólo se nombra para darle dueño en la tabla de carriles

## La orden, con su localizador

Decisión del fundador, eventos.log, tarjeta `decision-puestos`, 2026-12-11T07:32:10.730Z, literal con sus erratas:
«vale pero haz una investigacion ams profunda de peustso o si pdoemos dividir trabajo para estar mas especializado
y hacerlo mejor. peor si esos 3 putnos que me propones hazlos y caundo ahgan al retrao que cambie el equipo en vivo
visualmente y se poingan todos en reodndel sabes? y leugo resumen de la retro y tambien una pestaña de rtetros y un
boton apra poder hacer rentro o programarla para ucando quiera que te arpere?? y en cuanto añadas los nuevos peustos
ponlos tambein visualmente en el equopio en vivo y a trabajar». Responde a la tarjeta del orquestador que proponía
S6 (cliente de pruebas), S7 (diseño y marca) y la retro de los viernes. Añadido del fundador (eventos.log, chat,
2026-12-11T07:34:37.690Z), que el orquestador pasó a la S0: un puesto de IA y si puede ser «una IA sólida de
verdad».

**Lo que NO es de este ticket:** todo lo VISUAL (el equipo en vivo, el corro durante la retro, la pestaña de
retros, el botón y la programación). Es del panel, fuera del repo. Lanzar las sesiones tampoco: la lista blanca
del lanzador vive en la carpeta instalada, que sólo toca el fundador (SCRUM-1549 §5).

## Lo que cambia

| fichero | qué |
|---|---|
| `docs/equipo/sesion-6.md`, `sesion-7.md` | las dos fichas nuevas: identidad, carril, qué NO hace, regla propia, cómo se mide y trampas previstas |
| `docs/equipo/dos-equipos.md` | §2.1: S6 y S7. §3.1: `emailLayout.ts` → S7. §3.2: `consultoria/` → S7. §3.3: `retro.md`, `propuesta-puestos.md` y `retros/` → S0. §4: `area-s6` y `area-s7`. §7.6: la landing, pendiente de los dos jefes |
| `scripts/_carriles.mjs` | las ocho expresiones de puesto `S[0-5]` → `S[0-7]`, y `PUESTOS` con S6 y S7 |
| `.claude/carriles.json`, `.claude/rules/carril-*.md` | REGENERADOS con `node scripts/carriles.mjs generar` (nace `carril-s7.md`; S6 no tiene ficheros propios y no tiene regla) |
| `docs/equipo/retro.md` | la norma de la retro |
| `docs/equipo/00-normas-comunes.md` | UNA línea en A11 que remite a `retro.md`, marcada **SIN FIRMAR** |
| `docs/equipo/propuesta-puestos.md` | la investigación, con la tabla y las cinco líneas para el fundador; con los dos añadidos del fundador que pasó el orquestador: el puesto de IA (07:34:37Z) y el de ciberseguridad (07:49:07Z, §3bis) |
| `tests/scrum2019-puestos-s6-s7.test.mjs` | los nombres de S6/S7, que no quede ningún `[0-5]` de puesto en `_carriles.mjs`, las fichas y la cerradura como proceso |

## Tres decisiones del reparto (orquestador de Luis, 11-dic, por delegación; MI LECTURA medida antes)

1. **La landing NO pasa a S7.** Es de J3 (`dos-equipos.md`:148 en `5d81945ad`), que la tocó el 24-nov (`cb97551fe`).
   Cambiar de dueño un fichero del otro equipo es de los dos jefes: va a §7.6.
2. **De los correos, S7 sólo se queda con `emailLayout.ts`** (el layout de marca); `email.service.ts`, con la lógica y
   los textos, sigue en S1. Lo importan `email.service.ts` (S1) y `auth.service.ts` (J3).
3. **La línea 40 de `.claude/hooks/carril.mjs` es de J6** (`.claude/hooks/** → J6`). No se toca aquí: se abre ticket
   `area-j6`. Hasta que lo cambie, una MESA (`.yaqu-puesto.json`) con S6 o S7 sale «mesa rota» y para; por NOMBRE
   (`sesion-6`, `sesion-7`, `s6-…`, `s7-…`) ya funcionan.

## La comprobación del hook (proceso + stdin, como lo lanza Claude)

Sonda en el árbol de la rama, con el nombre de sesión en el transcript y sin mesa: **14/14 como se esperaba**.

| sesión | fichero | esperado | dio |
|---|---|---|---|
| sesion-6 | `public/consultoria/index.html` | PARA | PARA («es de S7») |
| sesion-6 | `src/app.ts` | deja | deja (contenedor de S1) |
| sesion-6 | `src/core/flags.ts` | PARA | PARA |
| sesion-6 | `docs/equipo/sesion-6.md` | deja | deja |
| sesion-7 | `public/consultoria/index.html` | deja | deja |
| sesion-7 | `src/modules/messaging/domain/emailLayout.ts` | deja | deja |
| sesion-7 | `src/modules/messaging/domain/email.service.ts` | PARA | PARA («es de S1») |
| sesion-7 | `public/index.html` | PARA | PARA («es de J3») |
| sesion-7 | `public/dashboard/js/homeView.js` | PARA | PARA («es de S2») |
| s7-11dic | `public/consultoria/consultoria.css` | deja | deja |
| sesion-2 | `public/consultoria/index.html` | PARA | PARA («es de S7») |
| sesion-2 | `public/dashboard/js/homeView.js` | deja | deja |
| sesion-1 | `src/modules/messaging/domain/emailLayout.ts` | PARA | PARA («es de S7») |
| sesion-8 | `public/consultoria/index.html` | PARA | PARA (SIN IDENTIDAD) |
| mesa S7 + sesion-7 | `public/consultoria/index.html` | — | PARA: «puesto «S7» no válido» (la línea 40, de J6) |

**Control:** con el `_carriles.mjs` de `origin/main`, `puestoDeNombre` da `null` para `sesion-6`, `sesion-7` y
`s7-x` (y `S5`/`J6` para los de siempre): sin este cambio, S6 y S7 habrían arrancado SIN IDENTIDAD y la cerradura,
que falla cerrada, no les habría dejado editar nada.

## Lo que me salió mal (y lo cazaron mis propias medidas)

- Esperé que `sesion-6` PARARA en `src/app.ts`, y dejó. El hook estaba bien: `src/app.ts` es CONTENEDOR (cualquier
  puesto añade su bloque). El fallo era mi expectativa.
- El primer recorte de comentarios del test (una regex de bloque `/*…*/`) se tragaba la primera expresión del
  código, porque los comentarios de `_carriles.mjs` citan globs como `src/modules/invoicing/**`. La población dio 7
  con 8 en el fichero, y el suelo lo paró. Ahora recorta por líneas.

## Lo que NO cubre (huecos que quedan, cada uno con su dueño)

- **La mesa con S6/S7:** `.claude/hooks/carril.mjs:40` (J6), ticket aparte.
- **La lista blanca del lanzador** (`config.json` de la instalación): la añade el fundador. Sin ella, `sesion-6` y
  `sesion-7` no se pueden lanzar con `sesion.mjs`.
- **Otros `S0-S5` fijos fuera de mi carril**, medidos con `git grep` el 11-dic: `scripts/equipo/parados.mjs:89`
  (`PUESTOS_DEL_EQUIPO`, S5), `scripts/_censo-gemelo-crudo.mjs:557` (S3) y `RE_AVISO` de
  `tests/scrum1294-a9-leccion-en-a10.test.mjs:42` (`cicatriz (S[0-5]|J[1-6])`: un aviso de S6/S7 a su cicatriz
  fallaría). Se avisan al orquestador; ninguno impide arrancar.
- **El hueco de la rama de S5:** `scrum-1956f-h6-ciego` (sin mergear) también toca `dos-equipos.md` §3.3 y
  `.claude/carriles.json`; quien entre segundo regenera (`node scripts/carriles.mjs generar`), no resuelve a mano.
- **Las cifras de Jira de `propuesta-puestos.md`** son del 11-dic y caducan; cada una lleva su consulta.
