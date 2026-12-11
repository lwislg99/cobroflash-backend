# Propuesta de puestos — ¿partir el trabajo para especializarlo más?

11-dic-2026 · SCRUM-2019 · S0, sobre `origin/main` = `5d81945ad`. Es una PROPUESTA: no cambia ningún
carril. Los carriles los cambia `dos-equipos.md` §3, y sólo con decisión.

**La pregunta del fundador** (eventos.log, tarjeta `decision-puestos`, 2026-12-11T07:32:10.730Z): «haz una
investigación más profunda de puestos o si podemos dividir trabajo para estar más especializado y hacerlo
mejor». **Y su añadido** (eventos.log, chat, 2026-12-11T07:34:37.690Z): «¿quizás un puesto especializado sólo
en IA y que se dedique a sacar exámenes y mejorar nuestra IA? ¿Crees que pueda llegar a ser una IA sólida de
verdad?»

**Cómo se hizo.** Un agente (sonnet) midió Jira y buscó fuera; la S0 repitió tres de sus cifras (abiertos de
`area-s1`, cola sin área y resueltos de `area-s3`: las tres iguales), comprobó en el repo una que citaba
(SCRUM-1949, «de 78 a 21») y corrigió una que no encontró (H6, abajo). Las cifras de Jira son del 11-dic-2026 y
caducan: cada una lleva la consulta para volver a medirla.

## 1 · Lo que dice Jira (11-dic-2026)

Todas las consultas empiezan por `project = SCRUM AND`. «Abiertos» = `statusCategory != Done`; «en curso» =
`statusCategory = "In Progress"`; «creados 30 d» = `created >= -30d`; «resueltos 30 d» =
`statusCategory = Done AND statusCategoryChangedDate >= -30d`. Siempre con `labels = area-X`.

| área | abiertos | en curso | creados 30 d | resueltos 30 d |
|---|---|---|---|---|
| S0 | 11 | 3 | 8 | 6 |
| S1 | 57 | 9 | 58 | 45 |
| S2 | 34 | 7 | 55 | 51 |
| S3 | 10 | 1 | 11 | 9 |
| S4 | 30 | 6 | 47 | 33 |
| S5 | 17 | 3 | 17 | 10 |
| J1 | 28 | 7 | 29 | 35 |
| J2 | 7 | 1 | 21 | 21 |
| J3 | 2 | 0 | 7 | 11 |
| J4 | 1 | 0 | 6 | 7 |
| J5 | 2 | 1 | 3 | 3 |
| J6 | 3 | 0 | 18 | 24 |

- **Abiertos en todo el proyecto: 248.** Sin ninguna etiqueta de área: **70**
  (`statusCategory != Done AND (labels is EMPTY OR labels not in (area-s0, …, area-j6))`). Las áreas suman
  202 porque un ticket con dos áreas cuenta en las dos.
- **Dónde se acumula la cola:** S1, S2 y S4, y después J1. En S1 entran más de los que salen (58 frente a 45 en
  30 días); en S2 y J1 la cola no crece.
- **La IA, leída ticket a ticket** (título con «importador», «cerebro», «IA», «Gemini» o «Qwen»; 19 abiertos):
  sólo **3** llevan `area-s1`. Al menos **7 de la línea «1.x · IA» no llevan etiqueta de área**: SCRUM-1926,
  1929, 1930, 1936, 1947, 1987 y 1996. Y SCRUM-1947, «el banco de exámenes de la IA», está a nombre de Javier.
- **Lo que no se pudo medir:** cuánto de S1 es «dinero» y cuánto «resto», y cuánto de S2 es móvil (no hay
  etiqueta que lo separe); la cola de soporte, documentación o versiones (no hay etiqueta); de qué tratan los
  70 sin área (no se han leído uno a uno). La búsqueda por título es de texto y trae ruido.

## 2 · Lo que dice fuera (con su fuente)

1. **Team Topologies** reparte los equipos en cuatro tipos: alineados con un flujo de valor (la mayoría),
   plataforma, habilitadores y de subsistema complicado. Los tres últimos existen para quitar carga al
   primero. [Atlassian](https://www.atlassian.com/devops/frameworks/team-topologies) ·
   [Martin Fowler](https://martinfowler.com/bliki/TeamTopologies.html)
2. Una guía de AWS da como orientación que los equipos alineados con un flujo son la gran mayoría y los de
   subsistema complicado, pocos. [AWS OA.STD.1](https://docs.aws.amazon.com/wellarchitected/latest/devops-guidance/oa.std.1-organize-teams-into-distinct-topology-types-to-optimize-the-value-stream.html)
3. **Ley de Conway:** el sistema acaba copiando cómo se comunica quien lo construye. Partir un puesto es
   partir el código, y se decide a la vez. [Fowler](https://www.martinfowler.com/bliki/ConwaysLaw.html)
4. **Coste de coordinar:** entre n personas hay n(n−1)/2 canales; con 6 puestos, 15; con 8, 28; con 9, 36.
   [Wikipedia, The Mythical Man-Month](https://en.wikipedia.org/wiki/The_Mythical_Man-Month)
5. **Cuándo se separa un rol:** por un dolor medido, no por organigrama. Soporte dedicado cuando atender
   clientes se come al fundador; QA dedicado con usuarios de pago. Son guías de practicantes, no estudios.
   [atlas.so](https://atlas.so/blog/building-support-team-early-seed-stage) ·
   [TestDevLab](https://www.testdevlab.com/blog/when-to-hire-qa-startup)
6. **Entrenar y examinar se separan:** el conjunto de examen se aparta ANTES de empezar, no se usa para decidir
   nada y se mira una sola vez al final; se contamina por duplicados o si se filtran las notas.
   [Dalhousie](https://web.cs.dal.ca/~rudzicz/Teaching/CSCI3151/2026/mod/3151-M13.html) ·
   [AWS](https://docs.aws.amazon.com/prescriptive-guidance/latest/ml-operations-planning/splits-leakage.html)
7. **Para un equipo pequeño**, entrenar un modelo desde cero se descarta en todas las fuentes consultadas: se
   parte de instrucciones y búsqueda, y si compensa se ajusta un modelo pequeño abierto (que sirve para forma y
   conducta, no para enseñarle hechos). [DEV](https://dev.to/dishant_sethi/llm-fine-tuning-vs-rag-a-production-decision-framework-for-engineering-teams-2o7g)

## 3 · El puesto de IA

**Lo que hay hoy, repartido.** El cerebro y el motor del importador, en S1 (`src/core/cerebro/`,
`scripts/cerebro/medir-tarea.mjs`; SCRUM-1956e-g, el mismo 11-dic). Los bancos y las mediciones de la IA, entre
S5 (SCRUM-1949) y S3. **El examen ciego H6, en S5:** SCRUM-1956f, rama `scrum-1956f-h6-ciego`, **sin mergear**
al escribir esto; el ejecutor (`scripts/banco-ciego-h6.mjs`) entra en el repo y los datos (6 juegos, datos
inventados) viven FUERA, en la máquina. *(El agente no lo encontró porque buscó en `main`: «no lo encuentro»
no es «no existe».)* Y el banco de exámenes diario, a nombre de Javier (SCRUM-1947).

**Lo que juntaría:** el cerebro, el motor del importador, sus bancos de desarrollo y la línea «1.x · IA» que
hoy no tiene dueño (los 7 de §1). No aliviaría mucho a S1 (3 de sus 57), pero daría dueño a una cola que no lo
tiene.

**Quién examina — la lectura del orquestador, contrastada:** que quien pone el examen ciego NO sea quien afina
el motor. **Se confirma el principio** (fuente 6). Que sea OTRO PUESTO es inferencia, no fuente, pero barata y
ya está así: H6 es de S5 y el banco diario, de Javier. Un matiz medido: los juegos H a H4 ya están en
`tests/fixtures` y SCRUM-1956 corrige el motor «donde el examen duro lo cazó», así que hoy son exámenes de
DESARROLLO, no ciegos. Sólo es ciego lo que el puesto de IA no ha visto: H6 y lo que venga detrás, con su huella
(SHA-256) congelada por quien lo custodia.

### ¿Puede llegar a ser una IA sólida de verdad?

Sí, si «sólida» quiere decir **que acierta en lo nuestro y sabemos cuánto**. No, si quiere decir un modelo
propio hecho desde cero.

- **Lo realista** es un sistema de dominio: reglas que deciden, un modelo pequeño que sólo SUGIERE, y
  exámenes que miden. Es el camino que ya se lleva (cerebro con tarea, banco y umbral, SCRUM-1924; adaptador
  local, SCRUM-1930). Y está medido por qué el modelo sólo sugiere: aceptar a ciegas su respuesta en el juego H
  bajaba de 78 a 21 aciertos de 80 (SCRUM-1949).
- **Lo que no es realista** es entrenar un modelo propio desde cero: no hay datos de clientes (el repo es
  público, el PILOTO-1 no se toca y aún no hay más clientes), ni equipo ni máquinas para ello, y para tareas
  tan acotadas no daría nada mejor.
- **Lo que la hace sólida es el examen, no el modelo:** juegos con respuesta conocida, un umbral que no deja
  servir una tarea si no llega, un trinquete que no deja bajar la nota en silencio, y un examen ciego que no ve
  quien afina.

## 4 · La tabla

| puesto | qué hace | qué cola nuestra resuelve | coste y riesgo | recomendación |
|---|---|---|---|---|
| **S6** · cliente de pruebas | usa YaQu cada día en la cuenta +qa y abre tickets con pasos | la que nadie mira a diario: el recorrido entero de un cliente. Hoy, 7 abiertos con «QA» en el título | una sesión más; riesgo bajo, sólo lee y abre tickets. Riesgo real: tickets duplicados o «no se reproduce» | **ahora** (aprobado) |
| **S7** · diseño y marca | consultoría, aspecto de los correos y, si se decide, la landing | 3 abiertos con «landing», 5 con «correo» o «email» (búsqueda por título) | poca cola propia: un puesto a tiempo completo no se justifica sólo por esto. La landing es de J3 (`dos-equipos.md` §7.6) | **ahora** (aprobado), y se revisa en la retro a las 4 semanas |
| **IA** (nuevo) | cerebro, motor del importador, sus bancos de desarrollo y la línea «1.x · IA» | al menos 7 tickets de IA abiertos SIN área (§1), más los 3 de S1 | una sesión más y tres carriles que se tocan (S1, S3, S5). Si examina lo que afina, el examen no vale | **ahora como decisión; se lanza después de la primera retro de S6 y S7**, con el examen ciego FUERA |
| Custodio del examen ciego | guarda y congela los juegos que el puesto de IA no ve (H6 y siguientes) | la medida de la IA: sin él, cualquier nota es de desarrollo | casi cero: es un ROL, no una sesión. Hoy lo hacen S5 (H6) y Javier (SCRUM-1947) | **ahora**: escribirlo así y que no pase al puesto de IA |
| Partir S1: dinero frente a servidor general | importes, totales, redondeos y gastos aparte | **sin medir**: no hay etiqueta que separe el dinero; S1 es la cola más grande (57) y crece | dos dueños sobre `src/modules/` y más cruces; el riesgo del dinero ya lo cubren tests y guards | **luego**: primero una sub-etiqueta en Jira durante 2-3 semanas, y se parte si el dinero es una parte clara |
| Partir S2: móvil frente a escritorio | las pantallas a 390 px aparte | 8 abiertos con «móvil» o «390» en todo el proyecto | móvil y escritorio son LOS MISMOS ficheros: dos dueños se pisarían (Conway) | **no**: una lista de comprobación a 390 px para todo el que toque pantallas |
| Triaje de la cola sin dueño | leer los 70 abiertos sin área y darles una | los 70 | no es un puesto: es una tarea de un día | **ahora**, como encargo (S0 o el orquestador), no como puesto |
| Fusionar S3 con S5 | bancos e instrumentos junto con automatización | S3: 10 abiertos, 1 en curso, 9 resueltos en 30 d | ahorra una sesión; los dos comparten instrumentos y CI. Pero S3 NO está parada: resuelve | **luego**: sólo si S3 baja de forma sostenida |
| Soporte y atención al cliente | recibir y ordenar lo que preguntan los clientes | **sin medir**: no hay clientes de pago todavía | sin volumen no hay trabajo | **no**, hasta tener clientes de pago |
| Documentación | guías y documentos | sin medir | las fichas y el máster ya los llevan S0 y cada puesto | **no** |
| Gestor de versiones | cortes de versión y merges | sin medir | el merge ya es automático (`pr-automatico.yml`): duplicaría a S5 | **no** |
| Comercial, DevOps/IT, más programadores | vender, infraestructura, más código | sin medir | comercial: no lo puede hacer una sesión. DevOps: sin dolor medido (S5 prepara, un jefe ejecuta). Más programadores: más canales (fuente 4) | **no**, como decidió el fundador; se reabre con una señal medida |
| J3, J4, J5 y J6 (equipo de Javier) | alta, legal, competencia, calidad | 2, 1, 2 y 3 abiertos | capacidad libre en cuatro puestos | lo decide **Javier**: no es este equipo |

## 5 · En llano, para el fundador

1. Sí a S6 y S7: prueban la app como un cliente y cuidan la imagen, y casi no añaden coordinación.
2. Sí a un puesto de IA, pero como tercero: que arranque cuando S6 y S7 hayan pasado su primera retro.
3. La IA será sólida por los exámenes, no por tener un modelo propio: y quien pone el examen no puede ser
   quien la entrena (hoy lo ponen S5 y Javier, y así debe seguir).
4. No partas todavía S1 ni S2: S1 es la cola más grande, pero no sabemos aún cuánto es dinero; medimos
   primero.
5. Hay 70 tareas sin dueño: eso se arregla repartiéndolas en un día, no con otro puesto.
