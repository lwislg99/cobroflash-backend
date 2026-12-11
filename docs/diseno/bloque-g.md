<!-- ─────────────────────────────────────────────────────────────────────────────
CABECERA (no forma parte del diseño — la añade SCRUM-411, no la epic)

  FUENTE:      descripción de la epic SCRUM-282 (BLOQUE G · Trabajos — ordenar nuestro
               diferencial y hacer visible el ciclo completo), en Jira.
  COPIADO EL:  10-ago-2026, por SCRUM-411.
  ORIGEN:      https://yaqu.atlassian.net/browse/SCRUM-282
  QUÉ ES:      COPIA VERBATIM de la DESCRIPCIÓN (no los comentarios). No se resumió, no se
               reordenó, no se "mejoró". Si algo parece mal, se reporta en el informe de
               SCRUM-411, NO se corrige aquí.
  ⚠️ STALE:    Es una copia. Si la epic cambia en Jira, este fichero queda desactualizado. La
               fecha de arriba dice contra qué versión se copió.
───────────────────────────────────────────────────────────────────────────── -->

## 🟡 DISEÑADO Y AUDITADO · pendiente de MEDICIÓN antes de partir en tareas

**Cada afirmación lleva su procedencia.** `[MEDIDO]` = sale de una captura vista o un ticket leído. `[SUPUESTO]` = sale de la cabeza del asesor y **hay que medirlo antes de crear tareas**.

Esta disciplina nace de un error real: el diseño de **B2** se escribió contra estados supuestos y produjo **cinco contradicciones** que una sesión encontró al medir el árbol. Un diseño mal medido es peor que un ticket mal medido, porque **el ticket hereda el error con autoridad**: la sesión lo lee como especificación, no como hipótesis.

---

# 0 · Este bloque es distinto a los demás

En A, B y C había algo que copiar. **Aquí no hay nada.**

Verifacturamos **no tiene Trabajos** `[MEDIDO — su sidebar entera: Panel, Facturas, Presupuestos, Albaranes, Clientes, Productos, Comparte con tu Gestor, Modelo 303, Exportar a contabilidad, Integraciones, Referidos, Configuración, Contáctanos]`. Su producto son cuatro carpetas de papeles que se convierten unos en otros.

Así que esto no es «copiar y mejorar»: es **ordenar lo único que tenemos y ellos no**.

> **Nuestra mayor ventaja está en la pantalla más desordenada del producto.** Alguien que la abra por primera vez no ve un sistema de negocio: ve una lista larga.

---

# 1 · Lo que hay hoy `[MEDIDO de las capturas]`

## El listado

* Pestañas con contador: `Todos - 9` · `Pendiente - 3` · `Parcial - 1` · `Pagado - 5`
* Secciones: **EN CURSO** · **ESTA SEMANA** · **SIN AGENDAR**
* Tarjeta con: cliente, `Presupuesto #N · importe`, chip de cobro, fecha agendada, barra de progreso de cobro, acción, y **notas internas siempre visibles**

**Está bastante bien** y no se toca en este bloque. Agrupar por «en curso / esta semana / sin agendar» ordena por **cuándo me toca**, no por cuándo se creó.

## El detalle

```
Presupuesto #2 · Francisco Jiménez        ← el título
Responsable: Fontanería Torres
Francisco Jiménez · 📞 34600000000
ESTADO  [EN CURSO] [PAGADO]                TOTAL ACEPTADO  853,05 €
Cobrado 853,05 € de 853,05 €  ▓▓▓▓▓▓▓▓ 100%
COBRADO 853,05 €    PENDIENTE 0,00 €
[Marcar terminado]
TIPO DE TRABAJO: Varios avisos o visitas sueltas          [Cambiar]
DOCUMENTOS
  + Nuevo albarán | Iniciar precio en el parte | + Añadir gasto
  Presupuesto #2 · 24 jun · 853,05 €              [Ver presupuesto]
  Albarán ALB-2026-0001  ENVIADO · 19 jul          [PDF][Firmar][Editar]
  Justificante J-20260629-6981  PAGADO · 853,05 €
  Albarán ALB-2026-096   FIRMADO · 20 jul          [PDF][WhatsApp]
  Albarán ALB-2026-097   BORRADOR · 12 jul         [Firmar][Editar][Foto]
  …
DATOS
  CLIENTE / TELÉFONO / DIRECCIÓN
```

---

# 2 · Los cinco defectos

## 🔴 D1 · El Trabajo no tiene identidad propia `[MEDIDO]`

Se titula `Presupuesto #2 · Francisco Jiménez`.

El objeto central de nuestro producto —el que nos separa de todos los facturadores del mercado— se presenta como **una fase del presupuesto**.

No es un detalle de rótulo: es **la tesis del producto contradicha en la primera línea de su propia pantalla**.

## 🔴 D2 · DATOS está abajo del todo `[MEDIDO]`

Cliente, teléfono y dirección están **debajo de la pila de documentos**. Y son exactamente lo que necesitas **de camino a la obra**: a quién llamas y adónde vas.

## 🔴 D3 · DOCUMENTOS mezcla cuatro cosas `[MEDIDO]`

En una pila vertical conviven **presupuesto** (uno), **albaranes** (n), **justificantes de cobro** (n) y **gastos** (n). Cuatro tipos de objeto con cuatro ciclos de vida, ordenados por fecha. Es la «pestaña gigantesca».

## D4 · Los tres botones de cabecera `[MEDIDO]`

`+ Nuevo albarán` · `Iniciar precio en el parte` · `+ Añadir gasto` — tres acciones del mismo peso sin decir cuál es la normal. Y la del medio no se entiende sin saber qué hay detrás. `[SUPUESTO]` que tiene que ver con `modoValoracion`.

## D5 · No se ve qué falta para cobrar `[MEDIDO]`

La pantalla dice **cuánto** se ha cobrado. No dice **qué falta**. Un trabajo terminado y sin cobrar y uno a medias y sin cobrar **se ven igual**: la barra a la mitad. Y son situaciones opuestas — en uno hay que trabajar, en el otro hay que perseguir un pago.

---

# 3 · 🔴 LO QUE ENCONTRÓ LA AUDITORÍA DEL PROPIO DISEÑO

## Corrección 1 · El Trabajo tiene DOS EJES, no uno

La primera versión de la tabla tenía **el mismo error que B2**: colapsó en una columna dos cosas que las capturas muestran separadas.

`[MEDIDO]` — el detalle enseña **dos chips a la vez**: `[EN CURSO] [PAGADO]`. Y el listado lo confirma desde el otro lado: las **pestañas** son de cobro y las **secciones** son de trabajo.

* **Eje TRABAJO** — sin agendar → agendado → en curso → terminado
* **Eje COBRO** — pendiente → parcial → pagado

Un trabajo puede estar **terminado y sin cobrar**, o **en curso y pagado por adelantado**. Poner «Cobrado» como quinto estado detrás de «Terminado» era inventarse una secuencia que el producto no tiene.

### La primaria sale del CRUCE

| Trabajo | Cobro | Primaria |
| --- | --- | --- |
| Sin agendar | cualquiera | Agendar |
| Agendado | cualquiera | Empezar |
| En curso | cualquiera | Marcar terminado |
| **Terminado** | **pendiente o parcial** | **Cobrar** |
| Terminado | pagado | — |

**El caso que la tabla de un eje escondía: _terminado y sin cobrar_.** Es el estado más importante del negocio —el trabajo hecho y el dinero fuera— y no tenía fila propia.

⚠️ Los **ejes** están medidos; los **nombres de estado y las acciones NO**.

## Corrección 2 · G5 necesita un hueco declarado

G5 incluye una línea de «quedan 3 m por entregar» que **consume C6**, y C6 está bloqueada por **A0.2**.

No se declaró — que es **literalmente el fallo del hueco estructurado de B2**: usar el mecanismo en unos sitios y olvidarlo en otro.

**G5 se parte en dos mitades:** la que no depende de nada (presupuesto aceptado, trabajo terminado, factura emitida, cobrada) y la línea de «quedan N», que es **HUECO DECLARADO** y entra con C6. **Sin línea vacía ni «pendiente de calcular»: o está el dato, o no está la línea.**

---

# 4 · Lo que se construye

```
┌────────────────────────────────────────────────────────┐
│ Trabajos ›  Francisco Jiménez · Reforma baño             │
├───────────────────────────────────────────────────────┤
│ Francisco Jiménez   [EN CURSO][PAGADO]  [PRIMARIA] [sec] ⋮│
├─────────────────────────────────┬─────────────────────┤
│  LO QUE FALTA                  │  CLIENTE                │
│  ALBARANES        (tabla, C3)  │  DÓNDE → abrir en mapa  │
│  GASTOS                        │  DINERO                 │
│  NOTAS INTERNAS                │  PRESUPUESTO → origen   │
│                                │  RESPONSABLE            │
└─────────────────────────────────┴─────────────────────┘
```

**G1** · El detalle con el patrón de **B2** y la primaria del cruce de ejes.

**G2** · **El título**: el Trabajo se llama por su nombre. El presupuesto pasa al rail como origen. `[SUPUESTO]` que existe un campo de descripción.

**G3** · **DATOS pasa al rail**, con 🏆 **enlace a mapa** — que no lo tiene nadie y es de lo más usado desde una furgoneta.

**G4** · **DOCUMENTOS se parte por tipo**: `QUÉ FALTA PARA COBRAR` · `ALBARANES` (la tabla de C3) · `GASTOS`. El **presupuesto** sale de la pila al rail (es uno y no cambia). Los **justificantes** se van al bloque DINERO, coherente con **B4**.

**G5** · **«Qué falta para cobrar»**:

```
✓ Presupuesto aceptado y firmado          24 jun
✓ Trabajo terminado                       19 jul
⬚ Falta emitir la factura                 → [Emitir factura]
⬚ Quedan 3 m de bajante por entregar      ← HUECO, entra con C6
```

🏆 **No lo tiene nadie**, y es la diferencia entre un producto que **guarda documentos** y uno que **te dice qué hacer**.

---

## 🔴 ENMIENDA a §4 · 10-ago-2026 (SCRUM-427)

Este §4 es anterior a decisiones que ya están construidas y vigentes. **Un superávit deliberado no
se borra por no estar en un documento más viejo que él**, así que se enmienda el documento en vez
de recortar la pantalla.

### ① `FACTURAS` es sección del cuerpo — decisión POSTERIOR y VIGENTE

El recuadro de arriba no la lista, pero **G4 la entregó a propósito** y sigue viva: se pinta, lleva
`data-seccion="facturas"`, es el destino del hueco «sin cobrar» de G5 y tiene sus propios tests
(`tests/scrum319-documentos-por-tipo.test.mjs`).

> **Fuente:** `docs/master/SCRUM-319.md` (G4) · **medido el 10-ago-2026**: no está vacía ni es
> inalcanzable.

### ② `DATOS` es sección del cuerpo — decisión POSTERIOR y VIGENTE

Mismo caso que FACTURAS. **G3 (SCRUM-318) movió CLIENTE, TELÉFONO y DIRECCIÓN al rail y dejó
«Datos» a propósito** con lo que se EDITA: el nombre del Trabajo. Está escrito en el propio código
(`jobDetailView.js`: *«Lo que se queda en "Datos" es lo que se EDITA … el rail es contexto de
lectura»*).

> **Fuente:** `docs/master/SCRUM-318.md` (G3) · **10-ago-2026**.

El §4 se dibujó **antes** de esa decisión, así que quien está desactualizado es este documento, no
la pantalla.

### ③ `TIPO DE TRABAJO` es sección del cuerpo — y su pregunta sigue ABIERTA

⚠️ Este caso **no es como los otros dos**, y la diferencia importa: **el diseño de G sí la conocía**.
Aparece en su §1 (*«TIPO DE TRABAJO: Varios avisos o visitas sueltas [Cambiar]»*, en lo que hay hoy)
y el §7 la pone entre lo que hay que medir antes de partir el bloque en tareas:

> **§7 · 5.** *«**Qué es «Tipo de trabajo»** (`Varios avisos o visitas sueltas`) y qué gobierna.»*

O sea: **no se omitió de §4 por quererla fuera — se omitió porque §7·5 no se ha contestado nunca.**
Esa pregunta sigue viva y se deja escrita aquí, no cerrada.

🔴 **Y el motivo de fondo para NO plegarla mientras tanto:** es una **bandera FISCAL**
(`Job.tipoOperacion`, SCRUM-66 · TRABAJO-4; ver `docs/master/SCRUM-309.md` §5), y gobierna cómo se
factura el Trabajo. Quitar de la pantalla algo que gobierna un campo fiscal porque un documento de
diseño no lo listaba sería **el error al revés**: el mismo que esta enmienda existe para corregir,
pero recortando en vez de añadiendo.

### La lista enmendada

El §4 queda enmendado: las secciones del cuerpo son **LO QUE FALTA · DATOS · TIPO DE
TRABAJO · ALBARANES · GASTOS · FACTURAS · NOTAS INTERNAS**. Lo comprueba
`tests/scrum427-composicion-detalle.test.mjs`, que compara esta lista con lo que la pantalla pinta
**enumerando** —qué falta y qué sobra—, no contando: G4 «cuadraba» porque 4 + 5 = 9, con el número
correcto y el contenido equivocado.

### ⑤ ENMIENDA DE SCRUM-917f · «QUÉ FALTA PARA COBRAR» pasa a llamarse «LO QUE FALTA»

El §4 y la lista de arriba llevaban **QUÉ FALTA PARA COBRAR**, que es como se llamó la sección
desde G5. Se enmienda, y no por gusto: **el rótulo afirmaba algo falso en una pantalla de cada
dos.**

La sección se pinta siempre que haya CUALQUIER hueco (`seccionCobroVisible`), y de los seis que
produce el motor sólo tres son dinero. Un Trabajo **cobrado del todo** con un albarán pendiente de
firma enseñaba una cabecera que decía «qué falta para cobrar» encima de una línea que no habla de
cobrar nada. Son **dos preguntas distintas** —qué falta por cobrar y qué falta por entregar— y esta
tarjeta contesta a las dos: el rótulo tiene que admitirlo en vez de quedarse con una.

El texto está **firmado** (`docs/prototipos/SCRUM-917/textos-propuestos.md`, «El detalle», por
delegación permanente, com. 15881), y el prototipo aprobado lo pinta así.

⚠️ **El id interno NO cambia.** `SECCIONES_CUERPO` sigue diciendo `que-falta-para-cobrar`: es una
clave de reparto que decide DÓNDE va la sección en el ciclo, no un texto que lea nadie.
Renombrarla la habría movido de sitio sin que nadie lo pidiera.

**Y entra un hueco nuevo, `sin-presupuesto`.** Medido en el PASO 0 de SCRUM-917: un Trabajo con
`totalAceptado` nulo no producía NINGÚN hueco, así que la sección no se pintaba en absoluto y la
pantalla se callaba. 🔒 **Un silencio se lee igual que «no falta nada», y aquí son cosas
opuestas**: no es que no falte, es que sin importe de referencia no se puede saber cuánto falta.
Va el **primero** del orden canónico por la regla que G5 ya tenía escrita —delante lo que el pro
puede resolver hoy—, y su criterio es `totalAceptado == null`, el MISMO que decide si se pinta la
franja: un presupuesto aceptado por 0 € **consta**, y decirle a ese Trabajo que no tiene
presupuesto sería falso (SCRUM-651).

### ⑥ ENMIENDA DE SCRUM-917g · cinco secciones pasan a ser cinco LÍNEAS de una tarjeta, «EL TRABAJO»

Las secciones **TIPO DE TRABAJO · DATOS · QUIÉN EJECUTA · NOTAS INTERNAS · GASTOS** eran cinco
bloques sueltos, cada uno con su cabecera, y a 390 px las cinco quedaban bajo el pliegue (medido en
`docs/master/evidencias/SCRUM-917/salida-paso0-detalle-f.txt`). Ahora son cinco líneas plegables
dentro de UNA tarjeta, con su valor a la derecha, en el orden del prototipo aprobado
(`docs/prototipos/SCRUM-917/trabajos.html`). **Ninguna se quita:** cambia el continente, no la
composición.

- **DATOS se llama «Nombre y dirección».** Es la misma sección de la enmienda ②; cambia la palabra,
  firmada en el com. 15881 de SCRUM-917. **La decisión de G3 no se mueve** (lo que se EDITA se queda
  en el cuerpo).
- **QUIÉN EJECUTA entra en la lista.** Es el selector de **SCRUM-650**, posterior a este §4, y nunca
  estuvo enumerada porque su título se escribía desde JS. Se declara ahora en vez de esconderla.
- **TIPO DE TRABAJO sigue con su pregunta ABIERTA** (§7·5, enmienda ③): pasar a línea no la contesta,
  y sigue siendo la bandera fiscal. Que la línea diga su valor sin abrirla no la esconde.
- **«El trabajo» no es una sección de la composición:** es el continente. Las que se enumeran son las
  cinco líneas, que `tests/_composicion-detalle.mjs` lee **por AST de la vista** —sólo las que se
  cuelgan de la tarjeta— y compara con esta lista.

**La lista enmendada:** LO QUE FALTA · ALBARANES · FACTURAS · y, dentro de «El trabajo», TIPO DE
TRABAJO · NOMBRE Y DIRECCIÓN · QUIÉN LO EJECUTA · NOTAS INTERNAS · GASTOS.

### ⑦ ENMIENDA DE SCRUM-1694 · entra la sección PARTES, antes de ALBARANES

Decisión **D2** del fundador (SCRUM-1686 c.21461) y **M2** en el máster: un trabajo tiene varios
partes, **uno por visita**, y se listan dentro de él («la visita ES su parte»). Hasta ahora el parte
no tenía sección: era un botón en la barra de los albaranes que abría el más reciente, y el segundo
parte de un trabajo no se alcanzaba desde la ficha (medido en SCRUM-1686 c.21447 ③).

- **Rótulo «Partes»** (N6), **vacío «Aún no hay partes.»** (N7) y **botón «+ Nuevo parte»** (N9):
  firmados en SCRUM-1686 c.21470/c.21471. El vacío de ALBARANES pasa a «Aún no hay albaranes.» (N7).
- **Va antes de ALBARANES:** el parte es lo que se rellena en la obra; el albarán sale después.
- **Es la misma tabla que la de albaranes** (`.table--cards-mobile`, C3): ni componente ni token nuevos.

**La lista enmendada:** LO QUE FALTA · PARTES · ALBARANES · FACTURAS · y «El trabajo» con sus cinco
líneas. Detalle en `docs/master/SCRUM-1694.md`.

### ⑧ ENMIENDA DE SCRUM-1938 · entra la sección FOTOS, detrás de PARTES

Pedido del piloto (Hotfix del piloto 2, SCRUM-1937): las fotos del antes y el después que el operario
hace en cada PARTE se ven también en la ficha del TRABAJO, agrupadas por parte. Diseño **opción A**
(`DISEÑO-1938-FOTOS-PARTE.md`, decidido en SCRUM-1938 c.23184).

- **Rótulo «Fotos»** y **vacío «Aún no hay fotos.»**: firmados por delegación, SCRUM-1656 c.23182 (uso nº48).
- **Va justo detrás de PARTES:** las fotos cuelgan del parte; el mecanismo de pestañas de SCRUM-1768 la
  hace pestaña sin tocarlo.
- **Solo lectura** en el trabajo: se suben y se rotulan en el parte, en borrador.

**La lista enmendada:** LO QUE FALTA · PARTES · FOTOS · ALBARANES · FACTURAS · y «El trabajo» con sus cinco
líneas. Detalle en `docs/master/SCRUM-1938.md`.

### ⑨ ENMIENDA DE SCRUM-2046 · entra la sección HISTORIAL, delante de «El trabajo»

Pedido del piloto (fundador, panel, 11-dic-2026 18:28Z): «una pestaña de histórico con los movimientos y qué
cuenta lo ha hecho». Dice quién asignó el trabajo, lo movió de estado o de cita, lo creó o lo empezó, y cuándo.

- **Rótulo «Historial»**, **vacío «Aún no hay cambios apuntados en este trabajo.»** y sus frases: firmados por
  delegación, SCRUM-1656 c.23479, c.23483, c.23485 y c.23486.
- **Solo el jefe** (c.23479): a otro rol no se le pinta la sección ni se le pide la ruta.
- **Va detrás de los documentos y delante de «El trabajo»**, que sigue siendo la última (SCRUM-1768). **Solo lectura.**

**La lista enmendada:** LO QUE FALTA · PARTES · FOTOS · GASTOS · ALBARANES · FACTURAS · HISTORIAL · y «El trabajo»
con sus cinco líneas. Detalle en `docs/master/SCRUM-2046.md`.

### ④ La regla del hueco vale para LEER, no para ESCRIBIR

«O está el dato, o no está la sección» (G3/G4/G5) se escribió para bloques de **LECTURA**: una
sección que informa de cero cosas es ruido, y por eso «Qué falta para cobrar» desaparece cuando no
falta nada.

🔴 **Pero una superficie de ESCRITURA se pinta también vacía**, y no es una excepción de cortesía:
si el editor sólo apareciera cuando ya hay dato, **no habría forma de escribir el primero**. La
regla, enunciada entera:

> Un bloque que **informa** se oculta sin dato. Un bloque donde se **escribe** se muestra siempre:
> su vacío no es ausencia de información, es el sitio donde se pone.

Aplica hoy a **NOTAS INTERNAS** (SCRUM-427), un `textarea` sobre `Job.notes` que se pinta esté o no
escrito. Lo que **no** lleva es texto de estado vacío: el `placeholder` ya dice qué va ahí.

---

# 5 · Dependencias

**B2** (el patrón) · **C3** (la tabla de albaranes que G4 coloca) · **C6** («quedan N», hueco de G5) · **B4** (la separación factura/cobro que G4 aplica al rail).

# 6 · Lo que NO toca

El listado de Trabajos · el mecanismo de agenda · el cobro · la firma · `prisma/schema.prisma` · los albaranes en sí (**C**).

---

# 7 · 🔴 LO QUE HAY QUE MEDIR ANTES DE PARTIR EN TAREAS

**Este bloque NO se convierte en tickets hasta tener esto.** Es la tarea **G0**.

1. **Qué estados tiene un Trabajo de verdad, en los DOS ejes**, derivados del modelo.
2. **Qué acciones existen hoy en la vista**, con su línea y su **condición de aparición**. Censo derivado, como el de B2.
3. **Qué es «Iniciar precio en el parte»** y su relación con `modoValoracion`.
4. **Si existe un campo con la descripción del trabajo**, para el título de G2.
5. **Qué es «Tipo de trabajo»** (`Varios avisos o visitas sueltas`) y qué gobierna.
6. **Si la dirección del Trabajo es campo propio** o viene del cliente — lo necesita también **C5**.
