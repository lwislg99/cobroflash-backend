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
