# La retro — cada puesto dice qué le salió mal y qué cambia

11-dic-2026 · SCRUM-2019 · escrita por la S0. Dueña de este fichero: la S0 (`dos-equipos.md` §3.3).

**De dónde sale.** Propuesta del orquestador que aprobó el fundador (eventos.log, tarjeta `decision-puestos`,
2026-12-11T07:32:10.730Z): «Retro cada viernes: cada puesto escribe qué le salió mal y qué cambia en su ficha;
otro puesto lo audita, S0 lo junta y el orquestador trae al fundador solo lo que cambie normas». Y en el mismo
mensaje: «un botón para poder hacer retro o programarla para cuando quiera».

**Para qué.** Las fichas (`sesion-N.md`) y las cicatrices (`cicatrices/SN.md`) se escriben hoy cuando algo
duele. La retro las revisa a fecha fija, con un segundo par de ojos que no es el del propio puesto: un error que
el puesto no ve en sí mismo lo ve otro.

## 1 · Cuándo

- **Cada viernes**, en la primera tanda del orquestador de ese día.
- **Cuando la pide el fundador** desde el panel, ya o para una hora. Una retro programada cuenta como pedida a
  esa hora. Si cae en viernes con la ordinaria hecha, no se repite: se dice.
- Entran **los puestos del equipo de Luis con sesión esa semana** (S0 … S7) **y el orquestador**. Un puesto que
  no ha trabajado esa semana no escribe retro, y el resumen lo dice: «S3: sin sesión esta semana». No se lanza
  ninguna sesión sólo para la retro.
- El equipo de Javier hace la suya si su jefe quiere; esta norma se le propone, no se le impone
  (`dos-equipos.md` §5).

## 2 · Qué escribe cada puesto (una página como mucho)

Lo escribe en su turno normal y se lo manda a la S0 (`SendMessage`), con la hora y el SHA de `main` delante
(A14). Nadie edita el repo para su retro: lo junta la S0 en un solo PR (§4), para que no haya ocho PR el mismo
viernes ni ocho manos en un fichero.

1. **Qué me salió mal esta semana** — hasta tres cosas. Cada una con: qué pasó · dónde se ve (commit, ticket,
   comentario, comando que lo mide) · qué lo habría evitado. Lo que no se puede señalar con una referencia no
   entra: es una impresión, y una retro de impresiones no la puede auditar nadie.
2. **Qué cambio en MI ficha o en MI cicatriz** — el texto exacto, o «nada, y por qué». La ficha y la cicatriz
   son del puesto (`dos-equipos.md` §3.3), así que lo que se escribe aquí entra.
3. **Qué cambiaría de una norma común** — propuesta con su texto exacto, o «nada». No entra sola: la decide la
   S0 y, si cambia una norma, sube al fundador (§5).
4. **Qué me paró de otro puesto o del orquestador** — el hecho, con su referencia, sin culpas. Sirve para ver
   patrones entre puestos, no para buscar a quién señalar.

Sin datos de clientes, del PILOTO-1, de la familia del fundador ni cifras de negocio: el repo es público.

## 3 · Quién audita a quién (rotación)

Los que escriben retro esa semana se ponen en orden: S0, S1, … S7 y el orquestador al final, saltando los que
no tienen sesión. Con `n` en la lista y `w` el número de la semana ISO del viernes:

    el de la posición i audita al de la posición (i + 1 + (w mod (n − 1))) mod n

El salto va de 1 a n − 1, así que **nadie se audita a sí mismo** y la pareja cambia cada semana. La lista y las
parejas las pone la S0 en el ticket de la retro antes de pedir las auditorías.

**Qué hace quien audita** (media página como mucho, también por `SendMessage` a la S0): para cada «salió mal»,
abre su referencia y dice **comprobado** (la referencia dice eso) · **no comprobable** (no hay referencia o no se
puede abrir) · **no es así** (la referencia dice otra cosa, y cuál). Y del cambio de ficha propuesto: ¿habría
evitado lo que pasó? Sí, no, o «no lo sé», con su motivo. Quien audita no reescribe la retro del otro.

## 4 · Qué junta la S0

Un ticket por retro (`area-s0`), abierto por la S0 al empezar, con la lista y las parejas. Y **un solo PR** con:

- `docs/equipo/retros/AAAA-MM-DD.md` — el resumen: una tabla con, por puesto, qué le salió mal, el veredicto de
  su auditor y qué cambió en su ficha; los **patrones** (lo mismo en dos puestos o más); las **propuestas de
  norma**, cada una con su texto; y los puestos sin retro, dichos.
- los cambios de ficha y de cicatriz que los puestos dieron por buenos, aplicados tal cual, cada uno nombrando su
  retro. Un cambio que su auditor marcó «no es así» no entra hasta que el puesto lo corrija.
- **ninguna norma común cambiada**: eso espera al §5.

La S0 no opina sobre la retro de nadie en el resumen: junta, cuenta y señala patrones. Su propia retro la audita
otro puesto, como la de todos.

## 5 · Qué sube al fundador

**Sólo lo que cambie una norma común, un carril o necesite su decisión** (un STOP, un permiso, un puesto). El
orquestador se lo lleva en llano: hasta cinco líneas, cada una con «qué pasó → qué cambiaría → ¿sí o no?». El
resto se queda en el resumen, que el fundador puede leer si quiere y que nadie le pide leer.

Lo que el fundador firme entra en `00-normas-comunes.md` por la S0, como cualquier norma (A11).

## 6 · Lo que esta norma NO cubre

- **Cómo lo enseña el panel** (el corro de puestos durante la retro, la pestaña de retros, el botón y la
  programación): es del panel, fuera del repo. Lo que el panel necesita de aquí: la fecha, quién ha entregado y
  quién no, y el resumen de §4.
- Que la retro sustituya a A9: un error se cuenta CUANDO pasa, en su PR. La retro mira la semana entera; no es
  el sitio donde se confiesa por primera vez.
- Medir el coste en tokens de cada retro: lo medirá S5 tras las dos primeras, y si pasa de lo que vale, se
  recorta.
