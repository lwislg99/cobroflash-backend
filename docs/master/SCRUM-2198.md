# SCRUM-2198b — Mantenimientos: el máster recoge el módulo de revisiones, alarmas primero (pieza b)

**Puesto:** orquestador (diseño) · **Rama:** `scrum-2198b-maestro-mantenimientos` · 26-dic-2026
**Medido contra:** `origin/main` = `a53ee69ce7912ca0e6b01d53a3b4bb472e81bfb5` · 2026-12-26T21:37:09Z
A9: sin fallo que generalice — es una decisión nueva, no un defecto.
Mutaciones: no aplica — solo cambia documentación.

**Permiso del fundador** (26-dic-2026 19:16:06 UTC, uuid 41216189-5d76-4166-9ce3-e36b0e23d3ac, apuntado en SCRUM-1656 c.25036):
«sí, adelante con los mantenimientos empezando por alarmas: apúntalo en el documento maestro y enséñame el cambio de la base de datos
antes de aplicarlo». Autoriza el texto del máster. El cambio de la base se le enseña y **no está aplicado en ninguna base del proyecto**.

**Después, el mismo día (22:36:31 UTC, uuid 3654134b-f7ce-41f0-bd63-8552d78778a8):** «sí, aplica el cambio de la base de datos de los
mantenimientos, con el DNI del técnico, y enciéndelo solo en la cuenta de pruebas». Va en `docs/sql/despliegue/0006-scrum-2198-mantenimientos.sql`.

## Qué cambia en el máster

Doce líneas, cambiadas en su sitio y sin añadir ninguna, para no mover las citas por número. Nada se borra: se tacha o se fecha.

| Parte | Cambio |
|---|---|
| R · MANT-1 | Qué entra (Excel, lo que vence, visita, lista de comprobación, piezas, PDF firmado), reglas, qué no entra y qué no se puede anunciar |
| L · línea de estados | Revisión `pendiente → completa`: es un dato del trabajo, no otra máquina. Firmar no la completa si queda algo sin contestar |
| P | `MAINTENANCE_ENABLED` sigue en OFF hasta probarlo; encenderlo a un comercio pide el sí del fundador |
| R · JOB-1 | La lista de comprobación sale del cajón F3, solo para revisiones de mantenimiento |
| C2, U2, X1, Z2 | Nota fechada que apunta a MANT-1 |

`CLAUDE.md` y las skills no dicen nada que esto contradiga: no se tocan. `docs/COMO_FUNCIONA_YAQU.md` dice «construidos y apagados»,
que sigue siendo verdad.

## El cambio de la base, propuesto

Solo añade: 16 columnas, 1 tabla (`maintenance_checklists`) y 4 índices. La instalación es un equipo y sus detectores cuelgan de él; la
revisión es un trabajo; la visita, su parte. Por eso no hace falta tabla de revisiones ni de visitas.

- Ensayado en un Postgres desechable con 50.000 trabajos y 20.000 partes: los datos previos quedan idénticos, la segunda pasada falla
  limpio y no deja nada a medias, y se puede deshacer.
- **Sello del parte:** con lista, versión 3 del contenido; sin lista, sigue la 2. Lo firmado se comprueba con la versión que lleva guardada.
- **Contrato y cuota no van:** qué cubren y cómo se cobran está sin decidir. Solo se guarda el número de contrato, como texto.

## Límites

- 🟠 Los plazos y las listas no los ha revisado un abogado. Por eso son datos que se editan.
- Los textos de pantalla y del PDF están por proponer y firmar (regla 39).
- No hay código: ni rutas, ni pantallas, ni esquema.

| Aceptación | Dónde se ve |
|---|---|
| El módulo consta en el máster, con lo que entra y lo que no | `docs/YAQU_MASTER.md`, MANT-1 |
| Los estados están cerrados | Parte L, primera línea de estados |
| El cambio de la base se enseña antes de aplicarlo | NO HECHO → lo enseña el orquestador; sin su sí no se aplica |
| Comprobado en yaqu.app | NO HECHO → no hay nada desplegado que mirar |

## SCRUM-2198 — Partes sin facturar
# SCRUM-2198 — Partes sin facturar

## 2198a · Los partes firmados, con importe y sin factura, en su lista

**Puesto:** S1 · **Rama:** `scrum-2198a-partes-sin-facturar` · 26-dic-2026
**Medido contra:** `origin/main` = `4f0d375ee30c52c20ce2b961b2be753292c75a9c` · 2026-12-26T22:22:15Z
**Skill UI:** cargada (`yaqu-premium-ui`; 0 tokens nuevos, componentes que ya existían: pestañas, tarjeta-fila, distintivo, vacío y error)
A9: sin fallo que generalice — era una lista que faltaba, no una regla mal escrita.
Mutaciones: catálogo → `tests/scrum2198-partes-sin-facturar.test.mjs` y `tests/scrum2198-pantalla-sin-facturar.test.mjs`

**El hueco.** Con el último precio puesto, un parte firmado salía de «Partes por valorar» y no entraba en ninguna otra lista.

### Qué hace

Segunda pestaña, «Sin facturar», en la pantalla «Partes por valorar» de la oficina, con cuántos hay. La fila **abre** el parte ahí
mismo; la factura se hace con el «+ Nueva factura» que el parte ya llevaba. La lista no escribe nada ni tiene botón que emita.

| Parte | ¿Sale? |
|---|---|
| Firmado, todos los precios puestos, importe mayor que 0, `invoiceId` nulo | Sí |
| Su factura se anuló o se rectificó entera | Sí: `soltarLoFacturado` (SCRUM-2195) ya suelta la marca |
| Borrador, facturado, a 0 €, o con algún precio o IVA por poner (sigue en «Por valorar») | No |
| Ya en un albarán | No: se cobra por él (SCRUM-1695) |
| De un trabajo con presupuesto aceptado, o con una factura del presupuesto que sigue valiendo | No, pero se **cuenta** y se dice al pie |

Las reglas se importan (`lineasDelParteParaFactura`, `partesEnAlbaran`, `facturasQueValen`); el camino de emisión no se toca. El
importe es **sin IVA**: el `totalBase` de la ficha del parte, de la misma función, para que la fila y el parte abierto coincidan al céntimo.

La lista sale de `GET /admin/partes/oficina/pendientes?vista=sin-facturar`. Sin el parámetro, la ruta responde lo de siempre y no hace
ninguna consulta de más (la usa el recuento del menú). Filtra por negocio en cada consulta; operario 403; facturas apagadas 409, y la
pantalla ni enseña la pestaña ni la pide.

### Límites

- 🟠 La emisión sí permite facturar un parte de un trabajo con presupuesto (SCRUM-1780 c.22244 ③). La lista es más prudente: no invita.
- 🟠 Los albaranes anteriores a SCRUM-1914 no guardan de qué parte vienen: su parte saldría aquí.
- 🟠 Las facturas anuladas antes de SCRUM-2195 no soltaron su marca: esos partes no vuelven.
- El menú sigue contando solo los de «Por valorar».
- Sin tope de filas. Sin cambios de esquema.

Textos: `docs/microcopy/2026-12-26-SCRUM-2198-partes-sin-facturar.md`, firmados en SCRUM-2198 comentario 25076.

**Permiso del fundador para el recuento de scrum601** (26-dic-2026 23:33:22 UTC, uuid c27b0e30-dcbc-4843-9410-cefa7fb4f724, escrito en la ventana del
orquestador): «sí, sube la lista «Sin facturar» y la hoja del logo y cambia ese número de la prueba, y arregla que la factura de un parte no salga con un
precio viejo, y súbelo con sus pruebas». La tarjeta decía de 172 a 175; queda en 174, porque una de las tres filas era un `id` y se renombró.

---

## 2198d · El esquema en el código, lo que cuelga de él, y el cron que ya no propone lo que es una revisión

**Puesto:** S1, con J2 y J3 en su propio commit · **Rama:** `scrum-2198d-esquema-mantenimientos` · 27-dic-2026
**Medido contra:** `origin/main` = `3f3257828d04fd3dc306e750835bd528caa0a748` · 2026-12-27T00:21:29Z
A9: sin fallo que generalice — son columnas nuevas, y los guards de la casa ya nombraban cada sitio que había que tocar.
Mutaciones: catálogo → `tests/scrum2198d-revision-sin-presupuesto.test.mjs`, `tests/scrum2198d-dni-del-tecnico.test.mjs` y `tests/scrum2198d-borrar-tapar-exportar.test.mjs`

**Permiso del fundador para la base** (26-dic-2026 22:36:31 UTC, uuid 3654134b-f7ce-41f0-bd63-8552d78778a8): «sí, aplica el cambio de la
base de datos de los mantenimientos, con el DNI del técnico, y enciéndelo solo en la cuenta de pruebas». El SQL va antes y en su propio
PR (`docs/sql/despliegue/0006`). `MAINTENANCE_ENABLED` sigue en OFF: aquí no se enciende nada.

**Permiso del fundador para tapar y para las pruebas** (27-dic-2026, hora de Madrid, en la ventana del orquestador): «sí, sube los datos de
mantenimientos, tapa esos cinco datos cuando se borre una empresa y apúntalos en las pruebas». Alcance:
- **Se tapan al suprimir una empresa:** el DNI del técnico, el nº de contrato, el sitio del detector, la referencia de la instalación
  (se vacía, porque es única por empresa) y el nº de autorización de la empresa.
- **Se declaran no personales:** el nombre de la lista, su tipo de instalación, su norma y el lote de importación.
- **Cambia lo que exigen** `scrum497` (con su censo) y `scrum914`; las dos pruebas con base se declaran en `scrum419`. El tope de «sin
  decidir» se queda en 101.
- **No cubre** el DNI que ya va dentro de un parte firmado.

**Permiso para la prueba que faltaba** (tecleado por el fundador en la ventana del orquestador, 27-dic-2026 00:12:04 UTC): «sí, apunta la
referencia de la instalación en la prueba que falta, y arregla que la factura de un trabajo no salga con un precio viejo, y súbelo todo con
sus pruebas». Aquí cubre solo añadir `equipment.externalRef` a la lista de `scrum2158` (lo que se vacía en vez de llevar el texto fijo) y
subir esta rama. Lo de la factura es de SCRUM-1986.

### Qué hace

| Pieza | Cómo queda |
|---|---|
| Esquema | 16 columnas, la tabla `maintenance_checklists` y 4 índices, tal cual el SQL. `docs/sql/deriva-prod.sql`, regenerado |
| Aviso diario | `seleccionarLotes` pide `proposeQuote: true` en los dos lotes. Una revisión vencida no crea presupuesto, ni WhatsApp, ni aviso en la ficha. Un plan de los de antes nace con `true` y se propone igual |
| DNI del técnico | Lo omite por defecto el cliente de Prisma (`src/core/db/prisma.ts`). Las rutas de equipo devolvían la fila entera al invitar y al editar. Quien lo necesite lo pide por su nombre |
| Borrar una instalación | Se lleva sus detectores, en la misma transacción y soltando los documentos de cada uno |
| Borrar la empresa | Se lleva sus listas. El trabajo cae ahora antes que el plan, porque le apunta |
| Tapar sus datos | Los cinco de arriba |
| Descarga completa | Pide todas las columnas por su nombre: lleva las listas y el DNI. Es solo de administrador |
| Copia de seguridad | Lleva `maintenance_checklists` |

### Sin decidir

- 🔴 **El DNI que ya vaya dentro de un parte firmado.** Taparlo rompe la huella del parte. Es del fundador; aquí solo se tapa el de la ficha.

### Límites

- 🟠 Si se borra una instalación, su plan de revisión se queda activo y sin instalación, como ya pasaba con un equipo.
- 🟠 El tipo de TypeScript dice que `identityDoc` viene en la fila entera, y en ejecución no viene. Hay que pedirlo con `select`.
- No hay rutas ni pantallas para nada de esto todavía.

| Aceptación | Dónde se ve |
|---|---|
| Borrar una instalación no deja detectores sueltos | `tests/scrum2198d-borrar-tapar-exportar.test.mjs` |
| El DNI y los otros cuatro se tapan | `tests/scrum2198d-borrar-tapar-exportar.test.mjs` y, contra Postgres, `tests/scrum2198d-postgres.test.mjs` |
| Un técnico no ve el DNI de otro | `tests/scrum2198d-dni-del-tecnico.test.mjs` |
| Una revisión vencida no crea presupuesto ni WhatsApp; un plan antiguo, igual que hoy | `tests/scrum2198d-revision-sin-presupuesto.test.mjs` |
| Comprobado en yaqu.app | NO HECHO → no hay ruta ni pantalla que mirar |

---

## 2198e · Las listas anual y trimestral de fábrica, y su validación (módulo puro)

**Puesto:** S1 · **Rama:** `scrum-2198e-listas-de-alarmas` · 26-dic-2026
**Medido contra:** `origin/main` = `f1cca02e151499d69f9de4e2fb8a287ff7395157` · 2026-12-26T23:00:59Z
A9: sin fallo que generalice — es una pieza nueva, no un defecto.
Mutaciones: catálogo → `tests/scrum2198e-listas-de-alarmas.test.mjs`

`src/modules/jobs/domain/listasDeAlarmas.ts`. Nadie lo llama todavía: sin rutas, sin base y sin pantalla.

### La norma, leída en el BOE consolidado el 26-dic-2026

| Norma | Qué se usa | Vigente desde |
|---|---|---|
| [Orden INT/316/2011](https://www.boe.es/buscar/act.php?id=BOE-A-2011-3170) | art. 5, anexos II y III | 18-ago-2011 (última actualización de la orden, 9-sep-2020: no toca ni el artículo ni los anexos) |
| [RD 2364/1994](https://www.boe.es/buscar/act.php?id=BOE-A-1995-608) | art. 43 | 11-mar-2010 |
| RD 2364/1994 | art. 135 | 13-dic-2001 |
| [Orden INT/314/2011](https://www.boe.es/buscar/act.php?id=BOE-A-2011-3168) | art. 14.3 | 18-ago-2011 |

Las tres constan en el BOE sin derogar. La disposición transitoria tercera de la Orden INT/316/2011 deja vigentes los anexos II y III «hasta el
momento de la entrada en vigor de la Norma EN ó UNE, en la que se desarrollen los procedimientos para la realización de estas revisiones».

| Lista | Cada | Máximo entre dos | Artículo |
|---|---|---|---|
| Anual | 12 meses | 14 meses | 43.2 |
| Trimestral | 3 meses | 4 meses | 43.1 |

### Lista anual, punto a punto

| Punto | De dónde sale |
|---|---|
| La central receptora ha puesto el sistema en pruebas | anexo II, «Situación de pruebas» |
| Registro de incidencias sacado (últimos 15 días, si caben) | anexo II, «Situación de pruebas» |
| El registro no muestra fallos de alimentación | anexo II, «Alimentación del sistema» |
| Llega corriente de la red | anexo II, «Alimentación del sistema» |
| Toma de tierra correcta | anexo II, «Alimentación del sistema» |
| Salidas auxiliares con red: unos 13,8 V (±5 %) | anexo II, «Alimentación del sistema» |
| Salidas auxiliares solo con batería: unos 12 V (±5 %) | anexo II, «Alimentación del sistema» |
| Carga de la batería: unos 13,8 V (±5 %) | anexo II, «Alimentación del sistema» |
| La batería no pasa de 6 años (si pasa, cámbiala) | anexo II, «Alimentación del sistema» |
| Corte de red de 1 minuto: el fallo y la vuelta salen en el teclado y llegan a la central receptora | anexo II, «Alimentación del sistema» |
| Batería quitada 1 minuto: el fallo y la vuelta salen en el teclado y llegan a la central receptora | anexo II, «Alimentación del sistema» |
| El tamper funciona (grados 2 y 3) | anexo II, «CIE o Central» |
| El antidespegue funciona, si lo lleva (grado 3) | anexo II, «CIE o Central» |
| Tornillos, bisagras y cerradura de la caja, bien | anexo II, «CIE o Central» |
| Cables y conexiones por dentro, bien | anexo II, «CIE o Central» |
| Los usuarios no tienen problemas al usarla (pregúntales) | anexo II, «ACE(s) o teclado(s)» |
| Pantalla, teclas, luces y zumbador funcionan | anexo II, «ACE(s) o teclado(s)» |
| El tamper del teclado funciona (grados 2 y 3) | anexo II, «ACE(s) o teclado(s)» |
| El antidespegue del teclado funciona (grado 3) | anexo II, «ACE(s) o teclado(s)» |
| Probado y funciona | anexo II, «Detectores y actuadores manuales» |
| Cubren su zona: no los tapan muebles, cajas ni carteles | anexo II, «Detectores y actuadores manuales» |
| Pulsadores de atraco y otros avisos manuales funcionan | anexo II, «Detectores y actuadores manuales» |
| Tamper de varios detectores, al azar: llega a la central receptora (grados 2 y 3) | anexo II, «Detectores y actuadores manuales» |
| Al tapar los volumétricos antienmascaramiento, llega el aviso a la central receptora (grado 3) | anexo II, «Detectores y actuadores manuales» |
| Las pruebas de los detectores salen en el registro | anexo II, «Detectores y actuadores manuales» |
| Un usuario la conecta con su código, partición a partición | anexo II, «Operativa habitual» |
| El tiempo de salida es correcto | anexo II, «Operativa habitual» |
| Con una alarma de robo suenan las sirenas | anexo II, «Operativa habitual» |
| El grabador de vídeo responde a robo y a atraco | anexo II, «Operativa habitual» |
| La alarma llega a tiempo a la central receptora: unos 20 s por línea fija o GSM, casi al momento por IP o GPRS | anexo II, «Comunicaciones» |
| Responde a una llamada entrante, aunque comparta línea | anexo II, «Comunicaciones» |
| Con dos vías: al cortar la principal, avisa por la otra en 1 minuto más o menos | anexo II, «Comunicaciones» |
| Con dos vías: al quitar la antena GSM y perder cobertura, avisa por la línea fija | anexo II, «Comunicaciones» |
| Con dos vías: sin la principal, las alarmas llegan por la otra | anexo II, «Comunicaciones» |
| Con dos vías: la principal está conectada otra vez | anexo II, «Comunicaciones» |
| La central receptora entra a distancia por todas las vías y puede manejar el sistema | anexo II, «Contacto bidireccional» |
| Las señales de test automático salen enviadas en el registro | anexo III, «Funciones automáticas de test» |
| La central receptora confirma que le han llegado todas las señales | anexo II, «Situación de pruebas» |
| Registro final sacado: están todas las pruebas | anexo II, «Registro final» |
| La central receptora ha quitado el modo de pruebas | **práctica habitual** |

### Lista trimestral, punto a punto

| Punto | De dónde sale |
|---|---|
| La central receptora ha puesto el sistema en pruebas | **práctica habitual** |
| Llega corriente de la red | anexo III, «Objetivos» |
| La batería funciona | anexo III, «Objetivos» |
| Un fallo de red llega a la central receptora (puede tardar) | anexo III, «Funciones automáticas de test» |
| Un fallo de batería llega a la central receptora | anexo III, «Funciones automáticas de test» |
| Probado y funciona | anexo III, «Objetivos» |
| Pulsadores de atraco y otros avisos manuales funcionan | anexo III, «Objetivos» |
| Las sirenas suenan | anexo III, «Objetivos» |
| Los avisos llegan a la central receptora por todas las vías | anexo III, «Objetivos» |
| Las señales de test automático salen enviadas en el registro | anexo III, «Funciones automáticas de test» |
| Registro de incidencias sacado y revisado | anexo III, «Funciones automáticas de test» |
| Los usuarios no tienen problemas al usarla (pregúntales) | anexo III, «Objetivos» |
| La empresa que la instaló certificó las funciones de test | anexo III, «Alternativa automatizada y bidireccional» |
| La conexión a distancia se ha probado cada mes, por todas las vías | anexo III, «Alternativa automatizada y bidireccional» |
| El cliente, por teléfono, ha activado el atraco y los detectores | anexo III, «Alternativa automatizada y bidireccional» |
| La central receptora ha quitado el modo de pruebas | **práctica habitual** |

### Decisiones

- Un punto «por elemento» en una instalación sin elementos apuntados se contesta una vez. Si no, saldría completa sin probar un detector.
- «Completa» es nada sin contestar. Un «mal» cuenta solo con su nota (SCRUM-2198 c.25086): sin ella se guarda a medias y sigue pendiente. Una
  nota o una foto sin resultado tampoco cuenta.
- La anual lleva un punto del anexo III (las señales de test automático): con él mira todo lo de la trimestral, salvo lo de hacerla a
  distancia. Lo comprueba la prueba ③. Que una visita valga por las dos **no lo dice la norma**: es una lectura.
- La validación devuelve códigos, no frases.

### Límites

- 🟠 Ningún abogado ha revisado las listas ni los plazos. Son datos que el profesional puede editar.
- 🟠 No se ha comprobado si ya hay una norma UNE que sustituya a los anexos: el catálogo de UNE no está en el BOE.
- El módulo solo no lo llama nadie, y `tests/scrum411-exports-inalcanzables.test.mjs` caía. Con las rutas de la segunda mitad ya no es inalcanzable.
- 🟠 La copia firmada que hay que dar al usuario no es un punto: se entrega después de firmar, y la lista se cierra al firmar.

Textos: `docs/microcopy/2026-12-26-SCRUM-2198-listas-de-alarmas.md`, firmados en SCRUM-2198 comentario 25086.

| Aceptación | Dónde se ve |
|---|---|
| Las dos plantillas, con plazos, norma y fecha del texto | `PLANTILLAS_DE_ALARMA`; pruebas ① y ② |
| Validación cerrada de los puntos y de lo contestado | pruebas ④, ⑥, ⑦ y ⑨ |
| «¿Está completa?» = nada sin contestar | pruebas ⑤, ⑧ y ⑩ |
| Editar una lista sube su versión; otro comercio no la ve | NO HECHO → segunda mitad de la tarea, con las rutas |
| Comprobado en yaqu.app | NO HECHO → nada lo usa todavía |

---

## 2198e, segunda mitad · Las rutas para ver, copiar y editar las listas

**Puesto:** S1 · **Rama:** `scrum-2198e-listas-de-alarmas` · 27-dic-2026
**Medido contra:** `origin/main` = `c432085c7c09424183f02ceb8a2082f162af1a3c` · 2026-12-27T00:08:20Z, con `scrum-2198d-esquema-mantenimientos` (`ea4552911`) fusionada
A9: sin fallo que generalice — son rutas nuevas, no un defecto.
Mutaciones: catálogo → `tests/scrum2198e-rutas-de-listas.test.mjs`
Mutaciones: con base → `tests/scrum2198e-listas-postgres.test.mjs` (`MUTACIONES_CON_BASE`)

Todo en `maintenance.routes.ts`. No cambia el esquema, no manda nada a nadie y no toca dinero.

| Ruta | Qué hace |
|---|---|
| `GET /admin/maintenance/listas` | Las dos de serie y las de la empresa |
| `POST /admin/maintenance/listas` `{ clave }` | La copia de la empresa de una de serie. Si ya la tiene, devuelve la que hay (200 en vez de 201) |
| `PUT /admin/maintenance/listas/:id` `{ version, … }` | Cambia nombre, plazos o puntos y sube la versión. Con una versión vieja, 409 y no escribe |

- **Con `MAINTENANCE_ENABLED` apagado, 404 para todos.** El interruptor va delante del rol: detrás, el operario recibiría un 403.
- **Encendido, solo el administrador**, como el resto del módulo.
- **Dos toques a la vez, una copia:** cerrojo por empresa. No hay índice único que lo diga y el esquema no se toca.
- **Lo ya hecho no cambia:** cada parte lleva su copia de los puntos, y el plan, sus plazos. La ruta solo escribe en la lista.
- La norma y su fecha no se editan. El máximo no puede quedar por debajo del intervalo.
- Los errores son códigos, sin frase para la persona: los pondrá la pantalla, con los textos firmados.

### Límites

- 🟠 Una sola copia viva por cada lista de serie. Para tener dos variantes de la anual haría falta poder duplicar; no está pedido.
- 🟠 No se puede archivar ni restaurar una lista desde aquí.
- 🟠 `GET` no dice qué puntos son de la norma y cuáles práctica habitual. El dato está en el módulo; se añade si la pantalla lo quiere.
- Tres pruebas pedían declarar piezas nuevas: scrum411 (3 exports que usarán las tareas 8 y 9), scrum1185 (las 3 rutas, sin pantalla todavía, y 2 de esos exports) y scrum419 (la prueba nueva que necesita Postgres). Declaradas el 27-dic-2026 con el permiso de Luis, fundador, tecleado en la ventana del orquestador a las 02:00:24.823 UTC (uuid 8a9b891f-2008-4b33-ac4d-d81dd091ef6f): «sí, sube los mantenimientos apagados según se vayan haciendo, y apunta sus piezas nuevas en las listas de pruebas». Solo se añade: no cambia lo que mira ninguna prueba.

| Aceptación | Dónde se ve |
|---|---|
| Editar una lista sube su versión | R5, y contra Postgres |
| Otro comercio no la ve ni la edita | R2, y contra Postgres |
| Apagado, las rutas no existen | R1 |
| Editar no cambia una revisión hecha | `tests/scrum2198e-listas-postgres.test.mjs` |
| Comprobado en yaqu.app | NO HECHO → el interruptor está apagado y no hay pantalla |

---

## 2198g · La lista dentro del parte, lo que se firma y cuándo queda hecha la revisión (tareas 8 y 9, servidor)

**Puesto:** S1 · **Rama:** `scrum-2198g-lista-en-el-parte` · 27-dic-2026
**Medido contra:** `origin/main` = `d0ed8a2bc778fa30fc44e37726d5692d0d38763f` · 2026-12-27T02:10:48Z, con `scrum-2198e-listas-de-alarmas` (`2d1d63d1e`) y `scrum-2198f-instalaciones-y-planes` (`c0d548573`) fusionadas
A9: sin fallo que generalice — es una pieza nueva, no un defecto.
Mutaciones: catálogo → `tests/scrum2198g-lista-en-el-parte.test.mjs`
Mutaciones: con base → `tests/scrum2198g-revision-postgres.test.mjs` (`MUTACIONES_CON_BASE`)

Sin rutas nuevas, sin esquema y sin pantalla. Nada de esto crea presupuestos ni facturas, ni manda mensajes.

### Qué hace

| Paso | Cómo queda |
|---|---|
| Abrir el parte de una revisión | Nace con su copia: la lista entera con su versión y su norma, la instalación, sus detectores y qué toca contestar |
| Segunda visita | Copia la lista de la **primera**, no la de la empresa, y trae solo lo que falta. Cuenta lo que firmó el técnico, no los partes a medias |
| Contestar | `PATCH /admin/partes/:id` con `checklist: { respuestas, piezas }`, entero. Las fotos, por su número: la huella la pone el servidor |
| Firmar | Versión 3 del sello: la 2 más la lista. Después no se puede cambiar |
| Terminar | Al firmar el técnico, si entre todas las visitas firmadas no falta nada: día de la revisión en el trabajo, última y próxima en el plan. Una sola vez |

- **Un parte sin lista da la huella de siempre.** Hay cuatro huellas calculadas con el código anterior y fijadas en la prueba, dos por versión.
- **La próxima** se cuenta en meses de calendario desde el día en que firma el técnico, con la hora de la empresa (en España sin zona, la de Madrid),
  y se guarda al mediodía de ese día. La cuenta es la de la agenda de revisiones (`venceElDia` y `sumarMeses`, 2198f), no una copia.
- **Dos visitas firmadas a la vez** se esperan: cerrojo sobre el trabajo antes de firmar. Sin él, ninguna ve la otra y la revisión no acabaría nunca.
- **Un parte con lista se comprueba siempre al firmar,** aunque quien firma no mande huella: si alguien guardó entre medias, 409 `parte_cambiado`.
- **Una foto puesta en un punto no se borra** hasta quitarla del punto: 409 `foto_en_la_lista`.
- **Sin material ni horas también se firma,** si hay al menos un punto contestado: ya dice qué se hizo. Un «mal» sin su nota no cuenta. Un parte
  sin lista y sin líneas sigue dando `parte_vacio`.
- El estado del trabajo no cambia.

**Con `MAINTENANCE_ENABLED` apagado** el parte nace sin lista, y un `checklist` en el PATCH se ignora, como cualquier campo que no existe. Si se
apaga con una revisión a medias, el parte que ya llevaba lista se sigue rellenando y firmando: no se pierde lo escrito.

### Límites

- 🟠 La pantalla del parte todavía trata como vacío todo parte sin líneas; la de la revisión es la tarea 10.
- El parte copia el nombre y el sitio de cada aparato, y quedan dentro de lo firmado, como el resto del parte. Es así a propósito: taparlos
  después rompería la huella.
- El nº de contrato no se copia al parte, a propósito.
- 🟠 Una avería apuntada («mal», con su nota) cuenta como contestada y no vuelve a salir en la segunda visita.
- 🟠 Un detector que se da de alta con la revisión empezada entra en la siguiente.
- La lista no sale en `GET /admin/partes`, solo al abrir el parte.
- Piezas nuevas declaradas en las listas de pruebas: scrum1185 y scrum1194d (el `checklist` del PATCH, sin pantalla todavía) y scrum419 (las cinco
  pruebas que necesitan Postgres). Salen de scrum411 y scrum1185 `estaCompleta`, `sinContestar` y `validarContestada`, que ya se usan. Permiso de
  Luis, fundador, tecleado en la ventana del orquestador el 27-dic-2026 a las 02:00:24.823 UTC (uuid 8a9b891f-2008-4b33-ac4d-d81dd091ef6f,
  registrado en SCRUM-1656 comentario 25120): «sí, sube los mantenimientos apagados según se vayan haciendo, y apunta sus piezas nuevas en las
  listas de pruebas». No cambia lo que mira ninguna prueba.

| Aceptación | Dónde se ve |
|---|---|
| Un parte sin lista da la misma huella que hoy; los sellados con 1 y 2 se siguen comprobando | `tests/scrum2198g-lista-en-el-parte.test.mjs` |
| Cambiar una respuesta firmada rompe la huella | La misma, dato a dato, y contra Postgres en `tests/scrum2198g-revision-postgres.test.mjs` |
| Local cerrado: firmado y sigue pendiente | `tests/scrum2198g-revision-postgres.test.mjs` |
| Segunda visita: solo salen los puntos que faltan | `tests/scrum2198g-revision-postgres.test.mjs` |
| Dos firmas a la vez, una sola próxima fecha | `tests/scrum2198g-revision-postgres.test.mjs` |
## 2198f · Instalaciones, detectores, planes de revisión y lo que vence

**Puesto:** S1 · **Rama:** `scrum-2198f-instalaciones-y-planes` · 27-dic-2026
**Medido contra:** `origin/main` = `d0ed8a2bc778fa30fc44e37726d5692d0d38763f` · 2026-12-27T02:10:48Z
A9: sin fallo que generalice — son rutas nuevas.
Mutaciones: catálogo → `tests/scrum2198f-instalaciones-y-planes.test.mjs`
Mutaciones: con base → `tests/scrum2198f-postgres.test.mjs` (`MUTACIONES_CON_BASE`)

Todo detrás de `MAINTENANCE_ENABLED` (apagado: 404 para todos) y solo para el administrador. No cambia el esquema ni manda nada a nadie.

| Ruta, bajo `/admin/maintenance` | Qué hace |
|---|---|
| `GET /instalaciones` · `GET /instalaciones/:id` | La lista, entera o de un cliente; y la ficha con sus detectores y sus planes |
| `POST /instalaciones` · `PUT /instalaciones/:id` | Alta y edición. Con `parentId` se mueve un detector a otra instalación |
| `POST /instalaciones/:id/elementos` | Un detector, sirena o teclado de esa instalación |
| `POST /planes` | El plan de una instalación con una lista. Los plazos salen de la lista (anual 12 y 14, trimestral 3 y 4) si no se dicen otros |
| `PUT /planes/:id` | Cambiar la fecha o los plazos, pausar y reanudar |
| `GET /revisiones` | Vencidas, este mes y próximas |

- **El día es el de España.** Con el servidor en UTC, de medianoche a las dos de la madrugada saldría el día anterior. La zona es la de la
  empresa y, si no la tiene guardada, la de Madrid (`zonaAlPintar`).
- **`nextDueAt` guarda el mediodía de ese día.** Si la empresa cambia de zona, el día no se mueve. Quien calcule la próxima al completar
  una revisión usa `venceElDia` y `sumarMeses`: `addMonths` cuenta con el reloj del servidor y del 31 de enero salta a marzo.
- **Vence hoy = este mes.** Vencida es desde mañana.
- **Un solo nivel.** Un detector no puede tener detectores, ni una instalación con detectores o con plan colgar de otra. Así no hay ciclos,
  y un cerrojo por empresa lo mantiene con dos cambios a la vez.
- **Un plan de revisión nace siempre con `proposeQuote` en `false`** y no se puede encender desde aquí.
- **Un plan por instalación y lista, aunque esté pausado.** Pedirlo otra vez devuelve el que hay, tal como está.
- **Pasarse del tope se avisa** (`limitOn`, `pastLimit`); no se impide.
- Los planes de antes (MANT-1) ni salen en estas listas ni se editan por aquí.

### Límites

- 🟠 Pausar y cancelar (`DELETE /admin/maintenance/:id`, de antes) dejan el plan igual: `active: false`. La base no los distingue.
- 🟠 El borrado de una instalación (`customerAdmin.ts`) no toma el cerrojo: un detector dado de alta en ese mismo instante quedaría suelto.
- 🟠 Si se borra la instalación, su plan deja de salir en las listas, porque ya no dice de cuál era.
- 🟠 La lista de equipos de la ficha del cliente enseña también los detectores, uno a uno, sin decir de quién cuelgan.
- Piezas nuevas declaradas en las listas de pruebas: scrum1185 (4 rutas sin pantalla todavía y 2 altas cuyo cuerpo la sonda no sabe leer) y
  scrum419 (la prueba nueva que necesita Postgres). Permiso de Luis, fundador, tecleado en la ventana del orquestador el 27-dic-2026 a las
  02:00:24.823 UTC (uuid 8a9b891f-2008-4b33-ac4d-d81dd091ef6f, registrado en SCRUM-1656 comentario 25120): «sí, sube los mantenimientos
  apagados según se vayan haciendo, y apunta sus piezas nuevas en las listas de pruebas». Solo se añade: no cambia lo que mira ninguna prueba.
- Los datos propios del tipo (`details`: grado, conexión a central) no se piden todavía: sus claves están sin fijar. La referencia del Excel
  se enseña y no se edita: la escribe la importación.

| Aceptación | Dónde se ve |
|---|---|
| Vencida, este mes y próxima salen en su sitio, con la hora de España | F6 |
| Apagado no existe; encendido, solo el administrador | F1 |
| Cliente, sitio, instalación y lista de la misma empresa | F2, y contra Postgres |
| Ni padre de sí mismo ni ciclos | F3, y contra Postgres con dos cambios a la vez |
| Un plan vencido no entra en el lote de presupuestos | `tests/scrum2198f-postgres.test.mjs` |
| Comprobado en yaqu.app | NO HECHO → el interruptor está apagado y no hay pantalla |

---

## 2198h · «Crear visita»: la revisión pasa a ser un trabajo (mitad servidor)

**Puesto:** S1 · **Rama:** `scrum-2198h-crear-visita` · 27-dic-2026
**Medido contra:** `origin/main` = `47b0243ce62fb3103a3e62b07bafbe9765865172` · 2026-12-27T03:25:40Z, con `scrum-2198g-lista-en-el-parte` (`f6139702f`) fusionada
A9: sin fallo que generalice — es una ruta nueva.
Mutaciones: catálogo → `tests/scrum2198h-crear-visita.test.mjs`
Mutaciones: con base → `tests/scrum2198h-postgres.test.mjs` (`MUTACIONES_CON_BASE`)

`POST /admin/maintenance/planes/:id/visitas` `{ scheduledAt, assignedUserIds }`. Detrás de `MAINTENANCE_ENABLED` y solo para el administrador.

- **Nace un trabajo directo, sin presupuesto:** `agendado`, con su fecha, sus técnicos, su instalación, la dirección de su sitio, el nombre del
  plan y el tipo «mantenimiento». Guarda el día que tocaba, porque el plan avanzará.
- **Una sola visita abierta por plan.** Si la hay, 409 `visit_already_open` con el trabajo que es. Dos toques a la vez: uno crea y el otro
  recibe eso. Abierta es sin completar y sin archivar, esté el trabajo como esté (Parte L).
- **Lo que vence dice si ya tiene visita:** `openVisit` en la agenda y en la ficha de la instalación.
- **No avisa a nadie.** El alta de trabajos de la casa (`POST /admin/jobs`) tampoco manda nada: solo apunta `trabajo_creado` en la auditoría,
  y aquí se hace lo mismo. Ninguna tarea programada lee los trabajos agendados. La prueba apunta toda escritura y solo ve tres: el trabajo,
  sus técnicos y ese apunte.
- La fecha lleva su zona; sin ella se rechaza. La lista de técnicos es obligatoria y puede ir vacía: es el propietario, que no tiene ficha de técnico.
- Piezas nuevas declaradas, con el mismo permiso del fundador que cita la sección 2198f: en scrum1185, la ruta, sin pantalla todavía; en
  scrum419, la prueba con Postgres.
- `scripts/seed-video.mjs` escribe ahora a `null` el técnico y el día de revisión de sus trabajos (lo pide scrum761, que no se toca): nacen de
  un presupuesto, y es la misma fila que deja `ensureJobForQuote`.

### Límites

- 🟠 El portal del cliente enseña su próxima visita agendada, sea del trabajo que sea (SCRUM-1018): quien abra su enlace verá también ésta. No se le manda nada.
- 🟠 Si se archiva una visita, se crea otra y luego se desarchiva la primera, quedan dos abiertas. Desarchivar es de otra ruta.
- 🟠 Cambiar de técnico o de día se hace en el trabajo, como en cualquier otro.

| Aceptación | Dónde se ve |
|---|---|
| Nace con técnico, fecha e instalación | H3 |
| El parte de la visita nace con la lista de su plan | `tests/scrum2198h-postgres.test.mjs` |
| Dos toques a la vez crean uno solo | `tests/scrum2198h-postgres.test.mjs` |
| Con visita abierta lo dice y no crea otra | H4 |
| Ni presupuesto ni avisos | H3, y contra Postgres |
| Comprobado en yaqu.app | NO HECHO → el interruptor está apagado y no hay pantalla |

---

## 2198k · La lista, la instalación y las piezas en el PDF del parte (tarea 11)

**Puesto:** S1 · **Rama:** `scrum-2198k-lista-en-el-pdf` · 27-dic-2026
**Medido contra:** `origin/main` = `c91d6883edad5f4a4dd1b79498ad9d8236c26004` · 2026-12-27T03:14:12Z, sobre `scrum-2198g-lista-en-el-parte` (`43b2c99af`)
**Skill UI:** cargada (`yaqu-premium-ui`; 0 colores ni letras nuevas: los del PDF del parte)
A9: sin fallo que generalice — es una pieza nueva, no un defecto.
Mutaciones: catálogo → `tests/scrum2198k-lista-en-el-pdf.test.mjs`

Sin rutas nuevas, sin esquema y sin tocar el sello. Es el mismo PDF que se descarga y el que se manda por WhatsApp.

### Qué sale, solo si el parte lleva lista

| Parte del papel | Qué dice |
|---|---|
| Arriba | La lista con su versión, su norma de referencia, la instalación y cuántos bien, mal, no aplica y sin contestar |
| Los puntos de esta visita | Por apartado, y detector a detector. Cada uno con su resultado, su nota y el número de sus fotos |
| Sin contestar | Lo dice en su fila. Un «mal» sin nota sale como «Mal» y avisa de que cuenta como sin contestar, igual que en la revisión |
| Segunda visita | Solo sus puntos, y lo dice |
| Piezas cambiadas | Cantidad, pieza y aparato. Si no hay, también se dice |
| Cada hoja | Repite la cabecera, el apartado y de qué parte es; lleva su número. Ninguna fila se parte |
| Las firmas | Juntas, como antes. Si caen en otra hoja, llevan encima el resumen de la lista |

- **Un parte sin lista da el mismo PDF, byte a byte:** comparado con el generador anterior y la fecha fija en seis casos. La prueba fija tres de
  esos papeles por su contenido sin comprimir, para no depender de la versión de Node.
- **Las fotos** salían en miniatura al final, con su texto y su fecha, y siguen ahí. Con lista van numeradas y cada punto nombra las suyas. La
  que no se puede imprimir (WebP) deja su hueco dicho; sin lista se sigue saltando.
- **El DNI del técnico no se pinta.** Falta decidir dónde se guarda el que se firmó.

### Límites

- 🟠 El papel se genera cada vez que se pide: cambiar este dibujo cambia el de los partes ya firmados con lista. Hoy no hay ninguno.
- 🟠 El PDF no dice cuándo fue la visita anterior ni qué se contestó en ella.

Textos: `docs/microcopy/2026-12-27-SCRUM-2198-lista-en-el-pdf.md`, firmados en SCRUM-2198 comentario 25126.

| Aceptación | Dónde se ve |
|---|---|
| El PDF de un parte antiguo no cambia | `tests/scrum2198k-lista-en-el-pdf.test.mjs` |
| El nuevo trae todos los puntos | La misma, con 40 puntos y hasta 45 detectores |
| Nombre y firma del técnico | Ya salían: `tests/scrum1952-firma-y-pdf-del-parte.test.mjs` |
| DNI del técnico | NO HECHO → tarea 12 |
| Comprobado en yaqu.app | NO HECHO → el interruptor está apagado |
## 2198j · La lista de comprobación en la pantalla del parte

**Puesto:** S4 · **Rama:** `scrum-2198j-lista-en-pantalla-del-parte` · 27-dic-2026
**Medido contra:** `origin/main` = `ec7b3608c82048c3ada08f063969969071a1959e` · 2026-12-27T04:29:27Z
**Skill UI:** cargada (`yaqu-premium-ui`, `impeccable`, `design:ux-copy`)
A9: sin fallo que generalice — es una pantalla nueva.
Mutaciones: catálogo → `tests/scrum2198j-lista-en-pantalla.test.mjs` (18, caen las 18)

La hoja del parte enseña la lista solo si el parte la lleva (`public/dashboard/js/parteLista.js`). El servidor no cambia.
Textos firmados: `docs/microcopy/2026-12-27-SCRUM-2198-lista-en-pantalla-del-parte.md`.

- **Cada punto** se contesta con un toque: Bien, Mal o No aplica. «Mal» abre la nota, y sin nota sigue contando como sin contestar, igual
  que en el servidor. Nota y foto, también en los demás.
- **Por sección, plegada**, con lo que lleva cada una. Se abre la primera a la que le falta algo. Los detectores van juntos dentro de la suya.
- **Abajo, siempre a la vista**, cuántos faltan y «Siguiente», que lleva al próximo sin contestar aunque su sección esté plegada.
- **Se guarda sola**, en la misma fila que el resto del parte. Lo que se toca con un guardado en el aire va en el siguiente.
- **Sin red** se dice, queda en el móvil (`yaqu_parte_lista_<id>`: siete días, y se borra al cerrar sesión) y se vuelve a intentar cada
  30 segundos, al volver la red, con el siguiente toque y al abrir el parte.
- **Con un punto contestado se puede firmar** sin material ni horas. Antes de firmar se enseñan la cuenta, lo que está mal y las piezas.
- **Firmado**, se lee todo y no se toca nada. Si se firmó en otro sitio con algo de aquí sin subir, se dice que no entró.

Medido en Chromium con la lista anual y 30 detectores (69 puntos):

| Qué | Cifra |
|---|---|
| 390, 768 y 1280, con todo abierto | Sin desbordes y ningún control de menos de 44 px |
| Contestar los 69 con «Siguiente» y «Bien» | 10,1 ms el que más; 37 envíos de hasta 6,2 KB |
| Lo mismo con el procesador seis veces más lento | 30 ms de mediana, 145 ms el que más |
| Un parte sin lista (borrador, vacío y firmado, a 390 y 1280) | HTML y foto idénticos a los de `c91d6883` |

### Límites

- 🟠 **Diez fotos por parte se quedan cortas** con 30 detectores: la 11.ª se rechaza, y el cupo es el mismo que el de las fotos del trabajo.
  Quitar una foto de su punto no la borra del parte ni libera sitio.
- 🟠 **Dos personas con el mismo parte abierto en dos móviles:** el último guardado manda la lista entera y pisa lo del otro. Se arregla en el
  servidor, comparando la huella al guardar como ya se hace al firmar.
- 🟠 La foto que no se sube sin red hay que repetirla: el fichero no se queda en el móvil.
- 🟠 Al quitar la única respuesta de un parte vacío, los botones de firmar no vuelven a verse en espera hasta reabrirlo. Al pulsarlos sí se
  dice que está vacío.
- Piezas apuntadas en las listas de pruebas, con el permiso de Luis citado en 2198f: el botón de foto en scrum2045. Y `checklist` sale de
  scrum1194d y pasa a `retiradas` en scrum1185, porque ya se consume.

| Aceptación | Dónde se ve |
|---|---|
| Lo que falta es lo que dice el servidor | ② |
| Dos guardados seguidos no se pisan | ④ |
| Sin red avisa y no se pierde nada | ⑤ |
| Firmado, solo lectura | ⑥ |
| Nota y foto por punto | ⑦ |
| Un parte sin lista, igual que antes | ① y la comparación de arriba |
| Comprobado en yaqu.app y en un móvil de verdad | NO HECHO → el interruptor está apagado |

---

## 2198o · Buscar y filtrar revisiones e instalaciones, en el servidor

**Puesto:** S1 · **Rama:** `scrum-2198o-filtros` · 27-dic-2026
**Medido contra:** `origin/main` = `f1765c3c47113c2b4316594e4cadffcd010fa1fc` · 2026-12-27T05:53:03Z
A9: sin fallo que generalice — es una ruta nueva y parámetros nuevos en otra.
Mutaciones: catálogo → `tests/scrum2198o-filtros-en-el-servidor.test.mjs`

`GET /admin/maintenance/revisiones/buscar` es nueva. `GET /revisiones` se queda como estaba, y las dos sacan cada revisión de la misma función
(`revisionesParaFuera`). `GET /instalaciones` gana filtros, `city` y `opciones`, sin perder nada. Las `opciones` llevan `valor`, `nombre` y cuántas
hay (`n`) con los DEMÁS filtros puestos y sin el suyo.

- **Los estados:** `pasa_del_maximo` (el tope contado desde la última ya ha pasado), `vencida` (antes de hoy), `a_punto` (de hoy a dentro de 30 días),
  `mas_adelante` y `en_pausa`, que manda sobre la fecha. Pedir `vencida` trae también las que pasan del máximo. Sin pedir ninguno, todas menos las pausadas.
- **`desde` y `hasta`** incluyen los dos días, en la zona de la empresa. Vale poner uno solo.
- **Lo escrito y lo marcado en un mismo campo se suman;** entre campos distintos se cumplen todos. Ni tildes ni mayúsculas cuentan.
- **La población** es la del sitio y, si no tiene, la de la ficha del cliente. Si no hay ninguna es una opción propia, con el valor vacío: `poblaciones=`
  pide justo ésas. «Getafe», «GETAFE» y «getafe » son la misma. No se saca de la dirección escrita.
- **`address` es la del sitio.** La de la ficha del cliente es la de facturar: no se da por buena, y sin sitio va `null`.
- **`tecnicos=0` es el propietario:** una visita puesta sin técnico. Sin visita no va nadie, y no cuenta ahí.
- **Una opción marcada sale aunque se quede en 0**, para poder quitarla.
- **Una coma del nombre no parte la opción:** cada valor viaja codificado (`Palmas%2C%20Las,Getafe`) y se separa antes de descodificar.
- **Un filtro desconocido, repetido o mal escrito es un 400.** Un número de otra empresa no da error ni dice que existe: no da filas.
- **Se filtra en memoria.** Se traen las filas de la empresa con lo justo. En SQL sería una consulta por filtro, y buscar sin tildes pide una
  extensión que la base no tiene.

Medido en un Postgres desechable y en local: 2.000 instalaciones con una revisión cada una, 20.000 detectores y unos 9.000 trabajos en la misma
empresa. Mediana de 15 y peor caso, con el ordenador desahogado y con el ordenador al 100 %:

| Petición | Desahogado | Al 100 % | Consultas |
|---|---|---|---|
| Buscar, sin filtros | 57 ms · 75 | 254 ms · 412 | 13 |
| Escribiendo un cliente | 50 ms · 54 | 155 ms · 273 | 13 |
| Escribiendo una letra en dos campos | 56 ms · 66 | 150 ms · 292 | 13 |
| Fechas y orden por población | 56 ms · 63 | 120 ms · 186 | 13 |
| Instalaciones, sin filtros | 50 ms · 75 | 107 ms · 234 | 7 |

Las consultas no crecen con las filas, y no se ha añadido ninguna columna ni índice.

### Límites

- 🟠 La lista de clientes va entera en `opciones`: con 2.000 clientes son unos 100 KB sin comprimir (11 KB comprimidos) en cada pausa al escribir.
- 🟠 Al quitar tildes la «ñ» se compara como «n» (`sinTildes`): dos poblaciones que solo difieran en eso saldrían juntas.
- 🟠 Diez peticiones a la vez de esa empresa tardan entre 0,4 y 1,3 s en total: el filtrado ocupa el proceso.
- `GET /revisiones` se queda sin pantalla que la use. Retirarla es otro cambio, con su permiso.
- Pieza nueva declarada en scrum419, la prueba con Postgres, con el mismo permiso del fundador que cita la sección 2198f. En la prueba de 2198f solo
  cambia dónde está el texto de una mutación, porque ese código se ha movido.

| Aceptación | Dónde se ve |
|---|---|
| Cada opción cuenta con los demás filtros y sin el suyo | O2, O7, O10 |
| Los estados, con el día de España | O8 |
| Desde y hasta | O9 |
| Escrito y marcado | O10 |
| Nada de otra empresa, ni por un dato roto | O1, y contra Postgres |
| Apagado no existe; encendido, solo el administrador | O1 |
| La misma revisión sale igual en las dos rutas | `tests/scrum2198o-postgres.test.mjs` |
| Comprobado en yaqu.app | NO HECHO → el interruptor está apagado |

## 2198m · Traer instalaciones de alarma de un Excel (mitad servidor)

**Puesto:** S1 · **Rama:** `scrum-2198m-importar-instalaciones` · 27-dic-2026
**Medido contra:** `origin/main` = `2467ae90da15ea84bf7e58e98818dbfad635242e` · 2026-12-27T04:01:23Z, sobre `scrum-2198h-crear-visita` (`946b6ba49`)
A9: sin fallo que generalice — son rutas nuevas.
Mutaciones: catálogo → `tests/scrum2198m-importar-instalaciones.test.mjs`
Mutaciones: con base → `tests/scrum2198m-postgres.test.mjs` (`MUTACIONES_CON_BASE`)

Detrás de `MAINTENANCE_ENABLED` (apagado: 404 para todos) y solo para el administrador. Sin cambio de esquema. El fichero lo leen las piezas
comunes de los importadores (`leerFichero`, `importadorCatalogo/motor.ts` y `peticion.ts`), sin tocarlas: mismos formatos, 5.000 filas y huella.

| Ruta, bajo `/admin/maintenance` | Qué hace |
|---|---|
| `POST /import/analizar` | La vista previa, fila a fila. No escribe |
| `POST /import/ejecutar` | Crea instalaciones, detectores y planes. Todo o nada |
| `GET /import/lote/:lote/previa` · `POST /import/lote/:lote/deshacer` | Qué se quitaría y qué no; y quitarlo |

- **No crea clientes ni sitios, ni avisa a nadie.** El cliente se busca por NIF y, sin él, por nombre. Si no está o puede ser dos, la fila no entra.
- **Sin duplicados.** Cada instalación guarda su referencia (`externalRef`, única por empresa): la del Excel o, si no trae, una de YaQu hecha con el
  cliente, el sitio, la dirección, el nombre y el contrato. Esa no se enseña. Una puesta a mano que se parece también cuenta como existente, y se dice.
- **Un sitio que no está no se crea:** `customer_sites` no guarda de qué lote viene y al deshacer se quedaría suelto. La dirección va a `location`.
- **Lo dudoso se dice y no se adivina:** una fecha que no se entiende, un «4» que puede ser cada 4 meses o 4 veces al año, «03/04/2026» en un fichero
  que trae «12/25/2025». Esa fila entra sin su revisión.
- **Una fila por detector también vale:** se juntan en su instalación. «3 PIR» son tres, numerados, y se dice; «12» a secas no crea ninguno.
- **Sin la lista anual o trimestral de la empresa no se importa** (409 `faltan_listas`): la instalación quedaría sin revisión y volver a traer el
  fichero no lo arreglaría.
- **Deshacer deja lo que alguien ha usado o tocado:** trabajo, parte, albarán, cambio posterior, detector o plan añadido. Los planes no guardan lote:
  son los que nacieron en el mismo instante que su instalación.

### Límites

- 🟠 La visita saca su dirección del sitio. Una instalación traída sin sitio la lleva en `location`, y su trabajo nace sin dirección.
- 🟠 Lo que ya existe no se completa: un Excel con más detectores o fechas nuevas no cambia nada en una instalación traída antes.
- 🟠 Un cambio de nombre aquí **y** de dirección o contrato en el Excel a la vez deja de reconocerla.
- 🟠 Una celda con dos periodicidades («anual y trimestral») no se entiende. En dos filas, sí.
- 🟠 Deshacer no queda en la auditoría: su lista de acciones es cerrada y no hay una para esto. Tampoco la hay en la de clientes.
- 🟠 El alta de un trabajo o de un parte con equipo no toma el cerrojo: uno creado en el mismo instante de deshacer quedaría apuntando a nada.
- 🟠 El censo de scrum1185 da por usadas `analizar` y `ejecutar` porque confunde su dirección con la de los otros importadores. No las usa nadie aún.
- Piezas nuevas declaradas en las listas de pruebas: scrum1185 (las 2 rutas del lote, sin pantalla todavía), scrum419 (la prueba nueva que necesita
  Postgres) y scrum1325b (la fecha con el mes en letras). Permiso de Luis, fundador, tecleado en la ventana del orquestador el 27-dic-2026 a las 02:00:24.823 UTC (uuid
  8a9b891f-2008-4b33-ac4d-d81dd091ef6f, registrado en SCRUM-1656 comentario 25120): «sí, sube los mantenimientos apagados según se vayan haciendo, y
  apunta sus piezas nuevas en las listas de pruebas». Solo se añade: no cambia lo que mira ninguna prueba.

| Aceptación | Dónde se ve |
|---|---|
| El mismo fichero dos veces: cero duplicados | M4, y contra Postgres |
| Cero avisos, presupuestos, trabajos y facturas | M3, y contra Postgres |
| Deshacer quita solo ese lote, y dice lo que no puede | M8, y contra Postgres |
| Dos personas a la vez no duplican; un fallo no deja medio lote | `tests/scrum2198m-postgres.test.mjs` |
| La vista previa no escribe y dice fila a fila qué pasará | M3, M5 y M6 |
| Comprobado en yaqu.app | NO HECHO → el interruptor está apagado y no hay pantalla |

## 2198m bis · La importación cabe en los 5 s de siempre, y la lista de lotes

**Puesto:** S1 · **Rama:** `scrum-2198m-importar-instalaciones` · 27-dic-2026
**Medido contra:** `origin/main` = `f1765c3c47113c2b4316594e4cadffcd010fa1fc` · 2026-12-27T06:11:02Z, sobre `ca13c6aec`
A9: comprobación → `tests/scrum728-seccion-critica-de-la-serie.test.mjs`
Mutaciones: catálogo → `tests/scrum2198m-importar-instalaciones.test.mjs`
Mutaciones: con base → `tests/scrum2198m-postgres.test.mjs` (`MUTACIONES_CON_BASE`)

La primera entrega subía el tiempo de la transacción a 60 s. Se quita: vuelven los 5 s. Solo la transacción, contra el Postgres de este PC, con
seis detectores y un plan por instalación; el peor de cuatro (empresa vacía y con 4.500 instalaciones, dos veces cada una):

| Filas | Importar antes | Importar ahora | Deshacer antes | Deshacer ahora |
|---|---|---|---|---|
| 1.000 | 990 ms | 427 ms | 458 ms | 102 ms |
| 2.500 | 2.251 ms | **1.066 ms** | 787 ms | **205 ms** |
| 5.000 | 3.952 ms | 1.955 ms (ya no se admite; otras veces, 2.600) | **fallaba** | 426 ms |
| 2.500, todas de un cliente que ya tiene 2.500 | 9.774 ms | **1.131 ms** | 256 ms | **233 ms** |

- **Lo caro es escribir, no mirar:** cotejar son unos 100 ms. Por eso sigue dentro del cerrojo. La excepción era un cliente con miles de alarmas (una cadena):
  cada fila se comparaba con todas las suyas, casi 9 s. Ahora solo con las de su mismo número de serie o su mismo nombre. Los detectores se ponen con una sola sentencia, que
  copia cliente, lote e instante de su instalación.
- **El tope baja de 5.000 a 2.500 filas** (`demasiadas_filas`, `max: 2500`), **y a 15.000 detectores** (`demasiados_detectores`, `max: 15000`): una celda puede
  decir «100 PIR».
- 🔴 **Deshacer un lote de 5.000 filas fallaba siempre** (500): preguntaba por cada detector y pasaba de los 32.767 parámetros que admite Postgres.
  Ahora lee lo que la empresa tiene apuntado a cualquier aparato y lo cruza aquí.
- **Si se acaba el tiempo** (o esperando a otra importación): 503 `tiempo_agotado` y no queda nada escrito. Vale para todas las rutas de
  instalaciones que toman el cerrojo; antes era un 500.
- **`GET /import/lotes`** → `{ lotes: [{ lote, createdAt, instalaciones, detectores, planes }] }`, del más nuevo al más viejo, 50 como mucho. Lo que
  queda de cada uno; uno deshecho del todo no sale. Sin columnas ni índices nuevos.

### Límites

- 🟠 Con una fila por detector, partir un Excel grande entre dos filas de la MISMA alarma pierde los del segundo trozo: la alarma ya existe. Se
  parte entre alarmas.
- 🟠 Los planes de un lote se cuentan por su instante, porque no lo guardan. Uno añadido después no cuenta.
- 🟠 No está medido en la base de producción: aquí sobra más de cuatro veces.
- El censo de scrum1185 tampoco pide declarar esta ruta. En scrum419, la prueba con Postgres pasa de 4 a 6 casos (mismo permiso de arriba).

| Aceptación | Dónde se ve |
|---|---|
| Ninguna transacción sube su tiempo | `tests/scrum728-seccion-critica-de-la-serie.test.mjs` |
| Tiempo agotado a medias: nada escrito y se dice | `tests/scrum2198m-postgres.test.mjs` |
| El fichero más grande entra y se deshace; y todo de un solo cliente | La misma |
| Los lotes de la empresa, solo para el administrador | M1 y M11 |
| Comprobado en yaqu.app | NO HECHO → el interruptor está apagado |

## 2198n · El DNI del técnico y el nº de autorización de la empresa (mitad servidor)

**Puesto:** S1 · **Rama:** `scrum-2198n-dni-del-tecnico` · 27-dic-2026
**Medido contra:** `origin/main` = `ec7b3608c82048c3ada08f063969969071a1959e` · 2026-12-27T04:06:50Z; la rama sale de `scrum-2198h-crear-visita` (`946b6ba49`)
A9: sin fallo que generalice — son un dato y una ruta nuevos.
Mutaciones: catálogo → `tests/scrum2198n-dni-y-autorizacion.test.mjs`
Mutaciones: con base → `tests/scrum2198n-postgres.test.mjs` (`MUTACIONES_CON_BASE`)

Permiso del fundador para guardar el DNI: 26-dic-2026 22:36:31 UTC, uuid 3654134b-f7ce-41f0-bd63-8552d78778a8 (arriba). Todo detrás de
`MAINTENANCE_ENABLED`, por empresa, y solo para el administrador. Sin cambio de esquema.

| Ruta | Qué hace |
|---|---|
| `GET /admin/team/:id/dni` | `{ identityDoc }`, o `null` si no lo tiene |
| `PUT /admin/team/:id/dni` `{ identityDoc }` | DNI o NIE con su letra; vacío o `null` lo quita |
| `GET` y `PUT /admin/merchant` | `licenseNumber`: una línea de hasta 40 caracteres; vacío o `null` lo quita |

- **Tiene su propia ruta.** La lista del equipo la piden seis pantallas; ponerlo ahí lo repartiría por todas sin que hiciera falta.
- **El técnico no lo lee, tampoco el suyo.** Ya lo sabe, y ninguna pantalla suya lo necesita. Si está mal, se lo dice al administrador.
- **La auditoría apunta que cambió** (`dni_tecnico_cambiado`: si había y si hay), en la misma transacción. El valor no se escribe.
- **Un fallo de la base no lo saca por el registro del servidor.** Prisma escribe los datos de la consulta dentro del error; aquí solo se
  apunta la clase y el código.
- **Que no sale por otro sitio se ha recorrido:** la aplicación real, con todas las lecturas de `/admin` montadas, como administrador y como
  técnico, con dos técnicos con DNI en el mismo trabajo. Son 241 respuestas, 142 de ellas buenas, y ninguna lo lleva.
- **Apagado, nada cambia:** la ruta del DNI contesta el 404 de cualquier ruta que no existe, la ficha no trae la clave nueva, y si alguien la
  manda no se guarda ni tumba el guardado.
- **El nº de autorización lo escribe la empresa.** YaQu no lo comprueba ni dice que valga.
- Piezas nuevas declaradas, con el mismo permiso del fundador que cita la sección 2198f: en scrum1185, las dos rutas del DNI, sin pantalla
  todavía; en scrum419, la prueba con Postgres.

### Límites

- `dni_tecnico_cambiado` es una acción nueva de una lista cerrada (regla 5). Aprobada en SCRUM-1656, comentario 25134.
- 🟠 El propietario no tiene ficha de miembro, así que no tiene dónde guardar su DNI.
- 🟠 Solo DNI y NIE. Un pasaporte, o un NIF que empiece por K, L o M, no entra: se deja vacío.
- 🟠 El recorrido lee texto, no lo comprimido. La descarga completa de la empresa lleva el DNI (2198d, solo el administrador), y el PDF del
  parte es de otra pieza.

| Aceptación | Dónde se ve |
|---|---|
| Un técnico no ve el DNI de otro por ninguna ruta | `tests/scrum2198n-postgres.test.mjs` |
| Solo el administrador de su empresa, y con su letra | N1, N2 y N3 |
| Ni en la auditoría ni en los registros | N4 y N5, y contra Postgres |
| El nº de autorización va y vuelve; apagado no existe | N6 y N7, y contra Postgres |

## 2198p · Dos móviles con el mismo parte, y treinta fotos en una revisión

**Puesto:** S1 el servidor, S4 la pantalla · **Rama:** `scrum-2198p-pantalla` · 27-dic-2026
**Medido contra:** `origin/main` = `bdc6d68d08b05e9188a266cbe85b579578e7403f` · 2026-12-27T07:12:56Z
**Skill UI:** cargada (`yaqu-premium-ui`)
A9: comprobación → `tests/scrum2198p-dos-moviles.test.mjs`
Mutaciones: catálogo → `tests/scrum2198p-dos-moviles.test.mjs`
Mutaciones: catálogo → `tests/scrum2198p-dos-moviles-pantalla.test.mjs`
Mutaciones: con base → `tests/scrum2198p-postgres.test.mjs` (`MUTACIONES_CON_BASE`)

### Dos móviles

El guardado mandaba la lista entera y el último borraba lo del otro. Ahora `PATCH /admin/partes/:id` pone lo que llega **sobre** lo guardado, punto a punto:

| En `checklist` | Qué es |
|---|---|
| `respuestas` | Solo los puntos tocados. Lo que no llega se queda como está. Un punto se vacía mandándolo vacío (`resultado` y `nota` a `null`, `fotos: []`) |
| `respuestas[].antes` | `{ resultado, nota, fotos }` que ese móvil tenía de YaQu en ese punto, o `null` si no había nada |
| `piezas` · `piezasAntes` | La lista de piezas como queda y como la tenía. Solo si cambian |

- **Del mismo punto se mezcla lo que no choca:** uno marca «mal» y el otro añade una foto, y quedan las dos cosas.
- **Si dos contestan el mismo punto de otra forma no se elige:** 409 `punto_cambiado`, con `puntos` (cuáles) y `checklist` (lo que hay). No se guarda nada
  de ese envío.
- **Repetir el envío da lo mismo.** Sin cobertura el móvil no sabe si el anterior llegó.
- **A la vez de verdad:** solo se escribe si la lista sigue siendo la que se leyó; si no, se vuelve a leer y a mezclar.
- Sin `antes`, ese punto se sustituye, como hasta ahora.
- El sello no cambia. Quien firma sin haber visto lo del otro recibe el 409 `parte_cambiado` de siempre.

### Treinta fotos

Con lista, 30 fotos por parte; sin ella, 10. Cada punto sigue admitiendo 10. El móvil no sube fotos de obra de más de 450 KB; se midió con
fotos de 606 KB, peores que eso, y con la lista ya en el PDF (2198k):

| Medido con Postgres local, el servidor y el cliente en el mismo proceso | 10 fotos | 30 fotos |
|---|---|---|
| PDF del parte | 5,8 MB · +66 MB de memoria · 0,9 s | 17,3 MB · +131 MB · 1,7 s |
| Tres PDF a la vez | — | +198 MB en total |
| PDF con capturas de pantalla PNG con transparencia | 1,2 MB · +151 MB · 1,1 s | 3,6 MB · +343 MB · 3,0 s |
| Subir una más | — | +23 MB |

Cada subida leía los bytes de todas las fotos para ver si estaba repetida (+50 MB con treinta). Ahora lee solo las que pesan lo mismo.

Texto: «Máximo 30 fotos por parte.» (409 `max_fotos` en un parte con lista). Los dos textos nuevos, firmados en `docs/microcopy/2026-12-27-SCRUM-2198-dos-moviles.md`.

### La pantalla

- **Manda solo lo tocado**, y cada punto con lo que había en YaQu al tocarlo por primera vez. Eso va también en la copia del móvil.
- **Al guardar se pone al día:** lo que contestó el otro aparece en su punto, sin repintar los demás ni mover el foco.
- **Si chocan**, el punto enseña las dos respuestas y se pulsa la que vale. Hasta entonces cuenta como sin contestar, no se manda, sigue ahí al
  volver a abrir y «Siguiente» lleva a él. Lo demás de ese envío entra. Las fotos no se eligen: se quedan las de los dos.
- **A quien está escribiendo la nota no se le quita de debajo:** las dos respuestas salen al dejarla, con la nota entera. El foco va al aviso y
  no a un botón, para que la barra espaciadora no elija sola.
- **Una copia del móvil anterior a esto** no dice lo que había. Si en YaQu no hay nada en ese punto, o hay lo mismo, sube. Si hay otra cosa, se
  pregunta. De sus piezas solo se añaden: no quita ninguna.
- **Con el pad de firma abierto** la lista puede subir sola al volver la red. Se firma con la huella de lo que se enseñó: si ha cambiado, el
  servidor dice que no y se vuelve a enseñar.
- **Si el parte se firmó en otro sitio** y aquí ya se está en otra pantalla, no se pinta encima.

Medido en Chromium con dos móviles a la vez a 390, 768 y 1280: sin desbordes, las dos respuestas de 46 px o más, y todo con el teclado. Un parte
sin lista da el mismo HTML y la misma foto que `f1765c3c`.

### Límites

- **Cierra dos límites de 2198j**, que arriba siguen escritos como se midieron: las diez fotos por parte (con lista son treinta) y los dos
  móviles que se pisaban la lista. Sigue en pie que el cupo es el mismo que el de las fotos del trabajo, y que quitar una foto de su punto no la
  borra del parte ni libera sitio.
- 🟠 Las líneas, las notas y los demás campos del parte siguen como estaban: el último guardado gana.
- 🟠 Si un guardado llegó y su respuesta se perdió, y luego se cambia de idea, el móvil pregunta entre lo suyo de antes y lo de ahora. No puede
  saber que aquello era suyo, y callarlo pisaría a quien contestó lo mismo.
- 🟠 Firmar no espera a una foto de un punto que se está subiendo, ni avisa si luego no entra.
- 🟠 «Salir» no pregunta por lo de la lista que no ha subido: se borra con lo demás del móvil. Haría falta un texto.
- 🟠 Lo que hace el otro se ve al guardar o al volver a abrir, no en el momento.
- 🟠 El PNG con transparencia es lo caro del PDF, y ya lo era con diez. No se arregla aquí.
- La prueba con Postgres (tres guardados a la vez) va apuntada en scrum419, con el permiso de Luis citado en 2198f.
- La mutación de «lo que entra se ve en la ficha nueva» pasa de scrum2198j a la prueba nueva: allí el envío siguiente ya lo repone y no se nota.
  En su sitio, scrum2198j lleva otra sobre la misma línea: que lo que entra no llegue a ninguna ficha.

## 2198r · Lo escrito en un parte sin cobertura no se pierde al salir

**Puesto:** S4 · **Rama:** `scrum-2198r-nota-sin-red` · 27-dic-2026
**Medido contra:** `origin/main` = `b0c6ce590535e0d46029a2bbb2491ac7fe2e3f6f` · 2026-12-27T12:41:06Z
**Skill UI:** cargada (`yaqu-premium-ui`)
A9: comprobación → `tests/scrum2198r-escrito-sin-red.test.mjs`
Mutaciones: catálogo → `tests/scrum2198r-escrito-sin-red.test.mjs`

Vale para todos los partes, no solo los de mantenimiento. Sin cambios de servidor.

### Medido en Chromium: escribir sin red, cerrar y volver a abrir

| Qué | Antes | Ahora |
|---|---|---|
| Notas, obra, referencia, entrada, salida, desplazamientos, kilómetros, técnicos, tipo | Se perdía | Sigue ahí y sube al volver la red |
| Línea corregida (cantidad y descripción) y línea nueva | Se perdía | Igual |
| Punto añadido en «Qué hay que hacer» | Se perdía | Igual |
| Dictado | Se conservaba (SCRUM-1675) | Igual |
| Tiempo puesto a mano | Se pierde | **Se sigue perdiendo** (ver límites) |

### Qué hace

- **Se guarda en el móvil** con las reglas de la lista (2198j): por parte y por cuenta, siete días, se borra al cerrar sesión, y también si YaQu dice
  que ese parte ya no es de esa persona. Una prueba caducada, o un 403, un 404 o un 408 que no traiga el código de YaQu, no lo borra. Solo guarda lo que no ha llegado y lo que había antes en ese campo.
- **Se copia en cada tecla**: cerrar la app con el cursor en la casilla no se lo lleva.
- **Sube solo** al volver la red y cada 30 segundos, con el parte abierto.
- **No pisa a otro.** Antes de mandar algo que se quedó atrás se lee el parte. Si ese campo o esa línea ya no es lo que había al escribir, no
  sube: sale de qué campo es, que ha cambiado, y las dos versiones; esa casilla se cierra hasta que se pulsa la que vale. Sin elegir, se vuelve a preguntar. Lo que no choca sube igual. Un
  punto nuevo se añade a los que haya.
- **Un parte firmado o facturado no se toca.** Arriba sale lo que no llegó, que no se ha guardado, y «Quitar».
- **Lo que YaQu rechaza** por lo que pone se dice y no se vuelve a mandar. Una línea mal corregida no frena a las demás.
- **Una línea que pudo llegar sin que volviera la respuesta** no se apunta dos veces. Si el móvil sabe que no salió y otro apuntó una igual, son dos.
- **A quien está escribiendo** no se le repinta la ficha ni se le mueve el cursor. Un reintento que nadie ha pedido no cambia la ficha por un error.
- **Si se sale con un guardado a medias**, acaba con lo que se escribió: ni lee las casillas de la pantalla nueva ni pinta encima.

«Guardado en YaQu» sale en los campos y las líneas. En la lista de comprobación aún no: va aparte.

Un parte sin nada pendiente (borrador, vacío, firmado y facturado, a 390 y 1280) da el mismo HTML que `main`.

De paso: la copia de la lista (2198j) tampoco se vuelve a escribir después de cerrar sesión.

### Lo que cambió tras la revisión independiente

La primera versión decidía AL PULSAR si algo iba atrasado, y mientras el reintento miraba YaQu eso ya no era verdad: se pisaba lo de otro, en un campo y
con la «×» de una línea. Ahora lo atrasado se apunta junto a lo escrito, lo hereda lo que se escriba después, y se mira cuando a cada guardado le toca
el turno. Con eso y con «un reintento no repinta» se van también el aviso que tapaba la pregunta, el error que tapaba la ficha y el cursor perdido.

Además: una cantidad vacía (YaQu la guarda como 0) ya no se queda pendiente; elegir Técnicos no repinta con el parte de memoria, que perdía un «Parar»
sin subir; el segundo técnico marcado llega al móvil aunque el primero esté viajando; lo guardado en el móvil se comprueba al leerlo; y las preguntas se
anuncian. El servidor de las pruebas copia ahora las reglas de la ruta.

### Límites

- 🟠 **Tiempo a mano:** `POST /admin/partes/:id/tramos` lo apunta siempre en el día de hoy y no distingue un envío repetido. Subirlo al día siguiente
  falsearía las horas. Hace falta que el servidor acepte el día y un número de envío. Tampoco se guardan «Empezar a trabajar» ni corregir un tramo.
- 🟠 Entre leer y guardar pasan milisegundos: si otro guarda justo ahí, gana el último. Cerrarlo pide un guardado condicionado en el servidor.
- 🟠 Con red, quien guarda desde una pantalla abierta hace rato sigue ganando al anterior, como antes.
- 🟠 Una línea nueva sin cantidad o sin descripción no se guarda en el móvil. Tampoco un punto nuevo sin pulsar «Añadir».
- 🟠 Si la conexión se corta justo después de mandar una línea nueva, el navegador dice «sin red» aunque haya llegado: puede salir repetida, a la vista.
- 🟠 Una línea nueva o un punto cuya respuesta se perdió, y que se corrige antes del siguiente intento, puede quedar dos veces: como llegó y corregida.
- 🟠 El mismo parte en dos pestañas del mismo móvil, las dos con lo mismo pendiente: gana la última, y una línea nueva puede entrar dos veces.
- 🟠 Con el parte cerrado no sube nada: hay que volver a abrirlo.
- 🟠 «Salir» borra lo pendiente sin preguntar, como con la lista. Haría falta un texto.
- 🟠 El primer aviso sin red sigue siendo «No se ha podido guardar el cambio — vuelve a intentarlo»: no dice que queda en el móvil.

## 2198v · «Tiempo en la obra» cuadra con las horas recuperadas

**Puesto:** S4 · **Rama:** `scrum-2198v-tiempo-en-la-obra` · 27-dic-2026
**Medido contra:** `origin/main` = `a9ecbed9e2680f3e808b70d94ca2199806b0596b` · 2026-12-27T14:42:48Z
**Skill UI:** cargada (`yaqu-premium-ui`)
A9: comprobación → `tests/scrum2198v-tiempo-de-las-horas-recuperadas.test.mjs`
Mutaciones: catálogo → `tests/scrum2198v-tiempo-de-las-horas-recuperadas.test.mjs`

Visto en yaqu.app al probar 2198r: una hora escrita sin red volvía a su casilla al reabrir, pero el tiempo seguía siendo el de antes, también después
de subir. Medido en Chromium a 390 y 1280, parte 07:35–13:40 y salida 09:35 sin red: al reabrir y al subir decía 6 h 5 min; ahora 2 h.

De paso, del mismo dato: borrar solo la hora y salir devolvía la casilla a 07:35 y el tiempo se quedaba en blanco. Ahora vuelve con ella.

**El resto de lo que calcula la ficha** ya salía de lo recuperado: los resúmenes de las líneas plegadas y los «Faltan» de la lista. Las líneas no tienen
totales y los desplazamientos no suman nada.

**El cuadro de firma** no enseña el tiempo, solo entrada y salida, y enseña lo que hay en YaQu, que es lo que se firma: sin subir, 13:40 con el aviso
de que hay un cambio sin guardar; ya subido, 09:35 y sin aviso.

## 2198t · Cerrar sesión con cosas de un parte sin subir

**Puesto:** S4 (el cierre de sesión, `app.js`, es de S2) · **Rama:** `scrum-2198t-salir-con-cosas-sin-subir` · 27-dic-2026
**Medido contra:** `origin/main` = `b0c6ce590535e0d46029a2bbb2491ac7fe2e3f6f` · 2026-12-27T12:34:50Z
**Skill UI:** cargada (`yaqu-premium-ui`)
A9: comprobación → `tests/scrum2198t-salir-con-cosas-sin-subir.test.mjs`
Mutaciones: catálogo → `tests/scrum2198t-salir-con-cosas-sin-subir.test.mjs`

«Salir» borra el móvil a propósito (SCRUM-455). Ya preguntaba por las firmas y por un «Parar» sin subir. Ahora también por lo de un parte, con la
misma pregunta del navegador (cierra ese límite de 2198r), y «Cancelar» ni cierra ni borra. Sin nada pendiente sale igual que antes.

| Qué queda sin subir | ¿Se perdía al salir? | Ahora |
|---|---|---|
| Lo escrito en el parte, líneas y puntos (2198r) | Sí, callado | Pregunta |
| La lista de comprobación (2198j) | Sí, callado | Pregunta |
| Lo dictado sin añadir (SCRUM-1675) | Sí, callado | Pregunta |
| Una foto o un tiempo que está subiendo (menos «Parar») | Sí, callado: no se guardan en el móvil | Espera, y si no llega pregunta |
| Firmas en cola y «Parar» | Sí, preguntando | Igual. Un «Parar» que el móvil no pudo guardar cuenta como lo de arriba |

- **Con red espera** hasta 4 segundos a lo que está subiendo. Si llega, cierra sin preguntar. Sin red no espera.
- Cuenta también lo que quedó de otro día sin abrir el parte, y lo que el móvil no ha dejado guardar. No cuenta lo de otra cuenta ni lo caducado.
- Dos toques en «Salir» mientras espera hacen una sola pregunta. Aceptado salir, otro toque no vuelve a preguntar.
- Si no se puede mirar qué hay, sale sin esa pregunta: «Salir» funciona siempre (SCRUM-455).
- **Dictado:** un «Ordenar» que acababa después de salir volvía a dejar lo dictado en el móvil. Ya no.

Comprobado en Chromium con el panel entero, a 390 y 1280: sin red pregunta y al cancelar sigue todo; al volver la red sube; con la red lenta espera,
llega y sale.

### Límites

- 🟠 Una foto que falló antes de pulsar «Salir» ya se dijo en su sitio y no se guarda: por ella no se pregunta.
- 🟠 Una línea nueva a medias y un punto escrito sin pulsar «Añadir» no se guardan (límite de 2198r): tampoco se pregunta.
- 🟠 Un gasto del parte que esté subiendo en ese momento no cuenta: va por su propia pantalla.
- 🟠 Mientras espera no se ve nada en pantalla, como ya pasaba al subir las firmas.
- 🟠 Si la sesión caduca sola no hay «Salir» ni pregunta; el móvil tampoco se vacía.
## 2198i · La pantalla «Mantenimientos» del panel, con «Crear visita» (2198l)

**Puesto:** S2 · **Rama:** `scrum-2198i-pantalla-mantenimientos` · 27-dic-2026
**Medido contra:** `origin/main` = `b0cadd68012b05496846f167ff27566cccbff158` · 2026-12-27T15:42:12Z
A9: sin fallo que generalice — es una pantalla nueva.
Mutaciones: catálogo → `tests/scrum2198i-pantalla-mantenimientos.test.mjs`
Mutaciones: catálogo → `tests/scrum2198i-filtros-de-mantenimientos.test.mjs`
Mutaciones: catálogo → `tests/scrum2198i-me-mantenimientos.test.mjs`
Mutaciones: catálogo → `tests/scrum2198l-crear-visita-pantalla.test.mjs`
**Skill UI:** `yaqu-premium-ui`, con `impeccable`

`public/dashboard/js/mantenimientosView.js` y los campos de filtro, en `filtroDesplegable.js`. De `src/` solo toca `GET /admin/me`, que ahora manda
`maintenanceEnabled`. No manda nada a nadie y no toca dinero.

- **Apagado no hay nada**: ni entrada en el menú, ni petición, ni pantalla tecleando `#mantenimientos`. Si `me.maintenanceEnabled` no llega, es apagado.
- **«Lo que vence»** es una tabla (`/revisiones/buscar`, 2198o): cuánto falta, instalación y cliente, población, revisión y visita.
- **Siete filtros.** Donde se escribe, lo tecleado ya filtra y salen debajo las opciones que coinciden; marcar una sustituye a lo escrito. «Vence» son
  dos fechas, con atajos. Las cifras de arriba son el filtro «Estado»: ponen el suyo y, pulsadas otra vez, lo quitan.
- **Los filtros van en la dirección**, detrás del hash: sobreviven a recargar y a volver de una ficha.
- **Sin resultados** se ve qué hay puesto y se quita de uno en uno.
- **«Crear visita»** pide fecha, hora y quién va. Si alguien la creó antes (409), no crea otra: enseña la que hay.
- **«Instalaciones»**: la lista con sus filtros, el alta y la ficha, con sus detectores y revisiones.
- **«Listas de revisión»**: las de serie, hacer la copia de la empresa y editarla. Si otra persona guardó antes (409), se explica y lo escrito sigue ahí.
- **El «atrás» del móvil vuelve de la ficha a la lista**, por `history.state` y no por `DETALLES`, que tiene un número fijo de fichas (SCRUM-832).

### Con qué permiso

- Diseño y menú: Luis, fundador, 2026-12-27T15:05:25Z, uuid 93392b52-8d36-4a76-8557-8eabb45c8620: «sí, me gusta la pantalla de Mantenimientos, apúntala
  como una entrada más del menú y cambia esos números en las cuatro comprobaciones» (SCRUM-1656 comentario 25189). Son `scrum1701` (18→19 y 14→15),
  `scrum819` y `guard-rastro-del-menu.mjs` (18→19) y `scrum821` (7→8). Ninguna otra comprobación cambia lo que exige.
- Subir apagado y apuntar las piezas nuevas: Luis, 2026-12-27T02:00:24.823Z, uuid 8a9b891f-2008-4b33-ac4d-d81dd091ef6f: «sí, sube los mantenimientos
  apagados según se vayan haciendo, y apunta sus piezas nuevas en las listas de pruebas» (SCRUM-1656 comentario 25120). Son `_banco-vistas.mjs`,
  `_barra-lateral.mjs`, `_datos-del-censo.mjs` y `_sin-consumir-declarados.json`: ocho rutas que esperaban pantalla pasan a `retiradas` y entran seis
  avisos de «la sonda no ve qué campos lee». Y `scrum2057`: la entrada nueva se apunta en `FUERA_DEL_MENU`, para que la portada no la anuncie apagada.
- Textos: los firma el orquestador por delegación, no Luis: SCRUM-2198 comentarios 25124 y 25190. Fichas `docs/microcopy/2026-12-27-SCRUM-2198-*.md`.

### Salidas de DESIGN.md en esta pantalla

Aceptadas por el orquestador el 27-dic-2026, porque Luis pidió los filtros «más cuadrados»; valen solo aquí:

- Los campos de filtro, las cajas y el botón «Crear visita» de cada fila llevan radio 8, no 12, 16 ni pastilla.
- El nombre del campo va dentro del recuadro, encima de lo puesto.
- «Crear visita» de la fila mide 36 px a la vista en ordenador, con 46 de zona de toque; en el móvil, 44.
- El «?» de ayuda sube junto a las pestañas (en el móvil, a la barra de arriba): abajo tapaba el botón de la última fila.

### Límites

- Desde aquí no se borra una instalación ni un detector (se hace en la ficha del cliente, en «Equipos»), ni se mueve un detector a otra.
- En una lista no se crean apartados ni se cambia el orden de los puntos.
- El día y quién va se cambian en el trabajo, no aquí.
- Con «Plazo máximo superado» puesto, a 390 el campo «Estado» recorta el nombre con «…»; la hoja y las filas lo dicen entero.

| Aceptación | Dónde se ve |
|---|---|
| Apagado, nada nuevo | en navegador, administrador y operario, a 390 y 1280: 11 pantallas y el menú iguales a las de `main`, 0 peticiones a mantenimientos |
| Encendido, solo el administrador | prueba 1 de `scrum2198i-pantalla…` y `scrum2198i-me-mantenimientos` |
| La lista es la de la base | navegador contra las rutas reales y un Postgres desechable, 412 revisiones: cifras, «get», mes que viene, visita, las tres ordenaciones y «Ver más» cuadran con lo guardado |
| Crear visita, y que no salgan dos | lo mismo: el trabajo creado, con su hora y su técnico; y un 409 de verdad |
| Filtros: escribir, marcar, fechas, cifras, recargar | `tests/scrum2198i-filtros-de-mantenimientos.test.mjs` |
| 390 y 1280 sin desbordes | navegador, con las 412 revisiones |
| Comprobado en yaqu.app | NO HECHO → el interruptor está apagado |

## 2198w · Los dos textos del parte sin cobertura

**Puesto:** S4 · **Rama:** `scrum-2198w-dos-textos-sin-cobertura` · 27-dic-2026
**Medido contra:** `origin/main` = `b0cadd68012b05496846f167ff27566cccbff158` · 2026-12-27T15:42:12Z
**Skill UI:** cargada (`yaqu-premium-ui`)
A9: comprobación → `tests/scrum2198w-primer-aviso-sin-cobertura.test.mjs`
Mutaciones: catálogo → `tests/scrum2198w-primer-aviso-sin-cobertura.test.mjs`

Con el sí del fundador (SCRUM-2198 comentario 25195). Cierra el último límite de 2198r.

1. **Lista de comprobación:** cuando dos móviles contestan distinto, la respuesta que ya está en YaQu lleva «Guardado en YaQu».
2. **Primer aviso sin red** en un campo o un punto añadido: dice que se queda en el móvil y se guardará solo. Solo si la copia ha quedado de verdad.

| Dónde sale «No se ha podido guardar el cambio» | ¿Se conserva y se reintenta solo? | Sin red ahora |
|---|---|---|
| Un campo del parte | Sí, si el móvil lo ha guardado | El nuevo |
| Un punto añadido | Sí, si el móvil lo ha guardado | El nuevo |
| «Quitar» un punto | No | El de siempre |
| Empezar, parar y corregir el tiempo, y el tiempo a mano | «Parar» sí, por otro camino y con su aviso; los demás no | El de siempre |
| Un «Parar» que YaQu ha rechazado | No | El de siempre |

Cambian las cuatro comprobaciones de la lista en `scrum2198p-dos-moviles-pantalla`. Las de scrum307 no: en ellas el móvil no guarda copia, o el gesto no
se conserva, y ahí el aviso de siempre es el verdadero.

### Límites

- 🟠 «Se guardará solo» es verdad con el parte abierto. Cerrado, sube al volver a abrirlo (límite de 2198r).
- 🟠 Las líneas también se quedan en el móvil, pero su aviso («No se han podido guardar las líneas — vuelve a intentarlo») es otro texto y no se toca.
- 🟠 Si la red va tan lenta que la petición caduca, no se sabe si llegó: sigue el aviso de siempre.
## 2198q · «Traer de un Excel», en «Mantenimientos» (mitad pantalla)

**Puesto:** S2 · **Rama:** `scrum-2198q-pantalla-importar-instalaciones` · 27-dic-2026
**Medido contra:** `origin/main` = `5fd949a2c98cdea816c94c8650b3475f24019657` · 2026-12-27T18:10:53Z, con `scrum-2198i-pantalla-mantenimientos` ya dentro
A9: sin fallo que generalice — es una pantalla nueva.
Mutaciones: catálogo → `tests/scrum2198q-pantalla-importar-instalaciones.test.mjs`
**Skill UI:** `yaqu-premium-ui`, con `impeccable` y `design:ux-copy` · tokens de `DESIGN.md` y las piezas de los importadores de clientes y de productos

`public/dashboard/js/traerInstalaciones.js`, abierto desde «Instalaciones» y desde «Lo que vence» cuando está vacío. Solo `public/`: del servidor no
cambia ni una línea. No avisa a nadie y no toca dinero.

- **Cuatro pasos dentro de la pantalla, no en una ventana encima:** Archivo, Columnas, Revisar y Listo. «Atrás» vuelve al paso anterior sin perder lo hecho.
- **Lo que el Excel no dice se pregunta** (de quién es el nombre, si la fecha es la última o la próxima, cada cuánto) y sin contestar no se sigue.
- **Se crea lo que se vio:** se manda la huella del archivo y las mismas columnas y meses que se comprobaron, aunque después se toque un campo.
- **Con 2.500 filas, el tope, se pintan 50**, primero lo que no entra y lo que hay que mirar. Se filtra por cifra, por texto y por lo que le pasa.
- **Avisos y notas van aparte.** Un aviso dice que algo se queda fuera o hay que comprobarlo; una nota cuenta qué se ha hecho. Juntos marcarían casi todas las filas.
- **Si faltan las listas** se hace la copia desde aquí y se comprueba otra vez. **Si faltan clientes** se nombran, se abre su importador y al cerrarlo se comprueba otra vez.
- **Deshacer enseña antes qué se quita y qué se queda, y por qué.** Está en el resultado y, otro día, en «Importaciones anteriores», en el paso Archivo:
  las cinco últimas y «Ver más». Si no hay ninguna, la lista no sale.
- **Si se corta la respuesta al crear, se mira en vez de dudar.** Se piden los lotes justo antes de crear y otra vez después, cada 2 segundos hasta 15 (el
  servidor deshace a los 5). Es nuestro solo si no estaba antes, coincide en cifras y en nombres con lo que se vio, y es el único así. Si no hay ninguno
  nuevo, no se ha creado. En cualquier otro caso se dice que no se sabe.

Fuera de sus ficheros: `filtroDesplegable.js` gana elegir una sola (`unico`) e `importadorVistaPrevia.js` avisa al cerrarse (`alCerrar`); sin pedirlo, los
dos hacen lo de siempre. Piezas añadidas a las listas de pruebas, con el permiso citado en 2198i: el fichero y su orden en `_banco-vistas.mjs`, y las dos
rutas del lote pasan a `retiradas` en `_sin-consumir-declarados.json`.

### Límites

- 🟠 Si dos personas traen a la vez el MISMO Excel y a una se le corta la respuesta, el lote de la otra se da por suyo: el servidor no dice quién lo creó.
- 🟠 «Importaciones anteriores» lleva la hora del aparato, como el resto del panel, y llega hasta 50: es el tope del servidor.
- 🟠 Un archivo de más de 1,5 MB, más o menos, no pasa el tope de 2 MB por petición. Se dice que pesa demasiado.
- 🟠 De una fila que no entra solo se sabe el número y el motivo, y el nombre si es que falta el cliente: el servidor no manda sus datos.
- 🟠 Al cambiar la fila de títulos se releen los títulos y las muestras, pero el servidor no vuelve a proponer qué es cada columna.
- 🟠 La dirección de un sitio que no está en YaQu se guarda en la instalación y el sitio no se crea. El servidor lo permitirá con 2198u; la pantalla, en la
  pieza siguiente.

Textos: `docs/microcopy/2026-12-27-SCRUM-2198-traer-instalaciones-de-un-excel.md`, firmada (comentarios 25140 y 25145).
Los siete de la lista y del corte: `docs/microcopy/2026-12-27-SCRUM-2198-importaciones-anteriores.md`, firmada (comentario 25147).

| Aceptación | Dónde se ve |
|---|---|
| Todo lo que el servidor dice de una fila tiene su frase | prueba 1, que lee los códigos de `src/` |
| Las preguntas paran; una columna repetida o sin cliente, también | pruebas 2 y 3 |
| Faltan listas o clientes: se resuelve y se comprueba otra vez | pruebas 4 y 5 |
| Se crea lo que se vio, una vez | prueba 6 |
| Respuesta cortada: creado, no creado, o no se sabe porque puede ser de otra persona | pruebas 7, 8 y 9 |
| Topes y tiempo agotado, con su frase | prueba 10 |
| «Importaciones anteriores», y deshacer con su previa | pruebas 11 y 12 |
| Muchas filas | prueba 13 con 1.200, y navegador con 2.500 |
| 320, 390, 768 y 1280 sin desbordes y con controles de 44 px | navegador, contra la ruta de verdad con datos inventados |

## 2198u · Cuatro huecos: tiempo a mano, sitios de una importación, y el DNI de quien firma y del dueño (servidor)

**Puesto:** S1 · **Rama:** `scrum-2198u-cuatro-huecos` · 27-dic-2026
**Medido contra:** `origin/main` = `c6f6ba2d3fe7f11563ccff9af169d8bd102a7fd7` · 2026-12-27T15:30:21Z
A9: comprobación → `tests/scrum2198u-cuatro-huecos.test.mjs`
Mutaciones: catálogo → `tests/scrum2198u-cuatro-huecos.test.mjs`
Mutaciones: con base → `tests/scrum2198u-postgres.test.mjs` (`MUTACIONES_CON_BASE`)

Sí del fundador: 27-dic-2026 15:03:31Z, 5c580a4e-4398-4dc5-9e99-10f2e224bf8e (SCRUM-1656). Diseño: SCRUM-2198, comentario 25178. Las cinco columnas y el
índice los puso `docs/sql/despliegue/0008`, que va antes que este código (A5). La pantalla va aparte.

| Ruta | Qué cambia |
|---|---|
| `POST /admin/partes/:id/tramos` | acepta `dia` (`AAAA-MM-DD`) y `claveEnvio` (8 a 64 letras, cifras, `-` o `_`). Sin ellos, igual que antes |
| `POST /admin/partes/:id/firmar-tecnico` | en una revisión, copia el DNI de quien firma. Acepta `firmaElTitular: true` |
| `GET` y `PUT /admin/team/propietario/dni` | `{ ownerIdentityDoc }`, con las reglas de `/admin/team/:id/dni` |
| `POST /admin/maintenance/import/analizar` y `/ejecutar` | aceptan `crearSitios: true`. La vista previa da `newSite` en cada fila y `crear.sitios` |
| `GET …/import/lote/:lote/previa` y `POST …/deshacer` | dan también `sitios`, los que se quitan |

**Tiempo a mano**

- **El día va en su columna**: `createdAt` sigue siendo cuándo se apuntó. Un rato de otro día sale en su día, al final. De hoy a siete días atrás en la
  hora del negocio; si no, 400 `tramo_dia_invalido`.
- **Un envío repetido** contesta 201 y no escribe, aunque el parte se haya firmado entretanto. La misma clave con otro tiempo, otro día u otro parte: 409
  `tramo_clave_repetida`. Lo garantiza el índice único. Si después se corrigió (✎), lo enviado ya no está para compararlo: con el mismo parte, el mismo
  día y la misma forma (horas o un rato), 201 y manda lo corregido.
- **La noche del cambio a verano** no hay hora de 02:00 a 03:00: un tramo que ahí no dura nada es un 400 `tramo_hora_invalida`, también al corregir. Antes
  era un 500. Lo demás se guarda como siempre.
- **Con el parte bloqueado más de 5 s**, el envío con clave contesta 503 `tiempo_agotado`: no se ha escrito nada y se puede repetir con la misma clave.
- **Uno nuevo en un parte firmado** se niega (409 `parte_locked`), también si la firma entra justo entonces: el envío con clave espera a la firma.
  Cierra la fila como `reclamarParteParaAlbaran`, con una escritura de Prisma que no le cambia nada: `scrum1488` no admite SQL en crudo sobre los partes.

**Sitios de una importación**

- **Se crean solo si se piden.** El texto aprobado de la pantalla dice hoy «Ese sitio no está en la ficha del cliente: guardamos la dirección», y
  `scrum2198m` M3 comprueba que no se escribe nada más. Sin `crearSitios`, las dos cosas siguen siendo verdad.
- Varias filas del mismo sitio crean uno. Con el mismo nombre y otra dirección son dos. Una fila que solo trae ciudad no crea sitio.
- **Otro Excel** con dos sitios que se llaman igual reconoce el suyo si nombre y dirección coinciden con uno solo; si no, sigue siendo `sitio_dudoso`.
- **El alta de una instalación** coge el mismo cerrojo que «Deshacer»: si su sitio se está borrando, 404 `site_not_found` y no se crea sin dirección.
- **Deshacer** quita los sitios que creó ese lote, que nadie ha editado y donde no queda ningún aparato. Los demás se quedan.
- **Con el fichero más grande** (2.499 filas de un solo cliente, cada una con su sitio) la primera versión pasaba de los 5 s y no traía nada: comparaba
  normalizando los nombres cada vez. Corregido y con prueba: 2,0 s en local. El borrado de sitios está declarado en `scrum337`: solo lo hace «Deshacer».

**El DNI de quien firma**

- Se copia **solo en un parte de revisión** y con los mantenimientos encendidos. Los partes ya firmados no cambian, y no entra en la huella.
- **Manda el nombre con el que se firma**: un móvil puede ser de otro. En la sesión de un técnico, tiene que ser el suyo; en la de la oficina, el de un
  miembro, si solo hay uno que se llame así. En la duda no se pone ninguno: el de otro en un papel firmado sería peor.
- **El dueño** no es un miembro ni tiene su nombre guardado, así que lo dice la pantalla (`firmaElTitular`), y solo vale en su sesión.
- Los dos DNI se omiten en toda consulta que no los nombre. Recorridas todas las lecturas de `/admin` como administrador y como técnico: no salen.
- La auditoría reutiliza `dni_tecnico_cambiado` con `entityType: 'merchant'`: así no se añade una acción a una lista cerrada (regla 5).

### Contrato para la pantalla

- **Al firmar el dueño**, la pantalla manda `firmaElTitular: true`, y **solo cuando quien firma es el dueño**. El servidor comprueba que la sesión es la
  suya, pero no puede saber quién tiene el móvil en la mano: si se manda siempre, el parte de otro saldría con el DNI del dueño; si no se manda, sale sin
  DNI. No vale marcarlo por defecto. Hay que añadirlo a los campos que guarda `colaDeFirmas.js`, o una firma sin cobertura lo pierde.
- **La clave de envío** es una por apunte, no por parte ni por día, y se conserva hasta que el servidor conteste. 503 y sin red: repetir con la misma. 201:
  apuntado, y vale lo que venga en `tiempo`. 400 y 409: no se arreglan repitiendo.
- **Los sitios** se piden con `crearSitios: true` en `analizar` y en `ejecutar`, con un texto nuevo aprobado.

### Límites

- 🔴 **SIN DECIDIR (del fundador): el DNI de un parte ya firmado cuando la empresa pide borrar sus datos.** Hoy se queda. Está en `SIN_DECIDIR` de
  `scrum497` con su pregunta. Esa prueba cuenta las pendientes: sube de 101 a 102. Lo cubre la tarjeta que contestó, que autorizaba «apuntarlos en las listas
  de pruebas que vigilan la base y el borrado de empresas» y decía: «En los partes ya firmados está sin decidir: antes de encender Mantenimientos para
  una empresa de verdad te preguntaré eso» (frase del 27-dic-2026 15:03:31.547Z, uuid 5c580a4e-4398-4dc5-9e99-10f2e224bf8e). El 102 es ese apunte, no
  una decisión. Como va fuera de la huella, taparlo no la rompería.
- 🟠 El DNI copiado no sale todavía en el PDF: pide texto aprobado.
- 🟠 **Un tramo quitado vuelve si después llega otra vez su envío.** «Quitar» borra la fila y no deja rastro, así que no queda dónde mirar. Sin tocar la
  base haría falta una acción nueva de auditoría (`tramo_quitado`, con el parte y la clave), escrita en la misma transacción que el borrado y consultada antes de
  apuntar. Es una lista cerrada (regla 5): pide su sí.
- 🟠 Si entre un envío con horas y su repetición la empresa cambia de zona, la repetición da 409 y no escribe: la hora escrita ya es otro instante, y la zona
  con la que se apuntó no se guarda. Un rato con su día no lo nota.
- 🟠 Si no queda ninguna instalación del lote, ya no se puede deshacer, y un sitio que se quedara hay que quitarlo en la ficha del cliente.

| Aceptación | Dónde se ve |
|---|---|
| Sin día ni clave, idéntico a hoy | U3, `scrum1939` y `scrum1939b` |
| Día, clave repetida y parte firmado | U1, U2 y U4, y contra Postgres con cinco envíos a la vez |
| Deshacer quita solo los sitios de ese lote que nadie usa | contra Postgres |
| El DNI de quien firma, o ninguno | U5, y contra Postgres |
| El del dueño: solo administrador, 404 apagado, DNI o NIE | U6, y contra Postgres |

## 2198x · Un tiempo quitado de un parte no vuelve al repetirse su envío (servidor)

**Puesto:** S1 · **Rama:** `scrum-2198x-tramo-quitado` (encima de 2198u) · 27-dic-2026
**Medido contra:** `origin/main` = `b1187c2a69f6df72574a27d9b6691e291eb94add` · 2026-12-27T17:40:36Z
A9: comprobación → `tests/scrum2198x-tramo-quitado.test.mjs`
Mutaciones: catálogo → `tests/scrum2198x-tramo-quitado.test.mjs`
Mutaciones: con base → `tests/scrum2198x-postgres.test.mjs` (`MUTACIONES_CON_BASE`)

Cierra el límite que dejó 2198u. La acción de auditoría `tramo_quitado` está firmada por delegación: SCRUM-2198, comentario 25204.

- **Quitar** un tiempo escribe su rastro en la misma transacción que lo borra: quién, de qué parte y la clave de envío, si llegó con ella. Ni horas ni
  textos. Si el rastro no entra, no se quita. La respuesta es la de siempre, y vale para todas las empresas.
- **Repetir el envío de uno quitado**: 201 y el tiempo del parte tal como está, también si ya está firmado. En otro parte, 409 `tramo_clave_repetida`.
- **La búsqueda** usa el índice por empresa y acción que ya existe. Medido en local con 200.000 filas de una empresa, 5.000 de ellas de lo quitado: 4 ms.
- **No sale en ninguna pantalla ni descarga**: el historial del trabajo solo lee las filas de `job`, y la descarga de la empresa no lleva la auditoría. No
  necesita texto.
- 🟠 Lo que se quitó antes de esto no dejó rastro. No afecta a nadie: ninguna pantalla manda todavía la clave.
- 🟠 De 2198u: al apuntar con clave, el parte se cierra escribiendo `updatedAt` con el valor leído antes de la transacción. Si alguien lo edita entre medias, esa
  fecha vuelve atrás (lo editado, no). Hoy nadie la compara en los partes; quien vaya a usarla tiene que contar con esto.

| Aceptación | Dónde se ve |
|---|---|
| Rastro y borrado, los dos o ninguno | contra Postgres |
| Qué se guarda, y que lo que no está no deja rastro | Q1, y contra Postgres |
| Repetido, no vuelve; en otro parte, 409; solo mira su empresa | Q2, y contra Postgres |
| Quitado mientras se vuelve a apuntar | contra Postgres |
## 2198y · Crear los sitios que faltan al traer instalaciones (mitad pantalla)

**Puesto:** S2 · **Rama:** `scrum-2198y-crear-sitios-al-importar` · 27-dic-2026
**Medido contra:** `origin/main` = `29724331f8aa967a562ccde63d8b3fb09fc915ff` · 2026-12-27T20:01:19Z, con 2198q, 2198u y 2198x ya dentro
A9: sin fallo que generalice — es una opción nueva.
Mutaciones: catálogo → `tests/scrum2198q-pantalla-importar-instalaciones.test.mjs`
**Skill UI:** `yaqu-premium-ui`, con `impeccable`

En «Revisar», si alguna fila trae un sitio que no está en la ficha del cliente, sale una casilla para crearlos (`crearSitios`, 2198u). Sin marcar de entrada.

- **Marcarla o desmarcarla vuelve a comprobar el archivo**: la fila dice qué sitio nace, arriba se cuenta cuántos, y «Crear» manda lo mismo que se ha visto.
- Si no se puede volver a comprobar, la casilla se queda como estaba. Otro archivo empieza sin marcar.
- **«Deshacer» dice cuántos sitios se quitan**, antes y después.
- La visita toma la dirección solo del sitio de la instalación; sin sitio sale vacía (`maintenance.routes.ts`, `POST /planes/:id/visitas`). Es lo que dice el texto 205.

### Límites

- 🟠 Al deshacer no se dice qué sitios se quedan ni por qué: el servidor solo da los que se quitan.
- 🟠 Si el Excel trae el nombre del sitio sin dirección, el sitio se crea sin ella y la visita tampoco la lleva.

Textos: `docs/microcopy/2026-12-27-SCRUM-2198-crear-los-sitios.md`, firmada (comentario 25203; el 203 y el 204, comentario 25231).

| Aceptación | Dónde se ve |
|---|---|
| Solo se crean si se marca, y se crea lo que se ve; deshacer los quita | la primera prueba «SCRUM-2198y» |
| Respuesta cortada: también se dicen | la segunda |
| Sin red al marcar, y otro archivo | la tercera |
| El selector de archivos ofrece exactamente lo que lee el servidor, con un archivo de verdad de cada clase | la prueba «el selector ofrece exactamente…», de 2198q |
| 320, 390, 768 y 1280 sin desbordes y con controles de 44 px | navegador, contra la ruta de verdad con datos inventados |
| Comprobado en yaqu.app | NO HECHO → el interruptor está apagado |

## 2198z · Lo que quedaba de lo escrito sin cobertura

**Puesto:** S4 · **Rama:** `scrum-2198z-lo-que-quedaba-sin-cobertura` · 27-dic-2026
**Medido contra:** `origin/main` = `2332799cbf79a8670c0019f209172542773c9077` · 2026-12-27T23:24:10Z
**Skill UI:** cargada (`yaqu-premium-ui`)
A9: comprobación → `tests/scrum2198z-lo-que-quedaba-sin-cobertura.test.mjs`
Mutaciones: catálogo → `tests/scrum2198z-lo-que-quedaba-sin-cobertura.test.mjs`

Salió de la segunda revisión independiente de 2198r y de la de 2198t. Cada caso se vio fallar antes de arreglarlo.

1. **«Quitar» un punto** que falla, y otra vez con la red de vuelta: se llevaba el que añadió otro. La lista va entera. Ahora, si el anterior falló, se
   relee antes de mandarla, también al añadir. Corrige a 2198r, que solo releía con un punto añadido pendiente.
2. **Un número a medio teclear no sube solo.** Entrada, salida, desplazamientos, kilómetros y cantidades: si la app se cierra con el cursor dentro,
   «1» puede ser la mitad de «12». Vuelve a su casilla con «Solo en este móvil» y sube cuando se pasa por ella y se sale. No se cuela al corregir otra
   línea ni al firmar, y el cuadro de firma avisa de que hay un cambio sin guardar. Los textos siguen subiendo solos.
3. **No se pregunta contra lo propio.** Si se perdió la respuesta y se siguió escribiendo, YaQu tiene lo que mandó este móvil: se manda lo nuevo. Si hay
   algo de otro, se pregunta. En los campos y en las líneas.
4. Lo que se escribe en la casilla de un punto mientras viaja un «Quitar» se queda.
5. **Un parte firmado por otro** se dice aunque el cursor esté en una casilla. Antes decía que lo volvía a intentar hasta salir de ella.
6. **«Salir» no pregunta** por lo escrito en un parte ya firmado: no va a subir, y se dijo al abrirlo.
7. **La lista y lo dictado** se guardan con su cuenta, como lo demás. Lo de otra ni se enseña ni se pregunta. Una copia de antes, sin cuenta, vale.
8. **El aviso «Sin conexión…» también en las líneas**, corregidas y nuevas, con la condición de 2198w. Y si vuelve la red pero falla otra cosa, deja de
   decir que no la hay, en líneas y en campos.
9. **Los avisos de entrada, salida, desplazamientos y kilómetros** se leían juntos al final, los cuatro iguales. Ahora cada uno va debajo de su pareja de
   casillas y empieza por el nombre de la suya, el mismo que lleva la casilla. Lo vio QA en 2198w. El nombre lo pinta la hoja de estilos: el texto del
   aviso, lo que cuenta «Firmar» y el `role="alert"` de cada uno no cambian.

**Segunda revisión independiente (dijo «todavía no»: dos pérdidas de texto nuevas).** Reproducida en rojo antes de arreglarla.

10. **Firmado por otro, nada escrito desaparece.** El dictado, el punto sin añadir y la fila nueva a medias salen en la caja «El parte ya está firmado.
    Esto que escribiste no se ha guardado», y siguen ahí hasta «Quitar» o siete días. Con el cursor en el dictado o en el punto no se repinta: se dice al
    salir. Si el parte se vuelve a poder tocar, cada cosa vuelve a su casilla y no sube sola. Corrige a SCRUM-1675, que borraba lo dictado: ahora deja
    su sitio y pasa a lo escrito, que se purga igual al cerrar sesión.
11. **Dos cuentas en un móvil.** La copia de la lista y la del dictado van en el nombre de siempre, salvo que ahí esté la de otra persona: entonces, en uno
    con la cuenta puesta. Nadie ve, sube, pisa ni borra lo de otro. El nombre de siempre se queda porque lo leen pruebas que ya existen. Las de otro que
    han caducado se quitan al abrir el parte.
12. **«Sin conexión» no se queda puesto** con la red de vuelta: si en YaQu hay otra cosa, o si espera a que se salga de su casilla, dice el aviso de siempre.
13. **La cantidad de una línea nueva** a la que se ha vuelto no sube a medias al llegarle el turno ni tras releer. Y si se cambió mientras viajaba, sube sola
    al reabrir (se quedaba marcada como a medias).
14. **Lo corregido que viaja con una línea nueva o con una «×»** también cuenta como mandado por este móvil: no se pregunta contra ello.
15. «Solo en este móvil» se quita de una cantidad que vuelve a la de YaQu.

### Límites

- 🟠 **La lista de comprobación** sí pregunta contra lo que mandó este mismo móvil: `scrum2198p-dos-moviles-pantalla` (④ y ⑤) lo exige, y se queda así.
- 🟠 Un rechazo que no es un 400 (un 413, por ejemplo) se sigue intentando cada 30 s con el parte abierto. Dejar de guardarlo perdería lo escrito si el
  rechazo es de un intermediario.
- 🟠 «Salir» sí pregunta por un parte que otro ha firmado y que no se ha vuelto a abrir en este móvil: aquí aún no se sabe.
- 🟠 **Notas, campos y líneas de otra cuenta** se siguen borrando al abrir ese parte con otra, como en main: lo exige `scrum2198r` ① («ni en otra cuenta»).
- 🟠 **«Salir» borra también lo de otra cuenta**, como en main. Es el borrado del cierre de sesión (SCRUM-455, art. 32 RGPD): dejarlo pide decisión del fundador.
- 🟠 De la lista de comprobación, al firmar otro, se dice que lo último no se ha guardado, pero no qué era. Como en main.
- 🟠 Con lo de otra cuenta guardado y sin saber aún quién ha entrado, lo dictado no se copia al móvil.

## 2198aa · Firmar con el tiempo corriendo en otro móvil

**Puesto:** S4 · **Rama:** `scrum-2198aa-firmar-sin-tiempo-corriendo` · 28-dic-2026
**Medido contra:** `origin/main` = `4278f08befb41186b6c2e63198fb608dd2a49474` · 2026-12-28T07:22:16Z
**Skill UI:** cargada (`yaqu-premium-ui`)
A9: comprobación → `tests/scrum2198aa-firmar-sin-tiempo-corriendo.test.mjs`
Mutaciones: catálogo → `tests/scrum2198aa-firmar-sin-tiempo-corriendo.test.mjs`

1. **El tiempo se relee antes de abrir la firma**, la del cliente y la del técnico. Si en YaQu corre, sale «Para el tiempo antes de firmar», aparece «Parar»
   y la firma no se abre. Si aquí corría y ya lo paró otro, se abre. Sin cobertura, si la lectura falla o si pasa de tres segundos, decide lo que hay en el
   móvil, como hasta ahora. El servidor no cambia.
2. **Dos toques seguidos** en los botones de firmar, el mismo o los dos, abren una firma. Antes, tres toques abrían tres.
3. **La copia con la cuenta en el nombre** caduca a los siete días aunque su dueño no vuelva: se quita al abrir cualquier parte.
4. **Lo dictado que ya entró** (la respuesta de «Añadir al parte» se perdió y luego firmó otro) no sale en la caja como no guardado. Se sabe si se mandó
   entero, no se ha tocado después y cada línea está en YaQu y no estaba al mandarla. Con cualquier duda, se avisa.
5. **«Quitar» con dos pestañas:** la otra ni lo enseña ni lo vuelve a guardar. Lo que no cupo en el móvil no cuenta como quitado.
6. **Fotos:** si no se puede quitar una o guardar su texto, dice «No se ha podido guardar el cambio — vuelve a intentarlo». Si ya estaba quitada, enseña las que quedan.
7. **Tiempo a mano en un parte ya firmado:** dice la frase de YaQu, no «vuelve a intentarlo».

**Corrige el punto 11 de 2198z**, que decía «Nadie ve, sube, pisa ni borra lo de otro». Eso vale para la lista y para lo dictado sin añadir. Lo dictado que ya
pasó a la caja de un parte firmado sí se borra si otra cuenta abre ese parte, igual que las notas, los campos y las líneas.

### Límites

- 🟠 Si el servidor no pudo leer el tiempo al abrir el parte (`tiempo: null`), no se relee al firmar: `scrum307t1` («CONTROL: sin nada pendiente, «Firmar» no espera
  ni pide nada») fija que no se pida nada, y su parte viene así.
- 🟠 El tiempo que se ponga en marcha con la firma ya abierta no la para: solo lo podría impedir el servidor.
- 🟠 Si lo dictado llevaba solo tiempo, sin líneas, no se sabe si entró, y la caja lo dice.
- 🟠 Con la respuesta de «Añadir al parte» perdida y el parte sin firmar, volver a pulsarlo añade las líneas otra vez. Ya pasaba.
- 🟠 Un texto de foto que no se guarda vuelve al de antes (SCRUM-1938): se dice, pero hay que escribirlo otra vez.

## 27-dic-2026 · SCRUM-1762ay · La mutación del tope de detectores, sin tirar el meta-guard

**Medido contra:** `origin/main` = `e3201c6df01f444a325d9ff05e0e692b33409307` · 2026-12-28T08:46:36Z
A9: comprobación → `tests/scrum2198m-importar-instalaciones.test.mjs`

La mutación que quitaba el tope de 15.000 detectores hacía comparar la respuesta entera, con miles de filas, contra un error de una línea: no acababa
y se llevaba por delante su parte del meta-guard, con todo lo que esa parte juzgaba después. Ahora la mutación cambia el tope a 14.000 y cae por el mismo
aserto en un segundo. Ninguna comprobación cambia.

- 🟠 Pendiente: si alguien quitara el tope de verdad, la prueba no diría cuál falta: se quedaría comparando hasta que la cortaran.
- 🟠 La hora de una visita se pinta con la del aparato (`mantenimientosView.js`, `diaYHora` y `cuandoEsLaVisita`), como el resto del panel.
  Su prueba se mide en Madrid. Pasar las horas de todo el panel a la zona de la empresa está **pendiente, no hecho** (SCRUM-1762ay).

Mutaciones: catálogo → tests/scrum2198m-importar-instalaciones.test.mjs
## 2198ac · «Añadir al parte» no añade dos veces

**Puesto:** S4 · **Rama:** `scrum-2198ac-anadir-al-parte-una-vez` · 28-dic-2026
**Medido contra:** `origin/main` = `a1792bf9a874ed4331a36b83b90204d0298099b3` · 2026-12-28T09:00:07Z
**Skill UI:** cargada (`yaqu-premium-ui`)
A9: comprobación → `tests/scrum2198ac-anadir-al-parte-una-vez.test.mjs`
Mutaciones: catálogo → `tests/scrum2198ac-anadir-al-parte-una-vez.test.mjs`

Cierra el límite de 2198aa: con la respuesta perdida, volver a pulsar añadía las líneas otra vez. Pasaba cuando el parte se había vuelto a leer (se
salió y se entró, o se repintó la ficha), porque la propuesta seguía ahí y las líneas ya estaban. Vale para todas las empresas. El servidor no cambia.

- **Al volver a abrir el parte**, si lo mandado está entero y no se ha tocado después, la propuesta ya no sale.
- **Al volver a pulsar sin haber tenido respuesta**, primero se lee el parte. Si las líneas están, no se mandan y queda como si hubiera salido bien; si
  no están, se mandan, encima de lo que haya ahora en YaQu. Si no se puede leer, no se manda nada y sale «No se han podido guardar las líneas — vuelve a intentarlo».
- **Lo corregido después** corrige la línea que entró, con su id. Lo que se quedó sin cantidad entra solo. Si se vuelve a ordenar, lo que ya está no se repite.
- **Con la duda** (están solo algunas, o la oficina cambió justo la que aquí se corrigió) no se elige por nadie: se enseña el parte, sale el mismo aviso y,
  si se vuelve a pulsar, entra todo.
- **Lo mismo dos veces a propósito** se puede: con el primero contestado no se pregunta nada.
- **El tiempo dicho** tampoco se apunta dos veces.

**Las líneas a mano** ya lo hacían desde 2198z cuando la respuesta tarda o falla YaQu. No cambia.

### Límites

- 🟠 **Línea a mano, si la conexión se corta a mitad** («Failed to fetch»): la ficha da por hecho que no llegó. Si llegó, entra dos veces. Lo fijan dos casos de
  `scrum2198r` («otro apunta una línea igual que la mía, escrita sin red: son dos» y «se sabe que la línea no llegó aunque ya se hubiera salido»).
- 🟠 Si lo dictado no entró y, mientras, otro apuntó justo las mismas líneas, se toman por las dictadas.
- 🟠 Si la oficina cambió la única línea dictada, o borró todas, no se reconoce que entró: con la cantidad cambiada, se avisa; con otra descripción, o borradas, se manda otra vez.
- 🟠 Lo dictado que era solo tiempo sigue en su casilla al volver a abrir. No se apunta dos veces.

## 2198ad · Tiempo de otro día en el parte, y «Parar» a la vista

**Puesto:** S4 · **Rama:** `scrum-2198ad-tiempo-de-otro-dia` · 28-dic-2026
**Medido contra:** `origin/main` = `f46fda86ffddd07a0df5a7ae763d23229d2319da` · 2026-12-28T09:40:23Z
**Skill UI:** cargada (`yaqu-premium-ui`)
A9: comprobación → `tests/scrum2198ad-tiempo-de-otro-dia.test.mjs`
Mutaciones: catálogo → `tests/scrum2198ad-tiempo-de-otro-dia.test.mjs`

**Tiempo de otro día** (solo con `MAINTENANCE_ENABLED`). La pantalla del contrato de 2198u.

- «Añadir tiempo a mano» lleva arriba un desplegable: hoy, ayer y los seis días de antes. «Hoy» se manda sin día: cuál es hoy lo decide YaQu.
- Cada tiempo lleva una clave nueva. Volver a pulsar lo mismo sin haber tenido respuesta lleva la misma, y no se apunta dos veces.
- Si el día ya no vale, o la hora no existe por el cambio de hora, se dice con su frase. Con el parte firmado no hay nada que apuntar.
- Sus botones son rectangulares. Con los mantenimientos apagados se ve y se manda lo mismo que antes.
- Textos nuevos: `docs/microcopy/2026-12-28-SCRUM-2198-tiempo-de-otro-dia.md`.

**«Parar» junto al aviso** (todas las empresas). Al ir a firmar con el tiempo corriendo, debajo de «Para el tiempo antes de firmar» sale «Parar», y los dos
se traen a la vista. Pulsa el «Parar» de siempre. Al parar se van los dos y el foco vuelve al botón de firmar. Si no se puede parar, se trae a la vista lo que
se dice. Con el movimiento reducido, sin animación.

**A decidir:** el registro no dice si el día debe verse en todas las empresas. Queda solo con el interruptor.

### Límites

- 🟠 Con los mantenimientos apagados no va la clave: repetir tras una respuesta perdida puede apuntar el tiempo dos veces, como hoy. `scrum1939` fija lo que se manda.
- 🟠 Si tras una respuesta perdida se cambia lo escrito, o se sale de la ficha y se vuelve a escribir, es otro tiempo.
- 🟠 Sin cobertura no se guarda en el móvil: dice «No se ha podido guardar el cambio — vuelve a intentarlo» y lo escrito sigue en la pantalla.
- 🟠 Con un tiempo olvidado de otro día, «Parar» lleva a la casilla de la hora de fin en vez de pararlo.

## 2198af · Cinco arreglos del ensayo de mantenimientos

**Puesto:** S4 · **Rama:** `scrum-2198af-arreglos-del-ensayo` · 28-dic-2026
**Medido contra:** `origin/main` = `5b439d102472f6bcf22614a513202e09be1dc75d` · 2026-12-28T10:51:45Z
**Skill UI:** cargada (`yaqu-premium-ui`)
A9: comprobación → `tests/scrum2198af-servidor.test.mjs`
Mutaciones: catálogo → `tests/scrum2198af-servidor.test.mjs`, `tests/scrum2198af-panel.test.mjs` y, con base, `tests/scrum2198af-postgres.test.mjs`

**A · Terminar una revisión a medias.** «Marcar terminado», en la ficha y en la lista, dice cuántos puntos faltan (o que falta la firma del técnico) y deja
seguir. Lo cuenta el servidor en ese momento, con lo contestado en todos los partes del trabajo. La primera vez contesta 409 `revision_incompleta` y no toca
nada; con `aunqueFalten: true` se termina. Terminar así no completa la revisión.

- Un trabajo **terminado** ya no es la visita abierta: la agenda no lo enseña y se puede crear otra. Uno **cerrado** sigue contando, como exige `scrum2198h` H4,
  pero solo si es el último de su revisión: con otra creada después, la agenda, la ficha y el buscador enseñan esa, y al terminarla el viejo no vuelve a estorbar.
- «Volver a en curso» mira antes, con el mismo cerrojo que «Crear visita», si ya hay otra: 409 `visit_already_open`. Con dos personas a la vez queda una.
- Dos toques seguidos son uno.

**B · De qué instalación es.** La cabecera del trabajo dice nombre, sitio y ubicación. Solo con `MAINTENANCE_ENABLED`.

**C · Filtros con la lista cerrada.** Lo escrito con el teclado del móvil, pegado o dictado abre la lista y filtra. Vale para los filtros de
Mantenimientos en los que se escribe y para los de «Traer instalaciones», que son el mismo componente.

**D · El PDF de un parte con lista.** Piezas, Mano de obra, Materiales y Fotos llevan siempre debajo su primera fila. Cada foto dice de qué punto y de qué
detector es. Un pie largo ya no se parte entre dos hojas. El de un parte sin lista sale igual, byte a byte (`scrum2198k`).

**E · «Parar» junto a las firmas, sin poder subirlo** (todas las empresas). La frase «Parado a las {hora}. Se subirá cuando vuelva la conexión.» sale también
donde se ha tocado y se va cuando sube. La cola de firmas no cambia: deja firmar, sube primero el paro y después la firma.

Medido en navegador a 390 y 1280: sin desborde; botones del aviso de 44 px a 390 y de 30 px a 1280, los de siempre en esos avisos; la frase del paro, a la vista.

Textos nuevos: `docs/microcopy/2026-12-28-SCRUM-2198-arreglos-del-ensayo.md`.

### Límites

- 🟠 Si se cierra el trabajo a medias antes de crear la visita nueva, la revisión sigue sin dejar crear otra hasta archivarlo, como hoy. Está a decidir.
- 🟠 La visita nueva empieza la lista entera: no arrastra lo contestado en el trabajo que se terminó a medias.
- 🟠 Si después se firma un parte viejo que ya estaba completo, la revisión se da por hecha aunque la visita nueva siga abierta.
- 🟠 Desarchivar una visita puede dejar dos abiertas, como antes.
- 🟠 Un «mal» sin decir qué falla cuenta como sin contestar, también en este aviso.
- 🟠 Quien tenga abierto el panel de antes verá un error al terminar una revisión a medias hasta que recargue.
- 🟠 Si el servidor rechaza el paro (400), el tiempo vuelve a correr, se dice, y la firma guardada espera hasta que se pare bien.
## 2198ah · Traer instalaciones: cada aviso dice en qué columna está

**Puesto:** S4 · **Rama:** `scrum-2198ah-aviso-con-su-columna` · 28-dic-2026
**Medido contra:** `origin/main` = `fed4797a104c2e03a18dd39636da943c4010bb52` · 2026-12-28T11:56:35Z
**Skill UI:** cargada (`yaqu-premium-ui`)
A9: comprobación → `tests/scrum2198ah-aviso-con-su-columna.test.mjs`
Mutaciones: catálogo → `tests/scrum2198ah-aviso-con-su-columna.test.mjs`

Con dos fechas mal en la misma fila salía dos veces «Fecha que no se entiende: 31/02/2025», sin decir de cuál hablaba. Le pasaba a todos los avisos y motivos.

- Debajo de cada uno sale su columna, con la letra y el título que tiene en el Excel: «Columna C «Última revisión»». Si habla de dos, salen las dos.
- La letra va siempre: dos columnas pueden llamarse igual. Sin título, sale solo la letra.
- Lo que se leería igual en la misma fila sale una vez («12; 12» en los detectores).
- El título es texto, nunca HTML. Uno larguísimo se corta a dos líneas en la pantalla; la letra va delante y no se corta.
- «Sin revisión: no trae fecha» ya no señala la última revisión cuando sí la trae y es la que no vale.
- **Contrato** de `/import/analizar` y `/import/ejecutar`: cada aviso, y cada fila que no entra, gana `columnas` (números, 0 es la primera) si está en alguna. No cambia nada más.
- Texto nuevo: `docs/microcopy/2026-12-28-SCRUM-2198-aviso-con-su-columna.md`.

### Límites

- 🟠 Siguen sin columna, porque no están en ninguna: «Ya está en YaQu», «Repetida en el archivo», «Se parece a una que ya tienes», «Sin nombre en el Excel: le ponemos este», y los
  de cada cuánto o de la fecha si el Excel no trae esa columna.
- 🟠 «Otra fila de esta instalación dice otra cosa» dice la columna, pero no cuál es la otra fila.
- 🟠 Al terminar, las que no han entrado se cuentan por motivo, sin fila ni columna, como antes.

## 2198ae · Firmar una revisión contestada sin cobertura

**Puesto:** S4 · **Rama:** `scrum-2198ae-firmar-sin-cobertura` · 28-dic-2026
**Medido contra:** `origin/main` = `7161cb80b76fee4b9149d6bd4c4edbf5822b5144` · 2026-12-28T10:44:20Z
**Skill UI:** cargada (`yaqu-premium-ui`)
A9: comprobación → `tests/scrum2198ae-firmar-sin-cobertura.test.mjs`
Mutaciones: catálogo → `tests/scrum2198ae-firmar-sin-cobertura.test.mjs`

Con respuestas sin subir, la firma dada en la obra se rechazaba al volver la red, después de decir «No hace falta volver a firmar». Con
todo sin subir, no dejaba firmar: «Este parte está vacío». Solo cambia en los partes con lista de comprobación.

- **Se firma lo que se ve:** lo de YaQu más lo de la lista que sigue en el móvil. Lo cuentan igual «parte vacío» y el recuadro de firmar.
- **Una sola entrada en la cola:** la firma lleva dentro las respuestas que faltan. Suben ellas y después la firma, también si YaQu se cierra entre
  medias y aunque no se vuelva a abrir el parte. Repetirlas no cambia nada.
- **Cómo sabe el servidor que es lo que se vio:** con la firma viajan su huella de siempre (la de antes de subir), la lista que había entonces y la que se
  enseñó. Firma solo si lo que hay ahora es la que se enseñó y, poniendo la de entonces, el parte da esa huella. Si no, `parte_cambiado`. La huella y lo que
  se sella no cambian; no hay columnas nuevas.
- **Si otra persona contestó el mismo punto de otra forma**, o ya no está una foto, la firma no llega a mandarse: se rechaza, y la ficha abierta lo dice y
  pide firmar otra vez sin esperar a que se vuelva a abrir.
- **Lo que se cambia después de firmar** no entra en esa firma. Si una firma entra y la otra se rechaza a la vez, la ficha dice las dos cosas: lo de la lista que no
  se guardó y que hay que firmar otra vez. Los dos avisos salen juntos, donde las firmas. Lo primero se queda hasta salir de la ficha.
- **Si la lista está subiendo cuando se rechaza una firma**, la ficha espera a que acabe antes de releerse: si no, enseñaba sin contestar lo que acababa de entrar.
- **Una pestaña abierta con el YaQu de antes** no conoce la lista de la firma. La huella guardada va marcada: si la manda esa pestaña, no casa y hay que
  firmar otra vez, en vez de sellarse menos de lo que se enseñó. Sin lista, y en los albaranes, se guarda como siempre.
- **Si las respuestas suben con la ficha cerrada**, la copia para abrirla sin red se pone al día.
- **El recuadro** dice que lo de la lista va en la firma. Y «No hace falta volver a firmar» no sale si queda otra cosa del parte sin subir.
- Textos: `docs/microcopy/2026-12-28-SCRUM-2198-firmar-sin-cobertura.md`.

Medido en navegador, a 390 y 1280, con servidor y Postgres locales: técnico y cliente sin red, recarga sin red con la cola llena, YaQu cerrado y vuelto a
abrir, y otra persona cambiando un punto y las notas.

### Límites

- 🟠 Las notas, las horas y las líneas sin subir siguen sin ir en la firma, como hasta ahora: el recuadro lo avisa. Lo que llega primero al volver la red, la
  firma o el cambio, decide si hay que firmar otra vez. En dos casos medidos en un parte corriente entró la firma y el cambio se quedó fuera.
- 🟠 Un cambio hecho en la lista después de firmar, si sube antes que la firma, hace que se rechace. Nunca se sella.
- 🟠 Una firma guardada en el móvil con la versión anterior no lleva la lista: se rechaza como antes.
- 🟠 Las mismas fotos de un punto en otro orden cuentan como un cambio: la firma se rechaza y hay que repetirla.
- 🟠 Si suben las respuestas y su contestación se pierde, al abrir sin red la copia puede enseñarlas sin contestar hasta que vuelva la red.
- 🟠 La fecha de la firma sigue siendo la del día en que sube.

## 2198ag · Un trabajo cerrado tampoco cuenta como visita abierta

**Puesto:** S4 · **Rama:** `scrum-2198ag-cerrado-tambien` · 28-dic-2026
**Medido contra:** `origin/main` = `fed4797a104c2e03a18dd39636da943c4010bb52` · 2026-12-28T11:42:00Z
A9: comprobación → `tests/scrum2198h-crear-visita.test.mjs`
Mutaciones: catálogo → `tests/scrum2198af-servidor.test.mjs`

**Decisión de Luis:** «sí, que un trabajo cerrado con la revisión a medias deje crear otra visita, cambia esa prueba y súbelo» (2026-12-28T16:08:19Z, 580dcf26-1671-4f45-ab3b-9d7f4fbd42bf) y «sí, cambia también las otras dos pruebas del trabajo cerrado a medias y súbelo» (2026-12-28T16:10:35Z, 3e263b36-c610-4ccf-83e4-67373f676a7f), escritas por Luis en la ventana del orquestador. La segunda cubre A4 y A4b de `scrum2198af-servidor` y la comprobación de `scrum2198af-postgres`.

Cambia lo que exigía H4 de `scrum2198h`: con el trabajo cerrado, crear otra visita daba 409. Ahora, cerrado a medias, se puede crear otra, y la agenda, la
ficha y el buscador dejan de enseñar la vieja. La revisión sigue pendiente. Con la visita abierta, archivada o completada, H4 exige lo mismo que antes.

Sustituye a la regla de 2198af («cerrado cuenta si es el último de su revisión») y quita su límite.

## 2198ai · Los datos que faltaban en el papel de la revisión

**Puesto:** S1 · **Rama:** `scrum-2198ai-datos-en-el-papel` · 28-dic-2026
**Medido contra:** `origin/main` = `c09ea5948e41c1ba063281a19bfbba1d60036c5c` · 2026-12-28T15:44:21Z
**Skill UI:** cargada (`yaqu-premium-ui`)
A9: comprobación → `tests/scrum2198ai-datos-en-el-papel.test.mjs`
Mutaciones: catálogo → `tests/scrum2198ai-datos-en-el-papel.test.mjs`

**Permiso del fundador** (2026-12-28T16:08:11.900Z, uuid `76993017-775e-4d9b-b61e-7facbdd7b971`): «sí, que el papel de la revisión lleve el DNI del técnico,
la marca, el modelo y el número de serie, y el número de autorización de la empresa, y súbelo con sus pruebas nuevas».

**Y para una prueba que ya existía** (2026-12-28T16:27:49.970Z, uuid `e0cc33f6-c382-4fb4-8bb6-decf1450c2e7`): «sí, cambia el número de versión del papel de 3 a 4 en
esa prueba y súbelo». Es la línea 195 de `tests/scrum2198g-revision-postgres.test.mjs`: un parte nuevo se firma con la 4. No cambia nada más de ella.

Solo en los partes con lista de comprobación, y con Mantenimientos encendido. Uno sin lista da el mismo papel y la misma huella, byte a byte.

- **En el papel:** el nº de autorización bajo el NIF de la empresa; marca, modelo y nº de serie de la central, y una tabla con los de cada aparato. Lo que la
  ficha no dice sale «No consta». Sin nº de autorización no sale su línea, como con el NIF.
- **Lo que se firma, versión 4:** la 3 más esos datos. El parte guarda su copia (`ParteTrabajo.checklist`), y la versión la dice la copia: sin esos datos sigue
  siendo la 3, firmada o no, y no se rellena.
- **Hasta cuándo se copia:** mientras nadie ha firmado y es la única visita. Abrir el parte lo calcula sin escribir; lo guarda la firma, en su misma
  transacción. Al abrir la segunda visita, la primera se queda con lo de ese día y las dos dicen lo mismo.
- **Si la ficha cambia entre que se ve y se firma**, `parte_cambiado`, como con cualquier otro cambio. También con una firma dada sin cobertura.
- **DECISIÓN · el DNI del técnico va en el papel y no en la huella.** Las dos firmas comparten huella y la fija la primera: si firma antes el cliente, el DNI
  aún no existe, y la huella dependería de quién firma primero, que es lo que quitó la versión 2. Tampoco se podría tapar sin romperla.
- **Qué DNI:** el que se copió al firmar (`firmadoTecnicoDni`), nunca el de su ficha de ahora. Si no consta, «NIF: No consta»; si el técnico no ha firmado, no sale la línea.
- Textos: `docs/microcopy/2026-12-28-SCRUM-2198-datos-en-el-papel.md`.

### Límites

- 🟠 Un parte abierto antes de este cambio y sin firmar se firma como antes: huella 3 y papel sin estos datos ni el DNI. Su segunda visita también.
- 🟠 Si firma el dueño, la pantalla aún no lo dice (`firmaElTitular`): su DNI no se copia y sale «No consta», salvo que esté en el equipo con ese nombre.
- 🟠 La pantalla no enseña al firmar la marca, el modelo, el nº de serie ni el nº de autorización, y van en lo que se firma. Tampoco avisa de que falten.
- 🟠 El nombre, el NIF, la dirección y el teléfono de la empresa se siguen leyendo de su ficha al generar el papel, en todos los partes.
- 🟠 En un autónomo, el nº de autorización lo identifica, y dentro de lo firmado no se puede borrar sin romper la huella.

## 2198ab · El día en que consta una revisión firmada sin cobertura, y el logo del parte firmado por el técnico

**Puesto:** S4 · **Rama:** `scrum-2198ab-dia-de-la-firma-y-logo` · 28-dic-2026
**Medido contra:** `origin/main` = `c09ea5948e41c1ba063281a19bfbba1d60036c5c` · 2026-12-28T16:27:21Z
**Autorización:** fundador, 2026-12-28T16:16:03.526Z, uuid `5844f8f4-5774-4690-bfa8-bc9a2e9d0a51`, trasladada por el orquestador: «sí, guarda y termina el
trabajo del día de la firma y el logo del parte, cambia la prueba de los tres relojes para que el móvil diga hace cuánto se firmó, y súbelo con sus pruebas»
A9: comprobación → `tests/scrum2198ab-dia-de-la-firma-y-logo.test.mjs`
Mutaciones: catálogo → `tests/scrum2198ab-dia-de-la-firma-y-logo.test.mjs`

### Qué fecha se guarda

- **La hora de la firma** es la del servidor al recibirla, como siempre. Es la que lleva el parte. La huella y el papel tampoco cambian.
- **El día en que consta la revisión** (la revisión hecha, la «última revisión» y la próxima) es el día en que el técnico firmó. Antes era el de subida: una
  revisión firmada sin cobertura el 31 y subida el 2 constaba el día 2, y la próxima se contaba desde ahí.
- **De dónde sale.** Nadie escribe ni elige una fecha. Al subir una firma que esperaba en la cola, el móvil dice cuánto hace que se firmó (`firmadaHaceMs`) y
  el servidor lo resta de su reloj. La hora del móvil no viaja, así que da igual que vaya adelantado o atrasado.
- **El máximo son siete días**, y lo pone el servidor. Es el plazo en que un móvil puede vaciar por su cuenta lo guardado sin usar (SCRUM-359), así que una
  espera mayor apunta a un reloj cambiado. Con más de siete días, en el futuro, sin sentido o sin mandar, consta el día en que llegó.
- La firma del cliente, la del albarán y la que se hace con cobertura no mandan nada nuevo. Una versión anterior del móvil sigue como estaba.

`tests/scrum359-tres-relojes.test.mjs` exigía que la hora de la cola no se usara al subir. Ahora exige que no viaje y que lo único que salga de ella sea esa resta.

### El logo

Con solo la firma del técnico, el PDF sale con el tamaño y la forma de logo que regían ese día, y ese tamaño ya cuenta como usado en el historial. Sin cambio
de base: la fecha ya se guardaba. Con las dos firmas manda la del cliente, como hasta ahora.

### Límites

- 🟠 El servidor no puede comprobar lo que dice el móvil dentro de esos siete días: si el reloj se mueve menos que eso entre firmar y subir, el día sale corrido.
- 🟠 No queda escrito en el parte que el día de la revisión salió de la cola. Se ve porque es anterior a la hora de la firma.
- 🟠 Si una revisión se hizo en varias visitas, consta el día de la que la completa al subir, aunque otra se firmara después.
- 🟠 Las revisiones que ya constan no se corrigen.
- 🟠 Un tamaño de logo que ya se perdió del historial no se recupera.

## 2198am · Apuntar una revisión hecha a distancia o en papel (mitad servidor)

**Puesto:** S1 · **Rama:** `scrum-2198am-revision-de-fuera` · 28-dic-2026
**Medido contra:** `origin/main` = `1afce1020a8225f1cbe36ab4afe997677fc144ba` · 2026-12-28T19:11:12Z
A9: sin fallo que generalice — son rutas nuevas.
Mutaciones: catálogo → `tests/scrum2198am-revision-de-fuera.test.mjs`

Hasta ahora una revisión solo contaba como hecha al firmar un parte. La que se hizo a distancia o quedó en papel no se podía apuntar, y el plan seguía contando
desde la anterior. Todo detrás de `MAINTENANCE_ENABLED`, solo para el administrador, y sin cambio de base.

| Ruta | Qué hace |
|---|---|
| `POST /admin/maintenance/planes/:id/revisiones-de-fuera` | La apunta: `{ doneOn, how: 'remote' \| 'paper', doneById \| doneByName, note?, claveEnvio }` |
| `DELETE /admin/maintenance/planes/:id/revisiones-de-fuera/:revisionId` | La deshace: el plan vuelve a sus dos fechas de antes |
| `GET /admin/maintenance/planes/:id/historial` | Las hechas de ese plan, con su origen (`visit`, `remote`, `paper`), `signed` y `canUndo` |

- **Mueve el plan como una firmada:** la última es ese día y la próxima se cuenta desde él. Los filtros y la agenda ya leen esas dos fechas.
- **Dónde vive:** en `CustomerEvent`, como las notas del cliente. No es un trabajo, porque nadie va a ir: saldría en la agenda y en el portal del cliente. Se va
  con el cliente al borrarlo y lo sigue al fusionarlo. No sale en «Actividad reciente», que la recibe el técnico con la nota dentro.
- **Nunca parece un parte:** cada una lleva `signed: false` y `jobId: null` escritos. YaQu no dice que valga para nada: solo que alguien la apuntó.
- **Una visita abierta lo impide** (`visit_already_open`), y también una revisión de ese día o posterior (`later_revision_exists`).
- **Dos veces la misma:** con la misma `claveEnvio` contesta la que ya está. Con otra cosa dentro, `key_reused`; si se deshizo, `already_undone`.
- **Deshacer**, solo si nada viene detrás (`cannot_undo`): otra revisión, también una firmada el mismo día, una visita abierta, o la próxima fecha cambiada a mano.
- **A la vez:** el cerrojo de instalaciones y la fila del plan, que es lo que toca la firma de un parte, que no coge ese cerrojo.
- **La firma de un parte ya no lleva el plan hacia atrás.** Firmado sin cobertura el 8 y subido cuando ya consta otra del 10, el trabajo guarda el 8 y el plan se queda en el 10.
- **Rastro:** `revision_de_fuera_apuntada` y `revision_de_fuera_deshecha`, en la misma transacción, con fechas y sin nombres ni la nota. Las dos, APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25374).

### Límites

- 🟠 No hay pantalla: las tres rutas están declaradas en `scripts/_sin-consumir-declarados.json`.
- 🟠 No se puede apuntar una más antigua que la última que consta.
- 🟠 No lleva lista de comprobación ni archivos adjuntos.
- 🟠 Se apunta en un plan. Si la instalación tiene dos, el otro no se mueve: si una revisión vale por la otra no lo decide YaQu.
- 🟠 El historial no dice quién hizo las firmadas en YaQu: lo dice su trabajo.
- 🟠 La última revisión que trajo un Excel no es una fila del historial: solo consta su fecha.
- 🟠 Una instalación traída de un Excel con una revisión apuntada ya no se quita al deshacer esa importación, aunque la revisión se deshaga después.

## 2198ak · La cuota de mantenimiento de cada instalación

**Puesto:** S5 · **Rama:** `scrum-2198ak-cuota-en-la-ficha` · 28-dic-2026
**Medido contra:** `origin/main` = `ef491f42a3555e9e8eeb32d52345fef7d0ab7735` · 2026-12-28T19:10:00Z
**Skill UI:** cargada (`yaqu-premium-ui`)
A9: comprobación → `tests/scrum2198ak-servidor.test.mjs`
Mutaciones: catálogo → `tests/scrum2198ak-servidor.test.mjs`
Mutaciones: catálogo → `tests/scrum2198ak-pantalla.test.mjs`

Apagado detrás de `MAINTENANCE_ENABLED`. **No hace ninguna factura, no avisa y no manda nada.**
Las tablas son las de `docs/sql/despliegue/0010-scrum-2198aj-cuotas-de-mantenimiento.sql`, que no se toca.

**Listas de pruebas a las que se añade** (frases de Luis: 2026-12-27T02:00:24.823Z, uuid `8a9b891f-2008-4b33-ac4d-d81dd091ef6f`, y 2026-12-28T17:13:22.412Z, uuid
`27e4fbb3-acdf-448e-bbb6-c26cefce7b48`, SCRUM-2198 c.25357): el censo de datos personales, la limpieza de `withMerchant`, la base simulada de `scrum2198d` y los
gateados de `scrum419`. Ninguna deja de comprobar nada.

- **Una cuota por instalación**, en su propia ruta: `GET`, `PUT` y `DELETE /admin/maintenance/instalaciones/:id/cuota`. Fuera de la ficha a propósito: lleva
  precios, solo los ve el administrador, y así no se cuelan en otra respuesta. Un detector no lleva cuota.
- **Conceptos como las líneas de una factura:** cantidad, precio sin IVA e IVA. El total de la pantalla se suma y se redondea como lo hará la factura.
- **Cuándo se factura se elige siempre**, sin valor puesto. «Cada 12 meses» sí viene puesto al crearla.
- **Dos personas a la vez:** quien guarda segundo recibe un aviso y sigue viendo lo suyo. Repetir lo mismo no escribe otra vez.
- **Si no llega la respuesta**, se dice que no se sabe y no se pierde nada. Al reintentar, lo que sí llegó no se toma por cambio de otra persona.
- **Quitarla** se lleva sus periodos sin cobrar. Con alguno facturado o cerrado no se puede: para eso está la fecha de baja.
- **Al borrar** la instalación, su cliente o la empresa, se va la cuota. Una con cuota no puede pasar a ser detector, y al deshacer una importación se queda.
- Entra en la descarga de datos, en la copia diaria y en `docs/sql/deriva-prod.sql`.
- Textos: `docs/microcopy/2026-12-28-SCRUM-2198-cuota-en-la-ficha.md`.

### Límites

- 🟠 Nada crea periodos todavía: esta pieza solo los cuenta y los borra. Qué pasa con ellos si se cambia cada cuánto se cobra o desde cuándo, lo decide la que los cree.
- 🟠 «Aparece para facturar una semana antes» y «YaQu las pondrá en cada factura» dicen lo que harán las piezas siguientes: no se enciende sin ellas.
- 🟠 Al borrar una instalación o un cliente, la pregunta de confirmación no nombra la cuota que se va con ellos.
- 🟠 No queda apuntado quién cambió la cuota ni cuánto valía antes.
- 🟠 Con «atrás» del navegador se sale sin preguntar por los cambios, como en el editor de listas.

## 2198ap · La cuota de mantenimiento, desde el mismo Excel

**Puesto:** S4 · **Rama:** `scrum-2198ap-cuotas-desde-el-excel` · 28-dic-2026
**Medido contra:** `origin/main` = `bea348a2a14bfa87ac25ef533fd56d8206d946e9` · 2026-12-28T20:54:00Z
**Skill UI:** cargada (`yaqu-premium-ui`)
A9: comprobación → `tests/scrum2198ap-cuotas-del-excel.test.mjs`
Mutaciones: catálogo → `tests/scrum2198ap-cuotas-del-excel.test.mjs`
Mutaciones: catálogo → `tests/scrum2198ap-pantalla.test.mjs`

Apagado detrás de `MAINTENANCE_ENABLED`. **No hace ninguna factura, no crea periodos y no avisa a nadie.** Sin cambios de esquema.
Un Excel sin columnas de cuota se lee, se manda y se ve como antes.

**Listas de pruebas a las que se añade** (permiso: SCRUM-1656 c.25120 y SCRUM-2198 c.25369): `scrum337`, `scrum389`, `scrum419` y `scrum619`.
Ninguna deja de comprobar nada.

- **Columnas nuevas, todas opcionales:** cuota de mantenimiento, conexión con la central, IVA, cada cuánto se factura, facturado hasta y batería incluida.
- **Se pregunta lo que falta, sin respuesta puesta:** si los importes llevan IVA y cuándo se factura, siempre; el IVA y cada cuánto, solo si no hay columna.
- **Desde qué día:** «al 30/06/2027» sigue el 01/07; «01/07/2026 al 01/07/2027» sigue ese mismo 01/07. Una fecha suelta de fin de mes es el último
  día cubierto. Otra fecha suelta se pregunta una vez, con un ejemplo del propio archivo. La vista previa enseña el día de cada fila.
- **La cuota entra entera o no entra.** Solo «facturado hasta» puede faltar. Lo que no se entiende se dice con su fila, y la instalación entra igual.
- **Instalación que ya existe:** sin cuota, se completa; con cuota, no se toca y se dice. Si encajan dos sin número de serie, no se elige: se dice.
- **Redondeo:** el precio sin IVA se guarda con cuatro decimales y se comprueba con la cuenta de la factura. Al 21, 10, 5 y 0 % el total vuelve
  a dar el importe del Excel en todos los importes medidos (hasta 3.000 €). Al 4 % algunos no pueden salir justos: se va un céntimo y se avisa.
- **Deshacer** quita las cuotas de esa importación y solo esas. La que tiene un periodo facturado o cerrado, o se cambió después, se queda y se dice.
- **Dos importaciones a la vez** no duplican. La vista previa y la importación usan la misma función.
- Medido con 2.499 filas en Postgres local: comprobar 187 ms, importar 633 ms, deshacer 105 ms.
- Textos: `docs/microcopy/2026-12-28-SCRUM-2198-cuotas-desde-el-excel.md`.

### Límites

- 🟠 Una fila con importe de conexión y sin importe de mantenimiento entra con esa única línea. Se ve en la vista previa, sin aviso aparte.
- 🟠 «Importe», «Precio» o «Batería» a secas no se reconocen solos: la columna la elige la persona.
- 🟠 La respuesta a «¿ese día ya está facturado?» vale para todo el archivo. Uno que mezcle las dos costumbres hay que partirlo o corregirlo después.
- 🟠 Una cuota ya puesta no se actualiza volviendo a traer el archivo: se cambia en su ficha.

## 2198an · La factura de una cuota, con su periodo

**Puesto:** ayudante del orquestador · **Rama:** `scrum-2198an-factura-de-la-cuota` · 28-dic-2026
**Medido contra:** `origin/main` = `bea348a2a14bfa87ac25ef533fd56d8206d946e9` · 2026-12-28T20:38:10Z
A9: comprobación → `tests/scrum2198an-factura-de-la-cuota.test.mjs`
A9: comprobación → `tests/scrum2198an-candado-recordatorios.test.mjs`
A9: comprobación → `tests/scrum2198an-pantalla-cuota.test.mjs`
A9: comprobación → `tests/scrum2198an-postgres.test.mjs`
Mutaciones: catálogo → `tests/scrum2198an-factura-de-la-cuota.test.mjs`
Mutaciones: catálogo → `tests/scrum2198an-candado-recordatorios.test.mjs`
Mutaciones: catálogo → `tests/scrum2198an-pantalla-cuota.test.mjs`
**Skill UI:** cargada (`yaqu-premium-ui`)

Las mutaciones que piden un Postgres delante están en `MUTACIONES_CON_BASE`, en `tests/scrum2198an-postgres.test.mjs`. Se comprobaron a mano: caen las tres.

**Autorización del fundador**, las dos trasladadas por el orquestador:

- 2026-12-28T17:13:22.412Z, uuid `27e4fbb3-acdf-448e-bbb6-c26cefce7b48`, SCRUM-2198 c.25357: «sí, añade las cuotas de mantenimiento a la base de datos, deja
  emitir sus facturas una por alarma y sin recordatorios automáticos, y súbelo apagado con sus pruebas nuevas».
- 2026-12-28T18:58:14.329Z, uuid `8e3ca690-07f0-4c1b-b407-c216a36b6815`: «sí, apunta las cuotas de mantenimiento y su factura en las listas de pruebas que ya
  existen, pasa de 6 a 7 los sitios de donde sale una factura y cambia las dos huellas del archivo de los números, sin quitar ninguna comprobación, y súbelo
  apagado».

🔴 **NO EMITE PARA NADIE TODAVÍA, tampoco con `MAINTENANCE_ENABLED` puesto.** El permiso dice «sin recordatorios automáticos», y hoy estas facturas llevarían los de
cualquier otra. Lo cierra una constante, `LOS_RECORDATORIOS_LAS_EXCLUYEN`, en `facturaDeLaCuota.ts`: facturar contesta `facturacion_no_disponible`. Se pone a `true` en
el mismo cambio en que `invoiceReminder.service.ts` (J2) deje fuera las facturas que tienen un periodo; si se abre antes, cae una prueba. No la mueven el entorno, la
empresa ni la petición.

Para facturar aún no hay pantalla. En la de la cuota (2198ak) cambian dos avisos del formulario.

- **Una factura, de un periodo, de una instalación.** Sale por `emitInvoice`, que no cambia, con el origen nuevo `C7-mantenimiento`. La factura y el periodo se
  guardan a la vez: o las dos cosas o ninguna, tampoco el número.
- **Se factura lo que se estaba viendo.** Quien la pide manda el periodo, el importe y la versión de la cuota. Si algo ya no coincide, no se factura.
- **Pedirla dos veces no hace dos:** la segunda contesta qué factura es.
- **Los mismos requisitos que la factura suelta:** interruptor de facturas (regla 24), SII, líneas, IVA, vencimiento a 30 días y formas de pago de la empresa.
- **Los periodos** se cuentan siempre desde el primer día, sin huecos: el que empieza un 31 vuelve al 31 después de febrero. No tienen fila hasta que pasa algo.
- **Cuándo toca:** al empezar, desde siete días antes; al acabar, al día siguiente; tras la revisión, cuando conste la revisión. Con varios planes cuenta el que va al ritmo de la cuota y, si no lo hay, el
  más largo. Vale la hecha en el periodo o la que tocaba en él aunque se hiciera tarde, también a distancia o en papel (2198am).
- **Sin factura:** un periodo se puede marcar «facturado fuera de YaQu» o «no se cobra», y deshacerlo.
- **Al anular o rectificar entera**, el periodo queda libre con sus mismas fechas, y queda escrito en la auditoría. Rectificada en parte, sigue facturado.
- **Cambiar el intervalo o el primer día con algo ya facturado** vale desde el día siguiente a lo ya empezado. Lo empezado sin facturar no se pierde.
- **Un periodo que conserva las fechas de otro ritmo no se factura** (`de_otro_ritmo`): el precio de entonces no está guardado, y con el de ahora un año saldría al
  precio de un mes. Se marca como facturado fuera, se vuelve al ritmo de antes con su precio, o se adelanta el primer día para contarlo con el nuevo.
- **El primer día se puede adelantar** hasta el día siguiente a lo último facturado o cerrado. Lo que no estaba cobrado desde ahí se cuenta otra vez con el ritmo nuevo.
  No puede caer en medio de un periodo sin cobrar, que perdería sus primeros días. Retrasarlo sigue valiendo, y el hueco es a propósito.
- **En el formulario:** si la fecha pisa lo que ya hay se dice desde cuándo puede ser, y no que la ha cambiado otra persona. La baja anterior al primer día la decide
  el servidor, que con algo ya facturado la admite.
- **Una instalación con un periodo facturado no se borra**, hasta que se anule esa factura.
- **Nadie escribe un periodo sin tener sujeta la fila de su cuota.** Una prueba lo mira en el código.
- Textos: `docs/microcopy/2026-12-28-SCRUM-2198-factura-de-la-cuota.md`.

**Pruebas que ya existían y a las que solo se añade:** las dos huellas de `invoiceNumber.service.ts` (`scrum291`, `scrum523d`), los orígenes (`scrum347`, de 6 a
7), y las listas o bases simuladas de `scrum389`, `scrum619`, `scrum337`, `scrum419`, `_banco-volver-a-facturar`, `scrum1763-r1`, `scrum308-caracterizacion` y
`scrum624y`.

### Límites

- 🟠 La factura no lleva un campo para el número de abonado ni la forma de pago «recibo domiciliado». El número se puede escribir en el concepto de la cuota.
- 🟠 Con «tras la revisión», sin la revisión hecha no se puede facturar aunque se quiera: hay que cambiar cuándo se factura.
- 🟠 Al cambiar el precio, sin cambiar cada cuánto se cobra, lo atrasado sin facturar también sale con el precio nuevo.
- 🟠 No queda apuntado quién marcó un periodo como «facturado fuera» o «no se cobra».
- 🟠 Con «tras la revisión», una que tocaba en un periodo y se hizo en el siguiente deja facturar los dos, cada uno una vez. Si no contara, el segundo se atascaría.
- 🟠 Con «tras la revisión», una cuota más frecuente que las revisiones deja periodos esperando. Al guardarla no se avisa.
- 🟠 Quien abra el candado añade una prueba de que no sale ninguno de los dos recordatorios: la de ahora solo mira que el fichero use los periodos.
- 🟠 Las tres rutas aún no las usa ninguna pantalla: están en `scripts/_sin-consumir-declarados.json`.

## 2198ar · Las cuotas que toca facturar, de toda la empresa

**Puesto:** ayudante del orquestador · **Rama:** `scrum-2198ar-cuotas-por-facturar` · 29-dic-2026
**Medido contra:** `origin/main` = `05edef6a02cea74d6a2d5c444bebcac4015da5fa` · 2026-12-29T10:25:18Z
A9: comprobación → `tests/scrum2198ar-servidor.test.mjs`
A9: comprobación → `tests/scrum2198ar-pantalla.test.mjs`
A9: comprobación → `tests/scrum2198ar-postgres.test.mjs`
Mutaciones: catálogo → `tests/scrum2198ar-servidor.test.mjs`
Mutaciones: catálogo → `tests/scrum2198ar-pantalla.test.mjs`
**Skill UI:** cargada (`yaqu-premium-ui`)

Las tres mutaciones que piden un Postgres delante están en `MUTACIONES_CON_BASE`, en `tests/scrum2198ar-postgres.test.mjs`. Se comprobaron a mano: caen.

🔴 **SIGUE SIN EMITIR PARA NADIE.** `LOS_RECORDATORIOS_LAS_EXCLUYEN` no se toca: el servidor contesta `facturacion_no_disponible`, la pantalla lo dice arriba y el
botón de emitir está apagado. Se puede repasar y marcar. Todo va detrás de `MAINTENANCE_ENABLED`, que está apagado.

- **`GET /admin/maintenance/cuotas`**, solo lectura: cada instalación con un periodo, el más atrasado de los que tocan; si no toca ninguno, qué le pasa. Con el
  interruptor apagado da 404 antes de mirar el rol; solo el administrador; de 200 en 200; por texto, estado, población, cliente y fechas (también solo «desde»).
- **Qué toca lo decide `leerPeriodos`**, la misma lectura de quien factura, sin cambiarla. Se le da la empresa ya leída en cinco consultas como mucho. Si un día pide una
  columna o una condición que aquí no está, la lista falla en vez de enseñar un estado equivocado.
- **Pestaña «Cuotas»:** se filtra mientras se escribe, se eligen varias con su total y se repasan. Lo elegido aguanta los filtros y el «atrás».
- **Una factura por instalación, en serie**, con la ruta que ya había y lo que se estaba viendo: periodo, total y versión. No hay emisión en bloque en el servidor.
- **Se puede parar** entre una y otra. Salir de la pantalla también para.
- **Solo se sigue con las demás si lo que falla es de ESA cuota.** Con cualquier otra respuesta la serie se para, y las que quedan siguen elegidas.
- **Si no se sabe si salió**, se vuelve a leer su periodo, la serie se para y se ofrece repetir a mano. Repetirla no hace dos: el servidor contesta cuál tiene.
- **«Ya facturado fuera de YaQu» y «No se cobra»**, en su fila, sin recargar y con «Deshacer».
- No avisa a nadie y no hay nada automático. Sin cambios de esquema ni en el camino de emisión.
- Medido con 2.500 instalaciones en Postgres local: 0,2 s la lista y cada filtro. Con todas las cuotas mensuales desde hace cinco años, 1 s.
  Con las 2.500 del mismo cliente y revisiones de fuera, 0,2 s (eran 2 s): a cada instalación se le dan solo los apuntes de sus planes.
- Textos, firmados en SCRUM-2198 comentario 25399: `docs/microcopy/2026-12-29-SCRUM-2198-cuotas-por-facturar.md`.

**Pruebas que ya existían y a las que solo se añade:** las listas de `scrum389`, `scrum419` y `_banco-vistas`; y las tres rutas de la cuota pasan a `retiradas` en
`scripts/_sin-consumir-declarados.json`, porque ya las usa una pantalla.

### Límites

- 🟠 Sale un periodo por instalación. Con varios atrasados se dice cuántos más hay, y se facturan volviendo a la lista.
- 🟠 Si toca un periodo y hay otro MÁS ANTIGUO que no se puede facturar (espera su revisión, o es de antes de cambiar cada cuánto se cobra), el antiguo no se ve
  aquí hasta que se factura o se marca el que toca. El servidor sí lo da al pedir los periodos de esa instalación, pero ninguna pantalla lo pinta.
- 🟠 Marcar y deshacer no llevan versión. Antes de deshacer se vuelve a leer, y si la marca ya no es la que se puso no se quita. Quedan dos huecos: que otra persona
  la cambie entre esa lectura y el guardado, o que haya puesto la misma. Marcar no lo mira antes: gana lo último que se guarda. Una factura no se pisa nunca.
- 🟠 «Elegir las que se ven» son las cargadas: con más de 200, «Ver más» antes.
- 🟠 Al marcar una, las cifras de arriba no cambian hasta volver a pedir la lista.
- 🟠 Al recargar la página se pierde lo elegido. Lo ya emitido deja de salir en la lista.
- 🟠 No avisa antes de emitir si al cliente le faltan datos fiscales: la ruta que emite tampoco lo mira.
- 🟠 Si no hay red, «no consta que haya salido» puede leerse antes de que el servidor acabe. Por eso no dice «no ha salido».
## 2198aq · Cuatro mutaciones que no tumbaban su prueba

**Puesto:** S5 · **Rama:** `scrum-2198aq-mutaciones-que-no-caen` · 29-dic-2026
**Medido contra:** `origin/main` = `05edef6a02cea74d6a2d5c444bebcac4015da5fa` · 2026-12-29T10:44:17Z
A9: comprobación → `tests/scrum2198ae-firmar-sin-cobertura.test.mjs`
Mutaciones: catálogo → `tests/scrum2198ae-firmar-sin-cobertura.test.mjs`
Mutaciones: catálogo → `tests/scrum2198j-lista-en-pantalla.test.mjs`

Solo pruebas: no cambia nada de YaQu. El meta-guard de `main` daba mudas cuatro declaraciones. No es intermitente: mudas en las tres pasadas de CI
leídas y en las tres repeticiones locales de cada una.

En las cuatro, la protección se da ahora desde **dos sitios**, y el caso que las mataba solo miraba lo que cubren los dos. Quitando solo lo declarado, pasa;
quitando los dos, cae. Cada sitio hace además algo que el otro no hace, y eso no lo miraba el caso declarado:

| se quita | por qué no caía | quién la mata ahora |
|---|---|---|
| `alGuardar` (2198j) | desde 2198ae, `alCambiar` ya activa las firmas al contestar | ⑨ nuevo: la firma lleva la huella de lo guardado |
| `haySinGuardar` (2198j) | desde 2198ae, `soloFaltaLaLista` pone su propio aviso | ⑨ nuevo: con una pieza a medio escribir, se avisa |
| la lectura que falla con el recuadro abierto (2198ae ㉑) | `decirElRechazoAqui` (1762bn) también lo apunta, pero solo con un rechazo | ㉓ nuevo: la firma **entra** y falla la lectura |
| no leer con el recuadro abierto (2198ae ㉒) | la lectura fallaba justo al cerrar, y `decirElRechazoAqui` (1762bn) lo decía detrás | ㉒: se mira al cerrar, con esa lectura aún sin contestar |

- Las dos de 2198ae nacieron mudas: su rama ya llevaba 1762bn. Las dos de 2198j se quedaron mudas al entrar 2198ae.
- Dos declaraciones más: la mitad de `alGuardar` que activa las firmas cuando lo contestado llega de otro móvil, y la guarda de `decirElRechazoAqui`,
  que es la que ㉑ vigila de verdad.
- Ninguna mutación quitada, y ninguna aserción cambiada: en ㉒ la que había se comprueba también antes de que falle la lectura.
- Mutaciones: `scrum2198j`, de 16 de 18 a 19 de 19. `scrum2198ae`, de 31 de 33 a 34 de 34 (el «antes» de este, leído en CI).

### Límites

- 🟠 No comprobado en CI. El meta-guard de `main` tiene además otros rojos que esta rama no toca: `scrum2198ai-postgres` pide un Postgres que ese
  trabajo no tiene (11 declaraciones sin poder juzgar) y las partes 1 y 6 se quedan sin tiempo (29 sin juzgar).

## 2198ao · Apuntar una revisión hecha a distancia o en papel (mitad pantalla)

**Puesto:** S2 · **Rama:** `scrum-2198ao-revision-de-fuera-en-pantalla` · 28-dic-2026
**Medido contra:** `origin/scrum-2198am-revision-de-fuera` = `b645383e413642696d1283fbd8ffb198b68374ca` · 2026-12-28T19:34:39Z
A9: comprobación → `tests/scrum2198ao-revision-de-fuera-pantalla.test.mjs`
Mutaciones: catálogo → `tests/scrum2198ao-revision-de-fuera-pantalla.test.mjs`

Pone en pantalla las tres rutas de 2198am, en `public/dashboard/js/revisionDeFuera.js`. `mantenimientosView.js` solo la llama. Todo detrás de `MAINTENANCE_ENABLED`.

- **«Ya está hecha»**, junto a «Crear visita», en «Lo que vence» y en la ficha. Con visita puesta no sale; en pausa, solo en la ficha. En el móvil, desde la lista, sube en una hoja.
- **«Revisiones hechas»**, plegada bajo cada revisión de la ficha. Se pide al abrirla. Lo apuntado a mano dice que no lleva firma y no enlaza a ningún documento.
- **No se apunta dos veces:** la clave del envío nace al abrir el formulario y no cambia al reintentar.
- **«No se ha apuntado» solo se dice si no salió del aparato.** Si salió y no hay respuesta clara (`envioSinRespuestaClara`), se dice en ámbar que no se sabe y que volver a pulsar no la apunta dos veces (texto del comentario 25382). Con el formulario ya cerrado, solo que no se sabe.
- **Tras apuntarla desde la lista**, la lista se vuelve a pedir: con la fecha nueva va en otro sitio, o fuera del filtro.
- **La hoja del móvil ya no se queda encima de otra pantalla.** Cuelga del `body`, y con «atrás» seguía ahí. Le pasaba ya a «Crear visita»; arreglado en las dos.
- **Botones de la ficha a radio 8**, también los que ya había: con los nuevos al lado se veían dos formas.
- **Textos:** APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25374), en `docs/microcopy/2026-12-28-SCRUM-2198-revision-de-fuera.md`.

### Límites

- 🟠 Sin cobertura no se guarda para luego: se queda escrito en el formulario mientras siga abierto.
- 🟠 Salir con el formulario a medio escribir no avisa, como en «Crear visita».
- 🟠 En la lista, a 1280, cada fila sin visita es más alta: lleva dos botones.
- **Autorizado por Luis** (29-dic-2026, 16:15:23Z, 88a8bd5a-295d-46fd-894f-2fff9380b9a2): «sí, sube apagado el botón «Ya está hecha» y cambia esa línea de la prueba». Es la línea de la primera fila en `tests/scrum2198i-pantalla-mantenimientos.test.mjs`.

## 2198at · Una lista de revisión propia, y el Excel que la usa (mitad servidor)

**Puesto:** S5 · **Rama:** `scrum-2198at-lista-propia` · 29-dic-2026
**Medido contra:** `origin/main` = `c94524df77d7e5dc4c5103765904e179c9e2e905` · 2026-12-29T17:09:53Z
A9: comprobación → `tests/scrum2198at-lista-propia.test.mjs`
Mutaciones: catálogo → `tests/scrum2198at-lista-propia.test.mjs`

Hasta ahora una empresa solo podía tener copias de las dos listas de serie, y el Excel de instalaciones exigía esa copia para las revisiones de 3 y 12 meses.
Todo detrás de `MAINTENANCE_ENABLED`, sin pantalla y sin cambios de base de datos.

- **`POST /admin/maintenance/listas/propias`** `{ name, intervalMonths, maxIntervalMonths?, items }`. `items` con la forma de siempre (`validarItems`). Solo
  administrador, como copiar una de serie. 201 con la lista; nace con `standardRef: null`, y con eso no cuenta como copia y el papel no imprime «Norma de referencia».
- **Veinte por empresa**, contando las copias: `409 demasiadas_listas { max: 20 }`. Se cuenta y se crea dentro del cerrojo de copiar (1758).
- **Repetir el envío no crea dos.** `maintenance_checklists` no tiene dónde guardar una clave de envío: si ya hay una propia que dice exactamente lo mismo
  (nombre, plazos y puntos, en su orden), contesta 200 con ella.
- **El Excel.** Con una sola lista de ese plazo y propia, la usa. Sin ninguna propia de ese plazo, como antes. Con una propia y alguna más del mismo plazo no elige:
  `analizar` añade `preguntasDeLista: [{ meses, filas, opciones: [{ id, name }], elegida }]` y `ejecutar` contesta `409 falta_contestar { cuales: ['listas'] }`. Se
  contesta mandando `listas: [{ meses, checklistId }]` en los dos. Lo que no es una de las opciones no cuenta. Sin esa duda, la respuesta es la de siempre.
- Comprobado contra Postgres por las rutas: Excel → plan → visita → parte → firma → PDF, con la copia de serie como control de que la norma sí sale en la suya.
- Ruta nueva en `scripts/_sin-consumir-declarados.json`: ninguna pantalla la llama aún.

### Límites

- 🟠 Si la lista se edita antes de que llegue el reintento, ya no dice lo mismo y se crea otra. Cerrarlo pide guardar la clave del envío (una columna).
- 🟠 Copiar una de serie no mira el tope: con veinte propias y las dos copias son veintidós.
- 🟠 La pantalla de traer instalaciones aún no pinta `preguntasDeLista`: con dos listas del mismo plazo, vuelve a analizar y no avanza. No crea nada.
- 🟠 Ninguna ruta archiva una lista: las que se crean ocupan sitio en el tope.
- 🟠 Dos copias de serie dejadas a mano en el mismo plazo, sin ninguna propia, siguen como antes: esas filas entran sin revisión y se dice.

## 2198av · Leer la lista de revisión que trae una empresa (mitad servidor)

**Puesto:** S4 · **Rama:** `scrum-2198av-leer-la-lista` · 29-dic-2026
**Medido contra:** `origin/main` = `e2cbba9493dd66936d596a119ea80f185bb54b6e` · 2026-12-29T17:48:21Z
A9: comprobación → `tests/scrum2198av-leer-la-lista.test.mjs`
Mutaciones: catálogo → `tests/scrum2198av-leer-la-lista.test.mjs`

Una lista pegada, o en Excel, CSV, .ods o Word, sale convertida en un borrador de bloques y puntos para repasar. Con reglas, sin IA. Detrás de
`MAINTENANCE_ENABLED`, sin pantalla, sin base de datos y sin dependencias nuevas.

- **`POST /admin/maintenance/listas/leer`** `{ texto }` o `{ fichero (base64), hoja? }`. Solo administrador. **No guarda nada:** guardar sigue siendo `POST /listas/propias`.
  Contesta `{ nombre, bloques, dudas, apartado, origen, hoja }`. Cada punto trae `id` y `ambito` ya como los pide `validarItems`, y sus `lineas`.
- **Nada se pierde en silencio.** Cada línea acaba en un punto, un bloque o lo apartado, con su número. Lo prueban 3.000 hojas al azar.
- **Lo dudoso se queda como punto, y se dice.** Una duda con `impide: true` es algo que `validarItems` rechazaría. Repetidos: se dejan. Largos o de más: no se recortan.
- **Word**: párrafos y tablas en su orden; el encabezado y el pie, aparte. Es un lector propio (`abrirArchivoDeLista.ts`): los importadores leen como antes.
  De `odsYDocx.ts` solo se exportan piezas, y abrir una pieza admite un tope menor.
- **Dos listas lado a lado**: se leen una detrás de otra si repiten los títulos de las columnas, o si hay un título encima de cada una. Sin una columna vacía en medio, se pregunta.
- **Libro con varias hojas**: la primera con dos puntos o más. Se dice cuáles hay, y con `hoja` se pide otra.
- **Lo que no se lee dice qué es**: `pdf_no_se_lee`, `foto_no_se_lee`, `word_antiguo`, `excel_antiguo`, `archivo_con_contrasena`, `formato_no_admitido`.
- **Topes**: 2.500 líneas, 200.000 letras, y uno para el archivo entero ya abierto. Lo que no cabe se rechaza con su código.
- Medido con listas inventadas, fuera del repositorio: 51 de 51 puntos en los formatos que se leen, y 42 de 42 en otras seis escritas antes que las reglas, con una línea de más.
- Ruta nueva en `scripts/_sin-consumir-declarados.json`: ninguna pantalla la llama aún.

### Límites

- 🟠 Las listas de medir y las reglas son de la misma mano, y todas cortas y limpias: la cifra sale favorable. Faltan papeles de verdad, en blanco.
- 🟠 Una frase suelta de instrucciones («Marque cada casilla…») queda como punto sin bloque: hay que quitarla o darle nombre.
- 🟠 Todo en mayúsculas y sin dos puntos, los títulos no se distinguen: sale todo en un bloque sin nombre.
- 🟠 En .ods no se miran las casillas unidas: un título que solo se distinga por eso queda como punto.
- 🟠 No se leen los cuadros de texto ni los comentarios de Excel, ni las notas al pie o los comentarios de Word, y no se avisa. Una fecha de Excel sale como número.
## 2198au · El editor de las listas de revisión

**Puesto:** S2 · **Rama:** `scrum-2198au-editor-de-listas` · 29-dic-2026
**Medido contra:** `origin/main` = `a618eb64f3a0f44dd0c3aa43cfe4949ece47fb33` · 2026-12-29T18:26:06Z
A9: comprobación → `tests/scrum2198au-pantalla.test.mjs`
A9: comprobación → `tests/scrum2198au-archivar.test.mjs`
A9: comprobación → `tests/scrum2198au-excel.test.mjs`
Mutaciones: catálogo → `tests/scrum2198au-pantalla.test.mjs`
Mutaciones: catálogo → `tests/scrum2198au-archivar.test.mjs`
Mutaciones: catálogo → `tests/scrum2198au-excel.test.mjs`

La mitad de pantalla de 2198at. Todo detrás de `MAINTENANCE_ENABLED`, sin cambios de base de datos. No cambia cómo se guarda, se firma o se imprime un parte.

- **«Empezar una vacía»**, en «Mantenimientos» → «Listas de revisión». Crea con `POST /listas/propias`. Junto a ese botón cabe luego el de traer la suya.
- **El editor va por bloques cerrados**, con cuántos puntos lleva cada uno: con cien puntos no sale una lista gigante. Se añaden, se renombran, se ordenan y se
  quitan bloques; un punto se cambia de bloque y conserva su `id`. Vive en `public/dashboard/js/listaPorBloques.js`, aparte, para poder usarlo con otra entrada.
- **Dice cuántas instalaciones usan la lista**, y cuántas de ellas en pausa: `GET /listas` añade `usedBy: { installations, paused }` a cada lista propia.
- **`POST /admin/maintenance/listas/:id/archivar`**, por empresa y solo administrador. 200 `{ id, archivedAt }`; repetirlo contesta lo mismo. Si la usa alguna
  instalación, `409 lista_en_uso { installations, paused }`. Pone `archivedAt` y no borra nada. Una en pausa también cuenta: se reanuda con un botón.
  La revisión que se conserva de una instalación borrada (2198as) no cuenta.
- **Dentro de los dos cerrojos**, el de los planes (1759) y el de las listas (1758): ni un alta ni un Excel le cuelgan una revisión entre contarlas y archivarla.
  Comprobado contra Postgres en los dos sentidos.
- **Quién mira `archivedAt`:** la lista de listas, el tope de veinte, copiar, editar, crear un plan y el Excel. No lo miran la visita ni el filtro por nombre, así
  que lo que ya cuelga de una lista sigue leyéndola.
- **El Excel** pinta `preguntasDeLista` en «Revisar» y manda `listas` al analizar y al ejecutar. Sin contestar no se puede crear.
- **Textos:** firmados el 2026-12-29 (SCRUM-2198 comentario 25421), en `docs/microcopy/2026-12-29-SCRUM-2198-editor-de-listas.md`.
- Mutaciones: 20 de 20 en la pantalla, 9 de 9 en la ruta, 8 de 8 en el Excel y 2 de 2 contra Postgres, estas a mano.

### Límites

- 🟠 Una lista archivada no se puede recuperar desde la pantalla, y archivar no queda en el historial.
- 🟠 «Atrás» del móvil con el editor abierto sale sin preguntar y pierde lo escrito, como antes.
- 🟠 Los puntos no se ordenan dentro de su bloque: el que se mueve va al final del otro.
- 🟠 Dos listas con el mismo nombre no se distinguen en la pregunta del Excel.
## 2198as · Lo que sacó el ensayo de Mantenimientos

**Puesto:** S0 (ayudante) · **Rama:** `scrum-2198as-lo-que-saco-el-ensayo` · 29-dic-2026
**Medido contra:** `origin/main` = `a618eb64f3a0f44dd0c3aa43cfe4949ece47fb33` · 2026-12-29T18:16:43Z
A9: comprobación → `tests/scrum2198as-borrar-con-revision.test.mjs`
Mutaciones: catálogo → `tests/scrum2198as-borrar-con-revision.test.mjs`
Mutaciones: catálogo → `tests/scrum2198as-pantalla.test.mjs`
**Skill UI:** cargada (`yaqu-premium-ui`)
Mutaciones: catálogo → `tests/scrum2198as-excel.test.mjs`
Mutaciones: catálogo → `tests/scrum2198as-buscar.test.mjs`
Mutaciones: catálogo → `tests/scrum2198as-sin-fecha.test.mjs`
Mutaciones: catálogo → `tests/scrum2198as-detalles.test.mjs`

- **Borrar una instalación** (con `MAINTENANCE_ENABLED`): su revisión sin historial se va con ella, en la misma transacción. Con historial se
  cancela y se conserva, fuera de todas las listas y del cron. Con una visita sin hacer no se borra (409 `instalacion_con_visita`). Borrar y
  crear la visita a la vez pasan por el mismo cerrojo: gana uno (`tests/scrum2198as-postgres.test.mjs`). Un plan cancelado sin historial ya no impide borrar al cliente.
- **A la vez que otra cosa:** antes de tocar nada se sujetan sus trabajos, sus planes y la instalación, en el orden en que los cogen la firma de un parte y
  la fusión de clientes, que no pasan por el cerrojo. Si la instalación ya no es de ese cliente, se deshace todo y es un 404. Un plan solo se borra si sigue siendo de ese cliente.
- **Apagado**, las mismas consultas en el mismo orden y el mismo resultado, más una lectura del interruptor. Comparado en Postgres contra `main`.
- **Importar:** una fila saltada dice su alarma y su cliente (`leida`). Los importes salen con coma y las fechas como se escriben aquí.
- **Buscar** por número de abonado, de serie y dirección. Con 2.500 alarmas, entre 3 y 24 ms más por consulta (de 39-73 a 60-84 ms).
- **Alarmas sin revisión:** se cuentan y se ven en «Lo que vence» (`sin_fecha`). Si todas tienen, la respuesta es la de antes.
- **Firmar una revisión sin conceptos** ya no enseña «Sin líneas.». Solo es pantalla: no cambia lo que se manda ni lo que se sella.
- **La pregunta de borrar** nombra los detectores, la revisión y la cuota que se van, solo si los hay. Una revisión con historial no se nombra ahí:
  se dice que sus revisiones hechas se conservan. La pantalla lo sabe por `hasHistory`, que la ficha manda solo si se le pide (`?historial=1`), con la misma regla que decide al borrar.
- **Textos:** APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25414), en `docs/microcopy/2026-12-29-SCRUM-2198-lo-que-saco-el-ensayo.md`.

### Límites

- 🟠 La fila de un cliente que no está en YaQu sigue sin decir su alarma: `scrum2198ah` ③ fija sus campos.
- 🟠 No se busca por los números de serie de los detectores.
- 🟠 Cualquier equipo sin revisión cuenta como «sin fecha», también una caldera, igual que ya sale en «Instalaciones».
- 🟠 No se tocan `POST /admin/maintenance` ni `DELETE /admin/maintenance/:id` (el rol va antes que el 404): son las de MANT-1 y las usa el presupuesto.
- 🟠 No se toca «Fotos: 2» en el PDF, que es el número de la foto: el PDF se hace al pedirlo y cambiaría el papel de partes ya firmados.
- 🟠 Una visita archivada sin hacerse también cuenta como historial: la revisión se conserva y la pregunta dice lo mismo.
- 🟠 Un plan activo que se quedó sin instalación antes de este cambio sigue impidiendo borrar a su cliente hasta que se cancele.
- 🟠 Una instalación con cuota facturada no se borra (409 `instalacion_con_facturas`), y la pantalla lo dice con el error genérico.
- 🟠 La caja de buscar sigue diciendo «Alarma, cliente o contrato», aunque ya busca también por abonado, serie y dirección: `scrum514` exige ese texto por su ficha del 27-dic.
- La prueba contra Postgres va declarada en el inventario de lo que no corre sin banco (`scrum419`): pieza nueva, SCRUM-1656 c.25120.
- 🟠 La fecha de la última revisión traída del Excel (`lastDoneOn`) no cuenta como historial: decidido por el orquestador.
- 🟠 Lo que se conserva de una instalación borrada todavía no se puede consultar en ninguna pantalla: decidido por el orquestador.

## 2198ax · Traer la lista de revisión de la empresa (pantalla)

**Puesto:** S2 · **Rama:** `scrum-2198ax-traer-tu-lista` · 29-dic-2026
**Medido contra:** `origin/main` = `a618eb64f3a0f44dd0c3aa43cfe4949ece47fb33` · 2026-12-29T19:05:13Z
A9: comprobación → `tests/scrum2198ax-traer-tu-lista.test.mjs`
Mutaciones: catálogo → `tests/scrum2198ax-traer-tu-lista.test.mjs`
**Skill UI:** cargada (`yaqu-premium-ui`)

La mitad de pantalla de 2198av. Todo detrás de `MAINTENANCE_ENABLED`, sin servidor nuevo ni cambios de base de datos.

- **«Traer mi lista»**, junto a «Empezar una vacía»: se elige o se suelta un archivo (.docx, .xlsx, .ods, .csv, .txt), o se pega el texto. Lo lee `POST /listas/leer`
  y sale en el editor por bloques de siempre. Nada se guarda hasta «Guardar», que es `POST /listas/propias`. Vive en `public/dashboard/js/traerLista.js`.
- **Encima del editor, solo lo que hay que mirar**: cuántos puntos en cuántos bloques; lo que impide guardar, siempre a la vista, de tres en tres; y plegadas, las demás
  dudas y lo apartado. Cada fila lleva a su sitio, y se va sola al arreglarla: lo que impide se calcula de lo que hay escrito, no de lo que se leyó.
- **Nada se pierde sin decirse:** lo apartado vuelve como punto con un botón, detrás de lo que tenía encima en su papel. A cuántas líneas se les ha quitado la viñeta, el
  número o las casillas, también se dice.
- **Con varias hojas** se elige cuál. Si se ha tocado algo, pregunta. Si la otra no se puede leer, se queda la que estaba.
- **Lo pegado y el archivo se conservan** hasta guardar o cancelar: sin conexión, al volver «atrás» y al volver a entrar.
- **«Atrás» en el editor de listas pregunta** si hay algo sin guardar, en cualquier lista: era un límite de 2198au.
- **Al guardar cualquier lista**, un nombre o un punto demasiado largo, o más de cien, se dicen donde están, antes de llegar al servidor.
- **Lo que trae el archivo es texto**, nunca HTML: probado con etiquetas en el nombre de la hoja, los bloques, los puntos y lo apartado.
- **Textos:** firmados (SCRUM-2198 c.25423), en `docs/microcopy/2026-12-29-SCRUM-2198-traer-tu-lista.md`.
- Mutaciones: 29 de 29.

### Límites

- 🟠 PDF y fotos no se ofrecen al elegir. Si se suelta uno, se dice qué hacer. La frase del PDF es la primera de `ERRORES`.
- 🟠 Un archivo de más de 1,5 MB no se manda: el servidor admite peticiones de 2 MB.
- 🟠 De un libro con más de 50 hojas solo se pueden elegir las 50 primeras.
- 🟠 Recargar la página, o ir a otra parte del menú con el editor abierto, pierde lo escrito sin preguntar, como antes.
- 🟠 Un punto apartado que se añade y luego se quita no vuelve a lo apartado.
- 🟠 Los meses no se leen del archivo: los pone quien la trae.

## 2198aw · Leer también listas en PDF (mitad servidor, apagado)

**Puesto:** S4 · **Rama:** `scrum-2198aw-lista-en-pdf`, encima de la de 2198av · 29-dic-2026
**Medido contra:** `origin/main` = `a618eb64f3a0f44dd0c3aa43cfe4949ece47fb33` · 2026-12-29T19:11:15Z
A9: comprobación → `tests/scrum2198aw-lista-en-pdf.test.mjs`
Mutaciones: catálogo → `tests/scrum2198aw-lista-en-pdf.test.mjs`

Autorización del fundador para la dependencia (29-dic-2026, SCRUM-2198 c.25420): «sí, añade a YaQu el lector gratuito de PDF pdfjs-dist, apagado, y prueba en
este ordenador el lector gratuito de fotos tesseract.js con nuestra IA». Aquí entra solo lo primero, detrás de `MAINTENANCE_ENABLED`.

- **La misma ruta**, `POST /admin/maintenance/listas/leer` con `{ fichero }`, admite un PDF con texto. Contesta lo mismo, con `origen: 'pdf'` y
  `renglones: { leidos, sinColocar }`. En un PDF, `lineas` son los renglones del papel contados desde el principio.
- **Dependencia**: `pdfjs-dist` 6.5.438, versión exacta, Apache-2.0. Arrastra una opcional nativa para dibujar (`@napi-rs/canvas`, MIT) que aquí no se usa ni se carga.
  Pesan 37 y 38 MB. La auditoría no añade ningún aviso a los que ya había en `main`.
- **Se carga solo al leer un PDF, en un hilo aparte** (`leerPdfEnHilo.ts`), con topes de tiempo, memoria, páginas (20), trozos y letras. Lo que se pasa se corta
  y se dice. No se ejecuta nada del archivo, no se pide nada fuera y el hilo no recibe las claves del servidor. Dos a la vez; al siguiente, `lector_ocupado` (503).
- **La colocación** (`colocarPdf.ts`) rehace renglones, celdas y columnas por su sitio en la hoja; qué es bloque y qué punto lo dicen las reglas de 2198av, a las que
  se añaden títulos de columna («elemento revisado», «qué se hace»…) y el aviso de que una línea no sigue a la anterior.
- **Nada se pierde en silencio**: encabezados y pies repetidos, texto escrito de lado y lo escrito en formularios o notas salen apartados. Si un renglón no acabara en
  ningún sitio, saldría como `sin_colocar`. Lo prueban 400 hojas al azar.
- **Lo que no está claro se pregunta**: `dos_columnas`, `bloque_dudoso`, `paginas_sin_texto`, `letras_sin_leer`, `pdf_incompleto`.
- **Lo que no se lee dice qué es**: `pdf_sin_texto`, `archivo_con_contrasena`, `demasiadas_paginas`, `pdf_demasiado_grande`, `pdf_no_se_lee`, `lector_no_disponible`.
- Medido fuera del repositorio con hojas inventadas, **a la primera y sin haberlas visto**: 257 de 283 puntos en doce hojas, 74 de 97 en otras tres y, ya corregido, 206 de
  220 en diez nuevas (174 en su bloque). Con lo aprendido salen los 759 puntos de las 37 hojas del banco, pero esa cifra ya no es a ciegas.

### Límites

- 🟠 Las hojas de medir son inventadas. Faltan papeles de verdad, en blanco.
- 🟠 Las frases sueltas (instrucciones, lema de la empresa, «Conforme») quedan como puntos de más: unas dos o tres por hoja, que hay que quitar.
- 🟠 No se miran las rayas de las tablas: se deduce por los huecos. Un nombre de bloque escrito abajo de sus puntos se pregunta.
- 🟠 Un papel escaneado con texto invisible debajo se lee con los fallos de ese texto, y no se avisa. Lo escrito fuera de la hoja no se lee.
- 🟠 Un PDF estropeado por dentro, con su final en su sitio, puede leerse a medias sin aviso.

## 2198ay · «Traer mi lista» ofrece PDF (pantalla)

**Puesto:** S2 · **Rama:** `scrum-2198ay-pdf-en-la-pantalla`, con 2198aw y 2198ax dentro · 29-dic-2026
**Medido contra:** `origin/main` = `774849c6887d1430f12d94c92ac631c9bb429603` · 2026-12-29T20:09:41Z
A9: comprobación → `tests/scrum2198ay-pdf-en-la-pantalla.test.mjs`
Mutaciones: catálogo → `tests/scrum2198ay-pdf-en-la-pantalla.test.mjs`
**Skill UI:** cargada (`yaqu-premium-ui`)

La mitad de pantalla de 2198aw. Todo detrás de `MAINTENANCE_ENABLED`; el lector no se toca. Quita el primer límite de 2198ax en lo que toca al PDF.

- **Se ofrece PDF** al elegir y al soltar. Uno de más de 1,5 MB no se manda, y se dice que se copie solo la lista.
- **Lo que falta se ve sin abrir nada**: páginas sin texto y PDF incompleto no llevan a ningún punto, así que salen en un recuadro fijo, sin «Ver». Se quedan
  aunque se escriba, y no impiden guardar.
- **Ninguna duda desaparece por no saber a dónde llevar**: si su texto no es el de un punto, va por su línea; y si tampoco, se enseña sin botón.
- **Dos columnas y bloques dudosos** se preguntan y llevan a su sitio. Un bloque deja de salir al cambiarle el nombre o mover su primer punto.
- **Lo apartado** dice también el texto escrito de lado, las notas y campos rellenados, y las líneas sin colocar.
- **Con el lector ocupado o sin lector** sale «Volver a intentarlo»: no es culpa del archivo. En los demás, no.
- El banco de pantalla de 2198ax pasa a `tests/_banco-traer-lista.mjs`, que usan las dos pruebas. Los PDF de la prueba son de verdad, hechos en el momento, y pasan
  por la ruta real.
- **Textos:** 20, firmados (SCRUM-2198 c.25426), en `docs/microcopy/2026-12-29-SCRUM-2198-lista-en-pdf.md`. Dos sustituyen a otros ya firmados.
- **Pruebas que cambian lo que esperan**, con la frase del fundador del 2026-12-29 (SCRUM-2198 c.25428): «sí, sube apagado el lector de PDF en «Traer mi lista» y cambia
  las pruebas que esperan que todavía no se lean PDF, sin quitar ninguna comprobación». Son `scrum2198ax` P2, P4 y P5, y dos líneas de `scrum985`.
- Mutaciones: 12 de 12, y las 29 de 2198ax.

### Límites

- 🟠 Las fotos siguen sin leerse. Una foto dentro de un PDF, tampoco: se dice en qué páginas.
- 🟠 «Hoja con dos columnas» lleva al primer punto, no a donde se juntan las dos.
- 🟠 Las páginas sin texto se avisan aunque estén en blanco.
- 🟠 Lo apartado puede ser largo en hojas con muchas casillas o columnas: se enseñan tres de cada clase y el resto se pide.
