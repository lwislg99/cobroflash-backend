# SCRUM-2091 · Los ocho cambios de norma de la retro del 11-dic-2026, escritos donde tocan

**Medido contra:** `origin/main` = `198af42dc36be951019b7b546541d5dc3ebb681a` · 2026-12-17T19:06:20Z (cabecera `Date:` de `gh api -i zen`)
A9: sin fallo que generalice — solo se escriben normas ya adoptadas; el tropiezo de la tanda fue un barrido de disco demasiado ancho al buscar la lista, parado a los 2 minutos y sin efecto en nada

**Carril:** S0 (normas) · **Gate:** sin gate · solo docs

## De dónde salen, con su localizador

La lista vive fuera del repositorio: `retros.json` del panel del orquestador de Luis, campo `cambiosNormas`, retro
del 2026-12-11T18:14:06Z. No estaba en ningún ticket, así que se copia aquí literal:

1. «Un sí fuera del permiso fijo es una línea ESCRITA del fundador; un clic en el Puente no lo es. Mientras no
   llega, el PR espera en borrador.»
2. «Correr "npm run pre-push" antes del PRIMER commit de cada tarea, y añadirle dos comprobaciones (411 y 719, unos
   15-20 s más); las demás van al CI. Sigue siendo voluntario, para no frenar cada subida.»
3. «El examen ciego del otro equipo va a toro pasado: nunca frena. Cada hallazgo entra como ticket con dueño y
   fecha.»
4. «Al juntar ramas, los registros se comprueban antes de subir; el robot no sube si falla.»
5. «Alarma de equipo parado y entregas por mensaje al orquestador.»
6. «El robot @claude diagnostica; el arreglo lo lanza el orquestador del equipo dueño del PR, y lo deja dicho en el
   PR.»
7. «Al relevar, cada PR del traspaso se comprueba en GitHub antes de repetirlo.»
8. «Nada se declara "verde" con pruebas parciales: o tanda entera, o "verde dirigido".»

Quién los adoptó:

- **Luis, los ocho:** tarjeta `retro-11dic`, respuesta «adoptar», `eventos.log` del panel, 2026-12-11T18:47:41.541Z.
- **Javier, del 1 al 6:** los transcribe su orquestador en «Entre CEOs» (2026-12-11T18:28:56Z, «ADOPTA LOS 6 cambios
  de vuestra lista»); el 2 ya cambiado y la condición del 3, a las 18:49:31Z. El 7 y el 8 no constan adoptados por
  él: a su equipo se le proponen.

## Qué había ya en `main` y qué entra

| # | qué había en `main` | qué entra | dónde |
|---|---|---|---|
| 1 | la regla del sí escrito, en `nunca-mas.md` §3 | el PR espera en borrador | A24 |
| 2 | «antes de cada push», en A4 | «y antes del primer commit»; sigue siendo voluntario | A4 |
| 3 | nada | entero | A13, paso 1 |
| 4 | el mecanismo (SCRUM-2039b, PR #3666) y la lección en `nunca-mas.md` §8 | la línea en la norma, que enlaza | A4 |
| 5 | las entregas por mensaje, en A8 | la alarma, que vive en el panel | A8 |
| 6 | nada | entero | A24 |
| 7 | nada | entero | A19.1, qué lleva el traspaso |
| 8 | nada | entero | A6 |

A11 lleva la línea que dice dónde está cada uno. De paso: `nunca-mas.md` §8 decía «El mecanismo. Ninguno todavía», y
dejó de ser cierto el 11-dic con el PR #3666; corregido.

**Lectura de la S0, no palabras de la retro:** en el 8, «la tanda entera» es hoy el check obligatorio del CI, porque
desde SCRUM-2075 (15-dic) la suite completa no se corre en local.

## Lo que NO cubre

- **La mitad de código del cambio 2 no está hecha.** `scripts/pre-push.mjs` no corre `scrum411-exports-inalcanzables`
  ni `scrum719-el-suelo-de-los-doce` (medido sobre el SHA de arriba: cero apariciones). Lo lleva la S5 en
  SCRUM-2088; la norma no dice que estén.
- El mecanismo del 1, del 3, del 6, del 7 y del 8 es que alguien los cumpla: ningún guard los mira.
- El resumen que pide `retro.md` §4 (`docs/equipo/retros/2026-12-11.md`) no existe y no se ha encargado.

## Aceptación → dónde se ve

| aceptación | dónde se ve |
|---|---|
| los ocho cambios, en su sitio y con su fuente | `docs/equipo/00-normas-comunes.md`, marcas *(Retro, 1.)* a *(Retro, 8.)* |
| no se repiten reglas del máster | ninguna línea nueva enuncia una; la 41 ya estaba citada en A6 |
| no se inventa ninguna norma | la lista literal de arriba, contra la tabla |

## Pruebas (verde dirigido, no la tanda entera)

- Los ocho ficheros de test que leen estas normas o su mecanismo (`scrum996`, `996d`, `1484c`, `899c`, `1294`,
  `2064`, `2066`, `2039b`): 86 tests, 86 en verde, 0 saltados.
- `norma.mjs --arranque`: 27.226 B de 82.243 B, el 33 % (la horquilla de `scrum996` es 28-40 %).
- `npm run pre-push` antes del primer commit (el cambio 2, aplicado a su propia rama): 39 ficheros, salida 0.
- `scrum411` y `scrum719`, a mano: 62 tests, 62 en verde.
