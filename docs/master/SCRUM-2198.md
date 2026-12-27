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
