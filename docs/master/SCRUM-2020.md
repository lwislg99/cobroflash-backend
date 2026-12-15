# SCRUM-2020 · la mesa de la cerradura de carril acepta los puestos de `PUESTOS`, no una lista escrita a mano (J6) · 15-dic

**Medido contra:** `origin/main` = `ae214b02697cd1f6bd7391e2db38491f6489cdc1` · 2026-12-15T13:15:30Z (`date -u` al hacer el `fetch`; cabecera `Date:` de GitHub al escribir esto: 2026-12-15T13:20:57Z, con main sin moverse)

Versión: 1.8
Carril J6 (etiqueta `area-j6`): `.claude/hooks/carril.mjs` es J6 (`docs/equipo/dos-equipos.md:234`, patrón `.claude/hooks/**`), consultado con `node scripts/carriles.mjs de` ANTES de la primera escritura. `scripts/_carriles.mjs` es de S0 (`dos-equipos.md:192`): se importa, no se edita. Pedido por la S0 del equipo de Luis con el visto de su orquestador (11-dic), en la descripción del ticket.

## PASO 0

0 commits en `origin/main` con «SCRUM-2020»; 0 ramas de 190 casan `refs/heads/scrum-2020` (positivo de la misma lista: `claude/pr-1190-20260915-1027` → 1); `gh pr list --state all --search 2020` devuelve 3 PR, ninguno de este ticket (#2020 es SCRUM-1299); sin `docs/master/SCRUM-2020.md`; el ticket, sin comentarios. SCRUM-2019 sí está en main (merge `0c4b8b744`, PR #3632): `PUESTOS` ya lleva S6 y S7 (`scripts/_carriles.mjs:27`).

## Rojo primero (`tests/scrum2020-la-mesa-acepta-los-puestos-de-carriles.test.mjs`, 4 casos, contra el hook de main)

Salida 1, `ℹ tests 4 · pass 0 · fail 4`. Literal:

    ✖ SCRUM-2020 ① · cada puesto de PUESTOS, y ORQ, es una mesa válida
      AssertionError [ERR_ASSERTION]: mesa {"puesto":"S6","nombre":"sesion-6"}: puesto «S6» no válido
    ✖ SCRUM-2020 ② · lo que no es un puesto exacto sigue siendo una mesa rota
      (cae en su control positivo: `{"puesto":"S7"}` → 'puesto «S7» no válido')
    ✖ SCRUM-2020 ③ · la ayuda sin identidad nombra los puestos de PUESTOS, no una lista escrita
      AssertionError [ERR_ASSERTION]: la ayuda no dice (S0…S7):
    ✖ SCRUM-2020 ④ · de punta a punta: mesa S7 edita su carril (0); mesa S9 para (2)
      AssertionError [ERR_ASSERTION]: mesa S7 editando lo suyo: ⛔ SIN IDENTIDAD: el .yaqu-puesto.json de tu carpeta está roto (puesto «S7» no válido).

## El arreglo (`.claude/hooks/carril.mjs`)

- La comprobación de la mesa ya no es `/^(S[0-5]|J[1-6]|ORQ)$/`: es `PUESTOS_DE_MESA.has(p)`, con `PUESTOS_DE_MESA = new Set([...PUESTOS, 'ORQ'])`. **La lista sale de `PUESTOS` de `scripts/_carriles.mjs`**, por el mismo `import` que el hook ya tenía de ese fichero (línea 22: sólo se añade el nombre). `ORQ` va aparte y lo dice el comentario: es el orquestador, no un puesto de carril.
- Con un `Set` la comparación es de igualdad exacta: no hay expresión que anclar, y `S70`, `JS1`, `s7`, `' S7'` o un número no pasan (② los prueba, con su positivo `S7` en el mismo molde).
- La ayuda de `sinIdentidad` decía `(S0…S5)` y `(J1…J6)` escritos a mano: ahora dice `(${RANGO_S})` y `(${RANGO_J})`, el primero y el último de cada equipo en `PUESTOS` (hoy `S0…S7` y `J1…J6`).
- Nada más cambia: ni `puestoDeNombre`, ni la discrepancia carpeta/nombre, ni el fallo cerrado de SCRUM-1506d (sus 5 casos siguen en verde).
- **Coste de arranque** (el hook corre en cada herramienta de cada sesión): 10 lanzamientos con una lectura por stdin, antes 96–145 ms (mediana ~111), después 91–126 ms (mediana ~97). Sin aumento medible: dentro del ruido, y no se carga ningún módulo nuevo.

## Verde después

El test nuevo y los cinco que ya cubren el hook (`tests/scrum1295-carriles.test.mjs`, `tests/scrum1298b-latido-arbol-de-arranque.test.mjs`, `tests/scrum1506c-jv-jn-por-su-forma.test.mjs`, `tests/scrum1506d-cerradura-falla-cerrada.test.mjs`, `tests/scrum2019-puestos-s6-s7.test.mjs`): salida 0, `ℹ tests 34 · pass 34 · fail 0 · skipped 0` (los ✔ anclados a inicio de línea, 34: cuadran con el total). Poblaciones que imprime el test nuevo: ① 15 mesas válidas (S0…S7, J1…J6 y ORQ), de `PUESTOS` (14) + ORQ; ② 15 mesas rotas, todas «no válido»; ④ 4 lanzamientos del hook (S7 en lo suyo → 0 · S7 en lo de J1 → 2 · S6 en un fichero sin dueño → 0 · S9 → 2). El de 1506d sigue diciendo «12 puestos editando lo suyo».

④ no edita nada: el hook es PreToolUse y sólo decide; la «edición» de `public/consultoria/index.html` (carril de S7) es la ruta que se le pasa por stdin. El fichero no se abre.

## Mutaciones

Mutaciones: catálogo → `tests/scrum2020-la-mesa-acepta-los-puestos-de-carriles.test.mjs`

Tres declaradas en `MUTACIONES_QUE_ME_TUMBAN`, aplicadas con `correr` + `aplicarUna` de `scripts/meta-guard-mutaciones.mjs` (base limpia: 4 pasados, 0 caídos, 0 saltados): **3 de 3 VIVAS**. La vuelta a `S[0-5]` tumba ① (y dos colaterales: ② y ④); aceptar la mesa en mayúsculas y sin huecos tumba ②; el rango de S escrito a mano (`'S0…S5'`) tumba ③. `git status --porcelain` vacío después.

## Errores míos

- Consulté `carriles.mjs de` antes de escribir, pero para las dos rutas NUEVAS (el test y este registro) contestó «NO-PUDE-MIRAR… si la vas a CREAR, `--nueva`», y no lancé `--nueva` hasta después de escribirlas. Los dos son míos (el test, por la etiqueta `area-j6` de SCRUM-2020, `dos-equipos.md:185`; el registro, `dos-equipos.md:228`), pero la consulta llegó tarde: la sexta de la familia de SCRUM-1218d. Va a mis cicatrices.
- Crucé el aviso de 115k (A19) ya en el arranque: 114.731 al acabar la lectura y 119.135 al acabar Jira; la siguiente cifra, tras el rojo, el arreglo y las mutaciones, fue 168.774.

A9: comprobación → `tests/scrum2020-la-mesa-acepta-los-puestos-de-carriles.test.mjs`
